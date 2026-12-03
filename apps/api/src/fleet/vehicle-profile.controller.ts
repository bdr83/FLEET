import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import { audit } from '../common/audit';
import { hasPermission } from '../common/permissions';
import { pgToHttp, v } from '../common/validate';
import { AuthContext, AuthGuard, Perm } from '../auth/auth.guard';
import { Auth } from '../auth/auth.decorator';
import { depreciation, schedule } from './lifecycle';

export const CONTRACT_KINDS = ['financing', 'lease', 'rental', 'insurance'] as const;
const PERIODS = ['monthly', 'quarterly', 'yearly', 'once'] as const;
const DEPRECIATION = ['none', 'straight_line', 'declining_balance'] as const;
const DISPOSAL = ['sold', 'scrapped', 'returned', 'written_off', 'transferred'] as const;

const LC_COLS = `acquired_on::text, in_service_on::text, acquisition_cost::float8, currency, supplier, warranty_until::text, warranty_km,
  depreciation_method, useful_life_months, residual_value::float8, replace_at_km, replace_on::text,
  disposed_on::text, disposal_method, disposal_value::float8, disposal_party, updated_at`;
const CT_COLS = `id, asset_id, kind, counterparty, ref_no, starts_on::text, ends_on::text, currency, principal::float8, down_payment::float8,
  periodic_amount::float8, period, installments, first_due_on::text, coverage, deductible::float8, notes, status, ended_on::text, created_at`;

/** Today in Kuwait (UTC+3), as YYYY-MM-DD: due dates and expiries are local calendar days. */
export function kuwaitToday(now = Date.now()): string {
  return new Date(now + 3 * 3600e3).toISOString().slice(0, 10);
}

type Lc = { acquired_on: string | null; in_service_on: string | null; acquisition_cost: number | null; depreciation_method: 'none' | 'straight_line' | 'declining_balance';
  useful_life_months: number | null; residual_value: number; disposed_on: string | null; disposal_value: number | null };
const dep = (l: Lc, today: string) => depreciation({
  method: l.depreciation_method, cost: l.acquisition_cost, residual: l.residual_value, lifeMonths: l.useful_life_months,
  from: l.in_service_on ?? l.acquired_on, disposedOn: l.disposed_on, disposalValue: l.disposal_value,
}, today);

/** Acquisition cost, financing and insurance amounts are for roles that see money (billing:read); the rest of the profile is fleet:read. */
function needMoney(a: AuthContext) {
  if (!hasPermission(a.permissions, 'billing:read')) throw new ForbiddenException();
}

async function assetOr404(c: PoolClient, id: string) {
  const r = (await c.query(`SELECT id, odometer_km FROM fleet.asset WHERE id = $1`, [id])).rows[0];
  if (!r) throw new NotFoundException();
  return r as { id: string; odometer_km: number | null };
}

async function payments(c: PoolClient, ids: string[]) {
  const rows = ids.length ? (await c.query(
    `SELECT contract_id, installment_no, paid_on::text, amount::float8 FROM fleet.contract_payment WHERE contract_id = ANY($1::uuid[]) ORDER BY installment_no`, [ids])).rows : [];
  const by = new Map<string, { installment_no: number; paid_on: string; amount: number }[]>();
  for (const p of rows) { if (!by.has(p.contract_id)) by.set(p.contract_id, []); by.get(p.contract_id)!.push(p); }
  return by;
}

/** Fields of a contract body, validated. On create every rule applies; on update only the editable ones are read. */
function contractFields(b: Record<string, unknown>) {
  return {
    counterparty: v.str(b.counterparty, 'counterparty', { max: 120 }),
    ref_no: v.str(b.ref_no, 'ref_no', { max: 60 }),
    starts_on: v.date(b.starts_on, 'starts_on'),
    ends_on: v.date(b.ends_on, 'ends_on'),
    currency: b.currency === undefined ? null : v.str(b.currency, 'currency', { max: 3 }),
    principal: v.money(b.principal, 'principal'),
    down_payment: v.money(b.down_payment, 'down_payment'),
    periodic_amount: v.money(b.periodic_amount, 'periodic_amount', { positive: true }),
    period: v.oneOf(b.period, 'period', PERIODS),
    installments: v.int(b.installments, 'installments', 1, 600),
    first_due_on: v.date(b.first_due_on, 'first_due_on'),
    coverage: v.oneOf(b.coverage, 'coverage', ['third_party', 'comprehensive'] as const),
    deductible: v.money(b.deductible, 'deductible'),
    notes: v.str(b.notes, 'notes', { max: 500 }),
  };
}

