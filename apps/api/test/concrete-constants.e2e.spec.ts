/**
 * Sector 20, ready-mix concrete: approving the operating constants. A planner proposes, a different person with the expert
 * role approves under the expert's name; approved constants change only through a new approved proposal.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';

(hasDb ? describe : describe.skip)('Concrete constants approval', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let A: Awaited<ReturnType<typeof onboard>>;
  let B: Awaited<ReturnType<typeof onboard>>;
  let expert: string;
  let dispatcher: string;
  const post = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).post(path).set(auth(token)).send(body);
  const put = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).put(path).set(auth(token)).send(body);
  const get = (path: string, token = A.access_token) => request(http).get(path).set(auth(token));
  const settings = async () => (await get(`/v1/concrete/settings?legal_entity_id=${A.legal_entity_id}`).expect(200)).body;

  beforeAll(async () => {
    app = await createApp();
    http = app.getHttpServer();
    A = await onboard(app, 'خرسانة أ', ['concrete']);
    B = await onboard(app, 'خرسانة ب', ['concrete']);
    const e = newPhone();
    await post('/v1/members', { phone: e, display_name: 'م. خبير الخرسانة', role_code: 'expert' }).expect(201);
    expert = (await joinAs(app, A.tenant.id, e)).access_token;
    const d = newPhone();
    await post('/v1/members', { phone: d, role_code: 'dispatcher' }).expect(201);
    dispatcher = (await joinAs(app, A.tenant.id, d)).access_token;
  });
  afterAll(async () => app?.close());

  it('built-in values are shown as unverified; the company can still edit them before any approval', async () => {
    expect((await settings()).approval).toEqual({ status: 'defaults_unverified' });
    await put('/v1/concrete/settings', { legal_entity_id: A.legal_entity_id, lead_minutes: 40 }).expect(200);
    expect(await settings()).toMatchObject({ lead_minutes: 40, approval: { status: 'unverified' } });
  });

  let p1: { id: string };
  it('a proposal stores the full set, the reason and what changes; one waiting at a time', async () => {
    await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, max_age_minutes: 100 }).expect(400); // reason required
    await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, reason: 'x', max_age_minutes: 60, age_warn_minutes: 70 }).expect(400);
    p1 = (await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, reason: 'حرارة الصيف: تقليل العمر المسموح', max_age_minutes: 75, age_warn_minutes: 60 }).expect(201)).body;
    expect(p1).toMatchObject({ status: 'pending', proposed: { max_age_minutes: 75, age_warn_minutes: 60, lead_minutes: 40 }, previous: { max_age_minutes: 90 } });
    expect((p1 as unknown as { changes: { key: string }[] }).changes.map((x) => x.key)).toEqual(['max_age_minutes', 'age_warn_minutes']);
    await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, reason: 'y', cycle_minutes: 100 }).expect(409);
    await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, reason: 'y' }, dispatcher).expect(403);
  });

  it('only someone else with the expert permission approves, under the expert name', async () => {
    await post(`/v1/concrete/settings/proposals/${p1.id}/approve`, { expert_name: 'x' }, dispatcher).expect(403);
    await post(`/v1/concrete/settings/proposals/${p1.id}/approve`, { expert_name: 'المالك نفسه' }).expect(403); // the owner proposed it: four eyes
    await post(`/v1/concrete/settings/proposals/${p1.id}/approve`, {}, expert).expect(400);
    const r = (await post(`/v1/concrete/settings/proposals/${p1.id}/approve`, { expert_name: 'م. سالم — تقني خرسانة معتمد', note: 'مناسب للصيف' }, expert).expect(200)).body;
    expect(r).toMatchObject({ status: 'approved', expert_name: 'م. سالم — تقني خرسانة معتمد', decided_by_name: 'م. خبير الخرسانة' });
    const s = await settings();
    expect(s).toMatchObject({ max_age_minutes: 75, age_warn_minutes: 60, approval: { status: 'approved', expert_name: 'م. سالم — تقني خرسانة معتمد', proposal_id: p1.id } });
    await post(`/v1/concrete/settings/proposals/${p1.id}/approve`, { expert_name: 'x' }, expert).expect(409);
  });

  it('approved constants change only through a new approved proposal', async () => {
    await put('/v1/concrete/settings', { legal_entity_id: A.legal_entity_id, lead_minutes: 45 }).expect(409);
    const p2 = (await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, reason: 'تجربة', cycle_minutes: 100 }).expect(201)).body;
    await post(`/v1/concrete/settings/proposals/${p2.id}/reject`, {}, expert).expect(400);
    expect((await post(`/v1/concrete/settings/proposals/${p2.id}/reject`, { note: 'الدورة أقصر من الواقع' }, expert).expect(200)).body.status).toBe('rejected');
    expect((await settings()).cycle_minutes).toBe(120);
    const p3 = (await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, reason: 'خطأ', cycle_minutes: 130 }).expect(201)).body;
    expect((await post(`/v1/concrete/settings/proposals/${p3.id}/withdraw`, {}).expect(200)).body.status).toBe('withdrawn');
    const list = (await get(`/v1/concrete/settings/proposals?legal_entity_id=${A.legal_entity_id}`).expect(200)).body.data;
    expect(list.map((x: { status: string }) => x.status)).toEqual(['withdrawn', 'rejected', 'approved']);
  });

  it('isolation', async () => {
    await get(`/v1/concrete/settings/proposals/${p1.id}`, B.access_token).expect(404);
    expect((await get('/v1/concrete/settings/proposals', B.access_token).expect(200)).body.data).toEqual([]);
    await post('/v1/concrete/settings/proposals', { legal_entity_id: A.legal_entity_id, reason: 'x' }, B.access_token).expect(400);
  });
});
