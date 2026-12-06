import { CanActivate, ExecutionContext, ForbiddenException, Injectable, createParamDecorator } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { bearer, verifyAccessToken } from '../auth/tokens';

export interface PlatformActor { userId: string; mfa: boolean }

/**
 * The platform owner's screens. The caller signs in to any company as usual; what makes them a platform administrator
 * is a row in platform.admin, which only the database operator can add (db/platform-admin.sql). Checked on every request,
 * so removing the row or ending the session takes effect at once. PLATFORM_REQUIRE_MFA=1 also demands two-step sign-in.
 */
@Injectable()
export class PlatformGuard implements CanActivate {
  constructor(private readonly db: DbService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const claims = verifyAccessToken(bearer(req));
    const row = await this.db.withoutTenant(async (c) => (await c.query(
      `SELECT platform.is_admin($1, $2) AS admin, (SELECT mfa_enabled_at IS NOT NULL FROM org.app_user WHERE id = $1) AS mfa`,
      [claims.sub, claims.sid ?? null])).rows[0]);
    if (!row?.admin) throw new ForbiddenException('platform_admin_only');
    if (process.env.PLATFORM_REQUIRE_MFA === '1' && !row.mfa) throw new ForbiddenException('platform_mfa_required');
    req.platform = { userId: claims.sub, mfa: !!row.mfa } satisfies PlatformActor;
    return true;
  }
}

export const Actor = createParamDecorator((_: unknown, ctx: ExecutionContext): PlatformActor => ctx.switchToHttp().getRequest().platform);
