import { BadRequestException } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

/**
 * Telematics: tracking devices fitted to vehicles, independent of the driver's phone.
 * One vendor-neutral point model; vendor adapters (Teltonika, Tracksolid, ...) translate into it before ingestion.
 */

export const VENDORS = ['teltonika', 'jimi', 'tracksolid', 'queclink', 'ruptela', 'generic', 'other'] as const;
export const MAX_POINTS = 500;
/** Devices buffer points while out of coverage: accept up to 7 days back, and 5 minutes of clock drift ahead. */
export const MAX_AGE_MS = 7 * 86_400_000;
export const MAX_AHEAD_MS = 5 * 60_000;

/** "fdk_<10 lowercase letters/digits>_<32 base64url>": the prefix finds the device, the secret is checked by its hash. */
export function newDeviceKey(): { key: string; prefix: string; hash: string } {
  const prefix = randomBytes(10).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').padEnd(10, '0').slice(0, 10);
  const secret = randomBytes(24).toString('base64url');
  return { key: `fdk_${prefix}_${secret}`, prefix, hash: sha256(secret) };
}
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export function parseDeviceKey(header: unknown): { prefix: string; secret: string } | null {
  if (typeof header !== 'string') return null;
  const m = /^fdk_([a-z0-9]{10})_([A-Za-z0-9_-]{32})$/.exec(header.trim());
  return m ? { prefix: m[1], secret: m[2] } : null;
}
export function deviceSecretMatches(secret: string, hash: string | null): boolean {
  if (!hash) return false;
  const a = Buffer.from(sha256(secret), 'hex'), b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** IMEI: 15 digits with a valid Luhn check digit. */
export function validImei(s: string): boolean {
  if (!/^[0-9]{15}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(s[14 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export interface Point {
  recorded_at: string; lat: number | null; lng: number | null;
  speed_kmh: number | null; heading: number | null; altitude_m: number | null; satellites: number | null; hdop: number | null;
  ignition: boolean | null; movement: boolean | null; odometer_km: number | null; engine_hours: number | null;
  ext_voltage: number | null; battery_voltage: number | null; fuel_pct: number | null; fuel_l: number | null;
  temp1_c: number | null; temp2_c: number | null; event: string | null; io: Record<string, unknown> | null;
}

class Invalid extends Error {}
const n = (o: Record<string, unknown>, k: string, min: number, max: number): number | null => {
  const val = o[k];
  if (val === undefined || val === null) return null;
  if (typeof val !== 'number' || !Number.isFinite(val) || val < min || val > max) throw new Invalid(`${k} must be a number ${min}-${max}`);
  return val;
};
const b = (o: Record<string, unknown>, k: string): boolean | null => {
  const val = o[k];
  if (val === undefined || val === null) return null;
  if (typeof val !== 'boolean') throw new Invalid(`${k} must be true or false`);
  return val;
};

/**
 * Checks one point. Returns the point, or the reason it is refused ('out_of_window' or a field error).
 * A point needs a time; lat and lng go together (a point without a fix still carries the other readings).
 */
export function readPoint(raw: unknown, now = Date.now()): Point | { reason: string } {
  try {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Invalid('not an object');
    const o = raw as Record<string, unknown>;
    const at = typeof o.recorded_at === 'string' ? new Date(o.recorded_at) : null;
    if (!at || Number.isNaN(at.getTime())) throw new Invalid('recorded_at must be an ISO timestamp');
    if (at.getTime() < now - MAX_AGE_MS || at.getTime() > now + MAX_AHEAD_MS) return { reason: 'out_of_window' };
    const lat = n(o, 'lat', -90, 90), lng = n(o, 'lng', -180, 180);
    if ((lat === null) !== (lng === null)) throw new Invalid('lat and lng go together');
    if (lat === 0 && lng === 0) throw new Invalid('no fix (0,0)');
    let io: Record<string, unknown> | null = null;
    if (o.io !== undefined && o.io !== null) {
      if (typeof o.io !== 'object' || Array.isArray(o.io) || JSON.stringify(o.io).length > 2000) throw new Invalid('io must be an object up to 2000 characters');
      io = o.io as Record<string, unknown>;
    }
    let event: string | null = null;
    if (o.event !== undefined && o.event !== null) {
      if (typeof o.event !== 'string' || !/^[a-z0-9_]{1,40}$/.test(o.event)) throw new Invalid('event must be a short code (a-z, 0-9, _)');
      event = o.event;
    }
    const sats = n(o, 'satellites', 0, 64);
    return {
      recorded_at: at.toISOString(), lat, lng,
      speed_kmh: n(o, 'speed_kmh', 0, 400), heading: n(o, 'heading', 0, 360), altitude_m: n(o, 'altitude_m', -500, 9000),
      satellites: sats === null ? null : Math.round(sats), hdop: n(o, 'hdop', 0, 100),
      ignition: b(o, 'ignition'), movement: b(o, 'movement'),
      odometer_km: n(o, 'odometer_km', 0, 10_000_000), engine_hours: n(o, 'engine_hours', 0, 1_000_000),
      ext_voltage: n(o, 'ext_voltage', 0, 60), battery_voltage: n(o, 'battery_voltage', 0, 20),
      fuel_pct: n(o, 'fuel_pct', 0, 100), fuel_l: n(o, 'fuel_l', 0, 100_000),
      temp1_c: n(o, 'temp1_c', -60, 150), temp2_c: n(o, 'temp2_c', -60, 150), event, io,
    };
  } catch (e) {
    if (e instanceof Invalid) return { reason: e.message };
    throw e;
  }
}

export function readBatch(body: unknown): unknown[] {
  const raw = (body as { points?: unknown } | null)?.points;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_POINTS) throw new BadRequestException(`points must be a list of 1-${MAX_POINTS}`);
  return raw;
}
