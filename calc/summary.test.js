// Simplified analysis (Atul, Nov 18): each row must come from the engine's own grades, with volume/BSA first
// and a linear dimension as the fallback. Cases traced by hand. Run: node calc/summary.test.js
const E = require('./engine.js'), S = require('./summary.js'), REF = require('./reference.json'), INPUTS = require('./inputs.json');
let n = 0, fail = 0;
const sum = (values, sex = 'M') => { const r = E.compute({ sex, values }, REF, INPUTS); const rows = S.summarize(r, values); return { r, rows, row: k => rows.find(x => x.key === k) }; };
function expect(name, values, key, tone, word, detailRe, sex) {
  n++; const x = sum(values, sex).row(key);
  const ok = x && x.tone === tone && (word === undefined || x.word.includes(word)) && (!detailRe || detailRe.test(x.detail));
  if (!ok) { fail++; console.log('FAIL', name, '→', x && `${x.tone} | ${x.word} | ${x.detail}`, '| expected', tone, word, detailRe); }
}
const BODY = { height: 175, weight: 80 };

// every row is always present, in a fixed order
{ n++; const keys = sum({ lvef: 55 }).rows.map(x => x.key).join(',');
  if (keys !== 'lv_size,lv_fn,lv_wall,lv_dd,rv_size,rv_fn,la_size,ra_size,valves,aorta,peri,flags') { fail++; console.log('FAIL row order', keys); } }

// LV size (Atul, Dec 13; EchoGuide's own rule): LVEDV/BSA and LVIDd both graded must give the same grade
// 180 mL ÷ 1.96 = 92 mL/m² (moderately dilated in men) with LVIDd 5.0 (normal) → not graded, the two disagree
expect('LV size: index dilated, LVIDd normal → disagree', { ...BODY, lvedv: 180, lvidd: 5.0 }, 'lv_size', 'warn', 'Not graded – measurements disagree', /^LVEDV\/BSA 92 mL\/m² \(moderately dilated\) · LVIDd\/BSA 2\.6 cm\/m² \(normal\) · LVIDd 5\.0 cm \(normal\)/);
expect('LV size: index normal, LVIDd dilated → disagree', { lvedv_i: 60, lvidd: 6.6 }, 'lv_size', 'warn', 'Not graded – measurements disagree', /LVIDd 6\.6 cm \(moderately dilated\)$/);
expect('LV size: both dilated, one grade apart → dilated, not graded', { lvedv_i: 80, lvidd: 6.6 }, 'lv_size', 'flag', 'Dilated LV – not graded', /LVIDd 6\.6 cm \(moderately dilated\)$/);
expect('LV size: both moderately dilated → that grade', { lvedv_i: 92, lvidd: 6.6 }, 'lv_size', 'moderate', 'Moderately dilated', /^LVEDV\/BSA 92/);
expect('LV size: both normal → normal', { lvedv_i: 60, lvidd: 5.0 }, 'lv_size', 'normal', 'Normal', /^LVEDV\/BSA 60/);
expect('LV size: index only → it decides', { lvedv_i: 92 }, 'lv_size', 'moderate', 'Moderately dilated');
expect('LV size: absolute LVEDV alone decides as a last resort', { lvedv: 210 }, 'lv_size', 'severe', 'Severely dilated', /^LVEDV \(not indexed\) 210 mL/);
expect('LV size: absolute LVEDV is not used beside LVIDd', { lvedv: 210, lvidd: 5.0 }, 'lv_size', 'normal', 'Normal', /^LVIDd 5\.0/);
// Atul (Dec 16): an LVIDd/BSA set aside ("check the measurement") is not used: the plain LVIDd decides. The limit is 1.0 cm/m² since Dec 25
expect('LV size: LVIDd/BSA set aside, LVIDd decides', { bsa: 3.0, lvidd: 2.9 }, 'lv_size', 'normal', 'Normal', /^LVIDd 2\.9 cm \(normal: below the ASE range, EchoGuide treats a small LV as normal\) · LVEDV\/BSA not available$/, 'F');
expect('LV size: LVIDd/BSA set aside, dilated LVIDd decides', { lvidd_i: 34, lvidd: 6.6 }, 'lv_size', 'moderate', 'Moderately dilated', /^LVIDd 6\.6 cm \(moderately abnormal\) · LVEDV\/BSA not available$/);
expect('LV size: LVEDV/BSA set aside, LVIDd decides', { lvedv_i: 4, lvidd: 5.0 }, 'lv_size', 'normal', 'Normal', /^LVIDd 5\.0 cm$/);
expect('LV size: everything set aside → check the measurement', { bsa: 2.0, lvidd: 1.9 }, 'lv_size', 'warn', 'Not graded: check the measurement', /^LVIDd 1\.9 cm \(believable range 2–12 cm\)$/, 'F');
expect('RV size: 3D index normal, basal dilated → disagree', { rv_3d_edv_i: 60, rv_basal: 5.2 }, 'rv_size', 'warn', 'Not graded – measurements disagree', /RV 3D EDV\/BSA 60/);
expect('RV size: basal only → it decides', { rv_basal: 5.2 }, 'rv_size', 'severe', 'Severely dilated');
// the engine's chamber result (used by the valve criteria) always says what the Simplified row says
{ const KIND = x => (x.tone === 'na' ? 'na' : /measurements disagree/.test(x.word) ? 'disagree' : /– not graded$|^Dilated LV$/.test(x.word) ? 'abn' : x.tone === 'warn' ? 'ungraded' : 'grade');
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  for (let i = 0; i < 3000; i++) {
    const v = {}; const put = (id, a) => { if (rnd() < 0.6) v[id] = pick(a); };
    put('lvedv_i', [15, 40, 60, 76, 80, 92, 110]); put('lvidd', [2.5, 4.0, 5.0, 5.9, 6.1, 6.6, 7.2]); put('lvedv', [100, 210]); put('bsa', [1.8, 2.5, 4.6]);
    put('rv_3d_edv_i', [50, 60, 90, 110, 130]); put('rv_basal', [3.0, 4.2, 4.6, 5.2]); put('rv_basal_i', [1.8, 2.2, 2.6, 3.0]); put('rv_mid', [3.0, 4.0]);
    put('tapse', [0.9, 1.3, 1.5, 2.2]); put('rv_s', [4, 7.2, 8, 12]); put('rv_fac', [20, 30, 40]);
    const sex = pick(['M', 'F', null]), contrast = rnd() < 0.2;
    const r = E.compute({ sex, values: v, contrast }, REF, INPUTS), rows = S.summarize(r, v);
    for (const k of ['lv_size', 'rv_size', 'rv_fn']) {
      n++; const x = rows.find(y => y.key === k), c = r.chambers[k];
      const same = KIND(x) === c.kind && (c.kind !== 'grade' || x.tone === c.grade || (x.tone === 'flag' && c.grade !== 'normal'));
      if (!same) { fail++; if (fail < 6) console.log('FAIL chamber ≠ row', k, JSON.stringify(v), sex, contrast, '→', x.tone, x.word, '|', JSON.stringify(c)); }
    }
  }
}
// no BSA → falls back to LVIDd (6.1 cm in men: 5.9–6.3 → mildly abnormal in the ASE table)
expect('LV size falls back to LVIDd', { lvedv: 180, lvidd: 6.1 }, 'lv_size', 'mild', 'Mildly dilated', /^LVIDd 6.1/);
expect('LV size not assessed', { lvef: 55 }, 'lv_size', 'na', 'Not assessed');
expect('LV size needs sex → not graded', { lvidd: 5.0 }, 'lv_size', 'warn', 'Not graded', /LVIDd/, null);
// LV function
expect('LVEF 39 → moderately reduced', { lvef: 39 }, 'lv_fn', 'moderate', 'Moderately reduced');
expect('LVEF 60 → normal', { lvef: 60 }, 'lv_fn', 'normal', 'Normal');
// wall thickness: worst wall, geometry appended
expect('walls: worst is septum 1.4', { ivsd: 1.4, lvpwd: 1.0 }, 'lv_wall', 'moderate', 'Moderately increased', /^septum 1\.4 cm, posterior 1\.0 cm/);
// Atul (Nov 19): the wall row reports the engine's LV geometry. Remodelling and eccentric LVH are statements without a grade.
// Man 175/80 (BSA 1.96): IVSd 1.0, PWd 1.0, LVIDd 4.4 → mass 148 g, index 76 (normal ≤115 men, ≤95 women); RWT 2×1.0/4.4 = 0.45
expect('normal mass + RWT 0.45 → concentric LV remodelling', { ...BODY, ivsd: 1.0, lvpwd: 1.0, lvidd: 4.4 }, 'lv_wall', 'flag', 'Concentric LV remodelling', /^septum 1\.0 cm, posterior 1\.0 cm · LVMI 76 g\/m² \(normal\) · RWT 0\.45 \(increased\)$/);
// same in a woman: walls 1.0 are mildly increased, but remodelling is a statement only (no grade)
{ n++; const x = sum({ ...BODY, ivsd: 1.0, lvpwd: 1.0, lvidd: 4.4 }, 'F').row('lv_wall'); if (x.word !== 'Concentric LV remodelling' || x.tone !== 'flag') { fail++; console.log('FAIL remodelling woman no grade', x); } }
// IVSd 1.0, PWd 0.9, LVIDd 6.0 → mass 0.832 × (7.9³ − 6.0³) + 0.6 = 231 g, index 118 (>115); RWT 1.8/6.0 = 0.30 → eccentric
{ n++; const x = sum({ ...BODY, ivsd: 1.0, lvpwd: 0.9, lvidd: 6.0 }).row('lv_wall');
  if (x.word !== 'Eccentric LV hypertrophy' || x.tone !== 'flag' || !/LVMI 118 g\/m² \(mildly increased\) · RWT 0\.30 \(normal\)$/.test(x.detail)) { fail++; console.log('FAIL eccentric LVH', x); } }
