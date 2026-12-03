/**
 * Sector 1: merchant COD settlement statements (draft, confirm with invoice offset, pay, void), the merchant portal and isolation.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';

const today = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10); // Kuwait date (UTC+3)

(hasDb ? describe : describe.skip)('merchant settlements', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let A: Awaited<ReturnType<typeof onboard>>;
  let B: Awaited<ReturnType<typeof onboard>>;
  let merchant: string;
  let other: string;
  let driver: { token: string; id: string };
  let invoice: { id: string; total: string };
  let portal: string;
  const post = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).post(path).set(auth(token)).send(body);
  const get = (path: string, token = A.access_token) => request(http).get(path).set(auth(token));
  const sync = (task_id: string, to_status: string) =>
    post('/v1/driver/sync', { ops: [{ type: 'task_status', client_op_id: randomUUID(), task_id, to_status, occurred_at: new Date().toISOString() }] }, driver.token).expect(200);

  async function task(customer: string, review = false) {
    const t = (await post('/v1/tasks', { legal_entity_id: A.legal_entity_id, sector_pack: 'delivery@1', customer_id: customer, attributes: {} }).expect(201)).body;
    await post(`/v1/tasks/${t.id}/assign`, { version: 1, worker_id: driver.id }).expect(200);
    await sync(t.id, 'accepted');
    if (review) {
      await sync(t.id, 'in_progress');
      await sync(t.id, 'completed');
      const cur = (await get(`/v1/tasks/${t.id}`).expect(200)).body;
      await post(`/v1/tasks/${t.id}/review`, { version: cur.version }).expect(200);
    }
    return t.id as string;
  }
  const cod = (task_id: string, amount: string) => post('/v1/driver/cod', { client_op_id: randomUUID(), task_id, amount }, driver.token).expect(201);
  const owed = async (customer: string) =>
    ((await get('/v1/cod/payable').expect(200)).body.data.find((r: { customer_id: string }) => r.customer_id === customer)?.owed ?? '0.000') as string;

  beforeAll(async () => {
    app = await createApp();
    http = app.getHttpServer();
    A = await onboard(app, 'تسوية أ');
    B = await onboard(app, 'تسوية ب');
    merchant = (await post('/v1/customers', { legal_entity_id: A.legal_entity_id, name: 'متجر اللؤلؤ' }).expect(201)).body.id;
    other = (await post('/v1/customers', { legal_entity_id: A.legal_entity_id, name: 'متجر آخر' }).expect(201)).body.id;
    const k = (await post('/v1/contracts', { customer_id: merchant, starts_on: '2026-01-01', rates: [{ unit: 'task', price: '1.500', sector_pack: 'delivery@1' }] }).expect(201)).body;
    await post(`/v1/contracts/${k.id}/activate`, {}).expect(200);
    const phone = newPhone();
    const w = (await post('/v1/workers', { legal_entity_id: A.legal_entity_id, kind: 'driver', display_name: 'ناصر', phone }).expect(201)).body;
    driver = { token: (await joinAs(app, A.tenant.id, phone)).access_token, id: w.id };
    // two delivered fees invoiced (3.000), and three COD collections for the merchant (25.000) plus one for another merchant
    await task(merchant, true);
    await task(merchant, true);
    const inv = (await post('/v1/invoices', { customer_id: merchant, period_from: today(), period_to: today() }).expect(201)).body;
    invoice = (await post(`/v1/invoices/${inv.id}/issue`, {}).expect(200)).body;
    await cod(await task(merchant), '10.000');
    await cod(await task(merchant), '7.500');
    await cod(await task(merchant), '7.500');
    await cod(await task(other), '4.000');
    const p = newPhone();
    await post('/v1/members', { phone: p, role_code: 'customer', customer_id: merchant }).expect(201);
    portal = (await joinAs(app, A.tenant.id, p)).access_token;
  });
  afterAll(async () => app?.close());

  let s: { id: string; number: string };
  it('previews COD for the period less the open invoice, without saving', async () => {
    expect(invoice.total).toBe('3.000');
    const r = await get(`/v1/merchant-settlements/preview?customer_id=${merchant}&period_to=${today()}`).expect(200);
    expect(r.body).toMatchObject({ cod_total: '25.000', offset_total: '3.000', net: '22.000', owed_now: '25.000' });
    expect(r.body.lines).toHaveLength(3);
    expect(r.body.offsets).toEqual([expect.objectContaining({ invoice_id: invoice.id, amount: '3.000' })]);
    const none = await get(`/v1/merchant-settlements/preview?customer_id=${merchant}&period_to=${today()}&offset_invoices=false`).expect(200);
    expect(none.body).toMatchObject({ offset_total: '0.000', net: '25.000' });
    const before = await get(`/v1/merchant-settlements/preview?customer_id=${merchant}&period_to=2026-01-01`).expect(200);
    expect(before.body.lines).toEqual([]);
    await get(`/v1/merchant-settlements/preview?customer_id=${merchant}`).expect(400);
  });

  it('a draft reserves its collections; one draft per merchant; voiding frees them', async () => {
    const d = (await post('/v1/merchant-settlements', { customer_id: merchant, period_to: today() }).expect(201)).body;
    expect(d).toMatchObject({ status: 'draft', number: null, cod_total: '25.000', net: '22.000', line_count: 3 });
    await post('/v1/merchant-settlements', { customer_id: merchant, period_to: today() }).expect(409);
    const p = await get(`/v1/merchant-settlements/preview?customer_id=${merchant}&period_to=${today()}`).expect(200);
    expect(p.body.lines).toEqual([]);
    await post(`/v1/merchant-settlements/${d.id}/pay`, { reference: 'x' }).expect(409); // confirm first
    await post(`/v1/merchant-settlements/${d.id}/void`, {}).expect(400); // reason required
    const v = await post(`/v1/merchant-settlements/${d.id}/void`, { reason: 'فترة خاطئة' }).expect(200);
    expect(v.body).toMatchObject({ status: 'void', void_reason: 'فترة خاطئة' });
    await post(`/v1/merchant-settlements/${d.id}/void`, { reason: 'x' }).expect(409);
  });

  it('confirming numbers it and offsets the invoice as a COD payment', async () => {
    const d = (await post('/v1/merchant-settlements', { customer_id: merchant, period_to: today(), notes: 'أسبوعي' }).expect(201)).body;
    const full = (await get(`/v1/merchant-settlements/${d.id}`).expect(200)).body;
    expect(full.lines).toHaveLength(3);
    // the portal does not see drafts
    await get(`/v1/portal/settlements/${d.id}`, portal).expect(404);
    const c = (await post(`/v1/merchant-settlements/${d.id}/confirm`, {}).expect(200)).body;
    expect(c).toMatchObject({ status: 'confirmed', number: `MS-${today().slice(0, 4)}-00001`, offset_total: '3.000', net: '22.000' });
    expect((await get(`/v1/invoices/${invoice.id}`).expect(200)).body.status).toBe('paid');
    expect(await owed(merchant)).toBe('22.000');
    await post(`/v1/merchant-settlements/${d.id}/confirm`, {}).expect(409);
    await post(`/v1/merchant-settlements/${d.id}/void`, { reason: 'x' }).expect(409); // confirmed has posted entries
    s = c;
  });

  it('paying records the transfer of the net and empties the COD owed', async () => {
    await post(`/v1/merchant-settlements/${s.id}/pay`, {}).expect(400); // reference required
    const r = (await post(`/v1/merchant-settlements/${s.id}/pay`, { reference: 'TRF-77', paid_on: today() }).expect(200)).body;
    expect(r).toMatchObject({ status: 'paid', payout_reference: 'TRF-77', paid_on: today() });
    expect(await owed(merchant)).toBe('0.000');
    expect(await owed(other)).toBe('4.000'); // another merchant untouched
    await post(`/v1/merchant-settlements/${s.id}/pay`, { reference: 'again' }).expect(409);
    const tb = (await get(`/v1/ledger/trial-balance?legal_entity_id=${A.legal_entity_id}`).expect(200)).body;
    expect(tb.total_debit).toBe(tb.total_credit);
    const list = (await get(`/v1/merchant-settlements?customer_id=${merchant}&status=paid`).expect(200)).body.data;
    expect(list).toEqual([expect.objectContaining({ id: s.id, line_count: 3 })]);
  });

  it('refuses to pay more than the COD still held (paid out by hand meanwhile)', async () => {
    await cod(await task(other), '6.000');
    const d = (await post('/v1/merchant-settlements', { customer_id: other, period_to: today(), offset_invoices: false }).expect(201)).body;
    expect(d.net).toBe('10.000');
    await post(`/v1/merchant-settlements/${d.id}/confirm`, {}).expect(200);
    await post('/v1/cod/payouts', { customer_id: other, amount: '5.000', reference: 'يدوي' }).expect(201);
    await post(`/v1/merchant-settlements/${d.id}/pay`, { reference: 'TRF-78' }).expect(409);
  });

  it('nothing to settle is refused', async () => {
    await post('/v1/merchant-settlements', { customer_id: merchant, period_to: today() }).expect(409);
  });

  it('the merchant portal shows its own confirmed statements only', async () => {
    const l = (await get('/v1/portal/settlements', portal).expect(200)).body.data;
    expect(l.map((x: { id: string }) => x.id)).toEqual([s.id]);
    const one = (await get(`/v1/portal/settlements/${s.id}`, portal).expect(200)).body;
    expect(one.lines).toHaveLength(3);
    expect(one.offsets).toEqual([expect.objectContaining({ invoice_id: invoice.id, amount: '3.000' })]);
    await get('/v1/merchant-settlements', portal).expect(403);
  });

  it('isolation and permissions', async () => {
    await get(`/v1/merchant-settlements/${s.id}`, B.access_token).expect(404);
    await get(`/v1/merchant-settlements/preview?customer_id=${merchant}&period_to=${today()}`, B.access_token).expect(400);
    expect((await get('/v1/merchant-settlements', B.access_token).expect(200)).body.data).toEqual([]);
    const p = newPhone();
    await post('/v1/members', { phone: p, role_code: 'dispatcher' }).expect(201);
    const disp = (await joinAs(app, A.tenant.id, p)).access_token;
    await get('/v1/merchant-settlements', disp).expect(403);
  });
});
