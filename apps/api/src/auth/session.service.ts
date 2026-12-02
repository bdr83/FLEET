import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import { ACCESS_TTL_SEC, isUuid, sign } from './tokens';

const REFRESH_TTL_DAYS = 30; // [تخمين]
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export interface TokenPair { access_token: string; refresh_token: string; expires_in: number; tenant_id: string }
export type EndReason = 'logout' | 'revoked' | 'password_changed' | 'password_reset' | 'reuse_detected' | 'member_removed';
export interface ClientInfo { userAgent?: string; ip?: string }

/**
 * Refresh tokens look like "<tenant_id>.<secret>". The tenant prefix lets us open the
 * right tenant context and find the session under RLS, with no cross-tenant lookup.
 * Tokens rotate on every use; presenting a used token ends all of that user's
 * sessions in the tenant (stolen-token detection).
 *
 * A login starts a session family (one device). Rotation keeps the family; access tokens carry
 * it as `sid`, and AuthGuard refuses them as soon as the family is ended (logout, device revoked,
 * password changed), so ending a session takes effect on the next request.
 */
@Injectable()
export class SessionService {
  constructor(private readonly db: DbService) {}

  /** Call inside a withTenant() transaction for tenantId. Pass familyId when rotating. */
  async issue(c: PoolClient, tenantId: string, userId: string, client?: ClientInfo | string, familyId?: string): Promise<TokenPair> {
    const info: ClientInfo = typeof client === 'string' ? { userAgent: client } : client ?? {};
    const raw = `${tenantId}.${randomBytes(32).toString('base64url')}`;
    const id = randomUUID();
    const family = familyId ?? id;
    await c.query(
      `INSERT INTO org.session (id, tenant_id, user_id, token_hash, expires_at, user_agent, family_id, ip)
       VALUES ($1,$2,$3,$4, now() + $5 * interval '1 day', $6, $7, $8)`,
      [id, tenantId, userId, sha(raw), REFRESH_TTL_DAYS, info.userAgent?.slice(0, 200) ?? null, family, validIp(info.ip)]);
    return {
      access_token: sign({ typ: 'access', sub: userId, tid: tenantId, sid: family }, ACCESS_TTL_SEC),
      refresh_token: raw,
      expires_in: ACCESS_TTL_SEC,
      tenant_id: tenantId,
    };
  }

  async refresh(raw: unknown, client?: ClientInfo | string): Promise<TokenPair> {
    if (typeof raw !== 'string') throw new UnauthorizedException();
    const tenantId = raw.split('.')[0];
    if (!isUuid(tenantId)) throw new UnauthorizedException();
    const result = await this.db.withTenant({ tenantId, entityIds: [] }, async (c) => {
      const r = await c.query(
        `SELECT s.id, s.user_id, s.revoked_at, s.ended_at, COALESCE(s.family_id, s.id) AS family, s.expires_at > now() AS live,
                EXISTS (SELECT 1 FROM org.membership m WHERE m.user_id = s.user_id AND m.revoked_at IS NULL
                          AND (m.valid_until IS NULL OR m.valid_until > now())) AS member
           FROM org.session s WHERE s.token_hash = $1 FOR UPDATE`, [sha(raw)]);
      const s = r.rows[0];
      if (!s) return null;
      if (s.revoked_at || s.ended_at) {
        // A used or ended token came back: treat it as stolen and end every session of this user here.
        if (!s.ended_at) {
          await c.query(
            `UPDATE org.session SET revoked_at = COALESCE(revoked_at, now()), ended_at = now(), end_reason = 'reuse_detected'
              WHERE user_id = $1 AND ended_at IS NULL`, [s.user_id]);
        }
        return 'reuse' as const;
      }
      if (!s.live || !s.member) return null;
      const pair = await this.issue(c, tenantId, s.user_id, client, s.family);
      await c.query(`UPDATE org.session SET revoked_at = now(), replaced_by = (SELECT id FROM org.session WHERE token_hash = $2) WHERE id = $1`,
        [s.id, sha(pair.refresh_token)]);
      return pair;
    });
    if (!result || result === 'reuse') throw new UnauthorizedException();
    return result;
  }

