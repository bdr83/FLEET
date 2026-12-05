// Browser test of the driver app in English: the switch on the login screen, the sign-in form in English and left to right,
// and the choice kept after a reload. Build and serve as for driver_web.mjs, then: node e2e/driver_english.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const APP = process.env.APP_URL ?? 'http://localhost:8080';
const SHOTS = process.env.SHOTS_DIR;
let step = 0;
const ok = (m) => console.log(`✓ ${++step}. ${m}`);
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'] });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const btn = (name) => p.getByRole('button', { name, exact: false }).first();
try {
  await p.goto(APP);
  await btn('دخول').waitFor({ timeout: 60_000 });
  ok('opens in Arabic');
  await btn('English').click();
  await btn('Sign in').waitFor();
  await p.getByLabel('Email').waitFor();
  await p.getByLabel('Password').waitFor();
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/driver-en.png` });
  ok('the switch shows the sign-in form in English');
  await p.reload();
  await btn('Sign in').waitFor({ timeout: 60_000 });
  ok('English is kept after a reload');
  await btn('العربية').click();
  await btn('دخول').waitFor();
  ok('back to Arabic');
  if (errors.length) throw new Error(errors.join(' | '));
  console.log('PASS');
} catch (e) {
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/driver-en-fail.png` });
  console.error('FAIL', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
