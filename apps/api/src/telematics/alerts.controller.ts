import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import { audit } from '../common/audit';
import { pgToHttp, v } from '../common/validate';
import { AuthContext, AuthGuard, Perm } from '../auth/auth.guard';
import { Auth } from '../auth/auth.decorator';
import { detectTrips } from './trips';

export const RULE_KINDS = ['overspeed', 'geofence_enter', 'geofence_exit', 'device_offline', 'low_voltage', 'unplug', 'after_hours'] as const;
const GEOFENCE_COLS = `id, name, kind, radius_m, active, created_at, ST_Y(center::geometry) AS lat, ST_X(center::geometry) AS lng,
  ST_AsGeoJSON(area::geometry, 6)::jsonb AS area, round(ST_Area(area))::bigint AS area_m2`;
const RULE_COLS = `r.id, r.name, r.kind, r.threshold::float AS threshold, r.geofence_id, g.name AS geofence_name, r.asset_ids, r.params, r.cooldown_min, r.active, r.created_at`;
const HM = /^([01]\d|2[0-3]):([0-5]\d)$/;

function latLng(val: unknown, field: string): [number, number] {
  if (!Array.isArray(val) || val.length !== 2 || val.some((x) => typeof x !== 'number' || !Number.isFinite(x))) throw new BadRequestException(`${field} must be [lat, lng]`);
  const [lat, lng] = val as number[];
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) throw new BadRequestException(`${field} out of range`);
  return [lat, lng];
}

/** Geofences, alert rules, alerts, and trips from vehicle telemetry. */
@Controller('v1')
@UseGuards(AuthGuard)
export class AlertsController {
  constructor(private readonly db: DbService) {}

  // ---------- geofences ----------
  @Get('geofences')
  @Perm('fleet:read')
  geofences(@Auth() a: AuthContext) {
    return this.db.withTenant(a, async (c) => ({ data: (await c.query(`SELECT ${GEOFENCE_COLS} FROM fleet.geofence ORDER BY active DESC, name LIMIT 1000`)).rows }));
  }

