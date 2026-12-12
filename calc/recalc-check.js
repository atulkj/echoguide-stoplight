/* Calculated values that don't match their own measurements (Atul, Dec 7, 2026; both Stoplight pages since Dec 7, "deploy everywhere").
   A reader may change a measurement (LVIDd, a wall, the LVOT VTI…) in the reporting app and forget to recalculate what is
   derived from it (LV mass, RWT, AVA…). For each calculated value the report prints whose inputs the report also prints,
   this recalculates it from the inputs with fixed code and says when they disagree. It grades nothing and never changes the
   report: the page offers to use EchoGuide's value in the analysis and reminds the reader to update the reporting app.

   When a difference counts (EchoGuide's own convention, approved by Atul Dec 7, 2026): the report prints rounded numbers
   (LVIDd in whole mm, BSA to 0.01) and the machine calculates from unrounded ones. So the formula is evaluated with every
   input anywhere within its printed rounding (48 mm = 47.5 to 48.5), which gives a range, and the printed value is flagged
   only when it is outside that range (its own rounding allowed for) by more than 5% of EchoGuide's value. RVSP keeps its
   existing rule (Nov 23): 2 mmHg or more apart, after rounding to whole mmHg.

   Atul's list (Dec 7): LV mass (linear), RWT, LV mass index, FS, LVEF from the volumes, LAVI, RAVI, LVEDV/LVESV index, BSA,
   AVA (same method as printed), AVA index, V1/V2, AV peak gradient, E/e′ septal, lateral and average, E/A, MVA by PHT,
   TR peak gradient, RVSP. E/e′ average is flagged only when it matches neither Cerebrum's method (the average of the septal
   and lateral ratios) nor ASE's (E ÷ average e′). Left out by Atul: stroke volume, SVi, PISA. Mean gradients are never
   calculated (Dec 3).

   check(values, half, opts) → list of { id, label, unit, have, calc, d, how, uses, alt }
     values: the engine's values ({ id: number }, engine units: cm, cm/s, mL, m/s, mmHg, ms)
     half:   { id: half of the printed step, in engine units } (e.g. LVIDd printed "48" mm → 0.05 cm); missing → from the value
     opts:   { methods: { ava: 'As in the report: continuity equation (VTI)' … }, mvaByPht: true when the printed MVA is by PHT,
               skipIndex: true when BSA was back-calculated from the report's own indexed values (it would agree by construction) } */
