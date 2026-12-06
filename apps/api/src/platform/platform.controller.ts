import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import { v } from '../common/validate';
import { PACKS } from '../common/packs';
import { Actor, PlatformActor, PlatformGuard } from './platform.guard';
import { SubscriptionService } from './subscription.service';
import { metrics } from '../common/observability';
import { parseDsn } from '../common/error-report';

const STATUSES = ['trial', 'active', 'past_due', 'suspended', 'closed'] as const;
/** A date typed by the owner means the end of that day in Kuwait. */
const END_OF_DAY = (p: string) => `((${p})::date + time '23:59:59') AT TIME ZONE 'Asia/Kuwait'`;
const PLAN_COLS = 'code, name, price_monthly, currency, max_assets, max_workers, max_users, max_tasks_month, packs_allowed, trial_days, grace_days, public, active, sort, updated_at';

/** Every change to a company's subscription goes through here, inside that company's own context (RLS), with a platform event. */
async function event(c: PoolClient, tenantId: string, actor: string | null, action: string, before: unknown, after: unknown, reason: string | null) {
  await c.query('INSERT INTO platform.event (tenant_id, actor_user_id, action, before, after, reason) VALUES ($1,$2,$3,$4,$5,$6)',
    [tenantId, actor, action, JSON.stringify(before), JSON.stringify(after), reason]);
}

function planBody(b: Record<string, unknown>, partial: boolean) {
  const lim = (k: string) => (b[k] === null ? null : v.int(b[k], k, 0, 1_000_000));
  const packs = b.packs_allowed;
  if (packs !== undefined && packs !== null && (!Array.isArray(packs) || packs.some((p) => !PACKS.some((x) => x.code === p)))) {
    throw new BadRequestException(`packs_allowed must be null or a list of: ${PACKS.map((p) => p.code).join(', ')}`);
  }
  const out: Record<string, unknown> = {};
  const set = (k: string, val: unknown) => { if (b[k] !== undefined) out[k] = val; };
  set('name', v.str(b.name, 'name', { required: !partial, max: 80 }));
  set('price_monthly', b.price_monthly === null ? null : v.money(b.price_monthly, 'price_monthly'));
  for (const k of ['max_assets', 'max_workers', 'max_users', 'max_tasks_month']) set(k, lim(k));
  set('packs_allowed', packs === null ? null : packs);
  set('trial_days', v.int(b.trial_days, 'trial_days', 0, 365));
  set('grace_days', v.int(b.grace_days, 'grace_days', 0, 90));
  set('public', v.bool(b.public, 'public'));
  set('active', v.bool(b.active, 'active'));
  set('sort', v.int(b.sort, 'sort', 0, 999));
  if (!partial && out.name == null) throw new BadRequestException('name required');
  return out;
}

/**
 * Batch 12: the platform owner's panel. Companies, their plans, usage against limits, and the subscription lifecycle
 * (trial, active, grace period, suspended). No subscription payment gateway exists yet, so payments are recorded by hand.
 * Suspending only blocks sign-in; no company data is ever deleted here.
 */
@Controller('v1/platform')
@UseGuards(PlatformGuard)
export class PlatformController {
  constructor(private readonly db: DbService, private readonly subs: SubscriptionService) {}

  @Get('me')
  me(@Actor() a: PlatformActor) {
    return { admin: true, user_id: a.userId, mfa_enabled: a.mfa, mfa_required: process.env.PLATFORM_REQUIRE_MFA === '1', payment_gateway: 'not_configured' };
  }

  @Get('tenants')
  async tenants(@Actor() a: PlatformActor) {
    const rows = await this.db.withoutTenant(async (c) => (await c.query('SELECT * FROM platform.tenants_overview($1)', [a.userId])).rows);
    const counts = rows.reduce((m: Record<string, number>, r: { status: string }) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {});
    return { data: rows, counts };
  }

  @Get('tenants/:id')
  async tenant(@Actor() a: PlatformActor, @Param('id', ParseUUIDPipe) id: string) {
    const row = await this.db.withoutTenant(async (c) => (await c.query('SELECT * FROM platform.tenants_overview($1) WHERE id = $2', [a.userId, id])).rows[0]);
    if (!row) throw new NotFoundException();
    const events = await this.db.withTenant({ tenantId: id, entityIds: [] }, async (c) => (await c.query(
      `SELECT e.id, e.action, e.before, e.after, e.reason, e.at, COALESCE(u.display_name, u.phone) AS actor_name
         FROM platform.event e LEFT JOIN org.app_user u ON u.id = e.actor_user_id ORDER BY e.at DESC, e.id DESC LIMIT 100`)).rows);
    const notes = await this.db.withTenant({ tenantId: id, entityIds: [] }, async (c) => (await c.query('SELECT notes FROM platform.subscription')).rows[0]?.notes ?? null);
    return { ...row, notes, events };
  }

