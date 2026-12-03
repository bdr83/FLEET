import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AuthContext, AuthGuard, Perm } from '../auth/auth.guard';
import { Auth } from '../auth/auth.decorator';
import { DbService } from '../db/db.service';
import { audit } from '../common/audit';
import { v } from '../common/validate';
import { ACCOUNTS, balance, postJournal } from './ledger';
import { recordPayment } from './payments.controller';

const fils = (s: string | number) => Math.round(Number(s) * 1000);
const amt = (f: number) => (f / 1000).toFixed(3);

export const SETTLEMENT_COLS = `s.id, s.number, s.customer_id, cu.name AS customer_name, s.period_from::text, s.period_to::text, s.currency,
  s.cod_total::text, s.offset_total::text, s.net::text, s.status, s.payout_reference, s.paid_on::text, s.notes, s.void_reason,
  s.created_at, s.confirmed_at, s.paid_at,
  (SELECT count(*) FROM billing.merchant_settlement_line l WHERE l.settlement_id = s.id AND l.active)::int AS line_count`;
const FROM = 'billing.merchant_settlement s JOIN crm.customer cu ON cu.id = s.customer_id';

interface Plan {
  customer: { legal_entity_id: string; currency: string; timezone: string };
  lines: { cod_collection_id: string; task_id: string; ref: string | null; amount: number; collected_at: string }[];
  offsets: { invoice_id: string; number: string; due: number; amount: number }[];
  cod_total: number; offset_total: number; owed_now: number;
}

/**
 * Works out a statement for one merchant: COD collected up to period_to (in the legal entity's local date) that is not yet
 * on another statement, and, when asked, the open invoices to offset (oldest first, never more than the COD total).
 */
async function planFor(c: PoolClient, customerId: string, periodFrom: string | null, periodTo: string, offset: boolean): Promise<Plan> {
  const customer = (await c.query(
    `SELECT cu.legal_entity_id, le.currency, le.timezone FROM crm.customer cu JOIN org.legal_entity le ON le.id = cu.legal_entity_id WHERE cu.id = $1 FOR UPDATE OF cu`,
    [customerId])).rows[0];
  if (!customer) throw new BadRequestException('unknown customer_id');
  const lines = (await c.query(
    `SELECT cc.id AS cod_collection_id, cc.task_id, t.ref, cc.amount::text, cc.collected_at FROM billing.cod_collection cc JOIN ops.task t ON t.id = cc.task_id
      WHERE cc.customer_id = $1 AND (cc.collected_at AT TIME ZONE $2)::date <= $3::date
        AND ($4::date IS NULL OR (cc.collected_at AT TIME ZONE $2)::date >= $4::date)
        AND NOT EXISTS (SELECT 1 FROM billing.merchant_settlement_line l WHERE l.cod_collection_id = cc.id AND l.active)
      ORDER BY cc.collected_at`, [customerId, customer.timezone, periodTo, periodFrom])).rows
    .map((r) => ({ ...r, amount: fils(r.amount) }));
  const codTotal = lines.reduce((s, l) => s + l.amount, 0);
  const owedNow = -(await balance(c, ACCOUNTS.COD_PAYABLE, { customerId }));
  const offsets: Plan['offsets'] = [];
  if (offset) {
    // never offset more than the COD on this statement, nor more than the COD money actually held for the merchant
    let left = Math.min(codTotal, owedNow);
    const open = (await c.query(
      `SELECT id, number, (total - paid_amount)::text AS due FROM billing.invoice
        WHERE customer_id = $1 AND status IN ('issued','partially_paid') ORDER BY due_date, issue_date, number`, [customerId])).rows;
    for (const r of open) {
      if (left <= 0) break;
      const due = fils(r.due);
      const take = Math.min(left, due);
      if (take > 0) { offsets.push({ invoice_id: r.id, number: r.number, due, amount: take }); left -= take; }
    }
  }
  return { customer, lines, offsets, cod_total: codTotal, offset_total: offsets.reduce((s, o) => s + o.amount, 0), owed_now: owedNow };
}

const view = (p: Plan) => ({
  currency: p.customer.currency,
  cod_total: amt(p.cod_total), offset_total: amt(p.offset_total), net: amt(p.cod_total - p.offset_total), owed_now: amt(p.owed_now),
  lines: p.lines.map((l) => ({ cod_collection_id: l.cod_collection_id, task_id: l.task_id, ref: l.ref, amount: amt(l.amount), collected_at: l.collected_at })),
  offsets: p.offsets.map((o) => ({ invoice_id: o.invoice_id, number: o.number, due: amt(o.due), amount: amt(o.amount) })),
});

