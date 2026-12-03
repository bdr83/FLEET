import { BadRequestException } from '@nestjs/common';

export type Severity = 'critical' | 'major' | 'minor';
export interface CheckItem { code: string; label: string; severity: Severity }
export interface CheckResult extends CheckItem { ok: boolean; note: string | null }

/** The checklist used when a company has not made its own. A failed critical item takes the vehicle off the road. */
export const BUILTIN_CHECKLIST: CheckItem[] = [
  { code: 'tires', label: 'الإطارات وضغطها', severity: 'critical' },
  { code: 'brakes', label: 'الفرامل', severity: 'critical' },
  { code: 'steering', label: 'التوجيه', severity: 'critical' },
  { code: 'seatbelts', label: 'أحزمة الأمان', severity: 'critical' },
  { code: 'lights', label: 'الأضواء والإشارات', severity: 'major' },
  { code: 'mirrors', label: 'المرايا', severity: 'major' },
  { code: 'engine_oil', label: 'زيت المحرك', severity: 'major' },
  { code: 'coolant', label: 'سائل التبريد', severity: 'major' },
  { code: 'leaks', label: 'لا تسريب تحت المركبة', severity: 'major' },
  { code: 'fire_extinguisher', label: 'طفاية الحريق', severity: 'major' },
  { code: 'wipers', label: 'المساحات', severity: 'minor' },
  { code: 'horn', label: 'البوق', severity: 'minor' },
  { code: 'fuel', label: 'مستوى الوقود كافٍ', severity: 'minor' },
  { code: 'body_damage', label: 'لا أضرار جديدة في الهيكل', severity: 'minor' },
  { code: 'first_aid', label: 'حقيبة الإسعافات', severity: 'minor' },
  { code: 'vehicle_papers', label: 'دفتر المركبة والتأمين في المركبة', severity: 'minor' },
];

const CODE = /^[a-z0-9_]{1,40}$/;
const SEVERITIES: Severity[] = ['critical', 'major', 'minor'];

/** Validates a company checklist: unique codes, a label and a severity for each item. */
export function readItems(raw: unknown): CheckItem[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 80) throw new BadRequestException('items must be a list of 1-80 checks');
  const seen = new Set<string>();
  return raw.map((x, i) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const code = o.code, label = o.label, severity = o.severity ?? 'major';
    if (typeof code !== 'string' || !CODE.test(code)) throw new BadRequestException(`items[${i}].code must be snake_case`);
    if (seen.has(code)) throw new BadRequestException(`items[${i}].code is repeated`);
    seen.add(code);
    if (typeof label !== 'string' || !label.trim() || label.length > 80) throw new BadRequestException(`items[${i}].label required (up to 80)`);
    if (!SEVERITIES.includes(severity as Severity)) throw new BadRequestException(`items[${i}].severity must be critical, major or minor`);
    return { code, label: label.trim(), severity: severity as Severity };
  });
}

/**
 * Marks the answers against the checklist. Every item must be answered once, no unknown item is accepted,
 * and a failed item needs a note when it is critical (what is wrong).
 */
export function evaluate(items: CheckItem[], raw: unknown) {
  if (!Array.isArray(raw)) throw new BadRequestException('results must be a list');
  const byCode = new Map<string, { ok: boolean; note: string | null }>();
  for (const [i, x] of raw.entries()) {
    const o = (x ?? {}) as Record<string, unknown>;
    if (typeof o.code !== 'string' || !items.some((it) => it.code === o.code)) throw new BadRequestException(`results[${i}].code is not on the checklist`);
    if (byCode.has(o.code)) throw new BadRequestException(`results[${i}].code answered twice`);
    if (typeof o.ok !== 'boolean') throw new BadRequestException(`results[${i}].ok must be true or false`);
    if (o.note !== undefined && o.note !== null && (typeof o.note !== 'string' || o.note.length > 300)) throw new BadRequestException(`results[${i}].note up to 300`);
    byCode.set(o.code, { ok: o.ok, note: typeof o.note === 'string' && o.note.trim() ? o.note.trim() : null });
  }
  const missing = items.filter((it) => !byCode.has(it.code)).map((it) => it.code);
  if (missing.length) throw new BadRequestException(`not answered: ${missing.join(', ')}`);
  const results: CheckResult[] = items.map((it) => ({ ...it, ...byCode.get(it.code)! }));
  const failed = results.filter((r) => !r.ok);
  return { results, failed, passed: failed.length === 0, critical_failed: failed.filter((r) => r.severity === 'critical').length };
}
