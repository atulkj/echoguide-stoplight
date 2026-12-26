/* Echo Stoplight (every Stoplight page since Dec 8, 2026; first on the physician page): the reader chooses the grade of a statement (Atul, Dec 8, 2026).
   "Change grade" in Change statement: the physician picks a grade for a finding, whatever the measurements say, and fixed code
   writes the wording for it. Nothing here grades anything and nothing is written by the AI: the grade is the reader's own choice.
   options(row, M)          → { title, list: [{ v, label, match }], cur } : the grades that can be chosen for this row's finding,
                              in report words. They are the report-text vocabulary (calc/reporttext.js DOMAINS), limited to the
                              categories the reference tables print: normal / mild / moderate / severe for chamber size and systolic
                              function (ASE chamber quantification), Grade I–III for diastolic function (ASE 2025 chart), none to
                              severe for valve lesions (the in-between grades for regurgitation only), plus the word without a grade
                              ("Dilated", "Reduced"). The aorta's borderline / mild / moderate / severe bands are EchoGuide's own
                              ("borderline dilated" read by the built-in reader since Dec 12, 2026).
                              match marks the grade(s) that agree with the measurements; cur is what the text says now.
   regrade(row, text, v)    → { edits, sentences, how } or null: the wording for the chosen grade. A finding the text doesn't
                              mention gets the standard sentence added at the end of its section ('add'; Atul, Dec 12). In order: the author's own clause
                              with only the grade word changed ('swap'), a standard sentence in place of the quoted words ('standard'),
                              or the sentence rebuilt from standard sentences when it carries another finding too ('rebuild').
                              A wording is offered only if the built-in reader reads every sentence touched, reads the chosen grade
                              for this finding, and every other finding in those sentences reads as it did before.
   Works in the browser (window.EchoGradeChoice) and Node (module.exports). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const RT = node ? require('./reporttext.js') : root.EchoReportText;
  const SL = node ? require('./stoplight.js') : root.EchoStoplight;
  const PH = node ? require('./reader2/reader.js') : root.EchoReader2;
  const CO = node ? require('./corrections.js') : root.EchoCorrections;

  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const CH = {
    lv: ['left ventricle', 'left ventricular'],
    rv: ['right ventricle', 'right ventricular'],
    la: ['left atrium', 'left atrial'],
    ra: ['right atrium', 'right atrial']
  };
  const ADV = { mild: 'mildly', moderate: 'moderately', severe: 'severely' };
  const ADJ = {
    mild: 'mild',
    mild_moderate: 'mild to moderate',
    moderate: 'moderate',
    moderate_severe: 'moderate to severe',
    severe: 'severe'
  };
  const ORD = { normal: 0, none: 0, borderline: 0.5, mild: 1, mild_moderate: 1.5, moderate: 2, moderate_severe: 2.5, severe: 3 };
  const DD = { grade1: 'I', grade2: 'II', grade3: 'III' };

  const SIZE = [
    ['normal', 'Normal'],
    ['borderline', 'Borderline dilated'],
    ['mild', 'Mildly dilated'],
    ['moderate', 'Moderately dilated'],
    ['severe', 'Severely dilated'],
    ['dilated', 'Dilated (no grade)']
  ];
  const FN = [
    ['normal', 'Normal'],
    ['mild', 'Mildly reduced'],
    ['moderate', 'Moderately reduced'],
    ['severe', 'Severely reduced'],
    ['reduced', 'Reduced (no grade)']
  ];
  const REGURG = [
    ['none', 'None'],
    ['trace', 'Trace'],
    ['mild', 'Mild'],
    ['mild_moderate', 'Mild to moderate'],
    ['moderate', 'Moderate'],
    ['moderate_severe', 'Moderate to severe'],
    ['severe', 'Severe']
  ];
  const STEN = [
    ['none', 'None'],
    ['mild', 'Mild'],
    ['moderate', 'Moderate'],
    ['severe', 'Severe']
  ];
  const LISTS = {
    lv_size: ['Left ventricular size', SIZE],
    rv_size: ['Right ventricular size', SIZE],
    la_size: ['Left atrial size', SIZE],
    ra_size: ['Right atrial size', SIZE],
    lv_fn: ['Left ventricular systolic function', FN],
    rv_fn: ['Right ventricular systolic function', FN],
    lv_dd: [
      'Diastolic function',
      [
        ['normal', 'Normal'],
        ['grade1', 'Grade I'],
        ['grade2', 'Grade II'],
        ['grade3', 'Grade III'],
        ['abnormal', 'Dysfunction (no grade)'],
        ['indeterminate', 'Indeterminate']
      ]
    ],
    lv_wall: [
      'Left ventricular wall thickness',
      [
        ['normal', 'Normal'],
        ['remodelling', 'Concentric remodeling'],
        ['lvh_mild', 'Mild concentric hypertrophy'],
        ['lvh_moderate', 'Moderate concentric hypertrophy'],
        ['lvh_severe', 'Severe concentric hypertrophy'],
        ['lvh', 'Concentric hypertrophy (no grade)'],
        ['eccentric_lvh', 'Eccentric hypertrophy']
      ]
    ]
  };
  const AORTA = [
    ['normal', 'Normal'],
    ['borderline', 'Borderline dilated'],
    ['mild', 'Mildly dilated'],
    ['moderate', 'Moderately dilated'],
    ['severe', 'Severely dilated'],
    ['dilated', 'Dilated (no grade)']
  ];
  const ANOUN = { root: 'aortic root', ascending: 'ascending aorta' };

  // the statement a key and a value stand for (as the reader would record it)
  function st(k, v) {
    const m = /^valve:(\w+):(\w+)$/.exec(k);
    if (m) return { d: 'valve', valve: m[1], lesion: m[2], v };
    if (k.startsWith('aorta:')) return { d: 'aorta', level: k.slice(6), v };
    return { d: k, v };
  }
  function list(k) {
    if (LISTS[k]) return LISTS[k];
    const m = /^valve:(\w+):(regurgitation|stenosis)$/.exec(k);
    if (m) return [`${cap(m[1])} ${m[2]}`, m[2] === 'stenosis' ? STEN : REGURG];
    if (k.startsWith('aorta:') && ANOUN[k.slice(6)]) return [cap(ANOUN[k.slice(6)]) + ' size', AORTA];
    return null;
  }
  const words = x => (x.said || []).filter(s => s.v !== 'number');
  function options(row, M) {
    const L = row && row.key && !row.self ? list(row.key) : null,
      said = L ? words(row) : [];
    // a finding the text doesn't mention (Add statement) has grades to choose from too (Atul, Dec 12): nothing is in the text now
    if (!L || (!said.length && !row.missing)) return null;
    const cur = said.length && said.every(s => SL.stated(s) === SL.stated(said[0])) ? SL.stated(said[0]) : null; // a chamber's range is none of its grades
    // Atul (Dec 13): regurgitation is described, never graded, so no grade in the list is marked as matching the measurements
    const noMark = /^valve:\w+:regurgitation$/.test(row.key);
    return {
      title: L[0],
      own: row.key.startsWith('aorta:'), // the aorta's bands are EchoGuide's own convention
      cur,
      list: L[1].map(([v, label]) => {
        let match = false;
        try {
          match = !noMark && !!M && SL.compareOne(st(row.key, v), M).c === 'green';
        } catch (e) {
          match = false;
        }
        return { v, label, match };
      })
    };
  }

  // the standard sentence for a finding at a grade; each is checked against the built-in reader before it is offered.
  // lo: the milder end of a range, for a finding that stays as the text had it ("Mildly to moderately dilated right ventricle.")
  function sentence(k, v, lo) {
    if (lo) {
      const s = sentence(k, v),
        a = s && s.split(' ')[0].toLowerCase(),
        b = lo.replace(/^lvh_/, '') + (/ly$/.test(a || '') ? 'ly' : '');
      return s && `${cap(b)} to ${a}${s.slice(a.length)}`;
    }
    const sz = /^(lv|rv|la|ra)_size$/.exec(k);
    if (sz) {
      const [noun, adj] = CH[sz[1]];
      return v === 'normal'
        ? `Normal ${adj} size.`
        : v === 'borderline'
          ? `Borderline dilated ${noun}.`
          : ADV[v]
            ? `${cap(ADV[v])} dilated ${noun}.`
            : v === 'dilated'
              ? `Dilated ${noun}.`
              : null;
    }
    if (k === 'lv_fn' || k === 'rv_fn') {
      const adj = CH[k.slice(0, 2)][1];
      return v === 'normal'
        ? `Normal ${adj} systolic function.`
        : ADV[v]
          ? `${cap(ADV[v])} reduced ${adj} systolic function.`
          : v === 'reduced'
            ? `Reduced ${adj} systolic function.`
            : null;
    }
    if (k === 'lv_dd')
      return v === 'normal'
        ? 'Normal diastolic function.'
        : DD[v]
          ? `Grade ${DD[v]} diastolic dysfunction.`
          : v === 'abnormal'
            ? 'Diastolic dysfunction.'
            : v === 'indeterminate'
              ? 'Indeterminate diastolic function.'
              : null;
    if (k === 'lv_wall') {
      const g = /^lvh_(mild|moderate|severe)$/.exec(v);
      return v === 'normal'
        ? 'Normal left ventricular wall thickness.'
        : v === 'remodelling'
          ? 'Concentric left ventricular remodeling.'
          : g
            ? `${cap(g[1])} concentric left ventricular hypertrophy.`
            : v === 'lvh'
              ? 'Concentric left ventricular hypertrophy.'
              : v === 'eccentric_lvh'
                ? 'Eccentric left ventricular hypertrophy.'
                : null;
    }
    if (k.startsWith('aorta:')) {
      const noun = ANOUN[k.slice(6)];
      if (!noun) return null;
      return v === 'normal'
        ? `Normal ${noun} size.`
        : v === 'borderline'
          ? `Borderline dilated ${noun}.`
          : ADV[v]
            ? `${cap(ADV[v])} dilated ${noun}.`
            : v === 'dilated'
              ? `Dilated ${noun}.`
              : null;
    }
    const m = /^valve:(\w+):(regurgitation|stenosis)$/.exec(k);
    if (m)
      return v === 'none'
        ? `No ${m[1]} ${m[2]}.`
        : v === 'trace'
          ? `Trace ${m[1]} ${m[2]}.`
          : ADJ[v]
            ? `${cap(ADJ[v])} ${m[1]} ${m[2]}.`
            : null;
    return null;
  }

  const sig = s => SL.key(s) + '=' + SL.stated(s) + (s.n ? ':' + s.n.join('-') : '');
  const inside = (s, sents) => sents.some(t => s.start >= t.start && s.start < t.end);
  // kept only if the reader reads every sentence touched, gives this finding the chosen grade, and reads the rest as before
  function verify(text, edits, k, v) {
    const r = CO.apply(text, edits),
      lib = PH.read(r.text),
      sts = RT.validate(lib.reply, r.text).statements,
      sents = RT.sentences(r.text);
    const touched = r.ranges.flatMap(([a, b]) => sents.filter(s => s.start < Math.max(b, a + 1) && s.end > a));
    if (!touched.length || !touched.every(s => lib.done.includes(s.start))) return null;
    const mine = sts.filter(s => SL.key(s) === k && s.v !== 'number' && inside(s, touched));
    if (!mine.length || !mine.every(s => SL.stated(s) === v)) return null;
    // every other finding in the touched sentences: the same before and after
    const before = RT.sentences(text).filter(s => edits.some(e => s.start < Math.max(e.end, e.start + 1) && s.end > e.start)),
      old = RT.validate(PH.read(text).reply, text).statements;
    const rest = (list, where) =>
      list
        .filter(s => inside(s, where) && !(SL.key(s) === k && s.v !== 'number'))
        .map(sig)
        .sort()
        .join('|');
    if (rest(old, before) !== rest(sts, touched)) return null;
    return { text: r.text, sentences: touched.map(s => s.text) };
  }

  function regrade(row, text, v) {
    const k = row.key,
      said = words(row),
      t = sentence(k, v);
    if (!list(k)) return null;
    const tryIt = (edits, how) => {
      if (!edits || !edits.length) return null;
      const ok = verify(text, edits, k, v);
      return ok ? { edits, how, sentences: ok.sentences } : null;
    };
    // not in the text (Add statement): the standard sentence at the end of the matching section, where Add statement puts it
    if (!said.length) {
      if (!row.missing || !t) return null;
      const pl = CO.place(text, k);
      if (!pl) return null;
      const got = tryIt([{ start: pl.at, end: pl.at, text: pl.lead + t }], 'add');
      return got && Object.assign(got, { section: pl.section });
    }
    const sents = RT.sentences(text);
    // 1) the author's own words with only the grade word changed
    const o = ORD[v] || (DD[v] ? Number(v.slice(5)) : 0);
    if (o >= 1 && CO.swap) {
      const fake = { ord: o, word: DD[v] ? 'grade ' + o : ADJ[v] || v };
      const sw = said.map(s => {
        const n = CO.swap(text.slice(s.start, s.end), s, k, fake);
        return n ? { start: s.start, end: s.end, text: n } : null;
      });
      const got = sw.every(Boolean) && tryIt(sw, 'swap');
      if (got) return got;
    }
    if (!t) return null;
    // 2) per quote (e.g. findings and conclusion): the standard sentence in place of the quoted words, or, when its sentence
    //    carries another finding too ("Normal left ventricular size and systolic function"), that sentence rebuilt from standard
    //    sentences: this finding at the chosen grade and the others as the text had them
    const old = RT.validate(PH.read(text).reply, text).statements;
    const edits = [];
    let how = 'standard';
    for (const s of said) {
      const sen = sents.find(x => s.start >= x.start && s.start < x.end);
      if (!sen) return null;
      if (edits.some(e => e.start >= sen.start && e.start < sen.end && e.end >= sen.end)) continue; // its sentence is already rebuilt
      const first = !/[a-z]/i.test(text.slice(sen.start, s.start)),
        whole = s.end >= sen.end - 1;
      let w = whole ? t : t.replace(/\.$/, '');
      if (!first) w = w.charAt(0).toLowerCase() + w.slice(1);
      const inPlace = { start: s.start, end: whole ? sen.end : s.end, text: w };
      if (verify(text, [inPlace], k, v)) {
        edits.push(inPlace);
        continue;
      }
      const parts = [];
      for (const x of old.filter(y => y.start >= sen.start && y.start < sen.end).sort((p, q) => p.start - q.start)) {
        const xk = SL.key(x),
          w2 = xk === k && x.v !== 'number' ? t : sentence(xk, x.v, x.lo);
        if (!w2) return null;
        if (!parts.includes(w2)) parts.push(w2);
      }
      if (!parts.length) return null;
      edits.push({ start: sen.start, end: sen.end, text: parts.join(' ') });
      how = 'rebuild';
    }
    return tryIt(edits, how);
  }

  const api = { options, regrade, sentence, list };
  if (node) module.exports = api;
  else root.EchoGradeChoice = api;
})(typeof window !== 'undefined' ? window : this);
