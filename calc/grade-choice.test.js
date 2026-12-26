// Echo Stoplight, physician page: "Change grade" (Atul, Dec 8, 2026). The reader chooses the grade; fixed code writes the wording. No AI.
const fs = require('fs'),
  path = require('path');
const RT = require('./reporttext.js'),
  SL = require('./stoplight.js'),
  PH = require('./reader2/reader.js'),
  CO = require('./corrections.js'),
  GC = require('./grade-choice.js');
const P = require('./structured.js'),
  SAN = require('./sanitize.js'),
  INPUTS = require('./inputs.json');
const E = require('./engine.js'),
  S = require('./summary.js'),
  REF = require('./reference.json');
let n = 0,
  fail = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    fail++;
    console.log('FAIL', m);
  }
};
const T = f => fs.readFileSync(path.join(__dirname, '..', 'tests', f), 'utf8').trim();
const values = f => {
  const r = P.parse(T(f));
  return Object.fromEntries(
    SAN.sanitize({ values: r.used.map(b => ({ id: b.id, value: b.value, unit: b.unit })) }, INPUTS).values.map(v => [v.id, v.value])
  );
};
const lib = t => RT.validate(PH.read(t).reply, t).statements;
const run = (V, t, sex = 'M') => {
  const r = E.compute({ sex, values: V }, REF, INPUTS);
  return SL.check(lib(t), r, S.summarize(r, V), V);
};
const VERBOSE = process.argv.includes('-v');
const V = values('stoplight/sample-meas.txt'),
  t = T('stoplight/sample-text.txt'),
  ck = run(V, t);

// 1) every standard sentence is read by the built-in reader as the finding and grade it was written for
const KEYS = [
  'lv_size',
  'rv_size',
  'la_size',
  'ra_size',
  'lv_fn',
  'rv_fn',
  'lv_dd',
  'lv_wall',
  'aorta:root',
  'aorta:ascending',
  ...['aortic', 'mitral', 'tricuspid', 'pulmonic'].map(v => `valve:${v}:regurgitation`),
  ...['aortic', 'mitral', 'tricuspid'].map(v => `valve:${v}:stenosis`)
];
for (const k of KEYS) {
  const L = GC.list(k);
  ok(L && L[1].length >= 4, `${k}: a grade list`);
  for (const [v, label] of L[1]) {
    const s = GC.sentence(k, v),
      st = s ? lib(s) : [];
    if (VERBOSE) console.log(k, v, '=>', s, JSON.stringify(st.map(x => [SL.key(x), x.v])));
    ok(
      s && PH.read(s).rest.length === 0 && st.length === 1 && SL.key(st[0]) === k && st[0].v === v,
      `${k} / ${label}: "${s}" is read as ${k} = ${v}`
    );
    const D = RT.DOMAINS[k.startsWith('valve:') ? 'valve' : k.startsWith('aorta:') ? 'aorta' : k];
    ok(D.v.includes(v), `${k} / ${v} is in the report vocabulary`);
  }
}

// 2) the sample: every row with a grade list offers its grades (green rows too); each grade that gives a wording reads back as chosen,
//    and nothing else in the text changes its reading
let rowsWith = 0,
  built = 0,
  none = [];
for (const row of ck.rows) {
  const o = GC.options(row, ck.M);
  if (!o) continue;
  rowsWith++;
  ok(o.cur && o.list.some(x => x.v === o.cur), `sample ${row.label}: the text's own grade (${o.cur}) is in the list`);
  if (row.c === 'green')
    ok(o.list.find(x => x.v === o.cur).match, `sample ${row.label}: green, so the text's grade is marked as matching the measurements`);
  for (const g of o.list) {
    if (g.v === o.cur) continue;
    const r = GC.regrade(row, t, g.v);
    if (!r) {
      none.push(row.label + ' → ' + g.label);
      continue;
    }
    built++;
    const nt = CO.apply(t, r.edits).text,
      a = lib(t),
      b = lib(nt);
    if (VERBOSE) console.log(row.label, '→', g.label, '|', r.how, '|', r.sentences.join(' / '));
    ok(PH.read(nt).rest.length === 0, `sample ${row.label} → ${g.label}: every sentence is still read`);
    ok(
      b.filter(s => SL.key(s) === row.key && s.v !== 'number').every(s => s.v === g.v),
      `sample ${row.label} → ${g.label}: the finding reads ${g.v} everywhere it is stated`
    );
    const other = L =>
      L.filter(s => SL.key(s) !== row.key)
        .map(s => SL.key(s) + '=' + s.v)
        .sort()
        .join('|');
    ok(other(a) === other(b), `sample ${row.label} → ${g.label}: the other findings read as before`);
    // the measurements never change: the same M, and the comparison follows the chosen grade
    const c2 = run(V, nt),
      r2 = c2.rows.filter(x => x.key === row.key && (x.said || []).some(s => s.v !== 'number'));
    ok(
      r2.length && r2.every(x => (x.c === 'green') === g.match || x.c === 'grey'),
      `sample ${row.label} → ${g.label}: ${g.match ? 'agrees with' : 'differs from'} the measurements, as the list said`
    );
  }
}
ok(rowsWith >= 9, 'sample: at least 9 rows can have their grade changed, got ' + rowsWith);
if (VERBOSE || none.length) console.log(`no wording for ${none.length} of ${none.length + built}:`, none.join('; '));
ok(none.length === 0, 'sample: every grade of every row gets a wording');

