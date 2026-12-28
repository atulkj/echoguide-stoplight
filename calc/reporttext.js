/* Echo Stoplight: reading the report's free text (Atul, Nov 24, 2026).
   A reading says only WHAT THE TEXT STATES, in a fixed vocabulary, quoting the words it read. This file holds:
   - the vocabulary (DOMAINS),
   - validate(): keeps only statements whose quote is really in the text and whose values are in the vocabulary
     (applied to the built-in reader's output, calc/reader4/),
   - phi(): a browser-side check for possible identifiers in what was pasted,
   - split(): separates a "Copy for Echo Stoplight" paste into measurements and report text,
   - sections() / sentences(): section titles and sentences, for highlighting and the "not read" list.
   It grades nothing: comparison with the measurements is fixed code in calc/stoplight.js.
   Works in the browser (window.EchoReportText) and Node (module.exports). */
(function (root) {
  'use strict';
  const SIZE = ['normal', 'small', 'borderline', 'dilated', 'mild', 'moderate', 'severe']; // borderline: Atul, Dec 12 (EchoGuide's 5% band)
  const SEV = ['none', 'trace', 'mild', 'mild_moderate', 'moderate', 'moderate_severe', 'severe'];
  // d: domain id → allowed values (v) and extra fields
  // Valve cause (Atul, Nov 26): recorded only when the text states it; each cause's words must appear in the quote.
  const CAUSE = {
    rheumatic: /rheumat/i,
    degenerative: /degenerat|senile/i,
    calcific: /calcific|calcified|calcification/i,
    prolapse: /prolaps|myxomatous|barlow/i,
    flail: /flail|chordal rupture|ruptured chord/i,
    primary: /\bprimary\b/i,
    functional: /functional/i,
    secondary: /\bsecondary\b/i,
    bicuspid: /bicuspid/i,
    endocarditis: /endocardit|vegetation/i,
    congenital: /congenital/i,
    annular_dilation: /annul\w* dilat|dilated annulus/i,
    lead_related: /\blead\b|pacemaker|ICD/i,
    radiation: /radiation/i,
    carcinoid: /carcinoid/i
  };
  const DOMAINS = {
    global: { label: 'Whole study', v: ['normal'], note: 'the text calls the whole study normal ("Normal echocardiogram")' },
    lv_size: { label: 'LV size', v: SIZE },
    lv_wall: {
      label: 'LV wall thickness / geometry',
      v: ['normal', 'remodelling', 'lvh', 'lvh_mild', 'lvh_moderate', 'lvh_severe', 'eccentric_lvh', 'septal'],
      note: 'remodelling = concentric remodelling; lvh = LVH or increased wall thickness without a grade (concentric or unspecified); lvh_mild/_moderate/_severe = graded; septal = asymmetric septal hypertrophy or basal septal bulge; a sigmoid septum is d "other", never septal'
    },
    lv_fn: {
      label: 'LV systolic function',
      v: ['hyperdynamic', 'normal', 'low_normal', 'reduced', 'mild', 'moderate', 'severe', 'number'],
      n: 'LVEF %',
      note: 'mild/moderate/severe = mildly/moderately/severely reduced; n = the LVEF number(s) written, e.g. [55,60] for "55-60%", [60] for "60%"'
    },
    rwma: {
      label: 'Regional wall motion',
      v: ['none', 'present', 'not_assessed'],
      note: 'not_assessed = the text says wall motion can\'t be assessed (e.g. "Cannot comment on regional wall motion due to poor endocardial borders"); use this, not limitation'
    },
    lv_dd: {
      label: 'LV diastolic function',
      v: ['normal', 'abnormal', 'grade1', 'grade2', 'grade3', 'indeterminate'],
      note: 'abnormal = diastolic dysfunction / impaired relaxation without a grade; grade1 also for "impaired relaxation" stated as grade 1'
    },
    lap: { label: 'LV filling pressure', v: ['normal', 'elevated', 'indeterminate'], note: 'LA pressure or LV filling pressure' },
    rv_size: { label: 'RV size', v: SIZE },
    rv_fn: { label: 'RV systolic function', v: ['hyperdynamic', 'normal', 'reduced', 'mild', 'moderate', 'severe'] },
    la_size: { label: 'LA size', v: ['normal', 'borderline', 'dilated', 'mild', 'moderate', 'severe'], note: 'enlarged = dilated' },
    ra_size: { label: 'RA size', v: ['normal', 'borderline', 'dilated', 'mild', 'moderate', 'severe'], note: 'enlarged = dilated' },
    valve: {
      label: 'Valve',
      v: SEV.concat(['present', 'normal', 'abnormal']),
      valve: ['aortic', 'mitral', 'tricuspid', 'pulmonic'],
      lesion: ['regurgitation', 'stenosis', 'sclerosis', 'structure', 'prosthesis'],
      note:
        'regurgitation/stenosis use none, trace (also trivial/physiologic/minimal), mild, mild_moderate, moderate, moderate_severe, severe; sclerosis uses present; structure uses normal or abnormal (e.g. "structurally normal aortic valve", "thickened mitral leaflets", "bicuspid aortic valve"); prosthesis uses normal (normally functioning), abnormal or present; optional "cause" on stenosis/regurgitation only when the text states the cause: ' +
        Object.keys(CAUSE).join(', ')
    },
    valves_all: {
      label: 'All valves',
      v: ['normal', 'no_significant'],
      note: 'normal = all valves structurally and functionally normal; no_significant = "no significant valve disease"'
    },
    aorta: {
      label: 'Aorta',
      v: ['normal', 'borderline', 'dilated', 'mild', 'moderate', 'severe'],
      level: ['root', 'ascending', 'arch', 'aorta'],
      n: 'diameter in cm as written',
      note: 'level root = aortic root / sinuses of Valsalva; ascending = (proximal) ascending aorta; aorta = not specified'
    },
    peri_eff: { label: 'Pericardial effusion', v: ['none', 'trivial', 'small', 'moderate', 'large'], note: 'medium = moderate' },
    tamponade: { label: 'Tamponade', v: ['absent', 'present'] },
    rvsp: {
      label: 'RVSP / PA systolic pressure',
      v: ['normal', 'elevated', 'mild', 'moderate', 'severe', 'not_assessed', 'number'],
      n: 'mmHg',
      note: 'also "pulmonary hypertension" wording: "no evidence of pulmonary hypertension" = normal; mild/moderate/severe pulmonary hypertension = mild/moderate/severe'
    },
    rap: {
      label: 'RA pressure',
      v: ['normal', 'intermediate', 'elevated'],
      n: 'mmHg',
      note: 'e.g. "RAP 3 mmHg" n [3]; "IVC normal size with normal collapse" = normal'
    },
    comparison: { label: 'Comparison with prior', v: ['stated'] },
    limitation: { label: 'Study limitation', v: ['stated'] },
    quality: {
      label: 'Study quality',
      v: ['stated'],
      note: 'image or study quality stated without a limitation ("Adequate study quality"); a technically difficult or limited study is limitation'
    },
    rhythm: {
      label: 'Rhythm',
      v: ['af', 'sinus', 'stated'],
      note: 'af only when the text says the rhythm during this study was atrial fibrillation; never from a history of, prior or paroxysmal atrial fibrillation'
    },
    other: { label: 'Other finding', v: ['stated'] }
  };
  /* A range of grades ("mild to moderately dilated"): for a valve it is a grade word of its own (mild_moderate). For a chamber, its function,
     a wall, the aorta and the RVSP the statement gives the worse word (v) and, since Dec 25, the milder end as well (lo), so that the
     comparison can agree with either end (Atul, Dec 25). LOWER: the only milder end each grade can have. */
  const LOWER = { moderate: 'mild', severe: 'moderate', lvh_moderate: 'lvh_mild', lvh_severe: 'lvh_moderate' };
  const RANGED = /^(?:(?:lv|rv|la|ra)_size|(?:lv|rv)_fn|lv_wall|aorta|rvsp)$/;
  const ORDER = Object.keys(DOMAINS);
  const VALVE_NAME = { aortic: 'aortic', mitral: 'mitral', tricuspid: 'tricuspid', pulmonic: 'pulmonic' };
  /* ---------- text helpers ---------- */
  // normalise for quote matching: lower case, one space, plain quotes and dashes; keeps a map back to the original offsets
  const FOLD = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '−': '-', '\u00a0': ' ', '′': "'" };
  function norm(s) {
    let out = '',
      map = [],
      sp = false;
    for (let i = 0; i < s.length; i++) {
      let c = FOLD[s[i]] || s[i];
      if (/[\u200b-\u200d\ufeff]/.test(c)) continue;
      if (/\s/.test(c)) {
        if (!sp && out.length) {
          out += ' ';
          map.push(i);
        }
        sp = true;
        continue;
      }
      sp = false;
      out += c.toLowerCase();
      map.push(i);
    }
    if (out.endsWith(' ')) {
      out = out.slice(0, -1);
      map.pop();
    }
    return { s: out, map };
  }
  const numsIn = s => (String(s).match(/\d+(?:[.,]\d+)?/g) || []).map(x => Number(x.replace(',', '.')));

  // "[SECTION TITLE]" lines (from the bookmark) or "TITLE:" lines on their own
  // a title needs brackets or a closing colon, so an all-capitals sentence ("NORMAL LV SIZE") is still read as text
  const HEAD = /^\s*\[([^\]\n]{1,80})\]\s*$|^\s*((?:[A-Za-z]|[23][- ]?D\b)[A-Za-z0-9 /&()'-]{1,40}):\s*$/;
  function sections(text) {
    const out = [];
    let pos = 0,
      cur = { title: '', start: 0 };
    for (const line of text.split('\n')) {
      const m = HEAD.exec(line);
      if (m) {
        cur.end = pos;
        out.push(cur);
        cur = { title: (m[1] || m[2]).trim(), start: pos, head: [pos, pos + line.length] };
      }
      pos += line.length + 1;
    }
    cur.end = text.length;
    out.push(cur);
    return out.filter(s => s.end > s.start || s.title);
  }
  const INDICATION = /indication|reason|history|clinical|referr|request|question/i;
  // Dec 8 (Atul): a study quality section ("Study quality", "Image quality", "Technical quality"…) is not read or compared,
  // and its sentences are not listed as unread
  const QUALITY = /\b(?:study|image|imaging|technical|echo|echocardiographic|acoustic)\s+quality\b|^\s*quality\s*$/i;
  const QLINE = /^\s*(?:\[)?(?:study|image|imaging|technical|echo|echocardiographic|acoustic)?\s*quality\s*(?:\])?\s*[:\-–]/i;
  // stress echo (Atul, Nov 26): findings from a stress section, or worded as at/after stress, describe a different state from the
  // resting measurements, so they're shown but not compared with them and stay out of the resting summary statements
  const STRESS_SEC = /stress|exercise|dobutamine|peak|recovery/i;
  const STRESS_Q =
    /\b(?:at|with|during|after|post[- ]?)\s*(?:peak\s+)?(?:stress|exercise)\b|\bpeak (?:stress|exercise)\b|\bstress[- ]induced\b|\binducible\b|\bdobutamine\b|\brecovery\b/i;
  const CONCLUSION = /conclusion|summary|impression|interpretation/i;
  const sectionAt = (secs, i) =>
    secs
      .slice()
      .reverse()
      .find(s => s.start <= i) || { title: '' };

  // sentences with their offsets; header lines are skipped
  function sentences(text) {
    const secs = sections(text),
      heads = secs.filter(s => s.head).map(s => s.head),
      out = [];
    // a sentence ends at a line break, or at "." / ";" that isn't a decimal point (e.g. 55.5)
    const cuts = [];
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '.' && /(?:^|[^a-z])(?:approx|est)$/i.test(text.slice(Math.max(0, i - 8), i))) continue; // "approx. 60%" is one sentence
      if (c === '\n' || ((c === '.' || c === ';') && !(/\d/.test(text[i - 1] || '') && /\d/.test(text[i + 1] || '')))) cuts.push(i);
    }
    cuts.push(text.length);
    let from = 0;
    for (const cut of cuts) {
      const piece = text.slice(from, cut + (cut < text.length && text[cut] !== '\n' ? 1 : 0));
      const lead = piece.length - piece.trimStart().length,
        start = from + lead,
        end = from + piece.replace(/\s+$/, '').length;
      from = cut + 1;
      if (end <= start) continue;
      if (heads.some(h => start >= h[0] && end <= h[1] + 1)) continue;
      const sec = sectionAt(secs, start);
      out.push({
        start,
        end,
        text: text.slice(start, end),
        section: sec.title,
        indication: INDICATION.test(sec.title),
        quality: QUALITY.test(sec.title) || QLINE.test(text.slice(text.lastIndexOf('\n', start - 1) + 1, end)) // also a line labelled "Study quality: …"
      });
    }
    return out;
  }

  /* ---------- validation of a reading (the built-in reader's output) ---------- */
  // Keeps a statement only if its domain and values are in the vocabulary, its quote is in the text,
  // and any number it gives is written in that quote. Returns { statements, dropped }.
  function validate(reply, text) {
    const N = norm(text),
      secs = sections(text),
      list = reply && Array.isArray(reply.statements) ? reply.statements : [];
    const statements = [],
      dropped = [];
    const used = new Map(); // repeated identical quotes are found again further on
    for (const raw of list) {
      const st = raw && typeof raw === 'object' ? Object.assign({}, raw) : {};
      // Atul (Nov 30): a sigmoid septum is not septal hypertrophy; keep it as the text's own finding
      if (st.d === 'lv_wall' && String(st.v || '').toLowerCase() === 'septal' && /sigmoid/i.test(String(st.q || ''))) {
        st.d = 'other';
        st.v = 'stated';
      }
      const D = DOMAINS[st.d];
      const why = r => dropped.push({ st, why: r });
      if (!D) {
        why('unknown domain');
        continue;
      }
      let v = String(st.v || '').toLowerCase();
      if (!D.v.includes(v)) {
        why('value not in the vocabulary');
        continue;
      }
      const q = String(st.q || '').trim();
      if (q.length < 2) {
        why('no quote');
        continue;
      }
      const nq = norm(q).s.replace(/[.;,:]+$/, '');
      let at = -1,
        from = used.get(nq) || 0;
      // Dec 25: V2 says where its quote stands (st.at). The same words can come earlier, in a sentence that was left unread
      if (Number.isInteger(st.at)) {
        const k = N.map.findIndex(i => i >= st.at);
        if (k >= 0 && N.s.startsWith(nq, k)) at = k;
      }
      if (at < 0) at = N.s.indexOf(nq, from);
      if (at < 0) at = N.s.indexOf(nq);
      if (at < 0) {
        why('quote not found in the text');
        continue;
      }
      used.set(nq, at + 1);
      const start = N.map[at],
        end = N.map[at + nq.length - 1] + 1;
      const out = { d: st.d, v, q: text.slice(start, end), start, end };
      if (st.lo && st.lo === LOWER[v] && RANGED.test(st.d)) out.lo = st.lo;
      if (D.valve) {
        const valve = String(st.valve || '').toLowerCase(),
          lesion = String(st.lesion || '').toLowerCase();
        if (!D.valve.includes(valve) || !D.lesion.includes(lesion)) {
          why('valve or lesion not in the vocabulary');
          continue;
        }
        const okV = {
          regurgitation: SEV,
          stenosis: SEV,
          sclerosis: ['present', 'none'],
          structure: ['normal', 'abnormal'],
          prosthesis: ['normal', 'abnormal', 'present']
        }[lesion];
        if (!okV.includes(v)) {
          why(`value not allowed for ${lesion}`);
          continue;
        }
        out.valve = valve;
        out.lesion = lesion;
        const cause = String(st.cause || '')
          .toLowerCase()
          .replace(/[\s-]+/g, '_');
        if (cause && (lesion === 'stenosis' || lesion === 'regurgitation') && CAUSE[cause] && CAUSE[cause].test(out.q)) out.cause = cause; // otherwise the cause is dropped, the statement kept
      }
      if (D.level) {
        const l = String(st.level || 'aorta').toLowerCase();
        out.level = D.level.includes(l) ? l : 'aorta';
      }
      if (D.n && Array.isArray(st.n) && st.n.length) {
        const have = numsIn(out.q),
          ns = st.n
            .map(Number)
            .filter(x => isFinite(x))
            .slice(0, 2);
        if (!ns.every(x => have.some(h => Math.abs(h - x) < 1e-9))) {
          why('number not written in the quote');
          continue;
        }
        if (ns.length) out.n = ns.slice().sort((a, b) => a - b);
      }
      // "LVEF greater than 55%" (Atul, Dec 2): the number is a lower bound, compared as measured EF above it
      if (st.gt === true && st.d === 'lv_fn' && out.n && out.n.length === 1 && /greater than|more than|>/i.test(out.q)) out.gt = true;
      const sec = sectionAt(secs, start);
      out.section = sec.title;
      // Dec 8 (Atul): a study quality section is not compared or listed; only a study limitation stated there is kept, hidden,
      // for the physician page's limited-study summary line
      if (QUALITY.test(sec.title) || QLINE.test(text.slice(text.lastIndexOf('\n', start - 1) + 1, start + out.q.length))) {
        if (st.d !== 'limitation') {
          why('from the study quality section');
          continue;
        }
        out.hide = true;
      }
      if (INDICATION.test(sec.title) && !/^(comparison|limitation)$/.test(st.d)) {
        why('from the indication section');
        continue;
      }
      out.conclusion = CONCLUSION.test(sec.title);
      if (STRESS_SEC.test(sec.title) || STRESS_Q.test(out.q)) out.stress = true;
      statements.push(out);
    }
    return { statements, dropped };
  }

  // a line needs a word of three letters, or one of the two-letter echo words ("No MR.", "EF 55%"), to say something.
  // Bare numbers and units ("4.5 cm", "250 ms") say nothing.
  const SHORT =
    /(?:^|[^a-z])(?:lv|rv|la|ra|mr|tr|ar|pr|as|ms|ts|ps|pe|ef|mv|tv|av|pv|ai|ti|pi|pa|ph|dd|dt|hr|af|sr|nl|hk|ak|fn|e\/a|e\/e)(?![a-z])/i;
  const wordy = t => /[a-z]{3,}/i.test(t) || SHORT.test(String(t).replace(/\d[\d.,\s-]*ms\b/gi, ' '));

  // sentences, or parts of sentences, that no statement quotes (shown as "not read" so nothing is silently ignored).
  // A part counts when, after leaving out joining words, at least two words are left (e.g. "and mildly dilated LA").
  const STOP = new Set(
    'a an and or but with without of the is are was were be been there to in on at by for as also from its it this that than then which no not'.split(
      ' '
    )
  );
  function unread(text, statements) {
    const out = [];
    for (const s of sentences(text)) {
      if (s.indication || s.quality || !wordy(s.text)) continue;
      const cov = new Uint8Array(s.end - s.start);
      for (const st of statements) for (let i = Math.max(st.start, s.start); i < Math.min(st.end, s.end); i++) cov[i - s.start] = 1;
      if (!cov.some(Boolean)) {
        out.push(Object.assign({ part: null, spans: [[s.start, s.end]] }, s));
        continue;
      }
      const spans = [];
      let a = -1;
      for (let i = 0; i <= cov.length; i++) {
        if (i < cov.length && !cov[i]) {
          if (a < 0) a = i;
        } else if (a >= 0) {
          spans.push([s.start + a, s.start + i]);
          a = -1;
        }
      }
      const words =
        spans
          .map(([x, y]) => text.slice(x, y))
          .join(' ')
          .toLowerCase()
          .match(/[a-z][a-z'-]+|\d+(?:\.\d+)?/g) || [];
      if (words.filter(w => !STOP.has(w)).length >= 2)
        out.push(
          Object.assign(
            {
              part: spans
                .map(([x, y]) => text.slice(x, y).trim())
                .filter(Boolean)
                .join(' … '),
              spans
            },
            s
          )
        );
    }
    return out;
  }

  /* ---------- possible identifiers (a check in the browser; nothing is sent) ---------- */
  const MONTH =
    '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const PHI = [
    [
      'date',
      new RegExp(
        `\\b\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}\\b|\\b(?:19|20)\\d{2}[/.-]\\d{1,2}[/.-]\\d{1,2}\\b|\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+(?:19|20)\\d{2}\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\.?,?\\s+(?:19|20)\\d{2}\\b|\\b\\d{1,2}[-/]${MONTH}[-/](?:19|20)?\\d{2}\\b|\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?!\\s*(?:mm|cm|%|ml|mmhg))`,
        'gi'
      )
    ],
    ['record or card number', /\b\d{4}[- ]\d{3}[- ]\d{3}(?:[- ]?[A-Z]{2}\b)?|\b\d{6,}\b/g],
    // (416)555-0123 too (ChatGPT security review S11, Dec 10, 2026)
    ['phone number', /(?:\(\d{3}\)[-. ]?|\b\d{3}[-. ])\d{3}[-. ]\d{4}\b/g],
    ['email', /\b[\w.+-]+@[\w-]+\.[\w.]+\b/g],
    ['postal code', /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d\b/gi],
    ['name', /\b(?:Mr|Mrs|Ms|Miss|Mx|Dr|Doctor|Prof)\.?\s+[A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+)?/g],
    // Dec 9, 2026: a name inside a sentence, after "Patient" or after "reviewed by", "discussed with"… (capital letters only, so
    // "performed by the sonographer" is not flagged). A name with no title and no such cue cannot be found by a pattern.
    [
      'name',
      /\b(?:Patient|Pt\.?)\s+[A-Z][a-z'-]+\s+[A-Z][a-z'-]+|\b(?:[Rr]eviewed|[Rr]eported|[Rr]ead|[Ii]nterpreted|[Pp]erformed|[Ss]canned|[Ss]igned|[Dd]ictated|[Vv]erified|[Dd]iscussed)\s+(?:by|with)\s+(?!(?:Dr|Mr|Mrs|Ms|Miss|Mx|Doctor|Prof)\b)(?:[A-Z]\.\s*)?[A-Z][a-z'-]+(?:\s+[A-Z][a-z'-]+)?/g
    ],
    // the same cues in capital letters, "PATIENT JANE DOE", "REVIEWED BY DR JOHN DOE" (ChatGPT security review S12, Dec 10, 2026);
    // a heading such as "PATIENT HISTORY" or "PERFORMED BY THE SONOGRAPHER" is not a name
    [
      'name',
      /\b(?:PATIENT|PT\.?)[ \t]+(?!(?:HISTORY|INFORMATION|NAME|ID|IS|WAS|HAS|HAD|IN|ON|WITH|AND|OF|TO|FOR|AT|THE|A|AN|DEMOGRAPHICS|DETAILS|SIZE|STATUS|TOLERATED|POSITION|POSITIONING|REFUSED|MOVEMENT|AGE|SEX|GENDER|HEIGHT|WEIGHT|BSA|TYPE|CLASS|LOCATION|DATA|HABITUS|FACTORS|COOPERATION|UNABLE|COULD|DID|NOT|IDENTIFIERS?)\b)[A-Z][A-Z'-]+,?[ \t]+[A-Z][A-Z'-]+\b|\b(?:REVIEWED|REPORTED|READ|INTERPRETED|PERFORMED|SCANNED|SIGNED|DICTATED|VERIFIED)[ \t]+BY[ \t]+(?:(?:DR|DOCTOR)\.?[ \t]+)?(?!(?:THE|A|AN|SONOGRAPHER|TECHNOLOGIST|PHYSICIAN|CARDIOLOGIST|FELLOW|RESIDENT)\b)[A-Z][A-Z'-]+(?:[ \t]+[A-Z][A-Z'-]+)?|\bDISCUSSED[ \t]+WITH[ \t]+(?:(?:DR|DOCTOR)\.?[ \t]+)?(?!(?:THE|A|AN|PATIENT|FAMILY)\b)[A-Z][A-Z'-]+(?:[ \t]+[A-Z][A-Z'-]+)?/g
    ],
    ['signature', /^\s*(?:reading|interpreting|referring|ordering) physician\s*$/gim], // a signature block heading; the name follows on the next line (Atul, Nov 26)
    [
      'identifier label',
      // with its value, up to two spaces, a tab or the end of the line (at most 80 characters), so Remove takes out the
      // identifier and not only its label (ChatGPT security review S8, Dec 10, 2026)
      /\b(?:patient name|name|DOB|date of birth|MRN|medical record|health card|OHIP|HCN|accession|chart (?:no|number)|address|phone|performed by|sonographer|technologist|reading physician|interpreting physician|referring physician|referred by|signed by)\s*[:#](?:[ \t]*[^\n\t]{0,80}?(?=[ \t]{2,}|[\t\r\n]|$)|[ \t]*[^\n\t]{0,80})/gim
    ],
    // a record or card number after its label without a colon, "MRN TEST12345", "Patient ID 12345", "Accession No. 123",
    // "Medical Record Number 12345", "OHIP 1234 567 890" (ChatGPT security review S9, Dec 10, 2026): the value must hold a digit
    [
      'identifier label',
      /\b(?:MRN|patient ID|accession|medical record|health card|OHIP|HCN)(?:[ \t]+(?:no\.?|number|num\.?))?[ \t]*#?[ \t]*[A-Z0-9-]*\d[A-Z0-9-]*(?:[ ]\d[0-9A-Z-]*){0,3}/gi
    ],
    // an address or phone label at the start of a line without a colon, "Address 123 Example Street", "Phone 416 555 0123" (S11)
    ['identifier label', /^[ \t]*(?:address|phone|tel\.?|telephone)[ \t]+(?=[^\n]*\d)[^\n\t]{1,80}/gim]
  ];
  // a birth label earlier on the same line, across aligned spaces or tabs, "DOB          1980-04-15" (ChatGPT security review S10, Dec 10, 2026)
  const BIRTH = /(?:\bdob|\bd\.o\.b\.?|date of birth|birth ?date|\bborn)[^\w\n]{0,3}[ \t]*(?:on[ \t]+)?$/i;
  function phi(text) {
    const hits = [];
    for (const [kind, re] of PHI) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        // block (Atul, Dec 9, 2026): a flagged item stops Check report until it is removed or marked not an identifier, except a
        // date, which stops it only beside a birth label (DOB, date of birth, born); other dates are listed and do not block
        const block = kind !== 'date' || BIRTH.test(text.slice(Math.max(0, m.index - 60), m.index));
        hits.push({ kind, start: m.index, end: m.index + m[0].length, text: m[0], block });
        if (!m[0].length) re.lastIndex++;
      }
    }
    // the postal-code pattern can match echo view names (A4C) only with 6 characters, which they don't have; drop overlaps
    // one pass (ChatGPT security review S14, Dec 10, 2026): sorted by start, a hit inside an earlier one ends at or before the
    // furthest end so far
    hits.sort((a, b) => a.start - b.start || b.end - a.end);
    let far = -1;
    return hits.filter(h => (h.end > far ? ((far = h.end), true) : false));
  }

  /* ---------- paste from the "Copy for Echo Stoplight" bookmark ---------- */
  const MARK = /^\s*=+\s*report text[^\n]*$/im;
  function split(paste) {
    const t = String(paste || '').replace(/\r\n?/g, '\n');
    const m = MARK.exec(t);
    if (m)
      return {
        measurements: t.slice(0, m.index).trim(),
        text: t
          .slice(m.index + m[0].length)
          .replace(/^\n+/, '')
          .trim(),
        marked: true
      };
    return null; // no marker: the page decides where it goes
  }

  /* ---------- the same report, or another one put over it? ---------- */
  // Check again keeps what the reader did to the measurements (edits, matches) only for the same report. Two reports written from one
  // template read alike, so their words are never compared: this follows every change in a box after a check, and tells whether more
  // than half of what was checked was never taken out.
  function follow(checked) {
    let box = checked,
      left = '1'.repeat(checked.length); // one mark for each character in the box: 1 = in the box since the check
    const past = new Map([[checked, left]]); // the marks of the texts that the box held before, for Ctrl+Z and Ctrl+Y
    const same = () => left.split('1').length - 1 > checked.length / 2;
    const out = (from, to, n) => (left = left.slice(0, from) + '0'.repeat(n) + left.slice(to));
    return {
      same,
      // the selected part of the box is about to be replaced, maybe by much the same words
      replace: (from, to) => out(from, to, to - from),
      // the box now holds t: one run of characters went out and another came in. how: 'back' for Ctrl+Z and Ctrl+Y, 'page' when the
      // page itself took something out (an identifier, blank space), 'unseen' when a program wrote in the box and nothing told what
      // it replaced: then anything taken out counts as the whole report
      change(t, how) {
        const most = Math.min(box.length, t.length);
        let a = 0,
          b = 0,
          n = 0,
          kept = '';
        while (a < most && box[a] === t[a]) a++;
        while (b < most - a && box[box.length - 1 - b] === t[t.length - 1 - b]) b++;
        if (how === 'page') for (let i = 0; i < box.length && n < t.length; i++) if (box[i] === t[n]) (n++, (kept += left[i]));
        if (how === 'back' && past.has(t)) left = past.get(t);
        else if (how === 'page' && n === t.length) left = kept;
        else if ((how === 'back' || how === 'unseen') && a + b < box.length) left = '0'.repeat(t.length);
        else out(a, box.length - b, t.length - a - b);
        box = t;
        if (!past.has(t) || !same()) past.set(t, left);
        if (past.size > 500) past.delete([...past.keys()][1]);
      }
    };
  }

  const api = {
    STRESS_SEC,
    STRESS_Q,
    CAUSE,
    DOMAINS,
    ORDER,
    VALVE_NAME,
    SEV,
    norm,
    sections,
    sentences,
    validate,
    unread,
    wordy,
    phi,
    split,
    follow,
    INDICATION,
    QUALITY,
    CONCLUSION,
    numsIn
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoReportText = api;
})(typeof window !== 'undefined' ? window : this);
