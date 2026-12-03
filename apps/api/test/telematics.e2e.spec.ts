import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';
import { validImei } from '../src/telematics/telemetry';

const d = hasDb ? describe : describe.skip;

/** A random 15-digit IMEI with a valid Luhn check digit. */
function imei(): string {
  const body = Array.from({ length: 14 }, (_, i) => (i === 0 ? 3 : Math.floor(Math.random() * 10))).join('');
  for (let c = 0; c < 10; c++) if (validImei(body + c)) return body + c;
  throw new Error('unreachable');
}
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

/** Telematics 1: devices and SIMs, installation history, idempotent ingestion, vehicle state independent of phones (scenario 11). */
d('telematics: devices, installation, ingestion, vehicle map', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  let A: Awaited<ReturnType<typeof onboard>>, B: Awaited<ReturnType<typeof onboard>>;
  let car: string, van: string, dev: { id: string; device_key: string; imei: string };
  const ingest = (key: string, points: object[]) => http().post('/v1/telematics/ingest').set('X-Device-Key', key).send({ points });

  beforeAll(async () => {
    app = await createApp();
    A = await onboard(app, 'أسطول التتبع');
    B = await onboard(app, 'شركة أخرى');
    const post = (p: string, body: object) => http().post(p).set(auth(A.access_token)).send(body);
    car = (await post('/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'truck', plate_no: `TR-${Date.now() % 1e6}` }).expect(201)).body.id;
    van = (await post('/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'van', plate_no: `VN-${Date.now() % 1e6}` }).expect(201)).body.id;
  });
  afterAll(async () => { await app.close(); });

  it('registers a device with its SIM; the key is shown once; IMEI is checked and unique across companies', async () => {
    const T = auth(A.access_token);
    await http().post('/v1/telematics/devices').set(T).send({ vendor: 'teltonika', imei: '123456789012345' }).expect(400); // bad check digit
    await http().post('/v1/telematics/devices').set(T).send({ vendor: 'nokia', imei: imei() }).expect(400);
    await http().post('/v1/telematics/devices').set(T).send({ vendor: 'teltonika', imei: imei(), sim_msisdn: '5551234' }).expect(400);
    const im = imei();
    const r = await http().post('/v1/telematics/devices').set(T)
      .send({ vendor: 'teltonika', model: 'FMC130', imei: im, sim_iccid: '8996501234567890123', sim_msisdn: '+96550001111', sim_carrier: 'Zain' }).expect(201);
    expect(r.body.device_key).toMatch(/^fdk_[a-z0-9]{10}_/);
    expect(r.body).toMatchObject({ status: 'in_stock', has_key: true, installation: null, sim_carrier: 'Zain' });
    expect(r.body.key_hash).toBeUndefined();
    dev = { id: r.body.id, device_key: r.body.device_key, imei: im };
    // the same IMEI cannot be registered again, here or in another company (and the answer does not say which company)
    await http().post('/v1/telematics/devices').set(T).send({ vendor: 'teltonika', imei: im }).expect(409);
    const other = await http().post('/v1/telematics/devices').set(auth(B.access_token)).send({ vendor: 'jimi', imei: im }).expect(409);
    expect(JSON.stringify(other.body)).not.toContain(A.tenant.id);
    const list = await http().get('/v1/telematics/devices').set(T).expect(200);
    expect(list.body.data.map((x: { id: string }) => x.id)).toContain(dev.id);
    expect(JSON.stringify(list.body)).not.toContain('fdk_');
    // another company does not see it
    await http().get(`/v1/telematics/devices/${dev.id}`).set(auth(B.access_token)).expect(404);
    expect((await http().get('/v1/telematics/devices').set(auth(B.access_token)).expect(200)).body.data).toHaveLength(0);
  });

  it('ingestion needs a valid device key and is idempotent; points before installation belong to no vehicle', async () => {
    await ingest('nope', [{ recorded_at: ago(1), lat: 29.3, lng: 47.9 }]).expect(401);
    await ingest(`fdk_${'a'.repeat(10)}_${'b'.repeat(32)}`, [{ recorded_at: ago(1), lat: 29.3, lng: 47.9 }]).expect(401);
    await ingest(dev.device_key, []).expect(400);
    const p0 = [{ recorded_at: ago(30), lat: 29.30, lng: 47.90, speed_kmh: 0, ignition: false }];
    const r = await ingest(dev.device_key, p0).expect(200);
    expect(r.body).toMatchObject({ received: 1, stored: 1, not_installed: 1 });
    expect((await ingest(dev.device_key, p0).expect(200)).body).toMatchObject({ stored: 0, duplicates: 1 });
    const d1 = (await http().get(`/v1/telematics/devices/${dev.id}`).set(auth(A.access_token)).expect(200)).body;
    expect(d1.last_seen_at).not.toBeNull();
    expect(d1.last_point.lat).toBeCloseTo(29.3);
  });

  it('installs on a vehicle; the vehicle shows on the map with no driver and no shift (scenario 11)', async () => {
    const T = auth(A.access_token);
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T).send({ asset_id: '00000000-0000-4000-8000-000000000000' }).expect(404);
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T).send({ asset_id: car, installed_at: new Date(Date.now() + 3600e3).toISOString() }).expect(400);
    const r = await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T).send({ asset_id: car, installed_at: ago(20) }).expect(201);
    expect(r.body).toMatchObject({ status: 'installed', installation: { asset_id: car, is_primary: true } });
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T).send({ asset_id: van }).expect(409);
    // another company cannot install on our vehicle with its own device, nor see ours
    const bDev = (await http().post('/v1/telematics/devices').set(auth(B.access_token)).send({ vendor: 'generic', imei: imei() }).expect(201)).body;
    await http().post(`/v1/telematics/devices/${bDev.id}/install`).set(auth(B.access_token)).send({ asset_id: car }).expect(404);

    const pts = [
      { recorded_at: ago(15), lat: 29.3700, lng: 47.9700, speed_kmh: 40, heading: 90, ignition: true, movement: true, odometer_km: 120_000.5, ext_voltage: 27.9, fuel_pct: 60 },
      { recorded_at: ago(10), lat: 29.3800, lng: 47.9800, speed_kmh: 72.5, ignition: true, odometer_km: 120_002.0, temp1_c: 4.5 },
      { recorded_at: ago(5), speed_kmh: 0, ignition: false, ext_voltage: 27.1 },                       // no GPS fix (garage)
      { recorded_at: ago(60 * 24 * 8), lat: 29.1, lng: 47.1 },                                             // older than 7 days
      { recorded_at: ago(12), lat: 0, lng: 0 },                                                        // invalid fix
      { recorded_at: ago(11), lat: 29.37 },                                                            // lat without lng
    ];
    const ing = (await ingest(dev.device_key, pts).expect(200)).body;
    expect(ing).toMatchObject({ received: 6, stored: 3, out_of_window: 1, invalid: 2, not_installed: 0 });
    expect(ing.errors.map((e: { index: number }) => e.index)).toEqual([4, 5]);
    // the device's buffer resent out of order: nothing doubles, the state does not go back in time
    expect((await ingest(dev.device_key, [pts[1], pts[0]]).expect(200)).body).toMatchObject({ stored: 0, duplicates: 2 });

    const st = (await http().get(`/v1/assets/${car}/telematics`).set(T).expect(200)).body;
    expect(st.state).toMatchObject({ device_id: dev.id, ignition: false, speed_kmh: 0, fuel_pct: 60, temp1_c: 4.5 });
    expect(st.state.lat).toBeCloseTo(29.38); // last fix kept although the newest point had none
    expect(Number(st.state.odometer_km)).toBeCloseTo(120_002);
    expect(new Date(st.state.recorded_at).getTime()).toBeGreaterThan(new Date(st.state.fix_at).getTime());
    expect(st.installations[0]).toMatchObject({ device_id: dev.id, imei: dev.imei, removed_at: null });

    const map = (await http().get('/v1/map/vehicles').set(T).expect(200)).body;
    const v = map.vehicles.find((x: { asset_id: string }) => x.asset_id === car);
    expect(v).toMatchObject({ device_id: dev.id, driver_name: null, ignition: false, stale: false });
    expect(v.lat).toBeCloseTo(29.38);
    const live = (await http().get('/v1/map/live').set(T).expect(200)).body;
    expect(live.drivers).toHaveLength(0); // no shift, no phone: the vehicle is still tracked
    // since= returns only vehicles that reported after
    expect((await http().get(`/v1/map/vehicles?since=${encodeURIComponent(map.server_time)}`).set(T).expect(200)).body.vehicles).toHaveLength(0);
    expect((await http().get('/v1/map/vehicles').set(auth(B.access_token)).expect(200)).body.vehicles).toHaveLength(0);

    const tr = (await http().get(`/v1/assets/${car}/track?from=${encodeURIComponent(ago(60))}`).set(T).expect(200)).body;
    expect(tr.points).toHaveLength(2); // fixes only, and not the point from before the installation
    expect(tr.distance_km).toBeGreaterThan(1.3);
    expect(tr.distance_km).toBeLessThan(1.6);
    expect(tr.max_kmh).toBe(72.5);
    await http().get(`/v1/assets/${car}/track?from=${encodeURIComponent(ago(60 * 24 * 8))}`).set(T).expect(400);
    await http().get(`/v1/assets/${car}/track`).set(auth(B.access_token)).expect(404);
  });

  it('one primary tracker per vehicle; a second device can be added as secondary', async () => {
    const T = auth(A.access_token);
    const d2 = (await http().post('/v1/telematics/devices').set(T).send({ vendor: 'tracksolid', imei: imei() }).expect(201)).body;
    const c = await http().post(`/v1/telematics/devices/${d2.id}/install`).set(T).send({ asset_id: car }).expect(409);
    expect(c.body.message).toBe('vehicle_has_primary_device');
    await http().post(`/v1/telematics/devices/${d2.id}/install`).set(T).send({ asset_id: car, is_primary: false }).expect(201);
    // a secondary device's points are stored for the vehicle but do not move its map state
    await ingest(d2.device_key, [{ recorded_at: ago(1), lat: 28.5, lng: 48.1 }]).expect(200);
    const st = (await http().get(`/v1/assets/${car}/telematics`).set(T).expect(200)).body;
    expect(st.state.lat).toBeCloseTo(29.38);
    expect(st.installations).toHaveLength(2);
    await http().post(`/v1/telematics/devices/${d2.id}/remove`).set(T).send({ reason: 'تجربة' }).expect(201);
  });

  it('removal ends the installation; later points are not the vehicle\'s; history and audit stay', async () => {
    const T = auth(A.access_token);
    await http().patch(`/v1/telematics/devices/${dev.id}`).set(T).send({ status: 'retired' }).expect(409); // installed
    const r = await http().post(`/v1/telematics/devices/${dev.id}/remove`).set(T).send({ reason: 'نقل إلى مركبة أخرى' }).expect(201);
    expect(r.body).toMatchObject({ status: 'in_stock', installation: null });
    await http().post(`/v1/telematics/devices/${dev.id}/remove`).set(T).send({}).expect(409);
    expect((await ingest(dev.device_key, [{ recorded_at: new Date().toISOString(), lat: 29.0, lng: 48.0 }]).expect(200)).body).toMatchObject({ stored: 1, not_installed: 1 });
    const st = (await http().get(`/v1/assets/${car}/telematics`).set(T).expect(200)).body;
    expect(st.state.lat).toBeCloseTo(29.38); // the vehicle's last known place stays
    // reinstall on the van; the car's history keeps the first installation
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T).send({ asset_id: van }).expect(201);
    const one = (await http().get(`/v1/telematics/devices/${dev.id}`).set(T).expect(200)).body;
    expect(one.installations.map((i: { asset_id: string }) => i.asset_id)).toEqual([van, car]);
    const log = (await http().get('/v1/audit-log?target_type=telematics_device').set(T).expect(200)).body;
    const actions = (log.data ?? log).map((x: { action: string }) => x.action);
    expect(actions).toEqual(expect.arrayContaining(['telematics.device_added', 'telematics.device_installed', 'telematics.device_removed']));
  });

  it('a rotated key replaces the old one; a retired device stops sending and its IMEI can be registered again', async () => {
    const T = auth(A.access_token);
    const k = (await http().post(`/v1/telematics/devices/${dev.id}/key`).set(T).expect(201)).body.device_key;
    await ingest(dev.device_key, [{ recorded_at: ago(1), lat: 29.2, lng: 47.8 }]).expect(401);
    await ingest(k, [{ recorded_at: ago(1), lat: 29.2, lng: 47.8 }]).expect(200);
    await http().post(`/v1/telematics/devices/${dev.id}/remove`).set(T).send({ faulty: true, reason: 'عطل' }).expect(201);
    expect((await http().get(`/v1/telematics/devices/${dev.id}`).set(T).expect(200)).body.status).toBe('faulty');
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T).send({ asset_id: van }).expect(409);
    await http().patch(`/v1/telematics/devices/${dev.id}`).set(T).send({ status: 'retired' }).expect(200);
    await ingest(k, [{ recorded_at: ago(1), lat: 29.2, lng: 47.8 }]).expect(401);
    await http().post('/v1/telematics/devices').set(auth(B.access_token)).send({ vendor: 'teltonika', imei: dev.imei }).expect(201);
  });

  it('read-only roles cannot manage devices; a branch-limited user sees only their branch\'s vehicles on the map', async () => {
    const T = auth(A.access_token);
    const b1 = (await http().post('/v1/branches').set(T).send({ legal_entity_id: A.legal_entity_id, name: 'فرع ١' }).expect(201)).body.id;
    const b2 = (await http().post('/v1/branches').set(T).send({ legal_entity_id: A.legal_entity_id, name: 'فرع ٢' }).expect(201)).body.id;
    const a2 = (await http().post('/v1/assets').set(T).send({ legal_entity_id: A.legal_entity_id, asset_type: 'car', plate_no: `B2-${Date.now() % 1e6}`, branch_id: b2 }).expect(201)).body.id;
    const d3 = (await http().post('/v1/telematics/devices').set(T).send({ vendor: 'generic', imei: imei() }).expect(201)).body;
    await http().post(`/v1/telematics/devices/${d3.id}/install`).set(T).send({ asset_id: a2 }).expect(201);
    await ingest(d3.device_key, [{ recorded_at: ago(1), lat: 29.1, lng: 48.1 }]).expect(200);
    const phone = newPhone();
    await http().post('/v1/members').set(T).send({ phone, role_code: 'dispatcher', scope_branch_ids: [b1] }).expect(201);
    const scoped = auth((await joinAs(app, A.tenant.id, phone)).access_token);
    const seen = (await http().get('/v1/map/vehicles').set(scoped).expect(200)).body.vehicles.map((x: { asset_id: string }) => x.asset_id);
    expect(seen).not.toContain(a2);
    await http().get(`/v1/assets/${a2}/track`).set(scoped).expect(404);
    const acc = newPhone();
    await http().post('/v1/members').set(T).send({ phone: acc, role_code: 'accountant' }).expect(201);
    const accT = auth((await joinAs(app, A.tenant.id, acc)).access_token);
    await http().post('/v1/telematics/devices').set(accT).send({ vendor: 'generic', imei: imei() }).expect(403);
  });
});
