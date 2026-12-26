// Worked examples checked by hand against the ASE tables (see comments).
const E = require('./engine.js'); const REF = require('./reference.json');
let fail = 0, n = 0;
const INPUTS = require('./inputs.json');
const run = (sex, values) => E.compute({ sex, values }, REF, INPUTS);
const item = (r, id) => r.groups.flatMap(g => g.items).find(i => i.id === id);
function expect(r, id, shown, grade) {
  n++; const it = item(r, id);
  const g = it && (it.status === 'graded' ? it.grades[0] : it.status);
  if (!it || (shown !== null && it.shown !== shown) || (grade && g !== grade)) { fail++; console.log('FAIL', id, '→', it ? `${it.shown} ${g} | ${it.how}` : 'missing', '| expected', shown, grade); }
}
// a) 68 M, 178 cm, 82 kg; LVEDV 165, LVESV 85. BSA (DuBois) 2.00; EDVi 82.5 (75–89 mild); ESVi 42.5 (39–45 moderate); EF 48.5 (41–51 mild)
let r = run('M', { height: 178, weight: 82, lvedv: 165, lvesv: 85 });
expect(r, 'bsa', '2.00'); expect(r, 'lvedv', '165', 'mild'); expect(r, 'lvesv', '85', 'moderate');
expect(r, 'lvedv_i', '82', 'mild'); expect(r, 'lvesv_i', '42', 'moderate'); expect(r, 'lvef', '48', 'mild');
// b) 62 F, 165 cm, 60 kg; IVSd 1.1, LVIDd 5.4, PWd 1.0, LAV 64. BSA 1.66; mass 220.6 g (>210 severe); index 133 (>121 severe); RWT 0.37 → eccentric LVH; LAVI 38.6 → 39 mild
r = run('F', { height: 165, weight: 60, ivsd: 1.1, lvidd: 5.4, lvpwd: 1.0, lav: 64 });
expect(r, 'bsa', '1.66'); expect(r, 'lvidd', '5.4', 'mild'); expect(r, 'ivsd', '1.1', 'mild'); expect(r, 'lvpwd', '1.0', 'mild');
expect(r, 'lvmass_lin', '221', 'severe'); expect(r, 'lvmass_lin_i', '133', 'severe'); expect(r, 'rwt', '0.37', 'normal');
expect(r, 'geometry', 'Eccentric hypertrophy'); expect(r, 'lavi', '39', 'mild'); expect(r, 'lvidd_i', '3.3', 'mild');
// c) TRV 3.2, IVC 2.3 cm, collapse 30% → RAP 15; gradient 41; RVSP 56 (50–69 moderate); TRV 3.2 moderate
r = run(null, { trv: 3.2, ivc: 2.3, ivc_collapse: 30 });
expect(r, 'rap_est', '15'); expect(r, 'tr_grad', '41'); expect(r, 'rvsp', '56', 'moderate'); expect(r, 'trv', '3.2', 'moderate');
// c2) small collapsing IVC → RAP 3; TRV 2.6 → RVSP 30 normal
r = run(null, { trv: 2.6, ivc: 1.8, ivc_collapse: 70 }); expect(r, 'rap_est', '3'); expect(r, 'rvsp', '30', 'normal');
// d) 58 M, 180 cm, root 4.1: Table 14 ULN men 3.4 + 2×0.3 = 4.0 → 4.1 mildly dilated (Atul, Nov 19); AHI 4.1/1.80 = 2.28 low risk
r = run('M', { age: 58, height: 180, weight: 85, ao_sinus: 4.1 });
expect(r, 'ao_sinus', '4.1', 'mild'); expect(r, 'ao_sinus_ahi', '2.28', 'normal');
// d3) contrast (Atul, Nov 19): only LVEDV/BSA changes; contrast cut-offs 98 mL/m² men, 83 women, from the LV table; dilated or not, no grade.
//     175 cm, 80 kg → BSA 1.957. Man LVEDV 200 → 102.2 > 98 → Dilated LV (without contrast: 102.2 > 100 → severe).
{ const C = (sex, v, c) => E.compute({ sex, values: Object.assign({ height: 175, weight: 80 }, v), contrast: c }, REF, INPUTS).groups.flatMap(g => g.items);
  const get = (L, id) => L.find(x => x.id === id) || {};
  const chk = (m, x, g, msg) => { n++; if (x.grades[0] !== g || (msg && x.message !== msg)) { fail++; console.log('FAIL', m, x.grades, x.message); } };
  chk('contrast man 102 → dilated', get(C('M', { lvedv: 200 }, true), 'lvedv_i'), 'abnormal', 'Dilated LV');
  chk('no contrast man 102 → severe (unchanged)', get(C('M', { lvedv: 200 }, false), 'lvedv_i'), 'severe');
  chk('contrast man 97.95 → normal LV size', get(C('M', { lvedv: 191.6 }, true), 'lvedv_i'), 'normal', 'Normal LV size');
  chk('contrast man exactly 98 → dilated (cut-off counts as abnormal)', get(C('M', { bsa: 2, lvedv: 196 }, true), 'lvedv_i'), 'abnormal', 'Dilated LV');
  chk('contrast woman exactly 83 → dilated', get(C('F', { bsa: 2, lvedv: 166 }, true), 'lvedv_i'), 'abnormal', 'Dilated LV');
  chk('contrast woman 86.9 → dilated', get(C('F', { lvedv: 170 }, true), 'lvedv_i'), 'abnormal', 'Dilated LV');
  chk('contrast woman 76.7 → normal LV size (moderate without contrast)', get(C('F', { lvedv: 150 }, true), 'lvedv_i'), 'normal', 'Normal LV size');
  chk('contrast leaves LVEDV itself on the 2D table (175–200 moderate)', get(C('M', { lvedv: 200 }, true), 'lvedv'), 'moderate');
  n++; const ns = get(C(null, { lvedv: 200 }, true), 'lvedv_i'); if (ns.status !== 'needs-sex') { fail++; console.log('FAIL contrast without sex should need sex', ns.status); } }
