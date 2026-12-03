import { addMonths, depreciation, monthsBetween, schedule } from './lifecycle';

describe('vehicle lifecycle calculations', () => {
  it('counts whole months and adds months at month ends', () => {
    expect(monthsBetween('2025-01-15', '2026-01-15')).toBe(12);
    expect(monthsBetween('2025-01-15', '2026-01-14')).toBe(11);
    expect(monthsBetween('2026-03-01', '2026-02-01')).toBe(-1);
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
  });

  it('straight line: even monthly charge, stops at the residual value', () => {
    const base = { method: 'straight_line' as const, cost: 12_000, residual: 2_000, lifeMonths: 60, from: '2024-01-01', disposedOn: null, disposalValue: null };
    expect(depreciation(base, '2025-01-01')).toMatchObject({ months_elapsed: 12, monthly: 166.667, accumulated: 2000, book_value: 10_000, fully_depreciated: false });
    expect(depreciation(base, '2031-06-01')).toMatchObject({ book_value: 2000, fully_depreciated: true });
    expect(depreciation(base, '2023-06-01')).toMatchObject({ months_elapsed: 0, book_value: 12_000 });
  });

  it('declining balance: faster early, never below residual', () => {
    const d = depreciation({ method: 'declining_balance', cost: 10_000, residual: 1_000, lifeMonths: 48, from: '2025-01-01', disposedOn: null, disposalValue: null }, '2026-01-01')!;
    expect(d.book_value).toBeCloseTo(10_000 * Math.pow(1 - 2 / 48, 12), 2);
    const sl = depreciation({ method: 'straight_line', cost: 10_000, residual: 1_000, lifeMonths: 48, from: '2025-01-01', disposedOn: null, disposalValue: null }, '2026-01-01')!;
    expect(d.book_value).toBeLessThan(sl.book_value);
    expect(depreciation({ method: 'declining_balance', cost: 10_000, residual: 1_000, lifeMonths: 48, from: '2020-01-01', disposedOn: null, disposalValue: null }, '2026-01-01')!.book_value).toBe(1000);
  });

  it('disposal freezes the book value and gives the gain or loss', () => {
    const d = depreciation({ method: 'straight_line', cost: 12_000, residual: 0, lifeMonths: 60, from: '2024-01-01', disposedOn: '2026-01-01', disposalValue: 8_000 }, '2026-12-01')!;
    expect(d.months_elapsed).toBe(24);
    expect(d.book_value).toBe(7200);
    expect(d.gain_loss).toBe(800);
  });

  it('needs cost, start and life', () => {
    expect(depreciation({ method: 'straight_line', cost: null, residual: 0, lifeMonths: 60, from: '2024-01-01', disposedOn: null, disposalValue: null }, '2026-01-01')).toBeNull();
    expect(depreciation({ method: 'straight_line', cost: 1, residual: 0, lifeMonths: null, from: '2024-01-01', disposedOn: null, disposalValue: null }, '2026-01-01')).toBeNull();
    expect(depreciation({ method: 'none', cost: 5000, residual: 0, lifeMonths: null, from: '2024-01-01', disposedOn: null, disposalValue: null }, '2026-01-01')!.book_value).toBe(5000);
  });

  it('installment schedule: paid, overdue, due, totals', () => {
    const s = schedule({ installments: 4, periodic_amount: 250, period: 'monthly', first_due_on: '2026-10-05', starts_on: '2026-10-01' },
      [{ installment_no: 1, paid_on: '2026-10-05', amount: 250 }], '2026-12-03')!;
    expect(s.rows.map((r) => [r.due_on, r.status])).toEqual([['2026-10-05', 'paid'], ['2026-11-05', 'overdue'], ['2026-12-05', 'due'], ['2027-01-05', 'due']]);
    expect(s).toMatchObject({ total: 1000, paid_count: 1, paid_amount: 250, remaining_amount: 750, overdue_count: 1 });
    expect(s.next_due?.no).toBe(2);
    expect(schedule({ installments: 1, periodic_amount: 300, period: 'once', first_due_on: null, starts_on: '2027-01-01' }, [], '2026-12-03')!.rows).toHaveLength(1);
    expect(schedule({ installments: null, periodic_amount: null, period: null, first_due_on: null, starts_on: '2027-01-01' }, [], '2026-12-03')).toBeNull();
  });
});
