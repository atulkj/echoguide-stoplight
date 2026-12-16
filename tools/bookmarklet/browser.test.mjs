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
  ok(c === 'Height: 170 cm\nWeight: 70 kg\nBSA: 1.81 m2\nHR: 64 bpm\nBlood pressure: 120/80 mmHg\n\nINTERPRETATION SUMMARY\nNormal left ventricular size and systolic function.\n\nLEFT VENTRICLE:\nThe left ventricle is normal in size. LVEF 60%.\n\nMITRAL VALVE:\nMild mitral regurgitation.\n\nLVIDd: 4.8 cm\nEF(MOD-bp): 60 %', 'IntelliSpace: the copy, character for character (the same as before Dec 16): ' + JSON.stringify(c));
  const sp = ST.splitISCV(c);
  ok(sp && /LVIDd/.test(sp.measurements) && /normal in size/.test(sp.text), 'IntelliSpace: Echo Stoplight splits the paste into measurements and text');
}
// 4. IntelliSpace report with no summary and no clinical heading: the report text is not read
{
  const r = await click(iscv, 'copy-for-echo-stoplight-iscv.bookmark.txt', '<html><body><pre>Patient: TESTPERSON, ALEX\nMRN: 7654321\nLVIDd 4.8 cm, normal.\n</pre></body></html>');
  ok(!LEAK.test(r.copied || '') && !/LVIDd/.test(r.copied || '') && /NOT found/.test(r.note), 'IntelliSpace: no heading → no report text, and it says so');
}
// 5 to 12: Atul, Dec 16, 2026 ("its cutting off and not bringing in measurements sometimes"; his paste held the side-panel
// values and two "margin-bottom: 0.9em;" lines). Every report below is made up.
// runs the IntelliSpace bookmark on a page with several report frames: frames = [[iframe attributes, frame html], …]
async function clickFrames(frames, outer) {
  const page = await browser.newPage();
  const tags = frames.map((f, i) => `<iframe id="f${i}" ${f[0]}></iframe>`).join('');
  await page.setContent(iscv.replace('<iframe id="rv"></iframe>', outer ? outer.replace('FRAMES', tags) : tags));
  await page.evaluate(hs => hs.forEach((h, i) => { const d = document.getElementById('f' + i).contentDocument; d.open(); d.write(h); d.close(); }), frames.map(f => f[1]));
  await page.evaluate(() => { window.__copied = null; document.execCommand = c => { if (c === 'copy') window.__copied = document.activeElement.value; return true; }; });
  await page.evaluate(bookmark('copy-for-echo-stoplight-iscv.bookmark.txt'));
  const copied = (await page.evaluate(() => window.__copied)) || '', note = await page.evaluate(() => document.body.lastElementChild.textContent);
  await page.close();
  return { copied, note };
}
const VITALS = 'Height: 170 cm\nWeight: 70 kg\nBSA: 1.81 m2\nHR: 64 bpm\nBlood pressure: 120/80 mmHg';
// a report laid out as HTML, with its style sheet inside the body (as a report viewer writes it) and the measurement
// table after the text: the stress-echo layout. `mr` tells two copies apart.
const styled = (mr, bodyAttr) => `<html><head><title>Report</title></head><body ${bodyAttr || ''}>
<div class="hdr">Patient: TESTPERSON, ALEX</div>
<div class="hdr">MRN: 7654321</div>
<div class="sec"><b>INTERPRETATION SUMMARY</b></div>
<style>
.sec {
  margin-bottom: 0.9em;
}
p {
  margin-bottom: 0.9em;
}
.signature { color: gray; }
</style>
<p>Normal left ventricular size and systolic function.</p>
<div class="sec"><b>LEFT VENTRICLE:</b></div>
<p>The left ventricle is normal in size. LVEF 60%.</p>
<div class="sec"><b>MITRAL VALVE:</b></div>
<p>${mr || 'Mild'} mitral regurgitation.</p>
<div class="sec"><b>LEFT VENTRICLE</b></div>
<table><tr><td>LVIDd: 4.8 cm</td><td>IVSd: 0.9 cm</td></tr>
<tr><td>EF(MOD-bp): 60 %</td><td>LVPWd: 0.9 cm</td></tr></table>
<div class="signature">Electronically Signed by Dr. Example 02-Jan-2026</div>
</body></html>`;
const reads = (c, label, mr) => {
  ok(!/margin|[{}]|signature/.test(c), `${label}: no style sheet text: ` + JSON.stringify(c));
  ok(!LEAK.test(c), `${label}: no patient header or signature: ` + JSON.stringify(c));
  const sp = ST.splitISCV(c), m = sp ? ST.parse(sp.measurements) : null;
  ok(m && ['LVIDd', 'IVSd', 'EF(MOD-bp)', 'LVPWd'].every(k => m.blocks.some(b => b.label === k && b.status === 'used')), `${label}: the four measurements come through: ` + JSON.stringify(sp && sp.measurements));
  ok(sp && /normal in size/.test(sp.text) && new RegExp((mr || 'Mild') + ' mitral regurgitation').test(sp.text), `${label}: report text kept`);
};
// 5. the styled report shown on screen: read as before
{
  const r = await clickFrames([['', styled()]]);
  reads(r.copied, 'IntelliSpace (styled report, shown)');
  ok(/Copied the report text with 4 measurement lines and 5 of 5 side-panel values/.test(r.note), 'IntelliSpace: the note counts the measurement lines: ' + r.note);
}
// 6. the report's page is not laid out on screen: the browser would give the raw text (style lines, table run together), so
// it is not read, and the note says to open the report. Each way a page can be off screen without being laid out.
for (const [label, attr, outer, bodyAttr] of [
  ['frame display:none', 'style="display:none"'],
  ['frame hidden attribute', 'hidden'],
  ['frame in a hidden panel', '', '<div style="display:none">FRAMES</div>'],
  ['frame in a closed <details>', '', '<details><summary>Report</summary>FRAMES</details>'],
  ['body hidden while the page loads', '', '', 'style="display:none"'],
  ['body with the hidden attribute', '', '', 'hidden']
]) {
  const r = await clickFrames([[attr, styled('Mild', bodyAttr)]], outer);
  ok(r.copied === VITALS && /Report NOT copied: it is not showing on screen/.test(r.note) && /only 5 of 5 side-panel values/.test(r.note), `IntelliSpace (${label}): the report is not read, the side-panel values are, and the note says why: ` + JSON.stringify(r.copied) + ' / ' + r.note);
}
// 7. a hidden copy of a report earlier on the page than the report on screen: the one on screen is read
// (before, the hidden one was taken: its raw text, and possibly another report)
for (const hidden of ['style="display:none"', 'hidden']) {
  const r = await clickFrames([[hidden, styled('Severe')], ['', styled('Mild')]]);
  reads(r.copied, 'IntelliSpace (hidden copy first, ' + hidden + ')', 'Mild');
  ok(!/Severe/.test(r.copied), 'IntelliSpace: nothing from the hidden copy');
}
// 8. frames that are laid out but out of sight (off screen, zero size, visibility hidden, transparent) and a body with
// display:contents have their own innerText and are read as before
for (const [label, attr, bodyAttr] of [
  ['off screen', 'style="position:absolute;left:-9999px"'],
  ['zero size', 'style="width:0;height:0;border:0"'],
  ['visibility hidden', 'style="visibility:hidden"'],
  ['transparent', 'style="opacity:0"'],
  ['body display:contents', '', 'style="display:contents"']
]) reads((await clickFrames([[attr, styled('Mild', bodyAttr)]])).copied, `IntelliSpace (${label})`);
// 9. the resting-echo layout: the measurement tables sit ABOVE the summary heading, under the patient header, and the
// signature block is at the end. Nothing above the heading is read and nothing from the signature line down (Atul,
// Dec 16, 2026: "keep old boundary no reading above summary"), so the copy is the report text alone, and the note says how
// few measurement lines it holds.
const HEAD9 = ['Patient: TESTPERSON, ALEX', 'MRN: 7654321', 'DOB: 01-Jan-1950', 'Age: 76 years', 'Study Date: 02-Jan-2026, 2:12 PM', 'Referring: Dr. Example', 'Performed By: Sonographer Example',
  'TESTPERSON ALEX 76 y M Height: 170 cm', 'Height: 170 cm', 'Weight: 70 kg', 'BSA: 1.81 m2', 'BP: 120/80 mmHg'];
