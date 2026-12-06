import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { markJob } from '../common/observability';

const EVERY_MS = 3_600_000;
const LOCK_KEY = 7_340_120; // one API replica at a time

/**
 * The subscription clock (batch 12): a trial or paid period that ended moves the company to past_due with the plan's
 * grace period; a grace period that ended suspends it (sign-in refused, data kept). Companies with no dates set, such as
 * those that existed before plans, never move. Runs at startup and hourly; MAINTENANCE_DISABLED=1 turns it off.
 */
@Injectable()
export class SubscriptionService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Subscriptions');
  private timer?: NodeJS.Timeout;

  constructor(private readonly db: DbService) {}

  onModuleInit() {
    if (process.env.MAINTENANCE_DISABLED === '1') return;
    const tick = () => void this.advance().then(() => markJob('subscriptions', true)).catch((e) => { markJob('subscriptions', false, e); this.log.error(`advance: ${(e as Error).message}`); });
    tick();
    this.timer = setInterval(tick, EVERY_MS);
    this.timer.unref();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async advance(): Promise<{ tenant_id: string; from_status: string; to_status: string }[]> {
    const rows = await this.db.withoutTenant(async (c) => {
      const got = (await c.query('SELECT pg_try_advisory_xact_lock($1) AS ok', [LOCK_KEY])).rows[0].ok;
      return got ? (await c.query('SELECT * FROM platform.advance_subscriptions()')).rows : [];
    });
    if (rows.length) this.log.log(`subscriptions moved: ${rows.map((r) => `${r.tenant_id} ${r.from_status}->${r.to_status}`).join(', ')}`);
    return rows;
  }
}
