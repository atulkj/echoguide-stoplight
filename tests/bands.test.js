// Compares the calculator's grader (calc/classify.js) with the independent oracle (tests/oracle.py)
// on every printed cut-off, just either side of it, and half a printed step either side.
const path = require('path');
const R = require('../calc/classify.js');
const REF = require('../calc/reference.json');
const cases = require('./generated/band_cases.json');

const rows = {};
for (const t of REF.tables) for (const r of t.rows) if (r.id) rows[`${t.id}.${r.id}`] = r;
for (const v of REF.valves) for (const r of v.rows || []) rows[`valve.${v.id}.${r.id}`] = r;

let fail = 0;
const bad = [];
for (const c of cases) {
  const row = rows[c.row];
  const res = R.classify(row, c.key === '*' ? undefined : c.key, c.x);
  const got = res.status === 'graded' || res.status === 'boundary' || res.status === 'outside' ? res.status : 'ungraded';
  const gotGrades = (res.grades || []).slice().sort();
  const ok = got === c.status && JSON.stringify(gotGrades) === JSON.stringify(c.grades);
  if (!ok) { fail++; if (bad.length < 25) bad.push(`${c.row}[${c.key}] x=${c.x}: calculator ${got} ${gotGrades} | oracle ${c.status} ${c.grades}`); }
}
bad.forEach(b => console.log('FAIL', b));
console.log(fail ? `${fail}/${cases.length} cut-off cases disagree with the oracle` : `all ${cases.length} cut-off cases agree with the independent oracle`);
process.exit(fail ? 1 : 0);
