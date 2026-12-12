// Calculated values that don't match their measurements (Atul, Dec 7, 2026). Run: node calc/recalc-check.test.js
// 1) Atul's saved exports, as imported, raise no flag (the rule allows for rounding); 2) made-up changes are caught.
const fs = require('fs'),
  path = require('path');
const RC = require('./recalc-check.js'),
  P = require('./structured.js'),
  SAN = require('./sanitize.js'),
  INPUTS = require('./inputs.json');
let n = 0,
  fail = 0;
const ok = (c, name, extra) => {
  n++;
  if (!c) {
    fail++;
    console.log('FAIL', name, extra || '');
  }
};
function load(text) {
  const st = P.parse(text);
  const vals = SAN.sanitize({ values: st.used.map(b => ({ id: b.id, value: b.value, unit: b.unit })) }, INPUTS).values;
  const V = {},
    src = {};
  for (const v of vals)
    if (!(v.id in V)) {
      V[v.id] = v.value;
      src[v.id] = st.used.find(b => b.id === v.id).code;
    }
  const methods = {};
  for (const [id, c] of Object.entries(src)) if (P.METHOD[c]) methods[id] = P.METHOD[c];
  return { V, H: RC.halfSteps(st.used, vals), opts: { methods, mvaByPht: src.mva === 958 } };
}
const dir = path.join(__dirname, '..', 'tests');
const files = [];
for (const d of ['stoplight', 'reports'])
  if (fs.existsSync(path.join(dir, d)))
    for (const f of fs.readdirSync(path.join(dir, d))) if (/(-meas|export|iscv-\d)\.txt$/.test(f)) files.push(path.join(dir, d, f));
// Two stress exports print an E/e′ average that matches neither method (report 7: E 75, septal e′ 11.5, lateral 16 → ASE 5.5,
// average of ratios 5.6, printed 5.0; report 8: printed 7, both methods 7.5): flagged, as they should be, and asked of Atul
const EXPECTED = { '2026-11-23-report7-stress-export.txt': ['ee_avg'], '2026-11-24-report8-stress-export.txt': ['ee_avg'] };
let checked = 0;
for (const f of files) {
  const { V, H, opts } = load(fs.readFileSync(f, 'utf8'));
  const exp = EXPECTED[path.basename(f)] || [];
  const out = RC.check(V, H, opts).filter(x => !['tr_pg', 'rvsp'].includes(x.id) && !exp.includes(x.id)); // Cerebrum's TR gradient often differs from 4V² (Nov 30)
  checked++;
  ok(out.length === 0, 'no flag on an unedited report: ' + path.basename(f), out.map(x => `${x.id} ${x.have} vs ${x.shown}`).join('; '));
}
ok(checked >= 1 || !fs.existsSync(path.join(dir, 'stoplight')), 'saved reports were checked');

