import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { AuthContext } from '../../auth/auth.guard';
import { DbService } from '../../db/db.service';
import { markJob } from '../../common/observability';
import { generateShifts } from './staffing.controller';

const EVERY_MS = 6 * 3_600_000;
const LOCK_KEY = 7_340_014; // one API replica at a time

/**
 * Sector 14: placements can run for months or years, but shifts are made 93 days ahead. This job rolls the horizon forward
 * for every company with a running placement (startup and every 6 hours). Each day gets at most one shift per placement:
 * the database refuses a second one (staffing_shift is unique on placement and day). MAINTENANCE_DISABLED=1 turns it off.
 */
@Injectable()
export class StaffingHorizonService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('StaffingHorizon');
  private timer?: NodeJS.Timeout;

  constructor(private readonly db: DbService) {}

  onModuleInit() {
    if (process.env.MAINTENANCE_DISABLED === '1') return;
    const tick = () => void this.run().then(() => markJob('staffing_horizon', true)).catch((e) => { markJob('staffing_horizon', false, e); this.log.error(`horizon: ${(e as Error).message}`); });
    tick();
    this.timer = setInterval(tick, EVERY_MS);
    this.timer.unref();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** Extends every running placement up to the horizon. Returns the shifts created, by company. */
  async run(onlyTenant?: string): Promise<Record<string, number>> {
    const tenants = await this.db.withoutTenant(async (c) => {
      const got = (await c.query('SELECT pg_try_advisory_xact_lock($1) AS ok', [LOCK_KEY])).rows[0].ok;
      return got ? ((await c.query('SELECT ops.staffing_horizon_tenants() AS t')).rows as { t: string }[]).map((r) => r.t) : [];
    });
    const out: Record<string, number> = {};
    for (const tenantId of tenants.filter((t) => !onlyTenant || t === onlyTenant)) {
      // one company at its plan's monthly task limit must not stop the others
      out[tenantId] = await this.db.withTenant({ tenantId, entityIds: [], branchIds: [] }, async (c) => {
        let made = 0;
        const rows = (await c.query(
          `SELECT p.id, COALESCE(p.created_by, r.created_by) AS actor, (now() AT TIME ZONE le.timezone)::date::text AS d
             FROM ops.placement p JOIN ops.supply_request r ON r.id = p.request_id JOIN org.legal_entity le ON le.id = r.legal_entity_id
            WHERE p.active AND r.canceled_at IS NULL AND p.ends_on >= (now() AT TIME ZONE le.timezone)::date`)).rows;
        for (const p of rows) {
          // the shifts are recorded as made by whoever made the placement; the job is named in the task event
          const a = { tenantId, userId: p.actor, entityIds: [], branchIds: [], customerId: null, permissions: [], packs: [], roleCode: 'system', membershipId: '' } as unknown as AuthContext;
          made += await generateShifts(c, a, p.id, p.d);
        }
        return made;
      }).catch((e: Error) => { this.log.warn(`horizon ${tenantId}: ${e.message}`); return 0; });
    }
    const total = Object.values(out).reduce((s, n) => s + n, 0);
    if (total) this.log.log(`created ${total} shifts`);
    return out;
  }
}
