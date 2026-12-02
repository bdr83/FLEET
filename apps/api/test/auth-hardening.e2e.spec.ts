import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, onboard } from './helpers';
import { decodeCursor } from '../src/org/org.controller';

const d = hasDb ? describe : describe.skip;
const email = (p: string) => `${p}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
const sidOf = (t: string) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).sid as string;

d('Phase 1 security: sessions, devices, audit search, rate limits, headers', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => { app = await createApp(); });
  afterAll(async () => { await app.close(); });

  /** Registers an owner with a company and returns a way to sign in again as a new device. */
  async function owner(pw = 'first password') {
    const e = email('dev');
    const reg = await http().post('/v1/auth/register').send({ email: e, password: pw }).expect(201);
    const t = await http().post('/v1/tenants').set(auth(reg.body.user_token)).set('User-Agent', 'device-A').send({ name: 'شركة الأجهزة' }).expect(201);
    const device = async (ua: string, password = pw) => {
      const li = await http().post('/v1/auth/login').send({ email: e, password }).expect(200);
      return (await http().post('/v1/auth/token').set(auth(li.body.user_token)).set('User-Agent', ua).send({ tenant_id: t.body.tenant.id }).expect(200)).body as
        { access_token: string; refresh_token: string };
    };
    return { email: e, tenantId: t.body.tenant.id as string, a: t.body as { access_token: string; refresh_token: string }, device };
  }

  it('lists devices, ends one at once (access and refresh), and ends all others', async () => {
    const o = await owner();
    const b = await o.device('device-B');
    const c = await o.device('device-C');
    expect(sidOf(b.access_token)).toBeTruthy();

    const list = await http().get('/v1/auth/sessions').set(auth(o.a.access_token)).expect(200);
    expect(list.body.data).toHaveLength(3);
    expect(list.body.data.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    expect(list.body.data.map((s: { user_agent: string }) => s.user_agent).sort()).toEqual(['device-A', 'device-B', 'device-C']);

    await http().delete(`/v1/auth/sessions/${sidOf(b.access_token)}`).set(auth(o.a.access_token)).expect(204);
    await http().get('/v1/me').set(auth(b.access_token)).expect(401);           // no 15-minute grace
    await http().post('/v1/auth/refresh').send({ refresh_token: b.refresh_token }).expect(401);
    await http().delete(`/v1/auth/sessions/${sidOf(b.access_token)}`).set(auth(o.a.access_token)).expect(404);

    const r = await http().post('/v1/auth/sessions/end-others').set(auth(o.a.access_token)).expect(200);
    expect(r.body.ended).toBeGreaterThanOrEqual(1);
    await http().get('/v1/me').set(auth(c.access_token)).expect(401);
    await http().get('/v1/me').set(auth(o.a.access_token)).expect(200);
    expect((await http().get('/v1/auth/sessions').set(auth(o.a.access_token)).expect(200)).body.data).toHaveLength(1);
  });

  it("cannot end another user's device", async () => {
    const o1 = await owner();
    const o2 = await owner();
    await http().delete(`/v1/auth/sessions/${sidOf(o2.a.access_token)}`).set(auth(o1.a.access_token)).expect(404);
    await http().get('/v1/me').set(auth(o2.a.access_token)).expect(200);
  });

  it('refresh rotation keeps the device: old access token still works, same sid, logout ends it', async () => {
    const o = await owner();
    const r1 = await http().post('/v1/auth/refresh').send({ refresh_token: o.a.refresh_token }).expect(200);
    expect(sidOf(r1.body.access_token)).toBe(sidOf(o.a.access_token));
    await http().get('/v1/me').set(auth(o.a.access_token)).expect(200);   // concurrent requests during a refresh are safe
    expect((await http().get('/v1/auth/sessions').set(auth(r1.body.access_token)).expect(200)).body.data).toHaveLength(1);
    await http().post('/v1/auth/logout').send({ refresh_token: r1.body.refresh_token }).expect(204);
    await http().get('/v1/me').set(auth(r1.body.access_token)).expect(401);
    await http().get('/v1/me').set(auth(o.a.access_token)).expect(401);
  });

  it('a reused refresh token signs the user out everywhere in that company', async () => {
    const o = await owner();
    const b = await o.device('device-B');
    await http().post('/v1/auth/refresh').send({ refresh_token: o.a.refresh_token }).expect(200);
    await http().post('/v1/auth/refresh').send({ refresh_token: o.a.refresh_token }).expect(401);
    await http().get('/v1/me').set(auth(b.access_token)).expect(401);
  });

  it('password change signs out other devices in every company but keeps this one', async () => {
    const o = await owner();
    const b = await o.device('device-B');
    await http().post('/v1/auth/password/change').set(auth(o.a.access_token))
      .send({ current_password: 'wrong one', new_password: 'second password' }).expect(401);
    await http().post('/v1/auth/password/change').set(auth(o.a.access_token))
      .send({ current_password: 'first password', new_password: 'second password' }).expect(204);
    await http().get('/v1/me').set(auth(b.access_token)).expect(401);
    await http().post('/v1/auth/refresh').send({ refresh_token: b.refresh_token }).expect(401);
    await http().get('/v1/me').set(auth(o.a.access_token)).expect(200);
    await http().post('/v1/auth/login').send({ email: o.email, password: 'first password' }).expect(401);
    await o.device('device-C', 'second password');
  });

  it('password reset signs out every device', async () => {
    const o = await owner();
    const f = await http().post('/v1/auth/password/forgot').send({ email: o.email });
    if (f.status === 503) return; // no mail sender configured in this environment
    expect(f.body.dev_token).toBeTruthy();
    await http().post('/v1/auth/password/reset').send({ token: f.body.dev_token, password: 'reset password' }).expect(200);
    await http().get('/v1/me').set(auth(o.a.access_token)).expect(401);
  });

  it('audit log pages past 200 with a cursor, filters, and stays inside the company', async () => {
    const o = await onboard(app, 'تدقيق أ');
    const other = await onboard(app, 'تدقيق ب');
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const b = await http().post('/v1/branches').set(auth(o.access_token)).send({ legal_entity_id: o.legal_entity_id, name: `فرع ${i}` }).expect(201);
      ids.push(b.body.id);
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const q: string = `/v1/audit-log?action=branch.&limit=2${cursor ? `&before=${cursor}` : ''}`;
      const r = await http().get(q).set(auth(o.access_token)).expect(200);
      expect(r.body.data.length).toBeLessThanOrEqual(2);
      seen.push(...r.body.data.map((x: { target_id: string }) => x.target_id));
      cursor = r.body.next_cursor;
      pages++;
    } while (cursor && pages < 10);
    expect(pages).toBe(3);
    expect(new Set(seen).size).toBe(seen.length);
    expect([...seen].sort()).toEqual([...ids].sort());

    const one = await http().get(`/v1/audit-log?target_id=${ids[2]}`).set(auth(o.access_token)).expect(200);
    expect(one.body.data).toEqual([expect.objectContaining({ action: 'branch.created', target_id: ids[2] })]);
    const exact = await http().get('/v1/audit-log?action=branch.created').set(auth(o.access_token)).expect(200);
    expect(exact.body.data).toHaveLength(5);
    const future = await http().get(`/v1/audit-log?from=${new Date(Date.now() + 3600e3).toISOString()}`).set(auth(o.access_token)).expect(200);
    expect(future.body.data).toEqual([]);

    const leak = await http().get(`/v1/audit-log?target_id=${ids[0]}`).set(auth(other.access_token)).expect(200);
    expect(leak.body.data).toEqual([]);
    await http().get('/v1/audit-log?before=not-a-cursor').set(auth(o.access_token)).expect(400);
    await http().get('/v1/audit-log?limit=501').set(auth(o.access_token)).expect(400);
    await http().get("/v1/audit-log?action=x'%20or%201=1").set(auth(o.access_token)).expect(400);
    expect(() => decodeCursor('bad')).toThrow();
  });

  it('limits login attempts per client IP, reads the real IP behind trusted proxies, and answers 429 with Retry-After', async () => {
    process.env.RATE_LIMIT_FORCE = '1';
    process.env.RATE_LIMIT_LOGIN_IP = '3/60';
    try {
      const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
      for (let i = 0; i < 3; i++) {
        await http().post('/v1/auth/login').set('X-Forwarded-For', ip).send({ email: 'nobody@example.com', password: 'whatever pw' }).expect(401);
      }
      const r = await http().post('/v1/auth/login').set('X-Forwarded-For', ip).send({ email: 'nobody@example.com', password: 'whatever pw' }).expect(429);
      expect(Number(r.headers['retry-after'])).toBeGreaterThan(0);
      // A spoofed left-most entry does not give a fresh bucket: the right-most untrusted address counts.
      await http().post('/v1/auth/login').set('X-Forwarded-For', `198.51.100.7, ${ip}`).send({ email: 'nobody@example.com', password: 'whatever pw' }).expect(429);
      // Another client is not affected.
      await http().post('/v1/auth/login').set('X-Forwarded-For', '198.51.100.99').send({ email: 'nobody@example.com', password: 'whatever pw' }).expect(401);
    } finally {
      delete process.env.RATE_LIMIT_FORCE;
      delete process.env.RATE_LIMIT_LOGIN_IP;
    }
  });

  it('sends security headers and no x-powered-by', async () => {
    const r = await http().get('/health');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-frame-options']).toBe('DENY');
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.headers['x-powered-by']).toBeUndefined();
    const s = await http().get('/health').set('X-Forwarded-Proto', 'https');
    expect(s.headers['strict-transport-security']).toContain('max-age=');
  });
});
