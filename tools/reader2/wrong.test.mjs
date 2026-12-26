// Reader V2: what it once read wrongly (Dec 25, 2026). Run: node tools/reader2/wrong.test.mjs
// Each line of WRONG: the sentence => what V2 may say now   (was: what V2.0 said, where that was different).
//   "part"   = words were passed over: used on the page, and marked "Read in part"
//   "unread" = nothing is read, and the page lists the sentence
// When a value, a "no" or a structure could belong to either of two findings the sentence stays unread: a wrong value can colour a row green.
// A label before the first colon ("Mitral valve:") stands on a line of its own, as a heading. Every sentence is made up.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const R = require(path.join(ROOT, 'calc/reader2/reader.js')),
  M = require(path.join(ROOT, 'calc/matching.js')),
  RT = require(path.join(ROOT, 'calc/reporttext.js'));

const WRONG = `
# A. A value taken from the finding beside it
Global hypokinesis, AR none. => lv_fn:reduced | aortic:regurgitation:none   (was: lv_fn:normal | aortic:regurgitation:none)
Global hypokinesis, LV size normal. => unread
Moderate MR and pulmonary hypertension. => mitral:regurgitation:moderate | rvsp:elevated   (was: mitral:regurgitation:moderate | rvsp:moderate)
Mild TR and pulmonary hypertension. => tricuspid:regurgitation:mild | rvsp:elevated   (was: tricuspid:regurgitation:mild | rvsp:mild)
Moderate MR with LA enlargement. => mitral:regurgitation:moderate | la_size:dilated   (was: mitral:regurgitation:moderate | la_size:moderate)
Severe TR with RV dilatation. => tricuspid:regurgitation:severe | rv_size:dilated   (was: tricuspid:regurgitation:severe | rv_size:severe)
Mild LVH or LA enlargement. => unread   (was: lv_wall:lvh_mild | la_size:mild)
Mild LVH and diastolic dysfunction. => lv_wall:lvh_mild | lv_dd:abnormal   (was: lv_wall:lvh_mild | lv_dd:grade1)
Mild MR with aortic sclerosis. => mitral:regurgitation:mild | aortic:sclerosis:present
Severe AS, MR. => unread   (was: aortic:stenosis:severe | mitral:regurgitation:severe)
MR, AS severe. => unread   (was: mitral:regurgitation:severe | aortic:stenosis:severe)
LVH, MR moderate. => lv_wall:lvh | mitral:regurgitation:moderate   (was: lv_wall:lvh_moderate | mitral:regurgitation:moderate)
Diastolic dysfunction, LA severely dilated. => lv_dd:abnormal | la_size:severe
Mildly dilated LA and RA, normal LV size. => la_size:mild | ra_size:mild | lv_size:normal   (was: la_size:mild | ra_size:normal | lv_size:normal)
Mildly dilated LA and RA, dilated LV. => la_size:mild | ra_size:mild | lv_size:dilated   (was: la_size:mild | ra_size:dilated | lv_size:dilated)
Reduced LV function and global hypokinesis, RV normal. => unread
Trace MR and pulmonary hypertension is moderate. => mitral:regurgitation:trace | rvsp:moderate
MR nil, TR mild. => unread   (was: part mitral:regurgitation:mild | part tricuspid:regurgitation:mild)
MR 0, TR mild. => unread   (was: part mitral:regurgitation:mild | part tricuspid:regurgitation:mild)
MR (-) and TR trace. => unread   (was: part mitral:regurgitation:trace | part tricuspid:regurgitation:trace)
MR +, TR moderate. => unread   (was: part mitral:regurgitation:moderate | part tricuspid:regurgitation:moderate)
Mitral regurgitation ..... mild Mitral stenosis ..... none. => unread   (was: mitral:stenosis:mild | unread)
Left atrium ..... mildly dilated Right atrium ..... normal. => unread   (was: ra_size:mild | unread)
L atrium and RA dilated to moderate and lesser degree respectively. => unread   (was: part la_size:moderate | part ra_size:moderate)
# B. A "no" that reaches too far, or not far enough
No MR or dilated left atrium. => unread   (was: mitral:regurgitation:none | la_size:dilated)
No AS or severe AR. => unread   (was: aortic:stenosis:none | aortic:regurgitation:severe)
No LVH or dilated LV. => unread   (was: lv_wall:normal | lv_size:dilated)
No pericardial effusion or reduced LV function. => unread   (was: peri_eff:none | lv_fn:reduced)
No LVH but LA enlargement. => unread   (was: lv_wall:normal | la_size:normal)
No LVH with global hypokinesis. => unread   (was: lv_wall:normal | lv_fn:normal)
No RWMA and global hypokinesis. => unread
No LVH and diastolic dysfunction. => unread   (was: lv_wall:normal | lv_dd:normal)
No significant valve disease or pulmonary hypertension. => unread   (was: valves_all:no_significant | rvsp:elevated)
No LVH or grade 2 diastolic dysfunction. => unread   (was: lv_wall:normal | lv_dd:grade2)
No loculated pericardial effusion. => unread   (was: part peri_eff:none)
No AS or AR, MR and TR mild. => aortic:stenosis:none | aortic:regurgitation:none | mitral:regurgitation:mild | tricuspid:regurgitation:mild   (was: aortic:stenosis:none | aortic:regurgitation:none | mitral:regurgitation:none | tricuspid:regurgitation:mild)
No AS and AR, MR and TR mild. => unread   (was: aortic:stenosis:none | aortic:regurgitation:none | mitral:regurgitation:none | tricuspid:regurgitation:mild)
No LVH, dilated LA or scar. => unread   (was: part lv_wall:normal | part la_size:dilated)
# C. A "no" that belongs to another word
Concentric LVH without outflow obstruction. => unread   (was: part lv_wall:normal)
Global hypokinesis without scar. => unread   (was: part lv_fn:normal)
Pulmonary hypertension without strain. => unread   (was: part rvsp:normal)
Aortic stenosis without gradient. => unread   (was: part aortic:stenosis:none)
Diastolic dysfunction with no congestion. => unread
LV dysfunction / no RWMA. => unread   (was: part lv_fn:normal)
Mitral valve prolapse without flail leaflet. => unread   (was: nothing said)
# D. The wrong structure
RV global hypokinesis. => unread   (was: lv_fn:reduced)
RV mildly dilated. Global hypokinesis. => rv_size:mild | unread   (was: rv_size:mild | lv_fn:reduced)
RV enlargement. Moderate global hypokinesis. => unread   (was: lv_fn:moderate | unread)
Normal LV and RV systolic function. => lv_fn:normal | rv_fn:normal   (was: lv_size:normal | rv_fn:normal)
The LV is not dilated but the LA is. => unread   (was: lv_size:normal | la_size:normal)
RV dysfunction, LV normal. => part lv_size:normal   (was: part rv_size:normal | part lv_size:normal)
RV dilated, EF preserved. => unread   (was: rv_size:dilated | rv_fn:normal)
Mitral valve: No AS, mild regurgitation. => unread   (was: aortic:stenosis:none | aortic:regurgitation:mild)
Severe AS, mild MR, calcified leaflets. => unread   (was: aortic:stenosis:severe | mitral:regurgitation:mild | mitral:structure:abnormal)
Left ventricle: The RV is severely dilated. Function is reduced. => rv_size:severe | unread   (was: rv_size:severe | lv_fn:reduced)
Moderate TR and prolapse of A2. => unread   (was: part tricuspid:regurgitation:moderate | part tricuspid:structure:abnormal)
Aortic valve: Bioprosthetic valve. Mild regurgitation. => aortic:prosthesis:present | unread   (was: aortic:prosthesis:present | aortic:regurgitation:mild)
Mild MR and TR / aortic stenosis. => unread   (was: part mitral:regurgitation:mild | part tricuspid:regurgitation:mild | part aortic:stenosis:mild)
Mild MR and TR although AS severe. => part mitral:regurgitation:mild | part tricuspid:regurgitation:mild | part aortic:stenosis:severe   (was: part mitral:regurgitation:mild | part tricuspid:regurgitation:severe | part aortic:stenosis:severe)
# E. A number passed over
Normal LV size, EF ~35%. => part lv_size:normal   (was: part lv_size:normal | part lv_fn:normal)
Normal wall motion plus LVEF 30%. => unread   (was: part rwma:none | part lv_fn:normal)
RVSP 45 mmHg / normal valves. => part rvsp:number:45   (was: part rvsp:normal:45)
Aortic root 42 mm, LA moderately dilated. => part la_size:moderate   (was: part aorta:root:moderate | part la_size:moderate)
Biatrial enlargement aortic root 42 mm. => unread
Normal RV size RVSP 55 mmHg. => unread   (was: rv_size:normal | rvsp:normal:55)
# F. Changes over time, normal ranges, earlier studies and other tests
LVEF decreased by 10%. => unread   (was: part lv_fn:reduced)
LVEF has improved from 30%. => unread
The LV has enlarged. => unread   (was: part lv_size:dilated)
LVEF 44% (normal range 52-72%). => unread   (was: part lv_fn:normal)
LVEF 35% (normal 52-72%). => unread   (was: part lv_fn:normal)
LV 6.4 cm (normal 4.2-5.8), mildly reduced LV function. => unread   (was: part lv_size:normal | part lv_fn:mild)
Normal LVEF is 55%. => unread   (was: part lv_fn:normal)
Previous study: LVEF 25%, severe MR. => unread   (was: lv_fn:number:25 | mitral:regurgitation:severe)
MR is down from moderate. => unread   (was: part mitral:regurgitation:moderate)
LV function used to be normal. => unread   (was: part lv_fn:normal)
Moderate MR in 2019. => unread   (was: part mitral:regurgitation:moderate)
Severe AS (2021). => unread   (was: aortic:stenosis:severe)
LVEF 35% (2022). => unread   (was: lv_fn:number:35)
Severe AS, TAVR 2021. => unread   (was: part aortic:stenosis:severe)
LVH on ECG. => unread   (was: part lv_wall:lvh)
Paroxysmal atrial fibrillation. => unread   (was: part rhythm:af)
Chest x-ray shows an enlarged LV. => unread   (was: part lv_size:dilated)
Severe AS per patient. => unread   (was: part aortic:stenosis:severe)
# G. Words of doubt, and words that turn the finding round
The left ventricle may be mildly dilated. => unread   (was: part lv_size:mild)
At least moderate tricuspid regurgitation. => unread   (was: part tricuspid:regurgitation:moderate)
MR is at worst moderate. => unread   (was: part mitral:regurgitation:moderate)
Loss of normal LV function. => unread   (was: part lv_fn:normal)
LV function is far from normal. => unread   (was: part lv_fn:normal)
Low to normal LVEF. => unread   (was: part lv_fn:normal)
Hardly dilated LV. => unread   (was: part lv_size:dilated)
Mild sub-aortic stenosis. => unread   (was: part aortic:stenosis:mild)
Mild paravalvular regurgitation. => unread
LV function: normal? => unread   (was: part lv_fn:normal)
Severe LV dilatation would need referral. => unread   (was: part lv_size:severe)
At peak dobutamine dose the anterior wall becomes akinetic. => unread   (was: part rwma:present)
Admitted with syncope, severe pulmonary hypertension. => unread   (was: part rvsp:severe)
LV function normal-ish. => unread   (was: part lv_fn:normal)
# H. A grade passed over
Mild-mod MR. => unread   (was: part mitral:regurgitation:mild)
LV is mod dilated. => unread   (was: part lv_size:dilated)
LVH, mod-sev. => unread   (was: part lv_wall:lvh)
Mild to moderat MR. => unread   (was: part mitral:regurgitation:mild)
Tr TR. => unread   (was: not listed)
Mild+ MR. => unread   (was: part mitral:regurgitation:mild)
Modrate global hypokinesis. => unread   (was: part lv_fn:reduced)
Grade 1 diastolic dysfunction, moderate global hypokinesis. => lv_dd:grade1 | lv_fn:moderate
>mild MR. => unread   (was: mitral:regurgitation:mild)
≥ moderate MR. => unread   (was: part mitral:regurgitation:moderate)
MR mild/mod. => unread   (was: part mitral:regurgitation:mild)
Grade 2 diastolic dysfunction with E/e' 16. => part lv_dd:grade2   (was: part lv_dd:abnormal)
Grade 1 diastolic dysfunction and global hypokinesis. => part lv_dd:grade1 | part lv_fn:reduced   (was: part lv_dd:abnormal | part lv_fn:reduced)
Grade 1 to 2 diastolic dysfunction, E/e' 12. => unread   (was: part lv_dd:abnormal)
# I. A "no" with a typing error
Mo LVH. => unread   (was: part lv_wall:lvh)
Nno pericardial effusion. => unread
There are bo regional wall motion abnormalities. => unread   (was: part rwma:present)
LVEF normal withuot pericardial effusion. => unread
# J. The passed-over word is what the sentence is about
Normal LV strain. => unread   (was: part lv_size:normal)
LV systolic parameters are normal. => unread   (was: part lv_size:normal)
LV systolic normal. => unread   (was: part lv_size:normal)
LV compliance normal. => unread   (was: part lv_size:normal)
Normal RV pressure. => unread   (was: part rv_size:normal)
LA appendage dilated. => unread   (was: part la_size:dilated)
LA pressure normal. => unread   (was: part la_size:normal)
Aortic valve gradient normal. => unread   (was: part aortic:structure:normal)
Pulmonary vein stenosis. => unread
Mitral annular dilatation. => unread
Coronary sinus 14 mm, mildly dilated. => unread
LV function is reduced, coronary sinus is dilated. => unread   (was: part lv_fn:reduced | part lv_size:dilated)
Normal LA size, huge RA. => part la_size:normal   (was: part la_size:normal | part ra_size:normal)
The LV walls are normal. => unread   (was: lv_size:normal)
The LV apex is mildly dilated. => unread   (was: lv_size:mild)
Descending aorta mildly dilated. => unread   (was: part aorta:aorta:mild)
Mitral annulus calcified. => unread   (was: part mitral:structure:abnormal)
# K. Two readings that disagree
LV size is normal or mildly dilated. => unread   (was: lv_size:normal | lv_size:mild)
Normal LV size, mildly dilated LV. => unread   (was: lv_size:normal | lv_size:mild)
Mild MR, severe MR. => unread   (was: mitral:regurgitation:mild | mitral:regurgitation:severe)
# L. "as" read as aortic stenosis
MR jet is central and is graded as moderate. => unread   (was: part mitral:regurgitation:moderate | part aortic:stenosis:moderate)
TR graded as mild. => unread   (was: part tricuspid:regurgitation:mild | part aortic:stenosis:mild)
LV function reported as normal, MR as mild. => unread
# M. Short lines that were neither read nor listed as unread
No MR. => mitral:regurgitation:none   (was: not listed)
AF. => unread   (was: not listed)
EF 55%. => lv_fn:number:55   (was: not listed)
MR ++. => unread   (was: not listed)
# N. Milliseconds ("ms") read as mitral stenosis
Mild LVH, QRS 150 ms. => part lv_wall:lvh_mild   (was: part lv_wall:lvh_mild | part mitral:stenosis:mild)
Severe AS, ejection time 340 ms. => part aortic:stenosis:severe   (was: part aortic:stenosis:severe | part mitral:stenosis:severe)
Severe AS with ET 340 ms. => part aortic:stenosis:severe   (was: part aortic:stenosis:severe | part mitral:stenosis:severe)
Dilated LV with QRS 160 ms. => part lv_size:dilated   (was: unread)
Grade 1 diastolic dysfunction, E/A 0.7, DT 240 ms. => part lv_dd:grade1   (was: unread)
# O. The reason for the study, or another test, on the same line
Reason for study: Severe AS. => unread   (was: part aortic:stenosis:severe)
Reason for study - Severe AS. => unread   (was: part aortic:stenosis:severe)
Indications: Atrial fibrillation. => unread   (was: part rhythm:af)
Indications for study: Severe AS, mild MR. => unread   (was: part aortic:stenosis:severe | part mitral:regurgitation:mild)
Clinical information: Severe AS. => unread   (was: part aortic:stenosis:severe)
Referral diagnosis: Severe AS. => unread   (was: part aortic:stenosis:severe)
Study performed for severe AS. => unread   (was: part aortic:stenosis:severe)
Murmur, severe AS. => unread   (was: part aortic:stenosis:severe)
Cath: severe AS. => unread   (was: part aortic:stenosis:severe)
MRI: LV mildly dilated. => unread   (was: part lv_size:mild)
Stress: severe MR. => unread   (was: part mitral:regurgitation:severe)
`;
// Right readings that a stricter reader could lose: they stay
const RIGHT = `
LA moderately dilated and RVSP 45 mmHg. => la_size:moderate | rvsp:number:45
Mildly dilated LA and RA, RVSP 45 mmHg. => la_size:mild | ra_size:mild | rvsp:number:45
Normal LV and RV with RVSP 45 mmHg. => lv_size:normal | rv_size:normal | rvsp:number:45
Aortic root normal and elevated RVSP. => aorta:root:normal | rvsp:elevated
The LV is mildly dilated and elevated filling pressures. => lv_size:mild | lap:elevated
No significant valve disease but pulmonary hypertension. => valves_all:no_significant | rvsp:elevated
Mild MR and TR, AS severe. => mitral:regurgitation:mild | tricuspid:regurgitation:mild | aortic:stenosis:severe
RV function normal, global hypokinesis. => rv_fn:normal | lv_fn:reduced
No LVH, the study was technically difficult. => lv_wall:normal | limitation:stated
No pericardial effusion - mitral annular calcification. => peri_eff:none | other:stated
RV basal diameter normal. => rv_size:normal
LV basal diameters are normal. => part lv_size:normal
However, moderate MR. => part mitral:regurgitation:moderate
Normal LV size, however mild MR. => part lv_size:normal | part mitral:regurgitation:mild
On colour flow imaging, moderate MR. => part mitral:regurgitation:moderate
On visual assessment, LV systolic function is mildly reduced. => part lv_fn:mild
In the apical four chamber view, the LV is mildly dilated. => unread
Moderate MR in the parasternal short axis view. => part mitral:regurgitation:moderate
Severe aortic stenosis as described. => part aortic:stenosis:severe
LV systolic function looks normal. => part lv_fn:normal
Study shows normal LV size. => part lv_size:normal
Definite moderate MR. => part mitral:regurgitation:moderate
Moderate functional MR. => part mitral:regurgitation:moderate
Severe low-flow, low-gradient aortic stenosis. => unread
Moderate valvular aortic stenosis. => aortic:stenosis:moderate
Mitral valve with rheumatic aspect and moderate stenosis, valve area 1.2 cm2. => part mitral:structure:abnormal | part mitral:stenosis:moderate
AV: tricuspid, severely calcified with restricted opening, severe AS (Vmax 4.6 m/s, AVA 0.68 cm2). => part aortic:structure:abnormal | part aortic:stenosis:severe
LV size and systolic function are normal although images were limited. => part lv_size:normal | part lv_fn:normal
Normal LV size and systolic function for age. => part lv_size:normal | part lv_fn:normal
Trace mitral regurgitation only. => part mitral:regurgitation:trace
RVSP 32 mmHg, assuming RA pressure of 5 mmHg. => part rvsp:number:32
RV longitudinal function is normal. => part rv_fn:normal
No significant regional wall motion abnormalities. => unread
No focal wall motion abnormality. => part rwma:none
Normal LA volume index. => part la_size:normal
Moderately dilated left atrium by volume index. => part la_size:moderate
The LV is mildly dilated, moderate MR and grade 1 diastolic dysfunction. => unread
Severely reduced LV systolic function with global hypokinesis. => unread
Trace MR/TR. => mitral:regurgitation:trace | tricuspid:regurgitation:trace
No AS or AR. => aortic:stenosis:none | aortic:regurgitation:none
No LVH, diastolic dysfunction or pericardial effusion. => lv_wall:normal | lv_dd:normal | peri_eff:none
Mild to moderate MR, mild TR and trace PR. => mitral:regurgitation:mild_moderate | tricuspid:regurgitation:mild | pulmonic:regurgitation:trace
The LV and RV are normal in size and function. => lv_size:normal | rv_size:normal | lv_fn:normal | rv_fn:normal
Mildly dilated aortic root and ascending aorta. => aorta:root:mild | aorta:ascending:mild
Aortic root and ascending aorta are normal, 36 and 38 mm respectively. => part aorta:root:normal | part aorta:ascending:normal
The aortic valve is calcified with resulting severe stenosis. => part aortic:structure:abnormal | part aortic:stenosis:severe
The mitral valve is thickened and there is some moderate regurgitation. => part mitral:structure:abnormal | part mitral:regurgitation:moderate
Mitral valve: Moderate pansystolic regurgitation. => part mitral:regurgitation:moderate
Aortic valve: No appreciable stenosis. => part aortic:stenosis:none
MR of moderate grade. => part mitral:regurgitation:moderate
The LV is hyperdynamic with an EF of 75 percent and severe hypertrophy. => part lv_fn:hyperdynamic | part lv_wall:lvh_severe
No LV dilatation, hypertrophy or RWMAs. => part lv_size:normal | part lv_wall:normal
No AS or AR or MS, MR trace, TR mild. => aortic:stenosis:none | aortic:regurgitation:none | mitral:stenosis:none | mitral:regurgitation:trace | tricuspid:regurgitation:mild
LVEDD 5.0 cm (normal 4.2-5.8), mildly reduced LV function. => lv_fn:mild
Mild MR... moderate TR. => mitral:regurgitation:mild | tricuspid:regurgitation:moderate
Mild MR (1+). => part mitral:regurgitation:mild
Moderate (2+) MR and mild (1+) TR. => part mitral:regurgitation:moderate | part tricuspid:regurgitation:mild
Mild to moderate (1-2+) MR. => part mitral:regurgitation:mild_moderate
Grade I diastolic dysfunction by ASE 2016 guidelines. => part lv_dd:grade1
Mechanical mitral valve implanted 2015 is well seated. => part mitral:prosthesis:present
> Mild MR. => mitral:regurgitation:mild
Severe MR with flail P2. => part mitral:regurgitation:severe | part mitral:structure:abnormal
Mild AS, severe MR with P2 prolapse. => part aortic:stenosis:mild | part mitral:regurgitation:severe | part mitral:structure:abnormal
Rheumatic mitral valve disease with moderate mitral stenosis. => part mitral:structure:abnormal | part mitral:stenosis:moderate
Moderate mitral stenosis, pressure half-time 160 ms. => mitral:stenosis:moderate
LA 4.2 x 5.1 cm, mildly dilated. => part la_size:mild
Ascending aorta 41 mm, which is mildly dilated. => part aorta:ascending:mild
The mid ascending aorta is mildly dilated. => aorta:ascending:mild
Atrial fibrillation on ECG. => part rhythm:af
Severe AS, averaged over 5 beats. => part aortic:stenosis:severe
Severe paradoxical low-flow aortic stenosis. => part aortic:stenosis:severe
Severe LV dysfunction with global hypokinesis. => lv_fn:severe
Mild AS/AR. => aortic:stenosis:mild | aortic:regurgitation:mild
Mild TR, TR Vmax 2.6 m/s. => part tricuspid:regurgitation:mild
1+ MR and no MR. => unread
Conclusion: Normal LV size and function. => part lv_size:normal | part lv_fn:normal
In summary, the LV is normal in size. => part lv_size:normal
Echo diagnosis: Severe AS, mild MR. => part aortic:stenosis:severe | part mitral:regurgitation:mild
Other findings: mild TR. => part tricuspid:regurgitation:mild
Color Doppler: mild MR. => part mitral:regurgitation:mild
Rhythm on ECG: atrial fibrillation. => part rhythm:af
Underlying rhythm: atrial fibrillation. => part rhythm:af
ECG tracing: atrial fibrillation. => part rhythm:af
Rhythm on the ECG monitor: atrial fibrillation. => part rhythm:af
Rhythm on Holter monitor: atrial fibrillation. => unread
Devices: LVAD in situ. => part other:stated
Surgery: mitral valve repair 2015. => part other:stated
Implants: mechanical mitral valve. => part mitral:prosthesis:present
Planned surgery: mitral valve replacement. => unread
Procedure: severe AS. => unread
`;