// IVSd 1.4, PWd 1.3, LVIDd 5.0 → mass 0.832 × (7.7³ − 5.0³) + 0.6 = 276 g, index 141; RWT 2.6/5.0 = 0.52 → concentric LVH, septum 1.4 moderately increased
// Atul (Nov 19): concentric LVH graded by the LV mass index (men, linear: 116–131 mild, 132–148 moderate, >148 severe)
expect('concentric LVH, index 141 → moderate', { ...BODY, ivsd: 1.4, lvpwd: 1.3, lvidd: 5.0 }, 'lv_wall', 'moderate', 'Moderate concentric LV hypertrophy', /LVMI 141 g\/m² \(moderately increased\) · RWT 0\.52 \(increased\)$/);
// IVSd 1.2, PWd 1.2, LVIDd 5.0 → 0.832 × (7.4³ − 5.0³) + 0.6 = 234 g, index 119 → mild; RWT 0.48
expect('concentric LVH, index 119 → mild', { ...BODY, ivsd: 1.2, lvpwd: 1.2, lvidd: 5.0 }, 'lv_wall', 'mild', 'Mild concentric LV hypertrophy', /LVMI 119 g\/m² \(mildly increased\) · RWT 0\.48 \(increased\)$/);
// IVSd 1.6, PWd 1.5, LVIDd 5.2 → 0.832 × (8.3³ − 5.2³) + 0.6 = 359 g, index 184 → severe; RWT 0.58
expect('concentric LVH, index 184 → severe', { ...BODY, ivsd: 1.6, lvpwd: 1.5, lvidd: 5.2 }, 'lv_wall', 'severe', 'Severe concentric LV hypertrophy', /LVMI 184 g\/m² \(severely increased\)/);
// Atul (Nov 19): walls abnormal but mass index and RWT normal → no wall grade.
// Woman 175/80 (BSA 1.96): IVSd 1.0, PWd 1.0 (mildly increased for women, normal ≤0.9), LVIDd 5.0
//   → mass 0.832 × (7.0³ − 5.0³) + 0.6 = 182 g, index 93 (normal ≤95); RWT 2.0/5.0 = 0.40 → normal geometry
{ n++; const x = sum({ ...BODY, ivsd: 1.0, lvpwd: 1.0, lvidd: 5.0 }, 'F').row('lv_wall');
  if (x.word !== 'Increased linear wall dimensions, normal LV mass index and RWT' || x.tone !== 'flag' || !/LVMI 93 g\/m² \(normal\) · RWT 0\.40 \(normal\)$/.test(x.detail) || /mildly increased,/i.test(x.word)) { fail++; console.log('FAIL walls abnormal, geometry normal', x); } }
