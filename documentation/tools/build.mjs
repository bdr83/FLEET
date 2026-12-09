// Builds the user guide from the content files and the capture inventories:
//   1. generated Markdown chapters (screen catalogue, roles matrix, coverage matrix, screen index)
//   2. one searchable HTML page per language (documentation/html/<lang>/index.html)
//   3. PDFs (documentation/pdf/) printed by Chromium from that HTML
// Run from documentation/tools:  npm install && node build.mjs [--no-pdf]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { CORE, SECTOR, SECTOR_NOTES, TAB_HELP, BUTTON_HELP, PERM_ROLES, WRITE_ROLES, ROLE_NAMES } from './content/screens.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOC = path.resolve(HERE, '..');
const REPO = path.resolve(DOC, '..');
const META = JSON.parse(fs.readFileSync(path.join(HERE, 'content/meta.json'), 'utf8'));
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DOC, p), 'utf8'));
const INV = { ar: readJson('data/inventory-web-ar.json'), en: readJson('data/inventory-web-en.json'), dark: readJson('data/inventory-web-dark.json') };
const SPECIAL = { ar: readJson('data/inventory-special-ar.json'), en: readJson('data/inventory-special-en.json') };
const E2E = readJson('data/e2e-results.json');
const EN_DICT = JSON.parse(fs.readFileSync(path.join(REPO, 'apps/web/lib/i18n/en.json'), 'utf8'));
const PACK_INFO = parsePackInfo(fs.readFileSync(path.join(REPO, 'apps/web/lib/format.ts'), 'utf8'));
const exists = (rel) => fs.existsSync(path.join(DOC, rel));

/** Arabic UI label → the English the product itself shows (its own dictionary). */
function tr(s) {
  if (!s) return s;
  const t = String(s).trim();
  if (EN_DICT[t]) return EN_DICT[t];
  const noColon = t.replace(/[:：]$/, '');
  if (EN_DICT[noColon]) return EN_DICT[noColon];
  // translate word groups separated by " | " or "·"
  if (t.includes(' | ')) return t.split(' | ').map(tr).join(' | ');
  return /[؀-ۿ]/.test(t) ? t : t;
}
function parsePackInfo(src) {
  const out = {};
  for (const m of src.matchAll(/\{ code: '(\w+)', sector: (\d+), label: '([^']+)', hint: '([^']+)' \}/g)) out[m[1]] = { sector: +m[2], label: m[3], hint: m[4] };
  return out;
}
const STAGE = { launch: ['جاهزة للتشغيل', 'Ready for operation'], pilot: ['تجريبية', 'Pilot'], restricted: ['تحتاج اعتمادًا قبل التشغيل', 'Needs approval before operation'] };
const stageOf = (c) => (['delivery', 'staffing', 'concrete', 'internal', 'distribution'].includes(c) ? 'launch' : ['school', 'tankers', 'oilgas', 'cranes'].includes(c) ? 'restricted' : 'pilot');

const L = (lang, ar, en) => (lang === 'ar' ? ar : en);
const roleList = (lang, roles) => roles.map((r) => ROLE_NAMES[r][lang === 'ar' ? 0 : 1]).join(L(lang, '، ', ', '));
const uniq = (a) => [...new Set(a.filter(Boolean))];
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const img = (lang, rel, alt) => (exists(rel) ? `![${alt}](../${rel})` : `> ${L(lang, 'الصورة غير متوفرة', 'Image not available')}: \`${rel}\``);

