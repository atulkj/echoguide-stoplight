/* Echo Stoplight, built-in reader V4 (Dec 24, 2026): reads report sentences in the browser with no AI, built from outside sources only.
   Started from V2 (calc/reader2/), to read the wording of many reporting styles and centres. Every Stoplight page and the download use it.
   V2 is in the git history (DEVLOG.md says where); V3 was an experiment and never went live. What changed and how it scored: DEVLOG.md here.
   How it works: every word of a sentence must be a known word from the tagged lists in lexicon.js (structure, attribute, value,
   wall segment, frame word); the tagged words are then put together as structure + attribute + value by the small grammar below.
   A sentence with any unknown word, any guard word (guard.js: possible, cannot exclude, history of ...) or any part the grammar
   cannot place is left unread, whole. It grades nothing: statements use the shared vocabulary in calc/reporttext.js and go
   through validate() there.
   Same shape as V1 so either can be called: read(text) → { reply: { statements }, done: [starts], none: [starts], rest: [sentences] }.
   It never imports calc/phrases.js. Shared with V1 only: RT.sentences()/sections() and the vocabulary. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const RT = node ? require('../reporttext.js') : root.EchoReportText;
  const LEX = node ? require('./lexicon.js') : root.EchoReader4Lexicon;
  const GUARD = node ? require('../reader2/guard.js') : root.EchoReader2Guard;
  const MEASURES = node ? require('../reader2/measures.js') : root.EchoReader2Measures;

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
    for (const w of /^(?:M[QNA]|L[TM]?)$/.test(e.kind) ? [] : e.words)
      WORDS.push({
        re: new RegExp('(?:' + SP(HY(w)) + ')' + (e.kind === 'A' && /[a-z]$/.test(w) ? 's?' : '') + '(?![a-z0-9])', 'y'),
        e,
        src: SP(HY(w))
      }); // Dec 8 (Atul): the plural of a finding word ("sizes") reads as the word
  const esc0 = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const MDATA = { kind: 'M', data: {}, va: true };
  for (const [w] of MEASURES)
    WORDS.push({ re: new RegExp('(?:' + esc0(w).replace(/ /g, '\\s+') + ')(?![a-z0-9])', 'y'), e: MDATA, src: esc0(w) });
  // Dec 24: "55% to 60%", "55%-60%" and "55 +/- 5%" too; "between 55 and 60%" is the same range
  const NUM = /(\d+(?:\.\d+)?)(?:\s*%?\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?(?:\s*(?:\+\/?-|±)\s*\d+(?:\.\d+)?)?(?![0-9])/y;
  const NUMB = /between\s+(\d+(?:\.\d+)?)\s*%?\s+(?:and|to|-)\s+(\d+(?:\.\d+)?)(?![0-9])/y;
  // Dec 10 (Atul): "17/9 mmHg" after a peak/mean gradient: two values in one; kept only in a measurement-only part (else the part is unread)
  const NUM2 = /(\d+(?:\.\d+)?)\s*[\/x×]\s*(\d+(?:\.\d+)?)(?![0-9])/y;
  // units: VA EchoExtractor units.regex and ASE 2025 Table 2
  // Dec 24: the same units as other centres type them (cms, m/sec, sq cm, per cent; "per cent": ClinForge)
  const UNITS =
    '%|per ?cent|mm ?hg|(?:mm|millimet(?:er|re)s?) of (?:mercury|hg)|square centimet(?:er|re)s?|centimet(?:er|re)s?|millimet(?:er|re)s?|met(?:er|re)s per second|(?:cm|mm|m)\\/s(?:ec)?|(?:cm2|cm²|cm\\^2|cm|mm|ml|gm?)\\/m(?:2|²|\\^2)|cm2|cm²|cm\\^2|sq\\.? ?cm|cm ?sq|l\\/min(?:\\/m(?:2|²|\\^2))?|ml\\/beat|m2|m²|mms?|cms?|mls?|cc|msecs?|ms|secs?|bpm|gms?|g';
  const UNIT = new RegExp('(' + UNITS + ')(?![a-z0-9²^])', 'y');
  const unit = u =>
    /^per ?cent$/.test(u)
      ? '%'
      : / of /.test(u)
        ? 'mmhg'
        : u
            .replace(/^square centimet\w+/, 'cm2')
            .replace(/^centimet\w+/, 'cm')
            .replace(/^millimet\w+/, 'mm')
            .replace(/^met\w+ per second/, 'm/s')
            .replace(/ /g, '')
            .replace(/^(mm|cm|ml)s$/, '$1');
  const esc = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const GUARDS = GUARD.map(([w]) => new RegExp('(?:^|[^a-z0-9])(' + esc(w).replace(/ /g, '\\s+') + ')(?![a-z0-9])', 'g'));

  // Dec 24 (Atul: many reporting styles): a measurement written beside a finding with its own name and number ("with a mean gradient of
  // 28 mmHg", ", indexed volume 38 ml/m2", "LAVI 38") is a part of its own and is set aside: the measurements are the source. Every word
  // of it is on the lists MQ, MN and MA in lexicon.js. The LVEF, the RVSP/PASP and the RA pressure are not on them: those are read.
  const list = k =>
    LEX.ENTRIES.filter(e => e.kind === k)
      .flatMap(e => e.words)
      .sort((a, b) => b.length - a.length)
      .map(SP)
      .join('|');
  const NAMED = `(?:(?:(?:${list('MQ')}) +)*(?:${list('MN')})|(?:${list('MA')}))`;
  const BYWHAT = 'vti|pht|vmax|bsa|indexed|biplane|average|mean|planimetry|continuity equation|doppler|2d|3d';
  const CLAUSE = new RegExp(
    `(${NAMED})(?: *\\((?:${list('MA')}|${BYWHAT})\\))?` +
      `(?: *(?:is|was|are|were|of|=|:|measures|measuring|measured(?: at)?|at|approximately|about|around|~|estimated(?: at)?|calculated(?: at)?|by (?:${BYWHAT}))(?![a-z]))*` +
      ` *-?\\d+(?:\\.\\d+)?(?: *(?:-|–|to|\\/|x|×) *-?\\d+(?:\\.\\d+)?)*(?: *(?:${UNITS}))?(?: +at +(?:(?:an? +)?(?:heart rate|hr) +(?:of +)?)?\\d+ *(?:bpm|\\/ ?min))?(?![a-z0-9²^]|\\.\\d)`,
    'y'
  );
  const EA = /[ea](?: +wave)?(?: +velocity)? *[=:]? *\d+(?:\.\d+)? *(?:cm|m)\/s(?:ec)?(?![a-z0-9])/y; // "E 62 cm/s, A 84 cm/s": only with its unit, "a" is also a word
  const OWNER = /^(?:left|right|lv|rv|la|ra|av|mv|tv|pv|aov|aortic|mitral|tricuspid|pulmon|ascending|tr|mr|ar|regurgitation|valve)\b/; // the name starts with a structure or a lesion
  const ATTR = /(?:thickness|mass(?: index)?|dimensions?)$/; // names that are also findings ("normal wall thickness", "increased LV mass index")
  // Dec 26: "peak and mean gradients of 41 and 24 mmHg": two of a valve's measurements named together, with two numbers
  const TWO = new RegExp(
    '(?:peak|mean|max(?:imum|imal)?)(?: +(?:gradients?|velocity))? *(?:and|&|/) *(?:peak|mean|max(?:imum|imal)?) +(?:(?:pressure|valve|transvalvular) +)*(?:gradients?|velocit(?:y|ies))' +
      `(?: *(?:is|was|are|were|of|=|:|at|measuring|measured(?: at)?)(?![a-z]))* *\\d+(?:\\.\\d+)?(?: *(?:${UNITS}))? *(?:and|&|/|,) *\\d+(?:\\.\\d+)?(?: *(?:${UNITS}))?(?: +respectively)?(?![a-z0-9²^]|\\.\\d)`,
    'y'
  );
  // Dec 26: "LA diameter 42 mm, mildly dilated": the size and its number open the sentence and the finding follows. The name is the structure's
  const SIZED =
    /^(?:left +ventric\w+|right +ventric\w+|left +atri\w+|right +atri\w+|lv|rv|la|ra|(?:aortic|ao) +root|ascending +(?:aorta|ao)) +(?:(?:internal|cavity|basal|maximum|maximal|max|ap|antero-?posterior) +)*(?:diameter|dimension|volume(?: +index)?)(?![a-z])/;
  const LEVEL =
    /^ *(?:[,(:;]|- |– |and(?= +(?:is|are) ))? *(?:(?:which +)?(?:is|are) +)?(?:(?:mild|moderate|severe|marked)(?:ly)?(?: +to +(?:moderate|severe)(?:ly)?)? +)?(?:dilated|enlarged|normal)(?= *(?:$|[,;.)]|(?:and|with|in|for|but)(?![a-z])))/;
  function clause(s, i, out) {
    for (const re of [EA, TWO]) {
      re.lastIndex = i;
      const ea = re.exec(s);
      if (ea) return ea[0].length;
    }
    CLAUSE.lastIndex = i;
    const m = CLAUSE.exec(s);
    if (!m) return null;
    let k = out.length;
    while (k && out[k - 1].kind !== 'C' && !(out[k - 1].kind === 'F' && s[out[k - 1].a] === '(')) k--;
    // "The LA diameter is 42 mm (mildly dilated)": read as "The LA 42 mm (mildly dilated)"
    const size = SIZED.exec(m[0]);
    if (size && out.every(t => t.kind === 'F') && LEVEL.test(s.slice(i + m[0].length))) return { size: m[0].search(/\d/) }; // to its number
    const part = out.slice(k),
      last = out[out.length - 1],
      after = last && last.kind === 'V';
    // Dec 26: "Severe AS, AS peak velocity 4.5 m/s": the lesion was graded before, here its name belongs to the measurement
    const bare = part.length === 1 && part[0].kind === 'A' && part[0].data.s && part[0].data.s.s === 'valve' && part[0].data;
    if (
      bare &&
      /^ *$/.test(s.slice(part[0].b, i)) &&
      out.some((t, x) => x < k && t.kind === 'A' && t.data.a === bare.a && t.data.s && t.data.s.valve === bare.s.valve) &&
      out.some((t, x) => x < k && t.kind === 'V') &&
      !/^(?: *\))? *(?:[a-z(]|, *(?:mild|moderate|severe))/.test(s.slice(i + m[0].length))
    ) {
      out.pop();
      return m[0].length;
    }
    if (part.some(t => /^[VAO]$/.test(t.kind)) && (OWNER.test(m[1]) || ATTR.test(m[1]))) {
      if (!(after && part.length === 1 && last.data.v === 'normal' && !ATTR.test(m[1]))) return null; // "mildly dilated left atrium volume index 38": the structure belongs to the finding
    }
    const said = part.some(t => t.kind === 'A') || /^(?:dil|notdil|bdil|abn|sclerotic)$/.test(after ? last.data.v : ''); // "LV size normal LVIDd 4.8 cm", "LA mildly dilated LAVI 38": the finding is complete
    if (after && !said) {
      // "normal TAPSE 22 mm" says nothing beside its number; "elevated mean gradient 45 mmHg" is left to the grammar (unread)
      if (last.data.v !== 'normal' || part.filter(t => t.kind !== 'F').length > 1) return null;
      out.pop();
    }
    return m[0].length;
  }

  const SUM =
    /(mm ?hg)\s*\((?:(?:based on|from|calculated from|using|assuming)\s+)?(?:(?:peak|max|estimated)\s+)*(?:tr|tricuspid regurgitation|rv[- ]?ra|4v2|4v²)(?:\s+(?:v ?max|velocity|gradient|p?pg|jet|peak|max))*\s*[=:]?\s*\d+(?:\.\d+)?\s*(?:mm ?hg|m\/s(?:ec)?|cm\/s)?\s*(?:\+|plus)\s*(?:(?:an?|estimated|assumed)\s+)*(?:rap|ra pressure|right atrial pressure|cvp|jvp|ra)(?:\s+of)?\s*[=:]?\s*\d+(?:\s*-\s*\d+)?\s*(?:mm ?hg)?\s*\)/g;

  // Dec 26: speed only. A word whose pattern opens with a plain letter or figure can match only there, so the others are not tried
  const FIRST = new Map();
  {
    const opens = src => {
      let depth = 0;
      for (let i = 0; i < src.length; i++) {
        if (src[i] === '\\') i++;
        else if (src[i] === '(' || src[i] === '[') depth++;
        else if (src[i] === ')' || src[i] === ']') depth--;
        else if (src[i] === '|' && depth === 0) return '';
      }
      return /^[a-z0-9](?![?*{])/.test(src) ? src[0] : '';
    };
    WORDS.forEach((w, k) => {
      w.k = k;
      const c = opens(w.src);
      if (!FIRST.has(c)) FIRST.set(c, []);
      FIRST.get(c).push(w);
    });
    for (const [c, l] of FIRST)
      if (c)
        FIRST.set(
          c,
          l.concat(FIRST.get('') || []).sort((x, y) => x.k - y.k)
        ); // the order of the list decides between equals
  }
  const wordsAt = c => FIRST.get(c) || FIRST.get('') || [];
  // the same sentence is looked at several times in a row: its words are kept until the next few sentences
  const KEPT = new Map();
  function tokens(text, loose) {
    const key = (loose ? '1' : '0') + text;
    if (!KEPT.has(key)) {
      if (KEPT.size > 40) KEPT.clear();
      KEPT.set(key, split(text, loose));
    }
    const kept = KEPT.get(key);
    return kept && Object.assign(kept.slice(), kept.dropped ? { dropped: kept.dropped } : {});
  }
  // → tokens [{ kind, data, a, b }] or null when a word is unknown
  // loose (Dec 2, for the "match unread sentences" suggestions only, calc/matching.js): an unknown word is passed over and
  // recorded in .dropped instead of failing the whole sentence. read() never uses it.
  function split(text, loose) {
    const s = text
        .toLowerCase()
        .replace(/\s/g, ' ') // Dec 10 (Atul): tabs and non-breaking spaces from the reporting app are plain spaces (same length, so quotes keep their place)
        .replace(/[’‘´`′]/g, "'")
        .replace(/[—−]/g, '-')
        .replace(/(^|[^\d.,])(\d{1,2}),(\d{1,2})(?![\d,.]*\d)(?=\s*(?:[a-z%²)]|$|[,;.]))/g, '$1$2.$3') // Dec 24: a decimal comma ("3,4 m/s"), as in much of Europe and Latin America
        .replace(/[*!]/g, ' ') // Dec 24: asterisks mark a line, they say nothing
        .replace(/^\s*\(?(?:\d{1,2}|[a-h]|i{1,3}|iv|vi{0,3})\s*[).:]\s*(?=[a-z])/, m => ' '.repeat(m.length)) // Dec 24: "2) ", "a) ", "iii. " number a line
        .replace(/["“”\u200b-\u200d\ufeff]/g, ' ') // Dec 8 (Atul): quotation marks and invisible characters carry no meaning
        .replace(/\[/g, '(')
        .replace(/\]/g, ')')
        .replace(/\(type [^()]*\)/g, m => ' '.repeat(m.length))
        // Dec 24: "PASP 56 mmHg (TR Vmax 3.4 m/s + RAP 10 mmHg)": how the pressure was worked out; only these words, else the sentence stays unread
        .replace(
          /\((?:tr|rv-ra|peak|max|vmax|velocity|gradient|pg|pressure|of|=|:|\d+(?:\.\d+)?|mm ?hg|c?m\/s|\s)*\+\s*(?:est(?:imated)?\s+)?(?:rap|ra pressure|right atrial pressure)(?:of|=|:|\d+(?:\.\d+)?|mm ?hg|\s)*\)/g,
          m => ' '.repeat(m.length)
        )
        .replace(SUM, (m, u) => u + ' '.repeat(m.length - u.length)) // Dec 24: "56mmHg (TR Vmax 3.4m/s + RAP 10mmHg)": how the pressure was added up
        .replace(
          /^\s*(?:-{1,3}|[\u2022*\u00b7\u25aa>]+)\s*(?=[a-z])(?!(?<=>\s*)(?:(?:the\s+)?(?:upper|lower)\s+limit|normal\s*$))(?!(?<=>)(?:mild|moderate|severe|trace|trivial))/,
          m => ' '.repeat(m.length)
        ) // Dec 8 (Atul): a list marker at the start ("--Normal…", "• Mild…") is passed over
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
        // Dec 24: a dash after the label that opens a line is a colon ("LV - normal size", "MR - mild")
        const label = out.length && out.every(t => /^[SAF]$/.test(t.kind)) && out.some(t => t.kind !== 'F');
        out.push(label ? { kind: 'F', data: {}, a: i, b: i + 1 } : { kind: 'C', data: { comma: true }, a: i, b: i + 1 });
        i++;
        continue;
      }
      if (c === '/' && i && /[a-z]/.test(s[i - 1]) && /[a-z]/.test(s[i + 1] || '')) {
        out.push({ kind: 'C', data: { comma: true, slash: true }, a: i, b: i + 1 });
        i++;
        continue;
      } // "pacemaker/ICD"
      // Dec 24: "MR & TR", "MR + TR", "MR / TR", "LV: normal | RV: normal" join two parts; a plus after a number or a lesion ("2+", "MR ++") is a grade and stays unknown
      if (
        (c === '&' || c === '|' || c === '/' || c === '+') &&
        /[a-z)] *$/.test(s.slice(0, i)) &&
        /^ *[a-z]/.test(s.slice(i + 1)) &&
        !(c === '+' && (!/ $/.test(s.slice(0, i)) || /^ *(?:rap|ra|right atrial|cvp|jvp|estimated)\b/.test(s.slice(i + 1))))
      ) {
        out.push({ kind: 'C', data: { comma: true, slash: c === '&' }, a: i, b: i + 1 });
        i++;
        continue;
      }
      if (c === 'w' && s[i + 1] === '/' && !/[a-z0-9]/.test(s[i - 1] || ' ')) {
        // Dec 24: "w/" = with, "w/o" = without (plain English, typed short)
        const o = s[i + 2] === 'o' && !/[a-z]/.test(s[i + 3] || ' ');
        out.push({ kind: o ? 'V' : 'C', data: o ? { v: 'neg' } : {}, word: o ? 'without' : 'with', a: i, b: i + (o ? 3 : 2) });
        i += o ? 3 : 2;
        continue;
      }
      if (c === '~' || c === '@' || (c === '-' && /\d/.test(s[i + 1] || '') && /[\s(]/.test(s[i - 1] || ' '))) {
        out.push({ kind: 'F', data: {}, a: i, b: i + 1 });
        i++;
        continue;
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
      if (c === '(' && /^\( ?[-\u2013] ?\)/.test(s.slice(i)) && out.length && /^[AO]$/.test(out[out.length - 1].kind)) {
        // Dec 24: "(-)" straight after a finding = absent, as reports from Japan and Korea print it ("MR (-)", "LVH (-)", "thrombus (-)"); "(+)" states no grade and stays unknown
        const len = s.slice(i).indexOf(')') + 1;
        out.push({ kind: 'V', data: { v: 'neg' }, word: 'none', a: i, b: i + len });
        i += len;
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
      if (!/[a-z0-9]/.test(s[i - 1] || ' ')) {
        const len = clause(s, i, out);
        if (len && len.size) {
          let S = null;
          for (const w of wordsAt(c)) {
            w.re.lastIndex = i;
            const m = w.e.kind === 'S' && w.re.exec(s);
            if (m && (!S || m[0].length > S.len)) S = { len: m[0].length, e: w.e };
          }
          if (S) {
            out.push({ kind: 'S', data: S.e.data, word: s.slice(i, i + S.len), a: i, b: i + S.len });
            i += len.size;
            continue;
          }
        } else if (len) {
          const at = { a: i, b: i + len };
          out.push(
            Object.assign({ kind: 'C', data: { comma: true } }, at),
            Object.assign({ kind: 'M', data: {} }, at),
            Object.assign({ kind: 'N', data: { n: [0] } }, at),
            Object.assign({ kind: 'C', data: { comma: true } }, at)
          );
          i += len;
          continue;
        }
      }
      NUMB.lastIndex = i;
      const nb = NUMB.exec(s);
      if (nb) {
        out.push({ kind: 'N', data: { n: [Number(nb[1]), Number(nb[2])] }, a: i, b: i + nb[0].length });
        i += nb[0].length;
        continue;
      }
      let best = null;
      for (const w of wordsAt(c)) {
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
        out.push({ kind: 'U', data: { u: unit(u[1]) }, a: i, b: i + u[0].length });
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
      if (out[k].kind === 'F' && s[out[k].a] === '(' && out[k + 1]) {
        let j = k + 1;
        while (j < out.length && !(out[j].kind === 'F' && /[()]/.test(s[out[j].a]))) j++;
        const inner = out.slice(k + 1, j),
          closed = j < out.length && s[out[j].a] === ')';
        // Dec 24: a bracket that only repeats the name before it, short or in full, is dropped: "left ventricle (LV)", "ejection fraction (EF)", "RVSP (PASP)"
        if (closed && inner.length === 1 && /^[SA]$/.test(inner[0].kind)) {
          const t = inner[0];
          let h = k;
          while (h && out[h - 1].kind !== 'C') h--;
          const part = out.slice(h, k),
            own = part.find(x => x.kind === 'S'),
            is = (x, y) => !x || !y || (x.s === y.s && x.valve === y.valve && x.level === y.level);
          const last = part.filter(x => x.kind === t.kind).pop();
          if (
            last &&
            (t.kind === 'S' ? is(last.data, t.data) : last.data.a === t.data.a && is(last.data.s || (own && own.data), t.data.s))
          ) {
            if (k > 0) out[k - 1] = Object.assign({}, out[k - 1], { tail: out[j].b });
            out.splice(k, 3);
            k--;
            continue;
          }
        }
        // Dec 24: a printed reference range says nothing about this patient: "(normal range 52-72%)", "(normal < 35 mmHg)", "(mildly dilated 35-41, severely dilated > 48)"
        if (closed && inner.some(t => t.kind === 'N') && inner.every(t => /^[VFQNUC]$/.test(t.kind))) {
          const parts = [[]];
          for (const t of inner) t.kind === 'C' ? parts.push([]) : parts[parts.length - 1].push(t);
          const val = p => p.filter(t => t.kind === 'V');
          if (
            parts.every(p => val(p).length && p.some(t => t.kind === 'N')) &&
            (parts.length > 1 || val(parts[0]).every(t => t.data.v === 'normal'))
          ) {
            if (k > 0) out[k - 1] = Object.assign({}, out[k - 1], { tail: out[j].b });
            out.splice(k, j - k + 1);
            k--;
            continue;
          }
        }
        // Dec 24: a bracket with several numbers in it is parts of its own, like text between commas: "(LVEF 60%, GLS -19%)", "(IVSd 1.2 cm, PWd 1.1 cm)"
        if (closed && inner.some(t => t.kind === 'C') && inner.some(t => t.kind === 'N')) {
          out[k] = { kind: 'C', data: { comma: true }, a: out[k].a, b: out[k].b };
          out[j] = { kind: 'C', data: { comma: true }, a: out[j].a, b: out[j].b };
        }
      }
      // Dec 8 (Atul): a bracket that names its own measurement ("[LVEF 60%]", "(LAVI 40 ml/m2)"): an LVEF/RVSP/RAP is a clause of its own;
      // any other measurement name with its number is dropped (the measurements are the source)
      const f1 = out.slice(k + 1).find(t => t.kind !== 'F'); // Dec 24: "(visually estimated EF 55%)": the frame words before the name are passed over
      if (out[k].kind === 'F' && s[out[k].a] === '(' && f1 && /^[AM]$/.test(f1.kind)) {
        let j = k + 1;
        while (j < out.length && !(out[j].kind === 'F' && s[out[j].a] === ')')) j++;
        const inner = out.slice(k + 1, j);
        if (
          j < out.length &&
          inner.some(t => t.kind === 'N') &&
          inner.every(t => /^[AMNUQF]$/.test(t.kind) && !(t.kind === 'F' && s[t.a] === '('))
        ) {
          if (f1.kind === 'A' && /^(ef|lvef|rvsp|rap)$/.test(f1.data.a)) {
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
      // Dec 26: "Aorta: root 3.3 cm, normal": the level named after it says which part of the aorta is meant
      if (t.kind === 'S' && t.data.s === 'aorta' && (t.data.level || 'aorta') === 'aorta') {
        let j = k + 1;
        while (j < out.length && out[j].kind === 'F') j++;
        if (j > k && out[j] && out[j].kind === 'S' && out[j].data.s === 'aorta' && (out[j].data.level || 'aorta') !== 'aorta')
          out[k] = Object.assign({}, t, { kind: 'F', data: {} });
      }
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
    // Dec 24: "MR jet is central and is graded as moderate": a part that holds only a grade, joined by "and" to a finding with no value yet, is that finding's
    for (let k = 1; k < out.length - 1; k++) {
      if (out[k].kind !== 'C' || out[k].word !== 'and') continue;
      let h = k,
        j = k + 1;
      while (h && out[h - 1].kind !== 'C') h--;
      while (j < out.length && out[j].kind !== 'C') j++;
      const before = out.slice(h, k),
        after = out.slice(k + 1, j);
      if (
        before.filter(t => t.kind === 'A').length === 1 &&
        before.every(t => /^[AFS]$/.test(t.kind)) &&
        after.filter(t => t.kind === 'V').length === 1 &&
        after.every(t => t.kind === 'F' || (t.kind === 'V' && t.data.v === 'sev')) &&
        after.some(t => t.kind === 'F')
      )
        out[k] = Object.assign({}, out[k], { kind: 'F', data: {} });
    }
    return ownNumbers(out);
  }

  // Dec 24 (many reporting styles): an LVEF or RVSP typed without its unit gets it ("EF: 60", "RVSP 35"); a finding's own size written
  // after it ("mildly dilated at 4.0 cm", "small effusion, 8 mm") is set aside like a bracketed one, the aorta's diameter kept as
  // written; a structure with only its size ("Aortic root 3.2 cm", "LA 4.1 cm") is a measurement and states no finding
  const OWN =
    /^(?:mm|cm|cm2|cm²|cm\^2|sqcm|sq\.cm|cmsq|ml|cc|ms|msec|msecs|g|gm|gms|(?:cm|mm|m)\/s(?:ec)?|(?:cm2|cm²|cm\^2|cm|mm|ml|gm?)\/m(?:2|²|\^2))$/;
  function ownNumbers(out) {
    for (let k = 0; k < out.length; k++) {
      if (out[k].kind !== 'N' || out[k].data.slash || (out[k + 1] && out[k + 1].kind === 'U')) continue;
      let j = k - 1;
      while (j >= 0 && out[j].kind === 'F') j--;
      const a = j >= 0 && out[j].kind === 'A' ? out[j].data.a : '',
        all = (lo, hi) => out[k].data.n.every(x => Number.isInteger(x) && x >= lo && x <= hi),
        u = a === 'ef' && all(10, 85) ? '%' : a === 'rvsp' && all(12, 140) ? 'mmhg' : null;
      if (u) out.splice(k + 1, 0, { kind: 'U', data: { u }, a: out[k].b, b: out[k].b });
    }
    // "RVSP 42 mmHg, mildly elevated", "EF 45%, mildly reduced": the grade after the number is the same finding's
    for (let k = 0; k + 3 < out.length; k++) {
      if (out[k].kind !== 'A' || !/^(?:ef|rvsp)$/.test(out[k].data.a)) continue;
      let j = k + 1;
      while (j < out.length && out[j].kind === 'F') j++;
      if (!(
        out[j] &&
        out[j].kind === 'N' &&
        out[j + 1] &&
        out[j + 1].kind === 'U' &&
        out[j + 2] &&
        out[j + 2].kind === 'C' &&
        !/[a-z]/.test(out[j + 2].word || '')
      ))
        continue;
      let e = j + 3;
      while (e < out.length && /^[FV]$/.test(out[e].kind)) e++;
      const V = out.slice(j + 3, e).filter(t => t.kind === 'V');
      if (!V.length || (e < out.length && out[e].kind !== 'C')) continue;
      if (!V.every(t => /^(?:normal|sev|elevated|inc|dec|preserved|lownormal|hyper)$/.test(t.data.v)) || V.every(t => t.data.v === 'sev'))
        continue;
      if (out[k].data.a === 'rvsp') out.splice(j + 2, 1);
      else out.splice(e, 0, { kind: 'A', data: { a: 'sysfn', s: { s: 'lv' } }, a: out[e - 1].b, b: out[e - 1].b });
    }
    for (let from = 0; from < out.length;) {
      let to = from;
      while (to < out.length && out[to].kind !== 'C') to++;
      const part = out.slice(from, to),
        n = part.filter(t => t.kind === 'N'),
        at = n.length === 1 ? part.indexOf(n[0]) : -1,
        U = at >= 0 && part[at + 1] && part[at + 1].kind === 'U' ? part[at + 1].data.u : '',
        has = re => part.some(t => re.test(t.kind)),
        A = part.filter(t => t.kind === 'A').map(t => t.data.a);
      if (
        at >= 0 &&
        !has(/^[MQ]$/) &&
        !A.some(a => /^(?:ef|rvsp|rap)$/.test(a)) &&
        (OWN.test(U) || (U === 'mmhg' && A.includes('stenosis')))
      ) {
        let next = to + 1;
        while (next < out.length && out[next].kind === 'C') next++;
        const after = [];
        while (next < out.length && out[next].kind !== 'C') after.push(out[next++]);
        const S = part.find(t => t.kind === 'S');
        if (part.every(t => /^[FNU]$/.test(t.kind))) {
          // "Left atrium: dilated, 4.6 cm": a size on its own after a finding is that finding's; kept for the aorta as written
          const h = out.slice(0, from).reverse(),
            i = h.findIndex((t, i) => i && t.kind === 'C'),
            before = h.slice(1, i < 0 ? h.length : i).filter(t => t.kind !== 'C');
          if (before.some(t => t.kind === 'V') && before.some(t => /^[SV]$/.test(t.kind)) && !before.some(t => /^[NMQ]$/.test(t.kind))) {
            const So = before.find(t => t.kind === 'S');
            if (So && So.data.s === 'aorta' && /^(?:mm|cm)$/.test(U) && n[0].data.n.length === 1 && !So.pn)
              out[out.indexOf(So)] = Object.assign({}, So, { pn: n[0].data.n });
            out.splice(from + at, 2);
            to -= 2;
          }
          from = to + 1;
          continue;
        }
        const said = has(/^[VAO]$/) || (S && !has(/^G$/) && after.some(t => t.kind === 'V') && !after.some(t => /^[SAO]$/.test(t.kind)));
        if (said) {
          const keep = S && S.data.s === 'aorta' && /^(?:mm|cm)$/.test(U) && n[0].data.n.length === 1 && !n[0].data.slash && !S.pn;
          if (keep) out[out.indexOf(S)] = Object.assign({}, S, { pn: n[0].data.n });
          if (at > 0) out[from + at - 1] = Object.assign({}, out[from + at - 1], { tail: part[at + 1].b });
          out.splice(from + at, 2);
          to -= 2;
        } else if (S || has(/^G$/))
          for (let k = from; k < to; k++) if (/^[SG]$/.test(out[k].kind)) out[k] = Object.assign({}, out[k], { kind: 'M', data: {} }); // "septum 14 mm"
      }
      from = to + 1;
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
  // a finding named by a noun takes "no" or a grade from the part before it, never "reduced" or "normal" ("reduced function and global hypokinesis")
  const NOUN = /^(regurg|stenosis|sclerosis|hyp|sysdys|diastdys|relax|ph|effusion|tamponade|wma|dilatation|remodel|abnstruct)$/;
  // "mild AS and AR" shares its grade; "severe enlargement, global hypokinesis" and "mild LVH and diastolic dysfunction" don't
  const sameKind = (a, b) => a === b || (/^(regurg|stenosis)$/.test(a) && /^(regurg|stenosis)$/.test(b));
  // a number with its grade ("LVEF is mildly reduced at 45%"): the structures and attributes that may stand in the same part as the two
  const NEAR = {
    ef: [/^(?:lv|it)$/, /^(?:ef|sysfn|sysdys)$/],
    rvsp: [/^(?:rv|pa|it)$/, /^(?:rvsp|ph)$/],
    rap: [/^(?:ra|ivc|it)$/, /^(?:rap|size|collapse)$/]
  };
  const LV_ONLY = /^(hyp|remodel|wma|wm|wmnone|diast|diastdys|relax|wall|ef)$/;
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
    if (a === 'limitation') return only('present') ? st('limitation', 'stated') : null;
    if (a === 'comparison') return only('present') ? st('comparison', 'stated') : null;
    if (a === 'prosfix') return only('present') ? { d: 'valve', valve: A.s.valve, lesion: 'prosthesis', v: A.fn } : null;
    if (a === 'mass') return only('inc') ? st('lv_wall', 'lvh') : only('normal') ? { quiet: true } : null; // Atul, Dec 3: increased LV mass = hypertrophy, no grade
    if (a === 'quality') return !S && only('present') ? st('quality', 'stated') : null; // Atul, Dec 3: study quality is shown under No measurement to compare
    if (a === 'otherst') return !S && only('present') ? st('other', 'stated') : null;
    if (a === 'rhythmst') return !S && only('present') ? st('rhythm', 'stated') : null;
    if (a === 'quietok') return only('present') ? { quiet: true } : null;
    if (a === 'rhythmaf' || a === 'rhythmsr') return !S && only('present') ? st('rhythm', a === 'rhythmaf' ? 'af' : 'sinus') : null; // a negated or graded rhythm is not read
    if (a === 'valvesall') return only('present') ? st('valves_all', 'no_significant') : null;
    if (a === 'segok') return only('normal') ? { quiet: true } : null;
    if (a === 'wmnone') return only('present') ? st('rwma', 'none') : null; // "all segments contract normally"
    if (s === 'valves')
      return /^(isnormal|struct|sysfn)$/.test(a) && (only('normal') || only('structnormal')) ? st('valves_all', 'normal') : null; // "the valves are (structurally) normal"
    if (s === 'many') return null;
    if (a === 'globalnormal') return only('present') ? st('global', 'normal') : null;
    if (a === 'rvspna') return st('rvsp', 'not_assessed'); // massive, torrential: only for tricuspid regurgitation (ASE 2025 Table 8)
    if (s === 'it') return null;
    if (a === 'struct' && (s === 'peri' || s === 'pa')) return only('normal') || only('structnormal') ? { quiet: true } : null;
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
        } else if (only('normal') || only('notdil') || only('preserved'))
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
        if (a === 'ef' && extra && extra.n) {
          if (who !== 'lv' || extra.u !== '%' || !extra.n.every(x => x >= 5 && x <= 90)) return null;
          if (only()) return st(d, 'number', extra.gt ? { n: extra.n, gt: true } : { n: extra.n });
          const gr = extra.gt ? null : mk(S, A, f); // Dec 24: "LVEF is mildly reduced at 45%": the grade, with its number
          return gr && gr.d === d && !gr.n ? Object.assign(gr, { n: extra.n }) : null;
        }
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
        if (f.grade && only('grade', 'present')) return st('lv_dd', 'grade' + f.grade.n); // Dec 24: "diastolic function: grade I dysfunction"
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
        if (extra && extra.g && f.neg) return null; // "no wall motion abnormality of the inferior wall" says nothing about the others
        return only('neg') && f.neg ? st('rwma', 'none') : only('present') && f.present ? st('rwma', 'present') : null;
      case 'wm':
        if (s && s !== 'lv') return null;
        if (extra && extra.g && !only('abnl')) return null;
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
        // Dec 24 (for Atul to approve): "mild" and "severe" effusion are the small and large of EGYPT2024; trace = trivial
        if (only('sev'))
          return f.sev.word === 'insignificant' || f.sev.bl
            ? null
            : st(
                'peri_eff',
                {
                  trace: 'trivial',
                  mild: 'small',
                  mild_moderate: 'moderate',
                  moderate: 'moderate',
                  moderate_severe: 'large',
                  severe: 'large'
                }[sev]
              );
        return null;
      }
      case 'tamponade':
        return only('neg') && f.neg ? st('tamponade', 'absent') : only('present') && f.present ? st('tamponade', 'present') : null;
      case 'hdcomp': // Dec 24: "without haemodynamic compromise"; its presence is not said to be tamponade
        return only('neg') && f.neg ? st('tamponade', 'absent') : null;
      case 'pleth':
        return s === 'ivc' && only('pleth', 'dil', 'present') ? { ivc: 'pleth', v: 'dilated' } : null;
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
        if (A.need && !(f.prosth || f.normfn || f.abnfn)) return null; // "AVR" alone does not say what was done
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
          : only('poor') || only('dec') || only('lt50') || (only('neg') && f.neg)
            ? { ivc: 'collapse', v: 'poor' }
            : null;
      case 'rap':
        if (extra && extra.n && !only()) {
          const gr = extra.u === 'mmhg' && extra.n.length === 1 ? mk(S, A, f) : null; // Dec 26: "RA pressure is elevated at 15 mmHg"
          return gr && gr.d === 'rap' ? Object.assign(gr, { n: extra.n }) : null;
        }
        if (extra && extra.n) return extra.u === 'mmhg' && extra.n.length === 1 ? { rapn: extra.n } : null; // kept for the IVC statement in the same sentence; alone, the number is the measurements' job
        return only('normal')
          ? st('rap', 'normal')
          : (f.elevated || f.inc) && only('elevated', 'inc', 'sev')
            ? st('rap', 'elevated')
            : null; // Atul, Dec 3: a graded increase is read as elevated, never graded
    }
    return null;
  }

  // Dec 24: a name for several structures ("both atria", "all chambers") becomes one structure word each; in "the mitral and tricuspid
  // valves" each adjective names its valve; "valves" alone stays one name for all four
  function spread(toks) {
    const each = (t, list) => list.map(data => Object.assign({}, t, { data, both: true }));
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      if (t.kind === 'A' && t.word === 'dysfunction') {
        // "diastolic function: grade I dysfunction", "LV systolic function: mild dysfunction"
        for (let j = k - 1; j >= 0 && toks[j].kind !== 'C'; j--)
          if (toks[j].kind === 'A' && /^(diast|sysfn)$/.test(toks[j].data.a)) {
            toks[k] = Object.assign({}, t, { data: { a: toks[j].data.a === 'diast' ? 'diastdys' : 'sysdys' } });
            toks[j] = Object.assign({}, toks[j], { kind: 'F', data: {} });
            break;
          }
        continue;
      }
      if (t.kind === 'A' && t.data.two) {
        // "systolic and diastolic function": two findings joined
        toks.splice(
          k,
          1,
          Object.assign({}, t, { data: { a: t.data.two[0] } }),
          { kind: 'C', data: {}, word: 'and', a: t.a, b: t.a },
          Object.assign({}, t, { data: { a: t.data.two[1] } })
        );
        k += 2;
        continue;
      }
      if (t.kind !== 'S') continue;
      let list = null;
      if (t.data.of)
        list = each(
          t,
          t.data.of.map(s => ({ s }))
        );
      else if (t.data.s === 'valves') {
        let any = false;
        for (let j = k - 1; j >= 0; j--) {
          const p = toks[j];
          if (p.kind === 'C' && /^(?:and|or|,)$/.test(p.word || ',')) continue;
          if (p.kind !== 'S' || p.data.s !== 'valve') break;
          if (p.data.adj) toks[j] = Object.assign({}, p, { data: Object.assign({}, p.data, { adj: false }) });
          any = true;
        }
        if (any) toks[k] = Object.assign({}, t, { kind: 'F', data: {} });
      }
      if (list) {
        toks.splice(k, 1, ...list);
        k += list.length - 1;
      }
    }
    return toks;
  }

  // tokens → segments at joining words
  function segments(toks) {
    const segs = [[]];
    for (let k = 0; k < toks.length; k++) {
      let t = toks[k];
      // Dec 24: "impaired relaxation (grade 1 diastolic dysfunction)": a bracket with a finding and its value is a part of its own
      if (
        t.kind === 'F' &&
        !t.word &&
        toks[k + 1] &&
        toks[k + 1].kind === 'V' &&
        toks[k + 1].data.v === 'grade' &&
        toks[k + 2] &&
        toks[k + 2].kind === 'A'
      )
        if (segs[segs.length - 1].some(x => x.kind === 'A')) t = { kind: 'C', data: {}, a: t.a, b: t.b };
      if (t.kind === 'C') {
        segs.push([]);
        segs[segs.length - 1].joined = t.word || ',';
        segs[segs.length - 1].slash = !!t.data.slash;
        continue;
      }
      const cur = segs[segs.length - 1];
      // "aortic sclerosis without stenosis": a "no" written after one attribute and before the next belongs to the next
      // Dec 24: also after a structure with its own value ("normal mitral valve without stenosis")
      if (
        t.kind === 'V' &&
        t.data.v === 'neg' &&
        (cur.some(x => x.kind === 'A') || (cur.some(x => x.kind === 'S') && cur.some(x => x.kind === 'V' && x.data.v !== 'sclerotic')))
      ) {
        let later = false;
        for (let j = k + 1; j < toks.length && toks[j].kind !== 'C'; j++)
          if (toks[j].kind === 'A' || (toks[j].kind === 'O' && !cur.some(x => x.kind === 'A'))) later = true;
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

  // ---------- when a sentence could be read the wrong way round (bug review of Dec 24): left for the user, whole ----------
  // a change over time or a printed normal range is not this study's value: "LVEF decreased by 10%", "LV size has increased", "Normal LVEF is 52-72%"
  const CHANGE =
    /\b(?:has|have|had)\s+(?:\w+ly\s+)?(?:been\s+)?(?:increased|decreased|reduced|enlarged|dilated|improved|worsened|progressed|fallen|risen|dropped|declined|deteriorated|normali[sz]ed)\b|\b(?:increas|decreas|reduc|improv|elevat|rais|declin|dropp|fall|fell|ris|rose)\w*\s+(?:\w+\s+)?(?:by|from)\s+(?:about\s+|approximately\s+|~\s*)?\d+(?!\d*-?d\b)/i;
  const RANGE =
    /\bnormal\s+(?:lvef|lv ef|ef|ejection fraction|rvsp|pasp|values?|range|limits?)\s*(?:is|are|=|:)\s*(?:[<>]\s*)?\d|\breference\s+(?:range|value|limit)/i;
  // turns of phrase that take back what stands beside them: "down from moderate", "at worst moderate", "anything but normal", "severe AS per patient"
  const TAKEN =
    /\b(?:up|down|far|away)\s+from\b|\b(?:short|shy)\s+of\b|\bat\s+(?:best|worst|(?:the\s+)?age)\b|\banything\s+but\b|\bconceivabl\w+|\bup\s+to\s+(?:mild|moderate|severe)|\bper\s+(?:the\s+|her\s+|his\s+)?(?:patient|family|dr|doctor|chart|records?|referr\w+)\b|\bf\/u\b|\b(?:stud(?:y|ies)|exam(?:ination)?|echo(?:cardiogra(?:m|phy))?|tte|tee|test)\b(?:\s+\w+){0,3}\s+for\b(?!\s+(?:direct\s+)?(?:comparison|review))/i;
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
  // findings that are not about the valve, the atrium or the aorta named beside them ("mildly dilated LA and RA, RVSP 45 mmHg")
  const APART = /^(?:ef|rvsp|ph|rap|fillp|diast|diastdys|relax|effusion|tamponade|wm|wma|remodel)$/;
  // phrases that say all there is to say: no "no" before them reaches them ("no LVH, the study was technically difficult")
  const WHOLE_SAID = /^(?:limitation|quality|comparison|rhythm\w+|otherst|globalnormal|rvspna|prosfix|quietok|valvesall)$/;
  const LISTED = /^(?:or|nor|\/|and|,)$/;
  const denies = g =>
    g.V.some(t => t.data.v === 'neg' || /^(?:not|non)/.test(t.word || '')) ||
    g.A.some(t => /^(valvesall|wmnone)$/.test(t.data.a) && /^(?:no|not|without)\b/.test(t.word || ''));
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
      // Dec 26: "no loculated pericardial effusion" does not say that there is none
      if (
        neg &&
        g.list.some(t => t.kind === 'F' && /^(?:loculated|generali[sz]ed|free flowing|.*low[- ](?:flow|gradient))$/.test(t.word || ''))
      )
        return true;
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
      // Dec 26: "mild LVH or LA enlargement": which of the two is not said
      if (
        h.joined === 'or' &&
        !denies(g) &&
        !segs.slice(0, i).some(denies) &&
        g.V.length &&
        (h.V.length || h.A.some(t => NOUN.test(t.data.a)))
      )
        return true;
      if (!denies(g)) continue;
      const plain = g.V.some(t => t.data.v === 'neg');
      for (let j = i + 1; j < segs.length; j++) {
        const k = segs[j],
          valued = k.V.some(t => t.data.v !== 'neg'),
          named = k.O || k.A.some(t => !WHOLE_SAID.test(t.data.a));
        if (k.V.some(t => t.data.v === 'neg')) break;
        // "no AS or severe AR", "not dilated or hypertrophied": what follows "or" is denied too, whatever its own word says
        if (/^(?:or|nor|\/)$/.test(k.joined) && valued) return true;
        // "no MR due to prolapse"; "not hypertrophied and dilated"; "no RV enlargement, hypokinesis or raised RVSP"
        if (/^(?:due|secondary|related|caus|because|result|lead)/.test(k.joined || '')) return true;
        if (valued && !plain && k.joined === 'and' && !k.S.length && !k.A.length && !k.V.every(t => /^(?:no)?coll$/.test(t.data.v)))
          return true; // not "the IVC is not dilated and collapses normally"
        if (valued && k.joined === ',' && segs.slice(j + 1).some(x => /^(?:or|nor)$/.test(x.joined))) return true;
        if (valued || k.n) break;
        if (!named) continue;
        if (!plain && k.joined === 'but') break; // "no significant valve disease but pulmonary hypertension"
        if (!plain) return true; // "no significant valve disease or pulmonary hypertension"
        // "no RWMA with global hypokinesis", "no LVH but there is LA enlargement": the "no" may stop before it
        if (!LISTED.test(k.joined) || k.there) return true;
        const ends = segs.slice(i + 1).some(x => /^(?:or|nor)$/.test(x.joined)),
          lesion = x => x.O || x.A.every(t => /^(regurg|stenosis|effusion|sclerosis)$/.test(t.data.a));
        if (
          k.joined !== 'or' &&
          k.joined !== 'nor' &&
          !ends &&
          !(lesion(k) && lesion(g)) &&
          !(k.A.length && g.A.length && k.A[0].data.a === g.A[0].data.a)
        )
          return true;
      }
    }
    return false;
  }
  // one structure given two different values in one sentence ("normal chamber sizes with mild LA enlargement"), or a value beside "compared with the previous study"
  function clash(out, toks) {
    const seen = new Map();
    for (const x of out) {
      if (x.v === 'number' || x.v === 'stated') continue;
      const k = [x.d, x.valve, x.lesion, x.level].join(':');
      if (seen.has(k) && seen.get(k) !== x.v) return true;
      seen.set(k, x.v);
    }
    return (
      out.some(x => x.d !== 'comparison') &&
      toks.some(t => t.kind === 'A' && t.data.a === 'comparison' && /compar|relative|since|than/.test(t.word || ''))
    );
  }

  // a scallop named in the same part as the mitral valve or an MR ("mild AS, severe MR with P2 prolapse")
  const scallop = toks => {
    const k = toks.findIndex(t => t.kind === 'F' && /^[ap][123]\b/.test(t.word || '')),
      last = toks
        .slice(0, k)
        .map(t => (t.data.s && t.data.s.valve) || t.data.valve)
        .filter(Boolean)
        .pop();
    return last === 'mitral';
  };
  // Dec 26 (Atul, Dec 25: "for now we just dont read prosthetic"): four of the wordings V4 had added are switched off, so these sentences stay
  // unread as in V2.1: TAVI, TAVR and valve replacement as a prosthesis; a leak beside a prosthesis; AVR and MVR; a lesion beside a repair.
  // "Mitral valve replacement" and "mitral valve repair" alone are his own terms of Dec 10 and are still read (they set the diastolic exclusions)
  const TREATED =
    /\b(?:tavi|tavr|savr|ttvr|tpvr|tmvr|thv|avr|mvr|pvl)\b|\b(?:aortic|tricuspid|pulmon(?:ary|ic)) valve (?:replacement|implantation)\b|\btranscatheter\b(?! +(?:bio)?prosthe(?:sis|tic)\b)|\b(?:para|peri)-? ?(?:valvular|prosthetic|device|valvar) (?:leak|regurg)/i;
  const MENDED = /\b(?:repair(?:ed)?|annuloplasty|mitra-?clip|teer)\b/i;
  // one sentence (already without its final full stop) → [{ statement fields, a, b }] or null
  // Dec 26: "Aortic root and ascending aorta mildly dilated (41 and 42 mm)": two parts of the aorta and two diameters, in the same order
  const TWICE =
    /[\s,(]+(?:(?:at|measuring|measures|measure) +)?(\d+(?:\.\d+)?) *(?:mm|cm)? *(?:and|&|,|\/) *(\d+(?:\.\d+)?) *(mm|cm)(?: *,? *respectively)? *\)?$/i;
  function sentence(text, ctxS, itS, loose) {
    const two = !loose && TWICE.exec(text),
      root = two ? text.search(/\broot\b/i) : -1,
      asc = two ? text.search(/\bascending\b/i) : -1;
    if (root >= 0 && asc >= 0) {
      const got = sentence(text.slice(0, two.index), ctxS, itS);
      if (
        Array.isArray(got) &&
        got.length === 2 &&
        got.every(x => x.d === 'aorta' && !x.n) &&
        got
          .map(x => x.level)
          .sort()
          .join() === 'ascending,root'
      )
        return got.map(x => Object.assign({}, x, { n: [Number(two[(x.level === 'root') === root < asc ? 1 : 2])], b: text.length }));
    }
    const toks = tokens(text, loose);
    if (!toks || !toks.length) return null;
    for (let k = 0; k < toks.length; k++)
      if (toks[k].kind === 'S' && toks[k].data.s === 'it') {
        if (!itS) return null;
        toks[k] = Object.assign({}, toks[k], { data: Object.assign({}, itS, { adj: false, it: true }) });
      } // "It is ... functioning normally": the prosthesis of the sentence before
    if (guarded(text, toks) || CHANGE.test(text) || RANGE.test(text) || TAKEN.test(text) || TREATED.test(text)) return null;
    // Dec 26: "On LVH" may be a slip for "No LVH"
    if (/^\W*on +/i.test(text) && toks[1] && /^[SAVO]$/.test(toks[1].kind)) return null;
    // Dec 24: "TR as mild": "as" typed in small letters is aortic stenosis only right after a grade or a "no" ("mild as"), or at the start
    for (let k = 1; k < toks.length; k++)
      if (toks[k].kind === 'A' && toks[k].word === 'as' && text.slice(toks[k].a, toks[k].b) === 'as' && toks[k - 1].kind !== 'V')
        return null;
    // Dec 24: "wall motion is normal except for akinesis of the apex": the exception is the statement. Any other "except" stays unread
    const exc = toks.filter(t => t.kind === 'C' && t.data.except);
    if (exc.length > 1) return null;
    // Dec 26: "moderate TR and prolapse of A2": the scallops A1 to P3 are the mitral valve's, whatever valve was named before
    if (
      toks.some(t => t.kind === 'F' && /^[ap][123]\b/.test(t.word || '')) &&
      toks.some(t => ((t.data.s && t.data.s.valve) || t.data.valve || 'mitral') !== 'mitral') &&
      !toks.some(t => t.kind === 'V' && t.data.v === 'abn' && /mitral/.test(t.word || '')) &&
      !scallop(toks)
    )
      return null;
    let segs = segments(spread(toks));
    if (!segs.length)
      return toks.some(t => t.kind === 'M') && toks.some(t => t.kind === 'N' || (t.kind === 'V' && t.data.v === 'normal'))
        ? { none: true }
        : null; // only measurements and their numbers: no finding stated
    if (scope(segs, ctxS)) return null;
    // a list of wall segments runs on into the next part ("basal inferior and inferolateral walls are hypokinetic")
    for (let i = 0; i < segs.length - 1; i++) {
      const g = segs[i];
      if (g.G && (!g.A.length || (g.A.length === 1 && g.A[0].data.a === 'wm')) && !g.V.length && !g.n && segs[i + 1].G) {
        const h = segs[i + 1];
        h.A = g.A.concat(h.A); // Dec 24: "wall motion: anteroseptal and apical hypokinesis"
        h.G += g.G;
        h.S = g.S.concat(h.S);
        h.a = g.a;
        segs.splice(i, 1);
        i--;
      }
    }
    // Dec 24: "hypokinesis of the inferior and inferolateral walls": walls named after the value belong to it
    for (let i = 1; i < segs.length; i++) {
      const g = segs[i],
        p = segs[i - 1];
      if (g.G && !g.A.length && !g.V.length && !g.S.length && !g.O && !g.n && p.G && p.V.some(t => t.data.v === 'kin') && !p.n) {
        p.G += g.G;
        p.b = g.b;
        segs.splice(i, 1);
        i--;
      }
    }
    // Dec 24: "normal LV and RV systolic function": the value and the finding are shared by both structures. Read before as "LV normal"
    // (its size) and RV function, which lost the LV's function
    for (let i = 0; i < segs.length - 1; i++) {
      const g = segs[i],
        h = segs[i + 1],
        same = t => (CHAMBER[t.data.s] && CHAMBER[h.S[0].data.s]) || t.data.s === h.S[0].data.s;
      if (
        /^(?:and|or|,)$/.test(h.joined) &&
        g.V.length &&
        g.S.length &&
        !g.A.length &&
        !g.G &&
        !g.O &&
        !g.n &&
        h.S.length &&
        h.A.length === 1 &&
        !h.V.length &&
        !h.G &&
        !h.O &&
        !h.n &&
        !h.A[0].data.s &&
        g.V[g.V.length - 1].a < g.S[0].a &&
        h.S[h.S.length - 1].a < h.A[0].a &&
        g.S.every(t => !t.data.adj && same(t)) &&
        h.S.every(t => !t.data.adj) &&
        !(segs[i + 2] && /^(?:and|or)$/.test(segs[i + 2].joined) && !segs[i + 2].S.length && segs[i + 2].V.length) // "mildly dilated LA, LV size and function normal": the LV has its own
      ) {
        // "normal RV and LV wall thickness": a finding with no wording for both chambers
        if (g.S.concat(h.S).some(t => CHAMBER[t.data.s]) && !/^(size|sysfn|sysdys|dilatation)$/.test(h.A[0].data.a)) return null;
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
    // Dec 24: "large effusion, 28 mm posteriorly": the size of the effusion named just before
    for (let i = 1; i < segs.length; i++) {
      const g = segs[i],
        p = segs[i - 1];
      // Dec 26: "LVEF is preserved, 55-60%", "mildly elevated PASP, 42 mmHg": the number of the finding named just before, when it has none
      if (
        g.n &&
        !g.bad &&
        !g.q &&
        g.joined === ',' &&
        g.list.every(t => /^[NUF]$/.test(t.kind)) &&
        !p.n &&
        !p.q &&
        p.V.length &&
        p.A.length === 1 &&
        ((g.u === '%' && p.A[0].data.a === 'ef') || (g.u === 'mmhg' && p.A[0].data.a === 'rvsp'))
      ) {
        p.n = g.n;
        p.u = g.u;
        p.b = g.b;
        segs.splice(i, 1);
        i--;
        continue;
      }
      if (
        g.n &&
        /^(mm|cm)$/.test(g.u || '') &&
        !g.bad &&
        !g.q &&
        g.list.every(t => /^[NUF]$/.test(t.kind)) &&
        segs[i - 1].A.some(t => t.data.a === 'effusion')
      ) {
        segs[i - 1].b = g.b;
        segs.splice(i, 1);
        i--;
      }
    }
    for (let i = 0; i < segs.length - 1; i++) {
      const g = segs[i],
        h = segs[i + 1];
      if (g.A.length !== 1 || g.V.length || g.n || g.O || g.G || h.A.length || h.S.length || h.O || h.G || h.n || h.V.length !== 1)
        continue;
      if (g.A[0].data.a === 'diast' && h.V[0].data.v === 'grade') {
        // Dec 24: "diastolic indices are in keeping with grade II dysfunction": the grade belongs to the diastolic function named before it
        h.A = [Object.assign({}, g.A[0], { data: { a: 'diastdys' } })];
        h.S = g.S;
        h.a = g.a;
        h.joined = g.joined;
        segs.splice(i, 1);
      } else if (
        // Dec 24: a grade alone in the next part belongs to the one finding before it that has none ("the MR jet is central and is graded as moderate")
        /^(regurg|stenosis|hyp)$/.test(g.A[0].data.a) &&
        !g.there &&
        g.S.length <= 1 &&
        i === 0 &&
        /^(?:and|,)$/.test(h.joined) &&
        h.V[0].data.v === 'sev' &&
        !h.V[0].data.bl &&
        !h.q
      ) {
        g.V = h.V;
        g.list = g.list.concat(h.list);
        g.b = h.b;
        segs.splice(i + 1, 1);
      }
    }
    // a structure named alone joins the structure beside it ("the aortic root and ascending aorta are normal in size")
    const lone = g => g.S.length && !g.A.length && !g.V.length && !g.G && !g.O && !g.n && !g.S[0].data.adj;
    for (let i = 0; i < segs.length; i++) {
      if (!lone(segs[i])) continue;
      if (/^(?:but|however|although|while|whereas|yet)$/.test(segs[i].joined)) return null; // "the root is not dilated but the ascending aorta is"
      const nx = segs[i + 1],
        pv = segs[i - 1];
      // Dec 24: "dilated LV and RV, normal LA", "mildly dilated LV and LA with moderate MR": the value written before the first structure
      // is this one's too, when the next part has a structure of its own; "dilated LV and RV with reduced function" does not say whose
      let back = false;
      if (
        nx &&
        pv &&
        /^(?:and|or|,)$/.test(segs[i].joined) &&
        !(segs[i].joined === ',' && lone(nx)) && // "normal aortic root, ascending aorta and arch": a plain list
        pv.S.length &&
        pv.V.length &&
        !pv.A.length &&
        !pv.G &&
        !pv.O &&
        !pv.n &&
        pv.V[pv.V.length - 1].a < pv.S[0].a
      ) {
        const verb = nx.list.find(t => t.kind === 'F' && /^(?:is|was|are|were)$/.test(t.word || ''));
        if (lone(nx)) return null;
        if (/^(?:and|or)$/.test(nx.joined) && nx.S.length && (!nx.V.length || nx.V[0].a > nx.S[0].a)) {
          if (!verb) return null;
          back = /^(?:is|was)$/.test(verb.word); // "normal LV and the RV and RA are dilated": both of the last two
        } else if (nx.S.length || nx.O || (nx.A.length && nx.A.every(t => t.data.s || /^(?:rvsp|ph|ef)$/.test(t.data.a))))
          back = true; // Dec 26: also "mildly dilated LA and RA, RVSP 45 mmHg"
        else return null;
      }
      const h = back
        ? pv
        : segs[i + 1] &&
            (segs[i + 1].S.length ||
              (!segs[i + 1].O && segs[i + 1].V.length && (!segs[i + 1].A.length || /^(?:with|,)$/.test(segs[i + 1].joined))) ||
              // Dec 24: "left ventricle with mild hypertrophy", "left ventricle, concentric hypertrophy"
              (!segs[i + 1].O && segs[i + 1].A.length && /^(?:with|,)$/.test(segs[i + 1].joined) && !segs[i + 1].A.some(t => t.data.s)))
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
        if (!h.S.length && segs[i].S.length > 1 && h.A.length > 1) return null;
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
      long = false,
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
        prev = { S: (g.S.length === 1 && g.S[0].data) || (prev && prev.S), V: Vo, prefix: Vo.length > 0 };
        if (ks.length === 1 && fo.neg) {
          const leak = g.list.some(t => t.kind === 'O' && /leak|regurg|dehiscence|rocking/.test(t.word || ''));
          if (fo.nosig && !(leak && out.some(x => x.lesion === 'prosthesis'))) return null;
          out.push(Object.assign({ d: 'other', v: 'stated', a: 0, b: text.length }, leak ? { noleak: true } : {}));
          continue;
        } // Atul, Dec 2: a finding named as absent ("No ASD") is kept as an other finding
        // Dec 24: "moderate TR secondary to annular dilatation": a dilated annulus as the cause adds nothing of its own
        if (!g.V.length && !g.there && out.length && /^(?:due to|secondary to|because of|related to|caused by)$/.test(g.joined || '')) {
          if (g.list.every(t => t.kind !== 'O' || /annul/.test(t.word || ''))) out[out.length - 1].b = Math.max(out[out.length - 1].b, g.b);
          else out.push({ d: 'other', v: 'stated', a: g.a, b: g.b }); // a vegetation, a rupture, a dissection named as the cause is never passed over
          continue;
        }
        if (
          !g.V.length &&
          !g.there &&
          !(g.joined === 'with' && out.length) &&
          !segs.every(h => h.O && !h.A.length && !h.S.length) &&
          // Dec 24: "Mitral annular calcification, mild MR": beside parts that carry their own words; a later bare "none" could belong to it
          !(i === 0 && !g.S.length && segs.slice(1).every(h => !h.V.some(v => v.data.v === 'neg') || h.A.length || h.O))
        )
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
      // Dec 24: two structures with a finding or a number between them and nothing to part them ("biatrial enlargement aortic root 42 mm")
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
      // Dec 24: "mild left atrial and moderate right atrial enlargement", "normal LV and mildly reduced RV systolic function"
      if (
        !As.length &&
        g.S.length === 1 &&
        CHAMBER[g.S[0].data.s] &&
        !g.G &&
        !g.O &&
        !g.n &&
        segs[i + 1] &&
        /^(?:and|or)$/.test(segs[i + 1].joined)
      ) {
        const h = segs[i + 1],
          own = g.V.length && g.V[g.V.length - 1].a < g.S[0].a && g.V.every(t => /^(sev|normal|dec|preserved|neg)$/.test(t.data.v));
        if (
          own &&
          h.A.length === 1 &&
          !h.A[0].data.s &&
          h.S.length === 1 &&
          CHAMBER[h.S[0].data.s] &&
          h.S[0].a < h.A[0].a &&
          (h.V.length ? h.V[h.V.length - 1].a < h.S[0].a : false) &&
          /^(dilatation|sysdys|sysfn)$/.test(h.A[0].data.a)
        ) {
          As = [h.A[0].data];
          whole = true;
        }
      }
      if (!As.length && g.S.length && g.S[0].data.adj) {
        // Dec 24: also over a longer list, each valve with its own grade ("mild mitral, trace tricuspid and no aortic regurgitation")
        let j = i + 1;
        while (segs[j] && !segs[j].A.length && !segs[j].O && !segs[j].G && !segs[j].n && segs[j].S.length === 1 && segs[j].S[0].data.adj)
          j++;
        const h = segs[j];
        if (
          h &&
          h.A.length === 1 &&
          !h.A[0].data.s &&
          /^(regurg|stenosis|sclerosis|struct)$/.test(h.A[0].data.a) &&
          h.S.length === 1 &&
          h.S[0].data.s === 'valve' &&
          h.S[0].a < h.A[0].a
        ) {
          As = [h.A[0].data];
          whole = true;
        }
      }
      // Dec 24: two findings and one grade with nothing between them ("mild AR RV dysfunction"): whose grade it is, is not said
      if (g.V.length && !whole) {
        const nouns = As.filter(A => NOUN.test(A.a));
        if (nouns.some(A => !sameKind(A.a, nouns[0].a)) && !nouns.every(A => /^(?:diastdys|relax)$/.test(A.a))) return null; // also "no LVH global hypokinesis"; not "grade 1 diastolic dysfunction (impaired relaxation)"
      }
      if (As.length && !V.length && !g.n && !/^(quietok|wmnone|valvesall)$/.test(As[0].a)) {
        const a = As[0].a,
          noun = NOUN.test(a),
          k = segs.findIndex((h, x) => x > i && h.V.length),
          nx = segs[k],
          b = nx && nx.A.length && nx.V[0].a > nx.A[nx.A.length - 1].a ? nx.A[0].data.a : null, // the next value stands after its finding ("AR none")
          kin = b && (noun ? sameKind(a, b) : !NOUN.test(b)), // and could be this one's too ("MR and TR are mild", "LV size and function are normal")
          listed = kin && segs.slice(i + 1, k + 1).every(h => /^(?:and|or|,)$/.test(h.joined)) && /^(?:and|or)$/.test(nx.joined),
          before = prev && prev.prefix && !(noun && !prev.V.every(t => t.data.v === 'neg' || (t.data.v === 'sev' && sameKind(prev.A, a)))); // a value written before the first attribute carries on
        // Dec 24: a part with a verb of its own ("MR is noted, AS is severe") is a sentence of its own: the next part's grade is not its grade
        const own = g.list.some(
          t =>
            t.kind === 'F' &&
            /^(?:is|are|was|were|appears?|noted|seen|there (?:is|are|was|were)|observed|detected|visuali[sz]ed)$/.test(t.word || '')
        );
        // Dec 24: "mildly dilated aortic root, LV size and systolic function are normal" had been read as a mildly dilated LV, and
        // "severe AS, MR and TR are mild" as severe MR: both a grade before and one after, and another structure or lesion in between
        const both =
          before && kin && !own && (noun || (g.S.length && prev.S && (g.S[0].data.s !== prev.S.s || g.S[0].data.valve !== prev.S.valve)));
        // Dec 26: "mild MR and TR, AS severe": the list has ended; "no AS or AR or MS, MR trace": all of it is denied
        const ended =
          (/^(?:and|or)$/.test(g.joined) && k === i + 1 && !/^(?:and|or)$/.test(nx.joined)) ||
          (g.joined === 'or' && before && prev.V.every(t => t.data.v === 'neg'));
        if (both && !ended && (!listed || /^(?:and|or)$/.test(g.joined))) return null;
        if (before && (!both || ended)) {
          if (noun) {
            const end = segs.findIndex((h, x) => x > i && h.joined !== ','), // the list this part is in ends with "and" or "or"
              last = end > 0 ? segs[end].joined : '';
            if (prev.V.every(t => t.data.v === 'neg')) {
              // "no AS, AR" and "no LVH, diastolic dysfunction or effusion" are lists of what is absent. "No regional wall motion abnormality,
              // global hypokinesis" and "no LVH and diastolic dysfunction" may not be; after "no ASD or PFO, ..." the list has ended
              // things that are there or not ("no clot, vegetation and pericardial effusion") and lesions make such a list by themselves
              const lesion = x => /^(?:regurg|stenosis)$/.test(x || ''),
                thing = x => !x || /^(?:effusion|tamponade)$/.test(x), // a clot, a vegetation, a shunt ... carry no attribute
                alike = (lesion(a) && lesion(prev.A)) || (thing(a) && thing(prev.A));
              if (!/^(?:or|nor)$/.test(g.joined) && !alike && !/^(?:or|nor)$/.test(g.joined === ',' ? last : '')) return null;
              if (!/^(?:or|nor)$/.test(g.joined) && /^(?:or|nor)$/.test(segs[i - 1].joined || '')) return null;
            } else if (
              !/^(?:and|or)$/.test(g.joined) &&
              !(g.slash && sameKind(prev.A, a)) && // Dec 26: "mild MR/TR", "mild AS & AR" share the grade
              !(a === 'sysdys' && prev.A === a && prev.S && ((g.S[0] || {}).data || g.A[0].data.s || {}).s === prev.S.s) // "severe LV dysfunction with global hypokinesis": one finding, said twice
            ) {
              // "severe AS, MR": the MR has no grade. "Mild MR, TR and AR" is one list of the same lesion, ended by "and"
              const list =
                /^(?:and|or)$/.test(last) &&
                segs.slice(i, end + 1).every(h => h.A.length === 1 && h.A[0].data.a === a && !h.V.length && !h.n);
              if (!(list && prev.A === a)) return null;
            }
          }
          V = prev.V;
          whole = true;
        } else if (!own && b) {
          // Dec 24: only a finding of the same kind shares the next value. "Global hypokinesis, AR none" had been read as normal LV function, and
          // "LVH, MR moderate" as moderate LVH (V2 still reads them so): a finding named by a noun is there, whatever comes next
          if (kin) {
            if (noun && !listed) return null; // "MR, AS severe": both, or only the second?
            V = nx.V;
            whole = true;
          } else if (noun && nx.list.some(t => /^(?:are|were)$/.test(t.word || ''))) return null; // "LVH and diastolic dysfunction are mild"
        } // "LV size and systolic function are normal"
      }
      // Dec 24: "large effusion with features of tamponade": named after "with", it is there; the effusion's grade is not its grade
      const tamp =
        g.joined === 'with' &&
        As.length === 1 &&
        As[0].a === 'tamponade' &&
        /sign|feature/.test(g.A[0].word || '') &&
        !g.V.length &&
        !V.some(t => t.data.v === 'neg');
      if (tamp) V = [];
      const f = flags(V);
      if (!f) return null;
      if (tamp) f.present = true;
      if (f.present && Object.keys(f).some(k => k === 'sev' || k === 'neg' || k === 'grade')) delete f.present; // Dec 24: "mild MR is present"
      if (g.there && !Object.keys(f).length) f.present = true; // "there is concentric hypertrophy"
      // Dec 24: "LV and RV size and function are normal": the second finding belongs to every structure named before, not only the last
      const manyA = As.length ? As.every(A => !A.s && /^(size|dilatation|sysfn|sysdys)$/.test(A.a)) : f.dil || f.notdil || f.bdil || f.kin;
      const many = !g.S.length && !g.G && prev && prev.Ss && manyA ? prev.Ss.map(data => ({ data, carried: true })) : null;
      // "no stenosis or regurgitation of the aortic valve", "thickened and calcified mitral valve": the structure stands at the end
      let ahead = null;
      if (!g.S.length && !g.O && !g.G && !(prev && prev.S) && segs[i + 1] && !As.some(A => A.s)) {
        const h = segs[i + 1],
          hs = h.S.length && !h.O && !h.G && h.S.every(t => !t.data.adj) ? h.S : null,
          pre = t => h.list.indexOf(t);
        if (
          hs &&
          ((/^(?:and|or)$/.test(h.joined) &&
            As.length &&
            h.A.length &&
            !h.A.some(t => t.data.s) &&
            pre(h.A[h.A.length - 1]) < pre(hs[0])) ||
            (/^(?:and|,)$/.test(h.joined) && !As.length && !h.A.length && h.V.length && pre(h.V[h.V.length - 1]) < pre(hs[0])))
        )
          ahead = hs.map(t => ({ data: t.data, carried: true, ahead: true }));
      }
      // "normal chamber sizes" names no chamber: all four
      const all4 =
        !g.S.length && !ctxS && !(prev && prev.S) && g.A.length === 1 && /^chamber/.test(g.A[0].word || '')
          ? ['lv', 'rv', 'la', 'ra'].map(x => ({ data: { s: x }, carried: true }))
          : null;
      const from = out.length;
      for (const St of g.S.length ? g.S : all4 || ahead || many || [null]) {
        let Sd = St ? St.data : null,
          inherited = !!(St && St.carried);
        if (!As.length) {
          // a value word that names its own attribute
          if (g.G && f.kin) As = [{ a: 'kin' }];
          else if (g.G && !g.S.length && f.normal)
            As = [{ a: 'segok' }]; // Dec 24: "the anterior wall contracts normally": nothing to compare
          else if (g.G && Sd && f.normal)
            return null; // "the LV walls are normal" (thickness or motion?): it was read as a normal LV size
          else if (
            g.G &&
            g.list.every(t => t.kind !== 'G' || /^walls?$/.test(t.word)) &&
            g.V.some(t => /^thicken/.test(t.word)) &&
            (Sd || (prev && prev.S) || ctxS || { s: 'lv' }).s === 'lv'
          ) {
            As = [{ a: 'wall' }]; // Dec 24: "the LV walls are mildly thickened" = increased wall thickness
            delete f.abn;
            f.inc = true;
          } else if (f.pleth) As = [{ a: 'pleth' }];
          else if (f.nocoll || f.coll) {
            f[f.nocoll ? 'poor' : 'normal'] = true; // Dec 24: "not collapsing", "collapsing well"
            delete f.nocoll;
            delete f.coll;
            As = [{ a: 'collapse' }];
          } else if (f.grade && (f.grade.dd || g.list.some(t => t.kind === 'F' && /diastolic/.test(t.word || ''))))
            As = [{ a: 'diastdys', s: { s: 'lv' } }];
          else if (f.dil || f.notdil || f.bdil) {
            if (g.G) return null; // Dec 26: "the LV apex is mildly dilated" is not the size of the LV
            As = [{ a: 'size' }];
          } else if (
            f.prosth ||
            ((f.normfn || f.abnfn) &&
              ((Sd && Sd.it) || (!Sd && prev && prev.S && out.some(x => x.lesion === 'prosthesis' && x.valve === prev.S.valve))))
          )
            As = [{ a: 'prosthesis' }]; // Dec 24: also "bioprosthetic aortic valve, normally functioning"
          else if (f.sclerotic) As = [{ a: 'sclerosis' }];
          else if (f.hyper && Object.keys(f).length === 1) As = [{ a: 'sysfn' }];
          else if (f.kin && !g.G && /^(lv|rv)$/.test((Sd || (prev && prev.S) || {}).s)) {
            As = [{ a: 'sysdys' }];
            delete f.kin;
          } // Atul: a hypokinetic ventricle = reduced systolic function
          else if (f.nothyp) {
            As = [{ a: 'hyp' }]; // Dec 24: "non-hypertrophied" = normal wall thickness
            delete f.nothyp;
            f.neg = true;
          } else if (f.sev && Object.keys(f).length === 1 && Sd && Sd.s === 'valve' && g.list.some(t => t.word === 'regurgitant'))
            As = [{ a: 'regurg' }]; // "mildly regurgitant"
          else if (f.notseen && Sd) As = [{ a: 'notseen' }];
          else if ((f.tri || f.opens) && !f.normal) As = [{ a: 'struct' }];
          else if ((Sd || (!i && ctxS)) && (f.normal || f.structnormal))
            As = [{ a: 'isnormal' }]; // Dec 24: also "Normal" under a heading that names the structure // "the left atrium is normal": read per structure in mk()
          else if (f.abn || f.cusp || f.structnormal) As = [{ a: 'struct' }];
          else return null;
        } else if (g.G && As.length === 1 && As[0].a === 'wm' && f.kin)
          As = [{ a: 'kin' }]; // "wall motion: akinesis of the apex"
        else if (g.G && !(As.length === 1 && /^(wm|wma)$/.test(As[0].a) && !g.S.some(t => t.data.s !== 'lv'))) return null;
        else if (g.G && As[0].a === 'wma' && !Object.keys(f).length) f.present = true; // "regional wall motion abnormality of the inferior wall"
        for (const A0 of As) {
          let A = A0;
          let S = A.s || Sd;
          const alone = /^(quietok|wmnone|valvesall)$/.test(A.a); // a whole phrase that takes no structure from the part before
          if (!S && A.a === 'ef' && prev && prev.S && prev.S.s === 'rv') return null; // "RV dilated, EF preserved": the EF of which ventricle is not said
          // Dec 26: "mild MR, moderate TR, RVSP 45 mmHg": the pressure takes nothing from the valve or the atrium named before it
          const apart =
            prev && prev.S && APART.test(A.a) && /^(?:valve|la|ra|aorta)$/.test(prev.S.s) && !(A.a === 'rap' && prev.S.s === 'ra');
          if (!S && !alone && !apart && prev && prev.S) {
            // Dec 24: "mild mitral and aortic stenosis with moderate regurgitation": whose regurgitation is not said
            if (prev.S.adj && out.some(x => x.d === 'valve' && x.valve !== prev.S.valve)) return null;
            S = prev.S;
            inherited = true;
            // "severe AS, mild MR, calcified leaflets": whose leaflets is not said
            if (S.s === 'valve' && ctxS && ctxS.s === 'valve' && ctxS.valve !== S.valve) return null; // under another valve's heading
            if (
              S.s === 'valve' &&
              !toks.some(t => t.kind === 'F' && /^[ap][123]\b/.test(t.word || '')) && // "mild AS, severe MR with P2 prolapse": checked above
              new Set(
                toks
                  .filter(t => t.a < g.a)
                  .map(t => (t.data.s && t.data.s.valve) || t.data.valve)
                  .filter(Boolean)
              ).size > 1
            )
              return null;
          }
          // Dec 24: a heading that names several structures ("VALVES") gives its structure only to a sentence about structure, not to an RVSP under it
          if (!S && !alone && ctxS && !(/^(valves|many)$/.test(ctxS.s) && !/^(isnormal|struct)$/.test(A.a))) S = ctxS;
          if (S && S.adj && inherited && !/^(regurg|stenosis|sclerosis|struct|prosthesis)$/.test(A.a)) S = null; // Dec 24: "mild tricuspid regurgitation, with an estimated RVSP of 38 mmHg"
          if (!S && A.a === 'sysfn' && segs.some(h => h.A.some(t => t.data.a === 'ef'))) S = { s: 'lv' }; // "preserved systolic function, LVEF 64%"
          if (A.a === 'longfn') {
            if (!S || S.s !== 'rv') return null; // Dec 24: longitudinal function is the RV's systolic function; the LV's is a measurement of its own
            A = { a: 'sysfn' };
            long = true;
          }
          if (!S && A.a === 'collapse' && toks.some(t => t.kind === 'M' && /^(?:ivc|inferior vena cava)/.test(t.word || '')))
            S = { s: 'ivc' }; // "IVC 16 mm, >50% collapse"
          if (!S && A.a === 'wall') S = { s: 'lv' }; // Dec 24: "normal wall thickness" with no structure named is the LV's
          if (St && S && /^(la|ra)$/.test(S.s) && /^(sysfn|sysdys)$/.test(A.a) && (St.both || St.carried)) continue; // "right heart size and function"
          if (S && S.adj && !/^(regurg|stenosis|sclerosis|struct|prosthesis)$/.test(A.a)) return null; // "aortic" alone names the valve only beside a valve attribute
          const ff = Object.assign({}, f);
          if (
            !Object.keys(ff).length &&
            /^(wmnone|dilatation|hyp|remodel|relax|diastdys|sysdys|sclerosis|ph|abnstruct|prosthesis|notseen|limitation|comparison|quietok|quality|otherst|rhythmst|prosfix|rhythmaf|rhythmsr|rvspna|regvar|valvesall|globalnormal)$/.test(
              A.a
            )
          )
            ff.present = true; // a finding named with no value word states that it is there
          const near = g.n && g.V.length && NEAR[A.a]; // Dec 24: "normal RV size LVEF 45%", with no comma, does not say that the LVEF is normal
          const inSize = t => t.kind === 'F' && /size|thick|structure|calib|diameter|dimension|appearance/.test(t.word || ''); // "LV normal in size LVEF 30%"
          if (near && (g.S.some(t => !near[0].test(t.data.s)) || g.A.some(t => !near[1].test(t.data.a)) || g.list.some(inSize)))
            return null;
          if (A.a === 'limitation') {
            // Dec 24: it takes no value from the part before it ("moderate AS, poor windows"). A value of its own must stand right before it
            // ("severely limited views"): "LV mildly dilated on limited views" says more than the limitation, "no limited views" is none
            const v = g.V[0];
            if (g.V.length > 1 || (v && (v.data.v !== 'sev' || !/^\s*$/.test(text.slice(v.b, g.A[0].a))))) return null;
            for (const k of Object.keys(ff)) delete ff[k];
            ff.present = true;
          }
          const x = mk(S, A, ff, { n: g.n, u: g.u, g: g.G, gt: g.q && g.gt });
          if (!x) return null;
          if (x.quiet) {
            // Dec 24: "bioprosthesis, normal function": the function named after the prosthesis is the prosthesis's
            if (A.a === 'sysfn' && S && S.s === 'valve' && ff.normal)
              for (const y of out)
                if (y.lesion === 'prosthesis' && y.valve === S.valve && y.v === 'present') ((y.v = 'normal'), (y.b = Math.max(y.b, g.b)));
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
          if (x.ivc === 'pleth') {
            ivc.size = ivc.size && ivc.size !== 'dilated' ? 'clash' : 'dilated';
            ivc.collapse = ivc.collapse && ivc.collapse !== 'poor' ? 'clash' : 'poor';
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
          prev = {
            S: A.s || (St ? St.data : (prev && prev.S) || (LV_ONLY.test(A.a) ? { s: 'lv' } : null)), // "concentric hypertrophy with normal systolic function": the LV's
            V: V,
            A: A.a,
            prefix: V.length && V[0].a < firstA
          };
        }
      }
      {
        const Ss = (g.S.length ? g.S : many || []).map(t => t.data);
        if (prev && Ss.length > 1 && Ss.every(x => CHAMBER[x.s])) prev = Object.assign({}, prev, { Ss });
      }
      if (ahead) for (const x of out.slice(from)) x.ahead = true;
      if (exc.length) for (const x of out.slice(from)) x.exc = g.list[0].a > exc[0].a ? 1 : 0;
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
      // the abnormal half alone ("the IVC is dilated") stays unread, so that it is listed for the user
      if (!v && (!LEX.ASKED[32] || [ivc.size, ivc.collapse].some(x => x && x !== 'normal'))) return null;
      if (!v)
        quiet++; // wording 32: a normal size or a normal collapse alone says nothing to compare
      else out.push(Object.assign({ d: 'rap', v, a: 0, b: text.length }, ivc.n ? { n: ivc.n } : {}));
    }
    // Dec 24: the same finding once with a grade and once without: the grade is the statement ("severely reduced function with global
    // hypokinesis"); a prosthesis named and then described: its function is the statement
    for (let k = out.length - 1; k >= 0; k--) {
      const x = out[k],
        bare = { lv_fn: 'reduced', rv_fn: 'reduced', lv_size: 'dilated', rv_size: 'dilated', la_size: 'dilated', ra_size: 'dilated' }[x.d];
      if (
        (bare && x.v === bare && !x.n && out.some(y => y !== x && y.d === x.d && /^(mild|moderate|severe)$/.test(y.v))) ||
        (x.lesion === 'prosthesis' &&
          x.v === 'present' &&
          out.some(y => y !== x && y.lesion === 'prosthesis' && y.valve === x.valve && y.v !== 'present'))
      )
        out.splice(k, 1);
    }
    if ((long || /longitudinal|radial/i.test(text)) && new Set(out.filter(x => x.d === 'rv_fn').map(x => x.v)).size > 1) return null; // "longitudinal function reduced, radial function preserved"
    if (exc.length) {
      const before = out.filter(x => x.exc === 0),
        after = out.filter(x => x.exc === 1);
      if (
        loose ||
        quiet ||
        before.length !== 1 ||
        after.length !== 1 ||
        before[0].d !== 'rwma' ||
        before[0].v !== 'none' ||
        after[0].d !== 'rwma' ||
        after[0].v !== 'present'
      )
        return null;
      out.splice(out.indexOf(before[0]), 1);
      Object.assign(after[0], { a: 0, b: text.length });
      delete after[0].exc;
    }
    // "wall motion is normal and the apex is akinetic": the two parts disagree
    if (out.some(x => x.d === 'rwma' && x.v === 'none') && out.some(x => x.d === 'rwma' && x.v === 'present')) return null;
    // a structure taken from the end of the phrase must not contradict what is said of it there
    if (out.some(x => x.ahead)) {
      for (const x of out)
        if (
          x.ahead &&
          out.some(y => y !== x && y.d === x.d && y.valve === x.valve && y.lesion === x.lesion && y.level === x.level && y.v !== x.v)
        )
          return null;
      for (const x of out) delete x.ahead;
    }
    // a prosthetic valve's regurgitation or stenosis is graded differently from a native valve's: with a prosthesis named, only the prosthesis itself is read
    if (out.some(x => x.lesion === 'prosthesis') && out.some(x => x.noleak)) {
      // Dec 24: "no paravalvular leak" beside a prosthesis adds nothing; a leak that is there, or graded, still leaves the sentence unread
      for (let k = out.length - 1; k >= 0; k--) if (out[k].noleak) out.splice(k, 1);
      for (const x of out) ((x.a = 0), (x.b = text.length));
    }
    for (const x of out) delete x.noleak;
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
    if (clash(out, toks) || older(out, text)) return null;
    // Dec 26: "Devices: LVAD in situ", "Surgery: mitral valve repair 2015": what was put in is still there; a finding there may be an older one
    if (
      /^\W*(?:devices?|implants?|surger|procedures?|operations?)\w*\s*:/i.test(text) &&
      out.some(x => x.lesion !== 'prosthesis' && x.d !== 'other')
    )
      return null;
    if (MENDED.test(text) && out.some(x => x.d === 'valve' && x.lesion !== 'prosthesis')) return null;
    // "well seated AVR with normal gradients": the gradients would be passed over without a word, so it is left for the user
    if (out.some(x => x.lesion === 'prosthesis' && x.v === 'present') && /\bnormal\s+(?:\w+\s+){0,2}gradients?\b/i.test(text)) return null;
    return out.length ? out : quiet ? { none: true } : null;
  }

  function sectionS(title) {
    const t = title && tokens(title.replace(/[:.\s]+$/, ''));
    if (!t) return null;
    const S = t.filter(x => x.kind === 'S');
    return S.length === 1 && t.every(x => x.kind === 'S' || x.kind === 'F') ? Object.assign({}, S[0].data, { adj: false }) : null;
  }

  // ---------- whole lines (Dec 24, 2026) ----------
  // Rhythm, limits of the study, comparison, technique and lists of measurements follow set shapes, not structure + attribute + value.
  // A line is read here only when the grammar left it, and only when it matches from its first to its last word (lexicon.js, kinds L,
  // LT, LM): whole, or part by part between commas. → [{ statement fields, a, b }], { none: true } or null
  const WHOLE = LEX.ENTRIES.filter(e => e.kind === 'L').flatMap(e =>
    e.words.map(w => ({ re: new RegExp('^(?:' + w + ')$'), data: e.data }))
  );
  const HOW = new RegExp(`^(?:(?:${list('LT')})(?![a-z0-9])[ ,\\/&+()-]*)+$`);
  const DID = /\b(?:doppler|echo\w*|study|scan|exam\w*|images|imaging|tte|performed|obtained)\b/;
  const VALUES = new RegExp(
    `^(?:(?:${list('LM')}|${NAMED})(?![a-z])(?: *\\((?:${list('LM')}|${BYWHAT})\\))?(?: *(?:is|was|of|=|:|-|at|measures|measured(?: at)?|approximately|about|~))* *-?\\d+(?:\\.\\d+)?(?: *(?:-|–|to|\\/|x|×) *-?\\d+(?:\\.\\d+)?)*(?: *(?:${UNITS}))?(?![a-z0-9²^])[ ,;|&]*(?:and +)?)+$`
  );
  function line(core) {
    const s = core
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[’‘´`′]/g, "'")
      .replace(/["“”\u200b-\u200d\ufeff*]/g, '')
      .replace(/^(?:[-–—•·▪>]+ *)?(?:\(?(?:\d{1,2}|[a-h])[).:] +(?=[a-z]))?/, '')
      .replace(/([a-z\d])[-–](?=[a-z])/g, '$1 ')
      .replace(/[ .:]+$/, '')
      .trim();
    if (VALUES.test(s)) return { none: true };
    const one = t => {
      if (HOW.test(t) && DID.test(t)) return { quiet: true };
      const m = WHOLE.find(w => w.re.test(t));
      return m ? m.data : VALUES.test(t) ? { quiet: true } : null;
    };
    let got = [one(s)];
    if (!got[0]) got = s.split(/ *[,;] +(?:and )?/).map(one);
    if (got.some(x => !x)) return null;
    const out = [];
    for (const x of got) if (!x.quiet && !out.some(y => y.d === x.d && y.v === x.v)) out.push({ d: x.d, v: x.v, a: 0, b: core.length });
    if (out.filter(x => x.d === 'rhythm').length > 1) return null; // two rhythms in one line: not placed
    return out.length ? out : { none: true };
  }

  const EARLIER = /\b(?:previous|prior|last|old|earlier)\b|\breference\b|\bnormal (?:values?|ranges?)\b/i; // a heading for an earlier study ("Previous examination", "Prior echo")
  function read(text) {
    const statements = [],
      done = [],
      none = [],
      rest = [];
    let itS = null,
      label = { at: -1, S: null }, // the label that opens this line ("Mitral valve: ...")
      head = null, // a line that is only a structure's name ("Mitral Valve"), as a heading
      away = { section: null, on: false }; // another structure was named under this heading: the next sentence says itself what it is about
    let rvLast = false; // the sentence before spoke of the right ventricle only
    const pros = new Set(); // valves with a prosthesis or repair named so far: a lesion that takes its valve from a heading is not read as a native one
    let open = false; // the words before had no value, so what follows a row of dots is theirs
    const all = RT.sentences(text);
    for (const s of all) {
      const core = s.text.replace(/[.;:\s]+$/, '');
      if (s.indication || !RT.wordy(core)) continue; // same sentences counted as V1: not the indication, not bare numbers
      if (open && /\.\.[ \t]*$/.test(text.slice(0, s.start))) {
        rest.push(s); // Dec 26: "Mitral regurgitation ..... mild Mitral stenosis ..... none"
        continue;
      }
      open = !(tokens(core, true) || []).some(t => t.kind === 'V');
      if (EARLIER.test(s.section || '') || elsewhere(text, s, all)) {
        rest.push(Object.assign({}, s, { elsewhere: true })); // another study's, or the reason for this one: never read in part either
        continue;
      }
      const from = text.lastIndexOf('\n', s.start - 1) + 1,
        opens = !text
          .slice(from, s.start)
          .replace(/^[\s\-\u2022*]*(?:\d{1,2}[.)])?/, '')
          .trim();
      if (label.at !== from) {
        const m = /^[\s\-\u2022*]*(?:\d{1,2}[.)]\s*)?([A-Za-z][A-Za-z ()/-]{1,40}?)\s*:\s*\S/.exec(
          text.slice(from, (text + '\n').indexOf('\n', from))
        );
        label = { at: from, S: m && LEX.ASKED[22] ? sectionS(m[1]) : null };
      }
      if (head && head.section !== s.section) head = null;
      const alone =
        opens &&
        !/[.;:]\s*$/.test(s.text) &&
        s.end === (text + '\n').indexOf('\n', from) - /\s*$/.exec(text.slice(from, (text + '\n').indexOf('\n', from)))[0].length &&
        sectionS(core);
      if (alone) {
        head = LEX.ASKED[22] ? { S: alone, section: s.section } : null;
        itS = null;
        none.push(s.start);
        continue;
      }
      const T = tokens(core);
      if (T && T.length && T.every(t => /^[NUFQC]$/.test(t.kind)) && T.some(t => t.kind === 'N')) {
        none.push(s.start); // only numbers and units
        continue;
      }
      if (away.section !== s.section) away = { section: s.section, on: false };
      const ctx = !opens && label.S ? label.S : head ? head.S : away.on ? null : sectionS(s.section);
      const got = sentence(core, ctx, itS) || line(core);
      if (!got) {
        itS = head = null; // what an unread sentence was about is not known: the sentences after it don't take a structure from before it
        label.S = null;
        rest.push(s);
        continue;
      }
      if (!got.none && rvLast && got.some(x => x.d === 'lv_fn') && !/\blv|\bleft|\bef\b|ejection/i.test(core)) {
        itS = null;
        rest.push(s); // Dec 24: "RV mildly dilated. Global hypokinesis.": which ventricle is not said
        continue;
      }
      rvLast = !got.none && got.every(x => /^rv_/.test(x.d));
      if (!got.none) {
        const own = c => (c ? (c.s === 'valve' ? 'valve ' + c.valve : c.s) : ''),
          of = x => (x.d === 'valve' ? 'valve ' + x.valve : x.d === 'aorta' ? 'aorta' : (/^(lv|rv|la|ra)_/.exec(x.d) || [])[1]);
        if (label.S && got.some(x => of(x) && of(x) !== own(label.S))) label.S = null; // another structure was named: the label no longer speaks for the line
        if (head && got.some(x => of(x) && of(x) !== own(head.S))) head = null;
        const sec = sectionS(s.section);
        if (sec && got.some(of)) away.on = got.some(x => of(x) && of(x) !== own(sec));
        if (
          got.some(x => x.d === 'valve' && x.lesion !== 'prosthesis' && pros.has(x.valve)) &&
          !(Array.isArray(sentence(core, null, null)) && sentence(core, null, null).some(x => x.d === 'valve'))
        ) {
          itS = null;
          rest.push(s);
          continue;
        }
        for (const x of got) {
          if (x.lesion === 'prosthesis') pros.add(x.valve);
          else if (x.d === 'other' && ctx && ctx.s === 'valve' && /graft|prosthe|t[am]v[ri]|replace|repair|clip|ring/i.test(core))
            pros.add(ctx.valve);
        }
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
        const own = core.slice(x.a, x.b),
          lead = /^[\s(:\-\u2022*\u00b7\u25aa>"“”\u200b]*/.exec(own)[0].length,
          q = own.slice(lead).replace(/[\s(:,"“”\u200b]+$/, '');
        // where the quote stands: the same words may come earlier, in the reason for the study or in a sentence left unread
        const y = Object.assign({}, x, { q: q || core, at: s.start + (q ? x.a + lead : 0) });
        delete y.a;
        delete y.b;
        y.n === undefined && delete y.n;
        statements.push(y);
      }
      open = false;
      done.push(s.start);
    }
    return { reply: { statements }, done, none, rest };
  }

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

  // A suggestion for a sentence read() left unread: the "Match unread sentences" window offers it (calc/matching.js), and the page shows it
  // as "Read in part" (readLib() in src/stoplight.js).
  // → { statements, words: [[a, b]] (the known words it rests on), dropped: [[a, b]] (the words passed over) } or null
  // Dec 24, V4 only. V2 passes over each unknown word where it stands, so it reads "The LV may be mildly dilated" as mildly dilated and
  // "Normal LA size, huge RA" as two normal atria. Here the sentence is cut at its commas, brackets and joining words. A finding comes first
  // and the sentence goes on to describe more (Atul, Dec 12): the parts with an unknown word are passed over whole, and what is left must be
  // read by the strict reader, like any other sentence.
  // words that make a finding hedged, past, someone else's, under stress, taken back, or a limit: with one of them nothing is read in part
  const TURNS = new RegExp(
    '^(?:' +
      [
        'dubious|fat|foreshorten\\w*|off|oblique\\w*|poor\\w*|limited|suboptimal\\w*|difficult\\w*|technical\\w*|mostly|partly|guess\\w*|confirm\\w*|caveats?|reservations?|unproven|unsure|moot|draft|template|delete\\w*|paper|may|might|could|would|should|will|shall|must|if|when\\w*|unless|until|while|whilst|once|provided|assuming|perhaps|instead|only|but|although|though|however|despite|otherwise|actually|really|truly',
        'past|previous\\w*|prior|historical\\w*|before|after\\w*|during|since|ago|years?|months?|weeks?|days?|last|earlier|former\\w*|recent\\w*|now|later|then|again|still|yet|already|today|elsewhere|outside|external|another|other|new\\w*',
        'becom\\w*|became|develop\\w*|evolv\\w*|gone|recover\\w*|normali[sz]\\w*|revers\\w*|revert\\w*|regress\\w*|progress\\w*|improv\\w*|worsen\\w*|escalat\\w*|settl\\w*|abolish\\w*|eliminat\\w*|downgrad\\w*|upgrad\\w*|disappear\\w*|vanish\\w*|cured|correct\\w*|treated|closed|clipped|drained|aspirated|tapped|evacuated|lysed|dissolved|removed',
        'transient\\w*|intermittent\\w*|labile|fluctuat\\w*|variabl\\w*|var(?:y|ies)|different\\w*|differs?|between',
        'near\\w*|almost|approach\\w*|close|towards?|verging|bordering|least|most|above|below|under|beyond|exceed\\w*|upper|lower|high\\w*|low\\w*|intermediate|threshold|criteri\\w*|range|limits?|cut\\w*|target\\w*|defin\\w*|relative\\w*',
        'probab\\w*|(?:un)?likel\\w*|risk|chance|doubt\\w*|unclear|uncertain\\w*|quer\\w*|question\\w*|suggest\\w*|diagnos\\w*|expect\\w*|anticipat\\w*|event',
        'recommend\\w*|advi[sc]\\w*|refer\\w*|report(?:ed\\w*|s)?|consider\\w*|repeat\\w*|follow\\w*|monitor\\w*|plan\\w*|look\\w*|rule[ds]?|evaluat\\w*|assess\\w*|reassess\\w*|correlat\\w*|await\\w*|request\\w*|need\\w*|requir\\w*|pending',
        'over(?:estimat|call|stat|grad|diagnos|gain)\\w*|under(?:estimat|call|stat|grad|diagnos|gain)\\w*|pseudo\\w*|arti?e?fact\\w*|spurious\\w*|false\\w*|wrong\\w*|error\\w*|erroneous\\w*|mis\\w+|typo|retract\\w*|withdraw\\w*|cancel\\w*|ignor\\w*|disregard\\w*|disput\\w*|contest\\w*|contradict\\w*|disagree\\w*|refut\\w*|refus\\w*|exclu\\w*|preclu\\w*|invalid\\w*|unreliab\\w*|improbab\\w*|mimic\\w*|masquerad\\w*|artificial\\w*',
        'radial|longitudinal|circumferential|peak|stress|exercise|exertion\\w*|dobutamine|dose|recovery|rest|resting|baseline|inducible|provo[ck]\\w*|handgrip|valsalva|squat\\w*|standing|supine|amyl|nitrite|nitroglycerine?|inotrop\\w*|pac(?:ed|ing)|pre\\w*op\\w*|post\\w*op\\w*|intra\\w*op\\w*|an(?:a?e)sthe\\w*|sedat\\w*',
        'mother|father|sister|brother|sibling|family',
        'cmr|c?mri|cta?|ctpa|tee|toe|cath\\w*|angio\\w*|ventriculogra\\w*|mibi|spect|pet|scans?|letter'
      ].join('|') +
      ')$',
    'i'
  );
  // Dec 26 (Atul: "Fix the lost sentences first"): words that say more about a finding and never turn it, which V2.1 passes over too. Each is
  // passed over alone and the rest must be read by the strict reader. The page says "Read in part" and names them. [words, true when nothing
  // normal or absent may stand beside them]
  const KIN =
    '(?:non-? ?)?isch(?:a)?emic|hypertensive|restrictive|(?:tachycardia|alcohol|chemotherapy|stress)-? ?(?:induced|mediated|related)|alcoholic|takotsubo|peripartum|valvular|idiopathic';
  const METHOD =
    "eye|visual (?:estimate|estimation|assessment)|linear dimensions?|(?:lv )?contrast(?: imaging| echo)?|jet area|vena contracta|colou?r (?:flow|doppler)(?: imaging)?|(?:mean |peak )?gradients?|velocity|volume(?: index)?|planimetry|(?:2d|3d)(?: imaging| echo| measurements?)?|m-?mode|simpson'?s?(?: method| rule)?|biplane(?: simpson'?s?)?|tapse|s'|fac|eroa|lavi|rvol|regurgitant volume|pht|pressure half-?time|continuity(?: equation)?|ava|mva|(?:aortic |mitral )?valve area".replace(
      / /g,
      ' +'
    );
  const NOTNO = "(?<!\\b(?:no|not|non|nor|neither|never|without|absent|cannot|[a-z]+n['’]t)\\b[^,;]*)"; // no "no" before it in the same part
  const STRONG =
    'marked(?:ly)?|significant(?:ly)?|considerabl[ey]|hugely|clearly|very|quite|rather|somewhat|minimally|visibly|noticeabl[ey]|substantial(?:ly)?|profound(?:ly)?|extremely|obvious(?:ly)?|overt(?:ly)?|notabl[ey]|prominent(?:ly)?|frank(?:ly)?|distinct(?:ly)?|abnormally';
  const ASIDES = [
    [/\bstage +(?:[1-4]|i{1,3}|iv|one|two|three|four)(?= +(?:(?:lv|left +ventricular) +)?diastolic +dysfunction)/gi, true],
    [/(diastolic +dysfunction *)\bstage +(?:[1-4]|i{1,3}|iv|one|two|three|four)(?![a-z0-9])/gi, true],
    [
      /^(?:the +)?(?:mitral +inflow|trans-?mitral(?: +(?:in)?flow)?|doppler)(?: +doppler| +flow)?(?: +pattern)? +(?:is +)?(?:suggests|shows|indicates|demonstrates|consistent +with)(?= )/gi
    ],
    [/^(?:the +)?(?:mitral +inflow|trans-?mitral(?: +(?:in)?flow)?|doppler)(?: +doppler| +flow)?(?: +pattern) +is(?= +pseudo-?normal)/gi],
    [/\bwith +(?:(?:some|mild|slight) +)?regional +(?:variation|variability)$/gi, true],
    [/\bwith +(?:(?:near|near-?complete|complete|partial|systolic|end-systolic|mid-?) *)?cavity +obliteration$/gi, true],
    [new RegExp(`^(?:${KIN}) +cardiomyopathy(?: +with(?= )| *,)`, 'gi')],
    [/\b(?:from|caused +by|related +to|due +to) +(?:the +|an? +)?(?:rv|pacer|pacemaker|pacing|icd|device) +(?:leads?|wires?)$/gi, true],
    [/\b(?:on|in|from) +(?:the +)?limited +(?:views?|windows?|images?)$/gi, true],
    [/\b(?:laminated|sessile|pedunculated)(?= +(?:[a-z]+ +){0,4}thromb)/gi],
    [/((?:la|left +atrial) +)appendage(?= +thromb)/gi],
    [/(atrial +)level(?= +shunt)/gi],
    [/\bventricular(?: +level)?(?= +shunt)/gi],
    [/(epicardial +fat +)pad(?![a-z])/gi],
    // how or where it was seen, or for whom it is so
    [/\bthroughout$/gi],
    [/\bfrom +(?:the +)?base +to +(?:the +)?apex$/gi],
    [/\bsymmetric(?:al)?(?= +(?:(?:lv|left +ventricular) +)?(?:hypertrophy|lvh))/gi],
    [/(\bnormal[- ]+)sized(?![a-z])/gi],
    [
      /\bfor +(?:(?:the +|this +)?(?:patient'?s? +)?(?:age(?: +group)?|body +(?:habitus|size)|height|gender|sex)|(?:a|this) +(?:patient|person|man|woman) +of +(?:this|that) +(?:height|size|age|build))(?= *(?:$|,))/gi
    ],
    [new RegExp(`\\b(?:by|on|using|based +on) +(?:the +)?(?:${METHOD})(?:(?: *(?:,|and|,? +and) *)(?:${METHOD}))*(?= *(?:$|[,)]))`, 'gi')],
    [
      /\bbased +on +(?:the +)?(?:ivc|inferior +vena +cava)(?: +(?:size|diameter|calib(?:er|re)|collapse|collapsibility|dynamics|respiratory|variation|and))*(?= *(?:$|,))/gi
    ],
    [/(\b(?:are|were) +)both(?= )/gi],
    [/(\broot\b[^,;]*? +)at +(?:the +)?(?:level +of +the +)?sinus(?:es)?(?: +of +valsalva)?(?: +level)?(?= *(?:$|,))/gi],
    [
      /(\baorta\b[^,;]*? +)in +(?:its|the) +(?:proximal|mid|middle|distal|tubular)(?:[- ]+to[- ]+(?:mid|distal))? +(?:portion|segment|part|third)(?= *(?:$|,))/gi
    ],
    // a word of strength that is no grade: "markedly dilated" is dilated, with no grade. Never after a "no": "not markedly dilated" may be mild
    [
      new RegExp(
        `${NOTNO}\\b(?:${STRONG})(?= +(?:(?:la|ra|lv|rv|left|right|atrial|ventricular|biatrial|biventricular|pulmonary|concentric|global|diffuse|systolic|aortic|root|septal|wall) +){0,3}(?:severe(?:ly)?|dilat(?:ed|ion|ation)|hypertension|enlarge(?:d|ment)|elevat(?:ed|ion)|increased?|raised|reduc(?:ed|tion)|decreased|impair(?:ed|ment)|depressed|thickened|calcified|sclerotic|abnormal|hypertrophied|hypertrophy|lvh|hypokine(?:tic|sis|sia))(?![a-z]))`,
        'gi'
      )
    ],
    // how a sentence opens: "In addition, ...", "Imaging shows ...", "There appears to be ..."
    [
      /^(?:(?:please +)?note(?: +that)?|of +note|incidentally|interestingly|importantly|specifically|in +(?:summary|conclusion)|(?:by|on) +(?:echo|tte|doppler|colou?r +flow)|additionally|furthermore|moreover|in +addition|in +general|on +(?:today['’]s|this) +(?:study|exam|examination|scan|echo))(?: *[,:])?(?= +[a-z])/gi
    ],
    [
      /^(?:there +(?:appears?|seems?) +to +be|there +remains?|(?:the +)?(?:findings?|features|presence) +of|there +is +now|(?:she|he|we) +(?:has|have|found|see|note)|(?:the +)?(?:imaging|images|echo|results?|measurements?|(?:[cp]w|continuous +wave|pulsed +wave) +doppler|(?:parasternal|apical|subcostal) +views?) +(?:shows?|demonstrates?))(?= )/gi
    ],
    // the kind of a valve lesion that is graded in the same words
    [
      new RegExp(
        `${NOTNO}\\b(?:isolated|degenerative|ischa?emic|senile|asymptomatic|ha?emodynamically +significant|low-gradient)(?= +(?:(?:calcific|trace|trivial|mild|moderate|severe|mild(?:ly)?[- ]+to[- ]+moderate|moderate[- ]+to[- ]+severe) +)?(?:(?:aortic|mitral|tricuspid|pulmon(?:ic|ary)) +(?:regurgitation|stenosis|insufficiency)|as|mr|ar|ms|tr|ts|pr)(?![a-z]))`,
        'gi'
      )
    ],
    // for whom, by which document, on which study
    [
      /(?:, *)?\b(?:(?:on|in) +(?:today['’]s|this|the +(?:present|current)) +(?:exam|examination|study|scan|echo)|in +this +(?:patient|case)|in +(?:all|multiple) +views|for +(?:a +)?(?:man|woman|male|female|bsa|body +surface +area)|(?:by|per|according +to) +(?:the +)?(?:(?:current|ase|ase\/eacvi|bse|esc|published) +)*(?:guidelines?|criteria|recommendations)|per +ase|by +(?:echo|tte|(?:qualitative|quantitative) +assessment|linear +measurements?)|in +general|in +the +setting +of +(?:(?:systemic|chronic) +)?(?:hypertension|atrial +fibrillation|af))(?= *(?:$|,))/gi
    ],
    [/^(?:essentially|overall)(?= +normal)/gi],
    ...(LEX.ASKED[1] ? [] : [[/\bwell(?=[- ]+preserved)/gi]]), // "well preserved" is read in part, as in V2.1, while wording 1 waits for Atul
    [
      /\bwith +(?:an? +)?(?:peak|maximum|max|mean|jet) +(?:jet +)?(?:velocity|gradient) +(?:of +)?(?:above|over|greater +than|more +than|exceeding) +\d+(?:\.\d+)? *(?:m\/s(?:ec)?|mm ?hg)(?= *(?:$|,))/gi,
      true
    ]
  ];
  function aside(core, section) {
    const over = [];
    let rest = core,
      only = false;
    for (const [re, whole] of ASIDES)
      rest = rest.replace(re, (m, a, b) => {
        const keep = typeof a === 'string' ? a.length : 0,
          at = typeof a === 'string' ? b : a;
        for (const w of m.slice(keep).matchAll(/[^\s,]+/g)) over.push([at + keep + w.index, at + keep + w.index + w[0].length]);
        only = only || !!whole;
        return m.slice(0, keep) + ' '.repeat(m.length - keep);
      });
    if (!over.length) return null; // none of these words
    const got = sentence(rest, sectionS(section), null),
      toks = tokens(rest);
    if (!Array.isArray(got) || !got.length || !toks) return null;
    if (
      only &&
      (got.some(x => /^(?:normal|low_normal|none|not_assessed)$/.test(x.v)) || toks.some(t => t.kind === 'V' && t.data.v === 'neg'))
    )
      return null;
    const alone = sentence(rest, null, null);
    if (got.some(x => x.d === 'valve') && !(Array.isArray(alone) && alone.some(x => x.d === 'valve'))) return null;
    return {
      statements: got.map(x => {
        const y = Object.assign({}, x);
        delete y.a;
        delete y.b;
        if (y.n === undefined) delete y.n;
        return y;
      }),
      words: toks.filter(t => t.word && /^[SAVOG]$/.test(t.kind)).map(t => [t.a, t.b]),
      dropped: over.sort((x, y) => x[0] - y[0]),
      core
    };
  }
  const FINE = /^(?:normal|low_normal|hyperdynamic|none|not_assessed)$/; // a statement that something is normal or absent
  const about = x => (x.d === 'valve' ? 'valve ' + x.valve : x.d === 'aorta' ? 'aorta' : (/^(lv|rv|la|ra)_/.exec(x.d) || [])[1] || x.d);
  const named = t => (t.data.s === 'valve' ? 'valve ' + (t.data.valve || '') : t.data.s);
  function partly(text, section) {
    const core = String(text || '').replace(/[.;:\s]+$/, '');
    if (
      EARLIER.test(section || '') ||
      CHANGE.test(core) ||
      RANGE.test(core) ||
      TAKEN.test(core) ||
      TREATED.test(core) ||
      core.includes('?')
    )
      return null;
    const beside = aside(core, section);
    if (beside) return beside;
    const known = tokens(core);
    if (known && known.length) return null; // every word is known: it was left because of what it says
    const toks = tokens(core, true);
    if (!toks || !toks.length || guarded(core, toks)) return null;
    const none = { statements: [], words: [], dropped: toks.dropped, core };
    // the parts: from one comma, bracket or joining word to the next; the view it was seen in ("on subcostal views") is a part too
    const at = toks.filter(t => t.kind === 'C').map(t => t.a);
    for (const m of core.matchAll(/[()[\]]|\b(?:on|in|from) (?:the )?(?:[a-z-]+ ){1,3}(?:views?|windows?)\b/gi)) at.push(m.index);
    const parts = [0, ...at.sort((x, y) => x - y)].map((a, k, all) => {
      const b = k + 1 < all.length ? all[k + 1] : core.length;
      return { a, b, toks: toks.filter(t => t.a >= a && t.a < b && t.kind !== 'C') };
    });
    parts.forEach(p => {
      p.unknown = toks.dropped.some(([a]) => a >= p.a && a < p.b);
      p.says = p.toks.some(t => /^[AVO]$/.test(t.kind));
      p.names = p.toks.filter(t => t.kind === 'S').map(named);
    });
    const first = parts.findIndex(p => p.unknown);
    if (first < 0 || !parts.slice(0, first).some(p => p.says)) return none; // no finding came first
    const over = [];
    let rest = core;
    for (let k = first; k < parts.length; k++) {
      const p = parts[k];
      if (!p.unknown) {
        // after a part about another structure, the next one must name its own: "LV severely impaired with a ... RV, mildly dilated"
        const t = p.toks.find(x => /^[SAVO]$/.test(x.kind));
        if (parts.slice(first, k).some(q => q.unknown && q.names.length) && t && t.kind !== 'S' && !t.data.s) return none;
        continue;
      }
      // a grade or a finding in the part to be passed over: a second finding, or the first one again ("..., severe in the ... view")
      if (p.toks.some(t => t.kind === 'V' || (t.kind === 'A' && !t.data.s && !p.names.length))) return none;
      for (const m of core.slice(p.a, p.b).matchAll(/[^\s,;()[\]]+/g)) {
        if (TURNS.test(m[0].replace(/[^a-z-]/gi, ''))) return null;
        over.push([p.a + m.index, p.a + m.index + m[0].length]);
      }
      rest = rest.slice(0, p.a) + ' '.repeat(p.b - p.a) + rest.slice(p.b);
    }
    const left = tokens(rest),
      got = left && left.length ? sentence(rest, sectionS(section), null) : null;
    if (!Array.isArray(got) || !got.length) return none;
    const asides = parts.filter(p => p.unknown),
      fine = left.some(t => t.kind === 'V' && /^(?:neg|normal)$/.test(t.data.v)) || got.some(x => FINE.test(x.v));
    // "No effusion, thin rim", "normal LV function with a lazy apex": more words about something normal or absent may be an exception to it
    if (fine && asides.some(p => !p.names.length || got.some(x => p.names.includes(about(x))))) return none;
    const alone = sentence(rest, null, null); // a lesion that takes its valve from the heading may belong to a prosthesis named before
    if (got.some(x => x.d === 'valve') && !(Array.isArray(alone) && alone.some(x => x.d === 'valve'))) return none;
    if (got.some(x => x.d === 'lv_fn') && !/\blv|\bleft|\bef\b|ejection/i.test(rest)) return none; // which ventricle is not said
    if (older(got, core)) return none;
    const statements = got.map(x => {
      const y = Object.assign({}, x);
      delete y.a;
      delete y.b;
      if (y.n === undefined) delete y.n;
      return y;
    });
    const words = left.filter(t => t.word && /^[SAVOG]$/.test(t.kind)).map(t => [t.a, t.b]);
    return { statements, words, dropped: over, core };
  }

  // calc/matching.js asks again with the numbers taken out when nothing was read. Dec 26: "Severely reduced LV function, <unknown words> (2019)" was
  // then read, without its year. With a year only what has no year of its own is read that way: a prosthesis, a device
  const NUMS = /\d+(?:[.,]\d+)?\s*(?:mm ?hg|ml\/m2|ml\/m²|m\/m²|g\/m2|g\/m²|cm2|cm²|cm\/s|m\/s|mm|cm|ml|%)?/gi;
  function suggest(text, section) {
    const g = partly(text, section);
    if (!g || g.statements.length || !dated(g.core)) return g;
    const h = partly(
      String(text).replace(NUMS, m => ' '.repeat(m.length)),
      section
    );
    return h && h.statements.length && h.statements.every(x => TIMELESS.test(x.lesion || x.d)) ? h : null;
  }

  const api = { read, sentence, tokens, guarded, suggest, text: RT, VERSION: '4.1.0' };
  if (node) module.exports = api;
  else root.EchoReader2 = api; // the page's other scripts ask for the built-in reader by this name, whichever version is loaded
})(typeof window !== 'undefined' ? window : this);
