/**
 * Trips and stops from a vehicle's telemetry, computed when asked (no stored state, so a late or re-sent point
 * simply changes the answer next time).
 *
 * A trip runs from ignition on to ignition off. Devices that do not report ignition: a trip starts when the vehicle
 * moves faster than 5 km/h and ends after it has stood still for STOP_MIN minutes.
 * Between trips the vehicle is stopped at the last trip's end. Inside a trip, standing still with the engine on is idling.
 * Distance adds the GPS segments, skipping any segment that would mean more than 250 km/h (a GPS jump).
 */
export interface TripPoint { recorded_at: string | Date; lat: number | null; lng: number | null; speed_kmh: number | null; ignition: boolean | null; odometer_km?: number | string | null }
export interface Trip {
  start: string; end: string; minutes: number; distance_km: number; max_kmh: number | null; idle_minutes: number;
  from: { lat: number; lng: number } | null; to: { lat: number; lng: number } | null; odometer_km: number | null; open: boolean;
}
export interface Stop { start: string; end: string | null; minutes: number; at: { lat: number; lng: number } | null }

export const MOVING_KMH = 5;
export const STOP_MIN = 5;
const IDLE_MIN = 3;
const MAX_SEGMENT_KMH = 250;

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371.0088, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

const t = (p: TripPoint) => new Date(p.recorded_at).getTime();
const r2 = (n: number) => Math.round(n * 100) / 100;

/** points: any order. `now` closes a trip still running (open: true). */
export function detectTrips(input: TripPoint[], now = Date.now()): { trips: Trip[]; stops: Stop[] } {
  const pts = [...input].sort((a, b) => t(a) - t(b));
  const hasIgnition = pts.some((p) => p.ignition !== null && p.ignition !== undefined);
  const trips: Trip[] = [];
  let cur: TripPoint[] | null = null;
  let stillSince: number | null = null;

  const close = (end: TripPoint[], open: boolean) => {
    if (end.length < 2 && !open) return;
    const fixes = end.filter((p) => p.lat !== null && p.lng !== null) as (TripPoint & { lat: number; lng: number })[];
    let km = 0;
    for (let i = 1; i < fixes.length; i++) {
      const d = haversineKm(fixes[i - 1], fixes[i]);
      const h = (t(fixes[i]) - t(fixes[i - 1])) / 3_600_000;
      if (h > 0 && d / h <= MAX_SEGMENT_KMH) km += d;
    }
    let idle = 0;
    for (let i = 1; i < end.length; i++) {
      const prev = end[i - 1];
      if ((prev.speed_kmh ?? 0) < 1 && prev.ignition !== false) idle += t(end[i]) - t(prev);
    }
    const speeds = end.map((p) => p.speed_kmh).filter((s): s is number => s !== null);
    const odo = end.map((p) => (p.odometer_km === null || p.odometer_km === undefined ? null : Number(p.odometer_km))).filter((o): o is number => o !== null);
    const s = t(end[0]), e = open ? Math.max(now, t(end[end.length - 1])) : t(end[end.length - 1]);
    trips.push({
      start: new Date(s).toISOString(), end: new Date(e).toISOString(), minutes: Math.round((e - s) / 60_000),
      distance_km: r2(km), max_kmh: speeds.length ? Math.max(...speeds) : null,
      idle_minutes: idle >= IDLE_MIN * 60_000 ? Math.round(idle / 60_000) : 0,
      from: fixes[0] ? { lat: fixes[0].lat, lng: fixes[0].lng } : null,
      to: fixes.length ? { lat: fixes[fixes.length - 1].lat, lng: fixes[fixes.length - 1].lng } : null,
      odometer_km: odo.length > 1 ? r2(odo[odo.length - 1] - odo[0]) : null, open,
    });
  };

  for (const p of pts) {
    const moving = (p.speed_kmh ?? 0) > MOVING_KMH;
    if (hasIgnition) {
      const on = p.ignition === true || (p.ignition === null && cur !== null);
      if (on) { (cur ??= []).push(p); continue; }
      if (cur) { cur.push(p); close(cur, false); cur = null; }
      continue;
    }
    // no ignition reported: movement decides
    if (moving) { (cur ??= []).push(p); stillSince = null; continue; }
    if (!cur) continue;
    cur.push(p);
    stillSince ??= t(p);
    if (t(p) - stillSince >= STOP_MIN * 60_000) {
      // the trip ended when the vehicle first stood still
      const endIdx = cur.findIndex((x) => t(x) === stillSince);
      close(cur.slice(0, endIdx + 1), false);
      cur = null; stillSince = null;
    }
  }
  if (cur) {
    const last = cur[cur.length - 1];
    const stale = now - t(last) > 30 * 60_000;
    if (!hasIgnition && stillSince !== null) close(cur.slice(0, cur.findIndex((x) => t(x) === stillSince) + 1), false);
    else close(cur, !stale);
  }

  const stops: Stop[] = [];
  for (let i = 0; i < trips.length; i++) {
    const s = new Date(trips[i].end).getTime();
    const next = trips[i + 1] ? new Date(trips[i + 1].start).getTime() : null;
    if (trips[i].open) continue;
    stops.push({ start: trips[i].end, end: next ? new Date(next).toISOString() : null, minutes: Math.round(((next ?? now) - s) / 60_000), at: trips[i].to });
  }
  return { trips, stops };
}
