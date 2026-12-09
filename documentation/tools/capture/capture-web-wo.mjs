// Captures real screenshots of the web dashboard (local demo environment), with an inventory of each view
// (title, buttons, fields, filters, tabs, table columns) and marker boxes for numbered callouts.
// Usage: node capture-web.mjs <outDir> <lang:ar|en> <theme:light|dark> [onlyIds,comma]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium } = require('playwright');

const WEB = 'http://localhost:3001';
const [outDir, lang = 'ar', theme = 'light', only] = process.argv.slice(2);
const onlySet = only ? new Set(only.split(',')) : null;
fs.mkdirSync(outDir, { recursive: true });

const OWNER = ['owner@demo.q8hub.com', process.env.OWNER_PASSWORD];
const C = { // company name fragment per sector
  delivery: 'التوصيل', freight: 'النقل البري', concrete: 'الخرسانة', staffing: 'توريد', internal: 'الداخلي', distribution: 'التوزيع اليومي',
  coldchain: 'المبرد', courier: 'البريد', school: 'المدرسي', taxi: 'التاكسي', tour: 'السياحي', oilgas: 'النفط', shuttle: 'الموظفين',
  equipment: 'المعدات', cranes: 'الرافعات', waste: 'النفايات', utilities: 'المرافق', security: 'الحراسة', pest: 'الحشرات', landscape: 'الحدائق',
  rental: 'تأجير السيارات', service: 'الصيانة الفنية', moving: 'الأثاث', containers: 'الحاويات', tankers: 'صهاريج',
};
// [id, route, company key, options]
const VIEWS = [
  ['W-001', '/', 'delivery'], ['W-002', '/tasks', 'delivery'], ['W-003', 'detail:/tasks', 'delivery'], ['W-004', '/map', 'delivery'],
  ['W-005', '/assets', 'delivery'], ['W-006', '/devices', 'delivery'], ['W-007', '/alerts', 'delivery'], ['W-008', '/workers', 'delivery'],
  ['W-009', '/documents', 'delivery'], ['W-010', '/maintenance', 'delivery'], ['W-011', '/maintenance/202a3ed6-e078-413b-9442-bb4992ce615b', 'delivery'], ['W-012', '/expenses', 'delivery'],
  ['W-013', '/customers', 'delivery'], ['W-014', 'detail:/customers', 'delivery'], ['W-015', '/contracts', 'delivery'], ['W-016', 'detail:/contracts', 'delivery'],
  ['W-017', '/invoices', 'delivery'], ['W-018', 'detail:/invoices', 'delivery'], ['W-019', '/receivables', 'delivery'], ['W-020', '/reports', 'delivery'],
  ['W-021', '/settings', 'delivery'],
  ['W-030', '/delivery', 'delivery'], ['W-031', '/freight', 'freight'], ['W-032', '/concrete', 'concrete'], ['W-033', '/staffing', 'staffing'],
  ['W-034', '/internal', 'internal'], ['W-035', '/requests', 'internal'], ['W-036', '/distribution', 'distribution'], ['W-037', '/coldchain', 'coldchain'],
  ['W-038', '/courier', 'courier'], ['W-039', '/warehouse', 'courier'], ['W-040', '/ecommerce', 'courier'], ['W-041', '/school', 'school'],
  ['W-042', '/taxi', 'taxi'], ['W-043', '/tour', 'tour'], ['W-044', '/oilgas', 'oilgas'], ['W-045', '/shuttle', 'shuttle'],
  ['W-046', '/equipment', 'equipment'], ['W-047', '/cranes', 'cranes'], ['W-048', '/waste', 'waste'], ['W-049', '/utilities', 'utilities'],
  ['W-050', '/security', 'security'], ['W-051', '/pest', 'pest'], ['W-052', '/landscape', 'landscape'], ['W-053', '/rental', 'rental'],
  ['W-054', '/service', 'service'], ['W-055', '/moving', 'moving'], ['W-056', '/containers', 'containers'], ['W-057', '/tankers', 'tankers'],
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'ar-KW', viewport: { width: 1360, height: 860 }, colorScheme: theme });
if (lang === 'en') await ctx.addCookies([{ name: 'fp_lang', value: 'en', url: WEB }]);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

