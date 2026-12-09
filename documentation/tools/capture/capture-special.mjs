// Login variants, role landing pages and public pages (local demo environment).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium } = require('playwright');
const WEB = 'http://localhost:3001', API = 'http://localhost:3000';
const OUT = process.argv[2]; const lang = process.argv[3] ?? 'ar'; fs.mkdirSync(OUT, { recursive: true });
const inv = fs.existsSync(`${OUT}/inventory.json`) ? JSON.parse(fs.readFileSync(`${OUT}/inventory.json`, 'utf8')) : {};
const onlyIds = process.argv[4] ? process.argv[4].split(',') : null;
const browser = await chromium.launch();
async function newPage(theme = 'light') {
  const ctx = await browser.newContext({ locale: 'ar-KW', viewport: { width: 1360, height: 860 }, colorScheme: theme });
  if (lang === 'en') await ctx.addCookies([{ name: 'fp_lang', value: 'en', url: WEB }]);
  return ctx.newPage();
}
const settle = async (p) => { await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(900); };
async function snap(p, id, meta) {
  await p.screenshot({ path: `${OUT}/${id}.png`, fullPage: true });
  const info = await p.evaluate(() => ({ title: (document.querySelector('h1')?.innerText || '').trim(), url: location.pathname + location.search,
    nav: [...document.querySelectorAll('aside nav a')].map((a) => a.innerText.trim()), header: document.querySelector('header')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
    buttons: [...new Set([...document.querySelectorAll('main button, form button')].map((b) => b.innerText.trim()).filter(Boolean))].slice(0, 30),
    fields: [...document.querySelectorAll('label')].map((l) => l.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 30),
    text: document.querySelector('main, .login, body').innerText.slice(0, 600) }));
  inv[id] = { ...meta, ...info, file: `${id}.png` }; console.log('✓', id, info.title || info.url);
}
async function login(p, email, password) {
  await p.goto(WEB + '/login'); await settle(p);
  await p.fill('input[name=email]', email); await p.fill('input[name=password]', password);
  await p.click('form button.primary'); await p.waitForTimeout(2500); await settle(p);
}
const step = async (n, f) => { if (onlyIds && !onlyIds.includes(n)) return; try { await f(); } catch (e) { console.log('✗', n, e.message.slice(0, 160)); inv[n] = { error: e.message.slice(0, 200) }; } };

