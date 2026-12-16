/* Echo Stoplight reader V2: the tagged word lists (started Dec 1, 2026).
   Every entry names the outside source its words were taken from (ids in SOURCES, details and licences in PROVENANCE.md).
   Nothing here comes from Atul's uploaded patient reports or from the V1 patterns (calc/phrases.js). His own hand-made template
   phrases (not from any patient) are an allowed source since Dec 2, tagged AJ-TEMPLATES; tools/reader2/provenance.test.mjs
   fails if an entry has no source or names one that is not in SOURCES.
   Entry: [kind, source id(s), data, ...words]. Words are regular-expression fragments matched on lower-case text at a word edge.
   Kinds: S structure, A attribute (may imply its structure), V value word, G wall segment word, M measurement name, O other finding, F filler, C joining word.
   "EG" marks EchoGuide's own choice (a frame word, or how a word outside the ASE lexicon is mapped): listed in PROVENANCE.md
   for Atul to approve. */
(function (root) {
  'use strict';
  const SOURCES = {
    ASE2002: {
      name: 'ASE Recommendations for a Standardized Report for Adult TTE (Gardin et al., JASE 2002), appendix term tree',
      licence: 'Copyright ASE / JASE; vocabulary only, no sentences copied'
    },
    ASE2025: {
      name: 'ASE Guidelines for the Standardization of Adult Echocardiography Reporting (Taub et al., JASE 2025), Tables 2, 7 to 10',
      licence: 'Copyright Elsevier for ASE; vocabulary only, no sentences copied'
    },
    ASE2015: {
      name: 'ASE/EACVI chamber quantification (Lang et al., JASE 2015): LV geometry terms as printed on the figure EchoGuide already shows',
      licence: 'Copyright ASE / JASE; vocabulary only'
    },
    'VA-EE': {
      name: 'VA EchoExtractor rule files and dictionary (Patterson et al. 2017), wcmc-research-informatics copy',
      licence: 'Apache 2.0'
    },
    MEDSPACY: { name: 'medspaCy context rules', licence: 'MIT' },
    PYCONTEXT: { name: 'pyConTextNLP lexical knowledge base', licence: 'Apache 2.0' },
    'AJ-TEMPLATES': {
      name: "Atul Jaidka's own Cerebrum template phrases (not from any patient), filed in sources/aj-templates/",
      licence: "Atul's own work"
    },
    'AJ-FINDINGCODES': {
      name: "St. Joseph's echo reading templates: the finding-code sentence list Atul supplied on Dec 3, 2026 (stock sentences with blanks, no patient data)",
      licence: "The hospital echo lab's template wording, as Atul describes it; vocabulary only, the list itself is not kept in the repo"
    },
    'AJ-TERMS': {
      name: 'Terms Atul listed in the project thread on Dec 10, 2026 for the ASE 2025 diastolic exclusions (his own words, no patient data)',
      licence: "Atul's own work"
    },
    EG: { name: "EchoGuide's own: plain-English frame words and labelled conventions", licence: 'EchoGuide' }
  };
  const E = [];
  const add = (kind, src, data, ...words) => E.push({ kind, src: [].concat(src), data, words });
  const V = name => ({ lv: { s: 'lv' }, rv: { s: 'rv' }, la: { s: 'la' }, ra: { s: 'ra' } })[name] || { s: 'valve', valve: name };

  // ---------- structures ----------
  add('S', ['ASE2002', 'ASE2025'], V('lv'), 'left ventricle', 'left ventricular', 'lv');
  add('S', ['ASE2002', 'ASE2025'], V('rv'), 'right ventricle', 'right ventricular', 'rv');
  add('S', ['ASE2002', 'ASE2025'], V('la'), 'left atrium', 'left atrial', 'la');
  add('S', ['ASE2002', 'ASE2025'], V('ra'), 'right atrium', 'right atrial', 'ra');
  add('S', 'VA-EE', V('la'), 'l atrium', 'lt atrium');
  add('S', ['ASE2002', 'ASE2025'], V('aortic'), 'aortic valve', 'aov');
  add('S', ['ASE2002', 'ASE2025'], V('mitral'), 'mitral valve', 'mv');
  add('S', ['ASE2002', 'ASE2025'], V('tricuspid'), 'tricuspid valve', 'tv');
  add('S', ['ASE2002', 'ASE2025'], V('pulmonic'), 'pulmonic valve', 'pv');
  add('S', 'VA-EE', V('pulmonic'), 'pulmonary valve');
  add('S', 'VA-EE', V('aortic'), 'av'); // ASE 2025 Table 3 lists AV as ambiguous; read only next to a valve attribute
  // a valve named by its adjective alone ("mitral regurgitation", "aortic stenosis")
  add('S', ['ASE2002', 'ASE2025'], Object.assign({ adj: true }, V('aortic')), 'aortic');
  add('S', ['ASE2002', 'ASE2025'], Object.assign({ adj: true }, V('mitral')), 'mitral');
  add('S', ['ASE2002', 'ASE2025'], Object.assign({ adj: true }, V('tricuspid')), 'tricuspid');
  add('S', ['ASE2002', 'ASE2025'], Object.assign({ adj: true }, V('pulmonic')), 'pulmonic', 'pulmonary');
  add('S', ['ASE2002', 'ASE2025'], { s: 'aorta', level: 'root' }, 'aortic root', 'sinus(?:es)? of valsalva');
  add('S', ['ASE2002', 'ASE2025'], { s: 'aorta', level: 'ascending' }, 'ascending aorta', 'proximal ascending aorta');
  add('S', ['ASE2002', 'ASE2025'], { s: 'aorta', level: 'arch' }, 'aortic arch', 'transverse aorta');
  add('S', ['ASE2002', 'ASE2025'], { s: 'aorta', level: 'aorta' }, 'aorta');
  add('S', 'ASE2002', { s: 'peri' }, 'pericardium', 'pericardial');
  add('S', ['ASE2002', 'ASE2025'], { s: 'ivc' }, 'inferior vena cava', 'ivc');

  // ---------- attributes ----------
  add('A', 'ASE2002', { a: 'size' }, 'cavity size', 'size', 'dimensions?');
  add('A', 'VA-EE', { a: 'size' }, 'chamber size');
  add('A', ['ASE2002', 'ASE2025'], { a: 'sysfn' }, 'global systolic function', 'systolic function');
  add('A', 'VA-EE', { a: 'sysfn' }, 'contractility');
  // Dec 7 (Atul): "indexed" words name how a size was measured; passed over like "indexed to body surface area", the grade is read as written
  add('F', 'EG', {}, 'bsa indexed', 'indexed to bsa', 'indexed to height', 'height indexed', 'indexed');
  add('A', 'EG', { a: 'sysfn', convention: '"function" alone, for a ventricle, is read as systolic function' }, 'function');
  add('A', ['ASE2002', 'ASE2025'], { a: 'ef' }, 'ejection fraction', 'ef');
  add('A', 'ASE2025', { a: 'ef', s: V('lv') }, 'lvef', 'lv ef');
  add('A', ['ASE2002', 'ASE2025'], { a: 'wall' }, 'wall thickness');
  add('A', ['ASE2002', 'ASE2025'], { a: 'hyp' }, 'hypertrophy');
  add('A', 'ASE2025', { a: 'hyp', s: V('lv') }, 'lvh');
  add(
    'A',
    ['ASE2002', 'ASE2025'],
    { a: 'hyp', kind: 'concentric' },
    'concentric hypertrophy',
    'concentric lvh',
    'concentric left ventricular hypertrophy',
    'concentric lv hypertrophy'
  );
  add(
    'A',
    ['ASE2002', 'ASE2025'],
    { a: 'hyp', kind: 'eccentric' },
    'eccentric hypertrophy',
    'eccentric lvh',
    'eccentric left ventricular hypertrophy',
    'eccentric lv hypertrophy'
  );
  add('A', ['ASE2002', 'ASE2025'], { a: 'hyp', kind: 'septal' }, 'asymmetric septal hypertrophy');
  add(
    'A',
    'ASE2015',
    { a: 'remodel' },
    'concentric remodell?ing',
    'concentric left ventricular remodell?ing',
    'concentric lv remodell?ing'
  );
  add('A', ['ASE2002', 'ASE2025'], { a: 'diast' }, 'diastolic function', 'diastolic filling');
  add('A', 'ASE2025', { a: 'diastdys' }, 'diastolic dysfunction');
  add('A', 'VA-EE', { a: 'sysdys' }, 'systolic dysfunction');
  add('A', 'ASE2002', { a: 'relax' }, 'impaired relaxation');
  add('A', ['ASE2002', 'ASE2025'], { a: 'fillp' }, 'filling pressures?', 'left atrial pressure', 'lap');
  add('A', ['ASE2002', 'ASE2025'], { a: 'wm' }, 'regional wall motion', 'segmental wall motion', 'wall motion');
  add('A', 'ASE2025', { a: 'wma' }, 'regional wall motion abnormalit(?:y|ies)', 'wall motion abnormalit(?:y|ies)'); // "RWMA" was removed Dec 2: it is not printed in the ASE 2025 PDF
  add('A', ['ASE2002', 'ASE2025'], { a: 'regurg' }, 'regurgitation');
  add('A', 'VA-EE', { a: 'regurg' }, 'insufficiency', 'valvular regurgitation');
  add('A', ['ASE2002', 'ASE2025'], { a: 'stenosis' }, 'stenosis');
  add('A', 'ASE2002', { a: 'sclerosis' }, 'sclerosis');
  add('A', ['ASE2002', 'ASE2025'], { a: 'struct' }, 'structure', 'morphology');
  add('A', 'ASE2002', { a: 'effusion' }, 'effusion');
  add('A', 'ASE2002', { a: 'tamponade' }, 'tamponade', 'cardiac tamponade');
  add('A', 'ASE2002', { a: 'dilatation' }, 'dilatation');
  add('A', 'VA-EE', { a: 'dilatation' }, 'dilation', 'enlargement');
  add('A', 'ASE2025', { a: 'regurg', s: V('aortic') }, 'ar');
  add('A', 'ASE2025', { a: 'regurg', s: V('mitral') }, 'mr');
  add('A', 'ASE2025', { a: 'regurg', s: V('tricuspid') }, 'tr');
  add('A', 'ASE2025', { a: 'regurg', s: V('pulmonic') }, 'pr');
  add('A', 'VA-EE', { a: 'regurg', s: V('aortic') }, 'ai');
  add('A', 'VA-EE', { a: 'regurg', s: V('tricuspid') }, 'ti');
  add('A', 'ASE2025', { a: 'stenosis', s: V('aortic') }, 'as');
  add('A', 'ASE2025', { a: 'stenosis', s: V('mitral') }, 'ms');
  add('A', 'ASE2025', { a: 'stenosis', s: V('pulmonic') }, 'ps');
  add(
    'A',
    ['ASE2002', 'ASE2025'],
    { a: 'rvsp' },
    'rvsp',
    'pasp',
    'right ventricular systolic pressure',
    'pulmonary arter(?:y|ial) systolic pressure',
    'pa systolic pressure'
  );
  add('A', 'ASE2002', { a: 'ph' }, 'pulmonary hypertension');
  add('A', ['ASE2002', 'ASE2025'], { a: 'rap' }, 'rap', 'right atrial pressure', 'ra pressure');

  // ---------- added Dec 2: more of the ASE term tree and VA synonyms ----------
  add('S', 'VA-EE', V('lv'), 'lv cavity', 'left ventricular cavity');
  add(
    'S',
    ['ASE2002', 'ASE2025'],
    V('mitral'),
    'anterior mitral leaflet',
    'posterior mitral leaflet',
    'mitral leaflets?',
    'mitral valve leaflets?'
  );
  add('S', ['ASE2002', 'ASE2025'], V('aortic'), 'aortic leaflets?', 'aortic cusps?', 'aortic valve leaflets?', 'aortic valve cusps?');
  add('S', ['ASE2002', 'ASE2025'], V('tricuspid'), 'tricuspid leaflets?', 'tricuspid valve leaflets?');
  add('S', ['ASE2002', 'ASE2025'], V('pulmonic'), 'pulmonic leaflets?', 'pulmonic valve leaflets?');
  add('S', ['ASE2002', 'ASE2025'], { s: 'pa' }, 'pulmonary artery', 'main pulmonary artery');
  add('A', 'VA-EE', { a: 'ph' }, 'pulmonary htn', 'pulmonary arterial hypertension');
  add('A', 'VA-EE', { a: 'rvsp' }, 'pa pressures?', 'pulmonary systolic pressure', 'pap', 'pulmonary artery pressure');
  add('A', 'VA-EE', { a: 'rap' }, 'ra pressures', 'right atrial pressures');
  add('A', 'VA-EE', { a: 'fillp' }, 'left atrial pressures', 'lt atrial pressures?');
  add('A', 'VA-EE', { a: 'sysdys', s: V('lv') }, 'lv dysfunction');
  add('A', 'ASE2002', { a: 'relax' }, 'pseudonormal(?: filling)?(?: pattern)?', 'restrictive filling(?: pattern)?', 'restrictive pattern');
  add('A', 'ASE2025', { a: 'abnstruct', s: V('mitral') }, 'mvp');
  add(
    'A',
    'ASE2002',
    { a: 'collapse' },
    'inspiratory collapse',
    'respiratory collapse',
    'collapse',
    'respiratory change',
    'respiratory variation'
  );
  add('A', ['ASE2002', 'ASE2025'], { a: 'prosthesis' }, 'prosthesis', 'prosthetic valve', 'bioprosthesis', 'valve prosthesis');
  add(
    'V',
    ['ASE2002', 'ASE2025'],
    { v: 'prosth' },
    'prosthetic',
    'mechanical',
    'bioprosthetic',
    'mechanical prosthetic',
    'bileaflet mechanical',
    'tilting disk'
  );
  add('V', 'ASE2002', { v: 'normfn' }, 'normally functioning');
  add('V', 'ASE2002', { v: 'abnfn' }, 'abnormally functioning');
  add('V', 'ASE2002', { v: 'poor' }, 'poor');
  add(
    'O',
    'ASE2002',
    {},
    'paradoxical septal motion',
    'abnormal septal motion',
    'septal flattening',
    'septal bounce',
    'cor triatriatum',
    'chiari network',
    'eustachian valve',
    'pulmonary hypoplasia'
  );
  add('O', 'ASE2025', {}, 'lipomatous hypertrophy', 'atrial septal aneurysm', 'subaortic membrane', 'diverticulum');
  // regurgitant jet direction and method words: they change no reading
  add(
    'F',
    'ASE2002',
    {},
    'anteriorly[- ]directed',
    'posteriorly[- ]directed',
    'centrally[- ]directed',
    'central',
    'eccentric',
    'jet',
    'wall[- ]impinging'
  );
  // Atul, Dec 12 (decision card): "with multiple jets" describes how the regurgitation looks and changes no reading (EchoGuide's own)
  add('F', 'EG', {}, 'multiple jets', 'jets');
  add(
    'F',
    ['VA-EE', 'ASE2025'],
    {},
    'biplane',
    "simpson'?s?",
    'by biplane',
    'method',
    'by',
    'visual',
    'visual estimation',
    'teichholz',
    'm-mode',
    '2d',
    '3d',
    'doppler',
    'global',
    'valvular',
    'position'
  );

  // ---------- value words ----------
  add('V', ['ASE2002', 'ASE2025'], { v: 'normal' }, 'normal');
  add('V', 'VA-EE', { v: 'normal' }, 'within normal limits', 'within (?:the )?normal range', 'wnl');
  add('V', ['ASE2002', 'ASE2025'], { v: 'sev', sev: 'mild' }, 'mild', 'mildly');
  add('V', ['ASE2002', 'ASE2025'], { v: 'sev', sev: 'moderate' }, 'moderate', 'moderately');
  add('V', ['ASE2002', 'ASE2025'], { v: 'sev', sev: 'severe' }, 'severe', 'severely');
  add('V', ['ASE2002', 'ASE2025'], { v: 'sev', sev: 'mild_moderate' }, 'mild(?:ly)?[- ]to[- ]moderate(?:ly)?');
  add('V', ['ASE2002', 'ASE2025'], { v: 'sev', sev: 'moderate_severe' }, 'moderate(?:ly)?[- ]to[- ]severe(?:ly)?');
  // Atul, Dec 12: "mild-moderate" and "moderate-severe" written with a hyphen or dash and no "to" (EchoGuide's reading of the same ranges)
  add('V', 'EG', { v: 'sev', sev: 'mild_moderate' }, 'mild(?:ly)? (?:[-–] )?moderate(?:ly)?');
  add('V', 'EG', { v: 'sev', sev: 'moderate_severe' }, 'moderate(?:ly)? (?:[-–] )?severe(?:ly)?');
  add('V', ['ASE2002', 'ASE2025'], { v: 'sev', sev: 'trace' }, 'trace');
  // ASE 2025 names these as the older words for less-than-mild regurgitation and recommends "trace" in their place
  add('V', 'ASE2025', { v: 'sev', sev: 'trace', older: true }, 'trivial', 'physiologic', 'minimal', 'insignificant');
  add('V', ['ASE2002', 'ASE2025', 'MEDSPACY'], { v: 'neg' }, 'no', 'none', 'absent', 'without', 'no evidence of', 'absence of');
  add('V', ['ASE2002', 'ASE2025'], { v: 'dil' }, 'dilated', 'enlarged');
  // Atul, Dec 7: "is not dilated" / "not enlarged" = normal size. Whole phrases only: "not" alone stays an unknown word, so "not severely
  // dilated", "not reduced" and "not severe" stay unread (they do not say what the grade is). "non-dilated" arrives as "non dilated".
  add('V', 'EG', { v: 'notdil' }, 'not dilated', 'not enlarged', 'non dilated', 'nondilated', 'non enlarged');
  add('V', ['ASE2002', 'ASE2025'], { v: 'inc' }, 'increased');
  add('V', ['ASE2002', 'ASE2025'], { v: 'dec' }, 'decreased', 'reduced');
  add('V', 'VA-EE', { v: 'dec' }, 'depressed', 'diminished', 'impaired');
  add('V', ['ASE2002', 'ASE2025'], { v: 'small' }, 'small');
  add('V', 'ASE2002', { v: 'large' }, 'large');
  add('V', ['ASE2002', 'ASE2025'], { v: 'hyper' }, 'hyperdynamic');
  add('V', 'ASE2002', { v: 'lownormal' }, 'low normal', 'low-normal');
  add('V', 'VA-EE', { v: 'lownormal' }, '(?:at the )?lower limits? of normal');
  add('V', 'VA-EE', { v: 'preserved', convention: '"preserved" function is read as normal' }, 'preserved');
  add('V', 'ASE2025', { v: 'grade', n: 1 }, 'grade (?:1|i)');
  add('V', 'ASE2025', { v: 'grade', n: 2 }, 'grade (?:2|ii)');
  add('V', 'ASE2025', { v: 'grade', n: 3 }, 'grade (?:3|iii)');
  add('V', ['ASE2002', 'ASE2025'], { v: 'elevated' }, 'elevated');
  add('V', 'ASE2025', { v: 'indet' }, 'indeterminate');
  add('V', 'ASE2002', { v: 'present' }, 'present');
  add(
    'V',
    ['ASE2002', 'ASE2025'],
    { v: 'abn', cause: null },
    'thickened',
    'thickening',
    'calcified',
    'calcific',
    'calcification',
    'doming',
    'restricted',
    'prolapse',
    'flail',
    'myxomatous',
    'rheumatic'
  );
  add('V', ['ASE2002', 'ASE2025'], { v: 'abn', cusp: true }, 'bicuspid', 'unicuspid', 'quadricuspid');
  add('V', 'ASE2025', { v: 'structnormal' }, 'structurally normal');
  add(
    'V',
    ['ASE2002', 'ASE2025'],
    { v: 'kin' },
    'hypokinetic',
    'akinetic',
    'dyskinetic',
    'hypokinesis',
    'akinesis',
    'dyskinesis',
    'aneurysmal'
  );

  // ---------- other findings the ASE term tree lists, with no domain of their own in the vocabulary ----------
  // "No <finding>" states nothing to compare (no finding); the finding named as present is recorded as an "other finding", in the text's words.
  add(
    'O',
    ['ASE2002', 'ASE2025'],
    {},
    'thrombus',
    'thrombi',
    'mass',
    'masses',
    'vegetations?',
    'pleural effusions?',
    'atrial septal defect',
    'asd',
    'patent foramen ovale',
    'pfo',
    'ventricular septal defect',
    'vsd',
    'aneurysm',
    'pseudoaneurysm',
    'dissection',
    'coarctation',
    'abscess',
    'systolic anterior motion',
    'sam',
    'mitral annular calcification',
    'mac',
    'annular calcification',
    'spontaneous echo contrast',
    'constriction',
    'patent ductus arteriosus',
    'pda',
    'shunt',
    'intracardiac shunt',
    'perforation',
    'cleft',
    'ascites',
    'fat pad'
  );

  // ---------- LV wall segments (ASE 2025 Table 7; ASE 2002 section I) ----------
  add(
    'G',
    ['ASE2002', 'ASE2025'],
    {},
    'basal',
    'mid',
    'apical',
    'anterior',
    'inferior',
    'lateral',
    'septal',
    'posterior',
    'anteroseptal',
    'antero-?septum',
    'inferoseptal',
    'inferoseptum',
    'anterolateral',
    'inferolateral',
    'posterolateral',
    'septum',
    'apex',
    'apical cap',
    'walls?',
    'segments?'
  );

  // ---------- measurement names (ASE 2025 Table 6; many more come from the VA dictionary in measures.js) ----------
  // A sentence made only of measurement names, numbers and units states no finding in words.
  add(
    'M',
    'ASE2025',
    {},
    'lvedd',
    'lvesd',
    'ivsd',
    'lvpwd',
    'rwt',
    'lvedv',
    'lvedvi',
    'lvesv',
    'lvesvi',
    'lv fs',
    'lvotd',
    'lvot vti',
    'lvot peak pg',
    'lvot mean pg',
    'lv sv',
    'lv svi',
    'lv gls',
    'gls',
    'tapse',
    'rv fac',
    "rv tdi s'",
    'rv basal dimension',
    'rv wall thickness',
    'lav',
    'lavi',
    'la area',
    'ra area',
    'rav',
    'ravi',
    'mv e',
    'mv a',
    'mv e\\/a',
    'mv pht',
    'mv dct',
    'mv peak pg',
    'mv mean pg',
    'mv vti',
    "mv lateral e'",
    "mv medial e'",
    "mv lateral e\\/e'",
    "mv medial e\\/e'",
    "mv average e\\/e'",
    'aov peak vel',
    'aov peak pg',
    'aov mean pg',
    'ava',
    'aov vti',
    'aov di',
    'ar pht',
    'ar vc',
    'mr vc',
    'tr vc',
    'trmax vel',
    'trmax pg',
    'tv peak pg',
    'tv mean pg',
    'pv peak vel',
    'pv peak pg',
    'aosov',
    'aostj',
    'aoasc',
    'aoarch',
    'aodesc',
    'bsa',
    'bmi',
    'heart rate',
    'blood pressure'
  );

  // ---------- frame words (plain English; EchoGuide's own) ----------
  // ---- Dec 2, second batch: read from the ASE 2025 PDF itself (Tables 6, 8, 9, 10, 14, 15), supplied by Atul ----
  add('V', 'ASE2025', { v: 'abnl' }, 'abnormal'); // Table 10: "Normal or abnormal"
  add('V', 'ASE2025', { v: 'sev', sev: 'severe', tr: true }, 'torrential');
  add('V', ['ASE2025', 'AJ-TEMPLATES'], { v: 'sev', sev: 'severe', tr: true, atria: true }, 'massive'); // Atul, Dec 2: massive atrial enlargement = severe      // Table 8: "may describe subgroups of severe tricuspid regurgitation"
  add('V', 'ASE2025', { v: 'medium' }, 'medium'); // Table 10: effusion size small, medium, large
  add('V', 'ASE2025', { v: 'dil' }, 'ectatic'); // Table 9: enlargement of a tubular structure
  add('A', 'ASE2025', { a: 'dilatation' }, 'ectasia');
  add('V', 'ASE2025', { v: 'sclerotic' }, 'sclerotic'); // Table 9: "Aortic valve cusps appear sclerotic"
  add(
    'V',
    'ASE2025',
    { v: 'abn', cause: null },
    'tethered',
    'redundant',
    'billowing',
    'restricted leaflet motion',
    'restricted motion',
    'leaflet restriction',
    'myxomatous degeneration',
    'diastolic doming',
    'systolic doming',
    'leaflet thickening'
  );
  add('A', 'ASE2025', { a: 'tamponade' }, 'tamponade physiology');
  // structures with no domain in the vocabulary: "normal" states no finding, anything else is left unread
  add(
    'S',
    'ASE2025',
    { s: 'nd' },
    'interatrial septum',
    'atrial septum',
    'left atrial appendage',
    'laa',
    'pulmonary veins',
    'hepatic veins?'
  );
  add(
    'O',
    'ASE2025',
    {},
    'atheroma',
    'plaque',
    'intramural hematoma',
    'grafts?',
    'cysts?',
    'fistula',
    'dehiscence',
    'rocking motion',
    'peri-device leak',
    'upper septal hypertrophy',
    'discrete upper septal hypertrophy',
    'ventricular septal rupture',
    'papillary muscle rupture',
    'epicardial fat',
    'device leads?',
    'pacing leads?',
    'catheters?',
    'left ventricular assist device',
    'lvad',
    'interatrial septal communication',
    'bowing',
    'lvot obstruction',
    'lv outflow tract obstruction',
    'dynamic lvot obstruction',
    'systolic blunting',
    'systolic reversal',
    'systolic flow reversal',
    'diastolic flow reversal',
    'hypertrophic cardiomyopathy',
    'infiltrative cardiomyopathy',
    'cardiac amyloidosis',
    'crista terminalis',
    'atrial septal hypertrophy',
    'adhesions',
    'constrictive physiology',
    'pulmonary embolism',
    'aortic dissection',
    'intracardiac mass'
  );
  add(
    'F',
    'ASE2025',
    {},
    'circumferential',
    'localized',
    'primary',
    'secondary',
    'stented',
    'stentless',
    'color flow doppler',
    'continuous wave doppler',
    'pulsed wave doppler',
    'cwd',
    'pwd',
    'planimetry',
    'continuity equation',
    'tte',
    'tee',
    'at rest'
  );
  add(
    'M',
    'ASE2025',
    {},
    'peak velocity',
    'peak vel',
    'peak gradient',
    'mean gradient',
    'peak pressure gradient',
    'mean pressure gradient',
    'peak pg',
    'mean pg',
    'aortic valve area',
    'mitral valve area',
    'tricuspid valve area',
    'dimensionless index',
    'vena contracta(?: width| area)?',
    'pressure half-time',
    'pht',
    'effective regurgitant orifice',
    'regurgitant volume',
    'regurgitant fraction',
    'effective orifice area',
    'acceleration time',
    'global longitudinal strain',
    'tricuspid annular plane systolic excursion',
    'fractional area change',
    'rimp',
    'rvedvi',
    'rvesvi',
    'rv svi',
    'rvot peak vel',
    'rvot peak pg',
    'rvot mean pg',
    'rvfws',
    'rvgls',
    'mvoa',
    'mvaa',
    'mr peak vel',
    'mr peak pg',
    'ar peak vel',
    'aovaa',
    'ci',
    'lv rwmsi'
  );
  // ---- Dec 10 (Atul): terms for the ASE 2025 diastolic exclusions, read as other findings (no measurement to compare).
  //      "prosthetic / bioprosthetic / mechanical mitral valve" were already read as a mitral prosthesis. ----
  add(
    'O',
    'AJ-TERMS',
    {},
    'heart transplant',
    'cardiac transplant',
    'mitral valve repair',
    'mitral valve replacement',
    'mitral teer',
    'teer',
    'mitraclip'
  );
  // ---- Dec 2, third batch: Atul's own Cerebrum template phrases (sources/aj-templates/), tagged AJ-TEMPLATES ----
  const AJ = 'AJ-TEMPLATES';
  add('Q', AJ, { gt: true }, 'greater than', 'more than'); // the sign ">" is read the same way, in the tokenizer
  add('Q', AJ, {}, 'less than'); // a comparison before a number: read only inside a measurement
  add('C', AJ, {}, 'but', 'consistent with', 'c/w'); // "... consistent with elevated right atrial pressure": a new part
  add('S', AJ, { s: 'biatrial' }, 'biatrial', 'atrial'); // stands for both atria; Dec 8 (Atul): "atrial" with no left or right too ("Normal atrial sizes", his stress template)
  add('S', AJ, { s: 'pa' }, 'pa');
  add('S', AJ, { s: 'nd' }, 'interventricular septum');
  add('A', AJ, { a: 'struct' }, 'appearance', 'appearance of');
  add('A', AJ, { a: 'regurg', s: V('pulmonic') }, 'pi');
  add('A', AJ, { a: 'hyp', kind: 'septal' }, 'basal septal hypertrophy');
  add('A', AJ, { a: 'collapse' }, 'collapses', 'collpase'); // "collpase" as typed in the template
  add('A', AJ, { a: 'relax' }, 'impaired relaxation pattern', 'restrictive physiology', 'restrictive filling');
  add('V', AJ, { v: 'gt50' }, 'more than (?:a )?50%', 'greater than (?:a )?50%');
  add('V', AJ, { v: 'lt50' }, 'less than (?:a )?50%');
  add('V', 'EG', { v: 'gt50' }, '> ?50 ?%'); // Dec 16 (Atul's screenshot): the signs as written beside an IVC collapse ("<50% collapse")
  add('V', 'EG', { v: 'lt50' }, '< ?50 ?%');
  add('V', AJ, { v: 'normal' }, 'normally');
  add('V', AJ, { v: 'normfn' }, 'with normal function', 'functioning normally', 'is functioning normally');
  add('V', AJ, { v: 'tri' }, 'trileaflet', 'has 3 cusps'); // Atul, Dec 2: a three-cusp aortic valve is read as structure normal
  add('V', AJ, { v: 'opens' }, 'opens well'); // alone: nothing to compare
  add('V', AJ, { v: 'neg', nosig: true }, 'no significant', 'no hemodynamically significant'); // Atul, Dec 2: none (or trace); read only for regurgitation, stenosis and pericardial effusion
  add('V', AJ, { v: 'abn', cause: null }, 'myxomatous thickening', 'nodular thickening', 'focal thickening');
  add(
    'O',
    AJ,
    {},
    'sigmoid septum',
    'd shaped septum',
    'flattening of the interventricular septum',
    'flat septum',
    'right ventricular pressure overload',
    'right ventricular volume overload',
    'right ventricular pressure and volume overload',
    'rv pressure overload',
    'rv volume overload',
    'pressure and volume overload',
    'coarctation of (?:the )?aorta',
    'aortic atheroma',
    'aortic annular calcification',
    'pericardial fat pad',
    'interatrial shunt',
    'inter-atrial shunt',
    'intra-atrial shunt', // Dec 8: Atul's stress template (sources/aj-templates/stress-template-2026-12-08.txt)
    'intracardiac shunting',
    'tumor',
    'dextrocardia',
    'pacemaker',
    'icd',
    'central venous catheter'
  );
  add(
    'F',
    AJ,
    {},
    'observed',
    'detected',
    'visualized',
    'on this study',
    'indexed to body surface area',
    'in systole',
    'in diastole',
    'in systole and diastole',
    'during systole',
    'with inspiration',
    'with respiration',
    'with sniff',
    'any',
    'evidence of',
    'evidences of',
    'color doppler evidence of',
    'colour doppler',
    'by colour doppler',
    'wire',
    'leads',
    'located'
  );
  // second pass over Atul's templates (Dec 2)
  add('S', AJ, { s: 'it' }, 'it'); // the prosthetic valve named in the sentence before
  add('S', AJ, { s: 'aorta', level: 'root' }, 'sinus valsalva');
  add('A', AJ, { a: 'rvsp' }, 'pulmonary pressure');
  add('V', AJ, { v: 'abn', cause: null }, 'malcoaptation');
  add(
    'O',
    AJ,
    {},
    'ventricular false aneurysm',
    'ventricular true aneurysm',
    'holodiastolic flow reversal',
    'flow reversal in the arch',
    'flow reversal'
  );
  add('M', AJ, {}, "rv s'", 'pat', 'gradients', 'calculated effective orifice area');
  add(
    'F',
    AJ,
    {},
    'well seated',
    'for this type and size of (?:bio)?prosthesis',
    'in the right heart chambers',
    'in proximal descending aorta',
    'in the descending thoraco-abdominal aorta',
    'bileaflet',
    'mitral inflow',
    'mitral flow',
    'compatible with',
    'resting',
    'there was',
    'due to left bundle branch block conduction abnormality',
    'due to right ventricular pacing',
    'post cardiac surgery'
  );
  add('O', AJ, {}, 'pacemaker or icd leads', 'pacemaker or icd');
  // Atul's answers 7 to 22 (Dec 2)
  add('V', AJ, { v: 'normal' }, 'at the upper limits? of normal', 'upper limits? of normal', 'upper limit normal'); // answer 8
  add('V', AJ, { v: 'sev', sev: 'mild' }, 'trace to mild', 'trivial to mild', 'slightly'); // answers 10 and 17
  add('A', AJ, { a: 'effusion', s: { s: 'peri' } }, 'pe'); // answer 11
  add('V', AJ, { v: 'sev', sev: 'moderate' }, 'small[- ]to[- ]moderate', 'small-moderate'); // effusion ranges: the larger word
  add('V', AJ, { v: 'large' }, 'moderate[- ]to[- ]large', 'moderate-large');
  add('V', AJ, { v: 'sev', sev: 'severe', atria: true }, 'massively'); // answer 12 (with "massive" above)
  add('V', AJ, { v: 'sev', sev: 'severe', stenosis: true }, 'critical'); // answer 13
  add('O', AJ, {}, 'low gradient as', 'low gradient aortic stenosis', 'right ventricular hypertrophy', 'rvh'); // answers 13 and 16
  add('A', AJ, { a: 'sysdys', s: V('lv') }, 'global hypokinesis'); // answer 14
  add('A', AJ, { a: 'sysdys', s: V('lv') }, 'global left ventricular hypokinesis', 'global lv hypokinesis');
  add('A', AJ, { a: 'regvar' }, 'regional variability'); // answer 15
  add(
    'V',
    AJ,
    { v: 'notseen' },
    'not well visualized',
    'not well seen',
    'was not well seen',
    'was not well visualized',
    'is not well visualized'
  ); // answer 18: one structure not seen well is not a study limitation
  add('A', AJ, { a: 'notseen' }, 'poor visualization of', 'poor visualization');
  add('A', AJ, { a: 'limitation' }, 'technically difficult study');
  add(
    'A',
    AJ,
    { a: 'rvspna' },
    'insufficient tricuspid regurgitation to determine pulmonary pressure',
    'unable to assess rvsp due to absent tr jet'
  ); // answer 20
  // Atul (Dec 3): "insufficient tricuspid regurgitation to determine pulmonary pressure" or a similar phrase. Whole phrases only, like answer 20:
  // the hospital template's own sentence (AJ-FINDINGCODES), his template's "no TR jet for assessment of RVSP", and EchoGuide's variants of the same wording (EG, listed in PROVENANCE.md)
  add(
    'A',
    'AJ-FINDINGCODES',
    { a: 'rvspna' },
    'there was insufficient tr detected to calculate rv systolic pressure',
    'insufficient tr detected to calculate rv systolic pressure'
  );
  add('A', AJ, { a: 'rvspna' }, 'no tr jet for assessment of rvsp');
  // Atul (Dec 3): his template's two-clause sentence is read as RVSP not assessed, like the others (the "no secondary signs" clause adds no grade)
  add(
    'A',
    AJ,
    { a: 'rvspna' },
    '(?:tricuspid regurgitation|tr) jet signal is inadequate to reliably assess the (?:right ventricular systolic pressure|rvsp)(?: \\(rvsp\\))?,? but there (?:are|were) no secondary signs to suggest the presence of significant pulmonary hypertension'
  );
  add(
    'A',
    'EG',
    { a: 'rvspna', convention: 'insufficient TR wording: RVSP not assessed' },
    '(?:there (?:is|was) )?(?:insufficient|inadequate|not enough|no) (?:tricuspid regurgitation|tricuspid regurgitant|tr)(?: jet| signal| doppler signal)?(?: detected| present)? (?:to|for) (?:determine|estimate|assess|calculate|measure) (?:the )?(?:pulmonary (?:artery )?(?:systolic )?pressures?|pa (?:systolic )?pressures?|pasp|rvsp|(?:rv|right ventricular) systolic pressure)',
    '(?:the )?(?:tricuspid regurgitation|tricuspid regurgitant|tr)(?: jet| signal| doppler signal)? (?:is|was) (?:insufficient|inadequate) to (?:determine|estimate|assess|calculate|measure) (?:the )?(?:pulmonary (?:artery )?(?:systolic )?pressures?|pa (?:systolic )?pressures?|pasp|rvsp|(?:rv|right ventricular) systolic pressure)',
    '(?:unable|not possible) to (?:determine|estimate|assess|calculate|measure) (?:the )?(?:pulmonary (?:artery )?(?:systolic )?pressures?|pa (?:systolic )?pressures?|pasp|rvsp|(?:rv|right ventricular) systolic pressure)(?: due to (?:insufficient|inadequate|absent|no) (?:tricuspid regurgitation|tricuspid regurgitant|tr)(?: jet| signal| doppler signal)?)?',
    '(?:the )?(?:pulmonary (?:artery )?(?:systolic )?pressures?|pa (?:systolic )?pressures?|pasp|rvsp|(?:rv|right ventricular) systolic pressure) (?:could not be|cannot be|was not|is not|not) (?:estimated|assessed|determined|calculated|measured)(?: due to (?:insufficient|inadequate|absent|no) (?:tricuspid regurgitation|tricuspid regurgitant|tr)(?: jet| signal| doppler signal)?)?'
  );
  add('V', AJ, { v: 'tiny' }, 'tiny'); // Atul, Dec 2: a tiny pericardial effusion is trivial
  add('F', AJ, {}, 'wall motion is consistent with');
  // Atul, Dec 2 (answer 19): atrial fibrillation or sinus rhythm stated as the rhythm of the study. "atrial fibrillation" and "sinus rhythm" are in ASE 2025;
  // "history of", "paroxysmal", "prior" are not known words, so those sentences stay unread and never switch the calculator
  add('A', 'ASE2025', { a: 'rhythmaf' }, 'atrial fibrillation', 'in atrial fibrillation');
  add('A', 'ASE2025', { a: 'rhythmsr' }, 'sinus rhythm', 'normal sinus rhythm', 'in sinus rhythm', 'in normal sinus rhythm');
  add(
    'F',
    'EG',
    {},
    'rhythm',
    'the rhythm',
    'the patient',
    'patient',
    'during the study',
    'throughout the study',
    'at the time of the study'
  );
  // ---- Dec 3: finding-code sentence list from Atul (tag AJ-FINDINGCODES: St. Joseph's echo reading templates, per Atul) ----
  const FC = 'AJ-FINDINGCODES';
  add(
    'F',
    FC,
    {},
    'on this exam',
    'during the exam',
    'during exam',
    'on this',
    'well-seated',
    'sized',
    'type',
    'shunt flow',
    'left to right',
    'right to left',
    'bidirectional',
    'primum',
    'secundum',
    'sinus venosus',
    'membranous',
    'infracristal',
    'supracristal',
    'infundibular',
    'inlet',
    'muscular',
    'diameter',
    'holosystolic',
    'early systolic',
    'mid systolic',
    'late systolic',
    'normal variant',
    'prominent',
    'present in',
    'cm sq',
    'toward',
    'towards',
    'directed',
    'eccentrically',
    'against',
    'impinging on',
    'regurgitant'
  );
  add('V', FC, { v: 'prosth' }, 'porcine', 'bovine', 'tissue');
  add('V', FC, { v: 'normfn' }, 'normal functioning');
  add(
    'O',
    FC,
    {},
    'homograft',
    'annuloplasty ring',
    "lambl'?s excrescence",
    'fibroelastoma',
    'myxoma',
    'papilloma',
    'false tendon',
    'venous catheter',
    'abscess cavity',
    'pannus',
    "ebstein'?s anomaly",
    'carcinoid heart disease',
    'cor pulmonale',
    'right pleural effusion',
    'left pleural effusion',
    'interatrial septal thickening',
    'lipomatous hypertrophy of the interatrial septum',
    'mitral valve annular dilation',
    'cleft mitral valve',
    'catheter/pacemaker lead',
    'ruptured mitral valve chordae',
    'ruptured tricuspid valve chordae',
    'torn chordae',
    'redundant elongated chordae',
    'aortic coarctation',
    'valvular vegetations',
    'source of emboli',
    'ross procedure',
    'mitral valve commissurotomy',
    'subvalvular aortic stenosis',
    'supravalvular aortic stenosis',
    'infundibular pulmonic stenosis',
    'echodensity',
    'echogenicity'
  );
  add(
    'M',
    FC,
    {},
    'av peak gradient',
    'av mean gradient',
    'transaortic pressure gradient',
    'aortic mean pressure gradient',
    'peak aortic valve velocity',
    'peak transtricuspid gradient',
    'mean transtricuspid gradient',
    'peak instantaneous pulmonary velocity',
    'peak instantaneous pulmonic gradient',
    'mean transpulmonic gradient',
    'peak pulmonary velocity',
    'peak pulmonic gradient',
    'mitral valve area by pressure halftime',
    'mitral valve max pressure gradient',
    'mean gradient across the mitral valve',
    'vsd diameter',
    'ventricular septal defect diameter'
  );
  add('A', FC, { a: 'limitation' }, 'limited views were obtained', 'study quality is poor', 'study quality is technically suboptimal');
  add('A', FC, { a: 'quality' }, 'study quality is good', 'study quality is adequate', 'study quality is fair');
  add('A', FC, { a: 'comparison' }, 'no comparison study is available');
  // Atul's answers of Dec 3 on the St. Joseph's templates (PROVENANCE.md has each one)
  add('V', FC, { v: 'inc' }, 'markedly increased'); // 1: any "increased" right atrial pressure = elevated, never graded
  add('A', FC, { a: 'mass', s: V('lv') }, 'left ventricular mass index', 'left ventricular mass', 'lv mass index', 'lv mass'); // 2: increased = LV hypertrophy, no grade
  add('A', FC, { a: 'quietok' }, '(?:focal|diffuse) thickening with (?:preserved|restricted) (?:tricuspid )?(?:leaflet|cusp) opening'); // 3: not a finding to compare
  add('C', FC, {}, 'suggests', 'suggest', 'is suggestive of', 'suggestive of'); // 7: "suggests" is read as stated; "cannot exclude" stays unread
  for (const v of ['aortic', 'mitral', 'tricuspid', 'pulmonic']) {
    const P = `prosthetic ${v} valve`;
    add(
      'A',
      FC,
      { a: 'prosfix', fn: 'normal', s: V(v) },
      `the gradient is normal for this ${P}`,
      `normal ${P} gradients`,
      `doppler gradients for this ${v} prosthetic valve are normal`
    ); // 4
    add(
      'A',
      FC,
      { a: 'prosfix', fn: 'abnormal', s: V(v) },
      `the gradient is abnormal for this ${P}`,
      `gradients are abnormal for this ${P}`,
      `the ${P} appears abnormal`, // 4 and 5
      `abnormal rocking of (?:the )?${P} suggests dehiscence`,
      `doppler suggests (?:a )?perivalvular leak (?:of|from) the ${P}`,
      `doppler reveals an intravalvular leak from the ${P}`,
      `doppler consistent with a periprosthetic leak of the ${P}`,
      `vegetations (?:are )?present on (?:this )?${P}`,
      `there appears to be a thrombus (?:attached to|associated with) the ${P}`,
      `the opening of the ${P} appears (?:to be )?limited`
    );
  }
  // Atul's Cerebrum templates, Dec 3 batch (study quality, contrast, rhythm): "These should all go under the no measurement to compare section"
  add(
    'A',
    AJ,
    { a: 'quality' },
    'adequate study quality',
    'fair image quality,? but adequate for interpretation',
    'good',
    'the study was good quality technically',
    'teaching quality'
  );
  add(
    'A',
    AJ,
    { a: 'limitation' },
    'the study was technically difficult',
    'technically difficult study with poor image quality which limits diagnostic information'
  );
  add('A', AJ, { a: 'otherst' }, 'intravenous echo contrast was used');
  add('A', AJ, { a: 'rhythmsr' }, 'rh(?:yt|ty)hm:? sinus');
  add(
    'A',
    AJ,
    { a: 'rhythmst' },
    'rh(?:yt|ty)hm:? bradycardia',
    'rh(?:yt|ty)hm:? sinus with extra beats',
    'rh(?:yt|ty)hm:? unable to reliably assess due to poor ecg signal'
  );
  add('F', AJ, {}, 'rhtyhm'); // "Rhtyhm" as typed in the template
  // ---- Dec 10 (Atul's four unread LV sentences) ----
  // A lead-in that only says contrast was given ("After administration of Definity contrast, the LV ...") states no finding: it is
  // one frame word, so the rest of the sentence is read as usual. The agent names and "administration"/"injection" are from the
  // St. Joseph's finding codes ("A contrast injection with _ (Definity|Optison) was performed", "Contrast injection with _
  // (agitated saline|Definity|Imagent|Optison)"); after / following / post / with are EchoGuide's frame words. Agitated saline is
  // left out: a bubble study is a finding of its own.
  add(
    'F',
    [FC, 'EG'],
    {},
    '(?:after|following|post|with|using) (?:the )?(?:(?:intravenous|iv) )?(?:administration|injection) of (?:(?:intravenous|iv) )?(?:(?:definity|optison|imagent) )?(?:(?:echo|ultrasound) )?contrast(?: agent)?',
    '(?:after|following|post|with|using) (?:(?:intravenous|iv) )?(?:definity|optison|imagent)(?: (?:echo|ultrasound))?(?: contrast)?(?: agent)?(?: administration| injection)?',
    '(?:after|following|post|with|using) (?:(?:intravenous|iv) )?(?:echo |ultrasound )?contrast(?: agent)?(?: administration| injection)?'
  );
  add('F', FC, {}, 'there were'); // "There were no complications." (finding codes), as "there are"
  add('V', ['EG', 'MEDSPACY'], { v: 'neg' }, 'no evident'); // Atul, Dec 10: "no evident X" = no X (medspaCy reads "are not evident" as plain negation; pyConText's "no obvious" stays a hedge)
  // ---- Dec 10, later (Atul's unread valve sentences): measurement-only sentences are "no finding" (the measurements are the source).
  // "Peak/mean gradient" names two ASE 2025 measurements at once (peak gradient, mean gradient); the slash joining them is EchoGuide's
  // reading. VTI and Vmax alone are the method in "AVA(VTI)", "AVA (Vmax)" (ASE 2025 names; PHT was already listed). ----
  add(
    'M',
    ['ASE2025', 'EG'],
    {},
    '(?:(?:av|mv|tv|pv|aortic valve|mitral valve|tricuspid valve|pulmonic valve|pulmonary valve|transaortic|transmitral|prosthetic valve) )?peak/mean (?:pressure )?gradients?'
  );
  add('M', 'ASE2025', {}, 'vti', 'vmax');
  // Atul, Dec 10 (decision card): "borderline mild" = mild, read only for a stenosis ("borderline mild aortic stenosis" = mild AS).
  // "Borderline" alone, and before any other finding (RAP, LV mass, regurgitation), stays a hedge.
  add('V', 'EG', { v: 'sev', sev: 'mild' }, 'borderline mild'); // Dec 12: for every graded finding, no longer stenosis only
  // Atul, Dec 12: "borderline dilated" / "borderline enlarged": for the aortic root and ascending aorta = the calculator's own
  // "Borderline dilated" (exactly at the upper limit, Atul's Nov 19 rule; ASE Table 14 prints only the upper limit); for the LV, RV,
  // LA and RA = mildly dilated (ASE's chamber tables have no borderline band). EchoGuide's reading; anywhere else a hedge.
  add('V', 'EG', { v: 'bdil' }, 'borderline dilated', 'borderline enlarged');
  // Atul, Dec 12: "treat borderline as mild when no established borderline": "borderline" alone is read as mild wherever the
  // finding takes a grade (borderline LV hypertrophy = mild LVH, borderline aortic regurgitation = mild AR). The aorta's borderline
  // (above) is the one established borderline. EchoGuide's reading; where the finding takes no grade the sentence stays unread.
  add('V', 'EG', { v: 'sev', sev: 'mild', bl: true }, 'borderline'); // a chamber's or the aorta's size: borderline (reader.js)
  // whole-study and all-valves statements: the wording quoted in the shared vocabulary's own notes (calc/reporttext.js)
  add(
    'A',
    'EG',
    { a: 'valvesall' },
    'no significant valve disease',
    'no significant valvular disease',
    'no significant valvular heart disease',
    'no significant valve disease detected'
  );
  add('A', 'EG', { a: 'globalnormal' }, 'normal echocardiogram', 'normal echocardiographic study', 'normal study');
  add(
    'F',
    ['EG', 'VA-EE'],
    {},
    'the',
    'is',
    'are',
    'was',
    'were',
    'appears',
    'appear',
    'there is',
    'there are',
    'in',
    'of',
    'noted',
    'seen',
    'overall',
    'visually',
    'estimated',
    'estimated at',
    'by visual estimation',
    'calculated',
    'measures',
    'measured',
    'measured at',
    'at',
    'to be',
    'approximately',
    'about',
    'a',
    'an',
    'valve',
    'leaflets?',
    'cusps?',
    'native'
  );
  add('C', 'EG', {}, 'and', 'with', 'or');

  const api = { SOURCES, ENTRIES: E };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoReader2Lexicon = api;
})(typeof window !== 'undefined' ? window : this);
