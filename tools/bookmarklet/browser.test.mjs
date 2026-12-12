// Browser test of the two "Copy for Echo Stoplight" bookmarks (code review, Dec 5, 2026). Runs the built one-line
// bookmarks (the text a user drags to the bookmarks bar) in headless Chromium on made-up mock pages shaped like the
// Cerebrum measurement page and the IntelliSpace report page, and checks what reaches the clipboard: the measurements
// and report text, and never the patient header, a personal-titled box, a hidden box or the signature block.
// Every name and number below is invented. Needs Playwright (not part of tests/run_all.sh):
//   node tools/bookmarklet/browser.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..');
const { chromium } = require('playwright');
const RT = require(path.join(root, 'calc', 'reporttext.js')), ST = require(path.join(root, 'calc', 'structured.js'));
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const bookmark = f => decodeURIComponent(fs.readFileSync(path.join(here, f), 'utf8').trim().replace(/^javascript:/, ''));

const HEADER = '<div id="hdr">Patient: TESTPERSON, ALEX &nbsp; MRN: 7654321 &nbsp; DOB: 01-Jan-1950 &nbsp; Referring: Dr. Example</div>';
const LEAK = /TESTPERSON|ALEX|7654321|01-Jan-1950|Dr\. Example|Signed/;

const cerebrum = `<!doctype html><html><body>${HEADER}
<input id="txtPatientName" value="TESTPERSON, ALEX">
<table>
<tr><td>LVIDd - 1613 (mm)</td><td><input id="txtVal_1_1613" value="48"></td></tr>
<tr><td>LVIDd - 1613 (mm)</td><td><input id="txtVal_2_1613" value="99"></td></tr>
<tr><td>IVSd - 1612 (mm)</td><td><input id="txtVal_3_1612" value="9"></td></tr>
<tr><td>LVPWd - 1617 (mm)</td><td><input id="txtVal_4_1617" value=""></td></tr>
<tr style="display:none"><td>Hidden - 1620 (mm)</td><td><input id="txtVal_5_1620" value="77"></td></tr>
</table>
<div><label for="txtReportPhrase_1">LEFT VENTRICLE:</label><textarea id="txtReportPhrase_1">The left ventricle is normal in size. LVEF 60%.</textarea></div>
<div><label for="txtReportPhrase_2">MITRAL VALVE</label><textarea id="txtReportPhrase_2">Mild mitral regurgitation.</textarea></div>
<div><label for="txtReportPhrase_3">Patient name</label><textarea id="txtReportPhrase_3">TESTPERSON, ALEX</textarea></div>
<div><label for="txtReportPhrase_4">AORTA</label><textarea id="txtReportPhrase_4"></textarea></div>
<textarea id="notes">Private note about ALEX</textarea>
</body></html>`;

const iscvFrame = `<html><body><pre>${'Patient: TESTPERSON, ALEX\nMRN: 7654321\nDOB: 01-Jan-1950\nPerformed By: Sonographer Example\n\nINTERPRETATION SUMMARY\nNormal left ventricular size and systolic function.\n\nLEFT VENTRICLE:\nThe left ventricle is normal in size. LVEF 60%.\nMRN: 7654321\n\nMITRAL VALVE:\nMild mitral regurgitation.\n\nLVIDd: 4.8 cm\nEF(MOD-bp): 60 %\n\nElectronically Signed by Dr. Example 02-Jan-2026\nReading Physician: Dr. Example\n'}</pre></body></html>`;
const iscv = `<!doctype html><html><body>${HEADER}
<input data-test-id="InformationTabPatientHeightNumberField" value="170">
<input data-test-id="InformationTabPatientWeightNumberField" value="70">
<input data-test-id="InformationTabBSANumberField" value="1.81">
<input data-test-id="heartRateBPM" value="64">
<input data-test-id="systolicPressure" value="120"><input data-test-id="diastolicPressure" value="80">
<input data-test-id="InformationTabPatientNameField" value="TESTPERSON, ALEX">
<iframe id="rv"></iframe>
</body></html>`;

