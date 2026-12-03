/**
 * Sector 21, the fleet office: the key cabinet (issue for a trip, auto-return with the vehicle, lost and found, the log)
 * and the monthly charge-back per department with budgets, locked once approved.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';

(hasDb ? describe : describe.skip)('Internal fleet office: keys and charge-back', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let A: Awaited<ReturnType<typeof onboard>>;
  let B: Awaited<ReturnType<typeof onboard>>;
  let dept: string;
  let manager: { token: string; user_id: string };
  let emp: { token: string; user_id: string };
  let car: string;
  let key: string;
  let spare: string;
  const post = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).post(path).set(auth(token)).send(body);
  const put = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).put(path).set(auth(token)).send(body);
  const patch = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).patch(path).set(auth(token)).send(body);
  const get = (path: string, token = A.access_token) => request(http).get(path).set(auth(token));
  const inH = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
  const kwMonth = (back = 0) => {
    const d = new Date(Date.now() + 3 * 3_600_000);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - back);
    return d.toISOString().slice(0, 7);
  };

  beforeAll(async () => {
    app = await createApp();
    http = app.getHttpServer();
    A = await onboard(app, 'مكتب أ');
    B = await onboard(app, 'مكتب ب');
    await put('/v1/internal/settings', { legal_entity_id: A.legal_entity_id, cost_per_km: '0.200', driver_cost_per_hour: '0' }).expect(200);
    const mp = newPhone();
    const m = (await post('/v1/members', { phone: mp, display_name: 'مدير الهندسة', role_code: 'employee' }).expect(201)).body;
    manager = { token: (await joinAs(app, A.tenant.id, mp)).access_token, user_id: m.user_id };
    dept = (await post('/v1/internal/departments', { legal_entity_id: A.legal_entity_id, name: 'الهندسة', cost_center: 'CC-200', manager_user_id: manager.user_id, monthly_budget: '1.000' }).expect(201)).body.id;
    await patch(`/v1/members/${m.id}`, { department_id: dept }).expect(200);
    const ep = newPhone();
    const e = (await post('/v1/members', { phone: ep, display_name: 'مهندس الموقع', role_code: 'employee', department_id: dept }).expect(201)).body;
    emp = { token: (await joinAs(app, A.tenant.id, ep)).access_token, user_id: e.user_id };
    car = (await post('/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'car', plate_no: `K-${Date.now() % 100000}`, odometer_km: 1_000 }).expect(201)).body.id;
  });
  afterAll(async () => app?.close());

  it('departments carry a monthly budget', async () => {
    const d = (await get('/v1/internal/departments').expect(200)).body.data.find((x: { id: string }) => x.id === dept);
    expect(d.monthly_budget).toBe('1.000');
    await patch(`/v1/internal/departments/${dept}`, { monthly_budget: '-1' }).expect(400);
    expect((await patch(`/v1/internal/departments/${dept}`, { monthly_budget: '2.000' }).expect(200)).body.monthly_budget).toBe('2.000');
  });

  it('registers key sets per vehicle, once per label', async () => {
    key = (await post('/v1/internal/keys', { asset_id: car, label: 'أساسي', tag: 'RF-001' }).expect(201)).body.id;
    spare = (await post('/v1/internal/keys', { asset_id: car, label: 'احتياطي' }).expect(201)).body.id;
    await post('/v1/internal/keys', { asset_id: car, label: 'أساسي' }).expect(409);
    await post('/v1/internal/keys', { asset_id: car, label: 'x' }, emp.token).expect(403);
    const l = (await get(`/v1/internal/keys?asset_id=${car}`).expect(200)).body.data;
    expect(l.map((k: { label: string; status: string }) => [k.label, k.status])).toEqual([['أساسي', 'in_cabinet'], ['احتياطي', 'in_cabinet']]);
  });

  let r: { id: string; version: number };
  it('a key issued for a trip goes to the requester and comes back with the vehicle', async () => {
    r = (await post('/v1/internal/requests', { purpose: 'زيارة موقع', starts_at: inH(0.1), ends_at: inH(3) }, emp.token).expect(201)).body;
    await post(`/v1/internal/keys/${key}/issue`, { request_id: r.id }).expect(409); // not allocated yet
    r = (await post(`/v1/internal/requests/${r.id}/decide`, { version: r.version, approve: true }, manager.token).expect(200)).body;
    r = (await post(`/v1/internal/requests/${r.id}/allocate`, { version: r.version, asset_id: car }).expect(200)).body;
    await post(`/v1/internal/keys/${key}/issue`, {}).expect(400);
    const k = (await post(`/v1/internal/keys/${key}/issue`, { request_id: r.id }).expect(200)).body;
    expect(k).toMatchObject({ status: 'issued', holder_name: 'مهندس الموقع', holder_user_id: emp.user_id, request_id: r.id, overdue: false });
    expect(k.due_back_at).toBeTruthy();
    await post(`/v1/internal/keys/${key}/issue`, { holder_name: 'شخص آخر' }).expect(409);
    r = (await post(`/v1/internal/requests/${r.id}/handover`, { version: r.version, odometer_km: 1_000 }).expect(200)).body;
    r = (await post(`/v1/internal/requests/${r.id}/return`, { version: r.version, odometer_km: 1_050 }).expect(200)).body;
    expect((await get(`/v1/internal/keys?asset_id=${car}&status=in_cabinet`).expect(200)).body.data).toHaveLength(2);
    const log = (await get(`/v1/internal/keys/${key}/movements`).expect(200)).body.data;
    expect(log.map((m: { action: string }) => m.action)).toEqual(['return', 'issue']);
    expect(log[0].note).toBe('returned with the vehicle');
  });

  it('a key held past its due time shows in the exceptions; lost needs a note; found and retire', async () => {
    await post(`/v1/internal/keys/${spare}/issue`, { holder_name: 'فني الصيانة', due_back_at: inH(-1) }).expect(200);
    const ex = (await get('/v1/internal/exceptions').expect(200)).body;
    expect(ex.keys_overdue.map((k: { id: string }) => k.id)).toEqual([spare]);
    await post(`/v1/internal/keys/${spare}/lost`, {}).expect(400);
    expect((await post(`/v1/internal/keys/${spare}/lost`, { note: 'فُقد في الورشة' }).expect(200)).body.status).toBe('lost');
    await post(`/v1/internal/keys/${spare}/issue`, { holder_name: 'x' }).expect(409);
    expect((await post(`/v1/internal/keys/${spare}/found`, {}).expect(200)).body.status).toBe('in_cabinet');
    expect((await post(`/v1/internal/keys/${spare}/retire`, { note: 'نسخة تالفة' }).expect(200)).body.status).toBe('retired');
    await post(`/v1/internal/keys/${spare}/found`, {}).expect(409);
    expect((await get(`/v1/internal/keys/${spare}/movements`).expect(200)).body.data.map((m: { action: string }) => m.action)).toEqual(['retire', 'found', 'lost', 'issue']);
  });

  it('computes the month per department against its budget; the current month cannot be approved', async () => {
    await post('/v1/internal/chargebacks', { month: '2026-13' }).expect(400);
    const c = (await post('/v1/internal/chargebacks', { month: kwMonth() }).expect(200)).body;
    expect(c).toMatchObject({ written: 1, locked: 0 });
    const s = (await get(`/v1/internal/chargebacks?month=${kwMonth()}`).expect(200)).body;
    expect(s).toMatchObject({ status: 'draft', total: '10.000' });
    expect(s.data[0]).toMatchObject({ department_id: dept, cost_center: 'CC-200', trips: 1, km: 50, distance_cost: '10.000', total: '10.000', budget: '2.000', variance: '8.000', cost_per_km: '0.200' });
    await post('/v1/internal/chargebacks/approve', { month: kwMonth() }).expect(409);
  });

  it('an approved month is locked: recomputing leaves it alone', async () => {
    const prev = kwMonth(1);
    await post('/v1/internal/chargebacks/approve', { month: prev }).expect(409); // nothing computed
    await post('/v1/internal/chargebacks', { month: prev }).expect(200);
    expect((await post('/v1/internal/chargebacks/approve', { month: prev }).expect(200)).body.approved).toBe(1);
    expect((await post('/v1/internal/chargebacks', { month: prev }).expect(200)).body).toMatchObject({ written: 0, locked: 1 });
    const s = (await get(`/v1/internal/chargebacks?month=${prev}`).expect(200)).body;
    expect(s).toMatchObject({ status: 'approved', total: '0.000' });
    expect(s.data[0].approved_at).toBeTruthy();
  });

  it('isolation and permissions', async () => {
    await get(`/v1/internal/keys/${key}/movements`, B.access_token).expect(404);
    expect((await get('/v1/internal/keys', B.access_token).expect(200)).body.data).toEqual([]);
    expect((await get(`/v1/internal/chargebacks?month=${kwMonth()}`, B.access_token).expect(200)).body.data).toEqual([]);
    await post(`/v1/internal/keys/${key}/issue`, { holder_name: 'x' }, emp.token).expect(403);
    await post('/v1/internal/chargebacks', { month: kwMonth() }, manager.token).expect(403);
    await get(`/v1/internal/chargebacks?month=${kwMonth()}`, emp.token).expect(403);
  });
});
