import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Headers, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DbService } from '../db/db.service';
import { normalizePhone } from '../common/phone';
import { OtpService } from './otp.service';
import { SessionService } from './session.service';
import { bearer, isUuid, MFA_TTL_SEC, sign, USER_TTL_SEC, verifyMfaToken, verifyUserToken } from './tokens';
import { MfaService } from './mfa.service';
import { hashPassword, passwordProblem, verifyPassword } from './password';
import { createHash } from 'crypto';
import { PasswordService } from './password.service';
import { RateLimit, RateLimitGuard } from '../common/rate-limit';
import { AuthContext, AuthGuard, Perm } from './auth.guard';
import { Auth } from './auth.decorator';

type ClientReq = { ip?: string; headers: Record<string, string | string[] | undefined> };
const clientOf = (req: ClientReq, ua?: string) => ({ ip: req.ip, userAgent: ua });

const appUrl = () => process.env.APP_PUBLIC_URL || 'http://localhost:3001';

@Controller('v1/auth')
@UseGuards(RateLimitGuard)
export class AuthController {
  constructor(private readonly db: DbService, private readonly otp: OtpService, private readonly sessions: SessionService,
              private readonly passwords: PasswordService, private readonly mfa: MfaService) {}

  @Post('otp/request')
  @RateLimit('otp_request')
  @HttpCode(202)
  async requestOtp(@Body() body: { phone?: string }) {
    const phone = normalizePhone(body?.phone);
    if (!phone) throw new BadRequestException('invalid phone');
    const r = await this.otp.request(phone);
    return { status: 'sent', ...(r.devCode ? { dev_code: r.devCode } : {}) };
  }

  /** Proves the phone, creates the global identity on first login, and lists the user's companies. */
  @Post('otp/verify')
  @RateLimit('otp_verify')
  @HttpCode(200)
  async verifyOtp(@Body() body: { phone?: string; code?: string }) {
    const phone = normalizePhone(body?.phone);
    if (!phone || !(await this.otp.verify(phone, String(body?.code ?? '')))) throw new UnauthorizedException();
    const userId = await this.db.withoutTenant(async (c) => {
      const r = await c.query(
        `INSERT INTO org.app_user (id, phone) VALUES ($1, $2)
         ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone RETURNING id`, [randomUUID(), phone]);
      return r.rows[0].id as string;
    });
    return this.userSession(userId);
  }

  /** Which login methods this server offers, so the login page can hide what is not set up. */
  @Get('methods')
  methods() {
    return { password: true, password_reset: this.passwords.mailConfigured };
  }

  @Post('register')
  @RateLimit('register')
  @HttpCode(201)
  async register(@Body() body: { email?: string; password?: string; display_name?: string }) {
    return this.userSession(await this.passwords.register(body?.email, body?.password, body?.display_name));
  }

  @Post('login')
  @RateLimit('login')
  @HttpCode(200)
  async login(@Body() body: { email?: string; password?: string }) {
    return this.userSession(await this.passwords.login(body?.email, body?.password));
  }

  @Post('password/forgot')
  @RateLimit('forgot')
  @HttpCode(202)
  async forgot(@Body() body: { email?: string }) {
    const r = await this.passwords.forgot(body?.email, appUrl());
    return { status: 'sent', ...(r.devToken ? { dev_token: r.devToken } : {}) };
  }

  @Post('password/reset')
  @RateLimit('reset')
  @HttpCode(200)
  async reset(@Body() body: { token?: string; password?: string }) {
    const userId = await this.passwords.reset(body?.token, body?.password);
    // Whoever knew the old password is signed out everywhere.
    await this.sessions.endAllForUser(userId, 'password_reset');
    return this.userSession(userId);
  }

  /** Signed-in user changes their own password. Every other device, in every company, is signed out. */
  @Post('password/change')
  @UseGuards(AuthGuard)
  @Perm('self')
  @HttpCode(204)
  async change(@Auth() a: AuthContext, @Body() body: { current_password?: string; new_password?: string }) {
    await this.passwords.change(a.userId, body?.current_password, body?.new_password);
    await this.sessions.endAllForUser(a.userId, 'password_changed', a.sessionId);
  }

  /** The caller's signed-in devices in this company (session and device management). */
  @Get('sessions')
  @UseGuards(AuthGuard)
  @Perm('self')
  async listSessions(@Auth() a: AuthContext) {
    return { data: await this.sessions.list(a.tenantId, a.userId, a.sessionId) };
  }

  /** Signs out every other device of the caller in this company. */
  @Post('sessions/end-others')
  @UseGuards(AuthGuard)
  @Perm('self')
  @HttpCode(200)
  async endOtherSessions(@Auth() a: AuthContext) {
    return { ended: await this.sessions.endOthers(a.tenantId, a.userId, a.sessionId) };
  }

