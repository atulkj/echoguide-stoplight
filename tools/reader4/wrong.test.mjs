// Reader V4: the sentences that V2 or V4 once read wrongly, and the right readings that must stay (Dec 26, 2026). Run: node tools/reader4/wrong.test.mjs
// V2.1's list with what V4 says, and V4's own at the end. Each line: the sentence => what V4 says.
//   "part"   = words were passed over: used on the page, and marked "Read in part"
//   "unread" = nothing is read, and the page lists the sentence
// When a value, a "no" or a structure could belong to either of two findings the sentence stays unread: a wrong value can colour a row green.
// A label before the first colon ("Mitral valve:") stands on a line of its own, as a heading. Every sentence is made up.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const R = require(path.join(ROOT, 'calc/reader4/reader.js')),
  M = require(path.join(ROOT, 'calc/matching.js')),
  RT = require(path.join(ROOT, 'calc/reporttext.js'));

const WRONG = `
# A. A value taken from the finding beside it
Global hypokinesis, AR none. => lv_fn:reduced | aortic:regurgitation:none
Global hypokinesis, LV size normal. => lv_fn:reduced | lv_size:normal
Moderate MR and pulmonary hypertension. => mitral:regurgitation:moderate | rvsp:elevated
Mild TR and pulmonary hypertension. => tricuspid:regurgitation:mild | rvsp:elevated
Moderate MR with LA enlargement. => mitral:regurgitation:moderate | la_size:dilated
Severe TR with RV dilatation. => tricuspid:regurgitation:severe | rv_size:dilated
Mild LVH or LA enlargement. => unread
Mild LVH and diastolic dysfunction. => lv_wall:lvh_mild | lv_dd:abnormal
Mild MR with aortic sclerosis. => mitral:regurgitation:mild | aortic:sclerosis:present
Severe AS, MR. => unread
MR, AS severe. => unread
LVH, MR moderate. => lv_wall:lvh | mitral:regurgitation:moderate
Diastolic dysfunction, LA severely dilated. => lv_dd:abnormal | la_size:severe
Mildly dilated LA and RA, normal LV size. => la_size:mild | ra_size:mild | lv_size:normal
Mildly dilated LA and RA, dilated LV. => la_size:mild | ra_size:mild | lv_size:dilated
Reduced LV function and global hypokinesis, RV normal. => lv_fn:reduced | rv_size:normal
Trace MR and pulmonary hypertension is moderate. => mitral:regurgitation:trace | rvsp:moderate
MR nil, TR mild. => mitral:regurgitation:none | tricuspid:regurgitation:mild
MR 0, TR mild. => unread
MR (-) and TR trace. => mitral:regurgitation:none | tricuspid:regurgitation:trace
MR +, TR moderate. => unread
Mitral regurgitation ..... mild Mitral stenosis ..... none. => unread
Left atrium ..... mildly dilated Right atrium ..... normal. => unread
L atrium and RA dilated to moderate and lesser degree respectively. => unread
# B. A "no" that reaches too far, or not far enough
No MR or dilated left atrium. => unread
No AS or severe AR. => unread
No LVH or dilated LV. => unread
No pericardial effusion or reduced LV function. => unread
No LVH but LA enlargement. => unread
No LVH with global hypokinesis. => unread
No RWMA and global hypokinesis. => unread
No LVH and diastolic dysfunction. => unread
No significant valve disease or pulmonary hypertension. => unread
No LVH or grade 2 diastolic dysfunction. => unread
No loculated pericardial effusion. => unread
No AS or AR, MR and TR mild. => aortic:stenosis:none | aortic:regurgitation:none | mitral:regurgitation:mild | tricuspid:regurgitation:mild
No AS and AR, MR and TR mild. => unread
No LVH, dilated LA or scar. => unread
# C. A "no" that belongs to another word
Concentric LVH without outflow obstruction. => unread
Global hypokinesis without scar. => unread
Pulmonary hypertension without strain. => unread
Aortic stenosis without gradient. => unread
Diastolic dysfunction with no congestion. => unread
LV dysfunction / no RWMA. => lv_fn:reduced | rwma:none
Mitral valve prolapse without flail leaflet. => unread
# D. The wrong structure
RV global hypokinesis. => unread
RV mildly dilated. Global hypokinesis. => rv_size:mild | unread
RV enlargement. Moderate global hypokinesis. => rv_size:dilated | unread
Normal LV and RV systolic function. => lv_fn:normal | rv_fn:normal
The LV is not dilated but the LA is. => unread
RV dysfunction, LV normal. => rv_fn:reduced | lv_size:normal
RV dilated, EF preserved. => unread
Mitral valve: No AS, mild regurgitation. => unread
Severe AS, mild MR, calcified leaflets. => unread
Left ventricle: The RV is severely dilated. Function is reduced. => rv_size:severe | unread
Moderate TR and prolapse of A2. => unread
Aortic valve: Bioprosthetic valve. Mild regurgitation. => aortic:prosthesis:present | unread
Mild MR and TR / aortic stenosis. => unread
Mild MR and TR although AS severe. => mitral:regurgitation:mild | tricuspid:regurgitation:mild | aortic:stenosis:severe
# E. A number passed over
Normal LV size, EF ~35%. => lv_size:normal | lv_fn:number:35
Normal wall motion plus LVEF 30%. => rwma:none | lv_fn:number:30
RVSP 45 mmHg / normal valves. => rvsp:number:45 | valves_all:normal
Aortic root 42 mm, LA moderately dilated. => la_size:moderate
Biatrial enlargement aortic root 42 mm. => unread
Normal RV size RVSP 55 mmHg. => unread
# F. Changes over time, normal ranges, earlier studies and other tests
LVEF decreased by 10%. => unread
LVEF has improved from 30%. => unread
The LV has enlarged. => unread
LVEF 44% (normal range 52-72%). => lv_fn:number:44
LVEF 35% (normal 52-72%). => lv_fn:number:35
LV 6.4 cm (normal 4.2-5.8), mildly reduced LV function. => lv_fn:mild
Normal LVEF is 55%. => unread
Previous study: LVEF 25%, severe MR. => unread
MR is down from moderate. => unread
LV function used to be normal. => unread
Moderate MR in 2019. => unread
Severe AS (2021). => unread
LVEF 35% (2022). => unread
Severe AS, TAVR 2021. => unread
LVH on ECG. => unread
Paroxysmal atrial fibrillation. => unread
Chest x-ray shows an enlarged LV. => unread
Severe AS per patient. => unread
# G. Words of doubt, and words that turn the finding round
The left ventricle may be mildly dilated. => unread
At least moderate tricuspid regurgitation. => unread
MR is at worst moderate. => unread
Loss of normal LV function. => unread
LV function is far from normal. => unread
Low to normal LVEF. => unread
Hardly dilated LV. => unread
Mild sub-aortic stenosis. => unread
Mild paravalvular regurgitation. => unread
LV function: normal? => unread
Severe LV dilatation would need referral. => unread
At peak dobutamine dose the anterior wall becomes akinetic. => unread
Admitted with syncope, severe pulmonary hypertension. => unread
LV function normal-ish. => unread
# H. A grade passed over
Mild-mod MR. => mitral:regurgitation:mild_moderate
LV is mod dilated. => lv_size:moderate
LVH, mod-sev. => lv_wall:lvh_severe
Mild to moderat MR. => unread
Tr TR. => tricuspid:regurgitation:trace
Mild+ MR. => unread
Modrate global hypokinesis. => unread
Grade 1 diastolic dysfunction, moderate global hypokinesis. => lv_dd:grade1 | lv_fn:moderate
>mild MR. => unread
≥ moderate MR. => unread
MR mild/mod. => mitral:regurgitation:mild_moderate
Grade 2 diastolic dysfunction with E/e' 16. => lv_dd:grade2
Grade 1 diastolic dysfunction and global hypokinesis. => lv_dd:grade1 | lv_fn:reduced
Grade 1 to 2 diastolic dysfunction, E/e' 12. => unread
# I. A "no" with a typing error
Mo LVH. => unread
Nno pericardial effusion. => unread
There are bo regional wall motion abnormalities. => unread
LVEF normal withuot pericardial effusion. => unread
# J. The passed-over word is what the sentence is about
Normal LV strain. => unread
LV systolic parameters are normal. => unread
LV systolic normal. => unread
LV compliance normal. => unread
Normal RV pressure. => unread
LA appendage dilated. => unread
LA pressure normal. => lap:normal
Aortic valve gradient normal. => unread
Pulmonary vein stenosis. => unread
Mitral annular dilatation. => other:stated
Coronary sinus 14 mm, mildly dilated. => unread
LV function is reduced, coronary sinus is dilated. => unread
Normal LA size, huge RA. => part la_size:normal
The LV walls are normal. => unread
The LV apex is mildly dilated. => unread
Descending aorta mildly dilated. => unread
Mitral annulus calcified. => other:stated
# K. Two readings that disagree
LV size is normal or mildly dilated. => unread
Normal LV size, mildly dilated LV. => unread
Mild MR, severe MR. => unread
# L. "as" read as aortic stenosis
MR jet is central and is graded as moderate. => mitral:regurgitation:moderate
TR graded as mild. => tricuspid:regurgitation:mild
LV function reported as normal, MR as mild. => unread
# M. Short lines that were neither read nor listed as unread
No MR. => mitral:regurgitation:none
AF. => unread
EF 55%. => lv_fn:number:55
MR ++. => unread
# N. Milliseconds ("ms") read as mitral stenosis
Mild LVH, QRS 150 ms. => part lv_wall:lvh_mild
Severe AS, ejection time 340 ms. => part aortic:stenosis:severe
Severe AS with ET 340 ms. => part aortic:stenosis:severe
Dilated LV with QRS 160 ms. => part lv_size:dilated
Grade 1 diastolic dysfunction, E/A 0.7, DT 240 ms. => lv_dd:grade1
# O. The reason for the study, or another test, on the same line
Reason for study: Severe AS. => unread
Reason for study - Severe AS. => unread
Indications: Atrial fibrillation. => unread
Indications for study: Severe AS, mild MR. => unread
Clinical information: Severe AS. => unread
Referral diagnosis: Severe AS. => unread
Study performed for severe AS. => unread
Murmur, severe AS. => unread
Cath: severe AS. => unread
MRI: LV mildly dilated. => unread
Stress: severe MR. => unread
# O. Added for V4 (Dec 26, 2026): what V4.0 read wrongly
On LVH. => unread
Up to moderate MR. => unread
>moderate MR. => unread
Severe AS in 2019, now moderate AS. => unread
ECG 2019: atrial fibrillation. => unread
Previous ECG: atrial fibrillation. => unread
Paroxysmal atrial fibrillation on ECG. => unread
No atrial fibrillation on ECG. => unread
Procedure: severe AS. => unread
Devices: moderate MR. => unread
No low-flow aortic stenosis. => unread
Moderate MR or severe TR. => unread
Normal LV size or mild LVH. => unread
The LV apex is moderately dilated. => unread
Mild AS and prolapse of P2. => unread
Aorta: root 3.3 cm, normal. => aorta:root:normal:3.3
# P. Replaced and repaired valves: V4 leaves these unread for now (Atul, Dec 25: "for now we just dont read prosthetic")
TAVI valve functioning well. => unread
TAVR valve is well seated. => unread
Aortic valve replacement, normal function. => unread
Mechanical AVR. => unread
Tissue MVR functioning normally. => unread
Mild paravalvular leak. => unread
No paravalvular leak. => unread
Bioprosthetic aortic valve with no paravalvular leak. => unread
Mitral valve repair with mild MR. => unread
# Q. The words V4.1 passes over again (Dec 26, 2026) do not turn a doubtful, past or excepted finding into a reading
Possible ischemic cardiomyopathy with LVEF 35%. => unread
Previous ischemic cardiomyopathy with LVEF 35%. => unread
Stage 1 diastolic dysfunction (2019). => unread
Severely reduced LV function, alcoholic cardiomyopathy (2019). => unread
No stage 1 diastolic dysfunction. => unread
Stage 1 diastolic dysfunction, previously stage 2. => unread
Normal LV function with regional variation. => unread
Normal LV size on limited views. => unread
No TR from pacer lead. => unread
The mitral inflow pattern suggests possible impaired relaxation. => unread
Mild AS, AS mean gradient 45 mmHg, severe. => unread
Moderate MR by EROA and severe by vena contracta. => unread
LA mildly enlarged by linear dimension and severely by volume. => unread
Moderate AS by velocity, severe by gradient. => unread
Ascending aorta normal in its proximal portion, dilated distally. => unread
LA diameter 42 mm, mildly dilated LV. => lv_size:mild
LA diameter 42 mm, normal RA. => ra_size:normal
Mitral regurgitation is mild and posteriorly directed in the past. => unread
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
LV basal diameters are normal. => unread
However, moderate MR. => mitral:regurgitation:moderate
Normal LV size, however mild MR. => lv_size:normal | mitral:regurgitation:mild
On colour flow imaging, moderate MR. => mitral:regurgitation:moderate
On visual assessment, LV systolic function is mildly reduced. => lv_fn:mild
In the apical four chamber view, the LV is mildly dilated. => unread
Moderate MR in the parasternal short axis view. => part mitral:regurgitation:moderate
Severe aortic stenosis as described. => aortic:stenosis:severe
LV systolic function looks normal. => lv_fn:normal
Study shows normal LV size. => lv_size:normal
Definite moderate MR. => mitral:regurgitation:moderate
Moderate functional MR. => mitral:regurgitation:moderate
Severe low-flow, low-gradient aortic stenosis. => aortic:stenosis:severe
Moderate valvular aortic stenosis. => aortic:stenosis:moderate
Mitral valve with rheumatic aspect and moderate stenosis, valve area 1.2 cm2. => mitral:structure:abnormal | mitral:stenosis:moderate
AV: tricuspid, severely calcified with restricted opening, severe AS (Vmax 4.6 m/s, AVA 0.68 cm2). => aortic:structure:abnormal | aortic:stenosis:severe
LV size and systolic function are normal although images were limited. => lv_size:normal | lv_fn:normal | limitation:stated
Normal LV size and systolic function for age. => lv_size:normal | lv_fn:normal
Trace mitral regurgitation only. => mitral:regurgitation:trace
RVSP 32 mmHg, assuming RA pressure of 5 mmHg. => rvsp:number:32
RV longitudinal function is normal. => rv_fn:normal
No significant regional wall motion abnormalities. => unread
No focal wall motion abnormality. => rwma:none
Normal LA volume index. => la_size:normal
Moderately dilated left atrium by volume index. => la_size:moderate
The LV is mildly dilated, moderate MR and grade 1 diastolic dysfunction. => lv_size:mild | mitral:regurgitation:moderate | lv_dd:grade1
Severely reduced LV systolic function with global hypokinesis. => lv_fn:severe
Trace MR/TR. => mitral:regurgitation:trace | tricuspid:regurgitation:trace
No AS or AR. => aortic:stenosis:none | aortic:regurgitation:none
No LVH, diastolic dysfunction or pericardial effusion. => lv_wall:normal | lv_dd:normal | peri_eff:none
Mild to moderate MR, mild TR and trace PR. => mitral:regurgitation:mild_moderate | tricuspid:regurgitation:mild | pulmonic:regurgitation:trace
The LV and RV are normal in size and function. => lv_size:normal | rv_size:normal | lv_fn:normal | rv_fn:normal
Mildly dilated aortic root and ascending aorta. => aorta:root:mild | aorta:ascending:mild
Aortic root and ascending aorta are normal, 36 and 38 mm respectively. => aorta:root:normal:36 | aorta:ascending:normal:38
The aortic valve is calcified with resulting severe stenosis. => aortic:structure:abnormal | aortic:stenosis:severe
The mitral valve is thickened and there is some moderate regurgitation. => mitral:structure:abnormal | mitral:regurgitation:moderate
Mitral valve: Moderate pansystolic regurgitation. => mitral:regurgitation:moderate
Aortic valve: No appreciable stenosis. => aortic:stenosis:none
MR of moderate grade. => mitral:regurgitation:moderate
The LV is hyperdynamic with an EF of 75 percent and severe hypertrophy. => lv_fn:hyperdynamic | lv_fn:number:75 | lv_wall:lvh_severe
No LV dilatation, hypertrophy or RWMAs. => lv_size:normal | lv_wall:normal | rwma:none
No AS or AR or MS, MR trace, TR mild. => aortic:stenosis:none | aortic:regurgitation:none | mitral:stenosis:none | mitral:regurgitation:trace | tricuspid:regurgitation:mild
LVEDD 5.0 cm (normal 4.2-5.8), mildly reduced LV function. => lv_fn:mild
Mild MR... moderate TR. => mitral:regurgitation:mild | tricuspid:regurgitation:moderate
Mild MR (1+). => part mitral:regurgitation:mild
Moderate (2+) MR and mild (1+) TR. => part mitral:regurgitation:moderate | part tricuspid:regurgitation:mild
Mild to moderate (1-2+) MR. => part mitral:regurgitation:mild_moderate
Grade I diastolic dysfunction by ASE 2016 guidelines. => lv_dd:grade1
Mechanical mitral valve implanted 2015 is well seated. => mitral:prosthesis:present
> Mild MR. => mitral:regurgitation:mild
Severe MR with flail P2. => mitral:regurgitation:severe | mitral:structure:abnormal
Mild AS, severe MR with P2 prolapse. => aortic:stenosis:mild | mitral:regurgitation:severe | mitral:structure:abnormal
Rheumatic mitral valve disease with moderate mitral stenosis. => mitral:structure:abnormal | mitral:stenosis:moderate
Moderate mitral stenosis, pressure half-time 160 ms. => mitral:stenosis:moderate
LA 4.2 x 5.1 cm, mildly dilated. => la_size:mild
Ascending aorta 41 mm, which is mildly dilated. => aorta:ascending:mild:41
The mid ascending aorta is mildly dilated. => aorta:ascending:mild
Atrial fibrillation on ECG. => rhythm:af
Severe AS, averaged over 5 beats. => part aortic:stenosis:severe
Severe paradoxical low-flow aortic stenosis. => aortic:stenosis:severe
Severe LV dysfunction with global hypokinesis. => lv_fn:severe
Mild AS/AR. => aortic:stenosis:mild | aortic:regurgitation:mild
Mild TR, TR Vmax 2.6 m/s. => tricuspid:regurgitation:mild
1+ MR and no MR. => unread
Conclusion: Normal LV size and function. => lv_size:normal | lv_fn:normal
In summary, the LV is normal in size. => lv_size:normal
Echo diagnosis: Severe AS, mild MR. => aortic:stenosis:severe | mitral:regurgitation:mild
Other findings: mild TR. => tricuspid:regurgitation:mild
Color Doppler: mild MR. => mitral:regurgitation:mild
Rhythm on ECG: atrial fibrillation. => rhythm:af
Underlying rhythm: atrial fibrillation. => rhythm:af
ECG tracing: atrial fibrillation. => rhythm:af
Rhythm on the ECG monitor: atrial fibrillation. => rhythm:af
Rhythm on Holter monitor: atrial fibrillation. => unread
Devices: LVAD in situ. => other:stated
Surgery: mitral valve repair 2015. => other:stated
Implants: mechanical mitral valve. => mitral:prosthesis:present
Planned surgery: mitral valve replacement. => unread
Procedure: severe AS. => unread
# Won back for V4 (Dec 26, 2026)
Mild TR (TR Vmax 2.6 m/s). => tricuspid:regurgitation:mild
Grade 1 diastolic dysfunction (impaired relaxation). => lv_dd:grade1
Mild MR, moderate TR, RVSP 45 mmHg. => mitral:regurgitation:mild | tricuspid:regurgitation:moderate | rvsp:number:45
Mild MR/TR. => mitral:regurgitation:mild | tricuspid:regurgitation:mild
Mild MR & TR. => mitral:regurgitation:mild | tricuspid:regurgitation:mild
LVEF is preserved, 55-60%. => lv_fn:normal:55-60
Mildly elevated PASP, 42 mmHg. => rvsp:mild:42
Right atrial pressure is elevated at 15 mmHg. => rap:elevated:15
The IVC is not dilated and collapses normally. => rap:normal
The ECG shows atrial fibrillation. => rhythm:af
Sinus rhythm on ECG. => rhythm:sinus
Measurements averaged over 5 beats in atrial fibrillation. => rhythm:af
The study was performed with the patient in atrial fibrillation. => rhythm:af
Severe MR by PISA. => mitral:regurgitation:severe
Mildly dilated RA by area. => ra_size:mild
The pulmonary valve is grossly normal. => pulmonic:structure:normal
The ascending aorta is mildly dilated for body size. => aorta:ascending:mild
Severe AS with low gradient. => aortic:stenosis:severe
Heart transplant recipient. => other:stated
Dilated aortic root and ascending aorta, EF preserved. => aorta:root:dilated | aorta:ascending:dilated | lv_fn:normal
# Lost by V4 although V2.1 reads them (Dec 26, 2026; Atul: "Fix the lost sentences first")
Severe AS, AS peak velocity 4.5 m/s. => aortic:stenosis:severe
Moderate MR (MR vena contracta 5 mm). => mitral:regurgitation:moderate
LA diameter 42 mm, mildly dilated. => la_size:mild
LV diameter is 58 mm and is mildly dilated. => lv_size:mild
RA volume index 38 ml/m2 (mildly enlarged). => ra_size:mild
Aortic root diameter 41 mm, mildly dilated. => aorta:root:mild:41
Moderate AS with peak and mean gradients of 41 and 24 mmHg. => aortic:stenosis:moderate
Aortic root and ascending aorta mildly dilated (41 and 42 mm). => aorta:root:mild:41 | aorta:ascending:mild:42
Ascending aorta and aortic root mildly dilated (42 and 41 mm). => aorta:ascending:mild:42 | aorta:root:mild:41
Mildly dilated aortic root and normal ascending aorta (41 and 32 mm). => aorta:root:mild:41 | aorta:ascending:normal:32
Severe MR with pulmonary vein systolic flow reversal. => mitral:regurgitation:severe | other:stated
Ischemic cardiomyopathy with LVEF 35% and inferior akinesis. => part lv_fn:number:35 | part rwma:present
Hyperdynamic LV with near cavity obliteration. => part lv_fn:hyperdynamic
Global hypokinesis with regional variation. => part lv_fn:reduced
Stage 1 diastolic dysfunction. => part lv_dd:abnormal
The mitral inflow pattern suggests impaired relaxation. => part lv_dd:abnormal
Severe TR from pacer lead. => part tricuspid:regurgitation:severe
No LA appendage thrombus. => part other:stated
There is a laminated apical thrombus measuring 1.2 x 0.8 cm. => part other:stated
There is no atrial level shunt by color Doppler. => part other:stated
There is a prominent epicardial fat pad. => part other:stated
The LV is mildly dilated on limited views. => part lv_size:mild
LV cavity size is normal for body habitus. => part lv_size:normal
Concentric LVH with preserved LV function (EF 58% by eye). => part lv_wall:lvh | part lv_fn:normal | part lv_fn:number:58
Normal right atrial pressure based on IVC size and collapse. => part rap:normal
Moderate TR by jet area and vena contracta. => part tricuspid:regurgitation:moderate
Mild symmetric LV hypertrophy. => part lv_wall:lvh_mild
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
const key = x => [x.d === 'valve' ? '' : x.d, x.valve, x.lesion, x.level, x.v, [].concat(x.n ?? []).join('-')].filter(Boolean).join(':');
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
      const [text, now] = l.split(' => ');
      return { text, now };
    });

const wrong = lines(WRONG),
  right = lines(RIGHT);
for (const x of [...wrong, ...right]) {
  const got = page(x.text).join(' | ');
  check(got === x.now, `"${x.text}"\n     expected ${x.now}\n     got      ${got}`);
}

// One word it does not know, put in anywhere: the reading may become less, never something else
const LESS = { lv_fn: 'reduced', rv_fn: 'reduced', lv_wall: 'lvh', rvsp: 'elevated', lv_dd: 'abnormal' };
const base = s => s.replace(/^part /, '');
const within = (s, all) => {
  const [d, v] = base(s).split(':');
  return (
    s === 'unread' ||
    all.some(
      t =>
        base(t) === base(s) ||
        base(t).startsWith(base(s) + ':') ||
        (base(t).startsWith(d + ':') && v === (LESS[d] || 'dilated') && !/:(?:normal|none|number)/.test(t))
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
  `READER V4 WRONG READINGS: ${wrong.length} sentences, ${right.length} right readings kept, ${tried} with an unknown word put in, ${PLACES.length} texts with the same words twice, ${ELSEWHERE.length} with a label that goes on: ok`
);
