import { createRequire } from 'node:module';
const require = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium } = require('playwright');
const WEB = 'http://localhost:3001';
const b = await chromium.launch(); const page = await (await b.newContext({ locale: 'ar-KW', viewport: { width: 1360, height: 900 } })).newPage();
await page.goto(WEB + '/login');
console.log(await page.evaluate(async () => {
  const post = async (a, b) => (await fetch(`/api/session/${a}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-fp-csrf': '1' }, body: JSON.stringify(b) })).json();
  const l = await post('login', { email: 'owner@demo.q8hub.com', password: process.env.OWNER_PASSWORD });
  const m = l.memberships.find((x) => x.tenant_name.includes('التوصيل')); await post('select', { tenant_id: m.tenant_id }); return 'ok';
}));
const step = async (n, f) => { try { await f(); console.log('✓', n); } catch (e) { console.log('✗', n, e.message.slice(0, 200)); } };
await step('contract', async () => {
  await page.goto(WEB + '/contracts'); await page.click('a:has-text("عقد جديد"), button:has-text("عقد جديد")');
  await page.locator('.modal select[name=customer_id] option:has-text("متجر العطور")').waitFor({ state: 'attached' });
  await page.selectOption('.modal select[name=customer_id]', { label: 'متجر العطور' });
  await page.click('.modal button:has-text("إنشاء المسودة")'); await page.waitForURL(/\/contracts\/[0-9a-f-]{36}$/);
  await page.selectOption('select[name=sector_pack]', 'delivery@1'); await page.fill('input[name=price]', '1.500');
  await page.click('button:has-text("إضافة السعر")'); await page.locator('td:has-text("1.500 KWD")').waitFor();
  await page.click('button:has-text("تفعيل العقد")'); await page.locator('.badge:has-text("ساري")').waitFor();
});
await step('maintenance', async () => {
  await page.goto(WEB + '/maintenance'); await page.click('button[role=tab]:has-text("خطط الصيانة")');
  const opt = await page.locator('select[name=asset_id] option').nth(1).getAttribute('value');
  await page.selectOption('select[name=asset_id]', opt); await page.fill('input[name=name]', 'فحص أسبوعي'); await page.fill('input[name=interval_days]', '7');
  await page.click('button:has-text("إضافة خطة")'); await page.locator('td:has-text("فحص أسبوعي")').waitFor();
  await page.click('button[role=tab]:has-text("المستحقة")');
  await page.locator('tr:has-text("فحص أسبوعي") button:has-text("فتح أمر عمل")').click();
  await page.click('.modal button:has-text("فتح")'); await page.waitForURL(/\/maintenance\/[0-9a-f-]{36}$/);
  await page.fill('input[name=description]', 'فلتر زيت'); await page.fill('input[name=qty]', '2'); await page.fill('input[name=unit_cost]', '3.250');
  await page.click('button:has-text("إضافة بند")'); await page.locator('td strong:has-text("6.500 KWD")').waitFor();
});
await step('invoice', async () => {
  await page.goto(WEB + '/invoices'); await page.click('button:has-text("فاتورة جديدة")');
  await page.locator('.modal select[name=customer_id] option:has-text("متجر العطور")').waitFor({ state: 'attached' });
  await page.selectOption('.modal select[name=customer_id]', { label: 'متجر العطور' });
  await page.click('.modal button:has-text("إنشاء المسودة")'); await page.waitForURL(/\/invoices\/[0-9a-f-]{36}/);
  await page.fill('input[name=description]', 'رسوم توصيل شهرية'); await page.fill('input[name=unit_price]', '25.000');
  await page.click('button:has-text("إضافة")'); await page.waitForTimeout(800);
  await page.click('button:has-text("إصدار الفاتورة")'); await page.locator('.badge:has-text("صادرة")').waitFor();
});
await b.close();