  /** Signs out one device. Its access token stops working on its next request. */
  @Delete('sessions/:id')
  @UseGuards(AuthGuard)
  @Perm('self')
  @HttpCode(204)
  async endSession(@Auth() a: AuthContext, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.sessions.end(a.tenantId, a.userId, id);
  }

  /**
   * After the first factor (password, phone code or invitation): either the session, or, when two-step login
   * is on, a short mfa_token to exchange with an authenticator or recovery code at /v1/auth/mfa/verify.
   */
  private async userSession(userId: string, o: { skipMfa?: boolean } = {}) {
    if (!o.skipMfa && await this.mfa.enabled(userId)) {
      return { mfa_required: true, mfa_token: sign({ typ: 'mfa', sub: userId }, MFA_TTL_SEC) };
    }
    const flags = await this.db.withoutTenant(async (c) =>
      (await c.query('SELECT must_change_password FROM org.app_user WHERE id = $1', [userId])).rows[0]);
    return {
      user_token: sign({ typ: 'user', sub: userId }, USER_TTL_SEC),
      memberships: await this.memberships(userId),
      ...(flags?.must_change_password ? { password_change_required: true } : {}),
    };
  }

  /** Second step of the login: authenticator code or one recovery code. */
  @Post('mfa/verify')
  @RateLimit('mfa_verify')
  @HttpCode(200)
  async mfaVerify(@Body() body: { mfa_token?: string; code?: string; recovery_code?: string }) {
    const { sub } = verifyMfaToken(body?.mfa_token);
    const r = await this.mfa.verifyLogin(sub, body?.code, body?.recovery_code);
    return { ...(await this.userSession(sub, { skipMfa: true })), ...(r.recovery_used ? { recovery_code_used: true } : {}) };
  }

  @Get('mfa')
  @UseGuards(AuthGuard)
  @Perm('self')
  mfaStatus(@Auth() a: AuthContext) { return this.mfa.status(a.userId); }

  /** Starts turning on two-step login: returns the secret and the otpauth:// link for the authenticator app. */
  @Post('mfa/setup')
  @UseGuards(AuthGuard)
  @Perm('self')
  @HttpCode(200)
  mfaSetup(@Auth() a: AuthContext, @Body() body: { current_password?: string }) { return this.mfa.setup(a.userId, body?.current_password); }

  /** Confirms with the first code; answers the ten recovery codes once. */
  @Post('mfa/enable')
  @UseGuards(AuthGuard)
  @Perm('self')
  @HttpCode(200)
  async mfaEnable(@Auth() a: AuthContext, @Body() body: { code?: string }) {
    const r = await this.mfa.enable(a.userId, body?.code);
    await this.auditSelf(a, 'user.mfa_enabled');
    return r;
  }

  @Post('mfa/disable')
  @UseGuards(AuthGuard)
  @Perm('self')
  @HttpCode(204)
  async mfaDisable(@Auth() a: AuthContext, @Body() body: { current_password?: string; code?: string }) {
    await this.mfa.disable(a.userId, body?.current_password, body?.code);
    await this.auditSelf(a, 'user.mfa_disabled');
  }

  @Post('mfa/recovery-codes')
  @UseGuards(AuthGuard)
  @Perm('self')
  @HttpCode(200)
  async mfaRecovery(@Auth() a: AuthContext, @Body() body: { code?: string }) {
    const r = await this.mfa.regenerate(a.userId, body?.code);
    await this.auditSelf(a, 'user.mfa_recovery_codes_replaced');
    return r;
  }

  /** What an invitation link is for, so the page can greet the person. 404 for unknown, used, revoked or expired links. */
  @Get('invitations/:token')
  @RateLimit('invitation')
  async invitation(@Param('token') token: string) {
    return this.withInvitation(token, async (c, inv) => {
      const u = (await c.query('SELECT password_hash IS NOT NULL AS has_pw FROM org.app_user WHERE email = $1', [inv.email])).rows[0];
      return { tenant_name: inv.tenant_name, email: inv.email, role: inv.role, expires_at: inv.expires_at, account_exists: !!u?.has_pw };
    });
  }

