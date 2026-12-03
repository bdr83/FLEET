import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';

const d = hasDb ? describe : describe.skip;

/** S7: a member limited to some branches sees and writes only those branches (plus company-wide rows), on every screen. */
d('branch scope enforced in the database (RLS)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  let A: Awaited<ReturnType<typeof onboard>>;
  let b1: string, b2: string, scoped: string;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    app = await createApp();
    A = await onboard(app, 'شركة الفروع', ['freight', 'delivery']);
    const post = (p: string, body: object) => http().post(p).set(auth(A.access_token)).send(body);
    b1 = (await post('/v1/branches', { legal_entity_id: A.legal_entity_id, name: 'حولي' }).expect(201)).body.id;
    b2 = (await post('/v1/branches', { legal_entity_id: A.legal_entity_id, name: 'الأحمدي' }).expect(201)).body.id;
    for (const [k, branch] of [['t1', b1], ['t2', b2], ['t0', undefined]] as const) {
      ids[k] = (await post('/v1/tasks', { legal_entity_id: A.legal_entity_id, sector_pack: 'delivery@1', ...(branch ? { branch_id: branch } : {}) }).expect(201)).body.id;
    }
    ids.a1 = (await post('/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'van', plate_no: `BR1-${Date.now() % 1e5}`, branch_id: b1 }).expect(201)).body.id;
    ids.a2 = (await post('/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'van', plate_no: `BR2-${Date.now() % 1e5}`, branch_id: b2 }).expect(201)).body.id;
    // A sector order (freight) moved to branch 2 after creation.
    const s = (await post('/v1/freight/shipments', {
      legal_entity_id: A.legal_entity_id, waybill_no: `WB${Date.now() % 1e8}`, cargo: { description: 'حديد' }, pickup: { name: 'أ' }, dropoff: { name: 'ب' },
      pickup_at: new Date().toISOString(), deliver_by: new Date(Date.now() + 3600e3).toISOString(),
    }).expect(201)).body;
    ids.ship = s.task_id;
    const ver = (await http().get(`/v1/tasks/${s.task_id}`).set(auth(A.access_token)).expect(200)).body.version;
    await http().patch(`/v1/tasks/${s.task_id}`).set(auth(A.access_token)).send({ branch_id: b2, version: ver }).expect(200);

    const phone = newPhone();
    await post('/v1/members', { phone, role_code: 'dispatcher', scope_branch_ids: [b1] }).expect(201);
    scoped = (await joinAs(app, A.tenant.id, phone)).access_token;
  });
  afterAll(async () => { await app.close(); });

  it('task list and task pages: own branch and company-wide only', async () => {
    const r = await http().get('/v1/tasks').set(auth(scoped)).expect(200);
    const seen = r.body.data.map((t: { id: string }) => t.id);
    expect(seen).toEqual(expect.arrayContaining([ids.t1, ids.t0]));
    expect(seen).not.toContain(ids.t2);
    await http().get(`/v1/tasks/${ids.t1}`).set(auth(scoped)).expect(200);
    await http().get(`/v1/tasks/${ids.t2}`).set(auth(scoped)).expect(404);
  });

  it('vehicles of another branch are hidden', async () => {
    const r = await http().get('/v1/assets').set(auth(scoped)).expect(200);
    const seen = r.body.data.map((x: { id: string }) => x.id);
    expect(seen).toContain(ids.a1);
    expect(seen).not.toContain(ids.a2);
    await http().get(`/v1/assets/${ids.a2}`).set(auth(scoped)).expect(404);
  });

  it('sector screens inherit the limit (freight order in branch 2)', async () => {
    const r = await http().get('/v1/freight/shipments').set(auth(scoped)).expect(200);
    expect(r.body.data.map((x: { task_id: string }) => x.task_id)).not.toContain(ids.ship);
    await http().get(`/v1/freight/shipments/${ids.ship}`).set(auth(scoped)).expect(404);
    const owner = await http().get('/v1/freight/shipments').set(auth(A.access_token)).expect(200);
    expect(owner.body.data.map((x: { task_id: string }) => x.task_id)).toContain(ids.ship);
  });

  it('cannot create or move work into another branch', async () => {
    const r = await http().post('/v1/tasks').set(auth(scoped)).send({ legal_entity_id: A.legal_entity_id, sector_pack: 'delivery@1', branch_id: b2 });
    expect([400, 403, 404]).toContain(r.status);
    const ver = (await http().get(`/v1/tasks/${ids.t1}`).set(auth(scoped)).expect(200)).body.version;
    const m = await http().patch(`/v1/tasks/${ids.t1}`).set(auth(scoped)).send({ branch_id: b2, version: ver });
    expect([400, 403, 404]).toContain(m.status);
    await http().get(`/v1/tasks/${ids.t1}`).set(auth(A.access_token)).expect(200).expect((x) => expect(x.body.branch_id).toBe(b1));
  });

  it('the unlimited owner still sees everything', async () => {
    const r = await http().get('/v1/tasks').set(auth(A.access_token)).expect(200);
    expect(r.body.data.map((t: { id: string }) => t.id)).toEqual(expect.arrayContaining([ids.t1, ids.t2, ids.t0]));
  });
});
