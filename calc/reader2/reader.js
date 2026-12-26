/* Echo Stoplight reader V2 (started Dec 1, 2026): reads report sentences in the browser with no AI, built from outside sources only.
   How it works: every word of a sentence must be a known word from the tagged lists in lexicon.js (structure, attribute, value,
   wall segment, frame word); the tagged words are then put together as structure + attribute + value by the small grammar below.
   A sentence with any unknown word, any guard word (guard.js: possible, cannot exclude, history of ...) or any part the grammar
   cannot place is left unread, whole. It grades nothing: statements use the shared vocabulary in calc/reporttext.js and go
   through validate() in calc/reporttext.js.
   Same shape as V1 so either can be called: read(text) → { reply: { statements }, done: [starts], none: [starts], rest: [sentences] }.
   It never imports calc/phrases.js. Shared with V1 only: RT.sentences()/sections() and the vocabulary. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const RT = node ? require('../reporttext.js') : root.EchoReportText;
  const LEX = node ? require('./lexicon.js') : root.EchoReader2Lexicon;
  const GUARD = node ? require('./guard.js') : root.EchoReader2Guard;
  const MEASURES = node ? require('./measures.js') : root.EchoReader2Measures;

  // ---------- tokenizer ----------
  const WORDS = [];
  const HY = w => w.replace(/-(?![^\[]*\])/g, '[- ]'); // Dec 7 (Atul): a hyphen in a listed phrase also matches a space ("small-moderate" = "small moderate")
  // Dec 10 (Atul): a space in a listed phrase matches any run of spaces ("sigmoid  septum", a tab, a non-breaking space: the text's
  // whitespace is made plain spaces in tokens()); an optional space (" ?") stays optional. Spaces inside [...] are left alone.
  const SP = w => {
    let o = '',
      cls = false;
    for (let i = 0; i < w.length; i++) {
      const c = w[i];
      if (c === '\\') {
        o += c + (w[++i] || '');
        continue;
      }
      if (c === '[') cls = true;
      else if (c === ']') cls = false;
      if (c === ' ' && !cls) {
        if (w[i + 1] === '?') {
          o += ' *';
          i++;
        } else o += ' +';
        continue;
      }
      o += c;
    }
    return o;
  };
  for (const e of LEX.ENTRIES)
    for (const w of e.words)
      WORDS.push({ re: new RegExp('(?:' + SP(HY(w)) + ')' + (e.kind === 'A' && /[a-z]$/.test(w) ? 's?' : '') + '(?![a-z0-9])', 'y'), e }); // Dec 8 (Atul): the plural of a finding word ("sizes") reads as the word
  const esc0 = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const MDATA = { kind: 'M', data: {}, va: true };
  for (const [w] of MEASURES) WORDS.push({ re: new RegExp('(?:' + esc0(w).replace(/ /g, '\\s+') + ')(?![a-z0-9])', 'y'), e: MDATA });
  const NUM = /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?(?![0-9])/y;
  // Dec 10 (Atul): "17/9 mmHg" after a peak/mean gradient: two values in one; kept only in a measurement-only part (else the part is unread)
  const NUM2 = /(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(?![0-9])/y;
  // units: VA EchoExtractor units.regex and ASE 2025 Table 2
  const UNIT = /(%|mm ?hg|cm\/s|m\/s|cm2|cm²|cm\^2|ml\/m2|ml\/m²|g\/m2|g\/m²|m2|m²|mm|cm|ml|msec|ms|bpm|g)(?![a-z0-9])/y;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const GUARDS = GUARD.map(([w]) => new RegExp('(?:^|[^a-z0-9])(' + esc(w).replace(/ /g, '\\s+') + ')(?![a-z0-9])', 'g'));

  // → tokens [{ kind, data, a, b }] or null when a word is unknown
  // what parts two findings, in a sentence read in part (Dec 25)
  const CUTS = /^(?:\/ |(?:although|though|while|whilst|whereas|however)(?![a-z0-9]))/;
  // loose (Dec 2, for the "match unread sentences" suggestions only, calc/matching.js): an unknown word is passed over and
  // recorded in .dropped instead of failing the whole sentence. read() never uses it.
  function tokens(text, loose) {
    const s = text
        .toLowerCase()
        .replace(/\s/g, ' ') // Dec 10 (Atul): tabs and non-breaking spaces from the reporting app are plain spaces (same length, so quotes keep their place)
        .replace(/[’‘]/g, "'")
        .replace(/["“”\u200b-\u200d\ufeff]/g, ' ') // Dec 8 (Atul): quotation marks and invisible characters carry no meaning
        .replace(/\[/g, '(')
        .replace(/\]/g, ')')
        .replace(/\(type [^()]*\)/g, m => ' '.repeat(m.length))
        .replace(/^\s*(?!>(?:mild|moderate|severe|trace|trivial))(?:-{1,3}|[\u2022*\u00b7\u25aa>]+)\s*(?=[a-z])/, m => ' '.repeat(m.length)) // Dec 8 (Atul): a list marker at the start ("--Normal…", "• Mild…") is passed over; not the sign of ">mild MR" (Dec 25)
        .replace(/([a-z])[-\u2013](?=[a-z0-9])/g, '$1 '), // Dec 7 (Atul): a hyphen joining two words is a space ("Grade-I", "BSA-indexed"); number ranges (60-65%) are untouched
      out = []; // "(type XXX, size ##)" after a prosthesis: a description, passed over
    let i = 0;
    const dropped = [];
    const skip = () => {
      const j = s.slice(i).search(/[\s,;:()=]/),
        e = j < 0 ? s.length : i + Math.max(j, 1);
      dropped.push([i, e]);
      i = e;
    };
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) {
        i++;
        continue;
      }
      if (c === ',' || c === ';') {
        out.push({ kind: 'C', data: { comma: true }, a: i, b: i + 1 });
        i++;
        continue;
      }
      if ((c === '-' || c === '–') && /\s/.test(s[i - 1] || ' ') && /\s/.test(s[i + 1] || ' ')) {
        out.push({ kind: 'C', data: { comma: true, dash: true }, a: i, b: i + 1 });
        i++;
        continue;
      }
      if (c === '/' && i && /[a-z]/.test(s[i - 1]) && /[a-z]/.test(s[i + 1] || '')) {
        out.push({ kind: 'C', data: { comma: true, slash: true }, a: i, b: i + 1 });
        i++;
        continue;
      } // "pacemaker/ICD"
      if (loose && loose.cuts && !/[a-z0-9]/.test(s[i - 1] || ' ')) {
        const m = CUTS.exec(s.slice(i, i + 12));
        if (m) {
          out.push({ kind: 'C', data: { comma: true }, word: c === '/' ? '/' : 'but', a: i, b: i + m[0].trim().length });
          i += m[0].trim().length;
          continue;
        }
      }
      if (
        (c === '>' || c === '<') &&
        !WORDS.some(w => {
          w.re.lastIndex = i;
          return w.re.test(s);
        })
      ) {
        // Dec 16 (Atul's screenshot): "<" is a sign like ">" ("(<2.1 cm)", a cut-off in brackets, is dropped with its bracket); a word that starts with the sign ("<50%") is read as the word
        out.push({ kind: 'Q', data: c === '>' ? { gt: true } : { lt: true }, a: i, b: i + 1 });
        i++;
        continue;
      }
      if (c === ':' || c === '(' || c === ')' || c === '=' || c === '.') {
        out.push({ kind: 'F', data: {}, a: i, b: i + 1 });
        i++;
        continue;
      }
      if (
        i &&
        /[a-z0-9]/.test(c) &&
        /[a-z0-9]/.test(s[i - 1]) &&
        !(out.length && out[out.length - 1].kind === 'N' && out[out.length - 1].b === i)
      ) {
        if (loose) {
          skip();
          continue;
        }
        return null;
      } // not at a word edge
      let best = null;
      for (const w of WORDS) {
        w.re.lastIndex = i;
        const m = w.re.exec(s);
        if (
          m &&
          m[0].length &&
          (!best || m[0].length > best.len) &&
          !(w.e.va && !/^\s*(?:\(\s*(?:vti|vmax|pht)\s*\)\s*)?(?:(?:is|of|was|measures|=|:|\()\s*)?\d/.test(s.slice(i + m[0].length)))
        )
          best = { len: m[0].length, e: w.e };
      } // a long VA measurement name counts only when its number follows ("left ventricular wall thickness 1.1 cm"); Dec 10: a method in brackets may come between ("MVA(VTI)=1.46")
      NUM2.lastIndex = i;
      const n2 = NUM2.exec(s);
      if (n2 && (!best || n2[0].length > best.len)) {
        out.push({ kind: 'N', data: { n: [Number(n2[1]), Number(n2[2])], slash: true }, a: i, b: i + n2[0].length });
        i += n2[0].length;
        continue;
      }
      NUM.lastIndex = i;
      const n = NUM.exec(s);
      if (n && (!best || n[0].length > best.len)) {
        out.push({ kind: 'N', data: { n: [n[1], n[2]].filter(Boolean).map(Number) }, a: i, b: i + n[0].length });
        i += n[0].length;
        continue;
      }
      UNIT.lastIndex = i;
      const u = UNIT.exec(s);
      if (u && (!best || (out.length && out[out.length - 1].kind === 'N'))) // right after a number, "ms" is milliseconds
      {
        out.push({ kind: 'U', data: { u: u[1].replace(' ', '') }, a: i, b: i + u[0].length });
        i += u[0].length;
        continue;
      }
      if (!best) {
        if (loose) {
          skip();
          continue;
        }
        return null;
      }
      out.push({ kind: best.e.kind, data: best.e.data, word: s.slice(i, i + best.len), a: i, b: i + best.len });
      i += best.len;
    }
    const r = tidy(out, s);
    if (loose) r.dropped = dropped;
    return r;
  }

  // after the words are known: drop a bracket that holds only a measurement ("(greater than 20 mm)", "(11-20mm)"); "biatrial" = both atria;
  // "aortic valve is tricuspid" = three cusps, not the tricuspid valve
  function tidy(out, s) {
    for (let k = 0; k < out.length; k++) {
      if (out[k].kind === 'F' && s[out[k].a] === '(' && !out[k].word) {
        let j = k + 1;
        while (j < out.length && /^[QNU]$/.test(out[j].kind)) j++;
        if (j > k + 1 && j < out.length && s[out[j].a] === ')' && out.slice(k + 1, j).some(t => t.kind === 'N')) {
          // "(38mm)" after an aortic level is its diameter (the vocabulary keeps the number as written); any other bracketed measurement is dropped
          if (
            j === k + 3 &&
            out[k + 1].kind === 'N' &&
            out[k + 1].data.n.length === 1 &&
            out[k + 2].kind === 'U' &&
            /^(mm|cm|mmhg|%)$/.test(out[k + 2].data.u)
          ) {
            const u = out[k + 2].data.u;
            for (let b = k - 1; b >= 0 && out[b].kind !== 'C'; b--) {
              if (out[b].kind === 'S' && /^(mm|cm)$/.test(u)) {
                if (out[b].data.s === 'aorta') out[b] = Object.assign({}, out[b], { pn: out[k + 1].data.n });
                break;
              }
              if (out[b].kind === 'A') {
                // Dec 8 (Atul): "Normal RVSP [34mmHg]", "Normal LV systolic function (60%)": the number goes with the finding beside it
                out[b] = Object.assign({}, out[b], { pn: out[k + 1].data.n, pu: u, pb: out[j].b });
                break;
              }
            }
          }
          if (k > 0) out[k - 1] = Object.assign({}, out[k - 1], { tail: out[j].b }); // Dec 10 (Atul): the quote takes in the dropped bracket, so it isn't left looking unread
          out.splice(k, j - k + 1);
          k--;
          continue;
        }
      }
      // Dec 8 (Atul): a bracket that names its own measurement ("[LVEF 60%]", "(LAVI 40 ml/m2)"): an LVEF/RVSP/RAP is a clause of its own;
      // any other measurement name with its number is dropped (the measurements are the source)
      if (out[k].kind === 'F' && s[out[k].a] === '(' && out[k + 1] && /^[AM]$/.test(out[k + 1].kind)) {
        let j = k + 1;
        while (j < out.length && !(out[j].kind === 'F' && s[out[j].a] === ')')) j++;
        const inner = out.slice(k + 1, j);
        if (
          j < out.length &&
          inner.some(t => t.kind === 'N') &&
          inner.every(t => /^[AMNUQF]$/.test(t.kind) && !(t.kind === 'F' && s[t.a] === '('))
        ) {
          if (out[k + 1].kind === 'A' && /^(ef|lvef|rvsp|rap)$/.test(out[k + 1].data.a)) {
            out[k] = { kind: 'C', data: { comma: true }, a: out[k].a, b: out[k].b };
            out.splice(j, 1);
          } else {
            if (k > 0) out[k - 1] = Object.assign({}, out[k - 1], { tail: out[j].b });
            out.splice(k, j - k + 1);
            k--;
            continue;
          }
        }
      }
      // Dec 7 (Atul): a bracket holding only a value that says the same as the value beside it is a restatement and is dropped
      // ("Grade I (mild)", "Mild (grade I)"); a bracket that disagrees ("Grade I (moderate)") is kept, so the sentence stays unread
      if (out[k].kind === 'F' && s[out[k].a] === '(' && out[k + 1] && out[k + 1].kind === 'V' && out[k + 2] && s[out[k + 2].a] === ')') {
        const val = t =>
          t &&
          t.kind === 'V' &&
          (t.data.v === 'grade'
            ? 'g' + t.data.n
            : t.data.v === 'sev'
              ? 'g' + ({ mild: 1, moderate: 2, severe: 3 }[t.data.sev] || t.data.sev)
              : null);
        const inner = val(out[k + 1]);
        if (inner && (val(out[k - 1]) === inner || val(out[k + 3]) === inner)) {
          out.splice(k, 3);
          k--;
          continue;
        }
      }
      const t = out[k];
      if (t.kind === 'S' && t.data.s === 'biatrial')
        out.splice(k, 1, Object.assign({}, t, { data: { s: 'la' }, both: true }), Object.assign({}, t, { data: { s: 'ra' }, both: true }));
      if (t.kind === 'S' && t.data.adj && t.data.valve === 'tricuspid') {
        const before = out.slice(0, k).filter(x => x.kind !== 'F'),
          nx = out[k + 1],
          last = before[before.length - 1];
        if (last && last.kind === 'S' && last.data.valve === 'aortic' && !last.data.adj && (!nx || !/^[AS]$/.test(nx.kind)))
          out[k] = Object.assign({}, t, { kind: 'V', data: { v: 'tri' } });
        else if (nx && nx.kind === 'S' && nx.data.valve === 'aortic' && !nx.data.adj)
          out[k] = Object.assign({}, t, { kind: 'V', data: { v: 'tri' } }); // Dec 8 (Atul): "tricuspid aortic valve" = three cusps, like "the aortic valve is tricuspid"
      }
    }
    return out;
  }

  // Dec 10 (Atul): "appear" is read like "appears" (verb agreement: "size and function appear normal"). "appears" was never on the
  // hedge list (pyConText lists only "appear"), so the plural had been stopped while the singular was read.
  const NOT_HEDGE = new Set(['appear']);
  // a guard word anywhere, unless the lexicon reads that very word on purpose (e.g. "no evidence of")
  function guarded(text, toks) {
    const s = text.toLowerCase();
    for (const re of GUARDS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(s))) {
        const a = m.index + m[0].length - m[1].length,
          b = a + m[1].length;
        if (!(NOT_HEDGE.has(m[1]) && toks) && (!toks || !toks.some(t => t.word && t.kind !== 'F' && t.a <= a && t.b >= b))) return m[1];
        re.lastIndex = m.index + 1;
      }
    }
    return null;
  }

  // ---------- grammar ----------
  const CHAMBER = { lv: 1, rv: 1, la: 1, ra: 1 };
  const worse = sev => ({ mild_moderate: 'moderate', moderate_severe: 'severe' })[sev] || sev; // chambers and function: the worse word of a range (vocabulary rule in calc/reporttext.js)
  // Dec 25 (Atul: "It agrees with both of its ends"): the milder end is kept beside it, as lo: "mild to moderately dilated" is v moderate, lo mild
  const milder = { mild_moderate: 'mild', moderate_severe: 'moderate' };
  const ok = (d, v) => RT.DOMAINS[d] && RT.DOMAINS[d].v.includes(v);

  // one statement for (structure S, attribute A, value flags f), or null when the combination isn't one the grammar knows
  function mk(S, A, f, extra) {
    const keys = Object.keys(f).filter(k => k !== 'nosig'),
      only = (...n) => (n.length ? keys.length > 0 : true) && keys.every(k => n.includes(k)); // with no value word at all, nothing is stated ("LV size" alone is a label)
    const sev = f.sev && f.sev.sev,
      graded = sev && sev !== 'trace';
    const range = v => (milder[sev] && v.replace(/^lvh_/, '') === worse(sev) ? { lo: v.replace(worse(sev), milder[sev]) } : null);
    const st = (d, v, x) => (v && ok(d, v) ? Object.assign({ d, v }, range(v), x || {}) : null);
    const s = S && S.s,
      a = A.a;
    const valve = (lesion, v) => (s === 'valve' && v ? { d: 'valve', valve: S.valve, lesion, v } : null);
    if (sev && f.sev.dup) return null;
    if (
      sev &&
      (f.sev.tr || f.sev.atria) &&
      !(f.sev.tr && a === 'regurg' && s === 'valve' && S.valve === 'tricuspid') &&
      !(f.sev.atria && (s === 'la' || s === 'ra') && (a === 'size' || a === 'dilatation'))
    )
      return null; // massive, torrential: tricuspid regurgitation (ASE 2025 Table 8); massive: also atrial size (Atul)
    if (sev && f.sev.stenosis && a !== 'stenosis') return null; // "critical" is read only for a stenosis
    if (a === 'regvar') return !s || s === 'lv' ? st('rwma', 'present') : null; // Atul: "with regional variability" = a wall motion abnormality
    if (a === 'notseen' || (f.notseen && a === 'isnormal')) return S && only('notseen', 'present') ? { quiet: true } : null;
    if (a === 'limitation') return st('limitation', 'stated');
    if (a === 'comparison') return only('present') ? st('comparison', 'stated') : null;
    if (a === 'prosfix') return only('present') ? { d: 'valve', valve: A.s.valve, lesion: 'prosthesis', v: A.fn } : null;
    if (a === 'mass') return only('inc') ? st('lv_wall', 'lvh') : only('normal') ? { quiet: true } : null; // Atul, Dec 3: increased LV mass = hypertrophy, no grade
    if (a === 'quality') return !S && only('present') ? st('quality', 'stated') : null; // Atul, Dec 3: study quality is shown under No measurement to compare
    if (a === 'otherst') return !S && only('present') ? st('other', 'stated') : null;
    if (a === 'rhythmst') return !S && only('present') ? st('rhythm', 'stated') : null;
    if (a === 'quietok') return only('present') ? { quiet: true } : null;
    if (a === 'rhythmaf' || a === 'rhythmsr') return !S && only('present') ? st('rhythm', a === 'rhythmaf' ? 'af' : 'sinus') : null; // a negated or graded rhythm is not read
    if (a === 'valvesall') return only('present') ? st('valves_all', 'no_significant') : null;
    if (a === 'globalnormal') return only('present') ? st('global', 'normal') : null;
    if (a === 'rvspna') return st('rvsp', 'not_assessed'); // massive, torrential: only for tricuspid regurgitation (ASE 2025 Table 8)
    if (s === 'it') return null;
    if (s === 'nd') return /^(size|struct|isnormal)$/.test(a) && (only('normal') || only('structnormal')) ? { quiet: true } : null; // a structure with no domain: "normal" states no finding
    if (a === 'isnormal') {
      // a structure called just "normal" (Atul's templates): what that says depends on the structure
      if (!(only('normal', 'tri', 'opens') || only('structnormal'))) return null;
      if (s === 'la' || s === 'ra') return st(s + '_size', 'normal');
      if (s === 'aorta') return st('aorta', 'normal', { level: S.level });
      if (s === 'valve' && !S.adj) return valve('structure', 'normal');
      if (s === 'ivc') return { ivc: 'size', v: 'normal' };
      if (s === 'lv' || s === 'rv') return only('normal') ? st(s + '_size', 'normal') : null; // Atul, Dec 2: "normal" alone implies normal size
      return s === 'pa' || s === 'peri' ? { quiet: true } : null;
    }
    if (f.nosig && !/^(regurg|stenosis|effusion)$/.test(a)) return null; // "no significant" is read only where Atul said what it means
    switch (a) {
      case 'size':
      case 'dilatation': {
        let v = null;
        if (a === 'dilatation') {
          if (!only('neg', 'sev', 'present')) return null;
          v = f.neg ? (sev ? null : 'normal') : graded ? worse(sev) : sev ? null : 'dilated';
        } else if (only('normal') || only('notdil'))
          v = 'normal'; // Atul, Dec 7: "not dilated" = normal size
        else if ((f.dil || f.inc) && only('dil', 'inc', 'sev') && !(f.dil && f.inc)) v = graded ? worse(sev) : sev ? null : 'dilated';
        else if (only('small') || only('dec')) v = 'small';
        else if (only('bdil')) v = s === 'aorta' || CHAMBER[s] ? 'borderline' : null; // Atul, Dec 12: chamber and aorta size (5% band)
        if (v === 'mild' && f.sev && f.sev.bl && (s === 'aorta' || CHAMBER[s])) v = 'borderline'; // "borderline LA enlargement"
        if (s === 'ivc') return v === 'normal' ? { ivc: 'size', v: 'normal' } : v === 'dilated' ? { ivc: 'size', v: 'dilated' } : null;
        if (s === 'pa') return v === 'normal' ? { quiet: true } : v && v !== 'small' ? st('other', 'stated') : null; // no domain for the pulmonary artery
        if (CHAMBER[s]) return st(s + '_size', v);
        if (s === 'aorta') return st('aorta', v, { level: S.level });
        return null;
      }
      case 'sysfn':
      case 'ef':
      case 'sysdys': {
        const who = s || (a === 'ef' ? 'lv' : null);
        if (who === 'valve' && a === 'sysfn') return only('normal') ? { quiet: true } : null; // "normal mitral valve structure and function": the structure part carries the statement
        if (who !== 'lv' && who !== 'rv') return null;
        const d = who + '_fn';
        if (a === 'ef' && extra && extra.n)
          return who === 'lv' && extra.u === '%' && only() && extra.n.every(x => x >= 5 && x <= 90)
            ? st(d, 'number', extra.gt ? { n: extra.n, gt: true } : { n: extra.n })
            : null;
        if (a === 'sysdys')
          return only('neg') && f.neg
            ? st(d, 'normal')
            : only('sev', 'present')
              ? st(d, graded ? worse(sev) : sev ? null : 'reduced')
              : null;
        if (only('normal') || only('preserved')) return st(d, 'normal');
        if (only('hyper')) return st(d, 'hyperdynamic');
        if (only('lownormal')) return st(d, 'low_normal');
        if (f.dec && only('dec', 'sev')) return st(d, graded ? worse(sev) : sev ? null : 'reduced');
        return null;
      }
      case 'wall':
        if (s !== 'lv') return null;
        if (only('normal')) return st('lv_wall', 'normal');
        if (f.inc && only('inc', 'sev')) return st('lv_wall', graded ? 'lvh_' + worse(sev) : sev ? null : 'lvh');
        return null;
      case 'hyp':
        if (s !== 'lv' && !(A.kind && !s)) return null;
        if (A.kind === 'eccentric') return only('present') ? st('lv_wall', 'eccentric_lvh') : null;
        if (A.kind === 'septal') return only('present') ? st('lv_wall', 'septal') : null;
        if (only('neg') && f.neg) return st('lv_wall', 'normal');
        if (only('sev', 'present')) return st('lv_wall', graded ? 'lvh_' + worse(sev) : sev ? null : 'lvh');
        return null;
      case 'remodel':
        return (!s || s === 'lv') && only('present') ? st('lv_wall', 'remodelling') : null;
      case 'diast':
        if (s && s !== 'lv') return null;
        return only('normal')
          ? st('lv_dd', 'normal')
          : only('indet')
            ? st('lv_dd', 'indeterminate')
            : only('dec') || only('abnl')
              ? st('lv_dd', 'abnormal')
              : null;
      case 'diastdys':
        if (s && s !== 'lv') return null;
        if (only('neg') && f.neg) return st('lv_dd', 'normal');
        if (f.grade && only('grade', 'present')) return st('lv_dd', 'grade' + f.grade.n);
        if (sev && only('sev'))
          return /^(mild|moderate|severe)$/.test(sev) ? st('lv_dd', 'grade' + { mild: 1, moderate: 2, severe: 3 }[sev]) : null; // Atul's templates: mild / moderate / severe = grade 1 / 2 / 3
        return only('present') ? st('lv_dd', 'abnormal') : null;
      case 'relax':
        if (s && s !== 'lv') return null;
        return f.grade && only('grade') ? st('lv_dd', 'grade' + f.grade.n) : only('present', 'sev') ? st('lv_dd', 'abnormal') : null;
      case 'fillp':
        if (s && s !== 'lv') return null;
        return only('normal')
          ? st('lap', 'normal')
          : only('elevated') || only('inc')
            ? st('lap', 'elevated')
            : only('indet')
              ? st('lap', 'indeterminate')
              : null;
      case 'wma':
        if (s && s !== 'lv') return null;
        return only('neg') && f.neg ? st('rwma', 'none') : only('present') && f.present ? st('rwma', 'present') : null;
      case 'wm':
        if (s && s !== 'lv') return null;
        return only('normal') ? st('rwma', 'none') : only('abnl') ? st('rwma', 'present') : null;
      case 'kin': // wall segments + hypokinetic / akinetic / dyskinetic
        if (s && s !== 'lv') return null;
        return extra && extra.g && only('kin', 'sev') ? st('rwma', 'present') : null;
      case 'regurg':
      case 'stenosis':
        if (only('neg') && f.neg) return valve(a === 'regurg' ? 'regurgitation' : 'stenosis', 'none');
        if (only('sev') && sev && !(a === 'stenosis' && sev === 'trace')) return valve(a === 'regurg' ? 'regurgitation' : 'stenosis', sev);
        return null;
      case 'sclerosis':
        return only('neg') && f.neg
          ? valve('sclerosis', 'none')
          : only('sev', 'present', 'sclerotic')
            ? valve('sclerosis', 'present')
            : null;
      case 'struct':
        if (only('normal') || only('structnormal')) return valve('structure', 'normal');
        if ((f.abn || f.cusp) && only('abn', 'cusp', 'sev', 'tri', 'opens')) return valve('structure', 'abnormal');
        if (only('neg', 'abn') && f.neg && f.abn) return s === 'valve' ? { quiet: true } : null; // "no mitral valve prolapse": nothing to compare
        if (only('opens')) return s === 'valve' && S.valve === 'aortic' ? { quiet: true } : null;
        if (f.tri && only('tri', 'opens', 'normal')) return s === 'valve' && S.valve === 'aortic' ? valve('structure', 'normal') : null; // Atul, Dec 2: "aortic valve is tricuspid" = structure normal
        if (only('abnl')) return valve('structure', 'abnormal');
        return null;
      case 'effusion': {
        if (s !== 'peri') return null;
        if (only('neg') && f.neg) return st('peri_eff', 'none');
        if (only('small')) return st('peri_eff', 'small');
        if (only('large')) return st('peri_eff', 'large');
        if (only('medium')) return st('peri_eff', 'moderate');
        if (only('tiny')) return st('peri_eff', 'trivial'); // vocabulary note: medium = moderate
        if (only('sev'))
          return sev === 'moderate' ? st('peri_eff', 'moderate') : f.sev.word === 'trivial' ? st('peri_eff', 'trivial') : null;
        return null;
      }
      case 'tamponade':
        return only('neg') && f.neg ? st('tamponade', 'absent') : only('present') && f.present ? st('tamponade', 'present') : null;
      case 'rvsp':
        if (extra && extra.n) {
          if (extra.u !== 'mmhg' || extra.n.length !== 1) return null;
          if (only()) return st('rvsp', 'number', { n: extra.n });
          const gr = mk(S, A, f); // Dec 8 (Atul): "Normal RVSP of 34 mmHg": the grade, with its number
          return gr && gr.d === 'rvsp' ? Object.assign(gr, { n: extra.n }) : null;
        }
        if (only('normal')) return st('rvsp', 'normal');
        if ((f.elevated || f.inc) && only('elevated', 'inc', 'sev')) return st('rvsp', graded ? worse(sev) : sev ? null : 'elevated');
        return null;
      case 'ph':
        if (only('neg') && f.neg) return st('rvsp', 'normal');
        return only('sev', 'present') ? st('rvsp', graded ? worse(sev) : sev ? null : 'elevated') : null;
      case 'abnstruct':
        if (only('neg') && f.neg) return s === 'valve' ? { quiet: true } : null; // "no mitral valve prolapse": nothing to compare
        return only('present', 'sev') ? valve('structure', 'abnormal') : null;
      case 'prosthesis': // ASE 2002: normally / abnormally functioning mechanical or bioprosthetic valve
        if (s !== 'valve' || f.neg) return null;
        return only('prosth', 'normfn', 'present') && f.normfn
          ? valve('prosthesis', 'normal')
          : only('prosth', 'abnfn', 'present') && f.abnfn
            ? valve('prosthesis', 'abnormal')
            : only('prosth', 'present')
              ? valve('prosthesis', 'present')
              : null;
      case 'collapse': // IVC: joined with its size at the end of the sentence
        if (s !== 'ivc') return null;
        return only('normal') || only('gt50')
          ? { ivc: 'collapse', v: 'normal' }
          : only('poor') || only('dec') || only('lt50')
            ? { ivc: 'collapse', v: 'poor' }
            : null;
      case 'rap':
        if (extra && extra.n) return extra.u === 'mmhg' && extra.n.length === 1 && only() ? { rapn: extra.n } : null; // kept for the IVC statement in the same sentence; alone, the number is the measurements' job
        return only('normal')
          ? st('rap', 'normal')
          : (f.elevated || f.inc) && only('elevated', 'inc', 'sev')
            ? st('rap', 'elevated')
            : null; // Atul, Dec 3: a graded increase is read as elevated, never graded
    }
    return null;
  }

  // tokens → segments at joining words
  function segments(toks) {
    const segs = [[]];
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      if (t.kind === 'C') {
        segs.push([]);
        segs[segs.length - 1].joined = t.word || ',';
        segs[segs.length - 1].slash = !!t.data.slash;
        segs[segs.length - 1].dash = !!t.data.dash;
        continue;
      }
      const cur = segs[segs.length - 1];
      // "aortic sclerosis without stenosis": a "no" written after one attribute and before the next belongs to the next
      if (t.kind === 'V' && t.data.v === 'neg' && cur.some(x => x.kind === 'A')) {
        let later = false;
        for (let j = k + 1; j < toks.length && toks[j].kind !== 'C'; j++) if (toks[j].kind === 'A') later = true;
        if (later) {
          segs.push([t]);
          continue;
        }
      }
      cur.push(t);
    }
    return segs
      .map(list => {
        const g = {
          S: [],
          A: [],
          V: [],
          O: 0,
          G: 0,
          n: null,
          u: null,
          list,
          joined: list.joined,
          slash: list.slash,
          dash: list.dash,
          a: list.length ? list[0].a : 0,
          b: list.length ? Math.max(list[list.length - 1].b, list[list.length - 1].tail || 0) : 0,
          there: false
        };
        for (const t of list) {
          if (t.kind === 'S') {
            g.S.push(t);
            if (t.both) g.multi = true;
          } else if (t.kind === 'A') g.A.push(t);
          else if (t.kind === 'V') g.V.push(t);
          else if (t.kind === 'G') g.G++;
          else if (t.kind === 'O') g.O++;
          else if (t.kind === 'Q') {
            g.q = true;
            g.gt = !!t.data.gt;
          } else if (t.kind === 'N') {
            if (g.n || t.data.slash) g.bad = true;
            g.n = t.data.n;
          } else if (t.kind === 'U') g.u = t.data.u;
          else if (t.kind === 'F' && /^there\s+(?:is|are|was|were)$/.test(t.word || '')) g.there = true;
        }
        return g;
      })
      .filter((g, i, all) => {
        if (g.list.some(t => t.kind !== 'F')) return true;
        if (i && /^(?:and|or)$/.test(g.joined || '')) all[i - 1].then = g.joined; // its last item is a word it does not know
        return false;
      })
      .filter(
        g =>
          !(g.meas =
            g.list.every(t => /^[MNUFQ]$/.test(t.kind) || (t.kind === 'V' && t.data.v === 'normal')) && g.list.some(t => t.kind === 'M'))
      ); // a part that is only a measurement and its number says nothing in words
  }
  function flags(V, there) {
    const f = {};
    for (const t of V) {
      const k = t.data.v;
      if (k === 'sev') {
        if (f.sev && /to mild$/.test(f.sev.word || '') && t.data.sev === 'trace' && t.data.older) continue; // "Trivial to mild (physiologic)"
        f.sev =
          f.sev && f.sev.sev === t.data.sev && !f.sev.dup && f.sev.word !== t.word
            ? f.sev
            : f.sev
              ? { dup: true }
              : { sev: t.data.sev, word: t.word, tr: t.data.tr, atria: t.data.atria, stenosis: t.data.stenosis, bl: t.data.bl };
      } else if (k === 'grade') {
        if (f.grade) return null;
        f.grade = t.data;
      } else {
        if (f[k] && k !== 'abn') return null;
        f[k] = true;
        if (t.data.nosig) f.nosig = true;
      }
    }
    return f;
  }

  // ---------- which value belongs to which finding (Dec 25, 2026) ----------
  // V2 borrowed a value from the part beside it, and passed a structure on, more freely than a sentence allows: "Global hypokinesis, AR none"
  // was read as a normal LV function. The checks below are V4's, without any of its new wordings. When a value, a "no" or a structure could
  // belong to either of two parts, the sentence is left unread, whole, for the user.

  // a finding named by a noun takes "no" or a grade from the part beside it, never "reduced" or "normal" ("reduced function and global hypokinesis")
  const NOUN = /^(regurg|stenosis|sclerosis|hyp|sysdys|diastdys|relax|ph|effusion|tamponade|wma|dilatation|remodel|abnstruct)$/;
  const LESION = /^(?:regurg|stenosis)$/;
  // "mild AS and AR" shares its grade; "severe enlargement, global hypokinesis" and "mild LVH and diastolic dysfunction" don't
  const sameKind = (a, b) => a === b || (LESION.test(a) && LESION.test(b));
  // a number with its grade ("Normal RVSP of 34 mmHg"): the structures and attributes that may stand in the same part as the two
  const NEAR = {
    ef: [/^(?:lv|it)$/, /^(?:ef|sysfn|sysdys)$/],
    rvsp: [/^(?:rv|pa|it)$/, /^(?:rvsp|ph)$/],
    rap: [/^(?:ra|ivc|it)$/, /^(?:rap|size|collapse)$/]
  };
  // "normal RV size RVSP 55 mmHg", with no comma, does not say that the RVSP is normal
  const mixed = g =>
    !!((g.n || g.num) && g.V.length) &&
    g.A.some(t => NEAR[t.data.a] && (g.S.some(x => !NEAR[t.data.a][0].test(x.data.s)) || g.A.some(x => !NEAR[t.data.a][1].test(x.data.a))));
  // a change over time or a printed normal range is not this study's value: "LVEF decreased by 10%", "LV has enlarged", "Normal RVSP is 35 mmHg"
  const CHANGE =
    /\b(?:has|have|had)\s+(?:\w+ly\s+)?(?:been\s+)?(?:increased|decreased|reduced|enlarged|dilated|improved|worsened|progressed|fallen|risen|dropped|declined|deteriorated|normali[sz]ed)\b|\b(?:increas|decreas|reduc|improv|elevat|rais|declin|dropp|fall|fell|ris|rose)\w*\s+(?:\w+\s+)?(?:by|from)\s+(?:about\s+|approximately\s+|~\s*)?\d+(?!\d*-?d\b)/i;
  const RANGE =
    /\bnormal\s+(?:lvef|lv ef|ef|ejection fraction|rvsp|pasp|values?|range|limits?)\s*(?:is|are|=|:)\s*(?:[<>]\s*)?\d|\breference\s+(?:range|value|limit)/i;
  // ... nor is the "normal" of "LVEF 35% (normal 52-72%)": a number before it and one after it
  const ranged = (segs, text) =>
    segs.some(g =>
      g.V.some(
        t =>
          t.data.v === 'normal' &&
          /(?:\d\s*(?:%|mm ?hg|mm|cm|ml(?:\/m2)?|g\/m2)?[^a-z\d]{0,6}|\(\s*)$/i.test(text.slice(0, t.a)) &&
          /^\s*(?:is|are|[:=])?\s*(?:[<>\u2264\u2265]=?\s*)?\d/i.test(text.slice(t.b))
      )
    );
  const NUMBERED = /\d *(?:%|mm ?hg|mm|cm)? *(?:and|&|,|\/) *\d[\d.]* *(?:%|mm ?hg|mm|cm)?[ ,(]*resp/i; // "36 and 38 mm respectively"
  // turns of phrase that take back what stands beside them: "down from moderate", "at worst moderate", "anything but normal", "severe AS per patient"
  const TAKEN =
    /\b(?:up|down|far|away)\s+from\b|\b(?:short|shy)\s+of\b|\bat\s+(?:best|worst|(?:the\s+)?age)\b|\banything\s+but\b|\bconceivabl\w+|\bper\s+(?:the\s+|her\s+|his\s+)?(?:patient|family|dr|doctor|chart|records?|referr\w+)\b|\bf\/u\b|\b(?:stud(?:y|ies)|exam(?:ination)?|echo(?:cardiogra(?:m|phy))?|tte|tee|test)\b(?:\s+\w+){0,3}\s+for\b/i;
  // a finding with a year or a date is another study's ("Moderate MR in 2019", "Severe AS (2021)"). Not the year of a guideline ("by ASE 2016
  // criteria"), nor that of an operation when only the prosthesis or the device is read ("Bioprosthetic AVR (2019), normally functioning")
  const DATE =
    /(?:^|[^\w.,/])(?:19[5-9]\d|20[0-4]\d)(?![\w%]|[.,]\d| *(?:%|m[lms]|cm|ms|g|hz)\b)|(?:^|[^\w./-])(?:\d{4}[/.-](?:0?\d|1[0-2])[/.-][0-3]?\d|[0-3]?\d[/.-][0-3]?\d[/.-](?:\d\d)?\d\d)(?![\w%]|[.,]\d)/i;
  const GUIDELINE = '(?:ase|eacvi|esc|eacts|acc|aha|bse|cse|guidelines?|criteria|recommendations?)';
  const GUIDELINES = new RegExp(
    `\\b${GUIDELINE}\\b[^\\d,;()]{0,30}(?:19|20)\\d\\d|\\b(?:19|20)\\d\\d[^\\d,;()]{0,30}\\b${GUIDELINE}\\b`,
    'gi'
  );
  const dated = t => DATE.test(t.replace(GUIDELINES, ' '));
  const TIMELESS = /^(?:prosthesis|other|comparison|limitation)$/;
  const older = (out, t) => out.some(x => !TIMELESS.test(x.lesion || x.d)) && dated(t);
  // a heading for an earlier study or for reference values ("Previous examination", "Reference ranges")
  const EARLIER = /\b(?:previous|prior|last|old|earlier)\b|\breference\b|\bnormal (?:values?|ranges?)\b/i;

  // phrases that say all there is to say: no "no" before them reaches them ("no LVH, the study was technically difficult")
  const WHOLE = /^(?:limitation|quality|comparison|rhythm\w+|otherst|globalnormal|rvspna|prosfix|quietok|valvesall)$/;
  // findings that are not about the chamber named beside them ("mildly dilated LA and RA, RVSP 45 mmHg")
  const APART = /^(?:ef|rvsp|ph|rap|fillp|diast|diastdys|relax|effusion|tamponade|wm|wma|remodel)$/;
  // how far a "no" or a "not" reaches, and whose finding it is → true when it could be read two ways
  const LISTED = /^(?:or|\/|and|,)$/;
  const ored = g => g.joined === 'or' || g.then === 'or'; // "or", also before a last item it does not know
  const denies = g =>
    g.V.some(t => t.data.v === 'neg' || /^(?:not|non)/.test(t.word || '')) ||
    g.A.some(t => t.data.a === 'valvesall' && /^no\b/.test(t.word || ''));
  function scope(segs, ctxS) {
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i];
      // "RV global hypokinesis": a finding the word list gives to the LV, beside the right ventricle's name or heading
      if (
        g.A.some(t => t.data.s && t.data.s.s === 'lv' && !/\blv|left/.test(t.word || '')) &&
        (g.S.some(t => t.data.s === 'rv') ||
          (ctxS && ctxS.s === 'rv') ||
          (i &&
            segs[i - 1].S.some(t => t.data.s === 'rv') &&
            !(segs[i - 1].A.some(t => t.data.a === 'sysfn') && segs[i - 1].V.some(t => t.data.v === 'normal')))) // "RV function normal, global hypokinesis"
      )
        return true;
      // "mitral valve prolapse without flail leaflet": what is stated comes before the "no"
      const neg = g.V.find(t => t.data.v === 'neg');
      if (neg && g.V.some(t => t.data.v === 'abn' && t.a < neg.a)) return true;
      const h = segs[i + 1];
      if (!h) continue;
      // "normal LA and RA pressure": size of one, pressure of the other, or both pressures
      if (
        g.S.length &&
        !g.A.length &&
        !g.O &&
        g.V.length &&
        h.joined === 'and' &&
        h.A.length &&
        /^(rap|fillp|rvsp)$/.test(h.A[0].data.a) &&
        !(h.V.length || h.n) // "LA moderately dilated and RVSP 45 mmHg" says both
      )
        return true;
      if (!denies(g) || (neg && g.A.some(t => t.b <= neg.a))) continue; // "AR none, LVH": a "none" after its finding reaches no further
      const plain = g.V.some(t => t.data.v === 'neg');
      for (let j = i + 1; j < segs.length; j++) {
        const k = segs[j],
          valued = k.V.some(t => t.data.v !== 'neg'),
          named = k.O || k.A.some(t => !WHOLE.test(t.data.a));
        if (k.V.some(t => t.data.v === 'neg')) break;
        // "no AS or severe AR", "no MR or dilated left atrium": what follows "or" is denied too, whatever its own word says
        if (/^(?:or|\/)$/.test(k.joined) && valued) return true;
        // "not dilated and enlarged"; "no RV enlargement, hypokinesis or raised RVSP"
        if (valued && !plain && k.joined === 'and' && !k.S.length && !k.A.length) return true;
        if (valued && k.joined === ',' && (k.then === 'or' || segs.slice(j + 1).some(ored))) return true;
        if (valued || k.n) break;
        if (!named) continue;
        if ((!plain || !k.A.length) && (k.dash || k.joined === 'but')) break; // "no significant valve disease - concentric remodelling"
        if (!plain) return true; // "no significant valve disease or pulmonary hypertension"
        // "no RWMA with global hypokinesis", "no LVH but there is LA enlargement": the "no" may stop before it
        if (!LISTED.test(k.joined) || k.there) return true;
        const ends = segs.slice(i + 1).some(ored),
          lesion = x => x.O || x.A.every(t => /^(regurg|stenosis|effusion|sclerosis)$/.test(t.data.a));
        if (k.joined !== 'or' && !ends && !(lesion(k) && lesion(g)) && !(k.A.length && g.A.length && k.A[0].data.a === g.A[0].data.a))
          return true;
      }
    }
    return false;
  }

  // the value V2.0 gave such a part: the one written before it, or else the next one written after its own finding, whatever they belonged to
  function borrowed(segs, i, prev) {
    if (prev && prev.was) return prev.was;
    const nx = segs.slice(i + 1).find(h => h.V.length);
    return nx && nx.A.length && nx.V[0].a > nx.A[nx.A.length - 1].a ? nx.V : [];
  }
  // the value of a part that has none of its own ("LV size and systolic function are normal", "mild MR and TR")
  // → value tokens; [] when the finding stands by itself; null when it could be read two ways
  function borrow(segs, i, prev, a) {
    const g = segs[i],
      noun = NOUN.test(a),
      k = segs.findIndex((h, x) => x > i && h.V.length),
      nx = segs[k],
      b = nx && nx.A.length && nx.V[0].a > nx.A[nx.A.length - 1].a ? nx.A[0].data.a : null, // the next value stands after its finding ("AR none")
      kin = b && (noun ? sameKind(a, b) : !NOUN.test(b)), // and could be this one's too ("MR and TR are mild", "LV size and function are normal")
      listed = kin && segs.slice(i + 1, k + 1).every(h => /^(?:and|or|,)$/.test(h.joined)) && /^(?:and|or)$/.test(nx.joined),
      // a value written before the first attribute carries on
      before = prev && prev.prefix && !(noun && !prev.V.every(t => t.data.v === 'neg' || (t.data.v === 'sev' && sameKind(prev.A, a)))),
      // a part with a verb of its own ("MR is noted, AS is severe") is a sentence of its own: the next part's grade is not its grade
      own = g.list.some(
        t =>
          t.kind === 'F' &&
          /^(?:is|are|was|were|appears?|noted|seen|there (?:is|are|was|were)|observed|detected|visualized)$/.test(t.word || '')
      ),
      // "mildly dilated aortic root, LV size and systolic function are normal", "severe AS, MR and TR are mild": both a grade before and one
      // after, and another structure or lesion in between
      both =
        before && kin && !own && (noun || (g.S.length && prev.S && (g.S[0].data.s !== prev.S.s || g.S[0].data.valve !== prev.S.valve)));
    const ended =
      (/^(?:and|or)$/.test(g.joined) && k === i + 1 && !/^(?:and|or)$/.test(nx.joined)) || // "mild MR and TR, AS severe": that list has ended
      (g.joined === 'or' && before && prev.V.every(t => t.data.v === 'neg')); // "no AS or AR or MS, MR trace"
    if (both && !ended && (!listed || /^(?:and|or)$/.test(g.joined))) return null;
    if (before && (!both || ended)) {
      if (noun) {
        const own = (g.S[0] || {}).data || g.A[0].data.s || {},
          again = a === 'sysdys' && prev.A === a && !!prev.S && own.s === prev.S.s; // "severe LV dysfunction with global hypokinesis": one finding, said twice
        const end = segs.findIndex((h, x) => x > i && h.joined !== ','), // the list this part is in ends with "and" or "or"
          more = segs.slice(i, end > 0 ? end : segs.length).find(h => h.then), // "no dilatation, hypertrophy or <a word it does not know>"
          last = more ? more.then : end > 0 ? segs[end].joined : '';
        if (prev.V.every(t => t.data.v === 'neg')) {
          // "no AS, AR" and "no LVH, diastolic dysfunction or effusion" are lists of what is absent; "no LVH and diastolic dysfunction" may
          // not be, and after "no ASD or PFO, ..." the list has ended. Things that are there or not (a clot, a vegetation, a shunt, an
          // effusion) and lesions make such a list by themselves
          const thing = x => !x || /^(?:effusion|tamponade)$/.test(x),
            alike = (LESION.test(a) && LESION.test(prev.A || '')) || (thing(a) && thing(prev.A));
          if (g.joined !== 'or' && !alike && (g.joined === ',' ? last : '') !== 'or') return null;
          if (g.joined !== 'or' && segs[i - 1].joined === 'or') return null;
        } else if (!/^(?:and|or)$/.test(g.joined) && !(g.slash && sameKind(prev.A, a)) && !again) {
          // "trace MR/TR" shares its grade. "Severe AS, MR": the MR has no grade. "Mild MR, TR and AR" is one list of the same lesion, ended by "and"
          const list =
            end > 0 &&
            /^(?:and|or)$/.test(last) &&
            segs.slice(i, end + 1).every(h => h.A.length === 1 && h.A[0].data.a === a && !h.V.length && !h.n);
          if (!(list && prev.A === a)) return null;
        }
      }
      return prev.V;
    }
    if (!own && b) {
      if (kin) return noun && !listed ? null : nx.V; // "MR, AS severe": both, or only the second?
      if (noun && nx.list.some(t => /^(?:are|were)$/.test(t.word || ''))) return null; // "LVH and diastolic dysfunction are mild"
    }
    return [];
  }

  // ---------- read in part: where a passed-over word may stand (Dec 25, 2026) ----------
  // V2 passes over each unknown word where it stands and reads the rest ("Moderate functional MR" = moderate MR). That goes wrong when the
  // unknown word is what the sentence is about ("Normal LV strain", "LA appendage dilated"), a grade ("mild-mod MR"), or a second finding that
  // then takes the value of the first ("Normal LA size, huge RA")
  // words that change nothing wherever they stand
  const PASS =
    /^(?:|&|although|though|while|whilst|whereas|however|definite|\w+ly|i|we|see|note|made|according|find|found|shows?|showed|showing|reveal(?:s|ed)?|demonstrat(?:es|ed|ing)|display(?:s|ed)|exhibits?|has|have|this|these|which|its|both|all|also|again|now|still|remains?|remained|identified|appreciated|observed|evident|visible|detectable|discernible|appreciable|identifiable|demonstrable|shown|documented|recorded|appeared|appearing|look(?:s|ed|ing)|seem(?:s|ed)?|stay(?:s|ed)|been|being|quite|very|pretty|well|within|around|today|just|only|yet|percent|pct|graded|rated|classified|quantified|judged|deemed|felt|assessed|considered|estimated|interpreted|e\/[ea]|evidence|any|significant|echo|echocardiographic|sonographic|features?|signs?|findings?|pattern|amounts?|degree|severity|extent|functional|degenerative|isch(?:a?e)mic|organic|physiological|valvar|senile|fibrocalcific|associated|accompan(?:ied|ying)|attendant|concomitant|coexist(?:ing|ent)|result(?:ing|ant)|consequent(?:ial)?|causing|producing|giving|yielding|creating|some|single|multiple|colou?r|contractile|pump|end|systolic|diastolic|biplane|tubular|global|overall|ventricular|proximal|entire|whole|throughout|somewhat|additional|measur\w*|cavity|chamber|internal|calib(?:er|re)|dimensions?|diameters?|volumes?|index|max|visuali[sz]ed)$/;
  const WALLS = /^(?:focal|segmental|locali[sz]ed|diffuse|generali[sz]ed)$/; // of wall motion or systolic function: "no focal wall motion abnormality"
  const LEAFLET =
    /^(?:apparatus|morphology|structure|opening|excursion|mobility|separation|motion|aspect|appearance|tips?|edges?|margins?|bod(?:y|ies)|bell(?:y|ies)|chord\w*|commissur\w*|raphe|coronary|right|left|scallops?|[ap][123])$/; // "rheumatic aspect", "flail P2"
  // of a lesion: "severe low-flow, low-gradient stenosis", "moderate pansystolic regurgitation". After a "no" they would limit what is denied
  const KIND =
    /^(?:high|low|flow|gradient|classical|paradoxical|calcific|true|pansystolic|holosystolic|late|transvalvular|commissural|congenital|acquired|acute|chronic|new|long-?standing|underlying|superimposed|isolated|combined|mixed|predominant|dominant|overt|frank|obvious|notable|broad|narrow|swirling|dense)$/;
  const VALVULAR = /^valv(?:e|ular)$/;
  const SIZES = /^(?:cavity|chamber|internal|calib(?:er|re)|dimensions?|diameters?|volumes?|measur\w*)$/;
  const ASPECT = /^(?:systolic|diastolic|pump|contractile|functional|pattern|index|end|max|findings?|features?|signs?)$/; // of a chamber, and not its size
  const SHAPE = /^(?:morphology|structure|anatomy|appearance|configuration)$/; // of a valve: "Mitral valve: normal morphology"
  // a grade in a short form or a word that V2 does not know ("mild-mod MR", "Gr I", "huge")
  const GRADEWORD = /^(?:gr|grade|mod(?:er\w*)?|sev(?:er(?!al$)\w*)?|tr|triv|ii|iii|iv)$/;
  // ... or one typing error away from a grade ("midly", "modrate") or from a "no" ("Mo LVH")
  const oneOff = (a, b) => {
    let i = 0,
      j = 0;
    while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const x = a.slice(i, a.length - j),
      y = b.slice(i, b.length - j);
    return (x.length < 2 && y.length < 2) || (x.length === 2 && y === x[1] + x[0]);
  };
  const DENIALS = ['no', 'not', 'without'];
  const GRADES = 'mild mildly moderate moderately severe severely trace trivial minimal slight slightly borderline normal'.split(' ');
  const ORDINARY =
    /^(?:mid|tract|track|traced|tracer|formal|light|sight|to|on|or|do|so|go|now|not|non|nor|nl|ao|co|po|mo|nc|ne|hot|dot|lot|got|net|nut|note|knot)$/; // words of their own
  const misspelt = (w, list) => /^[a-z0-9]+$/.test(w) && !ORDINARY.test(w) && list.some(k => k !== w && oneOff(w, k));
  const FLIPS =
    /^(?:near\w*|almost|approach\w*|close|towards?|verging|bordering|least|most|beyond|exceed\w*|upper|lower|threshold|range|limits?|cut\w*|target\w*|definition\w*|relative\w*|poor\w*|incomplete\w*|insufficient\w*|inadequate\w*|partial\w*|partly|virtual\w*|practically|barely|hardly|scarcely|rarely|seldom|loss|lost|fail\w*|ceas\w*|above|below|under|over|surpass\w*|sub(?!costal|jective|stantial)\w*|supra(?!sternal)\w*|para(?!sternal|doxical)\w*|peri\w*|intra\w*|extra\w*|semi(?!-?quant)\w*|quasi\w*|hyper|hypo|un|ab|anti|counter|twice|thrice|double|triple|half|quarter|third|opposite|reverse|inverse|minus|save|ish)$/;
  const BEATS = /^\s*(?:several|multiple|three|five|ten)?\s*(?:consecutive\s+)?(?:cardiac\s+|heart\s*)?(?:beats?|cycles?)\b/i; // "averaged over 5 beats"
  const PREP = /\b(?:by|on|in|at|for|per|via|using|from|with|due|as|to|indexed|based)\b|\(/;
  const LIMITED = /^(?:limited|poor|suboptimal|views?|images?|imaging|windows?|quality|study|acoustic)$/; // "although limited views"
  const plainWord = w => w.toLowerCase().replace(/^[^a-z0-9+]+|[^a-z0-9+]+$/g, '');
  // which part of the sentence, from one comma or joining word to the next, a place in it belongs to
  const parts = (toks, text) => {
    const cuts = toks
      .filter(t => t.kind === 'C')
      .map(t => t.a)
      .concat(toks.dropped.filter(([a, b]) => CUTS.test(text.slice(a, b).toLowerCase())).map(([a]) => a));
    return at => cuts.filter(a => a <= at).length;
  };
  // a value stuck to a sign ("-mild", "*severe*")
  const writes = w => {
    const t = /[a-z]/.test(w) && tokens(w);
    return !!t && t.some(x => x.kind === 'V');
  };
  // the label that opens a sentence ("Conclusion:", "Mitral valve, 2D:"): where it ends, or 0. "Moderate MR: ..." opens with a finding
  const labelTo = (text, toks) => {
    const end = (/^[^:]{1,70}:(?!\d)/.exec(text) || [''])[0].length;
    return toks.some(t => /^[AVO]$/.test(t.kind) && t.b <= end) ? 0 : end;
  };
  // ... and where words end that only open it ("Conclusion:", "In summary,"). "LA pressure: normal" is about the pressure
  const OPENING =
    /^\W*(?:(?:in|final|main|overall|study|other|additional|key|abnormal|significant|critical|important|detailed|echo\w*)\s+)*(?:conclusions?|impressions?|summary|comments?|interpretations?|results?|remarks?|opinion|findings?)\b\s*[:,\u2013-]?/i;
  const labelEnd = (text, toks) => {
    const end = labelTo(text, toks) || (OPENING.exec(text) || [''])[0].length;
    return toks.some(t => !/^[FC]$/.test(t.kind) && t.b <= end) ? 0 : end;
  };
  // nums: where suggest() took numbers out
  function passed(segs, toks, text, ctxS, nums) {
    const part = parts(toks, text),
      label = labelEnd(text, toks); // its words were checked before (labelled())
    const lost = toks.dropped
      .filter(([a, b]) => b > label && !(nums.names || []).some(([x, y]) => a >= x && a < y))
      .map(([a, b]) => ({
        a,
        b,
        w: plainWord(text.slice(a, b)) + ((nums.scallops || {})[b] || ''), // "P2": its number was taken out with the others
        cut: nums.some(at => at >= b && !/\S/.test(text.slice(b, at))), // its number was taken out ("grade 1")
        sign:
          /^\(?[-\u2013\u2212]+\)?$/.test(text.slice(a, b)) ||
          (/\+$/.test(text.slice(a, b)) && !/ \+ +[a-z(]/i.test(text.slice(a - 1, b + 4))), // "MR (-)", "mild+ MR"; not "MR + TR"
        plus: /^\+/.test(text.slice(a, b)) && nums.some(at => at < a && a - at < 5 && !/\S/.test(text.slice(at, a))), // "1+"
        p: part(a)
      }));
    const scallops = Object.keys(nums.scallops || {});
    if (scallops.length) {
      let v = ctxS;
      for (const g of segs) {
        v = g.S.length ? g.S[g.S.length - 1].data : g.A.reduce((x, t) => t.data.s || x, v);
        if (!(v && v.valve === 'mitral') && scallops.some(x => part(+x) === part(g.list[0].a))) return true; // "moderate TR, prolapse of A2 and mild MR"
      }
    }
    if (!lost.length) return false;
    const at = g => part(g.list[0].a),
      // nothing known stands between a word and what it is beside: "LV systolic performance", "sub-aortic"
      beside = (g, a, b) => !g.list.some(t => t.a >= a && t.b <= b && t.kind !== 'F');
    const graded = g => g.V.some(t => /^(?:sev|grade)$/.test(t.data.v));
    let S = ctxS, // the structure named last
      valve = ctxS; // ... or named by its lesion ("severe MR with flail P2")
    const of = v => !!valve && valve.valve === v,
      // A1 to P3 are the mitral valve's; "right coronary" is a cusp of the aortic valve, or an artery
      leaflet = x => LEAFLET.test(x.w) && (!/^[ap]\d/.test(x.w) || of('mitral')) && (x.w !== 'coronary' || of('aortic'));
    for (let i = 0; i < segs.length; i++) {
      if (segs[i].S.length) S = valve = segs[i].S[segs[i].S.length - 1].data;
      else valve = segs[i].A.reduce((v, t) => t.data.s || v, valve);
      const g = segs[i],
        here = lost.filter(x => x.p === at(g)),
        // "mildly dilated by volume index", "normal for age": words after a preposition say how or where, not what
        odd = here.filter(x => {
          const said = g.list.filter(t => /^[SAVO]$/.test(t.kind) && t.b <= x.a).pop();
          const of = re => g.A.some(t => re.test(t.data.a));
          if (
            (WALLS.test(x.w) && of(/^(?:wma|wm|sysfn|sysdys)$/)) ||
            ((VALVULAR.test(x.w) || (KIND.test(x.w) && !g.V.some(t => t.data.v === 'neg'))) && of(/^(?:stenosis|regurg)$/))
          )
            return false;
          if (x.w === 'longitudinal' && of(/^sysfn$/) && (g.S[0] || { data: S || {} }).data.s === 'rv') return false; // what TAPSE and S' measure
          return !PASS.test(x.w) && !GRADEWORD.test(x.w) && !(said && PREP.test(text.slice(said.b, x.b).toLowerCase()));
        });
      g.across = here.some(x => ACROSS.test(x.w)) || (g.G > 0 && g.list.every(t => t.kind !== 'G' || VIEW.test(text.slice(t.b))));
      // "mild-mod MR", "mod dilated", "tr TR", "mild+ MR", "MR (-)": the grade is one of the words it does not know
      if (
        here.some(
          x =>
            misspelt(x.w, GRADES) ||
            (GRADEWORD.test(x.w) &&
              !(x.cut && !segs.slice(0, i + 1).some(denies)) &&
              !(
                x.w === 'grade' &&
                g.V.some(t => t.data.v === 'sev' && !/\S/.test(text.slice(t.b, x.a))) &&
                !/^\s*\S/.test(text.slice(x.b))
              )) || // "MR of moderate grade"
            (x.sign &&
              !(x.plus && graded(g)) &&
              (!g.V.length || /\+/.test(x.w) || g.A.some(t => t.b <= x.a && /^[\s(]*$/.test(text.slice(t.b, x.a))))) ||
            writes(x.w)
        )
      )
        return true;
      // "\u2265 moderate MR": a grade or more
      if (here.some(x => /^[\u2264\u2265]$/.test(text.slice(x.a, x.b)) && g.V.some(t => t.a >= x.b && !/\S/.test(text.slice(x.b, t.a)))))
        return true;
      // "Mo LVH", "withuot effusion": a misspelt denial
      if (
        here.some(
          x =>
            (misspelt(x.w, DENIALS) && g.list.some(t => /^[SAVOG]$/.test(t.kind) && t.a >= x.b)) ||
            (/^(?:on|mo)$/.test(x.w) && g.A.some(t => t.a >= x.b && NOUN.test(t.data.a) && !/[a-z]/i.test(text.slice(x.b, t.a))))
        )
      )
        return true;
      // "mild to moderat MR": one end of a range of grades is not known
      if (here.some(x => g.V.some(t => t.data.v === 'sev' && /^\s*to\s*$/i.test(t.b <= x.a ? text.slice(t.b, x.a) : text.slice(x.b, t.a)))))
        return true;
      // "LVH without outflow obstruction", "global hypokinesis without scar": what is denied is one of the words it does not know, not the finding
      const neg = g.V.find(t => /^(?:no|without)$/.test(t.word || ''));
      if (neg && g.A.some(t => t.b <= neg.a) && !g.A.some(t => t.a >= neg.b)) return true;
      // "no apical wall motion abnormality" with "apical" misspelt: only one kind, or one place, is denied
      if (neg && !g.O && odd.some(x => x.a >= neg.b && beside(g, neg.b, x.a))) return true;
      // "LVH, mod-sev", "MR mild/mod": a grade stands by itself in the next part
      const next = lost.filter(x => x.p === at(g) + 1 && !segs.some(h => at(h) === x.p) && !PASS.test(x.w));
      if ((g.A.length || g.V.length) && next.length && next.every(x => GRADEWORD.test(x.w))) return true;
      // "coronary sinus 14 mm, mildly dilated": the part before names something it does not know
      if (
        !g.S.length &&
        !g.G &&
        !g.O &&
        !g.A.some(t => t.data.s || !/^(?:size|dilatation|sysfn|wall|struct)$/.test(t.data.a)) &&
        lost.some(x => x.p === at(g) - 1 && !PASS.test(x.w) && !segs.some(h => at(h) === x.p && (h.S.length || h.A.length || h.G || h.O)))
      )
        return true;
      // "loss of normal LV function", "hardly dilated", "sub-aortic stenosis", "paravalvular regurgitation": a word that turns the finding it stands with
      if (
        !g.O &&
        here.some(
          x =>
            (FLIPS.test(x.w) && !(x.w === 'over' && BEATS.test(text.slice(x.b)))) ||
            (x.w === 'low' && g.A.some(t => /^(?:ef|sysfn)$/.test(t.data.a))) // "low to normal LVEF"
        )
      )
        return true;
      // "lwo normal LVEF", "far from normal", "used to be normal": what stands right before "normal" may take it back
      if (
        !g.O &&
        here.some(
          x =>
            !PASS.test(x.w) &&
            g.V.some(
              t =>
                t.data.v === 'normal' &&
                t.a >= x.b &&
                (odd.includes(x) ? /^\W*(?:(?:from|of|to|be|been|than|as|the|a)\W+)*$/i : /^\W+(?:from|of|than)\W+$/i).test(
                  text.slice(x.b, t.a)
                )
            )
        )
      )
        return true;
      // "pulmonary vein stenosis", "mitral annular dilatation": a word between the structure and its finding makes it another structure
      if (
        odd.some(
          x =>
            g.S.some(t => t.b <= x.a && beside(g, t.b, x.a)) &&
            g.A.some(
              t =>
                t.data.a !== 'remodel' &&
                t.a >= x.b &&
                !g.list.some(f => f.a > x.a && f.a < t.a && (f.kind === 'V' || /^(?:is|are|was|were|has|have|with)$/.test(f.word || '')))
            )
        )
      )
        return true;
      // "LV systolic normal", "normal RV pump": not its size
      if (
        g.S.length &&
        !g.A.length &&
        !g.G &&
        !g.O &&
        g.V.some(t => /^(?:normal|dil|notdil|bdil)$/.test(t.data.v)) &&
        here.some(x => ASPECT.test(x.w) && g.S.some(t => t.b <= x.a && beside(g, t.b, x.a))) &&
        !here.some(x => SIZES.test(x.w))
      )
        return true;
      if (!odd.length) continue;
      // "Normal LA size, huge RA": the RA has a word of its own, which is not known
      const nx = segs[i + 1];
      if (
        bare(g) &&
        !(nx && nx.S.length && nx.list.some(t => /^(?:are|were)$/.test(t.word || '')) && !odd.some(x => x.a >= g.S[0].b)) && // "the native mitral and aortic valves are normal"
        !(nx && !nx.S.length && /^\s*:/.test(text.slice(g.S[0].b))) // "Mitral valve: rheumatic morphology, thickened": the name is a label
      ) {
        if (g.S[0].data.adj || (nx && !(nx.S.length || nx.O || (nx.A.length && nx.A.every(t => t.data.s))))) return true;
        g.over = true;
        continue;
      }
      // "mild MR and xyz TR": the TR has a word of its own
      if (g.A.length && !g.V.length && !g.n && borrowable(segs, i)) return true;
      // "LV function is reduced, coronary sinus is dilated": what is dilated is one of the words it does not know
      if (
        !g.S.length &&
        !g.G &&
        !g.O &&
        g.V.length &&
        !g.A.length &&
        !(
          S &&
          S.s === 'valve' &&
          (odd.every(x => SHAPE.test(x.w)) ||
            // a part of that valve ("restricted opening"; "thickened chordae" under its heading, or once it is abnormal already). After another
            // structure's name it may be a third one, misspelt
            (g.V.every(t => /^(?:abn|cusp|prosth|sev)$/.test(t.data.v)) &&
              (odd.every(leaflet) ||
                !segs.slice(0, i).some(h => h.S.length) ||
                segs.slice(0, i).some(h => h.V.some(t => t.data.v === 'abn')))))
        ) &&
        !(valve && valve.s === 'valve' && g.V.every(t => /^(?:abn|cusp|sev)$/.test(t.data.v)) && odd.every(leaflet)) &&
        !(i && /^(?:and|,)$/.test(g.joined) && bare(segs[i - 1]) && g.list.some(t => /^(?:are|were)$/.test(t.word || ''))) // "aortic root, ascending aorta and arch vessels are normal"
      ) {
        // "normal LV and RV, normal valves": something it does not know is normal. V2.0 gave that "normal" to the RV
        if (!(
          g.V.every(t => t.data.v === 'normal' && t.b <= odd[0].a) &&
          (nums.cuts || (i && bare(segs[i - 1]) && made(segs[i - 1].S[0].data, g)))
        ))
          return true;
        g.over = true;
        continue;
      }
      // "coronary sinus size is normal", "conduit stenosis": whose size or stenosis it is, is one of the words it does not know
      if (
        !g.S.length &&
        g.A.some(t => /^(?:size|dilatation|sysfn|sysdys|wall|struct|regurg|stenosis|sclerosis|collapse)$/.test(t.data.a) && !t.data.s)
      )
        return true;
      // "Normal LV strain", "LA appendage dilated", "mitral annulus calcified": the word after the structure says what is normal, dilated or calcified
      if (
        g.S.length &&
        !g.A.length &&
        g.V.some(t => /^(?:normal|dil|notdil|bdil|abn)$/.test(t.data.v)) &&
        odd.some(
          x => !(g.V.some(t => t.data.v === 'abn') && (leaflet(x) || x.w === 'disease')) && g.S.some(t => t.b <= x.a && beside(g, t.b, x.a))
        )
      )
        return true;
      // "descending aorta mildly dilated": which part of the aorta is one of the words it does not know
      if (!g.O && odd.some(x => g.S.some(t => (t.data.level === 'aorta' || t.both) && !/[a-z]/i.test(text.slice(x.b, t.a))))) return true;
    }
    return false;
  }
  // a structure's name and nothing said about it
  const bare = g => g.S.length > 0 && !g.A.length && !g.V.length && !g.G && !g.O;
  const borrowable = (segs, i) =>
    segs.slice(0, i).some(h => h.V.length) || segs.slice(i + 1).some(h => h.V.length && h.A.length && h.V[0].a > h.A[h.A.length - 1].a);

  // "RV basal diameter normal": the place is where the size was measured
  const ACROSS = /^(?:diameter|dimension)s?$/;
  const VIEW =
    /^\W*(?:\w+ +)?(?:\d|two|three|four|five|long|short|\w*chamber|views?|windows?|images?|imaging|approach|projections?|axis)\b/i; // "apical four chamber view"
  const across = g => !!g.across || g.list.some(t => t.kind === 'F' && ACROSS.test(t.word || ''));
  // the attribute a value word names by itself ("dilated" = size), for structure S and G wall segments
  function implied(f, G, S) {
    if (G && f.kin) return 'kin';
    // Dec 25: "the LV walls are normal" (thickness or motion?) and "the LV apex is dilated" are not the size of the ventricle
    if (G && S && S.s !== 'aorta' && (f.normal || f.dil || f.notdil || f.bdil)) return null; // but "the mid ascending aorta" is a place in it
    if (f.dil || f.notdil || f.bdil) return 'size';
    if (f.prosth || ((f.normfn || f.abnfn) && S && S.it)) return 'prosthesis';
    if (f.sclerotic) return 'sclerosis';
    if (f.hyper && Object.keys(f).length === 1) return 'sysfn';
    if (f.kin && !G && S && (S.s === 'lv' || S.s === 'rv')) return 'sysdys'; // Atul: a hypokinetic ventricle = reduced systolic function
    if (f.notseen && S) return 'notseen';
    if ((f.tri || f.opens) && !f.normal) return 'struct';
    if (S && (f.normal || f.structnormal)) return 'isnormal'; // "the left atrium is normal": read per structure in mk()
    return f.abn || f.cusp || f.structnormal ? 'struct' : null;
  }
  // V2.0 gave a structure named alone the finding of the part beside it, whatever that was. Where this made no sense ("Mildly dilated LA and
  // RA but mitral valve thickened") it left the sentence unread, and so does this version: the correction adds no reading. V4 reads it
  function made(S, h) {
    if (h.O) return true; // "normal LV and RV, no LV thrombus": the RV was lost, and the sentence read
    const f = flags(h.V);
    if (!f) return false;
    const a = !h.A.length && implied(f, h.list && across(h) ? 0 : h.G, S);
    if (a === 'sysdys') delete f.kin;
    return (h.A.length ? h.A.map(t => t.data) : a ? [{ a }] : [{}]).every(A => !!mk(A.s || S, A, f, { g: h.G }));
  }

  // one structure given two different values in one sentence ("LV size is normal or mildly dilated"). A finding said once with its grade
  // and once without ("LVEF is reduced, severe global hypokinesis") does not disagree with itself
  const BARE = { reduced: 1, dilated: 1, elevated: 1, lvh: 1, abnormal: 1 };
  const GRADE = /^(?:mild|moderate|severe|lvh_\w+|grade\d)$/;
  function clash(out) {
    const kind = x => [x.d, x.valve, x.lesion, x.level].join(':'),
      agree = (x, y) =>
        x.v === y.v ||
        (BARE[x.v] && GRADE.test(y.v)) ||
        (BARE[y.v] && GRADE.test(x.v)) ||
        (x.lesion === 'prosthesis' && [x.v, y.v].includes('present'));
    const said = out.filter(x => !/^(?:number|stated)$/.test(x.v));
    return said.some((x, i) => said.slice(i + 1).some(y => kind(x) === kind(y) && !agree(x, y)));
  }

  // one sentence (already without its final full stop) → [{ statement fields, a, b }] or null
  function sentence(text, ctxS, itS, loose) {
    const toks = tokens(text, loose);
    if (!toks || !toks.length) return null;
    for (let k = 0; k < toks.length; k++)
      if (toks[k].kind === 'S' && toks[k].data.s === 'it') {
        if (!itS) return null;
        toks[k] = Object.assign({}, toks[k], { data: Object.assign({}, itS, { adj: false, it: true }) });
      } // "It is ... functioning normally": the prosthesis of the sentence before
    if (guarded(text, toks) || CHANGE.test(text) || RANGE.test(text)) return null;
    // "TR graded as mild": "as" typed in small letters is aortic stenosis only right after a grade or a "no" ("mild as"), or at the start
    if (
      toks.some(
        (t, k) =>
          t.kind === 'A' &&
          text.slice(t.a, t.b) === 'as' &&
          /[a-z]/i.test(text.slice(0, t.a)) &&
          !/^ +(?:well|described|noted|mentioned|above|below|before|seen|shown|expected)\b/i.test(text.slice(t.b)) &&
          !(k && toks[k - 1].kind === 'V' && !/[a-z]/i.test(text.slice(toks[k - 1].b, t.a)))
      )
    )
      return null;
    let segs = segments(toks);
    if (loose) {
      const part = parts(toks, text);
      for (const g of segs) {
        g.num = loose.some(at => part(at) === part(g.list[0].a)); // suggest() took a number out of this part
        g.leaflet = Object.keys(loose.scallops || {}).some(at => part(+at) === part(g.list[0].a)); // it names A1 to P3
      }
      if (passed(segs, toks, text, ctxS, loose)) return null;
    }
    if (!segs.length)
      return toks.some(t => t.kind === 'M') && toks.some(t => t.kind === 'N' || (t.kind === 'V' && t.data.v === 'normal'))
        ? { none: true }
        : null; // only measurements and their numbers: no finding stated
    if (ranged(segs, text)) return null;
    // "LA and RA dilated, moderate and mild respectively": which value is whose is not worked out. "36 and 38 mm respectively" is about numbers
    if (/\brespective(?:ly)?\b|\bresp\b/i.test(text) && !NUMBERED.test(text) && !(loose && loose.numbered) && segs.some(g => g.V.length))
      return null;
    segs = segs.filter(g => !g.over || g.S.length);
    // "Mild TR, TR Vmax 2.6 m/s", read in part: the second TR names a measurement, not a finding. "1+ MR, mild MR" are two findings
    if (loose) {
      const part = parts(toks, text),
        // a measurement's name, or a number with its unit ("MR EROA 0.25 cm2")
        sizes = toks
          .filter(t => t.kind === 'M')
          .map(t => t.a)
          .concat(
            (loose.names || []).map(([a]) => a),
            loose.units || []
          ),
        lesion = g => {
          const A = g.A.length === 1 && !(g.S.length || g.V.length || g.G || g.O || g.n) && g.A[0];
          return A && A.data.s && /^(?:regurg|stenosis)$/.test(A.data.a) && sizes.some(x => x > A.a && part(x) === part(A.a)) && A.data;
        },
        graded = (h, x) => h.V.some(t => t.data.v === 'sev') && h.A.some(t => t.data.a === x.a && t.data.s && t.data.s.valve === x.s.valve);
      segs = segs.filter((g, i, all) => !lesion(g) || !all.some(h => graded(h, lesion(g))));
    }
    if (scope(segs, ctxS) || segs.some(mixed)) return null;
    // a list of wall segments runs on into the next part ("basal inferior and inferolateral walls are hypokinetic")
    for (let i = 0; i < segs.length - 1; i++) {
      const g = segs[i];
      if (g.G && !g.A.length && !g.V.length && !g.n && segs[i + 1].G) {
        const h = segs[i + 1];
        h.G += g.G;
        h.S = g.S.concat(h.S);
        h.a = g.a;
        segs.splice(i, 1);
        i--;
      }
    }
    // Dec 25: "normal LV and RV systolic function": "normal" and the function are shared by both. It was read as a normal LV size and a normal
    // RV function, and the LV's function was lost
    for (let i = 0; i < segs.length - 1; i++) {
      const g = segs[i],
        h = segs[i + 1];
      if (
        /^(?:and|or|,)$/.test(h.joined) &&
        g.S.length &&
        g.V.length &&
        g.V.every(t => t.data.v === 'normal') &&
        g.V[g.V.length - 1].a < g.S[0].a &&
        g.S.every(t => CHAMBER[t.data.s]) &&
        !(g.A.length || g.G || g.O || g.n) &&
        h.S.length &&
        h.S.every(t => CHAMBER[t.data.s] && !g.S.some(x => x.data.s === t.data.s)) && // not "normal LV and LV systolic function"
        h.A.length === 1 &&
        !h.A[0].data.s &&
        h.S[h.S.length - 1].a < h.A[0].a &&
        !(h.V.length || h.G || h.O || h.n) &&
        !(segs[i + 2] && /^(?:and|or)$/.test(segs[i + 2].joined) && !segs[i + 2].S.length && segs[i + 2].V.length) // "normal LA, LV size and function reduced"
      ) {
        if (!/^(?:size|sysfn)$/.test(h.A[0].data.a)) return null; // "normal RV and LV wall thickness": a finding with no wording for both chambers
        h.S = g.S.concat(h.S);
        h.V = g.V;
        h.list = g.list.concat(h.list);
        h.a = g.a;
        h.joined = g.joined;
        h.multi = true;
        segs.splice(i, 1);
        i--;
      }
    }
    // a structure named alone joins the structure beside it ("the aortic root and ascending aorta are normal in size")
    const lone = g => bare(g) && !g.n && !g.S[0].data.adj;
    for (let i = 0; i < segs.length; i++) {
      if (!lone(segs[i])) continue;
      if (segs[i].joined === 'but') return null; // "the LV is not dilated but the LA is"
      const nx = segs[i + 1],
        pv = segs[i - 1],
        cuts = !!loose && loose.cuts;
      let h = nx && (nx.S.length || (!nx.A.length && !nx.O && nx.V.length)) ? nx : pv && pv.S.length ? pv : null; // "It is well seated and is functioning normally": the value part takes the structure
      if (cuts && !h && segs[i].num) {
        segs.splice(i, 1); // "Aortic root 42 mm / mild LVH"
        i--;
        continue;
      }
      if (
        !h ||
        h.S.some(t => t.data.adj) ||
        (h.A.length &&
          h.S.length &&
          h.S.concat(segs[i].S).some(t => t.data.s !== h.S[0].data.s && !(CHAMBER[t.data.s] && CHAMBER[h.S[0].data.s])))
      )
        return null;
      // Dec 25: "Aortic root 42 mm, LA moderately dilated", read in part: the root is only measured, and took the grade of the LA
      const said = segs.find((x, k) => k > i && !lone(x)) || h; // the first part after it that says something
      // Dec 25: "RV dysfunction, LV normal", read in part: what is said about the RV is not known, and it took the "normal" of the LV
      if (segs[i].over) {
        if (!made(segs[i].S[0].data, h)) return null;
        segs.splice(i, 1);
        i--;
        continue;
      }
      if (
        segs[i].num &&
        !(h === nx && (!said.S.length || said.list.some(t => /^(?:are|were)$/.test(t.word || '')))) // "root 33 mm, normal"; "root 42 mm and ascending aorta 44 mm are dilated"
      ) {
        if (!made(segs[i].S[0].data, h === nx ? said : h)) return null;
        segs.splice(i, 1);
        i--;
        continue;
      }
      // Dec 25: "mildly dilated LA and RA, normal LV size": the value written before the first structure is this one's too, when the next part
      // has a structure of its own (the RA was read as normal). "Dilated LV and RV with reduced function" does not say whose function
      if (
        nx &&
        pv &&
        /^(?:and|or|,)$/.test(segs[i].joined) &&
        !(segs[i].joined === ',' && lone(nx)) && // "normal aortic root, ascending aorta and arch": a plain list
        pv.S.length &&
        pv.V.length &&
        !(pv.A.length || pv.G || pv.O || pv.n) &&
        pv.V[pv.V.length - 1].a < pv.S[0].a
      ) {
        if (lone(nx)) return null;
        if (/^(?:and|or)$/.test(nx.joined) && nx.S.length && (!nx.V.length || nx.V[0].a > nx.S[0].a)) {
          const verb = nx.list.find(t => t.kind === 'F' && /^(?:is|was|are|were)$/.test(t.word || ''));
          if (!verb) return null;
          if (/^(?:is|was)$/.test(verb.word)) h = pv; // "normal LV and the RV and RA are dilated": both of the last two
        } else if (nx.S.length || nx.O || (nx.A.length && nx.A.every(t => t.data.s || WHOLE.test(t.data.a) || APART.test(t.data.a))))
          h = pv;
        else return null;
        if (h === pv && nx.S.length && !made(segs[i].S[0].data, nx)) return null;
      }
      if (h === nx) {
        h.S = segs[i].S.concat(h.S);
        h.a = segs[i].a;
      } else {
        h.S = h.S.concat(segs[i].S);
        h.b = segs[i].b;
      }
      h.multi = true;
      segs.splice(i, 1);
      i--;
    }
    const out = [];
    let prev = null,
      quiet = 0;
    const ivc = {}; // the last segment's structure and values, for "normal LV size and systolic function"
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i];
      if (g.bad || (g.q && !(g.gt && g.n && g.n.length === 1 && g.A.some(t => t.data.a === 'ef'))) || (g.S.length > 1 && !g.multi))
        return null; // a comparison ("greater than") outside a plain measurement is not read
      if (g.O) {
        // a finding with no domain of its own: "no thrombus" states nothing to compare; named as present it is an "other finding"
        if (g.A.length || g.n) return null;
        const Vo = g.V.length ? g.V : prev && prev.prefix ? prev.V : []; // "no ASD or PFO": the "no" carries on
        const fo = flags(Vo);
        if (!fo) return null;
        const ks = Object.keys(fo);
        prev = { S: prev && prev.S, V: Vo, prefix: Vo.length > 0, was: Vo.length > 0 ? Vo : null };
        if (ks.length === 1 && fo.neg) {
          if (fo.nosig) return null;
          out.push({ d: 'other', v: 'stated', a: 0, b: text.length });
          continue;
        } // Atul, Dec 2: a finding named as absent ("No ASD") is kept as an other finding
        if (!g.V.length && !g.there && !(g.joined === 'with' && out.length) && !segs.every(h => h.O && !h.A.length && !h.S.length))
          return null; // named with no value word: placed only when the whole sentence is the finding ("Mitral annular calcification.")
        if (!g.V.length && !g.there) {
          out.push({ d: 'other', v: 'stated', a: 0, b: text.length });
          continue;
        }
        if (ks.every(k => ['sev', 'small', 'large', 'present'].includes(k)) && !(fo.sev && fo.sev.dup)) {
          out.push({ d: 'other', v: 'stated', a: g.a, b: g.b });
          continue;
        }
        return null;
      }
      // Dec 25: two structures with a finding or a number between them and nothing to part them ("biatrial enlargement aortic root 42 mm")
      if (
        g.S.some(
          (t, k) => k && t.data.s !== g.S[k - 1].data.s && g.list.some(x => /^[AVN]$/.test(x.kind) && x.a > g.S[k - 1].a && x.a < t.a)
        )
      )
        return null;
      if (g.A.length > 1 && g.V.some(v => v.a > g.A[0].a && v.a < g.A[g.A.length - 1].a)) return null; // a value between two attributes: unclear which it belongs to
      let V = g.V,
        whole = false;
      const firstA = g.A.length ? g.A[0].a : Infinity;
      // "trace mitral and tricuspid regurgitation": the first part takes its attribute from the next
      let As = g.A.map(t => t.data);
      if (
        !As.length &&
        g.S.length &&
        g.S[0].data.adj &&
        segs[i + 1] &&
        segs[i + 1].A.length === 1 &&
        !segs[i + 1].V.length &&
        segs[i + 1].S.length === 1 &&
        segs[i + 1].S[0].data.adj
      ) {
        As = [segs[i + 1].A[0].data];
        whole = true;
      }
      // Dec 25: two findings and one grade with nothing between them ("mild AR RV dysfunction", "no LVH global hypokinesis"): whose grade is it
      if (V.length && !whole) {
        const nouns = As.filter(A => NOUN.test(A.a));
        if (nouns.some(A => !sameKind(A.a, nouns[0].a)) && !nouns.every(A => /^(?:diastdys|relax)$/.test(A.a))) return null; // "grade I diastolic dysfunction (impaired relaxation)"
      }
      let was = V;
      if (As.length && !V.length && !g.n) {
        was = borrowed(segs, i, prev);
        if (g.num && was.length && !NOUN.test(As[0].a)) {
          // "Normal LV size, EF ~35%", read in part: the EF is that number, which is not read. It took the "normal"
          const S = g.S.length ? g.S[0].data : prev && prev.S;
          if (!made(S || ctxS, { A: g.A, V: was, G: g.G })) return null;
          continue;
        }
        const v = WHOLE.test(As[0].a) ? [] : borrow(segs, i, prev, As[0].a);
        if (!v) return null;
        if (v.length) {
          V = v;
          whole = true;
        }
      }
      const f0 = was === V ? null : flags(was);
      if (was !== V && !f0) return null;
      const f = flags(V);
      if (!f) return null;
      if (g.there && !Object.keys(f).length) f.present = true; // "there is concentric hypertrophy"
      // "moderate MR with LA enlargement": the LA is enlarged, with no grade. V2.0 gave it the grade of the MR
      if (f0 && f0.sev && !Object.keys(f).length && As.length === 1 && As[0].a === 'dilatation' && g.joined !== 'or') f.present = true;
      // Dec 25: "LV and RV size and function are normal": the second finding belongs to both, not only to the one named last
      const both =
        !g.S.length &&
        !g.G &&
        prev &&
        prev.Ss &&
        (As.length ? As.every(A => !A.s && /^(size|dilatation|sysfn|sysdys)$/.test(A.a)) : f.dil || f.notdil || f.bdil)
          ? prev.Ss.map(data => ({ data, carried: true }))
          : null;
      for (const St of g.S.length ? g.S : both || [null]) {
        let Sd = St ? St.data : null,
          inherited = !!(St && St.carried);
        if (!As.length) {
          const a = implied(f, across(g) ? 0 : g.G, Sd);
          if (!a) return null;
          As = [{ a }];
          if (a === 'sysdys') delete f.kin;
        } else if (g.G) return null;
        for (const A of As) {
          let S = A.s || Sd;
          if (!S && A.a === 'ef' && prev && prev.S && prev.S.s === 'rv') return null; // Dec 25: "RV dilated, EF preserved": the EF of which ventricle is not said
          if (A.a === 'valvesall' && !S && prev && prev.S && prev.S.adj) return null; // "Aortic sclerosis, no significant valve disease": left unread, as before
          if (!S && prev && prev.S && A.a !== 'valvesall') {
            S = prev.S;
            inherited = true;
            // Dec 25: whose finding is not said: "severe AS, mild MR, calcified leaflets", or another valve's heading ("Mitral valve: No AS, mild regurgitation")
            if (S.adj && out.some(x => x.d === 'valve' && x.valve !== S.valve)) return null;
            if (S.s === 'valve' && /^(regurg|stenosis|sclerosis|struct|abnstruct|prosthesis)$/.test(A.a)) {
              const named = toks
                .filter(t => t.a < g.a)
                .map(t => (t.data.s && t.data.s.valve) || t.data.valve)
                .filter(Boolean);
              // "mild AS, severe MR with P2 prolapse": P2 says that it is the mitral valve
              if (
                !(g.leaflet && S.valve === 'mitral') &&
                (new Set(named).size > 1 || (ctxS && ctxS.s === 'valve' && ctxS.valve !== S.valve))
              )
                return null;
            }
          }
          if (!S && ctxS) S = ctxS;
          if (St && St.carried && S && /^(la|ra)$/.test(S.s) && /^(sysfn|sysdys)$/.test(A.a)) continue; // "LA and LV size and function are normal": the LV's
          if (S && S.adj && !/^(regurg|stenosis|sclerosis|struct|prosthesis)$/.test(A.a)) return null; // "aortic" alone names the valve only beside a valve attribute
          const ff = Object.assign({}, f);
          if (
            !Object.keys(ff).length &&
            /^(hyp|remodel|relax|diastdys|sysdys|sclerosis|ph|abnstruct|prosthesis|notseen|limitation|comparison|quietok|quality|otherst|rhythmst|prosfix|rhythmaf|rhythmsr|rvspna|regvar|valvesall|globalnormal)$/.test(
              A.a
            )
          )
            ff.present = true; // a finding named with no value word states that it is there
          const x = mk(S, A, ff, { n: g.n, u: g.u, g: g.G, gt: g.q && g.gt });
          if (!x) return null;
          // This correction adds no reading: where the value V2.0 borrowed made no sense ("Dilated LA, global hypokinesis"), it left the
          // sentence unread, and so does this. V4 reads it
          if (f0 && !(loose && loose.free) && Object.keys(f0).length && !mk(S, A, f0, { g: g.G })) return null;
          if (x.quiet) {
            quiet++;
            prev = { S: S, V: V, prefix: V.length && V[0].a < firstA, was: was.length && was[0].a < firstA ? was : null };
            continue;
          }
          {
            const T = g.A.find(t => t.pn); // Dec 8 (Atul): a bracketed number is kept when the finding's vocabulary takes a number in that unit
            const fit = { rvsp: 'mmhg', rap: 'mmhg', lv_fn: '%' };
            if (T && !x.n && x.v !== 'number' && fit[x.d] === T.pu) {
              x.n = T.pn;
              x.pb = T.pb; // the quote takes in the bracket
            }
          }
          if (x.d === 'aorta' && St && St.pn) {
            x.n = St.pn;
            x.wholeq = true;
          }
          if (x.rapn) {
            ivc.n = x.rapn;
            quiet++;
            prev = { S: S, V: V, prefix: false, was: null };
            continue;
          }
          if (x.ivc) {
            ivc[x.ivc] = ivc[x.ivc] && ivc[x.ivc] !== x.v ? 'clash' : x.v;
            prev = { S: S, V: V, prefix: V.length && V[0].a < firstA, was: was.length && was[0].a < firstA ? was : null };
            continue;
          }
          {
            const wq = x.wholeq,
              pb = x.pb || 0;
            delete x.wholeq;
            delete x.pb;
            out.push(
              Object.assign(x, { a: whole || inherited || wq ? 0 : g.a, b: whole || inherited || wq ? text.length : Math.max(g.b, pb) })
            );
          }
          if (g.multi && As.length > 1) return null;
          Sd = Sd || (A.s ? A.s : null);
          prev = {
            S: A.s || (St ? St.data : (prev && prev.S) || null),
            V: V,
            A: A.a,
            prefix: V.length && V[0].a < firstA,
            was: was.length && was[0].a < firstA ? was : null
          };
        }
      }
      {
        const Ss = (g.S.length ? g.S : both || []).map(t => t.data);
        if (prev && Ss.length > 1 && Ss.every(x => CHAMBER[x.s])) prev = Object.assign({}, prev, { Ss });
      }
      if (g.n && !As.some(A => A.a === 'ef' || A.a === 'rvsp' || A.a === 'rap')) return null;
    }
    // IVC (ASE 2002 section XII; vocabulary note in calc/reporttext.js): normal size with normal collapse = normal RA pressure,
    // dilated with poor collapse = elevated. Only one of the two, or a mixed pair, is not placed.
    if (ivc.n && !ivc.size && !ivc.collapse) delete ivc.n;
    if (ivc.size || ivc.collapse) {
      const v =
        !ivc.size || !ivc.collapse || ivc.size === 'clash' || ivc.collapse === 'clash'
          ? null
          : ivc.size === 'normal' && ivc.collapse === 'normal'
            ? 'normal'
            : ivc.size === 'dilated' && ivc.collapse === 'poor'
              ? 'elevated'
              : 'intermediate';
      if (!v) return null;
      out.push(Object.assign({ d: 'rap', v, a: 0, b: text.length }, ivc.n ? { n: ivc.n } : {}));
    }
    // a prosthetic valve's regurgitation or stenosis is graded differently from a native valve's: with a prosthesis named, only the prosthesis itself is read
    if (out.some(x => x.lesion === 'prosthesis') && out.some(x => x.lesion !== 'prosthesis')) return null;
    for (let k = out.length - 1; k >= 0; k--)
      if (
        out[k].lesion === 'structure' &&
        out[k].v === 'normal' &&
        out.some(
          x =>
            x.valve === out[k].valve &&
            ((x.lesion === 'structure' && x.v === 'abnormal') || (x.lesion === 'sclerosis' && x.v === 'present'))
        )
      )
        out.splice(k, 1); // "tricuspid and sclerotic": the abnormal part is the statement
    if (out.some(x => x.d === 'lv_dd' && /^grade/.test(x.v)))
      for (let k = out.length - 1; k >= 0; k--) if (out[k].d === 'lv_dd' && out[k].v === 'abnormal') out.splice(k, 1); // "mild diastolic dysfunction with impaired relaxation pattern": the grade is the statement
    for (let k = out.length - 1; k > 0; k--) {
      const first = out.slice(0, k).find(x => x.d === 'other');
      if (out[k].d === 'other' && first) {
        // Dec 10 (Atul): one other finding per sentence, quoting every part ("Mild basal sigmoid septum with no LVOT obstruction"), so no part is left looking unread
        if (first.a !== undefined && out[k].a !== undefined)
          ((first.a = Math.min(first.a, out[k].a)), (first.b = Math.max(first.b, out[k].b)));
        out.splice(k, 1);
      }
    }
    for (let k = out.length - 1; k > 0; k--)
      if (
        out
          .slice(0, k)
          .some(
            x =>
              x.d === out[k].d &&
              x.v === out[k].v &&
              x.lo === out[k].lo &&
              x.valve === out[k].valve &&
              x.lesion === out[k].lesion &&
              x.level === out[k].level &&
              !x.n &&
              !out[k].n
          )
      )
        out.splice(k, 1); // the same statement twice ("thickened and myxomatous")
    if (clash(out) || older(out, text)) return null;
    return out.length ? out : quiet ? { none: true } : null;
  }

  function sectionS(title) {
    const t = title && tokens(title.replace(/[:.\s]+$/, ''));
    if (!t) return null;
    const S = t.filter(x => x.kind === 'S');
    return S.length === 1 && t.every(x => x.kind === 'S' || x.kind === 'F') ? Object.assign({}, S[0].data, { adj: false }) : null;
  }

  // what a statement, or a structure's name, is about: "lv", "valve aortic", "aorta"
  const about = x => (x.d === 'valve' ? 'valve ' + x.valve : x.d === 'aorta' ? 'aorta' : (/^(lv|rv|la|ra)_/.exec(x.d) || [])[1]);
  const named = S => (S.s === 'valve' ? 'valve ' + S.valve : S.s);

  // the structure a sentence opens with: "The RV ...", "Aortic root ..."
  function opensWith(core) {
    const t = (tokens(core, true) || []).find(x => /^[SAVOG]$/.test(x.kind));
    return t && t.kind === 'S' && !t.both && !/\S+\s+\S+\s+\S/.test(core.slice(0, t.a)) ? t.data : null;
  }

  // a line of two-letter words only: does it state a finding ("No MR", "AF"), or only a measurement or a name ("LA 38 mm", "LV")?
  function says(core) {
    const t = tokens(core, true);
    return t.some(x => /^[AVO]$/.test(x.kind)) || (!/\d/.test(core) && t.dropped.some(([a, b]) => /[a-z]/i.test(core.slice(a, b))));
  }

  function read(text) {
    const statements = [],
      done = [],
      none = [],
      rest = [];
    let itS = null,
      rvLast = false, // the sentence before spoke of the right ventricle only
      away = { section: null, on: false }; // another structure was named under this heading: the next sentence says itself what it is about
    const pros = new Set(); // valves with a prosthesis or repair named so far
    let open = false; // the words before had no value, so what follows a row of dots is theirs
    const all = RT.sentences(text);
    for (const s of all) {
      const core = s.text.replace(/[.;:\s]+$/, '');
      if (s.indication || !RT.wordy(core)) continue; // same sentences counted as V1: not the indication, not bare numbers
      if (open && /\.\.[ \t]*$/.test(text.slice(0, s.start))) {
        rest.push(s); // Dec 25: "Mitral regurgitation ..... mild Mitral stenosis ..... none"
        continue;
      }
      open = !(tokens(core, true) || []).some(t => t.kind === 'V');
      if (EARLIER.test(s.section || '') || elsewhere(text, s, all)) {
        rest.push(Object.assign({}, s, { elsewhere: true })); // Dec 25: another study's, or the reason for this one: never read in part either
        continue;
      }
      if (!/[a-z]{3,}/i.test(core) && !says(core)) {
        none.push(s.start); // "LA 38 mm", "LV": a measurement or a name, no finding
        continue;
      }
      if (away.section !== s.section) away = { section: s.section, on: false };
      const sec = sectionS(s.section),
        ctx = away.on ? null : sec,
        got = sentence(core, ctx, itS);
      if (!got) {
        itS = null;
        rest.push(s);
        const subject = opensWith(core); // "The RV is <words it does not know>. Function is reduced.": the next sentence may be about the RV
        if (subject) rvLast = subject.s === 'rv';
        if (subject && sec) away.on = named(subject) !== named(sec);
        continue;
      }
      if (got.none) {
        none.push(s.start);
        continue;
      }
      // Dec 25: "RV mildly dilated. Global hypokinesis.": which ventricle is not said
      if (rvLast && got.some(x => x.d === 'lv_fn') && !/\blv|\bleft|\bef\b|ejection/i.test(core)) {
        itS = null;
        rest.push(s);
        continue;
      }
      rvLast = got.every(x => /^rv_/.test(x.d)) && !got.some(x => x.d === 'rv_fn' && x.v === 'normal'); // "RV function normal. Global hypokinesis.": the LV's
      if (sec && got.some(about)) away.on = got.some(x => about(x) && about(x) !== named(sec));
      // Dec 25: "Bioprosthetic valve. Mild regurgitation." under a valve's heading: not a native valve's regurgitation
      if (got.some(x => x.d === 'valve' && x.lesion !== 'prosthesis' && pros.has(x.valve))) {
        const own = sentence(core, null, null);
        if (!(Array.isArray(own) && own.some(x => x.d === 'valve'))) {
          itS = null;
          rest.push(s);
          continue;
        }
      }
      open = false;
      for (const x of got) {
        if (x.lesion === 'prosthesis') pros.add(x.valve);
        else if (x.d === 'other' && ctx && ctx.s === 'valve' && /graft|prosthe|t[am]v[ri]|replace|repair|clip|ring/i.test(core))
          pros.add(ctx.valve);
      }
      {
        const p = got.filter(x => x.lesion === 'prosthesis');
        itS = p.length === 1 ? { s: 'valve', valve: p[0].valve } : null;
      }
      for (const x of got) {
        const own = core.slice(x.a, x.b),
          lead = /^[\s(:\-\u2022*\u00b7\u25aa>"“”\u200b]*/.exec(own)[0].length,
          q = own.slice(lead).replace(/[\s(:,"“”\u200b]+$/, '');
        // where the quote stands: the same words may come earlier, in a sentence left unread ("No LVH with diastolic dysfunction. ... LVH.")
        const y = Object.assign({}, x, { q: q || core, at: s.start + (q ? x.a + lead : 0) });
        delete y.a;
        delete y.b;
        y.n === undefined && delete y.n;
        statements.push(y);
      }
      done.push(s.start);
    }
    return { reply: { statements }, done, none, rest };
  }

  // "Reason for study: Severe AS", "Dx: Severe AS", "Cath: severe AS": a label with a word it does not know may say that the finding is not this
  // study's, so nothing is read in part. These words only open a finding
  const OPENS =
    /^(?:|and|of|the|by|for|on|in|with|at|from|to|as|is|are|was|were|there|following|follows|technically|ecg|ekg|comments?|conclusions?|impressions?|summary|statements?|descriptions?|observations?|details?|detailed|points?|highlights?|findings?|interpretations?|notes?|remarks?|results?|reports?|opinion|overall|general|additional|others?|key|main|major|important|relevant|critical|significant|final|echo\w*|sonograph\w*|ultrasound|tte|tee|toe|doppler|colou?r|flow|spectral|imaging|views?|mode|m|[23]d|quantitative|qualitative|visual|chambers?|ventric\w*|atri\w*|valv\w*|cardiac|heart|vessels?|great|pulmonary|pulmonic|aortic|mitral|tricuspid|native|septum|septal|leaflets?|cusps?|walls?|h(?:a)?emodynamics?|pressures?|morphology|anatomy|structures?|structural|appearance|functions?|functional|performance|systolic|diastolic|assessment|grade|grading|severity|dimensions?|measurements?|size|left|right|sided|regional|segmental|kinetics|contractility|filling|diastology|diastole|systole|space|sac|strip|rate|time|during|study|incidental|technical|base|basal|diameters?|ap|lvot|[a-e]|[ivx]+|\d\d?)$/;
  const RHYTHM = /^(?:electrocardiogram|tracing|monitor\w*|underlying|baseline|current|exam\w*|recording|acquisition|scan)$/; // ... in the label of the rhythm
  // ... "Devices: LVAD in situ", "Surgery: mitral valve repair": what was put in is still there
  const DEVICE =
      /^(?:devices?|implants?|hardware|support|circulatory|surger(?:y|ies)|surgical|procedures?|operations?|interventions?|transplant\w*)$/,
    PLACED = /\b(?:repair|replacement|annuloplasty|teer|mitraclip|lvad|assist device|transplant|mechanical)\b|prosthe/i;
  // ... "Referral diagnosis:" and "Study:" may give the reason for the study; "Echo diagnosis:" is a conclusion
  const labelled = (core, toks) => {
    const end = labelTo(core, toks),
      said = core
        .slice(0, end)
        .toLowerCase()
        .replace(/\b(?:final|main|echo\w*) +diagnos[ie]s\b/, m => ' '.repeat(m.length)),
      rhythm = /\brhythm\b|^\W*(?:ecg|ekg|electrocardiogram)\b/.test(said), // "Underlying rhythm:", "ECG tracing:"
      device = PLACED.test(core.slice(end)) && !toks.some(t => t.kind === 'A' && t.a >= end && t.data.a !== 'prosthesis'),
      harmless = w => OPENS.test(w) || (PASS.test(w) && !/ly$/.test(w)) || (rhythm && RHYTHM.test(w)) || (device && DEVICE.test(w));
    return (
      /^\W*study\W*$/.test(said) ||
      toks.dropped.some(
        ([a, b]) =>
          b <= end &&
          !said
            .slice(a, b)
            .split(/[^a-z0-9]+/)
            .every(harmless)
      )
    );
  };
  // Findings that belong to the reason for the study or to an earlier one, where the page sees no heading. "Reason for study: Dyspnea. Severe AS.":
  // the label counts to the end of its line or to the next label, unless the whole report stands on one line or the line is long. "Reason for study"
  // on a line of its own counts for the line below it
  const TITLE =
    /^\W*(?:(?:study |exam |clinical |referr\w+ )?(?:indications?|reasons?)|(?:past |prior |clinical |medical |cardiac |patient )*history|clinical (?:information|details|data|context|question|diagnosis|notes?)|referr\w+ diagnosis)(?: (?:for|of) [a-z ]{3,25})?\W*$/i;
  function elsewhere(text, s, all) {
    const a = text.lastIndexOf('\n', s.start - 1) + 1,
      z = (text + '\n').indexOf('\n', s.start),
      above = text
        .slice(0, a)
        .split('\n')
        .filter(l => /\S/.test(l))
        .pop(),
      m = /^\s*([A-Za-z][^:\n]{1,60}?)(?:\s*:| +[-\u2013]) +(?=\S)/.exec(text.slice(a, z));
    if (above && TITLE.test(above)) return true;
    return (
      !!m &&
      s.start > a + m[0].length &&
      (RT.INDICATION.test(m[1]) || EARLIER.test(m[1])) &&
      !/:/.test(text.slice(a + m[0].length, s.end)) &&
      all.filter(x => x.start >= a && x.start < z).length <= 3 &&
      /[A-Za-z]/.test(text.slice(0, a) + text.slice(z))
    );
  }

  // words that make a finding hedged, past, someone else's, under stress, taken back, or a limit: with one of them nothing is read in part
  const TURNS = new RegExp(
    '^(?:' +
      [
        'than|whether|besides|aside|apart|barring|excepting|versus|vs|contrary|can|ought|dubious\\w*|equivocal\\w*|ambiguous\\w*|inconclusive\\w*|vague\\w*|suspicious\\w*|preliminary|provisional\\w*|tentative\\w*|unverified|unvalidated|alleged\\w*|supposed\\w*|seeming\\w*|ostensibl\\w*|arguabl\\w*|theoretic\\w*|hypothetic\\w*|potential\\w*|assum\\w*|presum\\w*|predict\\w*|project\\w*|imagin(?!g$)\\w*|simulat\\w*|hop(?:ed|eful\\w*)|fear\\w*|worr\\w*|concern\\w*|thought|believed|told|heard|claim\\w*|quoted|cited|described|stated|labell?ed|called|fake|sham|mock|phantom|demo|example|sample|training|teaching|goal|aim|ideal|donor|recipient|fo?etal|fetus|maternal|usually|typically|ordinarily|occasionally|sometimes|fat|mostly|partly|guess\\w*|confirm|unconfirmed|caveats?|reservations?|unproven|unsure|moot|draft|template|delete\\w*|paper|may|might|could|would|should|will|shall|must|if|when\\w*|unless|until|while|whilst|whereas|once|provided|assuming|perhaps|instead|only|but|although|though|however|despite|otherwise|actually|really|truly',
        'admi(?:tted|ssion)|presenting|presents|presented|complain\\w*|hx|awaiting|candidate|work ?up|screening|surveillance', // why the study was done
        'reasons?|indications|indicated|order(?:ed|ing)|sought|purpose|murmurs?|dyspn\\w*|breathless\\w*|sob|\\w*syncop\\w*|pain|palpitations?|fatigue|stroke|cva|tia|yo|yom|yof|yrs?',
        'yesterday|tomorrow|past|older|newer|yet|initial\\w*|original\\w*|historic\\w*|eventual\\w*|ultimate\\w*|subsequent\\w*|before|after\\w*|during|since|ago|years?|months?|weeks?|days?|last|earlier|former\\w*|recent\\w*|later|then|elsewhere|outside|external|another|other',
        'turn\\w*|return\\w*|restor\\w*|resolv\\w*|reced\\w*|decreasing|increasing|deteriorat\\w*|alter\\w*|shift\\w*|chang\\w*|becom\\w*|became|develop\\w*|evolv\\w*|gone|recover\\w*|normali[sz]\\w*|revers(?:ed|ible|ibility)|revert\\w*|regress\\w*|progress\\w*|improv\\w*|worsen\\w*|escalat\\w*|settl\\w*|abolish\\w*|eliminat\\w*|downgrad\\w*|upgrad\\w*|disappear\\w*|vanish\\w*|cured|correct\\w*|treated|closed|clipped|drained|aspirated|tapped|evacuated|lysed|dissolved|removed',
        'transient\\w*|intermittent\\w*|labile|fluctuat\\w*|variabl\\w*|var(?:y|ies)|different\\w*|differs?|between',
        'probab\\w*|likel\\w*|risk|chance|doubt\\w*|unclear|uncertain\\w*|quer\\w*|question\\w*|suggest\\w*|diagnos\\w*|expect\\w*|anticipat\\w*|event',
        'recommend\\w*|advi[sc]\\w*|refer\\w*|report(?:ed\\w*|s)?|consider(?!abl)\\w*|repeat\\w*|follow(?!ing|s$)\\w*|monitor\\w*|plan\\w*|look\\w*|rule[ds]?|evaluat(?!ed)\\w*|assess(?!ed)\\w*|reassess\\w*|correlat\\w*|await\\w*|request\\w*|need\\w*|requir\\w*|pending',
        'over(?:estimat|call|stat|grad|diagnos|gain)\\w*|under(?:estimat|call|stat|grad|diagnos|gain)\\w*|pseudo\\w*|arti?e?fact\\w*|spurious\\w*|false\\w*|wrong\\w*|error\\w*|erroneous\\w*|mis\\w+|typo|retract\\w*|withdraw\\w*|cancel\\w*|ignor\\w*|disregard\\w*|disput\\w*|contest\\w*|contradict\\w*|disagree\\w*|refut\\w*|refus\\w*|exclu\\w*|preclu\\w*|invalid\\w*|unreliab\\w*|improbab\\w*|mimic\\w*|masquerad\\w*|artificial\\w*',
        'radial|longitudinal|circumferential|stress|exercise|exertion\\w*|dobutamine|dose|recovery|rest|resting|baseline|inducible|provo[ck]\\w*|handgrip|valsalva|squat\\w*|standing|supine|amyl|nitrite|nitroglycerine?|inotrop\\w*|pre\\w*op\\w*|post\\w*op\\w*|intra\\w*op\\w*|an(?:a?e)sthe\\w*|sedat\\w*',
        'mother|father|sister|brother|sibling|family',
        'cmr|c?mri|cta?|ctpa|tee|toe|cath\\w*|angio\\w*|ventriculogra\\w*|mibi|spect|pet|scans?|letter|cxr|xrays?|rays?|radiogra\\w*|scintigra\\w*|nuclear|holter' // another test's finding
      ].join('|') +
      ')$',
    'i'
  );
  // "LVH on ECG" is another test's finding; "atrial fibrillation on ECG" is the rhythm of this study
  const TRACING = /^(?:ecg|ekg|electrocardiogra\w*)$/i;
  const PAROXYSM = /^(?:paroxysm\w*|episod\w*|runs?|bursts?|burden|ablat\w*)$/i;
  // ... but not in these turns of phrase, which take nothing back
  const HARMLESS = [
    /(?:^|[,;(]) *(?:while|whereas|whilst|although|though|however|yet)\b/gi, // opens a part of its own
    /\bonly(?= (?:an? |very |about |approximately )?(?:mild|trace|trivial|minimal|small|slight|moderate|\d))/gi,
    /\bonly(?= *(?:[,;)]|$))/gi, // "trace regurgitation only"
    /\bassum\w+(?= (?:an? |the )?(?:estimated |mean )?(?:rap?\b|right atrial|cvp|central venous))|\bmm ?hg\)? +assumed\b/gi, // "RVSP 32 mmHg, assuming RAP of 5 mmHg"
    /\b(?:I|we) would(?= (?:estimate|call|grade|say)\b)/gi,
    /\bcan(?= be (?:seen|appreciated|identified|visuali[sz]ed)\b)/gi,
    /\bwhen(?= (?:index|measured|assessed|calculated))/gi,
    /\brest(?= of )|\brange(?= of \d)|\bupper(?=[ -]normal)|\blooks\b|\blooking\b(?! for)|\bpseudonormal\w*/gi,
    /\bnormal (?:range|limits?)\b(?! *(?:is|are|[=:(]|(?:of )?\d))/gi,
    /\b(?:as|see|noted|described|detailed|outlined|mentioned|listed) +(?:above|below)\b|\bas +(?:described|mentioned|outlined|detailed)\b/gi,
    /\b(?:visual|qualitative|quantitative|subjective|semi-?quantitative|doppler|colou?r|[23]d|echo(?:cardiographic)?|on|by) +assessment\b/gi,
    /\btransplant\w* +recipient\b/gi,
    /\bduring(?= (?:the |this )?(?:study|exam\w*|echo\w*|imaging|acquisition|recording)\b)/gi, // the rhythm of this study
    /^ *(?:\w+ +){0,2}(?:diagnos[ie]s|report|assessment|evaluation|scan)(?= *[:–-])/gi // a label
  ];

  // Dec 2: a suggestion for a sentence read() left unread, for the user to confirm (calc/matching.js). Unknown words are passed over;
  // guard words still stop it. → { statements, words: [[a, b]] (the known words it rests on), dropped: [[a, b]] } or null
  function partly(text, section, nums) {
    const core = String(text || '').replace(/[.;:\s]+$/, '');
    const toks = tokens(core, true);
    if (!toks || !toks.length || guarded(core, toks)) return null;
    const label = labelEnd(core, toks); // its words were checked before (labelled())
    let plain = HARMLESS.reduce((t, re) => t.replace(re, m => ' '.repeat(m.length)), ' '.repeat(label) + core.slice(label));
    for (const m of core.matchAll(/\b(?:although|though|while|whilst|whereas|however)\b/gi)) {
      // "global hypokinesis although no MR": joins two findings; not "normal LV function although <words it does not know>"
      const from = m.index + m[0].length,
        to = from + (core.slice(from) + ',').search(/[,;]/);
      if (
        !toks.dropped.some(([a, b]) => {
          const w = plainWord(core.slice(a, b));
          return (
            a >= from &&
            a < to &&
            /[a-z]/.test(w) &&
            !PASS.test(w) &&
            !LIMITED.test(w) &&
            !(nums.names || []).some(([x, y]) => a >= x && a < y)
          );
        })
      )
        plain = plain.slice(0, m.index) + ' '.repeat(m[0].length) + plain.slice(from);
    }
    if (/\brv\b|right ventric/i.test(core) && !/\blv\b|\bleft/i.test(core))
      plain = plain.replace(/\blongitudinal\b/gi, m => ' '.repeat(m.length));
    if (
      toks.dropped.some(([a, b]) =>
        plain
          .slice(a, b)
          .split(/[^A-Za-z]+/)
          .some(w => TURNS.test(w))
      )
    )
      return null;
    // "Paroxysmal atrial fibrillation": not said to be the rhythm of this study (Atul, Dec 2)
    if (
      toks.some(t => t.kind === 'A' && t.data.a === 'rhythmaf') &&
      toks.dropped.some(([a, b]) => PAROXYSM.test(plainWord(core.slice(a, b))))
    )
      return null;
    const part = parts(toks, core);
    if (
      toks.dropped.some(
        ([a, b]) =>
          TRACING.test(plainWord(core.slice(a, b))) &&
          !toks.some(
            t =>
              t.kind === 'A' &&
              /^rhythm/.test(t.data.a) &&
              part(t.a) === part(a) &&
              !toks.some(x => /^[SGO]$/.test(x.kind) && part(x.a) === part(a))
          )
      )
    )
      return null;
    const words = toks.filter(t => t.word && /^[SAVOG]$/.test(t.kind)).map(t => [t.a, t.b]);
    let got = sentence(core, sectionS(section), null, nums);
    // Dec 25: "Mild MR and TR / aortic stenosis", "mild MR and TR although AS severe": the slash and the "although" part two findings. They were
    // passed over, so one finding took the grade of the other
    if (Array.isArray(got) && / \/ |\b(?:although|though|while|whilst|whereas|however)\b/i.test(core))
      got = sentence(core, sectionS(section), null, Object.assign([...nums], { cuts: true, names: nums.names }));
    const statements = Array.isArray(got)
      ? got.map(x => {
          const y = Object.assign({}, x);
          delete y.a;
          delete y.b;
          if (y.n === undefined) delete y.n;
          return y;
        })
      : [];
    return { statements, words, dropped: toks.dropped, core };
  }
  // the numbers matching.js takes out when nothing could be read with them. Dec 25: done here first, so that a part which had a number is still
  // known to have had one
  const NUMS =
    /\d+(?:[.,]\d+)?(?:(?:[-\u2013]|\s*(?:mm|cm)?\s*[x\u00d7]\s*)\d+(?:[.,]\d+)?)*\s*(?:mm ?hg|ml\/m2|ml\/m²|m\/m²|g\/m2|g\/m²|cm2|cm²|cm\/s|m\/s|mm|cm|ml|%|ms(?:ec)?\b)?/gi;
  const NOTHING = { statements: [], words: [], dropped: [], core: '' }; // nothing to suggest, and matching.js does not try again without the numbers
  function suggest(text, section) {
    const core = String(text || '').replace(/[.;:\s]+$/, ''),
      toks = tokens(core, true);
    if (EARLIER.test(section || '') || CHANGE.test(core) || RANGE.test(core) || TAKEN.test(core) || core.includes('?')) return NOTHING;
    if (toks && (labelled(core, toks) || ranged(segments(toks), core))) return NOTHING;
    // Dec 25: a sentence that reads whole by itself was left because of the one before it ("RV mildly dilated. Global hypokinesis.")
    if (Array.isArray(sentence(core, sectionS(section), null))) return NOTHING;
    const scallops = {}; // "flail P2": a part of the mitral valve, not a measurement. Where its number stands
    for (const m of core.matchAll(/(^|[^a-z0-9])[ap]([1-3])(?![a-z0-9])/gi)) scallops[m.index + m[1].length + 1] = m[2];
    const first = partly(text, section, Object.assign([], { scallops }));
    if (!first || first.statements.length) return first;
    // the sentence without its numbers. keep: the grade of the diastolic dysfunction stays ("grade 2 diastolic dysfunction, E/e' 16")
    const without = keep => {
      const nums = Object.assign([], { scallops, units: [] });
      const bare = String(text).replace(NUMS, (all, at) => {
        const m = all.replace(/MS$/, ''); // "380 ms" are milliseconds and go with their number; "MS" may be mitral stenosis
        if (
          keep &&
          /^[1-4]$/.test(m.trim()) &&
          /\bgrade\s*$/i.test(core.slice(0, at)) &&
          /\bdiastolic\b/i.test(core) &&
          !/^\s*(?:to|or|and|[-\u2013\/,])\s*\d/i.test(core.slice(at + m.trim().length)) // "grade 1 to 2"
        )
          return all;
        if (at in scallops) return ' '.repeat(all.length);
        if (/[a-z%]/i.test(m)) nums.units.push(at); // "0.25 cm2"
        // a number that belongs to a measurement named before it ("mildly dilated LA and RA, E/e' 14", "TAPSE 14 mm") says nothing about the finding
        const own = toks && toks.filter(t => t.kind !== 'F' && t.b <= at).pop();
        if (!(own && own.kind === 'M') && !/\be\/[ea]\W*$/i.test(core.slice(0, at))) nums.push(at);
        return ' '.repeat(m.length) + all.slice(m.length);
      });
      nums.names = (toks || []).filter(t => t.kind === 'M').map(t => [t.a, t.b]);
      nums.numbered = NUMBERED.test(core);
      return { bare, nums };
    };
    const graded = without(true),
      plain = without(false);
    if (plain.bare === String(text)) return first;
    let again = graded.bare === String(text) ? null : partly(graded.bare, section, graded.nums);
    if (!(again && again.statements.length) && plain.bare !== graded.bare) again = partly(plain.bare, section, plain.nums);
    if (!again || !again.statements.length || older(again.statements, core)) return again && NOTHING;
    // "Grade 1 diastolic dysfunction, global hypokinesis": without its number the grade was lost ("abnormal, no grade written")
    const full = partly(text, section, Object.assign([], { free: true, scallops }));
    if (full && full.statements.length >= again.statements.length) return full;
    return /\bgrade\s*\d/i.test(core) && again.statements.some(x => x.d === 'lv_dd' && x.v === 'abnormal') ? NOTHING : again;
  }

  const api = { read, sentence, tokens, guarded, suggest, VERSION: '2.1.0' };
  if (node) module.exports = api;
  else root.EchoReader2 = api;
})(typeof window !== 'undefined' ? window : this);