// RWT normal, mass normal → stays normal
expect('normal geometry stays normal', { ...BODY, ivsd: 0.9, lvpwd: 0.9, lvidd: 5.0 }, 'lv_wall', 'normal', 'Normal', /^septum 0\.9 cm, posterior 0\.9 cm · LVMI 81 g\/m² \(normal\) · RWT 0\.36 \(normal\)$/);
// no sex → no geometry → walls only (not graded without sex)
{ n++; const x = sum({ ...BODY, ivsd: 1.0, lvpwd: 1.0, lvidd: 4.4 }, null).row('lv_wall'); if (/remodelling/.test(x.word)) { fail++; console.log('FAIL remodelling without sex', x); } }
// diastolic: the engine's verdict word for word
expect('diastolic normal (Step 1–2 not present)', { e_sept: 9, e_lat: 12, mv_e: 80, mv_a: 60, lavi: 25 }, 'lv_dd', 'normal', 'Normal diastolic function');
// Atul (Dec 10): normal diastolic function gives the septal and lateral e′ in the small text; other grades don't
expect('diastolic normal shows septal and lateral e′', { e_sept: 9, e_lat: 12, mv_e: 80, mv_a: 60, lavi: 25 }, 'lv_dd', 'normal', 'Normal diastolic function', /^Septal e′ 9 cm\/s, lateral e′ 12 cm\/s$/);
expect('diastolic normal with lateral e′ only', { e_lat: 12, mv_e: 80, mv_a: 60, lavi: 25 }, 'lv_dd', 'normal', 'Normal diastolic function', /^Lateral e′ 12 cm\/s$/);
{ n++; const x = sum({ mv_e: 120, mv_a: 50, e_sept: 5, e_lat: 6, trv: 3.2 }).row('lv_dd'); if (x.detail !== '') { fail++; console.log('FAIL diastolic grade 3 has no e′ line', x); } }
expect('diastolic grade 3', { mv_e: 120, mv_a: 50, e_sept: 5, e_lat: 6, trv: 3.2 }, 'lv_dd', 'severe', 'Grade 3');
expect('diastolic undetermined', { mv_e: 110, e_sept: 5, e_lat: 6, trv: 3.1 }, 'lv_dd', 'warn', 'grade undetermined');
// LV size (Atul, Nov 19): LV volume index first, linear dimension second. His report: 181 cm, 90 kg, LVEDV biplane 162, LVIDd 5.6 (man)
// → BSA 2.12, LVEDV/BSA 76.5 → mildly dilated (75–89), even though LVIDd 5.6 is normal
// Dec 13 (Atul): the two must agree; before, the volume index decided ("Mildly dilated")
expect('LV size: index mildly dilated, LVIDd normal → disagree', { height: 181, weight: 90, lvedv: 162, lvidd: 5.6 }, 'lv_size', 'warn', 'Not graded – measurements disagree', /LVEDV\/BSA 7\d mL\/m² \(mildly dilated\) · LVIDd\/BSA 2\.7 cm\/m² \(normal\) · LVIDd 5\.6 cm \(normal\)/);
expect('LV size: LVIDd only when there is no volume index', { lvedv: 162, lvidd: 5.6 }, 'lv_size', 'normal', 'Normal', /LVIDd 5\.6 cm/);
// contrast (Atul, Nov 19): LV size from LVEDV/BSA vs 98/83 with no grade
{ n++; const v = { ...BODY, lvedv: 200 }, r = E.compute({ sex: 'M', values: v, contrast: true }, REF, INPUTS), x = S.summarize(r, v).find(y => y.key === 'lv_size');
  if (x.word !== 'Dilated LV' || x.tone !== 'flag' || !/with contrast \(cut-off 98 mL\/m² for men\)/.test(x.detail)) { fail++; console.log('FAIL contrast LV size', x); } }
{ n++; const v = { ...BODY, lvedv: 150 }, r = E.compute({ sex: 'F', values: v, contrast: true }, REF, INPUTS), x = S.summarize(r, v).find(y => y.key === 'lv_size');
  if (x.word !== 'Normal LV size' || x.tone !== 'normal') { fail++; console.log('FAIL contrast normal LV size', x); } }
