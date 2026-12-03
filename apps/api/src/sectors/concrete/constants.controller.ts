import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AuthContext, AuthGuard, Pack, Perm } from '../../auth/auth.guard';
import { Auth } from '../../auth/auth.decorator';
import { DbService } from '../../db/db.service';
import { audit } from '../../common/audit';
import { hasPermission } from '../../common/permissions';
import { v } from '../../common/validate';
import { ConcreteSettings, m3, settingsOf } from './concrete';

const KEYS = ['truck_capacity_m3', 'max_age_minutes', 'age_warn_minutes', 'free_wait_minutes', 'lead_minutes', 'cycle_minutes'] as const;
const COLS = `p.id, p.legal_entity_id, p.pack, p.proposed, p.previous, p.reason, p.status, p.proposed_by, pu.display_name AS proposed_by_name, p.proposed_at,
  p.decided_by, du.display_name AS decided_by_name, p.decided_at, p.expert_name, p.decision_note`;
const FROM = 'ops.settings_proposal p LEFT JOIN org.app_user pu ON pu.id = p.proposed_by LEFT JOIN org.app_user du ON du.id = p.decided_by';

/** The values a proposal may change, checked like PUT /concrete/settings. Leaves out what is not sent. */
function readValues(b: Record<string, unknown>): Partial<ConcreteSettings> {
  const out: Partial<ConcreteSettings> = {
    truck_capacity_m3: m3(b.truck_capacity_m3, 'truck_capacity_m3', { max: 20 }) ?? undefined,
    max_age_minutes: v.int(b.max_age_minutes, 'max_age_minutes', 15, 360) ?? undefined,
    age_warn_minutes: v.int(b.age_warn_minutes, 'age_warn_minutes', 5, 360) ?? undefined,
    free_wait_minutes: v.int(b.free_wait_minutes, 'free_wait_minutes', 0, 240) ?? undefined,
    lead_minutes: v.int(b.lead_minutes, 'lead_minutes', 5, 240) ?? undefined,
    cycle_minutes: v.int(b.cycle_minutes, 'cycle_minutes', 20, 600) ?? undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, x]) => x !== undefined));
}

/**
 * Sector 20 (ready-mix concrete): approving the operating constants. The platform does not decide the values: a planner
 * proposes them with a reason, and a different person holding constants:approve (an `expert` member) approves them under the
 * expert's name. Approving the current values as they are is allowed, so an expert can sign off the defaults.
 */
@Controller('v1/concrete/settings')
@UseGuards(AuthGuard)
@Pack('concrete')
export class ConcreteConstantsController {
  constructor(private readonly db: DbService) {}

  @Get('proposals')
  @Perm('tasks:read')
  list(@Auth() a: AuthContext, @Query('legal_entity_id') le?: string, @Query('status') status?: string) {
    const id = v.uuid(le, 'legal_entity_id');
    const st = v.oneOf(status, 'status', ['pending', 'approved', 'rejected', 'withdrawn'] as const);
    return this.db.withTenant(a, async (c) => ({
      data: (await c.query(`SELECT ${COLS} FROM ${FROM} WHERE p.pack = 'concrete' AND ($1::uuid IS NULL OR p.legal_entity_id = $1) AND ($2::text IS NULL OR p.status = $2)
          ORDER BY p.proposed_at DESC LIMIT 100`, [id, st])).rows,
    }));
  }

  @Get('proposals/:id')
  @Perm('tasks:read')
  one(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.db.withTenant(a, (c) => this.load(c, id));
  }

