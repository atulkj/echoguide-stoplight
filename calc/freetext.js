/* EchoGuide: reading typed measurements in the browser, with no AI (Atul, Nov 26, 2026).
   "LVEF 55%, LVIDd 4.8 cm, E/e' 9, TR velocity 2.6 m/s" → [{ id, value, unit }]. Each number is matched to a measurement
   by the words just before it (or just after it, when nothing comes before), using a fixed table of names. Nothing is
   guessed: a number whose words aren't in the table is returned in `unknown` for the user to match from a list, or ignore.
   Units and plausibility are checked afterwards by EchoSanitize, exactly as for report exports.
   read(text, INPUTS) → { values: [{ id, value, unit }], unknown: [{ label, raw, n, unit }] } */
(function (root) {
  'use strict';
  // name → input id. Names are lower case, with ′ ’ ` written as '. One-letter names (e, a) count only when they are the
  // whole label. Ambiguous names (mean gradient, PHT, EROA, regurgitant volume without a valve) are left out on purpose.
  const T = {
    age: 'age',
    height: 'height',
    ht: 'height',
    weight: 'weight',
    wt: 'weight',
    bsa: 'bsa',
    'body surface area': 'bsa',
    hr: 'hr',
    'heart rate': 'hr',
    pulse: 'hr',
    bmi: 'bmi',
    // LV
    lvidd: 'lvidd',
    lvedd: 'lvidd',
    'lvid d': 'lvidd',
    'lvid(d)': 'lvidd',
    'lvidd 2d': 'lvidd',
    'lv diastolic diameter': 'lvidd',
    'lv end diastolic diameter': 'lvidd',
    'lv end-diastolic diameter': 'lvidd',
    'lv end diastolic dimension': 'lvidd',
    'lv internal diameter diastole': 'lvidd',
    lvids: 'lvids',
    lvesd: 'lvids',
    'lvid s': 'lvids',
    'lvid(s)': 'lvids',
    'lvids 2d': 'lvids',
    'lv systolic diameter': 'lvids',
    'lv end systolic diameter': 'lvids',
    'lv end-systolic diameter': 'lvids',
    'lv end systolic dimension': 'lvids',
    ivsd: 'ivsd',
    ivs: 'ivsd',
    'ivs d': 'ivsd',
    'ivs(d)': 'ivsd',
    'ivsd 2d': 'ivsd',
    septum: 'ivsd',
    'septal thickness': 'ivsd',
    'septal wall thickness': 'ivsd',
    'interventricular septum': 'ivsd',
    lvpwd: 'lvpwd',
    pwd: 'lvpwd',
    lvpw: 'lvpwd',
    'lvpw d': 'lvpwd',
    'lvpw(d)': 'lvpwd',
    'lvpwd 2d': 'lvpwd',
    'posterior wall': 'lvpwd',
    'posterior wall thickness': 'lvpwd',
    'lv posterior wall': 'lvpwd',
    'inferolateral wall': 'lvpwd',
    lvedv: 'lvedv',
    edv: 'lvedv',
    'lv edv': 'lvedv',
    'lvedv biplane': 'lvedv',
    'edv biplane': 'lvedv',
    'edv(mod-bp)': 'lvedv',
    'lv end diastolic volume': 'lvedv',
    'lv end-diastolic volume': 'lvedv',
    'lv diastolic volume': 'lvedv',
    lvesv: 'lvesv',
    esv: 'lvesv',
    'lv esv': 'lvesv',
    'lvesv biplane': 'lvesv',
    'esv biplane': 'lvesv',
    'esv(mod-bp)': 'lvesv',
    'lv end systolic volume': 'lvesv',
    'lv end-systolic volume': 'lvesv',
    'lv systolic volume': 'lvesv',
    lvedvi: 'lvedv_i',
    'lv edvi': 'lvedv_i',
    edvi: 'lvedv_i',
    'lvedv index': 'lvedv_i',
    'lvedv/bsa': 'lvedv_i',
    lvesvi: 'lvesv_i',
    'lv esvi': 'lvesv_i',
    esvi: 'lvesv_i',
    'lvesv index': 'lvesv_i',
    'lvesv/bsa': 'lvesv_i',
    lvef: 'lvef',
    ef: 'lvef',
    'lv ef': 'lvef',
    'ejection fraction': 'lvef',
    'lv ejection fraction': 'lvef',
    'left ventricular ejection fraction': 'lvef',
    'biplane ef': 'lvef',
    'ef biplane': 'lvef',
    'biplane lvef': 'lvef',
    'ef(mod-bp)': 'lvef',
    "simpson's ef": 'lvef',
    'lv mass': 'lvmass_lin',
    lvm: 'lvmass_lin',
    'lv mass(c)d': 'lvmass_lin',
    'lv mass index': 'lvmass_lin_i',
    lvmi: 'lvmass_lin_i',
    'lv mass/bsa': 'lvmass_lin_i',
    'lvm index': 'lvmass_lin_i',
    'lv mass(c)di': 'lvmass_lin_i',
    rwt: 'rwt',
    'relative wall thickness': 'rwt',
    fs: 'fs',
    'fractional shortening': 'fs',
    // diastolic
    e: 'mv_e',
    'mv e': 'mv_e',
    'e wave': 'mv_e',
    'e velocity': 'mv_e',
    'mitral e': 'mv_e',
    'peak e': 'mv_e',
    'e vel': 'mv_e',
    'mv e max vel': 'mv_e',
    'mv e velocity': 'mv_e',
    a: 'mv_a',
    'mv a': 'mv_a',
    'a wave': 'mv_a',
    'a velocity': 'mv_a',
    'mitral a': 'mv_a',
    'peak a': 'mv_a',
    'mv a max vel': 'mv_a',
    'mv a velocity': 'mv_a',
    "septal e'": 'e_sept',
    "e' septal": 'e_sept',
    "e' sep": 'e_sept',
    "e'sep": 'e_sept',
    "medial e'": 'e_sept',
    "e' medial": 'e_sept',
    "med e'": 'e_sept',
    "med peak e' vel": 'e_sept',
    'septal e prime': 'e_sept',
    "lateral e'": 'e_lat',
    "e' lateral": 'e_lat',
    "e' lat": 'e_lat',
    "e'lat": 'e_lat',
    "lat e'": 'e_lat',
    "lat peak e' vel": 'e_lat',
    'lateral e prime': 'e_lat',
    "average e'": 'e_avg',
    "mean e'": 'e_avg',
    "e' average": 'e_avg',
    "e' avg": 'e_avg',
    "avg e'": 'e_avg',
    "e/e'": 'ee_avg',
    "average e/e'": 'ee_avg',
    "e/e' average": 'ee_avg',
    "e/e' avg": 'ee_avg',
    "avg e/e'": 'ee_avg',
    "mean e/e'": 'ee_avg',
    'e/e prime': 'ee_avg',
    "septal e/e'": 'ee_sept',
    "e/e' septal": 'ee_sept',
    "e/e' sep": 'ee_sept',
    "e/med e'": 'ee_sept',
    "e/septal e'": 'ee_sept',
    "lateral e/e'": 'ee_lat',
    "e/e' lateral": 'ee_lat',
    "e/e' lat": 'ee_lat',
    "e/lat e'": 'ee_lat',
    "e/lateral e'": 'ee_lat',
    'e/a': 'mv_ea',
    'mv e/a': 'mv_ea',
    'e/a ratio': 'mv_ea',
    'mitral e/a': 'mv_ea',
    ivrt: 'ivrt',
    'pv s/d': 'pv_sd',
    's/d ratio': 'pv_sd',
    'pulmonary vein s/d': 'pv_sd',
    lars: 'lars',
    'la strain': 'lars',
    'la reservoir strain': 'lars',
    lasr: 'lars',
    // atria
    lav: 'lav',
    'la volume': 'lav',
    'la vol': 'lav',
    'lav biplane': 'lav',
    'la volume biplane': 'lav',
    'lav(mod-bp)': 'lav',
    lavi: 'lavi',
    'la volume index': 'lavi',
    'lav index': 'lavi',
    'la volume/bsa': 'lavi',
    'lavi biplane': 'lavi',
    'la volume indexed': 'lavi',
    'lav(mod-bp) indexed': 'lavi',
    'indexed la volume': 'lavi',
    rav: 'rav',
    'ra volume': 'rav',
    ravi: 'ravi_disks',
    'ra volume index': 'ravi_disks',
    'rav index': 'ravi_disks',
    'ra volume/bsa': 'ravi_disks',
    'ra esv index (a4c)': 'ravi_disks',
    'ra area': 'ra_area',
    'ra a4cs': 'ra_area',
    'ra major dimension': 'ra_major',
    'ra major axis': 'ra_major',
    'ra minor dimension': 'ra_minor',
    'ra minor axis': 'ra_minor',
    // right heart
    tapse: 'tapse',
    "s'": 'rv_s',
    "rv s'": 'rv_s',
    "tdi s'": 'rv_s',
    'rv s vel': 'rv_s',
    's prime': 'rv_s',
    "tricuspid s'": 'rv_s',
    "rv s' velocity": 'rv_s',
    fac: 'rv_fac',
    'rv fac': 'rv_fac',
    'fractional area change': 'rv_fac',
    'rv basal': 'rv_basal',
    'rv basal diameter': 'rv_basal',
    rvd1: 'rv_basal',
    'rv base': 'rv_basal',
    rvidd: 'rv_basal',
    rvdd: 'rv_basal',
    'rv diameter': 'rv_basal',
    'rv mid': 'rv_mid',
    'rv mid diameter': 'rv_mid',
    rvd2: 'rv_mid',
    rvd3: 'rv_long',
    'rv length': 'rv_long',
    'rv longitudinal diameter': 'rv_long',
    rvwt: 'rvwt',
    'rv wall thickness': 'rvwt',
    'rv free wall strain': 'rv_fws',
    'rv fws': 'rv_fws',
    'rv gls': 'rv_gls',
    trv: 'trv',
    'tr max': 'trv',
    'tr peak': 'trv',
    'tr velocity': 'trv',
    'tr vmax': 'trv',
    'tr max vel': 'trv',
    'tr peak velocity': 'trv',
    'peak tr velocity': 'trv',
    'tr jet velocity': 'trv',
    'tr max velocity': 'trv',
    'tr gradient': 'tr_pg',
    'tr pg': 'tr_pg',
    'tr peak gradient': 'tr_pg',
    'tr max pg': 'tr_pg',
    rvsp: 'rvsp',
    pasp: 'rvsp',
    'rv systolic pressure': 'rvsp',
    'pa systolic pressure': 'rvsp',
    'rvsp(tr)': 'rvsp',
    'right ventricular systolic pressure': 'rvsp',
    'pulmonary artery systolic pressure': 'rvsp',
    rap: 'rap',
    'ra pressure': 'rap',
    'rap systole': 'rap',
    'right atrial pressure': 'rap',
    ivc: 'ivc',
    'ivc diameter': 'ivc',
    'ivc size': 'ivc',
    'ivc collapse': 'ivc_collapse',
    'ivc collapsibility': 'ivc_collapse',
    'pa diameter': 'pa',
    'main pa': 'pa',
    'rvot vti': 'rvot_vti',
    'rvot acct': 'rvot_acct',
    'rvot acceleration time': 'rvot_acct',
    // aorta and aortic valve
    'aortic root': 'ao_sinus',
    'ao root': 'ao_sinus',
    'ao root diam': 'ao_sinus',
    sov: 'ao_sinus',
    'sinus of valsalva': 'ao_sinus',
    'sinuses of valsalva': 'ao_sinus',
    'aortic root diameter': 'ao_sinus',
    'ascending aorta': 'ao_asc',
    'asc ao': 'ao_asc',
    'asc aorta': 'ao_asc',
    'asc aorta diam': 'ao_asc',
    'proximal ascending aorta': 'ao_asc',
    'ascending aortic diameter': 'ao_asc',
    lvot: 'lvot_d',
    'lvot diameter': 'lvot_d',
    'lvot d': 'lvot_d',
    'lvot diam': 'lvot_d',
    'lvot vti': 'lvot_vti',
    'lv v1 vti': 'lvot_vti',
    'lvot vmax': 'lvot_vmax',
    'lvot velocity': 'lvot_vmax',
    'lvot peak velocity': 'lvot_vmax',
    v1: 'lvot_vmax',
    'lv v1 max': 'lvot_vmax',
    'av vmax': 'av_vmax',
    'av peak velocity': 'av_vmax',
    'ao v2 max': 'av_vmax',
    'aortic velocity': 'av_vmax',
    'peak av velocity': 'av_vmax',
    'aortic valve peak velocity': 'av_vmax',
    v2: 'av_vmax',
    'aortic peak velocity': 'av_vmax',
    'av peak vel': 'av_vmax',
    'av vti': 'av_vti',
    'ao v2 vti': 'av_vti',
    'aortic valve vti': 'av_vti',
    'av mean gradient': 'av_meangrad',
    'av mg': 'av_meangrad',
    'ao mean pg': 'av_meangrad',
    'aortic mean gradient': 'av_meangrad',
    'aortic valve mean gradient': 'av_meangrad',
    'av mean pg': 'av_meangrad',
    'av peak gradient': 'av_pg',
    'ao max pg': 'av_pg',
    'av pg': 'av_pg',
    'aortic peak gradient': 'av_pg',
    'av max pg': 'av_pg',
    'aortic valve peak gradient': 'av_pg',
    ava: 'ava',
    'aortic valve area': 'ava',
    'av area': 'ava',
    'ava(i,d)': 'ava',
    'ava(v,d)': 'ava',
    avai: 'avai',
    'ava index': 'avai',
    'indexed ava': 'avai',
    'ava/bsa': 'avai',
    dvi: 'av_vr',
    'velocity ratio': 'av_vr',
    'v1/v2': 'av_vr',
    'dimensionless index': 'av_vr',
    'av velocity ratio': 'av_vr',
    sv: 'sv',
    'stroke volume': 'sv',
    'sv(lvot)': 'sv',
    svi: 'svi',
    'stroke volume index': 'svi',
    'stroke index': 'svi',
    'ar pht': 'ar_pht',
    'ar pressure half-time': 'ar_pht',
    'ai pht': 'ar_pht',
    'ar vena contracta': 'ar_vcw',
    'ar vc': 'ar_vcw',
    'ar eroa': 'ar_eroa',
    'ar rvol': 'ar_rvol',
    'ar regurgitant volume': 'ar_rvol',
    'ar rf': 'ar_rf',
    'ar regurgitant fraction': 'ar_rf',
    // mitral
    'mv pht': 'mv_pht',
    'mitral pht': 'mv_pht',
    'mitral pressure half-time': 'mv_pht',
    mva: 'mva',
    'mitral valve area': 'mva',
    'mv area': 'mva',
    'mv mean gradient': 'ms_meangrad',
    'mitral mean gradient': 'ms_meangrad',
    'mv mean pg': 'ms_meangrad',
    'mr vena contracta': 'mr_vcw',
    'mr vc': 'mr_vcw',
    'mr eroa': 'mr_eroa',
    'mr rvol': 'mr_rvol',
    'mr regurgitant volume': 'mr_rvol',
    'mr rf': 'mr_rf',
    'mr regurgitant fraction': 'mr_rf',
    'pisa radius': 'pisa_r',
    'pisa r': 'pisa_r',
    'mr pisa radius': 'pisa_r',
    'aliasing velocity': 'alias_v',
    'alias velocity': 'alias_v',
    nyquist: 'alias_v',
    'nyquist limit': 'alias_v',
    'mr vmax': 'mr_vmax',
    'mr velocity': 'mr_vmax',
    'mr peak velocity': 'mr_vmax',
    'mr vti': 'mr_vti',
    // tricuspid and pulmonic
    'tr vena contracta': 'tr_vcw',
    'tr vc': 'tr_vcw',
    'tr eroa': 'tr_eroa',
    'tr pisa radius': 'tr_pisa_r',
    'tr rvol': 'tr_rvol',
    'tr regurgitant volume': 'tr_rvol',
    'tr jet area': 'tr_jet_area',
    'pr pht': 'pr_pht',
    'pr regurgitant fraction': 'pr_rf',
    'pr rf': 'pr_rf'
  };
  const PREFIX = new Set([
    'av',
    'aortic',
    'ao',
    'mv',
    'mitral',
    'tr',
    'tricuspid',
    'ar',
    'mr',
    'pr',
    'lvot',
    'rv',
    'la',
    'ra',
    'lv',
    'ivc'
  ]);
  // a unit that by itself says what was measured (68 yo)
  const UNIT_ID = { yo: 'age', 'y/o': 'age', yrs: 'age', years: 'age', 'years old': 'age' };
  const FW =
    'the|a|an|is|was|were|of|at|by|and|with|measures|measured|measuring|estimated|approximately|approx|about|calculated|normal|mildly|moderately|severely';
  const FILL = new RegExp(`^(?:(?:${FW})\\b\\s*)+|(?:\\s*\\b(?:${FW}))+$`, 'g');
  const norm = s =>
    String(s || '')
      .toLowerCase()
      .replace(/[′’`´]/g, "'")
      .replace(/\s*\/\s*/g, '/')
      .replace(/[^a-z0-9'\/()\-,. ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const UNITS =
    'mm\\s*hg|mmhg|cm\\/sec|cm\\/s|m\\/sec|m\\/s|ml\\/m2|ml\\/m²|ml|cc|cm2|cm²|cm\\/m2|cm\\/m²|g\\/m2|g\\/m²|grams\\/m2|grams\\/m²|grams|kg\\/m2|kg|lbs|lb|g|mm|cm|in|m2|m²|msec|ms|sec|bpm|%|years old|yrs|yo|y\\/o|years|degrees|°';
  const NUM = new RegExp(`(-?\\d+(?:[.,]\\d+)?)(?:\\s*(${UNITS}))?(?![A-Za-z0-9])`, 'gi');
  const UFIX = {
    'cm/sec': 'cm/s',
    'm/sec': 'm/s',
    sec: 's',
    msec: 'ms',
    grams: 'g',
    'grams/m2': 'g/m2',
    'grams/m²': 'g/m2',
    lbs: 'lbs',
    cc: 'ml'
  };

  /* Atul (Dec 24): words beside the name that change what the number is. "Prior LVEF 40%", "Stress LVEF 70", "Aortic valve area index",
     "RV EDV 3D" and "LVOT peak gradient" each hold a known name (LVEF, AVA, EDV, LVOT) but are not that measurement. Such a line is
     not guessed: it goes to the "Match to…" list. A word that is part of the name itself ("LV mass index") never counts here.
     Each entry: the words, and the inputs they may stand beside. */
  const ONLY = (words, ok) => ({ w: new Set(words.split(' ')), ok });
  const never = () => false;
  const byUnit = (re, also) => (id, unit) => re.test(unit) || (also || []).includes(id);
  const TURNS = [
    // another study, another state, or not a measured size
    ONLY('prior previous previously earlier former formerly last old', never),
    ONLY('stress exercise exertion dobutamine recovery target goal predicted score percentile', never),
    ONLY('valsalva', id => id === 'ao_sinus'),
    ONLY('index indexed indx idx bsa', (id, u) => /\/m²$/.test(u) || id === 'bsa'),
    // one view alone: a single-plane LV or LA volume is never used (limits C5)
    ONLY('2ch 3ch 4ch a2c a3c a4c 2c 4c sp2 sp4 ap2 ap4 single', id => !/^(lvedv|lvesv|lav)/.test(id)),
    // another chamber or valve
    ONLY('rv right rvot', id => /^(rv|tapse|tr|rap$|ra_|rav|ivc|pa$|pr_)/.test(id)),
    ONLY('lv left', id => !/^(rv|ra|tapse|tr|ts_|pr_)/.test(id)),
    ONLY('la', id => /^(la|pv_sd|mv_|e_|ee_)/.test(id)),
    ONLY('ra', id => /^(ra|rvsp|ivc|tr)/.test(id)),
    ONLY('atrial interatrial', id => /^(la|ra)/.test(id)),
    ONLY('av aortic ao ar ai', id => !/^(mr|ms|mv|tr|ts|pr_|pisa|alias)/.test(id)),
    ONLY('mv mitral mr', id => !/^(av|ar_|ao_|tr|ts|pr_|lvot)/.test(id)),
    ONLY('tv tricuspid tr', id => !/^(av|ar_|ao_|mr|ms|mv|pisa|alias|lv)/.test(id)),
    ONLY('pv pulmonic pulmonary pr', id => !/^(av|ar_|ao_|mr|ms|mv|pisa|alias|lv)/.test(id)),
    ONLY('lvot', id => !/^(rv|av_v|av_m|av_p|ao_|pr_|tr|mr|ms|mv)/.test(id)),
    ONLY('descending arch annulus annular stj sinotubular', id => !/^(ao_|lvot)/.test(id)),
    ONLY('prosthetic prosthesis bioprosthetic bioprosthesis mechanical tavr tavi', id => !/^(av|ms_|mv|mr|ar_|tr|ts_)/.test(id)),
    // another kind of number
    ONLY('gradient gradients pg mg', byUnit(/^mmHg$/)),
    ONLY('velocity vel vmax', byUnit(/^c?m\/s$/, ['ava', 'avai', 'av_vr'])),
    ONLY('vti tvi integral', id => /_vti$|^(ava|avai|av_vr|sv|svi)$/.test(id)),
    ONLY('area', byUnit(/^cm²/)),
    ONLY('volume vol', byUnit(/^mL/)),
    ONLY('mass', id => /mass/.test(id)),
    ONLY('diameter dimension', byUnit(/^cm/)),
    ONLY('ratio', byUnit(/^$/)),
    ONLY('time duration deceleration decel acceleration', byUnit(/^ms$/)),
    ONLY('collapse collapses collapsing collapsibility', id => id !== 'ivc')
  ];
  // the rest of the label, beside the name found in it: true when it holds one of those words, or the name of another measurement
  function turned(f, unitOf) {
    if (!f || !f.rest.length) return false;
    const w = f.rest
      .join(' ')
      .replace(/area[- ]length/g, ' ') // "LA volume (area-length)": a method
      .split(/[^a-z0-9']+/)
      .filter(Boolean);
    if (w.some(x => TURNS.some(t => t.w.has(x) && !t.ok(f.id, unitOf(f.id))))) return true;
    return f.rest.some(x => {
      const n = x.replace(/^[(\-.,]+|[)\-.,]+$/g, '');
      return (n.length > 2 || n === 'sv') && T[n] && T[n] !== f.id && !/^(lvot|bsa)$/.test(n); // those two have their own rule above
    });
  }
  // "LVEF 40% previously", "LVEF 70% at peak stress": the same words written straight after the last number of the line
  const AFTER =
    /^\s*[(,]?\s*(?:(?:previously|prior|before|earlier)|(?:on|in|at|from|with|after|during)\s+(?:the\s+)?(?:last|prior|previous|peak|stress|exercise|dobutamine)(?:\s+(?:stress|exercise|study|echo|exam|test|dose))?)\s*\)?\s*\.?\s*$/i;

  // find the longest table name inside a label (whole words), preferring the one nearest the number
  const match = label => (find(label) || { id: null }).id;
  function find(label) {
    const l0 = norm(label)
      .replace(/[:=]+$/, '')
      .trim();
    if (T[l0]) return { id: T[l0], rest: [] };
    const l = l0.replace(FILL, '').trim();
    if (!l) return null;
    if (T[l]) return { id: T[l], rest: [] };
    const w = l.split(' ');
    let best = null;
    for (let i = 0; i < w.length; i++)
      for (let j = i + 1; j <= w.length; j++) {
        const p = w.slice(i, j).join(' ');
        if (!T[p] || p.length < 2 || (p.length < 3 && j - i === 1 && w.length > 1)) continue; // short names only as the whole label
        const score = p.length * 100 + j; // longer first, then nearer the end (the number)
        if (!best || score > best.score) best = { id: T[p], score, rest: w.slice(0, i).concat(w.slice(j)) };
      }
    return best;
  }

  function read(text, INPUTS) {
    const ids = new Set((INPUTS || []).map(i => i.id));
    const unitOf = id => ((INPUTS || []).find(i => i.id === id) || {}).unit || '';
    const values = [],
      unknown = [],
      seen = new Set();
    for (const line0 of String(text || '')
      .replace(/\r/g, '')
      .split(/\n|;/)) {
      const line = line0.replace(/[\u200b-\u200d\ufeff]/g, '');
      if (!/\d/.test(line)) continue;
      let m,
        last = 0;
      NUM.lastIndex = 0;
      const hits = [];
      while ((m = NUM.exec(line))) {
        const before = line.slice(0, m.index);
        if (/[A-Za-z]$/.test(before) && !/[\s:=(]$/.test(before)) continue; // part of a word (A4C, RVD1, v2)
        if (/\d\s*$/.test(before) && m[1][0] === '-') {
          if (hits.length) {
            const h0 = hits[hits.length - 1];
            h0.range = true;
            h0.hi = Math.abs(Number(m[1].replace(',', '.')));
            if (!h0.unit && m[2]) h0.unit = m[2].toLowerCase().replace(/\s+/g, '');
            h0.end = m.index + m[0].length;
          }
          continue;
        } // 60-65%: a range (Nov 29: the middle is used and flagged; was the first number)
        if (/\d\s*(?:to|–|—)\s*$/i.test(before) && hits.length && hits[hits.length - 1].end >= m.index - 5) {
          const h0 = hits[hits.length - 1];
          h0.range = true;
          h0.hi = Number(m[1].replace(',', '.'));
          if (!h0.unit && m[2]) h0.unit = m[2].toLowerCase().replace(/\s+/g, '');
          h0.end = m.index + m[0].length;
          continue;
        } // "45 to 50", "45–50"
        if (/\d[\/:]$/.test(before) || /^[\/:]\d/.test(line.slice(m.index + m[0].length))) continue; // 120/80, 3:16 (both parts)
        const cmp = /(<=|>=|≤|≥|<|>|less than|greater than|more than|under|over|above|below)\s*$/i.exec(before);
        hits.push({
          n: Number(m[1].replace(',', '.')),
          raw: m[0].trim(),
          unit: (m[2] || '').toLowerCase().replace(/\s+/g, ''),
          start: cmp ? cmp.index : m.index,
          end: m.index + m[0].length,
          cmp: cmp ? cmp[1].toLowerCase() : ''
        });
      }
      let ectx = ''; // 'e' after an e′ value, 'ee' after an E/e′ value (for a bare "lateral 12" that follows)
      let ctx = ''; // "AV peak velocity 3.2 m/s, mean gradient 22 mmHg": the second label borrows "AV"
      hits.forEach((h, k) => {
        // the label: the words between the previous number (or a comma) and this one; failing that, the words after it
        // "62 F", "68 M", "58 year old man": an age; "165 cm", "60 kg" with no name: height and weight
        const after = line.slice(h.end, k + 1 < hits.length ? hits[k + 1].start : line.length);
        if (
          !h.unit &&
          /^\s*(?:-?\s*(?:years?|yrs?)[- ]old\b|(?:m|f|male|female|man|woman|yo)\b)/i.test(after) &&
          h.n >= 1 &&
          h.n <= 120 &&
          !seen.has('age')
        ) {
          seen.add('age');
          values.push({ id: 'age', value: h.n, unit: 'y', label: 'age' });
          return;
        }
        let label = line
          .slice(k ? hits[k - 1].end : 0, h.start)
          .split(/,(?!\d)|\.(?=\s|$)|^\d*\.\s/)
          .pop()
          .replace(/\(\s*$/, '');
        if (!/[a-z]/i.test(label))
          label = line.slice(h.end, k + 1 < hits.length ? hits[k + 1].start : line.length).split(/,|\.(?:\s|$)/)[0];
        label = label
          .replace(/^[\s.\/\d]+/, '')
          .trim()
          .slice(-60);
        if (/\b\d{1,2}[-\/]\w{2,9}[-\/]\d{2,4}\b/.test(h.raw)) return;
        let unit = UFIX[h.unit] || h.unit;
        let f = UNIT_ID[unit] ? null : find(label);
        // the name is there, but a word beside it changes the meaning (Atul, Dec 24): listed to match, never guessed
        const late = !!f && k === hits.length - 1 && AFTER.test(after);
        let turn = turned(f, unitOf) || late;
        if (late) label += ` (${after.replace(/[(),.]/g, ' ').trim()})`; // so the list shows why
        let id = UNIT_ID[unit] || (f && !turn ? f.id : null);
        if (!id && !/[a-z]/i.test(label))
          id =
            unit === 'cm' && h.n >= 100 && h.n <= 230 ? 'height' : /^(kg|lb|lbs)$/.test(unit) && h.n >= 20 && h.n <= 400 ? 'weight' : null;
        if (!id && !turn && ctx) {
          f = find(ctx + ' ' + label);
          turn = turned(f, unitOf);
          id = f && !turn ? f.id : null;
        }
        // "e' septal 9 lateral 12", "E/e' septal 14, lateral 9": a bare septal/medial/lateral borrows the e' or E/e' named just before
        const side = /^(?:and\s+)?(septal|medial|sept?|med|lateral|lat)$/i.exec(norm(label));
        if (!id && side && ectx) id = (ectx === 'ee' ? 'ee_' : 'e_') + (/^l/i.test(side[1]) ? 'lat' : 'sept');
        if (id && /^(e_sept|e_lat|e_avg)$/.test(id)) ectx = 'e';
        else if (id && /^ee_/.test(id)) ectx = 'ee';
        else if (id) ectx = '';
        // "E/e' 9 (septal)": the site written after the number decides which E/e' or e' it is
        const site = /^\s*\(?\s*(septal|medial|lateral|average|avg|mean)\b/i.exec(after);
        if (site && (id === 'ee_avg' || id === 'e_avg') && /^(e\/e'|e')$/.test(norm(label).replace(FILL, '').trim()))
          id = (id === 'ee_avg' ? 'ee_' : 'e_') + (/^l/i.test(site[1]) ? 'lat' : /^(s|med)/i.test(site[1]) ? 'sept' : 'avg');
        const pre = norm(label)
          .split(' ')
          .find(w => PREFIX.has(w));
        if (pre) ctx = pre;
        if (UNIT_ID[unit]) unit = 'y';
        // Nov 29: a range is read as its middle and says so; "<20" or ">70" is read as that number and says so
        let val = h.n,
          note = '';
        if (h.range && isFinite(h.hi) && h.hi !== h.n) {
          val = Math.round(((h.n + h.hi) / 2) * 100) / 100;
          note = `Range ${h.n}–${h.hi}: the middle (${val}) is used; enter one number if the ends would be graded differently`;
        } else if (h.cmp) note = `Written as "${h.cmp} ${h.n}": read as ${h.n}; please check`;
        if (id && ids.has(id) && !seen.has(id)) {
          seen.add(id);
          values.push(Object.assign({ id, value: val, unit, label: label || id }, note ? { approx: true, note } : {}));
        } else if (id && ids.has(id) && seen.has(id)) {
          // a second, different value of a measurement already read: the first is used, the second is listed so it isn't lost silently (ChatGPT review, Dec 9)
          const first = values.find(x => x.id === id);
          if (first && first.value !== val)
            unknown.push({ label: `${label || id} (second value; ${first.value} is used)`, raw: h.raw, n: h.n, unit, dup: id });
        } else if (!id)
          unknown.push({ label: /[a-z]/i.test(label) ? label.replace(/[:=]\s*$/, '').trim() : '(no name)', raw: h.raw, n: h.n, unit }); // Atul (Nov 26): unnamed numbers too
      });
    }
    // height written in feet and inches (5'10", 5 ft 10 in): read as cm, flagged
    const ft = /\b(?:height|ht)\b[^\d\n]{0,12}(\d)\s*(?:'|′|’|ft\.?|feet|foot)\s*(\d{1,2})?\s*(?:"|″|”|in\.?|inches)?/i.exec(
      String(text || '')
    );
    if (ft && ids.has('height')) {
      const cm = Math.round((Number(ft[1]) * 12 + Number(ft[2] || 0)) * 2.54);
      const i0 = values.findIndex(v => v.id === 'height');
      if (i0 >= 0) values.splice(i0, 1);
      values.push({
        id: 'height',
        value: cm,
        unit: 'cm',
        label: 'height',
        approx: true,
        note: `Read from ${ft[1]} ft ${ft[2] || 0} in (${cm} cm); please check`
      });
      for (let k = unknown.length - 1; k >= 0; k--)
        if (unknown[k].label === '(no name)' && String(unknown[k].n) === String(Number(ft[2] || NaN))) unknown.splice(k, 1);
    }
    // atrial fibrillation stated in the text (the diastolic chart doesn't apply); "no AF", "history of AF" and "paroxysmal AF" are left alone
    if (ids.has('rhythm_af')) {
      const t = String(text || '');
      const af =
        /\b(?:in|rhythm:?|rhythm is|rhythm was)\s+(?:atrial fibrillation|a[- ]?fib|af)\b|\b(?:atrial fibrillation|a[- ]?fib)\b(?=\s*(?:during|throughout|at the time|rhythm))/i.exec(
          t
        );
      if (
        af &&
        !/\b(?:no|not in|without|history of|hx of|prior|previous|paroxysmal)\s+$/i.test(
          t.slice(0, af.index + (/^(in|rhythm)/i.test(af[0]) ? 0 : 0)).slice(-30)
        )
      )
        values.push({ id: 'rhythm_af', value: 1, unit: '', label: 'atrial fibrillation' });
    }
    return { values, unknown: unknown.slice(0, 25) };
  }

  // measurements a number with this unit could be (for the "match it yourself" list); no unit → every numeric one
  function candidates(unit, INPUTS) {
    const u = String(unit || '')
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/²/g, '2')
      .replace(/^mm\/?hg$/, 'mmhg');
    const num = (INPUTS || []).filter(i => !i.options);
    if (!u) return num.map(i => i.id);
    const ok = num.filter(i => i.units && i.units[u] !== undefined);
    return (ok.length ? ok : num).map(i => i.id);
  }

  const api = { read, match, candidates, TABLE: T };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoFreeText = api;
})(typeof window !== 'undefined' ? window : this);
