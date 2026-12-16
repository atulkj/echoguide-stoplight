/* The ESC/EACTS AS flowchart's LVEF step (Dec 16, 2026): the reader's ≥50% / <50% answer reaches only that step.
   Made-up values only. */
const assert = require('assert');
const E = require('./engine.js'),
  REF = require('./reference.json'),
  SUM = require('./summary.js');
global.window = {};
require('../src/stoplight-efstep.js');
const EF = global.window.EchoSLEfStep;
let n = 0;
const eq = (a, b, w) => {
  n++;
  assert.deepStrictEqual(a, b, w);
};
const base = { sex: 'F', values: { av_vmax: 2.61, av_meangrad: 18, ava: 0.97, svi: 34.3, height: 165, weight: 70 } };
const items = s => E.compute(s, REF).groups.flatMap(g => g.items);
const as = (s, id) => items(s).find(i => i.id === id);
// no LVEF: both rows stop and ask
eq(as(base, 'as:verdict').message, 'Low-flow, low-gradient AS – not graded', 'stops');
eq([as(base, 'as:verdict').askEf, as(base, 'as:esc').askEf], [true, true], 'both ask');
// the answer decides the step and is labelled
for (const [cat, msg] of [
  ['ge50', 'Consider paradoxical low-flow, low-gradient severe AS'],
  ['lt50', 'Consider classical low-flow, low-gradient severe AS (or pseudo-severe AS)']
]) {
  const s = Object.assign({}, base, { efCat: { cat, from: '' } });
  for (const id of ['as:verdict', 'as:esc']) {
    const it = as(s, id);
    eq(it.message, msg, id + ' ' + cat);
    eq(it.efYou, true, id + ' tagged');
    eq(/supplied by you; not a measurement/.test(it.how), true, id + ' says so');
  }
  // nothing else changes: same items apart from the two AS rows, no LVEF anywhere, Simplified the same
  const a = items(base).filter(i => !/^as:(verdict|esc)$/.test(i.id)),
    b = items(s).filter(i => !/^as:(verdict|esc)$/.test(i.id));
  eq(JSON.stringify(b), JSON.stringify(a), 'other items unchanged ' + cat);
  eq(
    b.some(i => i.id === 'lvef'),
    false,
    'no LVEF item'
  );
  const rows = x => SUM.summarize(E.compute(x, REF), x.values).filter(r => r.key !== 'valves');
  eq(JSON.stringify(rows(s)), JSON.stringify(rows(base)), 'Simplified rows unchanged ' + cat);
}
// a measured LVEF wins over the answer
const m = Object.assign({}, base, { values: Object.assign({}, base.values, { lvef: 45 }), efCat: { cat: 'ge50' } });
eq(as(m, 'as:verdict').message, 'Consider classical low-flow, low-gradient severe AS (or pseudo-severe AS)', 'measured wins');
eq(!!as(m, 'as:verdict').efYou, false, 'measured: no tag');
// an unknown answer is ignored
eq(
  as(Object.assign({}, base, { efCat: { cat: 'x' } }), 'as:verdict').message,
  'Low-flow, low-gradient AS – not graded',
  'bad answer ignored'
);
// the report text's side of 50%
const st = (v, extra) => Object.assign({ d: 'lv_fn', v, q: 'q ' + v }, extra || {});
eq(EF.textCat([st('normal')]), { cat: 'ge50', q: 'q normal' }, 'normal');
eq(EF.textCat([st('hyperdynamic')]).cat, 'ge50', 'hyperdynamic');
eq(EF.textCat([st('moderate')]).cat, 'lt50', 'moderate');
eq(EF.textCat([st('severe')]).cat, 'lt50', 'severe');
for (const v of ['mild', 'reduced', 'low_normal']) eq(EF.textCat([st(v)]), null, v + ' not offered');
eq(EF.textCat([st('number', { n: [60, 65] })]).cat, 'ge50', 'number ≥50');
eq(EF.textCat([st('number', { n: [35, 40] })]).cat, 'lt50', 'number <50');
eq(EF.textCat([st('number', { n: [45, 55] })]), null, 'range across 50');
eq(EF.textCat([st('normal'), st('moderate')]), null, 'text disagrees with itself');
eq(EF.textCat([st('normal', { stress: true })]), null, 'stress ignored');
eq(EF.textCat([]), null, 'no statement');
// a text answer lapses when the text no longer gives it
eq(EF.state({ cat: 'ge50', how: 'text', q: 'q normal' }, [st('normal')]).cat, 'ge50', 'text kept');
eq(EF.state({ cat: 'ge50', how: 'text', q: 'q normal' }, [st('moderate')]), null, 'text lapses');
eq(EF.state({ cat: 'lt50', how: 'chose' }, []).cat, 'lt50', 'choice kept');
console.log(`efstep: ${n} checks passed`);
