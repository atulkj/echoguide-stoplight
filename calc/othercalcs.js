/* Echo Stoplight: "Calculate other measurements" (Atul, Nov 26, 2026).
   A fixed list of echo calculators, modelled on the ASE app's calculators and the MDMath/CSE list Atul sent.
   The free-text box is read in the browser (interpret, Atul Nov 26: no AI): it picks WHICH calculator and copies numbers the user typed; this file does all the arithmetic.
   Every result shows its work: each input is marked "from the report", "you typed" or "calculated", and the formula is written out
   with the numbers. Results that EchoGuide grades (an ASE table) can be sent into the analysis ("Use in the analysis": feed = input id);
   the engine grades them, this file never grades.
   Stroke volume, cardiac output and Qp/Qs are calculated here only when asked (Atul, Nov 26), never in the automatic analysis (Nov 24 rule). */
(function (root) {
  const PI = Math.PI;
  const csa = d => PI * (d / 2) * (d / 2);
  const r = (x, n) => {
    const p = Math.pow(10, n);
    return Math.round(x * p) / p;
  };
  const fmt = (x, n) => String(r(x, n));
  const BSA = { k: 'bsa', label: 'BSA', unit: 'm²', from: 'bsa' };
  const LVOT = [
    { k: 'lvot_d', label: 'LVOT diameter', unit: 'cm', from: 'lvot_d' },
    { k: 'lvot_vti', label: 'LVOT VTI', unit: 'cm', from: 'lvot_vti' }
  ];
  const svLvot = v => {
    const a = csa(v.lvot_d),
      s = a * v.lvot_vti;
    return { a, s, how: `LVOT SV = π × (${v.lvot_d} ÷ 2)² × ${v.lvot_vti} = ${fmt(a, 2)} cm² × ${v.lvot_vti} cm = ${fmt(s, 1)} mL` };
  };
  const out = (label, value, unit, dec, how, feed) => ({ label, value: r(value, dec), unit, how, feed: feed || null });
  const APEX = { normal: 15, hypokinetic: 5, akinetic: 0, dyskinetic: -5, aneurysmal: -10 };

  // group, id, name, words (for the menu search and the Ask box), inputs, run(v) → { out: [...], steps: [...], note }
  const CALCS = [
    // ---------- Aortic valve ----------
    {
      g: 'Aortic valve',
      id: 'as_calc',
      name: 'Aortic stenosis calculator',
      words: 'AS peak gradient mean gradient AVA DVI',
      inputs: [
        { k: 'av_vmax', label: 'AV peak velocity', unit: 'm/s', from: 'av_vmax' },
        { k: 'av_meangrad', label: 'AV mean gradient (as measured)', unit: 'mmHg', from: 'av_meangrad', opt: true },
        ...LVOT,
        { k: 'av_vti', label: 'AV VTI', unit: 'cm', from: 'av_vti' },
        { k: 'lvot_vmax', label: 'LVOT peak velocity', unit: 'm/s', from: 'lvot_vmax', opt: true },
        { ...BSA, opt: true }
      ],
      run: v => {
        const o = [
          out('AV peak gradient', 4 * v.av_vmax ** 2, 'mmHg', 0, `4 × ${v.av_vmax}² = ${fmt(4 * v.av_vmax ** 2, 1)} mmHg`, 'av_pg')
        ];
        // Atul (Dec 3): a mean gradient is never calculated: it is the one measured on the echo, or typed in
        if (v.av_meangrad)
          o.push(
            out(
              'AV mean gradient',
              v.av_meangrad,
              'mmHg',
              0,
              'As measured on the echo or typed in. EchoGuide never calculates a mean gradient',
              'av_meangrad'
            )
          );
        const s = svLvot(v),
          ava = s.s / v.av_vti;
        o.push(
          out('AVA (continuity, VTI)', ava, 'cm²', 2, `${s.how}; AVA = ${fmt(s.s, 1)} ÷ AV VTI ${v.av_vti} = ${fmt(ava, 3)} cm²`, 'ava')
        );
        if (v.bsa) o.push(out('Indexed AVA', ava / v.bsa, 'cm²/m²', 2, `${fmt(ava, 3)} ÷ BSA ${v.bsa}`, 'avai'));
        o.push(out('DVI (VTI ratio)', v.lvot_vti / v.av_vti, '', 2, `LVOT VTI ${v.lvot_vti} ÷ AV VTI ${v.av_vti}`, 'av_vr'));
        if (v.lvot_vmax)
          o.push(out('Velocity ratio (peak velocities)', v.lvot_vmax / v.av_vmax, '', 2, `LVOT ${v.lvot_vmax} ÷ AV ${v.av_vmax} m/s`));
        return { out: o };
      }
    },
    {
      g: 'Aortic valve',
      id: 'ava_vti',
      name: 'AVA, indexed AVA and velocity ratio by VTI',
      words: 'aortic valve area continuity VTI dimensionless index DVI',
      inputs: [...LVOT, { k: 'av_vti', label: 'AV VTI', unit: 'cm', from: 'av_vti' }, { ...BSA, opt: true }],
      run: v => {
        const s = svLvot(v),
          ava = s.s / v.av_vti,
          o = [out('AVA (continuity, VTI)', ava, 'cm²', 2, `${s.how}; AVA = ${fmt(s.s, 1)} ÷ ${v.av_vti} = ${fmt(ava, 3)}`, 'ava')];
        if (v.bsa) o.push(out('Indexed AVA', ava / v.bsa, 'cm²/m²', 2, `${fmt(ava, 3)} ÷ BSA ${v.bsa}`, 'avai'));
        o.push(
          out('Dimensionless index (VTI ratio)', v.lvot_vti / v.av_vti, '', 2, `LVOT VTI ${v.lvot_vti} ÷ AV VTI ${v.av_vti}`, 'av_vr')
        );
        return { out: o };
      }
    },
    {
      g: 'Aortic valve',
      id: 'ava_vmax',
      name: 'AVA, indexed AVA and velocity ratio by peak velocity',
      words: 'aortic valve area continuity Vmax velocity ratio',
      inputs: [
        { k: 'lvot_d', label: 'LVOT diameter', unit: 'cm', from: 'lvot_d' },
        { k: 'lvot_vmax', label: 'LVOT peak velocity', unit: 'm/s', from: 'lvot_vmax' },
        { k: 'av_vmax', label: 'AV peak velocity', unit: 'm/s', from: 'av_vmax' },
        { ...BSA, opt: true }
      ],
      run: v => {
        const a = csa(v.lvot_d),
          ava = (a * v.lvot_vmax) / v.av_vmax,
          o = [
            out(
              'AVA (continuity, peak velocity)',
              ava,
              'cm²',
              2,
              `π × (${v.lvot_d} ÷ 2)² = ${fmt(a, 2)} cm² × ${v.lvot_vmax} ÷ ${v.av_vmax} = ${fmt(ava, 3)}`,
              'ava'
            )
          ];
        if (v.bsa) o.push(out('Indexed AVA', ava / v.bsa, 'cm²/m²', 2, `${fmt(ava, 3)} ÷ BSA ${v.bsa}`, 'avai'));
        o.push(out('Velocity ratio', v.lvot_vmax / v.av_vmax, '', 2, `${v.lvot_vmax} ÷ ${v.av_vmax}`, 'av_vr'));
        return { out: o };
      }
    },
    {
      g: 'Aortic valve',
      id: 'sv_co',
      name: 'Stroke volume, stroke volume index and cardiac output by VTI',
      words: 'SV SVi CO cardiac index LVOT forward flow',
      inputs: [...LVOT, { k: 'hr', label: 'Heart rate', unit: 'bpm', from: 'hr', opt: true }, { ...BSA, opt: true }],
      run: v => {
        const s = svLvot(v),
          o = [out('Stroke volume', s.s, 'mL', 1, s.how, 'sv')];
        if (v.bsa) o.push(out('Stroke volume index', s.s / v.bsa, 'mL/m²', 1, `${fmt(s.s, 1)} ÷ BSA ${v.bsa}`, 'svi'));
        if (v.hr) {
          const co = (s.s * v.hr) / 1000;
          o.push(out('Cardiac output', co, 'L/min', 2, `${fmt(s.s, 1)} mL × ${v.hr} bpm ÷ 1000`));
          if (v.bsa) o.push(out('Cardiac index', co / v.bsa, 'L/min/m²', 2, `${fmt(co, 2)} ÷ BSA ${v.bsa}`));
        }
        return { out: o };
      }
    },
    {
      g: 'Aortic valve',
      id: 'ar_pisa',
      name: 'AR EROA and regurgitant volume by PISA',
      words: 'aortic regurgitation PISA radius aliasing',
      inputs: [
        { k: 'r', label: 'AR PISA radius', unit: 'cm' },
        { k: 'va', label: 'Aliasing velocity', unit: 'cm/s' },
        { k: 'vmax', label: 'AR peak velocity', unit: 'm/s' },
        { k: 'vti', label: 'AR VTI', unit: 'cm' }
      ],
      run: v => {
        const e = (2 * PI * v.r ** 2 * v.va) / (v.vmax * 100),
          rv = e * v.vti;
        return {
          out: [
            out('AR EROA', e, 'cm²', 2, `2π × ${v.r}² × ${v.va} ÷ ${fmt(v.vmax * 100, 0)} cm/s = ${fmt(e, 3)}`, 'ar_eroa'),
            out('AR regurgitant volume', rv, 'mL', 0, `EROA ${fmt(e, 3)} × AR VTI ${v.vti} = ${fmt(rv, 1)}`, 'ar_rvol')
          ]
        };
      }
    },
    {
      g: 'Aortic valve',
      id: 'ar_sv',
      name: 'AR regurgitant volume and fraction by stroke volume method',
      words: 'aortic regurgitation volumetric LVOT mitral annulus',
      inputs: [
        ...LVOT,
        { k: 'mv_d', label: 'Mitral annulus diameter', unit: 'cm' },
        { k: 'mv_vti', label: 'Mitral annulus VTI', unit: 'cm' }
      ],
      run: v => {
        const s = svLvot(v),
          a = csa(v.mv_d),
          m = a * v.mv_vti,
          rv = s.s - m;
        return {
          out: [
            out(
              'AR regurgitant volume',
              rv,
              'mL',
              0,
              `${s.how}; mitral SV = π × (${v.mv_d} ÷ 2)² × ${v.mv_vti} = ${fmt(m, 1)} mL; ${fmt(s.s, 1)} − ${fmt(m, 1)}`,
              'ar_rvol'
            ),
            out('AR regurgitant fraction', (rv / s.s) * 100, '%', 0, `${fmt(rv, 1)} ÷ LVOT SV ${fmt(s.s, 1)} × 100`, 'ar_rf')
          ],
          note:
            rv <= 0
              ? 'The regurgitant volume is zero or negative: check the measurements (this method assumes no significant MR).'
              : 'Assumes no significant mitral regurgitation.'
        };
      }
    },
    {
      g: 'Aortic valve',
      id: 'ao_root_i',
      name: 'Aortic root index',
      words: 'aortic root sinus of valsalva BSA index aorta',
      inputs: [{ k: 'root', label: 'Aortic root (sinuses)', unit: 'cm', from: 'ao_sinus' }, BSA],
      run: v => ({
        out: [
          out('Aortic root index', v.root / v.bsa, 'cm/m²', 2, `${v.root} ÷ BSA ${v.bsa}`),
          out('Aortic root (sinuses), graded in the analysis by ASE Table 14', v.root, 'cm', 1, 'As entered', 'ao_sinus')
        ]
      })
    },

    // ---------- Mitral valve ----------
    {
      g: 'Mitral valve',
      id: 'mr_pisa',
      name: 'MR EROA and regurgitant volume by PISA',
      words: 'mitral regurgitation PISA radius aliasing regurgitant fraction',
      inputs: [
        { k: 'r', label: 'MR PISA radius', unit: 'cm', from: 'pisa_r' },
        { k: 'va', label: 'Aliasing velocity', unit: 'cm/s', from: 'alias_v' },
        { k: 'vmax', label: 'MR peak velocity', unit: 'm/s', from: 'mr_vmax' },
        { k: 'vti', label: 'MR VTI', unit: 'cm', from: 'mr_vti' },
        { k: 'lvot_d', label: 'LVOT diameter (for the fraction)', unit: 'cm', from: 'lvot_d', opt: true },
        { k: 'lvot_vti', label: 'LVOT VTI (for the fraction)', unit: 'cm', from: 'lvot_vti', opt: true }
      ],
      run: v => {
        const e = (2 * PI * v.r ** 2 * v.va) / (v.vmax * 100),
          rv = e * v.vti,
          o = [
            out('MR EROA', e, 'cm²', 2, `2π × ${v.r}² × ${v.va} ÷ ${fmt(v.vmax * 100, 0)} cm/s = ${fmt(e, 3)}`, 'mr_eroa'),
            out('MR regurgitant volume', rv, 'mL', 0, `EROA ${fmt(e, 3)} × MR VTI ${v.vti} = ${fmt(rv, 1)}`, 'mr_rvol')
          ];
        if (v.lvot_d && v.lvot_vti) {
          const s = svLvot(v);
          o.push(
            out(
              'MR regurgitant fraction',
              (rv / (rv + s.s)) * 100,
              '%',
              0,
              `${s.how} (forward); RF = ${fmt(rv, 1)} ÷ (${fmt(rv, 1)} + ${fmt(s.s, 1)}) × 100`,
              'mr_rf'
            )
          );
        }
        return {
          out: o,
          note:
            v.lvot_d && v.lvot_vti
              ? 'Regurgitant fraction = regurgitant volume ÷ (regurgitant volume + forward stroke volume from the LVOT).'
              : 'Regurgitant fraction needs the LVOT diameter and LVOT VTI (for the forward stroke volume): add them above and press Calculate.'
        };
      }
    },
    {
      g: 'Mitral valve',
      id: 'mr_sv_dop',
      name: 'MR regurgitant volume and fraction by stroke volume (Doppler)',
      words: 'mitral regurgitation volumetric Doppler mitral annulus LVOT',
      inputs: [
        { k: 'mv_d', label: 'Mitral annulus diameter', unit: 'cm' },
        { k: 'mv_vti', label: 'Mitral annulus VTI', unit: 'cm' },
        ...LVOT
      ],
      run: v => {
        const s = svLvot(v),
          m = csa(v.mv_d) * v.mv_vti,
          rv = m - s.s;
        return {
          out: [
            out(
              'MR regurgitant volume',
              rv,
              'mL',
              0,
              `Mitral SV = π × (${v.mv_d} ÷ 2)² × ${v.mv_vti} = ${fmt(m, 1)} mL; ${s.how}; ${fmt(m, 1)} − ${fmt(s.s, 1)}`,
              'mr_rvol'
            ),
            out('MR regurgitant fraction', (rv / m) * 100, '%', 0, `${fmt(rv, 1)} ÷ mitral SV ${fmt(m, 1)} × 100`, 'mr_rf')
          ],
          note: 'Assumes no significant aortic regurgitation.'
        };
      }
    },
    {
      g: 'Mitral valve',
      id: 'mr_sv_vol',
      name: 'MR regurgitant volume and fraction by stroke volume (volumetric)',
      words: 'mitral regurgitation LV volumes total stroke volume',
      inputs: [
        { k: 'edv', label: 'LV diastolic volume (biplane)', unit: 'mL', from: 'lvedv' },
        { k: 'esv', label: 'LV systolic volume (biplane)', unit: 'mL', from: 'lvesv' },
        ...LVOT
      ],
      run: v => {
        const t = v.edv - v.esv,
          s = svLvot(v),
          rv = t - s.s;
        return {
          out: [
            out(
              'MR regurgitant volume',
              rv,
              'mL',
              0,
              `Total SV = ${v.edv} − ${v.esv} = ${fmt(t, 1)} mL; ${s.how}; ${fmt(t, 1)} − ${fmt(s.s, 1)}`,
              'mr_rvol'
            ),
            out('MR regurgitant fraction', (rv / t) * 100, '%', 0, `${fmt(rv, 1)} ÷ total SV ${fmt(t, 1)} × 100`, 'mr_rf')
          ],
          note: '2D volumes often underestimate total stroke volume. Assumes no significant aortic regurgitation.'
        };
      }
    },
    {
      g: 'Mitral valve',
      id: 'ms_pisa',
      name: 'MVA by PISA (mitral stenosis)',
      words: 'mitral stenosis PISA angle alpha',
      inputs: [
        { k: 'r', label: 'PISA radius', unit: 'cm' },
        { k: 'va', label: 'Aliasing velocity', unit: 'cm/s' },
        { k: 'vp', label: 'Peak mitral inflow velocity', unit: 'm/s' },
        { k: 'alpha', label: 'Angle between the leaflets (α)', unit: '°', def: 180 }
      ],
      run: v => {
        const a = (((2 * PI * v.r ** 2 * v.va) / (v.vp * 100)) * v.alpha) / 180;
        return {
          out: [
            out('MVA (PISA)', a, 'cm²', 2, `2π × ${v.r}² × ${v.va} ÷ ${fmt(v.vp * 100, 0)} cm/s × ${v.alpha}° ÷ 180° = ${fmt(a, 3)}`, 'mva')
          ]
        };
      }
    },
    {
      g: 'Mitral valve',
      id: 'mva_pht',
      name: 'MVA by pressure half-time',
      words: 'mitral stenosis PHT 220',
      inputs: [{ k: 'pht', label: 'Mitral pressure half-time', unit: 'ms', from: 'mv_pht' }],
      run: v => ({
        out: [out('MVA (pressure half-time)', 220 / v.pht, 'cm²', 2, `220 ÷ ${v.pht} ms`, 'mva')],
        note: 'Not reliable straight after balloon valvotomy, or with significant AR or abnormal LV compliance.'
      })
    },
    {
      g: 'Mitral valve',
      id: 'mva_cont',
      name: 'MVA by continuity',
      words: 'mitral stenosis continuity equation mitral VTI',
      inputs: [...LVOT, { k: 'mv_vti', label: 'Mitral inflow VTI (CW)', unit: 'cm' }],
      run: v => {
        const s = svLvot(v),
          a = s.s / v.mv_vti;
        return {
          out: [out('MVA (continuity)', a, 'cm²', 2, `${s.how}; MVA = ${fmt(s.s, 1)} ÷ ${v.mv_vti} = ${fmt(a, 3)}`, 'mva')],
          note: 'Not valid with significant MR or AR.'
        };
      }
    },
    {
      g: 'Mitral valve',
      id: 'wilkins',
      name: 'Mitral valvuloplasty score (MGH / Wilkins)',
      words: 'Wilkins score balloon valvotomy mobility thickening calcification subvalvular',
      inputs: [
        { k: 'mob', label: 'Leaflet mobility (1–4)', unit: '' },
        { k: 'thick', label: 'Leaflet thickening (1–4)', unit: '' },
        { k: 'calc', label: 'Calcification (1–4)', unit: '' },
        { k: 'sub', label: 'Subvalvular thickening (1–4)', unit: '' }
      ],
      check: v =>
        ['mob', 'thick', 'calc', 'sub'].every(k => Number.isInteger(v[k]) && v[k] >= 1 && v[k] <= 4) ? null : 'Each item is scored 1 to 4.',
      run: v => ({
        out: [out('Wilkins score', v.mob + v.thick + v.calc + v.sub, '/16', 0, `${v.mob} + ${v.thick} + ${v.calc} + ${v.sub}`)]
      })
    },
    {
      g: 'Mitral valve',
      id: 'lap_mr',
      name: 'LA pressure from MR',
      words: 'left atrial pressure MR velocity systolic blood pressure',
      inputs: [
        { k: 'sbp', label: 'Systolic blood pressure', unit: 'mmHg', from: '_sbp' },
        { k: 'vmax', label: 'MR peak velocity', unit: 'm/s', from: 'mr_vmax' }
      ],
      run: v => ({
        out: [
          out(
            'Estimated LA pressure',
            v.sbp - 4 * v.vmax ** 2,
            'mmHg',
            0,
            `SBP ${v.sbp} − 4 × ${v.vmax}² = ${v.sbp} − ${fmt(4 * v.vmax ** 2, 1)}`
          )
        ],
        note: 'Assumes no LVOT obstruction or aortic stenosis. Not graded.'
      })
    },

    // ---------- Tricuspid and pulmonic ----------
    {
      g: 'Tricuspid and pulmonic',
      id: 'tr_pisa',
      name: 'TR EROA and regurgitant volume by PISA',
      words: 'tricuspid regurgitation PISA radius aliasing',
      inputs: [
        { k: 'r', label: 'TR PISA radius', unit: 'cm', from: 'tr_pisa_r' },
        { k: 'va', label: 'Aliasing velocity', unit: 'cm/s', from: 'tr_alias_v' },
        { k: 'vmax', label: 'TR peak velocity', unit: 'm/s', from: 'trv' },
        { k: 'vti', label: 'TR VTI', unit: 'cm' }
      ],
      run: v => {
        const e = (2 * PI * v.r ** 2 * v.va) / (v.vmax * 100),
          rv = e * v.vti;
        return {
          out: [
            out('TR EROA', e, 'cm²', 2, `2π × ${v.r}² × ${v.va} ÷ ${fmt(v.vmax * 100, 0)} cm/s = ${fmt(e, 3)}`, 'tr_eroa'),
            out('TR regurgitant volume', rv, 'mL', 0, `EROA ${fmt(e, 3)} × TR VTI ${v.vti} = ${fmt(rv, 1)}`, 'tr_rvol')
          ]
        };
      }
    },
    {
      g: 'Tricuspid and pulmonic',
      id: 'rvsp',
      name: 'RVSP from TR',
      words: 'right ventricular systolic pressure TR velocity RAP pulmonary pressure',
      inputs: [
        { k: 'trv', label: 'TR peak velocity', unit: 'm/s', from: 'trv' },
        { k: 'rap', label: 'RA pressure', unit: 'mmHg', from: 'rap' }
      ],
      run: v => ({
        out: [
          out('RVSP', 4 * v.trv ** 2 + v.rap, 'mmHg', 0, `4 × ${v.trv}² + RAP ${v.rap} = ${fmt(4 * v.trv ** 2, 1)} + ${v.rap}`),
          out('TR peak velocity', v.trv, 'm/s', 2, 'As entered', 'trv'),
          out('RAP', v.rap, 'mmHg', 0, 'As entered', 'rap')
        ]
      })
    },
    {
      g: 'Tricuspid and pulmonic',
      id: 'pr_dop',
      name: 'PR regurgitant volume and fraction by Doppler',
      words: 'pulmonic regurgitation RVOT stroke volume',
      inputs: [
        { k: 'rvot_d', label: 'RVOT / pulmonic annulus diameter', unit: 'cm', from: 'pv_annulus_d' },
        { k: 'rvot_vti', label: 'RVOT VTI', unit: 'cm', from: 'rvot_vti' },
        ...LVOT
      ],
      run: v => {
        const rs = csa(v.rvot_d) * v.rvot_vti,
          s = svLvot(v),
          rv = rs - s.s;
        return {
          out: [
            out(
              'PR regurgitant volume',
              rv,
              'mL',
              0,
              `RVOT SV = π × (${v.rvot_d} ÷ 2)² × ${v.rvot_vti} = ${fmt(rs, 1)} mL; ${s.how}; ${fmt(rs, 1)} − ${fmt(s.s, 1)}`
            ),
            out('PR regurgitant fraction', (rv / rs) * 100, '%', 0, `${fmt(rv, 1)} ÷ RVOT SV ${fmt(rs, 1)} × 100`, 'pr_rf')
          ],
          note: 'Assumes no significant AR or shunt.'
        };
      }
    },
    {
      g: 'Tricuspid and pulmonic',
      id: 'qpqs',
      name: 'Qp/Qs',
      words: 'shunt pulmonary systemic flow ratio',
      inputs: [
        { k: 'rvot_d', label: 'RVOT / pulmonic annulus diameter', unit: 'cm', from: 'pv_annulus_d' },
        { k: 'rvot_vti', label: 'RVOT VTI', unit: 'cm', from: 'rvot_vti' },
        ...LVOT
      ],
      run: v => {
        const q = csa(v.rvot_d) * v.rvot_vti,
          s = svLvot(v);
        return {
          out: [
            out(
              'Qp/Qs',
              q / s.s,
              '',
              2,
              `RVOT SV = π × (${v.rvot_d} ÷ 2)² × ${v.rvot_vti} = ${fmt(q, 1)} mL; ${s.how}; ${fmt(q, 1)} ÷ ${fmt(s.s, 1)}`
            )
          ],
          note: 'Not graded.'
        };
      }
    },
    {
      g: 'Tricuspid and pulmonic',
      id: 'bernoulli',
      name: 'Modified Bernoulli equation',
      words: 'pressure gradient velocity 4V2',
      inputs: [
        { k: 'v2', label: 'Peak velocity', unit: 'm/s' },
        { k: 'v1', label: 'Proximal velocity (optional)', unit: 'm/s', opt: true }
      ],
      run: v => ({
        out: [
          v.v1
            ? out('Pressure gradient', 4 * (v.v2 ** 2 - v.v1 ** 2), 'mmHg', 0, `4 × (${v.v2}² − ${v.v1}²)`)
            : out('Pressure gradient', 4 * v.v2 ** 2, 'mmHg', 0, `4 × ${v.v2}²`)
        ]
      })
    },

    // ---------- Prosthetic valves ----------
    {
      g: 'Prosthetic valves',
      id: 'pav_eoa',
      name: 'Prosthetic AV EOA, indexed EOA and DVI (patient–prosthesis mismatch)',
      words: 'prosthetic aortic valve EOA EOAi DVI PPM',
      inputs: [...LVOT, { k: 'pav_vti', label: 'Prosthetic AV VTI', unit: 'cm', from: 'pav_vti' }, BSA],
      run: v => {
        const s = svLvot(v),
          e = s.s / v.pav_vti;
        return {
          out: [
            out('Prosthetic AV EOA', e, 'cm²', 2, `${s.how}; EOA = ${fmt(s.s, 1)} ÷ ${v.pav_vti} = ${fmt(e, 3)}`, 'pav_eoa'),
            out('Prosthetic AV indexed EOA', e / v.bsa, 'cm²/m²', 2, `${fmt(e, 3)} ÷ BSA ${v.bsa}`, 'pav_eoai'),
            out('Prosthetic AV DVI', v.lvot_vti / v.pav_vti, '', 2, `LVOT VTI ${v.lvot_vti} ÷ ${v.pav_vti}`, 'pav_dvi')
          ]
        };
      }
    },
    {
      g: 'Prosthetic valves',
      id: 'pmv_eoa',
      name: 'Prosthetic MV EOA and indexed EOA (patient–prosthesis mismatch)',
      words: 'prosthetic mitral valve EOA EOAi PPM',
      inputs: [...LVOT, { k: 'pmv_vti', label: 'Prosthetic MV VTI', unit: 'cm', from: 'pmv_vti' }, BSA],
      run: v => {
        const s = svLvot(v),
          e = s.s / v.pmv_vti;
        return {
          out: [
            out('Prosthetic MV EOA', e, 'cm²', 2, `${s.how}; EOA = ${fmt(s.s, 1)} ÷ ${v.pmv_vti} = ${fmt(e, 3)}`, 'pmv_eoa'),
            out('Prosthetic MV indexed EOA', e / v.bsa, 'cm²/m²', 2, `${fmt(e, 3)} ÷ BSA ${v.bsa}`, 'pmv_eoai')
          ],
          note: 'Not valid with significant MR or AR.'
        };
      }
    },
    {
      g: 'Prosthetic valves',
      id: 'pmv_ratio',
      name: 'VTI PrMV / VTI LVOT (prosthetic MV DVI)',
      words: 'prosthetic mitral valve DVI VTI ratio',
      inputs: [
        { k: 'pmv_vti', label: 'Prosthetic MV VTI', unit: 'cm', from: 'pmv_vti' },
        { k: 'lvot_vti', label: 'LVOT VTI', unit: 'cm', from: 'lvot_vti' }
      ],
      run: v => ({ out: [out('VTI PrMV / VTI LVOT', v.pmv_vti / v.lvot_vti, '', 2, `${v.pmv_vti} ÷ ${v.lvot_vti}`, 'pmv_vti_ratio')] })
    },

    // ---------- LV ----------
    {
      g: 'LV',
      id: 'lv_mass',
      name: 'LV mass and mass index (linear)',
      words: 'LV mass index cube formula Devereux RWT',
      inputs: [
        { k: 'ivsd', label: 'Septal wall thickness', unit: 'cm', from: 'ivsd' },
        { k: 'lvidd', label: 'LV diastolic diameter', unit: 'cm', from: 'lvidd' },
        { k: 'lvpwd', label: 'Posterior wall thickness', unit: 'cm', from: 'lvpwd' },
        { ...BSA, opt: true }
      ],
      run: v => {
        const m = 0.8 * 1.04 * ((v.ivsd + v.lvidd + v.lvpwd) ** 3 - v.lvidd ** 3) + 0.6,
          o = [
            out('LV mass (linear)', m, 'g', 0, `0.8 × 1.04 × [(${v.ivsd} + ${v.lvidd} + ${v.lvpwd})³ − ${v.lvidd}³] + 0.6 = ${fmt(m, 1)}`)
          ];
        if (v.bsa) o.push(out('LV mass index', m / v.bsa, 'g/m²', 0, `${fmt(m, 1)} ÷ BSA ${v.bsa}`));
        o.push(out('RWT', (2 * v.lvpwd) / v.lvidd, '', 2, `2 × ${v.lvpwd} ÷ ${v.lvidd}`));
        return {
          out: o,
          feedAll: { ivsd: v.ivsd, lvidd: v.lvidd, lvpwd: v.lvpwd },
          note: '"Use in the analysis" sends the three measurements; EchoGuide then grades mass, index and geometry.'
        };
      }
    },
    {
      g: 'LV',
      id: 'lv_fs',
      name: 'LV fractional shortening',
      words: 'FS fractional shortening LVIDd LVIDs',
      inputs: [
        { k: 'lvidd', label: 'LV diastolic diameter', unit: 'cm', from: 'lvidd' },
        { k: 'lvids', label: 'LV systolic diameter', unit: 'cm', from: 'lvids' }
      ],
      run: v => ({
        out: [out('Fractional shortening', ((v.lvidd - v.lvids) / v.lvidd) * 100, '%', 0, `(${v.lvidd} − ${v.lvids}) ÷ ${v.lvidd} × 100`)]
      })
    },
    {
      g: 'LV',
      id: 'ef_quin_mod',
      name: 'LV EF (modified Quinones)',
      words: 'ejection fraction Quinones apical contraction',
      inputs: [
        { k: 'lvidd', label: 'LV diastolic diameter', unit: 'cm', from: 'lvidd' },
        { k: 'lvids', label: 'LV systolic diameter', unit: 'cm', from: 'lvids' },
        { k: 'apex', label: 'Apex', choice: Object.keys(APEX), def: 'normal' }
      ],
      run: v => {
        const d2 = (v.lvidd ** 2 - v.lvids ** 2) / v.lvidd ** 2,
          dl = APEX[v.apex] / 100,
          ef = (d2 + (1 - d2) * dl) * 100;
        return {
          out: [
            out(
              'LV EF (modified Quinones)',
              ef,
              '%',
              0,
              `%ΔD² = (${v.lvidd}² − ${v.lvids}²) ÷ ${v.lvidd}² = ${fmt(d2 * 100, 1)}%; apex ${v.apex}: ΔL ${APEX[v.apex]}%; EF = [${fmt(d2, 3)} + (1 − ${fmt(d2, 3)}) × ${dl}] × 100`
            )
          ],
          note: 'Quinones et al. Circulation 1981 (apical correction +15% normal, +5% hypokinetic, 0 akinetic, −5% dyskinetic, −10% aneurysmal). Not graded; ASE recommends the biplane method.'
        };
      }
    },
    {
      g: 'LV',
      id: 'ef_quin_simple',
      name: 'LV EF (simplified Quinones)',
      words: 'ejection fraction Quinones fractional shortening 1.7',
      inputs: [
        { k: 'lvidd', label: 'LV diastolic diameter', unit: 'cm', from: 'lvidd' },
        { k: 'lvids', label: 'LV systolic diameter', unit: 'cm', from: 'lvids' }
      ],
      run: v => {
        const fs = (v.lvidd - v.lvids) / v.lvidd;
        return {
          out: [
            out(
              'LV EF (simplified Quinones)',
              fs * 1.7 * 100,
              '%',
              0,
              `%ΔD = (${v.lvidd} − ${v.lvids}) ÷ ${v.lvidd} = ${fmt(fs * 100, 1)}%; EF = 1.7 × ${fmt(fs * 100, 1)}`
            )
          ],
          note: 'Quinones et al. Am Heart J 1978 (EF = 1.7 × %ΔD). Not graded.'
        };
      }
    },
    {
      g: 'LV',
      id: 'ef_dumesnil',
      name: 'LV EF (Dumesnil method)',
      words: 'ejection fraction Dumesnil forward Teichholz LVOT',
      inputs: [{ k: 'lvidd', label: 'LV diastolic diameter', unit: 'cm', from: 'lvidd' }, ...LVOT],
      run: v => {
        const edv = (7 / (2.4 + v.lvidd)) * v.lvidd ** 3,
          s = svLvot(v);
        return {
          out: [
            out(
              'LV EF (Dumesnil, forward)',
              (s.s / edv) * 100,
              '%',
              0,
              `Teichholz EDV = 7 ÷ (2.4 + ${v.lvidd}) × ${v.lvidd}³ = ${fmt(edv, 1)} mL; ${s.how}; EF = ${fmt(s.s, 1)} ÷ ${fmt(edv, 1)} × 100`
            )
          ],
          note: 'Dumesnil et al.: forward stroke volume ÷ Teichholz end-diastolic volume. Not graded.'
        };
      }
    },
    {
      g: 'LV',
      id: 'lv_dpdt',
      name: 'LV dP/dt',
      words: 'contractility MR 1 to 3 m/s time',
      inputs: [{ k: 'dt', label: 'Time for the MR jet to go from 1 to 3 m/s', unit: 'ms' }],
      run: v => ({
        out: [out('LV dP/dt', (32 / v.dt) * 1000, 'mmHg/s', 0, `(4 × 3² − 4 × 1²) = 32 mmHg ÷ ${v.dt} ms × 1000`)],
        note: 'Not graded.'
      })
    },
    {
      g: 'LV',
      id: 'lv_mpi',
      name: 'LV myocardial performance index',
      words: 'Tei index MPI LV IVCT IVRT ejection time',
      inputs: [
        { k: 'a', label: 'Mitral closure-to-opening time', unit: 'ms' },
        { k: 'et', label: 'LV ejection time', unit: 'ms' }
      ],
      run: v => ({ out: [out('LV MPI', (v.a - v.et) / v.et, '', 2, `(${v.a} − ${v.et}) ÷ ${v.et}`)], note: 'Not graded.' })
    },
    {
      g: 'LV',
      id: 'pcwp',
      name: 'PCWP by E/e′ (Nagueh)',
      words: 'filling pressure wedge pressure E/e prime Nagueh',
      inputs: [
        { k: 'e', label: 'Mitral E velocity', unit: 'cm/s', from: 'mv_e' },
        { k: 'ep', label: 'Average e′', unit: 'cm/s', from: '_eavg' }
      ],
      run: v => {
        const ee = v.e / v.ep;
        return {
          out: [out('PCWP (Nagueh)', 1.24 * ee + 1.9, 'mmHg', 0, `E/e′ = ${v.e} ÷ ${v.ep} = ${fmt(ee, 1)}; 1.24 × ${fmt(ee, 1)} + 1.9`)],
          note: 'Nagueh et al. JACC 1997. Not graded; diastolic function is graded with the ASE 2025 chart in Detailed analysis.'
        };
      }
    },
    {
      g: 'LV',
      id: 'diastolic',
      name: 'LV diastolic function (normal or reduced EF)',
      words: 'diastolic function filling pressures grade algorithm',
      inputs: [],
      link: 'LV',
      run: () => ({
        out: [],
        note: 'EchoGuide grades diastolic function with the ASE 2025 chart, using the measurements already read. See "Diastolic function (ASE 2025)" in Detailed analysis; edit a measurement there to regrade.'
      })
    },

    // ---------- RV and atria ----------
    {
      g: 'RV and atria',
      id: 'rv_fac',
      name: 'RV fractional area change (FAC)',
      words: 'RV FAC end-diastolic end-systolic area',
      inputs: [
        { k: 'eda', label: 'RV end-diastolic area', unit: 'cm²', from: 'rv_eda' },
        { k: 'esa', label: 'RV end-systolic area', unit: 'cm²', from: 'rv_esa' }
      ],
      run: v => ({ out: [out('RV FAC', ((v.eda - v.esa) / v.eda) * 100, '%', 0, `(${v.eda} − ${v.esa}) ÷ ${v.eda} × 100`, 'rv_fac')] })
    },
    {
      g: 'RV and atria',
      id: 'rimp_pw',
      name: 'RV MPI / RIMP (pulsed Doppler)',
      words: 'RIMP Tei index RV myocardial performance pulsed',
      inputs: [
        { k: 'tco', label: 'Tricuspid closure-to-opening time', unit: 'ms' },
        { k: 'et', label: 'RV ejection time', unit: 'ms' }
      ],
      run: v => ({
        out: [out('RIMP (pulsed Doppler)', (v.tco - v.et) / v.et, '', 2, `(${v.tco} − ${v.et}) ÷ ${v.et}`, 'rv_mpi_pw')],
        note: 'Both times from separate beats: use beats with similar R–R intervals.'
      })
    },
    {
      g: 'RV and atria',
      id: 'rimp_tdi',
      name: 'RV MPI / RIMP (tissue Doppler)',
      words: 'RIMP Tei index RV myocardial performance tissue Doppler',
      inputs: [
        { k: 'tco', label: 'Tricuspid annulus closure-to-opening time (a′ end to e′ start)', unit: 'ms' },
        { k: 'et', label: 'RV ejection time (s′)', unit: 'ms' }
      ],
      run: v => ({ out: [out('RIMP (tissue Doppler)', (v.tco - v.et) / v.et, '', 2, `(${v.tco} − ${v.et}) ÷ ${v.et}`, 'rv_mpi_tdi')] })
    },
    {
      g: 'RV and atria',
      id: 'rv_3def',
      name: '3D RVEF',
      words: 'RV ejection fraction 3D volumes',
      inputs: [
        { k: 'edv', label: '3D RV end-diastolic volume', unit: 'mL', from: 'rv_3d_edv' },
        { k: 'esv', label: '3D RV end-systolic volume', unit: 'mL', from: 'rv_3d_esv' }
      ],
      run: v => ({ out: [out('3D RVEF', ((v.edv - v.esv) / v.edv) * 100, '%', 0, `(${v.edv} − ${v.esv}) ÷ ${v.edv} × 100`, 'rv_3d_ef')] })
    },
    {
      g: 'RV and atria',
      id: 'rv_dpdt',
      name: 'RV dP/dt',
      words: 'RV contractility TR 1 to 2 m/s',
      inputs: [{ k: 'dt', label: 'Time for the TR jet to go from 1 to 2 m/s', unit: 'ms' }],
      run: v => ({
        out: [out('RV dP/dt', (12 / v.dt) * 1000, 'mmHg/s', 0, `(4 × 2² − 4 × 1²) = 12 mmHg ÷ ${v.dt} ms × 1000`)],
        note: 'Not graded.'
      })
    },
    {
      g: 'RV and atria',
      id: 'la_vol',
      name: 'LA volume and LAVI (biplane area-length)',
      words: 'left atrial volume index LAVI area length',
      inputs: [
        { k: 'a4', label: '4-chamber LA area', unit: 'cm²' },
        { k: 'a2', label: '2-chamber LA area', unit: 'cm²' },
        { k: 'l', label: 'LA length (the shorter of the two views)', unit: 'cm' },
        BSA
      ],
      run: v => {
        const vol = (0.85 * v.a4 * v.a2) / v.l;
        return {
          out: [
            out('LA volume (biplane area-length)', vol, 'mL', 1, `0.85 × ${v.a4} × ${v.a2} ÷ ${v.l}`, 'lav'),
            out('LAVI', vol / v.bsa, 'mL/m²', 1, `${fmt(vol, 1)} ÷ BSA ${v.bsa}`)
          ]
        };
      }
    },
    {
      g: 'RV and atria',
      id: 'ra_al',
      name: 'RA volume by area-length',
      words: 'right atrial volume index RAVI area length',
      inputs: [
        { k: 'a', label: '4-chamber RA area', unit: 'cm²', from: 'ra_area' },
        { k: 'l', label: 'RA length (long axis)', unit: 'cm' },
        BSA
      ],
      run: v => {
        const vol = (0.85 * v.a * v.a) / v.l;
        return {
          out: [
            out('RA volume (area-length)', vol, 'mL', 1, `0.85 × ${v.a}² ÷ ${v.l}`),
            out('RAVI (area-length)', vol / v.bsa, 'mL/m²', 1, `${fmt(vol, 1)} ÷ BSA ${v.bsa}`, 'ravi_al')
          ]
        };
      }
    },
    {
      g: 'RV and atria',
      id: 'ra_mod',
      name: 'RA volume index (single-plane method of disks)',
      words: 'right atrial volume index RAVI disks',
      inputs: [{ k: 'vol', label: 'RA volume (method of disks)', unit: 'mL', from: 'rav' }, BSA],
      run: v => ({ out: [out('RAVI (method of disks)', v.vol / v.bsa, 'mL/m²', 1, `${v.vol} ÷ BSA ${v.bsa}`, 'ravi_disks')] })
    },
    {
      g: 'RV and atria',
      id: 'ra_lin',
      name: 'RA linear dimensions',
      words: 'right atrium major minor dimension',
      inputs: [
        { k: 'maj', label: 'RA major dimension', unit: 'cm', from: 'ra_major' },
        { k: 'min', label: 'RA minor dimension', unit: 'cm', from: 'ra_minor' },
        { ...BSA, opt: true }
      ],
      run: v => {
        const o = [
          out('RA major dimension', v.maj, 'cm', 1, 'As entered', 'ra_major'),
          out('RA minor dimension', v.min, 'cm', 1, 'As entered', 'ra_minor')
        ];
        if (v.bsa)
          o.push(
            out('RA major dimension/BSA', v.maj / v.bsa, 'cm/m²', 2, `${v.maj} ÷ BSA ${v.bsa}`),
            out('RA minor dimension/BSA', v.min / v.bsa, 'cm/m²', 2, `${v.min} ÷ BSA ${v.bsa}`)
          );
        return { out: o };
      }
    }
  ];
  const byId = Object.fromEntries(CALCS.map(c => [c.id, c]));

  // run one calculator: vals = { k: number|string }; returns { ok, out, note, missing: [labels], error }
  function run(id, vals) {
    const c = byId[id];
    if (!c) return { ok: false, error: 'Unknown calculator.' };
    const v = {},
      missing = [];
    for (const i of c.inputs) {
      const x = vals[i.k];
      if (i.choice) {
        v[i.k] = i.choice.includes(x) ? x : i.def;
        continue;
      }
      if (x === '' || x == null || !isFinite(Number(x))) {
        if (i.def != null) v[i.k] = i.def;
        else if (!i.opt) missing.push(i.label);
        continue;
      }
      v[i.k] = Number(x);
      if (!i.opt && !(v[i.k] > 0) && c.id !== 'bernoulli') missing.push(i.label + ' (must be above zero)');
    }
    if (missing.length) return { ok: false, missing };
    const bad = c.check && c.check(v);
    if (bad) return { ok: false, error: bad };
    const res = c.run(v);
    for (const o of res.out) if (!isFinite(o.value)) return { ok: false, error: 'These values give an impossible result; check them.' };
    return Object.assign({ ok: true }, res);
  }

  const MAX_CHARS = 600; // the Ask box (read in the browser by interpret() below)
  // a simple local match for the menu search (no AI): every word of the query in the name or words
  function search(q) {
    const w = String(q || '')
      .toLowerCase()
      .split(/[^a-z0-9′']+/)
      .filter(x => x.length > 1);
    if (!w.length) return CALCS;
    return CALCS.filter(c => {
      const t = (c.name + ' ' + c.words + ' ' + c.g).toLowerCase();
      return w.every(x => t.includes(x));
    });
  }

  // Atul (Nov 26): the "Ask" box is read in the browser, with no AI. interpret(text) ranks the calculators by the words typed
  // and copies each typed number into the input it plainly belongs to (its name next to it, and a unit that fits).
  // A number is copied only when that's clear; anything else is left for the user to type. → { ranked: [{ id, score }], values, units }
  const DIM = {
    cm: 'len',
    mm: 'len',
    'm/s': 'vel',
    'cm/s': 'vel',
    mmhg: 'p',
    ms: 't',
    msec: 't',
    'cm²': 'a',
    cm2: 'a',
    'mm²': 'a',
    ml: 'v',
    '%': 'pct',
    bpm: 'hr',
    'm²': 'bsa',
    m2: 'bsa',
    'cm/m²': 'li',
    'cm²/m²': 'ai',
    'ml/m²': 'vi',
    'ml/m2': 'vi',
    'g/m²': 'mi',
    g: 'm',
    kg: 'kg',
    y: 'y',
    '°': 'deg',
    'l/min': 'flow',
    s: 't'
  };
  const dim = u =>
    DIM[
      String(u || '')
        .toLowerCase()
        .replace(/\s+/g, '')
        .replace(/sec$/, 's')
        .replace(/^mm\/?hg$/, 'mmhg')
        .replace(/2$/, '²')
    ] || (u ? 'x' : '');
  const STOP = new Set([
    'the',
    'and',
    'of',
    'by',
    'for',
    'with',
    'to',
    'in',
    'a',
    'an',
    'is',
    'what',
    'calculate',
    'calc',
    'please',
    'from',
    'using',
    'my',
    'me',
    'give',
    'get',
    'find',
    'work',
    'out',
    'index',
    'ratio'
  ]);
  const toks = t =>
    String(t || '')
      .toLowerCase()
      .replace(/[′’`]/g, "'")
      .split(/[^a-z0-9'\/]+/)
      .filter(w => w.length > 1 && !STOP.has(w));
  const UNITS_RE =
    'mm\\s*hg|mmhg|cm\\/s(?:ec)?|m\\/s(?:ec)?|ml\\/m2|ml\\/m²|cm2\\/m2|cm²\\/m²|cm\\/m2|cm\\/m²|ml|cm2|cm²|mm2|mm²|mm|cm|m2|m²|msec|ms|bpm|%|l\\/min|kg|g|°|degrees|s\\b';
  function mentions(text) {
    const re = new RegExp(`(-?\\d+(?:[.,]\\d+)?)\\s*(${UNITS_RE})?`, 'gi'),
      out = [];
    let m,
      prev = 0;
    const t = String(text || '');
    while ((m = re.exec(t))) {
      if (/[a-z]$/i.test(t.slice(0, m.index)) && !/\s$/.test(t.slice(0, m.index))) continue;
      out.push({
        n: Number(m[1].replace(',', '.')),
        unit: (m[2] || '')
          .toLowerCase()
          .replace(/\s+/g, '')
          .replace(/^degrees$/, '°'),
        words: toks(t.slice(prev, m.index)).slice(-4)
      });
      prev = m.index + m[0].length;
    }
    return out;
  }
  function interpret(text, id) {
    const w = toks(text.replace(/-?\d+(?:[.,]\d+)?/g, ' '));
    const ranked = CALCS.map(c => {
      const name = new Set(toks(c.name + ' ' + c.words + ' ' + c.inputs.map(i => i.label).join(' ')));
      let score = 0;
      for (const x of new Set(w))
        if (name.has(x)) score += x.length > 3 ? 2 : 1;
        else if ([...name].some(y => y.length > 4 && (y.startsWith(x) || x.startsWith(y)))) score += 1;
      if (new Set(toks(c.name)).size && toks(c.name).every(x => w.includes(x))) score += 3;
      return { id: c.id, score };
    })
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score);
    const values = {},
      units = {};
    if (ranked.length || byId[id]) {
      const c = byId[id] || byId[ranked[0].id],
        used = new Set();
      for (const mn of mentions(text)) {
        let best = null;
        for (const i of c.inputs) {
          if (i.k in values || i.choice) continue;
          const lw = new Set(
            toks(i.label + ' ' + (i.from && typeof i.from === 'string' && !i.from.startsWith('_') ? i.from.replace(/_/g, ' ') : ''))
          );
          const hit = mn.words.filter(x => lw.has(x)).length;
          const du = dim(mn.unit),
            di = dim(i.unit);
          if (du && di && du !== di) continue; // a unit that doesn't fit never goes in
          const sc = hit * 2 + (du && du === di ? 1 : 0);
          if (hit && (!best || sc > best.sc)) best = { k: i.k, sc };
        }
        if (best && !used.has(mn)) {
          values[best.k] = mn.n;
          if (mn.unit) units[best.k] = mn.unit;
          used.add(mn);
        }
      }
    }
    return { ranked: ranked.slice(0, 5), values, units };
  }

  const api = { CALCS, byId, run, MAX_CHARS, search, csa, interpret };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoOtherCalcs = api;
})(typeof window !== 'undefined' ? window : this);
