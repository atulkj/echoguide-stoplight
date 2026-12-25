// Valve grading: cases traced by hand through the EchoGuide tables and flowcharts.
const E = require('./engine.js'); const REF = require('./reference.json'); const INPUTS = require('./inputs.json');
let fail = 0, n = 0;
const run = (vals, sex = null) => E.compute({ sex, values: vals }, REF, INPUTS);
const grp = (r, k) => r.groups.find(g => g.key === 'v_' + k);
const it = (r, k, id) => { const g = grp(r, k); return g && g.items.find(i => i.id === `${k}:${id}`); };
function verdict(name, vals, k, expectTone, expectText, sex) {
  n++; const r = run(vals, sex); const v = it(r, k, 'verdict');
  const tone = v ? (v.status === 'warn' ? 'warn' : v.grades[0]) : 'none';
  if (!v || tone !== expectTone || (expectText && !v.message.toLowerCase().includes(expectText.toLowerCase()))) {
    fail++; console.log('FAIL', name, '→', v ? `${tone} | ${v.message} | ${v.how}` : 'no verdict', '| expected', expectTone, expectText);
  }
  return r;
}
function param(name, vals, k, id, expect, sex) {
  n++; const r = run(vals, sex); const x = it(r, k, id);
  const got = x ? (x.status === 'graded' ? x.message : x.status) : 'missing';
  if (got !== expect) { fail++; console.log('FAIL', name, '→', got, x && x.message, '| expected', expect); }
}
// ---- AS (Table 3; no flowchart → favours) ----
verdict('AS all severe', { av_vmax: 4.3, av_meangrad: 48, ava: 0.8, avai: 0.4 }, 'as', 'severe', 'Severe AS');
// Atul, Dec 13: not severe by velocity and gradient with AVA ≤1 cm² → the ESC/EACTS 2025 flowchart's low-gradient side
verdict('AS low gradient, AVA ≤1, no SVi → not graded', { av_vmax: 3.5, av_meangrad: 30, ava: 0.9 }, 'as', 'warn', 'Low-gradient AS with a small valve area – not graded');
verdict('AS low gradient, SVi >35 → normal flow', { av_vmax: 3.5, av_meangrad: 30, ava: 0.9, svi: 40 }, 'as', 'warn', 'Normal-flow, low-gradient AS (severe AS less likely)');
verdict('AS low gradient, SVi ≤35, no LVEF → not graded', { av_vmax: 3.5, av_meangrad: 30, ava: 0.9, svi: 35 }, 'as', 'warn', 'Low-flow, low-gradient AS – not graded');
verdict('AS low flow, LVEF ≥50 → paradoxical', { av_vmax: 3.5, av_meangrad: 30, ava: 0.9, svi: 30, lvef: 50 }, 'as', 'warn', 'Consider paradoxical low-flow, low-gradient severe AS');
verdict('AS low flow, LVEF <50 → classical', { av_vmax: 3.5, av_meangrad: 30, ava: 1.0, svi: 30, lvef: 49 }, 'as', 'warn', 'Consider classical low-flow, low-gradient severe AS');
verdict('AS low gradient, AVA 1.1 but indexed AVA 0.55 → low-gradient side (either one enters)', { av_vmax: 3.5, av_meangrad: 30, ava: 1.1, avai: 0.55, svi: 30, lvef: 60 }, 'as', 'warn', 'Consider paradoxical low-flow, low-gradient severe AS');
verdict('AS low gradient, indexed AVA exactly 0.6 enters the low-gradient side', { av_vmax: 3.5, av_meangrad: 30, ava: 1.1, avai: 0.6, svi: 30, lvef: 60 }, 'as', 'warn', 'Consider paradoxical low-flow, low-gradient severe AS');
verdict('AS low gradient, AVA 0.95 with indexed AVA 0.7 → low-gradient side', { av_vmax: 3.5, av_meangrad: 30, ava: 0.95, avai: 0.7 }, 'as', 'warn', 'Low-gradient AS with a small valve area – not graded');
verdict('AS moderate gradients, AVA 1.2 → moderate, AVA not noted as higher', { av_vmax: 3.5, av_meangrad: 30, ava: 1.2 }, 'as', 'moderate', 'Moderate AS');
verdict('AS severe by velocity, AVA 0.9 → severe (the low-gradient side is not used)', { av_vmax: 4.2, av_meangrad: 35, ava: 0.9 }, 'as', 'severe', 'Severe AS');
{ n++; const v = it(run({ av_vmax: 2.7, av_meangrad: 15, av_vr: 0.2 }), 'as', 'verdict'); if (!/Note: Velocity ratio 0.20 is in the severe column, higher than peak velocity and mean gradient give/.test(v.how)) { fail++; console.log('FAIL AS higher-column note', v.how); } }
verdict('AS mild-column gradient alone, AVA severe → low-gradient side', { av_meangrad: 12, ava: 0.8 }, 'as', 'warn', 'Low-gradient AS with a small valve area – not graded');
verdict('AS mild-column gradient alone, velocity ratio severe → no grade', { av_meangrad: 12, av_vr: 0.2 }, 'as', 'warn', 'Parameters disagree');
verdict('AS two agreeing → graded', { av_vmax: 3.5, av_meangrad: 30 }, 'as', 'moderate', 'Moderate AS');
// Atul, Dec 13, 2026: the higher column of peak velocity and mean gradient decides; one of them is enough
verdict('AS velocity alone, no-AS column → No AS', { av_vmax: 2.2 }, 'as', 'normal', 'No AS');
verdict('AS velocity alone severe → severe', { av_vmax: 4.6 }, 'as', 'severe', 'Severe AS');
verdict('AS gradient alone severe → severe', { av_meangrad: 45 }, 'as', 'severe', 'Severe AS');
verdict('AS velocity moderate, gradient severe → severe', { av_vmax: 3.8, av_meangrad: 42 }, 'as', 'severe', 'Severe AS');
verdict('AS 4.0 and 40 (printed in two columns) → severe', { av_vmax: 4.0, av_meangrad: 40 }, 'as', 'severe', 'Severe AS');
verdict('AS severe gradients, AVA moderate → severe', { av_vmax: 4.2, av_meangrad: 42, ava: 1.2 }, 'as', 'severe', 'Severe AS');
verdict('AS moderate gradients, AVA mild column → moderate', { av_vmax: 3.2, av_meangrad: 22, ava: 1.6 }, 'as', 'moderate', 'Moderate AS');
// Atul, Dec 13: the native-valve stenosis table is not applied to a prosthetic valve
{ n++; const r = run({ av_vmax: 4.6, x_pav: 1 }); if (JSON.stringify(r).includes('"as:verdict"')) { fail++; console.log('FAIL stated aortic prosthesis: native AS table still applied'); } }
{ n++; const r = run({ av_vmax: 4.6, pav_vmax: 4.6 }); if (JSON.stringify(r).includes('"as:verdict"')) { fail++; console.log('FAIL prosthetic AV measurement: native AS table still applied'); } }
{ n++; const r = run({ av_vmax: 4.6, x_pav: 0 }); if (!JSON.stringify(r).includes('"as:verdict"')) { fail++; console.log('FAIL x_pav 0: native AS table should apply'); } }
{ n++; const r = run({ mva: 0.9, ms_meangrad: 12, x_pmv: 1 }); if (JSON.stringify(r).includes('"ms:verdict"')) { fail++; console.log('FAIL stated mitral prosthesis: native MS table still applied'); } }
verdict('AS AVA alone → not enough', { ava: 0.8 }, 'as', 'warn', 'Not enough information');
verdict('AS gradient alone mild column → no significant AS', { av_meangrad: 12 }, 'as', 'warn', 'No significant AS');
param('AS Vmax 4.0 boundary', { av_vmax: 4.0 }, 'as', 'av_vmax', 'boundary');
param('AS computed AVA 0.96 is severe (exact, not rounded up)', { lvot_d: 2.0, lvot_vti: 20, av_vti: 65.4 }, 'as', 'ava', 'Severe');
// ---- AR (flowchart) ----
verdict('AR 4 severe criteria → not graded, 4 findings in the severe range', { ar_vcw: 0.7, ar_jet_lvot: 70, ar_pht: 180, ar_reversal: 3 }, 'ar', 'warn', 'Not graded – 4 findings in the severe range');
verdict('AR 4 mild criteria → not graded, 4 findings in the mild range', { ar_vcw: 0.2, ar_jet_lvot: 20, ar_conv: 1, ar_cw: 1 }, 'ar', 'warn', 'Not graded – 4 findings in the mild range');
verdict('AR quant grade III → not graded, 3 findings in the moderate range', { ar_vcw: 0.4, ar_pht: 350, ar_rvol: 50, ar_rf: 45, ar_eroa: 0.25 }, 'ar', 'warn', 'Not graded – 3 findings in the moderate range');
verdict('AR grade III + 3 severe criteria → not graded, findings in different ranges', { ar_vcw: 0.4, ar_rvol: 50, ar_rf: 45, ar_eroa: 0.25, ar_flail: 1, ar_conv: 3, ar_reversal: 3 }, 'ar', 'warn', 'Not graded – findings in different ranges');
// Dec 13 (Atul): the chamber criteria follow the Simplified analysis's LV size (LVEDV/BSA and LVIDd; an absolute LVEDV when neither is there)
verdict('AR enlarged LV with normal EF is listed, not counted → not graded, 3 findings in the severe range', { ar_flail: 1, ar_conv: 3, ar_reversal: 3, lvedv: 210, lvef: 60 }, 'ar', 'warn', 'Not graded – 3 findings in the severe range', 'M');
verdict('AR: LVEDV/BSA normal, LVIDd dilated → not graded, 3 findings in the severe range', { ar_flail: 1, ar_conv: 3, ar_reversal: 3, lvedv_i: 60, lvidd: 6.6, lvef: 60 }, 'ar', 'warn', 'Not graded – 3 findings in the severe range', 'M');
verdict('AR: LVEDV/BSA and LVIDd both dilated: enlarged LV listed, not counted → not graded, 3 findings in the severe range', { ar_flail: 1, ar_conv: 3, ar_reversal: 3, lvedv_i: 80, lvidd: 6.6, lvef: 60 }, 'ar', 'warn', 'Not graded – 3 findings in the severe range', 'M');
verdict('Q4: AR 2 severe criteria, no quant → not graded, 2 findings in the severe range', { ar_pht: 180, ar_conv: 3 }, 'ar', 'warn', 'Not graded – 2 findings in the severe range');
// ---- MR (flowchart) ----
verdict('MR 4 severe criteria → not graded, 4 findings in the severe range', { mr_flail: 1, mr_vcw: 0.8, pisa_r: 1.1, alias_v: 40, mr_pv: 3 }, 'mr', 'warn', 'Not graded – 4 findings in the severe range');
verdict('MR PISA grade III → not graded, 2 findings in the moderate range', { pisa_r: 0.9, alias_v: 35, mr_vmax: 5, mr_vti: 140 }, 'mr', 'warn', 'Not graded – 2 findings in the moderate range');
verdict('MR grade III + elliptical orifice → not graded, 2 findings in the moderate range', { pisa_r: 0.9, alias_v: 35, mr_vmax: 5, mr_vti: 140, mr_elliptical: 1 }, 'mr', 'warn', 'Not graded – 2 findings in the moderate range');
verdict('MR 3 mild criteria; A-wave dominance listed, not counted → not graded, 3 findings in the mild range', { mr_jet: 1, mr_vcw: 0.25, mr_cw: 1, mv_e: 60, mv_a: 90 }, 'mr', 'warn', 'Not graded – 3 findings in the mild range');
n++; { const r = run({ pisa_r: 1.1, alias_v: 50, mr_flail: 1 }); const c = it(r, 'mr', 'crit_severe'); if (!c || !/outside 30–40|PISA radius/.test(c.how) || c.shown !== '1 of 6') { fail++; console.log('FAIL Nyquist outside 30-40 not counted', c && c.shown, c && c.how); } }
// ---- TR (most criteria) ----
verdict('TR most severe criteria → not graded, 4 findings in the severe range', { tr_flail: 1, tr_jet: 3, tr_vcw: 0.8, tr_hv: 3 }, 'tr', 'warn', 'Not graded – 4 findings in the severe range');
verdict('TR quant moderate → not graded, 3 findings in the moderate range', { tr_vcw: 0.5, tr_eroa: 0.3, tr_rvol: 35 }, 'tr', 'warn', 'Not graded – 3 findings in the moderate range');
param('TR EROA 0.40 severe (Table 14)', { tr_eroa: 0.40 }, 'tr', 'tr_eroa', 'Severe');
param('TR IVC 2.0 is a printed gap', { tr_vcw: 0.5, ivc: 2.0 }, 'tr', 'ivc', 'gap');
// ---- PR ----
verdict('PR 3 severe criteria → not graded, 3 findings in the severe range', { pr_jet_annulus: 75, pr_pht: 90, pr_early_term: 1 }, 'pr', 'warn', 'Not graded – 3 findings in the severe range');
verdict('PR RF moderate alone → not graded, 1 finding in the moderate range', { pr_rf: 30 }, 'pr', 'warn', 'Not graded – 1 finding in the moderate range');
// ---- MS ----
verdict('MS severe by area', { mva: 0.9, ms_meangrad: 12, rvsp: 55 }, 'ms', 'severe', 'Severe mitral stenosis');
verdict('MS moderate by PHT', { mv_pht: 180, ms_meangrad: 6 }, 'ms', 'moderate', 'Moderate mitral stenosis');
// ---- TS ----
verdict('TS significant', { ts_meangrad: 6 }, 'ts', 'severe', 'significant TS');
// ---- Prosthetic AV (flowchart when Vmax > 3) ----
verdict('PAV late peak, DVI <0.25 → stenosis', { pav_vmax: 3.6, pav_at: 120, lvot_vti: 18, pav_vti: 80 }, 'pav', 'severe', 'Stenosis');
verdict('PAV early peak, DVI ≥0.30 → normal', { pav_vmax: 3.2, pav_at: 70, pav_dvi: 0.33 }, 'pav', 'normal', 'Normal AVR');
verdict('PAV early peak, DVI 0.27 → possible', { pav_vmax: 3.4, pav_at_et: 0.30, pav_dvi: 0.27 }, 'pav', 'moderate', 'Possible stenosis');
verdict('PAV early peak, DVI 0.2 → not drawn', { pav_vmax: 3.4, pav_at: 80, pav_dvi: 0.2 }, 'pav', 'warn', 'Not covered');
verdict('PAV Vmax ≤3, all normal', { pav_vmax: 2.5, pav_meangrad: 15, pav_dvi: 0.4 }, 'pav', 'normal', 'Normal');
verdict('PAV flow-dependent + independent significant', { pav_vmax: 2.8, pav_meangrad: 36, pav_dvi: 0.22 }, 'pav', 'severe', 'Suggests significant');
// ---- Prosthetic AR ----
verdict('PAR moderate + 3 severe → not graded, findings in different ranges', { par_rvol: 40, par_vcw: 0.7, par_pht: 180, par_reversal: 3 }, 'par', 'warn', 'Not graded – findings in different ranges');
verdict('PAR moderate → not graded, 2 findings in the moderate range', { par_rvol: 40, par_rf: 35 }, 'par', 'warn', 'Not graded – 2 findings in the moderate range');
// ---- Prosthetic MV (majority) ----
verdict('PMV majority significant', { pmv_vmax: 2.6, pmv_meangrad: 12, pmv_vti_ratio: 2.7, pmv_pht: 120 }, 'pmv', 'severe', 'Majority suggest significant');
verdict('PMV majority normal', { pmv_vmax: 1.6, pmv_meangrad: 4, pmv_pht: 100 }, 'pmv', 'normal', 'Majority normal');
// ---- Prosthetic MR Table 12 ----
n++; { const r = run({ pmv_vmax: 2.0, pmv_vti_ratio: 2.6, pmv_pht: 110, pmr_jet: 2 }); const t = it(r, 'pmr', 'table12'); if (!t || t.shown !== '2 of 2' || !/close to 100%/.test(t.how)) { fail++; console.log('FAIL table 12', t && t.shown, t && t.how); } }
// ---- Prosthetic TV ----
verdict('PTV beyond the Table 15 cut-off', { ptv_meangrad: 7 }, 'ptv', 'severe', 'Beyond the Table 15');
// ---- PPM (BMI-dependent rows) ----
param('PPM aortic, BMI 25 → moderate', { pav_eoai: 0.75, bmi: 25 }, 'ppm', 'pav_eoai', 'Moderate PPM');
param('PPM aortic, BMI 32 → none', { pav_eoai: 0.75, bmi: 32 }, 'ppm', 'pav_eoai', 'No PPM');
param('PPM mitral, BMI from height/weight', { pmv_eoa: 1.9, height: 170, weight: 70, bsa: 1.8 }, 'ppm', 'pmv_eoai', 'Moderate PPM');
// PASP alone (from TR + IVC) must not open a mitral stenosis section
n++; if (run({ trv: 3.0, ivc: 2.3, ivc_collapse: 30 }).groups.some(g => g.key === 'v_ms')) { fail++; console.log('FAIL PASP alone opened MS'); }
verdict('MS supportive only (gradient + PASP) → favours', { ms_meangrad: 8, rvsp: 40 }, 'ms', 'warn', 'Favours moderate (not graded)');
// ---- Atul's rules (Nov 16): grade only with high confidence ----
verdict('Q1: one criterion assessed → not graded, nothing entered falls in a range', { ar_cw: 2 }, 'ar', 'warn', 'Not graded – nothing entered falls in a range');
verdict('Q1: 3 assessed, none met → not graded, nothing entered falls in a range', { ar_cw: 2, ar_conv: 2, ar_reversal: 2 }, 'ar', 'warn', 'Not graded – nothing entered falls in a range');
verdict('Q2: 3 severe criteria + quant mild → not graded, findings in different ranges', { ar_flail: 1, ar_pht: 180, ar_reversal: 3, ar_rvol: 25 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('Q2: 2 mild criteria + quant severe → not graded, findings in different ranges', { ar_cw: 1, ar_conv: 1, ar_rvol: 65 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('Q2: quantitative parameters disagree → not graded, findings in different ranges', { ar_rvol: 25, ar_rf: 55 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('Q2: RVol and RF both moderate (different sub-bands) → not graded, 2 findings in the moderate range', { ar_rvol: 35, ar_rf: 45 }, 'ar', 'warn', 'Not graded – 2 findings in the moderate range');
verdict('Q3: 4 mild + 2 severe → not graded, findings in different ranges', { ar_vcw: 0.2, ar_jet_lvot: 20, ar_conv: 1, ar_cw: 1, ar_flail: 1, ar_reversal: 3 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('Q3: 4 severe + 1 mild → not graded, findings in different ranges', { ar_vcw: 0.7, ar_jet_lvot: 70, ar_pht: 180, ar_reversal: 3, ar_cw: 1 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('Q5: early peak + DVI <0.25 → not covered, no advice', { pav_vmax: 3.4, pav_at: 80, pav_dvi: 0.2 }, 'pav', 'warn', 'Not covered');
verdict('Q6: PR 3 of 4 mild criteria → not graded, 3 findings in the mild range', { pr_jet: 1, pr_cw: 1, pr_decel: 1 }, 'pr', 'warn', 'Not graded – 3 findings in the mild range');
n++; { const r = run({ ar_flail: 1, ar_pht: 180, ar_reversal: 3, ar_rvol: 25 }); const v = it(r, 'ar', 'verdict');
  if (!v.cta || !v.described || !/does not grade regurgitation/.test(v.how) || /TEE|CMR|consider/i.test(v.how)) { fail++; console.log('FAIL no-grade wording', v.how, v.cta); } }
// Atul (Nov 16): a single quantitative value with nothing disagreeing → "Consider …", not a definitive grade
verdict('single quant: AR RVol 65 alone → not graded, 1 finding in the severe range', { ar_rvol: 65 }, 'ar', 'warn', 'Not graded – 1 finding in the severe range');
verdict('single quant + 1 agreeing criterion → not graded, 2 findings in the severe range', { ar_rvol: 65, ar_pht: 180 }, 'ar', 'warn', 'Not graded – 2 findings in the severe range');
verdict('two agreeing quant → not graded, 2 findings in the severe range', { ar_rvol: 65, ar_eroa: 0.35 }, 'ar', 'warn', 'Not graded – 2 findings in the severe range');
verdict('single quant mild → not graded, 1 finding in the mild range', { mr_rvol: 20 }, 'mr', 'warn', 'Not graded – 1 finding in the mild range');
verdict('single quant Grade III + 3 severe criteria → not graded, findings in different ranges', { par_rvol: 40, par_vcw: 0.7, par_pht: 180, par_reversal: 3 }, 'par', 'warn', 'Not graded – findings in different ranges');
n++; { const v = it(run({ ar_rvol: 65 }), 'ar', 'verdict'); if (!v.described || v.count !== 1 || v.dir !== 'severe' || v.lean || !v.cta) { fail++; console.log('FAIL single-quant wording', v.how); } }
// ---- Fable review fixes (Nov 17) ----
verdict('#2 one measurement on both lists counts once → not graded, nothing entered falls in a range', { ar_vcw: 0.4, ar_pht: 350 }, 'ar', 'warn', 'Not graded – nothing entered falls in a range');
verdict('#2 three distinct intermediate criteria → not graded, nothing entered falls in a range', { ar_vcw: 0.4, ar_pht: 350, ar_jet_lvot: 40 }, 'ar', 'warn', 'Not graded – nothing entered falls in a range');
{ n++; const v = it(run({ tr_pisa_r: 1.0 }), 'tr', 'verdict'); if (v.count !== 1) { fail++; console.log('FAIL #2 TR PISA counted once', v.how); } }
verdict('#4 normal AV: Vmax 1.3 + MG 4 → no AS', { av_vmax: 1.3, av_meangrad: 4 }, 'as', 'normal', 'No AS');
verdict('#4 Vmax 1.3 + MG 25: the gradient decides (Dec 13)', { av_vmax: 1.3, av_meangrad: 25 }, 'as', 'moderate', 'Moderate AS');
verdict('#5 AVA + indexed AVA are one parameter', { ava: 0.9, avai: 0.5 }, 'as', 'warn', 'Not enough information');
verdict('#5 AVA + AVAi + Vmax agree → severe', { ava: 0.9, avai: 0.5, av_vmax: 4.3 }, 'as', 'severe', 'Severe AS');
verdict('#11 3 severe + RVol III + RF II → not graded, findings in different ranges', { ar_vcw: 0.7, ar_pht: 180, ar_reversal: 3, ar_rvol: 50, ar_rf: 38 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('C: ≥4 severe + RVol III + EROA IV → not graded, findings in different ranges', { ar_vcw: 0.7, ar_pht: 180, ar_jet_lvot: 70, ar_reversal: 3, ar_cw: 3, ar_rvol: 58, ar_eroa: 0.32 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('C: no criteria, RVol III + EROA IV → not graded, findings in different ranges', { ar_rvol: 58, ar_eroa: 0.32 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('#7 prosthetic AV single value → not graded', { pav_meangrad: 15 }, 'pav', 'warn', 'Not enough information');
verdict('#7 prosthetic AV two normal → normal', { pav_meangrad: 15, pav_dvi: 0.4 }, 'pav', 'normal', 'Normal prosthetic AV');
{ n++; const r = run({ pav_vmax: 4.5, pav_meangrad: 40, pav_dvi: 0.20 }); const v = it(r, 'pav', 'verdict'), t = it(r, 'pav', 'table5');
  if (v.message !== 'Flowchart incomplete' || !t || t.message !== 'Suggests significant stenosis') { fail++; console.log('FAIL E Table 5 shown', v.message, t && t.message); } }
{ n++; const r = run({ pav_vmax: 3.5, pav_at: 100, pav_dvi: 0.32 }); const v = it(r, 'pav', 'verdict');
  if (!/neither early nor late/.test(v.how) || /disagree/.test(v.how)) { fail++; console.log('FAIL #20b contour wording', v.how); } }
{ n++; const r = run({ pav_vmax: 3.5, pav_at: 80, pav_dvi: 0.32, lvot_d: 2.2, height: 175, weight: 70 }); const v = it(r, 'pav', 'verdict');
  if (/mismatch|high-flow/.test(v.how)) { fail++; console.log('FAIL #20a cause wording', v.how); } }
verdict('#9 PMV 2 normal + 1 possible → not enough', { pmv_vmax: 1.7, pmv_meangrad: 4, pmv_pht: 150 }, 'pmv', 'warn', 'Not enough information');
verdict('#9 PMV 2 significant + 1 normal → not enough', { pmv_vmax: 2.6, pmv_meangrad: 12, pmv_pht: 100 }, 'pmv', 'warn', 'Not enough information');
verdict('#9 PMV 3 normal of 4 → majority normal', { pmv_vmax: 1.7, pmv_meangrad: 4, pmv_pht: 100, pmv_eoa: 2.5 }, 'pmv', 'normal', 'Majority normal');
verdict('#9 PMV 2 normal 2 abnormal 1 more listed → not enough', { pmv_vmax: 1.7, pmv_meangrad: 4, pmv_pht: 150, pmv_eoa: 1.5 }, 'pmv', 'warn', 'Not enough information');
verdict('#9 PMV all 5: 2 normal, 2 possible, 1 sig → majority abnormal', { pmv_vmax: 1.7, pmv_meangrad: 4, pmv_pht: 150, pmv_eoa: 1.5, pmv_vti_ratio: 2.6 }, 'pmv', 'moderate', 'Majority abnormal');
verdict('D: MVA alone → consider', { mva: 0.9 }, 'ms', 'warn', 'Consider severe mitral stenosis');
verdict('D: MVA + supportive → graded', { mva: 0.9, ms_meangrad: 12 }, 'ms', 'severe', 'Severe mitral stenosis');
param('F: RVol 59.5 between printed ranges → gap', { ar_rvol: 59.5 }, 'ar', 'ar_rvol', 'gap');
verdict('F: gap value gives no grade → not graded, nothing entered falls in a range', { ar_rvol: 59.5 }, 'ar', 'warn', 'Not graded – nothing entered falls in a range');
{ n++; const v = it(run({ tr_pisa_r: 1.0, alias_v: 50, tr_jet: 3, tr_cw: 3 }), 'tr', 'verdict'); if (!/PISA/.test(v.how)) { fail++; console.log('FAIL #12 MR aliasing must not drop TR PISA', v.how); } }
{ n++; const v = it(run({ tr_pisa_r: 1.0, tr_alias_v: 50 }), 'tr', 'crit_severe'); if (!/Not given or not usable: .*PISA.*outside 30–40/.test(v.how)) { fail++; console.log('FAIL #12 TR aliasing 50 drops TR PISA', v.how); } }
{ n++; const t = it(run({ pmr_vcw: 0.7, pmv_vmax: 2.0, pmv_pht: 180 }), 'pmr', 'table12'); if (!t || !/precondition isn't met/.test(t.how)) { fail++; console.log('FAIL #19 Table 12 precondition', t && t.how); } }
// ---- Fable pass 2 (Nov 17) ----
verdict('N1 normal AV without Vmax → no significant AS', { lvot_d: 2.1, lvot_vti: 22, av_vti: 28 }, 'as', 'warn', 'No significant AS');
verdict('N1 MG 5 + AVA 3.0 → no significant AS', { av_meangrad: 5, ava: 3.0 }, 'as', 'warn', 'No significant AS');
verdict('N1 Vmax 2.8 + MG 15 → mild AS', { av_vmax: 2.8, av_meangrad: 15 }, 'as', 'mild', 'Mild AS');
verdict('N3 MVA 4.5 + MG 2 → no significant MS', { mva: 4.5, ms_meangrad: 2 }, 'ms', 'warn', 'No significant MS');
verdict('N3 PHT 60 alone → no significant MS', { mv_pht: 60 }, 'ms', 'warn', 'No significant MS');
verdict('N2 DVI 0.247 late peak → stenosis', { pav_vmax: 3.5, pav_dvi: 0.247, pav_at: 120 }, 'pav', 'severe', 'Stenosis');
verdict('N2 DVI 0.296 → between flowchart ranges', { pav_vmax: 3.5, pav_dvi: 0.296, pav_at: 70 }, 'pav', 'warn', 'Not covered');
verdict('N4 elliptical + Grade II and III → not graded, 2 findings in the moderate range', { mr_eroa: 0.35, mr_rvol: 35, mr_elliptical: 1 }, 'mr', 'warn', 'Not graded – 2 findings in the moderate range');
verdict('N4 elliptical + Grade III only → not graded, 1 finding in the moderate range', { mr_eroa: 0.35, mr_elliptical: 1 }, 'mr', 'warn', 'Not graded – 1 finding in the moderate range');
verdict('N5 VCW 0.4 + normal LV size: chamber size is not a finding → not graded, nothing entered falls in a range', { ar_vcw: 0.4, lvidd: 5.0 }, 'ar', 'warn', 'Not graded – nothing entered falls in a range', 'M');
verdict('N6 PMV all 5 with Vmax 2.5 boundary → majority abnormal', { pmv_vmax: 2.5, pmv_meangrad: 8, pmv_pht: 150, pmv_eoa: 2.5, pmv_vti_ratio: 2.0 }, 'pmv', 'moderate', 'Majority abnormal');
verdict('N6 PMV all 5, no majority → no grade', { pmv_vmax: 1.7, pmv_meangrad: 4, pmv_pht: 150, pmv_eoa: 2.0, pmv_vti_ratio: 2.6 }, 'pmv', 'warn', 'No majority');
verdict('N7 3 severe + Grade III + IV → not graded, findings in different ranges', { ar_flail: 1, ar_vcw: 0.7, ar_conv: 3, ar_rvol: 65, ar_rf: 45 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('N8 4 mild + Grade II → not graded, findings in different ranges', { ar_vcw: 0.2, ar_jet_lvot: 20, ar_conv: 1, ar_cw: 1, ar_rvol: 35, ar_rf: 35 }, 'ar', 'warn', 'Not graded – findings in different ranges');
verdict('N8 4 mild + Grade I → not graded, 5 findings in the mild range', { ar_vcw: 0.2, ar_jet_lvot: 20, ar_conv: 1, ar_cw: 1, ar_rvol: 20 }, 'ar', 'warn', 'Not graded – 5 findings in the mild range');
{ n++; const v = it(run({ ar_rvol: 44.5 }), 'ar', 'verdict'); if (!/Given but in no printed range: Regurgitant volume 44\.5/.test(v.how) || v.count !== 0) { fail++; console.log('FAIL N9 gap wording', v.how); } }
{ n++; const v = it(run({ av_vmax: 4.3, ava: 0.8, avai: 0.45 }), 'as', 'verdict'); if (!/Peak velocity 4.3 m\/s \(severe\)\. Other values: AVA 0.8 cm² \(severe\); Indexed AVA 0.45 cm²\/m² \(severe\)\. AVA and indexed AVA count as one parameter/.test(v.how)) { fail++; console.log('FAIL N13 count wording', v.how); } }
{ n++; const v = it(run({ av_vmax: 1.3, av_meangrad: 4 }), 'as', 'verdict'); if (/no as \(/.test(v.how)) { fail++; console.log('FAIL N13 lower-case AS', v.how); } }
// no clinical recommendations anywhere in valve or diastolic output (sampled across many cases)
n++; { const bad = []; const cases = [{ ar_flail: 1, ar_vcw: 0.2, ar_conv: 1, ar_cw: 1, ar_jet_lvot: 10, ar_reversal: 3 }, { pav_vmax: 3.6, pav_at: 120, pav_dvi: 0.2 }, { pav_vmax: 3.4, pav_at: 70, pav_dvi: 0.27 },
    { mr_vcw: 0.8, mr_rvol: 20 }, { ptv_meangrad: 8 }, { mv_e: 50, mv_a: 80, e_sept: 5, e_lat: 7, trv: 2.4 }];
  for (const c of cases) for (const g of run(c, 'M').groups) for (const i of g.items) { const t = [i.message, i.how, i.warnText].join(' ').replace(/\bConsider (mild|moderate|severe)\b/g, ''); if (/\bconsider\b|TEE|CMR|exercise echo|should\b/i.test(t)) bad.push(`${g.key}: ${t.slice(0, 120)}`); }
  if (bad.length) { fail++; console.log('FAIL clinical recommendation wording:', bad); } }
// nothing valve-related → no valve groups
n++; if (run({ lvedv: 120 }, 'M').groups.some(g => g.key.startsWith('v_'))) { fail++; console.log('FAIL valve group without valve inputs'); }
console.log(fail ? `${fail}/${n} valve checks failed` : `all ${n} valve checks pass`);
process.exit(fail ? 1 : 0);