  /**
   * Changes a company's plan, status or dates. Moving to a plan that does not allow a pack the company has on is refused
   * (turn the pack off first); moving below current usage is allowed, existing rows stay, and only new ones are refused.
   */
  @Put('tenants/:id/subscription')
  async setSubscription(@Actor() a: PlatformActor, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    const reason = v.str(b?.reason, 'reason', { required: true, max: 500 })!;
    const plan = v.str(b.plan_code, 'plan_code', { max: 31 });
    const status = v.oneOf(b.status, 'status', STATUSES);
    const trialEnds = v.date(b.trial_ends_on, 'trial_ends_on');
    const periodEnds = v.date(b.period_ends_on, 'period_ends_on');
    const notes = b.notes === undefined ? undefined : v.str(b.notes, 'notes', { max: 1000 });
    if (!plan && !status && !trialEnds && !periodEnds && notes === undefined) throw new BadRequestException('nothing to change');
    return this.withCompany(id, a, async (c, before) => {
      if (plan) {
        const p = (await c.query('SELECT code, packs_allowed, active FROM platform.plan WHERE code = $1', [plan])).rows[0];
        if (!p || !p.active) throw new BadRequestException('unknown or inactive plan');
        const outside = p.packs_allowed ? (before.packs as string[]).filter((x) => !p.packs_allowed.includes(x)) : [];
        if (outside.length) throw new ConflictException(`packs_outside_plan: ${outside.join(', ')}`);
        await c.query('UPDATE platform.subscription SET plan_code = $1, updated_at = now()', [plan]);
      }
      if (trialEnds) await c.query(`UPDATE platform.subscription SET trial_ends_at = ${END_OF_DAY('$1')}, updated_at = now()`, [trialEnds]);
      if (periodEnds) await c.query(`UPDATE platform.subscription SET current_period_end = ${END_OF_DAY('$1')}, updated_at = now()`, [periodEnds]);
      if (notes !== undefined) await c.query('UPDATE platform.subscription SET notes = $1, updated_at = now()', [notes]);
      if (status) await this.setStatus(c, id, status);
      return this.state(c);
    }, 'subscription.changed', reason);
  }

  /** Records a subscription payment received outside the platform (transfer, cheque, cash): active until the date given. */
  @Post('tenants/:id/payments')
  async recordPayment(@Actor() a: PlatformActor, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    const until = v.date(b?.period_ends_on, 'period_ends_on');
    if (!until) throw new BadRequestException('period_ends_on required');
    const amount = v.money(b.amount, 'amount');
    const reference = v.str(b.reference, 'reference', { required: true, max: 120 })!;
    return this.withCompany(id, a, async (c) => {
      const future = (await c.query(`SELECT ${END_OF_DAY('$1')} > now() AS ok`, [until])).rows[0].ok;
      if (!future) throw new BadRequestException('period_ends_on must be in the future');
      await c.query(`UPDATE platform.subscription SET current_period_end = ${END_OF_DAY('$1')}, grace_ends_at = NULL, updated_at = now()`, [until]);
      await this.setStatus(c, id, 'active');
      return { ...(await this.state(c)), amount, reference };
    }, 'subscription.payment_recorded', `manual payment ${reference}`);
  }

  @Get('plans')
  async plans() {
    return { data: await this.db.withoutTenant(async (c) => (await c.query(`SELECT ${PLAN_COLS} FROM platform.plan ORDER BY sort, code`)).rows), packs: PACKS };
  }

  @Post('plans')
  async createPlan(@Body() b: Record<string, unknown>) {
    const code = v.str(b?.code, 'code', { required: true, max: 31 })!;
    if (!/^[a-z][a-z0-9_]{1,30}$/.test(code)) throw new BadRequestException('code must be lowercase latin letters, digits or _');
    const f = planBody(b, false);
    const cols = Object.keys(f);
    return this.db.withoutTenant(async (c) => {
      if ((await c.query('SELECT 1 FROM platform.plan WHERE code = $1', [code])).rowCount) throw new ConflictException('plan code exists');
      return (await c.query(`INSERT INTO platform.plan (code, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')}) RETURNING ${PLAN_COLS}`,
        [code, ...cols.map((k) => f[k])])).rows[0];
    });
  }

