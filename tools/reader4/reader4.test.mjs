// Tests of the built-in reader V4 (Dec 24, 2026), from V2's tests. Run: node tools/reader4/reader4.test.mjs
// Every sentence here is made up from the word lists; none is copied from a report or a guideline.
// 1) provenance: every lexicon entry names a known source   2) clean room: V4 never loads V1
// 3) sentences that must be read, with their reading          4) near misses that must NOT be read
// 5) a grade is never borrowed from the finding beside it      6) what the page may read in part
// Findings mixed at random: mix.test.mjs. The score on many reporting styles: bench.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LEX = require(path.join(ROOT, 'calc/reader4/lexicon.js')),
  R = require(path.join(ROOT, 'calc/reader4/reader.js')),
  RT = require(path.join(ROOT, 'calc/reporttext.js'));
let fail = 0,
  n = 0;
const check = (ok, msg) => {
  n++;
  if (!ok) {
    fail++;
    console.log('FAIL ' + msg);
  }
};

// 1) provenance
// V2's sources and conventions are described with V2, the ones V4 added with V4
const prov = ['calc/reader2/PROVENANCE.md', 'calc/reader4/PROVENANCE.md'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
for (const e of LEX.ENTRIES) {
  check(e.src.length > 0, 'entry with no source: ' + e.words[0]);
  for (const s of e.src) check(!!LEX.SOURCES[s], `unknown source "${s}" on ${e.words[0]}`);
}
for (const id of Object.keys(LEX.SOURCES)) check(prov.includes('`' + id + '`'), `source ${id} is not described in PROVENANCE.md`);
for (const e of LEX.ENTRIES)
  if (e.data && e.data.convention) check(prov.includes(e.words[0]), `convention on "${e.words[0]}" is not listed in PROVENANCE.md`);

// 2) clean room: no V4 file loads the V1 pattern file
for (const f of fs.readdirSync(path.join(ROOT, 'calc/reader4')).filter(f => f.endsWith('.js')))
  check(!/require\([^)]*phrases/.test(fs.readFileSync(path.join(ROOT, 'calc/reader4', f), 'utf8')), f + ' loads calc/phrases.js');

// 3) must read
// a range for a chamber, its function, a wall, the aorta or the RVSP is written with both ends: "mild~moderate" (lo ~ v)
const key = s =>
  [s.d, s.valve, s.lesion, s.level, s.lo ? `${s.lo}~${s.v}` : s.v, (s.n || []).join('-')]
    .filter(x => x !== undefined && x !== '')
    .join(':');
const READ = [
  // Dec 24, second round: pericardium, IVC, diastolic function, prostheses
  ['Large circumferential pericardial effusion, 28 mm posteriorly, with features of tamponade.', 'peri_eff:large | tamponade:present'],
  ['Moderate pericardial effusion without haemodynamic compromise.', 'peri_eff:moderate | tamponade:absent'],
  ['The IVC is plethoric.', 'rap:elevated'],
  ['Diastolic function: grade I dysfunction', 'lv_dd:grade1'],
  ['Grade II LVDD with normal LV cavity size.', 'lv_dd:grade2 | lv_size:normal'],
  // Dec 24: left unread until the grade stopped carrying over to a finding that names itself
  ['LV is severely dilated and globally hypokinetic.', 'lv_size:severe | lv_fn:reduced'],
  ['Borderline mild aortic stenosis.', 'valve:aortic:stenosis:mild'],
  ['There is borderline mild mitral stenosis.', 'valve:mitral:stenosis:mild'], // Atul, Dec 10: borderline mild = mild, stenosis only
  // Atul, Dec 12: borderline dilated / enlarged = borderline, aorta only
  ['Borderline dilated ascending aorta (37 mm).', 'aorta:ascending:borderline:37'],
  ['The aortic root is borderline enlarged.', 'aorta:root:borderline'],
  ['Borderline dilated aorta.', 'aorta:aorta:borderline'],
  // Atul, Dec 12: "treat borderline as mild when no established borderline" (the aorta's is the one established borderline)
  ['Borderline aortic stenosis.', 'valve:aortic:stenosis:mild'],
  ['Borderline mild aortic regurgitation.', 'valve:aortic:regurgitation:mild'],
  ['Borderline LV hypertrophy.', 'lv_wall:lvh_mild'],
  ['Borderline mild LV hypertrophy.', 'lv_wall:lvh_mild'],
  ['Borderline pulmonary hypertension.', 'rvsp:mild'],
  ['Borderline reduced left ventricular systolic function.', 'lv_fn:mild'],
  ['The right ventricle is borderline dilated.', 'rv_size:borderline'],
  ['Borderline dilated left atrium.', 'la_size:borderline'],
  ['The right ventricle is borderline dilated.', 'rv_size:borderline'],
  ['Borderline enlarged right atrium.', 'ra_size:borderline'],
  ['Borderline dilated left ventricle.', 'lv_size:borderline'],
  ['Mild-moderate mitral regurgitation.', 'valve:mitral:regurgitation:mild_moderate'],
  ['Moderate–severe tricuspid regurgitation.', 'valve:tricuspid:regurgitation:moderate_severe'],
  ['There are multiple jets and overall mild-moderate mitral regurgitation.', 'valve:mitral:regurgitation:mild_moderate'], // Atul, Dec 12
  ['Mild to moderate aortic regurgitation with multiple jets.', 'valve:aortic:regurgitation:mild_moderate'], // Atul, Dec 12
  // Atul, Dec 10: a contrast lead-in states no finding; "appear" = "appears"; "there were"; "no evident"; any whitespace between words
  [
    'After administration of Definity contrast, the left ventricular size and systolic function appears normal with calculated biplane ejection fraction of 60%.',
    'lv_size:normal | lv_fn:normal | lv_fn:number:60'
  ],
  ['Following the injection of Optison contrast, LV systolic function is mildly reduced.', 'lv_fn:mild'],
  ['With echo contrast, the left ventricle is dilated.', 'lv_size:dilated'],
  ['After IV Imagent contrast administration, there is no LV thrombus.', 'other:stated'],
  ['The left ventricular size and systolic function appear normal.', 'lv_size:normal | lv_fn:normal'],
  ['The aortic root and ascending aorta appear normal in size.', 'aorta:root:normal | aorta:ascending:normal'],
  ['There were no wall motion abnormalities.', 'rwma:none'],
  ['There were no evident wall motion abnormalities.', 'rwma:none'],
  ['No evident pericardial effusion.', 'peri_eff:none'],
  ['Mild  basal sigmoid  septum.', 'other:stated'],
  ['Mild\u00a0mitral regurgitation.', 'valve:mitral:regurgitation:mild'],
  ['Normal\tleft ventricular size.', 'lv_size:normal'],
  // Atul, Dec 10: terms for the ASE 2025 diastolic exclusions (AJ-TERMS), read as other findings
  ['Heart transplant.', 'other:stated'],
  ['Cardiac transplant.', 'other:stated'],
  ['Mitral valve repair.', 'other:stated'],
  ['Mitral valve replacement.', 'other:stated'],
  ['There is a MitraClip.', 'other:stated'],
  ['Mitral TEER.', 'other:stated'],
  ['Bioprosthetic mitral valve.', 'valve:mitral:prosthesis:present'],
  ['Mechanical mitral valve.', 'valve:mitral:prosthesis:present'],
  // Atul, Dec 7: "is not dilated" / "not enlarged" / "non-dilated" = normal size (whole phrases; "not" alone stays unknown)
  ['The left ventricle is not dilated.', 'lv_size:normal'],
  ['The left ventricle is not enlarged.', 'lv_size:normal'],
  ['The right ventricle is not dilated.', 'rv_size:normal'],
  ['Left atrium is not enlarged.', 'la_size:normal'],
  ['The right atrium is not dilated.', 'ra_size:normal'],
  ['The aortic root is not dilated.', 'aorta:root:normal'],
  ['The ascending aorta is not dilated.', 'aorta:ascending:normal'],
  ['Non-dilated left ventricle.', 'lv_size:normal'],
  ['The left ventricle is non-dilated.', 'lv_size:normal'],
  ['The left ventricle is nondilated.', 'lv_size:normal'],
  ['The left ventricular cavity is not dilated.', 'lv_size:normal'],
  ['The left ventricle is not dilated but the right ventricle is dilated.', 'lv_size:normal | rv_size:dilated'],
  ['The LV is not dilated, LVEF 60%.', 'lv_size:normal | lv_fn:number:60'],
  ['Adequate study quality.', 'quality:stated'],
  ['Fair image quality, but adequate for interpretation.', 'quality:stated'],
  ['Intravenous echo contrast was used.', 'other:stated'],
  ['Good.', 'quality:stated'],
  ['The study was technically difficult .', 'limitation:stated'],
  ['the study was good quality technically.', 'quality:stated'],
  ['Rhythm: Bradycardia', 'rhythm:stated'],
  ['Rhythm: Sinus', 'rhythm:sinus'],
  ['Rhythm: unable to reliably assess due to poor ECG signal', 'rhythm:stated'],
  ['Rhtyhm: Sinus with Extra Beats', 'rhythm:stated'],
  ['Rhtyhm: Atrial Fibrillation', 'rhythm:af'],
  ['teaching quality', 'quality:stated'],
  ['Technically difficult study with poor image quality which limits diagnostic information.', 'limitation:stated'],
  ['Study quality is adequate.', 'quality:stated'],
  ['The right atrial pressure is moderately increased.', 'rap:elevated'],
  ['The left ventricular mass is increased.', 'lv_wall:lvh'],
  ['The gradient is abnormal for this prosthetic aortic valve.', 'valve:aortic:prosthesis:abnormal'],
  ['Normal prosthetic mitral valve gradients.', 'valve:mitral:prosthesis:normal'],
  ['Doppler suggests left to right interatrial shunt.', 'other:stated'],
  ['A secundum type atrial septal defect is present.', 'other:stated'],
  ['Small right pleural effusion is noted.', 'other:stated'],
  ['There is a porcine mitral valve.', 'valve:mitral:prosthesis:present'],
  ['Study quality is poor.', 'limitation:stated'],
  ['No comparison study is available.', 'comparison:stated'],
  ['There is holosystolic mitral valve prolapse.', 'valve:mitral:structure:abnormal'],
  ['Rhythm: atrial fibrillation.', 'rhythm:af'],
  ['The patient was in atrial fibrillation during the study.', 'rhythm:af'],
  ['The rhythm is atrial fibrillation.', 'rhythm:af'],
  ['Sinus rhythm.', 'rhythm:sinus'],
  ['The patient was in normal sinus rhythm throughout the study.', 'rhythm:sinus'],
  ['Normal LV size and systolic function.', 'lv_size:normal | lv_fn:normal'],
  ['The left ventricle is normal in size.', 'lv_size:normal'],
  ['LV size and systolic function are normal.', 'lv_size:normal | lv_fn:normal'],
  ['LV systolic function is mildly reduced.', 'lv_fn:mild'],
  ['Moderately to severely reduced LV systolic function.', 'lv_fn:moderate~severe'],
  // Dec 25 (Atul: a range agrees with both of its ends): both ends are kept; the worse word stays the value
  ['The left ventricle is mildly to moderately dilated.', 'lv_size:mild~moderate'],
  ['Mild-moderate left atrial enlargement.', 'la_size:mild~moderate'],
  ['Right atrium is moderate to severely dilated.', 'ra_size:moderate~severe'],
  ['Right ventricular systolic function is mildly to moderately reduced.', 'rv_fn:mild~moderate'],
  ['Moderate to severe left ventricular hypertrophy.', 'lv_wall:lvh_moderate~lvh_severe'],
  ['Mild to moderate aortic root dilatation.', 'aorta:root:mild~moderate'],
  ['RVSP is moderately to severely elevated at 60 mmHg.', 'rvsp:moderate~severe:60'],
  ['Mild to moderate pulmonary hypertension.', 'rvsp:mild~moderate'],
  [
    'Mildly to moderately dilated RV with moderately to severely reduced systolic function.',
    'rv_size:mild~moderate | rv_fn:moderate~severe'
  ],
  ['Small to moderate pericardial effusion.', 'peri_eff:moderate'], // an effusion is not compared: the larger word alone
  ['Hyperdynamic LV systolic function.', 'lv_fn:hyperdynamic'],
  ['LVEF 55-60%.', 'lv_fn:number:55-60'],
  ['Normal LV systolic function with ejection fraction of 60%.', 'lv_fn:normal | lv_fn:number:60'],
  ['Normal LV wall thickness.', 'lv_wall:normal'],
  ['Mild concentric LVH.', 'lv_wall:lvh_mild'],
  ['There is concentric left ventricular hypertrophy.', 'lv_wall:lvh'],
  ['Eccentric hypertrophy.', 'lv_wall:eccentric_lvh'],
  ['Concentric remodeling.', 'lv_wall:remodelling'],
  ['No regional wall motion abnormalities.', 'rwma:none'],
  ['The basal inferior and inferolateral walls are hypokinetic.', 'rwma:present'],
  ['Normal diastolic function.', 'lv_dd:normal'],
  ['Grade II diastolic dysfunction.', 'lv_dd:grade2'],
  // Dec 8 (Atul): a number beside a finding is kept in that finding's unit; a bracket naming a measurement; quotation marks
  ['Normal RVSP [34mmHg].', 'rvsp:normal:34'],
  ['Mildly elevated RVSP (42 mmHg).', 'rvsp:mild:42'],
  ['Normal RVSP of 30 mmHg.', 'rvsp:normal:30'],
  ['Normal RAP [3 mmHg].', 'rap:normal:3'],
  ['Normal LV systolic function (60%).', 'lv_fn:normal:60'],
  ['Normal RVSP (30-35 mmHg).', 'rvsp:normal'],
  ['Normal RVSP [34 cm].', 'rvsp:normal'],
  ['Normal LV systolic function [LVEF 60%].', 'lv_fn:normal | lv_fn:number:60'],
  ['Mildly dilated left atrium [LAVI 40 ml/m2].', 'la_size:mild'],
  ['Moderate aortic stenosis (mean gradient 25 mmHg).', 'valve:aortic:stenosis:moderate'],
  ['“Ascending aorta is mildly dilated [38mm].', 'aorta:ascending:mild:38'],
  // Dec 8 (Atul): list markers, plurals, "atrial" alone, "tricuspid aortic valve"
  ['--Normal right ventricular size and function.', 'rv_size:normal | rv_fn:normal'],
  ['• Mild mitral regurgitation.', 'valve:mitral:regurgitation:mild'],
  ['- Moderately dilated left atrium.', 'la_size:moderate'],
  ['Normal atrial sizes.', 'la_size:normal | ra_size:normal'],
  ['Dilated atrial size.', 'la_size:dilated | ra_size:dilated'],
  ['Normal left ventricular cavity sizes.', 'lv_size:normal'],
  ['Tricuspid aortic valve.', 'valve:aortic:structure:normal'],
  // Dec 7 (Atul): a hyphen between words is a space; a bracket repeating the value is dropped; "indexed" words are passed over
  ['Grade-I diastolic dysfunction.', 'lv_dd:grade1'],
  ['Grade-III diastolic dysfunction.', 'lv_dd:grade3'],
  ['grade-2 diastolic dysfunction.', 'lv_dd:grade2'],
  ['Grade I (mild) diastolic dysfunction.', 'lv_dd:grade1'],
  ['Grade-II (moderate) diastolic dysfunction.', 'lv_dd:grade2'],
  ['Mild (grade I) diastolic dysfunction.', 'lv_dd:grade1'],
  ['BSA-indexed ascending aorta is mildly dilated (37 mm).', 'aorta:ascending:mild:37'],
  ['The aortic root indexed to BSA is normal.', 'aorta:root:normal'],
  ['Small moderate pericardial effusion.', 'peri_eff:moderate'],
  ['Mild-to-moderate mitral regurgitation.', 'valve:mitral:regurgitation:mild_moderate'],
  ['Elevated filling pressures.', 'lap:elevated'],
  ['Normal RV size and function.', 'rv_size:normal | rv_fn:normal'],
  ['The right ventricle is mildly dilated with mildly reduced systolic function.', 'rv_size:mild | rv_fn:mild'],
  ['Left atrium is moderately dilated.', 'la_size:moderate'],
  ['Left atrium and right atrium are normal in size.', 'la_size:normal | ra_size:normal'],
  ['Mild mitral regurgitation.', 'valve:mitral:regurgitation:mild'],
  ['Trace mitral and tricuspid regurgitation.', 'valve:mitral:regurgitation:trace | valve:tricuspid:regurgitation:trace'],
  ['Trivial TR.', 'valve:tricuspid:regurgitation:trace'],
  ['No aortic stenosis or regurgitation.', 'valve:aortic:stenosis:none | valve:aortic:regurgitation:none'],
  ['Moderate to severe aortic stenosis.', 'valve:aortic:stenosis:moderate_severe'],
  ['Mitral stenosis is absent.', 'valve:mitral:stenosis:none'],
  ['Aortic sclerosis without stenosis.', 'valve:aortic:sclerosis:present | valve:aortic:stenosis:none'],
  ['The aortic valve is structurally normal.', 'valve:aortic:structure:normal'],
  ['Bicuspid aortic valve.', 'valve:aortic:structure:abnormal'],
  ['The mitral valve is thickened with mild regurgitation.', 'valve:mitral:structure:abnormal | valve:mitral:regurgitation:mild'],
  ['The aortic root and ascending aorta are normal in size.', 'aorta:root:normal | aorta:ascending:normal'],
  ['The aortic root is mildly dilated.', 'aorta:root:mild'],
  ['No pericardial effusion.', 'peri_eff:none'],
  ['Small pericardial effusion.', 'peri_eff:small'],
  ['No evidence of tamponade.', 'tamponade:absent'],
  ['RVSP 35 mmHg.', 'rvsp:number:35'],
  ['No evidence of pulmonary hypertension.', 'rvsp:normal'],
  ['There is a small apical thrombus.', 'other:stated'],
  ['LAVI 42 ml/m2, mildly dilated left atrium.', 'la_size:mild'],
  // Dec 2 batch
  ['Normal LV cavity size.', 'lv_size:normal'],
  ['LVEF by biplane Simpson 55%.', 'lv_fn:number:55'],
  ['Mild LV dysfunction.', 'lv_fn:mild'],
  ['Restrictive filling pattern.', 'lv_dd:abnormal'],
  ['Pseudonormal filling pattern.', 'lv_dd:abnormal'],
  ['Mitral valve prolapse.', 'valve:mitral:structure:abnormal'],
  ['Prolapse of the posterior mitral leaflet.', 'valve:mitral:structure:abnormal'],
  ['The mitral leaflets are mildly thickened.', 'valve:mitral:structure:abnormal'],
  ['Thickened aortic cusps.', 'valve:aortic:structure:abnormal'],
  ['Mild eccentric MR.', 'valve:mitral:regurgitation:mild'],
  ['Mild MR with posteriorly directed jet.', 'valve:mitral:regurgitation:mild'],
  ['Bioprosthetic aortic valve.', 'valve:aortic:prosthesis:present'],
  ['Normally functioning mechanical mitral valve prosthesis.', 'valve:mitral:prosthesis:normal'],
  ['Abnormally functioning mechanical mitral prosthesis.', 'valve:mitral:prosthesis:abnormal'],
  ['IVC normal size with normal inspiratory collapse.', 'rap:normal'],
  ['Dilated IVC with poor inspiratory collapse.', 'rap:elevated'],
  ['Mild pulmonary HTN.', 'rvsp:mild'],
  ['PA pressure is normal.', 'rvsp:normal'],
  ['The pulmonary artery is dilated.', 'other:stated'],
  // Dec 2, second batch (words read from the ASE 2025 PDF)
  ['Torrential tricuspid regurgitation.', 'valve:tricuspid:regurgitation:severe'],
  ['Massive TR.', 'valve:tricuspid:regurgitation:severe'],
  ['Medium circumferential pericardial effusion.', 'peri_eff:moderate'],
  ['Abnormal diastolic function.', 'lv_dd:abnormal'],
  ['Regional wall motion is abnormal.', 'rwma:present'],
  ['Sclerotic aortic valve.', 'valve:aortic:sclerosis:present'],
  ['Ectatic ascending aorta.', 'aorta:ascending:dilated'],
  ['Mild ectasia of the aortic root.', 'aorta:root:mild'],
  ['Mild secondary mitral regurgitation.', 'valve:mitral:regurgitation:mild'],
  ['Tethered mitral leaflets.', 'valve:mitral:structure:abnormal'],
  ['The mitral valve leaflets are redundant.', 'valve:mitral:structure:abnormal'],
  ['No tamponade physiology.', 'tamponade:absent'],
  ['There is aortic plaque.', 'other:stated'],
  ['There is discrete upper septal hypertrophy.', 'other:stated'],
  ['Mild aortic stenosis with peak velocity 2.6 m/s and mean gradient 14 mmHg.', 'valve:aortic:stenosis:mild'],
  // Dec 2, third batch: wording from Atul's own templates (the sentences here are his template phrases or made up in their style)
  ['Normal left ventricular wall thickness.', 'lv_wall:normal'],
  ['Normal left ventricular wall thickness and cavity size.', 'lv_wall:normal | lv_size:normal'],
  ['Overall left ventricular systolic function is mildly depressed.', 'lv_fn:mild'],
  ['Left atrium is normal.', 'la_size:normal'],
  ['Normal mitral valve.', 'valve:mitral:structure:normal'],
  ['Normal appearance of tricuspid valve.', 'valve:tricuspid:structure:normal'],
  ['Normal aortic valve structure and function.', 'valve:aortic:structure:normal'],
  [
    'The mitral valve is normal with no stenosis or regurgitation.',
    'valve:mitral:structure:normal | valve:mitral:stenosis:none | valve:mitral:regurgitation:none'
  ],
  ['Normal aortic root, ascending aorta and aortic arch.', 'aorta:root:normal | aorta:ascending:normal | aorta:arch:normal'],
  ['Normal trileaflet aortic valve.', 'valve:aortic:structure:normal'],
  ['Aortic valve trileaflet and mildly thickened.', 'valve:aortic:structure:abnormal'],
  // Atul's answers, Dec 2
  ['Aortic valve is tricuspid.', 'valve:aortic:structure:normal'],
  ['The aortic valve is tricuspid and opens well.', 'valve:aortic:structure:normal'],
  ['Trileaflet aortic valve.', 'valve:aortic:structure:normal'],
  ['Aortic valve is tricuspid and sclerotic.', 'valve:aortic:sclerosis:present'],
  ['No significant aortic regurgitation.', 'valve:aortic:regurgitation:none'],
  ['No hemodynamically significant aortic stenosis.', 'valve:aortic:stenosis:none'],
  ['No significant pericardial effusion.', 'peri_eff:none'],
  ['No LV thrombus.', 'other:stated'],
  ['No ASD or PFO.', 'other:stated'],
  ['No inter-atrial shunt visualized by colour Doppler.', 'other:stated'],
  ['The left ventricle is normal.', 'lv_size:normal'],
  ['Right ventricle is normal.', 'rv_size:normal'],
  ['LVEF greater than 55%.', 'lv_fn:number:55'],
  ['LVEF >55%.', 'lv_fn:number:55'],
  [
    'Overall left ventricular systolic function is normal with a left ventricular ejection fraction greater than 55%.',
    'lv_fn:normal | lv_fn:number:55'
  ],
  ['Trivial (physiologic) mitral regurgitation.', 'valve:mitral:regurgitation:trace'],
  ['Mild biatrial enlargement.', 'la_size:mild | ra_size:mild'],
  ['Hyperdynamic LV.', 'lv_fn:hyperdynamic'],
  ['Moderate LV diastolic dysfunction with elevated filling pressures.', 'lv_dd:grade2 | lap:elevated'],
  ['Mild left ventricular diastolic dysfunction with impaired relaxation pattern.', 'lv_dd:grade1'],
  ['Aortic sclerosis but no stenosis.', 'valve:aortic:sclerosis:present | valve:aortic:stenosis:none'],
  ['Bioprosthetic aortic valve with normal function.', 'valve:aortic:prosthesis:normal'],
  ['Basal septal hypertrophy.', 'lv_wall:septal'],
  ['Mitral annular calcification.', 'other:stated'],
  ['Evidence of a sigmoid septum.', 'other:stated'],
  ['Septal flattening c/w RV pressure overload.', 'other:stated'],
  ['Myxomatous thickening of the mitral valve leaflets.', 'valve:mitral:structure:abnormal'],
  ['IVC is normal size with more than a 50% collapse with a RAP of 3mmHg.', 'rap:normal:3'],
  ['IVC is dilated with less than a 50% collapse with a RAP of 11mmHg.', 'rap:elevated:11'],
  ['IVC is dilated with more than 50% collapse with a RAP of 8 mmHg.', 'rap:intermediate:8'],
  ['Inferior vena cava is normal size and collapses more than 50% - RAP 3mmHg.', 'rap:normal:3'],
  // Dec 16 (Atul's screenshot): the signs as written, a bracketed cut-off passed over
  ['Normal IVC size (<2.1 cm) and <50% collapse (RAP 8mmHg).', 'rap:intermediate:8'],
  ['Normal IVC size (<2.1 cm) with >50% collapse (RAP 3 mmHg).', 'rap:normal:3'],
  ['Dilated IVC (>2.1 cm) with < 50% collapse (RAP 15 mmHg).', 'rap:elevated:15'],
  ['Large circumferential pericardial effusion (greater than 20 mm).', 'peri_eff:large'],
  ['Mild to moderate PI.', 'valve:pulmonic:regurgitation:mild_moderate'],
  ['Thrombus.', 'other:stated'],
  ['The aortic root is mildly dilated (38mm).', 'aorta:root:mild:38'],
  ['Mildly dilated aortic root (41mm) and ascending aorta (41mm).', 'aorta:root:mild:41 | aorta:ascending:mild:41'],
  ['(EF 55%) Diastolic dysfunction.', 'lv_fn:number:55 | lv_dd:abnormal'],
  ['Mildly dilated left atrium (45 mm).', 'la_size:mild'],
  // second pass over the templates
  // Atul's answers 7 to 22, Dec 2
  ['Left atrial size at the upper limits of normal.', 'la_size:normal'],
  ['Trace to mild aortic regurgitation.', 'valve:aortic:regurgitation:mild'],
  ['Trivial to mild (physiologic) mitral regurgitation.', 'valve:mitral:regurgitation:mild'],
  ['Small-moderate PE.', 'peri_eff:moderate'],
  ['Tiny pericardial effusion.', 'peri_eff:trivial'],
  ['Massive LA enlargement.', 'la_size:severe'],
  ['Critical aortic stenosis.', 'valve:aortic:stenosis:severe'],
  ['Low gradient AS.', 'other:stated'],
  ['Global left ventricular hypokinesis.', 'lv_fn:reduced'],
  ['Hypokinetic right ventricle.', 'rv_fn:reduced'],
  ['Hypokinesis of the basal inferior wall.', 'rwma:present'],
  ['Mild global left ventricular systolic dysfunction with regional variability.', 'lv_fn:mild | rwma:present'],
  ['Right ventricular hypertrophy.', 'other:stated'],
  ['Aortic valve is trileaflet and slightly calcified.', 'valve:aortic:structure:abnormal'],
  ['Technically difficult study.', 'limitation:stated'],
  ['No significant valve disease.', 'valves_all:no_significant'],
  ['Normal echocardiogram.', 'global:normal'],
  ['Unable to assess RVSP due to absent TR jet.', 'rvsp:not_assessed'],
  ['Insufficient tricuspid regurgitation to determine pulmonary pressure.', 'rvsp:not_assessed'],
  // Atul (Dec 3): similar insufficient-TR wording (made-up sentences)
  ['Insufficient TR to estimate RVSP.', 'rvsp:not_assessed'],
  ['Inadequate TR signal to estimate pulmonary artery systolic pressure.', 'rvsp:not_assessed'],
  ['Unable to estimate RVSP due to insufficient TR.', 'rvsp:not_assessed'],
  ['Pulmonary pressure could not be estimated due to insufficient tricuspid regurgitation.', 'rvsp:not_assessed'],
  ['The TR jet was insufficient to estimate RVSP.', 'rvsp:not_assessed'],
  ['There was insufficient TR detected to calculate RV systolic pressure.', 'rvsp:not_assessed'],
  ['RVSP could not be estimated.', 'rvsp:not_assessed'],
  [
    'TR jet signal is inadequate to reliably assess the RVSP, but there are no secondary signs to suggest the presence of significant pulmonary hypertension.',
    'rvsp:not_assessed'
  ],
  ['Dilated IVC with less than 50% inspiratory collapse consistent with elevated right atrial pressure.', 'rap:elevated'],
  ['Pacemaker/ICD wire is present.', 'other:stated'],
  ['Severe aortic regurgitation with flow reversal in the arch.', 'valve:aortic:regurgitation:severe | other:stated'],
  [
    'Moderate to severe aortic regurgitation with no flow reversal in the arch.',
    'valve:aortic:regurgitation:moderate_severe | other:stated'
  ],
  ['Paradoxical septal motion due to right ventricular pacing.', 'other:stated'],
  ['Malcoaptation of the mitral leaflets.', 'valve:mitral:structure:abnormal'],
  ['Mitral inflow compatible with impaired relaxation.', 'lv_dd:abnormal'],
  ['Normal resting pulmonary pressure.', 'rvsp:normal'],
  ['Aortic root [42mm] and ascending aorta [38mm] are mildly dilated.', 'aorta:root:mild:42 | aorta:ascending:mild:38']
];
for (const [t, want] of READ) {
  const o = R.read(t),
    v = RT.validate(o.reply, t);
  const got = v.statements.map(key).join(' | ');
  check(o.done.length === 1 && got === want && !v.dropped.length, `"${t}" → ${got || '(not read)'}; expected ${want}`);
}
// a section heading supplies the structure
{
  const t = 'Mitral Valve:\nMild regurgitation.',
    v = RT.validate(R.read(t).reply, t);
  check(v.statements.map(key).join() === 'valve:mitral:regurgitation:mild', 'section heading as the structure');
}
// no finding stated
for (const t of [
  'LVIDd 4.8 cm.',
  'IVSd 1.1 cm, LVPWd 1.0 cm.',
  'The pulmonary artery is normal in size.',
  'The interatrial septum is normal.',
  'Left atrial appendage is normal.',
  'Peak velocity 2.1 m/s.',
  'Aortic valve area 1.8 cm2.',
  'The aortic valve opens well.',
  'The pulmonic valve is not well visualized.',
  'RV not well seen.',
  'Poor visualization of the MV.',
  'No mitral valve prolapse.',
  'The pericardium appears normal.',
  'Normal pulmonary artery.',
  'TAPSE greater than 1.7 cm.',
  'RAP 3 mmHg.'
]) {
  const o = R.read(t);
  check(o.none.length === 1 && !o.reply.statements.length, `"${t}" should be "no finding"`);
}

// a prosthesis sentence followed by "It is ... functioning normally"
{
  const t =
      'Aortic valve is a mechanical prosthesis (type XXX, size 23). It is well seated and is functioning normally. The gradients are within normal limits.',
    o = R.read(t),
    v = RT.validate(o.reply, t);
  check(
    v.statements.map(key).join(' | ') === 'valve:aortic:prosthesis:present | valve:aortic:prosthesis:normal' &&
      o.done.length === 2 &&
      o.none.length === 1,
    'prosthesis followed by "It is ... functioning normally"'
  );
}
{
  const t = 'The mitral valve is normal. It is functioning normally.',
    o = R.read(t);
  check(o.rest.length === 1 && o.reply.statements.length === 1, '"It" after a native valve is not read');
}
// Dec 8 (Atul): a study quality section, or a line labelled "Study quality:", is not compared and not listed as unread; a limitation there is kept hidden for the summary
for (const t of [
  '[Study Quality]\nTechnically difficult study. Wibble wobble.\n[Left Ventricle]\nNormal LV size.',
  'Image quality: poor. Wibble wobble.\nNormal LV size.'
]) {
  const o = R.read(t),
    v = RT.validate(o.reply, t);
  check(
    v.statements
      .filter(x => !x.hide)
      .map(key)
      .join(' | ') === 'lv_size:normal' && RT.unread(t, v.statements).length === 0,
    'study quality skipped: ' + JSON.stringify(t)
  );
  check(
    v.statements.filter(x => x.hide).every(x => x.d === 'limitation'),
    'only a limitation is kept (hidden) from study quality'
  );
}
check(
  !RT.QUALITY.test('Left ventricle') && !RT.QUALITY.test('Quality of life') && RT.QUALITY.test('Technical quality'),
  'QUALITY heading pattern'
);
// 4) must NOT be read (hedged, historical, unplaced or unknown words): left whole for the fallback
const NOT = [
  // Dec 10, later: a slash pair outside a measurement-only part is not read
  'LVEF 55/60%.',
  // Dec 10: a contrast lead-in alone, or a bubble study, states nothing; "no obvious" stays a hedge; the lead-in does not excuse an unknown word
  'After administration of Definity contrast.',
  'After agitated saline injection, there is no shunt.',
  'No obvious wall motion abnormalities.',
  'Normal LV mass index and any other relative wall thickness.',
  'After administration of Definity contrast, the left ventricle is possibly dilated.',
  'Trace regurgitation.',
  'Biplane LVEF XX %.', // Dec 8: no valve named; a template placeholder
  // Dec 7: "not" beside a grade or anything but dilated/enlarged does not say what the finding is: unread
  'The left ventricle is not severely dilated.',
  'The left ventricle is not mildly dilated.',
  'Mildly non-dilated left ventricle.',
  'LV systolic function is not reduced.',
  'There is not severe aortic stenosis.',
  'The mitral valve is not stenotic.',
  'Not dilated.',
  'The mitral annulus is not dilated.',
  'The left ventricle is not normal.',
  'The left ventricle is not small.',
  'No longer dilated left ventricle.',
  'Grade I (moderate) diastolic dysfunction.',
  'Moderate (grade I) diastolic dysfunction.', // Dec 7: a bracket that disagrees stays unread
  'Good mitral valve.',
  'No good.',
  'Mild good.',
  'Rhythm: Sinus of Valsalva is dilated.',
  'Mitral valve prolapse cannot be excluded.',
  'Vegetations are suspected on this prosthetic mitral valve.',
  'The left ventricular mass is borderline.',
  'The right atrial pressure is borderline.',
  'A transesophageal echocardiogram is recommended.',
  'Left ventricle is normal, right is dilated.',
  'The right atrium and left are dilated.',
  'Both are dilated.',
  'This is mildly dilated.',
  'No atrial fibrillation.',
  'History of atrial fibrillation.',
  'Paroxysmal atrial fibrillation.',
  'Known atrial fibrillation.',
  'Prior atrial fibrillation, now in sinus rhythm.',
  'Mild atrial fibrillation.',
  'Atrial fibrillation with rapid ventricular response.',
  'Possible atrial fibrillation.',
  'Atrial flutter.',
  'Normal atrial fibrillation.',
  'Possible mild mitral regurgitation.',
  'Mild MR, cannot exclude moderate.',
  'History of mitral regurgitation.',
  'Probable bicuspid aortic valve.',
  'Mild to moderate MR, possibly moderate.',
  'Cannot rule out a small pericardial effusion.',
  'Mitral regurgitation may be underestimated.',
  'Suspected LV thrombus.',
  'Mild regurgitation.',
  'Mitral regurgitation.',
  'Mild prosthetic mitral regurgitation.',
  'Mild MR previously, now moderate.',
  'Mild mitral regurgitation if any.',
  'Trace aortic stenosis.',
  'Mild MR mild.',
  'Normal mitral regurgitation.',
  'Mild LV size.',
  'At least moderate aortic stenosis.',
  'Mild-moderate MR on the prior study.',
  'Consider mild aortic stenosis.',
  'Mild MR, thrombus.',
  // Dec 2 batch: a prosthesis with a lesion, half an IVC statement, a negated or hedged new word
  'Mitral valve is mechanical with mild regurgitation.',
  'Bioprosthetic aortic valve with no stenosis.',
  'Bioprosthetic aortic valve and mild mitral regurgitation.',
  'IVC is dilated.',
  'Bioprosthetic MVR with mild paravalvular leak.',
  'Status post AVR.',
  'Previous MVR.',
  'Pericardial effusion with haemodynamic compromise.',
  'Cannot exclude tamponade.',
  'IVC not dilated, not collapsing, suspected high RAP.',
  'Poor inspiratory collapse of the IVC.',
  'Possible mitral valve prolapse.',
  'No prosthesis.',
  'Mechanical.',
  'Poor LV systolic function.',
  'Possible bioprosthetic aortic valve.',
  // Dec 2, second batch
  'Torrential mitral regurgitation.',
  'Massive pericardial effusion.',
  'Abnormal LV systolic function.',
  'The left ventricle is abnormal.',
  'Abnormal mitral regurgitation.',
  'The aortic valve is abnormal.',
  'The interatrial septum is aneurysmal.',
  'Sclerotic aortic valve without stenosis.',
  'LVEF is now mildly reduced.',
  'Medium mitral regurgitation.',
  'Ectatic mitral valve.',
  'RWMA.',
  // Dec 2, third batch
  'LVEF less than 30%.',
  'RVSP greater than 40 mmHg.',
  'No significant LVH.',
  'No significant change.',
  'Tricuspid valve is tricuspid.',
  'Mitral valve is tricuspid.',
  'Grade 2 LV function.',
  'Mild to moderate diastolic dysfunction.',
  'Mild pericardial effusion (greater than 20 mm) with tamponade.',
  'Mild MR, mitral annular calcification.',
  'Massive mitral regurgitation.',
  'Critical mitral regurgitation.',
  'Not well visualized.',
  'Tiny mitral regurgitation.',
  'Mild normal echocardiogram.',
  'No normal study.',
  'It is well seated and is functioning normally.',
  'Normally functioning tricuspid valve post repair.',
  'Mild/moderate mitral regurgitation.',
  'LV size.',
  'Ejection fraction.',
  'RVSP.',
  'LV size and function.',
  'Ejection fraction(%).',
  'Wall thickness.',
  'Pericardial effusion.',
  'Diastolic function.'
];
for (const t of NOT) {
  const o = R.read(t);
  check(
    o.rest.length === 1 && !o.reply.statements.length && !o.none.length,
    `"${t}" must not be read, got ${o.reply.statements.map(key).join(' | ') || 'no finding'}`
  );
}
// every guard word blocks a sentence that would otherwise be read
const GUARD = require(path.join(ROOT, 'calc/reader2/guard.js'));
let blocked = 0;
// Atul, Dec 3 (St. Joseph's templates, answer 7): "suggests" / "suggestive of" are read as stated; every other hedge still blocks
const STATED = new Set(['suggest', 'suggestive of', 'appear']); // Atul, Dec 10: "appear" is read like "appears" (verb agreement)
for (const [w] of GUARD) {
  if (STATED.has(w)) {
    blocked++;
    continue;
  }
  const t = `Mild mitral regurgitation, ${w} moderate aortic stenosis.`;
  const o = R.read(t);
  if (!o.reply.statements.length) blocked++;
  else check(false, `guard word "${w}" did not block: ${o.reply.statements.map(key).join(' | ')}`);
}
// Dec 10: two other findings in one sentence are one statement quoting both parts, so no part looks unread
{
  const o = R.read('Mild basal sigmoid septum with no LVOT obstruction.');
  check(
    o.reply.statements.length === 1 && o.reply.statements[0].q === 'Mild basal sigmoid septum with no LVOT obstruction',
    'sigmoid septum + no LVOT obstruction should be one quote: ' + JSON.stringify(o.reply.statements)
  );
}
// Dec 10, later: a dropped bracketed value is inside the quote, so the page doesn't show it as unread
for (const [t, q] of [
  ['Moderately dilated left atrium [45mL/m²].', 'Moderately dilated left atrium [45mL/m²]'],
  ['Mild aortic regurgitation [500ms]', 'Mild aortic regurgitation [500ms]']
]) {
  const o = R.read(t);
  check(o.reply.statements.length === 1 && o.reply.statements[0].q === q, `quote of "${t}": ` + JSON.stringify(o.reply.statements));
}
// Dec 10, later: measurement-only sentences (peak/mean gradient pairs, a method in brackets) are "no finding"
for (const t of [
  'AV peak/mean gradient measures 20/11mmHg.',
  'MV peak/mean gradient measures 8/3 mmHg',
  'AVA(VTI)=1.5cm².',
  'MVA (PHT) 1.8 cm2.',
  'The peak/mean gradient is 25/13 mmHg.',
  'AVA (Vmax) 1.4 cm2.'
]) {
  const o = R.read(t);
  check(o.none.length === 1 && !o.reply.statements.length, `"${t}" should be "no finding"`);
}
{
  const o = R.read('Moderate aortic stenosis, peak/mean gradient of 45/28 mmHg.');
  check(
    o.reply.statements.length === 1 && o.reply.statements[0].v === 'moderate',
    'AS grade with a peak/mean pair: ' + JSON.stringify(o.reply.statements)
  );
}

// 5) Dec 24: a finding never takes the grade of the one beside it, and nothing is lost on the way. "" = left unread
const said = t => {
  const o = R.read(t);
  return o.rest.length ? '' : o.reply.statements.map(key).join(' | ');
};
for (const [t, want] of [
  // the next finding's grade ("AR none"): V2 reads the first as normal LV function, the second as moderate LVH
  ['Global hypokinesis, AR none.', 'lv_fn:reduced | valve:aortic:regurgitation:none'],
  ['LVH, MR moderate.', 'lv_wall:lvh | valve:mitral:regurgitation:moderate'],
  ['Pulmonary hypertension, AR none.', 'rvsp:elevated | valve:aortic:regurgitation:none'],
  ['Diastolic dysfunction and MR severe.', 'lv_dd:abnormal | valve:mitral:regurgitation:severe'],
  ['LVH and diastolic dysfunction are mild.', ''],
  ['MR, AS severe.', ''],
  ['MR and TR are mild.', 'valve:mitral:regurgitation:mild | valve:tricuspid:regurgitation:mild'],
  ['LV size and systolic function are normal.', 'lv_size:normal | lv_fn:normal'],
  // the grade of the finding before
  ['Mildly dilated aortic root, LV size and systolic function are normal.', 'aorta:root:mild | lv_size:normal | lv_fn:normal'],
  ['Mildly dilated LA, LV size and function normal.', 'la_size:mild | lv_size:normal | lv_fn:normal'],
  [
    'Severe aortic stenosis, MR and TR are mild.',
    'valve:aortic:stenosis:severe | valve:mitral:regurgitation:mild | valve:tricuspid:regurgitation:mild'
  ],
  ['Severe AS, MR.', ''],
  ['Mild AR RV dysfunction.', ''],
  ['Mild MR, TR and AR.', 'valve:mitral:regurgitation:mild | valve:tricuspid:regurgitation:mild | valve:aortic:regurgitation:mild'],
  // "no" goes through a list of what is absent, not into the finding after it
  ['No regional wall motion abnormality, global hypokinesis.', ''],
  ['No LVH global hypokinesis.', ''],
  ['No ASD or PFO, and global hypokinesis.', ''],
  ['No LVH, diastolic dysfunction or pericardial effusion.', 'lv_wall:normal | lv_dd:normal | peri_eff:none'],
  ['No clot, vegetation and pericardial effusion.', 'other:stated | peri_eff:none'],
  ['No thrombus, small pericardial effusion.', 'other:stated | peri_eff:small'],
  // a number with the word beside it, and an EF after the right ventricle
  ['Normal RV size LVEF 30%.', ''],
  ['LV normal in size LVEF 30%.', ''],
  ['Normal ascending aorta RVSP 55 mmHg.', ''],
  ['LVEF is mildly reduced at 45%.', 'lv_fn:mild:45'],
  ['RV dilated, EF preserved.', ''],
  ['RV dilated, LVEF preserved.', 'rv_size:dilated | lv_fn:normal'],
  ['Biatrial enlargement aortic root 42 mm.', ''],
  // a study limitation in the same sentence never hides the finding
  ['The LV is mildly dilated on limited views.', ''],
  ['LV mildly dilated, poor windows.', 'lv_size:mild | limitation:stated'],
  ['Moderate aortic stenosis, suboptimal image quality.', 'valve:aortic:stenosis:moderate | limitation:stated'],
  ['Severely limited views.', 'limitation:stated']
])
  check(said(t) === want, `${JSON.stringify(t)} should be ${want || 'left unread'}, not ${said(t) || 'left unread'}`);

// 6) Dec 24: what the page adds as "Read in part" (Atul, Dec 12: a finding first, and the sentence goes on to describe more)
const part = t => {
  const [sec, text] = t.includes(' // ') ? t.split(' // ') : ['', t];
  const o = R.read((sec ? sec + ':\n' : '') + text);
  if (!o.rest.length) return 'read whole';
  const g = R.suggest(text, sec);
  return g ? g.statements.map(key).join(' | ') : '';
};
for (const [t, want] of [
  ['There is concentric left ventricular hypertrophy in keeping with hypertensive heart disease.', 'lv_wall:lvh'],
  ['Severely reduced LV systolic function due to tachycardiomyopathy.', 'lv_fn:severe'],
  ['Moderate mitral regurgitation with a jet hugging the lateral wall.', 'valve:mitral:regurgitation:moderate'],
  ['Severe aortic stenosis with rock-hard cusps.', 'valve:aortic:stenosis:severe'],
  ['Normal LA size, huge RA.', 'la_size:normal'], // V2: both atria normal
  // a word of strength is no grade, and after a "no" it may still be mild
  ['LA is markedly dilated.', 'la_size:dilated'],
  ['Significant LA enlargement, no MR.', 'la_size:dilated | valve:mitral:regurgitation:none'],
  ['Severe AS with significantly reduced LV function.', 'valve:aortic:stenosis:severe | lv_fn:reduced'],
  ['LV function not significantly impaired.', ''], // V2: reduced
  ['Not clearly severe AS.', ''], // V2: severe
  ['No markedly dilated chambers.', ''],
  ['Previously markedly dilated LA.', ''],
  ['Dilated right atrial size [45m/m²].', 'ra_size:dilated'],
  ['The right ventricle appears mildly enlarged on subcostal views.', 'rv_size:mild'],
  // hedged, past, someone else's, a limit, under stress, taken back
  ['The left ventricle may be mildly dilated.', ''],
  ['Low echocardiographic probability of pulmonary hypertension.', ''],
  ['?LV apical clot', ''],
  ['Suggest repeat echocardiogram in 12 months to follow the moderate aortic stenosis.', ''],
  ['LVEF was 35% in the last echo done elsewhere.', ''],
  ['Previous examination // Severely reduced LV function due to tachycardiomyopathy.', ''],
  ['Reference ranges // Mildly dilated LV, bulky.', ''],
  ['At least moderate tricuspid regurgitation.', ''],
  ['The LV has gone from mildly to severely dilated since the last study.', ''],
  ['At peak dobutamine dose the anterior wall becomes akinetic.', ''],
  ['Moderate mitral regurgitation abolished by the ring.', ''],
  ['Moderate tricuspid regurgitation, overestimated by the aliasing velocity.', ''],
  ['Severe aortic stenosis is refuted by the CT calcium score.', ''],
  // an exception to something normal or absent
  ['Normal LV systolic function with a lazy septum.', ''],
  ['No pericardial effusion, thin rim.', ''],
  ['No aortic stenosis murmur heard.', ''],
  // a second grade in the part passed over, or a part about another structure before the next finding
  ['Moderate mitral regurgitation, severe in the parasternal view.', ''],
  ['Prosthetic mitral valve with moderate transvalvular regurgitation and a mean gradient of 9 mmHg.', ''],
  ['LV severely impaired with a bulky RV, mildly dilated.', ''],
  // a lesion that takes its valve from the heading may be a prosthesis's
  ['Mitral valve // Moderate regurgitation with a jet hugging the wall.', '']
])
  check(part(t) === want, `read in part: ${JSON.stringify(t)} should be ${want || 'nothing'}, not ${part(t) || 'nothing'}`);

// ---------- wordings that wait for Atul's yes (ASKED in lexicon.js): left unread until he gives it, read after ----------
for (const [no, text, want] of [
  [1, 'Good LV systolic function.', 'lv_fn:normal'],
  [1, 'RV function is satisfactory.', 'rv_fn:normal'],
  [1, 'LV systolic function is well maintained.', 'lv_fn:normal'],
  [22, 'Mitral valve: thickened leaflets. Mild regurgitation.', 'mitral:structure:abnormal | mitral:regurgitation:mild'],
  [22, 'Mitral Valve\nMild regurgitation.', 'mitral:regurgitation:mild'],
  [22, 'LV: Normal size. Normal function.', 'lv_size:normal | lv_fn:normal'],
  [24, 'Rhythm: AF.', 'rhythm:af'],
  [24, 'AF throughout the study.', 'rhythm:af'],
  [24, 'Measurements averaged over 5 beats in AF.', 'rhythm:af'],
  [32, 'IVC is normal in size.', '']
]) {
  const r = R.read(text),
    got = r.reply.statements.map(s => [s.valve || s.d, s.lesion, s.v].filter(Boolean).join(':')).join(' | '),
    whole = got === want && !r.rest.length;
  check(
    whole === LEX.ASKED[no],
    `wording ${no} is ${LEX.ASKED[no] ? 'on' : 'off'}, but ${JSON.stringify(text)} gives ${got || 'nothing'}, ${r.rest.length} unread`
  );
}
for (const t of ['Rhythm: atrial fibrillation.', 'Atrial fibrillation throughout the study.'])
  check(R.read(t).reply.statements[0]?.v === 'af', `${t} is read whatever wording 24 is`);

console.log(
  `${n - fail} of ${n} checks passed; ${blocked} of ${GUARD.length} guard words block a readable sentence; lexicon: ${LEX.ENTRIES.length} entries, ${LEX.ENTRIES.reduce((a, e) => a + e.words.length, 0)} word forms`
);
if (fail) {
  console.log('READER V4 TESTS FAILED');
  process.exit(1);
} else console.log('READER V4 TESTS PASSED');