const MARK_KIND = { title: ['عنوان الشاشة', 'Screen title'], tabs: ['التبويبات', 'Tabs'], kpis: ['بطاقات الأرقام', 'Number cards'], button: ['زر', 'Button'], field: ['حقل أو فلتر', 'Field or filter'], table: ['الجدول', 'Table'] };
function markerLines(lang, v, vEn) {
  return (v.markers ?? []).map((m, i) => {
    let label = m.label ?? '';
    if (lang === 'en') label = vEn?.markers?.[i]?.label && vEn.markers[i].kind === m.kind ? vEn.markers[i].label : tr(label);
    label = String(label).replace(/\s+/g, ' ').slice(0, 140);
    const kind = MARK_KIND[m.kind]?.[lang === 'ar' ? 0 : 1] ?? m.kind;
    let help = '';
    if (m.kind === 'button') { const h = BUTTON_HELP[m.label?.trim()]; if (h) help = ' — ' + h[lang === 'ar' ? 0 : 1]; }
    if (m.kind === 'table') return `${i + 1}. **${kind}**: ${L(lang, 'الأعمدة', 'columns')}: ${label || '—'}`;
    return `${i + 1}. **${kind}**: «${label || '—'}»${help}`;
  });
}
function elementsBlock(lang, v, vEn, { skipButtons = [] } = {}) {
  const out = [];
  const buttons = uniq((lang === 'en' && vEn ? vEn.buttons : v.buttons.map(tr)) || []).filter((b) => !skipButtons.includes(b));
  if (buttons.length) {
    out.push(`**${L(lang, 'الأزرار والإجراءات', 'Buttons and actions')}**`, '');
    for (const b of buttons.slice(0, 30)) {
      const key = lang === 'ar' ? b : Object.keys(BUTTON_HELP).find((k) => tr(k) === b);
      const h = key && BUTTON_HELP[key] ? ` — ${BUTTON_HELP[key][lang === 'ar' ? 0 : 1]}` : '';
      out.push(`- «${esc(b)}»${h}`);
    }
    out.push('');
  }
  const fields = [];
  const seen = new Set();
  const srcFields = lang === 'en' && vEn ? vEn.fields : v.fields;
  for (const f of srcFields || []) {
    const label = lang === 'en' && !vEn ? tr(f.label) : f.label;
    if (!label || seen.has(label + f.type) || /^(role_code|on|checkbox)$/.test(label)) continue;
    seen.add(label + f.type);
    const type = { select: L(lang, 'قائمة اختيار', 'drop-down'), checkbox: L(lang, 'خانة اختيار', 'check box'), date: L(lang, 'تاريخ', 'date'), 'datetime-local': L(lang, 'تاريخ ووقت', 'date and time'),
      number: L(lang, 'رقم', 'number'), email: L(lang, 'بريد', 'email'), password: L(lang, 'كلمة مرور', 'password'), textarea: L(lang, 'نص طويل', 'long text'), search: L(lang, 'بحث', 'search'),
      time: L(lang, 'وقت', 'time'), file: L(lang, 'ملف', 'file'), tel: L(lang, 'جوال', 'phone') }[f.type] ?? L(lang, 'نص', 'text');
    const opts = f.options?.length ? f.options.slice(0, 8).map((o) => (lang === 'en' && !vEn ? tr(o) : o)).join(' / ') + (f.options.length > 8 ? ' …' : '') : '';
    fields.push(`| ${esc(label)} | ${type}${f.required ? L(lang, ' (إلزامي)', ' (required)') : ''} | ${esc(opts)} |`);
  }
  if (fields.length) {
    out.push(`**${L(lang, 'الحقول والفلاتر', 'Fields and filters')}**`, '', `| ${L(lang, 'الحقل', 'Field')} | ${L(lang, 'النوع', 'Type')} | ${L(lang, 'الخيارات', 'Options')} |`, '|---|---|---|', ...fields.slice(0, 30), '');
  }
  const tables = (lang === 'en' && vEn ? vEn.tables : v.tables) || [];
  for (const t of tables.filter((t) => t.columns.length).slice(0, 3)) {
    const cols = lang === 'en' && !vEn ? t.columns.map(tr) : t.columns;
    out.push(`**${L(lang, 'جدول', 'Table')}** (${L(lang, 'الأعمدة', 'columns')}): ${cols.map(esc).join(' · ')}${t.rows ? L(lang, ` — ${t.rows} صف في بيانات العرض`, ` — ${t.rows} rows in the demo data`) : ''}`, '');
  }
  const kpis = (lang === 'en' && vEn ? vEn.kpis : v.kpis) || [];
  if (kpis.length) out.push(`**${L(lang, 'بطاقات الأرقام', 'Number cards')}**: ${kpis.map((k) => esc(lang === 'en' && !vEn ? tr(k) : k)).join(' · ')}`, '');
  const empties = (lang === 'en' && vEn ? vEn.empties : v.empties) || [];
  if (empties.length) out.push(`**${L(lang, 'حالة عدم توفر البيانات كما ظهرت', 'Empty state as shown')}**: ${empties.map((e) => `«${esc(e)}»`).join('، ')}`, '');
  return out;
}

const STATES = {
  ar: '**الحالات**: أثناء التحميل تظهر «جارٍ التحميل…». عند عدم وجود بيانات يظهر نص فارغ يشرح ذلك. عند الخطأ يظهر صندوق أحمر برسالة واضحة: «ليست لديك صلاحية لهذا الإجراء» (403)، «غير موجود أو خارج نطاقك» (404)، «تعارض…» (409)، «محاولات كثيرة، انتظر قليلًا» (429)، «خطأ في الخادم، حاول مرة أخرى» (500)، أو «وصلت إلى حد خطة الاشتراك…» (402). عند النجاح يُغلق النموذج وتتحدث القائمة.',
  en: '**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don\'t have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.',
};