// RV size (Atul, Nov 19): ranked 3D EDV/BSA, then RV basal index, then RV basal diameter; small text grades each measured.
// Dec 13 (Atul): 3D EDV/BSA and the basal index must agree; before, the 3D volume decided ("Mildly dilated")
expect('RV size: 3D EDV/BSA mildly dilated, basal index normal → disagree', { ...BODY, rv_3d_edv: 200, rv_basal: 4.5 }, 'rv_size', 'warn', 'Not graded – measurements disagree', /RV 3D EDV\/BSA 102\.2 mL\/m² \(mildly dilated\) · RV basal index 2\.3\d? cm\/m² \(normal\) · RV basal diameter 4\.5 cm \(moderately dilated\)/);
// Table: basal <4.1 | 4.1–4.4 mild | >4.4–4.9 moderate | >4.9 severe; index <2.4 | 2.4–2.6 mild | >2.6–2.9 moderate | >2.9 severe.
// BSA 1.96: basal 4.5 (moderate) → index 4.5/1.96 = 2.30 (normal) → rated normal, both shown
expect('RV size rated by basal index, diameter shown too', { ...BODY, rv_basal: 4.5 }, 'rv_size', 'normal', 'Normal', /RV basal index 2\.3\d? cm\/m² \(normal\) · RV basal diameter 4\.5 cm \(moderately dilated\)/);
// basal 5.5 → index 2.81 (moderate); diameter severe
expect('RV size: index moderate, diameter severe', { ...BODY, rv_basal: 5.5 }, 'rv_size', 'moderate', 'Moderately dilated', /RV basal index 2\.8\d? cm\/m² \(moderately dilated\) · RV basal diameter 5\.5 cm \(severely dilated\)/);
// no height/weight → falls back: 3D EDV/BSA not possible, basal diameter alone
expect('RV size falls back to basal diameter without BSA', { rv_basal: 4.5 }, 'rv_size', 'moderate', 'Moderately dilated', /RV basal diameter 4\.5 cm \(moderately dilated\)/);
// RV function: all normal / all reduced / disagree
expect('RV function normal', { tapse: 2.2, rv_s: 12 }, 'rv_fn', 'normal', 'Normal');
// Atul (Dec 3): TAPSE, S′ and FAC decide the row (one of them is enough)
expect('RV function reduced', { tapse: 1.5, rv_fac: 30 }, 'rv_fn', 'mild', 'Mildly reduced', /TAPSE 1.5 cm \(mild\), FAC 30/);
expect('RV function: same grade', { tapse: 1.5, rv_s: 9 }, 'rv_fn', 'mild', 'Mildly reduced');
expect('RV function: one normal, one abnormal', { tapse: 1.5, rv_s: 12 }, 'rv_fn', 'warn', 'Not graded – measurements disagree', /Normal: S′.*reduced: TAPSE/);
expect('RV function: both abnormal, different grades', { tapse: 1.5, rv_s: 5 }, 'rv_fn', 'flag', 'Reduced RV function – not graded', /all reduced, different grades/);
expect('RV function: TAPSE 1.3 alone (two columns)', { tapse: 1.3 }, 'rv_fn', 'flag', 'Reduced RV function – not graded', /between two grades/);
expect('RV function: TAPSE 1.3 agrees with a mild S′', { tapse: 1.3, rv_s: 9 }, 'rv_fn', 'mild', 'Mildly reduced');
expect('RV function: TAPSE 1.3 agrees with a moderate S′', { tapse: 1.3, rv_s: 6.5 }, 'rv_fn', 'moderate', 'Moderately reduced');
// Dec 16 (Atul: "RV s′ should be in findings with TAPSE"): the row names every deciding measurement for the Findings row
for (const [vals, want] of [[{ tapse: 2.2, rv_s: 12 }, 'TAPSE 2.2 cm, S′ 12.0 cm/s'], [{ tapse: 1.5, rv_s: 12, rv_fac: 30 }, 'TAPSE 1.5 cm (mild), S′ 12.0 cm/s (normal), FAC 30 % (mild)'], [{ rv_s: 8 }, 'S′ 8.0 cm/s']]) {
  n++; const x = sum(vals).row('rv_fn');
  if (!x || x.main !== want) { fail++; console.log('FAIL RV function main', JSON.stringify(vals), '→', x && x.main, '| expected', want); }
}
// Dec 25 (Atul: "naming the abnormal value"): without a single grade the short value gives each measurement with its own grade
for (const [key, vals, want] of [
  ['lv_size', { lvedv_i: 60, lvidd_i: 3.6 }, 'LVEDV/BSA 60 mL/m² (normal), LVIDd/BSA 3.6 cm/m² (moderately dilated)'],
  ['lv_size', { lvedv_i: 80, lvidd_i: 3.5 }, 'LVEDV/BSA 80 mL/m² (mildly dilated), LVIDd/BSA 3.5 cm/m² (moderately dilated)'],
  ['lv_size', { lvedv_i: 80, lvidd_i: 3.3 }, undefined],
  ['rv_size', { rv_3d_edv_i: 70, rv_basal: 5.0 }, 'RV 3D EDV/BSA 70 mL/m² (normal), RV basal diameter 5.0 cm (severely dilated)'],
  ['ra_size', { ravi_disks: 25, ra_area: 26 }, 'RAVI (disks) 25 mL/m² (normal), RA area 26 cm² (severely enlarged)'],
  ['rv_fn', { tapse: 1.5, rv_s: 6 }, 'TAPSE 1.5 cm (mild), S′ 6.0 cm/s (moderate)'],
  ['rv_fn', { tapse: 1.3 }, 'TAPSE 1.3 cm (mild or moderate)']
]) {
  n++; const x = sum(vals).row(key);
  if (!x || x.main !== want) { fail++; console.log('FAIL short value', key, JSON.stringify(vals), '→', x && x.main, '| expected', want); }
}
expect('RV function: FAC alone decides', { rv_fac: 30 }, 'rv_fn', 'mild', 'Mildly reduced', /FAC 30/);
expect('RV function: abnormal FAC against a normal TAPSE', { tapse: 2.2, rv_fac: 30 }, 'rv_fn', 'warn', 'Not graded – measurements disagree', /Normal: TAPSE.*reduced: FAC/);
expect('RV function: 3D RVEF alone does not decide', { rv_3d_ef: 30 }, 'rv_fn', 'na', 'Not assessed', /^Needs TAPSE, S′ or FAC$/);
// Atul (Dec 25): 3D RVEF and strain don't decide, but one that is worse than the grade is named in a yellow note
for (const [name, vals, tone, note, main] of [
  ['a severe 3D RVEF beside a normal TAPSE', { tapse: 2.0, rv_3d_ef: 30 }, 'normal', 'Worse: 3D RVEF 30 % (severe). Named, but not used for this grade (EchoGuide’s own rule)', 'TAPSE 2.0 cm; worse: 3D RVEF 30 % (severe)'],
  ['strain one grade worse, 3D RVEF not', { tapse: 1.5, rv_3d_ef: 42, rv_fws: 12 }, 'mild', 'Worse: free-wall strain 12 % (moderate). Named, but not used for this grade (EchoGuide’s own rule)', 'TAPSE 1.5 cm; worse: free-wall strain 12 % (moderate)'],
  ['both normal beside a reduced TAPSE', { tapse: 1.2, rv_3d_ef: 55, rv_fws: 25 }, 'moderate', undefined, 'TAPSE 1.2 cm'],
  ['the same grade is not worse', { tapse: 1.5, rv_3d_ef: 42 }, 'mild', undefined, 'TAPSE 1.5 cm'],
  ['worse than both of two that disagree', { tapse: 2.2, rv_s: 9, rv_3d_ef: 30 }, 'warn', 'Worse: 3D RVEF 30 % (severe). Named, but not used for this grade (EchoGuide’s own rule)', 'TAPSE 2.2 cm (normal), S′ 9.0 cm/s (mild); worse: 3D RVEF 30 % (severe)'],
  ['alone and abnormal', { rv_3d_ef: 30, rv_fws: 25 }, 'na', 'Abnormal: 3D RVEF 30 % (severe). It does not grade RV function by itself (EchoGuide’s own rule)', 'Abnormal: 3D RVEF 30 % (severe)'],
  ['alone and normal', { rv_3d_ef: 55 }, 'na', undefined, undefined]
]) {
  n++; const x = sum(vals).row('rv_fn');
  if (x.tone !== tone || x.note !== note || x.main !== main) { fail++; console.log('FAIL RV function note:', name, '→', x.tone, '|', x.note, '|', x.main); }
}
expect('LVEF above the range → Hyperdynamic', { lvef: 76 }, 'lv_fn', 'normal', 'Hyperdynamic', /EchoGuide’s own word/);
// atria
expect('LA from LAVI', { ...BODY, lav: 86 }, 'la_size', 'moderate', 'Moderately enlarged', /^LAVI/);
// Dec 13: a value between two printed ranges is not rounded: the row is on the boundary
expect('LA: LAVI between mild and moderate', { ...BODY, lav: 82 }, 'la_size', 'flag', 'On the boundary – not graded', /^LAVI 41\.\d mL\/m² \(on the boundary of mild and moderate\)/);
expect('LA: LAVI between normal and mild', { lavi: 34.4 }, 'la_size', 'warn', 'On the boundary – not graded', /on the boundary of normal and mild/);
expect('LV function: LVEF between moderate and mild', { lvef: 40.4 }, 'lv_fn', 'flag', 'On the boundary – not graded', /LVEF 40\.4 % \(on the boundary of mild and moderate\)/);
expect('LA volume without body size → not assessed, says why', { lav: 82 }, 'la_size', 'na', 'Not assessed', /add height and weight/);
// Atul (Dec 25): every RA measurement counts, as for the LV and the RV: any two different grades give no grade
expect('RA: volume mild, minor dimension normal', { ...BODY, rav: 70, ra_minor: 3.5 }, 'ra_size', 'warn', 'Not graded – measurements disagree', /^RAVI \(disks\) 35\.8 mL\/m² \(mildly enlarged\) · RA minor dimension 3\.5 cm \(normal\)$/);
expect('RA: volume normal, area severe', { ravi_disks: 25, ra_area: 26 }, 'ra_size', 'warn', 'Not graded – measurements disagree', /RA area 26 cm² \(severely enlarged\)/);
expect('RA: one grade apart', { ravi_disks: 34, ra_area: 23 }, 'ra_size', 'flag', 'Enlarged RA – not graded', /34 mL\/m² \(mildly enlarged\) · RA area 23 cm² \(moderately enlarged\)/);
expect('RA: three measurements, one of them normal', { ravi_al: 45, ra_major: 6.5, ra_area: 18 }, 'ra_size', 'warn', 'Not graded – measurements disagree', null);
expect('RA: all agree → that grade', { ravi_disks: 38, ra_major: 6.0, ra_area: 23 }, 'ra_size', 'moderate', 'Moderately enlarged', null);
expect('RA: the two methods for the volume count too', { ravi_disks: 32, ravi_al: 32 }, 'ra_size', 'warn', 'Not graded – measurements disagree', null);
expect('RA: 3D volumes are listed only', { ravi_disks: 25, ra_3d_esvi: 60 }, 'ra_size', 'normal', 'Normal', null);
expect('RA: a volume without BSA leaves the area to decide', { rav: 80, ra_area: 23 }, 'ra_size', 'moderate', 'Moderately enlarged', /^RA area 23 cm²/);
expect('RA falls back to minor dimension', { ra_minor: 5.0 }, 'ra_size', 'moderate', 'Moderately enlarged', /RA minor dimension 5.0/);
// valves
expect('valves: MR with two severe-range values is listed, not graded', { mr_eroa: 0.45, mr_rvol: 65 }, 'valves', 'flag', 'Mitral regurgitation: 2 findings in the severe range (not graded)');
expect('valves: single value → listed, not graded', { ar_rvol: 65 }, 'valves', 'flag', 'Aortic regurgitation: 1 finding in the severe range (not graded)');
expect('valves: discordant → not graded, says which', { mr_vcw: 0.2, mr_cw: 1, mr_rvol: 65 }, 'valves', 'flag', 'Mitral regurgitation: findings in different ranges (not graded)');
expect('valves: normal AV → no moderate or more aortic stenosis', { av_vmax: 1.3, av_meangrad: 4 }, 'valves', 'normal', 'No moderate or more aortic stenosis', /^Valves assessed: aortic · Regurgitation not assessed/);
// Atul (Dec 3): the green row names the lesions assessed
expect('valves: AS and MS assessed', { av_vmax: 1.3, av_meangrad: 4, mva: 3.5 }, 'valves', 'normal', 'No moderate or more aortic or mitral stenosis', /^Valves assessed: aortic, mitral · /);
{ n++; const v = { av_vmax: 1.3, av_meangrad: 4, mr_vcw: 0.2, mr_eroa: 0.1, mr_rvol: 15 }, x = sum(v).row('valves');
  if (x.tone !== 'normal' || x.word !== 'No moderate or more aortic stenosis' || !/Regurgitation is not graded: Mitral regurgitation: 3 findings in the mild range/.test(x.detail)) { fail++; console.log('FAIL valves AS + MR', x); } }