  /**
   * Accepts an invitation. A new account sets its own password here. An existing account proves itself with its
   * current password (so a link alone never joins someone else's account). Two-step login still applies.
   */
  @Post('invitations/accept')
  @RateLimit('invitation')
  @HttpCode(200)
  async acceptInvitation(@Body() body: { token?: string; password?: string; display_name?: string }) {
    const pw = typeof body?.password === 'string' ? body.password : '';
    const userId = await this.withInvitation(body?.token ?? '', async (c, inv) => {
      const u = (await c.query('SELECT id, password_hash FROM org.app_user WHERE email = $1 FOR UPDATE', [inv.email])).rows[0];
      let id: string;
      if (u?.password_hash) {
        if (!(await verifyPassword(pw, u.password_hash))) throw new UnauthorizedException('wrong password for this account');
        id = u.id;
      } else {
        const p = passwordProblem(pw); if (p) throw new BadRequestException(p);
        const name = typeof body?.display_name === 'string' && body.display_name.trim() ? body.display_name.trim().slice(0, 120) : null;
        const hash = await hashPassword(pw);
        id = u
          ? (await c.query('UPDATE org.app_user SET password_hash = $2, password_changed_at = now(), display_name = COALESCE(display_name, $3) WHERE id = $1 RETURNING id', [u.id, hash, name])).rows[0].id
          : (await c.query(`INSERT INTO org.app_user (id, email, display_name, password_hash, password_changed_at) VALUES ($1,$2,$3,$4, now()) RETURNING id`,
              [randomUUID(), inv.email, name, hash])).rows[0].id;
      }
      const exists = (await c.query('SELECT 1 FROM org.membership WHERE user_id = $1 AND revoked_at IS NULL', [id])).rowCount;
      if (!exists) {
        await c.query(
          `INSERT INTO org.membership (id, tenant_id, user_id, role_id, scope_legal_entity_ids, scope_branch_ids, customer_id, department_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [randomUUID(), inv.tenant_id, id, inv.role_id, inv.scope_legal_entity_ids, inv.scope_branch_ids, inv.customer_id, inv.department_id]);
      }
      await c.query('UPDATE org.invitation SET accepted_at = now(), accepted_user_id = $2 WHERE id = $1', [inv.id, id]);
      await c.query(
        `INSERT INTO core.audit_log (id, tenant_id, actor_type, actor_id, action, target_type, target_id, after)
         VALUES ($1,$2,'user',$3,'member.invitation_accepted','invitation',$4,$5)`,
        [randomUUID(), inv.tenant_id, id, inv.id, JSON.stringify({ email: inv.email, role: inv.role })]);
      return id;
    });
    return this.userSession(userId);
  }

  private async withInvitation<T>(token: string, fn: (c: import('pg').PoolClient, inv: {
    id: string; tenant_id: string; tenant_name: string; email: string; role: string; role_id: string; expires_at: string;
    scope_legal_entity_ids: string[] | null; scope_branch_ids: string[] | null; customer_id: string | null; department_id: string | null;
  }) => Promise<T>): Promise<T> {
    const tenantId = String(token).split('.')[0];
    if (!isUuid(tenantId) || String(token).length > 200) throw new NotFoundException();
    return this.db.withTenant({ tenantId, entityIds: [] }, async (c) => {
      const inv = (await c.query(
        `SELECT i.*, r.code AS role, t.name AS tenant_name FROM org.invitation i JOIN org.role r ON r.id = i.role_id JOIN org.tenant t ON t.id = i.tenant_id
          WHERE i.token_hash = $1 AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
            AND t.status IN ('trial','active','past_due') FOR UPDATE OF i`,
        [createHash('sha256').update(String(token)).digest('hex')])).rows[0];
      if (!inv) throw new NotFoundException('invitation not found or expired');
      return fn(c, inv);
    });
  }

  private async auditSelf(a: AuthContext, action: string) {
    await this.db.withTenant(a, (c) => c.query(
      `INSERT INTO core.audit_log (id, tenant_id, actor_type, actor_id, action, target_type, target_id) VALUES ($1,$2,'user',$3,$4,'user',$3)`,
      [randomUUID(), a.tenantId, a.userId, action]));
  }

  @Get('memberships')
  async listMemberships(@Req() req: never) {
    const u = verifyUserToken(bearer(req));
    return { memberships: await this.memberships(u.sub) };
  }

  /** Exchanges a user token for a session inside one company the user belongs to. */
  @Post('token')
  @RateLimit('token')
  @HttpCode(200)
  async token(@Req() req: ClientReq, @Body() body: { tenant_id?: string }, @Headers('user-agent') ua?: string) {
    const u = verifyUserToken(bearer(req));
    if (!isUuid(body?.tenant_id)) throw new BadRequestException('tenant_id required');
    const ok = (await this.memberships(u.sub)).some((m) => m.tenant_id === body.tenant_id);
    if (!ok) throw new ForbiddenException();
    return this.db.withTenant({ tenantId: body.tenant_id!, entityIds: [] }, (c) => this.sessions.issue(c, body.tenant_id!, u.sub, clientOf(req, ua)));
  }

  @Post('refresh')
  @RateLimit('refresh')
  @HttpCode(200)
  refresh(@Req() req: ClientReq, @Body() body: { refresh_token?: string }, @Headers('user-agent') ua?: string) {
    return this.sessions.refresh(body?.refresh_token, clientOf(req, ua));
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Body() body: { refresh_token?: string }) {
    await this.sessions.revoke(body?.refresh_token);
  }

  private async memberships(userId: string) {
    return this.db.withoutTenant(async (c) => (await c.query('SELECT * FROM auth.user_memberships($1)', [userId])).rows as
      { tenant_id: string; tenant_name: string; tenant_status: string; role_code: string }[]);
  }
}
