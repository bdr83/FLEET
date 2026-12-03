/** Pure calculations for the vehicle's financial profile: depreciation and installment schedules. Amounts in 3 decimals (fils). */

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Whole months from a to b (YYYY-MM-DD), counting a month only once its day is reached. Negative when b is before a. */
export function monthsBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  let m = (by - ay) * 12 + (bm - am);
  if (bd < ad) m -= 1;
  return m;
}

/** a + n months, keeping the day where the month has it (31 Jan + 1 = 28/29 Feb). */
export function addMonths(a: string, n: number): string {
  const [y, m, d] = a.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

export interface DepreciationInput {
  method: 'none' | 'straight_line' | 'declining_balance';
  cost: number | null;
  residual: number;
  lifeMonths: number | null;
  from: string | null;       // in service (or acquired) date
  disposedOn: string | null;
  disposalValue: number | null;
}

export interface Depreciation {
  method: string;
  months_elapsed: number;
  monthly: number | null;           // straight line only
  accumulated: number;
  book_value: number;
  fully_depreciated: boolean;
  gain_loss: number | null;         // on disposal: disposal value minus book value at that date
}

/**
 * Book value at `asOf` (or at disposal, when disposed earlier).
 * straight_line: (cost - residual) spread evenly over the life.
 * declining_balance: double-declining at 2/life per year applied monthly, never below the residual value.
 * Returns null when the inputs are not enough (no cost, life or start date).
 */
export function depreciation(i: DepreciationInput, asOf: string): Depreciation | null {
  if (i.cost === null || i.from === null) return null;
  if (i.method !== 'none' && !i.lifeMonths) return null;
  const until = i.disposedOn && i.disposedOn < asOf ? i.disposedOn : asOf;
  const elapsed = Math.max(0, monthsBetween(i.from, until));
  let book: number, monthly: number | null = null;
  if (i.method === 'none') book = i.cost;
  else if (i.method === 'straight_line') {
    monthly = (i.cost - i.residual) / i.lifeMonths!;
    book = i.cost - monthly * Math.min(elapsed, i.lifeMonths!);
  } else {
    const rate = 2 / i.lifeMonths!;
    book = elapsed >= i.lifeMonths! ? i.residual : Math.max(i.residual, i.cost * Math.pow(1 - rate, elapsed));
  }
  book = r3(Math.max(book, i.method === 'none' ? 0 : i.residual));
  return {
    method: i.method,
    months_elapsed: elapsed,
    monthly: monthly === null ? null : r3(monthly),
    accumulated: r3(i.cost - book),
    book_value: book,
    fully_depreciated: i.method !== 'none' && elapsed >= i.lifeMonths!,
    gain_loss: i.disposedOn && i.disposalValue !== null ? r3(i.disposalValue - book) : null,
  };
}

const STEP: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12, once: 0 };

export interface Installment { no: number; due_on: string; amount: number; status: 'paid' | 'overdue' | 'due'; paid_on: string | null; paid_amount: number | null }

/** The schedule of a contract with installments, marked against the payments recorded so far. */
export function schedule(
  c: { installments: number | null; periodic_amount: number | null; period: string | null; first_due_on: string | null; starts_on: string },
  paid: { installment_no: number; paid_on: string; amount: number }[],
  today: string,
) {
  if (!c.installments || c.periodic_amount === null || !c.period) return null;
  const byNo = new Map(paid.map((p) => [p.installment_no, p]));
  const first = c.first_due_on ?? c.starts_on;
  const n = c.period === 'once' ? 1 : c.installments;
  const rows: Installment[] = [];
  for (let k = 1; k <= n; k++) {
    const due = addMonths(first, (k - 1) * STEP[c.period]);
    const p = byNo.get(k);
    rows.push({ no: k, due_on: due, amount: c.periodic_amount, status: p ? 'paid' : due < today ? 'overdue' : 'due', paid_on: p?.paid_on ?? null, paid_amount: p ? p.amount : null });
  }
  const paidRows = rows.filter((x) => x.status === 'paid');
  const open = rows.filter((x) => x.status !== 'paid');
  return {
    rows,
    total: r3(c.periodic_amount * n),
    paid_count: paidRows.length,
    paid_amount: r3(paidRows.reduce((s, x) => s + (x.paid_amount ?? 0), 0)),
    remaining_amount: r3(open.reduce((s, x) => s + x.amount, 0)),
    overdue_count: open.filter((x) => x.status === 'overdue').length,
    next_due: open[0] ?? null,
  };
}