  /** Logout: ends the whole family of this refresh token (the device), not just the current row. */
  async revoke(raw: unknown): Promise<void> {
    if (typeof raw !== 'string') return;
    const tenantId = raw.split('.')[0];
    if (!isUuid(tenantId)) return;
    await this.db.withTenant({ tenantId, entityIds: [] }, async (c) => {
      const s = (await c.query('SELECT user_id, COALESCE(family_id, id) AS family FROM org.session WHERE token_hash = $1', [sha(raw)])).rows[0];
      if (s) await this.endFamily(c, s.user_id, s.family, 'logout');
    });
  }

  /** The caller's devices in this company: one row per family, newest activity first. */
  async list(tenantId: string, userId: string, currentFamily?: string) {
    return this.db.withTenant({ tenantId, entityIds: [] }, async (c) => {
      const rows = (await c.query(
        `SELECT COALESCE(family_id, id) AS id, min(created_at) AS started_at, max(created_at) AS last_active_at,
                max(expires_at) AS expires_at,
                (array_agg(user_agent ORDER BY created_at DESC))[1] AS user_agent,
                (array_agg(host(ip) ORDER BY created_at DESC))[1] AS ip
           FROM org.session
          WHERE user_id = $1
          GROUP BY COALESCE(family_id, id)
         HAVING bool_and(ended_at IS NULL) AND bool_or(revoked_at IS NULL AND expires_at > now())
          ORDER BY max(created_at) DESC
          LIMIT 100`, [userId])).rows;
      return rows.map((r) => ({ ...r, current: r.id === currentFamily }));
    });
  }

  /** Ends one of the caller's own devices. 404 for a family that is not theirs (or already ended). */
  async end(tenantId: string, userId: string, familyId: string): Promise<void> {
    const n = await this.db.withTenant({ tenantId, entityIds: [] }, (c) => this.endFamily(c, userId, familyId, 'revoked'));
    if (!n) throw new NotFoundException();
  }

  /** Ends every device of the caller in this company except the current one. Returns how many rows were ended. */
  async endOthers(tenantId: string, userId: string, keepFamily?: string): Promise<number> {
    return this.db.withTenant({ tenantId, entityIds: [] }, async (c) => (await c.query(
      `UPDATE org.session SET revoked_at = COALESCE(revoked_at, now()), ended_at = now(), end_reason = 'revoked'
        WHERE user_id = $1 AND ended_at IS NULL AND ($2::uuid IS NULL OR COALESCE(family_id, id) <> $2::uuid)`,
      [userId, keepFamily ?? null])).rowCount ?? 0);
  }

  /** Every company, every device (password change keeps the current device; reset keeps none). */
  async endAllForUser(userId: string, reason: 'password_changed' | 'password_reset', keepFamily?: string): Promise<number> {
    return this.db.withoutTenant(async (c) =>
      (await c.query('SELECT auth.end_user_sessions($1, $2, $3) AS n', [userId, keepFamily ?? null, reason])).rows[0].n as number);
  }

  private async endFamily(c: PoolClient, userId: string, familyId: string, reason: EndReason): Promise<number> {
    if (!isUuid(familyId)) return 0;
    return (await c.query(
      `UPDATE org.session SET revoked_at = COALESCE(revoked_at, now()), ended_at = now(), end_reason = $3
        WHERE user_id = $1 AND COALESCE(family_id, id) = $2 AND ended_at IS NULL`, [userId, familyId, reason])).rowCount ?? 0;
  }
}

function validIp(ip?: string): string | null {
  if (!ip) return null;
  const v = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  return /^[0-9a-f:.]{2,45}$/i.test(v) ? v : null;
}
