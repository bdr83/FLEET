// Browser test of the driver app's demo mode: no API at all. Build as for driver_web.mjs, serve build/web on APP_URL,
// then: node e2e/driver_demo.mjs   (SHOTS_DIR=dir saves screenshots)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const APP = process.env.APP_URL ?? 'http://localhost:8080';
const SHOTS = process.env.SHOTS_DIR;
let step = 0;
const ok = (m) => console.log(`✓ ${++step}. ${m}`);
const shot = async (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'ar', permissions: ['geolocation'], geolocation: { latitude: 29.33, longitude: 48.07 } });
const p = await ctx.newPage();
const errors = [], calls = [];
p.on('pageerror', (e) => errors.push(e.message));
// demo mode must never reach a server
p.on('request', (r) => { if (!r.url().startsWith(APP)) calls.push(r.url()); });
async function typeInto(locator, text) {
  await locator.click();
  await p.waitForTimeout(400);
  await p.keyboard.type(text, { delay: 30 });
}
const see = (t) => p.locator(`flt-semantics[aria-label*="${t}"], flt-semantics:has-text("${t}")`).last();
const btn = (name) => p.getByRole('button', { name, exact: false }).first();
try {
  await p.goto(APP);
  await btn('جرّب النسخة التجريبية').waitFor();
  if (await see('الخادم:').count()) throw new Error('the server address is still on the login screen');
  await shot(p, 'demo01-login');
  ok('شاشة الدخول: زر النسخة التجريبية، ولا يوجد رابط الخادم');

  await btn('جرّب النسخة التجريبية').click();
  await see('اختر القطاع').waitFor();
  await see('التوزيع اليومي').waitFor();
  await shot(p, 'demo02-sectors');
  ok('قائمة القطاعات التجريبية');

  await see('التوصيل').first().click();
  await see('النسخة التجريبية: التوصيل').waitFor();
  await see('ناصر المطيري').waitFor();
  await shot(p, 'demo03-today');
  ok('دخول قطاع التوصيل: مهام اليوم والشريط التجريبي');

  await btn('بدء الوردية').click();
  await btn('ابدأ').waitFor();
  await btn('ابدأ').click();
  await see('الوردية مفتوحة').waitFor();
  ok('بدء الوردية في النسخة التجريبية');

  await see('السالمية').first().click();
  await btn('قبول المهمة').click();
  await btn('وصلت لنقطة الاستلام').click();
  await btn('استلمت الشحنة').click();
  await btn('بدء التوصيل').click();
  await btn('وصلت للمستلم').click();
  await shot(p, 'demo04-task');
  await btn('تسليم').click();
  await typeInto(p.getByLabel('رمز الاستلام'), '1234');
  await btn('تأكيد التسليم').click();
  await btn('بدء الوردية').or(see('مهام اليوم')).first().waitFor();
  await p.waitForTimeout(800);
  ok('مهمة كاملة: القبول والمراحل والتسليم بالرمز');

  await p.reload();
  await see('النسخة التجريبية: التوصيل').waitFor();
  await see('الوردية مفتوحة').waitFor();
  ok('بعد إعادة الفتح يبقى التطبيق في النسخة التجريبية');

  await btn('قطاع آخر').click();
  await btn('جرّب النسخة التجريبية').click();
  await see('النقل المدرسي').click();
  await see('النسخة التجريبية: النقل المدرسي').waitFor();
  await shot(p, 'demo05-school');
  ok('تبديل القطاع: النقل المدرسي');

  await p.getByRole('tab', { name: 'حسابي' }).or(btn('حسابي')).first().click();
  await btn('الخروج من النسخة التجريبية').click();
  await btn('جرّب النسخة التجريبية').waitFor();
  ok('الخروج من النسخة التجريبية يعود لشاشة الدخول');

  if (calls.length) throw new Error(`demo reached the network: ${calls.slice(0, 3)}`);
  if (errors.length) throw new Error(errors.join('\n'));
  ok('لا اتصال بأي خادم ولا أخطاء في الصفحة');
} catch (e) {
  await shot(p, 'demo-fail');
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
