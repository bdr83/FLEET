import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DbService, TenantContext } from '../db/db.service';
import { hasPermission, Permission } from '../common/permissions';
import { bearer, verifyAccessToken } from './tokens';

export interface AuthContext extends TenantContext {
  userId: string;
  membershipId: string;
  roleCode: string;
  permissions: string[];
  branchIds: string[];
  /** Set for customer-portal users: the one customer they act for. */
  customerId: string | null;
  /** Sector packs this company has turned on. */
  packs: string[];
  /** Session family (device) of the access token, when the token carries one. */
  sessionId?: string;
  /** An administrator chose the current password; only 'self' routes answer until it is replaced. */
  mustChangePassword?: boolean;
}

export const PERM_KEY = 'required_permission';
/**
 * Declares the permission an endpoint needs. Every route behind AuthGuard must declare one.
 * 'self' = any live member acting on their own account (password, devices); no role permission needed.
 */
export const Perm = (p: Permission | 'self') => SetMetadata(PERM_KEY, p);
export const PENDING_OK_KEY = 'allowed_with_pending_password';
/** Lets a route answer while the user still has to replace an admin-chosen first password (e.g. /v1/me). */
export const AllowPendingPasswordChange = () => SetMetadata(PENDING_OK_KEY, true);
export const PACK_KEY = 'required_pack';
/** Marks a controller or route as part of sector packs: 403 pack_disabled unless the company turned on at least one of them. */
export const Pack = (...codes: string[]) => SetMetadata(PACK_KEY, codes);

/**
 * Verifies the access token, then loads the caller's membership, role and scope
 * from the database inside the tenant context on every request. A revoked or
 * expired membership, or a changed role, takes effect on the next request (QA 2.4, 2.8),
 * and so does an ended session (logout, device revoked, password changed).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly db: DbService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const claims = verifyAccessToken(bearer(req));
    const needed = this.reflector.getAllAndOverride<Permission | 'self' | undefined>(PERM_KEY, [context.getHandler(), context.getClass()]);
    if (!needed) throw new Error(`route ${req.method} ${req.url} has no @Perm()`);

    const row = await this.db.withTenant({ tenantId: claims.tid, entityIds: [] }, async (c) => {
      const r = await c.query(
        `SELECT m.id, r.code, r.permissions, m.scope_legal_entity_ids, m.scope_branch_ids, m.customer_id, t.status, t.packs,
                u.must_change_password
           FROM org.membership m
           JOIN org.app_user u ON u.id = m.user_id
           JOIN org.role r ON r.id = m.role_id
           JOIN org.tenant t ON t.id = m.tenant_id
          WHERE m.user_id = $1 AND m.revoked_at IS NULL
            AND (m.valid_until IS NULL OR m.valid_until > now())
            AND ($2::uuid IS NULL OR NOT EXISTS (
                  SELECT 1 FROM org.session s WHERE s.family_id = $2::uuid AND s.user_id = $1 AND s.ended_at IS NOT NULL))`,
        [claims.sub, claims.sid ?? null],
      );
      return r.rows[0];
    });
    if (!row || !['trial', 'active', 'past_due'].includes(row.status)) throw new UnauthorizedException();
    if (row.must_change_password && needed !== 'self'
        && !this.reflector.getAllAndOverride<boolean>(PENDING_OK_KEY, [context.getHandler(), context.getClass()])) {
      throw new ForbiddenException('password_change_required');
    }
    if (needed !== 'self' && !hasPermission(row.permissions, needed)) throw new ForbiddenException();
    const packs = this.reflector.getAllAndOverride<string[] | undefined>(PACK_KEY, [context.getHandler(), context.getClass()]);
    if (packs?.length && !packs.some((p) => (row.packs as string[]).includes(p))) throw new ForbiddenException('pack_disabled');

    const ctx: AuthContext = {
      tenantId: claims.tid,
      userId: claims.sub,
      membershipId: row.id,
      roleCode: row.code,
      permissions: row.permissions,
      entityIds: row.scope_legal_entity_ids ?? [],
      branchIds: row.scope_branch_ids ?? [],
      customerId: row.customer_id ?? null,
      packs: row.packs ?? [],
      ...(claims.sid ? { sessionId: claims.sid } : {}),
      ...(row.must_change_password ? { mustChangePassword: true } : {}),
    };
    req.auth = ctx;
    return true;
  }
}
