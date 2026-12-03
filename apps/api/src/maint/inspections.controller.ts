import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AuthContext, AuthGuard, Perm } from '../auth/auth.guard';
import { Auth } from '../auth/auth.decorator';
import { DbService } from '../db/db.service';
import { audit } from '../common/audit';
import { hasPermission } from '../common/permissions';
import { pgToHttp, v } from '../common/validate';
import { BUILTIN_CHECKLIST, CheckItem, evaluate, readItems } from './inspection';
import { openWorkOrder, returnToService } from './maintenance.controller';

const KINDS = ['pre_trip', 'post_trip', 'periodic'] as const;
type Kind = (typeof KINDS)[number];
const OPEN = `('open','assessed','approved','repaired')`;
const INS_COLS = `i.id, i.asset_id, a.plate_no, i.kind, i.template_id, i.worker_id, w.display_name AS worker_name, i.shift_id, i.results, i.passed,
  i.critical_failed, i.failed_count, i.odometer_km, i.signed_name, i.photo_ids, i.note, i.performed_at, i.reviewed_at, i.review_note,
  (SELECT display_name FROM org.app_user u WHERE u.id = i.reviewed_by) AS reviewed_by_name`;
const DEF_COLS = `d.id, d.asset_id, a.plate_no, a.status AS asset_status, d.inspection_id, d.item_code, d.description, d.severity, d.status,
  d.reported_at, (SELECT display_name FROM org.app_user u WHERE u.id = d.reported_by) AS reported_by_name,
  d.assessed_at, d.estimate_cost::text, d.approved_at, d.work_order_id, wo.number AS work_order_number, wo.status AS work_order_status,
  d.qc_at, d.qc_note, d.closed_at, d.close_reason, d.deferred_until::text`;

/** The checklist for this vehicle: the company's newest active template of that kind for its type, else the built-in one. */
async function checklist(c: PoolClient, assetType: string, kind: Kind, templateId: string | null) {
  const t = (await c.query(
    `SELECT id, name, items FROM maint.inspection_template
      WHERE active AND kind = $1 AND (asset_types IS NULL OR $2 = ANY(asset_types)) AND ($3::uuid IS NULL OR id = $3)
      ORDER BY (asset_types IS NOT NULL) DESC, created_at DESC LIMIT 1`, [kind, assetType, templateId])).rows[0];
  if (templateId && !t) throw new BadRequestException('unknown or inactive template_id for this vehicle');
  return t ? { template_id: t.id as string, name: t.name as string, items: t.items as CheckItem[] } : { template_id: null, name: 'الفحص الأساسي', items: BUILTIN_CHECKLIST };
}

async function settings(c: PoolClient) {
  return (await c.query(`SELECT require_pre_trip, pre_trip_valid_hours FROM maint.fleet_settings`)).rows[0] ?? { require_pre_trip: false, pre_trip_valid_hours: 12 };
}

/** A recent pre-trip inspection of this vehicle with no critical failure (what a shift start needs when the company requires it). */
export async function preTripMissing(c: PoolClient, assetId: string): Promise<boolean> {
  const s = await settings(c);
  if (!s.require_pre_trip) return false;
  return !(await c.query(
    `SELECT 1 FROM maint.inspection WHERE asset_id = $1 AND kind = 'pre_trip' AND critical_failed = 0
        AND performed_at >= now() - make_interval(hours => $2::int)`, [assetId, s.pre_trip_valid_hours])).rowCount;
}

interface Body0 { assetId: string; kind: Kind; templateId: string | null; results: unknown; odometer: number | null; signedName: string; note: string | null; photos: string[] | null; op: string | null; performedAt: Date }

function readInspection(b: Record<string, unknown>): Omit<Body0, 'signedName'> & { signedName: string | null } {
  const photos = b.photo_ids;
  if (photos !== undefined && photos !== null && (!Array.isArray(photos) || photos.length > 10)) throw new BadRequestException('photo_ids must be up to 10 ids');
  const performedAt = v.ts(b.performed_at, 'performed_at') ?? new Date();
  if (Math.abs(Date.now() - performedAt.getTime()) > 7 * 86400e3) throw new BadRequestException('performed_at out of range');
  return {
    assetId: v.uuid(b.asset_id, 'asset_id', { required: true })!,
    kind: v.oneOf(b.kind, 'kind', KINDS) ?? 'pre_trip',
    templateId: v.uuid(b.template_id, 'template_id'),
    results: b.results,
    odometer: v.int(b.odometer_km, 'odometer_km', 0, 10_000_000),
    signedName: v.str(b.signed_name, 'signed_name', { max: 120 }),
    note: v.str(b.note, 'note', { max: 500 }),
    photos: photos ? (photos as unknown[]).map((p, i) => v.uuid(p, `photo_ids[${i}]`)!) : null,
    op: v.uuid(b.client_op_id, 'client_op_id'),
    performedAt,
  };
}

