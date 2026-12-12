// Tests for "Calculate other measurements" (calc/othercalcs.js). Run: node calc/othercalcs.test.js
const OC = require('./othercalcs.js'), I = require('./inputs.json'); let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const near = (a, b, t, m) => ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const ids = new Set(I.map(i => i.id));
// every feed and every prefill is a real input id
for (const c of OC.CALCS) { for (const i of c.inputs) if (i.from && !i.from.startsWith('_') && i.from !== 'bsa') ok(ids.has(i.from), `${c.id} from ${i.from}`); }
const v = (id, x) => OC.run(id, x), o = (r, l) => (r.out.find(z => z.label === l) || {}).value;
// AVA by VTI: LVOT 2.0 cm, VTI 20, AV VTI 80 → CSA 3.1416, SV 62.83, AVA 0.785, DVI 0.25
let r = v('ava_vti', { lvot_d: 2, lvot_vti: 20, av_vti: 80, bsa: 2 }); ok(r.ok, 'ava ok'); near(o(r, 'AVA (continuity, VTI)'), 0.79, 0.001, 'AVA'); near(o(r, 'Indexed AVA'), 0.39, 0.001, 'AVAi'); near(o(r, 'Dimensionless index (VTI ratio)'), 0.25, 0.001, 'DVI');
ok(r.out[0].how.includes('62.8'), 'shows SV in the working');
// MR PISA: r 0.9, Va 38, Vmax 5 m/s, VTI 150 → EROA 2π·0.81·38/500 = 0.3868, RVol 58.0; RF with LVOT 2.0/20 (62.8) → 48%
r = v('mr_pisa', { r: 0.9, va: 38, vmax: 5, vti: 150, lvot_d: 2, lvot_vti: 20 }); near(o(r, 'MR EROA'), 0.39, 0.001, 'EROA'); near(o(r, 'MR regurgitant volume'), 58, 0.5, 'RVol'); near(o(r, 'MR regurgitant fraction'), 48, 0.5, 'RF');
ok(r.out.every(x => x.feed), 'MR PISA results feed the analysis');
// missing inputs are listed, not guessed
r = v('mr_pisa', { r: 0.9 }); ok(!r.ok && r.missing.length === 3, 'missing listed');
// PHT
near(o(v('mva_pht', { pht: 220 }), 'MVA (pressure half-time)'), 1, 0.001, 'PHT');
// MS PISA with alpha 120: 2π·1²·30/150·120/180 = 0.838
near(o(v('ms_pisa', { r: 1, va: 30, vp: 1.5, alpha: 120 }), 'MVA (PISA)'), 0.84, 0.001, 'MS PISA');
// SV/CO
r = v('sv_co', { lvot_d: 2, lvot_vti: 20, hr: 70, bsa: 2 }); near(o(r, 'Stroke volume'), 62.8, 0.05, 'SV'); near(o(r, 'Cardiac output'), 4.4, 0.01, 'CO'); near(o(r, 'Cardiac index'), 2.2, 0.01, 'CI');
ok(!r.out.find(x => x.label === 'Cardiac output').feed, 'CO not graded');
// Qp/Qs 1.5
near(o(v('qpqs', { rvot_d: 2.449, rvot_vti: 20, lvot_d: 2, lvot_vti: 20 }), 'Qp/Qs'), 1.5, 0.01, 'QpQs');
// Quinones modified: 5/3.5 normal apex → %ΔD² 0.51 → (0.51 + 0.49×0.15)×100 = 58.35
near(o(v('ef_quin_mod', { lvidd: 5, lvids: 3.5, apex: 'normal' }), 'LV EF (modified Quinones)'), 58, 0.5, 'Quinones');
// Dumesnil: LVIDd 5 → Teichholz 118.9 mL; SV 62.83 → 53%
near(o(v('ef_dumesnil', { lvidd: 5, lvot_d: 2, lvot_vti: 20 }), 'LV EF (Dumesnil, forward)'), 53, 0.5, 'Dumesnil');
// LV mass: 1.0/5.0/1.0 → 0.8·1.04·(343−125)+0.6 = 181.98
near(o(v('lv_mass', { ivsd: 1, lvidd: 5, lvpwd: 1 }), 'LV mass (linear)'), 182, 0.5, 'LV mass');
// dP/dt 32/20ms → 1600
near(o(v('lv_dpdt', { dt: 20 }), 'LV dP/dt'), 1600, 0.5, 'dP/dt');
// Wilkins range check
ok(!v('wilkins', { mob: 5, thick: 1, calc: 1, sub: 1 }).ok, 'Wilkins 1-4'); near(o(v('wilkins', { mob: 2, thick: 2, calc: 3, sub: 1 }), 'Wilkins score'), 8, 0, 'Wilkins');
// AI reply validation: unknown calc dropped; numbers not in the text dropped; wrong keys dropped
// menu search
ok(OC.search('pisa').length >= 4, 'search pisa'); ok(OC.search('dimensionless').some(c => c.id === 'ava_vti'), 'search DVI');
// the Ask box, read in the browser (Atul, Nov 26: no AI)
const IA = t => OC.interpret(t);
let q = IA('AVA with LVOT 2.1 cm, LVOT VTI 20 cm, AV VTI 90 cm'); ok(['as_calc', 'ava_vti'].includes(q.ranked[0].id) && q.values.lvot_d === 2.1 && q.values.lvot_vti === 20 && q.values.av_vti === 90, 'ask AVA ' + JSON.stringify(q));
q = IA('cardiac output LVOT diameter 2.0 cm VTI 18 cm HR 72'); ok(q.ranked[0].id === 'sv_co' && q.values.lvot_d === 2 && q.values.lvot_vti === 18 && q.values.hr === 72, 'ask CO ' + JSON.stringify(q));
q = IA('Qp/Qs'); ok(q.ranked[0].id === 'qpqs', 'ask QpQs');
q = IA('PISA radius 0.9 cm, give me the MR regurgitant volume'); ok(q.ranked[0].id === 'mr_pisa' && q.values.r === 0.9, 'ask MR PISA ' + JSON.stringify(q));
q = IA('RVSP TR velocity 3 m/s RAP 8'); ok(q.ranked[0].id === 'rvsp' && q.values.trv === 3 && q.values.rap === 8, 'ask RVSP ' + JSON.stringify(q));
q = IA('dimensionless index for the aortic valve'); ok(q.ranked[0].id === 'ava_vti', 'ask DVI');
q = IA('LV mass'); ok(q.ranked[0].id === 'lv_mass', 'ask LV mass');
q = IA('MR PISA radius 3 m/s'); ok(!('r' in q.values), 'a unit that does not fit is never copied');
q = IA('zzz qqq'); ok(!q.ranked.length, 'no match');
q = OC.interpret('radius 0.9 cm', 'ar_pisa'); ok(q.values.r === 0.9, 'interpret for a chosen calculator');
// Atul (Dec 3, 2026): a mean gradient is never calculated; the AS calculator shows the measured or typed one as entered
{ const r = OC.run('as_calc', { av_vmax: 4, av_meangrad: 41, lvot_d: 2, lvot_vti: 20, av_vti: 80 }), mg = r.out.find(o => /mean gradient/i.test(o.label));
  ok(mg && mg.value === 41 && mg.feed === 'av_meangrad', 'mean gradient is shown as entered');
  ok(!JSON.stringify(OC.CALCS || []).includes('mean velocity') && !OC.run('as_calc', { av_vmax: 4, lvot_d: 2, lvot_vti: 20, av_vti: 80 }).out.some(o => /mean gradient/i.test(o.label)), 'no mean gradient without one entered'); }
console.log(bad ? `${bad} of ${n} othercalcs checks FAILED` : `all ${n} othercalcs checks pass`); process.exit(bad ? 1 : 0);
