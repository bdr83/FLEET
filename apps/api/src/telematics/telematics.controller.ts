import {
  BadRequestException, Body, ConflictException, Controller, Get, Headers, HttpCode, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query,
  UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import { audit } from '../common/audit';
import { pgToHttp, v } from '../common/validate';
import { AuthContext, AuthGuard, Perm } from '../auth/auth.guard';
import { Auth } from '../auth/auth.decorator';
import { deviceSecretMatches, newDeviceKey, parseDeviceKey, readBatch, validImei, VENDORS } from './telemetry';
import { TelematicsService } from './telematics.service';

const DEVICE_COLS = `d.id, d.vendor, d.model, d.imei, d.serial_no, d.firmware, d.sim_iccid, d.sim_msisdn, d.sim_carrier, d.status,
  d.key_prefix IS NOT NULL AS has_key, d.key_rotated_at, d.last_seen_at, d.notes, d.created_at`;
const CURRENT = `(SELECT jsonb_build_object('installation_id', i.id, 'asset_id', i.asset_id, 'plate_no', a.plate_no, 'is_primary', i.is_primary, 'installed_at', i.installed_at)
     FROM fleet.device_installation i LEFT JOIN fleet.asset a ON a.id = i.asset_id
    WHERE i.device_id = d.id AND i.removed_at IS NULL) AS installation`;
const MAX_TRACK_POINTS = 10_000;
const MAX_TRACK_DAYS = 7;

function sim(b: Record<string, unknown>) {
  const iccid = v.str(b.sim_iccid, 'sim_iccid', { max: 23 });
  if (iccid && !/^[0-9]{18,22}F?$/.test(iccid)) throw new BadRequestException('sim_iccid must be 18-22 digits');
  const msisdn = v.str(b.sim_msisdn, 'sim_msisdn', { max: 16 });
  if (msisdn && !/^\+[0-9]{8,15}$/.test(msisdn)) throw new BadRequestException('sim_msisdn must be +country number');
  return { sim_iccid: iccid, sim_msisdn: msisdn, sim_carrier: v.str(b.sim_carrier, 'sim_carrier', { max: 40 }) };
}

/** Tracking devices and SIMs, their installation on vehicles, and vehicle telemetry for the office. */
@Controller('v1')
@UseGuards(AuthGuard)
export class TelematicsController {
  constructor(private readonly db: DbService) {}

  private async device(c: PoolClient, id: string) {
    const d = (await c.query(`SELECT ${DEVICE_COLS}, ${CURRENT} FROM fleet.telematics_device d WHERE d.id = $1`, [id])).rows[0];
    if (!d) throw new NotFoundException();
    return d;
  }

  @Get('telematics/devices')
  @Perm('fleet:read')
  list(@Auth() a: AuthContext, @Query('status') status?: string) {
    const st = v.oneOf(status, 'status', ['in_stock', 'installed', 'faulty', 'retired'] as const);
    return this.db.withTenant(a, async (c) => ({
      data: (await c.query(
        `SELECT ${DEVICE_COLS}, ${CURRENT} FROM fleet.telematics_device d
          WHERE ($1::text IS NULL OR d.status = $1) ORDER BY d.status = 'retired', d.created_at DESC LIMIT 2000`, [st])).rows,
    }));
  }

  /** Registers a device. The ingestion key is returned once, here; only its hash is stored. */
  @Post('telematics/devices')
  @Perm('fleet:write')
  create(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const imei = v.str(b?.imei, 'imei', { required: true, max: 15 })!;
    if (!validImei(imei)) throw new BadRequestException('imei must be 15 digits with a valid check digit');
    const f = {
      vendor: v.oneOf(b.vendor, 'vendor', VENDORS, { required: true })!,
      model: v.str(b.model, 'model', { max: 60 }), serial_no: v.str(b.serial_no, 'serial_no', { max: 60 }),
      firmware: v.str(b.firmware, 'firmware', { max: 60 }), notes: v.str(b.notes, 'notes', { max: 500 }), ...sim(b),
    };
    const key = newDeviceKey();
    return this.db.withTenant(a, async (c) => {
      if ((await c.query('SELECT fleet.telematics_imei_taken($1) AS t', [imei])).rows[0].t) throw new ConflictException('imei_registered');
      const id = randomUUID();
      await c.query(
        `INSERT INTO fleet.telematics_device (id, tenant_id, vendor, model, imei, serial_no, firmware, sim_iccid, sim_msisdn, sim_carrier, notes,
                                              key_prefix, key_hash, key_rotated_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now(),$14)`,
        [id, a.tenantId, f.vendor, f.model, imei, f.serial_no, f.firmware, f.sim_iccid, f.sim_msisdn, f.sim_carrier, f.notes, key.prefix, key.hash, a.userId])
        .catch((e) => { if ((e as { code?: string }).code === '23505') throw new ConflictException('imei_registered'); pgToHttp(e); });
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'telematics.device_added', targetType: 'telematics_device', targetId: id, after: { imei, ...f } });
      return { ...(await this.device(c, id)), device_key: key.key };
    });
  }

  @Get('telematics/devices/:id')
  @Perm('fleet:read')
  one(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.db.withTenant(a, async (c) => ({
      ...(await this.device(c, id)),
      installations: (await c.query(
        `SELECT i.id, i.asset_id, a.plate_no, i.is_primary, i.installed_at, i.removed_at, i.removal_reason, i.notes
           FROM fleet.device_installation i LEFT JOIN fleet.asset a ON a.id = i.asset_id
          WHERE i.device_id = $1 ORDER BY i.installed_at DESC LIMIT 200`, [id])).rows,
      last_point: (await c.query(
        `SELECT recorded_at, received_at, ST_Y(position::geometry) AS lat, ST_X(position::geometry) AS lng, speed_kmh, ignition, ext_voltage, battery_voltage, event
           FROM geo.telemetry_point WHERE device_id = $1 AND recorded_at > now() - interval '7 days' ORDER BY recorded_at DESC LIMIT 1`, [id])).rows[0] ?? null,
    }));
  }

  /** Edits the record. Status here is in_stock, faulty or retired; installed/removed go through install and remove. */
  @Patch('telematics/devices/:id')
  @Perm('fleet:write')
  update(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const status = v.oneOf(b?.status, 'status', ['in_stock', 'faulty', 'retired'] as const);
    const f = { model: v.str(b.model, 'model', { max: 60 }), firmware: v.str(b.firmware, 'firmware', { max: 60 }), notes: v.str(b.notes, 'notes', { max: 500 }), ...sim(b) };
    return this.db.withTenant(a, async (c) => {
      const before = await this.device(c, id);
      if (before.status === 'retired') throw new ConflictException('device_retired');
      if (status && before.installation && status !== 'faulty') throw new ConflictException('remove the device from its vehicle first');
      const set = Object.entries(f).filter(([k]) => b[k] !== undefined);
      const params: unknown[] = [id];
      const sql = set.map(([k, val]) => { params.push(val); return `${k} = $${params.length}`; });
      if (status) {
        params.push(status); sql.push(`status = $${params.length}`);
        // a retired device can no longer send data
        if (status === 'retired') sql.push('key_prefix = NULL, key_hash = NULL');
      }
      if (!sql.length) return before;
      await c.query(`UPDATE fleet.telematics_device SET ${sql.join(', ')} WHERE id = $1`, params).catch(pgToHttp);
      const after = await this.device(c, id);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'telematics.device_updated', targetType: 'telematics_device', targetId: id, before, after });
      return after;
    });
  }

  /** A new ingestion key; the old one stops working at once. */
  @Post('telematics/devices/:id/key')
  @Perm('fleet:write')
  rotate(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    const key = newDeviceKey();
    return this.db.withTenant(a, async (c) => {
      const d = await this.device(c, id);
      if (d.status === 'retired') throw new ConflictException('device_retired');
      await c.query('UPDATE fleet.telematics_device SET key_prefix = $2, key_hash = $3, key_rotated_at = now() WHERE id = $1', [id, key.prefix, key.hash]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'telematics.key_rotated', targetType: 'telematics_device', targetId: id });
      return { id, device_key: key.key };
    });
  }

  @Post('telematics/devices/:id/install')
  @Perm('fleet:write')
  install(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const assetId = v.uuid(b?.asset_id, 'asset_id', { required: true })!;
    const at = v.ts(b.installed_at, 'installed_at') ?? new Date();
    if (at.getTime() > Date.now() + 5 * 60_000) throw new BadRequestException('installed_at cannot be in the future');
    const primary = b.is_primary === undefined ? true : b.is_primary;
    if (typeof primary !== 'boolean') throw new BadRequestException('is_primary must be true or false');
    const notes = v.str(b.notes, 'notes', { max: 500 });
    return this.db.withTenant(a, async (c) => {
      const d = await this.device(c, id);
      if (d.status === 'retired' || d.status === 'faulty') throw new ConflictException(`device_${d.status}`);
      if (d.installation) throw new ConflictException('device_installed');
      const asset = (await c.query(`SELECT id, plate_no, status FROM fleet.asset WHERE id = $1`, [assetId])).rows[0];
      if (!asset) throw new NotFoundException('asset not found');
      if (asset.status === 'retired') throw new ConflictException('asset_retired');
      const iid = randomUUID();
      await c.query(
        `INSERT INTO fleet.device_installation (id, tenant_id, device_id, asset_id, is_primary, installed_at, installed_by, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [iid, a.tenantId, id, assetId, primary, at, a.userId, notes])
        .catch((e) => {
          const con = (e as { constraint?: string }).constraint;
          if (con === 'asset_primary_once') throw new ConflictException('vehicle_has_primary_device');
          if (con === 'device_once') throw new ConflictException('overlaps_previous_installation');
          pgToHttp(e);
        });
      await c.query(`UPDATE fleet.telematics_device SET status = 'installed' WHERE id = $1`, [id]);
      // points the device already sent after the installation time now belong to the vehicle
      await c.query(`UPDATE geo.telemetry_point SET asset_id = $2 WHERE device_id = $1 AND asset_id IS NULL AND recorded_at >= $3`, [id, assetId, at]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'telematics.device_installed', targetType: 'telematics_device', targetId: id,
                       after: { asset_id: assetId, plate_no: asset.plate_no, installed_at: at, is_primary: primary } });
      return this.device(c, id);
    });
  }

  @Post('telematics/devices/:id/remove')
  @Perm('fleet:write')
  remove(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body() b: Record<string, unknown>) {
    const at = v.ts(b?.removed_at, 'removed_at') ?? new Date();
    if (at.getTime() > Date.now() + 5 * 60_000) throw new BadRequestException('removed_at cannot be in the future');
    const reason = v.str(b?.reason, 'reason', { max: 200 });
    const faulty = b?.faulty === true;
    return this.db.withTenant(a, async (c) => {
      const d = await this.device(c, id);
      if (!d.installation) throw new ConflictException('device_not_installed');
      if (at <= new Date(d.installation.installed_at)) throw new BadRequestException('removed_at must be after installed_at');
      await c.query(`UPDATE fleet.device_installation SET removed_at = $2, removed_by = $3, removal_reason = $4 WHERE id = $1`,
        [d.installation.installation_id, at, a.userId, reason]);
      await c.query(`UPDATE fleet.telematics_device SET status = $2 WHERE id = $1`, [id, faulty ? 'faulty' : 'in_stock']);
      // points after removal are not the vehicle's
      await c.query(`UPDATE geo.telemetry_point SET asset_id = NULL WHERE device_id = $1 AND asset_id = $2 AND recorded_at >= $3`, [id, d.installation.asset_id, at]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'telematics.device_removed', targetType: 'telematics_device', targetId: id,
                       before: d.installation, after: { removed_at: at, reason, faulty } });
      return this.device(c, id);
    });
  }

  /** A vehicle's devices (current and past) and its last known state from its tracker. */
  @Get('assets/:id/telematics')
  @Perm('fleet:read')
  vehicle(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.db.withTenant(a, async (c) => {
      const asset = (await c.query(`SELECT id, plate_no FROM fleet.asset WHERE id = $1`, [id])).rows[0];
      if (!asset) throw new NotFoundException();
      return {
        asset,
        state: (await c.query(
          `SELECT device_id, recorded_at, received_at, fix_at, ST_Y(position::geometry) AS lat, ST_X(position::geometry) AS lng, speed_kmh, heading,
                  ignition, movement, odometer_km, engine_hours, ext_voltage, battery_voltage, fuel_pct, fuel_l, temp1_c, temp2_c
             FROM geo.vehicle_state WHERE asset_id = $1`, [id])).rows[0] ?? null,
        installations: (await c.query(
          `SELECT i.id, i.device_id, d.vendor, d.model, d.imei, d.sim_msisdn, i.is_primary, i.installed_at, i.removed_at, i.removal_reason
             FROM fleet.device_installation i JOIN fleet.telematics_device d ON d.id = i.device_id
            WHERE i.asset_id = $1 ORDER BY i.removed_at IS NULL DESC, i.installed_at DESC LIMIT 100`, [id])).rows,
      };
    });
  }

  /** The vehicle's route from its tracker between two times (default: the last 24 hours, at most 7 days). */
  @Get('assets/:id/track')
  @Perm('fleet:read')
  vehicleTrack(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Query('from') from?: string, @Query('to') to?: string) {
    const t1 = v.ts(to, 'to') ?? new Date(Date.now() + 5 * 60_000); // device clocks may run a little ahead
    const t0 = v.ts(from, 'from') ?? new Date(t1.getTime() - 86_400_000);
    if (t0 >= t1) throw new BadRequestException('from must be before to');
    if (t1.getTime() - t0.getTime() > MAX_TRACK_DAYS * 86_400_000) throw new BadRequestException(`at most ${MAX_TRACK_DAYS} days`);
    return this.db.withTenant(a, async (c) => {
      const asset = (await c.query(`SELECT id, plate_no FROM fleet.asset WHERE id = $1`, [id])).rows[0];
      if (!asset) throw new NotFoundException();
      const points = (await c.query(
        `SELECT recorded_at, ST_Y(position::geometry) AS lat, ST_X(position::geometry) AS lng, speed_kmh, heading, ignition
           FROM geo.telemetry_point WHERE asset_id = $1 AND recorded_at >= $2 AND recorded_at < $3 AND position IS NOT NULL
          ORDER BY recorded_at LIMIT $4`, [id, t0, t1, MAX_TRACK_POINTS])).rows;
      const stats = (await c.query(
        `SELECT COALESCE(round((ST_Length(ST_MakeLine(position::geometry ORDER BY recorded_at)::geography) / 1000)::numeric, 3), 0)::float AS km,
                round(max(speed_kmh)::numeric, 1)::float AS max_kmh,
                (max(odometer_km) - min(odometer_km))::float AS odometer_km
           FROM geo.telemetry_point WHERE asset_id = $1 AND recorded_at >= $2 AND recorded_at < $3 AND position IS NOT NULL`, [id, t0, t1])).rows[0];
      return { asset, from: t0, to: t1, distance_km: stats.km, odometer_delta_km: stats.odometer_km, max_kmh: stats.max_kmh,
               truncated: points.length === MAX_TRACK_POINTS, points };
    });
  }

  /**
   * Vehicles with a tracker and their last known state, for the live map. Independent of drivers' phones and shifts.
   * pass since=<server_time from the previous reply> to get only vehicles that reported since.
   */
  @Get('map/vehicles')
  @Perm('fleet:read')
  vehicles(@Auth() a: AuthContext, @Query('since') since?: string, @Query('stale_after') staleAfter?: string) {
    const s = v.ts(since, 'since');
    const stale = staleAfter === undefined ? 600 : Number(staleAfter);
    if (!Number.isInteger(stale) || stale < 30 || stale > 86_400) throw new BadRequestException('stale_after must be 30-86400 seconds');
    return this.db.withTenant(a, async (c) => {
      const server_time = (await c.query('SELECT now() AS t')).rows[0].t;
      const vehicles = (await c.query(
        `SELECT x.id AS asset_id, x.plate_no, x.asset_type, x.branch_id, vs.device_id, vs.recorded_at, vs.fix_at,
                ST_Y(vs.position::geometry) AS lat, ST_X(vs.position::geometry) AS lng, vs.speed_kmh, vs.heading, vs.ignition, vs.movement,
                vs.odometer_km, vs.fuel_pct, vs.ext_voltage, vs.temp1_c,
                (vs.recorded_at < now() - make_interval(secs => $2)) AS stale,
                (SELECT w.display_name FROM shift.shift sh JOIN workforce.worker w ON w.id = sh.worker_id
                  WHERE sh.asset_id = x.id AND sh.started_at IS NOT NULL AND sh.ended_at IS NULL ORDER BY sh.started_at DESC LIMIT 1) AS driver_name
           FROM geo.vehicle_state vs JOIN fleet.asset x ON x.id = vs.asset_id
          WHERE ($1::timestamptz IS NULL OR vs.received_at > $1)
          ORDER BY x.plate_no LIMIT 5000`, [s, stale])).rows;
      return { server_time, vehicles };
    });
  }
}

/**
 * Ingestion for devices and vendor gateways, authenticated by the device key in `X-Device-Key` (no user login).
 * Body: { points: [{ recorded_at, lat?, lng?, speed_kmh?, heading?, ignition?, odometer_km?, ext_voltage?, fuel_pct?, temp1_c?, event?, io?, ... }] }.
 * Idempotent: a point already stored for the same device and time is ignored, so a device can resend its buffer safely.
 */
@Controller('v1/telematics')
export class TelematicsIngestController {
  constructor(private readonly db: DbService, private readonly svc: TelematicsService) {}

  @Post('ingest')
  @HttpCode(200)
  async ingest(@Headers('x-device-key') key: string, @Body() body: unknown) {
    const p = parseDeviceKey(key);
    if (!p) throw new UnauthorizedException('X-Device-Key missing or malformed');
    const raw = readBatch(body);
    const d = (await this.db.withoutTenant((c) => c.query('SELECT * FROM fleet.telematics_key_lookup($1)', [p.prefix]))).rows[0];
    if (!d || !deviceSecretMatches(p.secret, d.key_hash) || d.device_status === 'retired') throw new UnauthorizedException('invalid device key');
    if (!['trial', 'active', 'past_due'].includes(d.tenant_status)) throw new UnauthorizedException('company not active');
    const ctx = { tenantId: d.tenant_id as string, entityIds: [] as string[], branchIds: [] as string[] };
    return this.db.withTenant(ctx, (c) => this.svc.ingest(c, d.tenant_id, d.device_id, raw));
  }
}
