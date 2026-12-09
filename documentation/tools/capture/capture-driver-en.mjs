import { createRequire } from 'node:module';
const require = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium, devices } = require('playwright');
const OUT = 'shots/driver-app';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'ar', permissions: ['geolocation'], geolocation: { latitude: 29.3341, longitude: 48.0745 } });
const p = await ctx.newPage();
const typeInto = async (loc, text) => { await loc.click(); await p.waitForTimeout(400); await p.keyboard.type(text, { delay: 25 }); };
await p.goto('http://localhost:8080'); await p.getByLabel('البريد الإلكتروني').waitFor({ timeout: 30000 });
await p.getByRole('button', { name: 'English' }).first().click(); await p.waitForTimeout(1200);
await p.screenshot({ path: `${OUT}/en-01-login.png` });
await typeInto(p.getByLabel('Email'), 'driver-staffing@demo.q8hub.com'); await typeInto(p.getByLabel('Password'), process.env.DEMO_PASSWORD);
await p.getByRole('button', { name: 'Sign in' }).first().click().catch(async () => p.keyboard.press('Enter'));
await p.waitForTimeout(3000); await p.screenshot({ path: `${OUT}/en-02-pick-company.png` });
const c = p.locator('flt-semantics').filter({ hasText: /عرض:|Demo/ }).first(); if (await c.count()) { await c.click(); await p.waitForTimeout(3000); }
await p.screenshot({ path: `${OUT}/en-03-home.png` });
await p.locator('flt-semantics[aria-label*="more"], flt-semantics[role=button]').first().count();
await b.close(); console.log('done');
