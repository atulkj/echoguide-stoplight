// Built-in readers: findings mixed at random (Dec 24, 2026). Run: node tools/reader4/mix.test.mjs [how many] [seed]
// Two to four plain findings are joined in the usual ways (comma, "and", "with", a slash, nothing at all, a new line) into one sentence or
// a short report. When V4 reads the whole of it, it must say what each finding says alone: nothing added, no grade changed, nothing lost.
// Why it exists: "Global hypokinesis, AR none" had been read as normal LV function, and "LVH, MR moderate" as moderate LVH. Tests of one
// sentence at a time had not shown it. Every phrase here is made up; the answers after "=>" were checked by eye.
// What it reads in part is checked too: it may leave a finding out, but not add one or change it.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const FILE = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(FILE), '../..');
const require = createRequire(import.meta.url);
const R = require(path.join(ROOT, 'calc/reader4/reader.js'));
const M = require(path.join(ROOT, 'calc/matching.js'));
const { ASKED } = require(path.join(ROOT, 'calc/reader4/lexicon.js'));

// findings that name their own structure
const OWN = `
  the LV is mildly dilated => lv_size=mild
  normal LV size => lv_size=normal
  severely reduced LV systolic function => lv_fn=severe
  LVEF 45% => lv_fn=number#45
  LVEF 60-65% => lv_fn=number#60-65
  normal wall thickness => lv_wall=normal
  moderate concentric LVH => lv_wall=lvh_moderate
  no regional wall motion abnormalities => rwma=none
  inferior wall hypokinesis => rwma=present
  grade II diastolic dysfunction => lv_dd=grade2
  elevated filling pressures => lap=elevated
  the RV is moderately dilated => rv_size=moderate
  normal RV size => rv_size=normal
  mildly reduced RV systolic function => rv_fn=mild
  severely dilated left atrium => la_size=severe
  normal left atrial size => la_size=normal
  mildly dilated right atrium => ra_size=mild
  moderate mitral regurgitation => valve:mitral:regurgitation=moderate
  no mitral regurgitation => valve:mitral:regurgitation=none
  trace MR => valve:mitral:regurgitation=trace
  severe aortic stenosis => valve:aortic:stenosis=severe
  no aortic stenosis => valve:aortic:stenosis=none
  mild AR => valve:aortic:regurgitation=mild
  bicuspid aortic valve => valve:aortic:structure=abnormal
  moderate TR => valve:tricuspid:regurgitation=moderate
  mild tricuspid stenosis => valve:tricuspid:stenosis=mild
  normal pulmonic valve => valve:pulmonic:structure=normal
  mild pulmonic regurgitation => valve:pulmonic:regurgitation=mild
  RVSP 45 mmHg => rvsp=number#45
  normal RVSP => rvsp=normal
  RA pressure 8 mmHg =>
  mildly dilated aortic root => aorta:root=mild
  normal ascending aorta => aorta:ascending=normal
  small pericardial effusion => peri_eff=small
  no pericardial effusion => peri_eff=none
  no LV thrombus => other=stated
  patent foramen ovale => other=stated
  limited views => limitation=stated
  poor image quality => limitation=stated
  atrial fibrillation => rhythm=af
  sinus rhythm => rhythm=sinus
  bioprosthetic aortic valve => valve:aortic:prosthesis=present
  mechanical mitral valve => valve:mitral:prosthesis=present
  pacemaker lead in the RV => other=stated
  no prior study for comparison => comparison=stated
  mitral valve prolapse => valve:mitral:structure=abnormal
  normal study => global=normal
  LAVI 38 mL/m2 =>
  mean gradient 45 mmHg =>
  E/e' 14 =>
  TAPSE 22 mm =>
  LV size normal => lv_size=normal
  LV severely dilated => lv_size=severe
  LV systolic function moderately reduced => lv_fn=moderate
  EF 45% => lv_fn=number#45
  wall thickness mildly increased => lv_wall=lvh_mild
  wall motion normal => rwma=none
  diastolic function normal => lv_dd=normal
  LA moderately dilated => la_size=moderate
  RA normal => ra_size=normal
  MV: moderate regurgitation => valve:mitral:regurgitation=moderate
  MR moderate => valve:mitral:regurgitation=moderate
  mitral valve thickened => valve:mitral:structure=abnormal
  AS severe => valve:aortic:stenosis=severe
  AR none => valve:aortic:regurgitation=none
  aortic valve trileaflet => valve:aortic:structure=normal
  TR trace => valve:tricuspid:regurgitation=trace
  PASP 45 mmHg => rvsp=number#45
  IVC normal in size with normal respiratory collapse => rap=normal
  aortic root normal => aorta:root=normal
  aortic root 42 mm =>
  RV dilated => rv_size=dilated
  RV function normal => rv_fn=normal
  TAPSE 14 mm =>
  LV mass index 120 g/m2 =>
  no vegetation => other=stated
  no intracardiac shunt => other=stated
  MR (-) => valve:mitral:regurgitation=none
  grade 1 LVDD => lv_dd=grade1
  global hypokinesis => lv_fn=reduced
  apical akinesis => rwma=present
  LVEF is mildly reduced at 45% => lv_fn=mild#45
  normal RVSP of 30 mmHg => rvsp=normal#30
  mild pulmonary hypertension => rvsp=mild
  mildly elevated RVSP of 42 mmHg => rvsp=mild#42
  good LV function => lv_fn=normal
  EF preserved => lv_fn=normal
  the study was technically difficult => limitation=stated
  mitral annular calcification => other=stated
  sclerotic aortic valve => valve:aortic:sclerosis=present
  paced rhythm => rhythm=stated
  low normal LV function => lv_fn=low_normal
  hyperdynamic LV => lv_fn=hyperdynamic
  LVH => lv_wall=lvh
  concentric LVH => lv_wall=lvh
  diastolic dysfunction => lv_dd=abnormal
  impaired relaxation => lv_dd=abnormal
  pulmonary hypertension => rvsp=elevated
  aortic sclerosis => valve:aortic:sclerosis=present
  LV dilatation => lv_size=dilated
  LA enlargement => la_size=dilated
  biatrial enlargement => la_size=dilated ra_size=dilated
  RV dysfunction => rv_fn=reduced
  LV systolic dysfunction => lv_fn=reduced
  hypokinesis of the inferior wall => rwma=present
  wall motion abnormality of the apex => rwma=present
  pericardial effusion is small => peri_eff=small
  no LVH => lv_wall=normal
  no diastolic dysfunction => lv_dd=normal
  no pulmonary hypertension => rvsp=normal
  no RV dysfunction => rv_fn=normal
  no LV dilatation => lv_size=normal
  no aortic sclerosis => valve:aortic:sclerosis=none
  no tamponade => tamponade=absent
  rheumatic mitral valve => valve:mitral:structure=abnormal
  calcified aortic valve => valve:aortic:structure=abnormal
  thickened mitral leaflets => valve:mitral:structure=abnormal
  mitral stenosis is moderate => valve:mitral:stenosis=moderate
  the aortic valve is normal => valve:aortic:structure=normal
  the mitral valve is structurally normal => valve:mitral:structure=normal
  tricuspid valve normal => valve:tricuspid:structure=normal
  MR and TR are mild => valve:mitral:regurgitation=mild valve:tricuspid:regurgitation=mild
  LV size and systolic function are normal => lv_size=normal lv_fn=normal
  normal LV size and wall thickness => lv_size=normal lv_wall=normal
  normal biventricular size and systolic function => lv_size=normal rv_size=normal lv_fn=normal rv_fn=normal
  the RV is normal in size and function => rv_size=normal rv_fn=normal
  both atria are normal in size => la_size=normal ra_size=normal
  mild to moderate MR => valve:mitral:regurgitation=mild_moderate
  mildly to moderately dilated left atrium => la_size=mild~moderate
  moderately to severely reduced RV systolic function => rv_fn=moderate~severe
  mild to moderate concentric LVH => lv_wall=lvh_mild~lvh_moderate
  moderate to severe AS => valve:aortic:stenosis=moderate_severe
  trivial TR => valve:tricuspid:regurgitation=trace
  physiologic TR => valve:tricuspid:regurgitation=trace
  ejection fraction is 55% => lv_fn=number#55
  EF estimated at 35-40% => lv_fn=number#35-40
  visually estimated LVEF 50% => lv_fn=number#50
  PA systolic pressure is 38 mmHg => rvsp=number#38
  severe pulmonary hypertension => rvsp=severe
  RAP is 15 mmHg =>
  IVC is dilated with less than 50% collapse => rap=elevated
  ascending aorta is moderately dilated => aorta:ascending=moderate
  ascending aorta 38 mm =>
  no ASD or PFO => other=stated
`;
// findings that take their structure from the label or heading before them
const LABELLED = `
  [LV]
  normal size => lv_size=normal
  mildly dilated => lv_size=mild
  normal systolic function => lv_fn=normal
  severely reduced systolic function => lv_fn=severe
  function normal => lv_fn=normal
  size normal => lv_size=normal
  size: normal => lv_size=normal
  normal wall thickness => lv_wall=normal
  moderate hypertrophy => lv_wall=lvh_moderate
  no regional wall motion abnormality => rwma=none
  grade 1 diastolic dysfunction => lv_dd=grade1
  EF 55% => lv_fn=number#55
  EF 30% => lv_fn=number#30
  global hypokinesis => lv_fn=reduced
  hyperdynamic function => lv_fn=hyperdynamic
  normal in size => lv_size=normal
  moderately enlarged => lv_size=moderate
  preserved systolic function => lv_fn=normal
  normal diastolic function => lv_dd=normal
  concentric hypertrophy => lv_wall=lvh
  no hypertrophy => lv_wall=normal
  not dilated => lv_size=normal
  [RV]
  normal size => rv_size=normal
  dilated => rv_size=dilated
  normal function => rv_fn=normal
  mildly reduced function => rv_fn=mild
  size normal => rv_size=normal
  function reduced => rv_fn=reduced
  severely dilated => rv_size=severe
  normal systolic function => rv_fn=normal
  normal in size and function => rv_size=normal rv_fn=normal
  not dilated => rv_size=normal
  [LA]
  normal size => la_size=normal
  mildly dilated => la_size=mild
  severely enlarged => la_size=severe
  normal => la_size=normal
  size normal => la_size=normal
  not dilated => la_size=normal
  [RA]
  normal size => ra_size=normal
  mildly dilated => ra_size=mild
  severely enlarged => ra_size=severe
  normal => ra_size=normal
  size normal => ra_size=normal
  not dilated => ra_size=normal
  [Mitral valve]
  normal => valve:mitral:structure=normal
  structurally normal => valve:mitral:structure=normal
  mild regurgitation => valve:mitral:regurgitation=mild
  no regurgitation => valve:mitral:regurgitation=none
  no stenosis => valve:mitral:stenosis=none
  moderate stenosis => valve:mitral:stenosis=moderate
  thickened leaflets => valve:mitral:structure=abnormal
  regurgitation none => valve:mitral:regurgitation=none
  regurgitation: moderate => valve:mitral:regurgitation=moderate
  stenosis severe => valve:mitral:stenosis=severe
  trace regurgitation => valve:mitral:regurgitation=trace
  no significant regurgitation => valve:mitral:regurgitation=none
  no stenosis or regurgitation => valve:mitral:stenosis=none valve:mitral:regurgitation=none
  leaflets are mildly thickened => valve:mitral:structure=abnormal
  moderate to severe regurgitation => valve:mitral:regurgitation=moderate_severe
  trivial regurgitation => valve:mitral:regurgitation=trace
  calcified => valve:mitral:structure=abnormal
  prolapse => valve:mitral:structure=abnormal
  rheumatic => valve:mitral:structure=abnormal
  [Aortic valve]
  normal => valve:aortic:structure=normal
  structurally normal => valve:aortic:structure=normal
  mild regurgitation => valve:aortic:regurgitation=mild
  no regurgitation => valve:aortic:regurgitation=none
  no stenosis => valve:aortic:stenosis=none
  moderate stenosis => valve:aortic:stenosis=moderate
  thickened leaflets => valve:aortic:structure=abnormal
  regurgitation none => valve:aortic:regurgitation=none
  regurgitation: moderate => valve:aortic:regurgitation=moderate
  stenosis severe => valve:aortic:stenosis=severe
  trace regurgitation => valve:aortic:regurgitation=trace
  no significant regurgitation => valve:aortic:regurgitation=none
  no stenosis or regurgitation => valve:aortic:stenosis=none valve:aortic:regurgitation=none
  leaflets are mildly thickened => valve:aortic:structure=abnormal
  opens well => 
  moderate to severe regurgitation => valve:aortic:regurgitation=moderate_severe
  trivial regurgitation => valve:aortic:regurgitation=trace
  calcified => valve:aortic:structure=abnormal
  trileaflet => valve:aortic:structure=normal
  bicuspid => valve:aortic:structure=abnormal
  sclerotic => valve:aortic:sclerosis=present
  [Tricuspid valve]
  normal => valve:tricuspid:structure=normal
  structurally normal => valve:tricuspid:structure=normal
  mild regurgitation => valve:tricuspid:regurgitation=mild
  no regurgitation => valve:tricuspid:regurgitation=none
  no stenosis => valve:tricuspid:stenosis=none
  moderate stenosis => valve:tricuspid:stenosis=moderate
  thickened leaflets => valve:tricuspid:structure=abnormal
  regurgitation none => valve:tricuspid:regurgitation=none
  regurgitation: moderate => valve:tricuspid:regurgitation=moderate
  stenosis severe => valve:tricuspid:stenosis=severe
  trace regurgitation => valve:tricuspid:regurgitation=trace
  no significant regurgitation => valve:tricuspid:regurgitation=none
  no stenosis or regurgitation => valve:tricuspid:stenosis=none valve:tricuspid:regurgitation=none
  leaflets are mildly thickened => valve:tricuspid:structure=abnormal
  moderate to severe regurgitation => valve:tricuspid:regurgitation=moderate_severe
  trivial regurgitation => valve:tricuspid:regurgitation=trace
  calcified => valve:tricuspid:structure=abnormal
  [Aortic root]
  normal size => aorta:root=normal
  mildly dilated => aorta:root=mild
  normal => aorta:root=normal
  38 mm => 
  not dilated => aorta:root=normal
`;
const LABELS = {
  LV: ['LV', 'Left ventricle', 'LEFT VENTRICLE'],
  RV: ['RV', 'Right ventricle', 'RIGHT VENTRICLE'],
  LA: ['LA', 'Left atrium', 'LEFT ATRIUM'],
  RA: ['RA', 'Right atrium'],
  'Mitral valve': ['Mitral valve', 'MV', 'MITRAL VALVE'],
  'Aortic valve': ['Aortic valve', 'AV', 'AORTIC VALVE'],
  'Tricuspid valve': ['Tricuspid valve', 'TV'],
  'Aortic root': ['Aortic root']
};
const row = l => {
  const [p, v] = l.trim().split(/ =>\s*/);
  return [p, v ? v.split(' ') : []];
};
const own = OWN.trim()
  .split('\n')
  .filter(l => ASKED[1] || !/^ *good /.test(l)) // a wording that waits for Atul's yes is left unread
  .map(row);