(function (root) {
  'use strict';
  const MARGIN = 0.05;
  const decs = x => {
    const s = String(+Number(x).toPrecision(10));
    return /e/i.test(s) ? 6 : (s.split('.')[1] || '').length;
  };
  const halfOf = x => 0.5 * Math.pow(10, -decs(x));
  // range of f over the box (each input ± its half step); the formulas here are monotonic in each input, so corners suffice
  function range(f, xs) {
    let lo = Infinity,
      hi = -Infinity;
    for (let m = 0; m < 1 << xs.length; m++) {
      const y = f(...xs.map((x, i) => ((m >> i) & 1 ? x.v + x.h : Math.max(x.v - x.h, 1e-9))));
      if (Number.isFinite(y)) {
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    }
    return [lo, hi];
  }
  const fx = (x, d) => {
    const s = Number(x).toFixed(d);
    return d ? s.replace(/\.?0+$/, '') || '0' : s;
  };
  const mass = (s, d, p) => 0.8 * 1.04 * (Math.pow(s + d + p, 3) - Math.pow(d, 3)) + 0.6;
  const bsaDuBois = (h, w) => 0.007184 * Math.pow(w, 0.425) * Math.pow(h, 0.725);
  const area = d => Math.PI * Math.pow(d / 2, 2);

  /* each rule: target id, label, unit, decimals shown, inputs, formula, how (the formula with the numbers), source.
     A rule with alt: several formulas (other methods), flagged only when the printed value matches none of them. */
  const RULES = [
    {
      id: 'lvmass_lin',
      label: 'LV mass (linear)',
      unit: 'g',
      d: 0,
      uses: ['ivsd', 'lvidd', 'lvpwd'],
      f: mass,
      how: (s, d, p, y) => `0.8 × 1.04 × [(IVSd ${mm(s)} + LVIDd ${mm(d)} + PWd ${mm(p)})³ − LVIDd³] + 0.6 = ${fx(y, 0)} g`,
      src: 'ASE/EACVI chamber quantification 2015'
    },
    {
      id: 'lvmass_lin_i',
      label: 'LV mass index (linear)',
      unit: 'g/m²',
      d: 0,
      uses: ['lvmass_lin', 'bsa'],
      index: true,
      f: (m, b) => m / b,
      how: (m, b, y) => `LV mass ${fx(m, 1)} g ÷ BSA ${fx(b, 2)} m² = ${fx(y, 1)} g/m²`,
      src: 'ASE 2015'
    },
    {
      // no LV mass printed, only its index: from the walls and BSA
      id: 'lvmass_lin_i',
      label: 'LV mass index (linear)',
      unit: 'g/m²',
      d: 0,
      uses: ['ivsd', 'lvidd', 'lvpwd', 'bsa'],
      unless: ['lvmass_lin'],
      index: true,
      f: (s, d, p, b) => mass(s, d, p) / b,
      how: (s, d, p, b, y) =>
        `LV mass ${fx(mass(s, d, p), 0)} g (from IVSd ${mm(s)}, LVIDd ${mm(d)}, PWd ${mm(p)}) ÷ BSA ${fx(b, 2)} m² = ${fx(y, 1)} g/m²`,
      src: 'ASE 2015'
    },
    {
      id: 'rwt',
      label: 'Relative wall thickness',
      unit: '',
      d: 2,
      uses: ['lvpwd', 'lvidd'],
      f: (p, d) => (2 * p) / d,
      how: (p, d, y) => `2 × PWd ${mm(p)} ÷ LVIDd ${mm(d)} = ${fx(y, 2)}`,
      src: 'ASE 2015'
    },
    {
      id: 'fs',
      label: 'Fractional shortening',
      unit: '%',
      d: 0,
      uses: ['lvidd', 'lvids'],
      f: (d, s) => ((d - s) / d) * 100,
      how: (d, s, y) => `(LVIDd ${mm(d)} − LVIDs ${mm(s)}) ÷ LVIDd × 100 = ${fx(y, 1)}%`,
      src: 'ASE 2015'
    },
    {
      id: 'lvef',
      label: 'LVEF (from the volumes)',
      unit: '%',
      d: 0,
      uses: ['lvedv', 'lvesv'],
      f: (e, s) => ((e - s) / e) * 100,
      how: (e, s, y) => `(LVEDV ${fx(e, 1)} − LVESV ${fx(s, 1)} mL) ÷ LVEDV × 100 = ${fx(y, 1)}%`,
      src: 'ASE 2015 (biplane method of disks)'
    },
    ...[
      ['lavi', 'LA volume index', 'lav', 'LA volume'],
      ['ravi_disks', 'RA volume index', 'rav', 'RA volume'],
      ['lvedv_i', 'LV end-diastolic volume index', 'lvedv', 'LVEDV'],
      ['lvesv_i', 'LV end-systolic volume index', 'lvesv', 'LVESV']
    ].map(([id, label, v, vl]) => ({
      id,
      label,
      unit: 'mL/m²',
      d: 0,
      uses: [v, 'bsa'],
      index: true,
      f: (x, b) => x / b,
      how: (x, b, y) => `${vl} ${fx(x, 1)} mL ÷ BSA ${fx(b, 2)} m² = ${fx(y, 1)} mL/m²`,
      src: 'ASE 2015'
    })),
    {
      id: 'bsa',
      label: 'BSA',
      unit: 'm²',
      d: 2,
      uses: ['height', 'weight'],
      f: bsaDuBois,
      how: (h, w, y) => `DuBois: 0.007184 × weight ${fx(w, 1)}^0.425 × height ${fx(h, 1)}^0.725 = ${fx(y, 2)} m²`,
      src: 'DuBois formula (as EchoGuide and your reporting app use)'
    },
    {
      id: 'ava',
      label: 'AVA (continuity equation)',
      unit: 'cm²',
      d: 2,
      method: true,
      alt: [
        {
          key: 'vti',
          uses: ['lvot_d', 'lvot_vti', 'av_vti'],
          f: (d, l, a) => (area(d) * l) / a,
          how: (d, l, a, y) => `By VTI: π × (LVOT ${mm(d)} ÷ 2)² × LVOT VTI ${fx(l, 1)} ÷ AV VTI ${fx(a, 1)} cm = ${fx(y, 2)} cm²`
        },
        {
          key: 'vmax',
          uses: ['lvot_d', 'lvot_vmax', 'av_vmax'],
          f: (d, l, a) => (area(d) * l) / a,
          how: (d, l, a, y) =>
            `By peak velocity: π × (LVOT ${mm(d)} ÷ 2)² × LVOT Vmax ${fx(l, 2)} ÷ AV Vmax ${fx(a, 2)} m/s = ${fx(y, 2)} cm²`
        }
      ],
      src: 'EACVI/ASE aortic stenosis update 2017'
    },
    {
      id: 'avai',
      label: 'AVA index',
      unit: 'cm²/m²',
      d: 2,
      uses: ['ava', 'bsa'],
      index: true,
      f: (a, b) => a / b,
      how: (a, b, y) => `AVA ${fx(a, 2)} cm² ÷ BSA ${fx(b, 2)} m² = ${fx(y, 2)} cm²/m²`,
      src: 'EACVI/ASE 2017'
    },
    {
      id: 'av_vr',
      label: 'Dimensionless index (V1/V2)',
      unit: '',
      d: 2,
      alt: [
        {
          key: 'vti',
          uses: ['lvot_vti', 'av_vti'],
          f: (l, a) => l / a,
          how: (l, a, y) => `LVOT VTI ${fx(l, 1)} ÷ AV VTI ${fx(a, 1)} = ${fx(y, 2)}`
        },
        {
          key: 'vmax',
          uses: ['lvot_vmax', 'av_vmax'],
          f: (l, a) => l / a,
          how: (l, a, y) => `LVOT Vmax ${fx(l, 2)} ÷ AV Vmax ${fx(a, 2)} = ${fx(y, 2)}`
        }
      ],
      src: 'EACVI/ASE 2017'
    },
    {
      id: 'av_pg',
      label: 'AV peak gradient',
      unit: 'mmHg',
      d: 0,
      uses: ['av_vmax'],
      f: v => 4 * v * v,
      how: (v, y) => `4 × AV Vmax ${fx(v, 2)}² = ${fx(y, 1)} mmHg`,
      src: 'Simplified Bernoulli (EACVI/ASE 2017)'
    },
    {
      id: 'ee_sept',
      label: 'E/e′ septal',
      unit: '',
      d: 1,
      uses: ['mv_e', 'e_sept'],
      f: (E, e) => E / e,
      how: (E, e, y) => `E ${fx(E, 1)} ÷ septal e′ ${fx(e, 1)} cm/s = ${fx(y, 1)}`,
      src: 'ASE diastolic function 2016 / 2025'
    },
    {
      id: 'ee_lat',
      label: 'E/e′ lateral',
      unit: '',
      d: 1,
      uses: ['mv_e', 'e_lat'],
      f: (E, e) => E / e,
      how: (E, e, y) => `E ${fx(E, 1)} ÷ lateral e′ ${fx(e, 1)} cm/s = ${fx(y, 1)}`,
      src: 'ASE diastolic function 2016 / 2025'
    },
    {
      id: 'ee_avg',
      label: 'E/e′ average',
      unit: '',
      d: 1,
      alt: [
        {
          key: 'ase',
          uses: ['mv_e', 'e_sept', 'e_lat'],
          f: (E, s, l) => E / ((s + l) / 2),
          how: (E, s, l, y) => `ASE: E ${fx(E, 1)} ÷ average e′ (${fx(s, 1)} + ${fx(l, 1)}) ÷ 2 = ${fx(y, 1)}`
        },
        {
          key: 'cerebrum',
          uses: ['mv_e', 'e_sept', 'e_lat'],
          f: (E, s, l) => (E / s + E / l) / 2,
          how: (E, s, l, y) => `Average of the two ratios: (E/septal e′ ${fx(E / s, 1)} + E/lateral e′ ${fx(E / l, 1)}) ÷ 2 = ${fx(y, 1)}`
        }
      ],
      src: 'ASE diastolic function 2016 / 2025'
    },
    {
      id: 'mv_ea',
      label: 'E/A',
      unit: '',
      d: 1,
      uses: ['mv_e', 'mv_a'],
      minHalf: 0.05, // Cerebrum prints E/A as "0.70" but rounds it to one decimal (seen in Atul's reports)
      f: (E, A) => E / A,
      how: (E, A, y) => `E ${fx(E, 1)} ÷ A ${fx(A, 1)} cm/s = ${fx(y, 2)}`,
      src: 'ASE diastolic function 2016 / 2025'
    },
    {
      id: 'mva',
      label: 'MVA by pressure half-time',
      unit: 'cm²',
      d: 2,
      uses: ['mv_pht'],
      pht: true,
      f: t => 220 / t,
      how: (t, y) => `220 ÷ PHT ${fx(t, 0)} ms = ${fx(y, 2)} cm²`,
      src: 'EAE/ASE valve stenosis 2009'
    },
    {
      id: 'tr_pg',
      label: 'TR peak gradient',
      unit: 'mmHg',
      d: 0,
      uses: ['trv'],
      f: v => 4 * v * v,
      how: (v, y) => `4 × TR Vmax ${fx(v, 2)}² = ${fx(y, 1)} mmHg`,
      src: 'Simplified Bernoulli'
    }
  ];
  const mm = cm => `${fx(cm * 10, 1)} mm`;

  function check(values, half, opts) {
    const V = values || {},
      H = half || {},
      o = opts || {},
      out = [];
    const has = id => typeof V[id] === 'number' && Number.isFinite(V[id]) && V[id] > 0;
    const box = ids => ids.map(id => ({ v: V[id], h: H[id] != null ? H[id] : halfOf(V[id]) }));
    const done = new Set();
    for (const R of RULES) {
      if (done.has(R.id) || !has(R.id)) continue;
      if (R.index && o.skipIndex) continue;
      if (R.pht && !o.mvaByPht) continue;
      if (R.unless && R.unless.some(has)) continue;
      let alts = R.alt || [{ uses: R.uses, f: R.f, how: R.how }];
      if (R.method) {
        const m = (o.methods || {})[R.id] || '';
        // the printed AVA is compared only with the method it was calculated by; not stated → flagged only if it matches neither
        if (/\(VTI\)/.test(m)) alts = alts.filter(a => a.key === 'vti');
        else if (/peak velocity/.test(m)) alts = alts.filter(a => a.key === 'vmax');
      }
      alts = alts.filter(a => a.uses.every(has));
      if (!alts.length) continue;
      const have = V[R.id],
        hh = Math.max(H[R.id] != null ? H[R.id] : halfOf(have), R.minHalf || 0);
      const tries = alts.map(a => {
        const xs = box(a.uses),
          y = a.f(...a.uses.map(id => V[id])),
          [lo, hi] = range(a.f, xs),
          m = MARGIN * Math.abs(y);
        const off = have + hh < lo - m || have - hh > hi + m;
        return { a, y, lo, hi, off };
      });
      done.add(R.id);
      if (!tries.every(t => t.off)) continue;
      const t = tries[0];
      out.push({
        id: R.id,
        label: R.label,
        unit: R.unit,
        have,
        calc: +t.y.toFixed(R.d + 2),
        shown: fx(t.y, R.d),
        d: R.d,
        how: t.a.how(...t.a.uses.map(id => V[id]), t.y),
        others: tries.slice(1).map(x => x.a.how(...x.a.uses.map(id => V[id]), x.y)),
        uses: t.a.uses,
        src: R.src
      });
    }
    // RVSP (Nov 23 rule, unchanged): the printed RVSP vs TR gradient (printed, else 4 × TR Vmax²) + printed RA pressure,
    // flagged when 2 mmHg or more apart after rounding to whole mmHg
    if (has('rvsp') && has('rap') && (has('tr_pg') || has('trv'))) {
      const g = has('tr_pg') ? V.tr_pg : 4 * V.trv * V.trv,
        c = Math.round(g + V.rap);
      if (Math.abs(Math.round(V.rvsp) - c) >= 2)
        out.push({
          id: 'rvsp',
          label: 'RVSP',
          unit: 'mmHg',
          have: V.rvsp,
          calc: c,
          shown: String(c),
          d: 0,
          how: `${has('tr_pg') ? `TR peak gradient ${fx(V.tr_pg, 0)}` : `4 × TR Vmax ${fx(V.trv, 2)}² = ${fx(g, 1)}`} + RA pressure ${fx(V.rap, 0)} = ${c} mmHg`,
          others: [],
          uses: [has('tr_pg') ? 'tr_pg' : 'trv', 'rap'],
          src: "EchoGuide's existing RVSP check (2 mmHg or more apart)"
        });
    }
    return out;
  }

  // half the printed step of each value read from an export, in engine units (raw "48" mm → 0.05 cm; "1.00" → 0.005)
  function halfSteps(used, values) {
    const H = {};
    for (const v of values || []) {
      const b = (used || []).find(x => x.id === v.id);
      if (!b || !b.value || H[v.id] != null) continue;
      const m = /^\s*-?\d*(?:\.(\d+))?/.exec(String(b.raw || ''));
      H[v.id] = 0.5 * Math.pow(10, -((m && m[1]) || '').length) * Math.abs(v.value / b.value);
    }
    return H;
  }

  const api = { check, halfSteps, RULES, MARGIN, halfOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoRecalc = api;
})(typeof window !== 'undefined' ? window : this);
