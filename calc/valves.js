/* EchoGuide calculator: valve grading (batch 2). All thresholds come from the typed valve data in reference.json.
   evaluate(REF, ctx) -> { groups, used }   (used = calculation item ids now shown inside a valve group) */
(function (root) {
  const RC = typeof module !== 'undefined' && module.exports ? require('./classify.js') : root.RefCalc;
  const r2 = (x, d) => {
    const k = Math.pow(10, d);
    return Math.round((x + Math.sign(x) * 1e-9) * k) / k;
  };
  const f = (x, d) => (x === undefined || x === null || !isFinite(x) ? '–' : r2(x, d).toFixed(d));
  const dec = x => {
    const s = String(x);
    return s.includes('.') ? s.split('.')[1].length : 0;
  };
  const OPS = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '==': (a, b) => a === b };
  const lower = s => s.charAt(0).toLowerCase() + s.slice(1);

  /* ESC/EACTS 2025 AS flowchart (Atul, Nov 27), shown alongside the ASE table grade; the ASE grade still drives Stoplight's colours.
     Boxes that need what echo measurements can't give (measurement errors, reversible high flow, calcium score, dobutamine
     stress) aren't asked: the result names the condition that is a possibility ("Consider …"), as Atul asked. AVA decides the
     "AVA ≤1 cm² (AVAi ≤0.6 cm²/m²)" box; when indexed AVA falls on the other side of 0.6 that step is not determined.
     Shown only for suspected AS: a parameter beyond the ASE mild column (Vmax >2.5 m/s, mean gradient ≥20, AVA ≤1.5, AVAi ≤0.85, DVI ≤0.5). */
  let ESC_CTX = null;
  /* The LVEF for the flowchart's last step: the measured LVEF, else the reader's answer to the step's own question, "LVEF ≥50%
     or <50%?" (Atul, Dec 16, 2026, card "LVEF ≥50% or <50% in the row": the missing LVEF is often a visual normal EF). The answer
     (ctx.efCat = { cat: 'ge50' | 'lt50', from }) is not a measurement: only this step uses it, it has no number, and the result
     says it was supplied by the reader. */
  function efStep(C) {
    if (C.has('lvef')) {
      const ef = C.V.lvef;
      return { ge: ef >= 50, txt: `LVEF ${Math.round(ef)}% → ${ef >= 50 ? '≥' : '<'}50%` };
    }
    const a = C.efCat;
    if (!a || (a.cat !== 'ge50' && a.cat !== 'lt50')) return null;
    const ge = a.cat === 'ge50';
    return { ge, you: true, txt: `LVEF ${ge ? '≥' : '<'}50% (supplied by you${a.from ? ', ' + a.from : ''}; not a measurement)` };
  }
  function escAS(rowRes) {
    const C = ESC_CTX;
    if (!C) return null;
    const get = id => {
      const r = rowRes.find(x => x.row.id === id);
      return r && typeof r.item.value === 'number' ? r.item.value : null;
    };
    const vmax = get('av_vmax'),
      mg = get('av_meangrad'),
      ava = get('ava'),
      avai = get('avai'),
      dvi = get('av_vr');
    const suspected =
      (vmax !== null && vmax > 2.5) ||
      (mg !== null && mg >= 20) ||
      (ava !== null && ava <= 1.5) ||
      (avai !== null && avai <= 0.85) ||
      (dvi !== null && dvi <= 0.5);
    if (!suspected) return null;
    const V = C.V,
      has = C.has,
      bsa = C.bsa;
    const svi = has('svi') ? V.svi : has('sv') && bsa ? V.sv / bsa : null,
      ef = efStep(C);
    let askEf = false;
    const r1 = x => Math.round(x * 10) / 10,
      r2 = x => Math.round(x * 100) / 100;
    const path = [];
    let msg = null,
      tone = 'lean';
    const nd = why => {
      msg = 'Not determined';
      path.push(why);
    };
    const avaStep = () => {
      if (ava === null) return null;
      const yes = ava <= 1.0;
      path.push(`AVA ${r2(ava)} cm² → ${yes ? '≤' : '>'}1 cm²${avai !== null ? ` (AVAi ${r2(avai)} cm²/m²)` : ''}`);
      if (avai !== null && avai <= 0.6 !== yes) {
        path.push(`indexed AVA ${r2(avai)} is on the other side of 0.6 cm²/m², so this step is not determined`);
        return 'nd';
      }
      return yes;
    };
    const hi = vmax !== null && mg !== null && vmax >= 4 && mg >= 40,
      lo = (vmax !== null && vmax < 4) || (mg !== null && mg < 40);
    if (!hi && !lo) nd('Needs peak velocity and mean gradient');
    else if (hi) {
      path.push(`Vmax ${r2(vmax)} m/s and mean gradient ${Math.round(mg)} mmHg → Vmax ≥4 m/s and mean PG ≥40 mmHg`);
      const a = avaStep();
      if (a === null) nd('Needs AVA');
      else if (a === 'nd') msg = 'Not determined';
      else if (a) {
        msg = 'Severe AS';
        tone = 'severe';
      } else msg = 'Consider severe AS or a high-flow state (high gradient with AVA >1 cm²)';
    } else {
      path.push(
        `${vmax !== null ? `Vmax ${r2(vmax)} m/s` : 'Vmax not given'}, ${mg !== null ? `mean gradient ${Math.round(mg)} mmHg` : 'mean gradient not given'} → not (Vmax ≥4 m/s and mean PG ≥40 mmHg)`
      );
      const a = avaStep();
      if (a === null) nd('Needs AVA');
      else if (a === 'nd') msg = 'Not determined';
      else if (!a) msg = 'Non-severe AS';
      else if (svi === null) nd('Low gradient with AVA ≤1 cm²; the next step needs the stroke volume index');
      else {
        path.push(`SVi ${r1(svi)} mL/m² → ${svi <= 35 ? '≤' : '>'}35 mL/m²`);
        if (svi > 35) msg = 'Normal-flow, low-gradient AS (severe AS less likely)';
        else if (ef === null) {
          nd('Low-flow, low-gradient; the next step needs the LVEF');
          askEf = true;
        } else {
          path.push(ef.txt);
          msg = ef.ge
            ? 'Consider paradoxical low-flow, low-gradient severe AS'
            : 'Consider classical low-flow, low-gradient severe AS (or pseudo-severe AS)';
        }
      }
    }
    const how =
      path.join(' · ') +
      '. ESC/EACTS 2025 valvular heart disease guidelines, AS flowchart.' +
      (/^Consider/.test(msg) ? ' The flowchart\u2019s later steps use information the measurements don\u2019t contain.' : '');
    const graded = tone === 'severe';
    return {
      id: 'as:esc',
      label: 'ESC/EACTS 2025 AS flowchart',
      value: null,
      shown: '',
      unit: '',
      status: graded ? 'graded' : 'warn',
      grades: graded ? ['severe'] : [],
      message: msg,
      warnText: graded ? undefined : msg,
      word: true,
      how,
      normal: '',
      derived: true,
      lean: !graded,
      esc: true,
      link: 'https://doi.org/10.1093/eurheartj/ehaf194',
      linkText: 'ESC/EACTS 2025 guideline',
      img: 1,
      askEf,
      efYou: !!(ef && ef.you && /^Consider/.test(msg))
    };
  }

  function evaluate(REF, ctx) {
    ESC_CTX = ctx;
    const { V, has, G } = ctx;
    const byId = Object.fromEntries((ctx.inputs || []).map(i => [i.id, i]));
    const val = id => (has(id) ? V[id] : ctx.calc[id] ? ctx.calc[id].v : null);
    const how = id => (has(id) ? '' : ctx.calc[id] ? ctx.calc[id].how : '');
    const used = new Set();

    /* ---------- derived findings from the chamber results ---------- */
    const gradesOf = ids =>
      ids
        .map(id => G[id])
        .filter(it => it && it.status === 'graded')
        .map(it => it.grades[0]);
    const allNormal = ids => {
      const g = gradesOf(ids);
      return g.length ? g.every(x => x === 'normal') : null;
    };
    const LA = ['lavi'];
    const and = (a, b) => (a === false || b === false ? false : a === true && b === true ? true : null);
    const ea = has('mv_ea') ? (V.mv_ea > 0 ? V.mv_ea : null) : has('mv_e') && has('mv_a') && V.mv_a > 0 ? V.mv_e / V.mv_a : null; // A of 0: not used (Dec 9)
    // Atul (Dec 13): the chamber criteria follow the Simplified analysis's answer for that chamber (ctx.chambers, from the engine);
    // where it gives no single answer (not graded, or its measurements disagree) the criterion can't be used (null).
    // Before, any abnormal measurement of the chamber counted, so a criterion could contradict the Simplified row.
    const CH = ctx.chambers || {};
    const isNormal = k => (!CH[k] ? null : CH[k].kind === 'grade' ? CH[k].grade === 'normal' : CH[k].kind === 'abn' ? false : null);
    const isAbn = k => {
      const n = isNormal(k);
      return n === null ? null : !n;
    };
    const DERIVED = {
      lv_size_normal: () => isNormal('lv_size'),
      lv_enlarged_normal_fn: () => {
        const enl = isAbn('lv_size');
        if (enl === false) return false;
        const fn = allNormal(['lvef']);
        return enl === true && fn !== null ? fn : null;
      },
      lv_la_normal: () => and(isNormal('lv_size'), allNormal(LA)),
      rv_ra_normal: () => and(isNormal('rv_size'), isNormal('ra_size')),
      rv_size_normal: () => isNormal('rv_size'),
      rv_dilated_preserved: () => {
        const d = isAbn('rv_size');
        if (d === false) return false;
        const fn = isNormal('rv_fn');
        return d === true && fn !== null ? fn : null;
      },
      ra_moderate_plus: () =>
        !CH.ra_size || CH.ra_size.kind !== 'grade' ? null : CH.ra_size.grade === 'moderate' || CH.ra_size.grade === 'severe',
      ivc_dilated: () => (has('ivc') ? r2(V.ivc, 1) > 2.1 : null),
      mv_a_dominant: () => (ea === null ? null : ea < 1)
    };
    const DERIVED_HOW = {
      lv_size_normal: 'the LV size result, as in the Simplified analysis',
      lv_enlarged_normal_fn: 'the LV size result, as in the Simplified analysis, and the EF',
      lv_la_normal: 'the LV and LA size results, as in the Simplified analysis',
      rv_ra_normal: 'the RV and RA size results, as in the Simplified analysis',
      rv_size_normal: 'the RV size result, as in the Simplified analysis',
      rv_dilated_preserved: 'the RV size and function results, as in the Simplified analysis',
      ra_moderate_plus: 'the RA size result, as in the Simplified analysis',
      ivc_dilated: 'IVC >2.1 cm',
      mv_a_dominant: ea === null ? '' : `E/A ${f(ea, 2)}`
    };

    // evaluate one criterion -> { ok: true|false|null, why }
    function crit(cr) {
      if (cr.derived) {
        const ok = DERIVED[cr.derived]();
        return { ok, why: DERIVED_HOW[cr.derived] };
      }
      if (cr.any) {
        const rs = cr.any.map(x => crit(x));
        return {
          ok: rs.some(x => x.ok === true) ? true : rs.every(x => x.ok === false) ? false : null,
          why: rs
            .map(x => x.why)
            .filter(Boolean)
            .join('; ')
        };
      }
      const x = val(cr.id);
      if (x === null || x === undefined) return { ok: null, why: '' };
      // Nyquist condition uses the aliasing velocity of the same valve's PISA (Fable review, Nov 17)
      const aid = cr.nyquist ? { tr_pisa_r: 'tr_alias_v', pmr_pisa_r: 'pmr_alias_v' }[cr.id] || 'alias_v' : null;
      if (aid && has(aid) && (V[aid] < 30 || V[aid] > 40)) return { ok: null, why: `aliasing velocity ${V[aid]} cm/s is outside 30–40` };
      const inp = byId[cr.id];
      const shown =
        inp && inp.options
          ? (inp.options.find(o => o[0] === x) || [x, String(x)])[1]
          : `${f(x, dec(x))}${inp && inp.unit ? ' ' + inp.unit : ''}`;
      const nyq = aid && !has(aid) ? ' (aliasing velocity not given; assumed 30–40 cm/s)' : '';
      return { ok: OPS[cr.op](cr.op === '==' ? x : r2(x, 3), cr.v), why: `${inp ? inp.label : cr.id}: ${shown}${nyq}` };
    }
    const evalList = list => {
      const res = { met: [], not: [], unknown: [] };
      // one key per measurement; LV (or RV) size appears on both lists but is one observation (Fable pass 2, N5)
      const SHARED = {
        lv_size_normal: 'lv_size',
        lv_enlarged_normal_fn: 'lv_size',
        lv_la_normal: 'lv_size',
        rv_ra_normal: 'rv_size',
        rv_size_normal: 'rv_size',
        rv_dilated_preserved: 'rv_size'
      };
      const keyOf = cr =>
        (cr.derived && (SHARED[cr.derived] || cr.derived)) || cr.id || (cr.any || []).map(a => a.id || a.derived).join('+');
      for (const cr of list || []) {
        const r = crit(cr);
        (r.ok === true ? res.met : r.ok === false ? res.not : res.unknown).push({
          t: cr.t,
          why: r.why,
          key: keyOf(cr),
          derived: !!cr.derived
        });
      }
      return res;
    };

    const groups = [];
    for (const v of REF.valves || []) {
      // Atul, Dec 13, 2026: the native-valve stenosis table is not applied to a prosthetic valve (stated: x_pav / x_pmv = 1,
      // set by Echo Stoplight from the report text, or any prosthetic valve measurement of that valve entered)
      const PROS = { as: ['x_pav', 'pav_'], ms: ['x_pmv', 'pmv_'] }[v.id];
      if (PROS && ((has(PROS[0]) && V[PROS[0]] === 1) || Object.keys(V).some(k => k.startsWith(PROS[1]) && has(k)))) continue;
      const items = [],
        notes = [];
      const L = g => (v.labels && v.labels[g]) || g;
      const T = g => (v.tone && v.tone[g]) || g;

      /* ---------- per-parameter rows ---------- */
      const rowRes = [];
      let primary = 0;
      for (const row of v.rows || []) {
        let x = row.source === 'pasp' ? ctx.pasp : val(row.id);
        if (x === null || x === undefined) continue;
        if (!row.context) primary++;
        let key;
        if (v.method === 'ppm') {
          if (!ctx.bmi) {
            notes.push('Add BMI, or height and weight, to grade patient–prosthesis mismatch.');
            continue;
          }
          key = ctx.bmi < 30 ? 'B0' : 'B1';
        }
        const res = RC.classify(row, key, x, { noRound: true }); // F (Atul, Nov 17): between printed ranges → no grade from that value
        const p = Math.max(0, ...(row.sex ? row.bands[key] : row.bands['*']).map(b => b.round ?? Math.max(dec(b.lo ?? 0), dec(b.hi ?? 0))));
        const derivedHow = row.source === 'pasp' ? ctx.paspHow : how(row.id);
        if (ctx.calc[row.id] && !has(row.id)) used.add(ctx.calc[row.id].item);
        const item = {
          id: `${v.id}:${row.id}`,
          label: row.label,
          value: x,
          shown: f(x, derivedHow ? (p === 0 ? 0 : Math.max(p, 2)) : Math.max(dec(x), p)),
          unit: row.unit,
          status: res.status === 'graded' ? 'graded' : res.status === 'outside' ? 'info' : res.status,
          grades: res.status === 'graded' ? [T(res.grades[0])] : [],
          message: res.message,
          word: res.status === 'graded',
          showVal: true,
          // the printed column(s) the value sits in, and the BMI class used, for the reference card (Dec 15)
          cell: res.status === 'graded' || res.status === 'boundary' ? res.grades.slice() : [],
          cellKey: key,
          img: v.img_table, // Atul (Nov 27): valve rows show their value too
          normal:
            (row.sex ? row.printed[key] : row.printed['*'])
              .map((pr, i) => `${L((row.sex ? row.bands[key] : row.bands['*'])[i].grade)} ${pr}`)
              .join(' · ') + (v.method === 'ppm' ? ` (BMI ${key === 'B0' ? '<30' : '≥30'})` : ''),
          how: derivedHow || (has(row.id) && ctx.methods && ctx.methods[row.id]) || '',
          derived: !!derivedHow
        };
        items.push(item);
        rowRes.push({ row, res, grade: res.status === 'graded' ? res.grades[0] : null, item });
      }

      /* ---------- is this lesion in play at all? ---------- */
      const critInputs = [...(v.mild || []), ...(v.severe || []), ...(v.findings || []), ...(v.table12 || [])]
        .flatMap(cr => (cr.any ? cr.any.map(a => a.id) : [cr.id]))
        .filter(Boolean);
      const ownInputs = critInputs.filter(id => byId[id] && byId[id].group === 'v_' + v.id);
      const active =
        primary > 0 ||
        ownInputs.some(id => has(id)) ||
        (v.id === 'mr' && has('pisa_r')) ||
        (v.method === 'findings' && (v.findings || []).some(cr => val(cr.id) !== null && byId[cr.id] && byId[cr.id].group === 'v_' + v.id));
      if (!active) continue;

      const verdict = (label, tone, message, path, extra = {}) =>
        items.unshift(
          Object.assign(
            {
              id: `${v.id}:verdict`,
              label,
              value: null,
              shown: '',
              unit: '',
              status: tone ? 'graded' : 'warn',
              grades: tone ? [tone] : [],
              message,
              warnText: tone ? undefined : message,
              word: true,
              how: path,
              normal: '',
              derived: true,
              img: v.img
            },
            extra
          )
        );
      const critItem = (kind, res, total) => {
        const parts = [
          res.met.length ? `Met: ${res.met.map(m => m.t + (m.why ? ` (${m.why})` : '')).join('; ')}` : '',
          res.not.length ? `Not met: ${res.not.map(m => m.t).join('; ')}` : '',
          res.unknown.length ? `Not given or not usable: ${res.unknown.map(m => m.t + (m.why ? ` (${m.why})` : '')).join('; ')}` : ''
        ].filter(Boolean);
        items.push({
          id: `${v.id}:crit_${kind}`,
          label: `Specific criteria for ${kind}`,
          value: null,
          shown: `${res.met.length} of ${total}`,
          unit: 'met',
          status: 'info',
          grades: [],
          message: '',
          normal: '',
          how: parts.join(' · '),
          derived: true,
          // each criterion's result, for the reference card (Dec 15); aside = met, but not a valve measurement (Dec 13 rule)
          crit: {
            met: res.met.filter(m => !m.derived).map(m => m.t),
            aside: res.met.filter(m => m.derived).map(m => m.t),
            not: res.not.map(m => m.t),
            unknown: res.unknown.map(m => m.t)
          },
          img: v.img
        });
      };
      const quant = () => {
        const q = rowRes.filter(x => x.row.quant && x.grade);
        if (!q.length) return null;
        const count = {};
        q.forEach(x => (count[x.grade] = (count[x.grade] || 0) + 1));
        const top = Object.entries(count).sort((a, b) => b[1] - a[1]);
        const desc = q
          .map(x => `${x.row.label} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''}: ${L(x.grade).toLowerCase()}`)
          .join('; ');
        if (top.length > 1 && top[0][1] === top[1][1]) return { grade: null, desc, split: true };
        return { grade: top[0][0], desc, agree: top.length === 1 };
      };

      /* ---------- combine ----------
         Rule (Atul, Nov 16): give a grade only with high confidence. Discordant findings → no grade, say so.
         Never make clinical recommendations; summarise the findings and point to the ASE flowchart/table. */
      const FINAL = g => (g === 'mod_low' || g === 'mod_high' ? 'moderate' : g);
      const cta =
        v.img_table !== undefined || ['ar', 'mr', 'tr', 'pr', 'par', 'pmr', 'pav'].includes(v.id)
          ? 'Review the ASE flowchart'
          : 'Review the ASE table';
      const noGrade = (label, msg, summary) =>
        verdict(label, null, msg, `${summary} No grade given: clinical judgement required.`, { cta });
      const graded = (label, tone, msg, summary) => verdict(label, tone, msg, summary, { cta });
      const lean = (label, msg, summary) => verdict(label, null, msg, summary, { cta, lean: true });
      if (v.method === 'zoghbi' || v.method === 'most') {
        const mi = evalList(v.mild),
          se = evalList(v.severe);
        critItem('mild', mi, (v.mild || []).length);
        critItem('severe', se, (v.severe || []).length);
        // count each measurement once, even when it appears on both the mild and the severe list (Fable review, Nov 17)
        const decided = new Set([...mi.met, ...mi.not, ...se.met, ...se.not].map(x => x.key)).size;
        const qr = rowRes.filter(x => x.row.quant && x.grade);
        const qGap = rowRes.filter(x => x.row.quant && !x.grade);
        /* Atul (Dec 13, 2026): "Let's just standardize and never give a regurgitation grade." Most specific criteria are seen on
           the images and rarely come through as measurements, so EchoGuide (its own rule) reports how many findings fall in each
           range and gives no overall grade. The flowchart logic it replaces is in the history before this commit; it may come back
           if the built-in reader can one day take the specific criteria from the report text. Each measurement counts once. */
        const found = new Map();
        qr.forEach(x =>
          found.set(x.row.id, { dir: FINAL(x.grade), t: `${x.row.label} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''}` })
        );
        const addCrit = (res, d) =>
          res.met.forEach(m => m.derived || found.has(m.key) || found.set(m.key, { dir: d, t: m.t + (m.why ? ` [${m.why}]` : '') }));
        // Atul (Dec 13): only valve-specific markers count. A criterion EchoGuide fills in from other measurements (chamber size,
        // IVC, mitral inflow) "just points you in that direction": it stays in the criteria lists below but is not a finding.
        const aside = [...se.met, ...mi.met].filter(m => m.derived).map(m => m.t);
        addCrit(se, 'severe');
        addCrit(mi, 'mild');
        const all = [...found.values()],
          dirs = ['severe', 'moderate', 'mild'].filter(d => all.some(x => x.dir === d)),
          n = all.length;
        const by = dirs
          .map(
            d =>
              `${d[0].toUpperCase() + d.slice(1)} range: ${all
                .filter(x => x.dir === d)
                .map(x => x.t)
                .join('; ')}.`
          )
          .join(' ');
        const gapTxt = qGap.length
          ? `Given but in no printed range: ${qGap.map(x => `${x.row.label} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''}`).join('; ')}.`
          : '';
        const none = n || !decided || aside.length ? '' : `${decided} specific criteri${decided === 1 ? 'on' : 'a'} assessed, none met.`;
        const msg = !n
          ? 'Not graded – nothing entered falls in a range'
          : dirs.length > 1
            ? 'Not graded – findings in different ranges'
            : `Not graded – ${n} finding${n > 1 ? 's' : ''} in the ${dirs[0]} range`;
        verdict(
          'Overall',
          null,
          msg,
          [
            'EchoGuide does not grade regurgitation (its own rule): the ASE flowchart starts with specific criteria seen on the images.',
            by,
            aside.length ? `Met but not counted (not a valve measurement): ${aside.join('; ')}.` : '',
            gapTxt,
            none
          ]
            .filter(Boolean)
            .join(' '),
          { cta, described: true, dir: dirs.length === 1 ? dirs[0] : null, count: n, mixed: dirs.length > 1 }
        );
      } else if (v.method === 'favour') {
        const g = rowRes.filter(x => x.grade);
        const bnd = rowRes.filter(x => x.res.status === 'boundary').map(x => `${x.row.label} on a printed boundary`);
        const lf = t => t.charAt(0).toLowerCase() + t.slice(1);
        const desc = xs =>
          xs.map(x => `${x.row.label} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''} (${lf(L(x.grade))})`).join('; ');
        // N1/N3 (Atul, Nov 17): the mild column of these tables is open-ended (e.g. AVA >1.5, MVA >1.5), so it includes normal valves
        const OPEN_MILD =
          'The mild column of these parameters is open-ended and includes normal valves, so mild stenosis can\u2019t be told apart from no stenosis here.';
        const extra = bnd.length ? ` ${bnd.join('; ')}.` : '';
        if (v.id === 'ms') {
          const sp = g.find(x => x.row.specific),
            sup = g.filter(x => !x.row.specific);
          const ORD = ['mild', 'moderate', 'severe'];
          if (sp) {
            const far = sup.filter(x => Math.abs(ORD.indexOf(x.grade) - ORD.indexOf(sp.grade)) >= 2);
            if (far.length)
              noGrade(
                'Overall',
                'Discordant: valve area and supportive findings',
                `Valve area (specific finding) ${desc([sp])}; supportive: ${desc(sup)}.${extra}`
              );
            else if (sp.grade === 'mild' && sup.every(x => x.grade === 'mild'))
              lean(
                'Overall',
                'No significant MS (mild column, which includes normal valves)',
                `Valve area ${desc([sp])}${sup.length ? '; supportive: ' + desc(sup) : ''}. ${OPEN_MILD}${extra}`
              );
            else if (!sup.length)
              lean(
                'Overall',
                `Consider ${L(sp.grade).toLowerCase()} mitral stenosis`,
                `Valve area (the specific finding) only: ${desc([sp])}. No supportive findings given, so not a definitive grade.${extra}`
              );
            // D (Atul, Nov 17)
            else
              graded(
                'Overall',
                T(sp.grade),
                `${L(sp.grade)} mitral stenosis`,
                `Graded by valve area, the specific finding: ${desc([sp])}. Supportive: ${desc(sup)}.${extra}`
              );
          } else if (g.some(x => x.row.id === 'ms_meangrad')) {
            const same = [...new Set(sup.map(x => x.grade))];
            if (sup.length >= 2 && same.length === 1 && same[0] === 'mild')
              lean(
                'Overall',
                'No significant MS (mild column, which includes normal valves)',
                `No valve area (the specific finding) given. Supportive findings: ${desc(sup)}. ${OPEN_MILD}${extra}`
              );
            else if (sup.length >= 2 && same.length === 1)
              lean(
                'Overall',
                `Favours ${L(same[0]).toLowerCase()} (not graded)`,
                `No valve area (the specific finding) given. Supportive findings: ${desc(sup)}.${extra}`
              );
            else
              verdict(
                'Overall',
                null,
                'Not enough information to grade',
                `No valve area (the specific finding) given. Supportive findings: ${desc(sup)}.${extra}`,
                { cta }
              );
          }
        } else if (v.majority) {
          // footnote: "majority of the parameters listed" = 3 of the 5 in the same column (Fable review, Nov 17)
          const LISTED = v.rows.length,
            NEED = Math.floor(LISTED / 2) + 1,
            left = LISTED - rowRes.length; // left = parameters not entered
          // N6: a value on the boundary between the two abnormal columns is abnormal either way
          const abnBnd = rowRes.filter(
            x => x.res.status === 'boundary' && x.res.grades.length && x.res.grades.every(gr => gr !== 'normal')
          );
          const nNorm = g.filter(x => x.grade === 'normal').length,
            nAbn = g.length - nNorm + abnBnd.length,
            sig = g.filter(x => x.grade === 'significant').length;
          const sum = `${nNorm} normal, ${nAbn} abnormal (${sig} in the significant-stenosis column) of ${rowRes.length} given: ${desc(g)}${abnBnd.length ? `${g.length ? '; ' : ''}${abnBnd.map(x => `${x.row.label} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''} (on the boundary between the two abnormal columns)`).join('; ')}` : ''}.${extra} The rule needs ${NEED} of the ${LISTED} listed parameters in the same column.`;
          if (sig >= NEED) graded('Overall (majority rule)', 'severe', 'Majority suggest significant stenosis', sum);
          else if (nNorm >= NEED) graded('Overall (majority rule)', 'normal', 'Majority normal', sum);
          else if (nAbn >= NEED) graded('Overall (majority rule)', 'moderate', 'Majority abnormal', sum);
          else if (Math.max(nNorm, nAbn) + left >= NEED)
            verdict('Overall (majority rule)', null, 'Not enough information to grade', sum, { cta });
          else noGrade('Overall (majority rule)', 'No majority: parameters disagree', sum);
        } else {
          // AS (Fable review, Nov 17): rows with no sclerosis cell put normal values in their mild column, so with a
          // sclerosis-range velocity a mild-column value doesn't disagree. AVA and indexed AVA are one measurement.
          const hasScl = x => (x.row.bands['*'] || []).some(b => b.grade === 'sclerosis');
          const scl = g.some(x => x.grade === 'sclerosis');
          const eff = x => (scl && x.grade === 'mild' && !hasScl(x) ? 'sclerosis' : x.grade);
          const FAM = { avai: 'ava' },
            fams = new Set(g.map(x => FAM[x.row.id] || x.row.id));
          const grades = [...new Set(g.map(eff))];
          const sclNote =
            scl && g.some(x => eff(x) !== x.grade)
              ? ' Mild-column values of parameters that have no sclerosis cell in the table are read as consistent with no AS.'
              : '';
          const famNote =
            g.some(x => x.row.id === 'avai') && g.some(x => x.row.id === 'ava') ? ' AVA and indexed AVA count as one parameter.' : '';
          // Atul, Dec 13, 2026 (EchoGuide's own rule): for AS the higher column of peak velocity and mean gradient decides,
          // one of them is enough ("if Vmax or mean gradient is above 4 or 40, then we say severe"). A value printed in two
          // columns (4.0 m/s, 40 mmHg) takes the higher one. AVA, indexed AVA or velocity ratio in a higher column → no grade.
          const ORD = { sclerosis: 0, mild: 1, moderate: 2, severe: 3 };
          const drv =
            v.id === 'as'
              ? rowRes
                  .filter(x => x.row.id === 'av_vmax' || x.row.id === 'av_meangrad')
                  .map(x => ({
                    x,
                    gr:
                      x.grade ||
                      (x.res.status === 'boundary' && x.res.grades.length ? x.res.grades.slice().sort((a, b) => ORD[b] - ORD[a])[0] : null)
                  }))
                  .filter(o => o.gr)
                  // a mild-column mean gradient beside a no-AS velocity is consistent with no AS (the gradient row has no sclerosis cell)
                  .map((o, i, a) =>
                    o.gr === 'mild' && o.x.row.id === 'av_meangrad' && a.some(q => q.x.row.id === 'av_vmax' && q.gr === 'sclerosis')
                      ? { x: o.x, gr: 'sclerosis', scl: true }
                      : o
                  )
              : [];
          if (drv.length) {
            const G = drv.map(o => o.gr).sort((a, b) => ORD[b] - ORD[a])[0];
            const dd = drv
              .map(
                o =>
                  `${o.x.row.label} ${o.x.item.shown}${o.x.row.unit ? ' ' + o.x.row.unit : ''} (${o.scl ? 'mild column, consistent with no AS' : lf(L(o.gr))}${o.x.grade ? '' : ', printed in two columns: the higher is used'})`
              )
              .join('; ');
            const oth = g.filter(x => x.row.id !== 'av_vmax' && x.row.id !== 'av_meangrad'),
              worse = oth.filter(x => ORD[x.grade] >= 2 && ORD[x.grade] > ORD[G]);
            const RULE = 'The higher column of peak velocity and mean gradient decides; one of them is enough (EchoGuide’s own rule).';
            const others = oth.length ? ` Other values: ${desc(oth)}.` : '';
            // Atul, Dec 13 (card "Grade by velocity and gradient"): a valve area or velocity ratio in a higher column doesn't
            // change the grade; it is named in a note. Without a velocity, a mild-column gradient can't tell mild from none,
            // so there a higher-column valve area still gives no grade.
            const hi = worse.length
              ? ` Note: ${worse.map(x => `${x.row.label} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''} is in the ${lf(L(x.grade))} column`).join(' and ')}, higher than peak velocity and mean gradient give; the grade follows velocity and gradient (EchoGuide’s own rule).`
              : '';
            // Atul, Dec 13: "we should be following that European guideline": velocity and gradient not severe with AVA ≤1 cm²
            // → the ESC/EACTS 2025 flowchart's low-gradient side (SVi ≤35 mL/m², then LVEF ≥50%), as printed in the figure.
            const C = ESC_CTX,
              avaR = rowRes.find(x => x.row.id === 'ava'),
              avaiR = rowRes.find(x => x.row.id === 'avai'),
              avaV = avaR && typeof avaR.item.value === 'number' ? avaR.item.value : null,
              avaiV = avaiR && typeof avaiR.item.value === 'number' ? avaiR.item.value : null;
            // Atul, Dec 13: entered when AVA ≤1 cm² or indexed AVA ≤0.6 cm²/m² (either one)
            const lowA = [
              avaV !== null && avaV <= 1.0 ? `AVA ${avaR.item.shown} cm² is ≤1 cm²` : '',
              avaiV !== null && avaiV <= 0.6 ? `indexed AVA ${avaiR.item.shown} cm²/m² is ≤0.6 cm²/m²` : ''
            ].filter(Boolean);
            if (C && G !== 'severe' && lowA.length) {
              const svi = C.has('svi') ? C.V.svi : C.has('sv') && C.bsa ? C.V.sv / C.bsa : null,
                ef = efStep(C);
              const r1 = x => Math.round(x * 10) / 10;
              const base = `Peak velocity and mean gradient are not severe (${dd}) but ${lowA.join(' and ')}: the gradients and the valve area disagree, so the ESC/EACTS 2025 AS flowchart’s low-gradient side is followed.`;
              const END = ` ${RULE}${famNote}${extra}`;
              if (svi === null)
                noGrade(
                  'Overall (ESC/EACTS 2025 flowchart)',
                  'Low-gradient AS with a small valve area – not graded',
                  `${base} The next step needs the stroke volume index (≤35 mL/m² or not), which isn’t in the measurements.${END}`
                );
              else if (svi > 35)
                noGrade(
                  'Overall (ESC/EACTS 2025 flowchart)',
                  'Normal-flow, low-gradient AS (severe AS less likely)',
                  `${base} SVi ${r1(svi)} mL/m² → >35 mL/m².${END}`
                );
              else if (ef === null) {
                noGrade(
                  'Overall (ESC/EACTS 2025 flowchart)',
                  'Low-flow, low-gradient AS – not graded',
                  `${base} SVi ${r1(svi)} mL/m² → ≤35 mL/m². The next step needs the LVEF, which isn’t in the measurements.${END}`
                );
                items[0].askEf = true;
              } else {
                lean(
                  'Overall (ESC/EACTS 2025 flowchart)',
                  ef.ge
                    ? 'Consider paradoxical low-flow, low-gradient severe AS'
                    : 'Consider classical low-flow, low-gradient severe AS (or pseudo-severe AS)',
                  `${base} SVi ${r1(svi)} mL/m² → ≤35 mL/m² · ${ef.txt}. The flowchart’s later steps use information the measurements don’t contain.${END}`
                );
                if (ef.you) items[0].efYou = true;
              }
            } else if (worse.length && G === 'mild' && !drv.some(o => o.x.row.id === 'av_vmax'))
              noGrade(
                'Overall (no flowchart)',
                'Parameters disagree',
                `${dd}, but ${worse.map(x => `${x.row.label} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''} is in the ${lf(L(x.grade))} column`).join(' and ')}. No peak velocity given.${famNote}${extra}`
              );
            else if (G === 'mild' && !drv.some(o => o.x.row.id === 'av_vmax'))
              lean(
                'Overall (no flowchart)',
                'No significant AS (mild column, which includes normal valves)',
                `${dd}.${others} ${OPEN_MILD} Only peak velocity has a separate aortic sclerosis column.${famNote}${extra}`
              );
            else
              graded(
                'Overall (no flowchart)',
                T(G),
                `${L(G)}${G !== 'sclerosis' ? ' AS' : ''}`,
                `${RULE} ${dd}.${others}${hi}${famNote}${extra}`
              );
          } else if (fams.size < 2)
            verdict(
              'Overall (no flowchart)',
              null,
              'Not enough information to grade',
              `${g.length ? 'Only one parameter: ' + desc(g) + '.' : 'No parameter could be graded.'}${famNote}${extra} An overall grade needs at least two parameters that agree.`,
              { cta }
            );
          else if (v.id === 'as' && grades.length === 1 && grades[0] === 'mild' && !g.some(x => x.row.id === 'av_vmax'))
            lean(
              'Overall (no flowchart)',
              'No significant AS (mild column, which includes normal valves)',
              `${desc(g)}. ${OPEN_MILD} Only peak velocity has a separate aortic sclerosis column.${famNote}${extra}`
            );
          else if (grades.length === 1)
            graded(
              'Overall (no flowchart)',
              T(grades[0]),
              `${L(grades[0])}${v.id === 'as' && grades[0] !== 'sclerosis' ? ' AS' : ''}`,
              `All ${g.length} values agree (${fams.size} parameters): ${desc(g)}.${sclNote}${famNote}${extra}`
            );
          else
            noGrade(
              'Overall (no flowchart)',
              'Parameters disagree',
              `${grades
                .map(
                  gr =>
                    `${L(gr)}: ${g
                      .filter(x => eff(x) === gr)
                      .map(x => x.row.label)
                      .join(', ')}`
                )
                .join(' · ')}.${extra}`
            );
          if (v.id === 'as') {
            const e = escAS(rowRes);
            if (e) items.push(e);
          }
        }
      } else if (v.method === 'pav') {
        const vmax = val('pav_vmax'),
          dvi = val('pav_dvi'),
          at = val('pav_at'),
          atet = val('pav_at_et'),
          ct = has('pav_contour') ? V.pav_contour : null;
        const A = v.algo,
          vShown = vmax === null ? '' : f(vmax, Math.max(1, dec(vmax)));
        // Table 5: significant stenosis needs ≥1 flow-dependent and ≥1 flow-independent parameter in that column; one parameter alone is not graded
        const t5 = () => {
          const g = rowRes.filter(x => x.grade);
          if (!g.length) return null;
          const list = g
            .map(x => `${x.row.label.toLowerCase()} ${x.item.shown}${x.row.unit ? ' ' + x.row.unit : ''}: ${L(x.grade).toLowerCase()}`)
            .join('; ');
          if (g.length < 2)
            return [
              null,
              'Not enough information to grade',
              `Only one parameter: ${list}. Table 5 is read from several parameters together.`
            ];
          const dep = g.filter(x => x.row.flow === 'dependent'),
            ind = g.filter(x => x.row.flow === 'independent');
          const sigDep = dep.some(x => x.grade === 'significant'),
            sigInd = ind.some(x => x.grade === 'significant');
          if (sigDep && sigInd)
            return [
              'severe',
              'Suggests significant stenosis',
              `At least one flow-dependent and one flow-independent parameter are in the significant-stenosis column, as the table requires. ${list}.`
            ];
          if (g.every(x => x.grade === 'normal'))
            return ['normal', 'Normal prosthetic AV parameters', `All ${g.length} parameters in the normal column: ${list}.`];
          return [
            'moderate',
            'Some parameters abnormal',
            `Significant stenosis needs at least one flow-dependent (velocity, mean gradient) and one flow-independent (DVI) parameter in that column${sigDep && !sigInd ? '; only flow-dependent ones are' : sigInd && !sigDep ? '; only flow-independent ones are' : ''}. ${list}.`
          ];
        };
        // flowchart: only for jet velocity > 3 m/s
        if (vmax !== null && vmax > 3) {
          const early = [
            at !== null ? at < A.early.at : null,
            atet !== null ? atet < A.early.at_et : null,
            ct !== null ? ct === 1 : null
          ].filter(x => x !== null);
          const late = [
            at !== null ? at > A.early.at : null,
            atet !== null ? atet > A.early.at_et : null,
            ct !== null ? ct === 3 : null
          ].filter(x => x !== null);
          const isEarly = early.length && early.every(Boolean),
            isLate = late.length && late.every(Boolean);
          const cont = isEarly ? 'early' : isLate ? 'late' : null;
          // N2: DVI compared exactly as printed (≥0.30, 0.29–0.25, <0.25); a value between 0.29 and 0.30 isn't on the flowchart
          const dcat =
            dvi === null
              ? null
              : dvi >= A.dvi_normal
                ? 'ge30'
                : dvi < A.dvi_low
                  ? 'lt25'
                  : dvi <= A.dvi_normal - 0.01 + 1e-9
                    ? 'mid'
                    : 'gap';
          const ctxt = [
            at !== null && `AT ${at} ms`,
            atet !== null && `AT/ET ${atet}`,
            ct !== null && byId.pav_contour.options.find(o => o[0] === ct)[1].toLowerCase()
          ]
            .filter(Boolean)
            .join(', ');
          const nMeas = [at, atet, ct].filter(x => x !== null).length;
          const contWhy =
            cont !== null || !nMeas
              ? ''
              : nMeas > 1 && early.some(Boolean) && late.some(Boolean)
                ? ' (the contour measures given disagree)'
                : ` (${ctxt}: neither early nor late peaking as drawn)`;
          let res = null;
          if (dcat === 'gap')
            res = [
              null,
              'Not covered by the flowchart',
              `Peak velocity ${vShown} m/s; DVI ${dvi} falls between the flowchart's ranges (0.29–0.25 and ≥0.30), so no grade is given.`
            ];
          else if (cont && dcat) {
            if (cont === 'early' && dcat === 'ge30')
              res = [
                'normal',
                'Normal AVR',
                `Peak velocity ${vShown} m/s; early peak (${ctxt}); DVI ${f(dvi, 2)} ≥0.30.${ctx.eoai ? ` Indexed EOA ${f(ctx.eoai, 2)} cm²/m².` : ''}`
              ];
            else if (dcat === 'mid')
              res = ['moderate', 'Possible stenosis', `Peak velocity ${vShown} m/s; ${cont} peak (${ctxt}); DVI ${f(dvi, 2)} (0.29–0.25).`];
            else if (cont === 'late' && dcat === 'lt25')
              res = ['severe', 'Stenosis', `Peak velocity ${vShown} m/s; late peak (${ctxt}); DVI ${f(dvi, 2)} <0.25.`];
            else
              res = [
                null,
                'Not covered by the flowchart',
                `Peak velocity ${vShown} m/s; ${cont} peak (${ctxt}); DVI ${f(dvi, 2)}. This combination isn't drawn on the flowchart, so no grade is given.`
              ];
          } else
            res = [
              null,
              'Flowchart incomplete',
              `Peak velocity ${vShown} m/s (>3 m/s). Add ${!dcat ? 'DVI (or LVOT VTI with the prosthetic AV VTI)' : ''}${!dcat && !cont ? ' and ' : ''}${!cont ? 'acceleration time, AT/ET or the jet contour' : ''}${contWhy}.`
            ];
          verdict('Overall (velocity >3 m/s flowchart)', res[0], res[1], res[2], { cta: 'Review the ASE flowchart' });
          // E (Atul, Nov 17): when the flowchart can't give a result, still show what Table 5 says, labelled as Table 5
          const t = res[0] === null ? t5() : null;
          if (t)
            items.push({
              id: 'pav:table5',
              label: 'Table 5 (shown because the flowchart gives no result)',
              value: null,
              shown: '',
              unit: '',
              status: t[0] ? 'graded' : 'warn',
              grades: t[0] ? [t[0]] : [],
              message: t[1],
              warnText: t[0] ? undefined : t[1],
              word: true,
              how: t[2],
              normal: '',
              derived: true,
              img: v.img_table,
              cta: 'Review the ASE table',
              ctaImg: v.img_table
            });
        } else {
          const t = t5();
          if (t)
            verdict(`Overall (Table 5${vmax !== null ? '; velocity ≤3 m/s, so the flowchart isn’t used' : ''})`, t[0], t[1], t[2], {
              cta: 'Review the ASE table',
              ctaImg: v.img_table
            });
        }
      } else if (v.method === 'findings') {
        const fr = evalList(v.findings);
        items.push(
          ...(v.findings || []).map((cr, i) => {
            const r = crit(cr);
            return {
              id: `${v.id}:f${i}`,
              label: cr.t,
              value: null,
              shown: '',
              unit: '',
              status: r.ok === null ? 'info' : 'graded',
              grades: r.ok === null ? [] : [r.ok ? 'severe' : 'normal'],
              message: r.ok === null ? '' : r.ok ? 'Present' : 'Absent',
              word: r.ok !== null,
              how: r.ok === null ? 'Not given' : r.why,
              normal: '',
              derived: true,
              img: v.img
            };
          })
        );
        if (v.supportive) {
          const sr = evalList(v.supportive);
          if (sr.met.length || sr.not.length)
            notes.push(
              `Supportive findings — present: ${sr.met.map(m => m.t).join(', ') || 'none'}; absent: ${sr.not.map(m => m.t).join(', ') || 'none'}.`
            );
        }
        if (fr.met.length)
          verdict(
            'Overall',
            'severe',
            v.verdict_yes,
            `${fr.met.length} of ${(v.findings || []).length} present: ${fr.met.map(m => m.t).join('; ')}.`,
            { cta: 'Review the ASE table' }
          );
        else if (fr.not.length)
          verdict(
            'Overall',
            'normal',
            v.verdict_no,
            `${fr.not.length} checked${fr.unknown.length ? `, ${fr.unknown.length} not given` : ''}.`,
            { cta: 'Review the ASE table' }
          );
      }
      // prosthetic MR: Table 12 findings (mechanical valves with normal PHT)
      if (v.table12) {
        const t = evalList(v.table12);
        if (t.met.length + t.not.length) {
          const phtNormal = has('pmv_pht') ? V.pmv_pht < 130 : null;
          const both = t.met.some(m => /Peak mitral/.test(m.t)) && t.met.some(m => /VTI/.test(m.t));
          items.push({
            id: 'pmr:table12',
            label: 'Table 12 findings suggestive of significant prosthetic MR (mechanical valves, normal PHT)',
            value: null,
            shown: `${t.met.length} of ${t.met.length + t.not.length}`,
            unit: 'present',
            status: 'info',
            grades: [],
            message: '',
            normal: '',
            derived: true,
            img: v.img_table,
            how: `${phtNormal === false ? `Table 12 applies to mechanical valves with a normal PHT; PHT ${V.pmv_pht} ms is not <130, so its precondition isn't met. ` : ''}${t.met.length ? 'Present: ' + t.met.map(m => m.t).join('; ') : 'None present'}${t.not.length ? ' · Absent: ' + t.not.map(m => m.t).join('; ') : ''}${both && phtNormal ? ' · Peak velocity and VTI ratio both raised with a normal PHT: specificity close to 100% (Table 12).' : ''}`
          });
        }
      }
      // keep verdict first, then criteria, then parameters
      const rank = it =>
        it.id.endsWith(':verdict') ? 0 : it.id === 'pav:table5' ? 0.5 : it.id.includes(':crit_') ? 1 : it.id === 'pmr:table12' ? 2 : 3;
      items.sort((a, b) => rank(a) - rank(b));
      groups.push({
        key: 'v_' + v.id,
        title: v.title,
        topic: v.topic,
        img: v.img,
        items,
        notes: [...new Set([...notes, ...(v.notes || [])])]
      });
    }
    return { groups, used };
  }

  const api = { evaluate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoValves = api;
})(typeof window !== 'undefined' ? window : this);