/** Loads one statement with its lines and offsets. Used by staff and (for confirmed statements) by the merchant portal. */
export async function loadSettlement(c: PoolClient, id: string, customerId?: string) {
  const s = (await c.query(
    `SELECT ${SETTLEMENT_COLS} FROM ${FROM} WHERE s.id = $1 AND ($2::uuid IS NULL OR (s.customer_id = $2 AND s.status IN ('confirmed','paid')))`,
    [id, customerId ?? null])).rows[0];
  if (!s) throw new NotFoundException();
  s.lines = (await c.query(
    `SELECT l.cod_collection_id, l.task_id, t.ref, l.amount::text, cc.collected_at FROM billing.merchant_settlement_line l
       JOIN ops.task t ON t.id = l.task_id JOIN billing.cod_collection cc ON cc.id = l.cod_collection_id
      WHERE l.settlement_id = $1 AND (l.active OR $2) ORDER BY cc.collected_at`, [id, s.status === 'void'])).rows;
  s.offsets = (await c.query(
    `SELECT o.invoice_id, i.number, o.amount::text FROM billing.merchant_settlement_offset o JOIN billing.invoice i ON i.id = o.invoice_id
      WHERE o.settlement_id = $1 ORDER BY i.number`, [id])).rows;
  return s;
}

/**
 * Sector 1 (delivery): settling COD money with merchants. A statement lists the COD collected for a merchant in a period,
 * offsets their open invoices (delivery fees are billed on invoices, so they are never charged twice), and records the
 * transfer of the net amount from the company's bank. The platform never holds the money.
 */
@Controller('v1/merchant-settlements')
@UseGuards(AuthGuard)
export class SettlementsController {
  constructor(private readonly db: DbService) {}

  private input(q: Record<string, unknown>) {
    const customerId = v.uuid(q?.customer_id, 'customer_id', { required: true })!;
    const periodTo = v.date(q?.period_to, 'period_to');
    if (!periodTo) throw new BadRequestException('period_to required');
    const periodFrom = v.date(q?.period_from, 'period_from');
    if (periodFrom && periodFrom > periodTo) throw new BadRequestException('period_from after period_to');
    const raw = q?.offset_invoices;
    const offset = raw === undefined || raw === true || raw === 'true' || raw === '1';
    if (!offset && raw !== false && raw !== 'false' && raw !== '0') throw new BadRequestException('offset_invoices must be true or false');
    return { customerId, periodTo, periodFrom, offset };
  }

  /** What a statement would hold right now, without saving anything. */
  @Get('preview')
  @Perm('billing:read')
  preview(@Auth() a: AuthContext, @Query() q: Record<string, string>) {
    const i = this.input(q);
    return this.db.withTenant(a, async (c) => view(await planFor(c, i.customerId, i.periodFrom, i.periodTo, i.offset)));
  }

  @Get()
  @Perm('billing:read')
  list(@Auth() a: AuthContext, @Query('customer_id') customer?: string, @Query('status') status?: string) {
    const cid = v.uuid(customer, 'customer_id');
    const st = v.oneOf(status, 'status', ['draft', 'confirmed', 'paid', 'void'] as const);
    return this.db.withTenant(a, async (c) => ({
      data: (await c.query(
        `SELECT ${SETTLEMENT_COLS} FROM ${FROM} WHERE ($1::uuid IS NULL OR s.customer_id = $1) AND ($2::text IS NULL OR s.status = $2)
          ORDER BY s.created_at DESC LIMIT 200`, [cid, st])).rows,
    }));
  }

  @Get(':id')
  @Perm('billing:read')
  one(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.db.withTenant(a, (c) => loadSettlement(c, id));
  }