  /** A circle {kind: circle, center: [lat, lng], radius_m} or a polygon {kind: polygon, points: [[lat, lng], ...]} (3-200 corners). */
  @Post('geofences')
  @Perm('fleet:write')
  createGeofence(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const name = v.str(b?.name, 'name', { required: true, max: 80 })!;
    const kind = v.oneOf(b.kind, 'kind', ['circle', 'polygon'] as const, { required: true })!;
    let center: [number, number] | null = null, radius: number | null = null, ring: [number, number][] = [];
    if (kind === 'circle') {
      center = latLng(b.center, 'center');
      radius = v.int(b.radius_m, 'radius_m', 20, 50_000);
      if (radius === null) throw new BadRequestException('radius_m required');
    } else {
      if (!Array.isArray(b.points) || b.points.length < 3 || b.points.length > 200) throw new BadRequestException('points must be 3-200 [lat, lng] corners');
      ring = b.points.map((p, i) => latLng(p, `points[${i}]`));
    }
    return this.db.withTenant(a, async (c) => {
      const id = randomUUID();
      const wkt = ring.length ? `POLYGON((${[...ring, ring[0]].map(([la, ln]) => `${ln} ${la}`).join(', ')}))` : null;
      if (wkt && !(await c.query('SELECT ST_IsValid(ST_GeomFromText($1, 4326)) AS ok', [wkt])).rows[0].ok) throw new BadRequestException('the polygon crosses itself');
      await c.query(
        `INSERT INTO fleet.geofence (id, tenant_id, name, kind, center, radius_m, area, created_by)
         VALUES ($1, $2, $3, $4,
                 CASE WHEN $5::float8 IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($6::float8, $5::float8), 4326)::geography END, $7::int,
                 CASE WHEN $8::text IS NULL THEN ST_Buffer(ST_SetSRID(ST_MakePoint($6::float8, $5::float8), 4326)::geography, $7::int::float8, 'quad_segs=16')
                      ELSE ST_GeomFromText($8, 4326)::geography END, $9)`,
        [id, a.tenantId, name, kind, center?.[0] ?? null, center?.[1] ?? null, radius, wkt, a.userId])
        .catch((e) => { if ((e as { code?: string }).code === '23505') throw new ConflictException('name_taken'); pgToHttp(e); });
      const row = (await c.query(`SELECT ${GEOFENCE_COLS} FROM fleet.geofence WHERE id = $1`, [id])).rows[0];
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'geofence.created', targetType: 'geofence', targetId: id, after: { name, kind, radius_m: radius, center } });
      return row;
    });
  }

  @Patch('geofences/:id')
  @Perm('fleet:write')
  updateGeofence(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const name = v.str(b?.name, 'name', { max: 80 });
    if (b?.active !== undefined && typeof b.active !== 'boolean') throw new BadRequestException('active must be true or false');
    return this.db.withTenant(a, async (c) => {
      const before = (await c.query(`SELECT ${GEOFENCE_COLS} FROM fleet.geofence WHERE id = $1`, [id])).rows[0];
      if (!before) throw new NotFoundException();
      await c.query(`UPDATE fleet.geofence SET name = COALESCE($2, name), active = COALESCE($3, active) WHERE id = $1`, [id, name, b.active ?? null])
        .catch((e) => { if ((e as { code?: string }).code === '23505') throw new ConflictException('name_taken'); pgToHttp(e); });
      const after = (await c.query(`SELECT ${GEOFENCE_COLS} FROM fleet.geofence WHERE id = $1`, [id])).rows[0];
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'geofence.updated', targetType: 'geofence', targetId: id,
                       before: { name: before.name, active: before.active }, after: { name: after.name, active: after.active } });
      return after;
    });
  }

  // ---------- rules ----------
  @Get('alert-rules')
  @Perm('fleet:read')
  rules(@Auth() a: AuthContext) {
    return this.db.withTenant(a, async (c) => ({
      data: (await c.query(`SELECT ${RULE_COLS} FROM fleet.alert_rule r LEFT JOIN fleet.geofence g ON g.id = r.geofence_id ORDER BY r.active DESC, r.created_at DESC LIMIT 500`)).rows,
    }));
  }

  private async ruleFields(c: PoolClient, b: Record<string, unknown>, kind: string) {
    const threshold = b.threshold === undefined || b.threshold === null ? null : Number(b.threshold);
    if (threshold !== null && (!Number.isFinite(threshold) || threshold <= 0 || threshold > 100_000)) throw new BadRequestException('threshold must be a positive number');
    const limits: Record<string, [number, number, string]> = { overspeed: [10, 250, 'km/h'], low_voltage: [1, 60, 'V'], device_offline: [5, 10_080, 'minutes'] };
    if (limits[kind]) {
      const [lo, hi, unit] = limits[kind];
      if (threshold === null || threshold < lo || threshold > hi) throw new BadRequestException(`threshold must be ${lo}-${hi} ${unit}`);
    }
    const geofenceId = v.uuid(b.geofence_id, 'geofence_id');
    if ((kind === 'geofence_enter' || kind === 'geofence_exit') && !geofenceId) throw new BadRequestException('geofence_id required');
    if (geofenceId && !(await c.query('SELECT 1 FROM fleet.geofence WHERE id = $1', [geofenceId])).rowCount) throw new NotFoundException('geofence not found');
    let assetIds: string[] | null = null;
    if (b.asset_ids !== undefined && b.asset_ids !== null) {
      if (!Array.isArray(b.asset_ids) || b.asset_ids.length < 1 || b.asset_ids.length > 500) throw new BadRequestException('asset_ids must be a list of 1-500 vehicles, or null for all');
      assetIds = [...new Set(b.asset_ids.map((x, i) => v.uuid(x, `asset_ids[${i}]`, { required: true })!))];
      const seen = (await c.query('SELECT count(*)::int AS n FROM fleet.asset WHERE id = ANY ($1::uuid[])', [assetIds])).rows[0].n;
      if (seen !== assetIds.length) throw new NotFoundException('vehicle not found');
    }
    let params: Record<string, string> = {};
    if (kind === 'after_hours') {
      const p = v.obj(b.params, 'params') ?? {};
      if (typeof p.from !== 'string' || typeof p.to !== 'string' || !HM.test(p.from) || !HM.test(p.to) || p.from === p.to) throw new BadRequestException('params.from and params.to must be HH:MM working hours');
      params = { from: p.from, to: p.to };
    }
    return {
      threshold: limits[kind] ? threshold : null, geofence_id: geofenceId, asset_ids: assetIds, params,
      cooldown_min: v.int(b.cooldown_min, 'cooldown_min', 0, 1440) ?? 10,
    };
  }

  @Post('alert-rules')
  @Perm('fleet:write')
  createRule(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const name = v.str(b?.name, 'name', { required: true, max: 80 })!;
    const kind = v.oneOf(b.kind, 'kind', RULE_KINDS, { required: true })!;
    return this.db.withTenant(a, async (c) => {
      const f = await this.ruleFields(c, b, kind);
      const id = randomUUID();
      await c.query(
        `INSERT INTO fleet.alert_rule (id, tenant_id, name, kind, threshold, geofence_id, asset_ids, params, cooldown_min, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [id, a.tenantId, name, kind, f.threshold, f.geofence_id, f.asset_ids, JSON.stringify(f.params), f.cooldown_min, a.userId]).catch(pgToHttp);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'alert_rule.created', targetType: 'alert_rule', targetId: id, after: { name, kind, ...f } });
      return (await c.query(`SELECT ${RULE_COLS} FROM fleet.alert_rule r LEFT JOIN fleet.geofence g ON g.id = r.geofence_id WHERE r.id = $1`, [id])).rows[0];
    });
  }

  /** Name, threshold, vehicles, hours, cooldown and on/off. The kind and zone stay as created. */
  @Patch('alert-rules/:id')
  @Perm('fleet:write')
  updateRule(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    if (b?.active !== undefined && typeof b.active !== 'boolean') throw new BadRequestException('active must be true or false');
    return this.db.withTenant(a, async (c) => {
      const before = (await c.query(`SELECT ${RULE_COLS} FROM fleet.alert_rule r LEFT JOIN fleet.geofence g ON g.id = r.geofence_id WHERE r.id = $1`, [id])).rows[0];
      if (!before) throw new NotFoundException();
      const merged = { threshold: before.threshold, geofence_id: before.geofence_id, asset_ids: before.asset_ids, params: before.params, cooldown_min: before.cooldown_min,
                       ...Object.fromEntries(['threshold', 'asset_ids', 'params', 'cooldown_min'].filter((k) => b[k] !== undefined).map((k) => [k, b[k]])) };
      const f = await this.ruleFields(c, merged, before.kind);
      const name = v.str(b.name, 'name', { max: 80 }) ?? before.name;
      await c.query(`UPDATE fleet.alert_rule SET name = $2, threshold = $3, asset_ids = $4, params = $5, cooldown_min = $6, active = COALESCE($7, active) WHERE id = $1`,
        [id, name, f.threshold, f.asset_ids, JSON.stringify(f.params), f.cooldown_min, b.active ?? null]).catch(pgToHttp);
      const after = (await c.query(`SELECT ${RULE_COLS} FROM fleet.alert_rule r LEFT JOIN fleet.geofence g ON g.id = r.geofence_id WHERE r.id = $1`, [id])).rows[0];
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'alert_rule.updated', targetType: 'alert_rule', targetId: id, before, after });
      return after;
    });
  }

  // ---------- alerts ----------
  /** Newest first, 100 per page; pass next_cursor as before= for the next page. */
  @Get('alerts')
  @Perm('fleet:read')
  alerts(@Auth() a: AuthContext, @Query('status') status?: string, @Query('kind') kind?: string, @Query('asset_id') assetId?: string, @Query('before') before?: string) {
    const st = v.oneOf(status ?? 'open', 'status', ['open', 'acknowledged', 'all'] as const)!;
    const k = v.oneOf(kind, 'kind', RULE_KINDS);
    const asset = v.uuid(assetId, 'asset_id');
    let cur: { t: string; id: string } | null = null;
    if (before) {
      const m = /^(.+)\|([0-9a-f-]{36})$/.exec(before);
      if (!m || Number.isNaN(Date.parse(m[1]))) throw new BadRequestException('before must be a next_cursor value');
      cur = { t: m[1], id: m[2] };
    }
    return this.db.withTenant(a, async (c) => {
      const rows = (await c.query(
        `SELECT al.id, al.kind, al.rule_id, r.name AS rule_name, al.asset_id, x.plate_no, al.occurred_at, al.value::float AS value, al.details,
                ST_Y(al.position::geometry) AS lat, ST_X(al.position::geometry) AS lng, al.acknowledged_at, al.note,
                (SELECT display_name FROM org.app_user u WHERE u.id = al.acknowledged_by) AS acknowledged_by_name
           FROM fleet.alert al JOIN fleet.asset x ON x.id = al.asset_id JOIN fleet.alert_rule r ON r.id = al.rule_id
          WHERE ($1 = 'all' OR ($1 = 'open') = (al.acknowledged_at IS NULL))
            AND ($2::text IS NULL OR al.kind = $2) AND ($3::uuid IS NULL OR al.asset_id = $3)
            AND ($4::timestamptz IS NULL OR (al.occurred_at, al.id) < ($4, $5::uuid))
          ORDER BY al.occurred_at DESC, al.id DESC LIMIT 101`, [st, k, asset, cur?.t ?? null, cur?.id ?? null])).rows;
      const page = rows.slice(0, 100);
      const last = page[page.length - 1];
      return {
        data: page,
        next_cursor: rows.length > 100 ? `${new Date(last.occurred_at).toISOString()}|${last.id}` : null,
        open: (await c.query(`SELECT count(*)::int AS n FROM fleet.alert al JOIN fleet.asset x ON x.id = al.asset_id WHERE al.acknowledged_at IS NULL`)).rows[0].n,
      };
    });
  }

  @Post('alerts/:id/ack')
  @Perm('fleet:write')
  ack(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const note = v.str(b?.note, 'note', { max: 300 });
    return this.db.withTenant(a, async (c) => {
      const r = (await c.query(
        `UPDATE fleet.alert al SET acknowledged_at = now(), acknowledged_by = $2, note = $3
          FROM fleet.asset x WHERE al.id = $1 AND x.id = al.asset_id AND al.acknowledged_at IS NULL
          RETURNING al.id, al.acknowledged_at`, [id, a.userId, note])).rows[0];
      if (!r) {
        const exists = (await c.query('SELECT 1 FROM fleet.alert al JOIN fleet.asset x ON x.id = al.asset_id WHERE al.id = $1', [id])).rowCount;
        if (!exists) throw new NotFoundException();
        throw new ConflictException('already_acknowledged');
      }
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'alert.acknowledged', targetType: 'alert', targetId: id, after: { note } });
      return r;
    });
  }

  // ---------- trips ----------
  /** Trips and stops of one day (Kuwait time) from the vehicle's tracker. */
  @Get('assets/:id/trips')
  @Perm('fleet:read')
  trips(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Query('date') date?: string) {
    const day = v.date(date, 'date') ?? new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
    const from = new Date(`${day}T00:00:00+03:00`), to = new Date(from.getTime() + 86_400_000);
    return this.db.withTenant(a, async (c) => {
      const asset = (await c.query('SELECT id, plate_no FROM fleet.asset WHERE id = $1', [id])).rows[0];
      if (!asset) throw new NotFoundException();
      const pts = (await c.query(
        `SELECT recorded_at, ST_Y(position::geometry) AS lat, ST_X(position::geometry) AS lng, speed_kmh, ignition, odometer_km
           FROM geo.telemetry_point WHERE asset_id = $1 AND recorded_at >= $2 AND recorded_at < $3 ORDER BY recorded_at LIMIT 50000`, [id, from, to])).rows;
      const r = detectTrips(pts, Math.min(Date.now(), to.getTime()));
      return {
        asset, date: day, ...r,
        totals: { trips: r.trips.length, distance_km: Math.round(r.trips.reduce((s, t) => s + t.distance_km, 0) * 100) / 100,
                  driving_minutes: r.trips.reduce((s, t) => s + t.minutes, 0), idle_minutes: r.trips.reduce((s, t) => s + t.idle_minutes, 0) },
      };
    });
  }
}
