// Browser test of batch 12: the company's subscription tab, the plan-limit message, the grace-period banner,
// and the platform owner's panel (change plan, record a payment, suspend, plans, events).
// Run: ADMIN_DATABASE_URL=... node e2e/platform.mjs   (API with OTP_DEV_ECHO=1 on API_URL, web app on WEB_URL; psql on PATH)
// ADMIN_DATABASE_URL is needed to add the platform administrator, which only the database operator can do.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const WEB = process.env.WEB_URL ?? 'http://localhost:3001';
const ADMIN = process.env.ADMIN_DATABASE_URL;
if (!ADMIN) { console.error('ADMIN_DATABASE_URL is required'); process.exit(1); }
const SHOTS = process.env.SHOTS_DIR;
const stamp = String(Date.now()).slice(-7);
let step = 0;
const ok = (m) => console.log(`✓ ${++step}. ${m}`);
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const sql = (q) => execFileSync('psql', [ADMIN, '-X', '-q', '-tA', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim();
const kwDay = (plus = 0) => new Date(Date.now() + 3 * 3_600_000 + plus * 86_400_000).toISOString().slice(0, 10);

const browser = await chromium.launch();
const errors = [];
async function signUp(phone, company) {
  const ctx = await browser.newContext({ locale: 'ar-KW', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${WEB}/login`);
  await page.click('button:has-text("الدخول برقم الجوال")');
  await page.fill('input[name=phone]', phone);
  await page.click('button:has-text("إرسال رمز التحقق")');
  await page.fill('input[name=code]', (await page.locator('.alert.ok .num').textContent()).trim());
  await page.click('button:has-text("دخول")');
  await page.fill('input[name=company]', company);
  for (const c of await page.locator('input[name^=pack-]').all()) if (!(await c.isChecked())) await c.check();
  await page.click('button:has-text("إنشاء الشركة")');
  await page.waitForURL(`${WEB}/`);
  return page;
}
const call = (page, method, path, body) => page.evaluate(async ([m, p, b]) => {
  const r = await fetch(`/api/v1${p}`, { method: m, headers: { 'x-fp-csrf': '1', 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}, [method, path, body]);
const modal = (page) => page.locator('.modal, [role=dialog]').last();

let owner, cust;
try {
  const ownerPhone = `+9655${stamp}`;
  owner = await signUp(ownerPhone, 'مشغّل المنصة');
  cust = await signUp(`+9656${stamp}`, `شركة العميل ${stamp}`);
  ok('شركتان جديدتان: مشغّل المنصة وشركة عميل');

  // the company's own subscription tab
  await cust.goto(`${WEB}/settings?tab=subscription`);
  await cust.waitForSelector('[data-testid=subscription] h2:has-text("خطة تجربة")');
  await cust.waitForSelector('[data-testid=subscription] p:has-text("التجربة تنتهي في")');
  await cust.waitForSelector('[data-testid=plans-offer] td:has-text("خطتك")');
  if (await cust.locator('a:has-text("لوحة المنصة")').count()) throw new Error('a company user sees the platform panel link');
  ok('تبويب الاشتراك يعرض التجربة وتاريخ نهايتها والخطط، ولا رابط للوحة المنصة');

  // the owner becomes a platform administrator (database only), then opens the panel
  sql(`INSERT INTO platform.admin (user_id) SELECT id FROM org.app_user WHERE phone = '${ownerPhone}' ON CONFLICT (user_id) DO UPDATE SET revoked_at = NULL`);
  if ((await call(cust, 'GET', '/platform/tenants')).status !== 403) throw new Error('a company user reached the platform API');
  await owner.goto(`${WEB}/`);
  await owner.click('a:has-text("لوحة المنصة")');
  await owner.waitForSelector(`[data-testid=companies] button:has-text("شركة العميل ${stamp}")`);
  ok('مشرف المنصة يرى رابط اللوحة وقائمة الشركات؛ واجهة المنصة ترفض غيره');

  // a plan with a limit of one vehicle, then move the customer to it
  await owner.click('[role=tab]:text-is("الخطط والحدود")');
  await owner.click('button:has-text("+ خطة")');
  await modal(owner).locator('label:has-text("الرمز") input').fill(`e${stamp}`);
  await modal(owner).locator('label:has-text("الاسم") input').fill(`مركبة واحدة ${stamp}`);
  await modal(owner).locator('label:has-text("حد المركبات") input').fill('1');
  await modal(owner).locator('button:has-text("حفظ")').click();
  await owner.waitForSelector(`[data-testid=plans] button:has-text("مركبة واحدة ${stamp}")`);
  ok('إنشاء خطة بحد مركبة واحدة');
  await owner.click('[role=tab]:text-is("الشركات")');
  await owner.click(`[data-testid=companies] button:has-text("شركة العميل ${stamp}")`);
  await modal(owner).locator('select[aria-label="الخطة الجديدة"]').selectOption(`e${stamp}`);
  await modal(owner).locator('label:has-text("السبب") input').fill('بداية الاشتراك');
  await modal(owner).locator('button:has-text("حفظ التعديل")').click();
  await modal(owner).locator('[data-testid=platform-events] td:has-text("بداية الاشتراك")').waitFor();
  ok('نقل الشركة إلى الخطة الجديدة مع السبب في السجل');

  // the limit refuses the second vehicle with a clear message
  const le = (await call(cust, 'GET', '/me')).body.legal_entities[0].id;
  await call(cust, 'POST', '/assets', { legal_entity_id: le, asset_type: 'car', plate_no: `L-${stamp.slice(-4)}` });
  await cust.goto(`${WEB}/assets`);
  await cust.click('button:has-text("إضافة مركبة")');
  await modal(cust).locator('label:has-text("رقم اللوحة") input').fill(`M-${stamp.slice(-4)}`);
  await modal(cust).locator('button.primary').click();
  await modal(cust).locator('.alert:has-text("وصلت إلى حد خطة الاشتراك في المركبات")').waitFor();
  await shot(cust, 'b12-limit');
  ok('المركبة الثانية تُرفض برسالة حد الخطة');
  await cust.keyboard.press('Escape');

  // record a payment: active until a date
  await owner.click('[role=tab]:text-is("تسجيل دفعة")');
  await modal(owner).locator('label:has-text("مدفوع حتى") input').fill(kwDay(30));
  await modal(owner).locator('label:has-text("المبلغ") input').fill('20');
  await modal(owner).locator('label:has-text("المرجع") input').fill(`TR-${stamp}`);
  await modal(owner).locator('button:has-text("تسجيل الدفعة")').click();
  await modal(owner).locator('[data-testid=platform-events] td:has-text("تسجيل دفعة")').waitFor();
  await modal(owner).locator('text=مدفوع حتى').first().waitFor();
  ok('تسجيل دفعة يدوية يجعل الشركة نشطة حتى التاريخ');
  await shot(owner, 'b12-company');
  await owner.keyboard.press('Escape');

  // the paid period ends: grace period banner for the company, then suspension
  const tid = (await call(cust, 'GET', '/me')).body.tenant_id;
  sql(`UPDATE platform.subscription SET current_period_end = now() - interval '1 hour' WHERE tenant_id = '${tid}'`);
  await owner.click('[role=tab]:text-is("سجل المنصة")');
  await owner.click('button:has-text("تشغيل فحص المواعيد الآن")');
  await owner.waitForSelector(`[data-testid=platform-events] tr:has-text("شركة العميل ${stamp}"):has-text("بدأت فترة السماح")`);
  await cust.goto(`${WEB}/`);
  await cust.waitForSelector('[data-testid=sub-banner]:has-text("فترة السماح تنتهي في")');
  await shot(cust, 'b12-grace');
  ok('انتهاء الفترة المدفوعة يبدأ فترة السماح وتظهر للشركة لافتة');
  await owner.click('[role=tab]:text-is("الشركات")');
  await owner.click(`[data-testid=companies] button:has-text("شركة العميل ${stamp}")`);
  await modal(owner).locator('select[aria-label="الحالة الجديدة"]').selectOption('suspended');
  await modal(owner).locator('label:has-text("السبب") input').fill('عدم السداد');
  await modal(owner).locator('button:has-text("حفظ التعديل")').click();
  await modal(owner).locator('[data-testid=platform-events] td:has-text("عدم السداد")').waitFor();
  await cust.goto(`${WEB}/assets`);
  await cust.waitForURL(/\/login/);
  const kept = sql(`SELECT count(*) FROM fleet.asset WHERE tenant_id = '${tid}'`);
  if (kept !== '1') throw new Error(`assets after suspension: ${kept}`);
  ok('الإيقاف يُخرج الشركة من المنصة وبياناتها باقية');
  await owner.keyboard.press('Escape');
  await owner.click('[role=tab]:text-is("حالة النظام")');
  await owner.waitForSelector('[data-testid=system]:has-text("أخطاء الخادم منذ التشغيل")');
  await owner.waitForSelector('[data-testid=jobs] td:has-text("مواعيد الاشتراكات")');
  ok('تبويب حالة النظام يعرض الإصدار والمهام الخلفية');
  await shot(owner, 'b12-platform');

  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  console.log('PASS');
} catch (e) {
  if (owner) await shot(owner, 'b12-fail-owner');
  if (cust) await shot(cust, 'b12-fail-cust');
  console.error('FAIL', e.message, errors.join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
