import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';

const d = hasDb ? describe : describe.skip;

/** Batch 8: the vehicle's digital profile, lifecycle money behind billing:read, contracts and installments. */
d('vehicle digital profile', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  let A: Awaited<ReturnType<typeof onboard>>, B: Awaited<ReturnType<typeof onboard>>;
  let T: Record<string, string>, truck: string, driver: string, dispatcher: string;

  beforeAll(async () => {
    app = await createApp();
    A = await onboard(app, 'شركة الملف الرقمي');
    B = await onboard(app, 'شركة أخرى');
    T = auth(A.access_token);
    driver = (await http().post('/v1/workers').set(T).send({ legal_entity_id: A.legal_entity_id, kind: 'driver', display_name: 'سالم' }).expect(201)).body.id;
    truck = (await http().post('/v1/assets').set(T).send({
      legal_entity_id: A.legal_entity_id, asset_type: 'truck', plate_no: `VP-${Date.now() % 1e6}`, make: 'Volvo', model: 'FH', year: 2024,
      vin: 'YV2RT40A5LB123456', chassis_no: 'CH-778', color: 'أبيض', fuel_type: 'diesel', ownership_type: 'financed',
      department: 'النقل الثقيل', payload_kg: 26000, engine_hours: 1520.5, refrigerated: false, default_worker_id: driver, odometer_km: 41000,
    }).expect(201)).body.id;
    const phone = newPhone();
    await http().post('/v1/members').set(T).send({ phone, role_code: 'dispatcher' }).expect(201);
    dispatcher = (await joinAs(app, A.tenant.id, phone)).access_token;
  });
  afterAll(async () => { await app.close(); });

  it('stores the general details and shows them on the profile with the default driver', async () => {
    const p = (await http().get(`/v1/assets/${truck}/profile`).set(T).expect(200)).body;
    expect(p.asset).toMatchObject({ chassis_no: 'CH-778', color: 'أبيض', fuel_type: 'diesel', ownership_type: 'financed', payload_kg: 26000,
      engine_hours: 1520.5, default_worker_name: 'سالم', department: 'النقل الثقيل' });
    expect(p).toMatchObject({ device: null, alerts_open: 0, lifecycle: null, can_see_money: true });
    await http().patch(`/v1/assets/${truck}`).set(T).send({ fuel_type: 'jet' }).expect(400);
    // clearing the default driver
    expect((await http().patch(`/v1/assets/${truck}`).set(T).send({ default_worker_id: null }).expect(200)).body.default_worker_id).toBeNull();
    await http().patch(`/v1/assets/${truck}`).set(T).send({ default_worker_id: driver }).expect(200);
  });

  it('lifecycle: purchase and straight-line depreciation; omitted fields keep their value', async () => {
    const r = (await http().put(`/v1/assets/${truck}/lifecycle`).set(T).send({
      acquired_on: '2024-01-01', acquisition_cost: '36000', supplier: 'الوكيل', useful_life_months: 60, residual_value: '6000',
      warranty_until: '2027-01-01', warranty_km: 300000, replace_at_km: 45000,
    }).expect(200)).body;
    expect(r.lifecycle).toMatchObject({ acquisition_cost: 36000, currency: 'KWD', depreciation_method: 'straight_line' });
    expect(r.depreciation.monthly).toBe(500);
    expect(r.depreciation.book_value).toBe(36000 - 500 * r.depreciation.months_elapsed);
    const again = (await http().put(`/v1/assets/${truck}/lifecycle`).set(T).send({ supplier: 'وكيل آخر' }).expect(200)).body.lifecycle;
    expect(again).toMatchObject({ supplier: 'وكيل آخر', acquisition_cost: 36000, residual_value: 6000, useful_life_months: 60 });
    await http().put(`/v1/assets/${truck}/lifecycle`).set(T).send({ residual_value: '99999' }).expect(400);
    const p = (await http().get(`/v1/assets/${truck}/profile`).set(T).expect(200)).body.lifecycle;
    expect(p.warranty.active).toBe(true);
    expect(p.replacement).toMatchObject({ due: false, soon: true });
    expect(typeof p.book_value).toBe('number');
  });

  it('a dispatcher sees the profile without amounts and cannot open the money tabs', async () => {
    const D = auth(dispatcher);
    const p = (await http().get(`/v1/assets/${truck}/profile`).set(D).expect(200)).body;
    expect(p.can_see_money).toBe(false);
    expect(p.lifecycle.book_value).toBeUndefined();
    expect(JSON.stringify(p)).not.toContain('36000');
    await http().get(`/v1/assets/${truck}/lifecycle`).set(D).expect(403);
    await http().get(`/v1/assets/${truck}/contracts`).set(D).expect(403);
    await http().get('/v1/asset-contracts/attention').set(D).expect(403);
    const act = (await http().get(`/v1/assets/${truck}/activity`).set(D).expect(200)).body.data;
    expect(act.map((x: { action: string }) => x.action)).toEqual(expect.arrayContaining(['asset.created', 'asset.lifecycle_updated']));
    expect(JSON.stringify(act)).not.toContain('36000');
  });

  it('financing with installments: schedule, pay once, a second payment of the same installment is refused', async () => {
    const start = new Date(Date.now() - 70 * 86400e3).toISOString().slice(0, 10);
    const k = (await http().post(`/v1/assets/${truck}/contracts`).set(T).send({
      kind: 'financing', counterparty: 'بيت التمويل', ref_no: 'F-1', starts_on: start, principal: '30000', down_payment: '6000',
      periodic_amount: '600', period: 'monthly', installments: 48,
    }).expect(201)).body;
    let one = (await http().get(`/v1/asset-contracts/${k.id}`).set(T).expect(200)).body;
    expect(one.schedule.rows).toHaveLength(48);
    expect(one.schedule.overdue_count).toBeGreaterThanOrEqual(2);
    const paid = (await http().post(`/v1/asset-contracts/${k.id}/payments`).set(T).send({ installment_no: 1, reference: 'TRX-1' }).expect(201)).body;
    expect(paid.payment.amount).toBe(600);
    expect(paid.schedule.paid_count).toBe(1);
    await http().post(`/v1/asset-contracts/${k.id}/payments`).set(T).send({ installment_no: 1 }).expect(409);
    await http().post(`/v1/asset-contracts/${k.id}/payments`).set(T).send({ installment_no: 49 }).expect(400);
    one = (await http().get(`/v1/asset-contracts/${k.id}`).set(T).expect(200)).body;
    expect(one.schedule.remaining_amount).toBe(600 * 47);
    const att = (await http().get('/v1/asset-contracts/attention').set(T).expect(200)).body.data;
    expect(att.find((x: { id: string }) => x.id === k.id)?.overdue_count).toBeGreaterThanOrEqual(1);
  });

  it('insurance ending soon shows for attention; ending a contract twice is refused', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const ends = new Date(Date.now() + 10 * 86400e3).toISOString().slice(0, 10);
    await http().post(`/v1/assets/${truck}/contracts`).set(T).send({ kind: 'lease', counterparty: 'x', starts_on: today, coverage: 'comprehensive' }).expect(400);
    const ins = (await http().post(`/v1/assets/${truck}/contracts`).set(T).send({
      kind: 'insurance', counterparty: 'شركة التأمين', starts_on: '2026-01-01', ends_on: ends, coverage: 'comprehensive', periodic_amount: '450', period: 'once', installments: 1,
    }).expect(201)).body;
    const att = (await http().get('/v1/asset-contracts/attention?days=30').set(T).expect(200)).body.data;
    expect(att.find((x: { id: string }) => x.id === ins.id)).toMatchObject({ ending: true, expired: false, kind: 'insurance' });
    const list = (await http().get(`/v1/assets/${truck}/contracts`).set(T).expect(200)).body.data;
    expect(list.map((x: { kind: string }) => x.kind)).toEqual(expect.arrayContaining(['financing', 'insurance']));
    expect((await http().patch(`/v1/asset-contracts/${ins.id}`).set(T).send({ status: 'ended' }).expect(200)).body).toMatchObject({ status: 'ended' });
    await http().patch(`/v1/asset-contracts/${ins.id}`).set(T).send({ status: 'canceled' }).expect(409);
  });

  it('disposal retires the vehicle and records the gain or loss', async () => {
    const r = (await http().put(`/v1/assets/${truck}/lifecycle`).set(T).send({ disposed_on: '2026-12-01', disposal_method: 'sold', disposal_value: '25000', disposal_party: 'مشترٍ' }).expect(200)).body;
    expect(r.depreciation.gain_loss).toBe(25000 - r.depreciation.book_value);
    expect((await http().get(`/v1/assets/${truck}`).set(T).expect(200)).body.status).toBe('retired');
    const act = (await http().get(`/v1/assets/${truck}/activity`).set(T).expect(200)).body.data;
    expect(act[0]).toMatchObject({ action: 'asset.disposed' });
    expect(act[0].fields).toEqual(expect.arrayContaining(['disposed_on', 'disposal_method']));
  });

  it('another company cannot see the profile, lifecycle or contracts', async () => {
    const X = auth(B.access_token);
    await http().get(`/v1/assets/${truck}/profile`).set(X).expect(404);
    await http().get(`/v1/assets/${truck}/lifecycle`).set(X).expect(404);
    await http().put(`/v1/assets/${truck}/lifecycle`).set(X).send({ supplier: 'x' }).expect(404);
    await http().post(`/v1/assets/${truck}/contracts`).set(X).send({ kind: 'lease', counterparty: 'x', starts_on: '2026-01-01' }).expect(404);
    const list = (await http().get(`/v1/assets/${truck}/contracts`).set(T).expect(200)).body.data;
    await http().get(`/v1/asset-contracts/${list[0].id}`).set(X).expect(404);
    await http().post(`/v1/asset-contracts/${list[0].id}/payments`).set(X).send({ installment_no: 2 }).expect(404);
    expect((await http().get('/v1/asset-contracts/attention').set(X).expect(200)).body.data).toHaveLength(0);
  });
});
