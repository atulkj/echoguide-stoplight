// Echo Stoplight correction loop (Atul, Dec 1, 2026): proposed wordings and the list of changed sections. Fixed code, no AI.
const fs = require('fs'), path = require('path');
const RT = require('./reporttext.js'), SL = require('./stoplight.js'), PH = require('./reader2/reader.js'), CO = require('./corrections.js');
// the summary statements are physician-page code and are not in the audit release: section 4 runs only where the file is
const SS = fs.existsSync(path.join(__dirname, 'summary-statements.js')) ? require('./summary-statements.js') : null;
const P = require('./structured.js'), SAN = require('./sanitize.js'), INPUTS = require('./inputs.json');
const E = require('./engine.js'), S = require('./summary.js'), REF = require('./reference.json');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
const T = f => fs.readFileSync(path.join(__dirname, '..', 'tests', f), 'utf8').trim();
const values = f => { const r = P.parse(T(f)); return Object.fromEntries(SAN.sanitize({ values: r.used.map(b => ({ id: b.id, value: b.value, unit: b.unit })) }, INPUTS).values.map(v => [v.id, v.value])); };
const lib = t => RT.validate(PH.read(t).reply, t).statements;
const run = (V, t, sex = 'M') => { const r = E.compute({ sex, values: V }, REF, INPUTS); return SL.check(lib(t), r, S.summarize(r, V), V); };
const VERBOSE = process.argv.includes('-v');

// 1) the sample report: every red or yellow item with a definite grade gets a wording, and applying it turns the item green
const V = values('stoplight/sample-meas.txt'), t = T('stoplight/sample-text.txt'), ck = run(V, t);
const flagged = ck.rows.filter(x => x.c === 'red' || x.c === 'yellow');
ok(flagged.length === 3, 'sample: 3 flagged items: ' + flagged.map(x => x.label + ' ' + x.c).join(', '));
for (const row of flagged) {
  const p = CO.propose(row, t, ck.M);
  if (VERBOSE) console.log(row.c, row.label, '|', (row.said || []).map(s => s.q).join(' / '), '=>', JSON.stringify(p.options.map(o => [o.how, o.sentences])), p.why || '');
  ok(p.options.length >= 1, `sample: a wording is proposed for ${row.label}`);
  for (const o of p.options) {
    const nt = CO.apply(t, o.edits).text, ck2 = run(V, nt);
    ok(PH.read(nt).rest.length === 0, `sample: after "${o.sentences.join(' / ')}" the built-in reader still reads every sentence`);
    ok(ck2.rows.filter(x => x.key === row.key).every(x => x.c === 'green'), `sample: ${row.label} is green after "${o.sentences.join(' / ')}"`);
    ok(ck2.counts.red + ck2.counts.yellow === 2, 'sample: the other flagged items are untouched');
  }
}
// 2) nothing proposed without a definite measurement
{
  const tt = '[AORTA]\nNormal ascending aorta size.', c2 = run({ lvef: 60 }, tt), row = c2.rows.find(x => x.nocorr);
  ok(row && CO.propose(row, tt, c2.M).options.length === 0, 'no correlating measurement: no wording proposed');
  const t3 = '[LEFT VENTRICLE]\nNormal left ventricular size.\n[CONCLUSION]\nMildly dilated left ventricle.', c3 = run(V, t3), self = c3.rows.find(x => x.self);
  ok(self && CO.propose(self, t3, c3.M).options.length === 0, 'the text contradicting itself: no wording proposed');
}
// 3) changed sections
{
  const row = flagged.find(x => x.key === 'la_size'), o = CO.propose(row, t, ck.M).options[0], nt = CO.apply(t, o.edits).text, ch = CO.changes(t, nt);
  ok(ch.n === 1 && ch.sections.length === 1 && ch.sections[0].title === 'ATRIA', 'one edit → one changed section (ATRIA): ' + JSON.stringify(ch.sections.map(s => s.title)));
  ok(ch.sections[0].marks[0].was === 'Mildly dilated left atrium.' && /Normal right atrial size\.$/.test(ch.sections[0].text), 'the section is given in full, with what the sentence said before');
  ok(CO.changes(t, t).n === 0, 'no edits → nothing listed');
  const add = CO.changes(t, t.replace('Normal aortic root size.', 'Normal aortic root size. Normal ascending aorta size.'));
  ok(add.n === 1 && add.marks[0].was === null && add.sections[0].title === 'AORTA', 'an added sentence is marked as added');
  const rm = CO.changes(t, t.replace(' Normal right atrial size.', ''));
  ok(rm.n === 1 && rm.removed[0].text === 'Normal right atrial size.' && rm.sections[0].title === 'ATRIA', 'a removed sentence is listed under its section');
}
// 4) summary checklist: "Other significant findings" appears only when the summary carries such lines (Atul, Dec 1)
if (SS) {
  const im0 = SS.impression(lib(t), ck, V);
  ok(/^Other significant findings: left atrium$/.test((im0.checklist.find(c => /^Other significant/.test(c.t)) || {}).t || ''), 'sample: other significant findings lists the left atrium: ' + JSON.stringify(im0.checklist.map(c => c.t)));
  const tn = '[LEFT VENTRICLE]\nNormal left ventricular size. Normal left ventricular systolic function.', im1 = SS.impression(lib(tn), run(V, tn), V);
  ok(!im1.checklist.some(c => /^Other significant/.test(c.t)), 'no such lines → no "Other significant findings" item (never a warning)');
}
console.log(fail ? `${fail} of ${n} correction-loop tests FAILED` : `corrections: all ${n} tests passed`);
process.exit(fail ? 1 : 0);