// Atul (Dec 3): the LV size row shows both the volume index and LVIDd
expect('LV size shows LVEDV/BSA and LVIDd', { ...BODY, lvedv: 180, lvidd: 6.6 }, 'lv_size', 'moderate', 'Moderately dilated', /^LVEDV\/BSA .* · LVIDd 6\.6 cm \(moderately dilated\)$/);
expect('LV size from LVIDd alone says the index is not available', { lvidd: 5.0 }, 'lv_size', 'normal', 'Normal', /^LVIDd 5\.0 cm · LVEDV\/BSA not available$/);
// Atul (Dec 13): LVIDd is compared as its BSA index when there is one, like the RV basal diameter
expect('LV size: LVIDd index decides over the plain diameter', { bsa: 2.3, lvidd: 5.5 }, 'lv_size', 'normal', 'Normal', /^LVIDd\/BSA 2\.4 cm\/m² · LVIDd 5\.5 cm \(mildly dilated\) · LVEDV\/BSA not available$/, 'F');
expect('LV size: volume index normal, LVIDd index dilated → disagree', { bsa: 1.6, lvedv: 100, lvidd: 5.6 }, 'lv_size', 'warn', 'Not graded – measurements disagree', /^LVEDV\/BSA 63 mL\/m² \(normal\) · LVIDd\/BSA 3\.5 cm\/m² \(moderately dilated\) · LVIDd 5\.6 cm \(normal\)$/);
expect('LV size from LVIDd shows LVEDV beside it', { lvedv: 120, lvidd: 5.0 }, 'lv_size', 'normal', 'Normal', /LVIDd 5\.0 cm.* · LVEDV 120 mL/);
expect('valves: none entered', { lvef: 55 }, 'valves', 'na', 'Not assessed');
// aorta (Atul, Nov 19): root and proximal ascending aorta vs Table 14 ULN (mean + 2 SD); the worse one leads
expect('aorta root mildly dilated', { ao_sinus: 4.3 }, 'aorta', 'mild', 'Mildly dilated (root)', /Root 4\.3 cm \(mildly dilated; ULN 4\.0 cm\)/);
expect('aorta normal', { ao_sinus: 3.3, ao_asc: 3.0 }, 'aorta', 'normal', 'Aortic root/ascending aorta not dilated', /Root 3\.3 cm .* · Ascending 3\.0 cm/);
expect('aorta: ascending worse than root leads (woman)', { ao_sinus: 3.7, ao_asc: 4.6 }, 'aorta', 'moderate', 'Moderately dilated (ascending)', /Root 3\.7 cm \(mildly dilated; ULN 3\.6 cm\) · Ascending 4\.6 cm \(moderately dilated; ULN 3\.5 cm\)/, 'F');
// Atul (Dec 10): a normal aorta names what was measured
expect('aorta: root alone not dilated', { ao_sinus: 3.3 }, 'aorta', 'normal', 'Aortic root not dilated');
expect('aorta: ascending alone not dilated', { ao_asc: 3.0 }, 'aorta', 'normal', 'Ascending aorta not dilated');
{ n++; const x = sum({ ao_sinus: 3.0, ao_asc: 3.7 }, null).row('aorta'); if (x.word !== 'Aortic root not dilated; ascending aorta not graded') { fail++; console.log('FAIL aorta partly graded', x); } }
expect('aorta severe', { ao_asc: 5.1 }, 'aorta', 'severe', 'Severely dilated (ascending)');
expect('aorta exactly at the ULN → borderline', { ao_sinus: 4.0, ao_asc: 3.5 }, 'aorta', 'borderline', 'Borderline dilated (root)', /Root 4\.0 cm \(borderline dilated; ULN 4\.0 cm\)/);
expect('mild beats borderline', { ao_sinus: 4.0, ao_asc: 3.9 }, 'aorta', 'mild', 'Mildly dilated (ascending)');
expect('aorta without sex, between the ULNs → not graded', { ao_sinus: 3.8 }, 'aorta', 'warn', 'Not graded', /needs sex/, null);
expect('aorta: ascending alone is graded now', { ao_asc: 3.9 }, 'aorta', 'mild', 'Mildly dilated (ascending)');
// pericardial effusion: as described
expect('effusion moderate', { peri_eff: 4 }, 'peri', 'moderate', 'Moderate', /As described/);
expect('effusion large', { peri_eff: 5 }, 'peri', 'severe', 'Large');
expect('effusion small', { peri_eff: 3 }, 'peri', 'mild', 'Small');
expect('effusion not described', { lvef: 55 }, 'peri', 'na', 'Not assessed');
// red flags
expect('red flags: RVSP and RA pressure', { trv: 3.2, ivc: 2.3, ivc_collapse: 30 }, 'flags', 'moderate', '2 found', /RVSP .*Estimated RA pressure 15/);
expect('red flags: TR velocity when no RVSP', { trv: 3.2 }, 'flags', 'moderate', '1 found', /TR velocity 3.2/);
expect('red flags: none', { lvef: 60, tapse: 2.2 }, 'flags', 'normal', 'None identified');
// red flags never repeat what the LV row already shows (raw LV volumes)
{ n++; const x = sum({ ...BODY, lvedv: 180, lvesv: 110 }).row('flags'); if (/LV systolic volume|LV diastolic volume/.test(x.detail)) { fail++; console.log('FAIL red flags repeat LV volumes', x.detail); } }
// wording: no clinical recommendations
{ n++; const bad = [];
  for (const v of [{ ...BODY, age: 70, lvedv: 220, lvesv: 160, lvef: 25, ivsd: 1.6, lvpwd: 1.5, rv_basal: 5, tapse: 1.2, trv: 3.8, ivc: 2.5, ivc_collapse: 20, ao_sinus: 5, mr_eroa: 0.5, mr_rvol: 80, av_vmax: 4.5, av_meangrad: 50, ava: 0.7, peri_eff: 5 }])
    for (const x of sum(v).rows) { const t = `${x.word} ${x.detail}`; if (/consider (?!(mild|moderate|severe))|TEE|CMR|refer|recommend|should/i.test(t)) bad.push(t); }
  if (bad.length) { fail++; console.log('FAIL recommendation wording', bad); } }

