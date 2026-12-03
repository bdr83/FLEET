import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DbService } from '../db/db.service';
import { verifyPassword } from './password';
import { base32Encode, hashRecovery, matchStep, newRecoveryCodes, newSecret, normalizeRecovery, otpauthUrl, seal, unseal } from './totp';

const MAX_FAILS = 10; // shared with the password lockout counter
const LOCK_MIN = 15;

/**
 * Two-step login with an authenticator app (TOTP) and one-time recovery codes.
 * Turning it on or off needs the current password (when the account has one) and a valid code, so a stolen
 * session alone cannot disable it. Wrong codes count toward the same lockout as wrong passwords.
 */
@Injectable()
export class MfaService {
  constructor(private readonly db: DbService) {}

  async status(userId: string) {
    return this.db.withoutTenant(async (c) => {
      const u = (await c.query('SELECT mfa_enabled_at FROM org.app_user WHERE id = $1', [userId])).rows[0];
      const left = (await c.query('SELECT count(*)::int AS n FROM auth.recovery_code WHERE user_id = $1 AND used_at IS NULL', [userId])).rows[0].n;
      return { enabled: !!u?.mfa_enabled_at, enabled_at: u?.mfa_enabled_at ?? null, recovery_codes_left: u?.mfa_enabled_at ? left : 0 };
    });
  }

  async enabled(userId: string): Promise<boolean> {
    return this.db.withoutTenant(async (c) =>
      !!(await c.query('SELECT 1 FROM org.app_user WHERE id = $1 AND mfa_enabled_at IS NOT NULL', [userId])).rowCount);
  }

  /** Step 1: a new secret, kept as pending until a code proves the app has it. */
  async setup(userId: string, currentPassword: unknown) {
    return this.db.withoutTenant(async (c) => {
      const u = (await c.query('SELECT email, phone, password_hash, mfa_enabled_at FROM org.app_user WHERE id = $1 FOR UPDATE', [userId])).rows[0];
      if (!u) throw new UnauthorizedException();
      if (u.mfa_enabled_at) throw new ConflictException('two-step login is already on');
      await this.checkPassword(u.password_hash, currentPassword);
      const secret = newSecret();
      await c.query('UPDATE org.app_user SET mfa_pending_enc = $2 WHERE id = $1', [userId, seal(secret)]);
      const b32 = base32Encode(secret);
      return { secret: b32, otpauth_url: otpauthUrl(b32, u.email ?? u.phone ?? 'user') };
    });
  }

  /** Step 2: the first code turns it on and returns the recovery codes, shown once. */
  async enable(userId: string, code: unknown): Promise<{ recovery_codes: string[] }> {
    return this.db.withoutTenant(async (c) => {
      const u = (await c.query('SELECT mfa_pending_enc, mfa_enabled_at FROM org.app_user WHERE id = $1 FOR UPDATE', [userId])).rows[0];
      if (!u) throw new UnauthorizedException();
      if (u.mfa_enabled_at) throw new ConflictException('two-step login is already on');
      if (!u.mfa_pending_enc) throw new BadRequestException('start setup first');
      const step = matchStep(unseal(u.mfa_pending_enc), String(code ?? ''));
      if (step === null) throw new BadRequestException('wrong code');
      await c.query(
        `UPDATE org.app_user SET mfa_secret_enc = mfa_pending_enc, mfa_pending_enc = NULL, mfa_enabled_at = now(), mfa_last_step = $2 WHERE id = $1`,
        [userId, step]);
      return { recovery_codes: await this.replaceCodes(c, userId) };
    });
  }

  async disable(userId: string, currentPassword: unknown, code: unknown): Promise<void> {
    await this.db.withoutTenant(async (c) => {
      const u = (await c.query('SELECT password_hash, mfa_enabled_at FROM org.app_user WHERE id = $1 FOR UPDATE', [userId])).rows[0];
      if (!u?.mfa_enabled_at) throw new ConflictException('two-step login is off');
      await this.checkPassword(u.password_hash, currentPassword);
      if (!(await this.consume(c, userId, code))) throw new BadRequestException('wrong code');
      await c.query(`UPDATE org.app_user SET mfa_secret_enc = NULL, mfa_pending_enc = NULL, mfa_enabled_at = NULL, mfa_last_step = NULL WHERE id = $1`, [userId]);
      await c.query('DELETE FROM auth.recovery_code WHERE user_id = $1', [userId]);
    });
  }

