// Browser test of batch 12 screens in English: the platform owner's panel and the company's subscription tab show no Arabic
// besides data typed in this test. Run: ADMIN_DATABASE_URL=... node e2e/platform_en.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const WEB = process.env.WEB_URL ?? 'http://localhost:3001';
const ADMIN = process.env.ADMIN_DATABASE_URL;
if (!ADMIN) { console.error('ADMIN_DATABASE_URL is required'); process.exit(1); }
const stamp = String(Date.now()).slice(-7);
const sql = (q) => execFileSync('psql', [ADMIN, '-X', '-q', '-tA', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim();
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'en-GB', viewport: { width: 1440, height: 900 } });
await ctx.addCookies([{ name: 'fp_lang', value: 'en', url: WEB }]);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// Arabic on screen, minus names typed by tests (companies, plans) which are data
const arabicLeft = () => page.evaluate(() => {
  const out = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest('[translate="no"],script,style,option,[data-testid=companies] td:first-child,[data-testid=companies] td:nth-child(2),[data-testid=companies] td:nth-child(9),[data-testid=plans] td:first-child,[data-testid=plans-offer] td:first-child,[data-testid=platform-events] td,.modal h2') || !el.offsetParent) continue;
    const t = n.nodeValue.trim();
    if (/[؀-ۿ]/.test(t)) out.add(t);
  }
  return [...out];
});
const ready = () => page.waitForFunction(() => document.documentElement.classList.contains('tr-ready'));
const left = new Set();
const collect = async (where) => { await page.waitForTimeout(400); for (const t of await arabicLeft()) left.add(`${where}: ${t}`); };
try {
  const phone = `+9659${stamp}`;
  await page.goto(`${WEB}/login`);
  await ready();
  await page.click('button:has-text("Sign in with mobile number")');
  await page.fill('input[name=phone]', phone);
  await page.click('button:has-text("Send the verification code")');
  await page.fill('input[name=code]', (await page.locator('.alert.ok .num').textContent()).trim());
  await page.click('button:has-text("Sign in")');
  await page.fill('input[name=company]', 'Platform EN');
  for (const c of await page.locator('input[name^=pack-]').all()) if (!(await c.isChecked())) await c.check();
  await page.click('button:has-text("Create the company")');
  await page.waitForURL(`${WEB}/`);
  sql(`INSERT INTO platform.admin (user_id) SELECT id FROM org.app_user WHERE phone = '${phone}' ON CONFLICT (user_id) DO UPDATE SET revoked_at = NULL`);
  // a trial ending in 3 days shows the banner
  sql(`UPDATE platform.subscription SET trial_ends_at = now() + interval '3 days' WHERE tenant_id = (SELECT tenant_id FROM org.membership m JOIN org.app_user u ON u.id = m.user_id WHERE u.phone = '${phone}')`);
  await page.goto(`${WEB}/settings?tab=subscription`); await ready();
  await page.waitForSelector('[data-testid=subscription]');
  await page.waitForSelector('[data-testid=sub-banner]');
  await collect('subscription');
  await page.goto(`${WEB}/platform`); await ready();
  await page.waitForSelector('[data-testid=companies]');
  await collect('companies');
  await page.click('[data-testid=companies] button:has-text("Platform EN")');
  await page.waitForSelector('.modal [role=tab]');
  await collect('company');
  await page.click('.modal [role=tab]:nth-child(2)');
  await collect('payment');
  await page.keyboard.press('Escape');
  await page.click('[role=tab] >> nth=1');
  await page.waitForSelector('[data-testid=plans]');
  await collect('plans');
  await page.click('[data-testid=plans] button >> nth=1');
  await page.waitForSelector('.modal form');
  await collect('plan');
  await page.keyboard.press('Escape');
  await page.click('[role=tab] >> nth=2');
  await page.waitForSelector('[data-testid=platform-events]');
  await collect('events');
  await page.click('[role=tab] >> nth=3');
  await page.waitForSelector('[data-testid=system]');
  await collect('system');
  for (const t of left) console.log('  ', t);
  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  if (left.size) throw new Error(`${left.size} Arabic fragments left`);
  console.log('PASS');
} catch (e) {
  console.error('FAIL', e.message);
  process.exitCode = 1;
} finally { await browser.close(); }