// Atul (Nov 26): LVEDV/BSA below the range with a normal LVIDd → Normal LV size, the low index flagged; otherwise still not graded
// Atul (Nov 27): a small LV is normal unless the value is probably a measurement error (LVIDd below 2.0 cm since Dec 25; before, 3.0)
expect('low LVEDV/BSA, normal LVIDd', { lvedv: 54, lvidd: 4.4, height: 170, weight: 113 }, 'lv_size', 'normal', 'Normal', /LVEDV\/BSA/);
expect('low LVEDV/BSA, low LVIDd', { lvedv: 54, lvidd: 3.9, height: 170, weight: 113 }, 'lv_size', 'normal', 'Normal', /LVEDV\/BSA/);
expect('LVIDd 2.6 cm alone is a small LV', { lvidd: 2.6, height: 170, weight: 70 }, 'lv_size', 'normal', 'Normal');
expect('LVIDd 1.9 cm alone: probably a measurement error', { lvidd: 1.9, height: 170, weight: 70 }, 'lv_size', 'warn', 'Not graded: check the measurement', /^LVIDd 1\.9 cm/);
expect('low LVEDV/BSA, no LVIDd', { lvedv: 54, height: 170, weight: 113 }, 'lv_size', 'normal', 'Normal', /LVEDV\/BSA/);