@Controller('v1')
@UseGuards(AuthGuard)
export class VehicleProfileController {
  constructor(private readonly db: DbService) {}

  /** The overview tab: everything about one vehicle on one page, without money unless the caller may see it. */
  @Get('assets/:id/profile')
  @Perm('fleet:read')
  async profile(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    const money = hasPermission(a.permissions, 'billing:read');
    const today = kuwaitToday();
    return this.db.withTenant(a, async (c) => {
      const asset = (await c.query(
        `SELECT x.id, x.legal_entity_id, x.branch_id, b.name AS branch_name, x.asset_type, x.plate_no, x.status, x.make, x.model, x.year, x.vin, x.chassis_no,
                x.color, x.fuel_type, x.ownership_type, x.department, x.payload_kg, x.engine_hours::float8, x.refrigerated, x.odometer_km, x.capacity, x.notes,
                x.default_worker_id, w.display_name AS default_worker_name, x.created_at
           FROM fleet.asset x LEFT JOIN org.branch b ON b.id = x.branch_id LEFT JOIN workforce.worker w ON w.id = x.default_worker_id
          WHERE x.id = $1`, [id])).rows[0];
      if (!asset) throw new NotFoundException();
      const [device, state, docs, wo, alerts, defects, inspection, costs, fuel, lc] = await inOrder([
        () => c.query(`SELECT d.id, d.vendor, d.model, d.imei, i.installed_at FROM fleet.device_installation i JOIN fleet.telematics_device d ON d.id = i.device_id
                  WHERE i.asset_id = $1 AND i.removed_at IS NULL AND i.is_primary LIMIT 1`, [id]),
        () => c.query(`SELECT recorded_at, ST_Y(position::geometry) AS lat, ST_X(position::geometry) AS lng, speed_kmh, ignition, odometer_km::float8
                   FROM geo.vehicle_state WHERE asset_id = $1`, [id]),
        () => c.query(`SELECT count(*) FILTER (WHERE expires_on < $2::date)::int AS expired,
                        count(*) FILTER (WHERE expires_on >= $2::date AND expires_on <= $2::date + 30)::int AS expiring,
                        count(*)::int AS total
                   FROM core.document WHERE asset_id = $1 AND archived_at IS NULL`, [id, today]),
        () => c.query(`SELECT count(*) FILTER (WHERE status IN ('open','in_progress'))::int AS open,
                        bool_or(out_of_service AND status IN ('open','in_progress')) AS out_of_service,
                        max(closed_at) FILTER (WHERE status = 'done') AS last_done_at
                   FROM maint.work_order WHERE asset_id = $1`, [id]),
        () => c.query(`SELECT count(*)::int AS open FROM fleet.alert WHERE asset_id = $1 AND acknowledged_at IS NULL`, [id]),
        () => c.query(`SELECT count(*)::int AS open, count(*) FILTER (WHERE severity = 'critical')::int AS critical FROM maint.defect
                  WHERE asset_id = $1 AND status IN ('open','assessed','approved','repaired')`, [id]),
        () => c.query(`SELECT performed_at, kind, passed, critical_failed FROM maint.inspection WHERE asset_id = $1 ORDER BY performed_at DESC LIMIT 1`, [id]),
        () => c.query(`SELECT category, sum(amount)::float8 AS amount FROM maint.expense
                  WHERE asset_id = $1 AND status = 'approved' AND spent_at >= now() - interval '365 days' GROUP BY category ORDER BY 2 DESC`, [id]),
        () => c.query(`SELECT COALESCE(sum(liters),0)::float8 AS liters, COALESCE(sum(amount),0)::float8 AS amount, count(*)::int AS fills FROM maint.expense
                  WHERE asset_id = $1 AND status = 'approved' AND category = 'fuel' AND spent_at >= now() - interval '365 days'`, [id]),
        () => c.query(`SELECT ${LC_COLS} FROM fleet.asset_lifecycle WHERE asset_id = $1`, [id]),
      ]);
      const repairs = (await c.query(
        `SELECT COALESCE(sum(l.amount),0)::float8 AS amount FROM maint.work_order o JOIN maint.work_order_line l ON l.work_order_id = o.id
          WHERE o.asset_id = $1 AND o.status = 'done' AND o.closed_at >= now() - interval '365 days'`, [id])).rows[0].amount as number;
      const l = lc.rows[0] as (Lc & { warranty_until: string | null; warranty_km: number | null; replace_at_km: number | null; replace_on: string | null; disposal_method: string | null }) | undefined;
      const odo = asset.odometer_km as number | null;
      const expenses = costs.rows as { category: string; amount: number }[];
      return {
        asset,
        device: device.rows[0] ?? null,
        state: state.rows[0] ?? null,
        documents: docs.rows[0],
        maintenance: wo.rows[0],
        alerts_open: alerts.rows[0].open,
        defects: defects.rows[0],
        last_inspection: inspection.rows[0] ?? null,
        costs_12m: {
          expenses, repairs,
          total: Math.round((expenses.reduce((s, e) => s + e.amount, 0) + repairs) * 1000) / 1000,
          fuel: fuel.rows[0],
        },
        // dates and kilometres only: no amounts here
        lifecycle: l ? {
          warranty: l.warranty_until || l.warranty_km ? { until: l.warranty_until, km: l.warranty_km,
            active: (!l.warranty_until || l.warranty_until >= today) && (!l.warranty_km || odo === null || odo <= l.warranty_km) } : null,
          replacement: l.replace_on || l.replace_at_km ? { on: l.replace_on, at_km: l.replace_at_km,
            due: (!!l.replace_on && l.replace_on <= today) || (!!l.replace_at_km && odo !== null && odo >= l.replace_at_km),
            soon: (!!l.replace_on && l.replace_on <= addDays(today, 90)) || (!!l.replace_at_km && odo !== null && odo >= l.replace_at_km * 0.9) } : null,
          disposed: l.disposed_on ? { on: l.disposed_on, method: l.disposal_method } : null,
          book_value: money ? dep(l, today)?.book_value ?? null : undefined,
        } : null,
        can_see_money: money,
      };
    });
  }

