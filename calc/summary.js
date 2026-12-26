/* EchoGuide calculator: simplified analysis (Atul, Nov 18, 2026).
   Turns the graded results of EchoEngine.compute() into top-line rows. It never grades anything itself:
   every word comes from a grade the engine already gave (from the ASE tables), or says the row wasn't assessed.
   Sizes use volume/BSA first and fall back to a linear dimension (Atul's rule). */
(function (root) {
  'use strict';
  const ADV = { mild: 'Mildly', moderate: 'Moderately', severe: 'Severely' };
  const RANK = { normal: 0, borderline: 0.5, abnormal: 1, mild: 1, mod_low: 2, moderate: 2, mod_high: 3, severe: 3 };
  const CHECK = 'Not graded: check the measurement'; // as in calc/engine.js
  // the row that names a measurement when it is outside its believable range, and what it is called there
  const REFUSED_IN = {
    lv_size: { lvedv_i: 'LVEDV/BSA', lvidd_i: 'LVIDd/BSA', lvidd: 'LVIDd', lvedv: 'LVEDV' },
    lv_fn: { lvef: 'LVEF' },
    lv_wall: { ivsd: 'septum', lvpwd: 'posterior wall', lvmass_lin_i: 'LVMI', rwt: 'RWT' },
    lv_dd: {
      e_sept: 'septal e′',
      e_lat: 'lateral e′',
      e_avg: 'average e′',
      ee_sept: 'septal E/e′',
      ee_lat: 'lateral E/e′',
      ee_avg: 'average E/e′',
      mv_ea: 'E/A',
      lars: 'LA reservoir strain',
      pv_sd: 'pulmonary vein S/D'
    },
    rv_size: { rv_3d_edv_i: 'RV 3D EDV/BSA', rv_basal_i: 'RV basal index', rv_basal: 'RV basal diameter', rv_mid: 'RV mid diameter' },
    rv_fn: { tapse: 'TAPSE', rv_s: 'S′', rv_fac: 'FAC', rv_3d_ef: '3D RVEF', rv_fws: 'free-wall strain' },
    la_size: { lavi: 'LAVI' },
    ra_size: {
      ravi_disks: 'RAVI (disks)',
      ravi_al: 'RAVI (area-length)',
      ra_minor: 'RA minor dimension',
      ra_major: 'RA major dimension',
      ra_area: 'RA area'
    },
    aorta: { ao_sinus: 'root', ao_asc: 'ascending aorta' },
    flags: { rvsp: 'RVSP', trv: 'TR velocity', rap: 'RA pressure', ivc: 'IVC', pa: 'PA diameter', svi: 'stroke volume index' }
  };
  const SIG = g => g === 'moderate' || g === 'severe' || g === 'mod_low' || g === 'mod_high';

  function summarize(r, values) {
    const V = r.values || values || {}; // the engine's own copy, without the values it refused
    const grp = k => r.groups.find(g => g.key === k);
    // a value outside its believable range (status 'invalid') is passed over here; setAside() below names it (Atul, Dec 25; C46)
    const item = (k, id) => {
      const g = grp(k);
      return (g && g.items.find(i => i.id === id && i.status !== 'invalid')) || null;
    };
    const val = it => `${it.shown}${it.unit ? ' ' + it.unit : ''}`;
    const lc1 = t => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
    const graded = it => it && it.status === 'graded' && it.grades && it.grades.length;
    const used = new Set(); // ids shown in a row, so "other red flags" doesn't repeat them
    const rows = [];
    // Atul (Dec 25; EchoGuide's own rule, C46): a value outside its believable range is used for nothing. The row it belongs to names it:
    // with nothing else to go by the row reads "Not graded: check the measurement", else a note says that it is not used
    const setAside = (key, bad) => {
      if (!bad.length) return;
      const x = rows.find(y => y.key === key),
        said = bad.map(([b, name]) => `${name} ${val(b)} (believable range ${b.range})`).join(', ');
      if (x.tone === 'na' || x.word === CHECK) Object.assign(x, { tone: 'warn', word: CHECK, detail: said, check: said });
      else x.note = [x.note, `Not used, check the measurement: ${said}`].filter(Boolean).join('. ');
    };
    const row = (key, label, group, o) => rows.push(Object.assign({ key, label, group }, o));
    const na = (key, label, group, need) => row(key, label, group, { tone: 'na', word: 'Not assessed', detail: need });

    // a graded item in words, e.g. "Moderately dilated", with the measurement it rests on
    const word = (it, kind) => {
      const g = it.grades[0];
      if (g === 'normal') return it.hyper ? 'Hyperdynamic' : 'Normal';
      return ADV[g] ? `${ADV[g]} ${kind}` : it.message;
    };
    // Atul (Dec 13; EchoGuide's own rule): a value between two printed ranges is not rounded into one of them. The engine gives
    // it both grades (status 'boundary'); a row that rests on it reads "On the boundary – not graded" and names the two.
    const bnd = it => !!(it && it.status === 'boundary' && it.grades && it.grades.length === 2);
    const GW = { normal: 'normal', mild: 'mild', moderate: 'moderate', severe: 'severe' };
    const GO = ['normal', 'mild', 'moderate', 'severe'];
    const bsaid = gs =>
      `on the boundary of ${gs
        .slice()
        .sort((x, y) => GO.indexOf(x) - GO.indexOf(y))
        .map(g => GW[g] || g)
        .join(' and ')}`;
    const BWORD = 'On the boundary – not graded';
    // Atul (Nov 27; EchoGuide's own rule): an LV measurement below the ASE table's normal range is graded normal
    const SMALL = 'normal: below the ASE range, EchoGuide treats a small LV as normal';
    // a measurement's result in a few words, for the small text
    const gw = (it, kind) =>
      graded(it)
        ? word(it, kind).toLowerCase()
        : bnd(it)
          ? bsaid(it.grades)
          : lc1(it.message || it.warnText || 'not graded').replace(/\.$/, '');
    // the first candidate that has a value; ungraded ones (needs sex, gap, boundary…) are shown as they are
    const pick = cands => cands.map(([k, id, name]) => ({ it: item(k, id), k, name })).find(p => p.it) || null;
    const sizeRow = (key, label, cands, kind, need) => {
      const p = pick(cands);
      if (!p) return na(key, label, cands[0][0], need);
      used.add(p.it.id);
      if (bnd(p.it))
        return row(key, label, p.k, {
          tone: p.it.grades.includes('normal') ? 'warn' : 'flag',
          word: BWORD,
          between: p.it.grades,
          detail: `${p.name} ${val(p.it)} (${bsaid(p.it.grades)})`
        });
      // Atul (Nov 19): with contrast, LVEDV/BSA reads "Normal LV size" or "Dilated LV" against the contrast cut-off, with no grade
      if (graded(p.it) && p.it.contrast)
        return row(key, label, p.k, {
          tone: p.it.grades[0] === 'normal' ? 'normal' : 'flag',
          word: p.it.message,
          detail: `${p.name} ${val(p.it)} with contrast (cut-off ${p.it.normal.replace(/^Contrast cut-off (\d+ mL\/m²) \((men|women)\).*$/, '$1 for $2')})`
        });
      if (graded(p.it))
        return row(key, label, p.k, {
          tone: p.it.grades[0],
          word: word(p.it, kind),
          detail: `${p.name} ${val(p.it)}${p.it.hyper ? ' (above the normal range; EchoGuide’s own word, counted as normal function)' : p.it.small ? ` (${SMALL})` : p.it.grades[0] !== 'normal' ? ` (${p.it.message.toLowerCase()})` : ''}`,
          src: { id: p.it.id, value: p.it.value, unit: p.it.unit, normal: p.it.normal || '', uln: p.it.uln } // the measurement that decides the row (Dec 12: borderline band)
        });
      // Atul (Nov 26): LVEDV/BSA below the reference range with a normal LV diastolic diameter → normal LV size; the low index is a flag only
      if (key === 'lv_size' && p.it.id === 'lvedv_i' && p.it.status === 'below') {
        const d = item('lv', 'lvidd');
        if (graded(d) && d.grades.length === 1 && d.grades[0] === 'normal') {
          used.add('lvidd');
          return row(key, label, p.k, {
            tone: 'normal',
            word: 'Normal',
            lowFlag: true,
            detail: `LV diastolic diameter ${val(d)} normal; LVEDV/BSA ${val(p.it)} below the reference range (flag only)`
          });
        }
      }
      row(key, label, p.k, {
        tone: 'warn',
        word: 'Not graded',
        detail: `${p.name} ${val(p.it)}: ${p.it.message || p.it.warnText || 'not graded'}`
      });
    };

    // two measurements of one chamber that don't give the same grade (the row was written above from the first of them)
    const CH = r.chambers || {};
    const BCANDS = [
      ['rv_size', 'rv_3d_edv_i'],
      ['rv_size', 'rv_basal_i'],
      ['rv_size', 'rv_basal']
    ];
    // Atul (Dec 25; EchoGuide's own rule, C48): the grades that the measurements give by themselves where they give no single grade.
    // Echo Stoplight agrees with one of these only; the row on screen stays without a grade
    const gradesOf = its =>
      [...new Set(its.filter(it => graded(it) || bnd(it)).flatMap(it => it.grades))].sort((a, b) => RANK[a] - RANK[b]);
    const CGRP = { lv_size: 'lv', rv_size: 'rv_size', ra_size: 'ra' };
    const differ = (key, c, dilated, cands, all, also) => {
      const x = rows.find(y => y.key === key);
      if (!x || !c) return;
      const by = c.ids.map(id => item(CGRP[key], id)).filter(Boolean);
      // with contrast the volume is dilated or not, with no grade; a diameter measured as well has one
      if (c.contrast && c.kind === 'abn')
        Object.assign(x, { grades: gradesOf(by.filter(it => !it.contrast)).filter(g => g !== 'normal'), open: true });
      if (!c.both || (c.contrast && c.kind === 'abn')) return;
      const anyB = c.ids.some(id => cands.concat(BCANDS).some(([k, i]) => i === id && bnd(item(k, id))));
      if (c.kind === 'grade' && !anyB) return;
      if (c.kind === 'ungraded' && !c.between) return;
      const said =
        all ||
        cands
          .filter(([k, id]) => c.ids.includes(id) || ((also || []).includes(id) && (graded(item(k, id)) || bnd(item(k, id)))))
          .map(([k, id, n]) => {
            const it = item(k, id);
            return `${n} ${val(it)} (${it.contrast ? lc1(it.message) : gw(it, 'dilated')})`;
          })
          .join(' · ');
      delete x.between;
      Object.assign(
        x,
        c.kind === 'grade' // one of the two is on a boundary and agrees with the other's grade
          ? { tone: c.grade, word: c.grade === 'normal' ? 'Normal' : `${ADV[c.grade]} dilated`, detail: said }
          : c.kind === 'ungraded'
            ? { tone: 'warn', word: BWORD, between: c.between, detail: said }
            : c.kind === 'abn'
              ? { tone: 'flag', word: `${dilated} – not graded`, detail: said, grades: gradesOf(by) }
              : { tone: 'warn', word: 'Not graded – measurements disagree', detail: said }
      );
      delete x.src;
      // no single grade: the short value on the Findings row names every measurement with its own grade, not only the first
      if (c.kind !== 'grade') x.main = said.replace(/ · /g, ', ');
    };

    // ---- left ventricle ----
    sizeRow(
      'lv_size',
      'LV size',
      [
        ['lv', 'lvedv_i', 'LVEDV/BSA'],
        ['lv', 'lvidd_i', 'LVIDd/BSA'], // Atul (Dec 13): the LVIDd index when there is one, like the RV basal index
        ['lv', 'lvidd', 'LVIDd'],
        ['lv', 'lvedv', 'LVEDV (not indexed)'] // Atul (Dec 13): last resort, when there is no index and no LVIDd
      ],
      'dilated',
      'Needs LVEDV or LVIDd'
    );
    // Atul (Dec 3): the LV size row shows the LV volume index and the LV diastolic diameter, each with its own grade in brackets.
    // Dec 13: the diameter's BSA index is the one compared; the plain diameter is shown beside it (as the RV row does).
    {
      const x = rows.find(y => y.key === 'lv_size'),
        ei = item('lv', 'lvedv_i'),
        di = item('lv', 'lvidd_i'),
        d = item('lv', 'lvidd');
      const other = [
        ['lvidd_i', 'LVIDd/BSA'],
        ['lvidd', 'LVIDd']
      ].concat(ei ? [] : [['lvedv', 'LVEDV']]);
      if (x && x.tone !== 'na') {
        for (const [id, n] of other) {
          const it = item('lv', id);
          if (!it || used.has(id)) continue;
          used.add(id);
          // Dec 16: one below the ASE range says it is EchoGuide's convention that calls it normal
          x.detail += ` · ${n} ${val(it)} (${it.small ? SMALL : gw(it, 'dilated')})`;
        }
        const none = (...ids) => !(r.refused || []).some(y => ids.includes(y.id)); // a refused one is named in the row's note instead
        if (!di && !d && none('lvidd', 'lvidd_i')) x.detail += ' · LVIDd not available';
        if (!ei && none('lvedv_i')) x.detail += ' · LVEDV/BSA not available';
      }
    }
    // Atul (Dec 13; EchoGuide's own rule): LVEDV/BSA and LVIDd both graded and not the same grade → no single grade:
    // both dilated → "Dilated LV – not graded"; one normal, one dilated → "Not graded – measurements disagree". The engine
    // decides (r.chambers), so the valve flowcharts' LV size criteria use the same answer.
    differ(
      'lv_size',
      CH.lv_size,
      'Dilated LV',
      [
        ['lv', 'lvedv_i', 'LVEDV/BSA'],
        ['lv', 'lvidd_i', 'LVIDd/BSA'],
        ['lv', 'lvidd', 'LVIDd']
      ],
      null,
      ['lvidd']
    );
    sizeRow('lv_fn', 'LV systolic function', [['lv', 'lvef', 'LVEF']], 'reduced', 'Needs LVEF, or LV volumes');
    {
      const walls = [
        ['lv', 'ivsd', 'septum'],
        ['lv', 'lvpwd', 'posterior']
      ]
        .map(([k, id, n]) => ({ it: item(k, id), n }))
        .filter(x => x.it);
      if (!walls.length) na('lv_wall', 'LV wall thickness', 'lv', 'Needs septal or posterior wall thickness');
      else {
        walls.forEach(x => used.add(x.it.id));
        const g = walls.filter(x => graded(x.it));
        const bw = walls.filter(x => bnd(x.it)); // Dec 13: a wall between two printed ranges
        const worst = g.sort((a, b) => RANK[b.it.grades[0]] - RANK[a.it.grades[0]])[0];
        const geo = item('lvgeo', 'geometry');
        if (geo) used.add('geometry');
        // Atul (Nov 19): report the engine's LV geometry. Concentric LV remodelling and eccentric LV hypertrophy are statements
        // without a grade; concentric LV hypertrophy keeps the wall grade when a wall is thickened.
        const gm = geo && graded(geo) ? geo.message : '',
          rwt = item('lvgeo', 'rwt'),
          mi = item('lv', 'lvmass_lin_i');
        const walls_ = walls.map(x => `${x.n} ${val(x.it)}${bnd(x.it) ? ` (${bsaid(x.it.grades)})` : ''}`).join(', ');
        // Atul (Dec 10): the small text names the LV mass index and the RWT with what each is, in place of "normal geometry"
        // ("LVMI 80 g/m² (normal) · RWT 0.38 (normal)"); the grades are the engine's (LV mass index table, RWT >0.42)
        const mirwt = [
          mi &&
            `LVMI ${val(mi)} (${graded(mi) ? word(mi, 'increased').toLowerCase() : bnd(mi) ? bsaid(mi.grades) : lc1(mi.message || mi.warnText || 'not graded').replace(/ ?[(;.].*$/, '')})`,
          rwt && `RWT ${rwt.shown} (${graded(rwt) ? (rwt.grades[0] === 'normal' ? 'normal' : 'increased') : 'not graded'})`
        ]
          .filter(Boolean)
          .map(t => ' · ' + t)
          .join('');
        const wg = worst ? worst.it.grades[0] : 'normal';
        if (gm === 'Concentric remodelling')
          row('lv_wall', 'LV wall thickness', 'lv', { tone: 'flag', word: 'Concentric LV remodelling', detail: walls_ + mirwt });
        else if (gm === 'Eccentric hypertrophy')
          row('lv_wall', 'LV wall thickness', 'lv', {
            tone: 'flag',
            word: 'Eccentric LV hypertrophy',
            detail: walls_ + mirwt,
            grades: gradesOf([mi].filter(Boolean))
          });
        // Atul (Nov 19): concentric LVH is graded by the LV mass index (linear method) in the chamber quantification table
        else if (gm === 'Concentric hypertrophy') {
          const mg = mi && graded(mi) ? mi.grades[0] : null;
          row('lv_wall', 'LV wall thickness', 'lv', {
            tone: mg || 'flag',
            word: mg ? `${mg[0].toUpperCase() + mg.slice(1)} concentric LV hypertrophy` : 'Concentric LV hypertrophy',
            detail: walls_ + mirwt,
            ...(mg ? {} : { grades: gradesOf([mi].filter(Boolean)) })
          });
        }
        // Atul (Nov 19): walls in the abnormal range but normal mass index and RWT → not "increased thickness"; a statement without a grade
        else if (gm === 'Normal geometry' && wg !== 'normal')
          row('lv_wall', 'LV wall thickness', 'lv', {
            tone: 'flag',
            word: 'Increased linear wall dimensions, normal LV mass index and RWT',
            detail: walls_ + ' (above the normal wall range)' + mirwt
          });
        // a wall on a boundary, and no other wall graded beyond what it could be: the row is on the boundary too
        else if (bw.length && (!worst || bw.some(x => RANK[x.it.grades[1]] > RANK[wg]))) {
          const top = bw.slice().sort((a, b) => RANK[b.it.grades[1]] - RANK[a.it.grades[1]])[0].it.grades;
          row('lv_wall', 'LV wall thickness', 'lv', {
            tone: top.includes('normal') ? 'warn' : 'flag',
            word: BWORD,
            between: top,
            detail: walls_ + mirwt
          });
        } else if (worst)
          row('lv_wall', 'LV wall thickness', 'lv', {
            tone: worst.it.grades[0],
            word: word(worst.it, 'increased'),
            detail: walls_ + mirwt
          });
        else row('lv_wall', 'LV wall thickness', 'lv', { tone: 'warn', word: 'Not graded', detail: walls_ + mirwt });
      }
    }
    {
      const d = item('dia', 'dd_grade');
      // Atul (Dec 10): with normal diastolic function the small text gives the septal (medial) and lateral e′ for reference
      const eRef = d =>
        d.grades[0] !== 'normal'
          ? ''
          : [
              ['e_sept', 'Septal e′'],
              ['e_lat', 'lateral e′']
            ]
              .map(([id, n]) => [item('dia', id), n])
              .filter(([it]) => it)
              .map(([it, n], k) => `${k ? n : n.charAt(0).toUpperCase() + n.slice(1)} ${val(it)}`)
              .join(', ') || (item('dia', 'e_avg') ? `Average e′ ${val(item('dia', 'e_avg'))}` : '');
      if (!d) na('lv_dd', 'LV diastolic function', 'dia', 'Needs e′, E/e′ or TR velocity, plus E/A and LAVI');
      else
        row(
          'lv_dd',
          'LV diastolic function',
          'dia',
          graded(d) ? { tone: d.grades[0], word: d.message, detail: eRef(d) } : { tone: 'warn', word: d.warnText || d.shown, detail: '' }
        );
    }

    // ---- right ventricle ----
    // Atul (Nov 19): RV size ranked 1) 3D RV EDV/BSA, 2) RV basal diameter index, 3) RV basal diameter (then mid diameter as a last resort).
    // The small text grades each of these that was measured.
    {
      const C = [
        ['rv_3d_edv_i', 'RV 3D EDV/BSA'],
        ['rv_basal_i', 'RV basal index'],
        ['rv_basal', 'RV basal diameter'],
        ['rv_mid', 'RV mid diameter']
      ]
        .map(([id, n]) => ({ it: item('rv_size', id), n }))
        .filter(x => x.it);
      const lead = C.find(x => graded(x.it) || bnd(x.it)),
        g = x => (graded(x.it) || bnd(x.it) ? gw(x.it, 'dilated') : 'not graded');
      const shown = C.filter(x => x.it.id !== 'rv_mid' || (lead && lead.it.id === 'rv_mid'));
      C.forEach(x => used.add(x.it.id));
      if (!C.length) na('rv_size', 'RV size', 'rv_size', 'Needs RV basal diameter (with height and weight for the index), or 3D RV volume');
      else if (!lead)
        row('rv_size', 'RV size', 'rv_size', {
          tone: 'warn',
          word: 'Not graded',
          detail: shown.map(x => `${x.n} ${val(x.it)} (${g(x)})`).join(' · ')
        });
      else if (bnd(lead.it))
        row('rv_size', 'RV size', 'rv_size', {
          tone: lead.it.grades.includes('normal') ? 'warn' : 'flag',
          word: BWORD,
          between: lead.it.grades,
          detail: shown.map(x => `${x.n} ${val(x.it)} (${g(x)})`).join(' · ')
        });
      else
        row('rv_size', 'RV size', 'rv_size', {
          tone: lead.it.grades[0],
          word: word(lead.it, 'dilated'),
          detail: shown.map(x => `${x.n} ${val(x.it)} (${g(x)})`).join(' · ')
        });
      // Atul (Dec 13): 3D RV EDV/BSA and the RV basal diameter (its index when there is one) follow the same rule as the LV
      differ('rv_size', CH.rv_size, 'Dilated RV', [], shown.map(x => `${x.n} ${val(x.it)} (${g(x)})`).join(' · '));
    }
    {
      // Atul (Dec 3; EchoGuide's own rule): TAPSE, S′ and FAC decide this row (one of them is enough; FAC added by Atul the same day). They agree (or only one was measured) → that grade;
      // both abnormal with different grades → "Reduced RV function – not graded"; one normal, one abnormal → "Not graded – measurements disagree".
      // A value printed in two columns (TAPSE 1.3, S′ 7.2) agrees with either of its grades; alone it is reduced, not graded.
      // 3D RVEF and free-wall strain never decide it. One that is worse than the row's grade is named in a yellow note, as is an abnormal
      // one when nothing else was measured (Atul, Dec 25: "No, but name them when they are worse"); the others stay in the small text.
      const get = L => L.map(([id, n]) => ({ it: item('rv_function', id), n })).filter(x => x.it);
      const P = get([
          ['tapse', 'TAPSE'],
          ['rv_s', 'S′'],
          ['rv_fac', 'FAC']
        ]),
        O = get([
          ['rv_3d_ef', '3D RVEF'],
          ['rv_fws', 'free-wall strain']
        ]);
      P.concat(O).forEach(x => used.add(x.it.id));
      const gs = x => ((x.it.status === 'graded' || x.it.status === 'boundary') && x.it.grades && x.it.grades.length ? x.it.grades : null);
      const said = x => `${x.n} ${val(x.it)}${gs(x) ? ` (${gs(x).join(' or ')})` : ''}`;
      const list = xs => xs.map(said).join(', ');
      const G = P.filter(gs),
        rk = x => gs(x).map(g => RANK[g]),
        top = Math.max(0, ...G.flatMap(rk)),
        worse = O.filter(x => gs(x) && Math.min(...rk(x)) > top),
        rest = O.filter(x => !worse.includes(x)),
        also = rest.length ? ` · Also measured, not used for this row: ${list(rest)}` : '',
        note = worse.length
          ? {
              worse: worse.map(said),
              note: G.length
                ? `Worse: ${list(worse)}. Named, but not used for this grade (EchoGuide’s own rule)`
                : `Abnormal: ${list(worse)}. It does not grade RV function by itself (EchoGuide’s own rule)`
            }
          : {},
        // Dec 16 (Atul: "RV s′ should be in findings with TAPSE"): the measurements that decide the row, as printed, for the
        // Findings row's short value (it showed only the first one); display only, nothing graded here
        // (with each one's grade where they give no single grade: Atul, Dec 25, "naming the abnormal value")
        main = one =>
          (one ? P.map(x => `${x.n} ${val(x.it)}`).join(', ') : list(P)) +
          (worse.length ? `; ${G.length ? 'worse' : 'abnormal'}: ${list(worse)}` : ''),
        R = (tone, word, detail) =>
          row('rv_fn', 'RV systolic function', 'rv_function', {
            tone,
            word,
            detail: detail + also,
            main: main(!/not graded|disagree/.test(word)),
            ...(tone === 'flag' ? { grades: gradesOf(G.map(x => x.it)) } : {}),
            ...note
          });
      const OWN = ' (EchoGuide’s own rule)';
      if (!P.length)
        row('rv_fn', 'RV systolic function', 'rv_function', {
          tone: 'na',
          word: 'Not assessed',
          detail: 'Needs TAPSE, S′ or FAC' + also,
          ...(worse.length ? { main: `Abnormal: ${list(worse)}` } : {}),
          ...note
        });
      else if (!G.length) R('warn', 'Not graded', list(P));
      else {
        const common = G.map(gs).reduce((a, b) => a.filter(g => b.includes(g)));
        const anyNormal = G.some(x => gs(x).includes('normal')),
          allNormalG = G.every(x => gs(x).length === 1 && gs(x)[0] === 'normal');
        if (common.length === 1) R(common[0], common[0] === 'normal' ? 'Normal' : `${ADV[common[0]]} reduced`, list(G));
        else if (common.length > 1) R('flag', 'Reduced RV function – not graded', `${list(G)}: on the line between two grades` + OWN);
        else if (anyNormal && !allNormalG)
          R(
            'warn',
            'Not graded – measurements disagree',
            `Normal: ${list(G.filter(x => gs(x).includes('normal')))}; reduced: ${list(G.filter(x => !gs(x).includes('normal')))}` + OWN
          );
        else R('flag', 'Reduced RV function – not graded', `${list(G)}: all reduced, different grades` + OWN);
      }
    }

    // ---- atria ----
    sizeRow(
      'la_size',
      'LA size',
      [['la', 'lavi', 'LAVI']],
      'enlarged',
      typeof V.lav === 'number' ? 'LA volume entered; add height and weight to index it' : 'Needs LA volume with height and weight, or LAVI'
    );
    sizeRow(
      'ra_size',
      'RA size',
      [
        ['ra', 'ravi_disks', 'RAVI (disks)'],
        ['ra', 'ravi_al', 'RAVI (area-length)'],
        ['ra', 'ra_minor', 'RA minor dimension'],
        ['ra', 'ra_major', 'RA major dimension'],
        ['ra', 'ra_area', 'RA area']
      ],
      'enlarged',
      typeof V.rav === 'number'
        ? 'RA volume entered; add height and weight to index it'
        : 'Needs RA volume with height and weight, or an RA dimension'
    );

    // Atul (Dec 25; EchoGuide's own rule): every RA measurement counts and they must all give the same grade, as for the LV and the RV
    // (r.chambers). This replaces the volume index deciding alone (Dec 13). More than one: each is listed with its own grade.
    {
      const all = [
        ['ravi_disks', 'RAVI (disks)'],
        ['ravi_al', 'RAVI (area-length)'],
        ['ra_minor', 'RA minor dimension'],
        ['ra_major', 'RA major dimension'],
        ['ra_area', 'RA area']
      ]
        .map(([id, n]) => ({ it: item('ra', id), n }))
        .filter(x => x.it);
      all.forEach(x => used.add(x.it.id));
      const said = all.map(({ it, n }) => `${n} ${val(it)} (${graded(it) || bnd(it) ? gw(it, 'enlarged') : 'not graded'})`).join(' · ');
      if (all.length > 1) rows.find(y => y.key === 'ra_size').detail = said;
      differ('ra_size', CH.ra_size, 'Enlarged RA', [], said);
    }

    // ---- valves: moderate or more ----
    {
      // Atul (Dec 25): a replaced or repaired valve is not graded for now (calc/valves.js): the row names it, once per valve
      const verdictOf = g => g.items.find(i => i.id.endsWith(':verdict')),
        all = r.groups.filter(g => /^v_/.test(g.key)),
        vg = all.filter(g => !(verdictOf(g) || {}).aside),
        treated = all.filter(g => !vg.includes(g)),
        NAMES = {
          as: 'aortic',
          ar: 'aortic',
          pav: 'aortic',
          par: 'aortic',
          ms: 'mitral',
          mr: 'mitral',
          pmv: 'mitral',
          pmr: 'mitral',
          ts: 'tricuspid',
          tr: 'tricuspid',
          ptv: 'tricuspid',
          pr: 'pulmonic'
        };
      const asideTxt = [
        ...new Set(
          treated.map(g => {
            const id = g.key.slice(2),
              name = NAMES[id] || (g.items.some(i => /:pmv_/.test(i.id)) ? 'mitral' : 'aortic'); // patient–prosthesis mismatch
            used.add(verdictOf(g).id);
            return `${verdictOf(g).aside} ${name} valve`;
          })
        )
      ].join(', ');
      const sig = [],
        review = [],
        lower = [],
        open = [],
        REGURG = ['ar', 'mr', 'tr', 'pr', 'par', 'pmr'],
        descd = [],
        basis = [],
        quiet = [],
        checks = []; // only values outside their believable range (Atul, Dec 25; C46)
      // Dec 2 (calculator review): "None moderate or more" is said only when every valve entered was actually graded below
      // moderate. A valve the calculator could not grade (one parameter only, flowchart incomplete, values between printed
      // ranges) is listed as not graded, with any of its parameters that sit in a moderate or severe column; before this,
      // an AV peak velocity of 4.5 m/s on its own read "None moderate or more".
      const values = g =>
        g.items
          .filter(i => i.showVal && graded(i))
          .map(i => `${/^AVA/.test(i.label) ? i.label : lc1(i.label)} ${val(i)}: ${i.message.toLowerCase()}`);
      const params = g =>
        g.items.filter(i => i.showVal && graded(i) && SIG(i.grades[0])).map(i => `${lc1(i.label)} ${val(i)}: ${i.message.toLowerCase()}`);
      for (const g of vg) {
        const v = g.items.find(i => i.id.endsWith(':verdict'));
        if (!v) {
          // no overall verdict (patient–prosthesis mismatch): its graded rows speak for themselves
          const rs = g.items.filter(i => graded(i)),
            top = rs.slice().sort((a, b) => RANK[b.grades[0]] - RANK[a.grades[0]])[0];
          if (top && SIG(top.grades[0])) {
            rs.forEach(i => used.add(i.id));
            sig.push({ g, v: top, t: top.grades[0], txt: `${top.message} (${lc1(top.label)} ${val(top)})` });
          } else if (rs.length) lower.push(g);
          else open.push({ g, p: [] });
          continue;
        }
        used.add(v.id);
        const msg = v.message || v.warnText || v.shown || '';
        if (v.check) {
          checks.push(g);
          continue;
        }
        // Atul (Dec 13): regurgitation is described, never graded: "2 findings in the severe range", no overall grade
        if (v.described) {
          const what = msg.replace(/^Not graded – /, '');
          if (v.count && (v.mixed || v.dir !== 'mild')) descd.push({ g, txt: `${g.title}: ${what} (not graded)` });
          else quiet.push(`${g.title}: ${what}`);
          continue;
        }
        // Atul (Dec 21): an aortic velocity between two printed columns, "Mild to moderate AS (on the boundary)": listed when one
        // of the two grades is moderate or more, with no single grade
        if (v.between) {
          if (SIG(v.between[1])) descd.push({ g, txt: msg });
          else lower.push(g);
          continue;
        }
        // Atul (Dec 25): "Consider mitral stenosis" is a flag from the mean gradient, without a grade
        if (v.flagged) {
          descd.push({ g, txt: `${msg} (${v.flagged.why}; not graded)` });
          continue;
        }
        // … and the value behind "Consider severe …" is named, with those that don't fit it
        if (v.basis)
          basis.push(
            `${g.title}: ${v.basis}${v.against ? `; ${v.against.join(', ')} ${v.against.length > 1 ? 'do' : 'does'} not fit` : ''}`
          );
        if (graded(v) && SIG(v.grades[0])) sig.push({ g, v, t: v.grades[0], txt: msg });
        else if (
          (v.lean && /^Consider (moderate|severe|significant)/i.test(msg)) ||
          (v.lean && /^Consider (classical|paradoxical) low-flow, low-gradient severe AS/.test(msg))
        )
          sig.push({ g, v, t: /severe|significant/i.test(msg) ? 'severe' : 'moderate', txt: msg });
        else if (/disagree|no majority|clinical judgement/i.test(msg + ' ' + (v.how || '')))
          review.push({ g, txt: msg, p: v.named || values(g) });
        else if (graded(v) || v.lean)
          lower.push(g); // graded below moderate, "No significant …"
        else open.push({ g, p: params(g) }); // not enough information, flowchart incomplete or not covered
      }
      const short = g => g.title,
        openTxt = x => short(x.g) + (x.p.length ? ` (${x.p.join('; ')})` : '');
      const detail = [
        ...basis,
        review.length ? `Not graded (findings disagree): ${review.map(openTxt).join(', ')}` : '',
        open.length ? `Not graded (not enough information): ${open.map(openTxt).join(', ')}` : '',
        checks.length ? `Not graded (check the measurement): ${checks.map(short).join(', ')}` : '',
        lower.length ? `Less than moderate: ${lower.map(short).join(', ')}` : '',
        quiet.length ? `Regurgitation is not graded: ${quiet.join(', ')}` : '',
        asideTxt ? `Not graded: ${asideTxt}` : ''
      ]
        .filter(Boolean)
        .join(' · ');
      if (!all.length) na('valves', 'Valve disease (moderate or more)', null, 'No valve measurements entered');
      else if (!vg.length)
        row('valves', 'Valve disease (moderate or more)', treated[0].key, {
          tone: 'warn',
          word: `Not graded: ${asideTxt}`,
          detail: 'A replaced or repaired valve is not graded for now (EchoGuide’s own rule)'
        });
      else if (sig.length || descd.length || review.length || open.length || checks.length) {
        const worst = sig.length ? sig.sort((a, b) => RANK[b.t] - RANK[a.t])[0].t : descd.length ? 'flag' : 'warn';
        row('valves', 'Valve disease (moderate or more)', (sig[0] || descd[0] || review[0] || open[0] || { g: checks[0] }).g.key, {
          tone: worst,
          word:
            sig.length || descd.length
              ? sig
                  .concat(descd)
                  .map(x => x.txt)
                  .join(' · ')
              : review.length
                ? 'Not graded: findings disagree'
                : open.length
                  ? 'Not graded: not enough information'
                  : CHECK,
          detail
        });
      } else if (vg.every(g => REGURG.includes(g.key.slice(2)))) {
        // only regurgitation entered, nothing in a moderate or severe range: there is no grade to report (Atul, Dec 13)
        row('valves', 'Valve disease (moderate or more)', vg[0].key, {
          tone: 'warn',
          word: 'Regurgitation is not graded',
          detail: quiet.concat(asideTxt ? `Not graded: ${asideTxt}` : []).join(' · ')
        });
      } else {
        // Atul (Dec 3): the green row names the lesions actually assessed ("No moderate or more aortic stenosis"), because only
        // valves with measurements are graded; regurgitation is graded only when its own measurements (vena contracta, EROA,
        // regurgitant volume…) are entered, which most reports don't include.
        const NAT = {
          as: ['aortic', 'stenosis'],
          ms: ['mitral', 'stenosis'],
          ts: ['tricuspid', 'stenosis'],
          ar: ['aortic', 'regurgitation'],
          mr: ['mitral', 'regurgitation'],
          tr: ['tricuspid', 'regurgitation'],
          pr: ['pulmonic', 'regurgitation']
        };
        const PROS = {
          pav: 'prosthetic aortic valve stenosis',
          pmv: 'prosthetic mitral valve stenosis',
          ptv: 'prosthetic tricuspid valve stenosis',
          par: 'prosthetic aortic regurgitation',
          pmr: 'prosthetic mitral regurgitation',
          ppm: 'patient–prosthesis mismatch'
        };
        const ids = vg.map(g => g.key.slice(2)).filter(i => !REGURG.includes(i)),
          or = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`);
        const nat = ids.filter(i => NAT[i]),
          kinds = [...new Set(nat.map(i => NAT[i][1]))];
        const parts = (kinds.length === 1 ? [`${or(nat.map(i => NAT[i][0]))} ${kinds[0]}`] : nat.map(i => NAT[i].join(' '))).concat(
          ids.filter(i => !NAT[i]).map(i => PROS[i] || vg.find(g => g.key === 'v_' + i).title.toLowerCase())
        );
        // Atul (Dec 3): the small text names the valves assessed, not each valve's verdict wording
        const SITE = {
          as: 'aortic',
          ar: 'aortic',
          ms: 'mitral',
          mr: 'mitral',
          ts: 'tricuspid',
          tr: 'tricuspid',
          pr: 'pulmonic',
          pav: 'prosthetic aortic',
          par: 'prosthetic aortic',
          pmv: 'prosthetic mitral',
          pmr: 'prosthetic mitral',
          ptv: 'prosthetic tricuspid'
        };
        const sites = [...new Set(ids.map(i => SITE[i]).filter(Boolean))];
        row('valves', 'Valve disease (moderate or more)', vg[0].key, {
          tone: 'normal',
          word: `No moderate or more ${or(parts)}`,
          detail:
            (sites.length
              ? `Valves assessed: ${sites.join(', ')}`
              : `Assessed: ${vg
                  .filter(g => !REGURG.includes(g.key.slice(2)))
                  .map(short)
                  .join(', ')}`) +
            (quiet.length
              ? ` · Regurgitation is not graded: ${quiet.join(', ')}`
              : ' · Regurgitation not assessed (no regurgitation measurements entered)') +
            (asideTxt ? ` · Not graded: ${asideTxt}` : '')
        });
      }
      const bad = vg.flatMap(g => g.items.filter(i => i.status === 'invalid'));
      setAside(
        'valves',
        bad.map(i => [i, i.label])
      );
    }

    // ---- aorta (Atul, Nov 19): root and proximal ascending aorta, each graded by the engine against the Table 14 ULN; the worse one leads ----
    {
      const P = [
        ['ao_sinus', 'Root'],
        ['ao_asc', 'Ascending']
      ]
        .map(([id, n]) => ({ it: item('aorta', id), n }))
        .filter(x => x.it);
      const ahi = item('aorta', 'ao_asc_ahi'),
        rahi = item('aorta', 'ao_sinus_ahi');
      [ahi, rahi].forEach(x => x && used.add(x.id));
      P.forEach(x => used.add(x.it.id));
      const g = P.filter(x => graded(x.it)),
        ug = P.filter(x => !graded(x.it));
      const part = x =>
        `${x.n} ${val(x.it)} (${graded(x.it) ? x.it.message.toLowerCase() + (x.it.uln ? `; ULN ${x.it.uln} cm` : '') : 'needs sex'})`;
      const detail = P.map(part).join(' · ');
      if (!P.length) na('aorta', 'Aorta', 'aorta', 'Needs the aortic root or proximal ascending aorta diameter');
      else if (!g.length) row('aorta', 'Aorta', 'aorta', { tone: 'warn', word: 'Not graded', detail });
      else {
        const worst = g.sort((a, b) => RANK[b.it.grades[0]] - RANK[a.it.grades[0]])[0];
        // Atul (Dec 10): a normal row names what was measured: "Aortic root not dilated", "Ascending aorta not dilated" or
        // "Aortic root/ascending aorta not dilated"; a part that couldn't be graded is named after it
        const NAME = { Root: 'aortic root', Ascending: 'ascending aorta' },
          names = xs => xs.map(x => NAME[x.n]).join('/');
        const ok = g.slice().sort((a, b) => (a.n === 'Root' ? -1 : 1)),
          nw = names(ok);
        const w =
          worst.it.grades[0] === 'normal'
            ? `${nw.charAt(0).toUpperCase() + nw.slice(1)} not dilated${ug.length ? `; ${names(ug)} not graded` : ''}`
            : `${worst.it.message} (${worst.n.toLowerCase()})`;
        row('aorta', 'Aorta', 'aorta', {
          tone: worst.it.grades[0],
          word: w,
          detail: P.slice()
            .sort((a, b) => (a.n === 'Root' ? -1 : 1))
            .map(part)
            .join(' · ')
        });
      }
    }

    // ---- pericardial effusion (as described in the text) ----
    {
      const it = item('peri', 'peri_eff');
      if (!it) na('peri', 'Pericardial effusion', null, 'Not described');
      else {
        used.add('peri_eff');
        const c = it.value;
        row('peri', 'Pericardial effusion', 'peri', {
          tone: c >= 5 ? 'severe' : c >= 4 ? 'moderate' : c >= 2 ? 'mild' : 'normal',
          word: it.shown,
          detail: 'As described in the text'
        });
      }
    }

    // ---- other red flags: abnormal findings not summarised above ----
    const COVERED = new Set(['lv', 'lvgeo', 'la', 'ra', 'rv_size', 'rv_function', 'aorta', 'dia', 'peri']);
    {
      const flags = [];
      const add = (k, id, txt) => {
        const it = item(k, id);
        if (graded(it) && it.grades[0] !== 'normal') {
          used.add(id);
          flags.push({ t: it.grades[0], s: txt(it), g: k });
        }
      };
      add('rv_function', 'rvsp', it => `RVSP ${val(it)} (${it.message.toLowerCase()})`);
      {
        const it = item('rv_function', 'rvsp'); // Atul (Nov 23): report a discrepancy between the report's RVSP and TR velocity + RAP
        // Atul (Nov 24): stroke volume index (or SV) from the report below the WASE Doppler lower limit of normal
        const sv = [item('flow', 'svi'), item('flow', 'sv')].find(x => x && x.low);
        if (sv) {
          used.add(sv.id);
          flags.push({ t: 'borderline', s: `${sv.label} ${val(sv)}: below the WASE lower limit of normal (${sv.lln})`, g: 'flow' });
        }
        if (it && it.discrepancy) {
          used.add('rvsp');
          flags.push({
            t: 'borderline',
            s: `RVSP discrepancy: report ${it.discrepancy.report} mmHg vs ${Math.round(it.discrepancy.calc * 10) / 10} mmHg from TR gradient + RA pressure`,
            g: 'rv_function'
          });
        }
      }
      // Atul (Dec 13): with a graded RVSP, only the RVSP is reported here (it already carries the TR velocity). Without one
      // (none entered or calculated, or a discrepancy that isn't graded) an abnormal TR velocity is listed, whatever else is flagged.
      // Before, any earlier flag (a low stroke volume, an RVSP discrepancy) hid it.
      if (!graded(item('rv_function', 'rvsp'))) add('rv_function', 'trv', it => `TR velocity ${val(it)} (${it.message.toLowerCase()})`);
      else used.add('trv');
      // Atul (Dec 13): an RA pressure of 15 mmHg or more is listed whether it was entered or estimated from the IVC (entered first)
      const rapIn = item('ivc', 'rap') || r.groups.flatMap(g => g.items).find(i => i.id === 'rap'),
        rap = item('ivc', 'rap_est');
      if (rapIn && typeof rapIn.value === 'number' && rapIn.value >= 15) {
        used.add('rap');
        if (rap) used.add('rap_est');
        flags.push({ t: 'moderate', s: `RA pressure ${val(rapIn)} (elevated)`, g: 'ivc' });
      } else if (rap && rap.value >= 15) {
        used.add('rap_est');
        flags.push({ t: 'moderate', s: `Estimated RA pressure ${val(rap)}`, g: 'ivc' });
      }
      add('rv_size', 'pa', it => `PA diameter ${val(it)} (${it.message.toLowerCase()})`);
      // anything else graded severe that no row above covers
      for (const g of r.groups)
        for (const it of g.items)
          if (!used.has(it.id) && !COVERED.has(g.key) && !/^v_/.test(g.key) && graded(it) && it.grades[0] === 'severe') {
            used.add(it.id);
            flags.push({ t: 'severe', s: `${it.label} ${val(it)} (${it.message.toLowerCase()})`, g: g.key });
          }
      if (!flags.length)
        row('flags', 'Other red flags', null, { tone: 'normal', word: 'None identified', detail: 'Among the measurements entered' });
      else
        row('flags', 'Other red flags', flags[0].g, {
          tone: flags.sort((a, b) => RANK[b.t] - RANK[a.t])[0].t,
          word: `${flags.length} found`,
          detail: flags.map(x => x.s).join(' · ')
        });
    }
    // ---- values outside their believable range (the valves name their own above) ----
    for (const [key, names] of Object.entries(REFUSED_IN))
      setAside(
        key,
        (r.refused || []).filter(x => names[x.id]).map(x => [x, names[x.id]])
      );
    return rows;
  }

  const api = { summarize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoSummary = api;
})(typeof window !== 'undefined' ? window : this);