// Atul (Nov 26): no lower limit for LAVI; below 5 mL/m² (10 before Dec 25) is a measurement check, not a grade
expect('LAVI 13 is normal', { lavi: 13 }, 'la_size', 'normal', 'Normal');
expect('LAVI 16 is normal', { lavi: 16 }, 'la_size', 'normal', 'Normal');
expect('LAVI 9 is normal', { lavi: 9 }, 'la_size', 'normal', 'Normal');
expect('LAVI 4 → check the measurement', { lavi: 4 }, 'la_size', 'warn', 'Not graded: check the measurement', /^LAVI 4 mL\/m² \(believable range 5–500 mL\/m²\)$/);
expect('LAVI 36 still mildly dilated', { lavi: 36 }, 'la_size', 'mild', 'Mildly');

// Dec 2, 2026 (calculator review): "None moderate or more" only when every valve entered was graded below moderate
// Atul (Dec 25): one severe value alone reads "Consider severe", and the row names it
expect('AVA 0.8 alone is not "none"', { ava: 0.8 }, 'valves', 'severe', 'Consider severe AS', /^Aortic stenosis: AVA 0\.8 cm² in the severe range$/);
expect('AVA 1.2 alone is not graded', { ava: 1.2 }, 'valves', 'warn', 'Not graded: not enough information', /Aortic stenosis \(AVA 1\.2 cm²: moderate\)/);
expect('AVA and velocity ratio disagree: both named', { ava: 0.8, av_vr: 0.3 }, 'valves', 'warn', 'Not graded: findings disagree', /Aortic stenosis \(AVA 0\.8 cm²: severe; velocity ratio 0\.30: moderate\)/);
expect('tricuspid gradient 6 alone', { ts_meangrad: 6 }, 'valves', 'severe', 'Consider significant tricuspid stenosis', /^Tricuspid stenosis: mean gradient 6 mmHg in the significant range$/);
expect('tricuspid values that disagree: both named', { ts_meangrad: 2, ts_pht: 200 }, 'valves', 'warn', 'Not graded: findings disagree', /Tricuspid stenosis \(pressure half-time 200 ms: significant; mean gradient 2 mmHg: not\)/);
expect('AV peak velocity 4.5 alone is severe AS (Atul, Dec 13)', { av_vmax: 4.5 }, 'valves', 'severe', 'Severe AS');
// Atul (Dec 25): a replaced or repaired valve is not graded for now; the row names it once, and the others keep their result
expect('prosthetic AV 4.5 m/s', { pav_vmax: 4.5, pav_meangrad: 50, av_vmax: 4.5 }, 'valves', 'warn', 'Not graded: replaced aortic valve', /^A replaced or repaired valve is not graded for now \(EchoGuide’s own rule\)$/);
expect('TAVR beside a severe mitral valve area', { av_vmax: 4.5, x_pav: 1, mva: 1.4 }, 'valves', 'severe', 'Consider severe mitral stenosis', /Not graded: replaced aortic valve$/);
expect('repaired mitral valve beside no AS', { av_vmax: 1.8, mva: 1.4, mr_vcw: 0.8, x_pmv: 2 }, 'valves', 'normal', 'No moderate or more aortic stenosis', /Not graded: repaired mitral valve$/);
expect('two treated valves', { av_vmax: 3, mva: 1.4, x_pav: 1, x_pmv: 2 }, 'valves', 'warn', 'Not graded: replaced aortic valve, repaired mitral valve', null);
expect('regurgitation beside a treated valve', { av_vmax: 3, x_pav: 1, tr_vcw: 0.2 }, 'valves', 'warn', 'Regurgitation is not graded', /Not graded: replaced aortic valve$/);
expect('MR vena contracta 0.8 alone', { mr_vcw: 0.8 }, 'valves', 'flag', 'Mitral regurgitation: 1 finding in the severe range (not graded)');
expect('patient–prosthesis mismatch is not graded either', { pav_eoai: 0.5, bmi: 25 }, 'valves', 'warn', 'Not graded: replaced aortic valve', null);
// Atul (Dec 25): mitral stenosis never gets a definite grade; what doesn't fit is named, and a raised gradient alone is a flag
expect('MVA 1.4 with half-time 110: consider severe, the half-time is named', { mva: 1.4, mv_pht: 110 }, 'valves', 'severe', 'Consider severe mitral stenosis', /^Mitral stenosis: valve area 1\.4 cm² in the severe range; pressure half-time 110 ms does not fit$/);
expect('MVA 1.4 with gradient 8: nothing that does not fit', { mva: 1.4, ms_meangrad: 8 }, 'valves', 'severe', 'Consider severe mitral stenosis', /^(?!.*not fit)/);
expect('mitral gradient 7 with MVA 2.0: a flag without a grade', { mva: 2.0, ms_meangrad: 7 }, 'valves', 'flag', 'Consider mitral stenosis (mean gradient 7 mmHg; not graded)');
expect('mild-column AS still reads none', { av_vmax: 2.0, av_meangrad: 8 }, 'valves', 'normal', 'No moderate or more aortic stenosis', /Valves assessed: aortic/);
expect('nor is a normal prosthetic AV', { pav_vmax: 2.4, pav_meangrad: 12, pav_dvi: 0.5 }, 'valves', 'warn', 'Not graded: replaced aortic valve', null);
expect('low-flow, low-gradient AS is listed as severe', { av_vmax: 3.2, ava: 0.9, svi: 30, lvef: 60 }, 'valves', 'severe', 'Consider paradoxical low-flow, low-gradient severe AS');
expect('a stroke volume with BSA gives the SVi for that step', { av_vmax: 3.2, ava: 0.9, sv: 60, bsa: 2, lvef: 60 }, 'valves', 'severe', 'Consider paradoxical low-flow, low-gradient severe AS');
expect('RA pressure of exactly 15 is a red flag', { rap: 15 }, 'flags', 'moderate', '1 found', /RA pressure 15/);
expect('RA pressure below 15 is not', { rap: 14.9 }, 'flags', 'normal', 'None identified');
expect('a graded valve plus an ungraded one', { ava: 1.2, mr_eroa: 0.45, mr_rvol: 65 }, 'valves', 'flag', 'Mitral regurgitation: 2 findings in the severe range (not graded)', /Not graded \(not enough information\): Aortic stenosis/);

