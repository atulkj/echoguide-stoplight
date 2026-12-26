/* Which valves does the report text say were replaced or repaired? (Atul, Dec 25, 2026; EchoGuide's own rule: "make sure TAVR,
   valve replacement, repair and clips are not graded by native … for now we just dont read prosthetic".) A valve found here is set
   aside: it gets no grade from any table (calc/valves.js), and a treated mitral valve switches the diastolic chart off (ASE 2025).
   Fixed patterns, no AI, nothing leaves the browser. It reads the text on its own, so it works the same beside every built-in reader,
   also in a sentence that the reader leaves unread ("Status post TAVR.").

   Where the words come from (never from a patient report):
     Atul's own words of Dec 25: TAVR, TAVI, valve replacement, valve-in-valve, bioprosthetic, mechanical, prosthetic, valve repair,
     ring, clip, edge-to-edge repair, status post; and "evaluated for TAVR" does not count
     AJ-TERMS and AJ-FINDINGCODES (calc/reader2/PROVENANCE.md): TEER, MitraClip, homograft, annuloplasty ring, porcine, bovine, tissue
     calc/inputs.py: AVR, SAVR, annuloplasty
     the published guidelines listed in calc/reader4/PROVENANCE.md: TMVR, TTVR, TPVR, transcatheter heart valve, valve-in-ring, stented,
     stentless, tilting disc, the makers' names
     EG: MVR, MVr, TriClip and the plain English words around them (planned, candidate for, history of, no, possible …) */
