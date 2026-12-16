/* Echo Stoplight, "Bring in report" as its own first step (Atul, Dec 15, 2026: "it's hard to see what is pasted… what if it was a
   whole page for bringing in report so it went bring in report > simple > findings > summary… and then when you hit show report it
   just goes back a step"; he chose layout B on the card: the measurements as a list). echoguide.ca/stoplight/reading/ only, the
   unlisted test page. Loaded with src/stoplight-workspace.js, before src/stoplight.js; the workspace calls window.EchoSLIntake(P, W)
   when present and uses its hooks (on, show, afterRender, inputs, checked, hint).
   What it changes, and only on this page:
   - a row of steps above everything: Bring in report > Measurements > Findings > Summary statements (it replaces the workspace's
     tabs and its "[Show]" link: going back to step 1 shows the report);
   - step 1 fills the page: the page's own controls in one row (Paste, Male / Female, Contrast, Confirmed de-identified data, Check
     report, Reset) and the two boxes below it, large;
   - the Measurements box shows the pasted lines as a list, label, value and unit as written in the reporting app, with "Edit as
     text" for the lines themselves. Display only: the list is what calc/structured.js and calc/freetext.js read from the box, the
     same two readers Check report uses. Nothing is graded, checked for units or sent on this step.
   This file only moves the page's own elements (same ids, same handlers) and draws the step row and the list. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s),
    B = document.body,
    inp = $('.inputs'),
    meas = $('#slMeas'),
    text = $('#slText');
  if (!inp || !meas || !text) return;
  const el = (tag, cls, html) => {
    const d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html) d.innerHTML = html;
    return d;
  };
  B.classList.add('bi', 'bi-in');

  /* ---------- the layout: the step row, the control row, the two boxes ---------- */
  const steps = el('nav', 'bisteps');
  steps.id = 'slSteps';
  steps.setAttribute('aria-label', 'Steps');
  inp.parentNode.insertBefore(steps, inp);

  // the quiet links at the right of the step row, on step 1 only
  const links = el('div', 'bilinks'),
    oc = $('#slOcBtn');
  links.append($('.step1links'));
  oc.className = 'linkbtn';
  links.firstChild.append(' · ', oc);
  steps.append(links); // in the page from the start: src/stoplight.js binds the sample button when it loads

  const bar = el('div', 'bibar'),
    gPaste = el('div', 'bigrp bipaste'),
    gConf = el('div', 'bigrp biconf'),
    gGo = el('div', 'bigrp bigo'),
    goRow = $('#slGo').parentNode,
    next = el('button', 'vbtn primary'),
    note = el('div', 'binote'),
    said = el('div', 'bisaid');
  next.type = 'button';
  next.id = 'slNext';
  next.hidden = true;
  goRow.insertBefore(next, $('#slReset'));
  gPaste.append($('#slPaste'));
  gConf.append($('#slReq'));
  gGo.append(goRow);
  note.append($('#slHint'), said);
  bar.append(gPaste, el('div', 'bidiv'), gConf, gGo, note);

  const box = (cls, label, empty) => {
    const b = el('div', 'bibox ' + cls),
      hd = el('div', 'bihd'),
      cnt = el('span', 'bicnt');
    cnt.setAttribute('aria-live', 'polite');
    hd.append(label, cnt);
    b.append(hd);
    return { b, cnt, empty: el('div', 'biempty', empty) };
  };
  const M = box('bimeas', $('label[for=slMeas]'), '<b>Measurements</b>They appear here when you press Paste.'),
    T = box(
      'bitext',
      $('label[for=slText]'),
      '<b>Report text</b>It appears here when you press Paste. Or click in a box and press Ctrl+V.<br>Don’t include names, dates of birth, record numbers or other identifiers.'
    ),
    list = el('div', 'bilist');
  list.id = 'slMeasList';
  list.tabIndex = 0;
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Measurements as read from the pasted lines');
  M.b.append(meas, list, M.empty);
  T.b.append(text, T.empty);
  const boxes = el('div', 'biboxes');
  boxes.append(M.b, T.b);
  const keep = [$('#slMsg'), $('#slPhi'), inp.querySelector('.foot')];
  inp.textContent = ''; // the numbered headings of the side panel go: the step row carries the numbers now
  inp.append(bar, keep[0], keep[1], boxes, keep[2]);

  // the boxes get a green edge while the Paste button says "✓ Received" (since Dec 16: until Check report, Reset or empty boxes)
  const paste = $('#slPaste');
  new MutationObserver(() => B.classList.toggle('bi-got', paste.classList.contains('got'))).observe(paste, {
    attributes: true,
    attributeFilter: ['class']
  });

  /* ---------- the Measurements box as a list ---------- */
  // raw: the reader is typing in the box, or pressed "Edit as text": the lines stay as text until "Show as a list" or the next
  // report. A paste (the button, Ctrl+V in a box, the sample) shows the list again.
  let raw = false;
  meas.addEventListener('input', e => {
    if (e.isTrusted) raw = true;
  });
  document.addEventListener(
    'click',
    e => {
      if (e.target.closest('#slPaste, #slSample, [data-sample], #slReset')) raw = false;
    },
    true
  );
  for (const b of [meas, text])
    b.addEventListener(
      'paste',
      () => {
        if (!meas.value.trim()) raw = false;
      },
      true
    );

  window.EchoSLIntake = function (P, W) {
    const { S, esc, render, view, PX, RT } = P,
      ST = window.EchoStructured,
      FT = window.EchoFreeText,
      INPUTS = (window.EchoData || {}).inputs || [];
    S.wsIn = true; // on step 1 (always, while no report is checked)
    const on = () => !S.res || !!S.wsIn;

    // every line the two readers take from the box, in the order of the box: export and IntelliSpace lines, then typed lines
    function rowsOf(st) {
      const rows = [],
        have = new Set();
      if (st && st.structured)
        for (const b of st.blocks) {
          if (b.status === 'blank') continue;
          if (b.status === 'used') have.add(b.id);
          rows.push({
            label: b.label,
            raw: b.raw == null ? '' : String(b.raw),
            unit: b.unit || '',
            k: b.status === 'used' ? 'used' : b.status === 'unknown' ? 'unk' : 'off',
            why:
              b.status === 'used'
                ? ''
                : b.status === 'unknown'
                  ? 'Not recognised: you can match it in Detailed analysis after the check'
                  : b.why || 'Not used'
          });
        }
      const ft = FT ? FT.read(st && st.structured ? st.remainder : meas.value, INPUTS) : { values: [], unknown: [] };
      for (const v of ft.values) {
        const dup = have.has(v.id);
        have.add(v.id);
        rows.push({
          label: v.label,
          raw: String(v.value),
          unit: v.unit || '',
          k: dup ? 'off' : 'used',
          why: dup ? 'Not used: this measurement was already read from an earlier line' : v.note || ''
        });
      }
      for (const u of ft.unknown)
        if (!/^(bp|blood pressure|target hr|mets)\b/i.test(u.label))
          rows.push({
            label: u.label,
            raw: String(u.raw),
            unit: u.unit || '',
            k: 'unk',
            why: 'Not recognised: you can match it in Detailed analysis after the check'
          });
      return rows;
    }
    const put = (node, h) => {
      if (node._h === h) return;
      node.innerHTML = h;
      node._h = h;
    };
    // called from sync() in src/stoplight.js whenever a box, Male / Female, Contrast or the tick changes
    function inputs(mb) {
      const mv = meas.value.trim(),
        tv = text.value.trim();
      M.b.classList.toggle('full', !!mv);
      T.b.classList.toggle('full', !!tv);
      if (!mv) raw = false;
      const rows = mv ? rowsOf(mb || (ST ? ST.parse(meas.value) : null)) : [],
        n = k => rows.filter(r => r.k === k).length,
        asList = rows.length > 0 && !raw;
      M.b.classList.toggle('list', asList);
      put(
        M.cnt,
        !mv
          ? ''
          : (n('used')
              ? `<span class="ok">✓ ${n('used')} value${n('used') > 1 ? 's' : ''} read</span>`
              : '<span class="warn">No measurement read yet</span>') +
              (n('off')
                ? `<span title="Duplicates, stress data, another method of the same measurement, or shown only">${n('off')} not used</span>`
                : '') +
              (n('unk') ? `<span class="warn">${n('unk')} not recognised</span>` : '') +
              (rows.length
                ? `<button type="button" class="linkbtn" data-biraw aria-pressed="${!asList}">${asList ? 'Edit as text' : 'Show as a list'}</button>`
                : '')
      );
      put(
        list,
        asList
          ? `<div class="bigrid">${rows
              .map(
                r =>
                  `<div class="biv ${r.k}"${r.why ? ` title="${esc(r.why)}"` : ''}><span>${esc(r.label)}</span><b>${esc(r.raw)}</b><small>${esc(r.unit)}</small>${r.k === 'used' ? '' : `<em>${r.k === 'unk' ? 'not recognised' : 'not used'}</em>`}</div>`
              )
              .join(
                ''
              )}</div><p class="bifoot">As read from the pasted lines, in their order. Nothing is graded on this step. <b>Edit as text</b> shows the lines themselves.</p>`
          : ''
      );
      const ns = tv ? RT.sections(text.value).filter(s => s.head).length : 0;
      put(
        T.cnt,
        !tv
          ? ''
          : `<span class="ok">✓ ${ns ? `${ns} section${ns > 1 ? 's' : ''}` : 'Text in'}</span><span>${text.value.length.toLocaleString()} characters</span>`
      );
      state();
    }
    M.cnt.addEventListener('click', e => {
      if (!e.target.closest('[data-biraw]')) return;
      raw = !raw;
      inputs();
      if (raw) meas.focus();
    });

    /* ---------- the step row ---------- */
    const NAME = { simple: 'Measurements', detailed: 'Measurements', stoplight: 'Findings', summary: 'Summary statements' };
    function stepsHtml() {
      const has = !!S.res,
        at = on() ? 'in' : S.tab === 'detailed' ? 'simple' : S.tab,
        ok = has && PX.approved(),
        nf = has ? view(S.res.ck).rows.filter(W.isFlag).length : 0;
      const b = (n, k, label, dis) =>
        `<button type="button" data-bistep="${k}" class="${at === k ? 'on' : ''}${k === 'in' && has ? ' done' : ''}"${at === k ? ' aria-current="step"' : ''}${dis ? ` disabled title="${dis}"` : ''}><i>${k === 'in' && has && at !== 'in' ? '✓' : n}</i><span>${label}</span></button>`;
      const chev = '<span class="bichev" aria-hidden="true">›</span>',
        first = 'Bring in a report and press Check report first';
      return (
        b(1, 'in', 'Bring in report') +
        chev +
        b(2, 'simple', 'Measurements', has ? '' : first) +
        chev +
        b(3, 'stoplight', `Findings${nf && at !== 'stoplight' ? `<span class="wscnt">${nf} flagged</span>` : ''}`, has ? '' : first) +
        chev +
        b(
          4,
          'summary',
          `${ok ? '<span class="tok">✓</span> ' : ''}Summary statements`,
          !has ? first : ok ? '' : 'Approve the text on Findings first'
        )
      );
    }
    // what the control row says under its buttons, and its buttons once a report is checked
    function state() {
      const has = !!S.res,
        go = $('#slGo'),
        gl = has ? 'Check again' : 'Check report →';
      B.classList.toggle('bi-has', has);
      B.classList.toggle('bi-stale', has && !!S.stale);
      if (go.textContent !== gl) go.textContent = gl;
      next.hidden = !has;
      const nl = `${NAME[S.tab] || 'Measurements'} →`;
      if (next.textContent !== nl) next.textContent = nl;
      const hint = $('#slHint').textContent.trim();
      put(
        said,
        hint
          ? ''
          : has && S.stale
            ? '<span class="warn">Changed since the check. Press Check again to update the results.</span>'
            : has
              ? '<span class="ok">✓ Checked. To change the report, edit a box and press Check again.</span>'
              : 'Read in your browser. Nothing is sent or stored.'
      );
    }
    function afterRender() {
      if (!S.res) S.wsIn = true;
      const here = on();
      B.classList.toggle('bi-in', here);
      const h = stepsHtml();
      if (steps._h !== h) {
        links.remove();
        steps.innerHTML = h;
        steps._h = h;
      }
      if (here && !links.parentNode) steps.append(links);
      if (!here && links.parentNode) links.remove();
      state();
    }
    function show(yes) {
      if (!S.res) return;
      S.wsIn = !!yes;
      S.spop = null;
      S.sedit = false;
      render();
      window.scrollTo({ top: 0 });
    }
    steps.addEventListener('click', e => {
      const b = e.target.closest('[data-bistep]');
      if (!b || b.disabled) return;
      if (b.dataset.bistep === 'in') return show(true);
      S.tab = b.dataset.bistep;
      show(false);
    });
    next.addEventListener('click', () => show(false));

    return {
      on,
      show,
      afterRender,
      inputs,
      // Check report moves on to Measurements (go() in src/stoplight.js sets the tab and draws the results)
      checked: () => {
        S.wsIn = false;
      },
      // the hint under the buttons no longer names the side panel's step numbers
      hint: t => t.replace(/ \(step \d\)/g, '')
    };
  };
})();
