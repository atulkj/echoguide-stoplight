/* Echo Stoplight: matching the sentences the built-in reader couldn't read (Atul, Dec 2, 2026; mockup approved in the thread
   "Let users match unread sentences"). Fixed code only, never the AI, nothing stored or sent.
   For each unread sentence the page offers:
   - a suggestion: the built-in reader (V2, calc/reader2/) reads the sentence again passing over the words it doesn't know
     (EchoReader2.suggest). It is offered only when it rests on words written in the sentence, no guard word (possible,
     cannot exclude…) is there, and no word passed over could turn the meaning (without, absent, prior, history…). It never adds a
     grade that isn't written ("Increased RV size" → RV size · dilated, no grade written).
   - a list to pick from: what the sentence describes, then what it says, in the shared vocabulary (calc/reporttext.js DOMAINS).
   - Not a finding, or Skip (this report only).
   A match is the same kind of statement a reader makes, quoting the whole sentence, so the existing comparison (calc/stoplight.js)
   grades the measurements and colours it. Matches last for the report being checked only (Atul, Dec 2: no remembering).
   Tests: calc/matching.test.js. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const RT = node ? require('./reporttext.js') : root.EchoReportText;
  const R2 = node ? require('./reader2/reader.js') : root.EchoReader2;

  // words that can turn a sentence's meaning: if the suggestion passed over one of them, nothing is suggested
  // Dec 7 (Gemini review; Atul: "Do 1 and 2"): "not", "non", "no longer", "probably" and similar were missing, so "The left ventricle is not
  // severely dilated" was offered as severely dilated; a negation or hedge the reader passed over now always stops the suggestion
  const TURN =
    /^(?:no|not|non|none|never|n't|isn't|wasn't|aren't|weren't|doesn't|don't|didn't|longer|denies|denied|probably|probable|possibly|possible|likely|maybe|perhaps|presumably|questionable|equivocal|borderline|suspected|suspicious|suspicion|apparent|apparently|without|absent|absence|negative|lack(?:s|ing)?|free|resolved|resolution|prior|previous|previously|history|historical|old|known|post|s\/p|status|repaired|repair|replaced|excluded?|unlikely|cannot|can't|unable|neither|nor|except|apart|rather|versus|vs|than|less|more|greater|improved|worsened|unchanged|change[ds]?|compared)$/i;

  const SIZE = [
    ['normal', 'Normal'],
    ['dilated', 'Dilated (no grade written)'],
    ['mild', 'Mildly dilated'],
    ['moderate', 'Moderately dilated'],
    ['severe', 'Severely dilated']
  ];
  const FN = [
    ['normal', 'Normal'],
    ['reduced', 'Reduced (no grade written)'],
    ['mild', 'Mildly reduced'],
    ['moderate', 'Moderately reduced'],
    ['severe', 'Severely reduced']
  ];
  const REGS = [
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
  const valveGroups = (valve, opts) => [
    [
      'Structure',
      [
        ['normal', 'Structurally normal'],
        ['abnormal', 'Abnormal (thickened, bicuspid, prolapse…)']
      ].map(([v, l]) => ({ l, st: { d: 'valve', valve, lesion: 'structure', v } }))
    ],
    ...(opts.scl ? [['Sclerosis', [{ l: 'Sclerosis', st: { d: 'valve', valve, lesion: 'sclerosis', v: 'present' } }]]] : []),
    ['Regurgitation', REGS.map(([v, l]) => ({ l, st: { d: 'valve', valve, lesion: 'regurgitation', v } }))],
    ['Stenosis', STEN.map(([v, l]) => ({ l, st: { d: 'valve', valve, lesion: 'stenosis', v } }))],
    ...(opts.pro
      ? [
          [
            'Prosthesis',
            [
              ['normal', 'Normally functioning'],
              ['abnormal', 'Abnormal function'],
              ['present', 'Present (function not stated)']
            ].map(([v, l]) => ({ l, st: { d: 'valve', valve, lesion: 'prosthesis', v } }))
          ]
        ]
      : [])
  ];
  const flat = (d, list, x) => [['', list.map(([v, l]) => ({ l, st: Object.assign({ d, v }, x || {}) }))]];
  // what a sentence can describe → groups of [heading, [{ l: label, st: statement fields }]]
  const CHOICES = [
    ['LV size', flat('lv_size', SIZE.concat([['small', 'Small']]))],
    [
      'LV wall thickness',
      flat('lv_wall', [
        ['normal', 'Normal'],
        ['remodelling', 'Concentric remodelling'],
        ['lvh', 'Hypertrophy (no grade written)'],
        ['lvh_mild', 'Mild hypertrophy'],
        ['lvh_moderate', 'Moderate hypertrophy'],
        ['lvh_severe', 'Severe hypertrophy'],
        ['eccentric_lvh', 'Eccentric hypertrophy']
      ])
    ],
    [
      'LV systolic function',
      flat(
        'lv_fn',
        [
          ['hyperdynamic', 'Hyperdynamic'],
          ['normal', 'Normal'],
          ['low_normal', 'Low normal']
        ].concat(FN.slice(1))
      )
    ],
    [
      'Regional wall motion',
      flat('rwma', [
        ['none', 'No wall motion abnormality'],
        ['present', 'Wall motion abnormality'],
        ['not_assessed', 'Not assessed']
      ])
    ],
    [
      'Diastolic function',
      flat('lv_dd', [
        ['normal', 'Normal'],
        ['abnormal', 'Dysfunction (no grade written)'],
        ['grade1', 'Grade I'],
        ['grade2', 'Grade II'],
        ['grade3', 'Grade III'],
        ['indeterminate', 'Indeterminate']
      ])
    ],
    [
      'LV filling pressure',
      flat('lap', [
        ['normal', 'Normal'],
        ['elevated', 'Elevated'],
        ['indeterminate', 'Indeterminate']
      ])
    ],
    ['RV size', flat('rv_size', SIZE)],
    ['RV systolic function', flat('rv_fn', [['hyperdynamic', 'Hyperdynamic']].concat(FN))],
    ['LA size', flat('la_size', SIZE)],
    ['RA size', flat('ra_size', SIZE)],
    ['Aortic valve', valveGroups('aortic', { scl: true, pro: true })],
    ['Mitral valve', valveGroups('mitral', { scl: true, pro: true })],
    ['Tricuspid valve', valveGroups('tricuspid', { pro: true })],
    ['Pulmonic valve', valveGroups('pulmonic', {})],
    [
      'Aortic root',
      flat(
        'aorta',
        [
          ['normal', 'Normal'],
          ['borderline', 'Borderline dilated']
        ].concat(SIZE.slice(1)),
        { level: 'root' }
      )
    ],
    [
      'Ascending aorta',
      flat(
        'aorta',
        [
          ['normal', 'Normal'],
          ['borderline', 'Borderline dilated']
        ].concat(SIZE.slice(1)),
        { level: 'ascending' }
      )
    ],
    [
      'RVSP',
      flat('rvsp', [
        ['normal', 'Normal'],
        ['elevated', 'Elevated (no grade written)'],
        ['mild', 'Mildly elevated'],
        ['moderate', 'Moderately elevated'],
        ['severe', 'Severely elevated'],
        ['not_assessed', 'Not assessed']
      ])
    ],
    [
      'RA pressure',
      flat('rap', [
        ['normal', 'Normal'],
        ['intermediate', 'Intermediate'],
        ['elevated', 'Elevated']
      ])
    ],
    [
      'Pericardial effusion',
      flat('peri_eff', [
        ['none', 'None'],
        ['trivial', 'Trivial'],
        ['small', 'Small'],
        ['moderate', 'Moderate'],
        ['large', 'Large']
      ])
    ],
    ['Finding with no measurement', flat('other', [['stated', 'As written in the sentence']])],
    ['Study limitation', flat('limitation', [['stated', 'As written in the sentence']])],
    ['Comparison with a prior study', flat('comparison', [['stated', 'As written in the sentence']])]
  ];

  // a statement in words, for the page: "LA size · Severely dilated", "Aortic valve · Regurgitation: Mild"
  const same = (a, b) => ['d', 'v', 'valve', 'lesion', 'level'].every(k => (a[k] || '') === (b[k] || ''));
  function label(st) {
    for (const [name, groups] of CHOICES)
      for (const [head, list] of groups)
        for (const o of list)
          if (same(o.st, st)) {
            // a range for a chamber, its function, a wall, the aorta or the RVSP: "Mildly to moderately dilated"
            const lo = st.lo && list.find(x => same(x.st, Object.assign({}, st, { v: st.lo }))),
              l = lo ? `${lo.l.split(' ')[0]} to ${o.l.charAt(0).toLowerCase() + o.l.slice(1)}` : o.l;
            const n =
              st.n && st.n.length
                ? ` · ${st.n.join('–')}${st.d === 'aorta' ? ' mm' : st.d === 'lv_fn' ? '%' : st.d === 'rvsp' || st.d === 'rap' ? ' mmHg' : ''}`
                : '';
            return `${name} · ${head && head !== 'Structure' && head !== 'Sclerosis' ? head + ': ' : ''}${l}${n}`;
          }
    if (st.d === 'lv_fn' && st.v === 'number') return `LVEF · ${(st.n || []).join('–')}%${st.gt ? ' (greater than)' : ''}`;
    if (st.d === 'rvsp' && st.v === 'number') return `RVSP · ${(st.n || []).join('–')} mmHg`;
    const D = RT.DOMAINS[st.d];
    return `${D ? D.label : st.d}${st.valve ? ' (' + st.valve + ' ' + (st.lesion || '') + ')' : ''}${st.level ? ' (' + st.level + ')' : ''} · ${st.v}`;
  }

  // → { statements, words: [[a, b]] in the sentence, why } ; statements empty when nothing can be suggested
  // numbers and their units are blanked for a second try ("Moderately dilated left atrium measuring 45 mL/m2"): the measurements
  // carry the numbers; blanking keeps every position in the sentence the same
  const NUMS = /\d+(?:[.,]\d+)?\s*(?:mm ?hg|ml\/m2|ml\/m²|m\/m²|g\/m2|g\/m²|cm2|cm²|cm\/s|m\/s|mm|cm|ml|%)?/gi;
  function suggest(sentence, section) {
    let g = R2 && R2.suggest ? R2.suggest(sentence, section) : null;
    if (g && !g.statements.length && NUMS.test(g.core)) {
      NUMS.lastIndex = 0;
      const h = R2.suggest(
        String(sentence).replace(NUMS, m => ' '.repeat(m.length)),
        section
      );
      if (h && h.statements.length) g = h;
    }
    NUMS.lastIndex = 0;
    if (!g) return { statements: [], words: [], why: 'guard' };
    const turned = (g.dropped || []).some(([a, b]) =>
      TURN.test(
        g.core
          .slice(a, b)
          .toLowerCase()
          .replace(/[^a-z'\/]/g, '')
      )
    );
    const ok = g.statements.filter(x => RT.DOMAINS[x.d] && RT.DOMAINS[x.d].v.includes(x.v));
    if (turned || !ok.length || !g.words.length) return { statements: [], words: g.words, why: turned ? 'turn' : 'none' };
    return { statements: ok, words: g.words, why: '' };
  }

  // statements for the page from a confirmed match: each quotes the whole sentence (so it covers it) and goes through validate()
  function build(sentence, list, text) {
    const q = String(sentence || '').replace(/[.;:\s]+$/, '');
    const v = RT.validate({ statements: list.map(x => Object.assign({}, x, { q })) }, text);
    v.statements.forEach(x => {
      x.by = 'user';
    });
    return v;
  }

  const api = { CHOICES, label, suggest, build, TURN };
  if (node) module.exports = api;
  else root.EchoMatch = api;
})(typeof window !== 'undefined' ? window : this);