@Controller('v1')
@UseGuards(AuthGuard)
export class InspectionsController {
  constructor(private readonly db: DbService) {}

  // ---- settings and templates ----

  @Get('fleet-settings')
  @Perm('fleet:read')
  getSettings(@Auth() a: AuthContext) {
    return this.db.withTenant(a, (c) => settings(c));
  }

  @Put('fleet-settings')
  @Perm('org:write')
  putSettings(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const req = v.bool(b?.require_pre_trip, 'require_pre_trip');
    const hours = v.int(b?.pre_trip_valid_hours, 'pre_trip_valid_hours', 1, 72);
    return this.db.withTenant(a, async (c) => {
      const before = await settings(c);
      const r = await c.query(
        `INSERT INTO maint.fleet_settings (tenant_id, require_pre_trip, pre_trip_valid_hours, updated_by) VALUES ($1, COALESCE($2,false), COALESCE($3,12), $4)
         ON CONFLICT (tenant_id) DO UPDATE SET require_pre_trip = COALESCE($2, maint.fleet_settings.require_pre_trip),
           pre_trip_valid_hours = COALESCE($3, maint.fleet_settings.pre_trip_valid_hours), updated_at = now(), updated_by = $4
         RETURNING require_pre_trip, pre_trip_valid_hours`, [a.tenantId, req, hours, a.userId]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'fleet_settings.updated', targetType: 'tenant', targetId: a.tenantId, before, after: r.rows[0] });
      return r.rows[0];
    });
  }

  @Get('inspection-templates')
  @Perm('fleet:read')
  templates(@Auth() a: AuthContext) {
    return this.db.withTenant(a, async (c) => ({
      builtin: { name: 'الفحص الأساسي', items: BUILTIN_CHECKLIST },
      data: (await c.query(`SELECT id, name, kind, asset_types, items, active, created_at FROM maint.inspection_template ORDER BY active DESC, name`)).rows,
    }));
  }

  @Post('inspection-templates')
  @Perm('fleet:write')
  createTemplate(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const name = v.str(b?.name, 'name', { required: true, max: 80 });
    const kind = v.oneOf(b?.kind, 'kind', KINDS) ?? 'pre_trip';
    const items = readItems(b?.items);
    const types = b?.asset_types === undefined || b?.asset_types === null ? null : b.asset_types;
    if (types !== null && (!Array.isArray(types) || !types.length || types.length > 30 || types.some((t) => typeof t !== 'string' || !/^[a-z_]{2,20}$/.test(t)))) throw new BadRequestException('asset_types must be a list of vehicle types');
    return this.db.withTenant(a, async (c) => {
      const id = randomUUID();
      const r = await c.query(
        `INSERT INTO maint.inspection_template (id, tenant_id, name, kind, asset_types, items, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id, name, kind, asset_types, items, active, created_at`, [id, a.tenantId, name, kind, types, JSON.stringify(items), a.userId]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'inspection_template.created', targetType: 'inspection_template', targetId: id, after: r.rows[0] });
      return r.rows[0];
    });
  }

  /** Rename, switch off, or replace the items (past inspections keep the items they were done with). */
  @Patch('inspection-templates/:id')
  @Perm('fleet:write')
  updateTemplate(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const name = v.str(b?.name, 'name', { max: 80 });
    const active = v.bool(b?.active, 'active');
    const items = b?.items === undefined ? null : readItems(b.items);
    return this.db.withTenant(a, async (c) => {
      const r = await c.query(
        `UPDATE maint.inspection_template SET name = COALESCE($2, name), active = COALESCE($3, active), items = COALESCE($4::jsonb, items)
          WHERE id = $1 RETURNING id, name, kind, asset_types, items, active, created_at`, [id, name, active, items && JSON.stringify(items)]);
      if (!r.rows[0]) throw new NotFoundException();
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'inspection_template.updated', targetType: 'inspection_template', targetId: id, after: r.rows[0] });
      return r.rows[0];
    });
  }

  // ---- inspections ----

  @Get('inspections')
  @Perm('fleet:read')
  list(@Auth() a: AuthContext, @Query('asset_id') asset?: string, @Query('failed') failed?: string, @Query('before') before?: string) {
    const as = v.uuid(asset, 'asset_id');
    const cur = v.ts(before, 'before');
    return this.db.withTenant(a, async (c) => ({
      data: (await c.query(
        `SELECT ${INS_COLS} FROM maint.inspection i JOIN fleet.asset a ON a.id = i.asset_id LEFT JOIN workforce.worker w ON w.id = i.worker_id
          WHERE ($1::uuid IS NULL OR i.asset_id = $1) AND ($2::boolean IS NOT TRUE OR NOT i.passed) AND ($3::timestamptz IS NULL OR i.performed_at < $3)
          ORDER BY i.performed_at DESC LIMIT 100`, [as, failed === 'true', cur])).rows,
    }));
  }

  @Get('inspections/:id')
  @Perm('fleet:read')
  async get(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.db.withTenant(a, (c) => this.inspection(c, id));
  }

  private async inspection(c: PoolClient, id: string) {
    const i = (await c.query(`SELECT ${INS_COLS} FROM maint.inspection i JOIN fleet.asset a ON a.id = i.asset_id LEFT JOIN workforce.worker w ON w.id = i.worker_id WHERE i.id = $1`, [id])).rows[0];
    if (!i) throw new NotFoundException();
    i.defects = (await c.query(`SELECT ${DEF_COLS} FROM maint.defect d JOIN fleet.asset a ON a.id = d.asset_id LEFT JOIN maint.work_order wo ON wo.id = d.work_order_id WHERE d.inspection_id = $1`, [id])).rows;
    return i;
  }

  /** An inspection by office or workshop staff (a mechanic's periodic check, a supervisor's check at the gate). */
  @Post('inspections')
  @Perm('fleet:write')
  create(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const f = readInspection(b ?? {});
    if (!f.signedName) throw new BadRequestException('signed_name required');
    return this.db.withTenant(a, (c) => this.record(c, a, { ...f, signedName: f.signedName! }, null, null));
  }

  /** The supervisor's review, once. */
  @Post('inspections/:id/review')
  @HttpCode(200)
  @Perm('fleet:write')
  review(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const note = v.str(b?.note, 'note', { max: 300 });
    return this.db.withTenant(a, async (c) => {
      const r = await c.query(`UPDATE maint.inspection SET reviewed_by = $2, reviewed_at = now(), review_note = $3 WHERE id = $1 AND reviewed_at IS NULL RETURNING id`, [id, a.userId, note]);
      if (!r.rowCount) {
        if (!(await c.query('SELECT 1 FROM maint.inspection WHERE id = $1', [id])).rowCount) throw new NotFoundException();
        throw new ConflictException('already_reviewed');
      }
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'inspection.reviewed', targetType: 'asset', targetId: (await c.query('SELECT asset_id FROM maint.inspection WHERE id = $1', [id])).rows[0].asset_id, after: { inspection_id: id, note } });
      return this.inspection(c, id);
    });
  }

  /** The checklist that applies to a vehicle, for an inspection recorded from the office or the workshop. */
  @Get('inspection-checklist')
  @Perm('fleet:read')
  staffChecklist(@Auth() a: AuthContext, @Query('asset_id') asset?: string, @Query('kind') kind?: string) {
    const as = v.uuid(asset, 'asset_id', { required: true })!;
    const k = v.oneOf(kind, 'kind', KINDS) ?? 'pre_trip';
    return this.db.withTenant(a, async (c) => {
      const x = (await c.query(`SELECT asset_type FROM fleet.asset WHERE id = $1`, [as])).rows[0];
      if (!x) throw new NotFoundException();
      return { ...(await checklist(c, x.asset_type, k, null)), kind: k };
    });
  }

  // ---- driver ----

  /** What the driver checks for this vehicle, whether the company requires it, and the last inspection. */
  @Get('driver/inspection-checklist')
  @Perm('shift:own')
  driverChecklist(@Auth() a: AuthContext, @Query('asset_id') asset?: string, @Query('kind') kind?: string) {
    const as = v.uuid(asset, 'asset_id', { required: true })!;
    const k = v.oneOf(kind, 'kind', KINDS) ?? 'pre_trip';
    return this.db.withTenant(a, async (c) => {
      const x = (await c.query(`SELECT asset_type, status FROM fleet.asset WHERE id = $1`, [as])).rows[0];
      if (!x) throw new NotFoundException();
      const s = await settings(c);
      const last = (await c.query(`SELECT performed_at, passed, critical_failed FROM maint.inspection WHERE asset_id = $1 AND kind = $2 ORDER BY performed_at DESC LIMIT 1`, [as, k])).rows[0] ?? null;
      return { ...(await checklist(c, x.asset_type, k, null)), kind: k, required: k === 'pre_trip' && s.require_pre_trip, valid_hours: s.pre_trip_valid_hours,
        recent_ok: k === 'pre_trip' ? !(await preTripMissing(c, as)) && !!last : false, last, vehicle_status: x.status };
    });
  }

  /** The driver's inspection, idempotent on client_op_id; signed with the driver's name. */
  @Post('driver/inspections')
  @Perm('shift:own')
  driverInspect(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const f = readInspection(b ?? {});
    if (!f.op) throw new BadRequestException('client_op_id required');
    if (b?.confirmed !== true) throw new BadRequestException('confirmed must be true (the driver confirms the checks)');
    return this.db.withTenant(a, async (c) => {
      const w = (await c.query(`SELECT id, display_name FROM workforce.worker WHERE user_id = $1 AND status <> 'left' LIMIT 1`, [a.userId])).rows[0];
      if (!w) throw new ForbiddenException('not a worker of this company');
      const shift = (await c.query(`SELECT id FROM shift.shift WHERE worker_id = $1 AND ended_at IS NULL LIMIT 1`, [w.id])).rows[0];
      return this.record(c, a, { ...f, signedName: w.display_name || 'السائق' }, w.id, shift?.id ?? null);
    });
  }

  private async record(c: PoolClient, a: AuthContext, f: Body0, workerId: string | null, shiftId: string | null) {
    if (f.op) {
      const prior = (await c.query(`SELECT id, performed_by FROM maint.inspection WHERE client_op_id = $1`, [f.op])).rows[0];
      if (prior) {
        if (prior.performed_by !== a.userId) throw new ConflictException('client_op_id already used');
        return this.inspection(c, prior.id);
      }
    }
    const x = (await c.query(`SELECT asset_type, status, odometer_km FROM fleet.asset WHERE id = $1 FOR UPDATE`, [f.assetId])).rows[0];
    if (!x) throw new NotFoundException('vehicle not found');
    if (x.status === 'retired') throw new ConflictException('vehicle is retired');
    if (f.photos?.length) {
      const n = (await c.query(`SELECT count(*)::int AS n FROM ops.file_blob WHERE id = ANY($1::uuid[])`, [f.photos])).rows[0].n;
      if (n !== new Set(f.photos).size) throw new BadRequestException('unknown photo_ids');
    }
    const cl = await checklist(c, x.asset_type, f.kind, f.templateId);
    const ev = evaluate(cl.items, f.results);
    const id = randomUUID();
    try {
      await c.query(
        `INSERT INTO maint.inspection (id, tenant_id, asset_id, kind, template_id, worker_id, shift_id, results, passed, critical_failed, failed_count,
           odometer_km, signed_name, photo_ids, note, performed_by, performed_at, client_op_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [id, a.tenantId, f.assetId, f.kind, cl.template_id, workerId, shiftId, JSON.stringify(ev.results), ev.passed, ev.critical_failed, ev.failed.length,
         f.odometer, f.signedName, f.photos, f.note, a.userId, f.performedAt, f.op]);
    } catch (e) { return pgToHttp(e); }
    if (f.odometer !== null) await c.query(`UPDATE fleet.asset SET odometer_km = GREATEST(COALESCE(odometer_km, 0), $2) WHERE id = $1`, [f.assetId, f.odometer]);
    // each failed item is a defect; a critical one takes the vehicle off the road (database trigger)
    for (const r of ev.failed) {
      await c.query(
        `INSERT INTO maint.defect (id, tenant_id, asset_id, inspection_id, item_code, description, severity, reported_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [randomUUID(), a.tenantId, f.assetId, id, r.code, r.note ? `${r.label}: ${r.note}` : r.label, r.severity, a.userId]);
    }
    await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: ev.critical_failed ? 'inspection.failed_critical' : 'inspection.recorded', targetType: 'asset', targetId: f.assetId,
      after: { inspection_id: id, kind: f.kind, passed: ev.passed, failed: ev.failed.map((r) => r.code) } });
    return this.inspection(c, id);
  }

  // ---- defects (corrective maintenance) ----

  @Get('defects')
  @Perm('fleet:read')
  defects(@Auth() a: AuthContext, @Query('status') status?: string, @Query('asset_id') asset?: string) {
    const st = v.oneOf(status, 'status', ['open', 'closed', 'all'] as const) ?? 'open';
    const as = v.uuid(asset, 'asset_id');
    return this.db.withTenant(a, async (c) => ({
      data: (await c.query(
        `SELECT ${DEF_COLS} FROM maint.defect d JOIN fleet.asset a ON a.id = d.asset_id LEFT JOIN maint.work_order wo ON wo.id = d.work_order_id
          WHERE ($1 = 'all' OR ($1 = 'open') = (d.status IN ${OPEN})) AND ($2::uuid IS NULL OR d.asset_id = $2)
          ORDER BY (d.severity = 'critical') DESC, d.reported_at DESC LIMIT 300`, [st, as])).rows,
    }));
  }

  /** A fault reported by office or workshop staff. */
  @Post('defects')
  @Perm('fleet:write')
  report(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const asset = v.uuid(b?.asset_id, 'asset_id', { required: true });
    const desc = v.str(b?.description, 'description', { required: true, max: 500 });
    const sev = v.oneOf(b?.severity, 'severity', ['critical', 'major', 'minor'] as const, { required: true });
    return this.db.withTenant(a, async (c) => {
      const x = (await c.query(`SELECT status FROM fleet.asset WHERE id = $1 FOR UPDATE`, [asset])).rows[0];
      if (!x) throw new NotFoundException('vehicle not found');
      const id = randomUUID();
      await c.query(`INSERT INTO maint.defect (id, tenant_id, asset_id, description, severity, reported_by) VALUES ($1,$2,$3,$4,$5,$6)`, [id, a.tenantId, asset, desc, sev, a.userId]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'defect.reported', targetType: 'asset', targetId: asset!, after: { defect_id: id, severity: sev, description: desc } });
      return this.defect(c, id);
    });
  }

  @Get('defects/:id')
  @Perm('fleet:read')
  getDefect(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.db.withTenant(a, async (c) => {
      const d = await this.defect(c, id);
      if (!d) throw new NotFoundException();
      return d;
    });
  }

  /** Assessment: confirms or changes the severity and estimates the cost. Lowering a critical defect is for administrators (org:write). */
  @Post('defects/:id/assess')
  @HttpCode(200)
  @Perm('fleet:write')
  assess(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const sev = v.oneOf(b?.severity, 'severity', ['critical', 'major', 'minor'] as const);
    const est = v.money(b?.estimate_cost, 'estimate_cost');
    const note = v.str(b?.note, 'note', { max: 300 });
    return this.step(a, id, ['open', 'assessed'], async (c, d) => {
      if (d.severity === 'critical' && sev && sev !== 'critical') {
        if (!hasPermission(a.permissions, 'org:write')) throw new ForbiddenException('lowering_critical_needs_admin');
        if (!note) throw new BadRequestException('note required to lower a critical defect');
      }
      await c.query(`UPDATE maint.defect SET status = 'assessed', severity = COALESCE($2, severity), estimate_cost = COALESCE($3, estimate_cost),
                       assessed_by = $4, assessed_at = now() WHERE id = $1`, [id, sev, est, a.userId]);
      if (d.severity === 'critical' && sev && sev !== 'critical') await returnToService(c, d.asset_id);
      return { action: 'defect.assessed', extra: { severity: sev ?? d.severity, note } };
    });
  }

  /** Approval: opens a corrective work order (or joins an open one of the same vehicle). A critical defect keeps the vehicle off the road. */
  @Post('defects/:id/approve')
  @HttpCode(200)
  @Perm('fleet:write')
  approve(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const woId = v.uuid(b?.work_order_id, 'work_order_id');
    const vendor = v.str(b?.vendor, 'vendor', { max: 200 });
    return this.step(a, id, ['open', 'assessed'], async (c, d) => {
      let wo = woId;
      if (wo) {
        const w = (await c.query(`SELECT asset_id, status FROM maint.work_order WHERE id = $1 FOR UPDATE`, [wo])).rows[0];
        if (!w || w.asset_id !== d.asset_id) throw new BadRequestException('work order is for another vehicle');
        if (!['open', 'in_progress'].includes(w.status)) throw new ConflictException(`work order is ${w.status}`);
      } else {
        wo = await openWorkOrder(c, a.tenantId, a.userId, { assetId: d.asset_id, kind: 'corrective', description: d.description, vendor, outOfService: d.severity === 'critical' });
      }
      await c.query(`UPDATE maint.defect SET status = 'approved', work_order_id = $2, approved_by = $3, approved_at = now() WHERE id = $1`, [id, wo, a.userId]);
      return { action: 'defect.approved', extra: { work_order_id: wo } };
    });
  }

  /** Quality check after the repair: passed returns the vehicle to service (when nothing else holds it); failed sends it back for assessment. */
  @Post('defects/:id/verify')
  @HttpCode(200)
  @Perm('fleet:write')
  verify(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const passed = v.bool(b?.passed, 'passed');
    if (passed === null) throw new BadRequestException('passed required');
    const note = v.str(b?.note, 'note', { max: 300 });
    if (!passed && !note) throw new BadRequestException('note required when the check fails');
    return this.step(a, id, ['repaired'], async (c, d) => {
      if (passed) {
        await c.query(`UPDATE maint.defect SET status = 'resolved', qc_by = $2, qc_at = now(), qc_note = $3, closed_by = $2, closed_at = now() WHERE id = $1`, [id, a.userId, note]);
        await returnToService(c, d.asset_id);
      } else {
        await c.query(`UPDATE maint.defect SET status = 'assessed', qc_by = $2, qc_at = now(), qc_note = $3 WHERE id = $1`, [id, a.userId, note]);
      }
      return { action: passed ? 'defect.resolved' : 'defect.qc_failed', extra: { note } };
    });
  }

  /** Defer a non-critical defect to a date, with a reason. */
  @Post('defects/:id/defer')
  @HttpCode(200)
  @Perm('fleet:write')
  defer(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const until = v.date(b?.until, 'until');
    const reason = v.str(b?.reason, 'reason', { required: true, max: 300 });
    if (!until) throw new BadRequestException('until required');
    return this.step(a, id, ['open', 'assessed'], async (c, d) => {
      if (d.severity === 'critical') throw new ConflictException('critical_defect_cannot_be_deferred');
      await c.query(`UPDATE maint.defect SET status = 'deferred', deferred_until = $2, close_reason = $3, closed_by = $4, closed_at = now() WHERE id = $1`, [id, until, reason, a.userId]);
      return { action: 'defect.deferred', extra: { until, reason } };
    });
  }

  /** Not a defect after all. Dismissing a critical one is for administrators (org:write) and needs a reason. */
  @Post('defects/:id/dismiss')
  @HttpCode(200)
  @Perm('fleet:write')
  dismiss(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const reason = v.str(b?.reason, 'reason', { required: true, max: 300 });
    return this.step(a, id, ['open', 'assessed'], async (c, d) => {
      if (d.severity === 'critical' && !hasPermission(a.permissions, 'org:write')) throw new ForbiddenException('dismissing_critical_needs_admin');
      await c.query(`UPDATE maint.defect SET status = 'dismissed', close_reason = $2, closed_by = $3, closed_at = now() WHERE id = $1`, [id, reason, a.userId]);
      if (d.severity === 'critical') await returnToService(c, d.asset_id);
      return { action: 'defect.dismissed', extra: { reason } };
    });
  }

  private async step(a: AuthContext, id: string, from: string[],
    fn: (c: PoolClient, d: { id: string; asset_id: string; severity: string; status: string; description: string }) => Promise<{ action: string; extra: Record<string, unknown> }>) {
    return this.db.withTenant(a, async (c) => {
      const d = (await c.query(`SELECT id, asset_id, severity, status, description FROM maint.defect WHERE id = $1 FOR UPDATE`, [id])).rows[0];
      if (!d) throw new NotFoundException();
      if (!from.includes(d.status)) throw new ConflictException(`defect is ${d.status}`);
      const r = await fn(c, d);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: r.action, targetType: 'asset', targetId: d.asset_id, after: { defect_id: id, ...r.extra } });
      return this.defect(c, id);
    });
  }

  private async defect(c: PoolClient, id: string) {
    return (await c.query(`SELECT ${DEF_COLS} FROM maint.defect d JOIN fleet.asset a ON a.id = d.asset_id LEFT JOIN maint.work_order wo ON wo.id = d.work_order_id WHERE d.id = $1`, [id])).rows[0] ?? null;
  }
}