  async regenerate(userId: string, code: unknown): Promise<{ recovery_codes: string[] }> {
    return this.db.withoutTenant(async (c) => {
      const u = (await c.query('SELECT mfa_enabled_at FROM org.app_user WHERE id = $1 FOR UPDATE', [userId])).rows[0];
      if (!u?.mfa_enabled_at) throw new ConflictException('two-step login is off');
      if (!(await this.consume(c, userId, code, { totpOnly: true }))) throw new BadRequestException('wrong code');
      return { recovery_codes: await this.replaceCodes(c, userId) };
    });
  }

  /** Second factor at login: an authenticator code or an unused recovery code. Locks like wrong passwords. */
  async verifyLogin(userId: string, code: unknown, recovery: unknown): Promise<{ recovery_used: boolean }> {
    const r = await this.db.withoutTenant(async (c) => {
      const u = (await c.query('SELECT locked_until > now() AS locked, mfa_enabled_at FROM org.app_user WHERE id = $1 FOR UPDATE', [userId])).rows[0];
      if (!u?.mfa_enabled_at) return 'off' as const;
      if (u.locked) return 'locked' as const;
      const ok = typeof recovery === 'string' && recovery.trim()
        ? await this.useRecovery(c, userId, recovery)
        : await this.consume(c, userId, code, { totpOnly: true });
      await c.query(ok
        ? 'UPDATE org.app_user SET failed_logins = 0, locked_until = NULL WHERE id = $1'
        : `UPDATE org.app_user SET failed_logins = CASE WHEN failed_logins + 1 >= $2 THEN 0 ELSE failed_logins + 1 END,
             locked_until = CASE WHEN failed_logins + 1 >= $2 THEN now() + $3 * interval '1 minute' ELSE locked_until END WHERE id = $1`,
        ok ? [userId] : [userId, MAX_FAILS, LOCK_MIN]);
      return ok ? (typeof recovery === 'string' && recovery.trim() ? 'recovery' as const : 'ok' as const) : 'bad' as const;
    });
    if (r === 'locked') throw new HttpException('account locked, try later', HttpStatus.TOO_MANY_REQUESTS);
    if (r === 'bad' || r === 'off') throw new UnauthorizedException('wrong code');
    return { recovery_used: r === 'recovery' };
  }

  private async checkPassword(hash: string | null, given: unknown) {
    if (!hash) return; // phone-only account: the OTP that opened the session is the first factor
    if (typeof given !== 'string' || !(await verifyPassword(given, hash))) throw new UnauthorizedException('wrong current password');
  }

  /** Accepts a TOTP code once (replay-safe); without totpOnly, a recovery code also works. */
  private async consume(c: import('pg').PoolClient, userId: string, code: unknown, o: { totpOnly?: boolean } = {}): Promise<boolean> {
    const s = String(code ?? '').trim();
    if (!o.totpOnly && s.length > 6) return this.useRecovery(c, userId, s);
    const u = (await c.query('SELECT mfa_secret_enc, mfa_last_step FROM org.app_user WHERE id = $1', [userId])).rows[0];
    if (!u?.mfa_secret_enc) return false;
    const step = matchStep(unseal(u.mfa_secret_enc), s);
    if (step === null || (u.mfa_last_step !== null && step <= Number(u.mfa_last_step))) return false;
    await c.query('UPDATE org.app_user SET mfa_last_step = $2 WHERE id = $1', [userId, step]);
    return true;
  }

  private async useRecovery(c: import('pg').PoolClient, userId: string, code: string): Promise<boolean> {
    if (normalizeRecovery(code).length !== 12) return false;
    return !!(await c.query(
      'UPDATE auth.recovery_code SET used_at = now() WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL', [userId, hashRecovery(code)])).rowCount;
  }

  private async replaceCodes(c: import('pg').PoolClient, userId: string): Promise<string[]> {
    const codes = newRecoveryCodes();
    await c.query('DELETE FROM auth.recovery_code WHERE user_id = $1', [userId]);
    for (const code of codes) {
      await c.query('INSERT INTO auth.recovery_code (id, user_id, code_hash) VALUES ($1,$2,$3)', [randomUUID(), userId, hashRecovery(code)]);
    }
    return codes;
  }
}
