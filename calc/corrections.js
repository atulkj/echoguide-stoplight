/* Echo Stoplight: the correction loop (Atul, Dec 1, 2026). Fixed code only; nothing here is written by the AI.
   propose(row, text, M)  → wordings the reader can pick for a red or yellow item. Every wording is built by fixed code from the
                            calculator's own grade (the author's sentence with only the grade word or number changed, or a standard
                            sentence), and is offered ONLY if, once applied, the built-in reader reads the new sentence and the item
                            compares green against the same measurements. Nothing is offered when the calculator's result is
                            tentative, unclear or missing, when there is no correlating measurement, or when the text contradicts itself.
   changes(base, cur)     → what the reader changed since the report was brought in: per report section, the section in full with
                            the edited sentences marked (and what each said before), for the Summary statements screen.
   Works in the browser (window.EchoCorrections) and Node (module.exports). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const RT = node ? require('./reporttext.js') : root.EchoReportText;
  const SL = node ? require('./stoplight.js') : root.EchoStoplight;
  const PH = node ? require('./reader4/reader.js') : root.EchoReader2; // the built-in reader (calc/reader4/)

  const ADV = { 1: 'mildly', 2: 'moderately', 3: 'severely' },
    ADJ = { 1: 'mild', 1.5: 'mild to moderate', 2: 'moderate', 2.5: 'moderate to severe', 3: 'severe' };
  const ROMAN = { 1: 'I', 2: 'II', 3: 'III' };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const CH = {
    lv: ['left ventricle', 'left ventricular'],
    rv: ['right ventricle', 'right ventricular'],
    la: ['left atrium', 'left atrial'],
    ra: ['right atrium', 'right atrial']
  };
  const VKEY = {
    as: ['aortic', 'stenosis'],
    ar: ['aortic', 'regurgitation'],
    mr: ['mitral', 'regurgitation'],
    ms: ['mitral', 'stenosis'],
    tr: ['tricuspid', 'regurgitation'],
    ts: ['tricuspid', 'stenosis'],
    pr: ['pulmonic', 'regurgitation']
  };
  const VK = Object.fromEntries(Object.entries(VKEY).map(([k, [v, l]]) => [`valve:${v}:${l}`, k]));

  // the calculator's full result for a row's key (the row itself carries only the words shown)
  function measured(k, M) {
    if (k.startsWith('aorta:')) return M.aorta[k.slice(6)] || null;
    if (k.startsWith('valve:')) {
      const vk = VK[k] || k.slice(6);
      return M.valve[vk] || null;
    }
    return M[k] || null;
  }
  // (worse: a 3D RVEF or strain is worse than the RV function grade, so no wording can turn the row green)
  const definite = m => m && !m.unclear && !m.tentative && !m.notEnough && !m.set && !m.worse;

  // standard sentences for a definite result; each is one the built-in reader knows (checked again in verify())
  // a grade word is used only when the calculator's own result says it ("Reduced" with no grade never becomes "mildly reduced")
  const STEM = { 1: /\bmild/i, 1.5: /mild.*moderate/i, 2: /\bmoderate/i, 2.5: /moderate.*severe/i, 3: /\bsever/i };
  function grade(k, m) {
    const o = m.ord;
    if (k === 'lv_dd')
      return o === 0 || (ROMAN[o] && new RegExp('grade ' + o + '\\b|grade ' + ROMAN[o] + '\\b', 'i').test(m.word || '')) ? o : null;
    if (o === 0) return k.startsWith('valve:') && !/^no\b/i.test(m.word || '') ? null : 0;
    if (o === 0.5) return /borderline/i.test(m.word || '') ? 0.5 : null;
    if (STEM[o] && STEM[o].test(m.word || '') && !(o === 1 && /moderate/i.test(m.word)) && !(o === 2 && /mild|sever/i.test(m.word)))
      return o;
    return m.any || o >= 1 ? 'any' : null;
  }
  function templates(k, m) {
    const o = grade(k, m),
      out = [];
    if (o === null) return out;
    m = Object.assign({}, m, { any: o === 'any' });
    const sz = /^(lv|rv|la|ra)_size$/.exec(k);
    if (sz) {
      const [noun, adj] = CH[sz[1]];
      if (o === 0) out.push(`Normal ${adj} size.`);
      else if (ADV[o]) out.push(`${cap(ADV[o])} dilated ${noun}.`);
      else if (m.any) out.push(`Dilated ${noun}.`);
    } else if (k === 'lv_fn' || k === 'rv_fn') {
      const adj = CH[k.slice(0, 2)][1];
      if (o === 0) out.push(`Normal ${adj} systolic function.`);
      else if (ADV[o]) out.push(`${cap(ADV[o])} reduced ${adj} systolic function.`);
      else if (m.any) out.push(`Reduced ${adj} systolic function.`);
    } else if (k === 'lv_wall') {
      if (m.cat === 'normal') out.push('Normal left ventricular wall thickness.');
      else if (m.cat === 'remodelling') out.push('Concentric left ventricular remodeling.');
      else if (m.cat === 'lvh')
        out.push(m.any || !ADJ[o] ? 'Concentric left ventricular hypertrophy.' : `${cap(ADJ[o])} concentric left ventricular hypertrophy.`);
      else if (m.cat === 'eccentric') out.push('Eccentric left ventricular hypertrophy.');
    } else if (k === 'rvsp') {
      if (typeof m.value === 'number') out.push(`The estimated RVSP is ${Math.round(m.value)} mmHg.`);
    } else if (k === 'lv_dd') {
      if (o === 0) out.push('Normal diastolic function.');
      else if (ROMAN[o]) out.push(`Grade ${ROMAN[o]} diastolic dysfunction.`);
    } else if (k.startsWith('aorta:')) {
      const lv = k.slice(6),
        noun = lv === 'root' ? 'aortic root' : lv === 'ascending' ? 'ascending aorta' : null;
      if (noun) {
        if (o === 0) out.push(`Normal ${noun} size.`);
        else if (o === 0.5) out.push(`Borderline dilated ${noun}.`);
        else if (ADV[o]) out.push(`${cap(ADV[o])} dilated ${noun}.`);
      }
    } else if (VK[k] || VKEY[k.slice(6)]) {
      const [valve, lesion] = VKEY[VK[k] || k.slice(6)];
      if (o === 0) out.push(`No ${valve} ${lesion}.`);
      else if (ADJ[o]) out.push(`${cap(ADJ[o])} ${valve} ${lesion}.`);
    }
    return out;
  }

  // the author's own clause with only the grade word, the diastolic grade or the number changed
  function swap(q, st, k, m) {
    let s = q,
      did = false;
    const o = grade(k, m),
      sev = s.match(/\b(?:mild|moderate|severe)(?:ly)?\b/gi) || [];
    const valve = k.startsWith('valve:');
    if (sev.length === 1 && (valve ? ADJ[o] : ADV[o]) && k !== 'lv_dd' && !/\bto\b|-/.test(s.replace(/\d\s*(?:-|to)\s*\d/g, ''))) {
      s = s.replace(/\b(mild|moderate|severe)(ly)?\b/i, (w, a, ly) => {
        const n = ly ? ADV[o] : ADJ[o];
        if (!n) return w;
        did = true;
        return /^[A-Z]/.test(w) ? cap(n) : n;
      });
    }
    if (k === 'lv_dd' && ROMAN[o])
      s = s.replace(/\b(grade )(i{1,3}|[123])\b/i, (w, g, n) => {
        did = true;
        return g + (/\d/.test(n) ? String(o) : /[a-z]/.test(n) ? ROMAN[o].toLowerCase() : ROMAN[o]);
      });
    const val = k === 'lv_fn' ? m.ef : k === 'rvsp' ? m.value : null;
    if (st.n && typeof val === 'number') {
      const unit = k === 'lv_fn' ? '\\s*%' : '\\s*mm ?hg';
      s = s.replace(new RegExp('\\d+(?:\\.\\d+)?(?:\\s*(?:-|–|to)\\s*\\d+(?:\\.\\d+)?)?(?=' + unit + ')', 'i'), w => {
        const n = String(Math.round(val));
        if (n === w) return w;
        did = true;
        return n;
      });
    }
    return did && s !== q ? s : null;
  }

  function apply(text, edits) {
    let out = text;
    const ranges = [];
    for (const e of edits.slice().sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
    let shift = 0;
    for (const e of edits.slice().sort((a, b) => a.start - b.start)) {
      ranges.push([e.start + shift, e.start + shift + e.text.length]);
      shift += e.text.length - (e.end - e.start);
    }
    return { text: out, ranges };
  }
  const sentAt = (sents, a, b) => sents.filter(s => s.start < Math.max(b, a + 1) && s.end > a);

  // a wording is kept only if the built-in reader reads every sentence it touches and the item then agrees with the measurements
  function verify(text, edits, k, M) {
    const r = apply(text, edits),
      lib = PH.read(r.text),
      sts = RT.validate(lib.reply, r.text).statements,
      sents = RT.sentences(r.text);
    const touched = r.ranges.flatMap(([a, b]) => sentAt(sents, a, b));
    if (!touched.length || !touched.every(s => lib.done.includes(s.start))) return null;
    // the statements the new words give (a sentence can hold another statement of the same finding, e.g. the LVEF number: its own row)
    let mine = sts.filter(s => SL.key(s) === k && r.ranges.some(([a, b]) => s.start < Math.max(b, a + 1) && s.end > a));
    if (!mine.length) mine = sts.filter(s => SL.key(s) === k && touched.some(t => s.start >= t.start && s.start < t.end));
    if (!mine.length || !mine.every(s => SL.compareOne(s, M).c === 'green')) return null;
    return { text: r.text, sentences: touched.map(s => s.text) };
  }

  // where a sentence about a finding the text doesn't mention would go: the end of the matching section
  const SEC = [
    [/^(lv_|rwma|lap)/, /left ventric|^lv\b/i],
    [/^rv_/, /right ventric|^rv\b/i],
    [/^(la|ra)_size/, /atri/i],
    [/^rvsp|^rap/, /pulmon|hemodynam|haemodynam|right ventric|tricuspid/i],
    [/^aorta/, /aorta|great vessel|aortic root/i],
    [/^valve:aortic/, /aortic valve|^valves?$|valv/i],
    [/^valve:mitral/, /mitral|^valves?$|valv/i],
    [/^valve:tricuspid/, /tricuspid|^valves?$|valv/i],
    [/^valve:pulmonic/, /pulmon|^valves?$|valv/i]
  ];
  function place(text, k) {
    const secs = RT.sections(text).filter(s => !RT.INDICATION.test(s.title) && !RT.QUALITY.test(s.title) && !RT.CONCLUSION.test(s.title));
    const kk = VK[k] ? k : k.startsWith('valve:') && VKEY[k.slice(6)] ? `valve:${VKEY[k.slice(6)][0]}` : k;
    const re = (SEC.find(([a]) => a.test(kk)) || [])[1];
    // no section for this structure: the end of the last findings section (never the indication or the conclusion)
    const sec = (re && secs.find(s => s.title && re.test(s.title))) || secs.filter(s => s.end > s.start).pop() || null;
    if (!sec) return null;
    let end = sec.end;
    while (end > sec.start && /\s/.test(text[end - 1])) end--;
    const empty = sec.head && end <= sec.head[1];
    return { at: end, lead: empty ? '\n' : ' ', section: sec.title };
  }

  function propose(row, text, M) {
    const k = row.key,
      none = why => ({ options: [], why });
    if (row.self) return none('The text says two different things: choose which one stands and type the wording.');
    if (row.nocorr) return none('There is no measurement to base a wording on.');
    if (/^(global|valves_all|flags|stress)/.test(k)) return none('');
    const m = measured(k, M);
    if (!definite(m)) return none('The calculator has no definite grade for this, so no wording is proposed.');
    const out = [],
      seen = new Set();
    const push = (edits, how, section) => {
      const v = verify(text, edits, k, M);
      if (!v) return;
      const id = v.text;
      if (seen.has(id)) return;
      seen.add(id);
      out.push({ edits, how, sentences: v.sentences, section });
    };
    if (row.missing) {
      const p = place(text, k);
      if (p) for (const t of templates(k, m)) push([{ start: p.at, end: p.at, text: p.lead + t }], 'add', p.section);
      return {
        options: out,
        add: true,
        section: p ? p.section : null,
        why: out.length ? '' : 'No standard sentence is available for this finding.'
      };
    }
    const said = row.said || [];
    if (!said.length) return none('');
    const sents = RT.sentences(text);
    // 1) the author's own words, grade word or number changed (every quote of the row, e.g. findings and conclusion)
    const sw = said.map(s => {
      const n = swap(text.slice(s.start, s.end), s, k, m);
      return n ? { start: s.start, end: s.end, text: n } : null;
    });
    if (sw.every(Boolean)) push(sw, 'swap');
    // 2) a standard sentence in place of the quoted words
    if (said.every(s => s.v !== 'number'))
      for (const t of templates(k, m)) {
        push(
          said.map(s => {
            const sen = sents.find(x => s.start >= x.start && s.start < x.end),
              first = !sen || !/[a-z]/i.test(text.slice(sen.start, s.start));
            const whole = sen && s.end >= sen.end - 1;
            let w = whole ? t : t.replace(/\.$/, '');
            if (!first) w = w.charAt(0).toLowerCase() + w.slice(1);
            return { start: s.start, end: whole ? sen.end : s.end, text: w };
          }),
          'standard'
        );
      }
    return { options: out, why: out.length ? '' : 'No proposed wording for this sentence: type your own.' };
  }

  /* ---------- what changed since the report was brought in ---------- */
  const nk = s => (s.section || '') + '¦' + s.text.replace(/\s+/g, ' ').trim();
  function align(A, B) {
    // longest common run of identical sentences (same section, same words)
    const n = A.length,
      m = B.length,
      L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--) L[i][j] = nk(A[i]) === nk(B[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const pairs = [];
    let i = 0,
      j = 0;
    while (i < n && j < m) {
      if (nk(A[i]) === nk(B[j])) {
        pairs.push([i, j]);
        i++;
        j++;
      } else if (L[i + 1][j] >= L[i][j + 1]) i++;
      else j++;
    }
    return pairs;
  }
  function changes(base, cur) {
    const A = RT.sentences(base || ''),
      B = RT.sentences(cur || ''),
      pairs = align(A, B).concat([[A.length, B.length]]);
    const marks = [],
      removed = [];
    let ai = 0,
      bi = 0;
    for (const [pa, pb] of pairs) {
      const olds = A.slice(ai, pa),
        news = B.slice(bi, pb);
      news.forEach((s, x) =>
        marks.push({ start: s.start, end: s.end, text: s.text, section: s.section, was: olds[x] ? olds[x].text : null })
      );
      olds.slice(news.length).forEach(s => removed.push({ text: s.text, section: s.section }));
      ai = pa + 1;
      bi = pb + 1;
    }
    const secs = RT.sections(cur || ''),
      out = [];
    for (const sec of secs) {
      const from = sec.head ? Math.min(sec.head[1] + 1, sec.end) : sec.start;
      const ms = marks.filter(x => x.start >= from && x.start < sec.end),
        rm = removed.filter(x => (x.section || '') === (sec.title || ''));
      if (!ms.length && !rm.length) continue;
      let end = sec.end;
      while (end > from && /\s/.test(cur[end - 1])) end--;
      out.push({ title: sec.title, start: from, end, text: cur.slice(from, end), marks: ms, removed: rm });
    }
    for (const x of removed)
      if (!secs.some(s => (s.title || '') === (x.section || '')))
        out.push({ title: x.section, start: 0, end: 0, text: '', marks: [], removed: [x] });
    return { sections: out, marks, removed, n: marks.length + removed.length };
  }
  const api = { propose, changes, apply, place, measured, templates, swap };
  if (node) module.exports = api;
  else root.EchoCorrections = api;
})(typeof window !== 'undefined' ? window : this);