let n = 0,
  fail = 0;
const check = (ok, msg) => {
  n++;
  if (!ok) {
    fail++;
    console.log('FAIL ' + msg);
  }
};
const key = x =>
  [x.d === 'valve' ? '' : x.d, x.valve, x.lesion, x.level, x.lo ? `${x.lo}~${x.v}` : x.v, [].concat(x.n ?? []).join('-')]
    .filter(Boolean)
    .join(':'); // lo~v: a range for a chamber
// what the page shows for a text: the readings, those in part, and whether a sentence is left for the user
function page(line) {
  const o = R.read(line.replace(/^(Left ventricle|Mitral valve|Aortic valve|Previous study): /, '$1:\n')),
    out = o.reply.statements.map(key);
  let unread = false;
  for (const s of o.rest) {
    const part = s.elsewhere ? [] : M.suggest(s.text, s.section).statements.map(key);
    out.push(...part.map(x => 'part ' + x));
    if (!part.length) unread = true;
  }
  if (unread) out.push('unread');
  if (!out.length) out.push(o.done.length || o.none.length ? 'nothing said' : 'not listed');
  return out;
}
const lines = block =>
  block
    .split('\n')
    .filter(l => l.trim() && !l.startsWith('#'))
    .map(l => {
      const [text, now, was] = /^(.*?) => (.*?)(?: +\(was: (.*)\))?$/.exec(l).slice(1);
      return { text, now, was };
    });

