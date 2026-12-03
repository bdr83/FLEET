import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';
import { validImei } from '../src/telematics/telemetry';
import { AlertsService } from '../src/telematics/alerts.service';

const d = hasDb ? describe : describe.skip;

function imei(): string {
  const body = '35' + String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 1e4)).padStart(4, '0');
  for (let c = 0; c < 10; c++) if (validImei(body + c)) return body + c;
  throw new Error('unreachable');
}

/** Telematics 3: geofences, alert rules (overspeed, zone enter/exit, low voltage, unplug, after hours, offline), alerts, trips. */
d('geofences, alerts and trips', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  let A: Awaited<ReturnType<typeof onboard>>, B: Awaited<ReturnType<typeof onboard>>;
  let truck: string, key: string, yard: string;
  const T = () => auth(A.access_token);
  // a fixed 10-minute window starting 50 minutes ago, one point per minute
  const base = Date.now() - 50 * 60_000;
  const at = (min: number) => new Date(base + min * 60_000).toISOString();
  const send = (points: object[]) => http().post('/v1/telematics/ingest').set('X-Device-Key', key).send({ points }).expect(200);

  beforeAll(async () => {
    app = await createApp();
    A = await onboard(app, 'تنبيهات الأسطول');
    B = await onboard(app, 'شركة أخرى');
    truck = (await http().post('/v1/assets').set(T()).send({ legal_entity_id: A.legal_entity_id, asset_type: 'truck', plate_no: `AL-${Date.now() % 1e6}` }).expect(201)).body.id;
    const dev = (await http().post('/v1/telematics/devices').set(T()).send({ vendor: 'generic', imei: imei() }).expect(201)).body;
    key = dev.device_key;
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T()).send({ asset_id: truck, installed_at: new Date(base - 3600e3).toISOString() }).expect(201);
  });
  afterAll(async () => { await app.close(); });

  it('creates circle and polygon zones; checks shapes and names', async () => {
    await http().post('/v1/geofences').set(T()).send({ name: 'x', kind: 'circle', center: [29.37], radius_m: 300 }).expect(400);
    await http().post('/v1/geofences').set(T()).send({ name: 'x', kind: 'circle', center: [29.37, 47.97], radius_m: 5 }).expect(400);
    await http().post('/v1/geofences').set(T()).send({ name: 'x', kind: 'polygon', points: [[29.3, 47.9], [29.4, 48.0], [29.3, 48.0], [29.4, 47.9]] }).expect(400); // crosses itself
    const c = await http().post('/v1/geofences').set(T()).send({ name: 'ساحة الشويخ', kind: 'circle', center: [29.3500, 47.9300], radius_m: 500 }).expect(201);
    expect(c.body).toMatchObject({ kind: 'circle', radius_m: 500, active: true });
    expect(Number(c.body.area_m2)).toBeGreaterThan(780_000); // π·500² ≈ 785,398
    expect(Number(c.body.area_m2)).toBeLessThan(790_000);
    yard = c.body.id;
    await http().post('/v1/geofences').set(T()).send({ name: 'ساحة الشويخ', kind: 'circle', center: [29.35, 47.93], radius_m: 100 }).expect(409);
    const p = await http().post('/v1/geofences').set(T()).send({ name: 'المصنع', kind: 'polygon', points: [[29.30, 47.90], [29.30, 47.95], [29.33, 47.95], [29.33, 47.90]] }).expect(201);
    expect(p.body.area.type).toBe('Polygon');
    expect((await http().get('/v1/geofences').set(auth(B.access_token)).expect(200)).body.data).toHaveLength(0);
  });

  it('creates rules with checked thresholds', async () => {
    await http().post('/v1/alert-rules').set(T()).send({ name: 'سرعة', kind: 'overspeed' }).expect(400);
    await http().post('/v1/alert-rules').set(T()).send({ name: 'سرعة', kind: 'overspeed', threshold: 900 }).expect(400);
    await http().post('/v1/alert-rules').set(T()).send({ name: 'دخول', kind: 'geofence_enter' }).expect(400);
    await http().post('/v1/alert-rules').set(T()).send({ name: 'دوام', kind: 'after_hours', params: { from: '6:00', to: '18:00' } }).expect(400);
    await http().post('/v1/alert-rules').set(auth(B.access_token)).send({ name: 'دخول', kind: 'geofence_enter', geofence_id: yard }).expect(404);
    const mk = (body: object) => http().post('/v1/alert-rules').set(T()).send(body).expect(201);
    await mk({ name: 'تجاوز 100', kind: 'overspeed', threshold: 100, cooldown_min: 5 });
    await mk({ name: 'دخول الساحة', kind: 'geofence_enter', geofence_id: yard, cooldown_min: 0 });
    await mk({ name: 'خروج من الساحة', kind: 'geofence_exit', geofence_id: yard, cooldown_min: 0 });
    await mk({ name: 'بطارية', kind: 'low_voltage', threshold: 11.5, asset_ids: [truck] });
    await mk({ name: 'فصل الجهاز', kind: 'unplug' });
    const rules = (await http().get('/v1/alert-rules').set(T()).expect(200)).body.data;
    expect(rules).toHaveLength(5);
    expect(rules.find((r: { kind: string }) => r.kind === 'geofence_enter').geofence_name).toBe('ساحة الشويخ');
  });

  it('raises alerts from telemetry: overspeed with cooldown, zone exit and enter, low voltage, unplug; resending raises nothing new', async () => {
    const yardPt = { lat: 29.3500, lng: 47.9300 }, road = { lat: 29.3600, lng: 47.9500 }; // 2.2 km apart
    const pts = [
      { recorded_at: at(0), ...yardPt, speed_kmh: 0, ignition: true, ext_voltage: 12.6 },   // first sighting inside: no alert
      { recorded_at: at(1), ...road, speed_kmh: 80, ignition: true, ext_voltage: 12.6 },    // left the yard
      { recorded_at: at(2), ...road, speed_kmh: 120, ignition: true },                       // overspeed
      { recorded_at: at(3), ...road, speed_kmh: 130, ignition: true },                       // within the 5-minute cooldown
      { recorded_at: at(9), ...road, speed_kmh: 125, ignition: true },                       // after the cooldown
      { recorded_at: at(10), ...yardPt, speed_kmh: 10, ignition: true, ext_voltage: 11.2 }, // back in the yard, battery low
      { recorded_at: at(11), ...yardPt, speed_kmh: 0, ignition: false, event: 'unplug' },
    ];
    const r = (await send(pts)).body;
    expect(r.alerts).toBe(6);
    const list = (await http().get('/v1/alerts').set(T()).expect(200)).body;
    const kinds = list.data.map((x: { kind: string }) => x.kind).sort();
    expect(kinds).toEqual(['geofence_enter', 'geofence_exit', 'low_voltage', 'overspeed', 'overspeed', 'unplug']);
    expect(list.open).toBe(6);
    const sp = list.data.filter((x: { kind: string }) => x.kind === 'overspeed').map((x: { value: number; occurred_at: string }) => [x.value, new Date(x.occurred_at).toISOString()]);
    expect(sp).toEqual([[125, at(9)], [120, at(2)]]);
    expect(list.data.find((x: { kind: string }) => x.kind === 'geofence_exit')).toMatchObject({ plate_no: expect.stringMatching(/^AL-/), lat: expect.any(Number) });
    // the device resends its buffer: no duplicate alerts
    expect((await send(pts)).body).toMatchObject({ stored: 0, alerts: 0 });
    // another company sees none
    expect((await http().get('/v1/alerts').set(auth(B.access_token)).expect(200)).body.data).toHaveLength(0);
  });

  it('acknowledges an alert once, with a note; filters by status and kind', async () => {
    const open = (await http().get('/v1/alerts?kind=unplug').set(T()).expect(200)).body.data;
    expect(open).toHaveLength(1);
    await http().post(`/v1/alerts/${open[0].id}/ack`).set(auth(B.access_token)).send({}).expect(404);
    await http().post(`/v1/alerts/${open[0].id}/ack`).set(T()).send({ note: 'السائق فصل الجهاز للصيانة' }).expect(201);
    await http().post(`/v1/alerts/${open[0].id}/ack`).set(T()).send({}).expect(409);
    const acked = (await http().get('/v1/alerts?status=acknowledged').set(T()).expect(200)).body.data;
    expect(acked).toHaveLength(1);
    expect(acked[0]).toMatchObject({ note: 'السائق فصل الجهاز للصيانة', acknowledged_by_name: null });
    expect((await http().get('/v1/alerts').set(T()).expect(200)).body.open).toBe(5);
    await http().get('/v1/alerts?status=bad').set(T()).expect(400);
  });

  it('after-hours use: ignition on outside working hours in Kuwait time', async () => {
    // working hours that exclude the current Kuwait time, so the next points are "after hours"
    const kwNow = new Date(Date.now() + 3 * 3600e3);
    const hh = (h: number) => String((h + 24) % 24).padStart(2, '0');
    const from = `${hh(kwNow.getUTCHours() + 2)}:00`, to = `${hh(kwNow.getUTCHours() + 4)}:00`;
    await http().post('/v1/alert-rules').set(T()).send({ name: 'خارج الدوام', kind: 'after_hours', params: { from, to } }).expect(201);
    expect((await send([{ recorded_at: new Date().toISOString(), lat: 29.35, lng: 47.93, speed_kmh: 20, ignition: true }]) /* still in the yard: no zone change */).body.alerts).toBe(1);
  });

  it('device offline: one alert per silence from the timer sweep', async () => {
    const other = (await http().post('/v1/assets').set(T()).send({ legal_entity_id: A.legal_entity_id, asset_type: 'van', plate_no: `OF-${Date.now() % 1e6}` }).expect(201)).body.id;
    const dev = (await http().post('/v1/telematics/devices').set(T()).send({ vendor: 'generic', imei: imei() }).expect(201)).body;
    await http().post(`/v1/telematics/devices/${dev.id}/install`).set(T()).send({ asset_id: other, installed_at: new Date(Date.now() - 7200e3).toISOString() }).expect(201);
    await http().post('/v1/telematics/ingest').set('X-Device-Key', dev.device_key).send({ points: [{ recorded_at: new Date(Date.now() - 90 * 60_000).toISOString(), lat: 29.2, lng: 48.0 }] }).expect(200);
    await http().post('/v1/alert-rules').set(T()).send({ name: 'انقطاع الجهاز', kind: 'device_offline', threshold: 60, asset_ids: [other] }).expect(201);
    const sweeper = app.get(AlertsService);
    expect(await sweeper.sweepOffline()).toBe(1);
    expect(await sweeper.sweepOffline()).toBe(0);
    const al = (await http().get(`/v1/alerts?kind=device_offline&asset_id=${other}`).set(T()).expect(200)).body.data;
    expect(al).toHaveLength(1);
    expect(al[0].value).toBeGreaterThanOrEqual(89);
  });

  it('trips and stops of the day from the tracker', async () => {
    const day = new Date(base + 3 * 3600e3).toISOString().slice(0, 10);
    const r = (await http().get(`/v1/assets/${truck}/trips?date=${day}`).set(T()).expect(200)).body;
    expect(r.trips.length).toBeGreaterThanOrEqual(1);
    expect(r.trips[0]).toMatchObject({ start: at(0), end: at(11), max_kmh: 130, open: false });
    expect(r.trips[0].distance_km).toBeGreaterThan(4); // out and back
    expect(r.trips[0].distance_km).toBeLessThan(5);
    expect(r.totals.trips).toBe(r.trips.length);
    await http().get(`/v1/assets/${truck}/trips?date=2026-13-01`).set(T()).expect(400);
    await http().get(`/v1/assets/${truck}/trips`).set(auth(B.access_token)).expect(404);
  });

  it('a branch-limited user sees alerts only for their branch\'s vehicles; accountants cannot change rules', async () => {
    const b1 = (await http().post('/v1/branches').set(T()).send({ legal_entity_id: A.legal_entity_id, name: 'فرع' }).expect(201)).body.id;
    const phone = newPhone();
    await http().post('/v1/members').set(T()).send({ phone, role_code: 'dispatcher', scope_branch_ids: [b1] }).expect(201);
    const scoped = auth((await joinAs(app, A.tenant.id, phone)).access_token);
    // the truck has no branch (company-wide) so it is visible; move it to another branch and it disappears
    const b2 = (await http().post('/v1/branches').set(T()).send({ legal_entity_id: A.legal_entity_id, name: 'فرع ٢' }).expect(201)).body.id;
    expect((await http().get('/v1/alerts?status=all').set(scoped).expect(200)).body.data.length).toBeGreaterThan(0);
    await http().patch(`/v1/assets/${truck}`).set(T()).send({ branch_id: b2 }).expect(200);
    const seen = (await http().get('/v1/alerts?status=all').set(scoped).expect(200)).body.data.map((x: { asset_id: string }) => x.asset_id);
    expect(seen).not.toContain(truck);
    const acc = newPhone();
    await http().post('/v1/members').set(T()).send({ phone: acc, role_code: 'accountant' }).expect(201);
    const accT = auth((await joinAs(app, A.tenant.id, acc)).access_token);
    await http().post('/v1/alert-rules').set(accT).send({ name: 'x', kind: 'unplug' }).expect(403);
  });
});
