// Browser test of the batch 10 screens: merchant settlements tab, key cabinet, monthly charge-back and department budget,
// distribution batches (product tracking, add, trace, recall, exceptions), staffing horizon, and concrete constants approval.
// Run: node e2e/batch10.mjs   (needs the API with OTP_DEV_ECHO=1 on API_URL and the web app on WEB_URL)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const WEB = process.env.WEB_URL ?? 'http://localhost:3001';
const SHOTS = process.env.SHOTS_DIR;
const stamp = String(Date.now()).slice(-7);
let step = 0;
const ok = (m) => console.log(`✓ ${++step}. ${m}`);
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const kwDay = (plus = 0) => new Date(Date.now() + 3 * 3_600_000 + plus * 86_400_000).toISOString().slice(0, 10);

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'ar-KW', viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const call = (method, path, body) => page.evaluate(async ([m, p, b]) => {
  const r = await fetch(`/api/v1${p}`, { method: m, headers: { 'x-fp-csrf': '1', 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  return r.json();
}, [method, path, body]);
const tab = (name) => page.click(`[role=tab]:text-is("${name}")`);
const modal = () => page.locator('.modal, [role=dialog]').last();

try {
  await page.goto(`${WEB}/login`);
  await page.click('button:has-text("الدخول برقم الجوال")');
  await page.fill('input[name=phone]', `+9655${stamp}`);
  await page.click('button:has-text("إرسال رمز التحقق")');
  await page.fill('input[name=code]', (await page.locator('.alert.ok .num').textContent()).trim());
  await page.click('button:has-text("دخول")');
  await page.fill('input[name=company]', 'شركة الدفعة العاشرة');
  for (const c of await page.locator('input[name^=pack-]').all()) await c.check();
  await page.click('button:has-text("إنشاء الشركة")');
  await page.waitForURL(`${WEB}/`);
  const me = await call('GET', '/me');
  const le = me.legal_entities[0].id;
  const asset = await call('POST', '/assets', { legal_entity_id: le, asset_type: 'car', plate_no: `K-${stamp.slice(-4)}` });
  ok('دخول وإنشاء شركة بكل الحزم ومركبة');

  // merchant settlements tab
  await page.goto(`${WEB}/receivables`);
  await tab('كشوف التجّار');
  await page.waitForSelector('button:has-text("كشف جديد")');
  ok('تبويب كشوف التجّار في الذمم يعمل');

  // key cabinet
  await page.goto(`${WEB}/internal`);
  await tab('المفاتيح');
  await page.click('button:has-text("تسجيل مفتاح")');
  await modal().locator('select').first().selectOption(asset.id);
  await modal().locator('button:has-text("تسجيل")').first().click();
  await page.waitForSelector('[data-testid=keys] td:has-text("أساسي")');
  await page.click('[data-testid=keys] button:has-text("أساسي")');
  await page.click('button:has-text("صرف المفتاح")');
  await modal().locator('select').first().selectOption('person');
  await modal().locator('input[name=holder_name], label:has-text("الاسم") input').first().fill('خالد من المالية');
  await modal().locator('button:has-text("صرف")').last().click();
  await page.waitForSelector('[data-testid=keys] td:has-text("خالد من المالية")');
  await page.click('[data-testid=keys] button:has-text("أساسي")');
  await page.waitForSelector('td:has-text("خالد من المالية")');
  await page.click('button:has-text("استلام المفتاح")');
  await page.waitForFunction(() => !document.querySelector('[data-testid=keys]')?.textContent?.includes('خالد من المالية'));
  ok('تسجيل مفتاح وصرفه لشخص ثم استلامه');
  await shot(page, 'b10-keys');

  // department with budget, then monthly charge-back
  await tab('الإدارات');
  await page.fill('label:has-text("اسم الإدارة") input', 'المالية');
  await page.fill('label:has-text("الميزانية الشهرية") input', '250');
  await page.click('button:has-text("إضافة إدارة")');
  await page.waitForSelector('[data-testid=departments] td:has-text("المالية")');
  const budget = await page.locator('[data-testid=departments] input[aria-label="ميزانية المالية"]').inputValue();
  if (Number(budget) !== 250) throw new Error(`budget shows ${budget}`);
  ok('إدارة جديدة بميزانية شهرية 250');
  await tab('كشف التحميل الشهري');
  await page.click('button:has-text("حساب الشهر")');
  await page.waitForSelector('[data-testid=chargebacks] td:has-text("المالية")');
  await page.click('button:has-text("اعتماد وقفل")');
  await page.waitForSelector('button:has-text("إعادة الحساب")', { state: 'detached' });
  ok('حساب كشف التحميل الشهري واعتماده وقفله');
  await tab('الاستثناءات');
  await page.waitForSelector('h2:has-text("مفاتيح تأخر إرجاعها")');
  ok('استثناءات الإدارة الداخلية تعرض المفاتيح المتأخرة');

  // distribution batches
  await page.goto(`${WEB}/distribution`);
  await tab('الأصناف');
  await page.fill('label:has-text("الرمز") input', 'MLK-1L');
  await page.fill('label:has-text("الاسم") input', 'حليب لتر');
  await page.fill('label:has-text("السعر") input', '0.350');
  await page.selectOption('label:has-text("تتبع الدفعات") select', '1');
  await page.fill('label:has-text("أقل صلاحية") input', '3');
  await page.click('button:has-text("إضافة صنف")');
  await page.waitForSelector('[data-testid=products] td:has-text("3 يوم")');
  ok('صنف متتبَّع بالدفعات بحد أدنى 3 أيام صلاحية');
  await tab('الدفعات والصلاحية');
  await page.click('button:has-text("+ دفعة")');
  await modal().locator('select').first().selectOption({ label: 'حليب لتر (MLK-1L) • متتبَّع' });
  await modal().locator('label:has-text("رقم الدفعة") input').fill('L2412-07');
  await modal().locator('label:has-text("تاريخ الصلاحية") input').fill(kwDay(5));
  await modal().locator('button:has-text("حفظ")').click();
  await page.waitForSelector('[data-testid=batches] button:has-text("L2412-07")');
  if (!(await page.locator('[data-testid=batches] .t-warning').count())) throw new Error('5 days left is not flagged');
  ok('إضافة دفعة تنتهي خلال 5 أيام تظهر بتنبيه');
  // a route carrying the batch, then recall
  const workers = await call('POST', '/workers', { legal_entity_id: le, kind: 'driver', display_name: 'سائق التوزيع', phone: `+9656${stamp}` });
  const truck = await call('POST', '/assets', { legal_entity_id: le, asset_type: 'van', plate_no: `V-${stamp.slice(-4)}` });
  const route = await call('POST', '/distribution/routes', { legal_entity_id: le, route_date: kwDay(1), asset_id: truck.id, driver_worker_id: workers.id, start_time: '06:00', end_time: '18:00',
    stops: [{ name: 'جمعية الروضة', payment: 'credit', items: [{ sku: 'MLK-1L', qty: 10, batch: 'L2412-07' }] }] });
  if (!route.id) throw new Error(`route not created: ${JSON.stringify(route)}`);
  await page.click('[data-testid=batches] button:has-text("L2412-07")');
  await page.waitForSelector('[data-testid=batch-trace] td:has-text("جمعية الروضة")');
  await modal().locator('label:has-text("السبب") input').fill('ملاحظة من المورد');
  await modal().locator('button:has-text("سحب الدفعة")').click();
  await page.waitForSelector('text=سُحبت');
  ok('تتبّع الدفعة إلى التوقف ثم سحبها نهائيًا');
  await shot(page, 'b10-batch');
  await page.keyboard.press('Escape');
  await page.goto(`${WEB}/distribution`);
  await tab('الاستثناءات');
  await page.waitForSelector('[data-testid=recalled-loaded] td:has-text("L2412-07")');
  ok('الاستثناءات تعرض الدفعة المسحوبة على مسار لم يُسلَّم');

  // staffing horizon
  await page.goto(`${WEB}/staffing`);
  await tab('أفق الورديات');
  await page.waitForSelector('text=الأفق');
  await page.waitForSelector('text=لا توجد تعيينات جارية');
  ok('تبويب أفق الورديات يعمل');

  // concrete constants approval
  await page.goto(`${WEB}/concrete`);
  await tab('الإعدادات');
  await page.waitForSelector('[data-testid=constants-approval]:has-text("غير موثّقة")');
  await page.fill('label:has-text("أقصى عمر") input', '75');
  await page.fill('input[aria-label="سبب المقترح"]', 'حرارة الصيف');
  await page.click('button:has-text("إرسال القيم أعلاه للخبير")');
  await page.waitForSelector('[data-testid=constants-proposals] td:has-text("75")');
  await page.click('[data-testid=constants-proposals] tbody tr');
  await modal().locator('label:has-text("اسم الخبير") input').fill('م. سالم');
  await modal().locator('button:has-text("اعتماد")').click();
  await modal().locator('.alert').waitFor();
  if (!/four eyes|proposer|صلاحية/i.test(await modal().locator('.alert').textContent())) throw new Error('self-approval not refused');
  ok('مقترح ثوابت الخرسانة، ومقدّمه لا يستطيع اعتماده بنفسه');
  await modal().locator('button:has-text("سحب المقترح")').click();
  await page.waitForSelector('[data-testid=constants-proposals] td:has-text("مسحوب")');
  ok('سحب المقترح');
  await shot(page, 'b10-concrete');

  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  console.log('PASS');
} catch (e) {
  await shot(page, 'b10-fail');
  console.error('FAIL', e.message, errors.join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
