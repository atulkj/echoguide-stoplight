/* ---------- first-visit guided tour (same design as CV Guidelines and the Lipid Decision Tool) ---------- */
(function () {
  const vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const click = () => (matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Click' : 'Tap');
  // Dec 3, 2026 (Atul): the calculator is Stoplight's "Calculate other measurements" pop-up; full grading lives in Echo Stoplight
  const STEPS = [
    {
      t: 'Welcome to EchoGuide',
      b: 'A 30-second tour. EchoGuide keeps the original ASE reference tables one click away. Its echo calculator works out standard echo formulas, and Echo Stoplight grades a full set of measurements.'
    },
    {
      el: () => $('#ocBar'),
      t: 'The echo calculator',
      b: () =>
        click() +
        ' here, or Calculator at the top, then type what to calculate (for example “PISA radius 0.9 cm, MR regurgitant volume”) or choose from the list. Everything stays in your browser. Fixed formulas do the maths, each result shows its formula with your numbers, and a result with an ASE table shows how that value grades on it.'
    },
    {
      el: () => $('#askbar a.askbar'),
      t: 'Echo Stoplight',
      b: 'To grade a full set of measurements (every chamber, the ASE valve flowcharts and the diastolic chart), or to check a report’s text against them, download Echo Stoplight: one file you open in your own browser, which sends nothing anywhere. Don’t enter patient-identifying information.'
    },
    {
      el: () => $('main .search'),
      t: 'Find a reference table',
      b: 'Type to filter the tables, for example RV, aortic or PPM. Press / to jump here.'
    },
    {
      el: () => $('#chips'),
      t: 'Narrow it down',
      b: 'Filter by chambers, native or prosthetic valves, or by a single valve. List and Cards (next to the search box) switch between the compact list and picture cards.'
    },
    {
      el: () => $('#list .row') || $('#list .card'),
      t: 'Open a table',
      b: () =>
        matchMedia('(hover:hover) and (pointer:fine)').matches
          ? 'Click a topic to open the original ASE table full-screen; hover over a row for a quick preview. In the viewer, ← → flips through every table, click zooms, and Esc closes.'
          : 'Tap a topic to open the original ASE table full-screen. Swipe to flip through every table, and tap the image to zoom.'
    },
    {
      el: () => $('header.top nav'),
      t: 'Our other tools',
      b: 'Echo Stoplight opens its download page; CV Guidelines and the Lipid Decision Tool open in a new tab. About has the disclaimer.'
    },
    { el: () => $('#tourBtn'), t: 'Replay any time', b: 'Open this tour again from How to use.' }
  ];
  let TOUR = STEPS,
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
  const KEY = 'echoguide.tourSeen';
  const mark = () => store.set(KEY, '1');
  const seen = () => store.get(KEY) === '1';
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
    E.h.textContent = s.t;
    E.b.textContent = typeof s.b === 'function' ? s.b() : s.b;
    E.n.textContent = i === 0 ? '' : i + ' of ' + (TOUR.length - 1);
    E.back.hidden = i === 0;
    E.next.textContent = i === 0 ? 'Start tour' : i === TOUR.length - 1 ? 'Done' : 'Next';
    E.skip.textContent = i === 0 ? 'Skip' : 'Skip tour';
    const el = target(s);
    if (el && getComputedStyle(el).position !== 'fixed' && !el.closest('#slOc, header')) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - (innerWidth < 640 ? 230 : 20))
        el.scrollIntoView({ block: innerWidth < 640 ? 'start' : 'center', behavior: 'smooth' });
    }
    place();
    setTimeout(place, 350);
    setTimeout(place, 700);
    E.next.focus();
  }
  function openTour() {
    if ($('#viewer').classList.contains('on')) close(); // viewer
    if (window.EchoCalcPop && $('#slOc') && !$('#slOc').hidden) EchoCalcPop.close();
    if (typeof hidePeek === 'function') hidePeek();
    TOUR = STEPS.filter(s => !s.when || s.when());
    prevFocus = document.activeElement;
    E.ov.hidden = false;
    document.body.classList.add('touring');
    show(0);
  }
  function closeTour() {
    mark();
    E.ov.hidden = true;
    document.body.classList.remove('touring');
    tourI = -1;
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
  }
  E.next.addEventListener('click', () => {
    if (tourI >= TOUR.length - 1) closeTour();
    else show(tourI + 1);
  });
  E.back.addEventListener('click', () => {
    if (tourI > 0) show(tourI - 1);
  });
  E.skip.addEventListener('click', closeTour);
  $('#tourBtn').addEventListener('click', openTour);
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
      if (e.key === '/') {
        e.stopImmediatePropagation();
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
  if (!seen() && !location.hash) setTimeout(openTour, 400);
})();