  /** Proposes new constants (the full set is stored: current values filled in for what is not sent). One open proposal per legal entity. */
  @Post('proposals')
  @Perm('org:write')
  propose(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const le = v.uuid(b?.legal_entity_id, 'legal_entity_id', { required: true })!;
    const reason = v.str(b?.reason, 'reason', { required: true, max: 1000 })!;
    const values = readValues(b ?? {});
    return this.db.withTenant(a, async (c) => {
      if (!(await c.query('SELECT 1 FROM org.legal_entity WHERE id = $1', [le])).rowCount) throw new BadRequestException('unknown legal_entity_id');
      const previous = await settingsOf(c, le);
      const proposed = { ...previous, ...values } as ConcreteSettings;
      if (proposed.age_warn_minutes >= proposed.max_age_minutes) throw new BadRequestException('age_warn_minutes must be less than max_age_minutes');
      const id = randomUUID();
      try {
        await c.query(`INSERT INTO ops.settings_proposal (id, tenant_id, legal_entity_id, pack, proposed, previous, reason, proposed_by) VALUES ($1,$2,$3,'concrete',$4,$5,$6,$7)`,
          [id, a.tenantId, le, JSON.stringify(proposed), JSON.stringify(previous), reason, a.userId]);
      } catch (e) {
        if ((e as { constraint?: string }).constraint === 'settings_proposal_one_pending') throw new ConflictException('a proposal is already waiting for this legal entity');
        throw e;
      }
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'constants.proposed', targetType: 'settings_proposal', targetId: id, before: previous, after: proposed });
      return this.load(c, id);
    });
  }

  /** The expert approves: the values take effect now, recorded with the expert's name. The proposer cannot approve their own proposal. */
  @Post('proposals/:id/approve')
  @HttpCode(200)
  @Perm('constants:approve')
  approve(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    const expert = v.str(b?.expert_name, 'expert_name', { required: true, max: 120 })!;
    const note = v.str(b?.note, 'note', { max: 1000 });
    return this.db.withTenant(a, async (c) => {
      const p = await this.pending(c, id);
      if (p.proposed_by === a.userId) throw new ForbiddenException('four eyes: someone other than the proposer must approve');
      const current = await settingsOf(c, p.legal_entity_id);
      if (KEYS.some((k) => Number(current[k]) !== Number(p.previous[k]))) throw new ConflictException('the constants changed since this proposal was made: propose again');
      const s = p.proposed as ConcreteSettings;
      await c.query(
        `INSERT INTO ops.concrete_settings (tenant_id, legal_entity_id, truck_capacity_m3, max_age_minutes, age_warn_minutes, free_wait_minutes, lead_minutes, cycle_minutes,
                                            approved_by, approved_at, expert_name, proposal_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),$10,$11)
         ON CONFLICT (tenant_id, legal_entity_id) DO UPDATE SET truck_capacity_m3 = EXCLUDED.truck_capacity_m3, max_age_minutes = EXCLUDED.max_age_minutes,
           age_warn_minutes = EXCLUDED.age_warn_minutes, free_wait_minutes = EXCLUDED.free_wait_minutes, lead_minutes = EXCLUDED.lead_minutes,
           cycle_minutes = EXCLUDED.cycle_minutes, approved_by = EXCLUDED.approved_by, approved_at = now(), expert_name = EXCLUDED.expert_name,
           proposal_id = EXCLUDED.proposal_id, updated_at = now()`,
        [a.tenantId, p.legal_entity_id, s.truck_capacity_m3, s.max_age_minutes, s.age_warn_minutes, s.free_wait_minutes, s.lead_minutes, s.cycle_minutes, a.userId, expert, id]);
      await c.query(`UPDATE ops.settings_proposal SET status = 'approved', decided_by = $2, decided_at = now(), expert_name = $3, decision_note = $4 WHERE id = $1`, [id, a.userId, expert, note]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'constants.approved', targetType: 'settings_proposal', targetId: id, before: p.previous, after: { ...s, expert_name: expert } });
      return this.load(c, id);
    });
  }

  @Post('proposals/:id/reject')
  @HttpCode(200)
  @Perm('constants:approve')
  reject(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    const note = v.str(b?.note, 'note', { required: true, max: 1000 })!;
    return this.db.withTenant(a, async (c) => {
      const p = await this.pending(c, id);
      if (p.proposed_by === a.userId) throw new ForbiddenException('four eyes: use withdraw for your own proposal');
      await c.query(`UPDATE ops.settings_proposal SET status = 'rejected', decided_by = $2, decided_at = now(), decision_note = $3 WHERE id = $1`, [id, a.userId, note]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'constants.rejected', targetType: 'settings_proposal', targetId: id, after: { note } });
      return this.load(c, id);
    });
  }

  /** The proposer (or an administrator) takes back a waiting proposal. */
  @Post('proposals/:id/withdraw')
  @HttpCode(200)
  @Perm('org:write')
  withdraw(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.db.withTenant(a, async (c) => {
      const p = await this.pending(c, id);
      if (p.proposed_by !== a.userId && !hasPermission(a.permissions, 'members:write')) throw new ForbiddenException('only the proposer can withdraw');
      await c.query(`UPDATE ops.settings_proposal SET status = 'withdrawn', decided_by = $2, decided_at = now() WHERE id = $1`, [id, a.userId]);
      return this.load(c, id);
    });
  }

  private async pending(c: PoolClient, id: string) {
    const p = (await c.query('SELECT legal_entity_id, status, proposed_by, proposed, previous FROM ops.settings_proposal WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!p) throw new NotFoundException();
    if (p.status !== 'pending') throw new ConflictException(`proposal is ${p.status}`);
    return p;
  }

  private async load(c: PoolClient, id: string) {
    const p = (await c.query(`SELECT ${COLS} FROM ${FROM} WHERE p.id = $1`, [id])).rows[0];
    if (!p) throw new NotFoundException();
    p.changes = KEYS.filter((k) => Number(p.previous[k]) !== Number(p.proposed[k])).map((k) => ({ key: k, from: p.previous[k], to: p.proposed[k] }));
    return p;
  }
}
