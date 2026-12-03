/**
 * Sector packs a company can turn on. The core (tasks, fleet, customers, billing) is always on.
 * stage: launch = verified end to end and approved for paying customers (sectors 1, 14, 20, 21, 29);
 * pilot = works and is tested in the API, not yet verified with a customer; restricted = needs safety
 * procedures approved by a specialist before real operation (children, fuel, field H2S, lifting).
 */
export const PACKS = [
  { code: 'delivery', sector: 1, label: 'توصيل الطلبات والمندوبين', stage: 'launch' },
  { code: 'freight', sector: 2, label: 'الشحن والنقل البري', stage: 'pilot' },
  { code: 'coldchain', sector: 3, label: 'التوزيع الغذائي والتبريد', stage: 'pilot' },
  { code: 'courier', sector: 4, label: 'البريد والشحن السريع', stage: 'pilot' },
  { code: 'moving', sector: 5, label: 'نقل الأثاث', stage: 'pilot' },
  { code: 'containers', sector: 6, label: 'الحاويات والموانئ', stage: 'pilot' },
  { code: 'tankers', sector: 7, label: 'صهاريج المياه والديزل والوقود', stage: 'restricted' },
  { code: 'warehouse', sector: 8, label: 'المستودعات والتخزين', stage: 'pilot' },
  { code: 'ecommerce', sector: 9, label: 'شحن التجارة الإلكترونية', stage: 'pilot' },
  { code: 'school', sector: 10, label: 'النقل المدرسي', stage: 'restricted' },
  { code: 'shuttle', sector: 11, label: 'نقل الموظفين', stage: 'pilot' },
  { code: 'taxi', sector: 12, label: 'التاكسي والليموزين', stage: 'pilot' },
  { code: 'tour', sector: 13, label: 'الحافلات السياحية والتأجير', stage: 'pilot' },
  { code: 'staffing', sector: 14, label: 'توفير السائقين والمندوبين', stage: 'launch' },
  { code: 'equipment', sector: 16, label: 'تأجير المعدات الثقيلة', stage: 'pilot' },
  { code: 'rental', sector: 17, label: 'تأجير السيارات', stage: 'pilot' },
  { code: 'oilgas', sector: 18, label: 'خدمات النفط والغاز', stage: 'restricted' },
  { code: 'cranes', sector: 19, label: 'الرافعات ورفعات المعدات', stage: 'restricted' },
  { code: 'concrete', sector: 20, label: 'الخرسانة الجاهزة', stage: 'launch' },
  { code: 'internal', sector: 21, label: 'أسطول الشركة الداخلي', stage: 'launch' },
  { code: 'service', sector: 22, label: 'الصيانة الفنية', stage: 'pilot' },
  { code: 'waste', sector: 23, label: 'جمع النفايات والتنظيف', stage: 'pilot' },
  { code: 'utilities', sector: 24, label: 'المرافق: الكهرباء والماء والاتصالات', stage: 'pilot' },
  { code: 'security', sector: 25, label: 'الحراسة والدوريات', stage: 'pilot' },
  { code: 'pest', sector: 26, label: 'مكافحة الحشرات والقوارض', stage: 'pilot' },
  { code: 'landscape', sector: 27, label: 'تنسيق الحدائق وصيانتها', stage: 'pilot' },
  { code: 'distribution', sector: 29, label: 'التوزيع للمصانع والمطاعم والتجزئة', stage: 'launch' },
] as const;
export type PackStage = 'launch' | 'pilot' | 'restricted';
export type PackCode = (typeof PACKS)[number]['code'];
export const PACK_CODES: readonly string[] = PACKS.map((p) => p.code);
/** What a new company gets when it does not pick: the commercially ready packs only. */
export const LAUNCH_PACKS: readonly string[] = PACKS.filter((p) => p.stage === 'launch').map((p) => p.code);

/** "delivery@1" → "delivery" when it is a known pack; generic task types return null (always allowed). */
export function packOf(sectorPack: string): string | null {
  const code = sectorPack.split('@')[0];
  return PACK_CODES.includes(code) ? code : null;
}

/** Validates a list from a client: known codes, no duplicates. Returns null when invalid. */
export function parsePacks(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || !PACK_CODES.includes(x))) return null;
  return PACK_CODES.filter((c) => v.includes(c));
}
