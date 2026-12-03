/**
 * Sector 29, own-fleet distribution: batches and expiry. A tracked product names its batch on the load; expired, recalled or
 * too-short goods stay in the warehouse; a recall shows routes still carrying the batch; trace lists where a batch went.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';

(hasDb ? describe : describe.skip)('Distribution batches and expiry', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let A: Awaited<ReturnType<typeof onboard>>;
  let B: Awaited<ReturnType<typeof onboard>>;
  let driver: { token: string; id: string };
  let driver2: { token: string; id: string };
  let truck: string;
  let truck2: string;
  let milk: string;
  let yogurt: string;
  let shop: string;
  const post = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).post(path).set(auth(token)).send(body);
  const patch = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).patch(path).set(auth(token)).send(body);
  const get = (path: string, token = A.access_token) => request(http).get(path).set(auth(token));
  const kwDay = (plus = 0) => new Date(Date.now() + 3 * 3_600_000 + plus * 86_400_000).toISOString().slice(0, 10);
  async function op(token: string, o: Record<string, unknown>) {
    return (await post('/v1/driver/sync', { ops: [{ client_op_id: randomUUID(), occurred_at: new Date().toISOString(), ...o }] }, token).expect(200)).body.results[0];
  }
  const route = (items: Record<string, unknown>[], extra: Record<string, unknown> = {}) => ({
    legal_entity_id: A.legal_entity_id, route_date: kwDay(), asset_id: truck, driver_worker_id: driver.id, start_time: '00:00', end_time: '23:59',
    stops: [{ name: 'جمعية الروضة', customer_id: shop, payment: 'credit', items }], ...extra,
  });

  beforeAll(async () => {
    app = await createApp();
    http = app.getHttpServer();
    A = await onboard(app, 'ألبان الدفعات');
    B = await onboard(app, 'شركة ب');
    const mk = async (name: string) => {
      const phone = newPhone();
      const w = (await post('/v1/workers', { legal_entity_id: A.legal_entity_id, kind: 'driver', display_name: name, phone }).expect(201)).body;
      return { token: (await joinAs(app, A.tenant.id, phone)).access_token, id: w.id };
    };
    driver = await mk('سائق أ');
    driver2 = await mk('سائق ب');
    truck = (await post('/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'truck', plate_no: `B-${Date.now() % 100000}` }).expect(201)).body.id;
    truck2 = (await post('/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'truck', plate_no: `D-${Date.now() % 100000}` }).expect(201)).body.id;
    shop = (await post('/v1/customers', { legal_entity_id: A.legal_entity_id, name: 'جمعية الروضة' }).expect(201)).body.id;
  });
  afterAll(async () => app?.close());

  it('products can require a batch and a minimum shelf life', async () => {
    const m = (await post('/v1/distribution/products', { legal_entity_id: A.legal_entity_id, sku: 'MLK', name: 'حليب', price: '0.350', track_batches: true, min_shelf_days: 3 }).expect(201)).body;
    expect(m).toMatchObject({ track_batches: true, min_shelf_days: 3 });
    milk = m.id;
    yogurt = (await post('/v1/distribution/products', { legal_entity_id: A.legal_entity_id, sku: 'YGT', name: 'لبن', price: '0.200' }).expect(201)).body.id;
    await post('/v1/distribution/products', { legal_entity_id: A.legal_entity_id, sku: 'X', name: 'x', min_shelf_days: -1 }).expect(400);
    expect((await patch(`/v1/distribution/products/${yogurt}`, { min_shelf_days: 2 }).expect(200)).body.min_shelf_days).toBe(2);
  });

  let fresh: string, short: string, old: string;
  it('registers batches with expiry, once per product', async () => {
    fresh = (await post('/v1/distribution/batches', { product_id: milk, batch_no: 'L-1001', produced_on: kwDay(-1), expiry_date: kwDay(10), qty: 500 }).expect(201)).body.id;
    short = (await post('/v1/distribution/batches', { product_id: milk, batch_no: 'L-0990', expiry_date: kwDay(2) }).expect(201)).body.id;
    old = (await post('/v1/distribution/batches', { product_id: milk, batch_no: 'L-0900', expiry_date: kwDay(-1) }).expect(201)).body.id;
    await post('/v1/distribution/batches', { product_id: milk, batch_no: 'L-1001', expiry_date: kwDay(5) }).expect(409);
    await post('/v1/distribution/batches', { product_id: milk, batch_no: 'bad no', expiry_date: kwDay(5) }).expect(400);
    await post('/v1/distribution/batches', { product_id: milk, batch_no: 'L-2', produced_on: kwDay(3), expiry_date: kwDay(1) }).expect(400);
    const l = (await get('/v1/distribution/batches?sku=MLK').expect(200)).body.data;
    expect(l.map((b: { batch_no: string; days_left: number }) => [b.batch_no, b.days_left])).toEqual([['L-0900', -1], ['L-0990', 2], ['L-1001', 10]]);
    expect((await get('/v1/distribution/batches?expiring_within=7').expect(200)).body.data.map((b: { batch_no: string }) => b.batch_no)).toEqual(['L-0900', 'L-0990']);
  });

  it('the load refuses missing, expired, short-dated or mismatched batches', async () => {
    await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 10 }])).expect(400);                                  // tracked: batch needed
    await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 10, batch: 'NOPE' }])).expect(400);
    const exp = await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 10, batch: 'L-0900' }])).expect(400);
    expect(exp.body.message).toMatch(/expired/);
    const sh = await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 10, batch: 'L-0990' }])).expect(400);
    expect(sh.body.message).toMatch(/2 days left, below the product minimum of 3/);
    await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 10, batch: 'L-1001', expiry: kwDay(9) }])).expect(400);
    await post('/v1/distribution/routes', route([{ sku: 'YGT', qty: 5, expiry: kwDay(1) }])).expect(400);                // untracked, own expiry below minimum
  });

  let r1: { id: string; task_id: string; stops: { task_id: string; items: { sku: string; batch?: string; expiry?: string }[] }[] };
  it('a good batch loads, and the item carries its batch and expiry', async () => {
    r1 = (await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 10, batch: 'L-1001' }, { sku: 'YGT', qty: 5, expiry: kwDay(4) }])).expect(201)).body;
    expect(r1.stops[0].items[0]).toMatchObject({ sku: 'MLK', batch: 'L-1001', expiry: kwDay(10) });
    // deliver part of it
    expect((await op(driver.token, { type: 'task_status', task_id: r1.task_id, to_status: 'accepted' })).result).toBe('applied');
    expect((await op(driver.token, { type: 'milestone', task_id: r1.task_id, code: 'load_checked', odometer_km: 10 })).result).toBe('applied');
    expect((await op(driver.token, { type: 'task_status', task_id: r1.task_id, to_status: 'in_progress' })).result).toBe('applied');
    expect((await op(driver.token, { type: 'stop', task_id: r1.stops[0].task_id, delivered: { MLK: 8, YGT: 5 } })).result).toBe('applied');
  });

  it('a recall is final: the batch can no longer load, routes still carrying it show up, and trace lists where it went', async () => {
    const r2 = (await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 4, batch: 'L-1001' }], { asset_id: truck2, driver_worker_id: driver2.id })).expect(201)).body;
    await post(`/v1/distribution/batches/${fresh}/recall`, {}).expect(400);
    const rc = (await post(`/v1/distribution/batches/${fresh}/recall`, { reason: 'شكوى طعم' }).expect(200)).body;
    expect(rc).toMatchObject({ status: 'recalled', recall_reason: 'شكوى طعم' });
    await post(`/v1/distribution/batches/${fresh}/recall`, { reason: 'x' }).expect(409);
    await post('/v1/distribution/routes', route([{ sku: 'MLK', qty: 1, batch: 'L-1001' }], { route_date: kwDay(1) })).expect(409);
    const ex = (await get('/v1/distribution/exceptions').expect(200)).body;
    expect(ex.recalled_loaded.map((x: { route_id: string; batch_no: string }) => [x.route_id, x.batch_no])).toEqual([[r2.id, 'L-1001']]);
    expect(ex.batches_expiring.map((b: { batch_no: string }) => b.batch_no)).toEqual(['L-0900', 'L-0990']);
    const t = (await get(`/v1/distribution/batches/${fresh}/trace`).expect(200)).body;
    expect(t).toMatchObject({ delivered_total: 8, customers: 1, pending: 1 });
    expect(t.stops.map((s: { route_id: string; planned: string; delivered: string }) => [s.route_id, s.planned, s.delivered]))
      .toEqual(expect.arrayContaining([[r1.id, '10', '8'], [r2.id, '4', '0']]));
    expect(t.stops.find((s: { route_id: string }) => s.route_id === r1.id).customer_name).toBe('جمعية الروضة');
    void short; void old;
  });

  it('isolation and permissions', async () => {
    await get(`/v1/distribution/batches/${fresh}/trace`, B.access_token).expect(404);
    expect((await get('/v1/distribution/batches', B.access_token).expect(200)).body.data).toEqual([]);
    await post('/v1/distribution/batches', { product_id: milk, batch_no: 'Z', expiry_date: kwDay(5) }, B.access_token).expect(400);
    await post(`/v1/distribution/batches/${short}/recall`, { reason: 'x' }, driver.token).expect(403);
  });
});