  /** Saves a draft. Its COD collections are reserved until it is voided. One draft per merchant at a time. */
  @Post()
  @Perm('billing:write')
  create(@Auth() a: AuthContext, @Body() b: Record<string, unknown>) {
    const i = this.input(b);
    const notes = v.str(b?.notes, 'notes', { max: 1000 });
    return this.db.withTenant(a, async (c) => {
      const p = await planFor(c, i.customerId, i.periodFrom, i.periodTo, i.offset);
      if (!p.lines.length) throw new ConflictException('no unsettled COD collections in this period');
      const draft = (await c.query(`SELECT id FROM billing.merchant_settlement WHERE customer_id = $1 AND status = 'draft'`, [i.customerId])).rows[0];
      if (draft) throw new ConflictException(`this merchant already has a draft statement (${draft.id})`);
      const id = randomUUID();
      await c.query(
        `INSERT INTO billing.merchant_settlement (id, tenant_id, legal_entity_id, customer_id, period_from, period_to, currency, cod_total, offset_total, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [id, a.tenantId, p.customer.legal_entity_id, i.customerId, i.periodFrom, i.periodTo, p.customer.currency, amt(p.cod_total), amt(p.offset_total), notes, a.userId]);
      for (const l of p.lines) {
        await c.query('INSERT INTO billing.merchant_settlement_line (id, tenant_id, settlement_id, cod_collection_id, task_id, amount) VALUES ($1,$2,$3,$4,$5,$6)',
          [randomUUID(), a.tenantId, id, l.cod_collection_id, l.task_id, amt(l.amount)]);
      }
      for (const o of p.offsets) {
        await c.query('INSERT INTO billing.merchant_settlement_offset (tenant_id, settlement_id, invoice_id, amount) VALUES ($1,$2,$3,$4)',
          [a.tenantId, id, o.invoice_id, amt(o.amount)]);
      }
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'settlement.drafted', targetType: 'merchant_settlement', targetId: id,
        after: { customer_id: i.customerId, cod_total: amt(p.cod_total), offset_total: amt(p.offset_total), lines: p.lines.length } });
      return loadSettlement(c, id);
    });
  }

  /**
   * Confirms a draft: gives it a number, and posts the invoice offsets as one cod_offset payment.
   * Offsets are checked again against what each invoice still owes; an invoice paid meanwhile is offset less or not at all.
   */
  @Post(':id/confirm')
  @HttpCode(200)
  @Perm('billing:write')
  confirm(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.db.withTenant(a, async (c) => {
      const s = (await c.query(
        `SELECT s.status, s.customer_id, s.legal_entity_id, s.cod_total::text, le.timezone FROM billing.merchant_settlement s
           JOIN org.legal_entity le ON le.id = s.legal_entity_id WHERE s.id = $1 FOR UPDATE OF s`, [id])).rows[0];
      if (!s) throw new NotFoundException();
      if (s.status !== 'draft') throw new ConflictException(`settlement is ${s.status}`);
      const planned = (await c.query(
        `SELECT o.invoice_id, o.amount::text, (i.total - i.paid_amount)::text AS due, i.status FROM billing.merchant_settlement_offset o
           JOIN billing.invoice i ON i.id = o.invoice_id WHERE o.settlement_id = $1 ORDER BY i.due_date, i.issue_date, i.number FOR UPDATE OF i`, [id])).rows;
      const owed = -(await balance(c, ACCOUNTS.COD_PAYABLE, { customerId: s.customer_id }));
      let left = Math.min(fils(s.cod_total), owed);
      const alloc: { invoice_id: string; amount: number }[] = [];
      for (const o of planned) {
        const take = ['issued', 'partially_paid'].includes(o.status) ? Math.min(fils(o.amount), fils(o.due), Math.max(left, 0)) : 0;
        if (take > 0) { alloc.push({ invoice_id: o.invoice_id, amount: take }); left -= take; }
        if (take !== fils(o.amount)) {
          if (take > 0) await c.query('UPDATE billing.merchant_settlement_offset SET amount = $3 WHERE settlement_id = $1 AND invoice_id = $2', [id, o.invoice_id, amt(take)]);
          else await c.query('DELETE FROM billing.merchant_settlement_offset WHERE settlement_id = $1 AND invoice_id = $2', [id, o.invoice_id]);
        }
      }
      const offsetTotal = alloc.reduce((t, x) => t + x.amount, 0);
      const day = (await c.query('SELECT (now() AT TIME ZONE $1)::date::text AS d', [s.timezone])).rows[0].d as string;
      const year = Number(day.slice(0, 4));
      await c.query(`INSERT INTO billing.number_sequence (tenant_id, legal_entity_id, kind, year) VALUES ($1,$2,'merchant_settlement',$3) ON CONFLICT DO NOTHING`,
        [a.tenantId, s.legal_entity_id, year]);
      const seq = (await c.query(
        `UPDATE billing.number_sequence SET last = last + 1 WHERE legal_entity_id = $1 AND kind = 'merchant_settlement' AND year = $2 RETURNING last`,
        [s.legal_entity_id, year])).rows[0].last;
      const number = `MS-${year}-${String(seq).padStart(5, '0')}`;
      let paymentId: string | null = null;
      if (offsetTotal > 0) {
        const pay = await recordPayment(c, a, { customerId: s.customer_id, amount: offsetTotal, method: 'cod_offset', receivedOn: day, reference: number, notes: null, alloc });
        paymentId = pay.id;
      }
      await c.query(
        `UPDATE billing.merchant_settlement SET status = 'confirmed', number = $2, offset_total = $3, offset_payment_id = $4, confirmed_by = $5, confirmed_at = now() WHERE id = $1`,
        [id, number, amt(offsetTotal), paymentId, a.userId]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'settlement.confirmed', targetType: 'merchant_settlement', targetId: id,
        after: { number, offset_total: amt(offsetTotal), payment_id: paymentId } });
      return loadSettlement(c, id);
    });
  }

  /** Records the bank transfer of the net amount to the merchant (debit COD payable, credit bank). */
  @Post(':id/pay')
  @HttpCode(200)
  @Perm('billing:write')
  pay(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    const reference = v.str(b?.reference, 'reference', { max: 100, required: true })!;
    const paidOn = v.date(b?.paid_on, 'paid_on');
    return this.db.withTenant(a, async (c) => {
      const s = (await c.query(
        `SELECT s.status, s.customer_id, s.legal_entity_id, s.currency, s.net::text, s.number, le.timezone FROM billing.merchant_settlement s
           JOIN org.legal_entity le ON le.id = s.legal_entity_id WHERE s.id = $1 FOR UPDATE OF s`, [id])).rows[0];
      if (!s) throw new NotFoundException();
      if (s.status !== 'confirmed') throw new ConflictException(s.status === 'draft' ? 'confirm the settlement first' : `settlement is ${s.status}`);
      const net = fils(s.net);
      const owed = -(await balance(c, ACCOUNTS.COD_PAYABLE, { customerId: s.customer_id }));
      if (net > owed) throw new ConflictException(`only ${amt(owed)} of COD money is held for this merchant (paid out elsewhere?)`);
      if (net > 0) {
        await postJournal(c, {
          tenantId: a.tenantId, legalEntityId: s.legal_entity_id, currency: s.currency, sourceType: 'merchant_settlement', sourceId: id, memo: `${s.number} ${reference}`,
          lines: [{ account: ACCOUNTS.COD_PAYABLE, amount: amt(net), customer_id: s.customer_id }, { account: ACCOUNTS.BANK, amount: -net / 1000 }],
        });
      }
      const day = paidOn ?? (await c.query('SELECT (now() AT TIME ZONE $1)::date::text AS d', [s.timezone])).rows[0].d;
      await c.query(`UPDATE billing.merchant_settlement SET status = 'paid', payout_reference = $2, paid_on = $3, paid_by = $4, paid_at = now() WHERE id = $1`,
        [id, reference, day, a.userId]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'settlement.paid', targetType: 'merchant_settlement', targetId: id, after: { net: amt(net), reference } });
      return loadSettlement(c, id);
    });
  }

  /** Voids a draft and frees its COD collections. A confirmed statement has posted entries and cannot be voided here. */
  @Post(':id/void')
  @HttpCode(200)
  @Perm('billing:write')
  void(@Auth() a: AuthContext, @Param('id', ParseUUIDPipe) id: string, @Body() b: Record<string, unknown>) {
    const reason = v.str(b?.reason, 'reason', { max: 300, required: true })!;
    return this.db.withTenant(a, async (c) => {
      const s = (await c.query('SELECT status FROM billing.merchant_settlement WHERE id = $1 FOR UPDATE', [id])).rows[0];
      if (!s) throw new NotFoundException();
      if (s.status !== 'draft') throw new ConflictException(`only a draft can be voided (settlement is ${s.status})`);
      await c.query('UPDATE billing.merchant_settlement_line SET active = false WHERE settlement_id = $1', [id]);
      await c.query(`UPDATE billing.merchant_settlement SET status = 'void', void_reason = $2 WHERE id = $1`, [id, reason]);
      await audit(c, { tenantId: a.tenantId, actorId: a.userId, action: 'settlement.voided', targetType: 'merchant_settlement', targetId: id, after: { reason } });
      return loadSettlement(c, id);
    });
  }
}
