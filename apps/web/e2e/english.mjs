// Browser test of the English interface: the switch on the login page, <html lang dir>, and every main page in English.
// For each page it lists Arabic text still on screen that is not data typed in this test (names below), so gaps are visible.
// Run: node e2e/english.mjs   (needs the API with OTP_DEV_ECHO=1 on API_URL and the web app on WEB_URL)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const WEB = process.env.WEB_URL ?? 'http://localhost:3001';
const SHOTS = process.env.SHOTS_DIR;
const stamp = String(Date.now()).slice(-7);
let step = 0;
const ok = (m) => console.log(`✓ ${++step}. ${m}`);
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'en-GB', viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const call = (method, path, body) => page.evaluate(async ([m, p, b]) => {
  const r = await fetch(`/api/v1${p}`, { method: m, headers: { 'x-fp-csrf': '1', 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  return r.json();
}, [method, path, body]);
// Arabic text on screen, minus data this test typed (company name) and the language switch itself.
const arabicLeft = () => page.evaluate(() => {
  const out = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest('[translate="no"],.no-tr,script,style,option') || !el.offsetParent) continue;
    const t = n.nodeValue.trim();
    if (/[؀-ۿ]/.test(t) && !t.includes('شركة التجربة')) out.add(t);
  }
  return [...out];
});

const PAGES = ['/', '/tasks', '/assets', '/workers', '/documents', '/maintenance', '/expenses', '/alerts', '/devices', '/map', '/customers', '/contracts',
  '/invoices', '/receivables', '/reports', '/settings', '/delivery', '/staffing', '/concrete', '/internal', '/distribution'];

try {
  await page.goto(`${WEB}/login`);
  if ((await page.getAttribute('html', 'dir')) !== 'rtl') throw new Error('Arabic is not the default');
  await page.click('button:has-text("English")');
  await page.waitForFunction(() => document.documentElement.dir === 'ltr' && document.documentElement.classList.contains('tr-ready'));
  await page.waitForSelector('h1:has-text("Fleet management")');
  ok('the switch on the login page turns the page English and left to right');
  await page.click('button:has-text("Sign in with mobile number")');
  await page.fill('input[name=phone]', `+9655${stamp}`);
  await page.click('button:has-text("Send the verification code")');
  await page.fill('input[name=code]', (await page.locator('.alert.ok .num').textContent()).trim());
  await page.click('button:has-text("Sign in")');
  await page.fill('input[name=company]', 'شركة التجربة');
  for (const c of await page.locator('input[name^=pack-]').all()) await c.check();
  await page.click('button:has-text("Create the company")');
  await page.waitForURL(`${WEB}/`);
  const me = await call('GET', '/me');
  await call('POST', '/assets', { legal_entity_id: me.legal_entities[0].id, asset_type: 'car', plate_no: `E-${stamp.slice(-4)}` });
  ok('sign-up flow in English');

  const report = {};
  for (const p of PAGES) {
    await page.goto(`${WEB}${p}`);
    await page.waitForFunction(() => document.documentElement.classList.contains('tr-ready'));
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    const left = await arabicLeft();
    report[p] = left;
    if (p === '/' ) await shot(page, 'en-home');
  }
  const total = Object.values(report).reduce((n, l) => n + l.length, 0);
  for (const [p, l] of Object.entries(report)) console.log(`  ${p}: ${l.length ? `${l.length} left: ${l.slice(0, 8).join(' | ')}` : 'all English'}`);
  ok(`${PAGES.length} pages visited in English; Arabic fragments left on screen: ${total}`);

  // tabs of the launch sectors
  await page.goto(`${WEB}/internal`);
  await page.click('[role=tab]:text-is("Keys")');
  await page.waitForSelector('button:has-text("Register a key")');
  await page.goto(`${WEB}/concrete`);
  await page.click('[role=tab]:text-is("Settings")');
  await page.waitForSelector('text=Unverified default values');
  await shot(page, 'en-concrete');
  ok('tabs and their contents switch in English');

  await page.click('button:has-text("English")');
  await page.waitForFunction(() => document.documentElement.dir === 'rtl');
  await page.waitForSelector('[role=tab]:text-is("الإعدادات")');
  ok('back to Arabic');

  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  if (total > Number(process.env.MAX_ARABIC ?? 0)) throw new Error(`${total} Arabic fragments left`);
  console.log('PASS');
} catch (e) {
  await shot(page, 'en-fail');
  console.error('FAIL', e.message, errors.join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