// d2) aorta (Atul, Nov 19): ULN = Table 14 mean + 2 SD. Root: men 4.0, women 3.6. Proximal ascending: men 3.0 + 0.8 = 3.8, women 2.7 + 0.8 = 3.5.
//     Below the ULN = not dilated; exactly at the ULN = borderline dilated (Atul, Nov 19); above: mild <4.5, moderate 4.5–4.9, severe ≥5.0.
r = run('M', { ao_sinus: 4.0, ao_asc: 3.8 }); expect(r, 'ao_sinus', '4.0', 'borderline'); expect(r, 'ao_asc', '3.8', 'borderline');
r = run('M', { ao_sinus: 3.99, ao_asc: 3.7 }); expect(r, 'ao_sinus', '3.99', 'normal'); expect(r, 'ao_asc', '3.7', 'normal');
r = run('M', { ao_sinus: 4.4, ao_asc: 3.9 }); expect(r, 'ao_sinus', '4.4', 'mild'); expect(r, 'ao_asc', '3.9', 'mild');
r = run('F', { ao_sinus: 3.6, ao_asc: 3.6 }); expect(r, 'ao_sinus', '3.6', 'borderline'); expect(r, 'ao_asc', '3.6', 'mild');
r = run('F', { ao_sinus: 4.5, ao_asc: 4.9 }); expect(r, 'ao_sinus', '4.5', 'moderate'); expect(r, 'ao_asc', '4.9', 'moderate');
r = run('M', { ao_sinus: 5.0, ao_asc: 5.6 }); expect(r, 'ao_sinus', '5.0', 'severe'); expect(r, 'ao_asc', '5.6', 'severe');
r = run('F', { ao_asc: 4.45 }); expect(r, 'ao_asc', '4.45', 'mild');                  // between the printed 4.4 and 4.5 → mild
r = run(null, { ao_sinus: 3.5, ao_asc: 4.7 }); expect(r, 'ao_sinus', '3.5', 'normal'); expect(r, 'ao_asc', '4.7', 'moderate');   // sex doesn't matter
{ const it = r0 => r0.groups.flatMap(g => g.items).find(i => i.id === 'ao_sinus');
  for (const v of [3.8, 3.6]) { n++; const x = it(run(null, { ao_sinus: v }));   // 3.6 = the women's ULN: borderline for women, normal for men → needs sex
    if (!x || x.status !== 'needs-sex') { fail++; console.log('FAIL root ' + v + ' without sex should need sex', x && x.status); } } }
// e) LVOT 2.1, LVOT VTI 18, AV VTI 80, AV Vmax 4.2, HR 70: area 3.46; SV 62; AVA 0.78; DVI 0.23; PG 71; CO 4.4
r = run(null, { lvot_d: 2.1, lvot_vti: 18, av_vti: 80, av_vmax: 4.2, hr: 70 });
expect(r, 'as:ava', '0.78', 'severe'); expect(r, 'as:av_vr', '0.23', 'severe'); expect(r, 'av_pg', '71');
// Atul (Nov 24): EchoGuide doesn't calculate stroke volume or cardiac output (LVOT diameter + VTI give AVA only)
n++; if (item(r, 'sv') || item(r, 'co') || item(r, 'ci')) { fail++; console.log('FAIL stroke volume / cardiac output calculated from LVOT'); }
// f) PISA r 1.0, Va 40 cm/s, MR Vmax 5 m/s, MR VTI 150: EROA = 2π × 1 × 40/500 = 0.50; RVol 75
r = run(null, { pisa_r: 1.0, alias_v: 40, mr_vmax: 5, mr_vti: 150 }); expect(r, 'mr:mr_eroa', '0.50', 'severe'); expect(r, 'mr:mr_rvol', '75', 'severe');
// g) PHT 200 ms is in the severe range by itself (Atul, Dec 25: no valve area is worked out from it); E/e' average 90/((6+10)/2) = 11.3
r = run(null, { mv_pht: 200, mv_e: 90, e_sept: 6, e_lat: 10 }); expect(r, 'ms:mv_pht', '200', 'severe'); expect(r, 'ee_avg', '11.3');
n++; if (item(r, 'ms:mva') || item(r, 'mva_pht')) { fail++; console.log('FAIL valve area worked out from the pressure half-time'); }
// h) LV value without sex → needs-sex + note; RV value without sex is fine
r = run(null, { lvedv: 120, tapse: 1.5 }); expect(r, 'lvedv', '120', 'needs-sex'); expect(r, 'tapse', '1.5', 'mild');
n++; if (!r.notes.some(x => /Add sex/.test(x))) { fail++; console.log('FAIL missing sex note'); }
// i) continuous row derived value shows one more decimal so the shown value never contradicts the grade: RV basal 4.6 / BSA 1.95 = 2.36 (<2.4 normal)
r = run(null, { rv_basal: 4.6, bsa: 1.95 }); expect(r, 'rv_basal_i', '2.36', 'normal');
// j) FAC from areas: (24 − 16)/24 = 33.3% → mild (≤35 to >29)
r = run(null, { rv_eda: 24, rv_esa: 16 }); expect(r, 'rv_fac', '33.3', 'mild');

// ---------- Diastolic function (ASE 2025 chart) ----------
const dd = (vals, sex = 'M') => { const r = run(sex, vals); const g = r.groups.find(x => x.key === 'dia'); return { r, it: id => g && g.items.find(i => i.id === id), notes: g ? g.notes : [] }; };
function expectDD(name, vals, grade, lap, screen) {
  n++; const d = dd(vals); const G = d.it('dd_grade'), L = d.it('dd_lap'), S = d.it('dd_screen');
  const g = G && (G.status === 'warn' ? (G.warnText === 'Not covered by the flowchart' ? 'NC' : G.warnText === 'Diastolic dysfunction – grade undetermined' ? 'NG' : 'Indeterminate') : G.shown), l = L ? L.shown : null, sc = S ? S.shown : null;
  if (g !== grade || (lap !== undefined && l !== lap) || (screen !== undefined && sc !== screen)) { fail++; console.log('FAIL', name, '→', g, '|', l, '|', sc, '| how:', G && G.how, '| expected', grade, lap, screen); }
  return d;
}
/* Atul, Nov 17: follow the chart strictly. Step 1–2 first (e′ reduced + ≥1 marker, or e′ preserved / not available + ≥2 markers);
   if not present → Normal diastolic function, stop (no LAP line). If present → grading chart; its Normal DF is reported as normal.
   A measurement not entered is not available (never assumed abnormal). Cases traced by hand through the image. */
