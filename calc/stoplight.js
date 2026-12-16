/* Echo Stoplight (Atul, Nov 24, 2026): compares what the report text states with EchoGuide's own grades
   of the measurements. (The summary statements built from the approved text, used only on the physician page, are in
   calc/summary-statements.js since Dec 4, 2026.)
   Fixed code only. Every measured grade comes from EchoEngine.compute() / EchoSummary.summarize() (the ASE tables);
   every text statement comes from EchoReportText.validate() (quoted words, fixed vocabulary). Nothing here grades a measurement.
   Colours: green = agrees; yellow = unclear (one step apart, borderline, tentative or disagreeing measurements, mild finding not mentioned);
   a chamber/aorta size or RVSP in the text with no correlating measurement (Atul, Dec 1);
   red = definitely different (normal vs abnormal, two or more steps apart, opposite direction, number clearly different,
   moderate or worse finding not mentioned, the text contradicting itself); grey = nothing measured to compare with.
   Works in the browser (window.EchoStoplight) and Node (module.exports). */
(function (root) {
  'use strict';
  const RT = typeof module !== 'undefined' && module.exports ? require('./reporttext.js') : root.EchoReportText;
  const RANK = { normal: 0, borderline: 0.5, abnormal: 1, flag: 1, mild: 1, mod_low: 2, moderate: 2, mod_high: 2.5, severe: 3 };
  const TXT = {
    none: 0,
    trace: 0.25,
    normal: 0,
    low_normal: 0,
    mild: 1,
    mild_moderate: 1.5,
    moderate: 2,
    moderate_severe: 2.5,
    severe: 3,
    borderline: 0.5,
    grade1: 1,
    grade2: 2,
    grade3: 3,
    lvh_mild: 1,
    lvh_moderate: 2,
    lvh_severe: 3
  };
  const ANY = new Set(['dilated', 'reduced', 'elevated', 'lvh', 'abnormal']); // abnormal, no grade given
  const OPP = new Set(['small', 'hyperdynamic']); // the other direction from abnormal
  const WORD = {
    mild: 'mild',
    mild_moderate: 'mild to moderate',
    moderate: 'moderate',
    moderate_severe: 'moderate to severe',
    severe: 'severe',
    trace: 'trace',
    none: 'none'
  };
  const VKEY = {
    'aortic:stenosis': 'as',
    'aortic:regurgitation': 'ar',
    'mitral:regurgitation': 'mr',
    'mitral:stenosis': 'ms',
    'tricuspid:regurgitation': 'tr',
    'tricuspid:stenosis': 'ts',
    'pulmonic:regurgitation': 'pr'
  };
  const PKEY = {
    'aortic:stenosis': 'pav',
    'aortic:regurgitation': 'par',
    'mitral:stenosis': 'pmv',
    'mitral:regurgitation': 'pmr',
    'tricuspid:stenosis': 'ptv'
  };
  const VALVE_TITLE = {
    as: 'Aortic stenosis',
    ar: 'Aortic regurgitation',
    mr: 'Mitral regurgitation',
    ms: 'Mitral stenosis',
    tr: 'Tricuspid regurgitation',
    ts: 'Tricuspid stenosis',
    pr: 'Pulmonic regurgitation',
    pav: 'Prosthetic aortic valve',
    par: 'Prosthetic aortic regurgitation',
    pmv: 'Prosthetic mitral valve',
    pmr: 'Prosthetic mitral regurgitation',
    ptv: 'Prosthetic tricuspid valve'
  };
  const lc = w => (/^[A-Z]{2}/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1)); // keeps 'LV', 'AS'
  const key = st => (st.d === 'valve' ? `valve:${st.valve}:${st.lesion}` : st.d === 'aorta' ? `aorta:${st.level}` : st.d);
  const label = st => {
    if (st.d === 'valve')
      return `${st.valve[0].toUpperCase() + st.valve.slice(1)} ${st.lesion === 'prosthesis' ? 'prosthesis' : st.lesion === 'structure' ? 'valve structure' : st.lesion}`;
    if (st.d === 'aorta') return { root: 'Aortic root', ascending: 'Ascending aorta', arch: 'Aortic arch', aorta: 'Aorta' }[st.level];
    return RT.DOMAINS[st.d].label;
  };
  const say = v =>
    ({
      normal: 'normal',
      small: 'small',
      dilated: 'dilated (no grade)',
      reduced: 'reduced (no grade)',
      elevated: 'elevated (no grade)',
      lvh: 'LVH (no grade)',
      remodelling: 'concentric remodelling',
      eccentric_lvh: 'eccentric LVH',
      lvh_mild: 'mild LVH',
      lvh_moderate: 'moderate LVH',
      lvh_severe: 'severe LVH',
      septal: 'septal hypertrophy',
      hyperdynamic: 'hyperdynamic',
      low_normal: 'low normal',
      abnormal: 'abnormal (no grade)',
      grade1: 'grade 1',
      grade2: 'grade 2',
      grade3: 'grade 3',
      indeterminate: 'indeterminate',
      borderline: 'borderline',
      not_assessed: 'not assessed',
      intermediate: 'intermediate',
      absent: 'absent',
      present: 'present',
      no_significant: 'no significant disease'
    })[v] ||
    WORD[v] ||
    v;
  const WORST = { green: 0, grey: 0, yellow: 1, red: 2 };
  const worse = (a, b) => (WORST[b] > WORST[a] ? b : a);

  /* ---------- the measured side, from the engine's own results ---------- */
  function measuredSide(r, rows, V) {
    const row = k => rows.find(x => x.key === k);
    const grp = k => r.groups.find(g => g.key === k);
    const item = (k, id) => {
      const g = grp(k);
      return g ? g.items.find(i => i.id === id) : null;
    };
    const graded = it => it && it.status === 'graded' && it.grades && it.grades.length;
    // Atul (Dec 12): "borderline" in the text agrees when the measurement is above the upper limit of normal by no more than 5%
    // (EchoGuide's own band; ASE's tables have no borderline grade). The upper limit is the one the engine graded against.
    const BAND = 0.05;
    const ulnOf = it => {
      if (!it) return null;
      if (it.uln != null && isFinite(Number(it.uln))) return Number(it.uln);
      const u = /(?:–|<)\s*([\d.]+)/.exec(it.normal || '');
      return u ? Number(u[1]) : null;
    };
    const inBand = it => {
      const u = ulnOf(it);
      return u && typeof it.value === 'number'
        ? { uln: u, unit: it.unit || '', ok: it.value > u - 1e-9 && it.value <= u * (1 + BAND) + 1e-9 }
        : null;
    };
    const fromRow = (k, extra) => {
      const x = row(k);
      if (!x || x.tone === 'na') return null;
      const o = { word: x.word, detail: x.detail, group: x.group, k };
      if (x.main) o.main = x.main; // the row's deciding measurements in one line (RV function: TAPSE, S′, FAC)
      // Atul (Dec 13): a measurement between two printed ranges is on the boundary of both: either grade in the text agrees
      if (x.between) return Object.assign(o, { set: x.between.map(g => RANK[g]), between: true });
      if (x.tone === 'warn') return Object.assign(o, { unclear: true }, extra ? extra(x) : {});
      if (x.tone === 'flag' && /^(Dilated LV$|Dilated [LR]V – not graded|Reduced RV function)/.test(x.word))
        return Object.assign(o, { any: true }); // dilated or reduced with no grade (contrast cut-off; two measurements with different grades)
      return Object.assign(o, { ord: RANK[x.tone] !== undefined ? RANK[x.tone] : 1, band: inBand(x.src) }, extra ? extra(x) : {});
    };
    const M = {};
    M.lv_size = (() => {
      const o = fromRow('lv_size');
      if (!o) return null;
      const src = item('lv', 'lvedv_i') || item('lv', 'lvidd');
      // (a low LVEDV/BSA with a normal LVIDd is already 'Normal' in the summary row, Atul Nov 26)
      if (o.unclear && src && src.status === 'below') {
        delete o.unclear;
        o.ord = -1;
        o.word = 'Below the normal range';
      }
      return o;
    })();
    M.lv_fn = (() => {
      const it = item('lv', 'lvef');
      const o = fromRow('lv_fn');
      if (!o) return null;
      if (it && it.status === 'above') {
        delete o.unclear;
        o.ord = -1;
        o.word = 'Above the normal range (hyperdynamic)';
      }
      if (it && it.hyper) o.hyper = true; // Atul (Dec 3): hyperdynamic counts as normal function
      if (it && typeof it.value === 'number') o.ef = it.value;
      return o;
    })();
    M.lv_wall = (() => {
      const o = fromRow('lv_wall');
      if (!o) return null;
      const w = o.word;
      o.cat = /remodelling/i.test(w)
        ? 'remodelling'
        : /Eccentric/i.test(w)
          ? 'eccentric'
          : /concentric LV hypertrophy/i.test(w)
            ? 'lvh'
            : /Increased linear wall/i.test(w)
              ? 'thick_walls'
              : o.unclear
                ? null
                : o.ord === 0
                  ? 'normal'
                  : 'thick';
      if (o.cat === 'lvh' && !/^(Mild|Moderate|Severe)/.test(w)) o.any = true;
      return o;
    })();
    M.lv_dd = (() => {
      const d = item('dia', 'dd_grade');
      if (!d) return null;
      const o = { word: d.message || d.shown || d.warnText || '', detail: '', group: 'dia', k: 'lv_dd' }; // Nov 27: warnText, so "grade undetermined" isn't blank
      if (graded(d)) {
        const m = /Grade (\d)/.exec(d.message || '');
        o.ord = m ? Number(m[1]) : 0;
      } else if (/undetermined/i.test((d.shown || '') + ' ' + (d.warnText || ''))) {
        o.any = true;
        o.word = 'Diastolic dysfunction – grade undetermined';
      } else {
        o.unclear = true;
        if (/Insufficient measurements/i.test(d.warnText || d.message || '')) o.insufficient = true;
      }
      return o;
    })();
    M.lap = (() => {
      const l = item('dia', 'dd_lap');
      if (!l) return null;
      return { word: l.message, detail: '', group: 'dia', k: 'lap', ord: l.shown === 'Normal' ? 0 : 2, lapAny: l.shown !== 'Normal' };
    })();
    M.rv_size = fromRow('rv_size');
    M.rv_fn = fromRow('rv_fn');
    M.la_size = fromRow('la_size');
    M.ra_size = fromRow('ra_size');
    M.aorta = {};
    for (const [lv, id] of [
      ['root', 'ao_sinus'],
      ['ascending', 'ao_asc']
    ]) {
      const it = item('aorta', id);
      if (!it) continue;
      M.aorta[lv] = graded(it)
        ? {
            ord: RANK[it.grades[0]],
            word: it.message,
            detail: `${it.shown} ${it.unit}${it.uln ? ` (ULN ${it.uln} cm)` : ''}`,
            value: it.value,
            band: inBand(it),
            group: 'aorta',
            k: 'aorta:' + lv
          }
        : {
            unclear: true,
            word: it.message || 'Not graded',
            detail: `${it.shown} ${it.unit}`,
            value: it.value,
            group: 'aorta',
            k: 'aorta:' + lv
          };
    }
    M.rvsp = (() => {
      const it = item('rv_function', 'rvsp');
      if (!it) return null;
      const o = {
        word: it.discrepancy
          ? 'Discrepancy: not graded'
          : graded(it)
            ? it.grades[0] === 'normal'
              ? 'Normal'
              : it.message
            : it.message || 'Not graded',
        detail: `${it.shown} mmHg`,
        value: it.value,
        group: 'rv_function',
        k: 'rvsp'
      };
      if (it.discrepancy) o.unclear = true;
      else if (graded(it)) o.ord = RANK[it.grades[0]];
      else o.unclear = true;
      // Atul (Nov 30): where the number comes from, for "the text says not assessed"
      const W = V || {},
        n = x => typeof x === 'number',
        r1 = x => String(Math.round(x * 10) / 10);
      const g = n(W.tr_pg) ? `TR gradient ${W.tr_pg}` : n(W.trv) ? `4 × ${W.trv}² = ${r1(4 * W.trv * W.trv)}` : '';
      const ra = n(W.rap) ? `RAP ${W.rap}` : n(W.ivc) ? 'RAP estimated from the IVC' : '';
      o.printed = n(W.rvsp);
      o.from = `${n(W.rvsp) ? 'the report has an RVSP of' : 'the measurements give an RVSP of'} ${it.shown} mmHg${g && ra ? ` (${g} + ${ra})` : ''}`;
      return o;
    })();
    M.ava = (() => {
      const it = item('av', 'ava_vti') || item('av', 'ava');
      return it && typeof it.value === 'number' ? it.value : null;
    })(); // for the AS summary line
    M.rap = (() => {
      const it = item('rv_function', 'rap') || item('ivc', 'rap_est');
      if (!it || typeof it.value !== 'number') return null;
      const cat = it.value <= 5 ? 'normal' : it.value < 15 ? 'intermediate' : 'elevated'; // Atul (Dec 3): only 15 or more is elevated
      return {
        word: `${it.value} mmHg (${cat})`,
        detail: it.how || '',
        value: it.value,
        cat,
        group: it.id === 'rap' ? 'rv_function' : 'ivc',
        k: 'rap'
      };
    })();
    // valves: the verdict of each valve group
    M.valve = {};
    for (const g of r.groups) {
      if (!/^v_/.test(g.key)) continue;
      const v = g.items.find(i => i.id.endsWith(':verdict'));
      if (!v) continue;
      const vk = v.id.split(':')[0],
        msg = v.message || v.warnText || v.shown || '';
      const first = (v.how || '').split(/(?<=\.)\s/)[0];
      const o = {
        word: msg,
        detail: first.length > 160 ? first.slice(0, 157).replace(/\s\S*$/, '') + '…' : first,
        group: g.key,
        k: 'valve:' + vk,
        title: VALVE_TITLE[vk] || g.title
      };
      // Atul (Dec 3): aortic and mitral stenosis show the measured values (not the list of parameter names per column)
      if (vk === 'as' || vk === 'ms') {
        const NAME = { av_vr: 'velocity ratio (DVI)' };
        const vals = g.items
          .filter(i => i.showVal && i.shown !== '' && i.shown != null)
          .map(i => {
            const id = i.id.split(':')[1],
              n = NAME[id] || (/^[A-Z][a-z]/.test(i.label) ? i.label.charAt(0).toLowerCase() + i.label.slice(1) : i.label);
            return `${n} ${i.shown}${i.unit ? ' ' + i.unit : ''}`;
          });
        if (vals.length) {
          o.detail = vals.join(', ');
          o.plain = true;
        }
      }
      if (v.described) {
        // Atul (Dec 13): regurgitation is described, never graded. One range → compared as that range, never red; several → unclear
        o.described = true;
        o.word = msg.replace(/^Not graded – /, '');
        if (!v.count) o.notEnough = true;
        else if (v.mixed) o.unclear = true;
        else {
          o.ord = RANK[v.dir];
          o.tentative = true;
        }
      } else if (graded(v)) o.ord = RANK[v.grades[0]] !== undefined ? RANK[v.grades[0]] : 1;
      else if (v.lean) {
        let m;
        if ((m = /^Consider (mild|moderate|severe)/i.exec(msg))) {
          o.ord = RANK[m[1].toLowerCase()];
          o.tentative = true;
        } else if ((m = /^Favours (mild|severe)/i.exec(msg))) {
          o.ord = RANK[m[1].toLowerCase()];
          o.tentative = true;
        } else if (/^No significant/i.test(msg)) {
          o.set = [0, 1];
          o.tentative = true;
        } else o.unclear = true;
      } else if (/disagree|discordant|clinical judgement/i.test(msg + ' ' + (v.how || ''))) o.unclear = true;
      else o.notEnough = true;
      M.valve[vk] = o;
    }
    // Atul (Dec 1): what the summary says each 'Not assessed' row needs, and the raw values, for "no correlating measurement"
    M.need = {};
    for (const x of rows) if (x.tone === 'na') M.need[x.key] = x.detail || '';
    M.V = V || {};
    // measurement flags the summary lists under "Other red flags" that no domain above covers
    M.flags = (() => {
      const x = row('flags');
      return x && x.tone !== 'normal' ? x : null;
    })();
    return M;
  }

  /* ---------- comparing one statement with one measured result ---------- */
  // returns { c: colour, why }
  function ordinal(tv, m, o) {
    o = o || {};
    if (!m) return { c: 'grey', why: 'Nothing measured to compare with.' };
    if (m.notEnough) return { c: 'grey', why: 'Not enough measurements for the calculator to grade it.' };
    if (m.unclear) return { c: 'yellow', why: 'The calculator could not grade the measurements (see its result).' };
    const tAny = ANY.has(tv),
      tOpp = OPP.has(tv),
      t = TXT[tv];
    if (m.described && !tAny && !tOpp && t !== undefined) {
      // no grade to contradict: the same range agrees, anything else asks for a look (yellow), however far apart
      const tt = t === 0.25 ? 0 : t; // Atul (Dec 13): none or trace in the text against findings in any range is yellow
      return Math.abs(tt - m.ord) <= 0.5
        ? { c: 'green', why: `Agrees with the measured range (${m.word}). EchoGuide does not grade regurgitation.` }
        : { c: 'yellow', why: `The text says ${say(tv)}; the measurements have ${m.word}. EchoGuide does not grade regurgitation: check.` };
    }
    const mAny = !!m.any,
      mOpp = m.ord !== undefined && m.ord < 0,
      mo = m.ord;
    // opposite directions
    if ((tOpp && (mAny || mo >= 1)) || (mOpp && (tAny || t >= 1))) return { c: 'red', why: 'Opposite directions.' };
    if (tOpp)
      return mOpp
        ? { c: 'green', why: 'Agrees.' }
        : { c: 'yellow', why: `The text says ${say(tv)}; the measurement is within the normal range.` };
    if (mOpp)
      return t === 0
        ? { c: 'yellow', why: 'The measurement is outside the normal range in the other direction; the tables don’t grade it.' }
        : { c: 'red', why: 'Opposite directions.' };
    if (m.set) {
      // e.g. AS "mild column, which includes normal valves"
      const d = tAny ? 0 : Math.max(0, Math.min(...m.set.map(s => Math.abs((t === 0.25 ? 0.5 : t) - s))) - (t === 0.25 ? 0.5 : 0));
      if (m.between && tAny && m.set.includes(0))
        return { c: 'yellow', why: 'The text says abnormal with no grade; the measurement is on the boundary of normal and mild.' };
      if (m.between)
        return d === 0
          ? {
              c: 'green',
              why: tAny
                ? 'Agrees: the text gives no grade, and the measurement is on the boundary of two abnormal grades.'
                : 'Agrees: the measurement is on the boundary of two grades, and the text gives one of them.'
            }
          : d <= 1
            ? { c: 'yellow', why: 'One grade apart from the boundary the measurement is on.' }
            : { c: 'red', why: 'Two or more grades apart.' };
      return d === 0
        ? { c: 'green', why: 'Agrees (the calculator groups normal and mild together here).' }
        : d <= 1
          ? { c: 'yellow', why: 'One grade apart from the calculator’s range.' }
          : { c: 'red', why: 'Two or more grades apart.' };
    }
    if (tAny)
      return mAny || mo >= 1
        ? { c: 'green', why: 'Agrees (the text gives no grade).' }
        : mo === 0.5
          ? { c: 'green', why: 'Agrees: borderline dilated counts as dilated (the text gives no grade).' }
          : { c: 'red', why: 'The text says abnormal; the measurement is normal.' }; // Atul (Nov 26): "dilated" encompasses borderline dilated
    if (mAny)
      return t >= 1
        ? { c: 'green', why: 'Agrees (the calculator gives no grade).' }
        : { c: m.tentative ? 'yellow' : 'red', why: 'The text says normal; the measurement is abnormal.' };
    // Atul (Nov 24): valves (definitive grades) are strict: any grade difference is red, except trace in the text vs mild measured (yellow)
    if (o.valve && !m.tentative) {
      const ws = WORD[tv] || tv,
        wm = m.word;
      if (t === 0.25)
        return mo === 0
          ? { c: 'green', why: 'Agrees.' }
          : mo === 1
            ? { c: 'yellow', why: 'Trace in the text; mild by the measurements.' }
            : { c: 'red', why: `Different grade: text ${ws}, measured ${lc(wm)}.` };
      return t === mo ? { c: 'green', why: 'Agrees.' } : { c: 'red', why: `Different grade: text ${ws}, measured ${lc(wm)}.` };
    }
    let tt = t;
    if (tt === 0.25) tt = mo >= 1 ? 1 : 0; // trace counts with mild when the table's mild column includes it
    const d = Math.abs(tt - mo);
    if (d > 0 && (mo === 0.5 || tt === 0.5)) return { c: 'yellow', why: mo === 0.5 ? '' : 'The text says borderline.' };
    if (d < 0.75) return d === 0 ? { c: 'green', why: 'Agrees.' } : { c: 'green', why: 'Agrees (within half a grade).' };
    const normalVsAbn = (tt === 0) !== (mo === 0) && mo !== 0.5 && tt !== 0.5;
    if (m.tentative)
      return d >= 2
        ? { c: 'red', why: `Two or more grades apart (the calculator's grade is tentative: ${m.word}).` }
        : { c: 'yellow', why: `One grade apart; the calculator's grade is tentative (${m.word}).` };
    if (normalVsAbn && !o.lenient)
      return {
        c: 'red',
        why: tt === 0 ? 'The text says normal; the measurement is abnormal.' : 'The text says abnormal; the measurement is normal.'
      };
    if (d >= 2) return { c: 'red', why: 'Two or more grades apart.' };
    return { c: 'yellow', why: mo === 0.5 || tt === 0.5 ? 'Borderline.' : 'One grade apart.' };
  }
  // Atul (Nov 24): LVEF and RVSP numbers must match exactly (to catch typos): a single number equals the measurement at the precision
  // written (60 vs 60.4 agrees; 60 vs 61 doesn't); a range agrees when it includes the measurement. Anything else is red.
  const exact = (stated, measured, unit) => {
    const dp = Math.max(0, ...stated.map(x => (String(x).split('.')[1] || '').length)),
      f = 10 ** dp,
      m = Math.round(measured * f) / f;
    const ok =
      stated.length === 1
        ? m === stated[0]
        : (measured >= stated[0] && measured <= stated[stated.length - 1]) || (m >= stated[0] && m <= stated[stated.length - 1]);
    const s = `text ${stated.join('–')}${unit} vs measured ${Math.round(measured * 10) / 10}${unit}`;
    return ok ? { c: 'green', why: `Numbers agree (${s}).` } : { c: 'red', why: `Numbers differ (${s}); check for a typo.` };
  };
  // "LVEF greater than 55%" (Atul, Dec 2): agrees when the measured LVEF is above the number written
  const efNum = (st, ef) => {
    if (!st.gt) return exact(st.n, ef, '%');
    const s = `text greater than ${st.n[0]}% vs measured ${Math.round(ef * 10) / 10}%`;
    return ef > st.n[0] ? { c: 'green', why: `Numbers agree (${s}).` } : { c: 'red', why: `Numbers differ (${s}); check for a typo.` };
  };

  function wall(tv, m) {
    if (!m) return { c: 'grey', why: 'Nothing measured to compare with.' };
    if (m.unclear || !m.cat) return { c: 'yellow', why: 'The calculator could not grade the walls (see its result).' };
    if (tv === 'septal') return { c: 'grey', why: 'Septal hypertrophy isn’t graded by the calculator.' };
    const c = m.cat,
      G = { c: 'green', why: 'Agrees.' },
      Y = w => ({ c: 'yellow', why: w }),
      R = w => ({ c: 'red', why: w });
    const sevT = TXT[tv],
      sevM = c === 'lvh' && !m.any ? m.ord : c === 'thick' ? m.ord : null;
    switch (tv) {
      case 'normal':
        return c === 'normal'
          ? G
          : c === 'remodelling' || c === 'thick_walls'
            ? Y(`The calculator reports ${lc(m.word)} (no hypertrophy by mass index).`)
            : c === 'thick' && m.ord < 2
              ? Y('The walls are mildly thickened.')
              : R(`The calculator reports ${lc(m.word)}.`);
      // Atul (Nov 24): hypertrophy vs concentric remodelling (normal mass index) is red, either way round
      case 'remodelling':
        return c === 'remodelling'
          ? G
          : c === 'normal'
            ? R('The calculator reports normal geometry.')
            : c === 'lvh' || c === 'eccentric'
              ? R(`The calculator reports ${lc(m.word)} (increased LV mass index), not remodelling.`)
              : Y(`The calculator reports ${lc(m.word)}.`);
      case 'eccentric_lvh':
        return c === 'eccentric'
          ? G
          : c === 'normal' || c === 'remodelling' || c === 'thick_walls'
            ? R(`The calculator reports ${lc(m.word)}${c === 'remodelling' ? ' (normal LV mass index)' : ''}.`)
            : Y(`The calculator reports ${lc(m.word)}.`);
      // Atul (Nov 30): hypertrophy in the text with a normal LV mass index (thick linear walls only) is red
      case 'lvh':
        return c === 'lvh' || c === 'eccentric' || c === 'thick'
          ? { c: 'green', why: 'Agrees (the text gives no grade).' }
          : c === 'normal'
            ? R('The calculator reports normal wall thickness and geometry.')
            : c === 'thick_walls'
              ? R(`The calculator reports ${lc(m.word)}, not hypertrophy.`)
              : c === 'remodelling'
                ? R(`The calculator reports ${lc(m.word)} (normal LV mass index), not hypertrophy.`)
                : Y(`The calculator reports ${lc(m.word)}.`);
      default: // graded LVH
        if (c === 'normal') return R('The calculator reports normal wall thickness and geometry.');
        if (c === 'remodelling') return R(`The calculator reports ${lc(m.word)} (normal LV mass index), not hypertrophy.`);
        if (c === 'thick_walls') return R(`The calculator reports ${lc(m.word)}, not hypertrophy.`);
        if (sevM === null || sevM === undefined)
          return c === 'lvh' || c === 'eccentric'
            ? { c: 'green', why: 'Agrees (the calculator gives no grade).' }
            : Y(`The calculator reports ${lc(m.word)}.`);
        {
          const d = Math.abs(sevT - sevM);
          return d === 0 ? G : d === 1 ? Y('One grade apart.') : R('Two or more grades apart.');
        }
    }
  }

  /* Atul (Dec 1, 2026): a statement that sizes a chamber or the aorta, or gives an RVSP, with no correlating measurement is yellow,
     not grey: a template can call the ascending aorta normal on a study where it wasn't measured. Not red, because visual sizing
     is legitimate. When a correlating value was entered but couldn't be graded, the row stays grey and says what's missing. */
  const NOCORR = {
    lv_size: [['lvedv', 'lvedv_i', 'lvidd', 'lvidd_i'], 'LV diastolic volume or diameter', 'lv'],
    rv_size: [['rv_basal', 'rv_basal_i', 'rv_mid', 'rv_3d_edv', 'rv_3d_edv_i'], 'RV diameter or 3D RV volume', 'rv_size'],
    la_size: [['lav', 'lavi'], 'LA volume', 'la'],
    ra_size: [['rav', 'ravi_disks', 'ravi_al', 'ra_major', 'ra_minor', 'ra_area', 'ra_3d_esvi'], 'RA volume, area or dimension', 'ra'],
    'aorta:root': [['ao_sinus'], 'aortic root diameter', 'aorta'],
    'aorta:ascending': [['ao_asc'], 'ascending aorta diameter', 'aorta'],
    'aorta:aorta': [['ao_sinus', 'ao_asc'], 'aortic root or ascending aorta diameter', 'aorta'],
    rvsp: [['rvsp', 'trv', 'tr_pg'], 'RVSP or TR velocity', 'rv_function']
  };
  function noCorr(st, M, k) {
    const [ids, what, group] = NOCORR[k],
      V = M.V || {};
    if (ids.some(id => typeof V[id] === 'number')) {
      const need = M.need[k] || (k === 'rvsp' ? 'An RVSP needs a TR velocity or gradient with an RA pressure (or IVC).' : '');
      return {
        c: 'grey',
        why: `Measured, but the calculator couldn’t grade it${need ? `: ${need.charAt(0).toLowerCase() + need.slice(1).replace(/\.?$/, '.')}` : '.'}`
      };
    }
    const unit = k === 'rvsp' ? ' mmHg' : k.startsWith('aorta') ? (st.n && st.n[0] > 10 ? ' mm' : ' cm') : '';
    const why =
      st.n && st.n.length
        ? `No correlating measurement: the text gives ${st.n.join('–')}${unit}, but the measurements have no ${what}.`
        : /\d/.test(st.q || '')
          ? `No correlating measurement: the text gives a number, but the measurements have no ${what}.`
          : `No correlating measurement: the measurements have no ${what}. It may be a visual assessment: check it was assessed.`;
    return { c: 'yellow', why, m: { word: 'Not in the measurements', detail: '', group }, nocorr: true };
  }

  // Atul (Dec 12): "borderline" against the measurements. Agrees at the aorta's own borderline (exactly the upper limit) and when the
  // measurement is above the upper limit by no more than 5% (EchoGuide's band); one grade beyond, or normal, is yellow; moderate or
  // severe is red.
  function borderline(m) {
    if (!m || m.unclear || m.notEnough || m.any || m.ord === undefined || m.ord < 0) return null;
    const pct = m.band
      ? ` (upper limit ${m.band.uln}${m.band.unit ? ' ' + m.band.unit : ''}; EchoGuide’s borderline band is up to 5% above it)`
      : '';
    if (m.ord === 0.5) return { c: 'green', why: 'Agrees.' };
    if (m.ord === 0) return { c: 'yellow', why: 'The text says borderline; the measurement is within the normal range.' };
    if (m.ord === 1 && m.band && m.band.ok) return { c: 'green', why: `Agrees: within 5% above the upper limit${pct}.` };
    if (m.ord === 1) return { c: 'yellow', why: `The text says borderline; the measurement is more than 5% above the upper limit${pct}.` };
    return { c: 'red', why: `The text says borderline; the measurement is ${String(m.word || '').toLowerCase()}.` };
  }
  function compareOne(st, M) {
    const v = st.v;
    if (NOCORR[st.d] && st.d !== 'rvsp' && !M[st.d]) return noCorr(st, M, st.d);
    if (st.d === 'rvsp' && v !== 'not_assessed' && !M.rvsp) return noCorr(st, M, 'rvsp');
    if (st.d === 'aorta' && st.level !== 'arch' && !(st.level === 'aorta' ? M.aorta.root || M.aorta.ascending : M.aorta[st.level]))
      return noCorr(st, M, 'aorta:' + st.level);
    switch (st.d) {
      case 'lv_size':
      case 'rv_size':
      case 'la_size':
      case 'ra_size':
      case 'rv_fn':
      case 'lv_dd': {
        // Atul (Dec 3): "indeterminate diastolic function" agrees when the measurements are insufficient to assess it
        // (the calculator's "Insufficient measurements to assess", or no diastolic measurements at all)
        if (st.d === 'lv_dd' && v === 'indeterminate' && (!M.lv_dd || M.lv_dd.insufficient))
          return {
            c: 'green',
            why: M.lv_dd
              ? 'Agrees: the calculator has insufficient measurements to assess diastolic function.'
              : 'Agrees: no diastolic measurements to assess it.',
            m: M.lv_dd
          };
        const bl = v === 'borderline' && /_size$/.test(st.d) ? borderline(M[st.d]) : null;
        if (bl) return Object.assign(bl, { m: M[st.d] });
        const res = ordinal(v === 'indeterminate' ? 'abnormal' : v, M[st.d]);
        // Atul (Nov 30): LV size one grade apart is red (e.g. "mildly dilated" vs moderately enlarged LVEDV/BSA)
        if (st.d === 'lv_size' && res.c === 'yellow' && /one grade apart/i.test(res.why)) res.c = 'red';
        return Object.assign(
          res,
          { m: M[st.d] },
          v === 'indeterminate' && M[st.d] && !M[st.d].any ? { c: 'yellow', why: 'The text calls it indeterminate.' } : {}
        );
      }
      case 'lv_fn': {
        const m = M.lv_fn;
        if (v === 'number') {
          // Atul (Nov 26): a sentence giving only the LVEF number is compared by its number alone
          if (!st.n || !m || typeof m.ef !== 'number') return { c: 'grey', why: 'Nothing measured to compare with.', m };
          return Object.assign(efNum(st, m.ef), { m });
        }
        let res = ordinal(v === 'low_normal' ? 'normal' : v, m);
        if (v === 'low_normal' && m && m.ord === 1)
          res = { c: 'yellow', why: 'Low normal in the text; mildly reduced by the measurement.' };
        if (v === 'hyperdynamic' && m && m.ord === 0)
          res = m.hyper
            ? { c: 'green', why: 'Agrees.' }
            : { c: 'yellow', why: 'Hyperdynamic in the text; LVEF is within the normal range.' };
        else if (m && m.hyper && res.c === 'green') res = { c: 'green', why: 'Agrees: EchoGuide counts hyperdynamic as normal function.' };
        if (st.n && m && typeof m.ef === 'number') {
          const nr = efNum(st, m.ef);
          res = { c: worse(res.c, nr.c), why: (res.c === 'green' ? '' : res.why + ' ') + nr.why };
        }
        return Object.assign(res, { m });
      }
      case 'lv_wall':
        return Object.assign(wall(v, M.lv_wall), { m: M.lv_wall });
      case 'lap': {
        const m = M.lap;
        if (!m) return { c: 'grey', why: 'Nothing measured to compare with.', m };
        if (v === 'indeterminate') return { c: 'yellow', why: 'The text calls it indeterminate.', m };
        return Object.assign((v === 'elevated') === !!m.lapAny ? { c: 'green', why: 'Agrees.' } : { c: 'red', why: 'Different.' }, { m });
      }
      case 'aorta': {
        const A = M.aorta,
          lv = st.level,
          cands =
            lv === 'root' || lv === 'ascending' ? [A[lv]].filter(Boolean) : lv === 'arch' ? [] : [A.root, A.ascending].filter(Boolean);
        if (!cands.length)
          return { c: 'grey', why: lv === 'arch' ? 'The calculator has no aortic arch measurement.' : 'Nothing measured to compare with.' };
        const m = cands.filter(x => !x.unclear).sort((a, b) => b.ord - a.ord)[0] || cands[0];
        let res = (v === 'borderline' && borderline(m)) || ordinal(v, m, {});
        // Atul (Nov 24): diameters agree when both round to the same whole millimetre (41.4 and 41.3 agree; 41.1 and 41.8 don't)
        if (st.n && typeof m.value === 'number') {
          const mm = st.n.map(x => Math.round(x > 10 ? x : x * 10)),
            mv = Math.round(m.value * 10),
            ok = mv >= mm[0] && mv <= mm[mm.length - 1];
          const nr = {
            c: ok ? 'green' : 'red',
            why: `Diameters ${ok ? 'agree' : 'differ'} to the millimetre (text ${st.n.join('–')}, measured ${m.value} cm)${ok ? '' : '; check for a typo'}.`
          };
          res = { c: worse(res.c, nr.c), why: (res.c === 'green' ? '' : res.why + ' ') + nr.why };
        }
        return Object.assign(res, { m });
      }
      case 'rvsp': {
        const m = M.rvsp;
        // Atul (Nov 30): flagged only when the report itself prints an RVSP; one EchoGuide could calculate (often from a small TR signal)
        // doesn't contradict "insufficient TR"
        if (v === 'not_assessed') {
          if (m && m.printed) return { c: 'yellow', why: `The text says not assessed, but ${m.from}.`, m };
          // Atul (Dec 3, replacing Nov 30): "insufficient TR to determine pulmonary pressure" while the report has a TR velocity (or TR gradient)
          // is yellow, and says what the RVSP would be: TR gradient (4V², or as printed) + RAP, with the numbers
          const W = M.V || {},
            n = x => typeof x === 'number',
            r1 = x => String(Math.round(x * 10) / 10);
          if (n(W.trv) || n(W.tr_pg)) {
            const vel = n(W.trv) ? `TR velocity of ${W.trv} m/s` : '',
              pg = n(W.tr_pg) ? W.tr_pg : 4 * W.trv * W.trv; // a printed gradient is used as printed (decision 63)
            const grad = n(W.tr_pg)
              ? `TR gradient ${r1(W.tr_pg)} mmHg (as printed${n(W.trv) ? `; 4 × ${W.trv}² = ${r1(4 * W.trv * W.trv)}` : ''})`
              : `TR gradient 4 × ${W.trv}² = ${r1(pg)} mmHg`;
            const rap = M.rap ? M.rap.value : null;
            const sum =
              m && n(m.value)
                ? `RVSP = ${grad}${rap != null ? ` + RAP ${rap} mmHg` : ''} = ${m.detail}`
                : rap != null
                  ? `RVSP = ${grad} + RAP ${rap} mmHg = ${Math.round(pg + rap)} mmHg`
                  : `RVSP = ${grad} + RA pressure (none in the measurements)`;
            return {
              c: 'yellow',
              why: `The text says not assessed, but the report has ${vel ? 'a ' + vel : 'a TR gradient'}: ${sum}.`,
              m: m || { word: vel || 'TR gradient', detail: `TR gradient ${r1(pg)} mmHg`, group: 'rv_function', k: 'rvsp' }
            };
          }
          return {
            c: 'green',
            why: m
              ? `Agrees: the report prints no RVSP (EchoGuide could calculate ${m.detail}${/\(/.test(m.from) ? ' from ' + m.from.replace(/^.*\((.*)\)$/, '$1') : ''}).`
              : 'Agrees (no RVSP in the measurements).'
          };
        }
        if (v === 'number') {
          // Atul (Nov 27): "The estimated RVSP is 32 mmHg" is compared by its number alone
          if (!st.n || !m || typeof m.value !== 'number') return { c: 'grey', why: 'Nothing measured to compare with.', m };
          return Object.assign(exact(st.n, m.value, ' mmHg'), { m });
        }
        let res = ordinal(v, m);
        if (st.n && m && typeof m.value === 'number') {
          const nr = exact(st.n, m.value, ' mmHg');
          res = { c: worse(res.c === 'grey' ? 'green' : res.c, nr.c), why: (res.c === 'green' ? '' : res.why + ' ') + nr.why };
        }
        return Object.assign(res, { m });
      }
      case 'rap': {
        const m = M.rap;
        if (!m) return { c: 'grey', why: 'Nothing measured to compare with.' };
        const order = ['normal', 'intermediate', 'elevated'],
          d = Math.abs(order.indexOf(v) - order.indexOf(m.cat));
        let res = d === 0 ? { c: 'green', why: 'Agrees.' } : { c: 'red', why: `Different: text ${v}, measured ${m.cat}.` }; // Atul (Nov 24): RAP exact
        if (st.n) {
          const nr = exact(st.n, m.value, ' mmHg');
          res = { c: worse(res.c, nr.c), why: (res.c === 'green' ? '' : res.why + ' ') + nr.why };
        }
        return Object.assign(res, { m });
      }
      case 'valve': {
        const vk = VKEY[`${st.valve}:${st.lesion}`],
          pk = PKEY[`${st.valve}:${st.lesion}`];
        if (st.lesion === 'sclerosis' || st.lesion === 'structure')
          return { c: 'grey', why: 'Valve structure isn’t graded by the calculator.' };
        if (st.lesion === 'prosthesis') {
          const pm = ['pav', 'pmv', 'ptv'].map(k => M.valve[k]).find(x => x && x.title.toLowerCase().includes(st.valve));
          return {
            c: 'grey',
            why: pm ? `Not compared automatically. The calculator says: ${pm.word}.` : 'Nothing measured to compare with.',
            m: pm
          };
        }
        const m = (vk && M.valve[vk]) || (pk && M.valve[pk]) || null;
        // Atul (Nov 27, report 17): mild AS in the text vs "no AS (aortic sclerosis column)" is unclear, not red: the sclerosis
        // and mild columns overlap at the normal end. Moderate or severe in the text stays red.
        if (vk === 'as' && v === 'mild' && m && m.ord === 0 && /sclerosis/i.test(m.word || ''))
          return {
            c: 'yellow',
            why: 'Unclear: the text says mild AS; the measurements are in the aortic sclerosis column (the sclerosis and mild columns overlap at the normal end).',
            m
          };
        return Object.assign(ordinal(v, m, { lenient: true, valve: true }), { m });
      }
      default:
        return { c: 'grey', why: 'Not compared with the measurements.' };
    }
  }

  /* ---------- the stoplight ---------- */
  function check(all, r, rows, V) {
    all = all.filter(s => !s.hide); // Dec 8: a limitation from the study quality section is kept for the summary only
    const M = measuredSide(r, rows, V),
      out = [];
    const add = o => out.push(Object.assign({ said: [], measured: null }, o));
    // stress findings (Atul, Nov 26): shown grey, never compared with the resting measurements or with resting statements
    const statements = all.filter(s => !s.stress);
    for (const st of all.filter(s => s.stress))
      add({
        key: 'stress:' + key(st),
        d: st.d,
        label: label(st) + ' (stress)',
        c: 'grey',
        why: 'Stress finding: not compared with the resting measurements.',
        said: [{ q: st.q, start: st.start, end: st.end, v: st.v, n: st.n, section: st.section }],
        measured: null
      });
    const byKey = new Map();
    for (const st of statements) {
      const k = key(st);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(st);
    }
    const ref = st => ({ q: st.q, start: st.start, end: st.end, v: st.v, n: st.n, section: st.section, by: st.by, skip: st.skip });
    const mref = m =>
      m
        ? Object.assign(
            { word: m.word, detail: m.detail || '', group: m.group },
            m.plain ? { plain: true } : {},
            m.main ? { main: m.main } : {}
          )
        : null;
    const INFO = new Set(['comparison', 'limitation', 'quality', 'rhythm', 'other']);

    for (const [k, list] of byKey) {
      const st0 = list[0];
      if (INFO.has(st0.d) || st0.d === 'global' || st0.d === 'valves_all') continue;
      // the text contradicting itself (e.g. findings say mild MR, conclusion says moderate MR)
      const vals = [...new Set(list.map(s => s.v))];
      for (const st of list) {
        const res = compareOne(st, M);
        add(
          Object.assign(
            { key: k, d: st.d, label: label(st), c: res.c, why: res.why, said: [ref(st)], measured: mref(res.m) },
            res.nocorr ? { nocorr: true } : {}
          )
        );
      }
      if (vals.length > 1) {
        const ords = vals.map(v => (ANY.has(v) ? null : TXT[v])).filter(x => x !== undefined && x !== null);
        const conflict =
          (ords.length > 1 && Math.max(...ords) - Math.min(...ords) >= 0.75) ||
          (vals.includes('normal') && vals.some(v => ANY.has(v) || OPP.has(v))) ||
          (vals.some(v => OPP.has(v)) && vals.some(v => ANY.has(v) || TXT[v] >= 1));
        if (conflict)
          add({
            key: k,
            d: st0.d,
            label: label(st0),
            c: 'red',
            why: `The text says different things: ${vals.map(say).join(' vs ')}.`,
            said: list.map(ref),
            self: true
          });
      }
    }
    // "Normal echocardiogram" / "all valves normal / no significant valve disease"
    const glob = statements.filter(s => s.d === 'global'),
      vall = statements.filter(s => s.d === 'valves_all');
    const abn = [];
    for (const d of ['lv_size', 'lv_fn', 'lv_wall', 'lv_dd', 'rv_size', 'rv_fn', 'la_size', 'ra_size', 'rvsp']) {
      const m = M[d];
      if (!m) continue;
      if (m.any || (m.ord !== undefined && m.ord !== 0) || (d === 'lv_wall' && m.cat && m.cat !== 'normal'))
        abn.push({ d, m, label: RT.DOMAINS[d].label, sig: m.any || m.ord >= 2 || (d === 'lv_wall' && /hypertrophy/i.test(m.word)) });
    }
    for (const lv of ['root', 'ascending']) {
      const m = M.aorta[lv];
      if (m && m.ord > 0) abn.push({ d: 'aorta:' + lv, m, label: lv === 'root' ? 'Aortic root' : 'Ascending aorta', sig: m.ord >= 1 });
    }
    const vabn = Object.entries(M.valve)
      .filter(([, m]) => (m.ord || 0) >= 1)
      .map(([vk, m]) => ({ vk, m, sig: m.ord >= 2 }));
    for (const st of glob) {
      const bad = abn.concat(vabn.map(x => ({ d: 'valve:' + x.vk, m: x.m, label: x.m.title, sig: x.sig })));
      if (!bad.length)
        add({
          key: 'global',
          d: 'global',
          label: 'Whole study',
          // Atul, Dec 13, 2026: never green: measurements alone can't confirm a normal study; it is a statement without a measurement
          c: 'grey',
          why: 'A statement about the whole study: measurements alone cannot confirm it. No abnormal result among the measurements entered.',
          said: [ref(st)]
        });
      for (const b of bad)
        add({
          key: 'global',
          d: 'global',
          label: `Whole study: ${b.label}`,
          c: b.m.ord === 0.5 ? 'yellow' : 'red',
          why: `The text calls the study normal; the calculator reports ${lc(b.m.word)}.`,
          said: [ref(st)],
          measured: mref(b.m)
        });
    }
    for (const st of vall) {
      const bad = vabn.filter(x => (st.v === 'normal' ? true : x.sig));
      const unc = Object.entries(M.valve).filter(([, m]) => m.unclear);
      if (!bad.length)
        add({
          key: 'valves_all',
          d: 'valves_all',
          label: 'All valves',
          // Atul, Dec 13, 2026: never green ("measurements alone can never verify"): grey, a statement without a measurement
          c: unc.length ? 'yellow' : 'grey',
          why: unc.length
            ? `The calculator couldn't grade: ${unc.map(([, m]) => m.title).join(', ')}.`
            : Object.keys(M.valve).length
              ? 'A statement about all the valves: measurements alone cannot confirm it. No valve graded moderate or more among the measurements entered.'
              : 'A statement about all the valves: there are no valve measurements to compare with.',
          said: [ref(st)]
        });
      for (const b of bad)
        add({
          key: 'valves_all',
          d: 'valves_all',
          label: `All valves: ${b.m.title}`,
          c: b.m.tentative || !b.sig ? 'yellow' : 'red',
          why: `The text says ${say(st.v)}; the calculator reports ${b.m.word}.`,
          said: [ref(st)],
          measured: mref(b.m)
        });
    }
    // measured abnormal but not mentioned in the text
    if (!glob.length) {
      const said = new Set(statements.map(key));
      for (const a of abn) {
        if (said.has(a.d) || ((a.d === 'aorta:root' || a.d === 'aorta:ascending') && said.has('aorta:aorta'))) continue;
        add({
          key: a.d,
          d: a.d.split(':')[0],
          label: a.label,
          c: a.m.ord === 0.5 ? 'yellow' : 'red',
          why:
            a.m.ord === 0.5
              ? 'Borderline in the measurements, not mentioned in the text.'
              : 'Abnormal in the measurements, not mentioned in the text.',
          missing: true,
          measured: mref(a.m)
        });
      }
      if (!vall.length)
        for (const x of vabn) {
          const mentioned = statements.some(
            s => s.d === 'valve' && (VKEY[`${s.valve}:${s.lesion}`] === x.vk || PKEY[`${s.valve}:${s.lesion}`] === x.vk)
          );
          // a prosthesis stated in the text: the native-valve stenosis table doesn't apply, so its grade isn't "missing"
          const prosth =
            (x.vk === 'as' || x.vk === 'ms') &&
            statements.some(
              s => s.d === 'valve' && s.lesion === 'prosthesis' && s.valve === (x.vk === 'as' ? 'aortic' : 'mitral') && s.v !== 'none'
            );
          if (!mentioned && !prosth)
            add({
              key: 'valve:' + x.vk,
              d: 'valve',
              label: x.m.title,
              c: 'red',
              why: 'Graded abnormal by the calculator, not mentioned in the text.',
              missing: true,
              measured: mref(x.m)
            });
        }
      // flags the text already covers (e.g. an RVSP the text grades) are left out
      const COVER = [
        [/^(RVSP|TR velocity)/, 'rvsp'],
        [/^Estimated RA pressure/, 'rap'],
        [/^PA diameter/, 'pa']
      ];
      const left = M.flags ? M.flags.detail.split(' · ').filter(f => !COVER.some(([re, d]) => re.test(f) && said.has(d))) : [];
      if (left.length)
        add({
          key: 'flags',
          d: 'flags',
          label: 'Flagged by the calculator',
          c: 'yellow',
          why: 'Flagged by the calculator; check whether the text needs to mention it.',
          missing: true,
          measured: { word: left.length === 1 ? '1 found' : `${left.length} found`, detail: left.join(' · '), group: M.flags.group }
        });
    }
    // statements with nothing to compare (effusion, wall motion, comparison, other findings…)
    const notes = statements
      .filter(s => INFO.has(s.d))
      .map(st => ({
        key: key(st),
        d: st.d,
        label: label(st),
        c: 'grey',
        why:
          st.d === 'comparison'
            ? 'Comparison statement.'
            : st.d === 'limitation'
              ? 'Study limitation.'
              : st.d === 'quality'
                ? 'Study quality.'
                : st.d === 'rhythm' && st.v !== 'af'
                  ? 'Rhythm.'
                  : st.d === 'rhythm' && st.v === 'af'
                    ? V && V.rhythm_af === 1
                      ? 'The calculator is set to atrial fibrillation: the diastolic grading chart is not applied.'
                      : 'Atrial fibrillation in the text; the calculator is set to no atrial fibrillation.'
                    : 'Not compared with the measurements.',
        said: [ref(st)],
        info: true
      }));
    // the same finding stated twice with the same result (e.g. in the findings and again in the conclusion) is one row with both quotes
    for (let i = 0; i < out.length; i++)
      for (let j = out.length - 1; j > i; j--) {
        const a = out[i],
          b = out[j];
        if (a.key === b.key && a.c === b.c && a.why === b.why && !a.missing && !b.missing && !a.self && !b.self && a.label === b.label) {
          a.said = a.said.concat(b.said);
          out.splice(j, 1);
        }
      }
    const ORD = { red: 0, yellow: 1, green: 2, grey: 3 };
    out.sort((a, b) => ORD[a.c] - ORD[b.c]);
    const counts = { green: 0, yellow: 0, red: 0, grey: 0 };
    for (const x of out) counts[x.c]++;
    return { rows: out, notes, counts, M };
  }

  const api = { check, measuredSide, compareOne, key, label, say, _shared: { TXT, WORD, key } }; // for calc/summary-statements.js (physician page)
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoStoplight = api;
})(typeof window !== 'undefined' ? window : this);