const browser = await chromium.launch();
// runs the bookmark on the page and returns what it copied (the copy call is caught; nothing else is changed)
async function click(html, file, frameHtml) {
  const page = await browser.newPage();
  const sent = [];
  page.on('request', r => { if (!/^(about|data):/.test(r.url())) sent.push(r.url()); });
  await page.setContent(html);
  if (frameHtml) await page.evaluate(h => { const d = document.getElementById('rv').contentDocument; d.open(); d.write(h); d.close(); }, frameHtml);
  await page.evaluate(() => { window.__copied = null; document.execCommand = c => { if (c === 'copy') window.__copied = document.activeElement.value; return true; }; });
  await page.evaluate(bookmark(file));
  const copied = await page.evaluate(() => window.__copied), note = await page.evaluate(() => document.body.lastElementChild.textContent);
  await page.close();
  return { copied, note, sent };
}

// 1. Cerebrum
{
  const r = await click(cerebrum, 'copy-for-echo-stoplight.bookmark.txt');
  const c = r.copied || '';
  ok(c.includes('LVIDd - 1613 (mm)\n48') && c.includes('IVSd - 1612 (mm)\n9'), 'Cerebrum: measurements copied as label, code, unit and value');
  ok(!/\n99\b/.test(c), 'Cerebrum: only the first value of a code');
  ok(!c.includes('1617') && !c.includes('1620') && !/\n77\b/.test(c), 'Cerebrum: empty and hidden boxes are not copied');
  ok(c.includes('=== Report text (Echo Stoplight) ===') && c.includes('[LEFT VENTRICLE]\nThe left ventricle is normal in size. LVEF 60%.') && c.includes('[MITRAL VALVE]\nMild mitral regurgitation.'), 'Cerebrum: text boxes under their section titles');
  ok(!LEAK.test(c) && !/Private note|Patient name|AORTA/.test(c), 'Cerebrum: no patient header, personal-titled box, other box or empty section: ' + c);
  ok(/Copied 2 measurements and 2 text boxes/.test(r.note), 'Cerebrum: the note says what was copied: ' + r.note);
  ok(r.sent.length === 0, 'Cerebrum: no network request');
  const sp = RT.split(c);
  ok(sp && ST.parse(sp.measurements).used.length === 2 && /normal in size/.test(sp.text), 'Cerebrum: Echo Stoplight splits the paste and reads both measurements');
}
// 2. Cerebrum page with nothing on it
{
  const r = await click('<!doctype html><html><body>' + HEADER + '</body></html>', 'copy-for-echo-stoplight.bookmark.txt');
  ok(!r.copied && /No measurements or report text found/.test(r.note), 'Cerebrum: an unrelated page copies nothing');
}
// 3. IntelliSpace
{
  const r = await click(iscv, 'copy-for-echo-stoplight-iscv.bookmark.txt', iscvFrame);
  const c = r.copied || '';
  ok(c.startsWith('Height: 170 cm\nWeight: 70 kg\nBSA: 1.81 m2\nHR: 64 bpm\nBlood pressure: 120/80 mmHg'), 'IntelliSpace: the six side-panel values');
  ok(/INTERPRETATION SUMMARY/.test(c) && /LVEF 60%/.test(c) && /Mild mitral regurgitation/.test(c) && /LVIDd: 4.8 cm/.test(c), 'IntelliSpace: report text from the summary on');
  ok(!LEAK.test(c) && !/Sonographer|Reading Physician/.test(c), 'IntelliSpace: no patient header, no header line inside the text, no signature block: ' + c);
  ok(r.sent.length === 0, 'IntelliSpace: no network request');
  const sp = ST.splitISCV(c);
  ok(sp && /LVIDd/.test(sp.measurements) && /normal in size/.test(sp.text), 'IntelliSpace: Echo Stoplight splits the paste into measurements and text');
}
// 4. IntelliSpace report with no summary and no clinical heading: the report text is not read
{
  const r = await click(iscv, 'copy-for-echo-stoplight-iscv.bookmark.txt', '<html><body><pre>Patient: TESTPERSON, ALEX\nMRN: 7654321\nLVIDd 4.8 cm, normal.\n</pre></body></html>');
  ok(!LEAK.test(r.copied || '') && !/LVIDd/.test(r.copied || '') && /NOT found/.test(r.note), 'IntelliSpace: no heading → no report text, and it says so');
}
await browser.close();
console.log(bad ? `${bad} of ${n} bookmark browser checks FAILED` : `all ${n} bookmark browser checks pass`);
process.exit(bad ? 1 : 0);