// 1) e′ 9/12 preserved; markers: avg E/e′ 7.6, E/A 1.33, LAVI 25 all normal → not present → Normal, stop
expectDD('normal', { mv_e: 80, mv_a: 60, e_sept: 9, e_lat: 12, trv: 2.3, lavi: 25 }, 'Normal', null, 'Not present');
expectDD('normal, no LAVI', { mv_e: 80, mv_a: 60, e_sept: 9, e_lat: 12, trv: 2.3 }, 'Normal', null, 'Not present');
// 1c) Atul's report (Nov 16), no TR: e′ preserved; only E/A 0.70 is a marker (LARS not available) → 1 of the 2 needed → Normal
expectDD('Atul report (no TR) → normal', { e_sept: 8.41, e_lat: 13.1, ee_sept: 5.3, ee_lat: 3.4, ee_avg: 4.0, mv_ea: 0.7, mv_e: 0.45, mv_a: 0.67, ivrt: 95, lavi: 28 }, 'Normal', null, 'Not present');
{ n++; const d = dd({ e_sept: 8.41, e_lat: 13.1, ee_avg: 4.0, mv_ea: 0.7, lavi: 28 }); if (d.it('dd_v1') || d.it('dd_lap')) { fail++; console.log('FAIL stop at top should hide the grading chart'); } }
// 1d) Step 1–2 present (e′ preserved, E/A 0.7 + LAVI 40) but all three grading variables normal → report Normal (Atul's rule)
expectDD('top present, chart all normal → normal', { e_sept: 9, e_lat: 12, ee_avg: 8, mv_ea: 0.7, lavi: 40, trv: 2.3 }, 'Normal', 'Normal', 'Screen positive');
// 2) Grade 1: e′ 5/7 reduced; E/A 0.63 is a marker → present; E/e′ avg 8.3, TR 2.4 normal → reduced e′ only, E/A ≤0.8 → Grade 1
expectDD('grade 1', { mv_e: 50, mv_a: 80, e_sept: 5, e_lat: 7, trv: 2.4 }, 'Grade 1', 'Normal', 'Screen positive');
// 3) Grade 2: e′ 5/7, E/e′ septal 20, TR 3.0 → three abnormal, E/A 1.25 <2
expectDD('grade 2', { mv_e: 100, mv_a: 80, e_sept: 5, e_lat: 7, trv: 3.0, lavi: 40 }, 'Grade 2', 'Increased', 'Screen positive');
// 4) Grade 3: three abnormal, E/A 2.4 ≥2
expectDD('grade 3', { mv_e: 120, mv_a: 50, e_sept: 5, e_lat: 6, trv: 3.2 }, 'Grade 3', 'Increased', 'Screen positive');
// 5) e′ reduced + LAVI 38 marker → present; reduced e′ only, E/A 1.21 >0.8 → LAVI 38 → increased LAP → Grade 2
expectDD('purple → grade 2', { mv_e: 70, mv_a: 58, e_sept: 5, e_lat: 8, trv: 2.5, lavi: 38 }, 'Grade 2', 'Increased', 'Screen positive');
// 5b) e′ reduced but no Step 2 marker (E/e′ 10.8, E/A 1.21, LAVI 28, LARS 30) → not present → Normal
expectDD('e′ reduced, no marker → normal', { mv_e: 70, mv_a: 58, e_sept: 5, e_lat: 8, trv: 2.5, lavi: 28, lars: 30 }, 'Normal', null, 'Not present');
// 6) e′ preserved, only E/e′ >14 as a marker → not present → Normal
expectDD('E/e′ only marker → normal', { mv_e: 120, mv_a: 90, e_sept: 7.5, e_lat: 8, trv: 2.4, lavi: 30 }, 'Normal', null, 'Not present');
// B: e′ preserved, markers E/e′ 15 (>14) + E/A 0.7 → present; chart: E/e′ increased only → no LAP marker (LAVI 30) → not covered
const dnc = expectDD('E/e′ only, no LAP marker → grade undetermined (chart silent)', { e_sept: 9, e_lat: 12, ee_avg: 15, mv_ea: 0.7, trv: 2.3, lavi: 30 }, 'NG', 'Normal', 'Screen positive');
n++; if (!/doesn't say which applies/.test(dnc.it('dd_grade').how)) { fail++; console.log('FAIL chart-silent explanation', dnc.it('dd_grade').how); }
// A (option 2): normal LAP from LAVI alone says so. e′ reduced + E/A 2.2 marker → present; reduced e′ only, E/A >0.8 → LAVI 30 → Grade 1
{ n++; const d = dd({ e_sept: 5, e_lat: 6, ee_avg: 10, mv_ea: 2.2, trv: 2.4, lavi: 30 }); const G = d.it('dd_grade');
  if (G.shown !== 'Grade 1' || !/based on LAVI only, PV S\/D and LARS not available/.test(G.how)) { fail++; console.log('FAIL A wording', G.shown, G.how); } }
// e′ reduced + LARS 17 marker; reduced e′ only, E/A 1.2 → LARS 17 → Grade 2 (TR not available → noted)
const dl = expectDD('reduced e′ only + LARS 17 → grade 2', { e_sept: 5, e_lat: 6, mv_e: 60, mv_a: 50, lavi: 30, lars: 17 }, 'Grade 2', 'Increased', 'Screen positive');
n++; if (!dl.notes.some(x => /Not available: TR velocity \/ PASP/.test(x))) { fail++; console.log('FAIL not-available note', dl.notes); }
// E/A not available on the reduced-e′-only branch with a LAP marker present (LAVI 40) → branches differ → grade not given
expectDD('reduced e′ only, no E/A, LAVI 40 → grade not given', { e_sept: 5, e_lat: 6, trv: 2.4, ee_avg: 8, lavi: 40 }, 'NG', null, 'Screen positive');
// no e′: needs ≥2 Step 2 markers
const dn = expectDD('no e′, 2 markers → grading chart', { ee_avg: 16, lavi: 40, mv_ea: 1.2, trv: 3.0 }, 'Grade 2', 'Increased', 'Screen positive');
n++; if (!dn.notes.some(x => /Not available: e′/.test(x)) || dn.it('dd_v1').warnText !== 'Not available') { fail++; console.log('FAIL no e′ shown as not available'); }
// Atul, Dec 3: EchoGuide's own rule for missing measurements
{ const g = v => { const it = item(run('M', v), 'dd_grade'); return it && (it.status === 'warn' ? it.warnText : it.message); };
  const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
  const INS = 'Insufficient measurements to assess', UND = 'Diastolic dysfunction – grade undetermined', N = 'Normal diastolic function';
  ok(g({ e_sept: 9, e_lat: 12 }) === N && g({ e_sept: 9 }) === N && g({ e_lat: 12 }) === N, 'normal e′ alone → normal');
  ok(g({ mv_e: 70, mv_a: 70 }) === INS && g({ ee_avg: 20 }) === INS && g({ mv_ea: 2.5 }) === INS && g({ lavi: 50 }) === undefined, 'no e′, one marker → insufficient');
  ok(g({ lavi: 28, mv_ea: 1.2 }) === INS && g({ lavi: 40, mv_ea: 1.2 }) === INS && g({ lavi: 28, mv_ea: 1.2, ee_avg: 9, lars: 30, trv: 2.3 }) === INS, 'no e′, screen not positive → insufficient, however many markers were measured');
  ok(g({ e_sept: 5 }) === INS && g({ e_sept: 5, e_lat: 6 }) === INS, 'reduced e′ with no Step 2 marker → insufficient');
  ok(g({ e_sept: 5, mv_ea: 1.2 }) === N, 'reduced e′, one marker measured and normal → normal (as the chart prints)');
  ok(g({ mv_ea: 0.7, lavi: 40 }) === UND && g({ mv_ea: 2.5, lavi: 50, trv: 2.5 }) === UND, 'positive screen without e′ and nothing abnormal entered → undetermined');
  ok(g({ e_sept: 12, e_lat: 16, mv_e: 90, mv_a: 42, lavi: 36 }) === N, 'screen positive, chart all normal with e′ → Normal DF (as printed)');
  { const it = item(run('M', { ee_avg: 20 }), 'dd_grade'); ok(/EchoGuide’s own rule/.test(it.how), 'labelled as EchoGuide’s own rule'); } }
// Atul (Dec 3): the diastolic chart rounds LAVI as the LA table does. 34.4 → 34 is not >34; 34.5 → 35 is a marker (e′ reduced → present) and a LAP marker → Grade 2
expectDD('LAVI 34.4 rounds to 34, not >34', { e_sept: 5, e_lat: 6, mv_e: 60, mv_a: 50, lavi: 34.4 }, 'Normal', null, 'Not present');
expectDD('LAVI 34.5 counts as >34', { e_sept: 5, e_lat: 6, mv_e: 60, mv_a: 50, lavi: 34.5 }, 'Grade 2', 'Increased', 'Screen positive');
// avg E/e′ 14.0 is not >14 for Step 2, but is ≥14 for the grading chart; 13.96 is neither
expectDD('E/e′ 13.96: no marker → normal', { e_sept: 9, e_lat: 12, ee_avg: 13.96, trv: 2.3, lavi: 25, mv_e: 80, mv_a: 60 }, 'Normal', null, 'Not present');
// Dec 10 (Atul; ASE 2025 Figure 3 legend): exclusions. Moderate MR no longer adds a note (the algorithm excludes severe primary MR only)
const DX = (values, sex = null) => { const r = E.compute({ sex, values }, REF, INPUTS); const d = r.groups.find(g => g.key === 'dia').items; return { G: d.find(i => i.id === 'dd_grade'), L: d.find(i => i.id === 'dd_lap'), S: d.find(i => i.id === 'dd_screen'), d }; };
const okx = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
const BASE = { e_sept: 5, e_lat: 6, mv_e: 60, mv_a: 90, trv: 2.4 }; // e′ reduced + E/A 0.67 → Grade 1, LAP normal
{ const { G, L } = DX(Object.assign({ mr_eroa: 0.35, mr_rvol: 70 }, BASE));
  okx(G.status === 'graded' && G.message === 'Grade 1 diastolic dysfunction' || /Grade 1/.test(G.message), 'moderate MR keeps the grade: ' + G.message);
  okx(!/isn’t applied/.test(G.how) && !/isn’t applied/.test(L.how), 'moderate MR: no note ' + G.how); }
{ const { G, L } = DX(Object.assign({ mr_eroa: 0.45, mr_rvol: 70 }, BASE));
  okx(/Grade 1/.test(G.message) && /Mitral regurgitation findings entered are in the severe range.*severe primary MR.*primary or secondary/.test(G.how) && /primary or secondary/.test(L.how), 'severe MR by measurements: grade kept, note added ' + G.how); }
{ const { G } = DX(Object.assign({ mr_eroa: 0.1, mr_rvol: 20 }, BASE)); okx(!/isn’t applied/.test(G.how), 'mild MR: no note'); }
{ const { G } = DX(Object.assign({ mv_pht: 60 }, BASE)); okx(/Grade 1/.test(G.message) && !/isn’t applied|not applied/.test(G.how), 'a normal half-time does not exclude: ' + G.how); }
{ const { G } = DX(Object.assign({ mv_pht: 149, mva: 1.6 }, BASE)); okx(/Grade 1/.test(G.message) && !/isn’t applied|not applied/.test(G.how), 'half-time 149 ms and area 1.6 cm² do not exclude: ' + G.how); }
{ const { G, L } = DX(Object.assign({ mv_pht: 150, mva: 2.2 }, BASE));
  okx(G.warnText === 'Not graded – mitral stenosis' && !L && /mitral pressure half-time 150 ms \(150 ms or more\)/.test(G.how) && !/valve area/.test(G.how), 'half-time 150 ms → not graded ' + G.how); }
{ const { G } = DX(Object.assign({ ms_meangrad: 12 }, BASE));
  okx(/Grade 1/.test(G.message) && /mean gradient \(12 mmHg\) is 5 mmHg or more, and no valve area or pressure half-time is in the severe range/.test(G.how), 'MS gradient alone: note only ' + G.how); }
{ const { G } = DX(Object.assign({ ms_meangrad: 4, mva: 3 }, BASE)); okx(/Grade 1/.test(G.message) && !/isn’t applied/.test(G.how), 'gradient 4 mmHg: no note ' + G.how); }
{ const { G, L, S, d } = DX(Object.assign({ mva: 1.2 }, BASE));
  okx(G.status === 'warn' && G.warnText === 'Not graded – mitral stenosis' && !L && !S && !d.some(i => /^dd_v/.test(i.id)), 'MVA 1.2 → not graded ' + JSON.stringify([G.warnText, G.how]));
  okx(/mitral valve area 1\.2 cm² \(1\.5 cm² or less\)/.test(G.how) && /would give: Grade 1/.test(G.how), 'MVA source and the would-give line ' + G.how); }
{ const { G } = DX(Object.assign({ pmv_meangrad: 4 }, BASE)); okx(G.warnText === 'Not graded – mitral valve replacement', 'prosthetic MV measurements → not graded ' + G.warnText); }
for (const [id, name] of [['dd_x_ms', 'mitral stenosis'], ['dd_x_mr', 'severe primary mitral regurgitation'], ['dd_x_mac', 'moderate or severe mitral annular calcification'], ['dd_x_mvi', 'mitral valve repair, replacement or TEER'], ['dd_x_htx', 'heart transplant'], ['dd_x_ph', 'noncardiac pulmonary hypertension'], ['dd_x_cp', 'pericardial constriction'], ['dd_x_lvad', 'LV assist device']]) {
  const { G, L } = DX(Object.assign({ [id]: 1 }, BASE));
  okx(G.warnText === 'Not graded – ' + name && !L && G.excluded.join() === id, id + ' = Yes → not graded ' + G.warnText);
  okx(/Grade 1/.test(DX(Object.assign({ [id]: 0 }, BASE)).G.message), id + ' = No changes nothing');
}
{ const { G } = DX(Object.assign({ rhythm_af: 1, dd_x_lvad: 1 }, BASE)); okx(G.warnText === 'Not graded – atrial fibrillation' && /atrial fibrillation and LV assist device/.test(G.how) && /these exclusions/.test(G.how), 'two exclusions listed ' + G.how); }
{ const r = E.compute({ sex: null, values: { dd_x_htx: 1, lvidd: 5 } }, REF, INPUTS); okx(!r.groups.find(g => g.key === 'dia') || !r.groups.find(g => g.key === 'dia').items.some(i => i.id === 'dd_grade'), 'exclusion alone, no diastolic measurements: no diastolic result'); }
// 7) no TR: e′ reduced + E/A 0.63 → present; reduced e′ only (TR not available, counts as not abnormal) → E/A ≤0.8 → Grade 1
const d7 = expectDD('no TR → grade 1 with note', { mv_e: 50, mv_a: 80, e_sept: 5, e_lat: 7 }, 'Grade 1', 'Normal', 'Screen positive');
n++; if (!d7.notes.some(x => /Not available: TR/.test(x))) { fail++; console.log('FAIL no-TR note', d7.notes); }
// 8) three abnormal but no A wave → increased LAP, grade not given (E/A needed for 2 vs 3)
const d8 = expectDD('no E/A', { mv_e: 110, e_sept: 5, e_lat: 6, trv: 3.1 }, 'NG', 'Increased', 'Screen positive');
n++; if (!/E\/A not available/.test(d8.it('dd_grade').how)) { fail++; console.log('FAIL E/A hint', d8.it('dd_grade').how); }
// 9) PASP from TR 2.6 + IVC 2.3/30% (RAP 15) = 42 ≥35 → variable 3 abnormal; with e′ 5/6 and E/e′ ≥14 → three → E/A 1.0 → Grade 2
expectDD('PASP from IVC', { mv_e: 90, mv_a: 90, e_sept: 5, e_lat: 6, trv: 2.6, ivc: 2.3, ivc_collapse: 30 }, 'Grade 2', 'Increased');
// 10) ratios given directly (no E): E/e′ 16, E/A 2.2, e′ septal 5, TR 3.0 → Grade 3
expectDD('ratios entered', { ee_avg: 16, mv_ea: 2.2, e_sept: 5, trv: 3.0 }, 'Grade 3', 'Increased');
// 11) exceptions note always present
n++; if (!dd({ mv_e: 80, mv_a: 60, e_sept: 9, e_lat: 12, trv: 2.3 }).notes.some(x => /atrial fibrillation/.test(x))) { fail++; console.log('FAIL exceptions note'); }


// ESC/EACTS 2025 AS flowchart (Atul, Nov 27), alongside the ASE grade
const ok = (c, m) => { n++; if (!c) { fail++; console.log("FAIL", m); } };
{
  const esc = v => { const it = item(run('M', v), 'as:esc'); return it ? it.message : null; };
  const big = { height: 175, weight: 80 };   // BSA ~1.96
  const cases = [
    [{ av_vmax: 4.5, av_meangrad: 50, ava: 0.8, ...big }, 'Severe AS'],
    [{ av_vmax: 4.2, av_meangrad: 45, ava: 1.2, ...big }, 'Consider severe AS or a high-flow state (high gradient with AVA >1 cm²)'],
    [{ av_vmax: 3.5, av_meangrad: 30, ava: 0.9, svi: 40, ...big }, 'Normal-flow, low-gradient AS (severe AS less likely)'],
    [{ av_vmax: 3.5, av_meangrad: 30, ava: 0.9, svi: 30, lvef: 60, ...big }, 'Consider paradoxical low-flow, low-gradient severe AS'],
    [{ av_vmax: 3.5, av_meangrad: 30, ava: 0.9, svi: 30, lvef: 40, ...big }, 'Consider classical low-flow, low-gradient severe AS (or pseudo-severe AS)'],
    [{ av_vmax: 3.5, av_meangrad: 30, ava: 1.2, ...big }, 'Non-severe AS'],
    [{ av_vmax: 4.3, av_meangrad: 35, ava: 0.9, svi: 40, ...big }, 'Normal-flow, low-gradient AS (severe AS less likely)'],   // discordant: Vmax ≥4 but MPG <40
    [{ av_vmax: 3.5, av_meangrad: 30, ava: 0.95, height: 150, weight: 45 }, 'Not determined'],   // AVA ≤1 but AVAi 0.68 >0.6
    [{ av_vmax: 3.5, av_meangrad: 30, ava: 0.9, ...big }, 'Not determined'],   // needs SVi
    [{ av_vmax: 1.2, av_meangrad: 3, ava: 3.0, ...big }, null]   // not suspected AS: not shown
  ];
  for (const [v, want] of cases) { const got = esc(v); ok(got === want, `ESC AS ${JSON.stringify(v)} → ${got}, want ${want}`); }
  const it = item(run('M', { av_vmax: 3.5, av_meangrad: 30, ava: 1.2 }), 'as:verdict');
  ok(it && it.id === 'as:verdict', 'the ASE grade is still the AS verdict');
}
// Nov 29, 2026 (beta review). Atul: follow the ASE chart strictly, so "All normal" on the grading chart stays Normal DF
// even when Step 1–2 was positive (a change to "not graded" was made and reverted the same day).
{
  const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
  let r2 = run('M', { e_sept: 9, ee_avg: 12.2, trv: 2.5, mv_ea: 2.6, lavi: 52 }), g = item(r2, 'dd_grade');
  ok(g && g.status === 'graded' && g.message === 'Normal diastolic function' && item(r2, 'dd_lap').shown === 'Normal' && item(r2, 'dd_screen').shown === 'Screen positive', 'screen positive + chart all normal → Normal DF, as the chart prints');
  // atrial fibrillation: the chart doesn't apply → no grade, no LAP line, and it says what the chart would have given
  r2 = run('M', { e_sept: 5, ee_avg: 16, trv: 3.0, mv_ea: 2.4, lavi: 40, rhythm_af: 1 }); g = item(r2, 'dd_grade');
  ok(g && g.status === 'warn' && g.warnText === 'Not graded – atrial fibrillation' && /Grade 3/.test(g.how) && !item(r2, 'dd_lap'), 'AF → not graded: ' + JSON.stringify(g && [g.status, g.warnText, g.how]));
  ok(/^Grade 3/.test(item(run('M', { e_sept: 5, ee_avg: 16, trv: 3.0, mv_ea: 2.4, lavi: 40, rhythm_af: 0 }), 'dd_grade').message), 'AF = No changes nothing');
  // the aorta's severity bands are labelled as EchoGuide's own
  ok(/EchoGuide’s own bands/.test(item(run('M', { ao_sinus: 4.2 }), 'ao_sinus').how), 'aorta bands labelled as a convention');
}
// Dec 2, 2026 (calculator review)
{
  const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
  const gr = (sex, v, id) => { const it = item(run(sex, v), id); return it && (it.status === 'graded' ? it.grades[0] : it.status); };
  // Dec 13 (Atul: "if it's on the boundary, don't round arbitrarily"): a value between two printed ranges is on the boundary of
  // both, not rounded into one. An open-ended cell still starts at the next printed step (Dec 2), so 48 < LAVI < 49 is between.
  const bg = (sex, v, id) => { const it = item(run(sex, v), id); return it && it.status + ':' + it.grades.join('/'); };
  ok(bg('M', { lavi: 48.4 }, 'lavi') === 'boundary:moderate/severe' && bg('M', { lavi: 48.6 }, 'lavi') === 'boundary:moderate/severe' && gr('M', { lavi: 48 }, 'lavi') === 'moderate' && gr('M', { lavi: 49 }, 'lavi') === 'severe', 'LAVI 48.4 and 48.6 on the boundary; 48 moderate, 49 severe');
  ok(bg('M', { lavi: 34.4 }, 'lavi') === 'boundary:normal/mild' && bg('M', { lavi: 41.5 }, 'lavi') === 'boundary:mild/moderate', 'LAVI 34.4 and 41.5 on the boundary');
  ok(bg('M', { lvef: 29.6 }, 'lvef') === 'boundary:severe/moderate' && bg('M', { lvef: 29.4 }, 'lvef') === 'boundary:severe/moderate' && gr('F', { lvef: 30 }, 'lvef') === 'moderate' && gr('M', { lvef: 29 }, 'lvef') === 'severe', 'LVEF 29.4 and 29.6 on the boundary; 30 moderate, 29 severe');
  { const it = item(run('M', { lvedv: 200, lvesv: 141 }), 'lvef'); ok(it.shown === '29.5' && it.status === 'boundary', 'LVEF from volumes 29.5 is shown as 29.5, on the boundary: ' + it.shown + ' ' + it.status); }
  ok(bg('M', { lvidd: 6.84 }, 'lvidd') === 'boundary:moderate/severe' && gr('M', { lvidd: 6.8 }, 'lvidd') === 'moderate' && gr('M', { lvidd: 6.9 }, 'lvidd') === 'severe', 'LVIDd 6.84 on the boundary; 6.8 moderate, 6.9 severe');
  ok(bg('F', { lvmass_lin_i: 121.4 }, 'lvmass_lin_i') === 'boundary:moderate/severe' && gr('F', { lvmass_lin_i: 122 }, 'lvmass_lin_i') === 'severe', 'LV mass index 121.4 on the boundary');
  // the outer edge of a table has no second range: still rounded to the printed step
  ok(gr('M', { lavi: 15.7 }, 'lavi') === 'normal', 'LAVI 15.7 at the lower edge still rounds to 16');
  // rows printed with ≤ / ≥ signs are still compared exactly
  ok(gr(null, { trv: 2.79 }, 'trv') === 'normal' && gr(null, { rv_basal: 4.91 }, 'rv_basal') === 'severe', 'inequality rows unchanged');
  // a printed TR peak gradient is enough for RVSP without a TR velocity
  { const r = run(null, { tr_pg: 30, rap: 8 }), it = item(r, 'rvsp'); ok(it && it.shown === '38' && it.grades[0] === 'mild' && /TR peak gradient 30/.test(it.how), 'RVSP from TR gradient + RAP: ' + JSON.stringify(it && [it.shown, it.how])); }
  { const r = run(null, { tr_pg: 30, ivc: 1.8, ivc_collapse: 60 }), it = item(r, 'rvsp'); ok(it && it.shown === '33' && it.grades[0] === 'normal', 'RVSP from TR gradient + IVC'); }
  ok(!item(run(null, { tr_pg: 30 }), 'rvsp'), 'no RAP → no RVSP');
  // RA volume index (area-length): printed “>39” read as >38, so 39 is graded
  ok(gr(null, { ravi_al: 39 }, 'ravi_al') === 'moderate' && gr(null, { ravi_al: 38 }, 'ravi_al') === 'mild' && gr(null, { ravi_al: 45 }, 'ravi_al') === 'severe', 'RAVI area-length 39 moderate');
}
// Atul (Dec 3): LVEF above the range reads Hyperdynamic and counts as normal; RA pressure: only 15 or more is abnormal
{ const h = item(run('M', { lvef: 76 }), 'lvef');
  ok(h.status === 'graded' && h.grades[0] === 'normal' && h.message === 'Hyperdynamic' && h.hyper && /EchoGuide’s own word/.test(h.how), 'LVEF 76 → Hyperdynamic, counted as normal');
  ok(item(run('M', { lvef: 60 }), 'lvef').message === 'Normal' && !item(run('M', { lvef: 60 }), 'lvef').hyper, 'LVEF 60 stays Normal');
  const rp = v => item(run('M', { rap: v }), 'rap');
  ok(rp(3).message === 'Normal' && rp(5).message === 'Normal' && rp(3).grades[0] === 'normal', 'RAP 3 and 5 → Normal');
  ok(rp(8).message === 'Intermediate' && !rp(8).grades.length && rp(10).message === 'Intermediate', 'RAP 8 and 10 → Intermediate, no grade');
  ok(rp(15).message === 'Elevated' && rp(15).grades[0] === 'moderate' && rp(20).message === 'Elevated', 'RAP 15 and 20 → Elevated');
}
// ChatGPT review (Dec 9): impossible inputs are not graded
{ const e = item(run('M', { lvef: 120 }), 'lvef');
  ok(e.status === 'invalid' && e.message === 'Not graded: check the measurement' && /believable range is 1–100%/.test(e.how), 'LVEF 120 → check the measurement, not Hyperdynamic');
  ok(item(run('M', { lvef: 0 }), 'lvef').status === 'invalid', 'LVEF 0 → check the measurement');
  const dd = v => item(run('M', v), 'dd_grade');
  const a0 = { mv_e: 80, mv_a: 0, e_sept: 4, e_lat: 5, trv: 3.1 };
  ok(!/Grade 3/.test(dd(a0).message || dd(a0).warnText || ''), 'A velocity 0 is not read as E/A ≥2 (was Grade 3)');
  ok(item(run('M', a0), 'ea').shown === 'Not used', 'E/A with A 0 says not used');
  ok(/Grade 2/.test(dd(Object.assign({}, a0, { mv_a: 50 })).message), 'A 50 still Grade 2');
  ok(!item(run('M', { lvedv: 180, bsa: -2 }), 'lvedv_i'), 'BSA below 0 indexes nothing');
}
// The diastolic chart compares PASP as a whole number and leaves out a LAVI below 5 (Atul, Dec 13 and 25; limits C15, C46)
{ const g = v => item(run('M', v), 'dd_grade').message;
  const base = { mv_e: 50, mv_a: 80, e_sept: 4, e_lat: 5, bsa: 2, lav: 72 };
  ok(g(Object.assign({}, base, { rvsp: 34.6 })) === g(Object.assign({}, base, { rvsp: 35 })), 'PASP 34.6 counts as 35 in the diastolic chart');
  ok(g(Object.assign({}, base, { rvsp: 34.4 })) === g(Object.assign({}, base, { rvsp: 34 })), 'PASP 34.4 counts as 34 in the diastolic chart');
  ok(g(Object.assign({}, base, { rvsp: 34 })) !== g(Object.assign({}, base, { rvsp: 35 })), 'PASP 34 and 35 give different results here, so the two checks above mean something');
  const noLa = { mv_e: 80, mv_a: 50, e_sept: 4, e_lat: 5, trv: 2.4 };
  ok(g(Object.assign({}, noLa, { bsa: 2, lav: 8 })) === g(noLa), 'LAVI 4 is left out of the diastolic chart');
  ok(g(Object.assign({}, noLa, { bsa: 2, lav: 50 })) !== g(noLa), 'LAVI 25 is used, so the check above means something');
}
// A printed RVSP that disagrees with the report's own TR gradient + RA pressure is used nowhere else (Atul, Nov 23; limits C24)
{ const g = v => item(run('M', v), 'dd_grade').message;
  const base = { mv_e: 50, mv_a: 80, e_sept: 4, e_lat: 5, bsa: 2, lav: 72 };
  const off = Object.assign({}, base, { tr_pg: 20, rap: 3, rvsp: 45 });
  ok(/^Discrepancy/.test(item(run('M', off), 'rvsp').message || item(run('M', off), 'rvsp').warnText), 'RVSP 45 against 20 + 3 is a discrepancy');
  ok(g(off) !== g(Object.assign({}, base, { rvsp: 45 })) && g(off) === g(Object.assign({}, base, { rvsp: 23 })), 'a discrepant RVSP is left out of the diastolic chart');
  const w = v => { const i = item(run('M', Object.assign({ tr_pg: 31.4, rap: 3 }, v)), 'rvsp'); return /^Discrepancy/.test(i.message || i.warnText || ''); };
  ok(w({ rvsp: 36 }) && !w({ rvsp: 35.9 }), 'the 2 mmHg are counted from the sum in whole mmHg (31.4 + 3 = 34)');
}
// The lowest and highest believable values (Atul, Dec 25, 2026: "Yes, use these limits"; EchoGuide's own rule, C46), typed here again
// from the card he approved, in the units it showed: [ids, lowest, highest, factor from the code's unit]. 0 as the lowest means "above 0".
{ const CARD = [
    [['lvef', 'rv_fac', 'rv_3d_ef', 'rv_fws', 'lars', 'ar_rf', 'mr_rf', 'pr_rf'], 1, 100], [['tapse', 'ivsd', 'lvpwd', 'ivc'], 3, 70, 10], [['rv_s', 'e_sept', 'e_lat', 'e_avg'], 1, 40],
    [['ava', 'mva', 'ts_area'], 0, 15], [['avai'], 0, 10], [['av_vr'], 0, 3], [['svi'], 0, 200],
    [['lvidd'], 20, 120, 10], [['lvidd_i'], 10, 80, 10], [['lvedv'], 10, 1000], [['lvedv_i', 'lavi'], 5, 500], [['lvmass_lin_i'], 0, 700], [['ravi_disks', 'ravi_al', 'rv_3d_edv_i'], 0, 500],
    [['ra_area'], 0, 150], [['ra_minor', 'ra_major', 'ao_sinus', 'ao_asc'], 10, 150, 10], [['rv_basal', 'rv_mid', 'pa'], 10, 120, 10], [['rv_basal_i'], 5, 80, 10],
    [['rvsp', 'av_meangrad'], 0, 200], [['trv', 'av_vmax'], 0, 8], [['ms_meangrad', 'ts_meangrad'], 0, 60], [['mv_pht', 'ts_pht'], 10, 1000], [['ts_vti'], 0, 300],
    [['ar_eroa', 'mr_eroa', 'tr_eroa'], 0, 5], [['ar_rvol', 'mr_rvol', 'tr_rvol'], 0, 500], [['ee_sept', 'ee_lat', 'ee_avg'], 0, 100], [['mv_ea', 'pv_sd'], 0, 20], [['rap'], -1, 50], [['rwt'], 0, 5]
  ];
  const seen = new Set();
  const used = (id, v) => { const x = run('M', { [id]: v }), its = x.groups.flatMap(g => g.items); return { in: id in x.values, bad: its.filter(i => i.status === 'invalid').length, ref: x.refused.length }; };
  for (const [ids, lo, hi, k = 1] of CARD)
    for (const id of ids) {
      seen.add(id);
      const inside = [lo > 0 ? lo / k : lo === 0 ? 0.001 : 0, hi / k], out = [lo > 0 ? lo / k - 0.01 : lo === 0 ? 0 : -1, hi / k + 0.01];
      ok(inside.every(v => { const u = used(id, v); return u.in && !u.bad && !u.ref; }), `${id}: ${inside} are still used`);
      ok(out.every(v => { const u = used(id, v); return !u.in && u.bad === 1 && u.ref === 1; }), `${id}: ${out} are listed as "check the measurement" and not used`);
    }
  ok(Object.keys(E.LIMITS).every(id => seen.has(id)) && [...seen].every(id => E.LIMITS[id]), 'the card and the code have limits for the same measurements');
  const verdict = (v, k) => { const g = run('M', v).groups.find(x => x.key === k); return g && g.items.find(i => i.id.endsWith(':verdict')).message; };
  // the examples of the card
  ok(item(run('M', { lvef: 0.55 }), 'lvef').message === 'Not graded: check the measurement', 'LVEF 0.55 → check the measurement');
  ok(verdict({ av_vmax: 42 }, 'v_as') === 'Not graded: check the measurement' && verdict({ mva: 0 }, 'v_ms') === 'Not graded: check the measurement', 'velocity 42 m/s and MVA 0 → check the measurement');
  ok(item(run('M', { lvidd: 2.5 }), 'lvidd').message === 'Normal', 'LVIDd 25 mm → normal');
  ok(item(run('M', { lvef: 4 }), 'lvef').grades[0] === 'severe' && item(run('M', { tapse: 0.4 }), 'tapse').grades[0] === 'severe' && verdict({ mva: 0.3 }, 'v_ms') === 'Consider severe mitral stenosis', 'LVEF 4%, TAPSE 4 mm and MVA 0.3 cm² are still graded');
  // a minus sign on a velocity is ignored, on anything else it is not
  ok(verdict({ av_vmax: -4.2 }, 'v_as') === 'Severe AS' && item(run('M', { trv: -3.2 }), 'trv').grades[0] === 'moderate' && item(run('M', { e_sept: -5 }), 'e_sept').shown === '5', '−4.2 m/s → Severe AS; a negative TR velocity and e′ count without their sign');
  ok(run('M', { av_meangrad: -45 }).refused.length === 1 && run('M', { lars: -20, rv_fws: -20 }).refused.length === 0, 'a negative gradient is refused; a strain may be printed with its sign');
  // the next measurement decides
  ok(item(run('M', { lvef: 0.55, lvedv: 120, lvesv: 54 }), 'lvef').shown === '55', 'LVEF 0.55 printed: the volumes decide');
  ok(item(run('M', { lavi: 0.3, lav: 60, bsa: 2 }), 'lavi').shown === '30' && item(run('M', { lavi: 0.3, lav: 60, bsa: 2 }), 'lavi_out').status === 'invalid', 'LAVI 0.3 printed: LA volume ÷ BSA decides, and the printed one is listed');
  ok(verdict({ av_vmax: 42, av_meangrad: 45 }, 'v_as') === 'Severe AS' && verdict({ av_vmax: 42, ava: 0.8 }, 'v_as') === 'Consider severe AS', 'velocity 42 m/s beside another severe value: that one decides');
  ok(verdict({ av_vmax: 42, ava: 1.2 }, 'v_as') === 'Not graded: check the measurement', 'velocity 42 m/s beside one value that gives no result');
  ok(verdict({ ar_rf: 120 }, 'v_ar') === 'Not graded: check the measurement' && /severe range/.test(verdict({ ar_rf: 120, ar_vcw: 0.7 }, 'v_ar')), 'a regurgitant fraction of 120% is not a finding');
  ok(/^Not graded: check/.test(verdict({ ts_area: 0 }, 'v_ts')) && verdict({ ts_area: 0, ts_meangrad: 7 }, 'v_ts') === 'Consider significant tricuspid stenosis', 'the same for the tricuspid valve');
  // calculated values are checked too, and nothing is calculated from a refused one
  ok(/^Not graded: check/.test(verdict({ lvot_d: 5, lvot_vti: 20, av_vti: 20, bsa: 2 }, 'v_as')), 'a calculated AVA of 19.6 cm² is refused, and no index is worked out from it');
  ok(run('M', { trv: 7.5, rap: 15 }).refused.map(x => x.id + x.calc).join() === 'rvsptrue' && item(run('M', { trv: 7.5, rap: 15 }), 'rvsp').status === 'invalid', 'a calculated RVSP of 240 mmHg is refused');
  ok(!item(run('M', { ivsd: 6, lvpwd: 6, lvidd: 10, bsa: 1.5 }), 'geometry') && !item(run('M', { ivsd: 6, lvpwd: 6, lvidd: 10, bsa: 1.5 }), 'dd_grade'), 'an impossible calculated LV mass index gives no geometry');
  ok(item(run('M', { ee_avg: 240, mv_e: 80, e_sept: 8, e_lat: 10 }), 'ee_avg').shown === '8.9', 'E/e′ 240 printed: E ÷ e′ decides');
  // the aortic stenosis LVEF step never uses an impossible LVEF (it did before: a known gap)
  const low = { av_vmax: 3.2, av_meangrad: 25, ava: 0.8, svi: 28 };
  ok(/^Consider paradoxical/.test(verdict({ ...low, lvef: 60 }, 'v_as')) && verdict({ ...low, lvef: 120 }, 'v_as') === 'Low-flow, low-gradient AS – not graded', 'low-flow AS with an LVEF of 120%: the LVEF is missing');
}
console.log(fail ? `${fail}/${n} engine checks failed` : `all ${n} engine checks pass`);
process.exit(fail ? 1 : 0);