const wrong = lines(WRONG),
  right = lines(RIGHT);
for (const x of [...wrong, ...right]) {
  const got = page(x.text).join(' | ');
  check(got === x.now, `"${x.text}"\n     expected ${x.now}\n     got      ${got}${got === x.was ? '   (as V2.0 did)' : ''}`);
}

// One word it does not know, put in anywhere: the reading may become less, never something else
const LESS = { lv_fn: 'reduced', rv_fn: 'reduced', lv_wall: 'lvh', rvsp: 'elevated', lv_dd: 'abnormal' };
const base = s => s.replace(/^part /, '');
const within = (s, all) => {
  const [d, v] = base(s).split(':');
  return (
    s === 'unread' ||
    all.some(
      t => base(t) === base(s) || (base(t).startsWith(d + ':') && v === (LESS[d] || 'dilated') && !/:(?:normal|none|number)/.test(t))
    )
  );
};
let tried = 0;
for (const x of right) {
  const words = x.text.replace(/\.$/, '').split(' '),
    all = x.now.split(' | ');
  if (all.includes('unread')) continue;
  for (let i = 0; i <= words.length; i++) {
    const text = [...words.slice(0, i), 'wibbled', ...words.slice(i)].join(' ') + '.',
      got = page(text);
    tried++;
    check(
      got.every(s => within(s, all)),
      `"${text}"\n     got ${got.join(' | ')}, not in ${x.now}`
    );
  }
}