// Login page and its steps
await step('S-001', async () => {
  const p = await newPage();
  await p.goto(WEB + '/login'); await settle(p); await snap(p, 'S-001', { name: 'login' });
  await p.fill('input[name=email]', 'owner@demo.q8hub.com'); await p.fill('input[name=password]', 'wrong-password');
  await p.click('form button.primary'); await p.waitForTimeout(1500); await snap(p, 'S-002', { name: 'login-error' });
  await p.click('button:has-text("حساب جديد"), button:has-text("New account")'); await p.waitForTimeout(500); await snap(p, 'S-003', { name: 'register' });
  await p.goto(WEB + '/login'); await settle(p);
  const forgot = p.locator('button:has-text("نسيت كلمة المرور"), button:has-text("Forgot")');
  if (await forgot.count()) { await forgot.click(); await p.waitForTimeout(500); await snap(p, 'S-004', { name: 'forgot' }); }
  else inv['S-004'] = { skipped: 'forgot-password link hidden: no mail sender configured (password_reset=false)' };
  await p.goto(WEB + '/login/reset?token=invalid-demo-token'); await settle(p); await snap(p, 'S-005', { name: 'reset' });
  await p.goto(WEB + '/tasks'); await settle(p); await snap(p, 'S-006', { name: 'redirect-to-login' });
  await p.context().close();
});
// Phone login (LOGIN_PHONE=1 instance on 3002) to document the hidden OTP path
await step('S-007', async () => {
  const p = await newPage();
  await p.goto('http://localhost:3002/login'); await settle(p);
  await p.click('button:has-text("الدخول برقم الجوال"), button:has-text("phone")'); await p.waitForTimeout(500);
  await snap(p, 'S-007', { name: 'login-phone (LOGIN_PHONE=1 only)' });
  await p.context().close();
});
// Company picker and onboarding
await step('S-008', async () => {
  const p = await newPage();
  await login(p, 'owner@demo.q8hub.com', process.env.OWNER_PASSWORD); await snap(p, 'S-008', { name: 'pick-company' });
  await p.context().close();
});
await step('S-009', async () => {
  const p = await newPage();
  await login(p, 'platform@demo.q8hub.com', process.env.PLATFORM_PASSWORD);
  if (await p.locator('input[name=company]').count()) {
    await snap(p, 'S-009', { name: 'onboard-company' });
    await p.fill('input[name=company]', 'إدارة المنصة (عرض)');
    await p.click('button:has-text("إنشاء الشركة")'); await p.waitForTimeout(800); await snap(p, 'S-009-e1', { name: 'onboard-no-pack-error' });
    await p.locator('input[name^=pack-]').first().check();
    await p.click('button:has-text("إنشاء الشركة")'); await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 }); await settle(p);
  }
  await p.goto(WEB + '/platform'); await settle(p); await snap(p, 'S-010', { name: 'platform-admin', role: 'platform_admin' });
  const tabs = p.locator('main [role=tab]'); const n = await tabs.count();
  for (let i = 1; i < n; i++) { const label = (await tabs.nth(i).innerText()).trim(); await tabs.nth(i).click(); await settle(p); await snap(p, `S-010-t${i}`, { name: 'platform-admin tab', tab: label, role: 'platform_admin' }); }
  await p.context().close();
});
// Role landings (same demo delivery company)
for (const [id, role, pw] of [['S-011', 'dispatcher', process.env.ROLE_PASSWORD], ['S-012', 'accountant', process.env.ROLE_PASSWORD], ['S-013', 'branch_supervisor', process.env.ROLE_PASSWORD], ['S-014', 'expert', process.env.ROLE_PASSWORD], ['S-015', 'customer', process.env.ROLE_PASSWORD], ['S-016', 'employee', process.env.ROLE_PASSWORD], ['S-017', 'admin', process.env.TEMP_PASSWORD]]) {
  await step(id, async () => {
    const p = await newPage();
    await login(p, `${role}@demo.q8hub.com`, pw);
    await snap(p, id, { name: `landing-${role}`, role });
    if (role === 'customer') {
      const b = p.locator('main button:has-text("طلب جديد"), main button:has-text("New request")').first();
      if (await b.count()) { await b.click(); await p.waitForTimeout(700); await snap(p, `${id}-m1`, { name: 'portal-new-request', role }); }
    }
    if (role === 'employee') {
      const b = p.locator('main button').filter({ hasText: /طلب|request/i }).first();
      if (await b.count()) { await b.click(); await p.waitForTimeout(700); await snap(p, `${id}-m1`, { name: 'employee-new-request', role }); }
    }
    await p.context().close();
  });
}
// Driver account on the web → told to use the app
await step('S-018', async () => {
  const p = await newPage();
  await login(p, 'driver-delivery@demo.q8hub.com', process.env.DEMO_PASSWORD);
  if (await p.locator('button.row.spread').count()) { await p.locator('button.row.spread').first().click(); await p.waitForTimeout(2500); await settle(p); }
  await snap(p, 'S-018', { name: 'driver-on-web', role: 'driver' });
  await p.context().close();
});
// Public pages: invitation and tracking
await step('S-019', async () => {
  const r = await fetch(`${API}/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'owner@demo.q8hub.com', password: process.env.OWNER_PASSWORD }) }).then((x) => x.json());
  const m = r.memberships.find((x) => x.tenant_name.includes('التوصيل'));
  const t = await fetch(`${API}/v1/auth/token`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${r.user_token}` }, body: JSON.stringify({ tenant_id: m.tenant_id }) }).then((x) => x.json());
  const H = { 'content-type': 'application/json', authorization: `Bearer ${t.access_token}` };
  const inv2 = await fetch(`${API}/v1/members/invitations`, { method: 'POST', headers: H, body: JSON.stringify({ email: `invitee-${Date.now()}@demo.q8hub.com`, role_code: 'dispatcher' }) }).then((x) => x.json());
  const p = await newPage();
  await p.goto(inv2.invite_url); await settle(p); await snap(p, 'S-019', { name: 'invite-accept' });
  const tasks = await fetch(`${API}/v1/tasks?limit=5`, { headers: H }).then((x) => x.json());
  const task = (tasks.data ?? tasks)[0];
  const d = await fetch(`${API}/v1/delivery/tasks/${task.id}`, { headers: H }).then((x) => x.json());
  console.log('track', JSON.stringify(d).slice(0,300)); const link = d.link?.token ? `${WEB}/track/${d.link.token}` : null; if (link) { await p.goto(link.replace(/^https?:\/\/[^/]+/, WEB)); await settle(p); await snap(p, 'S-020', { name: 'public-tracking' }); }
  await p.goto(WEB + '/track/invalid-token'); await settle(p); await snap(p, 'S-021', { name: 'public-tracking-invalid' });
  await p.goto(WEB + '/no-such-page'); await settle(p); await snap(p, 'S-022', { name: '404' });
  await p.context().close();
});
fs.writeFileSync(`${OUT}/inventory.json`, JSON.stringify(inv, null, 1));
await browser.close();