  /** Limits apply to new rows from the next request on; companies already above a lowered limit keep what they have. */
  @Put('plans/:code')
  async updatePlan(@Param('code') code: string, @Body() b: Record<string, unknown>) {
    const f = planBody(b ?? {}, true);
    const cols = Object.keys(f);
    if (!cols.length) throw new BadRequestException('nothing to change');
    const row = await this.db.withoutTenant(async (c) => (await c.query(
      `UPDATE platform.plan SET ${cols.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE code = $1 RETURNING ${PLAN_COLS}`,
      [code, ...cols.map((k) => f[k])])).rows[0]);
    if (!row) throw new NotFoundException();
    return row;
  }

  @Get('events')
  async events(@Actor() a: PlatformActor, @Query('limit') limit?: string) {
    const n = Math.min(Math.max(Number(limit) || 100, 1), 500);
    return { data: await this.db.withoutTenant(async (c) => (await c.query('SELECT * FROM platform.recent_events($1, $2)', [a.userId, n])).rows) };
  }

  /**
   * Batch 13: the health of this API process for the owner: version, background jobs, error counts, database pool,
   * and whether metrics and error tracking are switched on. No company data.
   */
  @Get('system')
  async system() {
    const db = await this.db.withoutTenant(async (c) => (await c.query('SELECT pg_database_size(current_database()) AS bytes, now() AS at')).rows[0]);
    const errors: Record<string, number> = {};
    for (const [k, n] of metrics.errors.values) errors[k.replace(/^kind="|"$/g, '')] = n;
    return {
      version: process.env.APP_VERSION ?? 'dev', environment: process.env.APP_ENV ?? 'production', uptime_s: Math.round(process.uptime()),
      memory_mb: Math.round(process.memoryUsage().rss / 1048576), pool: this.db.poolStats(),
      database: { size_mb: Math.round(Number(db.bytes) / 1048576), time: db.at },
      jobs: [...metrics.jobs].map(([name, j]) => ({ name, last_run: j.lastRun ? new Date(j.lastRun).toISOString() : null, last_ok: j.lastOk ? new Date(j.lastOk).toISOString() : null, failures: j.failures, last_error: j.lastError })),
      errors,
      metrics_enabled: (process.env.METRICS_TOKEN?.length ?? 0) >= 16,
      error_tracking: parseDsn(process.env.SENTRY_DSN) ? 'sentry' : 'logs_only',
    };
  }

  /** Runs the trial / grace period sweep now instead of waiting for the hourly run. */
  @Post('advance')
  async advance() {
    return { changed: await this.subs.advance() };
  }

  // ----- helpers

  private async withCompany<T>(id: string, a: PlatformActor, fn: (c: PoolClient, before: Record<string, unknown>) => Promise<T>, action: string, reason: string) {
    return this.db.withTenant({ tenantId: id, entityIds: [] }, async (c) => {
      // org.tenant refuses a status change from the application unless a platform actor is named for this transaction
      await c.query("SELECT set_config('platform.actor', $1, true)", [a.userId]);
      const before = await this.state(c);
      if (!before) throw new NotFoundException();
      const after = await fn(c, before);
      await event(c, id, a.userId, action, before, after, reason);
      return after;
    });
  }

  private async setStatus(c: PoolClient, id: string, status: (typeof STATUSES)[number]) {
    const s = (await c.query(
      `SELECT t.status, s.trial_ends_at, s.current_period_end, p.grace_days FROM org.tenant t JOIN platform.subscription s ON s.tenant_id = t.id
         JOIN platform.plan p ON p.code = s.plan_code`)).rows[0];
    if (status === 'active' && !(s.current_period_end && new Date(s.current_period_end) > new Date())) {
      throw new BadRequestException('active needs a paid period that ends in the future (period_ends_on or a recorded payment)');
    }
    if (status === 'trial' && !(s.trial_ends_at && new Date(s.trial_ends_at) > new Date())) throw new BadRequestException('trial needs trial_ends_on in the future');
    await c.query('UPDATE org.tenant SET status = $2 WHERE id = $1', [id, status]);
    await c.query(`UPDATE platform.subscription SET grace_ends_at = CASE WHEN $1 = 'past_due' THEN now() + make_interval(days => $2::int) ELSE NULL END, updated_at = now()`,
      [status, s.grace_days]);
  }

  private async state(c: PoolClient) {
    return (await c.query(
      `SELECT t.status, t.packs, s.plan_code, s.trial_ends_at, s.current_period_end, s.grace_ends_at
         FROM org.tenant t JOIN platform.subscription s ON s.tenant_id = t.id`)).rows[0] as Record<string, unknown>;
  }
}
