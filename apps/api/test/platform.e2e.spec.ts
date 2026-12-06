/**
 * Batch 12, SaaS: plan limits enforced by the server on every path, the trial → grace → suspended clock,
 * and the platform owner's panel (only a platform administrator added in the database can open it).
 * The owner parts need ADMIN_DATABASE_URL (CI sets it) to add the administrator and move dates back in time.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';
import { SubscriptionService } from '../src/platform/subscription.service';

const ADMIN = process.env.ADMIN_DATABASE_URL;

(hasDb && ADMIN ? describe : describe.skip)('Platform: plans, limits, grace period and the owner panel', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let db: Client;
  let owner: Awaited<ReturnType<typeof onboard>>;   // the platform owner's own company
  let A: Awaited<ReturnType<typeof onboard>>;       // a customer company
  const plan = `t${Date.now() % 1e9}`;
  const get = (path: string, token: string) => request(http).get(path).set(auth(token));
  const send = (method: 'post' | 'put', path: string, body: Record<string, unknown>, token: string) => request(http)[method](path).set(auth(token)).send(body);
  const kwDay = (plus = 0) => new Date(Date.now() + 3 * 3_600_000 + plus * 86_400_000).toISOString().slice(0, 10);

  beforeAll(async () => {
    app = await createApp();
    http = app.getHttpServer();
    db = new Client({ connectionString: ADMIN });
    await db.connect();
    owner = await onboard(app, 'مالك المنصة');
    A = await onboard(app, 'شركة مشتركة');
  });
  afterAll(async () => { await db?.end(); await app?.close(); });

  it('a new company starts on the trial plan with an end date, and sees its usage', async () => {
    const s = (await get('/v1/subscription', A.access_token).expect(200)).body;
    expect(s).toMatchObject({ status: 'trial', plan_code: 'trial', payment_gateway: 'not_configured' });
    const days = (Date.parse(s.trial_ends_at) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(13.9);
    expect(days).toBeLessThan(14.1);
    expect(s.usage.users).toEqual({ used: 1, max: null });
    expect(s.plans.map((p: { code: string }) => p.code)).toEqual(expect.arrayContaining(['trial', 'basic', 'pro', 'enterprise']));
    expect(s.plans.map((p: { code: string }) => p.code)).not.toContain('pilot');
    const me = (await get('/v1/me', A.access_token).expect(200)).body;
    expect(me.subscription.plan_code).toBe('trial');
    expect(me.platform_admin).toBe(false);
  });

  it('only a platform administrator added in the database opens the owner panel', async () => {
    await get('/v1/platform/tenants', A.access_token).expect(403);
    await get('/v1/platform/me', owner.access_token).expect(403);
    await db.query(`INSERT INTO platform.admin (user_id) SELECT id FROM org.app_user WHERE phone = $1`, [owner.phone]);
    expect((await get('/v1/platform/me', owner.access_token).expect(200)).body).toMatchObject({ admin: true, payment_gateway: 'not_configured' });
    expect((await get('/v1/me', owner.access_token).expect(200)).body.platform_admin).toBe(true);
    const list = (await get('/v1/platform/tenants', owner.access_token).expect(200)).body;
    expect(list.data.find((t: { id: string }) => t.id === A.tenant.id)).toMatchObject({ name: 'شركة مشتركة', plan_code: 'trial', users: '1', owner_phone: A.phone });
  });

  it('the owner makes a plan with limits; the database refuses what goes past them on any route', async () => {
    await send('post', '/v1/platform/plans', { code: plan, name: 'خطة اختبار', max_assets: 1, max_workers: 1, max_users: 2, packs_allowed: ['delivery', 'concrete', 'staffing', 'internal', 'distribution'] }, owner.access_token).expect(201);
    await send('put', `/v1/platform/tenants/${A.tenant.id}/subscription`, { plan_code: plan }, owner.access_token).expect(400); // reason required
    await send('put', `/v1/platform/tenants/${A.tenant.id}/subscription`, { plan_code: plan, reason: 'اختبار الحدود' }, owner.access_token).expect(200);
    await send('post', '/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'car', plate_no: `P-${Date.now() % 1e5}` }, A.access_token).expect(201);
    const r = await send('post', '/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'car', plate_no: `Q-${Date.now() % 1e5}` }, A.access_token).expect(402);
    expect(r.body).toMatchObject({ message: 'plan_limit_reached', limit: 'assets', detail: '1 of 1' });
    await send('post', '/v1/workers', { legal_entity_id: A.legal_entity_id, kind: 'driver', display_name: 'سائق', phone: newPhone() }, A.access_token).expect(201);
    expect((await send('post', '/v1/workers', { legal_entity_id: A.legal_entity_id, kind: 'driver', display_name: 'سائق 2', phone: newPhone() }, A.access_token).expect(402)).body.limit).toBe('workers');
    // a pack outside the plan
    expect((await send('put', '/v1/packs', { packs: ['delivery', 'freight'] }, A.access_token).expect(402)).body).toMatchObject({ limit: 'packs', detail: 'freight' });
    // raising the limit takes effect on the next request
    await send('put', `/v1/platform/plans/${plan}`, { max_assets: 2 }, owner.access_token).expect(200);
    await send('post', '/v1/assets', { legal_entity_id: A.legal_entity_id, asset_type: 'car', plate_no: `R-${Date.now() % 1e5}` }, A.access_token).expect(201);
    const s = (await get('/v1/subscription', A.access_token).expect(200)).body;
    expect(s.usage.assets).toEqual({ used: 2, max: 2 });
    expect(s.history[0]).toMatchObject({ action: 'subscription.changed', reason: 'اختبار الحدود' });
  });

  it('a company cannot raise its own status; the trial ends into a grace period, then suspension, and data stays', async () => {
    // the application's own role cannot change a company's status outside the owner panel
    await expect(db.query(`SET ROLE app_rw; SELECT set_config('app.tenant_id', '${A.tenant.id}', false); UPDATE org.tenant SET status = 'active' WHERE id = '${A.tenant.id}'`))
      .rejects.toThrow(/tenant_status_platform_only/);
    await db.query('RESET ROLE');
    const subs = app.get(SubscriptionService);
    await db.query(`UPDATE platform.subscription SET trial_ends_at = now() - interval '1 hour' WHERE tenant_id = $1`, [A.tenant.id]);
    expect(await subs.advance()).toEqual(expect.arrayContaining([{ tenant_id: A.tenant.id, from_status: 'trial', to_status: 'past_due' }]));
    const s = (await get('/v1/subscription', A.access_token).expect(200)).body; // still signed in during the grace period
    expect(s.status).toBe('past_due');
    expect((Date.parse(s.grace_ends_at) - Date.now()) / 86_400_000).toBeGreaterThan(6.9);
    await db.query(`UPDATE platform.subscription SET grace_ends_at = now() - interval '1 minute' WHERE tenant_id = $1`, [A.tenant.id]);
    expect(await subs.advance()).toEqual(expect.arrayContaining([{ tenant_id: A.tenant.id, from_status: 'past_due', to_status: 'suspended' }]));
    await get('/v1/me', A.access_token).expect(401);
    expect(Number((await db.query('SELECT count(*) FROM fleet.asset WHERE tenant_id = $1', [A.tenant.id])).rows[0].count)).toBe(2);
    const events = (await get(`/v1/platform/tenants/${A.tenant.id}`, owner.access_token).expect(200)).body.events.map((e: { action: string }) => e.action);
    expect(events.slice(0, 2)).toEqual(['subscription.suspended', 'subscription.past_due']);
  });

  it('a payment recorded by hand reactivates the company until the paid date', async () => {
    await send('post', `/v1/platform/tenants/${A.tenant.id}/payments`, { period_ends_on: kwDay(-1), reference: 'TR-1' }, owner.access_token).expect(400);
    const r = (await send('post', `/v1/platform/tenants/${A.tenant.id}/payments`, { period_ends_on: kwDay(30), amount: '25.000', reference: 'TR-2' }, owner.access_token).expect(201)).body;
    expect(r).toMatchObject({ status: 'active', grace_ends_at: null, reference: 'TR-2' });
    const me = (await get('/v1/me', A.access_token).expect(200)).body;
    expect(me.tenant_status).toBe('active');
    // the owner suspends by hand and the company is out at once; a member who joins later is still counted against the plan
    await send('put', `/v1/platform/tenants/${A.tenant.id}/subscription`, { status: 'suspended', reason: 'طلب العميل' }, owner.access_token).expect(200);
    await get('/v1/me', A.access_token).expect(401);
    await send('put', `/v1/platform/tenants/${A.tenant.id}/subscription`, { status: 'active', reason: 'إعادة' }, owner.access_token).expect(200);
    await get('/v1/me', A.access_token).expect(200);
    expect((await get('/v1/platform/events?limit=5', owner.access_token).expect(200)).body.data[0]).toMatchObject({ tenant_id: A.tenant.id, action: 'subscription.changed', reason: 'إعادة' });
  });

  it('the user limit counts staff, not drivers or customers', async () => {
    // plan allows 2 staff users: the owner plus one more
    const phone = newPhone();
    await send('post', '/v1/members', { phone, role_code: 'dispatcher' }, A.access_token).expect(201);
    await joinAs(app, A.tenant.id, phone);
    const r = await send('post', '/v1/members', { phone: newPhone(), role_code: 'dispatcher' }, A.access_token);
    expect(r.status).toBe(402);
    expect(r.body.limit).toBe('users');
  });

  it('the owner sees the health of the API: version, jobs, errors, and whether monitoring is on', async () => {
    await get('/v1/platform/system', A.access_token).expect(403);
    const s = (await get('/v1/platform/system', owner.access_token).expect(200)).body;
    expect(s).toMatchObject({ version: expect.any(String), error_tracking: 'logs_only', metrics_enabled: false });
    expect(s.pool.total).toBeGreaterThanOrEqual(0);
    expect(s.database.size_mb).toBeGreaterThan(0);
    expect(Array.isArray(s.jobs)).toBe(true);
  });

  it('companies that existed before plans are on the hidden pilot plan with no dates, so the clock never moves them', async () => {
    const r = await db.query(`SELECT count(*) FROM platform.subscription s JOIN org.tenant t ON t.id = s.tenant_id
                               WHERE s.plan_code = 'pilot' AND (s.trial_ends_at IS NOT NULL OR s.current_period_end IS NOT NULL)`);
    expect(Number(r.rows[0].count)).toBe(0);
  });
});
