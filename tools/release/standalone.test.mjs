// Opens the standalone pages as local files (file://) in headless Chromium and checks that they work and that nothing
// leaves the computer. Needs Playwright. Usage: node standalone.test.mjs /path/to/release (the folder holding standalone/ and site/)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = path.join(path.resolve(process.argv[2] || '.'), 'standalone');
const files = fs.readdirSync(dir), main = files.find(f => /^echoguide-/.test(f)), sl = files.find(f => /^echo-stoplight-/.test(f));
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const browser = await chromium.launch();
async function open(file) {
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errs = [], out = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) out.push(r.url()); });
  await page.goto('file://' + path.join(dir, file)); await page.waitForTimeout(600);
  return { page, errs, out, ctx };
}
const blocked = page => page.evaluate(() => fetch('https://example.com/').then(() => false, () => true));
const loaded = (page, sel) => page.waitForFunction(s => { const i = document.querySelector(s); return i && i.complete && i.naturalWidth > 0; }, sel).then(() => true, () => false);

// 1. main page
{
  const { page, errs, out, ctx } = await open(main);
  ok(/EchoGuide/.test(await page.title()), 'main page opens');
  await page.click('text=Skip').catch(() => {});
  await page.click('text=LV Size & Function');
  ok(await loaded(page, 'img[src*="site/images/"]'), 'main page: a reference image loads from the local folder');
  await page.keyboard.press('Escape');
  await page.click('#calcToggle');
  await page.click('text=I agree').catch(() => ok(false, 'main page: terms of use did not open'));
  if (!(await page.isVisible('.occard'))) await page.click('#calcToggle').catch(() => {});
  ok(await page.waitForSelector('.occard').then(() => true, () => false), 'main page: the calculator opens after agreeing to the terms');
  ok(await page.evaluate(() => sessionStorage.getItem('eg_terms')) !== null, 'main page: the agreement is kept for the tab (no cookie on local files)');
  ok(await blocked(page), 'main page: a request to another address is blocked by the page itself');
  ok(out.length === 0, 'main page: no request beyond local files: ' + out.join(' '));
  ok(errs.filter(e => !/example\.com|Content Security Policy/.test(e)).length === 0, 'main page: no errors: ' + errs.join(' | '));
  await ctx.close();
}
// 2. Echo Stoplight
{
  const { page, errs, out, ctx } = await open(sl);
  await page.click('text=I agree').catch(() => ok(false, 'Stoplight: terms of use did not open'));
  await page.waitForTimeout(400);
  await page.click('[data-sw] >> text=Cerebrum');
  await page.click('[data-ssready]');
  await page.click('#slSample');
  ok(await page.waitForSelector('.wstabs').then(() => true, () => false), 'Stoplight: the sample report is checked');
  await page.click('.wsseg >> text=Detailed');
  await page.click('[data-ase] >> visible=true >> nth=0');
  ok(await loaded(page, '.asewrap img'), 'Stoplight: the ASE table picture loads from the local folder');
  ok(await blocked(page), 'Stoplight: a request to another address is blocked by the page itself');
  ok(out.length === 0, 'Stoplight: no request beyond local files: ' + out.join(' '));
  ok(errs.filter(e => !/example\.com|Content Security Policy/.test(e)).length === 0, 'Stoplight: no errors: ' + errs.join(' | '));
  ok((await page.getAttribute('#slHome', 'href')) === main, 'Stoplight: the EchoGuide link opens the local main page');
  await ctx.close();
}
await browser.close();
console.log(bad ? `${bad} of ${n} standalone checks FAILED` : `all ${n} standalone checks pass`);
process.exit(bad ? 1 : 0);
