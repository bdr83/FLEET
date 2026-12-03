import { BUILTIN_CHECKLIST, evaluate, readItems } from './inspection';

const items = [
  { code: 'brakes', label: 'الفرامل', severity: 'critical' as const },
  { code: 'lights', label: 'الأضواء', severity: 'major' as const },
  { code: 'horn', label: 'البوق', severity: 'minor' as const },
];

describe('inspection checklist', () => {
  it('the built-in checklist has unique codes and critical safety items', () => {
    expect(new Set(BUILTIN_CHECKLIST.map((i) => i.code)).size).toBe(BUILTIN_CHECKLIST.length);
    expect(BUILTIN_CHECKLIST.filter((i) => i.severity === 'critical').map((i) => i.code)).toEqual(expect.arrayContaining(['brakes', 'tires', 'steering']));
    expect(() => readItems(BUILTIN_CHECKLIST)).not.toThrow();
  });

  it('all good passes', () => {
    const r = evaluate(items, items.map((i) => ({ code: i.code, ok: true })));
    expect(r).toMatchObject({ passed: true, critical_failed: 0 });
    expect(r.failed).toHaveLength(0);
  });

  it('counts failures by severity and keeps the note', () => {
    const r = evaluate(items, [{ code: 'brakes', ok: false, note: ' صرير ' }, { code: 'lights', ok: false }, { code: 'horn', ok: true }]);
    expect(r).toMatchObject({ passed: false, critical_failed: 1 });
    expect(r.failed.map((f) => f.code)).toEqual(['brakes', 'lights']);
    expect(r.results[0]).toMatchObject({ code: 'brakes', label: 'الفرامل', severity: 'critical', ok: false, note: 'صرير' });
  });

  it('refuses missing, unknown, repeated or malformed answers', () => {
    expect(() => evaluate(items, [{ code: 'brakes', ok: true }])).toThrow(/not answered: lights, horn/);
    expect(() => evaluate(items, [...items.map((i) => ({ code: i.code, ok: true })), { code: 'wings', ok: true }])).toThrow(/not on the checklist/);
    expect(() => evaluate(items, [{ code: 'brakes', ok: true }, { code: 'brakes', ok: false }])).toThrow(/twice/);
    expect(() => evaluate(items, [{ code: 'brakes', ok: 'yes' }])).toThrow(/true or false/);
    expect(() => evaluate(items, 'all ok')).toThrow(/list/);
  });

  it('validates a company checklist', () => {
    expect(readItems([{ code: 'tachograph', label: 'جهاز التاكوغراف' }])[0].severity).toBe('major');
    expect(() => readItems([])).toThrow();
    expect(() => readItems([{ code: 'Bad Code', label: 'x' }])).toThrow(/snake_case/);
    expect(() => readItems([{ code: 'a', label: 'x' }, { code: 'a', label: 'y' }])).toThrow(/repeated/);
    expect(() => readItems([{ code: 'a', label: 'x', severity: 'fatal' }])).toThrow(/severity/);
  });
});
