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
        .replace(/^\s*(?:-{1,3}|[\u2022*\u00b7\u25aa>]+)\s*(?=[a-z])/, m => ' '.repeat(m.length)) // Dec 8 (Atul): a list marker at the start ("--Normal…", "• Mild…") is passed over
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
        out.push({ kind: 'C', data: { comma: true }, a: i, b: i + 1 });
        i++;
        continue;
      }
      if (c === '/' && i && /[a-z]/.test(s[i - 1]) && /[a-z]/.test(s[i + 1] || '')) {
        out.push({ kind: 'C', data: { comma: true }, a: i, b: i + 1 });
        i++;
        continue;
      } // "pacemaker/ICD"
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
  const ok = (d, v) => RT.DOMAINS[d] && RT.DOMAINS[d].v.includes(v);

  // one statement for (structure S, attribute A, value flags f), or null when the combination isn't one the grammar knows
  function mk(S, A, f, extra) {
    const keys = Object.keys(f).filter(k => k !== 'nosig'),
      only = (...n) => (n.length ? keys.length > 0 : true) && keys.every(k => n.includes(k)); // with no value word at all, nothing is stated ("LV size" alone is a label)
    const sev = f.sev && f.sev.sev,
      graded = sev && sev !== 'trace';
    const st = (d, v, x) => (v && ok(d, v) ? Object.assign({ d, v }, x || {}) : null);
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
      .filter(g => g.list.some(t => t.kind !== 'F'))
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

  // one sentence (already without its final full stop) → [{ statement fields, a, b }] or null
  function sentence(text, ctxS, itS, loose) {
    const toks = tokens(text, loose);
    if (!toks || !toks.length) return null;
    for (let k = 0; k < toks.length; k++)
      if (toks[k].kind === 'S' && toks[k].data.s === 'it') {
        if (!itS) return null;
        toks[k] = Object.assign({}, toks[k], { data: Object.assign({}, itS, { adj: false, it: true }) });
      } // "It is ... functioning normally": the prosthesis of the sentence before
    if (guarded(text, toks)) return null;
    let segs = segments(toks);
    if (!segs.length)
      return toks.some(t => t.kind === 'M') && toks.some(t => t.kind === 'N' || (t.kind === 'V' && t.data.v === 'normal'))
        ? { none: true }
        : null; // only measurements and their numbers: no finding stated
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
    // a structure named alone joins the structure beside it ("the aortic root and ascending aorta are normal in size")
    const lone = g => g.S.length && !g.A.length && !g.V.length && !g.G && !g.O && !g.n && !g.S[0].data.adj;
    for (let i = 0; i < segs.length; i++) {
      if (!lone(segs[i])) continue;
      const h =
        segs[i + 1] && (segs[i + 1].S.length || (!segs[i + 1].A.length && !segs[i + 1].O && segs[i + 1].V.length))
          ? segs[i + 1]
          : segs[i - 1] && segs[i - 1].S.length
            ? segs[i - 1]
            : null; // "It is well seated and is functioning normally": the value part takes the structure
      if (
        !h ||
        h.S.some(t => t.data.adj) ||
        (h.A.length &&
          h.S.length &&
          h.S.concat(segs[i].S).some(t => t.data.s !== h.S[0].data.s && !(CHAMBER[t.data.s] && CHAMBER[h.S[0].data.s])))
      )
        return null;
      if (h === segs[i + 1]) {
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
        prev = { S: prev && prev.S, V: Vo, prefix: Vo.length > 0 };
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
      if (As.length && !V.length && !g.n) {
        if (prev && prev.prefix) {
          V = prev.V;
          whole = true;
        } // value written before the first attribute carries on
        else {
          const nx = segs.slice(i + 1).find(h => h.V.length);
          if (nx && nx.A.length && nx.V[0].a > nx.A[nx.A.length - 1].a) {
            V = nx.V;
            whole = true;
          }
        } // "LV size and systolic function are normal"
      }
      const f = flags(V);
      if (!f) return null;
      if (g.there && !Object.keys(f).length) f.present = true; // "there is concentric hypertrophy"
      for (const St of g.S.length ? g.S : [null]) {
        let Sd = St ? St.data : null,
          inherited = false;
        if (!As.length) {
          // a value word that names its own attribute
          if (g.G && f.kin) As = [{ a: 'kin' }];
          else if (f.dil || f.notdil || f.bdil) As = [{ a: 'size' }];
          else if (f.prosth || ((f.normfn || f.abnfn) && Sd && Sd.it)) As = [{ a: 'prosthesis' }];
          else if (f.sclerotic) As = [{ a: 'sclerosis' }];
          else if (f.hyper && Object.keys(f).length === 1) As = [{ a: 'sysfn' }];
          else if (f.kin && !g.G && Sd && (Sd.s === 'lv' || Sd.s === 'rv')) {
            As = [{ a: 'sysdys' }];
            delete f.kin;
          } // Atul: a hypokinetic ventricle = reduced systolic function
          else if (f.notseen && Sd) As = [{ a: 'notseen' }];
          else if ((f.tri || f.opens) && !f.normal) As = [{ a: 'struct' }];
          else if (Sd && (f.normal || f.structnormal))
            As = [{ a: 'isnormal' }]; // "the left atrium is normal": read per structure in mk()
          else if (f.abn || f.cusp || f.structnormal) As = [{ a: 'struct' }];
          else return null;
        } else if (g.G) return null;
        for (const A of As) {
          let S = A.s || Sd;
          if (!S && prev && prev.S) {
            S = prev.S;
            inherited = true;
          }
          if (!S && ctxS) S = ctxS;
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
          if (x.quiet) {
            quiet++;
            prev = { S: S, V: V, prefix: V.length && V[0].a < firstA };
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
            prev = { S: S, V: V, prefix: false };
            continue;
          }
          if (x.ivc) {
            ivc[x.ivc] = ivc[x.ivc] && ivc[x.ivc] !== x.v ? 'clash' : x.v;
            prev = { S: S, V: V, prefix: V.length && V[0].a < firstA };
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
          prev = { S: A.s || (St ? St.data : (prev && prev.S) || null), V: V, prefix: V.length && V[0].a < firstA };
        }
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
              x.valve === out[k].valve &&
              x.lesion === out[k].lesion &&
              x.level === out[k].level &&
              !x.n &&
              !out[k].n
          )
      )
        out.splice(k, 1); // the same statement twice ("thickened and myxomatous")
    return out.length ? out : quiet ? { none: true } : null;
  }

  function sectionS(title) {
    const t = title && tokens(title.replace(/[:.\s]+$/, ''));
    if (!t) return null;
    const S = t.filter(x => x.kind === 'S');
    return S.length === 1 && t.every(x => x.kind === 'S' || x.kind === 'F') ? Object.assign({}, S[0].data, { adj: false }) : null;
  }

  function read(text) {
    const statements = [],
      done = [],
      none = [],
      rest = [];
    let itS = null;
    for (const s of RT.sentences(text)) {
      const core = s.text.replace(/[.;:\s]+$/, '');
      if (s.indication || !/[a-z]{3,}/i.test(core)) continue; // same sentences counted as V1: not the indication, not bare numbers
      const got = sentence(core, sectionS(s.section), itS);
      if (!got) {
        itS = null;
        rest.push(s);
        continue;
      }
      if (got.none) {
        none.push(s.start);
        continue;
      }
      {
        const p = got.filter(x => x.lesion === 'prosthesis');
        itS = p.length === 1 ? { s: 'valve', valve: p[0].valve } : null;
      }
      for (const x of got) {
        const y = Object.assign({}, x, {
          q: core.slice(x.a, x.b).replace(/^[\s(:\-\u2022*\u00b7\u25aa>"“”\u200b]+|[\s(:,"“”\u200b]+$/g, '') || core
        });
        delete y.a;
        delete y.b;
        y.n === undefined && delete y.n;
        statements.push(y);
      }
      done.push(s.start);
    }
    return { reply: { statements }, done, none, rest };
  }

  // Dec 2: a suggestion for a sentence read() left unread, for the user to confirm (calc/matching.js). Unknown words are passed over;
  // guard words still stop it. → { statements, words: [[a, b]] (the known words it rests on), dropped: [[a, b]] } or null
  function suggest(text, section) {
    const core = String(text || '').replace(/[.;:\s]+$/, '');
    const toks = tokens(core, true);
    if (!toks || !toks.length || guarded(core, toks)) return null;
    const words = toks.filter(t => t.word && /^[SAVOG]$/.test(t.kind)).map(t => [t.a, t.b]);
    const got = sentence(core, sectionS(section), null, true);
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

  const api = { read, sentence, tokens, guarded, suggest, VERSION: '2.0.0-dev' };
  if (node) module.exports = api;
  else root.EchoReader2 = api;
})(typeof window !== 'undefined' ? window : this);
