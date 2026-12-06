import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import type { Point } from './telemetry';
import { markJob } from '../common/observability';

interface Rule { id: string; kind: string; threshold: string | null; geofence_id: string | null; asset_ids: string[] | null; params: { from?: string; to?: string }; cooldown_min: number }
interface Raised { rule: Rule; at: string; value?: number | null; lat?: number | null; lng?: number | null; details?: Record<string, unknown> }

const SWEEP_MS = 5 * 60_000;
const LOCK_KEY = 7_340_002;
const KUWAIT_OFFSET_MIN = 180; // Asia/Kuwait, no daylight saving

/** Minutes since midnight in Kuwait for a timestamp. */
export function kuwaitMinutes(iso: string): number {
  const d = new Date(new Date(iso).getTime() + KUWAIT_OFFSET_MIN * 60_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
const hm = (s: string | undefined) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
/** Inside working hours [from, to) in Kuwait time; a window across midnight (22:00-06:00) works too. */
export function withinHours(iso: string, from: string | undefined, to: string | undefined): boolean {
  const f = hm(from), t = hm(to);
  if (f === null || t === null) return true;
  const m = kuwaitMinutes(iso);
  return f <= t ? m >= f && m < t : m >= f || m < t;
}

/**
 * Alert rules on vehicle telemetry. Telemetry rules run inside the ingestion transaction (TelematicsService), on the points
 * newer than the vehicle's last state, in time order; device_offline runs on a timer.
 */
@Injectable()
export class AlertsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Alerts');
  private timer?: NodeJS.Timeout;

  constructor(private readonly db: DbService) {}

  onModuleInit() {
    if (process.env.MAINTENANCE_DISABLED === '1') return;
    this.timer = setInterval(() => void this.sweepOffline().then(() => markJob('offline_alerts', true))
      .catch((e) => { markJob('offline_alerts', false, e); this.log.error(`offline sweep: ${(e as Error).message}`); }), SWEEP_MS);
    this.timer.unref();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async evaluate(c: PoolClient, tenantId: string, assetId: string, deviceId: string, points: Point[]): Promise<number> {
    if (!points.length) return 0;
    const rules = (await c.query(
      `SELECT id, kind, threshold, geofence_id, asset_ids, params, cooldown_min FROM fleet.alert_rule
        WHERE active AND kind <> 'device_offline' AND (asset_ids IS NULL OR $1 = ANY (asset_ids))`, [assetId])).rows as Rule[];
    if (!rules.length) return 0;
    const raised: Raised[] = [];

    // zones: which watched zones contain each point with a fix
    const zoneIds = [...new Set(rules.map((r) => r.geofence_id).filter((x): x is string => !!x))];
    const inside = new Map<number, Set<string>>();
    if (zoneIds.length) {
      const fixes = points.map((p, i) => ({ i, lat: p.lat, lng: p.lng })).filter((x) => x.lat !== null);
      if (fixes.length) {
        const rows = (await c.query(
          `SELECT x.i, g.id FROM jsonb_to_recordset($1::jsonb) AS x(i int, lat float8, lng float8)
             JOIN fleet.geofence g ON g.active AND g.id = ANY ($2::uuid[]) AND ST_Covers(g.area, ST_SetSRID(ST_MakePoint(x.lng, x.lat), 4326)::geography)`,
          [JSON.stringify(fixes), zoneIds])).rows as { i: number; id: string }[];
        for (const r of rows) (inside.get(r.i) ?? inside.set(r.i, new Set()).get(r.i)!).add(r.id);
      }
    }

    // enter / exit: compare with the stored state; the first sighting only records it
    if (rules.some((r) => r.kind === 'geofence_enter' || r.kind === 'geofence_exit')) {
      const state = new Map<string, boolean>(((await c.query(
        `SELECT geofence_id, inside FROM geo.vehicle_zone WHERE asset_id = $1 AND geofence_id = ANY ($2::uuid[]) FOR UPDATE`, [assetId, zoneIds])).rows as { geofence_id: string; inside: boolean }[])
        .map((r) => [r.geofence_id, r.inside]));
      const changes = new Map<string, { inside: boolean; at: string }>();
      points.forEach((p, i) => {
        if (p.lat === null) return;
        for (const z of zoneIds) {
          const now = inside.get(i)?.has(z) ?? false;
          const was = state.get(z);
          if (was === now) continue;
          state.set(z, now);
          changes.set(z, { inside: now, at: p.recorded_at });
          if (was === undefined) continue;
          for (const r of rules.filter((x) => x.geofence_id === z && x.kind === (now ? 'geofence_enter' : 'geofence_exit'))) {
            raised.push({ rule: r, at: p.recorded_at, lat: p.lat, lng: p.lng, details: { geofence_id: z } });
          }
        }
      });
      for (const [z, ch] of changes) {
        await c.query(
          `INSERT INTO geo.vehicle_zone (tenant_id, asset_id, geofence_id, inside, changed_at) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (tenant_id, asset_id, geofence_id) DO UPDATE SET inside = EXCLUDED.inside, changed_at = EXCLUDED.changed_at`,
          [tenantId, assetId, z, ch.inside, ch.at]);
      }
    }

    points.forEach((p, i) => {
      for (const r of rules) {
        const th = r.threshold === null ? null : Number(r.threshold);
        if (r.kind === 'overspeed' && p.speed_kmh !== null && th !== null && p.speed_kmh > th && (!r.geofence_id || inside.get(i)?.has(r.geofence_id))) {
          raised.push({ rule: r, at: p.recorded_at, value: p.speed_kmh, lat: p.lat, lng: p.lng, details: { limit_kmh: th } });
        } else if (r.kind === 'low_voltage' && p.ext_voltage !== null && th !== null && p.ext_voltage < th) {
          raised.push({ rule: r, at: p.recorded_at, value: p.ext_voltage, lat: p.lat, lng: p.lng, details: { min_v: th } });
        } else if (r.kind === 'unplug' && p.event === 'unplug') {
          raised.push({ rule: r, at: p.recorded_at, value: p.ext_voltage, lat: p.lat, lng: p.lng });
        } else if (r.kind === 'after_hours' && p.ignition === true && !withinHours(p.recorded_at, r.params?.from, r.params?.to)) {
          raised.push({ rule: r, at: p.recorded_at, lat: p.lat, lng: p.lng, details: { hours: `${r.params.from}-${r.params.to}` } });
        }
      }
    });
    return this.store(c, tenantId, assetId, deviceId, raised);
  }

  /** Writes alerts, skipping any within the rule's cooldown of the previous one for the same vehicle. */
  private async store(c: PoolClient, tenantId: string, assetId: string, deviceId: string | null, raised: Raised[]): Promise<number> {
    let n = 0;
    const last = new Map<string, number>();
    for (const a of raised.sort((x, y) => x.at.localeCompare(y.at))) {
      if (!last.has(a.rule.id)) {
        const prev = (await c.query('SELECT max(occurred_at) AS t FROM fleet.alert WHERE rule_id = $1 AND asset_id = $2 AND occurred_at <= $3', [a.rule.id, assetId, a.at])).rows[0].t;
        last.set(a.rule.id, prev ? new Date(prev).getTime() : -Infinity);
      }
      const at = new Date(a.at).getTime();
      if (at - last.get(a.rule.id)! < a.rule.cooldown_min * 60_000) continue;
      const r = await c.query(
        `INSERT INTO fleet.alert (id, tenant_id, rule_id, kind, asset_id, device_id, occurred_at, position, value, details)
         VALUES ($1,$2,$3,$4,$5,$6,$7, CASE WHEN $8::float8 IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($9, $8), 4326)::geography END, $10, $11)
         ON CONFLICT DO NOTHING`,
        [randomUUID(), tenantId, a.rule.id, a.rule.kind, assetId, deviceId, a.at, a.lat ?? null, a.lng ?? null, a.value ?? null, a.details ? JSON.stringify(a.details) : null]);
      if (r.rowCount) { n++; last.set(a.rule.id, at); }
    }
    return n;
  }

  /**
   * Vehicles whose tracker has been silent longer than a device_offline rule allows: one alert per silence, timed at
   * last data + limit, so two API replicas sweeping at once still write it once.
   */
  async sweepOffline(): Promise<number> {
    const tenants = await this.db.withoutTenant(async (c) => {
      const got = (await c.query('SELECT pg_try_advisory_xact_lock($1) AS ok', [LOCK_KEY])).rows[0].ok;
      return got ? ((await c.query('SELECT fleet.offline_rule_tenants() AS t')).rows as { t: string }[]).map((r) => r.t) : [];
    });
    let n = 0;
    for (const tenantId of tenants) {
      n += await this.db.withTenant({ tenantId, entityIds: [], branchIds: [] }, async (c) => {
        const rows = (await c.query(
          `SELECT r.id AS rule_id, r.threshold, vs.asset_id, vs.device_id, vs.recorded_at,
                  ST_Y(vs.position::geometry) AS lat, ST_X(vs.position::geometry) AS lng
             FROM fleet.alert_rule r JOIN geo.vehicle_state vs ON (r.asset_ids IS NULL OR vs.asset_id = ANY (r.asset_ids))
            WHERE r.active AND r.kind = 'device_offline'
              AND vs.recorded_at < now() - make_interval(mins => r.threshold::int)
              AND EXISTS (SELECT 1 FROM fleet.device_installation i WHERE i.asset_id = vs.asset_id AND i.device_id = vs.device_id AND i.removed_at IS NULL)
              AND NOT EXISTS (SELECT 1 FROM fleet.alert a WHERE a.rule_id = r.id AND a.asset_id = vs.asset_id AND a.occurred_at >= vs.recorded_at)`)).rows;
        let k = 0;
        for (const x of rows) {
          const r = await c.query(
            `INSERT INTO fleet.alert (id, tenant_id, rule_id, kind, asset_id, device_id, occurred_at, position, value, details)
             VALUES ($1,$2,$3,'device_offline',$4,$5,$8::timestamptz + make_interval(mins => $10::int), CASE WHEN $6::float8 IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($7, $6), 4326)::geography END,
                     round(extract(epoch FROM now() - $8::timestamptz) / 60), $9) ON CONFLICT DO NOTHING`,
            [randomUUID(), tenantId, x.rule_id, x.asset_id, x.device_id, x.lat, x.lng, x.recorded_at, JSON.stringify({ last_seen: x.recorded_at, limit_min: Number(x.threshold) }), Number(x.threshold)]);
          k += r.rowCount ?? 0;
        }
        return k;
      });
    }
    return n;
  }
}
