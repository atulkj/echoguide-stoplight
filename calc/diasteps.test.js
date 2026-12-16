// The diastolic chart step by step (reading test page, Dec 15, 2026): the block in src/stoplight-diasteps.js is display only,
// so every value, yes/no and badge in it must be the calculator's. This runs the engine over a grid of made-up diastolic
// measurements and checks (1) the trace's step items agree with the engine's own Step 1–2 result, recounted here
// independently from the printed cut-offs, and (2) the block shows the same screen, LA pressure and grade words as the
// ordinary rows it stands in for. Run: node calc/diasteps.test.js
const E = require('./engine.js'),
  REF = require('./reference.json'),
  INPUTS = require('./inputs.json');
global.window = {};
require('../src/stoplight-diasteps.js');
const DS = global.window.EchoSLDiaSteps;
let n = 0,
  fail = 0;
const ok = (c, what, v) => {
  n++;
  if (!c) {
    fail++;
    if (fail < 15) console.log('FAIL', what, JSON.stringify(v));
  }
};
const text = h =>
  h
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/\s+/g, ' ');
const opts = {
  e_sept: [null, 5, 6, 9],
  e_lat: [null, 6.2, 7, 12],
  mv_e: [null, 60, 130],
  mv_a: [null, 50, 85],
  lavi: [null, 28, 34.4, 40],
  lars: [null, 15, 30],
  trv: [null, 2.4, 3.1],
  pv_sd: [null, 0.5]
};
const keys = Object.keys(opts);
let cases = 0;
(function walk(i, values) {
  if (i < keys.length) {
    for (const v of opts[keys[i]]) walk(i + 1, v === null ? values : Object.assign({}, values, { [keys[i]]: v }));
    return;
  }
  const r = E.compute({ sex: 'M', values }, REF, INPUTS);
  const dia = (r.groups.find(g => g.key === 'dia') || {}).items || [];
  const grade = dia.find(x => x.id === 'dd_grade');
  if (!grade) return;
  cases++;
  ok(DS.ready(dia), 'ready', values);
  if (!DS.ready(dia)) return;
  const t = grade.trace,
    screen = dia.find(x => x.id === 'dd_screen'),
    lap = dia.find(x => x.id === 'dd_lap');
  // Step 1, recounted from the cut-offs printed on the chart
  const eS = values.e_sept,
    eL = values.e_lat,
    eA = eS !== undefined && eL !== undefined ? (eS + eL) / 2 : undefined;
  const red =
    eS === undefined && eL === undefined
      ? null
      : (eS !== undefined && eS <= 6) || (eL !== undefined && eL <= 7) || (eA !== undefined && eA <= 6.5);
  ok(t.step1.reduced === red, 'step 1 reduced', values);
  ok(t.step1.items.length === (eS !== undefined) + (eL !== undefined) + (eA !== undefined), 'step 1 rows', values);
  ok(red === null || t.step1.items.some(x => x.met) === red, 'step 1 rows agree with the answer', values);
  // Step 2: abnormal markers, recounted
  const ea = values.mv_e !== undefined && values.mv_a !== undefined ? values.mv_e / values.mv_a : undefined,
    ee = values.mv_e !== undefined && eA !== undefined ? values.mv_e / eA : undefined,
    lavi = values.lavi === undefined ? undefined : Math.round(values.lavi);
  const want = {
    'Average E/e′': ee === undefined ? 'na' : ee > 14 ? 'abnormal' : 'normal',
    LARS: values.lars === undefined ? 'na' : values.lars <= 18 ? 'abnormal' : 'normal',
    'E/A': ea === undefined ? 'na' : ea <= 0.8 || ea >= 2 ? 'abnormal' : 'normal',
    LAVI: lavi === undefined ? 'na' : lavi > 34 ? 'abnormal' : 'normal'
  };
  for (const x of t.step2.items) ok(want[x.name] === x.state, 'step 2 ' + x.name + ' ' + x.state, values);
  const ab = t.step2.items.filter(x => x.state === 'abnormal').length;
  ok(ab === t.step2.present.length, 'step 2 count', values);
  const positive = red === true ? ab >= 1 : ab >= 2;
  ok((t.screen === 'positive') === positive, 'screen', values);
  ok(!!t.vars === positive, 'grading chart only after a positive screen', values);
  // the block says what the rows say
  const h = text(DS.html(dia));
  ok(
    h.includes(t.screen === 'positive' ? screen.message : t.screen === 'not_present' ? 'Not present' : 'Not assessed'),
    'screen badge',
    values
  );
  ok(h.includes('Diastolic function ' + (grade.status === 'warn' ? grade.warnText : grade.shown)), 'grade badge', [values, h.slice(-200)]);
  ok(!lap || h.includes('Left atrial pressure ' + lap.message), 'LAP badge', values);
  ok(!!lap === /Left atrial pressure/.test(h), 'LAP only when the calculator gives one', values);
  for (const p of t.path || [])
    ok(h.includes(text(p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))), 'path part shown', [values, p]);
  ok(!/undefined|null|NaN/.test(h), 'no blanks', [values, h]);
})(0, {});
// an exclusion keeps the ordinary rows
{
  const r = E.compute({ sex: 'M', values: { e_sept: 5, e_lat: 6, mv_e: 60, mv_a: 85, rhythm_af: 1 } }, REF, INPUTS);
  ok(!DS.ready(r.groups.find(g => g.key === 'dia').items), 'not used with an exclusion', {});
}
console.log(fail ? `${fail} of ${n} step-by-step checks FAILED` : `diastolic step-by-step block: ${n} checks pass (${cases} combinations)`);
process.exit(fail ? 1 : 0);
