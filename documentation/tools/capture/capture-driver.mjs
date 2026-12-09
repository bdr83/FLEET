// Real screenshots of the driver app web build (Pixel 7 viewport) for the guide: login, errors, company picker, home, shift.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium, devices } = require('playwright');
const APP = 'http://localhost:8080';
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const sector = process.argv[3] ?? 'delivery';
const browser = await chromium.launch();

async function run(theme, tag) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'ar', colorScheme: theme, permissions: ['geolocation'], geolocation: { latitude: 29.3341, longitude: 48.0745 } });
  const p = await ctx.newPage();
  const shot = (n) => p.screenshot({ path: `${OUT}/${tag}-${n}.png` }).then(() => console.log('✓', tag, n));
  const typeInto = async (loc, text, clear) => { await loc.click(); await p.waitForTimeout(400); if (clear) { await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); } await p.keyboard.type(text, { delay: 25 }); };
  const see = (t) => p.locator(`flt-semantics[aria-label*="${t}"], flt-semantics:has-text("${t}")`).last();
  const btn = (name) => p.getByRole('button', { name, exact: false }).first();
  await p.goto(APP); await p.waitForTimeout(3000);
  await p.getByLabel('البريد الإلكتروني').waitFor({ timeout: 30000 });
  await shot('01-login');
  if (tag === 'light') {
    await btn('الدخول برقم الجوال').click().catch(() => {}); await p.waitForTimeout(800); await shot('02-login-phone');
    await btn('الدخول بالبريد').click().catch(() => {}); await p.waitForTimeout(800);
  }
  await typeInto(p.getByLabel('البريد الإلكتروني'), `driver-${sector}@demo.q8hub.com`);
  await typeInto(p.getByLabel('كلمة المرور'), 'wrong-pass');
  await btn('دخول').click();
  await see('البريد أو كلمة المرور غير صحيحة').waitFor().catch(() => {});
  await p.waitForTimeout(500);
  if (tag === 'light') await shot('03-login-error');
  await typeInto(p.getByLabel('كلمة المرور'), process.env.DEMO_PASSWORD, true);
  await btn('دخول').click();
  await p.waitForTimeout(2500);
  if (await see('اختر الشركة').count()) {
    await shot('04-pick-company');
    await see('عرض:').first().click().catch(async () => { await p.locator('flt-semantics:has-text("عرض:")').first().click(); });
    await p.waitForTimeout(2500);
  }
  await shot('05-home');
  if (await btn('بدء الوردية').count()) {
    await btn('بدء الوردية').click(); await p.waitForTimeout(1200);
    await shot('06-start-shift');
    await btn('ابدأ').click(); await p.waitForTimeout(2500);
    await shot('07-shift-open');
    await p.mouse.wheel(0, 600); await p.waitForTimeout(600);
    await shot('08-tasks');
    await see('مهامي').count();
    // open the first task
    const first = p.locator('flt-semantics[role=button]').filter({ hasText: /الكويت|السالمية|حولي|مشرف|الجابرية|بلوك|م / }).first();
    if (await first.count()) { await first.click().catch(() => {}); await p.waitForTimeout(1500); await shot('09-task'); await p.goBack().catch(() => {}); }
  }
  await ctx.close();
}
await run('light', 'light').catch((e) => console.log('light failed', e.message));
await run('dark', 'dark').catch((e) => console.log('dark failed', e.message));
await browser.close();
