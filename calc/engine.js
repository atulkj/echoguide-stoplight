/* EchoGuide calculator engine: every calculation and grade is done here, never by the AI.
   compute(state, REF) -> { groups, notes }
   state = { sex: 'M'|'F'|null, values: { inputId: number in canonical units } }
   Needs RefCalc (classify.js). Works in the browser (window.EchoEngine) and Node (module.exports). */
(function (root) {
  const RC = typeof module !== 'undefined' && module.exports ? require('./classify.js') : root.RefCalc;
  const VALVES = typeof module !== 'undefined' && module.exports ? require('./valves.js') : root.EchoValves;

  const GROUPS = [
    { key: 'body', title: 'Body size' },
    { key: 'lv', title: 'LV size, function and mass', topic: 'lv-size-and-function', img: 0 },
    { key: 'lvgeo', title: 'LV geometry', topic: 'lv-size-and-function', img: 1 },
    { key: 'la', title: 'Left atrium', topic: 'la-size', img: 0 },
    { key: 'rv_size', title: 'RV size', topic: 'rv-size', img: 0 },
    { key: 'rv_function', title: 'RV function and haemodynamics', topic: 'rv-function', img: 0 },
    { key: 'ra', title: 'Right atrium', topic: 'ra-size', img: 0 },
    { key: 'ivc', title: 'IVC and RA pressure', topic: 'ivc-dimensions', img: 0 },
    { key: 'aorta', title: 'Aorta', topic: 'aorta-size', img: 0 },
    { key: 'flow', title: 'Stroke volume and shunt', topic: null },
    { key: 'av', title: 'Aortic valve', topic: 'aortic-stenosis', img: 0 },
    { key: 'ms', title: 'Mitral valve area', topic: 'mitral-stenosis', img: 0 },
    { key: 'mr', title: 'Mitral regurgitation (PISA)', topic: 'mitral-regurgitation', img: 1 },
    { key: 'dia', title: 'Diastolic function (ASE 2025)', topic: 'lv-diastology', img: 0 },
    { key: 'peri', title: 'Pericardium', topic: null }
  ];
  const TABLE_GROUP = { lv: 'lv', la: 'la', rv_size: 'rv_size', rv_function: 'rv_function', ra: 'ra' };

  const r2 = (x, d) => {
    const k = Math.pow(10, d);
    return Math.round((x + Math.sign(x) * 1e-9) * k) / k;
  };
  const f = (x, d) => (x === undefined || x === null || !isFinite(x) ? '–' : r2(x, d).toFixed(d));
  const dec = x => {
    const s = String(x);
    return s.includes('.') ? s.split('.')[1].length : 0;
  };

  /* The lowest and highest believable value of each measurement that can decide a result (Atul, Dec 25, 2026: "Yes, use these limits";
     EchoGuide's own rule, C46: no ASE document prints any). They lie far outside what is seen in patients, so that only a typing mistake
     or a wrong unit is refused. In the code's units (lengths in cm). A lowest value of 0 means "above 0"; only an RA pressure can be 0.
     A value outside is not used for anything: it is listed as "Not graded: check the measurement", and the next measurement decides. */
  const LIMITS = {
    lvef: [1, 100],
    lvidd: [2, 12],
    lvidd_i: [1, 8],
    lvedv: [10, 1000],
    lvedv_i: [5, 500],
    ivsd: [0.3, 7],
    lvpwd: [0.3, 7],
    lvmass_lin_i: [0, 700],
    rwt: [0, 5],
    lavi: [5, 500],
    ravi_disks: [0, 500],
    ravi_al: [0, 500],
    ra_area: [0, 150],
    ra_minor: [1, 15],
    ra_major: [1, 15],
    rv_3d_edv_i: [0, 500],
    rv_basal: [1, 12],
    rv_basal_i: [0.5, 8],
    rv_mid: [1, 12],
    pa: [1, 12],
    tapse: [0.3, 7],
    rv_s: [1, 40],
    rv_fac: [1, 100],
    rv_3d_ef: [1, 100],
    rv_fws: [1, 100],
    trv: [0, 8],
    rvsp: [0, 200],
    rap: [0, 50],
    ivc: [0.3, 7],
    ao_sinus: [1, 15],
    ao_asc: [1, 15],
    svi: [0, 200],
    e_sept: [1, 40],
    e_lat: [1, 40],
    e_avg: [1, 40],
    ee_sept: [0, 100],
    ee_lat: [0, 100],
    ee_avg: [0, 100],
    mv_ea: [0, 20],
    lars: [1, 100],
    pv_sd: [0, 20],
    av_vmax: [0, 8],
    av_meangrad: [0, 200],
    ava: [0, 15],
    avai: [0, 10],
    av_vr: [0, 3],
    mva: [0, 15],
    ms_meangrad: [0, 60],
    mv_pht: [10, 1000],
    ts_area: [0, 15],
    ts_meangrad: [0, 60],
    ts_pht: [10, 1000],
    ts_vti: [0, 300],
    ar_eroa: [0, 5],
    ar_rvol: [0, 500],
    ar_rf: [1, 100],
    mr_eroa: [0, 5],
    mr_rvol: [0, 500],
    mr_rf: [1, 100],
    tr_eroa: [0, 5],
    tr_rvol: [0, 500],
    pr_rf: [1, 100]
  };
  const CHECK = 'Not graded: check the measurement';
  // a strain is printed with or without its minus sign; on a velocity the sign only says which way the blood or the wall moves
  const STRAIN = ['rv_fws', 'lars'];
  const VELOCITY = [
    'av_vmax',
    'trv',
    'lvot_vmax',
    'mr_vmax',
    'mv_e',
    'mv_a',
    'e_sept',
    'e_lat',
    'e_avg',
    'rv_s',
    'tv_e',
    'alias_v',
    'tr_alias_v',
    'pmr_alias_v',
    'pav_vmax',
    'pmv_vmax',
    'ptv_vmax'
  ];
  const aboveZero = id => LIMITS[id][0] === 0 && id !== 'rap';
  function outside(id, v) {
    if (!LIMITS[id] || typeof v !== 'number') return false;
    const [lo, hi] = LIMITS[id],
      x = STRAIN.includes(id) || VELOCITY.includes(id) ? Math.abs(v) : v;
    return (aboveZero(id) ? !(x > 0) : x < lo - 1e-9) || x > hi + 1e-9;
  }
  const believable = (id, unit) => {
    const [lo, hi] = LIMITS[id],
      u = !unit ? '' : unit === '%' ? '%' : ' ' + unit;
    return aboveZero(id) ? `above 0, up to ${hi}${u}` : `${lo}–${hi}${u}`;
  };
  // where a measurement without a typed table row is listed (a valve's own measurements: with that valve, calc/valves.js)
  const LISTED_IN = {
    ivc: 'ivc',
    svi: 'flow',
    rwt: 'lvgeo',
    ao_sinus: 'aorta',
    ao_asc: 'aorta',
    e_sept: 'dia',
    e_lat: 'dia',
    e_avg: 'dia',
    ee_sept: 'dia',
    ee_lat: 'dia',
    ee_avg: 'dia',
    mv_ea: 'dia',
    lars: 'dia',
    pv_sd: 'dia'
  };

  // ASE 2025 diastolic recommendations, Figure 3 legend: conditions where the sinus-rhythm algorithm is not applied (Atul, Dec 10)
  const DD_EXCL = [
    ['rhythm_af', 'atrial fibrillation'],
    ['dd_x_ms', 'mitral stenosis'],
    ['dd_x_mr', 'severe primary mitral regurgitation'],
    ['dd_x_mac', 'moderate or severe mitral annular calcification'],
    ['dd_x_mvi', 'mitral valve repair, replacement or TEER'],
    ['dd_x_htx', 'heart transplant'],
    ['dd_x_ph', 'noncardiac pulmonary hypertension'],
    ['dd_x_cp', 'pericardial constriction'],
    ['dd_x_lvad', 'LV assist device']
  ];

  /* ASE 2025 LV diastolic function grading & LAP estimation.
     A measurement that isn't entered is not available: never assumed abnormal, and never assumed normal either (see below). */
  function diastolic(V, has, out, R, ctx) {
    const c = R.cut,
      add = (id, label, shown, unit, how, extra = {}) =>
        out.dia.push(
          Object.assign(
            { id, label, value: null, shown, unit, status: 'info', grades: [], message: '', normal: '', how, derived: true },
            extra
          )
        );
    const E = has('mv_e') ? V.mv_e : null;
    const eS = has('e_sept') ? V.e_sept : null,
      eL = has('e_lat') ? V.e_lat : null;
    const eA = has('e_avg') ? V.e_avg : eS !== null && eL !== null ? (eS + eL) / 2 : null;
    // a calculated ratio outside its believable range is set aside like an entered one (C46)
    const ratio = (id, a, b, how) => {
      if (a === null || !b) return null;
      if (!outside(id, a / b)) return a / b;
      ctx.refuse(id, a / b, how);
      return null;
    };
    const eeS = has('ee_sept') ? V.ee_sept : ratio('ee_sept', E, eS, `${E} ÷ ${eS}`);
    const eeL = has('ee_lat') ? V.ee_lat : ratio('ee_lat', E, eL, `${E} ÷ ${eL}`);
    const eeA = has('ee_avg') ? V.ee_avg : ratio('ee_avg', E, eA, `${E} ÷ ${f(eA, 2)}`);
    // E/A only from a positive A velocity: an A of 0 made E/A infinite, read as "E/A ≥2" (ChatGPT review, Dec 9)
    const EA = has('mv_ea') ? V.mv_ea : ratio('mv_ea', E, has('mv_a') ? V.mv_a : null, `${V.mv_e} ÷ ${V.mv_a}`);
    // Atul (Dec 13; EchoGuide's own convention): the chart compares PASP as a whole number, the way the RV table grades RVSP
    // (34.6 mmHg is 35 in both places), like LAVI (Dec 3). Before, the table read "mildly abnormal" and the chart "not increased".
    const trv = has('trv') ? V.trv : null,
      paspRaw = ctx.paspVal,
      pasp = paspRaw === null || paspRaw === undefined ? null : Math.round(paspRaw + 1e-9),
      lavi = ctx.laviVal;
    const lars = has('lars') ? Math.abs(V.lars) : null,
      pvsd = has('pv_sd') ? V.pv_sd : null,
      ivrt = has('ivrt') ? V.ivrt : null;
    const any = (...xs) => xs.some(x => x !== null && x !== undefined);
    const r1 = x => f(x, 1),
      r2 = x => f(x, 2);

    // ratios shown as plain values
    if (EA !== null) add('ea', 'Mitral E/A', r1(EA), '', has('mv_ea') ? 'As entered' : `${V.mv_e} ÷ ${V.mv_a}`);
    else if (E !== null && has('mv_a') && V.mv_a === 0)
      add('ea', 'Mitral E/A', 'Not used', '', 'A velocity 0 cm/s: E/A can\u2019t be calculated, so it isn\u2019t used. Check the measurement.');
    if (eA !== null && !has('e_avg')) add('e_avg', 'Average e′', r1(eA), 'cm/s', `(${eS} + ${eL}) ÷ 2`);
    for (const [id, lab, val, src] of [
      ['ee_s', 'E/e′ septal', eeS, 'ee_sept'],
      ['ee_l', 'E/e′ lateral', eeL, 'ee_lat'],
      ['ee_avg', 'E/e′ average', eeA, 'ee_avg']
    ])
      if (val !== null)
        add(id, lab, r1(val), '', has(src) ? 'As entered' : id === 'ee_avg' ? `${E} ÷ ${r2(eA)}` : `${E} ÷ ${id === 'ee_s' ? eS : eL}`);
    for (const id of ['e_sept', 'e_lat'])
      if (has(id)) add(id, id === 'e_sept' ? 'Septal e′' : 'Lateral e′', String(V[id]), 'cm/s', 'As entered');
    if (lars !== null) add('lars', 'LA reservoir strain', String(lars), '%', 'As entered');
    if (pvsd !== null) add('pv_sd', 'Pulmonary vein S/D', String(pvsd), '', 'As entered');
    if (ivrt !== null) add('ivrt', 'IVRT', String(ivrt), 'ms', 'As entered');

    // Only run the algorithm when diastolic measurements were given
    if (!any(eS, eL, eA, eeS, eeL, eeA, EA, lars, pvsd, ivrt)) return;

    const tri = (avail, hit) => (avail ? hit : null);
    // N11 (Atul, Nov 17): no rounding in the diastolic chart; values are compared exactly as printed (1e-9 guards float noise)
    const GE = (x, k) => x >= k - 1e-9,
      LE = (x, k) => x <= k + 1e-9,
      GT = (x, k) => x > k + 1e-9;
    const v1 = tri(
      any(eS, eL, eA),
      (eS !== null && LE(eS, c.e_sept)) || (eL !== null && LE(eL, c.e_lat)) || (eA !== null && LE(eA, c.e_avg))
    );
    const v2 = tri(
      any(eeS, eeL, eeA),
      (eeS !== null && GE(eeS, c.ee_sept)) || (eeL !== null && GE(eeL, c.ee_lat)) || (eeA !== null && GE(eeA, c.ee_avg))
    );
    const v3 = tri(any(trv, pasp), (trv !== null && GE(trv, c.trv)) || (pasp !== null && GE(pasp, c.pasp)));
    const sh = (x, cut) => (r1(x) * 1 === cut && Math.abs(x - cut) > 1e-9 ? f(x, 2) : r1(x)); // show 2 decimals when 1 would hide which side of the cut-off it is
    const why1 = [eS !== null && `septal ${eS}`, eL !== null && `lateral ${eL}`, eA !== null && `average ${sh(eA, c.e_avg)}`]
      .filter(Boolean)
      .join(', ');
    const why2 = [
      eeS !== null && `septal ${sh(eeS, c.ee_sept)}`,
      eeL !== null && `lateral ${sh(eeL, c.ee_lat)}`,
      eeA !== null && `average ${sh(eeA, c.ee_avg)}`
    ]
      .filter(Boolean)
      .join(', ');
    const why3 = [
      trv !== null && `TR ${trv} m/s`,
      pasp !== null &&
        `PASP ${f(pasp, 0)} mmHg${Math.abs(paspRaw - pasp) > 1e-9 ? ` (${f(paspRaw, 1)}, rounded to a whole number as in the RV table: EchoGuide\u2019s convention)` : ''}`
    ]
      .filter(Boolean)
      .join(', ');
    const yn = (v, why, need) =>
      v === null
        ? { shown: 'Not available', status: 'warn', how: need }
        : { shown: v ? 'Yes' : 'No', status: 'graded', grades: [v ? 'mild' : 'normal'], word: true, message: v ? 'Yes' : 'No', how: why };
    const show = (id, label, o) =>
      out.dia.push({
        id,
        label,
        value: null,
        unit: '',
        normal: o.normal || '',
        derived: true,
        grades: o.grades || [],
        message: o.message || '',
        status: o.status,
        shown: o.status === 'warn' ? '' : o.shown,
        how: o.how,
        word: o.word,
        warnText: o.status === 'warn' ? o.shown : undefined,
        cta: o.cta
      });
    const GCLASS = { Normal: 'normal', 'Grade 1': 'mild', 'Grade 2': 'moderate', 'Grade 3': 'severe' };
    const note = [],
      CTA = 'Review the ASE flowchart';
    const missing = [v1 === null && 'e′', v2 === null && 'E/e′', v3 === null && 'TR velocity / PASP'].filter(Boolean);

    /* ---- Atul, Nov 17: follow the chart strictly. Top part (Step 1–2) first; only if it shows diastolic dysfunction,
       go on to the grading chart. A measurement that isn't entered is treated as not available (never assumed abnormal). ---- */
    const m = [
      [eeA, x => GT(x, c.ee_avg_step2), `average E/e′ >${c.ee_avg_step2}`, 'average E/e′'],
      [lars, x => LE(x, c.lars), `LARS ≤${c.lars}%`, 'LARS'],
      [EA, x => LE(x, c.ea_low) || GE(x, c.ea_high), `E/A ≤${c.ea_low} or ≥${c.ea_high}`, 'E/A'],
      [lavi, x => GT(x, c.lavi), `LAVI >${c.lavi} mL/m²`, 'LAVI']
    ];
    const known = m.filter(x => x[0] !== null),
      hits = known.filter(x => x[1](x[0])),
      hitN = hits.length,
      notAvail = m.filter(x => x[0] === null).map(x => x[3]);
    const present = v1 === true ? hitN >= 1 : hitN >= 2;
    // the path through the chart as data, for the reference card (Dec 15): the same facts the sentences below are written from
    // items / rule / path (Dec 15): each step's own values and cut-offs, so a page can lay the chart out step by step
    // without working anything out itself
    const whole = x => (Math.abs(x - Math.round(x)) > 1e-9 ? f(x, 1) : f(x, 0));
    const m2 = [
      ['Average E/e′', eeA, m[0], `>${c.ee_avg_step2}`, '', x => sh(x, c.ee_avg_step2)],
      ['LARS', lars, m[1], `≤${c.lars}%`, '%', String],
      [
        'E/A',
        EA,
        m[2],
        `≤${c.ea_low} or ≥${c.ea_high}`,
        '',
        x => (r1(x) === sh(x, c.ea_low) && r1(x) === sh(x, c.ea_high) ? r1(x) : f(x, 2))
      ],
      ['LAVI', lavi, m[3], `>${c.lavi}`, 'mL/m²', whole]
    ];
    const trace = {
      step1: {
        reduced: v1,
        why: why1,
        items: [
          ['Septal e′', eS, c.e_sept, String],
          ['Lateral e′', eL, c.e_lat, String],
          ['Average e′', eA, c.e_avg, x => sh(x, c.e_avg)]
        ]
          .filter(x => x[1] !== null)
          .map(x => ({ name: x[0], shown: String(x[3](x[1])), unit: 'cm/s', cut: `≤${x[2]}`, met: LE(x[1], x[2]) }))
      },
      step2: {
        present: hits.map(x => x[2]),
        normal: known.filter(x => !x[1](x[0])).map(x => x[3]),
        na: notAvail,
        items: m2.map(x => ({
          name: x[0],
          shown: x[1] === null ? '' : String(x[5](x[1])),
          unit: x[4],
          cut: x[3],
          state: x[1] === null ? 'na' : x[2][1](x[1]) ? 'abnormal' : 'normal'
        }))
      },
      rule:
        v1 === true
          ? 'e′ is reduced, so one abnormal Step 2 marker is enough. (When e′ is not reduced, two are needed.)'
          : v1 === false
            ? 'e′ is not reduced, so two abnormal Step 2 markers are needed. (With a reduced e′, one is enough.)'
            : 'e′ was not measured, so two abnormal Step 2 markers are needed.',
      path: null, // the way through the grading chart, in the engine's own words, one part per turn
      screen: null, // 'positive' | 'not_present' | 'not_assessed'
      vars: null, // the three grading variables, once the grading chart is applied
      row: null, // 'all_normal' | 'e_only' | 'other' | 'three'
      markers: null, // the LAP markers box, when the path goes through it
      lap: null,
      grade: null
    };
    const rule =
      v1 === true
        ? 'e′ reduced, so present with ≥1 Step 2 marker'
        : v1 === false
          ? 'e′ preserved, so present with ≥2 Step 2 markers'
          : 'e′ not available, so present with ≥2 Step 2 markers';
    const sHow = `Step 1: e′ ${v1 === null ? 'not available' : (v1 ? 'reduced' : 'preserved') + ` (${why1})`}. Step 2 markers present: ${hitN ? hits.map(x => x[2]).join(', ') : 'none'}${
      known.length > hitN
        ? `; normal: ${known
            .filter(x => !x[1](x[0]))
            .map(x => x[3])
            .join(', ')}`
        : ''
    }${notAvail.length ? `; not available: ${notAvail.join(', ')}` : ''}. Rule: ${rule}.`;
    // Atul (Nov 26): a positive screen isn't a finding; it only sends the case to the grading chart, so it reads neutral
    // Atul, Dec 3 (after the calculator review): EchoGuide's own rule for missing measurements; the chart doesn't print one.
    // A screen that isn't positive is called Normal only when it was really assessed: e′ entered and not reduced (enough on
    // its own, "that is what we do clinically"), or e′ reduced with at least one Step 2 marker measured (the chart's own
    // rule). Without e′ a screen that isn't positive is never Normal: insufficient measurements to assess.
    // Before this, E/A alone, E/e′ 20 alone, or a reduced e′ with nothing else, read "Normal diastolic function".
    const lacking =
      present || v1 === false
        ? null
        : v1 === null
          ? 'e′ wasn\u2019t entered and fewer than two Step 2 markers are abnormal'
          : known.length
            ? null
            : 'e′ is reduced, but none of the Step 2 markers (average E/e′, LARS, E/A, LAVI) was measured';
    trace.screen = lacking ? 'not_assessed' : present ? 'positive' : 'not_present';
    if (lacking) trace.lacking = lacking;
    if (lacking) show('dd_screen', 'Step 1–2: diastolic dysfunction present?', { shown: 'Not assessed', status: 'warn', how: sHow });
    else
      show('dd_screen', 'Step 1–2: diastolic dysfunction present?', {
        shown: present ? 'Screen positive' : 'Not present',
        status: 'graded',
        grades: [present ? 'step' : 'normal'],
        word: true,
        message: present ? 'Screen positive → grading chart' : 'Not present',
        how: sHow
      });

    if (lacking) {
      show('dd_grade', 'Diastolic function', {
        shown: 'Insufficient measurements to assess',
        status: 'warn',
        how: `Not assessed: ${lacking}. EchoGuide\u2019s own rule for missing measurements (the ASE chart doesn\u2019t print one): diastolic function is called normal with a normal e′, or with a reduced e′ when at least one Step 2 marker was measured and none is abnormal; without e′ it is not called normal.`,
        cta: CTA
      });
    } else if (!present) {
      show('dd_grade', 'Diastolic function', {
        shown: 'Normal',
        status: 'graded',
        grades: ['normal'],
        word: true,
        message: 'Normal diastolic function',
        how: 'No diastolic dysfunction by Step 1–2, so the grading chart isn\u2019t applied.',
        cta: CTA
      });
    } else {
      const yn2 = (v, why) =>
        v === null ? { shown: 'Not available', status: 'warn', how: 'Not entered; treated as not available' } : yn(v, why, '');
      show('dd_v1', `1. Reduced e′ (septal ≤${c.e_sept}, lateral ≤${c.e_lat} or average ≤${c.e_avg} cm/s)`, yn2(v1, why1));
      show('dd_v2', `2. Increased E/e′ (septal ≥${c.ee_sept}, lateral ≥${c.ee_lat} or average ≥${c.ee_avg})`, yn2(v2, why2));
      show('dd_v3', `3. Increased TR velocity ≥${c.trv} m/s or PASP ≥${c.pasp} mmHg`, yn2(v3, why3));

      // LAP markers (purple box): PV S/D, LARS, LAVI; IVRT only if none of those is available
      const prim = [
        [pvsd, x => LE(x, c.pv_sd), `PV S/D ≤${c.pv_sd}`, 'PV S/D'],
        [lars, x => LE(x, c.lars), `LARS ≤${c.lars}%`, 'LARS'],
        [lavi, x => GT(x, c.lavi), `LAVI >${c.lavi} mL/m²`, 'LAVI']
      ].filter(p => p[0] !== null);
      let lapMark = null,
        lapHow = '';
      if (prim.length) {
        const hitsL = prim.filter(p => p[1](p[0]));
        lapMark = hitsL.length > 0;
        lapHow = prim
          .map(
            p =>
              `${p[3]} ${p[3] === 'LAVI' ? (Math.abs(p[0] - Math.round(p[0])) > 1e-9 ? f(p[0], 1) : f(p[0], 0)) : p[0]}${p[1](p[0]) ? ' (' + p[2] + ')' : ''}`
          )
          .join(', ');
        const absent = ['PV S/D', 'LARS', 'LAVI'].filter(n => !prim.some(p => p[3] === n));
        if (!lapMark && absent.length)
          lapHow += `; based on ${prim.map(p => p[3]).join(' and ')} only, ${absent.join(' and ')} not available`; // A (option 2)
      } else if (ivrt !== null) {
        lapMark = LE(ivrt, c.ivrt);
        lapHow = `IVRT ${ivrt} ms${lapMark ? ' (≤' + c.ivrt + ')' : ''} (used because PV S/D, LARS and LAVI weren't available)`;
      }

      const a = v1 === true,
        b = v2 === true,
        d = v3 === true,
        n = (a ? 1 : 0) + (b ? 1 : 0) + (d ? 1 : 0);
      const inc = path =>
        EA === null
          ? { lap: 'Increased', grade: null, why: `${path}. E/A not available, so the chart can\u2019t separate Grade 2 from Grade 3` }
          : {
              lap: 'Increased',
              grade: GE(EA, c.ea_high) ? 'Grade 3' : 'Grade 2',
              path: path + ` → E/A ${sh(EA, c.ea_high)} ${GE(EA, c.ea_high) ? '≥' : '<'} ${c.ea_high}`
            };
      const purple = path => Object.assign(purple0(path), { viaMarkers: true });
      const purple0 = path =>
        lapMark === null
          ? {
              lap: null,
              grade: null,
              why: `${path} → LAP markers: none of PV S/D, LARS, LAVI or IVRT available, and the chart's supplemental methods aren\u2019t in this calculator`
            }
          : lapMark
            ? inc(path + ` → LAP marker present (${lapHow})`)
            : // B (Atul, Nov 17): with e′ reduced the Normal LAP box leads to Grade 1; with e′ not reduced the chart doesn't say which grade follows
              a
              ? { lap: 'Normal', grade: 'Grade 1', path: path + ` → no LAP marker (${lapHow})` }
              : { lap: 'Normal', grade: 'NC', path: path + ` → no LAP marker (${lapHow})` };
      const nm = [
          [v1, 'e′'],
          [v2, 'E/e′'],
          [v3, 'TR/PASP']
        ],
        na = nm.filter(x => x[0] === null).map(x => x[1]),
        got = nm.filter(x => x[0] !== null).map(x => x[1]);
      let res;
      // Dec 3 (EchoGuide's own rule, as above): the chart's "All normal" needs e′; a positive screen without e′ and with nothing
      // abnormal among the variables entered is not called normal
      if (n === 0 && v1 === null)
        res = {
          lap: null,
          grade: null,
          why: `${got.length ? got.join(' and ') + ' normal' : 'None of the three variables is available'}; e′ not available, so the chart\u2019s \u201cAll normal\u201d can\u2019t be established (EchoGuide\u2019s own rule for missing measurements)`
        };
      else if (n === 0)
        res = {
          lap: 'Normal',
          grade: 'Normal',
          path: na.length
            ? got.length
              ? `${got.join(' and ')} normal; ${na.join(' and ')} not available`
              : 'None of the three variables available'
            : 'All three normal'
        };
      else if (n === 3) res = inc('All three abnormal');
      else if (a && n === 1) {
        if (EA === null) {
          // E/A not available: follow the chart only if both E/A branches end in the same place
          const hi = purple('Reduced e′ only → E/A not available');
          res =
            hi.lap === 'Normal' && hi.grade === 'Grade 1'
              ? {
                  lap: 'Normal',
                  grade: 'Grade 1',
                  viaMarkers: true,
                  path: `Reduced e′ only; E/A not available, but both E/A branches give Grade 1 (no LAP marker: ${lapHow})`
                }
              : { lap: null, grade: null, why: 'Reduced e′ only; E/A not available, so the chart can\u2019t be followed past this point' };
        } else
          res = LE(EA, c.ea_low)
            ? { lap: 'Normal', grade: 'Grade 1', path: `Reduced e′ only → E/A ${sh(EA, c.ea_low)} ≤${c.ea_low}` }
            : purple(`Reduced e′ only → E/A ${sh(EA, c.ea_low)} >${c.ea_low}`);
      } else res = purple(n === 2 ? 'Two abnormal' : b ? 'Increased E/e′ only' : 'Increased TR/PASP only');
      Object.assign(trace, {
        vars: [
          { met: v1, why: why1, name: 'Reduced e′', cut: `septal ≤${c.e_sept}, lateral ≤${c.e_lat} or average ≤${c.e_avg} cm/s` },
          { met: v2, why: why2, name: 'Increased E/e′', cut: `septal ≥${c.ee_sept}, lateral ≥${c.ee_lat} or average ≥${c.ee_avg}` },
          { met: v3, why: why3, name: 'Increased TR velocity or PASP', cut: `TR velocity ≥${c.trv} m/s or PASP ≥${c.pasp} mmHg` }
        ],
        path: (res.path || res.why).split(' → '),
        undetermined: res.grade === 'NC' || !res.grade,
        row: n === 0 ? (v1 === null ? null : 'all_normal') : n === 3 ? 'three' : a && n === 1 ? 'e_only' : 'other',
        markers: res.viaMarkers ? { present: lapMark, how: lapHow } : null,
        lap: res.lap || null,
        grade: res.grade === 'NC' ? null : res.grade || null,
        ea: EA === null ? null : sh(EA, c.ea_high)
      });
      const pre = 'Step 1–2 screen positive → grading chart: ';
      if (res.lap)
        show('dd_lap', 'Left atrial pressure', {
          shown: res.lap,
          status: 'graded',
          grades: [res.lap === 'Normal' ? 'normal' : 'moderate'],
          word: true,
          message: res.lap === 'Normal' ? 'Normal LAP' : 'Increased LAP',
          how: res.path || res.why
        });
      // Atul, Nov 17: the chart doesn't say which grade follows here, so report it like missing data
      if (res.grade === 'NC')
        show('dd_grade', 'Diastolic function', {
          shown: 'Diastolic dysfunction – grade undetermined',
          status: 'warn',
          how: `${pre}${res.path}. The chart's Normal LAP box leads to Normal DF or to Grade 1 and doesn't say which applies when e′ is not reduced but E/e′ or TR/PASP is increased, so the grade can't be determined.`,
          cta: CTA
        });
      else if (res.grade) {
        const g =
          res.grade === 'Normal'
            ? 'Normal diastolic function'
            : res.grade +
              (res.grade === 'Grade 2'
                ? ' (mild/moderately increased LAP)'
                : res.grade === 'Grade 3'
                  ? ' (markedly increased LAP)'
                  : ' (impaired relaxation, normal LAP)');
        show('dd_grade', 'Diastolic function', {
          shown: res.grade === 'Normal' ? 'Normal' : res.grade,
          status: 'graded',
          grades: [GCLASS[res.grade]],
          word: true,
          message: g,
          how: pre + res.path + '.',
          cta: CTA
        });
      } else
        show('dd_grade', 'Diastolic function', {
          shown: 'Diastolic dysfunction – grade undetermined',
          status: 'warn',
          how: `${pre}${res.why}.`,
          cta: CTA
        }); // Atul, Nov 17
      if (missing.length)
        note.push(
          `Not available: ${missing.join(', ')}. Only the measurements entered are used; one that isn't entered is left out: it is not counted as abnormal, and not as normal.`
        );
    }
    // measurements of other groups that feed the chart (the chart's own are listed below it)
    for (const x of ctx.refused.filter(x => ['lavi', 'trv', 'rvsp'].includes(x.id)))
      note.push(`${x.name} is outside the believable range (${x.range}), so it is not used in this chart: check the measurement.`);
    if (ctx.sex && ctx.massLinI !== null && ctx.massLinI !== undefined && Math.round(ctx.massLinI) > (ctx.sex === 'F' ? 95 : 115))
      note.push('LV mass index is increased, another finding consistent with diastolic dysfunction (after excluding athletes).');
    note.push(
      `The chart prints \u201cexcept in\u201d ${R.exceptions.join(', ')}; the paper\u2019s Figure 3 legend spells these out (severe primary MR, mitral stenosis of any degree, moderate or severe MAC) and adds mitral valve repair, replacement or TEER. The chart notes that age-specific cut-offs for e′ and E/A exist; they aren't applied here.`
    );
    // verdict first, then the three variables, then the measured ratios
    const ORDER = ['dd_grade', 'dd_screen', 'dd_lap', 'dd_v1', 'dd_v2', 'dd_v3'];
    const ddg = out.dia.find(x => x.id === 'dd_grade');
    if (ddg) ddg.trace = trace;
    out.dia.sort((x, y) => (ORDER.indexOf(x.id) + 1 || 99) - (ORDER.indexOf(y.id) + 1 || 99));
    return note;
  }

  /* One answer per chamber (Atul, Dec 13; EchoGuide's own rule, the ASE documents print none): the Simplified analysis shows it
     and the valve flowcharts' chamber criteria ("Normal LV size", "Dilated RV with preserved function"…) use the same one, so the
     two can't disagree. Before, the valve criteria counted any abnormal measurement while the Simplified row followed one.
     LV size: LVEDV/BSA and LVIDd (an absolute LVEDV only when neither is there). RV size: 3D RV EDV/BSA and the RV basal diameter (its index when there is one; the mid
     diameter only as a last resort). When both of a pair are graded: the same grade → that grade; both dilated with different
     grades → dilated, not graded ('abn'); one normal and one dilated → not graded, the measurements disagree ('disagree').
     When only one is graded the first one measured decides, as before. RV function: TAPSE, S′ and FAC (Dec 3 rule; a value
     printed in two columns agrees with either). RA size: the first measured of the Simplified row's list (its own flowchart is
     still to be decided). kind: 'na' nothing measured, 'ungraded', 'grade' (with grade), 'abn', 'disagree'. */
  function decide(sets) {
    const common = sets.reduce((a, b) => a.filter(g => b.includes(g)));
    if (common.length === 1) return { kind: 'grade', grade: common[0] };
    // Dec 13: a value on the boundary of normal and mild is neither normal nor dilated: not graded
    if (common.length > 1) return common.includes('normal') ? { kind: 'ungraded', between: common } : { kind: 'abn' };
    return sets.some(g => g.includes('normal')) ? { kind: 'disagree' } : { kind: 'abn' };
  }
  function chamberResults(G) {
    // Dec 13: a value between two printed ranges ('boundary', two grades) takes part with both grades, as TAPSE 1.3 does for
    // RV function: it agrees with either, and alone it is dilated without a grade, or not graded when one of the two is normal
    const bnd = it => !!(it && it.status === 'boundary' && it.grades && it.grades.length === 2);
    const ok = it => !!(it && it.status === 'graded' && it.grades && it.grades.length) || bnd(it);
    const use = it => (it && it.status !== 'invalid' ? it : null);
    const one = it =>
      !it
        ? { kind: 'na', ids: [] }
        : bnd(it)
          ? it.grades.includes('normal')
            ? { kind: 'ungraded', ids: [it.id], between: it.grades }
            : { kind: 'abn', ids: [it.id], between: it.grades }
          : ok(it)
            ? it.contrast && it.grades[0] !== 'normal'
              ? { kind: 'abn', ids: [it.id], contrast: true }
              : { kind: 'grade', grade: it.grades[0], ids: [it.id] }
            : { kind: 'ungraded', ids: [it.id] };
    // lead: which single measurement decides when the pair can't be compared: the first measured (LV), or the first graded (RV)
    const pair = (vol, lin, rest, lead) => {
      if (ok(vol) && ok(lin)) {
        // with contrast the volume index is "dilated" or "normal" with no grade, so only normal against dilated can be compared
        const cs = it => (it.contrast && it.grades[0] !== 'normal' ? ['mild', 'moderate', 'severe'] : it.grades);
        let d = decide([cs(vol), cs(lin)]);
        if (vol.contrast && d.kind === 'grade' && d.grade !== 'normal') d = { kind: 'abn' }; // dilated by both: the contrast wording has no grade
        return Object.assign(d, { ids: [vol.id, lin.id], both: true, contrast: !!vol.contrast });
      }
      const all = [vol, lin].concat(rest || []).filter(Boolean);
      return one(lead === 'graded' ? all.find(ok) || all[0] : all[0]);
    };
    // Atul (Dec 25; EchoGuide's own rule, C36): every RA measurement counts, and they must all give the same grade
    const every = ids => {
      const all = ids.map(id => G[id]).filter(Boolean),
        M = all.filter(ok);
      return M.length > 1 ? Object.assign(decide(M.map(it => it.grades)), { ids: M.map(it => it.id), both: true }) : one(M[0] || all[0]);
    };
    const fnSet = it => ((it.status === 'graded' || it.status === 'boundary') && it.grades && it.grades.length ? it.grades : null);
    const P = ['tapse', 'rv_s', 'rv_fac'].map(id => G[id]).filter(Boolean),
      GS = P.filter(fnSet);
    const rvFn = !P.length
      ? { kind: 'na', ids: [] }
      : !GS.length
        ? { kind: 'ungraded', ids: P.map(it => it.id) }
        : Object.assign(decide(GS.map(fnSet)), { ids: GS.map(it => it.id) });
    return {
      // Atul (Dec 13): LVIDd is taken as its BSA index when there is one, like the RV basal diameter ("let's be consistent and use
      // RV index and LV index"); an absolute LVEDV decides only when there is no volume index and no LVIDd
      // Atul (Dec 16, and Dec 25 for every measurement): one set aside as "check the measurement" is not used, so the next one decides
      // ("if we still have LVIDd then we should still grade"); only when every one is set aside is the first of them shown, not graded
      lv_size: (() => {
        const lin = use(G.lvidd_i) || use(G.lvidd);
        const set = [G.lvedv_i, G.lvidd_i, G.lvidd, G.lvedv].filter(it => it && !use(it));
        return pair(use(G.lvedv_i), lin, [lin === G.lvidd_i ? use(G.lvidd) : null, use(G.lvedv)].filter(Boolean).concat(set));
      })(),
      rv_size: pair(use(G.rv_3d_edv_i), use(G.rv_basal_i) || use(G.rv_basal), [G.rv_basal_i, G.rv_basal, G.rv_mid, G.rv_3d_edv_i], 'graded'),
      rv_fn: rvFn,
      ra_size: every(['ravi_disks', 'ravi_al', 'ra_minor', 'ra_major', 'ra_area']),
      la_size: one(G.lavi)
    };
  }

  function compute(state, REF, INPUTS) {
    const sex = state.sex === 'M' || state.sex === 'F' ? state.sex : null;
    const V = Object.assign({}, state.values || {});
    const has = id => typeof V[id] === 'number' && isFinite(V[id]);
    for (const id of VELOCITY) if (has(id) && V[id] < 0) V[id] = -V[id]; // −4.2 m/s is 4.2 m/s (Atul, Dec 25)
    const rows = {};
    for (const t of REF.tables) for (const r of t.rows) if (r.id) rows[r.id] = Object.assign({ table: t.id }, r);
    // values outside their believable range (LIMITS): taken out of V, so that nothing below can use them, and listed at the end
    const refused = [];
    const refuse = (id, value, how) => {
      const about = rows[id] || (Array.isArray(INPUTS) ? INPUTS : (INPUTS || {}).inputs || []).find(i => i.id === id) || {},
        unit = about.unit || '',
        x = STRAIN.includes(id) ? Math.abs(value) : value,
        shown = f(x, !how ? dec(x) : Math.abs(x) < 100 ? 2 : 0),
        label = about.label || id;
      refused.push({
        id,
        value,
        label,
        shown,
        unit,
        name: `${label} ${shown}${unit ? ' ' + unit : ''}`,
        range: believable(id, unit),
        how: how || '',
        calc: !!how // calculated by EchoGuide, not entered
      });
    };
    for (const id of Object.keys(LIMITS))
      if (has(id) && outside(id, V[id])) {
        refuse(id, V[id]);
        delete V[id];
      }
    // how a printed value was obtained, e.g. { ava: 'As in the report: continuity equation (VTI)' }; an AVA with none is labelled too
    const methods = Object.assign({}, state.methods || {});
    if (has('ava') && !methods.ava) methods.ava = 'As entered (calculation method not given)';
    const rules = {};
    for (const x of REF.rules) rules[x.id] = x;
    const out = {};
    GROUPS.forEach(g => (out[g.key] = []));
    const notes = [];
    const done = new Set();

    // grade a value against a typed reference row
    const PLACED = { graded: 1, boundary: 1, pattern: 1 };
    function graded(id, value, opts = {}) {
      if (opts.how && outside(id, value)) return refuse(id, value, opts.how); // a calculated value outside its believable range
      const row = rows[id];
      const res = RC.classify(row, sex, value);
      const bands = row.sex ? (sex ? row.bands[sex] : null) : row.bands['*'];
      const normal = bands && bands.find(b => b.grade === 'normal');
      const anyBands = bands || row.bands.M || row.bands['*'];
      const p = Math.max(0, ...anyBands.map(b => b.round ?? Math.max(dec(b.lo ?? 0), dec(b.hi ?? 0))));
      const rounds = anyBands.some(b => b.round !== undefined);
      // entered values keep their own precision; calculated values show the table's precision
      // (one more decimal for continuous cut-offs, so the shown value never contradicts the grade)
      let d = opts.decimals ?? (opts.how ? (rounds ? p : p + 1) : Math.max(dec(value), p));
      // Dec 13: a value between two printed ranges is shown with the decimal that puts it there (41.6, not 42)
      if (res.between) d = Math.max(d, p + 1);
      const item = {
        id,
        label: opts.label || row.label,
        value,
        shown: f(row.absolute ? Math.abs(value) : value, d),
        unit: row.unit,
        status: res.status,
        grades: res.grades,
        // the printed column(s) the number itself sits in, for the reference card (Dec 15). Unlike grades it is never changed by
        // one of EchoGuide's own readings below (a small LV read as normal, hyperdynamic, the RA pressure wording), so the card
        // can't mark a cell the number is not in
        cell: PLACED[res.status] ? res.grades.slice() : [],
        message: res.message,
        normal: normal
          ? `ASE normal ${normal.printed}${row.unit ? ' ' + row.unit : ''}${row.sex ? (sex === 'M' ? ' (men)' : ' (women)') : ''}`
          : '',
        how: opts.how || '',
        derived: !!opts.how,
        source: opts.source || null
      };
      out[opts.group || TABLE_GROUP[row.table]].push(item);
      done.add(id);
      return item;
    }
    function plain(group, id, label, value, unit, d, how, extra = {}) {
      out[group].push(
        Object.assign(
          { id, label, value, shown: f(value, d), unit, status: 'info', grades: [], message: '', normal: '', how, derived: true },
          extra
        )
      );
    }

    // ---------- body size ----------
    let bsa = has('bsa') ? V.bsa : null,
      bsaHow = '';
    if (has('bsa'))
      plain('body', 'bsa', 'BSA', V.bsa, 'm²', 2, methods.bsa || 'As entered'); // methods.bsa: back-calculated or typed (Atul, Nov 26)
    else if (has('height') && has('weight')) {
      bsa = 0.007184 * Math.pow(V.weight, 0.425) * Math.pow(V.height, 0.725);
      bsaHow = `DuBois: 0.007184 × ${f(V.weight, 1)}^0.425 × ${f(V.height, 1)}^0.725`;
      plain('body', 'bsa', 'BSA (calculated)', bsa, 'm²', 2, bsaHow);
    }
    if (bsa !== null && !(bsa > 0)) {
      notes.push(`BSA ${f(bsa, 2)} m² is not above 0, so nothing is indexed: check height, weight or BSA.`); // ChatGPT review, Dec 9
      bsa = null;
    }
    if (has('height') && has('weight'))
      plain('body', 'bmi', 'BMI', V.weight / Math.pow(V.height / 100, 2), 'kg/m²', 1, `${f(V.weight, 1)} ÷ ${f(V.height / 100, 2)}²`);
    const needBsa = what => notes.push(`Add BSA, or height and weight, to index ${what}.`);
    const idx = (raw, rawLabel, id, label) => {
      if (!has(raw) || has(id)) return;
      if (!(bsa > 0)) return needBsa(rawLabel); // a BSA of 0 or below can't index (ChatGPT review, Dec 9)
      graded(id, V[raw] / bsa, { label, how: `${f(V[raw], dec(V[raw]) || 1)} ÷ BSA ${f(bsa, 2)} = ${f(V[raw] / bsa, 3)}` });
    };

    // ---------- LV ----------
    for (const id of ['lvidd', 'lvids', 'lvedv', 'lvesv', 'ivsd', 'lvpwd']) if (has(id)) graded(id, V[id]);
    idx('lvidd', 'LV diastolic diameter', 'lvidd_i', 'LV diastolic diameter/BSA');
    idx('lvids', 'LV systolic diameter', 'lvids_i', 'LV systolic diameter/BSA');
    idx('lvedv', 'LV diastolic volume', 'lvedv_i', 'LV diastolic volume/BSA');
    idx('lvesv', 'LV systolic volume', 'lvesv_i', 'LV systolic volume/BSA');
    // Atul (Dec 3): an LVEF above the table's normal range reads "Hyperdynamic" (EchoGuide's own word, not an ASE grade) and counts as normal function
    const hyper = it => {
      if (it && it.status === 'above')
        Object.assign(it, {
          status: 'graded',
          grades: ['normal'],
          message: 'Hyperdynamic',
          hyper: true,
          flagWord: true,
          how:
            (it.how ? it.how + '. ' : '') +
            'Above the table’s normal range, which the table doesn’t grade. “Hyperdynamic” is EchoGuide’s own word, not an ASE grade; it counts as normal systolic function'
        });
    };
    if (has('lvef')) hyper(graded('lvef', V.lvef));
    if (has('lvedv') && has('lvesv') && V.lvedv > V.lvesv) {
      const ef = ((V.lvedv - V.lvesv) / V.lvedv) * 100;
      if (!has('lvef'))
        hyper(graded('lvef', ef, { label: 'LV EF (from volumes)', how: `(${V.lvedv} − ${V.lvesv}) ÷ ${V.lvedv} × 100 = ${f(ef, 1)}%` }));
      else plain('lv', 'lvef_calc', 'LV EF from the volumes, for comparison', ef, '%', 0, `(${V.lvedv} − ${V.lvesv}) ÷ ${V.lvedv} × 100`);
    }
    // Atul (Nov 23): a value the report prints is used as printed; EchoGuide calculates only what isn't given
    if (has('fs')) plain('lv', 'fs', 'Fractional shortening', V.fs, '%', 0, 'As in the report (not graded in the ASE table)');
    else if (has('lvidd') && has('lvids') && V.lvidd > V.lvids)
      plain(
        'lv',
        'fs',
        'Fractional shortening',
        ((V.lvidd - V.lvids) / V.lvidd) * 100,
        '%',
        0,
        `(${V.lvidd} − ${V.lvids}) ÷ ${V.lvidd} × 100 (not graded in the ASE table)`
      );
    let massLin = has('lvmass_lin') ? V.lvmass_lin : null;
    if (massLin === null && has('ivsd') && has('lvidd') && has('lvpwd')) {
      massLin = 0.8 * 1.04 * (Math.pow(V.ivsd + V.lvidd + V.lvpwd, 3) - Math.pow(V.lvidd, 3)) + 0.6;
      graded('lvmass_lin', massLin, {
        label: 'LV mass (linear, calculated)',
        how: `ASE cube formula: 0.8 × 1.04 × [(${V.ivsd} + ${V.lvidd} + ${V.lvpwd})³ − ${V.lvidd}³] + 0.6 = ${f(massLin, 1)} g`
      });
    } else if (has('lvmass_lin')) graded('lvmass_lin', V.lvmass_lin);
    let massLinI = has('lvmass_lin_i') ? V.lvmass_lin_i : null;
    if (has('lvmass_lin_i')) graded('lvmass_lin_i', V.lvmass_lin_i);
    else if (massLin !== null) {
      if (bsa) {
        massLinI = massLin / bsa;
        graded('lvmass_lin_i', massLinI, {
          label: 'LV mass/BSA (linear, calculated)',
          how: `${f(massLin, 1)} ÷ ${f(bsa, 2)} = ${f(massLinI, 1)}`
        });
        if (outside('lvmass_lin_i', massLinI)) massLinI = null;
      } else needBsa('LV mass');
    }
    if (has('lvmass_2d')) graded('lvmass_2d', V.lvmass_2d);
    if (has('lvmass_2d_i')) graded('lvmass_2d_i', V.lvmass_2d_i);
    else idx('lvmass_2d', 'LV mass (2D)', 'lvmass_2d_i', 'LV mass/BSA (2D)');
    const rwt = has('rwt') ? V.rwt : has('lvpwd') && has('lvidd') ? (2 * V.lvpwd) / V.lvidd : null;
    if (rwt !== null && outside('rwt', rwt)) refuse('rwt', rwt, `2 × ${V.lvpwd} ÷ ${V.lvidd} = ${f(rwt, 3)}`);
    else if (rwt !== null) {
      const inc = r2(rwt, 2) > 0.42;
      out.lvgeo.push({
        id: 'rwt',
        label: 'Relative wall thickness',
        value: rwt,
        shown: f(rwt, 2),
        unit: '',
        status: inc ? 'graded' : 'graded',
        grades: [inc ? 'mild' : 'normal'],
        message: inc ? 'Increased (>0.42)' : 'Normal (≤0.42)',
        normal: 'ASE: >0.42 is increased',
        how: has('rwt') ? 'As in the report' : `2 × ${V.lvpwd} ÷ ${V.lvidd} = ${f(rwt, 3)}`,
        derived: !has('rwt'),
        flagWord: inc ? 'Increased' : 'Normal'
      });
      if (massLinI !== null && sex) {
        const lvh = r2(massLinI, 0) > (sex === 'F' ? 95 : 115);
        const geo = lvh ? (inc ? 'Concentric hypertrophy' : 'Eccentric hypertrophy') : inc ? 'Concentric remodelling' : 'Normal geometry';
        out.lvgeo.push({
          id: 'geometry',
          label: 'LV geometry',
          value: null,
          shown: geo,
          unit: '',
          status: 'graded',
          grades: [geo === 'Normal geometry' ? 'normal' : 'mild'],
          message: geo,
          normal: `Mass index ${lvh ? '>' : '≤'}${sex === 'F' ? 95 : 115} g/m² (linear) and RWT ${inc ? '>' : '≤'}0.42`,
          how: `LV mass index ${f(massLinI, 0)} g/m², RWT ${f(rwt, 2)}`,
          derived: true,
          word: true,
          quad: { lvh, rwt: inc } // the quadrant of the 2 × 2 figure, for the reference card
        });
      } else if (massLinI !== null && !sex) notes.push('Add sex to classify LV geometry.');
    }

    // ---------- LA / RA ----------
    if (has('lavi')) graded('lavi', V.lavi);
    else idx('lav', 'LA volume', 'lavi', 'Maximum LA volume/BSA');
    // Atul (Nov 26): a small LA isn't a finding, so the table's lower limit (16) isn't applied: below it is normal
    const la = out.la.find(i => i.id === 'lavi');
    if (la && la.status === 'below')
      Object.assign(la, {
        status: 'graded',
        grades: ['normal'],
        message: 'Normal',
        how: (la.how ? la.how + '. ' : '') + 'Below the table’s normal range (16–34); EchoGuide treats a small LA as normal'
      });
    // Atul (Dec 3): the diastolic chart rounds LAVI to a whole number, as the LA table does (34.4 → 34, not >34; 34.5 → 35)
    const laviVal = la ? Math.round(la.value + 1e-9) : null;
    for (const id of ['ra_major', 'ra_minor', 'ra_area', 'ravi_al', 'ra_3d_esvi', 'ra_3d_edvi']) if (has(id)) graded(id, V[id]);
    if (has('ravi_disks')) graded('ravi_disks', V.ravi_disks);
    else if (has('rav')) {
      if (bsa)
        graded('ravi_disks', V.rav / bsa, {
          label: 'RA volume/BSA (assumed method of disks)',
          how: `${V.rav} ÷ ${f(bsa, 2)} = ${f(V.rav / bsa, 1)}`
        });
      else needBsa('RA volume');
    }

    // ---------- RV ----------
    for (const id of [
      'rv_basal',
      'rv_mid',
      'rv_long',
      'rvot_plax',
      'rvot_prox',
      'rvot_distal',
      'rvwt',
      'rv_esa',
      'rv_eda',
      'rv_3d_esv',
      'rv_3d_edv',
      'pa'
    ])
      if (has(id)) graded(id, V[id]);
    for (const id of ['rv_basal_i', 'rv_esa_i', 'rv_eda_i', 'rv_3d_esv_i', 'rv_3d_edv_i']) if (has(id)) graded(id, V[id]);
    idx('rv_basal', 'RV basal diameter', 'rv_basal_i', 'RV diameter basal index');
    idx('rv_esa', 'RV end-systolic area', 'rv_esa_i', 'RV end-systolic area index');
    idx('rv_eda', 'RV end-diastolic area', 'rv_eda_i', 'RV end-diastolic area index');
    idx('rv_3d_esv', '3D RV end-systolic volume', 'rv_3d_esv_i', '3D end-systolic volume index');
    idx('rv_3d_edv', '3D RV end-diastolic volume', 'rv_3d_edv_i', '3D end-diastolic volume index');
    for (const id of [
      'tapse',
      'rv_s',
      'rv_mpi_tdi',
      'rv_mpi_pw',
      'rv_3d_ef',
      'rv_fws',
      'rv_gls',
      'rv_ea',
      'rv_ea_tdi',
      'rv_e_e',
      'rv_dt',
      'rvot_acct'
    ])
      if (has(id)) graded(id, V[id]);
    if (has('rv_fac')) graded('rv_fac', V.rv_fac);
    else if (has('rv_eda') && has('rv_esa') && V.rv_eda > V.rv_esa) {
      const fac = ((V.rv_eda - V.rv_esa) / V.rv_eda) * 100;
      graded('rv_fac', fac, { label: 'FAC (calculated)', how: `(${V.rv_eda} − ${V.rv_esa}) ÷ ${V.rv_eda} × 100 = ${f(fac, 1)}%` });
    }

    // ---------- IVC / RAP ----------
    let rap = has('rap') ? V.rap : null,
      rapHow = has('rap') ? 'RAP as entered' : '';
    if (has('ivc') && has('ivc_collapse')) {
      const small = r2(V.ivc, 1) <= 2.1,
        coll = V.ivc_collapse > 50;
      const est = small && coll ? 3 : !small && !coll ? 15 : 8;
      const range = { 3: '0–5', 8: '5–10', 15: '10–20' }[est];
      out.ivc.push({
        id: 'rap_est',
        label: 'Estimated RA pressure',
        value: est,
        shown: String(est),
        unit: 'mmHg',
        status: 'info',
        grades: [],
        message: `${range} mmHg`,
        normal: '',
        how: `IVC ${V.ivc} cm (${small ? '≤2.1' : '>2.1'}), collapse ${V.ivc_collapse}% (${coll ? '>50%' : '≤50%'})`,
        derived: true,
        row: est === 3 ? 0 : est === 8 ? 1 : 2 // the row of the IVC table, for the reference card
      });
      if (rap === null) {
        rap = est;
        rapHow = `RAP ${est} estimated from the IVC`;
      }
    } else if ((has('ivc') || has('ivc_collapse')) && !refused.some(x => x.id === 'ivc'))
      notes.push('Add both IVC diameter and collapse with sniff to estimate RA pressure.');
    // Atul (Dec 3): only an RA pressure of 15 mmHg or more is abnormal; 5 or less is normal and anything between is
    // "Intermediate" with no abnormal colour (EchoGuide's own wording; the typed table is unchanged)
    if (has('rap')) {
      const it = graded('rap', V.rap),
        own = 'EchoGuide’s wording: normal up to 5 mmHg, intermediate above 5 and below 15, elevated 15 or more';
      if (it.status === 'graded' || it.status === 'boundary') {
        if (V.rap >= 15) Object.assign(it, { status: 'graded', grades: ['moderate'], message: 'Elevated', flagWord: true });
        else if (V.rap > 5) Object.assign(it, { status: 'info', grades: [], message: 'Intermediate' });
        else Object.assign(it, { status: 'graded', grades: ['normal'], message: 'Normal' });
        it.normal = own;
      }
    }

    // ---------- TR / RVSP ----------
    let paspVal = has('rvsp') ? V.rvsp : null;
    if (has('trv')) graded('trv', V.trv);
    // Dec 2 (calculator review): a printed TR peak gradient is enough on its own; before, nothing was calculated without a TR velocity
    if (has('trv') || has('tr_pg')) {
      const g = has('tr_pg') ? V.tr_pg : 4 * V.trv * V.trv,
        gHow = has('tr_pg') ? `TR peak gradient ${V.tr_pg} (as in the report)` : `4 × ${V.trv}²`;
      plain(
        'rv_function',
        'tr_grad',
        'TR peak gradient',
        g,
        'mmHg',
        0,
        has('tr_pg') ? 'As in the report' : `4 × ${V.trv}² = ${f(g, 1)} mmHg`
      );
      if (!has('rvsp')) {
        if (rap !== null && !outside('rvsp', g + rap)) paspVal = g + rap;
        if (rap !== null)
          graded('rvsp', g + rap, {
            label: 'RVSP (calculated)',
            how: `${gHow} + ${rapHow.startsWith('RAP as') ? 'RAP ' + rap : rapHow} = ${f(g + rap, 1)} mmHg`
          });
        else notes.push('Add RA pressure, or IVC diameter and collapse, to calculate RVSP.');
      }
    }
    // Atul (Nov 23): the report's RVSP is used as printed, unless it disagrees with the report's TR gradient + RA pressure
    // (rounded to whole mmHg, 2 mmHg or more apart, so rounding alone never counts). Then the discrepancy is reported, RVSP
    // isn't graded and isn't used elsewhere (TR and diastolic criteria fall back to TR velocity).
    // Nov 30 (Atul: "this error on most of my studies"): the check uses the report's printed TR peak gradient when there is one,
    // as the machine does (RVSP = TR peak gradient + RAP); 4V² only when no gradient is printed. Cerebrum's printed TR gradient
    // often differs from 4 × its TR velocity² (e.g. 27 vs 29.8), which made almost every printed RVSP look discrepant.
    if (has('rvsp')) {
      const gOf = has('tr_pg') ? V.tr_pg : has('trv') ? 4 * V.trv * V.trv : null;
      const gTxt = has('tr_pg') ? `TR peak gradient ${V.tr_pg} (as in the report)` : has('trv') ? `4 × ${V.trv}²` : '';
      const rapTxt = rapHow.startsWith('RAP as') ? 'RAP ' + rap : rapHow.replace(/^RAP (\S+)/, 'RAP $1');
      const chk = gOf !== null && rap !== null ? gOf + rap : null;
      if (chk !== null && Math.abs(V.rvsp - Math.round(chk)) >= 2) {
        paspVal = null;
        done.add('rvsp');
        out.rv_function.push({
          id: 'rvsp',
          label: 'RVSP',
          value: V.rvsp,
          shown: f(V.rvsp, Math.max(dec(V.rvsp), 0)),
          unit: 'mmHg',
          status: 'warn',
          grades: [],
          message: 'Discrepancy: not graded',
          discrepancy: { report: V.rvsp, calc: chk },
          how: `The report's RVSP (${V.rvsp} mmHg) disagrees with its TR gradient and RA pressure: ${gTxt} + ${rapTxt} = ${f(chk, 1)} mmHg. Not graded; clinical judgement required.`
        });
      } else
        graded('rvsp', V.rvsp, chk !== null ? { how: `As in the report (consistent with ${gTxt} + RAP ${rap} = ${f(chk, 1)} mmHg)` } : {});
    }

    // ---------- Aorta ----------
    // Atul (Nov 19): root and proximal ascending aorta graded by sex against Table 14 (ULN = mean + 2 SD); above the ULN,
    // mild up to 4.4 cm, moderate 4.5–4.9 cm, severe ≥5.0 cm. Compared exactly (no rounding).
    for (const id of ['ao_sinus', 'ao_asc'])
      if (has(id)) {
        const x = rules.aortic_root_mean,
          u = x.uln[id],
          v = V[id],
          label = id === 'ao_sinus' ? 'Aortic root (sinuses)' : 'Proximal ascending aorta';
        const ulnOf = s => r2(u[s][0] + 2 * u[s][1], 2),
          GT = (a, k) => a > k + 1e-9,
          GE = (a, k) => a >= k - 1e-9,
          LT = (a, k) => a < k - 1e-9;
        // Atul (Nov 19): exactly at the ULN → borderline dilated
        const band = uln =>
          LT(v, uln)
            ? 'normal'
            : !GT(v, uln)
              ? 'borderline'
              : GE(v, x.grade_cm.severe)
                ? 'severe'
                : GE(v, x.grade_cm.moderate)
                  ? 'moderate'
                  : 'mild';
        const WORD = {
          normal: 'Not dilated',
          borderline: 'Borderline dilated',
          mild: 'Mildly dilated',
          moderate: 'Moderately dilated',
          severe: 'Severely dilated'
        };
        const sc = `above the ULN: mild up to 4.4 cm, moderate 4.5–4.9 cm, severe ≥${x.grade_cm.severe.toFixed(1)} cm (EchoGuide’s own bands: the ASE table gives the normal range only, with no severity grades)`;
        let g = null,
          normal,
          how,
          ulnShown = null;
        const vs = f(v, Math.max(1, dec(v)));
        if (sex) {
          const m = u[sex][0],
            sd = u[sex][1],
            uln = ulnOf(sex);
          g = band(uln);
          ulnShown = uln.toFixed(1);
          normal = `ULN ${uln.toFixed(1)} cm (${sex === 'M' ? 'men' : 'women'}): Table 14 mean ${m.toFixed(1)} + 2 × SD ${sd.toFixed(1)}`;
          how = `${vs} cm ${GT(v, uln) ? '>' : LT(v, uln) ? '<' : '='} ULN ${uln.toFixed(1)} cm${GT(v, uln) ? '; ' + sc : LT(v, uln) ? '' : ' (exactly at the upper limit)'}`;
        } else {
          const uM = ulnOf('M'),
            uF = ulnOf('F');
          normal = `ULN ${uM.toFixed(1)} cm (men), ${uF.toFixed(1)} cm (women): Table 14 mean + 2 SD`;
          if (GE(v, x.grade_cm.moderate) || LT(v, uF)) {
            g = band(uF);
            how = `${vs} cm is ${g === 'normal' ? 'below both ULNs' : 'above both ULNs'}, so sex doesn't change the grade${g === 'normal' ? '' : '; ' + sc}`;
          }
        }
        if (g)
          out.aorta.push({
            id,
            label,
            value: v,
            shown: f(v, Math.max(1, dec(v))),
            unit: 'cm',
            status: 'graded',
            grades: [g],
            message: WORD[g],
            flagWord: true,
            normal,
            how,
            uln: ulnShown,
            derived: true,
            img: 0
          });
        else
          out.aorta.push({
            id,
            label,
            value: v,
            shown: f(v, Math.max(1, dec(v))),
            unit: 'cm',
            status: 'needs-sex',
            grades: [],
            message: 'Add sex: the upper limit of normal differs for men and women.',
            normal,
            how: '',
            derived: true,
            img: 0
          });
      }
    for (const id of ['ao_sinus', 'ao_asc'])
      if (has(id)) {
        if (!has('height')) {
          notes.push('Add height to calculate the aortic height index.');
          break;
        }
        const x = rules.aortic_height_index,
          hm = V.height / 100,
          ahi = r2(V[id] / hm, 2);
        const z = ahi >= x.cut.r ? 'r' : ahi >= x.cut.o ? 'o' : ahi >= x.cut.y ? 'y' : 'g';
        out.aorta.push({
          id: id + '_ahi',
          label: `Aortic height index (${id === 'ao_sinus' ? 'root' : 'ascending'})`,
          value: ahi,
          shown: f(ahi, 2),
          unit: 'cm/m',
          status: 'graded',
          grades: [{ g: 'normal', y: 'mild', o: 'moderate', r: 'severe' }[z]],
          message: x.zones[z],
          normal: 'Low risk ≤2.43',
          how: `${V[id]} cm ÷ ${f(hm, 2)} m = ${f(V[id] / hm, 3)}`,
          derived: true,
          img: 2
        });
      }

    // ---------- Flow ----------
    const lvotA = has('lvot_d') ? Math.PI * Math.pow(V.lvot_d / 2, 2) : null;
    // Stroke volume (Atul, Nov 24): EchoGuide doesn't calculate stroke volume (nor cardiac output, cardiac index or Qp/Qs, which
    // depend on it). The report's SV and SVi are shown as printed (SVi = SV ÷ BSA when only SV is printed). An SVi (or, without BSA,
    // an SV) below the WASE Doppler lower limit of normal for the sex and age group is flagged (rule wase_sv_lln; no upper limit).
    let svi = has('svi') ? V.svi : has('sv') && bsa ? V.sv / bsa : null;
    if (svi !== null && outside('svi', svi)) {
      refuse('svi', svi, `SV ${V.sv} (as in the report) ÷ BSA ${f(bsa, 2)}`);
      svi = null;
    }
    if (has('sv') || has('svi')) {
      const W = rules.wase_sv_lln;
      const band = has('age') ? (V.age < 18 ? -1 : V.age <= W.age_bands[0] ? 0 : V.age <= W.age_bands[1] ? 1 : 2) : null;
      const lim = tbl =>
        band === -1
          ? null
          : sex
            ? band === null
              ? Math.min(...tbl[sex])
              : tbl[sex][band]
            : band === null
              ? Math.min(...tbl.M, ...tbl.F)
              : Math.min(tbl.M[band], tbl.F[band]);
      const who =
        (sex ? (sex === 'M' ? 'men' : 'women') : "men and women, as sex isn't given") +
        (band === null ? ', any age (age not given)' : ', ' + ['18–40', '41–65', 'over 65'][band] + ' years');
      const checkIdx = svi !== null,
        lln = lim(checkIdx ? W.svi : W.sv),
        x = checkIdx ? svi : V.sv;
      const low = lln !== null && x < lln;
      const note =
        lln === null
          ? '. Not compared with the WASE limits, which are for adults.'
          : low
            ? `. Below the WASE lower limit of normal (Doppler): ${lln} ${checkIdx ? 'mL/m²' : 'mL'} for ${who} (WASE normal values study, J Am Soc Echocardiogr 2021; not an ASE guideline range).`
            : '';
      const flag = { status: 'warn', message: 'Below WASE lower limit', low: true, lln };
      if (has('sv'))
        plain(
          'flow',
          'sv',
          'Stroke volume',
          V.sv,
          'mL',
          dec(V.sv),
          'As in the report' + (checkIdx ? '' : note),
          low && !checkIdx ? flag : {}
        );
      if (checkIdx)
        plain(
          'flow',
          'svi',
          'Stroke volume index',
          svi,
          'mL/m²',
          has('svi') ? dec(V.svi) : 0,
          (has('svi') ? 'As in the report' : `SV ${V.sv} (as in the report) ÷ BSA ${f(bsa, 2)}`) + note,
          low ? flag : {}
        );
    }

    // ---------- Aortic valve ----------
    const calc = {}; // calculated values the valve tables can grade: id -> { v, how, item }
    // one outside its believable range is set aside, and nothing is calculated from it (item: its own line, listed with the valve instead)
    const hidden = new Set();
    const setCalc = (id, o) => {
      if (!outside(id, o.v)) {
        calc[id] = o;
        return true;
      }
      refuse(id, o.v, o.how);
      hidden.add(o.item);
      return false;
    };
    if (has('av_pg')) plain('av', 'av_pg', 'AV peak gradient', V.av_pg, 'mmHg', 0, 'As in the report');
    else if (has('av_vmax'))
      plain('av', 'av_pg', 'AV peak gradient', 4 * V.av_vmax * V.av_vmax, 'mmHg', 0, `4 × ${V.av_vmax}² (simplified Bernoulli)`);
    if (has('av_vmax')) plain('av', 'av_vmax', 'AV peak velocity', V.av_vmax, 'm/s', 1, 'As entered');
    if (has('av_meangrad')) plain('av', 'av_mg', 'AV mean gradient', V.av_meangrad, 'mmHg', 0, 'As entered');
    // AVA (Atul, Nov 23): a printed AVA is used as printed, with its method noted; otherwise EchoGuide calculates it by the
    // continuity equation, by VTI when both VTIs are given, else by peak velocity, and says which.
    const printedAva = has('ava');
    if (!printedAva && lvotA && has('lvot_vti') && has('av_vti')) {
      const ava = (lvotA * V.lvot_vti) / V.av_vti;
      plain('av', 'ava_vti', 'AVA (continuity, VTI)', ava, 'cm²', 2, `${f(lvotA, 2)} cm² × ${V.lvot_vti} ÷ ${V.av_vti}`);
      const ok = setCalc('ava', {
        v: ava,
        how: `Calculated by EchoGuide, continuity equation (VTI): LVOT area ${f(lvotA, 2)} cm² × LVOT VTI ${V.lvot_vti} ÷ AV VTI ${V.av_vti} = ${f(ava, 3)} cm²`,
        item: 'ava_vti'
      });
      if (ok && bsa) {
        plain('av', 'avai', 'AVA index', ava / bsa, 'cm²/m²', 2, `${f(ava, 2)} ÷ ${f(bsa, 2)}`);
        setCalc('avai', { v: ava / bsa, how: `${f(ava, 3)} ÷ BSA ${f(bsa, 2)} = ${f(ava / bsa, 3)}`, item: 'avai' });
      }
    }
    if (!printedAva && lvotA && has('lvot_vmax') && has('av_vmax')) {
      const avaV = (lvotA * V.lvot_vmax) / V.av_vmax;
      plain('av', 'ava_vmax', 'AVA (continuity, Vmax)', avaV, 'cm²', 2, `${f(lvotA, 2)} cm² × ${V.lvot_vmax} ÷ ${V.av_vmax}`);
      if (!calc.ava) {
        const ok = setCalc('ava', {
          v: avaV,
          how: `Calculated by EchoGuide, continuity equation (peak velocity, as both VTIs weren't given): LVOT area ${f(lvotA, 2)} cm² × LVOT Vmax ${V.lvot_vmax} ÷ AV Vmax ${V.av_vmax} = ${f(avaV, 3)} cm²`,
          item: 'ava_vmax'
        });
        if (ok && bsa) setCalc('avai', { v: avaV / bsa, how: `${f(avaV, 3)} ÷ BSA ${f(bsa, 2)} = ${f(avaV / bsa, 3)}`, item: 'none' });
      }
    }
    if (printedAva && bsa && !has('avai'))
      setCalc('avai', { v: V.ava / bsa, how: `AVA ${V.ava} ÷ BSA ${f(bsa, 2)} = ${f(V.ava / bsa, 3)}`, item: 'none' });
    if (has('lvot_vti') && has('av_vti')) {
      plain('av', 'dvi', 'Dimensionless index (VTI)', V.lvot_vti / V.av_vti, '', 2, `${V.lvot_vti} ÷ ${V.av_vti}`);
      setCalc('av_vr', { v: V.lvot_vti / V.av_vti, how: `DVI (VTI): ${V.lvot_vti} ÷ ${V.av_vti}`, item: 'dvi' });
    } else if (has('lvot_vmax') && has('av_vmax')) {
      plain('av', 'dvi_v', 'Velocity ratio', V.lvot_vmax / V.av_vmax, '', 2, `${V.lvot_vmax} ÷ ${V.av_vmax}`);
      setCalc('av_vr', { v: V.lvot_vmax / V.av_vmax, how: `LVOT/AV peak velocity: ${V.lvot_vmax} ÷ ${V.av_vmax}`, item: 'dvi_v' });
    }
    // prosthetic valves
    if (has('lvot_vti') && has('pav_vti'))
      calc.pav_dvi = { v: V.lvot_vti / V.pav_vti, how: `LVOT VTI ${V.lvot_vti} ÷ prosthetic AV VTI ${V.pav_vti}`, item: 'none' };
    if (lvotA && has('lvot_vti') && has('pav_vti'))
      calc.pav_eoa = { v: (lvotA * V.lvot_vti) / V.pav_vti, how: `${f(lvotA, 2)} cm² × ${V.lvot_vti} ÷ ${V.pav_vti}`, item: 'none' };
    {
      const e = has('pav_eoa') ? V.pav_eoa : calc.pav_eoa && calc.pav_eoa.v;
      if (e && bsa && !has('pav_eoai')) calc.pav_eoai = { v: e / bsa, how: `EOA ${f(e, 2)} ÷ BSA ${f(bsa, 2)}`, item: 'none' };
    }
    if (has('pmv_vti') && has('lvot_vti'))
      calc.pmv_vti_ratio = { v: V.pmv_vti / V.lvot_vti, how: `${V.pmv_vti} ÷ LVOT VTI ${V.lvot_vti}`, item: 'none' };
    if (has('pmv_eoa') && bsa) calc.pmv_eoai = { v: V.pmv_eoa / bsa, how: `EOA ${V.pmv_eoa} ÷ BSA ${f(bsa, 2)}`, item: 'none' };

    // ---------- Mitral ----------
    // Atul (Dec 25): the pressure half-time counts by itself (calc/valvedata.py, ms); no valve area is worked out from it (220 ÷ half-time)
    if (has('pisa_r') && has('alias_v') && has('mr_vmax')) {
      const eroa = (2 * Math.PI * V.pisa_r * V.pisa_r * V.alias_v) / (V.mr_vmax * 100);
      plain('mr', 'eroa', 'EROA (PISA)', eroa, 'cm²', 2, `2π × ${V.pisa_r}² × ${V.alias_v} cm/s ÷ ${f(V.mr_vmax * 100, 0)} cm/s`);
      const ok = setCalc('mr_eroa', {
        v: eroa,
        how: `PISA: 2π × ${V.pisa_r}² × ${V.alias_v} ÷ ${f(V.mr_vmax * 100, 0)} = ${f(eroa, 3)}`,
        item: 'eroa'
      });
      if (ok && has('mr_vti')) {
        plain('mr', 'rvol', 'Regurgitant volume', eroa * V.mr_vti, 'mL', 0, `${f(eroa, 3)} cm² × ${V.mr_vti} cm`);
        setCalc('mr_rvol', { v: eroa * V.mr_vti, how: `EROA ${f(eroa, 3)} × MR VTI ${V.mr_vti}`, item: 'rvol' });
      }
    } else if (has('pisa_r') || has('alias_v')) notes.push('PISA needs the radius, aliasing velocity and MR peak velocity.');
    // Dec 15, 2026: the report prints the EROA (Cerebrum code 1035) and the MR VTI but no regurgitant volume:
    // RVol = EROA × MR VTI (ASE 2017 native valve regurgitation, PISA method), calculated by EchoGuide and labelled so.
    if (has('mr_eroa') && has('mr_vti') && !has('mr_rvol') && !calc.mr_rvol) {
      plain('mr', 'rvol', 'Regurgitant volume', V.mr_eroa * V.mr_vti, 'mL', 0, `EROA ${V.mr_eroa} cm² × MR VTI ${V.mr_vti} cm`);
      setCalc('mr_rvol', {
        v: V.mr_eroa * V.mr_vti,
        how: `Calculated by EchoGuide: EROA ${V.mr_eroa} cm² (as in the report) × MR VTI ${V.mr_vti} cm`,
        item: 'rvol'
      });
    }

    // ---------- Diastolic function (ASE 2025 algorithm, typed in refdata.py) ----------
    const diaNotes = diastolic(V, has, out, rules.diastology_2025, { laviVal, paspVal, sex, massLinI, refuse, refused }) || [];

    // anything still ungraded that has a typed row
    for (const id of Object.keys(V)) if (rows[id] && !done.has(id) && has(id)) graded(id, V[id]);

    // Atul (Nov 27): a small LV isn't a finding: below the table's normal range is graded normal, as for a small LA
    for (const it of out.lv)
      if (['lvidd', 'lvidd_i', 'lvedv', 'lvedv_i'].includes(it.id) && it.status === 'below')
        Object.assign(it, {
          status: 'graded',
          grades: ['normal'],
          message: 'Normal',
          small: true, // Dec 16: the Simplified row says so beside the value
          how: (it.how ? it.how + '. ' : '') + 'Below the table’s normal range; EchoGuide treats a small LV as normal'
        });

    // Atul (Nov 19): with contrast, LVEDV/BSA uses the contrast cut-offs printed on the LV table (98 men, 83 women): dilated or not, no grade
    if (state.contrast) {
      const it = out.lv.find(x => x.id === 'lvedv_i');
      if (it) {
        const u = rules.lv_contrast.uln,
          v = it.value;
        Object.assign(it, { label: 'LV diastolic volume/BSA (contrast)', contrast: true, cell: [] }); // not placed in the table's columns
        if (sex) {
          const dil = v >= u[sex] - 1e-9; // Atul (Nov 19): the cut-off itself counts as dilated, to be cautious
          Object.assign(it, {
            status: 'graded',
            grades: [dil ? 'abnormal' : 'normal'],
            message: dil ? 'Dilated LV' : 'Normal LV size',
            flagWord: true,
            normal: `Contrast cut-off ${u[sex]} mL/m² (${sex === 'M' ? 'men' : 'women'}), printed on the ASE LV table`,
            how: (it.how ? it.how + '; ' : '') + `${f(v, 1)} ${dil ? '≥' : '<'} ${u[sex]} mL/m² (contrast cut-off; not graded)`
          });
        } else
          Object.assign(it, {
            status: 'needs-sex',
            grades: [],
            message: 'Add sex: the contrast cut-off differs for men (98) and women (83).',
            normal: 'Contrast cut-offs: 98 mL/m² men, 83 mL/m² women'
          });
      }
    }

    // the values outside their believable range, each in the group it belongs to; a valve's own are listed by calc/valves.js. When a
    // calculated value took the place of an entered one, the calculated one keeps the id
    const refusedItem = (x, id, label) => ({
      id,
      label: label || x.label,
      value: x.value,
      shown: x.shown,
      unit: x.unit,
      status: 'invalid',
      grades: [],
      cell: [],
      message: CHECK,
      normal: '',
      how: `${x.how ? x.how + '. ' : ''}The believable range is ${x.range} (EchoGuide’s own rule), so this value is not used.`,
      derived: x.calc,
      input: x.id,
      range: x.range
    });
    for (const x of refused) {
      const list = out[LISTED_IN[x.id] || (rows[x.id] && TABLE_GROUP[rows[x.id].table])];
      if (list) list.push(refusedItem(x, list.some(i => i.id === x.id) ? x.id + '_out' : x.id));
    }

    // sex-specific rows without sex
    if (!sex && Object.values(out).some(list => list.some(i => i.status === 'needs-sex')))
      notes.unshift('Add sex: these reference ranges differ for men and women.');

    // ---------- Valves (batch 2, typed in valvedata.py) ----------
    const G = {};
    for (const list of Object.values(out)) for (const it of list) if (it && it.id && !G[it.id]) G[it.id] = it;
    const chambers = chamberResults(G);
    // Atul (Dec 13): when the two size measurements don't give the same grade, Detailed analysis says why (the Simplified row
    // only shows the two values); the rule is EchoGuide's own
    for (const [k, grp, name, label, big] of [
      ['lv_size', 'lv', 'LV', 'LV size (LVEDV/BSA and LVIDd/BSA together)', 'dilated'],
      ['rv_size', 'rv_size', 'RV', 'RV size (3D EDV/BSA and basal diameter together)', 'dilated'],
      ['ra_size', 'ra', 'RA', 'RA size (all RA measurements together)', 'enlarged']
    ]) {
      const c = chambers[k];
      if (!c.both || c.kind === 'grade' || (c.contrast && c.kind === 'abn')) continue;
      const said = c.ids
        .map(id => `${G[id].label} ${G[id].shown}${G[id].unit ? ' ' + G[id].unit : ''} (${G[id].message.toLowerCase()})`)
        .join(', ');
      out[grp].push({
        id: k + '_together',
        label,
        value: null,
        shown: '',
        unit: '',
        status: 'warn',
        grades: [],
        message: '',
        normal: '',
        derived: true,
        warnText: c.kind === 'abn' ? `${big[0].toUpperCase() + big.slice(1)} ${name} – not graded` : 'Not graded – measurements disagree',
        how: `${said}: ${
          c.kind === 'abn' ? `${c.ids.length > 2 ? 'all' : 'both'} ${big}, different grades` : c.ids.length > 2 ? `some normal, some ${big}` : `one normal, one ${big}`
        }. EchoGuide’s own rule (the ASE documents print none): when ${name === 'RA' ? 'more than one is' : 'both are'} measured they must ${name === 'RA' ? 'all ' : ''}give the same grade for one ${name} size grade.`
      });
    }
    const bmi = has('bmi') ? V.bmi : has('height') && has('weight') ? V.weight / Math.pow(V.height / 100, 2) : null;
    const eoai = has('pav_eoai') ? V.pav_eoai : calc.pav_eoai ? calc.pav_eoai.v : null;
    const vres = VALVES
      ? VALVES.evaluate(REF, {
          V,
          has,
          G,
          chambers,
          calc,
          methods,
          efCat: state.efCat || null,
          bmi,
          bsa,
          eoai,
          svi,
          sex,
          prosthetic: !!state.prosthetic,
          refused,
          refusedItem,
          CHECK,
          inputs: INPUTS || []
        })
      : { groups: [], used: new Set() };
    for (const k of ['av', 'ms', 'mr'])
      out[k] = out[k].filter(
        it =>
          !vres.used.has(it.id) &&
          !hidden.has(it.id) &&
          !(vres.groups.some(g => g.key === 'v_as') && ['av_vmax', 'av_mg'].includes(it.id))
      );
    /* ASE 2025 diastolic recommendations (Nagueh et al., JASE 2025;38:537–569), Figure 3 legend: the sinus-rhythm algorithm is not
       applied in atrial fibrillation, severe primary MR, mitral stenosis of any degree, moderate or severe mitral annular calcification,
       mitral valve repair or replacement or mitral TEER, heart transplant, noncardiac pulmonary hypertension, pericardial constriction
       or an LV assist device (Atul, Dec 10, replacing the Nov 17 MR/MS note and the Nov 29 AF-only rule). An exclusion counts only when
       it is entered (yes/no inputs, or set from the report text by Stoplight) or the measurements leave no doubt: a mitral valve area of
       1.5 cm² or less or a pressure half-time of 150 ms or more (EchoGuide's own reading; Atul, Dec 25), or prosthetic mitral
       valve measurements. Severe MR by measurements doesn't say primary or secondary, so it only adds a note. */
    const ddg = out.dia.find(it => it.id === 'dd_grade');
    if (ddg) {
      const grp = k => vres.groups.find(x => x.key === k);
      const vv = k => {
        const g = grp(k);
        return g && g.items.find(i => i.id.endsWith(':verdict'));
      };
      const vals = (k, ids) => {
        const g = grp(k);
        return g ? g.items.filter(i => ids.includes(i.id.split(':')[1]) && i.status === 'graded' && i.grades.length) : [];
      };
      // Atul (Dec 25): a valve area or half-time in the severe range (calc/valvedata.py, ms)
      const msSev = vals('v_ms', ['mva', 'mv_pht']).filter(i => i.grades[0] === 'severe');
      const mgMS = vals('v_ms', ['ms_meangrad'])[0];
      const pmv = ['pmv_vmax', 'pmv_meangrad', 'pmv_vti', 'pmv_vti_ratio', 'pmv_eoa', 'pmv_eoai', 'pmv_pht'].filter(has);
      const ex = [];
      for (const [id, name] of DD_EXCL) if (has(id) && V[id] === 1) ex.push({ id, name, src: 'entered' });
      if (msSev.length && !ex.some(x => x.id === 'dd_x_ms'))
        ex.push({
          id: 'dd_x_ms',
          name: 'mitral stenosis',
          src: msSev.map(i => (i.id === 'ms:mva' ? `mitral valve area ${i.shown} cm² (1.5 cm² or less)` : `mitral pressure half-time ${i.shown} ms (150 ms or more)`)).join(', ')
        });
      if (pmv.length && !ex.some(x => x.id === 'dd_x_mvi'))
        ex.push({ id: 'dd_x_mvi', name: 'mitral valve replacement', src: 'prosthetic mitral valve measurements entered' });
      const ddl = out.dia.find(it => it.id === 'dd_lap');
      if (ex.length) {
        const names = ex.map(x => x.name),
          list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
        const from = ex
          .filter(x => x.src !== 'entered')
          .map(x => `${x.name}: ${x.src}`)
          .join('; ');
        const would = ddg.warnText || ddg.message || ddg.shown;
        Object.assign(ddg, {
          status: 'warn',
          shown: '',
          warnText: 'Not graded – ' + ex[0].name,
          grades: [],
          message: '',
          word: undefined,
          excluded: ex.map(x => x.id),
          trace: { excluded: names },
          how:
            `The ASE 2025 diastolic algorithm (Figure 3) is not applied in ${list}, so no grade or LA pressure estimate is given from it: clinical judgement required.` +
            (from ? ` From the measurements: ${from}.` : '') +
            ` (Without ${names.length > 1 ? 'these exclusions' : 'this exclusion'} the chart would give: ${would}.)`
        });
        out.dia = out.dia.filter(it => it.id !== 'dd_lap' && it.id !== 'dd_screen' && !/^dd_v[123]$/.test(it.id));
      } else {
        // not confirmed, but worth knowing: severe MR (primary or secondary isn't in the measurements) or an MS-range mean gradient without a valve area
        const mrV = vv('v_mr'),
          mrQ = vals('v_mr', ['mr_eroa', 'mr_rvol', 'mr_rf', 'mr_vcw']);
        const mrSev = (mrV && mrV.described && mrV.dir === 'severe') || (mrQ.length > 0 && mrQ.every(i => i.grades[0] === 'severe'));
        const t = [
          mrSev &&
            `Mitral regurgitation findings entered are in the severe range: the ASE 2025 algorithm isn’t applied in severe primary MR, and the measurements don’t say whether it is primary or secondary.`,
          mgMS &&
            `The mitral mean gradient (${mgMS.shown} mmHg) is 5 mmHg or more, and no valve area or pressure half-time is in the severe range: the ASE 2025 algorithm isn’t applied in mitral stenosis of any degree.`
        ]
          .filter(Boolean)
          .join(' ');
        if (t) {
          ddg.how = t + ' ' + ddg.how;
          if (ddl) ddl.how = t + ' ' + ddl.how;
        }
      }
    }

    // pericardial effusion: reported as described in the text (no ASE table on the site grades it)
    if (has('peri_eff')) {
      const o = ((Array.isArray(INPUTS) ? INPUTS : INPUTS.inputs || []).find(i => i.id === 'peri_eff') || {}).options || [],
        name = (o.find(x => x[0] === V.peri_eff) || [, ''])[1];
      out.peri.push({
        id: 'peri_eff',
        label: 'Pericardial effusion',
        value: V.peri_eff,
        shown: name,
        unit: '',
        status: 'info',
        grades: [],
        message: '',
        normal: '',
        how: 'As described in the text; not graded by the calculator.',
        word: false
      });
    }
    const base = GROUPS.map(g => Object.assign({}, g, { items: out[g.key], notes: g.key === 'dia' ? diaNotes : [] })).filter(
      g => g.items.length
    );
    const at = base.findIndex(g => ['av', 'ms', 'mr', 'dia'].includes(g.key));
    const groups = at < 0 ? base.concat(vres.groups) : [...base.slice(0, at), ...vres.groups, ...base.slice(at)];
    // values: what the grading used (without the refused values), for everything that reads a measurement beside these results
    return { groups, notes: [...new Set(notes)], bsa, chambers, values: V, refused };
  }

  const api = { compute, GROUPS, decide, chamberResults, LIMITS, outside, believable, CHECK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoEngine = api;
})(typeof window !== 'undefined' ? window : this);