  /** The activity tab: who changed what and when. Field names only, never the old or new values (they may hold amounts). */
  @Get('assets/:id/activity')
  @Perm('fleet:read')
  async activity(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Query('before') before?: string) {
    const cur = v.ts(before, 'before');
    return this.db.withTenant(a, async (c) => {
      await assetOr404(c, id);
      const rows = (await c.query(
        `SELECT l.id, l.action, l.at, l.actor_type, u.display_name AS actor_name, l.before, l.after
           FROM core.audit_log l LEFT JOIN org.app_user u ON u.id = l.actor_id
          WHERE l.target_type = 'asset' AND l.target_id = $1 AND ($2::timestamptz IS NULL OR l.at < $2)
          ORDER BY l.at DESC, l.id DESC LIMIT 50`, [id, cur])).rows;
      return {
        data: rows.map(({ before: b, after: af, ...r }) => ({ ...r, fields: changed(b, af) })),
      };
    });
  }

  @Get('assets/:id/lifecycle')
  @Perm('fleet:read')
  async lifecycle(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    needMoney(a);
    return this.db.withTenant(a, async (c) => {
      await assetOr404(c, id);
      const l = (await c.query(`SELECT ${LC_COLS} FROM fleet.asset_lifecycle WHERE asset_id = $1`, [id])).rows[0] ?? null;
      return { lifecycle: l, depreciation: l ? dep(l, kuwaitToday()) : null };
    });
  }

