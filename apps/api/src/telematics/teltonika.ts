/**
 * Teltonika device protocol over TCP (Codec 8 and Codec 8 Extended), as published in the Teltonika wiki.
 *
 * Session: the device first sends its IMEI (2-byte length + ASCII digits); the server answers 0x01 to accept or 0x00 to refuse.
 * Then the device sends AVL packets: 4 zero bytes, 4-byte data length, codec id, record count, records, record count again, CRC-16/IBM.
 * The server answers each packet with the number of records accepted (4 bytes, big endian); the device resends anything not acknowledged.
 *
 * This file only decodes bytes; it has no I/O so it can be tested with the documented packets.
 */
import type { Point } from './telemetry';

export const CODEC_8 = 0x08;
export const CODEC_8E = 0x8e;

export interface AvlRecord {
  timestamp: Date; priority: number;
  lng: number; lat: number; altitude: number; angle: number; satellites: number; speed: number;
  eventIo: number;
  /** IO element id → value (numbers for 1-8 byte values, hex for variable-length Codec 8E values). */
  io: Record<number, number | string>;
}
export interface AvlPacket { codec: number; records: AvlRecord[] }

/** CRC-16/IBM (polynomial 0xA001 reflected), over the codec id through the second record count. */
export function crc16(buf: Buffer): number {
  let crc = 0;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return crc & 0xffff;
}

/**
 * The IMEI frame. Returns the IMEI and how many bytes it used, null when more bytes are needed,
 * or 'invalid' when the bytes cannot be an IMEI frame.
 */
export function readImei(buf: Buffer): { imei: string; used: number } | null | 'invalid' {
  if (buf.length < 2) return null;
  const len = buf.readUInt16BE(0);
  if (len < 15 || len > 17) return 'invalid';
  if (buf.length < 2 + len) return null;
  const imei = buf.subarray(2, 2 + len).toString('ascii');
  return /^[0-9]{15,17}$/.test(imei) ? { imei, used: 2 + len } : 'invalid';
}

/** Largest AVL data part accepted (devices send at most a few KB; this bounds memory per connection). */
export const MAX_AVL_BYTES = 64 * 1024;

/**
 * One AVL packet from the start of buf. Returns the packet and bytes used, null when more bytes are needed,
 * or an error string (bad preamble, length, CRC, codec, record count mismatch).
 */
