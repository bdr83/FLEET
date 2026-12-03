import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AuthContext, AuthGuard, Pack, Perm } from '../../auth/auth.guard';
import { Auth } from '../../auth/auth.decorator';
import { DbService } from '../../db/db.service';
import { audit } from '../../common/audit';
import { pgToHttp, v } from '../../common/validate';
import { departmentCosts } from './internal.controller';
import { settingsOf } from './internal';

const KEY_COLS = `k.id, k.asset_id, x.plate_no, k.label, k.tag, k.status, k.holder_name, k.holder_user_id, k.holder_worker_id, k.request_id,
  r.ref AS request_ref, k.issued_at, k.due_back_at, (k.status = 'issued' AND k.due_back_at < now()) AS overdue, k.notes`;
const KEY_FROM = 'ops.key_set k JOIN fleet.asset x ON x.id = k.asset_id LEFT JOIN ops.vehicle_request r ON r.id = k.request_id';

/** 'YYYY-MM' → first and last day of the month. */
export function monthRange(m: unknown): { month: string; from: string; to: string } {
  if (typeof m !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new BadRequestException('month must be YYYY-MM');
  const [y, mo] = m.split('-').map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return { month: `${m}-01`, from: `${m}-01`, to: `${m}-${String(last).padStart(2, '0')}` };
}

/**
 * Sector 21 (in-house fleet), the fleet office: the key cabinet (who holds which key, since when, and when it is due back)
 * and the monthly charge-back statement per department, locked once approved.
 */
@Controller('v1/internal')
@UseGuards(AuthGuard)
@Pack('internal')
export class InternalOfficeController {
  constructor(private readonly db: DbService) {}

  // ---- key cabinet ----

  @Get('keys')
  @Perm('tasks:read')
  keys(@Auth() a: AuthContext, @Query('asset_id') asset?: string, @Query('status') status?: string) {
    const assetId = v.uuid(asset, 'asset_id');
    const st = v.oneOf(status, 'status', ['in_cabinet', 'issued', 'lost', 'retired'] as const);
    return this.db.withTenant(a, async (c) => ({
      data: (await c.query(
        `SELECT ${KEY_COLS} FROM ${KEY_FROM} WHERE ($1::uuid IS NULL OR k.asset_id = $1) AND ($2::text IS NULL OR k.status = $2)
          ORDER BY x.plate_no, k.label`, [assetId, st])).rows,
    }));
  }

  /** Registers a key set for a vehicle (primary, spare…). */
  @Post('keys')
  @Perm('fleet:write')
  addKey(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const assetId = v.uuid(b?.asset_id, 'asset_id', { required: true })!;
    const label = v.str(b?.label, 'label', { required: true, max: 40 })!;
    const tag = v.str(b?.tag, 'tag', { max: 60 });
    const notes = v.str(b?.notes, 'notes', { max: 500 });
    return this.db.withTenant(a, async (c) => {
      const x = (await c.query('SELECT legal_entity_id FROM fleet.asset WHERE id = $1', [assetId])).rows[0];
      if (!x) throw new BadRequestException('unknown asset_id');
      const id = randomUUID();
      try {
        await c.query('INSERT INTO ops.key_set (id, tenant_id, legal_entity_id, asset_id, label, tag, notes) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [id, a.tenantId, x.legal_entity_id, assetId, label, tag, notes]);
      } catch (e) {
        if ((e as { code?: string }).code === '23505') throw new ConflictException('this vehicle already has a key with this label');
        return pgToHttp(e);
      }
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'key.registered', targetType: 'key_set', targetId: id, after: { asset_id: assetId, label } });
      return this.key(c, id);
    });
  }

  /**
   * Hands a key out. With request_id the holder is the trip's driver (or the requester when they drive) and it is due back at the
   * end of the booking; the key returns by itself when the vehicle is returned. Otherwise name the holder.
   */
  @Post('keys/:id/issue')
  @HttpCode(200)
  @Perm('tasks:write')
  issue(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    const requestId = v.uuid(b?.request_id, 'request_id');
    const workerId = v.uuid(b?.worker_id, 'worker_id');
    const name = v.str(b?.holder_name, 'holder_name', { max: 120 });
    const due = b?.due_back_at === undefined || b?.due_back_at === null ? null : new Date(String(b.due_back_at));
    if (due && Number.isNaN(due.getTime())) throw new BadRequestException('due_back_at must be an ISO time');
    const note = v.str(b?.note, 'note', { max: 500 });
    if (!requestId && !workerId && !name) throw new BadRequestException('send request_id, worker_id or holder_name');
    return this.db.withTenant(a, async (c) => {
      const k = (await c.query('SELECT k.status, k.asset_id FROM ops.key_set k JOIN fleet.asset x ON x.id = k.asset_id WHERE k.id = $1 FOR UPDATE OF k', [id])).rows[0];
      if (!k) throw new NotFoundException();
      if (k.status !== 'in_cabinet') throw new ConflictException(`key is ${k.status}`);
      let holder: { name: string; user: string | null; worker: string | null; due: string | null };
      if (requestId) {
        const r = (await c.query(
          `SELECT r.status, r.asset_id, r.ends_at, r.with_driver, r.requester_user_id, u.display_name AS requester, w.id AS worker_id, w.display_name AS driver
             FROM ops.vehicle_request r JOIN org.app_user u ON u.id = r.requester_user_id LEFT JOIN workforce.worker w ON w.id = r.driver_worker_id WHERE r.id = $1`, [requestId])).rows[0];
        if (!r) throw new BadRequestException('unknown request_id');
        if (!['allocated', 'in_use'].includes(r.status)) throw new ConflictException(`the request is ${r.status}`);
        if (r.asset_id !== k.asset_id) throw new ConflictException('this key is not for the vehicle allocated to the request');
        holder = r.with_driver
          ? { name: r.driver, user: null, worker: r.worker_id, due: (due ?? new Date(r.ends_at)).toISOString() }
          : { name: r.requester ?? 'الموظف', user: r.requester_user_id, worker: null, due: (due ?? new Date(r.ends_at)).toISOString() };
      } else if (workerId) {
        const w = (await c.query('SELECT display_name FROM workforce.worker WHERE id = $1', [workerId])).rows[0];
        if (!w) throw new BadRequestException('unknown worker_id');
        holder = { name: w.display_name, user: null, worker: workerId, due: due?.toISOString() ?? null };
      } else {
        holder = { name: name!, user: null, worker: null, due: due?.toISOString() ?? null };
      }
      await c.query(
        `UPDATE ops.key_set SET status = 'issued', holder_name = $2, holder_user_id = $3, holder_worker_id = $4, request_id = $5, issued_at = now(), due_back_at = $6 WHERE id = $1`,
        [id, holder.name, holder.user, holder.worker, requestId, holder.due]);
      await this.move(c, a, id, 'issue', { ...holder, request: requestId, note });
      return this.key(c, id);
    });
  }

  @Post('keys/:id/return')
  @HttpCode(200)
  @Perm('tasks:write')
  giveBack(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    return this.change(a, id, 'return', v.str(b?.note, 'note', { max: 500 }));
  }

  /** A lost key must say what happened. Found puts it back in the cabinet; retire takes it off the register for good. */
  @Post('keys/:id/lost')
  @HttpCode(200)
  @Perm('tasks:write')
  lost(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    return this.change(a, id, 'lost', v.str(b?.note, 'note', { max: 500, required: true }));
  }

  @Post('keys/:id/found')
  @HttpCode(200)
  @Perm('tasks:write')
  found(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    return this.change(a, id, 'found', v.str(b?.note, 'note', { max: 500 }));
  }

  @Post('keys/:id/retire')
  @HttpCode(200)
  @Perm('fleet:write')
  retire(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    return this.change(a, id, 'retire', v.str(b?.note, 'note', { max: 500, required: true }));
  }

  @Get('keys/:id/movements')
  @Perm('tasks:read')
  movements(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.db.withTenant(a, async (c) => {
      await this.key(c, id);
      return {
        data: (await c.query(
          `SELECT m.action, m.holder_name, m.request_id, r.ref AS request_ref, m.at, u.display_name AS by_name, m.note
             FROM ops.key_movement m LEFT JOIN ops.vehicle_request r ON r.id = m.request_id LEFT JOIN org.app_user u ON u.id = m.by_user_id
            WHERE m.key_set_id = $1 ORDER BY m.at DESC LIMIT 200`, [id])).rows,
      };
    });
  }

  // ---- monthly charge-back ----

  /** The month's statement per department, with the budget and how far over or under it each one is. */
  @Get('chargebacks')
  @Perm('reports:read')
  chargebacks(@Auth() a: AuthContext, @Query('month') month?: string) {
    const m = monthRange(month);
    return this.db.withTenant(a, async (c) => {
      const rows = (await c.query(
        `SELECT cb.department_id, d.name AS department_name, d.cost_center, cb.legal_entity_id, cb.trips, cb.km, cb.hours::text, cb.distance_cost::text,
                cb.expenses::text, cb.total::text, cb.budget::text, CASE WHEN cb.budget IS NOT NULL THEN (cb.total - cb.budget)::text END AS variance,
                cb.cost_per_km::text, cb.driver_cost_per_hour::text, cb.status, cb.computed_at, cb.approved_at, u.display_name AS approved_by_name
           FROM ops.department_chargeback cb JOIN ops.department d ON d.id = cb.department_id LEFT JOIN org.app_user u ON u.id = cb.approved_by
          WHERE cb.month = $1 ORDER BY cb.total DESC, d.name`, [m.month])).rows;
      const total = rows.reduce((s, r) => s + Math.round(Number(r.total) * 1000), 0);
      const status = !rows.length ? 'none' : rows.every((r) => r.status === 'approved') ? 'approved' : rows.some((r) => r.status === 'approved') ? 'partly_approved' : 'draft';
      return { month: month, from: m.from, to: m.to, status, total: (total / 1000).toFixed(3), data: rows };
    });
  }

  /**
   * Computes (or recomputes) the month's draft for every department, using the rates in settings today (kept on each row).
   * Departments already approved for the month are left alone.
   */
  @Post('chargebacks')
  @HttpCode(200)
  @Perm('billing:write')
  compute(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const m = monthRange(b?.month);
    return this.db.withTenant(a, async (c) => {
      const costs = new Map((await departmentCosts(c, m.from, m.to, null)).map((x) => [x.department_id, x]));
      const deps = (await c.query('SELECT id, legal_entity_id, monthly_budget::text, active FROM ops.department ORDER BY name')).rows;
      let written = 0, locked = 0;
      for (const d of deps) {
        const x = costs.get(d.id);
        if (!x && !d.active) continue;
        const s = await settingsOf(c, d.legal_entity_id);
        const cur = (await c.query('SELECT status FROM ops.department_chargeback WHERE department_id = $1 AND month = $2 FOR UPDATE', [d.id, m.month])).rows[0];
        if (cur?.status === 'approved') { locked++; continue; }
        await c.query(
          `INSERT INTO ops.department_chargeback (id, tenant_id, legal_entity_id, department_id, month, trips, km, hours, distance_cost, expenses, total, budget, cost_per_km, driver_cost_per_hour)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
           ON CONFLICT (tenant_id, department_id, month) DO UPDATE SET trips = EXCLUDED.trips, km = EXCLUDED.km, hours = EXCLUDED.hours, distance_cost = EXCLUDED.distance_cost,
             expenses = EXCLUDED.expenses, total = EXCLUDED.total, budget = EXCLUDED.budget, cost_per_km = EXCLUDED.cost_per_km,
             driver_cost_per_hour = EXCLUDED.driver_cost_per_hour, computed_at = now()`,
          [randomUUID(), a.tenantId, d.legal_entity_id, d.id, m.month, x?.trips ?? 0, x?.km ?? 0, x?.hours ?? 0, x?.distance_cost ?? '0', x?.expenses ?? '0', x?.total ?? '0',
            d.monthly_budget, s.cost_per_km, s.driver_cost_per_hour]);
        written++;
      }
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'chargeback.computed', targetType: 'department_chargeback', targetId: null, after: { month: m.month, written, locked } });
      return { month: b.month, written, locked };
    });
  }

  /** Approves the month's drafts: they no longer change, even if trips or rates are edited later. */
  @Post('chargebacks/approve')
  @HttpCode(200)
  @Perm('billing:write')
  approve(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const m = monthRange(b?.month);
    return this.db.withTenant(a, async (c) => {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuwait' }).format(new Date());
      if (m.to >= today) throw new ConflictException('the month is not over yet');
      const r = await c.query(`UPDATE ops.department_chargeback SET status = 'approved', approved_by = $2, approved_at = now() WHERE month = $1 AND status = 'draft'`, [m.month, a.userId]);
      if (!r.rowCount) throw new ConflictException('nothing to approve: compute the month first');
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'chargeback.approved', targetType: 'department_chargeback', targetId: null, after: { month: m.month, departments: r.rowCount } });
      return { month: b.month, approved: r.rowCount };
    });
  }

  // ---- helpers ----

  private async key(c: PoolClient, id: string) {
    const k = (await c.query(`SELECT ${KEY_COLS} FROM ${KEY_FROM} WHERE k.id = $1`, [id])).rows[0];
    if (!k) throw new NotFoundException();
    return k;
  }

  private async move(c: PoolClient, a: AuthContext, id: string, action: string, h: { name?: string | null; user?: string | null; worker?: string | null; request?: string | null; note?: string | null }) {
    await c.query(
      `INSERT INTO ops.key_movement (id, tenant_id, key_set_id, action, holder_name, holder_user_id, holder_worker_id, request_id, by_user_id, note) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [randomUUID(), a.tenantId, id, action, h.name ?? null, h.user ?? null, h.worker ?? null, h.request ?? null, a.userId, h.note ?? null]);
  }

  private change(a: AuthContext, id: string, action: 'return' | 'lost' | 'found' | 'retire', note: string | null) {
    const from: Record<typeof action, string[]> = { return: ['issued'], lost: ['issued', 'in_cabinet'], found: ['lost'], retire: ['in_cabinet', 'lost'] };
    const to: Record<typeof action, string> = { return: 'in_cabinet', lost: 'lost', found: 'in_cabinet', retire: 'retired' };
    return this.db.withTenant(a, async (c) => {
      const k = (await c.query('SELECT k.status, k.holder_name, k.request_id FROM ops.key_set k JOIN fleet.asset x ON x.id = k.asset_id WHERE k.id = $1 FOR UPDATE OF k', [id])).rows[0];
      if (!k) throw new NotFoundException();
      if (!from[action].includes(k.status)) throw new ConflictException(`key is ${k.status}`);
      await c.query(
        `UPDATE ops.key_set SET status = $2, holder_name = NULL, holder_user_id = NULL, holder_worker_id = NULL, request_id = NULL, issued_at = NULL, due_back_at = NULL WHERE id = $1`,
        [id, to[action]]);
      await this.move(c, a, id, action, { name: k.holder_name, request: k.request_id, note });
      if (action === 'lost' || action === 'retire') {
        await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: `key.${action}`, targetType: 'key_set', targetId: id, after: { note, holder: k.holder_name } });
      }
      return this.key(c, id);
    });
  }
}
