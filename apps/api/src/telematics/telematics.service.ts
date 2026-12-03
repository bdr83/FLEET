import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { Point, readPoint } from './telemetry';
import { AlertsService } from './alerts.service';

export interface IngestResult { alerts?: number; received: number; stored: number; duplicates: number; not_installed: number; out_of_window: number; invalid: number; errors: { index: number; reason: string }[] }

const COLS = `recorded_at timestamptz, lat float8, lng float8, speed_kmh real, heading real, altitude_m real, satellites smallint, hdop real,
  ignition boolean, movement boolean, odometer_km numeric, engine_hours numeric, ext_voltage real, battery_voltage real,
  fuel_pct real, fuel_l real, temp1_c real, temp2_c real, event text, io jsonb`;

/** Stores telemetry for one device inside the device's company context (RLS applies). Shared by every ingestion path. */
@Injectable()
export class TelematicsService {
  constructor(private readonly alerts: AlertsService) {}

  async ingest(c: PoolClient, tenantId: string, deviceId: string, raw: unknown[]): Promise<IngestResult> {
    const errors: { index: number; reason: string }[] = [];
    let outOfWindow = 0, invalid = 0;
    const points: Point[] = [];
    raw.forEach((r, i) => {
      const p = readPoint(r);
      if (!('reason' in p)) { points.push(p); return; }
      if (p.reason === 'out_of_window') { outOfWindow++; return; }
      invalid++;
      if (errors.length < 20) errors.push({ index: i, reason: p.reason }); // keep the reply small
    });
    const base = { received: raw.length, out_of_window: outOfWindow, invalid, errors };
    await c.query(`UPDATE fleet.telematics_device SET last_seen_at = now() WHERE id = $1 AND (last_seen_at IS NULL OR last_seen_at < now() - interval '10 seconds')`, [deviceId]);
    if (!points.length) return { ...base, stored: 0, duplicates: 0, not_installed: 0 };

    const r = (await c.query(
      `WITH p AS (SELECT * FROM jsonb_to_recordset($1::jsonb) AS x(${COLS})),
       pa AS (
         SELECT p.*, i.asset_id FROM p
         LEFT JOIN LATERAL (SELECT asset_id FROM fleet.device_installation
                             WHERE device_id = $2 AND installed_at <= p.recorded_at AND (removed_at IS NULL OR removed_at > p.recorded_at)
                             LIMIT 1) i ON true
       ), ins AS (
         INSERT INTO geo.telemetry_point (tenant_id, device_id, asset_id, recorded_at, position, speed_kmh, heading, altitude_m, satellites, hdop,
                                          ignition, movement, odometer_km, engine_hours, ext_voltage, battery_voltage, fuel_pct, fuel_l, temp1_c, temp2_c, event, io)
         SELECT $3, $2, asset_id, recorded_at,
                CASE WHEN lat IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography END,
                speed_kmh, heading, altitude_m, satellites, hdop, ignition, movement, odometer_km, engine_hours,
                ext_voltage, battery_voltage, fuel_pct, fuel_l, temp1_c, temp2_c, event, io
           FROM pa
         ON CONFLICT DO NOTHING RETURNING 1
       )
       SELECT (SELECT count(*) FROM ins)::int AS stored, (SELECT count(*) FROM pa WHERE asset_id IS NULL)::int AS not_installed`,
      [JSON.stringify(points), deviceId, tenantId])).rows[0];

    // The vehicle's last known state, from its primary device's open installation only.
    const inst = (await c.query(
      `SELECT asset_id, installed_at FROM fleet.device_installation WHERE device_id = $1 AND removed_at IS NULL AND is_primary`, [deviceId])).rows[0];
    let alerts = 0;
    if (inst) {
      // Only points newer than the stored state count; each reading takes its newest value in the batch
      // (a point without a fuel reading does not erase the fuel level reported a minute earlier).
      const cur = (await c.query('SELECT recorded_at, fix_at FROM geo.vehicle_state WHERE tenant_id = $1 AND asset_id = $2 FOR UPDATE', [tenantId, inst.asset_id])).rows[0];
      const floor = Math.max(new Date(inst.installed_at).getTime(), cur ? new Date(cur.recorded_at).getTime() + 1 : 0);
      const mine = points.filter((p) => new Date(p.recorded_at).getTime() >= floor).sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
      if (mine.length) {
        const latest = <K extends keyof Point>(k: K) => mine.find((p) => p[k] !== null)?.[k] ?? null;
        const fix = mine.find((p) => p.lat !== null);
        const vals = [mine[0].speed_kmh, latest('heading'), latest('ignition'), latest('movement'), latest('odometer_km'), latest('engine_hours'),
                      latest('ext_voltage'), latest('battery_voltage'), latest('fuel_pct'), latest('fuel_l'), latest('temp1_c'), latest('temp2_c')];
        await c.query(
          `INSERT INTO geo.vehicle_state AS s (tenant_id, asset_id, device_id, recorded_at, speed_kmh, heading, ignition, movement,
                                               odometer_km, engine_hours, ext_voltage, battery_voltage, fuel_pct, fuel_l, temp1_c, temp2_c)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
           ON CONFLICT (tenant_id, asset_id) DO UPDATE SET
             device_id = EXCLUDED.device_id, recorded_at = EXCLUDED.recorded_at, received_at = now(), speed_kmh = EXCLUDED.speed_kmh,
             heading = COALESCE(EXCLUDED.heading, s.heading), ignition = COALESCE(EXCLUDED.ignition, s.ignition),
             movement = COALESCE(EXCLUDED.movement, s.movement), odometer_km = COALESCE(EXCLUDED.odometer_km, s.odometer_km),
             engine_hours = COALESCE(EXCLUDED.engine_hours, s.engine_hours), ext_voltage = COALESCE(EXCLUDED.ext_voltage, s.ext_voltage),
             battery_voltage = COALESCE(EXCLUDED.battery_voltage, s.battery_voltage), fuel_pct = COALESCE(EXCLUDED.fuel_pct, s.fuel_pct),
             fuel_l = COALESCE(EXCLUDED.fuel_l, s.fuel_l), temp1_c = COALESCE(EXCLUDED.temp1_c, s.temp1_c), temp2_c = COALESCE(EXCLUDED.temp2_c, s.temp2_c)`,
          [tenantId, inst.asset_id, deviceId, mine[0].recorded_at, ...vals]);
        if (fix) {
          await c.query(
            `UPDATE geo.vehicle_state SET fix_at = $3, position = ST_SetSRID(ST_MakePoint($5, $4), 4326)::geography
              WHERE tenant_id = $1 AND asset_id = $2 AND (fix_at IS NULL OR fix_at < $3)`,
            [tenantId, inst.asset_id, fix.recorded_at, fix.lat, fix.lng]);
        }
        alerts = await this.alerts.evaluate(c, tenantId, inst.asset_id, deviceId, [...mine].reverse());
      }
    }
    return { ...base, stored: r.stored, duplicates: points.length - r.stored, not_installed: r.not_installed, alerts };
  }
}