  /** Creates or replaces the purchase, warranty, depreciation, replacement and disposal record. Omitted fields keep their value. */
  @Put('assets/:id/lifecycle')
  @Perm('fleet:write')
  async setLifecycle(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    needMoney(a);
    const f = {
      acquired_on: v.date(b?.acquired_on, 'acquired_on'),
      in_service_on: v.date(b?.in_service_on, 'in_service_on'),
      acquisition_cost: v.money(b?.acquisition_cost, 'acquisition_cost'),
      currency: v.str(b?.currency, 'currency', { max: 3 }),
      supplier: v.str(b?.supplier, 'supplier', { max: 120 }),
      warranty_until: v.date(b?.warranty_until, 'warranty_until'),
      warranty_km: v.int(b?.warranty_km, 'warranty_km', 1, 10_000_000),
      depreciation_method: v.oneOf(b?.depreciation_method, 'depreciation_method', DEPRECIATION),
      useful_life_months: v.int(b?.useful_life_months, 'useful_life_months', 1, 600),
      residual_value: v.money(b?.residual_value, 'residual_value'),
      replace_at_km: v.int(b?.replace_at_km, 'replace_at_km', 1, 10_000_000),
      replace_on: v.date(b?.replace_on, 'replace_on'),
      disposed_on: v.date(b?.disposed_on, 'disposed_on'),
      disposal_method: v.oneOf(b?.disposal_method, 'disposal_method', DISPOSAL),
      disposal_value: v.money(b?.disposal_value, 'disposal_value'),
      disposal_party: v.str(b?.disposal_party, 'disposal_party', { max: 120 }),
    };
    return this.db.withTenant(a, async (c) => {
      await assetOr404(c, id);
      const before = (await c.query(`SELECT ${LC_COLS} FROM fleet.asset_lifecycle WHERE asset_id = $1 FOR UPDATE`, [id])).rows[0] ?? null;
      const keys = Object.keys(f) as (keyof typeof f)[];
      const vals = keys.map((k) => f[k]);
      try {
        const r = await c.query(
          `INSERT INTO fleet.asset_lifecycle (tenant_id, asset_id, ${keys.join(', ')}, updated_by)
           VALUES ($1, $2, ${keys.map((k, i) => (k === 'currency' ? `COALESCE($${i + 3}, 'KWD')` : k === 'depreciation_method' ? `COALESCE($${i + 3}, 'straight_line')` : k === 'residual_value' ? `COALESCE($${i + 3}::numeric, 0)` : `$${i + 3}`)).join(', ')}, $${keys.length + 3})
           ON CONFLICT (tenant_id, asset_id) DO UPDATE SET
             ${keys.map((k, i) => `${k} = COALESCE($${i + 3}, fleet.asset_lifecycle.${k})`).join(', ')}, updated_at = now(), updated_by = EXCLUDED.updated_by
           RETURNING ${LC_COLS}`,
          [a.tenantId, id, ...vals, a.userId]);
        // a disposed vehicle leaves service
        if (r.rows[0].disposed_on && !before?.disposed_on) await c.query(`UPDATE fleet.asset SET status = 'retired' WHERE id = $1`, [id]);
        await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: r.rows[0].disposed_on && !before?.disposed_on ? 'asset.disposed' : 'asset.lifecycle_updated',
          targetType: 'asset', targetId: id, before, after: r.rows[0] });
        return { lifecycle: r.rows[0], depreciation: dep(r.rows[0], kuwaitToday()) };
      } catch (e) { return pgToHttp(e); }
    });
  }

  @Get('assets/:id/contracts')
  @Perm('fleet:read')
  async contracts(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    needMoney(a);
    const today = kuwaitToday();
    return this.db.withTenant(a, async (c) => {
      await assetOr404(c, id);
      const rows = (await c.query(`SELECT ${CT_COLS} FROM fleet.asset_contract WHERE asset_id = $1 ORDER BY status = 'active' DESC, starts_on DESC`, [id])).rows;
      const paid = await payments(c, rows.map((x) => x.id));
      return {
        data: rows.map((x) => {
          const s = schedule(x, paid.get(x.id) ?? [], today);
          return { ...x, schedule: s && { ...s, rows: undefined } };
        }),
      };
    });
  }

  @Post('assets/:id/contracts')
  @Perm('fleet:write')
  async addContract(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    needMoney(a);
    const kind = v.oneOf(b?.kind, 'kind', CONTRACT_KINDS, { required: true })!;
    const f = contractFields(b ?? {});
    if (!f.counterparty) throw new BadRequestException('counterparty required');
    if (!f.starts_on) throw new BadRequestException('starts_on required');
    if (f.installments !== null && (f.periodic_amount === null || f.period === null)) throw new BadRequestException('installments need periodic_amount and period');
    if (f.coverage && kind !== 'insurance') throw new BadRequestException('coverage is for insurance only');
    return this.db.withTenant(a, async (c) => {
      await assetOr404(c, id);
      const cid = randomUUID();
      try {
        const r = await c.query(
          `INSERT INTO fleet.asset_contract (id, tenant_id, asset_id, kind, counterparty, ref_no, starts_on, ends_on, currency, principal, down_payment,
             periodic_amount, period, installments, first_due_on, coverage, deductible, notes, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9,'KWD'),$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING ${CT_COLS}`,
          [cid, a.tenantId, id, kind, f.counterparty, f.ref_no, f.starts_on, f.ends_on, f.currency, f.principal, f.down_payment,
           f.periodic_amount, f.period, f.installments, f.first_due_on, f.coverage, f.deductible, f.notes, a.userId]);
        await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: `asset.contract_added`, targetType: 'asset', targetId: id, after: r.rows[0] });
        return r.rows[0];
      } catch (e) { return pgToHttp(e); }
    });
  }

  /** Contracts that end within N days (default 30), or have an unpaid installment past its due date. */
  @Get('asset-contracts/attention')
  @Perm('fleet:read')
  async attention(@Auth() a: AuthContext, @Query('days') days?: string) {
    needMoney(a);
    const d = days === undefined ? 30 : Number(days);
    if (!Number.isInteger(d) || d < 0 || d > 365) throw new BadRequestException('days must be 0-365');
    const today = kuwaitToday();
    return this.db.withTenant(a, async (c) => {
      const rows = (await c.query(
        `SELECT ${CT_COLS.split(', ').map((x) => `k.${x.trim()}`).join(', ')}, x.plate_no
           FROM fleet.asset_contract k JOIN fleet.asset x ON x.id = k.asset_id
          WHERE k.status = 'active' AND ((k.ends_on IS NOT NULL AND k.ends_on <= $1::date + $2::int) OR k.installments IS NOT NULL)
          ORDER BY k.ends_on NULLS LAST LIMIT 1000`, [today, d])).rows;
      const paid = await payments(c, rows.map((x) => x.id));
      const out = [];
      for (const x of rows) {
        const s = schedule(x, paid.get(x.id) ?? [], today);
        const ending = x.ends_on !== null && x.ends_on <= addDays(today, d);
        if (!ending && !s?.overdue_count) continue;
        out.push({ ...x, ending, expired: x.ends_on !== null && x.ends_on < today, overdue_count: s?.overdue_count ?? 0, next_due: s?.next_due ?? null });
      }
      return { data: out };
    });
  }

  @Get('asset-contracts/:id')
  @Perm('fleet:read')
  async contract(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    needMoney(a);
    return this.db.withTenant(a, async (c) => {
      const x = (await c.query(`SELECT ${CT_COLS} FROM fleet.asset_contract WHERE id = $1 AND asset_id IN (SELECT id FROM fleet.asset)`, [id])).rows[0];
      if (!x) throw new NotFoundException();
      const paid = (await payments(c, [id])).get(id) ?? [];
      return { ...x, schedule: schedule(x, paid, kuwaitToday()), payments: paid };
    });
  }

  /** Ends or cancels a contract, or corrects its end date, reference or notes. Amounts and schedule are fixed once created. */
  @Patch('asset-contracts/:id')
  @Perm('fleet:write')
  async updateContract(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    needMoney(a);
    const status = v.oneOf(b?.status, 'status', ['ended', 'canceled'] as const);
    const endedOn = v.date(b?.ended_on, 'ended_on');
    const f = contractFields(b ?? {});
    return this.db.withTenant(a, async (c) => {
      const before = (await c.query(`SELECT ${CT_COLS} FROM fleet.asset_contract WHERE id = $1 AND asset_id IN (SELECT id FROM fleet.asset) FOR UPDATE`, [id])).rows[0];
      if (!before) throw new NotFoundException();
      if (status && before.status !== 'active') throw new ConflictException('contract_closed');
      try {
        const r = await c.query(
          `UPDATE fleet.asset_contract SET status = COALESCE($2, status),
             ended_on = CASE WHEN $2::text IS NULL THEN ended_on ELSE COALESCE($3::date, $7::date) END,
             ends_on = COALESCE($4, ends_on), ref_no = COALESCE($5, ref_no), notes = COALESCE($6, notes)
           WHERE id = $1 RETURNING ${CT_COLS}`,
          [id, status, endedOn, f.ends_on, f.ref_no, f.notes, kuwaitToday()]);
        await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: status ? `asset.contract_${status}` : 'asset.contract_updated',
          targetType: 'asset', targetId: before.asset_id, before, after: r.rows[0] });
        return r.rows[0];
      } catch (e) { return pgToHttp(e); }
    });
  }

  /** Records one installment as paid. The same installment twice is a 409. */
  @Post('asset-contracts/:id/payments')
  @Perm('fleet:write')
  async pay(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    needMoney(a);
    const no = v.int(b?.installment_no, 'installment_no', 1, 600);
    const paidOn = v.date(b?.paid_on, 'paid_on') ?? kuwaitToday();
    const amount = v.money(b?.amount, 'amount', { positive: true });
    const reference = v.str(b?.reference, 'reference', { max: 60 });
    if (no === null) throw new BadRequestException('installment_no required');
    return this.db.withTenant(a, async (c) => {
      const x = (await c.query(`SELECT ${CT_COLS} FROM fleet.asset_contract WHERE id = $1 AND asset_id IN (SELECT id FROM fleet.asset) FOR UPDATE`, [id])).rows[0];
      if (!x) throw new NotFoundException();
      if (x.status === 'canceled') throw new ConflictException('contract_closed');
      const n = x.period === 'once' ? 1 : x.installments;
      if (!n || no > n) throw new BadRequestException('installment_no outside the schedule');
      const r = await c.query(
        `INSERT INTO fleet.contract_payment (tenant_id, contract_id, installment_no, paid_on, amount, reference, recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING installment_no, paid_on::text, amount::float8, reference`,
        [a.tenantId, id, no, paidOn, amount ?? x.periodic_amount, reference, a.userId]);
      if (!r.rows[0]) throw new ConflictException('installment_already_paid');
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'asset.installment_paid', targetType: 'asset', targetId: x.asset_id,
        after: { contract_id: id, ...r.rows[0] } });
      const paid = (await payments(c, [id])).get(id) ?? [];
      return { payment: r.rows[0], schedule: schedule(x, paid, kuwaitToday()) };
    });
  }
}

function addDays(d: string, n: number): string {
  return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
}

/** Names of the fields that differ between two audit snapshots. */
function changed(b: unknown, af: unknown): string[] {
  const x = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
  const y = (af && typeof af === 'object' ? af : {}) as Record<string, unknown>;
  const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
  return [...keys].filter((k) => !['updated_at', 'created_at', 'id'].includes(k) && JSON.stringify(x[k]) !== JSON.stringify(y[k])).slice(0, 20);
}

/** Runs queries one after another on the same client (a pg client runs one query at a time). */
async function inOrder<T>(fns: (() => Promise<T>)[]): Promise<T[]> {
  const out: T[] = [];
  for (const f of fns) out.push(await f());
  return out;
}