const labelled = {};
let at = null;
for (const l of LABELLED.trim().split('\n')) {
  const h = /^\s*\[(.+)\]$/.exec(l);
  if (h) labelled[(at = h[1])] = [];
  else labelled[at].push(row(l));
}

// a range for a chamber, its function, a wall, the aorta or the RVSP: lo~v ("mild~moderate")
const key = x =>
  [x.d, x.valve, x.lesion, x.level].filter(Boolean).join(':') + '=' + (x.lo ? x.lo + '~' : '') + x.v + (x.n ? '#' + x.n.join('-') : '');
const dom = k => k.replace(/=.*/, ''),
  val = k => k.replace(/^[^=]*=/, '').replace(/#.*/, ''),
  num = k => (/#(.*)/.exec(k) || [])[1];
const OTHER = /^(?:limitation|other|comparison|quality|rhythm|global)=/; // shown under "No measurement to compare", as written
// a is said by b: the same finding, with the same or more detail ("reduced" beside "moderately reduced", a number with its grade)
const says = (b, a) =>
  a === b ||
  (dom(a) === dom(b) &&
    (val(a) === val(b) ||
      (val(a) === 'number' && num(a) === num(b)) ||
      /^(?:reduced|dilated|elevated|abnormal|lvh|present)$/.test(val(a))));
const from = (b, a) => says(a, b) || (dom(a) === dom(b) && (val(a) === val(b) || (num(a) && num(a) === num(b))));
const cap = s => s[0].toUpperCase() + s.slice(1);

function compare(text, want) {
  const o = R.read(text);
  const part = o.rest.flatMap(s => M.suggest(s.text, s.section).statements);
  const got = [...new Set(o.reply.statements.concat(part).map(key))].filter(k => !OTHER.test(k));
  want = [...new Set(want)].filter(k => !OTHER.test(k));
  if (o.rest.length) return { part: true, lacks: [], adds: got.filter(b => !want.some(a => says(a, b))) };
  return {
    // "structurally normal, calcified": the abnormal finding stands for the valve
    lacks: want.filter(
      a =>
        !got.some(b => says(b, a)) &&
        !(/:structure=normal$/.test(a) && got.some(b => b !== a && dom(b).startsWith(a.split(':structure')[0])))
    ),
    adds: got.filter(b => !want.some(a => from(b, a)))
  };
}

function run(total, seed, k, of) {
  let sd = seed * 7919 + k * 104729 + 1;
  const rnd = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const some = (a, m) => {
    const o = [];
    while (o.length < m) {
      const x = pick(a);
      if (!o.includes(x)) o.push(x);
    }
    return o;
  };
  const JOIN = ['. ', ', ', ', ', ' and ', ' with ', '; ', ' ', ' - ', '\n', '\n', '. ', ', and ', ' but ', ' / '];
  const join = (ps, joins) =>
    ps.reduce((t, p) => (j => t + j + (/^(?:\. |\n)$/.test(j) ? cap(p) : p))(pick(joins)), '').replace(/^(?:\W|and |with |but )+/, '');
  const out = { n: 0, read: 0, bad: [] };
  const one = (text, want) => {
    out.n++;
    const r = compare(text, want);
    if (!r) return;
    if (!r.part) out.read++;
    if (r.adds.length || r.lacks.length) out.bad.push({ text, ...r });
  };
  for (let i = k; i < total; i += of) {
    const a = some(own, 2 + Math.floor(rnd() * 3));
    one(
      cap(
        join(
          a.map(x => x[0]),
          JOIN
        )
      ) + '.',
      a.flatMap(x => x[1])
    );
    const S = pick(Object.keys(labelled)),
      b = some(labelled[S], 2 + Math.floor(rnd() * 2)),
      want = b.flatMap(x => x[1]);
    // two sizes or two grades of one thing contradict each other: nothing to learn from that
    if (want.some((x, m) => want.some((y, n) => n > m && dom(x) === dom(y) && !says(x, y) && !says(y, x)))) continue;
    one(
      pick(LABELS[S]) +
        pick([': ', ':\n', ' - ']) +
        cap(
          join(
            b.map(x => x[0]),
            JOIN.filter(j => j !== '\n' && j !== ' / ')
          )
        ) +
        '.',
      want
    );
  }
  return out;
}

if (process.send) {
  process.once('message', a => process.send(run(...a), () => process.exit()));
} else {
  // each phrase alone first: an answer key that the reader itself doesn't meet proves nothing
  let bad = 0;
  const alone = (text, want) => {
    const r = compare(text, want);
    if (r && !r.part && !r.lacks.length && !r.adds.length) return;
    bad++;
    console.log(`FAIL alone: ${JSON.stringify(text)} ${r ? JSON.stringify(r) : 'left unread'}`);
  };
  for (const [p, v] of own) alone(cap(p) + '.', v);
  for (const S of Object.keys(labelled)) for (const [p, v] of labelled[S]) alone(`${LABELS[S][0]}: ${cap(p)}.`, v);

  const total = Number(process.argv[2]) || 2400,
    seed = Number(process.argv[3]) || 1,
    of = 4;
  const parts = await Promise.all(
    Array.from(
      { length: of },
      (_, k) =>
        new Promise((done, fail) => {
          const c = fork(FILE, [String(total), String(seed)], { execArgv: [] });
          c.once('message', done);
          c.once('error', fail);
          c.once('exit', code => code && fail(new Error('a helper process stopped')));
          c.send([total, seed, k, of]);
        })
    )
  );
  const n = parts.reduce((a, p) => a + p.n, 0),
    read = parts.reduce((a, p) => a + p.read, 0),
    wrong = parts.flatMap(p => p.bad);
  for (const w of wrong.slice(0, 20))
    console.log(`FAIL ${JSON.stringify(w.text)} lacks ${w.lacks.join(', ') || '-'}; adds ${w.adds.join(', ') || '-'}`);
  console.log(`built-in reader, findings mixed at random: ${n} texts, ${read} read whole, ${wrong.length} not what the findings say`);
  if (bad || wrong.length || read < n / 3) {
    console.log(`BUILT-IN READER MIXING TEST FAILED`);
    process.exit(1);
  }
}
