/* Echo Stoplight, physician page only: summary statements built from the approved report text (Atul, Nov 24, 2026;
   moved out of calc/stoplight.js on Dec 4, 2026 so /stoplight/ ships only what it uses).
   Follows the ASE 2025 reporting guideline's summary order and keeps the author's own words. Fixed code only; it grades
   nothing (grades come from calc/engine.js through calc/stoplight.js's check()).
   Works in the browser (window.EchoSummaryStatements, after calc/stoplight.js) and Node (module.exports). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const SL = node ? require('./stoplight.js') : root.EchoStoplight;
  const { TXT, WORD, key } = SL._shared;
  const ORD_ADV = { 1: 'mildly', 2: 'moderately', 2.5: 'moderately to severely', 3: 'severely' };
  const NOTCRIT = /\b(?:LV|left ventricular|ventricular) mass\b|mass index/i;
  const CRIT =
    /\bcritical\b|tamponade|dissection|thromb|vegetation|abscess|rupture|pseudoaneurysm|free[- ]wall|intramural haematoma|intramural hematoma|mobile mass|\bmass\b|dehiscence/i;

  // Atul (Nov 24): negative "other" findings ("No inter-atrial shunt…", "No LV thrombus") stay out of the impression
  const NEG =
    /^\s*(?:there (?:is|are|was|were) )?(?:no|not|without|absent|negative for|free of)\b|\bno (?:[\w-]+ ){0,3}(?:evidence|signs?) of\b|\bwith no (?:[\w-]+ ){0,3}(?:shunt(?:ing)?|thrombus|mass|vegetations?|evidence)\b|\bnot (?:seen|visuali[sz]ed|detected|identified|demonstrated)\b/i;
  /* Dec 7 (Gemini review; Atul: "fix the no thrombus issue too"): "There is no thrombus." was written as "Critical finding: There is no
     thrombus." because the check above only knew "No …" at the very start. A finding word now counts only where it is not negated:
     the sentence is cut at commas, "and", ";" and "but"; in each part everything after "no", "there is no", "without", "not" … is
     negated ("… not seen" negates the whole part), and a short part after a negated one ("no thrombus, vegetation or mass") is
     negated with it. When unsure it counts as stated: a missed "no" shows a line the reader can delete; the opposite would hide a finding. */
  const PRE_NEG = /(?:^|\b)(?:there (?:is|are|was|were) )?(?:no|not|without|absent|negative for|free of)\b/i;
  const POST_NEG =
    /\bnot (?:seen|visuali[sz]ed|detected|identified|demonstrated|present|evident|appreciated)\b|\b(?:is|are|was|were) (?:absent|excluded)\b/i;
  const stated = (q, re) => {
    let prevNeg = false;
    for (const strong of String(q || '').split(
      /\s*(?:;|\bbut\b|\bhowever\b|\balthough\b|\bthough\b|\bwhile\b|\bwhereas\b|\bexcept\b)\s*/i
    )) {
      prevNeg = false;
      for (const part of strong.split(/\s*(?:,|\band\b)\s*/i)) {
        if (!part.trim()) continue;
        const pre = PRE_NEG.exec(part),
          words = part.trim().split(/\s+/).length;
        const all = POST_NEG.test(part) || (prevNeg && !pre && (/^\s*(?:or|nor)\b/i.test(part) || words <= 3));
        const from = all ? 0 : pre ? pre.index : Infinity;
        const g = new RegExp(re.source, re.flags.replace('g', '') + 'g');
        let m;
        while ((m = g.exec(part))) {
          if (m.index < from) return true;
          if (!m[0].length) g.lastIndex++;
        }
        prevNeg = all || !!pre;
      }
    }
    return false;
  };
  const isCrit = q => !NOTCRIT.test(q) && stated(q, CRIT);
  // Atul (Nov 24): a limitation goes in the impression only when the text says the study was limited (e.g. technically difficult), never "adequate quality"
  const KEEP_WORDS =
    /\b(?:ASD|VSD|PFO|atrial septal defect|ventricular septal defect|patent foramen ovale|shunt(?:ing)?|mass(?:es)?|thromb\w*|vegetations?|closure device|occluder|Amplatzer|Watchman|hypertrophic cardiomyopathy|HCM|amyloid\w*|sarcoid\w*|cardiomyopathy|non-?compaction|Takotsubo|LVOT obstruction|systolic anterior motion|SAM|apical aneurysm|pseudoaneurysm|coarctation)\b/i;
  const LEAD_WORDS = /\b(?:lead|leads|pacing wire|pacemaker wire|ICD wire)\b/i;
  const KEEP_OTHER = q =>
    (KEEP_WORDS.test(q) && !/\bLV mass\b|\bleft ventricular mass\b|\bmass index\b/i.test(q)) ||
    (LEAD_WORDS.test(q) &&
      /\b(?:mass|vegetation|thromb\w*|perforat\w*|dislodg\w*|malposition\w*|impinge\w*|interfer\w*|regurgitation|tethering|entrap\w*)\b/i.test(
        q
      ));
  const WM = /wall[- ]motion|\bRWMA\b|endocardi/i; // a limitation about wall motion belongs on the LV line
  const LIMITED =
    /technically (?:difficult|limited|challenging)|\b(?:difficult|limited|suboptimal|poor|challenging|inadequate|non-?diagnostic)\b/i;

  /* ---------- impression from the approved text (ASE 2025 reporting guideline, summary statement) ----------
     Order (ASE 2025, Report Summary Statement): critical findings first and labelled; LV and RV function; presence or absence of
     significant valve disease; other clinically important findings; comparison. Short statements that read on their own; one LVEF
     value, as a whole number; ASE terms ("trace", "dilated"); few abbreviations. Built only from what the approved text states. */
  function impression(allSt, ck, V, extra) {
    const statements = allSt.filter(s => !s.stress); // the summary statements describe the resting study (Atul, Nov 26)
    const M = ck ? ck.M : null;
    if (M && M.V) V = M.V; // the values the grading used: one outside its believable range is never quoted
    const pick = k => {
      let l = statements.filter(s => key(s) === k);
      const w = l.filter(s => s.v !== 'number');
      if (w.length) l = w;
      return l.find(s => s.conclusion) ? l.filter(s => s.conclusion).pop() : l.pop();
    };
    const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
    const sent = s => {
      s = cap(
        String(s)
          .trim()
          .replace(/\s+/g, ' ')
          .replace(/[.;,\s]+$/, '')
      );
      return s ? s + '.' : '';
    };
    // the grade the text gives, as an adverb. A range stays a range ("mildly to moderately dilated"; Atul, Dec 25): the author's own words
    const sevAdv = { mild: 'mildly', moderate: 'moderately', severe: 'severely' },
      adv = st => (st.lo ? sevAdv[st.lo] + ' to ' : '') + sevAdv[st.v],
      reduced = st => `${adv(st)} reduced systolic function`;
    const lines = [],
      crit = [],
      used = [],
      src = [],
      others = []; // others: what the summary carries beyond the ventricles and valves
    const take = st => st && used.push(st);
    const glob = pick('global');

    // critical findings (labelled, first)
    const tam = pick('tamponade');
    if (tam && tam.v === 'present') {
      crit.push('Critical finding: ' + sent(tam.q));
      take(tam);
    }
    for (const st of statements.filter(s => s.d === 'other' && isCrit(s.q))) {
      crit.push('Critical finding: ' + sent(st.q));
      take(st);
    }

    // left ventricle: structure before function
    const ls = pick('lv_size'),
      lw = pick('lv_wall'),
      lf = pick('lv_fn');
    const sizeP = st =>
      !st
        ? ''
        : st.v === 'normal'
          ? 'normal left ventricular size'
          : st.v === 'small'
            ? 'small left ventricular cavity'
            : st.v === 'dilated'
              ? 'dilated left ventricle'
              : `${adv(st)} dilated left ventricle`;
    const fnP = st =>
      !st
        ? ''
        : {
            normal: 'normal systolic function',
            hyperdynamic: 'hyperdynamic systolic function',
            low_normal: 'low normal systolic function',
            reduced: 'reduced systolic function',
            mild: reduced(st),
            moderate: reduced(st),
            severe: reduced(st)
          }[st.v];
    let ef = '';
    const lfs = lf && (lf.n ? lf : statements.filter(s => s.d === 'lv_fn' && s.n).pop()); // the conclusion may repeat the finding without its number
    const lfn = lfs && lfs.n;
    if (lfn) ef = `LVEF ${lfs.gt ? 'greater than ' : ''}${lfn.map(Math.round).join('–')}%`;
    else if (lf && M && M.lv_fn && typeof M.lv_fn.ef === 'number' && ck.rows.some(x => x.key === 'lv_fn' && x.c === 'green')) {
      ef = `LVEF ${Math.round(M.lv_fn.ef)}%`;
      src.push('LVEF from the measurements (the text gives no number)');
    }
    const lvLine = [];
    // Atul (Nov 24): size and systolic function first ("Mildly dilated left ventricle and normal systolic function (LVEF 55%)"),
    // then wall motion, diastolic function, and wall thickness as its own sentence at the end ("Normal wall thickness." / "Septal hypertrophy.")
    if (ls || lf) {
      [ls, lf].forEach(take);
      let s = '';
      const lw0 = lf && fnP(lf) ? lf : null; // "Biplane EF 56%" alone gives a number, not a word (Nov 30: crashed with no size statement)
      if (ls && lw0 && ls.v === 'normal' && lw0.v === 'normal') s = 'Normal left ventricular size and systolic function';
      else if (ls && lw0) s = `${sizeP(ls)} and ${fnP(lw0)}`;
      else if (ls) s = sizeP(ls);
      else if (lw0) s = fnP(lw0).replace('systolic function', 'left ventricular systolic function');
      if (s) lvLine.push(sent(s));
      if (ef) lvLine.push(sent(ef)); // Atul (Nov 27): the EF is its own sentence after the size/function sentence
    }
    // Atul (Nov 24): regional wall motion always goes on the left ventricle line, including "cannot comment on wall motion"
    const rw = pick('rwma');
    if (rw && (rw.v === 'present' || rw.v === 'not_assessed')) {
      lvLine.push(sent(rw.q));
      take(rw);
    }
    // Atul (Nov 30): when the text goes on to report wall motion ("No regional wall motion abnormalities", e.g. after contrast
    // improved suboptimal endocardial definition), the limitation was overcome and isn't a summary statement
    const wmDone = rw && (rw.v === 'none' || rw.v === 'present');
    for (const st of statements.filter(s => s.d === 'limitation' && WM.test(s.q))) {
      if (!wmDone && (!rw || rw.q !== st.q)) lvLine.push(sent(st.q));
      take(st);
    }
    const dd = pick('lv_dd'),
      lap = pick('lap');
    // Atul (Nov 30): grades worded "Grade I (mild) diastolic dysfunction" etc.
    // Atul (Nov 26, after the CJC Open 2026 consensus): no normal diastolic function, normal filling pressure, normal wall thickness or normal wall motion
    if (dd || lap) {
      const ddP =
        !dd || dd.v === 'normal'
          ? ''
          : {
              abnormal: 'diastolic dysfunction',
              grade1: 'Grade I (mild) diastolic dysfunction',
              grade2: 'Grade II (moderate) diastolic dysfunction',
              grade3: 'Grade III (severe) diastolic dysfunction',
              indeterminate: 'indeterminate diastolic function'
            }[dd.v];
      const lapP =
        !lap || lap.v === 'normal'
          ? ''
          : { elevated: 'elevated left ventricular filling pressure', indeterminate: 'indeterminate left ventricular filling pressure' }[
              lap.v
            ];
      if (ddP || lapP) lvLine.push(sent(ddP && lapP ? `${ddP} with ${lapP}` : ddP || lapP));
      take(dd);
      take(lap);
    }
    if (lw) take(lw);
    if (lw && lw.v !== 'normal') {
      // Atul (Nov 30): hypertrophy always says concentric or eccentric: the text's word, else the measured geometry
      let geo = /\beccentric\b/i.test(lw.q) ? 'eccentric' : /\bconcentric\b/i.test(lw.q) ? 'concentric' : '';
      if (!geo && /^lvh/.test(lw.v) && M && M.lv_wall) {
        geo = M.lv_wall.cat === 'lvh' ? 'concentric' : M.lv_wall.cat === 'eccentric' ? 'eccentric' : '';
        if (geo) src.push('hypertrophy geometry from the measurements');
      }
      const g = (geo ? geo + ' ' : '') + 'left ventricular hypertrophy',
        from = lw.lo ? lw.lo.slice(4) + ' to ' : '';
      lvLine.push(
        sent(
          {
            normal: 'normal wall thickness',
            remodelling: 'concentric left ventricular remodeling',
            lvh: g,
            lvh_mild: `mild ${g}`,
            lvh_moderate: `${from}moderate ${g}`,
            lvh_severe: `${from}severe ${g}`,
            eccentric_lvh: 'eccentric left ventricular hypertrophy',
            septal: 'septal hypertrophy'
          }[lw.v]
        )
      );
    }
    // Atul (Nov 30): a sigmoid septum goes on the left ventricle line in the text's own words (never "septal hypertrophy")
    for (const st of statements.filter(s => s.d === 'other' && /\bsigmoid\b/i.test(s.q) && !NEG.test(s.q))) {
      lvLine.push(sent(st.q));
      take(st);
    }
    if (lvLine.length) lines.push(lvLine.join(' ')); // Atul (Nov 24): all left ventricle findings on one line
    // right ventricle
    const rs = pick('rv_size'),
      rf = pick('rv_fn');
    // Atul (Dec 2): right ventricular hypertrophy goes on the right ventricle line, after size and function, in the text's own words
    const rvh = statements.filter(
      s => s.d === 'other' && /\bright ventricular hypertrophy\b|\bRVH\b|\bRV hypertrophy\b/i.test(s.q) && !NEG.test(s.q)
    );
    const rvhLine = rvh
      .filter((x, i, a) => a.findIndex(y => y.q.toLowerCase() === x.q.toLowerCase()) === i)
      .map(st => sent(st.q))
      .join(' ');
    rvh.forEach(take);
    if (rs || rf) {
      take(rs);
      take(rf);
      const rsP = !rs
        ? ''
        : rs.v === 'normal'
          ? 'normal right ventricular size'
          : rs.v === 'small'
            ? 'small right ventricle'
            : rs.v === 'dilated'
              ? 'dilated right ventricle'
              : `${adv(rs)} dilated right ventricle`;
      const rfP = !rf
        ? ''
        : {
            normal: 'normal systolic function',
            hyperdynamic: 'hyperdynamic systolic function',
            reduced: 'reduced systolic function',
            mild: reduced(rf),
            moderate: reduced(rf),
            severe: reduced(rf)
          }[rf.v];
      lines.push(
        sent(
          rs && rf && rs.v === 'normal' && rf.v === 'normal'
            ? 'Normal right ventricular size and systolic function'
            : rs && rf
              ? `${rsP} with ${rfP}`
              : rs
                ? rsP
                : rfP.replace('systolic function', 'right ventricular systolic function')
        ) + (rvhLine ? ' ' + rvhLine : '')
      );
    } else if (rvhLine) lines.push(rvhLine);
    // CJC Open 2026: "normal echocardiogram" alone isn't an adequate summary; restate it as LV and RV lines (the valves line follows)
    if (glob && !(ls || lf)) lines.unshift('Normal left ventricular size and systolic function.');
    if (glob && !(rs || rf)) lines.push('Normal right ventricular size and systolic function.');
    if (glob) take(glob);

    // atria (Atul, Nov 26): both on one line; line order LV, RV, atria, valves, aorta (Atul, Nov 27)
    const at = [
      ['la_size', 'left'],
      ['ra_size', 'right']
    ]
      .map(([k, side]) => {
        const st = pick(k);
        take(st);
        return st && st.v !== 'normal' ? { w: st.v === 'dilated' ? 'dilated' : adv(st) + ' dilated', side } : null;
      })
      .filter(Boolean);
    if (at.length) others.push(at.length === 2 ? 'atria' : `${at[0].side} atrium`);
    if (at.length === 2 && at[0].w === at[1].w) lines.push(sent(`${at[0].w} left and right atria`));
    else if (at.length) lines.push(sent(at.map(x => `${x.w} ${x.side} atrium`).join(' and ')));
    // valves (Atul, Nov 26): one line per valve, worst valve first. Stenosis is reported when mild or more, regurgitation when
    // mild-to-moderate or more; structure (bicuspid, prosthesis) leads the valve's line. Aortic sclerosis is never a summary line
    // (Atul, Nov 26: neither the ASE 2025 reporting guideline nor CJC Open 2026 lists it); it stays in the stoplight comparison.
    const VN = { aortic: 'aortic', mitral: 'mitral', tricuspid: 'tricuspid', pulmonic: 'pulmonic' };
    const lesions = [...new Set(statements.filter(s => s.d === 'valve').map(key))].map(pick);
    // the conclusion often repeats a lesion without its cause: take the cause from the findings' statement of the same lesion
    for (const st of lesions)
      if (!st.cause) {
        const c = statements.find(x => key(x) === key(st) && x.cause && x.v === st.v);
        if (c) st.cause = c.cause;
      }
    const byValve = {};
    for (const st of lesions) {
      take(st);
      (byValve[st.valve] = byValve[st.valve] || []).push(st);
    }
    const vlines = [];
    let critValve = false; // a critical stenosis is on its own line at the top
    for (const [vk, list] of Object.entries(byValve)) {
      const get = l => list.find(x => x.lesion === l);
      const ste = get('stenosis'),
        reg = get('regurgitation'),
        pro = get('prosthesis'),
        str = get('structure');
      const os = ste ? TXT[ste.v] : null,
        orr = reg ? TXT[reg.v] : null;
      const parts = []; // lesions to report
      let worst = 0;
      for (const [st, o, cut] of [
        [ste, os, 1],
        [reg, orr, 1.5]
      ]) {
        if (!st || o === undefined || o === null || o < cut) continue;
        // Atul (Nov 26): the cause in brackets for moderate or worse lesions, when the text states it ("Moderate mitral stenosis (rheumatic)")
        const cz =
          o >= 2 && st.cause && !(st.cause === 'bicuspid' && str && /bicuspid/i.test(str.q))
            ? ` (${st.cause.replace(/_/g, st.cause === 'lead_related' ? '-' : ' ')})`
            : '';
        let w = `${WORD[st.v]} ${VN[vk]} ${st.lesion}${cz}`;
        if (vk === 'aortic' && st.lesion === 'stenosis' && !pro) {
          // Atul (Nov 27): aortic stenosis with peak velocity, mean gradient and AVA
          const f = (x, d) => (Math.round(x * 10 ** d) / 10 ** d).toString(),
            V0 = V || {},
            bits = [];
          if (typeof V0.av_vmax === 'number') bits.push(`peak velocity ${f(V0.av_vmax, 2)} m/s`);
          if (typeof V0.av_meangrad === 'number') bits.push(`mean gradient ${f(V0.av_meangrad, 0)} mmHg`);
          const ava = typeof V0.ava === 'number' ? V0.ava : M && M.ava;
          if (typeof ava === 'number') bits.push(`AVA ${f(ava, 2)} cm²`);
          if (bits.length) {
            w += ` (${bits.join(', ')})`;
            src.push('aortic stenosis values from the measurements');
          }
        }
        if (o >= 2 && /\bcritical\b/i.test(st.q)) {
          crit.push('Critical finding: ' + sent(w));
          critValve = true;
          continue;
        } // labelled critical only when the text says so
        parts.push(w);
        worst = Math.max(worst, o);
      }
      let head = '',
        headSentence = false;
      if (pro) {
        // short form: type of prosthesis (CJC Open 2026: type, stenosis, regurgitation and its location)
        // the type from any statement about this prosthesis (the one picked may be "with mildly increased gradients")
        const m = /\b(mechanical|bioprosthetic|biological|tissue|TAVI|TAVR|transcatheter|homograft|repair(?:ed)?|annuloplasty)\b/i.exec(
          statements
            .filter(x => key(x) === key(pro))
            .map(x => x.q)
            .concat(pro.q)
            .join(' ')
        );
        const type = !m
          ? 'prosthetic'
          : /TAVI|TAVR|transcatheter/i.test(m[1])
            ? 'transcatheter'
            : /repair|annuloplasty/i.test(m[1])
              ? 'repaired'
              : /biological|tissue/i.test(m[1])
                ? 'bioprosthetic'
                : m[1].toLowerCase();
        head = `${pro.v === 'normal' && !parts.length ? 'normally functioning ' : ''}${type} ${VN[vk]} valve`;
        // Atul (Nov 30): a prosthetic valve always carries its peak and mean gradients from the measurements (printed values
        // as printed; a peak gradient not printed is 4 × peak velocity²)
        const V0 = V || {},
          num = k => (typeof V0[k] === 'number' ? V0[k] : null),
          r0 = x => String(Math.round(x));
        const vmax = { aortic: num('pav_vmax') ?? num('av_vmax'), mitral: num('pmv_vmax'), tricuspid: num('ptv_vmax') }[vk];
        const pk = (vk === 'aortic' ? num('av_pg') : null) ?? (vmax != null ? 4 * vmax * vmax : null);
        const mn = {
          aortic: num('pav_meangrad') ?? num('av_meangrad'),
          mitral: num('pmv_meangrad') ?? num('ms_meangrad'),
          tricuspid: num('ptv_meangrad') ?? num('ts_meangrad')
        }[vk];
        if (pk != null || mn != null) {
          head +=
            pk != null && mn != null
              ? ` (peak/mean gradient ${r0(pk)}/${r0(mn)} mmHg)`
              : pk != null
                ? ` (peak gradient ${r0(pk)} mmHg)`
                : ` (mean gradient ${r0(mn)} mmHg)`;
          src.push(`${VN[vk]} prosthesis gradients from the measurements`);
        }
        // the text's own words for raised gradients are restated ("… with mildly increased gradients")
        const inc = statements
          .filter(x => key(x) === key(pro))
          .map(x => /\b((?:mildly |moderately |severely )?(?:increased|elevated) (?:transvalvular |prosthetic )?gradients?)\b/i.exec(x.q))
          .find(Boolean);
        if (inc && !parts.length) head += ` with ${inc[1].toLowerCase()}`;
        if (reg && /paravalvular|paravalvar/i.test(reg.q))
          parts.forEach((w, i) => {
            if (/regurgitation$/.test(w)) parts[i] = w.replace(/ (\w+) regurgitation$/, ' paravalvular regurgitation');
          });
      } else if (str && str.v === 'abnormal') {
        const m = /\b(bicuspid|unicuspid|quadricuspid|rheumatic|myxomatous)\b/i.exec(str.q);
        // Atul (Nov 27): a described mitral structure (e.g. "mildly thickened leaflets") only with mitral stenosis mild or more
        // or mitral regurgitation moderate or more
        const mvOk = vk !== 'mitral' || m || (os != null && os >= 1) || (orr != null && orr >= 2);
        if (mvOk) {
          head = m ? `${m[1].toLowerCase()} ${VN[vk]} valve` : sent(str.q).replace(/\.$/, '');
          headSentence = !m;
        }
      }
      if (!head && !parts.length) continue;
      // Atul (Nov 27): a bicuspid (or other congenital) aortic valve always states its stenosis and regurgitation status,
      // as sentences: "Bicuspid aortic valve. No aortic stenosis. Mild aortic regurgitation."
      if (vk === 'aortic' && str && str.v === 'abnormal' && /\b(bicuspid|unicuspid|quadricuspid)\b/i.test(str.q) && !pro) {
        const typ = /\b(bicuspid|unicuspid|quadricuspid)\b/i.exec(str.q)[1].toLowerCase();
        const sP = ste
          ? os >= 1
            ? parts.find(w => / aortic stenosis/.test(w)) || `${WORD[ste.v]} aortic stenosis`
            : 'no aortic stenosis'
          : null;
        const rP = reg ? (reg.v === 'none' ? 'no aortic regurgitation' : `${WORD[reg.v]} aortic regurgitation`) : null;
        vlines.push({ worst, line: [`${typ} aortic valve`, sP, rP].filter(Boolean).map(cap).join('. ') });
        continue;
      }
      let line;
      if (head && parts.length)
        line = headSentence ? `${cap(parts.join(' and '))}. ${head}` : `${head} with ${parts.join(' and ')}`; // a described structure (Nov 27) goes after the lesion
      else if (head) line = head;
      else line = parts.join(' and ');
      vlines.push({ worst, line: cap(line) });
    }
    vlines.sort((x, y) => y.worst - x.worst);
    const vall = pick('valves_all');
    take(vall);
    const anyValveInfo = vall || lesions.length || glob;
    // Atul (Nov 26): after a reported valve problem, "no other valve disease" is assumed and not written. When no valve has
    // a lesion to report (only structure such as a bicuspid valve or a normally functioning prosthesis), the
    // statement of absence comes first (ASE 2025 / CJC Open 2026: presence or absence of significant valve disease).
    // Nor beside a critical stenosis, which has its own line at the top (Atul, Dec 23, 2026).
    if (anyValveInfo && !vlines.length && !critValve) lines.push('No significant valve disease detected.'); // Atul (Nov 27): not with any valve line (a bicuspid valve is valve disease)
    vlines.forEach(x => lines.push(sent(x.line)));

    // aorta (Atul, Nov 26): all levels on one line, with the diameter; the calculator's grade when the text says only "dilated" and agrees
    const aoParts = [];
    for (const lv of ['root', 'ascending', 'arch', 'aorta']) {
      const st = pick('aorta:' + lv);
      take(st);
      if (!st || st.v === 'normal') continue;
      const name = { root: 'aortic root', ascending: 'ascending aorta', arch: 'aortic arch', aorta: 'aorta' }[lv];
      let d = st.n ? st.n.map(x => (x > 10 ? x / 10 : x))[0] : null;
      const green = M && M.aorta[lv] && ck.rows.some(x => x.key === 'aorta:' + lv && x.c === 'green');
      if (d === null && green) {
        d = M.aorta[lv].value;
        src.push(`${name} diameter from the measurements`);
      }
      let grade = st.v === 'borderline' ? 'borderline dilated' : st.v === 'dilated' ? 'dilated' : adv(st) + ' dilated';
      if (st.v === 'dilated' && green && ORD_ADV[M.aorta[lv].ord]) {
        grade = ORD_ADV[M.aorta[lv].ord] + ' dilated';
        src.push(`${name} grade from the measurements`);
      }
      aoParts.push(`${grade} ${name}${d ? ` (${Math.round(d * 10) / 10} cm)` : ''}`);
    }
    if (aoParts.length) {
      lines.push(sent(aoParts.join(' and ')));
      others.push('aorta');
    }

    // other clinically important findings
    const rp = pick('rvsp');
    take(rp);
    const ra = pick('rap');
    take(ra); // Atul (Nov 26): RA pressure is never reported on its own; it goes with the RVSP it was used for
    const rpNumOk = rp && rp.v === 'number' && M && M.rvsp && M.rvsp.ord >= 1 && ck.rows.some(x => x.key === 'rvsp' && x.c === 'green');
    if (rp && rp.v !== 'normal' && rp.v !== 'not_assessed' && (rp.v !== 'number' || rpNumOk)) {
      const green = M && M.rvsp && ck.rows.some(x => x.key === 'rvsp' && x.c === 'green');
      let n = rp.n ? rp.n.join('–') : '';
      if (!n && green && typeof M.rvsp.value === 'number') {
        n = String(Math.round(M.rvsp.value));
        src.push('RVSP from the measurements');
      }
      let g = rp.v === 'elevated' || rp.v === 'number' ? 'elevated' : adv(rp) + ' elevated';
      if ((rp.v === 'elevated' || rp.v === 'number') && green && ORD_ADV[M.rvsp.ord]) {
        g = ORD_ADV[M.rvsp.ord] + ' elevated';
        src.push('RVSP grade from the measurements');
      }
      // Atul (Nov 30): approving the text keeps the author's words: "Borderline elevated RVSP" stays borderline elevated
      if (/\bborderline\b/i.test(rp.q)) g = 'borderline elevated';
      let rap = ra && ra.n ? ra.n.join('–') : '';
      if (!rap && n && M && M.rap && typeof M.rap.value === 'number') {
        rap = String(M.rap.value);
        src.push('RA pressure from the measurements');
      }
      lines.push(sent(`${g} estimated right ventricular systolic pressure${n ? ` (${n} mmHg${rap ? `, RAP ${rap} mmHg` : ''})` : ''}`));
      others.push('RVSP');
    }
    const pe = pick('peri_eff');
    take(pe);
    if (pe && pe.v !== 'none' && pe.v !== 'trivial') {
      const w = pe.v;
      lines.push(sent(`${w} pericardial effusion${tam && tam.v === 'absent' ? ' without echocardiographic evidence of tamponade' : ''}`));
      others.push('pericardial effusion');
      take(tam);
    }
    // Atul (Nov 26): other findings only from the CJC Open 2026 list (shunts, masses, thrombus, vegetation, closure devices,
    // pacing lead problems, a unifying diagnosis such as HCM or amyloid); everything else is left out
    let otherN = 0;
    for (const st of statements.filter(s => s.d === 'other' && !isCrit(s.q))) {
      take(st);
      if (KEEP_OTHER(st.q) && (stated(st.q, KEEP_WORDS) || stated(st.q, LEAD_WORDS))) {
        lines.push(sent(st.q));
        otherN++;
      }
    }
    if (otherN) others.push(otherN === 1 ? '1 other finding' : `${otherN} other findings`);
    // Atul (Dec 3, physician view): sentences the reader picked on the Add other findings step go in after the other findings, in the
    // author's own words and in report order; one already written (same sentence) isn't repeated
    let addN = 0;
    for (const q of extra || []) {
      const l = sent(q);
      if (l && !lines.includes(l) && !crit.includes(l)) {
        lines.push(l);
        addN++;
      }
    }
    if (addN) others.push(addN === 1 ? '1 finding added by you' : `${addN} findings added by you`);
    const cmp = statements.filter(s => s.d === 'comparison');
    const cmpLines = cmp.map(st => {
      take(st);
      return sent(st.q);
    });
    const lim = statements.filter(
      s => s.d === 'limitation' && !WM.test(s.q) && LIMITED.test(s.q) && !/\badequate\b/i.test(s.q.replace(/inadequate/gi, ''))
    );

    // Atul (Nov 27): only the findings are numbered. A limited study is stated first, unnumbered, and the comparison
    // statement last, unnumbered, each separated by a blank line
    const uniq = l => l.filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
    const head = uniq(lim.map(st => sent(st.q))),
      body = uniq(crit.concat(lines)).filter(l => !head.includes(l)),
      tail = uniq(cmpLines).filter(l => !head.includes(l) && !body.includes(l));
    const dedup = head.concat(body, tail);
    // ASE 2025 summary elements (comprehensive TTE): LV and RV function, valve disease present/absent, comparison
    const checklist = [
      { ok: !!(ls || glob), t: 'Left ventricular size', need: 'The text doesn’t state LV size.' },
      { ok: !!(lf || glob), t: 'Left ventricular function', need: 'The text doesn’t state LV systolic function.' },
      { ok: !!(rs || glob), t: 'Right ventricular size', need: 'The text doesn’t state RV size.' },
      { ok: !!(rf || glob), t: 'Right ventricular function', need: 'The text doesn’t state RV systolic function.' },
      { ok: !!(lesions.length || vall || glob), t: 'Significant valve disease', need: 'The text says nothing about the valves.' },
      {
        ok: cmp.length > 0,
        t: 'Comparison with a prior study',
        need: 'ASE recommends a comparison statement in every summary (or a statement that no prior study was available).'
      }
    ];
    // Atul (Dec 1): shown only when the summary carries such lines; it says what came across from the text, never that the list is complete
    if (others.length) checklist.splice(5, 0, { ok: true, t: `Other significant findings: ${others.join(', ')}`, need: '' });
    if (crit.length) checklist.unshift({ ok: true, t: 'Critical finding labelled and listed first', need: '' });
    // Atul (Nov 27): the limitation sits directly above the numbered list; a blank line before the comparison
    const text = [[head.join('\n'), body.map((l, i) => `${i + 1}. ${l}`).join('\n')].filter(Boolean).join('\n'), tail.join('\n')]
      .filter(Boolean)
      .join('\n\n');
    return { lines: dedup, head, body, tail, text, checklist, sources: src, added: addN };
  }

  const api = { impression };
  if (node) module.exports = api;
  else root.EchoSummaryStatements = api;
})(typeof window !== 'undefined' ? window : this);