const TEXT9 = ['INTERPRETATION SUMMARY:', '1. Normal left ventricular size and systolic function.', '', 'LEFT VENTRICLE:', 'The left ventricle is normal in size. LVEF 60%.', 'MITRAL VALVE:', 'Mild mitral regurgitation.', '', 'RWT:  0.38'];
const restingFrame = `<html><body><pre>${[...HEAD9,
  'LEFT VENTRICLE', 'LVIDd (F 3.8-5.2: M 4.2-5.8):  4.80 cm', 'IVSd (F 0.6-0.9: M 0.6-1.0):  0.90 cm\tLVPWd (F 0.6-0.9: M 0.6-1.0):  0.90 cm', 'EF(MOD-bp):  60.00 %', 'LV mass(C)dI:  80.00 grams/m²',
  'LV DIASTOLIC FUNCTION/LEFT ATRIUM', 'MV E max vel:  80.00 cm/sec', 'MV E/A:  1.20', 'MV dec time:  0.20 sec', 'AORTIC VALVE', 'DVI:  0.80', '',
  ...TEXT9, '', 'Reading Physician', '', 'Example, Doctor', 'Electronically Signed by Dr. Example 02-Jan-2026 14:12', 'TR max vel:  2.40 m/sec', ''].join('\n')}</pre></body></html>`;
{
  const r = await clickFrames([['', restingFrame]]);
  const c = r.copied;
  ok(c === VITALS + '\n\n' + TEXT9.join('\n'), 'IntelliSpace (tables above the summary): the copy is the side-panel values and the report text from the heading to the signature, nothing else: ' + JSON.stringify(c));
  ok(!LEAK.test(c) && !/LVIDd|IVSd|EF\(MOD|MV E|DVI|TR max vel|Age|Study|Referring|Performed|Reading Physician|Example|7654321/.test(c), 'IntelliSpace (tables above the summary): nothing above the heading or below the signature line is read: ' + JSON.stringify(c));
  ok(/Copied the report text with 1 measurement line and 5 of 5/.test(r.note), 'IntelliSpace (tables above the summary): the note counts the one measurement line in the text: ' + r.note);
  const sp = ST.splitISCV(c);
  ok(sp && sp.count === 1 && sp.style === 0, 'IntelliSpace (tables above the summary): Echo Stoplight counts one measurement line, so its note shows: ' + JSON.stringify(sp && [sp.count, sp.style]));
}
// 10. a report with no measurement line at all: copied, and the note says none was found
{
  const r = await clickFrames([['', '<html><body><pre>INTERPRETATION SUMMARY\nNormal left ventricular size and systolic function.\n\nLEFT VENTRICLE:\nThe left ventricle is normal in size.\n</pre></body></html>']]);
  ok(/normal in size/.test(r.copied) && /but NO measurements were found in it/.test(r.note), 'IntelliSpace: a copy with no measurement line says so: ' + r.note);
}
await browser.close();
console.log(bad ? `${bad} of ${n} bookmark browser checks FAILED` : `all ${n} bookmark browser checks pass`);
process.exit(bad ? 1 : 0);
