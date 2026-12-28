/* Echo Stoplight, built-in reader V4: the tagged word lists (V2's of Dec 1, 2026, and the words added on Dec 24, 2026).
   Every entry names the outside source its words were taken from (ids in SOURCES, details and licences in PROVENANCE.md here and in calc/reader2/).
   Nothing here comes from Atul's uploaded patient reports or from the V1 patterns (calc/phrases.js). His own hand-made template
   phrases (not from any patient) are an allowed source since Dec 2, tagged AJ-TEMPLATES; tools/reader4/reader4.test.mjs
   fails if an entry has no source or names one that is not in SOURCES.
   Entry: [kind, source id(s), data, ...words]. Words are regular-expression fragments matched on lower-case text at a word edge.
   Kinds: S structure, A attribute (may imply its structure), V value word, G wall segment word, M measurement name, O other finding, F filler, C joining word.
   "EG" marks EchoGuide's own choice (a frame word, or how a word outside the ASE lexicon is mapped): listed in PROVENANCE.md
   for Atul to approve. */
(function (root) {
  'use strict';
  const SOURCES = {
    'BSE-MD2020': {
      name: 'British Society of Echocardiography, minimum dataset for a comprehensive adult TTE (Robinson et al., 2020)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-L1-2020': {
      name: 'British Society of Echocardiography, minimum dataset for a Level 1 echocardiogram (Hindocha et al., 2020)',
      licence: 'Copyright BSE; vocabulary only'
    },
    'BSE-LVDF2024': {
      name: 'British Society of Echocardiography, LV diastolic function (Robinson et al., 2024)',
      licence: 'Copyright the authors; vocabulary only'
    },
    'BSE-RH2020': {
      name: 'British Society of Echocardiography, right heart in adults (Zaidi et al., 2020)',
      licence: 'Copyright BSE; vocabulary only'
    },
    'BSE-PH2018': {
      name: 'British Society of Echocardiography, pulmonary hypertension (Augustine et al., 2018)',
      licence: 'Copyright BSE; vocabulary only'
    },
    'BSE-CHD2022': {
      name: 'British Society of Echocardiography, TTE in congenital heart disease, with a blank sample report (Corbett et al., 2022)',
      licence: 'Copyright the authors; vocabulary only'
    },
    'BSE-HCM2015': {
      name: 'British Society of Echocardiography, hypertrophic cardiomyopathy protocol (Smith et al., 2015)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-HCM2021': {
      name: 'British Society of Echocardiography, hypertrophic cardiomyopathy (Turvey et al., 2021)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-ATH2025': {
      name: 'British Society of Echocardiography, young athletes (Oxborough et al., 2025)',
      licence: 'Copyright the authors; vocabulary only'
    },
    'BSE-TVPV2020': {
      name: 'British Society of Echocardiography, tricuspid and pulmonary valves (Zaidi et al., 2020)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-SE2019': {
      name: 'British Society of Echocardiography, stress echocardiography (Steeds et al., 2019)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-AS2021': {
      name: 'British Society of Echocardiography, aortic stenosis (Ring et al., 2021)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'EACVI-REP2017': {
      name: 'European Association of Cardiovascular Imaging, standardization of adult TTE reporting (Galderisi et al., 2017)',
      licence: 'Copyright European Society of Cardiology; vocabulary only'
    },
    'EAE-REP2008': {
      name: 'European Association of Echocardiography, standardization of performance and reporting (Evangelista et al., 2008)',
      licence: 'Copyright European Society of Cardiology; vocabulary only'
    },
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
    'ASE-2013-PERICARDIAL': {
      name: 'ASE multimodality imaging of pericardial disease (Klein et al., 2013)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2018-UEA': {
      name: 'ASE ultrasonic enhancing agents, 2018 update (Porter et al.)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2011-LABOPS': {
      name: 'ASE recommendations for quality echocardiography laboratory operations (Picard et al., 2011)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2025-RIGHTHEART': {
      name: 'ASE right heart and pulmonary hypertension guideline (Mukherjee et al., 2025)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'DICOM-PS3.16-ECHO': {
      name: 'DICOM PS3.16 echocardiography templates and code meanings',
      licence: 'Copyright NEMA, published free of charge; vocabulary only'
    },
    'IAC-ADULT-2025': {
      name: 'Intersocietal Accreditation Commission, adult echocardiography standards 2025',
      licence: 'Copyright IAC; vocabulary only'
    },
    'NHLBI-SCDIC-FORM': {
      name: 'Sickle Cell Disease Implementation Consortium, blank cardiac procedures form',
      licence: 'No licence printed; vocabulary only'
    },
    HEARTPORTAL: {
      name: 'Heart Portal, open-source echo reporting form (Iran, 2026): pick-lists and stock wording, no patient data',
      licence: 'MIT'
    },
    CLINFORGE: {
      name: 'ClinForge, open-source echo regular expressions (2026)',
      licence: 'MIT'
    },
    JHUEXTRACT: {
      name: 'Johns Hopkins University, echo report extraction: terminology mapping lines only (2026)',
      licence: 'Apache 2.0'
    },
    ECHOSIM: {
      name: 'EchoSim, open-source echo teaching simulator: wording checks only (2026)',
      licence: 'MIT'
    },
    EGYPT2024: {
      name: 'Egyptian Working Group of Echocardiography, unified adult TTE report (Badran et al., 2024)',
      licence: 'CC BY 4.0'
    },
    MAATHRI2022: {
      name: 'MaatHRI collaboration, blank cardiologist echo report form used in India (2022)',
      licence: 'None printed; vocabulary only'
    },
    TAIWAN2025: {
      name: 'Taiwan expert consensus on routine TTE (Chen et al., 2025): abbreviations',
      licence: 'None stated; vocabulary only'
    },
    'LOINC-LVEF': {
      name: 'LOINC term names for LV ejection fraction (Regenstrief Institute)',
      licence: 'Free under the LOINC licence'
    },
    JCS2021: {
      name: 'Japanese Circulation Society, echocardiography guideline 2021',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    BRAZIL2019: {
      name: 'Brazilian Society of Cardiology, indications of echocardiography in adults (2019)',
      licence: 'Vocabulary only'
    },
    'MYCPG-HF5': {
      name: 'Malaysian clinical practice guideline, heart failure, 5th edition (2023)',
      licence: 'Vocabulary only'
    },
    'VA-EE': {
      name: 'VA EchoExtractor rule files and dictionary (Patterson et al. 2017), wcmc-research-informatics copy',
      licence: 'Apache 2.0'
    },
    'BSE-CHD2022': {
      name: 'British Society of Echocardiography guideline on congenital heart disease (2022), wording only',
      licence: 'Open access, see PROVENANCE.md; vocabulary only'
    },
    HEARTPORTAL: { name: 'Heart Portal, an open-source echo lab reporting form (blank form, no patient data)', licence: 'MIT' },
    EGYPT2024: {
      name: 'Unified adult transthoracic echocardiographic report, Egyptian Working Group of Echocardiography (Badran et al., 2024)',
      licence: 'CC BY 4.0'
    },
    'DHA-PI-6025.42': {
      name: 'US Defense Health Agency procedural instruction on echo reporting: wording only',
      licence: 'US government work'
    },
    MEDSPACY: { name: 'medspaCy context rules', licence: 'MIT' },
    PYCONTEXT: { name: 'pyConTextNLP lexical knowledge base', licence: 'Apache 2.0' },
    'BSE-CHD2022': {
      name: 'British Society of Echocardiography, comprehensive TTE in congenital heart disease (Corbett et al., 2022), with a blank sample report',
      licence: '(c) The Authors; vocabulary only'
    },
    'BSE-AS2021': {
      name: 'British Society of Echocardiography, aortic stenosis (Ring et al., 2021)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-MV2021': {
      name: 'British Society of Echocardiography, mitral valve disease (Robinson et al., 2021)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-TVPV2020': {
      name: 'British Society of Echocardiography, tricuspid and pulmonary valves (Zaidi et al., 2020)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-AR2025': {
      name: 'British Society of Echocardiography, aortic regurgitation (Victor et al., 2025)',
      licence: '(c) The Authors; vocabulary only'
    },
    'BSE-MD2020': {
      name: 'British Society of Echocardiography, minimum dataset for adult TTE (Robinson et al., 2020)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-HCM2021': {
      name: 'British Society of Echocardiography, hypertrophic cardiomyopathy (Turvey et al., 2021)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    'BSE-ATH2025': {
      name: 'British Society of Echocardiography, young athletes (Oxborough et al., 2025)',
      licence: '(c) The Authors; vocabulary only'
    },
    'BSE-DCM2017': {
      name: 'British Society of Echocardiography, dilated cardiomyopathy (Mathew et al., 2017)',
      licence: '(c) The authors; vocabulary only'
    },
    'EACVI-VR2013': {
      name: 'EACVI, native valvular regurgitation, executive summary (Lancellotti et al., 2013)',
      licence: 'Copyright ESC; vocabulary only'
    },
    'EACVI-REP2017': {
      name: 'EACVI, standardization of adult TTE reporting (Galderisi et al., 2017)',
      licence: 'Copyright ESC; vocabulary only'
    },
    'EAE-REP2008': {
      name: 'European Association of Echocardiography, performance, storage and reporting (Evangelista et al., 2008)',
      licence: 'Copyright ESC; vocabulary only'
    },
    'NZ-MD2019': {
      name: 'New Zealand minimum dataset for a standard TTE (Johnson et al., 2019)',
      licence: '(c) NZMA; vocabulary only'
    },
    'NSW-RHD2019': {
      name: 'NSW Health, echocardiographic diagnosis of rheumatic heart disease (2019)',
      licence: 'none printed; vocabulary only'
    },
    'ASE-2002-REPORT': {
      name: 'ASE standardized report for adult TTE (Gardin et al., 2002), read again on Dec 24',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2025-REPORT': {
      name: 'ASE standardization of adult echo reporting (Taub et al., 2025), read again on Dec 24',
      licence: 'Copyright ASE / Elsevier; vocabulary only'
    },
    'ASE-2009-PROSTH': {
      name: 'ASE prosthetic valves (Zoghbi et al., 2009)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2024-PROSTH': {
      name: 'ASE prosthetic valve function (Zoghbi et al., 2024)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2017-REGURG': {
      name: 'ASE native valvular regurgitation (Zoghbi et al., 2017)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2019-PERCUT': {
      name: 'ASE regurgitation after percutaneous valve repair or replacement (Zoghbi et al., 2019)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2011-TRANSCATHETER': {
      name: 'EAE/ASE echocardiography in transcatheter valve interventions (Zamorano et al., 2011)',
      licence: 'Copyright ASE / ESC; vocabulary only'
    },
    'ASE-2015-AORTA': {
      name: 'ASE/EACVI diseases of the thoracic aorta (Goldstein et al., 2015)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2015-CHAMBER': {
      name: 'ASE/EACVI chamber quantification (Lang et al., 2015), read again on Dec 24',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2016-EMBOLISM': {
      name: 'ASE cardiac source of embolism (Saric et al., 2016)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2018-UEA': {
      name: 'ASE ultrasonic enhancing agents (Porter et al., 2018)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2019-TTE': {
      name: 'ASE comprehensive adult TTE (Mitchell et al., 2019)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'ASE-2022-HCM': {
      name: 'ASE hypertrophic cardiomyopathy (Nagueh et al., 2022)',
      licence: 'Copyright ASE; vocabulary only'
    },
    'DICOM-PS3.16-ECHO': {
      name: 'DICOM PS3.16, echocardiography procedure reports (TID 5200 and its context groups)',
      licence: '(c) NEMA, published free of charge; vocabulary only'
    },
    'DICOM-CID3728': {
      name: 'DICOM PS3.16, CID 3728 Cath Findings',
      licence: '(c) NEMA, published free of charge; vocabulary only'
    },
    'NCDR-TVT-2.0': {
      name: "STS/ACC TVT Registry v2.0, coder's data dictionary (2014)",
      licence: '(c) ACC Foundation; vocabulary only'
    },
    'STS-ACC-TVT-CODEBOOK': {
      name: 'STS/ACC TVT Registry codebook (field definitions only)',
      licence: 'none seen; vocabulary only'
    },
    'NHLBI-SCDIC-FORM': {
      name: 'SCDIC II cardiac procedures form (blank)',
      licence: 'none printed; vocabulary only'
    },
    'DHA-PI-6025.42': {
      name: 'Defense Health Agency Procedural Instruction 6025.42, adult TTE (2021)',
      licence: 'US government document, public release'
    },
    HEARTPORTAL: {
      name: 'Heart Portal, open-source echo reporting form, Iran (2026)',
      licence: 'MIT'
    },
    CLINFORGE: {
      name: 'ClinForge, rule-based echo extractor (2026)',
      licence: 'MIT'
    },
    JHUEXTRACT: {
      name: 'Johns Hopkins echo report extraction: value lists only (2026)',
      licence: 'Apache 2.0'
    },
    CAREPULSE: {
      name: 'CarePulse imaging findings list, Vietnam (2026)',
      licence: 'Apache 2.0'
    },
    EGYPT2024: {
      name: 'Egyptian unified adult TTE report, expert consensus (Badran et al., 2024)',
      licence: 'CC BY 4.0'
    },
    WHF2023: {
      name: 'World Heart Federation, echocardiographic diagnosis of rheumatic heart disease (2023)',
      licence: 'Copyright Springer Nature; vocabulary only'
    },
    ASERHD2023: {
      name: 'ASE, echocardiography in rheumatic heart disease (Pandian et al., 2023), abstract',
      licence: 'Copyright ASE / Elsevier; vocabulary only'
    },
    JCS2021: {
      name: 'Japanese Circulation Society, clinical application of echocardiography (2021)',
      licence: 'CC BY-NC-ND 4.0; vocabulary only'
    },
    TAIWAN2025: {
      name: 'Taiwan expert consensus on routine TTE (2025)',
      licence: 'none stated; vocabulary only'
    },
    BRAZIL2019: {
      name: 'Brazilian Society of Cardiology, indications of echocardiography in adults (2019)',
      licence: 'not seen; vocabulary only'
    },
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
    'NYU-LYMAN': {
      name: 'Lyman Abbreviations, Medical Language Processing project, New York University (1997 to 1999): a public list of medical abbreviations',
      licence: 'No licence printed; single abbreviations only'
    },
    ASHA: {
      name: 'American Speech-Language-Hearing Association, Common Medical Abbreviations (undated)',
      licence: 'Copyright ASHA; single abbreviations only'
    },
    EG: { name: "EchoGuide's own: plain-English frame words and labelled conventions", licence: 'EchoGuide' }
  };
  // New wordings that touch something Atul decided before. false = a sentence worded that way stays unread and is listed, as V2.1 left it.
  // The numbers are those of docs/changes/2026-12-24-reader-approval-list.md; only his yes turns one on.
  //   1  "good", "adequate", "satisfactory", "well preserved", "maintained" function is normal function
  //   22 a line's own label ("Mitral valve: ...") or a line that is only a name gives its structure to the sentences after it (reader.js)
  //   24 "AF" said of this study is atrial fibrillation (the full words are read either way)
  //   32 a normal IVC size alone, or a normal collapse alone, states nothing to compare (reader.js)
  const ASKED = { 1: false, 22: false, 24: false, 32: false };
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
  // ---- Dec 24, 2026: short forms typed in telegraphic notes. Each one names the public abbreviation list that prints it; those no list
  //      prints are EchoGuide's own (EG), listed in PROVENANCE.md for Atul to approve ----
  add('V', 'NYU-LYMAN', { v: 'normal' }, 'nl');
  add('V', 'EG', { v: 'normal' }, 'nml', '(?<=(?:size|function|fxn|fn|thickness|dimensions?|motion|[:=])[ ]*)n(?=[ ]*(?:$|[,;.)]))'); // "LV size N", "RV: N"
  add('V', 'ASHA', { v: 'sev', sev: 'moderate' }, 'mod');
  add('V', 'EG', { v: 'sev', sev: 'severe' }, 'sev');
  add('V', ['ASHA', 'EG'], { v: 'sev', sev: 'mild_moderate' }, 'mild(?:ly)?[-/ ](?:to[- ])?mod');
  add('V', ['ASHA', 'EG'], { v: 'sev', sev: 'moderate_severe' }, 'mod(?:erate)?[-/ ](?:to[- ])?sev(?:ere)?');
  // "tr" is trace only straight before a regurgitation that ends its part ("tr MR, tr TR"); alone it stays tricuspid regurgitation
  add('V', 'ASHA', { v: 'sev', sev: 'trace' }, 'tr(?=[ ]+(?:mr|tr|ar|ai|pr|pi|ti)(?:[ ]*(?:$|[,.;(&/])|[ ]+(?:and|with|only)\\b))');
  add('V', ['NYU-LYMAN', 'ASHA'], { v: 'inc' }, 'incr');
  add('V', 'EG', { v: 'dec' }, 'decr');
  add('V', 'EG', { v: 'dil' }, 'dil', 'enl');
  add('V', 'EG', { v: 'neg', nosig: true }, 'no sig');
  add('V', 'EG', { v: 'grade', n: 1 }, 'gr\\.? ?(?:1|i)');
  add('V', 'EG', { v: 'grade', n: 2 }, 'gr\\.? ?(?:2|ii)');
  add('V', 'EG', { v: 'grade', n: 3 }, 'gr\\.? ?(?:3|iii)');
  add('A', 'EG', { a: 'hyp', kind: 'concentric' }, 'conc\\.? (?:lvh|hypertrophy|lv hypertrophy|left ventricular hypertrophy)');
  add('A', 'EG', { a: 'remodel' }, 'conc\\.? (?:lv )?remodell?ing');
  add('A', 'EG', { a: 'dilatation', s: V('la') }, 'lae');
  add('A', 'EG', { a: 'dilatation', s: V('ra') }, 'rae');
  add('A', 'EG', { a: 'sysfn' }, '(?:syst?(?:olic)? )?(?:fxn|fcn|fn)', 'syst? function', 'funtion', 'systolic funtion');
  add('A', 'EG', { a: 'sysdys' }, 'syst?(?:olic)? (?:dysfxn|dysfcn)', 'syst? dysfunction');
  add('A', 'EG', { a: 'diast' }, 'diast?(?:olic)? (?:fxn|fcn|fn)', 'diast? function', 'diastolic funtion');
  add('A', 'EG', { a: 'diastdys' }, 'diast?(?:olic)? (?:dysfxn|dysfcn)', 'diast? dysfunction', 'diastolic dysfuntion');
  add('A', 'EG', { a: 'regurg' }, 'insuff');
  add('A', ['NYU-LYMAN', 'VA-EE'], { a: 'ph' }, 'pulm\\.? (?:htn|hypertension)');
  add('A', 'EG', { a: 'ph' }, 'pulm(?:onary|\\.)? hpt');
  add('S', 'EG', { s: 'peri' }, 'peric');
  add('A', 'EG', { a: 'effusion', s: { s: 'peri' } }, 'peric(?:ardial|\\.)? eff', 'pericardial effussion');
  add('A', 'EG', { a: 'rvsp' }, 'psap', 'espap', 'e?spap');
  add('A', 'EG', { a: 'wma' }, 'swma', 'resting swma', 'wma', 'asynergy');
  add('A', 'EG', { a: 'sysdys', s: V('lv') }, 'global (?:lv )?hk');
  add('V', 'ASE-2025-REPORT', { v: 'kin' }, 'hk', 'ak');
  add('G', ['NYU-LYMAN', 'ASHA'], {}, 'inf', 'ant', 'lat');
  add('G', 'EG', {}, 'inferolat', 'anterolat', 'posterolat', 'inferosept', 'anterosept');
  add(
    'F',
    'EG',
    {},
    '(?:ant|post|anteriorly|posteriorly|centrally|laterally|medially) directed(?: jet)?',
    'graded as',
    'is graded as',
    'graded',
    'classified as'
  );
  add('S', ['WHF2023', 'EG'], V('mitral'), 'amvl', 'pmvl', 'aml', 'pml');
  add('S', 'EG', { s: 'nd' }, 'subvalvular apparatus', 'subvalvular structures');
  add('S', 'EG', { s: 'aorta', level: 'ascending' }, 'asc(?:ending)?\\.? ao', 'asc\\.? aorta');
  add('V', 'EG', { v: 'tri' }, 'tav');
  // "function good", "contractility is good": the same word after the function (read before it since the "chambers" list)
  if (ASKED[1])
    add(
      'V',
      'EG',
      { v: 'normal' },
      '(?<=(?:function|contractility|fxn|fn)(?:[ ]+(?:is|was|appears|:))?[ ]*:?[ ]+)(?:good|adequate|satisfactory)'
    );
  add('F', 'EG', {}, 'directed (?:posteriorly|anteriorly|laterally|medially|centrally|posterolaterally)', 'leaflet tips?', 'cusp tips?');
  add(
    'A',
    'EG',
    { a: 'quietok' },
    '(?:the )?rest of the (?:lv |wall )?segments (?:are |is )?(?:contracting|contract|moving|move) (?:well|normally)'
  );
  add('V', 'EG', { v: 'abn', cause: null }, 'thickend', 'thickned', '(?:both )?commissures (?:are )?fused', 'fused commissures');
  add('V', 'EG', { v: 'sev', sev: 'trace', older: true }, 'trival', 'trivail');
  add('A', ['NYU-LYMAN', 'EG'], { a: 'valvesall' }, 'no (?:sig|significant) (?:valve|valvular|valv) (?:dz|dis|disease)');
  add('A', ['NYU-LYMAN', 'EG'], { a: 'globalnormal' }, 'nl (?:echo|echocardiogram|study|tte)');
  add(
    'A',
    'EG',
    { a: 'comparison' },
    '(?:no|without) (?:sig(?:nificant)? |interval |significant interval )?change (?:from|since|compared (?:to|with)|vs\\.?) (?:the )?(?:prior|previous)(?: (?:study|echo|exam|examination|tte|report))?'
  );
  // ---- Dec 24, 2026 (Atul: "read echoes from many different reporting styles"): a measurement written beside a finding ("with a mean
  //      gradient of 28 mmHg", ", indexed volume 38 ml/m2") is set aside, as a bracketed one was before: the measurements are the source.
  //      MQ = words that qualify a measurement's name, MN = the name itself, MA = names complete in themselves; read by clauses() in
  //      reader.js, only with their number. Never the LVEF, the RVSP/PASP or the RA pressure: their numbers are read. ----
  add(
    'MQ',
    ['ASE2025', 'ASE2002', 'VA-EE'],
    {},
    'peak',
    'mean',
    'max(?:imum|imal)?',
    'average',
    'averaged',
    'indexed',
    'estimated',
    'calculated',
    'measured',
    'instantaneous',
    'systolic',
    'diastolic',
    'end (?:systolic|diastolic)',
    '(?:trans ?)?(?:aortic|mitral|tricuspid|pulmonic|pulmonary|valvular|prosthetic)',
    'aortic valve',
    'mitral valve',
    'tricuspid valve',
    'pulmon(?:ic|ary) valve',
    'valve',
    'av',
    'mv',
    'tv',
    'pv',
    'aov',
    'left ventric(?:le|ular)',
    'right ventric(?:le|ular)',
    'left atri(?:um|al)',
    'right atri(?:um|al)',
    'lv',
    'rv',
    'la',
    'ra',
    'lvot',
    'rvot',
    'septal',
    'lateral',
    'medial',
    'posterior',
    'basal',
    'mid',
    'internal',
    'global',
    'longitudinal',
    'free wall',
    'relative wall',
    'wall',
    'mitral inflow',
    'annular',
    'regurgitant',
    'regurgitation',
    'tr',
    'mr',
    'ar',
    'jet',
    'effective',
    'orifice',
    'pressure',
    'stroke',
    'biplane',
    'doppler',
    'vena contracta',
    'aortic root',
    'ascending aorta',
    'deceleration',
    'acceleration'
  );
  add(
    'MN',
    ['ASE2025', 'ASE2002', 'VA-EE'],
    {},
    'gradients?',
    'velocit(?:y|ies)',
    'area(?: index)?',
    'volumes?(?: index)?',
    'diameters?(?: index)?',
    'dimensions?',
    'mass(?: index)?',
    'ratio',
    'strain',
    'thickness',
    'width',
    'time',
    'half ?time',
    'regurgitant fraction',
    'fractional shortening',
    'fractional area change',
    'annular plane systolic excursion',
    'orifice'
  );
  add(
    'MA',
    ['ASE2025', 'VA-EE'],
    {},
    'ava ?i?',
    'avai',
    'mvai?',
    'tvai?',
    '(?:(?:lv|la|ra|rv|av|mv|tv|tr|mr|ar|aov|lvot|peak|mean|max(?:imum)?|transaortic|transmitral) )*(?:v ?max|vti|pg|mg|peak vel|vel)',
    '(?:(?:lvot|aov|av) )?(?:dvi|dimensionless (?:velocity )?index|velocity ratio)',
    'pht',
    'eroa?',
    'rvol',
    'lvidd',
    'lvids',
    'lvedd',
    'lvesd',
    'lvedvi?',
    'lvesvi?',
    'ivsd?',
    '(?:lv)?pwd?',
    'rwt',
    'lvmi?',
    'lavi?',
    'ravi?',
    'tapse',
    "(?:rv |tdi |tricuspid |lateral )?s'(?: wave| velocity)?",
    'fac',
    '(?:lv |rv )?gls',
    "(?:(?:average|averaged|mean|septal|medial|lateral|mitral) )?e\\/e'(?: ratio)?",
    '(?:(?:mitral|mv|lv) )?e\\/a(?: ratio)?',
    "(?:(?:average|averaged|septal|medial|lateral) )?e'",
    'dt',
    'e wave deceleration time',
    'ivrt',
    'svi?',
    'co',
    'bsa',
    'vena contracta',
    'vc',
    'heart rate',
    'hr'
  );
  add('MA', 'EG', {}, 'proximal isovelocity surface area', 'pisa radius'); // spelled as the ASE regurgitation figure EchoGuide shows
  // short forms of the ASE names above, as typed in many centres; read only with their number (EchoGuide's own)
  add('MA', 'EG', {}, 'ao', 'lvd[ds]', 'lvdd?\\/d?s', 'ivst', 'pwt', 'lad', 'trp?g', 'trv');
  add('F', 'EG', {}, '(?:by|from) (?:the )?(?:tr|tricuspid regurgitation|tricuspid regurgitant) jet'); // how an RVSP was got
  // frame words for a number, plain English: they say how sure or how it was got, not what it shows
  add(
    'F',
    'EG',
    {},
    'measuring',
    'approx\\.?',
    'around',
    'range',
    '(?:in|within) the range of',
    'in the range',
    'a range of',
    'range of',
    'which is',
    'which measures'
  );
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
  // ---- Dec 24 (second round): word order and plain words of European and dictated reports ----
  add('A', ['ASE2002', 'EG'], { a: 'wall' }, 'parietal thickness', 'thickness of the (?:lv |left ventricular )?walls?');
  add('A', 'EG', { a: 'sysfn' }, 'systolic pump function', 'global pump function', 'pumping function');
  add('A', 'EG', { a: 'longfn' }, 'longitudinal (?:systolic )?function'); // read for the RV only (reader.js); the LV's stays unread
  add('A', 'EG', { a: 'size' }, 'chambers? (?:sizes?|dimensions?)', 'chambers');
  add(
    'A',
    ['BRAZIL2019', 'EG'],
    { a: 'wma' },
    '(?:alterations?|abnormalit(?:y|ies)) (?:of|in) (?:the )?(?:segmental|regional) (?:contractility|wall motion|motion)'
  );
  for (const [w, sev] of [
    ['mild', 'mild'],
    ['moderate', 'moderate'],
    ['severe', 'severe'],
    ['mild to moderate', 'mild_moderate'],
    ['moderate to severe', 'moderate_severe']
  ])
    add('V', 'EG', { v: 'sev', sev }, `(?:in|to|of) (?:an? )?${w} degree`);
  if (ASKED[1])
    add(
      'V',
      ['BSE-CHD2022', 'CLINFORGE', 'EG'],
      { v: 'preserved' },
      '(?<=(?:function|contractility|performance)(?: is| was|:|,)? )(?:good|adequate|satisfactory)'
    );
  add('S', 'EG', { s: 'many', of: ['rv', 'ra'] }, 'right side (?:heart )?chambers', 'right side of the heart');
  add('S', 'EG', { s: 'many', of: ['lv', 'la'] }, 'left side (?:heart )?chambers', 'left side of the heart');
  add(
    'A',
    'EG',
    { a: 'quietok' },
    '(?:the )?rest of the (?:lv |left ventricular |left ventricle )?(?:wall )?(?:segments|walls) (?:are |is )?(?:contract|mov)(?:e|es|s|ing)? (?:normally|well)',
    '(?:the )?(?:other|remaining) (?:lv |left ventricular )?(?:wall )?(?:segments|walls) (?:are |is )?(?:contract|mov)(?:e|es|s|ing)? (?:normally|well)'
  );
  // "wall motion is normal except for akinesis of the apex": read only for wall motion (reader.js); anywhere else the sentence stays unread
  add('C', 'EG', { except: true }, 'except for', 'except', 'apart from', 'aside from', 'other than', 'with the exception of');
  add(
    'F',
    'EG',
    {},
    '(?:is |was |are )?(?:graded|classified|assessed|rated|judged|categori[sz]ed) as',
    'i would estimate',
    'we estimate',
    'i estimate',
    'demonstrates?',
    'exhibits?',
    'reveals?',
    'displays?',
    'directed (?:posteriorly|anteriorly|laterally|medially|centrally)',
    'posteriorly(?= directed)',
    'anteriorly(?= directed)',
    'tips?',
    '(?<=(?:cm|mm) )at the (?:level of the )?(?:aortic )?sinuses(?: of valsalva)?'
  );
  // ---- Dec 24: names for several structures at once, spread over each of them by spread() in reader.js, and adjective forms ----
  add('S', ['BSE-CHD2022', 'EG'], { s: 'many', of: ['lv', 'rv'] }, 'biventricular', 'bi ventricular', 'both ventricles', 'ventricles');
  add('S', 'EG', { s: 'many', of: ['lv', 'rv'] }, 'left and right ventric(?:les?|ular)', 'right and left ventric(?:les?|ular)');
  add('S', 'EG', { s: 'many', of: ['la', 'ra'] }, 'both atria', 'atria', 'bi atrial');
  add('S', 'EG', { s: 'many', of: ['la', 'ra'] }, 'left and right atri(?:a|um|al)', 'right and left atri(?:a|um|al)');
  add(
    'S',
    'EG',
    { s: 'many', of: ['lv', 'rv', 'la', 'ra'] },
    'all (?:the )?(?:four |4 )?(?:cardiac |heart )?chambers',
    '(?:cardiac|heart) chambers?',
    '(?:four|4) (?:cardiac |heart )?chambers'
  );
  add(
    'S',
    'EG',
    { s: 'many', of: ['rv', 'ra'] },
    'right (?:heart|sided|heart sided) (?:chambers|cavities)',
    'right (?:chambers|cavities|heart)'
  );
  add('S', 'EG', { s: 'many', of: ['lv', 'la'] }, 'left (?:heart|sided|heart sided) (?:chambers|cavities)', 'left (?:chambers|cavities)');
  add('A', ['VA-EE', 'EG'], { a: 'sysdys' }, 'dysfunction'); // "RV dysfunction", "mild LV dysfunction": systolic, as "LV dysfunction" was already read
  // "the mitral and tricuspid valves": the adjectives before it each name a valve; standing alone it is all four valves
  add('S', 'EG', { s: 'valves' }, 'valves', '(?:cardiac|heart) valves', 'all (?:the )?(?:four |4 )?(?:cardiac |heart )?valves');
  add('A', 'DHA-PI-6025.42', { a: 'stenosis' }, 'stenotic');
  add('A', ['ASE2002', 'EG'], { a: 'hyp' }, 'hypertrophied');
  add('A', 'EG', { two: ['sysfn', 'diast'] }, 'systolic and diastolic function', 'diastolic and systolic function');
  add('A', 'EG', { two: ['sysdys', 'diastdys'] }, 'systolic (?:or|and) diastolic dysfunction', 'diastolic (?:or|and) systolic dysfunction');
  add(
    'V',
    ['BSE-CHD2022', 'EG'],
    { v: 'nothyp' },
    'non hypertrophic',
    'non hypertrophied',
    'nonhypertrophied',
    'not hypertrophied',
    'not hypertrophic'
  );
  add('V', ['HEARTPORTAL', 'BSE-CHD2022'], { v: 'kin' }, 'hypokinesia', 'akinesia', 'dyskinesia');
  add('A', 'HEARTPORTAL', { a: 'sysdys', s: V('lv') }, 'global hypokinesia', 'global (?:left ventricular|lv) hypokinesia');
  add(
    'G',
    'EG',
    {},
    '(?:basal|base) to mid',
    'mid to apical',
    'mid to distal',
    'basal to apical',
    'distal',
    'basal and mid',
    'mid and apical'
  );
  add('G', 'EG', {}, 'inferior septum', 'anterior septum', 'inferoapical', 'anteroapical');
  add('V', 'EG', { v: 'normal' }, 'contracts? normally', 'contracting normally', 'moves? normally', 'moving normally');
  add('V', 'EG', { v: 'sev', sev: 'mild' }, 'only mild(?:ly)?');
  add('V', 'EG', { v: 'sev', sev: 'trace' }, 'only (?:trace|trivial|minimal)');
  add('A', 'EG', { a: 'quietok' }, 'otherwise (?:an? )?normal (?:study|echocardiogram|echo|examination)');
  add('C', 'EG', {}, 'due to', 'secondary to', 'as well as', 'along with', 'plus', 'while', 'whereas', '&');
  // a sentence about every segment, or about the segments not named before
  add(
    'A',
    'EG',
    { a: 'wmnone' },
    'all (?:the )?(?:lv |left ventricular )?(?:wall )?(?:segments|walls) (?:contract|move)(?:ing)? (?:normally|well)',
    'normal (?:wall )?motion (?:in|of) all (?:the )?(?:lv |left ventricular )?(?:wall )?(?:segments|walls)'
  );
  add(
    'A',
    'EG',
    { a: 'quietok' },
    '(?:all (?:the )?other|(?:all )?(?:the )?remaining) (?:lv |left ventricular )?(?:wall )?(?:segments|walls) (?:contract|move)(?:ing)? (?:normally|well)',
    'normal (?:wall )?motion (?:in|of) (?:all (?:the )?other|(?:all )?(?:the )?remaining) (?:lv |left ventricular )?(?:wall )?(?:segments|walls)'
  );
  add(
    'A',
    'EG',
    { a: 'valvesall', convention: 'no significant stenosis or regurgitation of any valve = no significant valve disease' },
    'no (?:hemodynamically |haemodynamically )?significant (?:valvular|valve) (?:stenosis|regurgitation)(?: or |\\/| and |, )(?:regurgitation|stenosis)',
    'no (?:hemodynamically |haemodynamically )?significant (?:stenosis|regurgitation)(?: or |\\/| and |, )(?:regurgitation|stenosis) of any (?:of the )?(?:cardiac |heart )?valves?',
    'no (?:hemodynamically |haemodynamically )?significant (?:stenotic|regurgitant)(?: or |\\/| and )(?:regurgitant|stenotic) (?:valve |valvular )?(?:lesions?|disease)',
    'no (?:hemodynamically |haemodynamically )?significant valv(?:e|ular) (?:abnormalit(?:y|ies)|lesions?|patholog(?:y|ies)|dysfunction)',
    'no (?:hemodynamically |haemodynamically )?relevant valv(?:e|ular)(?: heart)? (?:disease|lesions?|patholog(?:y|ies)|dysfunction)'
  );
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
  add(
    'V',
    'ASE2025',
    { v: 'sev', sev: 'trace', older: true },
    'trivial',
    'physiologic',
    'minimal(?! (?:inspiratory |respiratory |respirophasic )?(?:collapse|variation|variability|collapsibility))',
    'insignificant'
  );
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

  // ---------- Dec 24: valves, prostheses, aorta, septa, devices and other findings from published wording in many countries ----------
  // Vocabulary only, from guidelines, blank report forms and openly licensed code (never a patient's report). Each source id is in SOURCES;
  // the readings that need Atul's yes are listed in PROVENANCE.md. "EG" here = a plain-English form of a word that is already read.
  add('A', ['BSE-CHD2022', 'EACVI-VR2013', 'CLINFORGE'], { a: 'regurg' }, 'incompetence', 'regurg');
  add('A', 'HEARTPORTAL', { a: 'stenosis', s: V('tricuspid') }, 'ts');
  // a cause written in front of the lesion describes it and adds no reading ("severe calcific aortic stenosis")
  add(
    'A',
    'ASE-2017-REGURG',
    { a: 'regurg', s: V('mitral') },
    '(?:functional|ischa?emic|degenerative) (?:mitral (?:valve )?(?:regurgitation|insufficiency|incompetence)|mr)'
  );
  add(
    'A',
    ['ASE-2017-REGURG', 'BSE-TVPV2020'],
    { a: 'regurg', s: V('tricuspid') },
    '(?:functional|atriogenic) (?:tricuspid (?:valve )?(?:regurgitation|insufficiency|incompetence)|tr)'
  );
  add(
    'A',
    ['ASE2025', 'ASE-2017-REGURG'],
    { a: 'stenosis', s: V('aortic') },
    '(?:calcific|degenerative) (?:aortic (?:valve )?stenosis|as)'
  );
  add(
    'A',
    ['ASE2025', 'ASERHD2023'],
    { a: 'stenosis', s: V('mitral') },
    '(?:rheumatic|calcific|degenerative) (?:mitral (?:valve )?stenosis|ms)'
  );
  add('F', ['ASE-2017-REGURG', 'EACVI-VR2013'], {}, 'functional');
  add('V', ['CLINFORGE', 'JHUEXTRACT'], { v: 'sev', sev: 'trace', older: true }, 'physiological');
  add('V', 'STS-ACC-TVT-CODEBOOK', { v: 'sev', sev: 'trace', older: true }, 'trace/trivial', 'trivial/trace');
  add('V', 'BSE-AS2021', { v: 'sev', sev: 'severe', stenosis: true }, 'very severe'); // the vocabulary has no grade above severe
  add('V', 'ASE-2017-REGURG', { v: 'sev', sev: 'severe' }, 'acute severe');
  add(
    'V',
    ['AJ-TEMPLATES', 'BSE-ATH2025'],
    { v: 'neg', nosig: true },
    'no haemodynamically significant',
    'without (?:ha?emodynamically )?significant',
    'no evidence of (?:ha?emodynamically )?significant'
  );
  // leaflets and cusps
  add(
    'V',
    ['ASE-2002-REPORT', 'BSE-AS2021', 'EACVI-VR2013', 'ASERHD2023', 'EGYPT2024'],
    { v: 'abn', cause: null },
    '(?:reduced|decreased|restricted|limited) (?:(?:leaflet|cusp|valve) )?(?:excursion|motion|mobility|opening|movement|separation)',
    '(?:mildly|moderately|severely) (?:reduced|decreased|restricted) (?:(?:leaflet|cusp|valve) )?(?:excursion|motion|mobility|opening|movement)',
    '(?:leaflet |cusp )?restriction',
    'immobile'
  );
  add(
    'V',
    ['BSE-MV2021', 'ASERHD2023', 'WHF2023', 'EACVI-VR2013', 'ASE-2017-REGURG'],
    { v: 'abn', cause: null },
    'commissural fusion',
    '(?:both )?commissures (?:are )?fused',
    'fused commissures',
    'cusp thickening',
    'cusp prolapse',
    'leaflet prolapse',
    'flail leaflet',
    'irregular thickening',
    '(?:leaflet )?tethering',
    '(?:leaflet )?tenting',
    'coaptation (?:defect|gap)',
    'loss of coaptation',
    'leaflet elongation',
    'degenerative(?: changes?)?'
  );
  add('V', 'EG', { v: 'abn', cause: null }, 'calcifications', 'prolapsing', 'prolapses', 'prolapsed', 'degenerated');
  add('V', 'STS-ACC-TVT-CODEBOOK', { v: 'abn', cusp: true }, 'quadracuspid');
  add('F', ['BSE-AS2021', 'BSE-MV2021', 'ASE-2017-REGURG'], {}, 'raphe', 'scallops?', '(?:p|a)[123](?: (?:scallop|segment))?');
  add('S', ['NSW-RHD2019', 'WHF2023'], V('mitral'), 'amvl');
  add('V', 'BSE-CHD2022', { v: 'structnormal' }, 'thin and mobile', 'thin,? mobile');
  add('V', ['BSE-CHD2022', 'EG'], { v: 'opens' }, 'open well', 'opening well', '(?:opens?|opening) normally');
  add('V', ['BSE-CHD2022', 'EG'], { v: 'tri' }, 'tri-leaflet', '(?:has )?(?:three|3) (?:cusps|leaflets)', 'three cusped');
  // one structure that could not be seen: no finding stated (answer 18), with the British spelling and the plain forms
  add(
    'V',
    ['AJ-TEMPLATES', 'DHA-PI-6025.42', 'EG'],
    { v: 'notseen' },
    '(?:(?:is|was|are|were) )?not (?:(?:well|clearly|adequately|fully) )?visuali[sz]ed',
    '(?:(?:is|was|are|were) )?not (?:well|clearly|adequately) seen',
    '(?:(?:is|was|are|were) )?poorly (?:visuali[sz]ed|seen)'
  );
  add('A', ['AJ-TEMPLATES', 'EG'], { a: 'notseen' }, 'poor visualisation(?: of)?');
  // jet direction, timing and extent words: they change no reading
  add(
    'F',
    ['ASE-2002-REPORT', 'ASE-2017-REGURG', 'EACVI-VR2013', 'BSE-MV2021', 'WHF2023'],
    {},
    'wall-hugging',
    '(?:anterior|posterior|central|lateral|medial) jet(?: direction)?',
    'pan-?systolic',
    'pan-?diastolic',
    'holodiastolic',
    'mid-late systolic',
    '(?:involving |of )?both leaflets',
    'bi-leaflet',
    'mobile',
    'fusiform',
    'saccular'
  );
  // prostheses
  add(
    'A',
    ['ASE-2011-TRANSCATHETER', 'ASE-2019-PERCUT'],
    { a: 'prosthesis', s: V('aortic') },
    '(?:tavr|tavi)(?: valve| prosthesis| bioprosthesis)?',
    'transcatheter aortic valve(?: replacement| implantation| prosthesis| bioprosthesis)?',
    '(?:surgical )?aortic valve replacement'
  );
  add('A', 'ASE-2025-REPORT', { a: 'prosthesis', s: V('pulmonic') }, 'tpvr');
  add('A', 'ASE-2025-REPORT', { a: 'prosthesis', s: V('tricuspid') }, 'ttvr');
  add('O', 'ASE-2025-REPORT', {}, 'tmvr'); // like "mitral valve replacement" (Atul's terms, Dec 10): an other finding
  add('A', 'ASE-2025-REPORT', { a: 'prosthesis' }, 'transcatheter heart valve', 'thv');
  add(
    'V',
    ['ASE-2002-REPORT', 'ASE-2009-PROSTH', 'ASE-2024-PROSTH', 'ASE-2025-REPORT'],
    { v: 'prosth' },
    '(?:(?:stented|stentless|transcatheter|percutaneous|surgical) )?(?:(?:porcine|bovine|pericardial|bovine pericardial) )?(?:bioprosthetic|prosthetic|tissue)',
    'bovine pericardial',
    'transcatheter',
    'valve-in-valve(?: transcatheter)?',
    'valve-in-ring',
    '(?:single )?tilting dis[ck](?: mechanical)?',
    'caged-ball',
    'ball-and-cage',
    '(?:(?:stented|stentless) )?xenograft'
  );
  add('V', 'JCS2021', { v: 'abnfn' }, 'dysfunctional', 'dysfunctioning');
  add(
    'V',
    ['ASE-2002-REPORT', 'EG'],
    { v: 'normfn' },
    '(?:is )?functioning well',
    'well functioning',
    'functions (?:normally|well)',
    'with normal prosthetic (?:valve )?function'
  );
  const BRAND =
    '(?:sapien(?: 3)?|evolut(?: r| pro| fx)?|corevalve|navitor|harmony|st jude medical|carpentier-edwards|starr-edwards|bjork-shiley|medtronic (?:hall|freestyle))';
  add('F', 'EG', {}, '(?:by|based on|using) (?:the )?(?:indexed )?(?:lv |left ventricular |chamber )?volumes?'); // how it was measured, not a size
  add('F', ['ASE-2009-PROSTH', 'ASE-2011-TRANSCATHETER', 'ASE-2024-PROSTH'], {}, `(?:(?:#|size )?\\d\\d(?:\\.\\d)?[ -]?mm )?${BRAND}`);
  add(
    'F',
    'EG',
    {},
    '(?:#|size )?\\d\\d(?:\\.\\d)?[ -]?mm(?= (?:stented|stentless|mechanical|bioprosthe|prosthe|tissue|transcatheter|bileaflet|porcine|bovine|tavr|tavi|st jude|carpentier))',
    'in situ',
    'well positioned'
  ); // the size printed in front of a prosthesis names the valve, it is not a finding
  add(
    'O',
    ['ASE-2009-PROSTH', 'ASE-2019-PERCUT', 'ASE-2024-PROSTH', 'JCS2021', 'BRAZIL2019'],
    {},
    '(?:para|peri)-?valvular (?:leak|leakage|regurgitation)s?',
    '(?:peri|para)-?prosthetic (?:leak|leakage|regurgitation)s?',
    'pvl',
    'patient-prosthesis mismatch',
    'prosthesis-patient mismatch',
    'structural valve (?:dysfunction|deterioration)',
    'annular dehiscence',
    'device malposition',
    'mobile strands',
    'ring abscess'
  );
  // repairs and closure devices, like Atul's terms of Dec 10 (mitral valve repair, MitraClip): other findings
  add(
    'O',
    ['NCDR-TVT-2.0', 'ASE-2011-TRANSCATHETER', 'ASE-2019-PERCUT', 'ASE-2025-REPORT', 'EGYPT2024'],
    {},
    'annuloplasty(?: band)?',
    '(?:mitral|tricuspid) (?:valve )?(?:annuloplasty )?(?:ring|band)',
    '(?:leaflet|edge-to-edge|mitral) clips?',
    '(?:transcatheter )?edge-to-edge (?:mitral valve )?repair',
    '(?:tricuspid|aortic|pulmonic|pulmonary) valve repair',
    'double orifice mitral valve',
    'balloon (?:aortic|mitral) valv(?:uloplasty|otomy)',
    'laao(?: device)?',
    '(?:(?:left atrial appendage|laa|septal|asd|pfo) )?(?:occluder|occlusion device|closure device)'
  );
  // annulus and chords: other findings, like "mitral annular calcification" and "mitral valve annular dilation"
  add(
    'O',
    ['ASE-2002-REPORT', 'BSE-TVPV2020', 'BSE-MV2021', 'EGYPT2024', 'WHF2023', 'DICOM-CID3728'],
    {},
    '(?:(?:mitral|tricuspid|aortic|pulmonary|pulmonic) )?annular (?:dilatation|dilation|enlargement)',
    'dilated (?:(?:mitral|tricuspid|aortic) )?annulus',
    '(?:mitral|tricuspid|aortic) annulus (?:is |appears )?dilated',
    '(?:(?:heavily|severely|moderately|mildly) )?calcified (?:(?:mitral|aortic|tricuspid) )?annulus',
    '(?:mitral|aortic|tricuspid) annulus (?:is |appears )?(?:(?:heavily|severely|moderately|mildly) )?calcified',
    '(?:mitral|tricuspid) annulus calcification',
    'chordal (?:thickening|fusion|shortening|rupture)',
    'thickened chordae',
    'ruptured chordae',
    'papillary muscle dysfunction',
    'subvalvular disease'
  );
  // the aorta: names of its levels and "aneurysm(al)", read as dilated with no grade (ASE-2015-AORTA: enlarged to aneurysm size)
  add(
    'S',
    ['BSE-MD2020', 'ASE-2015-AORTA', 'HEARTPORTAL'],
    { s: 'aorta', level: 'ascending' },
    '(?:proximal |tubular |mid )?ascending (?:thoracic )?aorta',
    'tubular (?:portion|segment) of the (?:ascending )?aorta'
  );
  add(
    'S',
    ['NZ-MD2019', 'BSE-MD2020'],
    { s: 'aorta', level: 'root' },
    'sov',
    '(?:aorta|aortic root) at the (?:level of the )?sinus(?:es)? of valsalva',
    'aortic sinus(?:es)?'
  );
  add('S', ['BSE-MD2020', 'EG'], { s: 'aorta', level: 'arch' }, 'transverse aortic arch', 'transverse arch', 'arch');
  add(
    'S',
    ['BSE-MD2020', 'ASE-2015-AORTA'],
    { s: 'nd' },
    'sinotubular junction',
    'sino-tubular junction',
    'stj',
    '(?:proximal )?descending (?:thoracic )?aorta',
    '(?:proximal )?abdominal aorta'
  ); // no level of their own in the vocabulary: normal states nothing to compare, anything else stays unread
  const AO = { s: 'aorta', level: 'aorta' };
  add('A', ['HEARTPORTAL', 'EG'], { a: 'size', s: AO }, 'aortic (?:size|dimensions?|diameters?|calibre|caliber)');
  add('A', ['BSE-AR2025', 'EACVI-REP2017'], { a: 'dilatation', s: AO }, 'aortic (?:dilatation|dilation|enlargement|ectasia)');
  add('A', 'ASE-2015-AORTA', { a: 'dilatation' }, 'aneurysmal (?:dilatation|dilation)');
  add('V', 'ASE-2015-AORTA', { v: 'dil' }, 'aneurysmally dilated');
  for (const [l, w] of [
    ['ascending', ['ascending']],
    ['root', ['root']],
    ['arch', ['arch']]
  ])
    for (const x of w) {
      const nm = x === 'ascending' ? 'ascending aorta' : `aortic ${x}`,
        aj = x === 'ascending' ? 'ascending aortic' : `aortic ${x}`;
      // not after "no", "of", "without" or "any": "no aortic root aneurysm" is an absent finding, not a normal size
      add(
        'A',
        ['ASE-2015-AORTA', 'EG'],
        { a: 'dilatation', s: { s: 'aorta', level: l } },
        `(?<!\\b(?:no|of|without|any)\\s+)${aj} aneurysm`,
        `(?<!\\b(?:no|of|without|any)\\s+)aneurysm of the ${nm}`,
        `(?<!\\b(?:no|of|without|any)\\s+)aneurysmal ${nm}`,
        `${nm} (?:is |appears )?aneurysmal`
      );
    }
  add(
    'O',
    ['ASE-2015-AORTA', 'ASE-2016-EMBOLISM', 'ASE-2002-REPORT', 'BSE-CHD2022'],
    {},
    '(?:(?:calcified|layered|protruding|complex|mobile) )?(?:atheromatous )?plaques?',
    '(?:dissection|intimal) flap',
    'entry tear',
    'false lumen',
    'penetrating (?:aortic |atherosclerotic )?ulcer',
    'intramural haematoma',
    'type (?:a|b) (?:aortic )?dissection',
    'pseudocoarctation',
    'coa',
    'coarctation (?:is )?(?:seen|noted|detected)'
  );
  add(
    'A',
    'BSE-CHD2022',
    { a: 'quietok' },
    '(?:unobstructed (?:aortic )?arch|(?:left-sided )?(?:aortic )?arch (?:is )?unobstructed|left-sided (?:aortic )?arch)'
  );
  add('S', ['DICOM-PS3.16-ECHO', 'EG'], { s: 'pa' }, 'main pa', '(?:branch )?pulmonary arteries');
  // septa: an intact septum states no finding, like a normal one
  const SEP = '(?:ias|ivs|inter-?atrial septum|inter-?ventricular septum|atrial septum|ventricular septum)';
  add(
    'S',
    ['BSE-CHD2022', 'CLINFORGE', 'EAE-REP2008'],
    { s: 'nd' },
    'ias',
    'inter-atrial septum',
    'inter-ventricular septum',
    'ventricular septum'
  );
  add(
    'A',
    ['BSE-CHD2022', 'CLINFORGE', 'EAE-REP2008'],
    { a: 'quietok' },
    `intact ${SEP}(?:(?: and |, | ?/ ?)(?:the )?${SEP})?`,
    `${SEP}(?:(?: and |, | ?/ ?)(?:the )?${SEP})? (?:(?:is|are|appears?|was|were) )?intact`,
    '(?:inter-?atrial|atrial) and (?:inter-?ventricular|ventricular) sept(?:um|a) (?:(?:is|are|appears?) )?intact',
    'intact (?:inter-?atrial|atrial) and (?:inter-?ventricular|ventricular) sept(?:um|a)'
  );
  const LOC =
    '(?:rv|ra|lv|la|laa|right ventricle|right atrium|left ventricle|left atrium|right heart|left atrial appendage|right heart chambers|(?:lv|left ventricular) apex|right-sided chambers)';
  const CH =
    '(?:lv|rv|la|ra|laa|left ventricular|right ventricular|left atrial|right atrial|left atrial appendage|intracardiac|intracavitary|mural|(?:(?:lv|left ventricular) )?apical)';
  add(
    'O',
    ['CLINFORGE', 'HEARTPORTAL', 'JCS2021', 'BRAZIL2019', 'CAREPULSE'],
    {},
    'clots?',
    `${CH} (?:thromb(?:us|i)|clots?)`,
    `(?:thromb(?:us|i)|clots?) in (?:the )?${LOC}`
  );
  add(
    'O',
    ['CLINFORGE', 'BSE-CHD2022', 'BSE-MV2021', 'ASE-2016-EMBOLISM', 'JCS2021'],
    {},
    'septal defects?',
    '(?:inter-?atrial|ias|ivs|inter-?ventricular) (?:septal )?defects?',
    '(?:ias|inter-?atrial septal) aneurysm',
    'aneurysmal (?:inter-?atrial|atrial) septum',
    'shunting',
    '(?:intracardiac |cardiac )?tumou?rs?',
    '(?:intra)?cardiac mass(?:es)?',
    'papillary fibroelastoma',
    'sludge',
    'spontaneous echocardiographic contrast'
  );
  // septal motion, outflow obstruction and normal variants
  add(
    'O',
    ['ASE-2002-REPORT', 'ASE-2015-CHAMBER', 'ASE-2022-HCM', 'BSE-HCM2021', 'NHLBI-SCDIC-FORM', 'JHUEXTRACT', 'HEARTPORTAL'],
    {},
    'd-shaped (?:inter-?ventricular septum|ventricular septum|lv|left ventricle)',
    'flattened (?:inter-?ventricular |ventricular )?septum',
    '(?:inter-?ventricular )septal flattening',
    'septal (?:flash|beaking)',
    'apical rocking',
    'bowed (?:inter-?atrial|atrial) septum',
    'lvoto',
    '(?:resting |dynamic )?(?:lvot|(?:lv|left ventricular) outflow(?: tract)?) obstruction',
    '(?:intra-?cavity|intracavitary|mid-?cavity|midventricular) obstruction',
    'leaflet-septal contact'
  );
  add(
    'O',
    ['ASE-2002-REPORT', 'ASE-2019-TTE', 'BSE-ATH2025', 'BSE-DCM2017', 'ASE-2018-UEA', 'BSE-DCM2017'],
    {},
    'prominent eustachian valve',
    'eustachian ridge',
    'moderator band',
    'thebesian valve',
    'dilated coronary sinus',
    'non-?compaction(?: cardiomyopathy)?',
    'hypertrabeculation',
    'dilated cardiomyopathy'
  );
  // leads, lines and support devices, with where they lie
  const LEAD = '(?:pacemaker|pacer|pacing|permanent pacemaker|icd|device) (?:wires?|leads?)';
  add(
    'O',
    ['ASE-2002-REPORT', 'NCDR-TVT-2.0', 'ASE-2025-REPORT'],
    {},
    LEAD,
    `(?:${LEAD}|(?:venous )?catheter) (?:(?:is|are|was|were) )?(?:(?:seen|noted|visuali[sz]ed|present|identified) )?in (?:the )?${LOC}`,
    'permanent pacemaker',
    'iabp',
    'va-ecmo',
    'outflow graft',
    'inflow cannula',
    'bilateral pleural effusions?'
  );
  // measurement names
  add(
    'M',
    ['BSE-AS2021', 'BSE-TVPV2020', 'BSE-MV2021', 'ASE-2019-PERCUT', 'CLINFORGE', 'TAIWAN2025', 'ASE-2009-PROSTH'],
    {},
    'mean avg',
    'av vmax',
    'avai',
    'indexed (?:ava|aortic valve area|eoa)',
    '(?:(?:peak|mean|maximum) )?transvalvular gradients?',
    'mean grad',
    'peak grad',
    'tenting (?:area|height)',
    'coaptation (?:height|length|depth)',
    'flail gap',
    'qp:qs'
  );
  // everyday words around these findings
  add(
    'F',
    ['CLINFORGE', 'ASE-2025-REPORT', 'EG'],
    {},
    'documented',
    'identified',
    'found',
    'demonstrated',
    'evident',
    'appreciated',
    'visuali[sz]ed',
    'on',
    'across',
    'within',
    'has',
    'have',
    'also',
    'only',
    'at the level of',
    'in (?:severity|degree|appearance|nature)',
    'degree of',
    'diffusely',
    'focally',
    'diffuse',
    'focal',
    'heavily',
    'densely',
    '(?:by|on|with) (?:colou?r )?(?:flow )?doppler(?: imaging)?',
    'colou?r(?: flow)?(?: doppler)?'
  );
  add(
    'C',
    ['HEARTPORTAL', 'ASE-2025-REPORT', 'EG'],
    {},
    'due to',
    'related to',
    'secondary to',
    'because of',
    'resulting in',
    'leading to',
    'causing',
    'accompanied by',
    'along with',
    'together with',
    'as well as',
    'in addition to',
    'however',
    'although',
    'though',
    'while',
    'whilst',
    'whereas',
    'which',
    '&'
  );
  // whole-valve statements
  add(
    'A',
    ['BSE-CHD2022', 'EG'],
    { a: 'valvesall' },
    'no (?:ha?emodynamically )?significant valv(?:e|ular) (?:abnormalit(?:y|ies)|lesions?|dysfunction|stenosis or regurgitation|regurgitation or stenosis|stenosis or insufficiency)',
    'no ha?emodynamically significant valv(?:e|ular)(?: heart)? disease'
  );

  // Dec 24, after the first scoring round: short and plain forms of words already read (EG), and names from the same sources
  add('V', ['ASE-2002-REPORT', 'EG'], { v: 'opens' }, '(?:normal|good) (?:(?:leaflet|cusp|valve) )?(?:excursion|mobility|opening)');
  add('A', 'EG', { a: 'size' }, 'calib(?:re|er)');
  add('V', 'EG', { v: 'normal' }, 'unremarkable');
  add('V', 'EG', { v: 'sev', sev: 'moderate' }, 'mod');
  add('V', 'EG', { v: 'sev', sev: 'severe' }, 'sev');
  add('V', 'EG', { v: 'sev', sev: 'mild_moderate' }, 'mild(?:-| to |-to-)mod');
  add('V', 'EG', { v: 'sev', sev: 'moderate_severe' }, 'mod(?:-| to |-to-)sev');
  add('S', ['ASE2025', 'EG'], { s: 'aorta', level: 'root' }, 'ao root', 'root');
  add('S', ['ASE2025', 'EG'], { s: 'aorta', level: 'ascending' }, 'asc aorta', 'asc ao', 'ascending ao');
  add('M', 'ASE-2017-REGURG', {}, 'eroa', 'ero', 'rvol', 'vc');
  add('A', 'EG', { a: 'stenosis' }, 'stenotic', 'stenosed'); // "severely stenotic" = severe stenosis; "not stenotic" stays unread (Atul, Dec 7): "not" is no known word
  add('F', 'EG', {}, 'aspect', 'i see', 'graded(?: as)?');
  add('C', 'EG', {}, 'w/', 'accompanies', 'accompanying');
  add(
    'O',
    ['ASE-2002-REPORT', 'EAE-REP2008'],
    {},
    '(?:paradoxical|abnormal) (?:ivs|(?:inter-?)?ventricular septal|septal) motion',
    '(?:ivs|septal) motion (?:is |appears )?(?:paradoxical|abnormal)'
  );

  // ---- Dec 24, second round: pericardium, IVC, diastolic function, prostheses, RVSP wording (conventions in PROVENANCE.md) ----
  add(
    'F',
    'EG',
    {},
    'amount of',
    'amounts of',
    'max',
    'maximum',
    'maximal',
    'up to',
    'posteriorly',
    'anteriorly',
    'laterally',
    'inferiorly'
  );
  add('F', 'EG', {}, '(?:posterior|anterior|lateral|adjacent) to the (?:lv|rv|left ventricle|right ventricle|heart)', 'around the heart');
  add('S', 'EG', { s: 'peri' }, 'pericardial space', 'pericardial sac');
  add('V', ['MEDSPACY', 'EG'], { v: 'neg' }, 'free of', 'no signs? of', 'without signs? of', 'without any signs? of');
  add(
    'A',
    ['ECHOSIM', 'EG'],
    { a: 'tamponade' },
    'tamponade signs?',
    '(?:echo |echocardiographic )?(?:signs?|features) of (?:cardiac )?tamponade(?: physiology)?'
  );
  add('A', ['HEARTPORTAL', 'EG'], { a: 'hdcomp' }, 'ha?emodynamic (?:effect|compromise|embarrassment|consequences?)'); // read only as absent
  add(
    'O',
    'ASE-2013-PERICARDIAL',
    {},
    '(?:ra|rv|right atrial|right ventricular)(?:(?: and | or |/)(?:ra|rv|right atrial|right ventricular))? (?:(?:early |late )?(?:diastolic|systolic) )?collapse'
  );
  add('V', ['ASE-2013-PERICARDIAL', 'CLINFORGE'], { v: 'pleth' }, 'plethoric', 'plethora'); // the IVC: dilated and hardly collapsing
  add(
    'V',
    'EG',
    { v: 'nocoll' },
    'not collapsing',
    '(?:does|did) not collapse',
    'non collaps(?:ing|ible)',
    'noncollaps(?:ing|ible)',
    'not collapsible',
    'fails to collapse'
  );
  add('V', 'EG', { v: 'coll' }, 'collapsing well', 'collapses well', 'collapsible', 'collapsing normally', 'collapses normally');
  add('V', 'EG', { v: 'grade', n: 1, dd: true }, 'grade (?:1|i) lvdd'); // a grade cannot belong to a diameter: here LVDD is diastolic dysfunction
  add('V', 'EG', { v: 'grade', n: 2, dd: true }, 'grade (?:2|ii) lvdd');
  add('V', 'EG', { v: 'grade', n: 3, dd: true }, 'grade (?:3|iii) lvdd');
  add('V', 'EG', { v: 'normfn' }, 'normo ?function(?:ing|al)', 'normal functioning', 'functions normally');
  add('A', 'EG', { a: 'prosthesis', need: true, s: V('aortic') }, 'avr'); // read only beside bioprosthetic, mechanical, tissue or its function
  add('A', 'EG', { a: 'prosthesis', need: true, s: V('mitral') }, 'mvr');
  add('A', 'EG', { a: 'ph' }, 'pulmonary hpt', 'pulmonary ht');
  add(
    'A',
    ['CLINFORGE', 'BSE-CHD2022'],
    { a: 'quietok' },
    '(?:ias|(?:inter)?atrial septum) ?(?:/|and|&|,) ?(?:ivs|(?:inter)?ventricular septum) ?:? ?(?:is |are |both |appear )?intact',
    'intact (?:ias|(?:inter)?atrial septum) ?(?:/|and|&) ?(?:ivs|(?:inter)?ventricular septum)',
    'intact (?:septa|(?:inter)?atrial and (?:inter)?ventricular septa)'
  );
  add(
    'O',
    ['ASE2002', 'EG'],
    {},
    '(?:ivs|septal|interventricular septal|interventricular septum) motion is (?:paradoxical|abnormal|dyskinetic)',
    'motion of the (?:ivs|interventricular septum) is (?:paradoxical|abnormal|dyskinetic)'
  );
  // Atul (Dec 3): "insufficient tricuspid regurgitation to determine pulmonary pressure or a similar phrase", more shapes
  add(
    'A',
    'EG',
    { a: 'rvspna' },
    '(?:insufficient|inadequate|incomplete|poor|weak) (?:doppler )?(?:signal|jet|envelope|trace)(?: quality)? (?:to|for) (?:reliably )?(?:determine|estimate|estimation of|assess|assessment of|calculate|calculation of|measure|measurement of) (?:the )?(?:pulmonary (?:artery |arterial )?(?:systolic )?pressures?|s?pap|pasp|rvsp|pa (?:systolic )?pressures?|(?:rv|right ventricular) systolic pressure)',
    '(?:the )?(?:regurgitant )?(?:jet|signal|envelope) (?:is|was) (?:insufficient|inadequate|not adequate|not sufficient|too weak) (?:to|for) (?:reliably )?(?:determine|estimate|estimation of|assess|assessment of|calculate|calculation of|measure|measurement of) (?:the )?(?:pulmonary (?:artery |arterial )?(?:systolic )?pressures?|s?pap|pasp|rvsp|pa (?:systolic )?pressures?|(?:rv|right ventricular) systolic pressure)',
    '(?:insufficient|inadequate) (?:tr|tricuspid regurgitation|tricuspid regurgitant)(?: jet| signal| envelope)? for (?:pulmonary (?:artery |arterial )?(?:systolic )?pressures?|s?pap|pasp|rvsp|pa (?:systolic )?pressures?|(?:rv|right ventricular) systolic pressure) (?:estimation|assessment|calculation|measurement)'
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

  // ---------- whole lines (Dec 24, 2026): rhythm, limits, comparison, technique ----------
  // Kind L: a whole line, or a whole part between commas, that must match from its first to its last word. LT: words of a line that only
  // says how the study was done. LM: short measurement names that count only in a line of nothing but measurements. Read by line() in
  // reader.js, only when the grammar could not read the sentence.
  {
    const DUR =
      '(?:,? *(?:throughout|during|at the time of)(?: (?:the|this))?(?: (?:entire|whole))?(?: (?:study|scan|examination|exam|echo|echocardiogram|recording|test|imaging|acquisition))?)';
    const RATE =
      "(?:,? *(?:(?:with|at) )?(?:an? )?(?:(?:controlled|average|mean|ventricular|heart|resting) )*(?:rate|hr|frequency)(?: (?:of|is|was|approximately|about|around))*[ :=~]*\\d+(?: *(?:-|–|to) *\\d+)?(?:'?s)?(?: *(?:bpm|\\/ ?min(?:ute)?|per minute|beats per minute|beats\\/min))?|,? *(?:at )?\\d+(?: *(?:-|–|to) *\\d+)? *(?:bpm|\\/ ?min))?";
    const RHY = "(?:the )?(?:(?:cardiac|heart|underlying|patient'?s|ecg|baseline) )?rhythm(?: (?:is|was|shows|showed))?[ :=-]*(?:in )?";
    const PT = '(?:the )?(?:patient|pt)(?: (?:is|was|remained))? in ';
    const CTRL = '(?: with (?:a )?(?:well )?controlled (?:ventricular )?(?:rate|response))?';
    const AF = ASKED[24] ? '(?:af|atrial fibrillation)' : 'atrial fibrillation';
    const RHYAF = `(?:${RHY}|(?:the )?(?:rhythm on (?:the )?)?(?:ecg|ekg|electrocardiogram)(?: (?:tracing|monitor))?(?: (?:is|was|shows|showed))?[ :=-]*(?:in )?)`; // Dec 26: also the rhythm on the ECG, and "underlying rhythm: AF", as V2.1 reads them
    add(
      'L',
      ['ASE2025', 'EGYPT2024', 'EG'],
      { d: 'rhythm', v: 'af' },
      `(?:in )?${AF}${CTRL}(?=[ ,]*(?:with|at|rate|hr|heart|\\d))${RATE}${DUR}?`,
      `${RHYAF}${AF}${CTRL}${DUR}?${RATE}${DUR}?`,
      `${PT}${AF}${CTRL}${DUR}?${RATE}${DUR}?`,
      `(?:in )?${AF}${CTRL}${RATE}${DUR}${RATE}`,
      `(?:in )?${AF} on (?:the )?(?:ecg|ekg|electrocardiogram)`,
      `(?:all )?(?:measurements|values)(?: (?:are|were))? averaged over (?:\\d+|several|multiple|three|five|ten)(?: (?:consecutive|cardiac))? (?:beats|cycles) (?:in|due to|because of) ${AF}`,
      `(?:the )?(?:study|scan|exam|examination|echo|echocardiogram) was performed (?:with the patient )?in ${AF}`
    );
    const SR = '(?:(?:normal|regular) )?(?:sinus rhythm|sinus|sr|nsr)';
    add(
      'L',
      ['ASE2025', 'EGYPT2024', 'EG'],
      { d: 'rhythm', v: 'sinus' },
      `${RHYAF}${SR}${DUR}?${RATE}${DUR}?`,
      `${PT}${SR}${DUR}?${RATE}${DUR}?`,
      `(?:ecg|ekg)(?: (?:shows|showed))?[ :=-]*${SR}${RATE}`,
      `(?:in )?(?:(?:normal|regular) )?sinus rhythm on (?:the )?(?:ecg|ekg|electrocardiogram)`,
      `(?:in )?(?:(?:normal|regular) )?sinus rhythm${DUR}?${RATE}${DUR}?`,
      `(?:in )?(?:sr|nsr)${DUR}${RATE}`,
      `(?:in )?(?:sr|nsr)(?=[ ,]*(?:with|at|rate|hr|heart|\\d))${RATE}`
    );
    add(
      'L',
      ['ASE2025', 'BSE-ATH2025', 'EG'],
      { d: 'rhythm', v: 'stated' },
      `(?:${RHY}|${PT})?(?:an? )?(?:(?:ventricular|atrial|av|sequential|dual chamber) )*paced(?: rhythm)?${DUR}?${RATE}${DUR}?`,
      `(?:${RHY}|${PT})(?:atrial flutter|(?:sinus )?(?:tachycardia|bradycardia)|junctional(?: rhythm)?)${DUR}?${RATE}${DUR}?`,
      `sinus (?:tachycardia|bradycardia)${DUR}?${RATE}${DUR}?`,
      `(?:(?:frequent|occasional|multiple|some) )?(?:(?:ventricular|atrial|supraventricular) )?(?:ectopics|ectopic beats|ectopy)(?: (?:were|was|are))?(?: (?:noted|seen|observed|present))?${DUR}?`
    );
    add(
      'L',
      ['ASE-2002-REPORT', 'EG'],
      { d: 'other', v: 'stated' },
      '(?:a )?(?:pacing|pacemaker|icd) (?:wires?|leads?|electrodes?)(?: (?:is|are|was|were))?(?: (?:noted|seen|present|visuali[sz]ed|in situ))?(?: in (?:the )?right (?:heart|ventricle|atrium|sided chambers))?'
    );
    // limits: the cause adds nothing, whatever it is (habitus, lung disease, ventilation, position ...)
    const LOW =
      '(?:technically )?(?:(?:very|extremely|quite|somewhat) )?(?:poor|limited|suboptimal|sub optimal|difficult|inadequate|challenging|restricted|incomplete)';
    const VIEW =
      '(?:(?:acoustic|echo|echocardiographic|apical|parasternal|subcostal|suprasternal|imaging|image|study|scan|transthoracic|tte|ultrasound|2d|endocardial(?: border)?) )*(?:windows?|views?|images?|imaging|quality|study|studies|scan|examination|exam|echo|echocardiogram|tte|visuali[sz]ation|definition|access)';
    const WHY =
      "(?:,? *(?:due to|because of|owing to|secondary to|related to|in view of|given|as|from|with|in) (?:(?:the|an?|patient'?s?|pt'?s?|large|increased|high|raised|severe|known|marked|chronic|poor|narrow|mechanical|recent|left|and|or|to|on|unable|inability|could|not|cannot|be|lie|lying|turn|turned|turning|roll|side|flat|supine|positioning|positioned|position|body|habitus|obesity|obese|bmi|copd|emphysema|hyperinflated|hyperinflation|lungs?|chest|wall|disease|gas|interference|ventilation|ventilated|ventilator|intubated|intubation|breathless|breathlessness|tachycardia|tachypnoea|bandages?|dressings?|drains?|surgery|postoperative|post|operative|breast|implants?|deformity|scoliosis|pectus|excavatum|rib|spaces?|movement|motion|cooperation|agitation|is|was|of|by|mobility) ?)+)?";
    const PRE = '(?:(?:this is|this was|there (?:is|are|was|were)|overall|an?|the|bedside|portable|urgent|emergency) )*';
    add(
      'L',
      ['ASE-2011-LABOPS', 'BSE-MD2020', 'IAC-ADULT-2025', 'EG'],
      { d: 'limitation', v: 'stated' },
      `${PRE}${LOW} ${VIEW}${WHY}`,
      `${PRE}${VIEW}(?: (?:is|are|was|were))? ${LOW}${WHY}`,
      `${PRE}${VIEW}(?: (?:is|are|was|were))? limited by ${WHY.slice(WHY.indexOf('(?:(?:the|'), -2)}`,
      `${PRE}${LOW} (?:bedside|portable|urgent|emergency) ${VIEW}${WHY}`
    );
    // comparison with an earlier study: nothing of this study is taken from the line
    const AGO =
      '(?:(?: (?:of|from|dated|on|performed|done|in|at))*(?: (?:\\d{1,4}[\\d\\/.-]*|jan\\w*|feb\\w*|mar\\w*|apr\\w*|may|jun\\w*|jul\\w*|aug\\w*|sep\\w*|oct\\w*|nov\\w*|dec\\w*|one|two|three|four|five|six|a|last|days?|weeks?|months?|years?|ago|earlier))+)?';
    const OLD = `(?:the |a |any |her |his |their )?(?:(?:most recent|last|recent) )?(?:prior|previous|earlier|last|most recent)(?: (?:transthoracic|outside|resting|baseline|available))*(?: (?:study|studies|echo|echos|echocardiogram|echocardiograms|tte|exam|examination|reports?|scan|findings|imaging))?${AGO}`;
    const NOCH =
      'no (?:(?:significant|major|relevant|interval|real|important|other) )*changes?(?: (?:is|are|was|were|has been|have been))?(?: (?:seen|noted|observed|found))?';
    const VS = '(?:from|since|versus|vs|than|(?:when |as )?compared (?:with|to)|in comparison (?:with|to))';
    add(
      'L',
      ['ASE2025', 'ASE-2011-LABOPS', 'IAC-ADULT-2025', 'BSE-MD2020', 'EG'],
      { d: 'comparison', v: 'stated' },
      `(?:when |as |in )?compar(?:ed|ison|ing) (?:with|to) ${OLD}(?:,? *(?:there (?:is|are|was|were|has been|have been) )?${NOCH})?`,
      `(?:there (?:is|are|was|were|has been|have been) )?${NOCH} ${VS} ${OLD}`,
      `(?:the )?(?:findings|appearances|results|study)(?: (?:are|is|were|was|remain|remains))? (?:(?:essentially|largely|broadly) )?(?:unchanged|similar|stable|the same) ?(?:${VS}|to|as|with) ${OLD}`,
      '(?:no )?(?:previous|prior|earlier) (?:study|studies|echo|echos|echocardiograms?|tte|exam|examination|reports?|scans?|images|imaging)(?: (?:is|are|was|were))?(?: not)?(?: (?:available|found|on file))(?: for (?:direct )?(?:comparison|review))?',
      `(?:the )?(?:(?:aortic|mitral|tricuspid|pulmonary|pulmonic|prosthetic|transvalvular|mean|peak|valve|lv|left ventricular|rv|right ventricular) )*(?:gradients?|velocity|velocities|dimensions?|volumes?|valve area)(?: (?:has|have|is|are))? (?:(?:slightly|significantly|mildly) )?(?:increased|decreased|progressed|unchanged|stable|similar|higher|lower|remained (?:stable|unchanged)) ${VS} ${OLD}`
    );
    // the whole study
    const TEST =
      '(?:(?:resting|transthoracic|adult|2d|two dimensional|echocardiographic|echo) )*(?:echocardiogram|echo|study|tte|examination|exam|scan)';
    add(
      'L',
      ['ASE2025', 'EG'],
      { d: 'global', v: 'normal' },
      `(?:overall,? )?(?:(?:this is|this was) )?(?:an? )?(?:(?:completely|entirely) )?normal ${TEST}`,
      `(?:the |this )?${TEST} (?:is |was )?(?:(?:completely|entirely) )?(?:within (?:the )?normal limits|normal)`
    );
    // contrast given: an other finding, as Atul's own template line "Intravenous echo contrast was used" (Dec 3)
    add(
      'L',
      ['ASE-2018-UEA', 'EG'],
      { d: 'other', v: 'stated' },
      '(?:(?:intravenous|iv) )?(?:(?:echo|ultrasound) )?(?:definity|luminity|lumason|optison|sonovue|contrast|(?:ultrasound )?enhancing agent)(?: agent| contrast)?(?: \\d+(?:\\.\\d+)? ?mls?)?(?: (?:iv|intravenously))?(?: (?:was|were))? (?:given|used|administered|injected)(?: (?:iv|intravenously))?(?: for (?:lv|left ventricular|endocardial(?: border)?) (?:opacification|definition|delineation))?'
    );
    add(
      'L',
      ['AJ-FINDINGCODES', 'EG'],
      { quiet: true },
      '(?:there (?:was|were) )?(?:no|without|with no) (?:(?:immediate|adverse|contrast related) )*(?:complications?|reactions?|events?|side effects?)(?: (?:was|were) (?:noted|seen|observed))?',
      '(?:the )?(?:patient|procedure|study|contrast)(?: was)? (?:well tolerated|tolerated (?:the )?(?:procedure|study|contrast|it) well)'
    );
    add(
      'LT',
      ['ASE2025', 'ASE-2011-LABOPS', 'BSE-MD2020', 'EG'],
      {},
      ...'complete|comprehensive|full|standard|standardi[sz]ed|routine|usual|conventional|two dimensional|three dimensional|bidimensional|2 ?d|3 ?d|2d echo|m mode|b mode|colou?r|spectral|pulsed|continuous|wave|pw|cw|tissue|flow|doppler|speckle tracking|strain|transthoracic|resting|echocardiograms?|echocardiography|echocardiographic|echo|tte|study|studies|examination|examined|exam|scan|evaluation|assessment|analysis|imaging|images|recordings?|was|were|is|has been|performed|obtained|carried out|done|made|acquired|recorded|conducted|undertaken|completed|from|in|at|with|by|using|and|or|the|an?|of|for|this|on|all|multiple|different|views?|windows?|planes?|parasternal|long|short|axis|apical|subcostal|suprasternal|notch|left|right|lateral|decubitus|supine|position|patient|pt|modes?|modality|modalities|techniques?|according to|as per|protocol|guidelines?|recommendations?|ase|bse|eacvi|portable|bedside|machine|equipment|icu|ccu|itu|intensive care|coronary care|unit|ward|hospital|laboratory|lab|outpatient|inpatient|department|including|included|as well as|digital|harmonic|second|transducer|probe|ultrasound|system'.split(
        '|'
      )
    );
    add(
      'LM',
      ['ASE2025', 'BSE-MD2020', 'CLINFORGE', 'EG'],
      {},
      'lvedd',
      'lvesd',
      'lvidd',
      'lvids',
      'lvdd',
      'lvsd',
      'lvd[ds]',
      'ivs ?d?',
      'ivss',
      'pw ?d?',
      'lvpw ?d?',
      'la',
      'ra',
      'rv',
      'ao',
      'aod',
      'ivc',
      'lvot(?: (?:d|diameter|vti))?',
      'vti',
      'vmax',
      'tr (?:vmax|v ?max|velocity)',
      'av (?:vmax|mean gradient|peak gradient)',
      'mean (?:pg|gradient)',
      'peak (?:pg|gradient)',
      'sv',
      'svi',
      'co',
      'ci',
      'hr',
      'heart rate',
      'bp',
      'blood pressure',
      'bsa',
      'bmi',
      'height',
      'weight',
      'e ?\\/ ?a(?: ratio)?',
      "e ?\\/ ?e'(?: ratio)?",
      "(?:average|mean|septal|lateral|medial) e ?\\/ ?e'",
      "(?:(?:average|mean|septal|lateral|medial) )?[eas]'",
      'e',
      'a',
      'dec ?t',
      'dt',
      'edt',
      'ivrt',
      'pht',
      'p1\\/2t',
      'tapse',
      "s'",
      'fac',
      'gls',
      'lavi',
      'ravi',
      'lav',
      'rwt',
      'lvmi?',
      'lv mass(?: index)?',
      'fs',
      'epss',
      'interventricular septum',
      'septum',
      'posterior wall',
      '(?:lv|left ventricular) (?:end )?(?:diastolic|systolic) (?:diameter|dimension)',
      '(?:end )?(?:diastolic|systolic)(?: (?:diameter|dimension))?',
      'aortic root',
      'ascending aorta',
      'left atrium',
      'ava',
      'mva',
      'dvi'
    );
  }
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
    '(?:heart|cardiac) transplant recipient',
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
  add('O', ['ASE-2017-REGURG', 'EG'], {}, 'pulmonary ve(?:in|nous) (?:systolic )?(?:flow )?reversal'); // Dec 26: V2.1 reads these words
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
    '(?<!\\w.*)good(?=\\W*$)', // a whole template line; "good LV systolic function" is a value word further down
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
  // ---------- Dec 24, 2026: other centres' wording for the chambers, function, pressures, pericardium, image quality and rhythm ----------
  // From published guidelines, blank report forms and open code only (calc/reader4/sources/world/), never from a patient's report.
  // Readings marked "for Atul" in PROVENANCE.md are EchoGuide's own and wait for his yes.
  // -- structures --
  add('S', 'EG', V('lv'), 'lv chamber', 'left ventricular chamber', 'left ventricle \\(lv\\)');
  add('S', 'EG', V('rv'), 'rv cavity', 'right ventricular cavity', 'rv chamber', 'right ventricular chamber', 'right ventricle \\(rv\\)');
  add('S', 'EG', V('la'), 'la cavity', 'left atrial cavity', 'left atrium \\(la\\)');
  add('S', 'EG', V('ra'), 'ra cavity', 'right atrial cavity', 'right atrium \\(ra\\)');
  add('S', 'BSE-ATH2025', { s: 'biatrial' }, 'bi atrial');
  add(
    'S',
    'EG',
    { s: 'biatrial' },
    '(?:both|the two) atria',
    'atria',
    '(?:left and right|right and left) atri(?:a|um|al)',
    'atria bilaterally'
  );
  add('S', ['BSE-CHD2022', 'CLINFORGE'], { s: 'biventricular' }, 'biventricular', 'bi ventricular'); // split into LV and RV by reader.js; unread until it is
  add('S', 'EG', { s: 'biventricular' }, 'both ventricles', '(?:left and right|right and left) ventric(?:les|le|ular)');
  add('S', 'EG', { s: 'ivc' }, 'inferior vena cava \\(ivc\\)', 'inferior caval vein', 'vena cava inferior');
  // -- size --
  add(
    'A',
    ['ASE2015', 'EG'],
    { a: 'size' },
    'cavity dimensions?',
    'chamber dimensions?',
    'internal dimensions?',
    'internal diameters?',
    'end diastolic (?:dimension|diameter|volume)s?',
    '(?:indexed )?volumes?',
    'volume ind(?:ex|exes|ices)',
    'volume indexed (?:to|for) (?:bsa|body surface area)'
  );
  add('A', 'BSE-CHD2022', { a: 'size' }, 'cali(?:bre|ber)');
  add('V', 'EG', { v: 'dil' }, 'dilatated'); // another spelling of dilated
  add('F', 'ASE2002', {}, 'concentric'); // "wall thickness: increased, concentric"
  add('F', 'EG', {}, 'cavity', 'chamber', 'in size', 'by volume', 'by indexed volume', 'by volume index');
  // -- walls --
  add('A', 'EG', { a: 'wall' }, 'thickness', 'wall thicknesses', 'myocardial thickness');
  add('A', 'ASE2015', { a: 'wall' }, 'geometry');
  add('A', 'BSE-HCM2015', { a: 'hyp', kind: 'septal' }, 'asymmetrical septal hypertrophy', 'asymmetrical basal septal hypertrophy');
  add('A', 'EG', { a: 'hyp' }, 'hypertrophied'); // the adjective of a word already listed
  // -- systolic function --
  add('A', 'BSE-RH2020', { a: 'sysfn', s: V('rv') }, '(?:rv|right ventricular) longitudinal (?:systolic )?function');
  add('A', 'EG', { a: 'sysfn' }, 'systolic performance', 'contractile function', 'pump function', 'global (?:lv )?function');
  add('A', ['CLINFORGE', 'BSE-LVDF2024'], { a: 'sysdys' }, 'systolic impairment');
  add(
    'A',
    ['VA-EE', 'CLINFORGE'],
    { a: 'sysdys', s: V('lv') },
    'left ventricular dysfunction',
    'lv impairment',
    'left ventricular impairment'
  );
  add(
    'A',
    'EG',
    { a: 'sysdys', s: V('rv') },
    'rv dysfunction',
    'right ventricular dysfunction',
    'rv impairment',
    'right ventricular impairment'
  );
  add(
    'A',
    ['HEARTPORTAL', 'BSE-HCM2021'],
    { a: 'sysdys', s: V('lv') },
    'global hypokinesia',
    'global (?:lv|left ventricular) hypokinesia',
    'generali[sz]ed hypokines(?:is|ia)',
    'diffuse hypokines(?:is|ia)',
    'diffuse (?:lv|left ventricular) hypokines(?:is|ia)'
  );
  add('V', ['JHUEXTRACT', 'BSE-HCM2021'], { v: 'kin' }, 'diffusely hypokinetic', 'globally hypokinetic');
  // "good", "adequate", "satisfactory" function = normal (for Atul). The value word is the one "preserved" uses, so it is read for
  // systolic function and LVEF only: "good" beside a size, a valve or an image stays unread
  if (ASKED[1])
    add(
      'V',
      ['BSE-CHD2022', 'CLINFORGE'],
      { v: 'preserved' },
      '(?:good|adequate)(?= (?:[a-z]+ ){0,5}(?:function|contractility|ejection fraction|ef|lvef|contraction))',
      '(?:is|are|was|were|appears|remains) (?:good|adequate)',
      'good(?=\\W*$)'
    );
  if (ASKED[1]) add('V', 'EG', { v: 'preserved' }, 'satisfactory', 'well preserved', 'well maintained', 'maintained');
  add('V', 'CLINFORGE', { v: 'sev', sev: 'mild' }, 'slight');
  add('A', 'EG', { a: 'ef' }, 'ejection fraction \\(ef\\)');
  add(
    'A',
    'EG',
    { a: 'ef', s: V('lv') },
    '(?:left ventricular|lv) ejection fraction \\((?:lv)?ef\\)',
    'ejection fraction \\(lvef\\)',
    'left ventricular ef'
  );
  add(
    'F',
    ['LOINC-LVEF', 'DICOM-PS3.16-ECHO', 'BSE-MD2020', 'ASE2015', 'EG'],
    {},
    '(?:by |on )?(?:a |the )?visual (?:estimate|estimation|assessment)',
    'visually estimated(?: (?:at|to be|as))?',
    'visually assessed(?: (?:at|as))?',
    'eyeball(?:ed)?(?: estimate| at)?',
    "(?:by |using |with )?(?:the )?(?:modified )?(?:biplane )?simpson'?s?'?(?: biplane)?(?: (?:method|rule))?(?: of (?:discs|disks))?",
    '(?:by |using )?(?:the )?(?:biplane )?method of (?:discs|disks)',
    'biplane disk summation',
    'by 2d(?: (?:echo|biplane))?',
    'by (?:3d|teichholz|teicholz|m mode)',
    'calculated (?:at|as|to be|by)',
    'estimated (?:to be|as|by)',
    'in the (?:range|region) of',
    'around',
    'approx\\.?',
    'roughly'
  );
  // -- wall motion --
  add(
    'A',
    ['BSE-RH2020', 'HEARTPORTAL', 'CLINFORGE'],
    { a: 'wma' },
    'rwma',
    'regional wall motion abnormalit(?:y|ies) \\(rwma\\)',
    'segmental wall motion abnormalit(?:y|ies)'
  );
  add('A', 'EG', { a: 'wma' }, '(?:regional|segmental) wall motion (?:defect|disorder|disturbance)s?');
  add('A', 'BRAZIL2019', { a: 'wm' }, 'segmental contractility', 'regional contractility');
  add('V', ['BSE-HCM2021', 'BSE-RH2020', 'BRAZIL2019'], { v: 'kin' }, 'hypokinesia', 'akinesia', 'dyskinesia');
  add(
    'V',
    ['ASE2002', 'BSE-ATH2025'],
    { v: 'kin' },
    '(?:thinned|thin|scarred) and (?:akinetic|dyskinetic|hypokinetic)',
    '(?:akinetic|dyskinetic|hypokinetic) and (?:thinned|thin|scarred)',
    'hypokinetic to akinetic',
    'hypokinesis to akinesis',
    'hypokinesia to akinesia'
  );
  add('G', ['CLINFORGE', 'ASE2002'], {}, 'infero ?apical', 'infero ?posterior', 'antero ?apical');
  add(
    'G',
    'EG',
    {},
    'basal to mid',
    'mid to apical',
    'mid to distal',
    'basal and mid',
    'distal',
    'mid cavity',
    'antero ?septal',
    'infero ?septal',
    'infero ?lateral',
    'antero ?lateral',
    'infero ?septum'
  );
  add(
    'F',
    'HEARTPORTAL',
    {},
    '(?:in|of) (?:the )?(?:lad|rca|lcx|cx|circumflex|left anterior descending|right coronary)(?: artery)?(?: (?:coronary )?(?:territory|distribution))'
  );
  add(
    'O',
    ['BSE-TVPV2020', 'EACVI-REP2017', 'CLINFORGE', 'BRAZIL2019'],
    {},
    '(?:mechanical )?dyssynchrony',
    'apical rocking',
    'apical ballooning',
    'apical aneurysm',
    'clots?'
  );
  // -- diastolic function and filling pressure --
  add('A', 'BSE-LVDF2024', { a: 'diast', s: V('lv') }, 'lvdf');
  add('A', 'BSE-LVDF2024', { a: 'diast' }, 'relaxation', 'lv relaxation', 'myocardial relaxation');
  add('A', 'EG', { a: 'diast' }, 'diastolic (?:parameters|indices|filling pattern|filling parameters)', 'filling pattern');
  add('A', 'BSE-LVDF2024', { a: 'diastdys' }, 'diastolic impairment');
  add('A', 'EGYPT2024', { a: 'diastdys' }, 'dd');
  add(
    'A',
    ['EACVI-REP2017', 'BRAZIL2019', 'JHUEXTRACT', 'BSE-LVDF2024'],
    { a: 'relax' },
    '(?:pattern of )?(?:impaired|abnormal|altered|delayed|prolonged|reduced)(?: (?:lv|left ventricular|myocardial|diastolic|ventricular))? relaxation(?: (?:filling )?pattern| type)?',
    '(?:diastolic |lv |myocardial )?relaxation (?:abnormality|impairment|disorder)'
  );
  add(
    'A',
    ['EAE-REP2008', 'ASE2002', 'ASE-2013-PERICARDIAL'],
    { a: 'relax' },
    'pseudo ?normal(?:i[sz]ed|i[sz]ation)?(?: (?:mitral inflow|mitral filling|filling|lv filling))?(?: pattern)?',
    'restrictive (?:lv |left ventricular |mitral |diastolic )?(?:filling|inflow|physiology)(?: pattern)?'
  );
  // "LV diastolic parameters are consistent with Grade I diastolic dysfunction": a lead-in that states nothing by itself
  add(
    'F',
    ['ASE2025', 'EG'],
    {},
    '(?:the )?(?:(?:lv|left ventricular) )?(?:diastolic|doppler|echocardiographic|echo|mitral inflow|filling) (?:parameters|function|findings|features|pattern|indices) (?:is|are|was|were) (?:most )?(?:consistent|compatible|in keeping) with',
    '(?:the )?(?:overall )?(?:findings|features|appearances|parameters) (?:is|are|was|were) (?:most )?(?:consistent|compatible|in keeping) with',
    "(?:for|for the patient'?s?) age",
    'for age'
  );
  add('V', 'EGYPT2024', { v: 'indet' }, 'indeterminant');
  add('V', 'EG', { v: 'grade', n: 1 }, 'grade (?:1|i) dysfunction');
  add('V', 'EG', { v: 'grade', n: 2 }, 'grade (?:2|ii) dysfunction');
  add('V', 'EG', { v: 'grade', n: 3 }, 'grade (?:3|iii) dysfunction');
  add(
    'F',
    'EG',
    {},
    'reversal of (?:the )?e(?: to |\\/)a(?: ratio)?',
    'e(?: to |\\/)a(?: ratio)? reversal',
    'reversed e(?: to |\\/)a(?: ratio)?'
  );
  add('A', ['BSE-LVDF2024', 'ASE2002'], { a: 'fillp', s: V('lv') }, 'lvfp', 'lvedp');
  add(
    'A',
    ['ASE2002', 'EG'],
    { a: 'fillp' },
    'la pressures?',
    'la filling pressures?',
    'left atrial filling pressures?',
    'left sided filling pressures?',
    '(?:lv |left ventricular )?end diastolic pressure'
  );
  // -- raised pressures --
  add('V', 'BSE-PH2018', { v: 'elevated' }, 'raised');
  add('V', 'EG', { v: 'elevated' }, 'high');
  add('V', 'HEARTPORTAL', { v: 'normal' }, 'top normal');
  add(
    'V',
    'EG',
    { v: 'normal' },
    '(?:at the )?upper limits? of normality',
    'unremarkable',
    'no abnormalit(?:y|ies)(?: (?:is |are |was |were )?(?:seen|detected|noted|identified|found))?'
  );
  add('V', 'VA-EE', { v: 'lownormal' }, '(?:at the )?lower limits? of normality');
  add(
    'A',
    ['EACVI-REP2017', 'HEARTPORTAL', 'NHLBI-SCDIC-FORM', 'EG'],
    { a: 'rvsp' },
    'spap',
    '(?:estimated )?rv systolic pressures?',
    'systolic pulmonary arter(?:y|ial) pressures?',
    'systolic pa pressures?',
    'systolic pap',
    'pulmonary arterial pressures?',
    'pulmonary artery pressures',
    'peak (?:pa|pulmonary arter(?:y|ial)) (?:systolic )?pressure',
    'right ventricular systolic pressure \\(rvsp\\)',
    'pulmonary arter(?:y|ial) systolic pressure \\(pasp\\)',
    'systolic pulmonary arter(?:y|ial) pressure \\(spap\\)'
  );
  add('A', ['BSE-PH2018', 'JHUEXTRACT'], { a: 'ph' }, 'ph', 'pah', 'phtn', 'pulmonary hypertension \\(ph\\)');
  // -- pressure that could not be measured: more shapes of the wording Atul approved on Dec 3 --
  const PAP =
    '(?:the )?(?:resting )?(?:pulmonary (?:arter(?:y|ial) )?(?:systolic )?pressures?|(?:systolic )?pulmonary arter(?:y|ial) pressures?|pa (?:systolic )?pressures?|spap|pasp|pap|rvsp|(?:rv|right ventricular) systolic pressure)';
  const NOTR =
    '(?:insufficient|inadequate|absent|poor|incomplete|minimal|trivial|no|lack of|absence of)(?: (?:a |an )?(?:adequate|measurable|sufficient))? (?:tricuspid regurgitation|tricuspid regurgitant|tr)(?: jet| signal| velocity| doppler signal| jet signal| envelope| doppler envelope)?';
  add(
    'A',
    ['ECHOSIM', 'EG'],
    { a: 'rvspna' },
    `(?:unable|not possible) to (?:reliably |accurately |adequately )?(?:determine|estimate|assess|calculate|measure|quantify) ${PAP}(?:,? (?:due to|because of|given|owing to|secondary to|as there is) (?:the )?${NOTR})?`,
    `${PAP} (?:could not be|cannot be|can not be|was not|is not|are not|were not|not) (?:able to be )?(?:reliably |accurately |adequately )?(?:estimated|assessed|determined|calculated|measured|quantified|obtained|estimable|assessable|calculable|measurable|obtainable)(?:,? (?:due to|because of|given|owing to|secondary to|as there is) (?:the )?${NOTR}| \\(${NOTR}\\))?`,
    `${NOTR},? (?:to|for) (?:reliably |accurately |adequately )?(?:determine|estimate|estimation of|assess|assessment of|calculate|calculation of|measure|measurement of|quantify|quantification of) ${PAP}`
  );
  // -- IVC and right atrial pressure --
  add(
    'A',
    ['ASE-2025-RIGHTHEART', 'EGYPT2024', 'HEARTPORTAL', 'EG'],
    { a: 'collapse' },
    'respirophasic (?:variation|variability|collapse|changes?)',
    '(?:respiratory|inspiratory|normal respiratory) variability',
    'inspiratory (?:variation|change)',
    'respiratory (?:collapsibility|phasicity)',
    'collapsibility(?: index)?',
    'collapsing',
    'collapsed'
  );
  add(
    'V',
    ['ASE-2013-PERICARDIAL', 'EG'],
    { v: 'poor' },
    'poorly',
    'blunted',
    'inadequate',
    'suboptimal',
    'minimal(?= (?:inspiratory |respiratory |respirophasic )?(?:collapse|variation|variability|collapsibility))'
  );
  add(
    'F',
    ['BSE-RH2020', 'EG'],
    {},
    'with sniffing',
    'on sniffing',
    'with a sniff',
    'on inspiration',
    'during inspiration',
    'with quiet inspiration',
    'with breathing'
  );
  add(
    'C',
    ['BSE-PH2018', 'BSE-HCM2021', 'EG'],
    {},
    'in keeping with',
    'suggesting',
    'indicating',
    'indicative of',
    'which is consistent with',
    'which suggests'
  );
  // -- pericardium --
  add('A', 'EG', { a: 'effusion' }, 'fluid');
  add('V', ['ASE-2013-PERICARDIAL', 'EG'], { v: 'large' }, 'very large');
  add('V', 'EG', { v: 'small' }, 'very small');
  add(
    'A',
    ['ECHOSIM', 'EG'],
    { a: 'tamponade' },
    '(?:echocardiographic |echo )?(?:features|evidence) of (?:cardiac )?tamponade(?: physiology)?',
    'tamponade features'
  );
  add(
    'O',
    'HEARTPORTAL',
    {},
    '(?:thickened|calcified|thick and calcified) pericardium',
    'pericardium (?:is|appears) (?:thickened|calcified|thickened and calcified)',
    'pericardial (?:thickening|calcification)'
  );
  add('F', ['BSE-MD2020', 'ASE-2013-PERICARDIAL'], {}, 'generali[sz]ed', 'loculated', 'free flowing');
  // -- image quality, limitations, contrast --
  const EXAM =
    '(?:study|studies|exam|examination|echo|echocardiogram|tte|scan|images?|views?|windows?|acoustic windows?|echo windows?|image quality|imaging|visuali[sz]ation)';
  const CAUSE =
    "(?:,? (?:due to|because of|owing to|secondary to|given|limited by|related to) (?:the )?(?:patient(?:'?s)? )?(?:large |increased )?(?:body habitus|habitus|obesity|lung (?:disease|interference|artefact|artifact)|poor (?:acoustic |echo )?windows?|poor (?:image|echo) quality|limited (?:acoustic |echo )?windows?))?";
  const IMG = '(?:image|images|imaging|echo|acoustic|echocardiographic|study|technical|2d image)';
  add(
    'A',
    ['ASE-2011-LABOPS', 'ASE-2018-UEA', 'BSE-MD2020', 'MYCPG-HF5', 'JCS2021', 'BRAZIL2019', 'IAC-ADULT-2025', 'EG'],
    { a: 'limitation' },
    `(?:(?:this was |this is |very |an? )*)technically (?:very |extremely )?(?:difficult|limited|suboptimal|challenging)(?: (?:and (?:limited|incomplete|suboptimal) )?${EXAM})?${CAUSE}`,
    `(?:(?:this was |this is |very |an? )*)(?:suboptimal|limited)(?: quality)? ${EXAM}${CAUSE}`,
    `(?:poor|suboptimal|limited|inadequate|difficult|restricted|degraded|reduced) ${IMG} (?:quality|windows?|views?)${CAUSE}`,
    '(?:poor|suboptimal|limited|difficult|inadequate) (?:windows?|views|images|visuali[sz]ation|echogenicity|subject|scan)',
    `${IMG} (?:quality|windows?)(?: (?:is|are|was|were))? (?:poor|limited|suboptimal|difficult|inadequate|degraded|reduced)`,
    'images (?:are|were) (?:poor|limited|suboptimal|of poor quality)',
    'off axis (?:images|views|imaging)',
    'foreshortened (?:apical )?(?:images|views|windows)'
  );
  add(
    'A',
    ['BSE-MD2020', 'BSE-SE2019', 'EACVI-REP2017', 'MAATHRI2022', 'EG'],
    { a: 'quality' },
    `(?:good|adequate|fair|satisfactory|optimal|reasonable|average|acceptable|excellent|diagnostic|moderate) ${IMG} (?:quality|windows?)`,
    `${IMG} (?:quality|windows?)(?: (?:is|are|was|were))? (?:good|adequate|fair|satisfactory|optimal|reasonable|average|acceptable|excellent|diagnostic|moderate)`,
    '(?:good|adequate|fair|satisfactory|diagnostic) quality (?:study|images|scan|echo|echocardiogram)'
  );
  add(
    'F',
    'EG',
    {},
    "(?:due to|because of|owing to|secondary to|given|limited by|related to) (?:the )?(?:patient(?:'?s)? )?(?:large |increased )?(?:body habitus|habitus|obesity|lung (?:disease|interference|artefact|artifact)|poor (?:acoustic |echo )?windows?|poor (?:image|echo) quality|limited (?:acoustic |echo )?windows?)"
  );
  add(
    'A',
    ['ASE-2018-UEA', 'EG'],
    { a: 'otherst' },
    '(?:(?:an|the) )?(?:(?:intravenous|iv) )?(?:echo |echocardiographic )?(?:contrast|contrast agent|(?:ultrasound |ultrasonic )?enhancing agent|uea|definity|lumason|optison|sonovue)(?: agent| contrast)? was (?:used|administered|given|injected)(?: (?:to|for) (?:improve|improved|enhance|enhanced|optimi[sz]e|better) (?:endocardial (?:border )?(?:definition|delineation|visuali[sz]ation|detection)|image quality|images|(?:lv|left ventricular) opacification))?'
  );
  // -- comparison with a previous study --
  const PRIOR =
    '(?:the |a |any |her |his |their )?(?:(?:most recent |last )?(?:prior|previous)|most recent|last|earlier)(?: (?:study|studies|echo|echos|echocardiogram|echocardiograms|tte|exam|examination|report|scan|findings|imaging|transthoracic echocardiogram|echocardiography))?';
  add(
    'A',
    ['ASE2025', 'ASE-2011-LABOPS', 'IAC-ADULT-2025', 'BSE-MD2020', 'BSE-LVDF2024', 'EG'],
    { a: 'comparison' },
    `(?:when |as )?compar(?:ed|ison|ing) (?:with|to) ${PRIOR}(?:,? (?:there (?:is|are|was|were|has been|have been) )?no (?:(?:significant|major|relevant|interval|real|important) ){0,2}(?:change|changes))?`,
    `(?:in |on |by )?comparison (?:with|to) ${PRIOR}`,
    `(?:there (?:is|are|was|were) )?no (?:(?:recent )?(?:prior|previous)) (?:study|studies|echo|echos|echocardiogram|echocardiograms|tte|exam|examination|report|scan|imaging|images)(?: (?:is|are|was|were))?(?: (?:available|found|on file))?(?: (?:for|to make) (?:direct )?comparison)?`,
    `(?:there (?:is|are|was|were|has been|have been) )?no (?:significant |major |relevant |interval |significant interval |other |real |important )?(?:interval )?(?:change|changes)(?: (?:is|are|was|were) (?:seen|noted))? (?:from|since|compared (?:with|to)|when compared (?:with|to)) ${PRIOR}`,
    `(?:essentially )?unchanged(?: (?:from|since|compared (?:with|to)|when compared (?:with|to)) ${PRIOR})`,
    `similar to ${PRIOR}`
  );
  // -- rhythm of the study --
  add(
    'A',
    ['BSE-AS2021', 'EGYPT2024', 'EG'],
    { a: 'rhythmaf' },
    'rhythm:? atrial fibrillation',
    'rhythm (?:is|was) atrial fibrillation',
    'atrial fibrillation (?:throughout|during)(?: the)? (?:study|scan|examination|exam)'
  );
  if (ASKED[24])
    add(
      'A',
      'EG',
      { a: 'rhythmaf' },
      'in af',
      'rhythm:? af',
      'rhythm (?:is|was) af',
      'af (?:throughout|during)(?: the)? (?:study|scan|examination|exam)'
    );
  add(
    'A',
    ['EGYPT2024', 'EG'],
    { a: 'rhythmsr' },
    'rhythm:? (?:normal )?(?:sinus|sr|nsr)(?: rhythm)?',
    'in (?:sr|nsr)',
    'sinus rhythm (?:throughout|during)(?: the)? (?:study|scan|examination|exam)',
    'regular sinus rhythm'
  );
  add(
    'A',
    ['ASE2025', 'BSE-MD2020', 'BSE-LVDF2024', 'BSE-ATH2025', 'NHLBI-SCDIC-FORM', 'EG'],
    { a: 'rhythmst' },
    '(?:rhythm:? |in )?sinus (?:tachycardia|bradycardia|arrhythmia)',
    '(?:rhythm:? |rhythm (?:is|was) |in )(?:atrial flutter|supraventricular tachycardia)',
    '(?:rhythm:? |in )?(?:a )?(?:(?:ventricular|atrial|av|electronically|electrically) )?paced(?: rhythm)?',
    '(?:rhythm:? |in )?electric(?:al)? pacing',
    '(?:rhythm:? |rhythm (?:is|was) )?(?:regular|irregular)(?: rhythm)',
    'rhythm:? (?:regular|irregular)',
    'rhythm (?:is|was) (?:regular|irregular)',
    '(?:frequent |occasional )?(?:ventricular |atrial |supraventricular )?(?:ectopics|ectopic beats|ectopy)',
    'tachycardic',
    'bradycardic'
  );
  // -- measurement names --
  add(
    'M',
    ['EGYPT2024', 'ASE2015', 'BSE-CHD2022', 'BSE-PH2018', 'DICOM-PS3.16-ECHO'],
    {},
    'mapse',
    'wmsi',
    'wall motion score index',
    'trv',
    'rvd1',
    'rvd2',
    'rvd3',
    'rv eda',
    'rvot acceleration time',
    'epss',
    'ivrt',
    'fs%?',
    'collapsibility index',
    "e/e'",
    'e/a',
    'e/a ratio',
    "e/e' ratio",
    'dt',
    'end systolic (?:dimension|diameter|volume)s?'
  );
  // a wall named only to give its thickness: a measurement, when its number follows
  add(
    'M',
    ['TAIWAN2025', 'EG'],
    {},
    'lvidd',
    'lvids',
    'ivs',
    'pwd(?=\\s*[:=]?\\s*\\d)',
    'pw(?=\\s*[:=]?\\s*\\d)',
    '(?:inter ?ventricular septum|septum|septal wall|posterior wall)(?=\\s*(?:measur(?:es|ing)|is|of|at|[:=])?\\s*\\d)'
  );
  // -- Dec 26: plain-English words that V2.1 already passes over ("read in part" in the download since Dec 25). They change no reading --
  add(
    'F',
    'EG',
    {},
    'definite',
    '(?:devices?|implants?|surger(?:y|ies)|procedures?|operations?)(?=\\s*:)',
    '(?:(?:implanted|performed|done|placed) )?(?:in )?(?:19[5-9]\\d|20[0-4]\\d)(?!\\s*(?:%|[mc]m|m?ls?\\b|ms\\b|g\\b|hz|dyn))', // the year of an operation; beside any other finding older() leaves the sentence
    '(?:(?:classical|paradoxical) )?low[- ]flow(?:,? low[- ]gradient)?',
    'with (?:a )?low gradient',
    'definitely',
    'assuming (?:an? )?(?:estimated |mean )?(?:rap|ra pressure|right atrial pressure)(?: of)? \\d+(?: ?mm ?hg)?',
    'appreciable',
    'grossly',
    'looks',
    'some',
    'resulting',
    'resultant',
    'which',
    'its',
    'paradoxical',
    'as (?:described|noted|detailed|outlined)(?: (?:above|below))?',
    'in the views obtained',
    'in (?:the )?(?:available|limited) views',
    'for body size',
    'on (?:colou?r (?:flow )?(?:imaging|doppler)|colou?r flow)',
    "by (?:colou?r (?:flow )?(?:imaging|doppler)|velocity and gradient|velocity|gradients?|pisa|area|volume|diameter|tapse(?: and s'?)?|s')",
    'at end[- ]diastole',
    'in late systole',
    'functionally',
    'estimated to be',
    'the visuali[sz]ed portions? of',
    '(?:grade|degree|severity)(?=\\s*(?:$|[.,;)]))',
    '(?:study|scan|echo|echocardiogram|exam|examination) (?:shows|showed|demonstrates|demonstrated|reveals|revealed)',
    '(?:in )?(?:summary|conclusion|impression)(?=,)',
    '(?:(?:echo|echocardiographic|final|main) diagnos[ie]s|(?:other|additional|key|main|significant) findings?)(?=\\s*:)',
    '(?:by|per|as per) (?:the )?(?:ase|bse|eacvi|esc)(?: ?(?:\\/|and) ?(?:ase|bse|eacvi|esc))?(?: (?:19|20)\\d\\d)? (?:guidelines?|criteria|recommendations?)'
  );
  add('A', 'EG', { a: 'size' }, 'basal (?:diameter|dimension)'); // Dec 26: "RV basal diameter normal", as V2.1 reads it
  add('A', ['BSE-MV2021', 'EG'], { a: 'abnstruct', s: V('mitral') }, 'rheumatic mitral (?:valve )?disease');
  // -- plain-English frame words --
  add('V', 'EG', { v: 'neg' }, 'nil', 'no (?:echocardiographic |echo |doppler |sonographic )?evidence (?:of|for)');
  add(
    'F',
    'EG',
    {},
    'only',
    'also',
    'currently',
    'at present',
    'at this time',
    'today',
    'in this study',
    'on the current study',
    "on today'?s study",
    'on this scan',
    'demonstrates?',
    'demonstrated',
    'shows?',
    'showed',
    'shown',
    'reveals?',
    'revealed',
    'has',
    'have',
    'identified',
    'found',
    'recorded',
    'remains?',
    'measuring',
    'measured as',
    'mm in diameter',
    'subjectively',
    'qualitatively',
    'quantitatively',
    'on visual assessment',
    'echocardiographic',
    'echocardiographically',
    'transthoracic',
    'globally',
    '(?:the|this) (?:study|echo|echocardiogram|scan)',
    '(?:impression|conclusions?|summary|comments?|interpretation|findings?)(?=\\s*:)'
  );
  add(
    'C',
    ['BSE-LVDF2024', 'BSE-MD2020', 'EG'],
    {},
    'as well as',
    'along with',
    'together with',
    'whilst',
    'while',
    'although',
    'albeit',
    'however',
    '&',
    'plus'
  );
  // -- the whole study --
  add(
    'A',
    ['BSE-CHD2022', 'EG'],
    { a: 'globalnormal' },
    'structurally normal heart',
    '(?:this is a |this was a |overall )?normal (?:resting |adult |2d |two dimensional )?(?:transthoracic )?(?:echo|echocardiogram|echocardiography|tte|echocardiographic examination|study|scan)(?: (?:study|examination|exam))?'
  );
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

  const api = { SOURCES, ENTRIES: E, ASKED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoReader4Lexicon = api;
})(typeof window !== 'undefined' ? window : this);
