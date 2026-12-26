// Local free-text measurement reader (calc/freetext.js, Atul Nov 26: no AI for measurements). Run: node calc/freetext.test.js
const F = require('./freetext.js'), I = require('./inputs.json'), S = require('./sanitize.js');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const read = t => { const r = F.read(t, I); r.v = Object.fromEntries(S.sanitize({ values: r.values }, I).values.map(x => [x.id, x.value])); return r; };
// the examples on the calculator panel
let r = read('62 F, 165 cm, 60 kg. LVIDd 5.4 cm, IVSd 1.1, PWd 1.0, LVEF 55%, LA volume 64 mL');
ok(r.v.lvidd === 5.4 && r.v.ivsd === 1.1 && r.v.lvpwd === 1 && r.v.lvef === 55 && r.v.lav === 64, 'panel example 1 ' + JSON.stringify(r.v));
r = read('TR velocity 3.2 m/s, IVC 2.3 cm with less than 50% collapse');
ok(r.v.trv === 3.2 && r.v.ivc === 2.3, 'TR/IVC ' + JSON.stringify(r.v));
r = read('LVOT 2.1 cm, LVOT VTI 18 cm, AV VTI 80 cm, AV Vmax 4.2 m/s, HR 70');
ok(r.v.lvot_d === 2.1 && r.v.lvot_vti === 18 && r.v.av_vti === 80 && r.v.av_vmax === 4.2 && r.v.hr === 70, 'AS example ' + JSON.stringify(r.v));
// units converted by the shared check; mm read as cm
r = read('LVIDd 48 mm, E 80 cm/s, septal e\' 6 cm/s, lateral e\' 8, E/e\' 11.4, TAPSE 21 mm, S\' 11 cm/s');
ok(r.v.lvidd === 4.8 && r.v.mv_e === 80 && r.v.e_sept === 6 && r.v.e_lat === 8 && r.v.ee_avg === 11.4 && r.v.tapse === 2.1 && r.v.rv_s === 11, 'diastolic/RV ' + JSON.stringify(r.v));
// a label borrows the valve from the label before it on the same line
r = read('AV peak velocity 3.2 m/s, mean gradient 22 mmHg, VTI 70 cm');
ok(r.v.av_vmax === 3.2 && r.v.av_meangrad === 22 && r.v.av_vti === 70, 'valve context ' + JSON.stringify(r.v));
r = read('MV E 0.8 m/s A 0.6 m/s');
ok(r.v.mv_e === 80 && r.v.mv_a === 60, 'E and A ' + JSON.stringify(r.v));
// age from "yo"; BP and dates never read as a measurement
r = read('68 yo, BP 120/80, seen 12/03/2025. LAVI 38 ml/m2');
ok(r.v.age === 68 && r.v.lavi === 38 && !('hr' in r.v) && r.unknown.every(u => u.n !== 120 && u.n !== 80), 'age/BP ' + JSON.stringify(r));
// nothing guessed: unknown names come back for the user to match
r = read('Foo bar 12 cm, A4C area 22 cm2, LVEF 60%');
ok(r.v.lvef === 60 && r.unknown.length === 2 && r.unknown[0].label === 'Foo bar' && r.unknown[1].unit === 'cm2', 'unknown list ' + JSON.stringify(r.unknown));
// a one-letter name counts only as the whole label
r = read('Grade a 3 cm');
ok(!('mv_a' in r.v), 'one-letter name ' + JSON.stringify(r.v));
// first value per measurement wins
r = read('LVEF 55%\nLVEF 60%');
ok(r.v.lvef === 55, 'first wins');
// match list: units narrow the choices
ok(F.candidates('m/s', I).includes('trv') && !F.candidates('m/s', I).includes('lvidd'), 'candidates by unit');
ok(F.candidates('', I).length > 150, 'no unit → all');
// every id in the table is a real input
const ids = new Set(I.map(i => i.id)); for (const [k, id] of Object.entries(F.TABLE)) ok(ids.has(id), 'table id ' + k + ' → ' + id);
// Nov 29, 2026 (beta review)
r = read("e' septal 9 lateral 12"); ok(r.v.e_sept === 9 && r.v.e_lat === 12, 'bare lateral after e′ ' + JSON.stringify(r.v));
r = read("E/e' septal 14, lateral 9"); ok(r.v.ee_sept === 14 && r.v.ee_lat === 9, 'bare lateral after E/e′ ' + JSON.stringify(r.v));
r = read("E/e' 9 (septal)"); ok(r.v.ee_sept === 9 && !('ee_avg' in r.v), 'site after the number ' + JSON.stringify(r.v));
r = read("E/e' 11"); ok(r.v.ee_avg === 11, 'plain E/e′ is still the average');
r = read('RVSP 45-50 mmHg'); ok(r.v.rvsp === 47.5 && /Range 45–50/.test(r.values.find(v => v.id === 'rvsp').note), 'range → middle, flagged ' + JSON.stringify(r.values));
r = read('LVEF 25 to 30%'); ok(r.v.lvef === 27.5, '"to" range ' + JSON.stringify(r.v));
r = read('LVEF 60-65%, LVIDd 4.8 cm'); ok(r.v.lvef === 62.5 && r.v.lvidd === 4.8, 'range then next value ' + JSON.stringify(r.v));
r = read('EF <20%'); ok(r.v.lvef === 20 && /Written as "< 20"/.test(r.values[0].note), '"<20" flagged ' + JSON.stringify(r.values));
r = read('TR velocity 3.2 m/s, IVC 2.3 cm with less than 50% collapse'); ok(r.v.trv === 3.2 && r.v.ivc === 2.3, 'less than 50% collapse unchanged ' + JSON.stringify(r.v));
r = read('height 5\'10", weight 180 lbs'); ok(r.v.height === 178 && Math.round(r.v.weight) === 82 && !r.unknown.length, 'feet and inches ' + JSON.stringify(r));
r = read('Height 178 cm'); ok(r.v.height === 178, 'cm height unchanged');
r = read("Rhythm: atrial fibrillation. E 90, e' septal 7"); ok(r.v.rhythm_af === 1 && r.v.mv_e === 90, 'AF stated ' + JSON.stringify(r.v));
for (const t of ['No atrial fibrillation. EF 55', 'History of AF. EF 55', 'Sinus rhythm. LAVI 30', 'paroxysmal atrial fibrillation, EF 55']) { r = read(t); ok(!('rhythm_af' in r.v), 'AF not set: ' + t); }
// ChatGPT review (Dec 9): a second, different value of the same measurement is listed, not dropped
r = read('LVEF 60%\nLVEF 25%\nLVEF 60%'); ok(r.v.lvef === 60 && r.unknown.length === 1 && r.unknown[0].n === 25 && /second value; 60 is used/.test(r.unknown[0].label), 'second LVEF listed ' + JSON.stringify(r));
// a word beside the name that changes the meaning (Atul, Dec 24): the line is listed to match, never read as the name inside it
for (const t of ['RV EDV 3D 140', 'LVEDV 2ch 159', 'Aortic valve area index 0.5', 'LVOT peak gradient 4', 'LVOT TVI 20', 'Stress LVEF 70', 'Prior LVEF 40%', 'LVEF was 40% previously',
  'LVEF 70% at peak stress', 'RV ejection fraction 45', 'LA ejection fraction 50', 'E wave deceleration time 200', 'TR max gradient 30', 'AR PISA radius 0.6', 'LA volume A4C 60', 'E/A with Valsalva 0.8',
  'Prosthetic AV mean gradient 20', 'Interatrial septum 12', 'Aortic root z-score 2.1', 'RAP estimated from IVC 8', 'SV by LVOT VTI 60', 'LV diastolic volume indexed 60']) {
  r = read(t); ok(!r.values.length && r.unknown.length === 1, 'listed, not guessed: ' + t + ' ' + JSON.stringify(r));
}
r = read('Prior LVEF 40%\nLVEF 60%'); ok(r.v.lvef === 60 && r.unknown.length === 1 && r.unknown[0].label === 'Prior LVEF' && !r.unknown[0].dup, 'a prior LVEF never replaces the current one ' + JSON.stringify(r));
// the same words as part of the name, or beside a name they do not change
for (const [t, id, x] of [['AVA index 0.5', 'avai', 0.5], ['LV mass index 95', 'lvmass_lin_i', 95], ['LAVI indexed to BSA 30', 'lavi', 30], ['Stroke volume index (LVOT) 35', 'svi', 35], ['LVEDV biplane 159', 'lvedv', 159],
  ['LVEF 4ch 55', 'lvef', 55], ['Resting LVEF 60%', 'lvef', 60], ['LA volume (area-length) 60', 'lav', 60], ['Aortic root (sinuses of Valsalva) 38 mm', 'ao_sinus', 3.8], ['AV area by VTI 0.9 cm2', 'ava', 0.9],
  ['MVA (PHT) 1.5', 'mva', 1.5], ['RV basal diameter A4C 40 mm', 'rv_basal', 4], ['RA volume 4ch 40', 'rav', 40], ['TAPSE (RV) 20 mm', 'tapse', 2], ['MR PISA radius 0.8', 'pisa_r', 0.8],
  ['IVC 1.8 cm, collapse with a RAP of 8 mmHg', 'rap', 8]]) { r = read(t); ok(r.v[id] === x, 'still read: ' + t + ' ' + JSON.stringify(r)); }
console.log(bad ? `${bad} of ${n} free-text checks FAILED` : `all ${n} free-text checks pass`); if (bad) process.exit(1);