// P. The same words earlier in the text. The page took the first place where a finding's words stand. In the reason for the study the finding
// was then left out, and the page did not list it; in an unread sentence it coloured words that had not been read. Now it stands on its own line
const PLACES = [
  ['[INDICATION]\nSevere AS.\n[FINDINGS]\nSevere AS.', '4 Severe AS'],
  ['[INDICATION]\nKnown severe AS.\n[FINDINGS]\nNormal LV size, severe AS.', '4 Normal LV size | 4 severe AS'],
  ['INDICATION:\nReduced LV systolic function.\nFINDINGS:\nReduced LV systolic function.', '4 Reduced LV systolic function'],
  ['[INDICATION]\nMild MR.\n[FINDINGS]\nMild MR.\n[CONCLUSION]\nMild MR.', '4 Mild MR | 6 Mild MR, conclusion'],
  ['Possible LVH.\nLVH, MR moderate.', '2 LVH | 2 MR moderate'],
  ['Possible mild MR.\nNormal LV size. Mild MR.', '2 Normal LV size | 2 Mild MR'],
  ['Mild MR. Mild MR.\nMild MR.', '1 Mild MR | 1 Mild MR | 2 Mild MR']
];
const stands = (text, list) =>
  RT.validate({ statements: list }, text)
    .statements.map(x => `${text.slice(0, x.start).split('\n').length} ${text.slice(x.start, x.end)}${x.conclusion ? ', conclusion' : ''}`)
    .join(' | ');