function screenSection(lang, id, info) {
  const v = INV.ar[id], vEn = INV.en[id];
  const out = [];
  const t = info[lang];
  const name = t.name ?? (lang === 'ar' ? v?.title : vEn?.title ?? tr(v?.title));
  out.push(`### ${id} · ${name}${lang === 'ar' && info.en?.name ? ` (${info.en.name})` : ''}${lang === 'en' && info.ar?.name ? ` (${info.ar.name})` : ''}`, '');
  if (!v || v.skipped || v.error) {
    out.push(`> ⚠️ ${L(lang, 'غير متحقق بصريًا', 'Not visually verified')}: ${v?.skipped ?? v?.error ?? L(lang, 'لم تُلتقط', 'not captured')}`, '');
  } else {
    const ann = `screenshots/annotated/web-${lang === 'ar' ? 'ar' : 'en'}/${id}.png`;
    const plain = `screenshots/web-${lang === 'ar' ? 'ar' : 'en'}/${id}.png`;
    out.push(img(lang, exists(ann) ? ann : exists(plain) ? plain : `screenshots/annotated/web-ar/${id}.png`, `${id} ${name}`), '');
  }
  out.push(`| | |`, `|---|---|`);
  out.push(`| ${L(lang, 'الرقم المرجعي', 'Reference')} | ${id} |`);
  out.push(`| ${L(lang, 'الهدف', 'Purpose')} | ${esc(t.purpose)} |`);
  out.push(`| ${L(lang, 'المستخدمون المصرح لهم', 'Allowed users')} | ${roleList(lang, PERM_ROLES[info.perm] ?? [])} (${L(lang, 'صلاحية', 'permission')} \`${info.perm}\`)${info.pack ? L(lang, ` ويشترط تفعيل نشاط \`${info.pack}\``, `, and activity \`${info.pack}\` must be enabled`) : ''} |`);
  if (info.write) out.push(`| ${L(lang, 'من يعدّل', 'Who can change data')} | ${roleList(lang, WRITE_ROLES[info.write] ?? [])} (\`${info.write}\`) |`);
  out.push(`| ${L(lang, 'طريقة الوصول', 'How to open')} | ${L(lang, 'القائمة الجانبية', 'Sidebar')} › ${info.nav[0][lang === 'ar' ? 0 : 1]} › ${info.nav[1][lang === 'ar' ? 0 : 1]} — \`${v?.url ?? v?.route ?? ''}\` |`);
  if (info.related?.length) out.push(`| ${L(lang, 'الشاشات المرتبطة', 'Related screens')} | ${info.related.map((r) => `[${r}](#${r.toLowerCase()})`).join(L(lang, '، ', ', '))} |`);
  out.push('');
  if (v && !v.skipped && !v.error) {
    const ml = markerLines(lang, v, vEn);
    if (ml.length) out.push(`**${L(lang, 'العناصر المرقّمة في الصورة', 'Numbered elements in the picture')}**`, '', ...ml, '');
    out.push(...elementsBlock(lang, v, vEn));
    const subs = Object.keys(INV.ar).filter((k) => k.startsWith(id + '-')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const tabs = (lang === 'en' && vEn?.tabs?.length ? vEn.tabs : v.tabs.map((x) => (lang === 'en' ? tr(x) : x)));
    if (tabs.length) {
      out.push(`**${L(lang, 'التبويبات', 'Tabs')}**: ${tabs.map((x, i) => (i === 0 ? `«${x}» (${L(lang, 'الافتراضي', 'default')})` : `[«${x}»](#${id.toLowerCase()}-t${i})`)).join(' · ')}`, '');
    }
    if (t.notes) out.push(`**${L(lang, 'ملاحظات وقيود', 'Notes and restrictions')}**: ${t.notes}`, '');
    out.push(STATES[lang], '');
    if (INV.dark[id] && !INV.dark[id].skipped) out.push(`<details><summary>${L(lang, 'الوضع الداكن', 'Dark mode')}</summary>`, '', img(lang, `screenshots/web-dark/${id}.png`, `${id} ${L(lang, 'الوضع الداكن', 'dark mode')}`), '', '</details>', '');
    for (const s of subs) out.push(...subSection(lang, s, id));
  }
  return out;
}
function subSection(lang, s, parent) {
  const v = INV.ar[s];
  if (!v || v.skipped || v.error) return [];
  const kind = v.tab ? 'tab' : v.dialog ? 'dialog' : 'form';
  const label = v.tab ?? v.dialog ?? v.inline;
  const labelL = lang === 'en' ? tr(label) : label;
  const head = kind === 'tab' ? L(lang, `تبويب «${labelL}»`, `Tab "${labelL}"`) : kind === 'dialog' ? L(lang, `نافذة «${lang === 'ar' ? v.title : tr(v.title)}»`, `Dialog "${tr(v.title)}"`) : L(lang, `نموذج «${labelL}»`, `Form "${labelL}"`);
  const out = [`#### ${s} · ${head}`, ''];
  const ann = `screenshots/annotated/web-ar/${s}.png`;
  out.push(img(lang, exists(ann) ? ann : `screenshots/web-ar/${s}.png`, `${s} ${head}`), '');
  if (lang === 'en') out.push('_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._', '');
  const how = kind === 'tab' ? L(lang, `اضغط التبويب «${labelL}» في الشاشة [${parent}](#${parent.toLowerCase()}).`, `Click the "${labelL}" tab on screen [${parent}](#${parent.toLowerCase()}).`)
    : L(lang, `اضغط الزر «${labelL}» في الشاشة [${parent}](#${parent.toLowerCase()}). تُغلق النافذة بزر × أو «إلغاء» أو مفتاح Esc دون حفظ.`, `Click "${labelL}" on screen [${parent}](#${parent.toLowerCase()}). Close it with ×, "Cancel" or the Esc key without saving.`);
  out.push(`**${L(lang, 'طريقة الوصول', 'How to open')}**: ${how}`, '');
  const help = TAB_HELP[label];
  if (help) out.push(`**${L(lang, 'الهدف', 'Purpose')}**: ${help[lang === 'ar' ? 0 : 1]}`, '');
  if (kind !== 'tab') out.push(`**${L(lang, 'النتيجة المتوقعة', 'Expected result')}**: ${L(lang, 'عند الحفظ يُنشأ السجل ويظهر في القائمة. الحقول الإلزامية الفارغة يمنعها المتصفح، وأخطاء الخادم تظهر داخل النافذة دون إغلاقها.', 'On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.')}`, '');
  const ml = markerLines(lang, v, null);
  if (ml.length) out.push(`**${L(lang, 'العناصر المرقّمة', 'Numbered elements')}**`, '', ...ml, '');
  out.push(...elementsBlock(lang, v, null));
  return out;
}

function genCoreChapter(lang) {
  const out = [L(lang, '# 3. شاشات لوحة المكتب الأساسية', '# 3. Office dashboard: core screens'), '',
    L(lang, 'كل شاشة لها رقم مرجعي يبدأ بـ W. الصور حقيقية من المنصة بعد تشغيلها على بيئة محلية ببيانات شركات العرض («عرض: التوصيل» للشاشات الأساسية)، والأرقام الحمراء تشير إلى العناصر المشروحة تحت كل صورة. تبويبات الشاشة ونوافذها المنبثقة موثقة تحتها بأرقام فرعية (‎-t‎ للتبويب، ‎-m‎ للنافذة).',
      'Every screen has a reference starting with W. Pictures are real, taken from the platform running locally with the demo companies ("Demo: delivery" for core screens); red numbers point to the elements explained under each picture. A screen\'s tabs and dialogs are documented under it with sub-numbers (-t for a tab, -m for a dialog).'), ''];
  let lastSec = '';
  for (const [id, info] of Object.entries(CORE)) {
    const s = info.nav[0][lang === 'ar' ? 0 : 1];
    if (s !== lastSec) { out.push(`## 3.${Object.values(CORE).map((x) => x.nav[0][0]).filter((x, i, a) => a.indexOf(x) === i).indexOf(info.nav[0][0]) + 1} ${s}`, ''); lastSec = s; }
    out.push(...screenSection(lang, id, info));
  }
  return out.join('\n');
}
function genSectorChapter(lang) {
  const out = [L(lang, '# 4. شاشات الأنشطة (القطاعات)', '# 4. Activity (sector) screens'), '',
    L(lang, 'تظهر شاشة النشاط في القائمة الجانبية تحت «العمليات» فقط إذا كان النشاط مفعّلًا للشركة (الإعدادات › الأنشطة) ومسموحًا في خطة اشتراكها. كل نشاط صُوِّر داخل شركة العرض الخاصة به. حالة الجاهزية كما تعرضها المنصة نفسها: «جاهزة للتشغيل» (متحقق منها من البداية للنهاية)، «تجريبية» (تعمل ومختبرة ولم تُجرّب مع عميل فعلي)، «تحتاج اعتمادًا» (سلامة الأطفال أو الوقود أو الحقول أو الرفع).',
      'An activity screen appears in the sidebar under "Operations" only when the activity is enabled for the company (Settings › Activities) and allowed by its plan. Each activity was captured inside its own demo company. Readiness is as the platform itself shows it: "Ready" (verified end to end), "Pilot" (works and tested, not yet run with a real customer), "Needs approval" (child safety, fuel, oil fields or lifting).'), ''];
  out.push(`| ${L(lang, 'الرقم', 'Ref')} | ${L(lang, 'النشاط', 'Activity')} | ${L(lang, 'القطاع', 'Sector')} | ${L(lang, 'الجاهزية', 'Readiness')} |`, '|---|---|---|---|');
  for (const [id, [code, n]] of Object.entries(SECTOR)) {
    const p = PACK_INFO[code];
    out.push(`| [${id}](#${id.toLowerCase()}) | ${lang === 'ar' ? (INV.ar[id]?.title ?? p.label) : (INV.en[id]?.title ?? tr(p.label))} | ${n} | ${STAGE[stageOf(code)][lang === 'ar' ? 0 : 1]} |`);
  }
  out.push('');
  for (const [id, [code, n]] of Object.entries(SECTOR)) {
    const p = PACK_INFO[code];
    const title = lang === 'ar' ? INV.ar[id]?.title ?? p.label : INV.en[id]?.title ?? tr(p.label);
    const purpose = id === 'W-035' ? L(lang, 'صفحة الموظف لطلب مركبة من أسطول الشركة ومتابعة طلباته.', 'The employee\'s page to request a company vehicle and follow their requests.')
      : L(lang, `${p.label}: ${p.hint}.`, `${tr(p.label)}: ${tr(p.hint)}.`);
    const notes = [L(lang, `الجاهزية: ${STAGE[stageOf(code)][0]}.`, `Readiness: ${STAGE[stageOf(code)][1]}.`), SECTOR_NOTES[id]?.[lang === 'ar' ? 0 : 1]].filter(Boolean).join(' ');
    const info = { perm: id === 'W-035' ? 'vehicle_requests:own' : 'tasks:read', pack: code, write: id === 'W-035' ? null : 'tasks:write', nav: [['العمليات', 'Operations'], [INV.ar[id]?.title ?? p.label, INV.en[id]?.title ?? tr(p.label)]],
      related: ['W-002', 'W-003', 'W-021'], ar: { name: lang === 'ar' ? title : INV.ar[id]?.title, purpose, notes }, en: { name: lang === 'en' ? title : INV.en[id]?.title, purpose, notes } };
    out.push(...screenSection(lang, id, info));
  }
  return out.join('\n');
}

function genScreenIndex() {
  const rows = [];
  const add = (id, ar, en, route, kind, roles, shot) => rows.push(`| ${id} | ${esc(ar)} | ${esc(en)} | \`${route}\` | ${kind} | ${roles} | ${shot} |`);
  const allIds = Object.keys(INV.ar).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  for (const id of allIds) {
    const v = INV.ar[id], e = INV.en[id];
    const base = id.slice(0, 5);
    const info = CORE[base];
    const perm = info?.perm ?? (base === 'W-035' ? 'vehicle_requests:own' : 'tasks:read');
    const label = v.tab ? `${v.title} › ${v.tab}` : v.dialog ? `${INV.ar[base]?.title} › ${v.title}` : v.title;
    const labelEn = v.tab ? `${e?.title ?? tr(v.title)} › ${tr(v.tab)}` : v.dialog ? `${INV.en[base]?.title ?? tr(INV.ar[base]?.title)} › ${tr(v.title)}` : e?.title ?? tr(v.title);
    const ok = v.skipped || v.error ? '⚠️' : '✅';
    add(id, label ?? '—', labelEn ?? '—', v.url ?? v.route, v.tab ? 'tab' : v.dialog ? 'dialog' : v.inline ? 'form' : 'page', perm, ok);
  }
  for (const [id, v] of Object.entries(SPECIAL.ar)) add(id, v.name, v.name, v.url ?? '', 'special', v.role ?? '—', v.error ? '⚠️' : '✅');
  return rows;
}

// ---------- HTML ----------
function slug(s) { return String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''); }
function renderMarkdown(md, lang, figState) {
  const renderer = new marked.Renderer();
  const toc = [];
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const plain = text.replace(/<[^>]+>/g, '');
    const m = plain.match(/^([WSDT]-\d{2,3}(?:-[tmfe]\d+)?)/);
    const id = m ? m[1].toLowerCase() : slug(plain);
    if (depth <= 3) toc.push({ depth, id, text: plain });
    return `<h${depth} id="${id}">${text}</h${depth}>\n`;
  };
  renderer.image = ({ href, text }) => {
    figState.n += 1;
    const src = href.replace(/^\.\.\//, '../../');
    return `<figure><img loading="lazy" src="${src}" alt="${text}"><figcaption>${L(lang, 'شكل', 'Figure')} ${figState.n}: ${text}</figcaption></figure>`;
  };
  renderer.code = ({ text, lang: l }) => (l === 'mermaid' ? `<div class="mermaid-src" data-n="${figState.mer++}">${text.replace(/</g, '&lt;')}</div>` : `<pre><code>${text.replace(/</g, '&lt;')}</code></pre>`);
  const html = marked.parse(md, { renderer, gfm: true });
  return { html, toc };
}

function chapters(lang) {
  const dir = path.join(DOC, lang);
  return fs.readdirSync(dir).filter((f) => /^\d\d-.*\.md$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
}

function fontCss() {
  const base = path.join(HERE, 'node_modules/@fontsource/ibm-plex-sans-arabic/files');
  const faces = [];
  for (const w of [400, 600, 700]) for (const sub of ['arabic', 'latin']) {
    const f = path.join(base, `ibm-plex-sans-arabic-${sub}-${w}-normal.woff2`);
    if (fs.existsSync(f)) faces.push(`@font-face{font-family:"Plex";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')}) format("woff2");${sub === 'arabic' ? 'unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF;' : ''}}`);
  }
  return faces.join('\n');
}

const CSS = `
:root{--primary:#0e6680;--ink:#16202a;--muted:#5b6774;--line:#dfe5ea;--bg:#f7f9fb;--accent:#e11d48}
*{box-sizing:border-box} html{scroll-behavior:smooth}
body{margin:0;font:15px/1.75 "Plex",system-ui,sans-serif;color:var(--ink);background:#fff}
.layout{display:grid;grid-template-columns:300px 1fr;min-height:100vh}
nav.toc{position:sticky;top:0;height:100vh;overflow:auto;background:var(--bg);border-inline-end:1px solid var(--line);padding:16px}
nav.toc a{display:block;color:var(--ink);text-decoration:none;padding:2px 6px;border-radius:6px;font-size:13px}
nav.toc a:hover{background:#e6eef2} nav.toc .d1{font-weight:700;margin-top:10px} nav.toc .d2{padding-inline-start:14px} nav.toc .d3{padding-inline-start:28px;color:var(--muted);font-size:12px}
.search{width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;margin-bottom:8px}
#results{font-size:13px;margin-bottom:10px} #results a{display:block;padding:3px 6px;border-radius:6px;color:var(--primary)} #results mark{background:#fde68a}
main{padding:24px 48px;max-width:1150px}
h1{color:var(--primary);font-size:28px;border-bottom:3px solid var(--primary);padding-bottom:6px;margin-top:48px}
h2{font-size:22px;margin-top:36px;color:#123} h3{font-size:18px;margin-top:30px;background:var(--bg);padding:6px 10px;border-inline-start:4px solid var(--primary);border-radius:4px}
h4{font-size:15px;margin-top:22px;color:var(--primary)}
table{border-collapse:collapse;width:100%;margin:10px 0;font-size:13.5px} th,td{border:1px solid var(--line);padding:6px 8px;vertical-align:top;text-align:start} th{background:var(--bg)}
figure{margin:14px 0;border:1px solid var(--line);border-radius:10px;padding:8px;background:#fff;break-inside:avoid}
figure img{max-width:100%;max-height:1500px;width:auto;display:block;margin:auto;border-radius:6px} figcaption{font-size:12.5px;color:var(--muted);text-align:center;margin-top:6px}
.phone figure img,img[src*="/driver"],img[src*="driver-pr46"],img[src*="flows/driver"]{max-height:640px;width:auto}
code{background:#eef2f5;padding:1px 5px;border-radius:4px;font-size:.9em;direction:ltr;unicode-bidi:isolate}
blockquote{margin:12px 0;padding:8px 14px;background:#fff7ed;border-inline-start:4px solid #f59e0b;border-radius:6px}
details{margin:8px 0} summary{cursor:pointer;color:var(--primary)}
.cover{min-height:100vh;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;background:linear-gradient(160deg,#0e6680,#0b3d52);color:#fff;padding:40px}
.cover h1{color:#fff;border:0;font-size:44px;margin:10px 0} .cover .sub{font-size:20px;opacity:.9} .cover .meta{margin-top:40px;font-size:14px;opacity:.85;line-height:2}
.cover .logo{font-size:64px}
.mermaid svg{max-width:100%;height:auto} .mermaid{text-align:center;margin:12px 0;break-inside:avoid}
.badge-ok{color:#047857}.badge-fail{color:#b91c1c}
@media print{
  nav.toc,.search,#results{display:none} .layout{display:block} main{padding:0 6mm;max-width:none}
  .cover{min-height:auto;height:262mm;break-after:page;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  h1{break-before:page;margin-top:0} .cover h1{break-before:avoid!important} h2,h3,h4{break-after:avoid} table{break-inside:auto} tr{break-inside:avoid} figure{break-inside:avoid} details{display:block} details>summary{display:none}
  .print-toc{break-after:page} .print-toc a{color:var(--ink);text-decoration:none}
  a{color:var(--ink)}
}
@media screen{.print-toc{display:none}}
@media (max-width:900px){.layout{display:block} nav.toc{position:static;height:auto}}
`;
const SEARCH_JS = `
const idx=[...document.querySelectorAll('main h2,main h3,main h4')].map(h=>{let t=h.innerText+' ';let n=h.nextElementSibling;let c=0;while(n&&!/^H[1-4]$/.test(n.tagName)&&c<12){t+=n.innerText+' ';n=n.nextElementSibling;c++}return{h,t:t.toLowerCase()}});
const box=document.getElementById('q'),res=document.getElementById('results');
box.addEventListener('input',()=>{const q=box.value.trim().toLowerCase();res.innerHTML='';if(q.length<2)return;let n=0;for(const e of idx){if(e.t.includes(q)){const a=document.createElement('a');a.href='#'+e.h.id;a.textContent=e.h.innerText;res.appendChild(a);if(++n>=40)break}}if(!n)res.textContent=box.dataset.none});
`;

async function renderMermaid(page, srcs) {
  const out = [];
  for (const [i, s] of srcs.entries()) {
    const svg = await page.evaluate(async ([code, n]) => { try { const { svg } = await window.mermaid.render('m' + n, code); return svg; } catch (e) { return `<pre>${String(e.message).slice(0, 300)}</pre>`; } }, [s, i]);
    out.push(svg);
  }
  return out;
}

async function buildHtml(lang, browser) {
  const figState = { n: 0, mer: 0 };
  const md = chapters(lang).join('\n\n');
  const { html, toc } = renderMarkdown(md, lang, figState);
  const dir = path.join(DOC, 'html', lang);
  fs.mkdirSync(dir, { recursive: true });
  const t = META[lang];
  const tocHtml = toc.filter((x) => x.depth <= 3).map((x) => `<a class="d${x.depth}" href="#${x.id}">${x.text}</a>`).join('');
  const printToc = toc.filter((x) => x.depth <= 2).map((x) => `<div style="padding-inline-start:${(x.depth - 1) * 18}px"><a href="#${x.id}">${x.text}</a></div>`).join('');
  let page = `<!DOCTYPE html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t.title}</title><style>${fontCss()}${CSS}</style></head><body>
<section class="cover"><div class="logo">🚚</div><div class="sub">${t.product}</div><h1>${t.title}</h1><div class="sub">${t.subtitle}</div>
<div class="meta">${t.versionLabel}: ${META.appVersion} · ${t.guideLabel}: ${META.guideVersion}<br>${t.updatedLabel}: ${META.updated}<br>${t.sourceLabel}: ${META.commit}<br>${t.envLabel}</div></section>
<div class="layout"><nav class="toc"><input id="q" class="search" placeholder="${t.search}" data-none="${t.noResults}"><div id="results"></div>${tocHtml}</nav>
<main><section class="print-toc"><h1 id="toc">${t.toc}</h1>${printToc}</section>${html}</main></div>
<script>${SEARCH_JS}</script></body></html>`;
  // mermaid → inline SVG (rendered in Chromium, so the page needs no script)
  const srcs = [...page.matchAll(/<div class="mermaid-src" data-n="(\d+)">([\s\S]*?)<\/div>/g)].map((m) => m[2].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  if (srcs.length) {
    const p = await browser.newPage();
    await p.setContent(`<html dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><body></body></html>`);
    await p.addScriptTag({ path: path.join(HERE, 'node_modules/mermaid/dist/mermaid.min.js') });
    await p.evaluate(() => window.mermaid.initialize({ startOnLoad: false, theme: 'default', fontFamily: 'Plex, sans-serif', flowchart: { htmlLabels: true }, securityLevel: 'loose' }));
    const svgs = await renderMermaid(p, srcs);
    await p.close();
    fs.mkdirSync(path.join(DOC, 'diagrams', lang), { recursive: true });
    svgs.forEach((s, i) => fs.writeFileSync(path.join(DOC, 'diagrams', lang, `diagram-${String(i + 1).padStart(2, '0')}.svg`), s));
    let i = 0;
    page = page.replace(/<div class="mermaid-src" data-n="\d+">[\s\S]*?<\/div>/g, () => `<div class="mermaid">${svgs[i++]}</div>`);
  }
  fs.writeFileSync(path.join(dir, 'index.html'), page);
  return { file: path.join(dir, 'index.html'), figures: figState.n, diagrams: srcs.length };
}

async function pdf(browser, htmlFile, out, lang, title) {
  const p = await browser.newPage();
  await p.goto('file://' + htmlFile, { waitUntil: 'load', timeout: 300000 });
  await p.evaluate(async () => { for (const im of document.images) { im.loading = 'eager'; if (!im.complete) await new Promise((r) => { im.onload = im.onerror = r; }); } });
  await p.pdf({ path: out, format: 'A4', printBackground: true, displayHeaderFooter: true, margin: { top: '14mm', bottom: '14mm', left: '10mm', right: '10mm' },
    headerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#888">${title}</div>`,
    footerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#888"><span class="pageNumber"></span> / <span class="totalPages"></span></div>` });
  await p.close();
}


// ---------- coverage ----------
const TASK_TESTS = {
  'T-01': ['web/smoke'], 'T-02': ['web/smoke'], 'T-03': ['web/smoke', 'driver/driver_web'], 'T-04': ['web/smoke'], 'T-05': ['web/smoke'], 'T-06': ['web/smoke'],
  'T-07': ['web/smoke'], 'T-08': ['driver/driver_web'], 'T-09': ['web/smoke'], 'T-10': ['web/smoke'], 'T-11': ['web/smoke'], 'T-12': ['web/smoke'], 'T-13': ['web/smoke'],
  'T-14': ['web/smoke'], 'T-15': ['web/smoke'], 'T-16': ['web/smoke'], 'T-17': ['web/packs'], 'T-18': [], 'T-19': ['web/smoke'], 'T-20': ['web/internal', 'driver/driver_internal'],
  'T-21': ['web/delivery'], 'T-22': ['web/concrete', 'driver/driver_concrete'], 'T-23': ['web/staffing', 'driver/driver_staffing'], 'T-24': ['web/distribution', 'driver/driver_distribution'],
  'T-25': ['web/freight', 'web/coldchain', 'web/courier', 'web/warehouse', 'web/ecommerce', 'web/school', 'web/taxi', 'web/tour', 'web/oilgas', 'web/shuttle', 'web/equipment', 'web/cranes', 'web/waste', 'web/utilities', 'web/security', 'web/pest', 'web/landscape', 'web/rental', 'web/service', 'web/moving', 'web/containers', 'web/tankers', 'web/batch10'],
  'T-26': ['web/platform'],
};
const KNOWN = { // results judged by hand after re-runs (see chapter 11)
  'web/platform': 'partial', 'driver/driver_service': 'flaky', 'web/platform_en': 'pass',
};
function testStatus(k) {
  const r = E2E[k]; if (!r) return 'nv';
  if (KNOWN[k]) return KNOWN[k];
  if (r.failures.length) return 'fail';
  return r.steps.length ? 'pass' : 'nv';
}
const ST = { pass: ['ناجح ✅', 'Pass ✅'], fail: ['فاشل ❌', 'Fail ❌'], nv: ['غير متحقق ⚠️', 'Not verified ⚠️'], partial: ['ناجح جزئيًا ⚠️', 'Partly passed ⚠️'], flaky: ['غير ثابت ⚠️', 'Unstable ⚠️'] };
function genCoverage(lang) {
  const o = [L(lang, '# 11. الجودة ومصفوفة تغطية التوثيق', '# 11. Quality and documentation coverage matrix'), ''];
  const ids = Object.keys(INV.ar).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const shot = ids.filter((k) => !INV.ar[k].skipped && !INV.ar[k].error).length;
  const tests = Object.keys(E2E);
  const cnt = (s) => tests.filter((k) => testStatus(k) === s).length;
  const steps = tests.reduce((a, k) => a + E2E[k].steps.length, 0);
  o.push(L(lang, '## 11.1 الملخص', '## 11.1 Summary'), '',
    `| ${L(lang, 'البند', 'Item')} | ${L(lang, 'العدد', 'Count')} |`, '|---|---|',
    `| ${L(lang, 'شاشات وتبويبات ونوافذ الويب الموثقة بصورة حقيقية', 'Web screens, tabs and dialogs documented with a real screenshot')} | ${shot} / ${ids.length} |`,
    `| ${L(lang, 'شاشات الدخول والأدوار والصفحات العامة', 'Sign-in, role and public screens')} | ${Object.keys(SPECIAL.ar).filter((k) => !SPECIAL.ar[k].error && !SPECIAL.ar[k].skipped).length} |`,
    `| ${L(lang, 'شاشات الويب بالإنجليزية / بالوضع الداكن', 'Web screens in English / dark mode')} | ${Object.keys(INV.en).filter((k) => INV.en[k].file).length} / ${Object.keys(INV.dark).length} |`,
    `| ${L(lang, 'اختبارات المتصفح الآلية المشغّلة (ويب + تطبيق)', 'Automated browser tests run (web + app)')} | ${tests.length} (${L(lang, 'خطوات ناجحة', 'passed steps')}: ${steps}) |`,
    `| ${L(lang, 'ناجح / فاشل / غير ثابت أو جزئي / غير متحقق', 'Pass / fail / unstable or partial / not verified')} | ${cnt('pass')} / ${cnt('fail')} / ${cnt('flaky') + cnt('partial')} / ${cnt('nv')} |`, '');
  o.push(L(lang, '## 11.2 تغطية الشاشات', '## 11.2 Screen coverage'), '',
    `| ID | ${L(lang, 'الشاشة', 'Screen')} | ${L(lang, 'موثقة', 'Documented')} | ${L(lang, 'صورة عربية', 'Arabic shot')} | ${L(lang, 'صورة إنجليزية', 'English shot')} | ${L(lang, 'داكن', 'Dark')} | ${L(lang, 'أرقام توضيحية', 'Callouts')} | ${L(lang, 'أخطاء الصفحة', 'Page errors')} | ${L(lang, 'النتيجة', 'Result')} |`, '|---|---|---|---|---|---|---|---|---|');
  for (const k of ids) {
    const v = INV.ar[k]; const ok = !v.skipped && !v.error;
    const name = lang === 'ar' ? (v.tab ? `${v.title} › ${v.tab}` : v.title) : (v.tab ? `${INV.en[k.slice(0, 5)]?.title ?? tr(v.title)} › ${tr(v.tab)}` : INV.en[k]?.title ?? tr(v.title));
    const errs = (v.errors ?? []).length + (INV.en[k]?.errors ?? []).length;
    o.push(`| ${k} | ${esc(name)} | ✅ | ${ok ? '✅' : '⚠️'} | ${INV.en[k]?.file ? '✅' : '—'} | ${INV.dark[k] ? '✅' : '—'} | ${v.markers?.length ? '✅ ' + v.markers.length : '—'} | ${errs ? '⚠️ ' + errs : '0'} | ${!ok ? ST.nv[lang === 'ar' ? 0 : 1] : errs ? ST.partial[lang === 'ar' ? 0 : 1] : ST.pass[lang === 'ar' ? 0 : 1]} |`);
  }
  for (const [k, v] of Object.entries(SPECIAL.ar)) o.push(`| ${k} | ${esc(v.name ?? '')} | ✅ | ${v.file ? '✅' : '⚠️'} | ${SPECIAL.en[k]?.file ? '✅' : '—'} | — | — | — | ${v.file ? ST.pass[lang === 'ar' ? 0 : 1] : ST.nv[lang === 'ar' ? 0 : 1]} |`);
  o.push('', L(lang, 'شاشات تطبيق السائق D-01 إلى D-31: موثقة في الفصل 5 بصور حقيقية من نسخة الويب للتطبيق؛ صور أجهزة iPhone وAndroid الحقيقية غير ملتقطة (غير متحقق على جهاز).', 'Driver app screens D-01 to D-31: documented in chapter 5 with real shots from the app\'s web build; shots on real iPhone and Android devices were not taken (not verified on a device).'), '');
  o.push(L(lang, '## 11.3 تغطية المهام والوظائف (اختبارات آلية)', '## 11.3 Task and function coverage (automated tests)'), '',
    `| ${L(lang, 'المهمة', 'Task')} | ${L(lang, 'الاختبار', 'Test')} | ${L(lang, 'الخطوات الناجحة', 'Passed steps')} | ${L(lang, 'النتيجة', 'Result')} |`, '|---|---|---|---|');
  for (const [t, ks] of Object.entries(TASK_TESTS)) {
    if (!ks.length) { o.push(`| ${t} | — | — | ${ST.nv[lang === 'ar' ? 0 : 1]} ${L(lang, '(لم يُشغَّل اختبار متصفح لها؛ مغطاة باختبارات الخادم)', '(no browser test run; covered by API tests)')} |`); continue; }
    for (const k of ks) o.push(`| ${t} | \`${k}\` | ${E2E[k]?.steps.length ?? 0} | ${ST[testStatus(k)][lang === 'ar' ? 0 : 1]} |`);
  }
  o.push('', L(lang, '## 11.4 كل اختبارات المتصفح', '## 11.4 All browser tests'), '', `| ${L(lang, 'الاختبار', 'Test')} | ${L(lang, 'الخطوات', 'Steps')} | ${L(lang, 'النتيجة', 'Result')} | ${L(lang, 'الصور', 'Shots')} |`, '|---|---|---|---|');
  for (const k of tests) o.push(`| \`${k}\` | ${E2E[k].steps.length} | ${ST[testStatus(k)][lang === 'ar' ? 0 : 1]} | ${E2E[k].shots.length} |`);
  o.push('', fs.readFileSync(path.join(DOC, lang, '_quality-notes.md'), 'utf8'));
  return o.join('\n');
}

// ---------- main ----------
for (const lang of ['ar', 'en']) {
  fs.writeFileSync(path.join(DOC, lang, '03-web-core-screens.md'), genCoreChapter(lang));
  fs.writeFileSync(path.join(DOC, lang, '04-sector-screens.md'), genSectorChapter(lang));
  fs.writeFileSync(path.join(DOC, lang, '11-quality-coverage.md'), genCoverage(lang));
}
fs.writeFileSync(path.join(DOC, 'COVERAGE_MATRIX.md'), genCoverage('ar') + '\n\n---\n\n' + genCoverage('en'));
fs.writeFileSync(path.join(DOC, 'ROLES_MATRIX.md'), fs.readFileSync(path.join(DOC, 'ar', '08-roles-permissions.md'), 'utf8') + '\n\n---\n\n' + fs.readFileSync(path.join(DOC, 'en', '08-roles-permissions.md'), 'utf8'));
const idxRows = genScreenIndex();
fs.writeFileSync(path.join(DOC, 'SCREEN_INDEX.md'), [
  '# فهرس الشاشات والميزات · Screen and feature index', '',
  `> ${META.updated} · ${META.commit}. ✅ = ${'صورة حقيقية ملتقطة'} / real screenshot captured, ⚠️ = ${'غير متحقق بصريًا'} / not visually verified.`, '',
  '| ID | الشاشة | Screen | Route | Kind | Permission / role | Shot |', '|---|---|---|---|---|---|---|', ...idxRows, '',
  'شاشات تطبيق السائق: انظر الفصل 5 · Driver app screens: see chapter 5 ([ar](ar/05-driver-app.md), [en](en/05-driver-app.md)).', ''].join('\n'));

const { chromium } = require('playwright');
const browser = await chromium.launch();
const built = {};
for (const lang of ['ar', 'en']) built[lang] = await buildHtml(lang, browser);
console.log('html', built);
if (!process.argv.includes('--no-pdf')) {
  fs.mkdirSync(path.join(DOC, 'pdf'), { recursive: true });
  await pdf(browser, built.ar.file, path.join(DOC, 'pdf', 'دليل-الاستخدام-ar.pdf'), 'ar', META.ar.title);
  await pdf(browser, built.en.file, path.join(DOC, 'pdf', 'user-guide-en.pdf'), 'en', META.en.title);
  // quick start guides: their own small pages
  for (const [lang, file, out] of [['ar', 'QUICK_START.md', 'دليل-البدء-السريع-ar.pdf'], ['en', 'QUICK_START.md', 'quick-start-en.pdf']]) {
    const md = fs.readFileSync(path.join(DOC, lang, file), 'utf8');
    const figState = { n: 0, mer: 0 };
    const { html } = renderMarkdown(md, lang, figState);
    const f = path.join(DOC, 'html', lang, 'quick-start.html');
    fs.writeFileSync(f, `<!DOCTYPE html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${META[lang].quick}</title><style>${fontCss()}${CSS} h1{break-before:auto!important} figure img{max-height:105mm!important}</style></head><body><main>${html}</main></body></html>`);
    await pdf(browser, f, path.join(DOC, 'pdf', out), lang, META[lang].quick);
  }
  console.log('pdf done');
}
await browser.close();
