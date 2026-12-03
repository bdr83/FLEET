import { ack, CODEC_8, CODEC_8E, encodeCodec8, encodeImei, readAvl, readImei, toPoint } from './teltonika';
import { readPoint } from './telemetry';

// Packets from the Teltonika wiki (Codec 8 / Codec 8 Extended / IMEI handshake).
const IMEI = '000F333536333037303432343431303133';
const C8 = '000000000000003608010000016B40D8EA30010000000000000000000000000000000105021503010101425E0F01F10000601A014E0000000000000000010000C7CF';
const C8E = '000000000000004A8E010000016B412CEE000100000000000000000000000000000000010005000100010100010011001D00010010015E2C880002000B000000003544C87A000E000000001DD7E06A00000100002994';
const hex = (h: string) => Buffer.from(h, 'hex');

describe('Teltonika protocol', () => {
  it('reads the IMEI handshake, waits for more bytes, refuses garbage', () => {
    expect(readImei(hex(IMEI))).toEqual({ imei: '356307042441013', used: 17 });
    expect(encodeImei('356307042441013').toString('hex').toUpperCase()).toBe(IMEI);
    expect(readImei(hex(IMEI).subarray(0, 10))).toBeNull();
    expect(readImei(hex('0003414243'))).toBe('invalid');
    expect(readImei(hex('000F' + '41'.repeat(15)))).toBe('invalid');
  });

  it('decodes the documented Codec 8 packet and checks its CRC', () => {
    const r = readAvl(hex(C8));
    expect(r && 'packet' in r).toBe(true);
    const { packet, used } = r as Exclude<ReturnType<typeof readAvl>, null | { error: string }>;
    expect(used).toBe(hex(C8).length);
    expect(packet.codec).toBe(CODEC_8);
    expect(packet.records).toHaveLength(1);
    const rec = packet.records[0];
    expect(rec.timestamp.toISOString()).toBe('2019-06-10T10:04:46.000Z');
    expect(rec.priority).toBe(1);
    expect(rec.eventIo).toBe(1);
    expect(rec.io).toEqual({ 21: 3, 1: 1, 66: 0x5e0f, 241: 0x601a, 78: 0 });
  });

  it('decodes the documented Codec 8 Extended packet (2-byte ids, 8-byte values)', () => {
    const r = readAvl(hex(C8E)) as { packet: { codec: number; records: { timestamp: Date; io: Record<number, number | string> }[] } };
    expect(r.packet.codec).toBe(CODEC_8E);
    expect(r.packet.records[0].timestamp.toISOString()).toBe('2019-06-10T11:36:32.000Z');
    expect(r.packet.records[0].io).toMatchObject({ 1: 1, 17: 0x1d, 16: 0x15e2c88, 11: 0x3544c87a, 14: 0x1dd7e06a });
  });

  it('waits for a partial packet, rejects a bad CRC, bad preamble or oversize length', () => {
    expect(readAvl(hex(C8).subarray(0, 30))).toBeNull();
    const bad = hex(C8); bad[bad.length - 1] ^= 0xff;
    expect(readAvl(bad)).toEqual({ error: 'bad_crc' });
    expect(readAvl(hex('00000001' + C8.slice(8)))).toEqual({ error: 'bad_preamble' });
    expect(readAvl(hex('00000000FFFFFFFF'))).toEqual({ error: 'bad_length' });
    // two packets back to back: the first is read and the rest left for the next call
    const two = Buffer.concat([hex(C8), hex(C8)]);
    expect((readAvl(two) as { used: number }).used).toBe(hex(C8).length);
  });

  it('acknowledges with the record count', () => {
    expect(ack(1).toString('hex')).toBe('00000001');
    expect(ack(25).toString('hex')).toBe('00000019');
  });

  it('maps a record to the platform point: fix, ignition, odometer, voltages, Dallas temperature; no fix keeps readings', () => {
    const ts = Date.UTC(2026, 11, 3, 6, 0, 0);
    const pkt = encodeCodec8([{ at: new Date(ts), lng: 47.9774, lat: 29.3759, altitude: 12, angle: 270, satellites: 11, speed: 64, eventIo: 239,
      io1: [[239, 1], [240, 1], [21, 4]], io2: [[66, 27850], [67, 4012]], io4: [[16, 120_345_600], [72, 45], [73, 850]] }]);
    const rec = (readAvl(pkt) as { packet: { records: Parameters<typeof toPoint>[0][] } }).packet.records[0];
    const p = toPoint(rec);
    expect(p).toMatchObject({ recorded_at: '2026-12-03T06:00:00.000Z', lat: 29.3759, lng: 47.9774, heading: 270, speed_kmh: 64, satellites: 11,
      ignition: true, movement: true, odometer_km: 120345.6, ext_voltage: 27.85, battery_voltage: 4.012, temp1_c: 4.5, event: 'ignition' });
    expect(p.temp2_c).toBeUndefined(); // 85.0 = no sensor
    expect(readPoint(p, ts + 1000)).not.toHaveProperty('reason'); // accepted by the common ingestion checks

    const nofix = toPoint({ ...rec, satellites: 0, lat: 0, lng: 0 });
    expect(nofix.lat).toBeUndefined();
    expect(nofix).toMatchObject({ ignition: true, ext_voltage: 27.85 });
    expect(readPoint(nofix, ts + 1000)).not.toHaveProperty('reason');
  });
});