for (const [text, want] of PLACES) {
  const got = stands(text, R.read(text).reply.statements);
  check(got === want, `${JSON.stringify(text)}\n     expected ${want}\n     got      ${got}`);
}
const far = stands('LV size is normal.\nMild MR.', [
  { d: 'valve', valve: 'mitral', lesion: 'regurgitation', v: 'mild', q: 'Mild MR', at: 3 }
]);
check(far === '2 Mild MR', `a place that does not fit is not used: got ${far}`);

// Q. The reason for the study, or an earlier study, that goes on after its label: on the same line, or on the line below a title without a colon
const ELSEWHERE = [
  ['Reason for study: Dyspnea. Severe AS.\nMild MR.', '2 Mild MR'],
  ['Clinical history: Diabetes. Atrial fibrillation.\nThe LV is normal in size.', '2 The LV is normal in size'],
  ['Previous echo: LVEF 25%. Severe MR.\nNormal LV size.', '2 Normal LV size'],
  ['Reason for study\nSevere AS\nMild MR.', '3 Mild MR'],
  // ... and what stays read: a whole report on one line, the next label, and a sentence that only looks like a title
  ['Indication: Murmur. LV size is normal. LVEF 60%. Mild MR.', '1 LV size is normal | 1 LVEF 60% | 1 Mild MR'],
  ['Reason for study: Dyspnea. LV: Normal size. Mild LVH.\nMild MR.', '1 LV: Normal size | 1 Mild LVH | 2 Mild MR'],
  ['Clinical correlation is advised.\nMild MR.', '2 Mild MR']
];
for (const [text, want] of ELSEWHERE) {
  const got = stands(text, R.read(text).reply.statements);
  check(got === want, `${JSON.stringify(text)}\n     expected ${want}\n     got      ${got}`);
}

if (fail) {
  console.log(`${fail} of ${n} checks FAILED`);
  process.exit(1);
}
console.log(
  `READER V2 WRONG READINGS: ${wrong.length} sentences (V2.0 said something else for ${wrong.filter(x => x.was).length} of them), ${right.length} right readings kept, ${tried} with an unknown word put in, ${PLACES.length} texts with the same words twice, ${ELSEWHERE.length} with a label that goes on: ok`
);