// 3) the author's own words are kept when only the grade word changes
{
  const tt = '[ATRIA]\nThe left atrium is mildly dilated.',
    c = run(V, tt),
    row = c.rows.find(x => x.key === 'la_size');
  const r = row && GC.regrade(row, tt, 'severe');
  ok(
    r && r.how === 'swap' && r.sentences[0] === 'The left atrium is severely dilated.',
    'own words kept: ' + (r ? r.sentences[0] : 'none')
  );
}
// 4) a sentence carrying two findings: the other finding is kept as it was
{
  const tt = '[RIGHT VENTRICLE]\nNormal right ventricular size and systolic function.',
    c = run(V, tt),
    row = c.rows.find(x => x.key === 'rv_size');
  const r = row && GC.regrade(row, tt, 'moderate');
  ok(r, 'two findings in one sentence: a wording is built');
  if (r) {
    const b = lib(CO.apply(tt, r.edits).text);
    ok(
      b.some(s => s.d === 'rv_size' && s.v === 'moderate') && b.some(s => s.d === 'rv_fn' && s.v === 'normal') && b.length === 2,
      'two findings: size moderate, function still normal: ' + r.sentences.join(' / ')
    );
  }
}
// 5) no list for findings without grades to choose (RVSP number, whole study)
for (const row of ck.rows.filter(x => /^(rvsp|global|valves_all|peri_eff)/.test(x.key)))
  ok(!GC.options(row, ck.M), `${row.label}: no grade list`);
// 6) a finding the text doesn't mention (Add statement; Atul, Dec 12): a grade list, and the chosen grade's standard sentence is
//    added at the end of its section, read by the built-in reader as that grade
{
  const V2 = Object.assign({}, V, { ao_asc: 4.2 }),
    tt = '[LEFT VENTRICLE]\nNormal left ventricular size.\n\n[AORTA AND AV]\nTrileaflet aortic valve. No aortic stenosis.',
    c = run(V2, tt),
    row = c.rows.find(x => x.key === 'aorta:ascending' && x.missing);
  ok(row, 'ascending aorta not in the text: an Add statement row');
  const go = row && GC.options(row, c.M);
  ok(go && go.cur === null && go.list.length === 6, 'Add statement: the aorta grade list is offered');
  ok(go && go.list.some(g => g.match), 'Add statement: a grade is marked as matching the measurements');
  for (const g of go ? go.list : []) {
    const r = GC.regrade(row, tt, g.v);
    ok(r && r.how === 'add' && r.section === 'AORTA AND AV', `Add statement → ${g.label}: added to AORTA AND AV`);
    if (!r) continue;
    const nt = CO.apply(tt, r.edits).text,
      st = lib(nt).filter(s => SL.key(s) === row.key);
    ok(st.length === 1 && st[0].v === g.v, `Add statement → ${g.label}: read back as ${g.v}: ${r.sentences[0]}`);
    ok(nt.startsWith(tt.slice(0, r.edits[0].start)), `Add statement → ${g.label}: the rest of the text is unchanged`);
  }
}
// 7) abnormal without a single grade (Atul, Dec 25; C48): only the grades that a measurement gives, and the word without a grade, are marked
for (const [name, key, V7, want] of [
  ['LV 80 mL/m² (mild) and 35 mm/m² (moderate)', 'lv_size', { lvedv_i: 80, lvidd_i: 3.5 }, 'mild,moderate,dilated'],
  ['TAPSE 12 mm (moderate) and S′ 4 cm/s (severe)', 'rv_fn', { tapse: 1.2, rv_s: 4 }, 'moderate,severe,reduced'],
  ['eccentric, mass index 120 g/m² (mild)', 'lv_wall', { lvmass_lin_i: 120, rwt: 0.3, ivsd: 1.0 }, 'lvh_mild,lvh,eccentric_lvh']
]) {
  const c = run(V7, '[OTHER]\nNo pericardial effusion.'),
    row = c.rows.find(x => x.key === key && x.missing),
    go = row && GC.options(row, c.M),
    marks = go ? go.list.filter(g => g.match).map(g => g.v) : [];
  ok(marks.join() === want, `${name}: marked ${marks.join(', ')}`);
}
// 8) a range in the text ("mildly to moderately dilated"; Atul, Dec 25; C49) is none of the grades of a chamber's list, so none is marked as in
//    the text now, and it is kept as written when another finding in its sentence is regraded
{
  const tt = '[ATRIA]\nThe left atrium is mildly to moderately dilated.',
    c = run({ lavi: 38 }, tt),
    row = c.rows.find(x => x.key === 'la_size'),
    go = GC.options(row, c.M);
  ok(row.c === 'green' && go && !go.list.some(g => g.v === go.cur), `range: no grade is marked as in the text now (${go && go.cur})`);
  ok(
    go.list
      .filter(g => g.match)
      .map(g => g.v)
      .join() === 'mild,dilated',
    'range: only the measured grade matches the measurements'
  );
  const r = GC.regrade(row, tt, 'moderate');
  ok(r && r.sentences[0] === 'Moderately dilated left atrium.', 'range → moderate: ' + (r && r.sentences[0]));
  const t2 = '[RIGHT VENTRICLE]\nMildly to moderately dilated right ventricle with mildly reduced systolic function.',
    c2 = run({ rv_basal: 4.3, tapse: 1.2 }, t2),
    r2 = GC.regrade(
      c2.rows.find(x => x.key === 'rv_fn'),
      t2,
      'moderate'
    );
  ok(
    r2 &&
      r2.sentences.join(' ') === 'Mildly to moderately dilated right ventricle. Moderately reduced right ventricular systolic function.',
    'the range beside a regraded finding stays: ' + (r2 && r2.sentences.join(' '))
  );
}

console.log(fail ? `${fail} of ${n} grade-choice checks FAILED` : `all ${n} grade-choice checks passed`);
process.exit(fail ? 1 : 0);