// Atul (Dec 25, 2026; EchoGuide's own rule, C46): a value outside its believable range is used for nothing. Alone it leaves its row
// "Not graded: check the measurement"; beside another measurement it is named in the row's note and the other one decides
{ const CHECK = 'Not graded: check the measurement';
  expect('LVEF 0.55 alone', { lvef: 0.55 }, 'lv_fn', 'warn', CHECK, /^LVEF 0\.55 % \(believable range 1–100%\)$/);
  expect('both walls', { ivsd: 9, lvpwd: 9 }, 'lv_wall', 'warn', CHECK, /^septum 9 cm \(believable range 0\.3–7 cm\), posterior wall 9 cm/);
  expect('E/e′ 0 alone', { ee_avg: 0 }, 'lv_dd', 'warn', CHECK, /^average E\/e′ 0 \(believable range above 0, up to 100\)$/);
  expect('RV basal diameter alone', { rv_basal: 0.4 }, 'rv_size', 'warn', CHECK, /^RV basal diameter 0\.4 cm/);
  expect('TAPSE alone', { tapse: 21 }, 'rv_fn', 'warn', CHECK, /^TAPSE 21\.?0? cm/);
  expect('RA area alone', { ra_area: 0 }, 'ra_size', 'warn', CHECK, /^RA area 0 cm²/);
  expect('aortic root alone', { ao_sinus: 35 }, 'aorta', 'warn', CHECK, /^root 35 cm/);
  expect('a valve alone', { av_vmax: 42 }, 'valves', 'warn', CHECK, /^Peak velocity 42 m\/s|^AV peak velocity 42 m\/s/);
  expect('beside a severe valve', { av_vmax: 42, mva: 1.2 }, 'valves', 'severe', 'Consider severe mitral stenosis', /Not graded \(check the measurement\): Aortic stenosis/);
  for (const [name, vals, key, word, detail, note] of [
    ['LVEDV/BSA refused, LVIDd decides', { lvedv_i: 0.6, lvidd: 5.0 }, 'lv_size', 'Normal', /^LVIDd 5\.0 cm$/, /^Not used, check the measurement: LVEDV\/BSA 0\.6 mL\/m² \(believable range 5–500 mL\/m²\)$/],
    ['one wall refused, the other decides', { ivsd: 1.4, lvpwd: 9 }, 'lv_wall', 'Moderately increased', /^septum 1\.4 cm$/, /posterior wall 9 cm/],
    ['the ascending aorta refused, the root decides', { ao_sinus: 3.2, ao_asc: 35 }, 'aorta', 'Aortic root not dilated', /^Root 3\.2 cm/, /ascending aorta 35 cm \(believable range 1–15 cm\)/],
    ['TAPSE refused, S′ decides', { tapse: 21, rv_s: 12 }, 'rv_fn', 'Normal', /^S′ 12\.0 cm\/s \(normal\)$/, /TAPSE 21/],
    ['one RA measurement refused', { ravi_disks: 0, ra_area: 15 }, 'ra_size', 'Normal', /^RA area 15 cm²/, /RAVI \(disks\) 0 mL\/m²/],
    ['an RVSP refused: no red flag, but named', { rvsp: 350, lvef: 60 }, 'flags', 'None identified', /^Among the measurements entered$/, /RVSP 350 mmHg/],
    ['a printed E/e′ refused, E ÷ e′ used', { ee_avg: 240, mv_e: 60, mv_a: 70, e_sept: 9, e_lat: 12, trv: 2.2 }, 'lv_dd', 'Normal diastolic function', /./, /average E\/e′ 240/]
  ]) {
    n++; const x = sum(vals).row(key);
    if (!x.word.includes(word) || !detail.test(x.detail) || !note.test(x.note || '')) { fail++; console.log('FAIL refused beside another:', name, '→', x.tone, '|', x.word, '|', x.detail, '|', x.note); }
  }
  n++; const both = sum({ rv_3d_ef: 30, tapse: 2.0, rv_s: 0.09 }).row('rv_fn').note;
  if (!/^Worse: 3D RVEF 30 %.*\(EchoGuide’s own rule\)\. Not used, check the measurement: S′ 0\.09 cm\/s/.test(both)) { fail++; console.log('FAIL two notes', both); }
}
console.log(fail ? `${fail} of ${n} summary checks FAILED` : `all ${n} summary checks pass`);
process.exit(fail ? 1 : 0);