async function settle() {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForFunction(() => !document.body.innerText.includes('جارٍ التحميل') && !document.body.innerText.includes('Loading…'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
}

async function loginAs(company) {
  await page.goto(`${WEB}/login`);
  const r = await page.evaluate(async ([email, password, frag]) => {
    const post = async (a, b) => { const r = await fetch(`/api/session/${a}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-fp-csrf': '1' }, body: JSON.stringify(b) }); return r.json(); };
    await post('logout', {});
    const l = await post('login', { email, password });
    const m = (l.memberships ?? []).find((x) => x.tenant_name.includes(frag));
    if (!m) return 'no-membership:' + JSON.stringify(l).slice(0, 200);
    await post('select', { tenant_id: m.tenant_id });
    return 'ok';
  }, [...OWNER, C[company]]);
  if (r !== 'ok') throw new Error(r);
}

/** Inventory of the visible view + marker rectangles (in full-page pixels). */
async function inventory(scope) {
  return page.evaluate((scopeSel) => {
    const root = (scopeSel && document.querySelector(scopeSel)) || document.querySelector('main') || document.body;
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const txt = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
    const uniq = (a) => [...new Set(a.filter(Boolean))];
    const h1 = root.querySelector('h1, [role=dialog] h2, .modal h2');
    const tabs = [...root.querySelectorAll('[role=tab]')].filter(vis);
    const buttons = [...root.querySelectorAll('button, a.button, a.btn')].filter((b) => vis(b) && b.getAttribute('role') !== 'tab');
    const fields = [...root.querySelectorAll('label.field, label')].filter(vis).map((l) => {
      const c = l.querySelector('input,select,textarea');
      return { label: (l.childNodes[0]?.textContent || l.innerText).replace(/\s+/g, ' ').trim().slice(0, 80), type: c ? (c.tagName === 'SELECT' ? 'select' : c.type || c.tagName.toLowerCase()) : 'text',
        options: c && c.tagName === 'SELECT' ? [...c.options].map((o) => o.text.trim()).slice(0, 12) : undefined, required: !!c?.required };
    });
    const loose = [...root.querySelectorAll('input:not([type=hidden]),select')].filter((c) => vis(c) && !c.closest('label')).map((c) => ({
      label: c.getAttribute('placeholder') || c.getAttribute('aria-label') || c.name || c.type, type: c.tagName === 'SELECT' ? 'select' : c.type,
      options: c.tagName === 'SELECT' ? [...c.options].map((o) => o.text.trim()).slice(0, 12) : undefined }));
    const tables = [...root.querySelectorAll('table')].filter(vis).map((t) => ({ columns: [...t.querySelectorAll('thead th')].map(txt), rows: t.querySelectorAll('tbody tr').length }));
    const kpis = [...root.querySelectorAll('.kpi')].filter(vis).map((k) => txt(k).slice(0, 60));
    const headings = uniq([...root.querySelectorAll('h2,h3')].filter(vis).map(txt)).slice(0, 15);
    const empties = uniq([...root.querySelectorAll('.empty, .muted.center')].filter(vis).map(txt)).slice(0, 6);
    const alerts = uniq([...root.querySelectorAll('.alert,[role=alert]')].filter(vis).map(txt)).slice(0, 4);
    const badges = uniq([...root.querySelectorAll('.badge')].filter(vis).map(txt)).slice(0, 15);
    // markers
    const marks = [];
    const add = (el, kind, label) => { if (el && vis(el) && marks.length < 10 && !marks.some((m) => m.el === el)) marks.push({ el, kind, label }); };
    add(h1, 'title', h1 && txt(h1));
    if (tabs[0]) add(tabs[0].parentElement, 'tabs', tabs.map(txt).join(' | '));
    const kpi = root.querySelector('.kpi'); if (kpi) add(kpi.parentElement, 'kpis', kpis.join(' | '));
    const seen = new Set();
    for (const b of buttons) { const t = txt(b); if (!t || seen.has(t) || t.length > 40) continue; seen.add(t); if (marks.filter((m) => m.kind === 'button').length < 4) add(b, 'button', t); }
    for (const f of [...root.querySelectorAll('label.field, select, input[type=search]')].filter(vis).slice(0, 3)) add(f, 'field', txt(f).slice(0, 50) || f.getAttribute('placeholder'));
    const tbl = [...root.querySelectorAll('table')].find(vis); if (tbl) add(tbl, 'table', tables[0]?.columns.join(' | '));
    marks.sort((a, b) => { const ra = a.el.getBoundingClientRect(), rb = b.el.getBoundingClientRect(); return Math.abs(ra.top - rb.top) > 12 ? ra.top - rb.top : rb.right - ra.right; });
    return {
      title: h1 ? txt(h1) : document.title, url: location.pathname + location.search, headings, kpis,
      tabs: tabs.map(txt), buttons: uniq(buttons.map(txt)).filter((t) => t.length <= 60).slice(0, 40), fields: [...fields, ...loose].slice(0, 40), tables, empties, alerts, badges,
      markers: marks.map((m) => ({ kind: m.kind, label: m.label, ...rect(m.el) })),
      page: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight },
      nav: [...document.querySelectorAll('aside nav a')].map(txt),
    };
  }, scope);
}

const result = {};
async function snap(id, extra = {}, scope) {
  const inv = await inventory(scope);
  const file = `${id}.png`;
  if (scope) {
    const el = await page.$(scope);
    const box = await el.boundingBox();
    await page.screenshot({ path: `${outDir}/${file}`, fullPage: false });
    inv.clip = box;
    inv.page = { w: 1360, h: 860 };
    // modal markers are viewport-relative already when not scrolled
  } else {
    await page.screenshot({ path: `${outDir}/${file}`, fullPage: true });
  }
  result[id] = { ...inv, file, ...extra, errors: errors.splice(0) };
  console.log('✓', id, inv.title, inv.markers.length, 'markers');
}

let current = null;
for (const [id, route, company] of VIEWS) {
  if (onlySet && !onlySet.has(id)) continue;
  try {
    if (current !== company) { await loginAs(company); current = company; }
    let url = route;
    if (route.startsWith('detail:')) {
      const list = route.slice(7);
      await page.goto(WEB + list); await settle();
      const href = await page.evaluate((l) => [...document.querySelectorAll(`main a[href^="${l}/"]`)].map((a) => a.getAttribute('href'))[0] ?? null, list);
      if (!href) { result[id] = { skipped: 'no-data', route: list + '/[id]' }; console.log('·', id, 'no data'); continue; }
      url = href;
    }
    await page.goto(WEB + url); await settle();
    if (page.url().includes('/login')) throw new Error('redirected to login');
    await snap(id, { route, company: C[company] });
    if (lang !== 'ar' || theme !== 'light') continue; // sub-views only for the main (Arabic, light) set
    // tabs
    const tabCount = await page.locator('main [role=tab]').count();
    for (let i = 1; i < tabCount; i++) {
      const t = page.locator('main [role=tab]').nth(i);
      const label = (await t.innerText()).trim();
      await t.click(); await settle();
      await snap(`${id}-t${i}`, { route, company: C[company], parent: id, tab: label });
    }
    // dialogs opened by "new / add" buttons (opening a form only, never submitting)
    if (tabCount > 1) { await page.goto(WEB + url); await settle(); }
    const btnTexts = await page.evaluate(() => [...new Set([...document.querySelectorAll('main button')].filter((b) => !b.closest('form') && !b.closest('[role=dialog]') && b.offsetParent && /جديد|جديدة|إضافة|أضف|^\+|دعوة|استيراد/.test(b.innerText.trim()) && b.innerText.trim().length < 40).map((b) => b.innerText.trim()))]);
    let m = 0;
    for (const bt of btnTexts.slice(0, 4)) {
      const b = page.locator('main button', { hasText: bt }).first();
      if (!(await b.isVisible().catch(() => false))) continue;
      const before = page.url();
      await b.click().catch(() => {}); await page.waitForTimeout(600);
      const dlg = page.locator('[role=dialog]');
      if (await dlg.count() && await dlg.first().isVisible()) {
        await snap(`${id}-m${++m}`, { route, company: C[company], parent: id, dialog: bt }, '[role=dialog]');
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        if (await dlg.count() && await dlg.first().isVisible()) { await page.locator('[role=dialog] button[aria-label], [role=dialog] button:has-text("إغلاق"), [role=dialog] button:has-text("إلغاء")').first().click().catch(() => {}); }
      } else {
        // inline form expanded instead of a dialog: capture the page with it open
        const changed = await page.evaluate(() => document.querySelectorAll('main form').length);
        if (changed) await snap(`${id}-f${++m}`, { route, company: C[company], parent: id, inline: bt });
        if (page.url() !== before) await page.goto(WEB + url);
        else await page.goto(WEB + url);
        await settle();
      }
    }
  } catch (e) {
    result[id] = { error: String(e.message).slice(0, 300), route };
    console.log('✗', id, e.message.slice(0, 150));
    current = null;
  }
}
fs.writeFileSync(`${outDir}/inventory.json`, JSON.stringify(result, null, 1));
await browser.close();