export function readAvl(buf: Buffer): { packet: AvlPacket; used: number } | null | { error: string } {
  if (buf.length < 8) return null;
  if (buf.readUInt32BE(0) !== 0) return { error: 'bad_preamble' };
  const len = buf.readUInt32BE(4);
  if (len < 3 || len > MAX_AVL_BYTES) return { error: 'bad_length' };
  const total = 8 + len + 4;
  if (buf.length < total) return null;
  const data = buf.subarray(8, 8 + len);
  const crc = buf.readUInt32BE(8 + len);
  if (crc16(data) !== crc) return { error: 'bad_crc' };
  try {
    return { packet: decodeData(data), used: total };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

function decodeData(d: Buffer): AvlPacket {
  const codec = d[0];
  if (codec !== CODEC_8 && codec !== CODEC_8E) throw new Error('unsupported_codec');
  const ext = codec === CODEC_8E;
  const n1 = d[1];
  let o = 2;
  const need = (k: number) => { if (o + k > d.length - 1) throw new Error('truncated'); };
  const records: AvlRecord[] = [];
  for (let r = 0; r < n1; r++) {
    need(8 + 1 + 15);
    const timestamp = new Date(Number(d.readBigUInt64BE(o))); o += 8;
    const priority = d[o]; o += 1;
    const lng = d.readInt32BE(o) / 1e7; o += 4;
    const lat = d.readInt32BE(o) / 1e7; o += 4;
    const altitude = d.readInt16BE(o); o += 2;
    const angle = d.readUInt16BE(o); o += 2;
    const satellites = d[o]; o += 1;
    const speed = d.readUInt16BE(o); o += 2;
    const id = () => { if (ext) { need(2); const v = d.readUInt16BE(o); o += 2; return v; } need(1); return d[o++]; };
    const eventIo = id();
    id(); // total IO count (the groups below carry their own counts)
    const io: Record<number, number | string> = {};
    for (const size of [1, 2, 4, 8]) {
      const count = id();
      for (let i = 0; i < count; i++) {
        const k = id();
        need(size);
        io[k] = size === 1 ? d[o] : size === 2 ? d.readUInt16BE(o) : size === 4 ? d.readUInt32BE(o) : Number(d.readBigUInt64BE(o));
        o += size;
      }
    }
    if (ext) {
      const count = id();
      for (let i = 0; i < count; i++) {
        const k = id();
        need(2); const len = d.readUInt16BE(o); o += 2;
        need(len); io[k] = d.subarray(o, o + len).toString('hex'); o += len;
      }
    }
    records.push({ timestamp, priority, lng, lat, altitude, angle, satellites, speed, eventIo, io });
  }
  if (o !== d.length - 1 || d[o] !== n1) throw new Error('record_count_mismatch');
  return { codec, records };
}

/** Acknowledgement for a packet: the number of records accepted, 4 bytes big endian. */
export function ack(count: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(count);
  return b;
}

/** Teltonika IO element ids used by FMB/FMC/FMM devices (common to most models). Others are kept raw in io. */
const IO = { ignition: 239, movement: 240, odometer_m: 16, ext_mv: 66, battery_mv: 67, gsm: 21, engine_s: 449, fuel_l: 84, fuel_pct: 89, temp1: 72, temp2: 73 } as const;
const EVENTS: Record<number, string> = { 239: 'ignition', 240: 'movement', 247: 'crash', 252: 'unplug', 246: 'towing', 253: 'green_driving', 255: 'overspeed', 250: 'trip' };

const num = (io: AvlRecord['io'], k: number) => (typeof io[k] === 'number' ? (io[k] as number) : null);
/** Dallas temperature: signed 32-bit tenths of a degree; 850 (85.0) and 3000 mean "no sensor". */
function temp(io: AvlRecord['io'], k: number): number | null {
  const v = num(io, k);
  if (v === null) return null;
  const s = v > 0x7fffffff ? v - 0x100000000 : v;
  return s === 850 || s === 3000 || s < -550 || s > 1250 ? null : s / 10;
}

/** Turns an AVL record into the platform's vendor-neutral point. A record without a GPS fix keeps its other readings. */
export function toPoint(r: AvlRecord): Record<string, unknown> {
  const fix = r.satellites > 0 && !(r.lat === 0 && r.lng === 0);
  const io = r.io;
  // raw values for diagnosis, bounded so the point stays within the ingestion limit
  let raw: Record<string, number | string> = Object.fromEntries(Object.entries(io).slice(0, 60));
  if (JSON.stringify(raw).length > 1800) raw = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'number'));
  if (JSON.stringify(raw).length > 1800) raw = {};
  const p: Partial<Point> & { recorded_at: string } = {
    recorded_at: r.timestamp.toISOString(),
    ...(fix ? { lat: r.lat, lng: r.lng, heading: r.angle % 360, altitude_m: r.altitude, speed_kmh: Math.min(r.speed, 400) } : {}),
    satellites: Math.min(r.satellites, 64),
    ignition: num(io, IO.ignition) === null ? null : num(io, IO.ignition) === 1,
    movement: num(io, IO.movement) === null ? null : num(io, IO.movement) === 1,
    odometer_km: num(io, IO.odometer_m) === null ? null : num(io, IO.odometer_m)! / 1000,
    engine_hours: num(io, IO.engine_s) === null ? null : Math.round(num(io, IO.engine_s)! / 36) / 100,
    ext_voltage: num(io, IO.ext_mv) === null ? null : num(io, IO.ext_mv)! / 1000,
    battery_voltage: num(io, IO.battery_mv) === null ? null : num(io, IO.battery_mv)! / 1000,
    fuel_l: num(io, IO.fuel_l) === null ? null : num(io, IO.fuel_l)! / 10,
    fuel_pct: num(io, IO.fuel_pct) === null || num(io, IO.fuel_pct)! > 100 ? null : num(io, IO.fuel_pct),
    temp1_c: temp(io, IO.temp1), temp2_c: temp(io, IO.temp2),
    event: r.eventIo ? EVENTS[r.eventIo] ?? `io_${r.eventIo}` : null,
    io: Object.keys(raw).length ? raw : null,
  };
  // drop nulls so the point carries only what the device reported
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== undefined));
}

export interface SimRecord {
  at: Date; lat: number; lng: number; altitude?: number; angle?: number; satellites?: number; speed?: number; eventIo?: number;
  io1?: [number, number][]; io2?: [number, number][]; io4?: [number, number][]; io8?: [number, number][];
}
/** Encodes records as a Codec 8 packet, the way a device sends them. For tests and the device simulator. */
export function encodeCodec8(records: SimRecord[]): Buffer {
  const parts: Buffer[] = [Buffer.from([CODEC_8, records.length])];
  const u = (n: number, size: 1 | 2 | 4 | 8, signed = false) => {
    const x = Buffer.alloc(size);
    if (size === 8) x.writeBigUInt64BE(BigInt(n));
    else if (size === 4) { if (signed) x.writeInt32BE(n); else x.writeUInt32BE(n >>> 0); }
    else if (size === 2) { if (signed) x.writeInt16BE(n); else x.writeUInt16BE(n); }
    else x.writeUInt8(n);
    return x;
  };
  for (const r of records) {
    const groups = [[r.io1 ?? [], 1], [r.io2 ?? [], 2], [r.io4 ?? [], 4], [r.io8 ?? [], 8]] as const;
    parts.push(u(r.at.getTime(), 8), u(1, 1), u(Math.round(r.lng * 1e7), 4, true), u(Math.round(r.lat * 1e7), 4, true),
      u(r.altitude ?? 0, 2, true), u(r.angle ?? 0, 2), u(r.satellites ?? 10, 1), u(r.speed ?? 0, 2),
      u(r.eventIo ?? 0, 1), u(groups.reduce((s, [l]) => s + l.length, 0), 1));
    for (const [list, size] of groups) {
      parts.push(u(list.length, 1));
      for (const [k, v] of list) parts.push(u(k, 1), u(v, size));
    }
  }
  parts.push(Buffer.from([records.length]));
  const data = Buffer.concat(parts);
  return Buffer.concat([Buffer.alloc(4), u(data.length, 4), data, u(crc16(data), 4)]);
}

/** The IMEI handshake frame a device sends first. */
export function encodeImei(imei: string): Buffer {
  const b = Buffer.alloc(2 + imei.length);
  b.writeUInt16BE(imei.length);
  b.write(imei, 2, 'ascii');
  return b;
}