// made-up study: the walls and LVIDd changed, mass, index and RWT not recalculated
{
  const V = { ivsd: 1.2, lvidd: 5.2, lvpwd: 1.2, lvmass_lin: 116, lvmass_lin_i: 60, rwt: 0.36, bsa: 1.93 };
  const out = RC.check(V, { ivsd: 0.05, lvidd: 0.05, lvpwd: 0.05, lvmass_lin: 0.5, lvmass_lin_i: 0.5, rwt: 0.005, bsa: 0.005 });
  const m = out.find(x => x.id === 'lvmass_lin');
  ok(m && Math.round(m.calc) === 249, 'LV mass recalculated from the walls', m && m.calc);
  ok(m && /0\.8 × 1\.04 × \[\(IVSd 12 mm \+ LVIDd 52 mm \+ PWd 12 mm\)³/.test(m.how), 'LV mass formula shows mm', m && m.how);
  ok(
    out.some(x => x.id === 'rwt' && x.shown === '0.46'),
    'RWT 2 × 12 ÷ 52 = 0.46'
  );
  ok(!out.some(x => x.id === 'lvmass_lin_i'), 'mass index agrees with the printed mass ÷ BSA, so it follows the mass, not flagged');
}
// 1 mm in LVIDd is within rounding; 5 mm is caught (rounding to whole mm alone allows about ±9% in LV mass)
{
  const base = { ivsd: 1.0, lvpwd: 1.0, lvidd: 4.8 },
    H = { ivsd: 0.05, lvpwd: 0.05, lvidd: 0.05, lvmass_lin: 0.5 };
  const m0 = Math.round(0.8 * 1.04 * (Math.pow(6.8, 3) - Math.pow(4.8, 3)) + 0.6);
  ok(!RC.check({ ...base, lvidd: 4.9, lvmass_lin: m0 }, H).length, '1 mm change not flagged');
  ok(!RC.check({ ...base, lvidd: 5.1, lvmass_lin: m0 }, H).length, '3 mm change: within rounding + 5%');
  ok(
    RC.check({ ...base, lvidd: 5.3, lvmass_lin: m0 }, H).some(x => x.id === 'lvmass_lin'),
    '5 mm change flagged'
  );
  ok(
    RC.check({ ...base, ivsd: 1.3, lvmass_lin: m0 }, H).some(x => x.id === 'lvmass_lin'),
    '3 mm septum change flagged'
  );
}
// AVA: compared only with its own method
{
  const V = { lvot_d: 2.0, lvot_vti: 20.1, av_vti: 50.1, lvot_vmax: 1.01, av_vmax: 2.01, ava: 1.26 };
  const HA = { lvot_d: 0.05 };
  ok(!RC.check(V, HA, { methods: { ava: 'As in the report: continuity equation (VTI)' } }).some(x => x.id === 'ava'), 'AVA by VTI matches');
  ok(
    RC.check(V, HA, { methods: { ava: 'As in the report: continuity equation (peak velocity)' } }).some(x => x.id === 'ava'),
    'AVA by Vmax (1.57) ≠ 1.26'
  );
  ok(!RC.check(V, HA, {}).some(x => x.id === 'ava'), 'method not stated: matches one method → no flag');
  const a = RC.check({ ...V, lvot_vti: 26.1 }, HA, { methods: { ava: 'As in the report: continuity equation (VTI)' } }).find(
    x => x.id === 'ava'
  );
  ok(a && a.shown === '1.64' && /LVOT VTI 26.1 ÷ AV VTI 50.1/.test(a.how), 'LVOT VTI changed → AVA 1.63', a && a.how);
}
// E/e′ average: flagged only when it matches neither method
{
  const V = { mv_e: 80, e_sept: 7.5, e_lat: 15 }; // ASE 7.1, average of ratios 8.0
  ok(!RC.check({ ...V, ee_avg: 8.0 }, {}).length, 'Cerebrum method → no flag');
  ok(!RC.check({ ...V, ee_avg: 7.1 }, {}).length, 'ASE method → no flag');
  const x = RC.check({ ...V, ee_avg: 11 }, {}).find(y => y.id === 'ee_avg');
  ok(x && x.others.length === 1, 'neither → flagged, both methods shown');
}
// indexed values skipped when BSA was back-calculated from them
ok(!RC.check({ lav: 60, lavi: 40, bsa: 2 }, {}, { skipIndex: true }).length, 'skipIndex');
ok(
  RC.check({ lav: 60, lavi: 40, bsa: 2 }, { bsa: 0.005 }).some(x => x.id === 'lavi' && x.shown === '30'),
  'LAVI 60 ÷ 2 = 30'
);
// MVA only when printed as MVA by PHT
ok(
  !RC.check({ mv_pht: 80, mva: 1.5 }, {}).length && RC.check({ mv_pht: 80, mva: 1.5 }, {}, { mvaByPht: true }).length === 1,
  'MVA by PHT only'
);
// TR gradient and RVSP
ok(
  RC.check({ trv: 2.8, tr_pg: 20 }, {}).some(x => x.id === 'tr_pg' && x.shown === '31'),
  'TR gradient 4 × 2.8² = 31'
);
ok(
  RC.check({ tr_pg: 27, rap: 3, rvsp: 35 }, {}).some(x => x.id === 'rvsp' && x.calc === 30),
  'RVSP 27 + 3 = 30 vs 35'
);
ok(!RC.check({ tr_pg: 27, rap: 3, rvsp: 31 }, {}).length, 'RVSP 1 mmHg apart → not flagged');
// E/A, BSA, FS, LVEF, AV peak gradient, V1/V2
ok(
  RC.check({ mv_e: 80, mv_a: 50, mv_ea: 1.2 }, {}).some(x => x.id === 'mv_ea'),
  'E/A 1.6 vs 1.2'
);
ok(
  RC.check({ height: 170, weight: 90, bsa: 1.81 }, {}).some(x => x.id === 'bsa' && x.shown === '2.01'),
  'BSA'
);
ok(
  RC.check({ lvedv: 120, lvesv: 60, lvef: 60 }, {}).some(x => x.id === 'lvef' && x.shown === '50'),
  'LVEF from volumes'
);
ok(
  RC.check({ av_vmax: 4.01, av_pg: 50 }, {}).some(x => x.id === 'av_pg' && x.shown === '64'),
  'AV peak gradient'
);
ok(
  RC.check({ lvidd: 5, lvids: 3, fs: 30 }, { lvidd: 0.05, lvids: 0.05 }).some(x => x.id === 'fs' && x.shown === '40'),
  'FS'
);
ok(
  RC.check({ lvot_vti: 20, av_vti: 50, av_vr: 0.6 }, {}).some(x => x.id === 'av_vr'),
  'V1/V2'
);

console.log(`recalc-check: ${n - fail}/${n} passed`);
if (fail) process.exit(1);
