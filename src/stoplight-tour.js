/* ---------- Echo Stoplight first-visit tour (Atul, Nov 25, 2026) ----------
   Same design and engine as the EchoGuide tour (src/tour.js), with Stoplight's own steps.
   Opens once per browser (echoguide.slTourSeen); "Take the tour" in the header replays it. */
(function () {
  const $ = s => document.querySelector(s);
  const store = {
    get: k => {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    set: (k, v) => {
      try {
        localStorage.setItem(k, v);
      } catch (e) {}
    }
  };
  const vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  /* Dec 1 (Atul): a guided first run. "Start tour" loads the made-up sample report and each step points at its real
     results, one step per view (G.show switches the view; the sample's approval in the tour isn't counted).
     If the sample can't be loaded, the same steps run without it (targets that don't exist show a centred card). */
  const G = window.EchoSLGuide || { own: () => false, sample: () => Promise.resolve(false), show: () => false };
  const q = sel => () => $(sel);
  // Sonographer / physician views (Atul, Dec 3, 2026): the physician view adds Approve, Add other findings and Summary statements
  const P = () => !!(G.role && G.role() === 'physician');
  const STEPS = [
    {
      t: 'Welcome to Echo Stoplight',
      b: () =>
        'A one-minute tour on a made-up sample report. Echo Stoplight checks an echo report’s text against EchoGuide’s grading of its measurements and flags where they differ' +
        (P() ? ', then proposes summary statements for you to review' : '') +
        '. For informational purposes only: a cross-check, not a diagnosis.' +
        (G.own() ? ' Starting the tour replaces what is in the boxes now with the sample (your own report is not changed).' : '')
    },
    {
      on: () => G.show('simple', false),
      el: q('#slPaste'),
      t: '1. Bring in the report',
      b: () =>
        'The tour has brought in a sample report for you. With your own reports: click the Copy for Echo Stoplight bookmark on your echo report, then press Paste here. Set up, at the top, shows how to add the bookmark.'
    },
    {
      on: () => G.show('simple', false),
      el: () => $('#slReq'),
      t: '2 and 3. Confirm, then check',
      b: 'For each report you choose Male or Female, turn on Contrast if it was used, and tick Confirmed de-identified data (done here for the sample). Then you press Check report. Everything is read in your browser; nothing is sent.'
    },
    {
      on: () => G.show('simple', false),
      el: q('#slRes .csimple'),
      t: '4. Measurements: Simplified analysis',
      b: 'Results open here: one line per structure, graded by fixed code with ASE algorithms. In this sample the LV wall thickness, LA size and aorta lines are abnormal. Details jumps to the values behind a line.'
    },
    {
      on: () => G.show('detailed', false),
      el: q('#slRes .cres'),
      t: '4. Measurements: Detailed analysis',
      b: 'Every value with its grade and the ASE range. ASE table opens the original guideline image. The two big buttons at the top: Edit measurements corrects a value and recalculates; Calculate other measurements works out values the report doesn’t give (dimensionless index, PISA, stroke volume, Qp/Qs and more). Neither changes your report.'
    },
    {
      on: () => G.show('stoplight', false),
      el: q('#slRtext'),
      t: '5. Stoplight',
      b: 'Your report text, coloured where it was compared with the measurements. Under each heading, one line gives the Simplified analysis for that structure, with abnormal readings in bold. Here the text says normal wall thickness, but the measurements give mild concentric LV hypertrophy: red. Red: definitely different. Yellow: unclear. Green: agrees. Grey: no measurement to compare. EchoGuide can make mistakes: always double-check.'
    },
    {
      on: () => G.show('stoplight', false),
      el: q('#slRes [data-rlopen]'),
      t: '5. Review each flagged item',
      b: () =>
        'This button lists the flagged items; clicking a coloured sentence shows the same for that sentence. If the text stands, press Accept as written. If it needs changing, Change statement lets you pick a proposed wording or type your own, and the item is checked again at once. Sentences you change are listed ' +
        (P() ? 'with the summary statements' : 'under the Stoplight') +
        ', section by section, to copy into your report. Nothing here changes your report.'
    },
    {
      when: P,
      on: () => G.show('stoplight', false),
      el: q('#slRes [data-approve]'),
      t: '5. Approve the text',
      b: 'When the text is right, approve it. The tour approves the sample for you on Next.'
    },
    {
      when: P,
      on: () => G.show('summary', true, true),
      el: q('#slPickHd'),
      t: '6. Add other findings',
      b: () =>
        'Before the summary statements: ' +
        (matchMedia('(pointer:coarse)').matches ? 'tap' : 'double-click') +
        ' any other sentence in the report text that you want in them, for example a finding the built-in reader doesn’t carry into the summary. It goes in as written, after the other findings, and the summary statements so far are shown beside it. Do it again to take it out.'
    },
    {
      when: P,
      on: () => G.show('summary', true),
      el: q('#slImpBox'),
      t: '6. Summary statements',
      b: () =>
        'Proposed from your approved text, in your own words, in the ASE 2025 summary order, with the findings you added. Drag ⋮⋮ to change the order, or drop one statement on another to put both on one line. Edit them, then copy them into your report yourself. Nothing here changes your report.'
    },
    {
      on: () => (P() ? G.show('summary', true) : G.show('stoplight', false)),
      el: () => $('#slReset'),
      t: 'Your turn',
      b: 'The sample stays open so you can explore every view. Reset clears it; then bring in your own report. Take the tour replays this; Help and setup has the details.'
    }
  ];
  /* /stoplight/ since Dec 9, 2026 (Atul: "create a brand new tour on the main page to walk through the UI"): the page has the
     reading workspace layout (src/stoplight-workspace.js), so it has its own steps. W shows or folds the report panel and
     opens the first flagged row. The physician page keeps the steps above. */
  const W = window.EchoSLWsGuide || null;
  const wsOn = (tab, approved, picking, contents, row) => () => {
    G.show(tab, !!approved, !!picking);
    if (W) {
      W.contents(!!contents);
      W.row(!!row);
    }
  };
  const tap = () => (matchMedia('(pointer:coarse)').matches ? 'tap' : 'double-click');
  /* Since Dec 15, 2026 the page opens on "Bring in report" as its own first step (src/stoplight-intake.js, body class bi):
     the step row replaces the tabs and the folded panel, and the tour's numbers follow the row (1 Bring in report,
     2 Measurements, 3 Findings, 4 Summary statements). Without that file the earlier steps and numbers are used. */
  const BI = document.body.classList.contains('bi');
  const num = (steps, tabs) => (BI ? steps : tabs);
  const WSTEPS = [
    {
      t: 'Welcome to Echo Stoplight',
      b: () =>
        'A short tour on a made-up sample report. Echo Stoplight checks an echo report’s text against EchoGuide’s grading of its measurements, shows where they differ, and proposes summary statements from the text you approve. For informational purposes only: a cross-check, not a diagnosis.' +
        (G.own() ? ' Starting the tour replaces what is in the boxes now with the sample (your own report is not changed).' : '')
    },
    {
      on: wsOn('simple', false, false, true),
      el: q('#slPaste'),
      t: '1. Bring in the report',
      b: 'The tour has brought in a sample report for you. With your own reports: click the Copy for Echo Stoplight bookmark on your echo report, then press Paste here. Set up, at the top, shows how to add the bookmark.'
    },
    {
      when: () => BI,
      on: wsOn('simple', false, false, true),
      el: q('.biboxes'),
      t: '1. See what came in',
      b: 'The two boxes fill the page so you can see what was pasted. Measurements: each line as a list, in the order pasted, with a line that is not used or not recognised tagged; Edit as text shows the lines themselves. Report text: the sections of your report. Nothing is graded on this step.'
    },
    {
      on: wsOn('simple', false, false, true),
      el: q(BI ? '.bibar' : '#slReq'),
      t: num('1. Confirm, then check', '2. Confirm, then check'),
      b: 'For each report you choose Male or Female, turn on Contrast if it was used, and tick Confirmed de-identified data (done here for the sample). Then you press Check report. Everything is read in your browser; nothing is sent.'
    },
    {
      when: () => BI,
      on: wsOn('simple'),
      el: q('#slSteps'),
      t: 'Four steps, left to right',
      b: 'Bring in report, Measurements, Findings, Summary statements. After a check the page moves on to Measurements. Step 1 takes you back to the two boxes, to see or change what was pasted. Summary statements opens once you approve the text.'
    },
    {
      when: () => !BI,
      on: wsOn('simple'),
      el: q('#slRes .wsstrip'),
      t: 'The report folds away',
      b: 'Once a report is checked, the left panel folds into this line so the results take the whole page. Show, beside Report brought in, brings the panel back on the left; Reset clears everything for the next report.'
    },
    {
      when: () => !BI,
      on: wsOn('simple'),
      el: q('#slRes .wstabs'),
      t: 'Three tabs, left to right',
      b: 'Measurements: what the calculator found. Findings: your report’s words beside the measurements. Summary statements: opens once you approve the text.'
    },
    {
      on: wsOn('simple'),
      el: q('#slRes .csimple'),
      t: num('2. Measurements: Simplified', '3. Measurements: Simplified'),
      b: 'Results open here: one line per structure, graded by fixed code with ASE algorithms. In this sample the LV wall thickness, LA size and aorta lines are abnormal. Details jumps to the values behind a line.'
    },
    {
      on: wsOn('detailed'),
      el: q('#slRes .cres'),
      t: num('2. Measurements: Detailed', '3. Measurements: Detailed'),
      b: 'The switch above the results changes to Detailed: every value with its grade and the ASE range. ASE table opens the original guideline image. Edit measurements corrects a value and recalculates; Calculate other measurements works out values the report doesn’t give. Neither changes your report.'
    },
    {
      on: wsOn('stoplight'),
      el: q('#slRes .wsgrid .wspanel'),
      t: num('3. Findings', '4. Findings'),
      b: 'One row per finding, always in the same order, starting with the left ventricle. Your report says: your own words. Measurements say: the calculator’s result. Rows that agree stay quiet; a red or yellow edge marks a difference. Red: definitely different. Yellow: unclear. Grey: nothing measured to compare. The chips at the top filter the list.'
    },
    {
      on: wsOn('stoplight', false, false, false, true),
      el: q('#slRes .wsx'),
      t: num('3. Open a row', '4. Open a row'),
      b: 'Click a row to open it. What you can do: Change statement (pick a proposed wording, choose a different grade, or type your own), Accept as written if the text stands, or Remove statement. The row is checked again at once. Under them, the ASE table and the measurements behind the result. A section with no measurement to compare is folded: click its title to open it. Nothing here changes your report.'
    },
    {
      on: wsOn('stoplight', false, false, false, true),
      el: q('#slRes .wstext'),
      t: num('3. The report text', '4. The report text'),
      b: 'Your report text stays beside the findings, coloured where it was compared. The open row’s sentence is outlined. Click any sentence to jump to its row.'
    },
    {
      on: wsOn('stoplight'),
      el: q('#slWsBar'),
      t: num('3. The review bar', '5. The review bar'),
      b: () =>
        num('Under the step row', 'Under the tabs') +
        ': how many flagged items are left, Previous and Next flagged item, and Accept as written. With a keyboard: J next, K previous, R accept, A approve. When the text is right, Approve text opens the summary statements. The tour approves the sample for you on Next.'
    },
    {
      on: wsOn('summary', true, true),
      el: q('#slPickHd'),
      t: num('4. Add other findings', '6. Add other findings'),
      b: () =>
        'Before the summary statements: ' +
        tap() +
        ' any other sentence in the report text that you want in them. It goes in as written, after the other findings, and the summary statements so far are shown beside it. Do it again to take it out.'
    },
    {
      on: wsOn('summary', true),
      el: q('#slImpBox'),
      t: num('4. Summary statements', '6. Summary statements'),
      b: 'Proposed from your approved text, in your own words, in the ASE 2025 summary order, with the findings you added. Drag ⋮⋮ to change the order, or drop one statement on another to put both on one line. Edit them, then copy them into your report yourself. Sentences you changed are listed below, section by section, to copy too. Nothing here changes your report.'
    },
    {
      on: wsOn('summary', true),
      el: q('#slRes [data-wsnew]'),
      t: 'Your turn',
      b: () =>
        'The sample stays open so you can explore every step. Reset clears it' +
        num(' and returns to step 1', '') +
        '; then bring in your own report. Take the tour replays this; Help has the details.'
    }
  ];
  if (W) document.body.classList.add('hastour');
  let TOUR = W ? WSTEPS : STEPS,
    tourI = -1,
    prevFocus = null,
    raf = 0;
  const E = {
    ov: $('#tourOv'),
    spot: $('#tourSpot'),
    card: $('#tourCard'),
    h: $('#tourH'),
    b: $('#tourB'),
    n: $('#tourN'),
    back: $('#tourBack'),
    next: $('#tourNext'),
    skip: $('#tourSkip')
  };
  const KEY = 'echoguide.slTourSeen';
  const target = s => {
    const el = s.el ? s.el() : null;
    return vis(el) ? el : null;
  };
  function place() {
    const s = TOUR[tourI];
    if (!s) return;
    const vw = innerWidth,
      vh = innerHeight,
      card = E.card,
      pad = 8,
      gap = 14;
    const el = target(s);
    card.classList.remove('centered', 'sheet');
    if (!el) {
      E.spot.hidden = true;
      card.classList.add('centered');
      card.style.left = card.style.top = '';
      return;
    }
    const r = el.getBoundingClientRect();
    const top = Math.max(r.top - pad, 4),
      bottom = Math.min(r.bottom + pad, vh - 4),
      left = Math.max(r.left - pad, 4),
      right = Math.min(r.right + pad, vw - 4);
    E.spot.hidden = false;
    Object.assign(E.spot.style, {
      top: top + 'px',
      left: left + 'px',
      width: Math.max(0, right - left) + 'px',
      height: Math.max(0, bottom - top) + 'px'
    });
    if (vw < 640) {
      card.classList.add('sheet');
      card.style.left = card.style.top = '';
      return;
    }
    const cw = card.offsetWidth,
      ch = card.offsetHeight;
    const cx = x => Math.min(Math.max(x, 12), vw - cw - 12),
      cy = y => Math.min(Math.max(y, 12), vh - ch - 12);
    let x, y;
    if (bottom + gap + ch <= vh - 12) {
      y = bottom + gap;
      x = cx(left);
    } else if (top - gap - ch >= 12) {
      y = top - gap - ch;
      x = cx(left);
    } else if (right + gap + cw <= vw - 12) {
      x = right + gap;
      y = cy(top + 20);
    } else if (left - gap - cw >= 12) {
      x = left - gap - cw;
      y = cy(top + 20);
    } else {
      card.classList.add('sheet');
      card.style.left = card.style.top = '';
      return;
    }
    card.style.left = x + 'px';
    card.style.top = y + 'px';
  }
  const queue = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(place);
  };
  function show(i) {
    tourI = i;
    const s = TOUR[i];
    if (s.on) {
      try {
        s.on();
      } catch (e) {}
    }
    E.h.textContent = s.t;
    E.b.textContent = typeof s.b === 'function' ? s.b() : s.b;
    E.n.textContent = i === 0 ? '' : i + ' of ' + (TOUR.length - 1);
    E.back.hidden = i === 0;
    E.next.textContent = i === 0 ? 'Start tour' : i === TOUR.length - 1 ? 'Done' : 'Next';
    E.skip.textContent = i === 0 ? 'Skip' : 'Skip tour';
    const el = target(s);
    if (el && getComputedStyle(el).position !== 'fixed' && !el.closest('header')) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - (innerWidth < 640 ? 230 : 20))
        el.scrollIntoView({ block: innerWidth < 640 || r.height > innerHeight - 120 ? 'start' : 'center', behavior: 'smooth' });
    }
    place();
    setTimeout(place, 350);
    setTimeout(place, 700);
    E.next.focus();
  }
  function openTour() {
    const h = $('#slHelp');
    if (h && !h.hidden) {
      const x = $('#slHelpX');
      if (x) x.click();
    }
    TOUR = (W ? WSTEPS : STEPS).filter(s => !s.when || s.when());
    prevFocus = document.activeElement;
    E.ov.hidden = false;
    document.body.classList.add('touring');
    show(0);
  }
  function closeTour() {
    store.set(KEY, '1');
    store.set('echoguide.slSeen', '1');
    E.ov.hidden = true;
    document.body.classList.remove('touring');
    tourI = -1;
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
  }
  let busy = false;
  E.next.addEventListener('click', () => {
    if (busy) return;
    if (tourI >= TOUR.length - 1) {
      closeTour();
      return;
    }
    if (tourI !== 0) {
      show(tourI + 1);
      return;
    }
    // Start tour: load and check the sample first, so every step has real results to point at
    busy = true;
    E.next.textContent = 'Loading the sample\u2026';
    const done = () => {
      busy = false;
      if (tourI === 0) show(1);
    };
    Promise.resolve()
      .then(() => G.sample())
      .then(done, done);
  });
  E.back.addEventListener('click', () => {
    if (tourI > 0) show(tourI - 1);
  });
  E.skip.addEventListener('click', closeTour);
  $('#slTourBtn').addEventListener('click', openTour);
  addEventListener('resize', () => {
    if (tourI >= 0) queue();
  });
  addEventListener(
    'scroll',
    () => {
      if (tourI >= 0) queue();
    },
    { passive: true }
  );
  document.addEventListener(
    'keydown',
    e => {
      if (tourI < 0) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeTour();
        return;
      }
      if (e.key === 'ArrowRight' && !/INPUT|TEXTAREA/.test(e.target.tagName)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        E.next.click();
        return;
      }
      if (e.key === 'ArrowLeft' && !/INPUT|TEXTAREA/.test(e.target.tagName) && tourI > 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
        E.back.click();
        return;
      }
      if (e.key === 'Tab') {
        const f = [...E.card.querySelectorAll('button')].filter(b => !b.hidden);
        const k = f.indexOf(document.activeElement);
        if (e.shiftKey && k <= 0) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && (k === f.length - 1 || k < 0)) {
          e.preventDefault();
          f[0].focus();
        }
      }
    },
    true
  );
  // first visit: wait a moment after the page is drawn
  // the tour waits for the terms to be agreed (Atul, Nov 26)
  // Dec 4 (Atul): the setup box comes first on a first visit; it offers the tour itself, so the tour doesn't open on top of it
  const first = () => {
    if (store.get(KEY) !== '1' && !(window.EchoSLSetup && EchoSLSetup.pending())) setTimeout(openTour, 700);
  };
  if (window.EchoTerms) EchoTerms.onAgree(first);
  else first();
})();