(function (root) {
  const re = (s, f = 'g') => new RegExp(s, f);
  const SITE = '(?:aortic|mitral|tricuspid|pulmonic|pulmonary)',
    ONE = `${SITE}(?:\\s+valves?)?`,
    SITES = `${ONE}(?:\\s*(?:,|/|&|\\band\\b)\\s*(?:and\\s+)?${ONE})*`, // "aortic and mitral valve"
    nameOf = w => (w === 'pulmonary' ? 'pulmonic' : w);
  // words that may stand between "bioprosthetic" and the valve's name
  const DESC =
    '(?:stented|stentless|porcine|bovine|pericardial|bileaflet|tilting|dis[ck]|surgical|percutaneous|transcatheter|mechanical|tissue|size|#?\\d+(?:\\.\\d+)?|mm)';
  const MAKER =
    '(?:sapien(?: 3)?|evolut(?: r| pro| fx)?|corevalve|navitor|st jude medical|carpentier-edwards|starr-edwards|bjork-shiley|medtronic (?:hall|freestyle))';
  const KIND = '(?:bioprosthetic|prosthetic|biological|mechanical|tissue)',
    NEW = '(?:replacements?|prosthes[ie]s|bioprosthes[ie]s|homograft|valve[- ]in[- ](?:valve|ring)|implantation)',
    MENDED =
      '(?:repairs?|annuloplast(?:y|ies)(?: ring| band)?|rings?(?!\\s+(?:of\\s+)?calci)|clips?|clipping|edge[- ]to[- ]edge(?: repair)?)';
  const howOf = w => (/repair|annuloplast|^ring|^clip|^edge/.test(w) ? 'repaired' : 'replaced');

  /* ---------- the sentence in plain words: lower case, abbreviations written out ---------- */
  const FULL = { av: 'aortic valve', mv: 'mitral valve', tv: 'tricuspid valve', pv: 'pulmonic valve' };
  function plain(x) {
    return (
      String(x)
        .replace(/[\u2010-\u2015\u2212]/g, '-')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/\s/g, ' ')
        .replace(/\baVR\b/g, 'lead') // the ECG lead
        .replace(/\bMVr\b/g, 'mitral valve repair')
        .toLowerCase()
        .replace(/\(\s*(?:[mt][- ]?)?teer\s*\)/g, ' ') // "… edge-to-edge repair (TEER) of the …"
        .replace(/\bt[- ]?teer\b/g, 'tricuspid edge-to-edge repair')
        .replace(/\bm[- ]?teer\b/g, 'mitral edge-to-edge repair')
        .replace(/\bteer\b/g, 'edge-to-edge repair')
        .replace(/\b(?:tavr|tavi|savr)\b/g, 'aortic valve replacement')
        .replace(/\bttvr\b/g, 'tricuspid valve replacement')
        .replace(/\btpvr\b/g, 'pulmonic valve replacement')
        .replace(/\btmvr\b/g, 'mitral valve replacement')
        .replace(/\bmitra[- ]?clip/g, 'mitral clip')
        .replace(/\btri[- ]?clip/g, 'tricuspid clip')
        // "mild MVR" is a leak, not an operation
        .replace(/(\b(?:trace|trivial|mild|moderate|severe)\s+)?\b(avr|mvr)\b/g, (all, grade, w) =>
          grade ? all : `${w === 'avr' ? 'aortic' : 'mitral'} valve replacement`
        )
        .replace(/\b(av|mv|tv|pv)(?=\s+(?:replac|repair|prosthes|bioprosthes|annuloplast|clip|edge))/g, (all, w) => FULL[w])
        .replace(
          /\b((?:bio)?prosthetic|mechanical)\s+(av|mv|tv|pv)\b(?!\s+(?:node|nodal|block|delay|synch|dyssynch|dissoc|conduct))/g,
          (all, k, w) => `${k} ${FULL[w]}`
        )
        .replace(/^(\W*)(av|mv|tv|pv)(?=\s*(?::|-\s))/, (all, a, w) => a + FULL[w]) // "MV: ring in place"
        .replace(re(`^(\\W*${SITE})(?=\\s*:)`, ''), '$1 valve') // "Aortic: bioprosthetic"
    );
  }

  /* ---------- does the sentence say that it was done? ---------- */
  // a problem of the valve after its name: "no prosthetic valve stenosis" still says that the valve is prosthetic
  const TROUBLE =
    /^(?:\s+valves?)?\s*(?:dysfunction|stenosis|regurgitation|insufficiency|leak|endocarditis|thromb|vegetation|gradient|dehiscence|rocking|obstruction|failure|degeneration|pannus|mismatch|abnormalit)/;
  const FILL =
    '(?:(?:a|an|any|the|evidence|signs?|of|known|prior|previous|history|clear|definite|obvious|visible|had|have|has|been|undergone|undergo|surgical|status|post)[\\s-]+)*$';
  const NOT = re(`(?:^|[^\\w-])(?:no|not|never|without|denies|nor|absence of|negative for|non)[\\s-]+${FILL}`, ''),
    MAYBE = re(
      `(?:\\?|\\b(?:possibl[ey]|probabl[ey]|likely|suspected|questionable|query|may be|might be|could be|cannot exclude|can't exclude|rule out|r/o|exclude|versus|vs))[\\s.-]*${FILL}`,
      ''
    ),
    NONE_AFTER =
      /^(?:\s+valves?)?\s*(?::|-|\bis\b|\bare\b|\bwas\b|\bwere\b)?\s*(?:none|no|absent|not (?:present|seen|performed|done|possible|identified)|n\/a|nil)\b(?!\s+\w*(?:stenosis|regurg|leak))/;
  // an operation (replacement, repair, clip …) can also be planned, declined or asked about
  const PLAN =
      /\b(?:candida\w+|consider\w*|evaluat\w+ for|eligib\w+|suitab\w+|plan(?:s|ned|ning)?|await\w*|pending|schedul\w+|refer(?:red|ral|ring)?|recommend\w*|advis\w+|suggest\w*|indicat\w+|needs?|needed|requir\w+|warrant\w*|necessit\w+|benefit|amenable|favou?rable|undergo|attempt\w*|work-?up|screening|sizing|feasib\w+|assess\w* for|prior to|before|pre|declin\w+|refus\w+|defer\w*|cancel\w*|abort\w*|will|would|should|could|may|might|whether|possible|potential|options?|versus|vs|either|discuss\w*|heart team|if|next|tomorrow|booked|upcoming)\b/,
    PLAN_BEFORE = /\bfor\s+(?:(?:a|an|the|elective|urgent|surgical|transcatheter|percutaneous|redo)\s+)*$/,
    PLAN_AFTER =
      /^\s*(?:evaluation|candida\w+|planning|planned|assessment|referral|consideration|screening|sizing|protocol|ct\b|work-?up|eligib\w+|or\s+(?:aortic|mitral|tricuspid|surg|transcatheter|repair|replacement))/,
    DONE =
      /(?:\bstatus[- ]post|\bs\/p|\bpost|\bprior(?!\s+to\b)|\bprevious(?:ly)?|\bhistory of|\bhx(?: of)?|\bh\/o|\bknown|\bafter|\bfollowing|\bsince|\bunderwent|\bundergone|\breceived|\bhad|\bfollow[- ]?up (?:of|for|after|post))[\s:-]+((?:[\w#./%+&-]+\s+){0,6})$/,
    THERE =
      /^(?:\s+\S+){0,5}?\s*\b(?:in place|in situ|seated|position(?:ed)?|function\w*|deployed|implanted|prosthesis|bioprosthesis|valve (?:is|appears)|paravalvular|perivalvular|peak|mean|gradients?)\b/;
  const ASKED = /indication|reason|referr|request|question|clinical/i,
    LABEL = /^\W*((?:[a-z]+ ){0,2}(?:indications?|reasons?|referr\w*|request\w*|questions?|history)\b[^:]{0,30}):/;

  // a, b: where the words stand in the sentence t; op: an operation, not a valve that is seen
  function counts(t, a, b, op, section) {
    const pre = t.slice(t.lastIndexOf(';', a) + 1, a),
      post = t.slice(b).split(';')[0];
    if (!TROUBLE.test(post) && (NOT.test(pre) || MAYBE.test(pre) || NONE_AFTER.test(post))) return false;
    if (!op) return true;
    const done = DONE.exec(pre);
    if (done && !PLAN.test(done[1]) && !/\b(?:for|no|not)\b/.test(done[1])) return true;
    if (PLAN_AFTER.test(post) || PLAN_BEFORE.test(pre) || /recommend|\bplan\b/i.test(section)) return false;
    if (THERE.test(post)) return true;
    if (PLAN.test(pre) || PLAN.test(post)) return false;
    // the reason for the test names what is asked for: there an operation counts only when it was done
    const why = `${section} ${(LABEL.exec(t) || [])[1] || ''}`;
    return !ASKED.test(why) || /history/i.test(why);
  }

  /* ---------- which valve ---------- */
  // own: the valve is written out ("aortic valve"), not only named ("aortic")
  const split = list =>
    list
      .split(/\s*(?:,|\/|&|\band\b)\s*/)
      .filter(Boolean)
      .map(x => ({ v: nameOf(/^\w+/.exec(x)[0]), own: /valve/.test(x) }));
  // "aortic and mitral valve repair" is both; in "normal aortic valve and mitral valve repair" the words belong to the nearest valve
  const nearestLast = (parts, all) => parts.filter((p, i) => all || i === parts.length - 1 || !p.own),
    nearestFirst = parts => {
      const i = parts.findIndex(p => p.own);
      return i < 0 ? parts : parts.slice(0, i + 1);
    };
  function headOf(title) {
    const x = plain(`${title}:`),
      all = [...new Set((x.match(re(`\\b${SITE}\\b(?!\\s+(?:root|arch|arter|vein|pressure|hypertension))`)) || []).map(nameOf))];
    return all.length === 1 ? all[0] : null; // "Mitral and tricuspid valves" says nothing about one of them
  }
  // words with no valve beside them take the one named before them in the sentence, else the heading's, else "in the … position"
  function around(t, a, section) {
    const from = t.lastIndexOf(';', a) + 1,
      pre = t.slice(from, a),
      last = [...pre.matchAll(re(`(native\\s+)?\\b(${SITE})\\s+valves?\\b`))].filter(m => !m[1]).pop(),
      head = headOf(section);
    if (last && (!head || !pre.slice(last.index).includes(','))) return nameOf(last[2]);
    const later = head ? null : re(`\\bin\\s+the\\s+(${SITE})\\s+position\\b`, '').exec(t.slice(a));
    return head || (later ? nameOf(later[1]) : null);
  }

  const P = {
    // "replacement of the aortic valve", "mechanical valve in the mitral position", "clips on the anterior mitral leaflet"
    of: re(
      `(?<!calcified\\s)\\b(${NEW}|${MENDED}|${KIND}\\s+(?:${DESC}\\s+)*valve)(?:\\s+(?:is|are|was|were|seen|noted|present|placed|implanted|well|seated))*\\s+(?:of|in|at|on|within|to)\\s+(?:(?:the|his|her|anterior|posterior|native)\\s+)*(${SITES})(\\s+(?:position|annulus|leaflets?))?`
    ),
    root: /\baortic\s+root\s*(?:and|&|\/)\s*valve\s+replacement\b/g,
    // "aortic valve replacement", "mitral annuloplasty ring", "aortic valve and root replacement"
    done: re(
      `\\b(${SITES})(?:\\s+(?:leaflets?|annular|annulus|${KIND}|${DESC}))*(?:\\s*(?:,|/|&|\\band\\b)\\s*(?:aortic\\s+|ascending\\s+)*(?:root|aorta))*\\s+(${NEW}|${MENDED})\\b`
    ),
    // "bioprosthetic aortic valve", "mechanical aortic and mitral valves"
    kind: re(`(?<!non[- ])\\b(${KIND}|transcatheter)((?:\\s+${DESC})*)\\s+(${SITES})`),
    // "the mitral valve has been repaired", "aortic valve replaced", "the aortic valve is bioprosthetic", "Mitral valve: mechanical"
    is: re(
      `\\b(${SITES})\\s*(?:,|:|-)?(?:\\s+(?:has|have|had|is|are|was|were|appears?|been|now|also|previously|surgically|percutaneously|successfully|a|an|to|be|well|seated|normally|functioning|${DESC}))*\\s+(replaced|repaired|clipped|bioprosthetic|prosthetic|mechanical|bioprosthesis|prosthesis|homograft)\\b(?!\\s+(?:material|graft|patch))`
    ),
    // "the previously replaced aortic valve"
    was: re(`\\b(replaced|repaired|clipped)\\s+(${SITES})`),
    // no valve beside the words: "Well-seated bioprosthesis", "Status post valve repair"; "Bioprosthetic, normal function" under a heading
    bare: re(
      `(?<!non[- ])\\b(?:(?:${KIND}|transcatheter(?:\\s+heart)?)\\s+(?:${DESC}\\s+)*valve(?!\\s+(?:repair|intervention))|bioprosthesis|prosthesis|homograft|thv|${MAKER}|valve[- ]in[- ](?:valve|ring)|valve\\s+(?:replacement|repair)|annuloplasty|edge[- ]to[- ]edge(?:\\s+repair)?)\\b|^\\W*(?:(?:normally|well|functioning|seated)[\\s-]+)*(?:bioprosthetic|prosthetic|mechanical)(?=\\s*(?:[,.(]|$))`
    ),
    // "Status post repair with a ring", "Two clips in place", "Ring is well seated"
    loose:
      /\b(?:(?:status[- ]post|s\/p|post|prior|previous|history of|after)\s+(?:(?:surgical|percutaneous|transcatheter|leaflet|valve)\s+)*(?:repair|replacement)(?!\s+(?:of|for)\b)|clips?|ring(?=\s+(?:is\s+|appears\s+)?(?:in place|in situ|well[- ]seated)))\b/g
  };

  /* ---------- one sentence: [{ valve, how }] ---------- */
  function sentence(s) {
    const t = plain(s.text),
      section = s.section || '',
      out = [],
      taken = []; // words already used by a pattern that names the valve
    const each = (k, f) => {
      for (const m of t.matchAll(P[k])) {
        const a = m.index,
          b = a + m[0].length;
        if (taken.some(([x, y]) => a < y && b > x)) continue;
        const got = f(m, t.slice(b)); // { valves, how, op }
        if (!got || !got.valves.length) continue;
        taken.push([a, b]);
        if (counts(t, a, b, got.op, section)) for (const v of got.valves) out.push({ valve: v, how: got.how });
      }
    };
    const both = v => v === 'mitral' || v === 'tricuspid'; // "mitral repair" is the valve; "aortic repair" may be the aorta
    each('of', m => {
      const parts = nearestFirst(split(m[2])),
        valve = parts.some(p => p.own) || m[3];
      return { valves: parts.map(p => p.v).filter(v => valve || both(v)), how: howOf(m[1]), op: !/prosthe|valve$|homograft/.test(m[1]) };
    });
    each('root', () => ({ valves: ['aortic'], how: 'replaced', op: true }));
    each('done', m => {
      const parts = nearestLast(split(m[1]), /s$/.test(m[2]) && !/prosthesis$/.test(m[2])),
        valve = parts.some(p => p.own) || /prosthes|homograft|annuloplast|in[- ]valve/.test(m[2]);
      return { valves: parts.map(p => p.v).filter(v => valve || both(v)), how: howOf(m[2]), op: !/prosthes|homograft/.test(m[2]) };
    });
    each('kind', (m, after) => {
      const parts = nearestFirst(split(m[3])),
        valve = parts.some(p => p.own) || /^\s+(?:position|prosthes|bioprosthes)/.test(after);
      if (/^\s+(?:graft|root|conduit|arch|aorta|wall|patch|material|intervention)/.test(after)) return null;
      if (!/prosthetic/.test(m[1]) && !valve) return null; // "tissue Doppler", "mechanical …"
      return { valves: parts.map(p => p.v), how: 'replaced', op: false };
    });
    each('is', m => {
      if (!/valve/.test(m[1]) || (/ed$/.test(m[2]) && /\b(?:is|are|was|were|has|have|had) to be\b/.test(m[0]))) return null; // "is to be replaced"
      const alone = !/\b(?:is|are|was|were|has|have|had|appears?)\b|[:-]/.test(m[0]);
      if (alone && !/ed$/.test(m[2])) return null; // "aortic valve prosthetic …" with no verb
      return { valves: nearestLast(split(m[1]), !alone).map(p => p.v), how: howOf(m[2].replace(/^clipped/, 'clip')), op: false };
    });
    each('was', m =>
      /valve/.test(m[2])
        ? { valves: nearestFirst(split(m[2])).map(p => p.v), how: howOf(m[1].replace(/^clipped/, 'clip')), op: false }
        : null
    );
    each('bare', m => {
      const v =
        around(t, m.index, section) ||
        (/^edge/.test(m[0]) ? (/\btricuspid\b/.test(t) && !/\bmitral\b/.test(t) ? 'tricuspid' : 'mitral') : null); // "TEER" alone is the mitral valve
      return v && { valves: [v], how: howOf(m[0].replace(/^valve\s+/, '')), op: /repair|replacement|annuloplast|edge/.test(m[0]) };
    });
    each('loose', m => {
      const v = around(t, m.index, section);
      if (/^clip/.test(m[0]) && (!both(v) || /(?:cine|video|image|appendage|laa|atri\w*|surgical|loop)[\s-]+$/.test(t.slice(0, m.index))))
        return null;
      return v && { valves: [v], how: /replacement/.test(m[0]) ? 'replaced' : 'repaired', op: /^clip/.test(m[0]) };
    });
    return out;
  }

  const LINE = re(`^\\W*(${SITE}(?:\\s+valve)?|av|mv|tv|pv)\\s*:`, 'i');
  /* find(text, RT) → { aortic: { how: 'replaced' | 'repaired', q, start, end }, … }. RT is calc/reporttext.js (or the reader's copy of
     it), whose sentences are used. A valve that was repaired once and replaced elsewhere in the text counts as replaced. */
  function find(text, RT) {
    const got = {};
    text = String(text || '');
    for (const s of RT.sentences(text)) {
      if (s.quality) continue;
      // a label at the start of the line holds for the sentences after it: "Aortic valve: Not well seen. Bioprosthesis."
      const label = LINE.exec(text.slice(text.lastIndexOf('\n', s.start - 1) + 1, s.start));
      for (const x of sentence(label ? Object.assign({}, s, { section: label[1] }) : s))
        if (!got[x.valve] || (got[x.valve].how === 'repaired' && x.how === 'replaced'))
          got[x.valve] = { how: x.how, q: s.text, start: s.start, end: s.end };
    }
    return got;
  }

  /* The marks the calculator takes: x_pav, x_pmv, x_ptv, x_ppv = 1 (replaced) or 2 (repaired), and dd_x_mvi for the diastolic chart.
     statements: the reader's, and those matched on the page; a prosthesis among them counts as well. */
  const MARK = { aortic: 'x_pav', mitral: 'x_pmv', tricuspid: 'x_ptv', pulmonic: 'x_ppv' },
    HOW = { replaced: 1, repaired: 2 };
  function marks(text, statements, RT) {
    const got = find(text, RT),
      out = {};
    for (const x of statements || [])
      if (x.d === 'valve' && x.lesion === 'prosthesis' && x.v !== 'none' && !(got[x.valve] && got[x.valve].how === 'replaced'))
        got[x.valve] = { how: 'replaced', q: x.q || '' };
    for (const [valve, x] of Object.entries(got)) {
      out[MARK[valve]] = { v: HOW[x.how], q: x.q };
      if (valve === 'mitral') out.dd_x_mvi = { v: 1, q: x.q };
    }
    return out;
  }

  const api = { find, marks, MARK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoTreated = api;
})(typeof window !== 'undefined' ? window : this);
