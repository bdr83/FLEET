import { INestApplication } from '@nestjs/common';
import { connect, Socket } from 'net';
import request from 'supertest';
import { auth, createApp, hasDb, onboard } from './helpers';
import { DbService } from '../src/db/db.service';
import { TelematicsService } from '../src/telematics/telematics.service';
import { AlertsService } from '../src/telematics/alerts.service';
import { TeltonikaGateway } from '../src/telematics/teltonika-gateway';
import { encodeCodec8, encodeImei } from '../src/telematics/teltonika';
import { validImei } from '../src/telematics/telemetry';

const d = hasDb ? describe : describe.skip;

function imei(): string {
  const body = '35' + String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 1e4)).padStart(4, '0');
  for (let c = 0; c < 10; c++) if (validImei(body + c)) return body + c;
  throw new Error('unreachable');
}

/** A device-side TCP client: collects every byte the gateway sends and notices when the gateway closes. */
class Device {
  private got = Buffer.alloc(0);
  closed = false;
  private constructor(readonly s: Socket) {
    s.on('data', (b) => { this.got = Buffer.concat([this.got, b]); });
    s.on('close', () => { this.closed = true; });
    s.on('error', () => undefined);
  }
  static open(port: number) {
    return new Promise<Device>((resolve) => { const s = connect(port, '127.0.0.1', () => resolve(new Device(s))); });
  }
  async read(n: number, ms = 5000): Promise<Buffer> {
    const until = Date.now() + ms;
    while (this.got.length < n) {
      if (this.closed || Date.now() > until) throw new Error(`wanted ${n} bytes, got ${this.got.length}${this.closed ? ' (closed)' : ''}`);
      await new Promise((r) => setTimeout(r, 20));
    }
    const out = this.got.subarray(0, n); this.got = this.got.subarray(n);
    return out;
  }
  async waitClosed(ms = 3000) {
    const until = Date.now() + ms;
    while (!this.closed && Date.now() < until) await new Promise((r) => setTimeout(r, 20));
    return this.closed;
  }
}

/** Teltonika TCP gateway against a real database: handshake, acknowledgements, resend, refusal. */
d('Teltonika gateway (Codec 8 over TCP)', () => {
  let app: INestApplication;
  let gw: TeltonikaGateway, db: DbService, port: number;
  const http = () => request(app.getHttpServer());
  let A: Awaited<ReturnType<typeof onboard>>;
  let truck: string, tImei: string, otherImei: string;

  beforeAll(async () => {
    app = await createApp();
    A = await onboard(app, 'شاحنات تيلتونيكا');
    const T = auth(A.access_token);
    truck = (await http().post('/v1/assets').set(T).send({ legal_entity_id: A.legal_entity_id, asset_type: 'truck', plate_no: `TT-${Date.now() % 1e6}` }).expect(201)).body.id;
    tImei = imei();
    const dev = (await http().post('/v1/telematics/devices').set(T).send({ vendor: 'teltonika', model: 'FMB920', imei: tImei }).expect(201)).body;
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T).send({ asset_id: truck, installed_at: new Date(Date.now() - 3600e3).toISOString() }).expect(201);
    otherImei = imei();
    await http().post('/v1/telematics/devices').set(T).send({ vendor: 'jimi', imei: otherImei }).expect(201);
    db = new DbService();
    gw = new TeltonikaGateway(db, new TelematicsService(new AlertsService(db)));
    port = await gw.start({ port: 0, host: '127.0.0.1' });
  });
  afterAll(async () => { await gw.stop(); await db.onModuleDestroy(); await app.close(); });

  it('refuses an unknown IMEI and a device registered under another vendor', async () => {
    // a fresh valid IMEI nobody registered (the published sample IMEI may exist in a shared test database)
    for (const im of [imei(), otherImei]) {
      const dv = await Device.open(port);
      dv.s.write(encodeImei(im));
      expect((await dv.read(1)).toString('hex')).toBe('00');
      expect(await dv.waitClosed()).toBe(true);
    }
  });

  it('accepts a registered device, stores records, acknowledges the count; a resend does not double', async () => {
    const now = Date.now();
    const pkt = encodeCodec8([
      { at: new Date(now - 120_000), lat: 29.3375, lng: 48.0013, speed: 55, angle: 90, satellites: 12, io1: [[239, 1], [240, 1]], io2: [[66, 28100]], io4: [[16, 50_000_000]] },
      { at: new Date(now - 60_000), lat: 29.3600, lng: 47.9900, speed: 0, angle: 180, satellites: 11, eventIo: 239, io1: [[239, 0], [240, 0]], io2: [[66, 27900]], io4: [[16, 50_004_200]] },
    ]);
    const dv = await Device.open(port);
    dv.s.write(encodeImei(tImei));
    expect((await dv.read(1)).toString('hex')).toBe('01');
    // TCP may split a packet: send it in two pieces
    dv.s.write(pkt.subarray(0, 20));
    await new Promise((r) => setTimeout(r, 50));
    dv.s.write(pkt.subarray(20));
    expect((await dv.read(4)).readUInt32BE(0)).toBe(2);
    // the device did not get the ack in time and resends the same packet
    dv.s.write(pkt);
    expect((await dv.read(4)).readUInt32BE(0)).toBe(2);
    dv.s.end();

    const T = auth(A.access_token);
    const st = (await http().get(`/v1/assets/${truck}/telematics`).set(T).expect(200)).body.state;
    expect(st).toMatchObject({ ignition: false, speed_kmh: 0, ext_voltage: 27.9 });
    expect(st.lat).toBeCloseTo(29.36);
    expect(Number(st.odometer_km)).toBeCloseTo(50004.2);
    const tr = (await http().get(`/v1/assets/${truck}/track?from=${encodeURIComponent(new Date(now - 600e3).toISOString())}`).set(T).expect(200)).body;
    expect(tr.points).toHaveLength(2);
    expect(tr.odometer_delta_km).toBeCloseTo(4.2);
    const map = (await http().get('/v1/map/vehicles').set(T).expect(200)).body.vehicles;
    expect(map.find((v: { asset_id: string }) => v.asset_id === truck)).toBeTruthy();
  });

  it('closes on a corrupted packet without acknowledging it', async () => {
    const dv = await Device.open(port);
    dv.s.write(encodeImei(tImei));
    expect((await dv.read(1)).toString('hex')).toBe('01');
    const pkt = encodeCodec8([{ at: new Date(), lat: 29.1, lng: 48.1 }]);
    pkt[pkt.length - 1] ^= 0xff;
    dv.s.write(pkt);
    expect(await dv.waitClosed()).toBe(true);
    await expect(dv.read(4, 200)).rejects.toThrow();
    expect(gw.stats.errors).toBeGreaterThan(0);
  });

  it('closes a connection that never sends its IMEI frame properly', async () => {
    const dv = await Device.open(port);
    dv.s.write(Buffer.from('GET / HTTP/1.1\r\n\r\n'));
    expect(await dv.waitClosed()).toBe(true);
  });
});
