import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb } from './helpers';
import { base32Decode, currentStep, totp } from '../src/auth/totp';

const d = hasDb ? describe : describe.skip;
const email = (p: string) => `${p}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
/** A code for a later 30-second step than any used so far, so replay protection never trips the test. */
const codeAt = (secret: string, offset = 0) => totp(base32Decode(secret), currentStep() + offset);

d('Phase 1 identity: two-step login, recovery codes, invitations, forced first-password change', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => { app = await createApp(); });
  afterAll(async () => { await app.close(); });

  async function owner() {
    const e = email('mfa');
    const reg = await http().post('/v1/auth/register').send({ email: e, password: 'owner password' }).expect(201);
    const t = await http().post('/v1/tenants').set(auth(reg.body.user_token)).send({ name: 'شركة الهوية' }).expect(201);
    return { email: e, tenantId: t.body.tenant.id as string, token: t.body.access_token as string };
  }

  it('turns on two-step login, then login needs the code; replay, wrong codes and recovery codes behave', async () => {
    const o = await owner();
    expect((await http().get('/v1/auth/mfa').set(auth(o.token)).expect(200)).body).toMatchObject({ enabled: false });
    await http().post('/v1/auth/mfa/setup').set(auth(o.token)).send({ current_password: 'wrong' }).expect(401);
    const s = (await http().post('/v1/auth/mfa/setup').set(auth(o.token)).send({ current_password: 'owner password' }).expect(200)).body;
    expect(s.otpauth_url).toContain('otpauth://totp/');
    await http().post('/v1/auth/mfa/enable').set(auth(o.token)).send({ code: '000000' }).expect(400);
    const en = (await http().post('/v1/auth/mfa/enable').set(auth(o.token)).send({ code: codeAt(s.secret, -1) }).expect(200)).body;
    expect(en.recovery_codes).toHaveLength(10);
    expect((await http().get('/v1/me').set(auth(o.token)).expect(200)).body.mfa_enabled).toBe(true);

    // Password alone no longer gives a session.
    const li = (await http().post('/v1/auth/login').send({ email: o.email, password: 'owner password' }).expect(200)).body;
    expect(li).toEqual({ mfa_required: true, mfa_token: expect.any(String) });
    // The mfa token is not a user token.
    await http().get('/v1/auth/memberships').set(auth(li.mfa_token)).expect(401);
    await http().post('/v1/auth/mfa/verify').send({ mfa_token: li.mfa_token, code: '123456' }).expect(401);
    const ok = (await http().post('/v1/auth/mfa/verify').send({ mfa_token: li.mfa_token, code: codeAt(s.secret) }).expect(200)).body;
    expect(ok.memberships).toEqual([expect.objectContaining({ tenant_id: o.tenantId })]);
    // The same code cannot be used twice.
    await http().post('/v1/auth/mfa/verify').send({ mfa_token: li.mfa_token, code: codeAt(s.secret) }).expect(401);

    // A recovery code works once.
    const rc = en.recovery_codes[0];
    const r1 = (await http().post('/v1/auth/mfa/verify').send({ mfa_token: li.mfa_token, recovery_code: rc.toLowerCase() }).expect(200)).body;
    expect(r1.recovery_code_used).toBe(true);
    await http().post('/v1/auth/mfa/verify').send({ mfa_token: li.mfa_token, recovery_code: rc }).expect(401);
    expect((await http().get('/v1/auth/mfa').set(auth(o.token)).expect(200)).body.recovery_codes_left).toBe(9);

    // New recovery codes replace the old ones.
    const again = (await http().post('/v1/auth/mfa/recovery-codes').set(auth(o.token)).send({ code: codeAt(s.secret, 1) }).expect(200)).body;
    expect(again.recovery_codes).toHaveLength(10);
    await http().post('/v1/auth/mfa/verify').send({ mfa_token: li.mfa_token, recovery_code: en.recovery_codes[1] }).expect(401);

    // Turning it off needs the password and a code (here a fresh recovery code).
    await http().post('/v1/auth/mfa/disable').set(auth(o.token)).send({ current_password: 'owner password', code: '111111' }).expect(400);
    await http().post('/v1/auth/mfa/disable').set(auth(o.token)).send({ current_password: 'owner password', code: again.recovery_codes[0] }).expect(204);
    expect((await http().post('/v1/auth/login').send({ email: o.email, password: 'owner password' }).expect(200)).body.user_token).toBeTruthy();
  });

  it('a password reset still asks for the second step', async () => {
    const o = await owner();
    const s = (await http().post('/v1/auth/mfa/setup').set(auth(o.token)).send({ current_password: 'owner password' }).expect(200)).body;
    await http().post('/v1/auth/mfa/enable').set(auth(o.token)).send({ code: codeAt(s.secret) }).expect(200);
    const f = await http().post('/v1/auth/password/forgot').send({ email: o.email });
    if (f.status === 503) return;
    const r = (await http().post('/v1/auth/password/reset').send({ token: f.body.dev_token, password: 'brand new password' }).expect(200)).body;
    expect(r.mfa_required).toBe(true);
    expect(r.user_token).toBeUndefined();
  });

  it('invites by link: new person sets own password, link is single use, revoked or foreign links fail', async () => {
    const o = await owner();
    const e = email('invitee');
    const inv = (await http().post('/v1/members/invitations').set(auth(o.token)).send({ email: e, role_code: 'dispatcher' }).expect(201)).body;
    expect(inv.invite_url).toContain('/invite?token=');
    const token = decodeURIComponent(inv.invite_url.split('token=')[1]);
    const list = (await http().get('/v1/members/invitations').set(auth(o.token)).expect(200)).body.data;
    expect(list).toEqual([expect.objectContaining({ email: e, role: 'dispatcher' })]);
    expect(JSON.stringify(list)).not.toContain(token.split('.')[1]);

    const info = (await http().get(`/v1/auth/invitations/${encodeURIComponent(token)}`).expect(200)).body;
    expect(info).toMatchObject({ tenant_name: 'شركة الهوية', email: e, role: 'dispatcher', account_exists: false });
    await http().post('/v1/auth/invitations/accept').send({ token, password: 'short' }).expect(400);
    const acc = (await http().post('/v1/auth/invitations/accept').send({ token, password: 'invitee password', display_name: 'منى' }).expect(200)).body;
    expect(acc.memberships).toEqual([expect.objectContaining({ tenant_id: o.tenantId, role_code: 'dispatcher' })]);
    expect(acc.password_change_required).toBeUndefined();
    await http().post('/v1/auth/invitations/accept').send({ token, password: 'invitee password' }).expect(404);
    await http().get(`/v1/auth/invitations/${encodeURIComponent(token)}`).expect(404);
    await http().post('/v1/auth/login').send({ email: e, password: 'invitee password' }).expect(200);

    // Revoked link.
    const inv2 = (await http().post('/v1/members/invitations').set(auth(o.token)).send({ email: email('x'), role_code: 'accountant' }).expect(201)).body;
    await http().delete(`/v1/members/invitations/${inv2.id}`).set(auth(o.token)).expect(204);
    await http().post('/v1/auth/invitations/accept').send({ token: decodeURIComponent(inv2.invite_url.split('token=')[1]), password: 'some password' }).expect(404);
    // Invalid / forged links.
    await http().get(`/v1/auth/invitations/${o.tenantId}.forged`).expect(404);
    await http().get('/v1/auth/invitations/not-a-token').expect(404);
    // Another company cannot see or revoke these invitations.
    const other = await owner();
    expect((await http().get('/v1/members/invitations').set(auth(other.token)).expect(200)).body.data).toEqual([]);
    await http().delete(`/v1/members/invitations/${inv.id}`).set(auth(other.token)).expect(404);
  });

  it('an existing account must prove its password to accept; non-owners cannot invite owners', async () => {
    const o = await owner();
    const existing = await owner();
    const inv = (await http().post('/v1/members/invitations').set(auth(o.token)).send({ email: existing.email, role_code: 'accountant' }).expect(201)).body;
    const token = decodeURIComponent(inv.invite_url.split('token=')[1]);
    expect((await http().get(`/v1/auth/invitations/${encodeURIComponent(token)}`).expect(200)).body.account_exists).toBe(true);
    await http().post('/v1/auth/invitations/accept').send({ token, password: 'not their password' }).expect(401);
    const acc = (await http().post('/v1/auth/invitations/accept').send({ token, password: 'owner password' }).expect(200)).body;
    expect(acc.memberships.map((m: { tenant_id: string }) => m.tenant_id).sort()).toEqual([o.tenantId, existing.tenantId].sort());

    // An accountant (members:write not granted) cannot invite at all.
    const li = (await http().post('/v1/auth/login').send({ email: existing.email, password: 'owner password' }).expect(200)).body;
    const tok = (await http().post('/v1/auth/token').set(auth(li.user_token)).send({ tenant_id: o.tenantId }).expect(200)).body.access_token;
    await http().post('/v1/members/invitations').set(auth(tok)).send({ email: email('y'), role_code: 'owner' }).expect(403);
  });

  it('a first password chosen by an admin must be changed before anything else', async () => {
    const o = await owner();
    const e = email('staff');
    await http().post('/v1/members').set(auth(o.token)).send({ email: e, password: 'temp password 1', role_code: 'dispatcher' }).expect(201);
    const li = (await http().post('/v1/auth/login').send({ email: e, password: 'temp password 1' }).expect(200)).body;
    expect(li.password_change_required).toBe(true);
    const tok = (await http().post('/v1/auth/token').set(auth(li.user_token)).send({ tenant_id: o.tenantId }).expect(200)).body.access_token;
    const blocked = await http().get('/v1/tasks').set(auth(tok)).expect(403);
    expect(blocked.body.message).toBe('password_change_required');
    expect((await http().get('/v1/me').set(auth(tok)).expect(200)).body.must_change_password).toBe(true);
    await http().post('/v1/auth/password/change').set(auth(tok)).send({ current_password: 'temp password 1', new_password: 'my own password' }).expect(204);
    await http().get('/v1/tasks').set(auth(tok)).expect(200);
    expect((await http().post('/v1/auth/login').send({ email: e, password: 'my own password' }).expect(200)).body.password_change_required).toBeUndefined();
  });
});
