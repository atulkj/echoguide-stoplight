// Opens the downloadable Echo Stoplight (dist/echo-stoplight.html) as a local file in headless Chromium and checks that
// it works, that its reference cards open in place of the ASE images, and that nothing leaves the computer.
// Needs Playwright. Usage: node tools/release/stoplight-release.test.mjs /path/to/dist
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = path.resolve(process.argv[2] || 'dist');
let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', m);
  }
};
ok(fs.existsSync(path.join(dir, 'echo-stoplight.html')) && fs.existsSync(path.join(dir, 'privacy.html')), 'the release files are there');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
const errs = [],
  out = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => m.type() === 'error' && errs.push(m.text()));
page.on('request', r => {
  if (!/^(file|data|blob):/.test(r.url())) out.push(r.url());
});
await page.goto('file://' + path.join(dir, 'echo-stoplight.html'));
await page.waitForTimeout(500);
await page.click('text=I agree').catch(() => ok(false, 'terms of use did not open'));
await page.waitForTimeout(300);
await page.click('[data-sw] >> text=Cerebrum');
await page.click('[data-ssready]');
await page.click('#slSample');
ok(
  await page.waitForSelector('.wstabs').then(
    () => true,
    () => false
  ),
  'the sample report is checked'
);
await page.click('.wsseg >> text=Detailed');
await page.click('[data-ase] >> visible=true >> nth=0');
ok(
  await page.waitForSelector('#slAse .rc table').then(
    () => true,
    () => false
  ),
  'an ASE table button opens a reference card with a table'
);
ok((await page.locator('#slAse img').count()) === 0, 'the reference card loads no image');
ok(/Typed by EchoGuide from/.test(await page.textContent('#slAse .rc')), 'the card says it is a typed copy');
// this study on the card (Dec 15, 2026): the sample's LV values are marked where the calculator placed them
ok(
  (await page.locator('#slAse .rc-study').count()) === 1 && (await page.locator('#slAse td.rc-hit').count()) > 0,
  'a card opened from Detailed analysis shows this study, with marked cells'
);
ok(
  await page.evaluate(() => {
    const marked = [...document.querySelectorAll('#slAse tr.rc-has')].filter(tr => tr.querySelector('td.rc-hit')).length;
    const valued = [...document.querySelectorAll('#slAse tr.rc-has')].length;
    return valued > 0 && marked <= valued && document.querySelectorAll('#slAse tr.rc-no td.rc-hit').length === 0;
  }),
  'no cell is marked on a row with no value'
);
await page.click('#slAse .rc table');
ok(await page.isVisible('#slAse .rc'), 'a click inside the card leaves it open');
await page.keyboard.press('Escape');
ok(!(await page.isVisible('#slAse')), 'Esc closes the card');
// every figure Stoplight can open has a card
const cards = await page.evaluate(() => {
  const L = window.EchoLocal.cards;
  return window.EchoData.images.map(f => {
    const t = f.replace(/-\d+\.\w+$/, ''),
      i = Number(/-(\d+)\./.exec(f)[1]) - 1,
      m = L.topics[t] || {};
    return [f, window.EchoRefCards.html(f, { ref: m.ref, url: m.url, cap: (m.caps || [])[i], credit: (m.credits || [])[i], pics: L.pics })];
  });
});
const missing = cards.filter(([, h]) => /not included in the download/.test(h)).map(([f]) => f);
ok(
  missing.join() === 'lv-regional-wall-segments-2.jpg',
  'every figure has a card except the coronary territories figure: ' + missing.join(', ')
);
ok(cards.find(([f]) => f === 'aortic-stenosis-2.png')[1].includes('CC BY 4.0'), 'the ESC/EACTS flowchart is shown with its CC BY credit');
ok((await page.getAttribute('#slHome', 'href')) === 'https://echoguide.ca/', 'the EchoGuide link goes to the website');
ok(
  await page.evaluate(() =>
    fetch('https://example.com/').then(
      () => false,
      () => true
    )
  ),
  'a request to another address is blocked by the page itself'
);
ok(out.length === 0, 'no request beyond the local file: ' + out.join(' '));
ok(errs.filter(e => !/example\.com|Content Security Policy/.test(e)).length === 0, 'no errors: ' + errs.join(' | '));
// the privacy page
const pv = await ctx.newPage();
await pv.goto('file://' + path.join(dir, 'privacy.html'));
ok(
  /downloaded copy/.test(await pv.textContent('h1')) && /What the bookmarks read/.test(await pv.textContent('main')),
  'the privacy page opens and covers the bookmarks'
);
await browser.close();
console.log(bad ? `${bad} of ${n} release checks FAILED` : `all ${n} release checks pass`);
process.exit(bad ? 1 : 0);
