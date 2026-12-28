/* Echo Stoplight page (Atul, Nov 24, 2026). echoguide.ca/stoplight/
   Measurements: read in the browser by the report-export reader (calc/structured.js); typed measurement lines are read in the browser too (calc/freetext.js), with no AI.
   Report text: the built-in reader (calc/reader4/) reads what it can here; sentences it can't read are listed as not read.
   Everything runs in the browser: nothing from the report is sent anywhere.
   Comparison and colours: fixed code (calc/stoplight.js) against EchoGuide's own grades (calc/engine.js, calc/summary.js). */
(function () {
  'use strict';
  // Atul (Nov 26): the terms of use before anything else on Echo Stoplight
  EchoTerms.setup({
    leave: 'Leave',
    onLeave: () => {
      location.href = window.EchoLocal ? window.EchoLocal.home : '/';
    }
  });
  if (!EchoTerms.agreed()) EchoTerms.open();
  // data written by src/build.py into js/data/stoplight-data.js: calculator inputs and reference tables, the sample report,
  // the two bookmarks and the list of ASE images
  const D = window.EchoData,
    INPUTS = D.inputs,
    REF = D.ref,
    SAMPLE = D.sample,
    IMAGES = D.images;
  const byId = Object.fromEntries(INPUTS.map(i => [i.id, i]));
  const RT = window.EchoReportText,
    SL = window.EchoStoplight,
    ST = window.EchoStructured,
    PH = window.EchoReader2,
    CO = window.EchoCorrections,
    MT = window.EchoMatch,
    TV = window.EchoTreated; // valves that the text says were replaced or repaired (calc/treated-valves.js)
  const $ = s => document.querySelector(s);
  /* Atul (Nov 30): Stoplight shows lengths in millimetres, like Cerebrum (values stay in cm inside the calculator).
     A real space separates number and unit, so double-clicking the number copies only the number. */
  const MMU = { cm: 'mm', 'cm/m²': 'mm/m²' };
  const toMM = it => MMU[it.unit] && !/vti|height/i.test(it.id || '');
  const decs = t => {
    const m = /\.(\d+)/.exec(String(t));
    return m ? m[1].length : 0;
  };
  const x10 = t => {
    const v = Number(String(t).replace(',', '.')) * 10,
      d = Math.max(0, decs(t) - 1);
    return isFinite(v) ? v.toFixed(d) : String(t);
  };
  const dispVal = it => (toMM(it) ? { shown: x10(it.shown), unit: MMU[it.unit] } : { shown: it.shown, unit: it.unit });
  // lengths written in cm inside text (ranges, details, reasons): "3.8–5.2 cm" → "38–52 mm"; not velocities, areas, VTIs or heights
  const mmText = str =>
    String(str == null ? '' : str).replace(
      /(\d+(?:\.\d+)?)(\s*[–-]\s*)?(\d+(?:\.\d+)?)?\s?cm(\/m[²2])?(?![\w/²])/g,
      (all, a, dash, b, per, off, whole) => {
        const before = whole.slice(Math.max(0, off - 24), off),
          refused = whole.startsWith(' (believable range', off + all.length); // a refused length can be any size
        if (/vti|height|velocity time/i.test(before) || (!refused && (Number(a) >= 20 || (b && Number(b) >= 20)))) return all;
        return `${x10(a)}${b ? dash + x10(b) : ''} mm${per ? '/m²' : ''}`;
      }
    );
  const esc = s =>
    String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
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
  const LIVE = /^(www\.)?echoguide\.ca$|\.netlify\.app$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
  // A standalone copy opened as a local file (tools/release/standalone.py) sets window.EchoLocal: where its main page
  // and its images are, so nothing is loaded from echoguide.ca.
  const LOCAL = window.EchoLocal || null;
  const SITE = LOCAL ? LOCAL.home : LIVE ? '/' : 'https://echoguide.ca/';
  if (!LIVE) $('#slHome').href = SITE;
  /* Two pages share this file (Atul, Dec 3–4, 2026). /stoplight/ (sonographer) ends at the Stoplight. /stoplight/physician/
     (unlisted, the sandbox for new features) also loads src/stoplight-physician.js first, which adds Approve text → Add other
     findings → Summary statements. PX is that file's hooks, or null on /stoplight/. */
  let PX = null;
  // /stoplight/reading/ (Atul, Dec 8, 2026; unlisted test page): the physician page plus src/stoplight-workspace.js, which lays the
  // Stoplight out as a findings table (WS is that file's hooks, or null on every other page)
  let WS = null;
  // the ESC/EACTS AS flowchart's LVEF ≥50% / <50% step (Atul, Dec 16, 2026): src/stoplight-efstep.js, reading test page only
  const EF = window.EchoSLEfStep || null;
  const C = { red: 'Definitely different', yellow: 'Unclear', green: 'Agrees', grey: 'No measurement to compare' };
  const S = {
    sex: null,
    contrast: false,
    values: {},
    src: {},
    statements: null,
    dropped: 0,
    textRead: null,
    res: null,
    tab: 'stoplight',
    phiOk: new Set(),
    resolved: new Set(),
    graded: new Map(), // (Dec 8) finding key → the grade the reader chose in Change grade, and the sentences it wrote
    fixGrade: null,
    notes: [],
    stale: false,
    measInfo: null
  };

  /* ---------- inputs and requirements ---------- */
  const meas = $('#slMeas'),
    text = $('#slText');
  function phiHits() {
    const out = [];
    for (const [box, name] of [
      [meas, 'Measurements'],
      [text, 'Report text']
    ])
      for (const h of RT.phi(box.value)) if (!S.phiOk.has(h.kind + '|' + h.text)) out.push(Object.assign({ box, name }, h));
    return out;
  }
  function renderPhi() {
    const hits = phiHits(),
      el = $('#slPhi');
    if (!hits.length) {
      el.innerHTML = '';
      return hits;
    }
    // Atul, Dec 9, 2026: an item that blocks keeps Check report off until it is removed or marked; a date away from a birth
    // label is listed and does not block; "None of these are identifiers" clears the whole list in one click
    const nb = hits.filter(h => h.block).length,
      one = hits.length === 1;
    el.innerHTML = `<div class="phi${nb ? '' : ' soft'}"><b>${one ? 'This might identify the patient' : `These ${hits.length} might identify the patient`}.</b> ${
      nb
        ? `Check report is off until ${one ? 'it is' : 'each one is'} removed or marked as not an identifier${nb < hits.length ? ' (a date marked listed only can stay)' : ''}.`
        : `${one ? 'It is a date and does' : 'They are dates and do'} not stop the check. Remove ${one ? 'it' : 'them'} if ${one ? 'it identifies' : 'they identify'} the patient.`
    }
      <ul>${hits.map((h, i) => `<li><code title="${esc(h.text)}">${esc(h.text)}</code><span class="k">${esc(h.kind)}${h.block ? '' : ' · listed only'}</span><button type="button" data-phi-rm="${i}">Remove</button><button type="button" data-phi-ok="${i}">Not an identifier</button></li>`).join('')}</ul>
      <button type="button" class="phiall" data-phi-all>${one ? 'This is not an identifier' : 'None of these are identifiers'}</button></div>`;
    el._hits = hits;
    return hits;
  }
  $('#slPhi').addEventListener('click', e => {
    const hits = $('#slPhi')._hits || [];
    const rm = e.target.closest('[data-phi-rm]'),
      ok = e.target.closest('[data-phi-ok]');
    if (rm) {
      const h = hits[Number(rm.dataset.phiRm)];
      if (h) {
        const v = h.box.value,
          before = v.slice(0, h.start);
        // the whole flagged text goes, as shown in the list (a label with its value since Dec 10, 2026); no leading space is left
        let after = v.slice(h.end);
        if (/(^|\n)$/.test(before)) after = after.replace(/^[ \t]+/, '');
        h.box.value = (before + after).replace(/[ \t]{2,}/g, ' ');
        followed('page', h.box);
        changed(h.box === text);
      }
    }
    if (e.target.closest('[data-phi-all]')) {
      for (const h of hits) S.phiOk.add(h.kind + '|' + h.text);
      changed(false);
    }
    if (ok) {
      const h = hits[Number(ok.dataset.phiOk)];
      if (h) {
        S.phiOk.add(h.kind + '|' + h.text);
        changed(false);
      }
    }
  });
  function missing() {
    const m = [];
    if (!meas.value.trim() && !text.value.trim()) m.push('bring in a report (step 1)');
    if (S.sex !== 'M' && S.sex !== 'F') m.push('choose Male or Female');
    if (!$('#slDeid').checked) m.push('tick Confirmed de-identified data');
    if (phiHits().some(h => h.block)) m.push('remove the possible identifiers listed below, or mark them as not identifiers');
    return m;
  }
  // Atul (Dec 1): the hint follows the numbered steps and names only what is still missing
  function hintText(m) {
    const one = m.filter(x => /step 1/.test(x)),
      two = m.filter(x => /^(choose|tick)/.test(x)),
      rest = m.filter(x => !one.includes(x) && !two.includes(x));
    const parts = one.concat(two.length ? [(one.length ? 'then ' : '') + two.join(' and ') + ' (step 2)'] : [], rest);
    const s = 'To check the report: ' + parts.join(', ') + '.';
    return WS && WS.hint ? WS.hint(s) : s; // the reading page's Bring in report step has no numbered side panel
  }
  function sync() {
    const m = missing();
    $('#slGo').disabled = m.length > 0;
    $('#slHint').textContent = m.length ? hintText(m) : '';
    $('#slReset').disabled = !(meas.value.trim() || text.value.trim() || S.sex || $('#slDeid').checked || S.res || S.contrast);
    const n = text.value.length,
      c = $('#slCount');
    c.textContent = n ? `${n.toLocaleString()} characters` : '';
    c.classList.remove('over');
    const mb = meas.value.trim() ? ST.parse(meas.value) : null;
    $('#slMeasN').textContent = mb && mb.structured ? `${mb.used.length} values` : '';
    document.querySelectorAll('.pick button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.pick === S.sex)));
    const cb = $('#slContrast');
    cb.setAttribute('aria-pressed', String(!!S.contrast));
    cb.textContent = S.contrast ? 'Contrast ✓' : 'Contrast';
    if (WS && WS.inputs) WS.inputs(mb); // the reading page's Bring in report step: the boxes' counts and the measurements list
  }
  // Dec 25, 2026 (Atul's yes to "Before and after", card 12): one patient's edits never pass to the next report. Each box is followed from
  // one check to the next, so that a report typed or pasted over the last one is known as another one, whatever its words
  // (follow() in calc/reporttext.js).
  let held = [],
    sel = null; // what is selected in a box that is about to change: dictation software can put a whole report over it in one go
  const hold = () => (held = [meas, text].filter(b => b.value.trim()).map(b => ({ b, f: RT.follow(b.value) })));
  const followed = (how, box) => held.forEach(h => (!box || h.b === box ? h.f.change(h.b.value, how) : 0));
  const selected = box => {
    sel = { box, from: box.selectionStart, to: box.selectionEnd };
    setTimeout(() => (sel = null)); // the change itself comes at once, or not at all
  };
  for (const box of [meas, text]) {
    box.addEventListener('beforeinput', () => selected(box));
    box.addEventListener('input', e => {
      const back = /^history/.test(e.inputType || ''),
        seen = !!sel && sel.box === box;
      if (seen && !back) held.forEach(h => (h.b === box ? h.f.replace(sel.from, sel.to) : 0));
      followed(back ? 'back' : seen ? '' : 'unseen', box);
      sel = null;
    });
  }
  // Pre-submission review C1 (Atul, Dec 13, 2026: "c1 c2 i agree"): typing in the Measurements box after a check marks the
  // results out of date too, like the report text (S.staleMeas; cleared by the next Check report, a new report and Reset).
  // Edits made in Detailed analysis recalculate at once and never touch the box, so they are not out of date.
  function changed(textChanged) {
    followed('unseen');
    renderPhi();
    if (!meas.value.trim() && !text.value.trim()) unpasted();
    const tCh = textChanged && S.res && text.value !== S.textRead,
      mCh = !!S.res && S.measRead != null && meas.value !== S.measRead && !S.staleMeas;
    if (tCh || mCh) {
      S.stale = true;
      if (mCh) S.staleMeas = true;
      if (PX) PX.reset();
      render();
    }
    sync();
  }
  function staleBox() {
    if (!S.stale) return '';
    const what = S.staleMeas
      ? S.textRead != null && text.value !== S.textRead
        ? 'The measurements and the report text have'
        : 'The measurements have'
      : 'The report text has';
    return `<div class="unreadbox"><b>${what} changed since ${S.staleMeas ? 'they were' : 'it was'} checked.</b> Press Check report again to update the results.</div>`;
  }
  /* Size limit (code review, Dec 5, 2026): an echo report is a few thousand characters. Very long runs of blank space are
     collapsed and anything over MAXC characters is not brought in, so a huge paste can't freeze the page. */
  const MAXC = 60000;
  const tidy = t =>
    String(t || '')
      .replace(/[ \t]{200,}/g, ' ')
      .replace(/(?:\r?\n){20,}/g, '\n\n');
  const TOO_LONG = `That is too long for Echo Stoplight (over ${MAXC.toLocaleString('en-CA')} characters). Bring in one echo report at a time.`;
  function fits(t) {
    if (t.length > MAXC * 20) return (msg(TOO_LONG, true), null);
    const tt = tidy(t);
    if (tt.length > MAXC) return (msg(TOO_LONG, true), null);
    if ($('#slMsg').textContent === TOO_LONG) msg(''); // an earlier "too long" message no longer applies
    return tt;
  }
  // Atul (Nov 24): one paste. A bookmark paste (with its "=== Report text" line) into either box is split into both boxes.
  for (const box of [meas, text])
    box.addEventListener('paste', e => {
      const t = (e.clipboardData || window.clipboardData) && (e.clipboardData || window.clipboardData).getData('text');
      if (!t) return;
      const tt = fits(t);
      if (tt == null) return e.preventDefault(); // too long: not brought in
      // what is already in the box counts too (ChatGPT security review S13, Dec 10, 2026)
      if (box.value.length - (box.selectionEnd - box.selectionStart) + tt.length > MAXC) return (msg(TOO_LONG, true), e.preventDefault());
      if (!(RT.split(tt) || ST.splitISCV(tt))) {
        // Pre-submission review C2 (Atul, Dec 13): after a check, an ordinary paste that fills an empty box or replaces everything
        // in it is a new report: Male/Female, Contrast, the de-identified tick and the last results are cleared (the boxes are
        // left as they are). A paste into part of a box is an edit and marks the results out of date.
        selected(box);
        if (S.res && !(box.value.slice(0, box.selectionStart) + box.value.slice(box.selectionEnd)).trim()) {
          newReport();
          msg('New report pasted: the last results were cleared. Choose Male or Female and confirm de-identified data again.');
        }
        const nr = box === text ? noReason(tt) : { text: tt, left: [] };
        if (nr.left.length) {
          e.preventDefault(); // the reason for test is left out
          box.setRangeText(nr.text, box.selectionStart, box.selectionEnd, 'end');
          box.dispatchEvent(new Event('input', { bubbles: true }));
          leftOut(nr.left);
          return;
        }
        if (tt === t) return; // an ordinary paste: the browser puts it in the box
        e.preventDefault(); // blank runs collapsed: put the tidied text where the cursor is
        box.setRangeText(tt, box.selectionStart, box.selectionEnd, 'end');
        box.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      // bookmark paste, or a Philips IntelliSpace report (Atul, Nov 26)
      e.preventDefault();
      msg('');
      place(tt);
    });
  let tmr = null;
  // edit boxes in the detailed analysis: keep what's typed across re-renders; Enter recalculates
  $('#slRes').addEventListener('input', e => {
    const el = e.target.closest('.ein');
    if (el) {
      S.pending[el.dataset.eid] = el.value;
      el.classList.remove('ebad');
    }
  });
  $('#slRes').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.closest('.ein')) {
      e.preventDefault();
      recalcFromBoxes();
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.secb, .sseg')) {
      e.preventDefault();
      e.target.click();
      return;
    }
    if (e.key === 'Enter' && e.target.id === 'slBsa') {
      e.preventDefault();
      document.querySelector('[data-bsaadd]').click();
    }
  });
  meas.addEventListener('input', () => {
    clearTimeout(tmr);
    tmr = setTimeout(() => changed(false), 250);
  });
  text.addEventListener('input', () => {
    clearTimeout(tmr);
    tmr = setTimeout(() => changed(true), 250);
  });
  document.querySelector('.pick').addEventListener('click', e => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    S.sex = b.dataset.pick;
    sync();
    if (S.res) recompute();
  });
  $('#slContrast').addEventListener('click', () => {
    S.contrast = !S.contrast;
    sync();
    if (S.res) recompute();
  });
  $('#slDeid').addEventListener('change', sync);
  function flash() {
    const r = $('#slReq');
    r.classList.remove('flash');
    void r.offsetWidth;
    r.classList.add('flash');
  }

  /* ---------- paste and sample ---------- */
  // a new report (Paste from bookmark, a bookmark/IntelliSpace paste): Male/Female, Contrast and the
  // de-identified tick are chosen again (Nov 26), and the previous analysis on the right is cleared (Atul, Nov 27)
  function newReport() {
    held = [];
    S.sex = null;
    S.contrast = false;
    $('#slDeid').checked = false;
    if (PX) PX.reset(true);
    Object.assign(S, {
      values: {},
      src: {},
      statements: null,
      textRead: null,
      measRead: null,
      droppedList: [],
      res: null,
      stale: false,
      staleMeas: false,
      notes: [],
      measInfo: null,
      base: null,
      fix: null,
      matches: [],
      mpick: null,
      mopen: false,
      rlist: false,
      rmUndo: null,
      nextAsk: false,
      secOpen: undefined,
      spop: null,
      sedit: false,
      U: null,
      vitals: {},
      edit: false,
      pending: {},
      edits: {},
      changed: null,
      orig: null,
      asideEdit: {},
      kept: 0,
      lost: null,
      measUnknown: [],
      measIgnored: [],
      grpOpen: {}
    });
    S.phiOk.clear();
    S.resolved.clear();
    S.graded.clear();
    msg('');
    renderPhi();
    render();
    sync();
  }
  // Dec 8 (Atul): the reason for test (indication, history…) is not brought in: the check never uses it and it can carry
  // identifiers. The whole section, heading and text, is dropped from what goes into the Report text box.
  function noReason(t) {
    const cut = RT.sections(t).filter(s => s.head && RT.INDICATION.test(s.title));
    if (!cut.length) return { text: t, left: [] };
    let out = '',
      at = 0;
    for (const s of cut) {
      out += t.slice(at, s.start);
      at = s.end;
    }
    return { text: (out + t.slice(at)).replace(/^\s+/, ''), left: cut.map(s => s.title) };
  }
  const leftOut = left =>
    left.length
      ? msg(`${left.map(x => '“' + esc(x) + '”').join(', ')} was not brought in: the check doesn’t use it, and it can contain identifiers.`)
      : 0;
  // Atul (Dec 16, 2026: "its cutting off and not bringing in measurements sometimes"): an IntelliSpace copy that carried
  // lines of the reporting page's style sheet (left out by splitISCV), or fewer than three measurement lines beyond the
  // side-panel values (a report has dozens), is said to look incomplete, with what to do. The style lines come from an
  // IntelliSpace bookmark set up before Dec 16, which could read a report that was not showing on screen. Few measurements
  // with the report text in: the bookmark copies from the interpretation summary down (Atul, Dec 16: "keep old boundary
  // no reading above summary"), so the measurement tables of a report that prints them above the summary are not copied;
  // a copy made by hand from the first table down brings them in. Nothing is blocked: a limited study can have very few.
  function copyNote(sp) {
    if (!sp || sp.count == null || !(sp.style || sp.count < 3)) return;
    const again = 'open the report on screen in your reporting app, click the bookmark again, then press Paste here.';
    const setup = '<button class="linkbtn" type="button" data-setup>set it up again</button>';
    const few = sp.count
      ? `Only ${sp.count} measurement${sp.count > 1 ? 's' : ''} came in with this report`
      : 'No measurements came in with this report';
    const html = sp.style
      ? `<b>This copy looks incomplete.</b> It carried ${sp.style} line${sp.style > 1 ? 's' : ''} of the reporting page’s style sheet (such as “margin-bottom: 0.9em;”), left out here. That happens when the report was not showing on screen as the bookmark was clicked, and measurements are then usually missing. To fix it, ${again} An IntelliSpace bookmark set up before Dec 16, 2026 does this: ${setup}.`
      : sp.text
        ? `<b>${few}.</b> The IntelliSpace bookmark copies a report from its interpretation summary down: measurement tables printed above the summary are not copied. If this report has them there, select the report yourself in your reporting app, from the first measurement table to the end of the text (not the patient header), copy it (Ctrl+C), then press Paste here.`
        : `<b>${few}</b>, only the side-panel values (height, weight, BSA, heart rate, blood pressure), and no report text. To fix it, ${again}`;
    $('#slMsg').insertAdjacentHTML('beforeend', `<div class="msg err">${html}</div>`);
  }
  function place(t) {
    t = fits(t);
    if (t == null) return;
    const sp = RT.split(t) || ST.splitISCV(t);
    let nr = { left: [] };
    if (sp) {
      newReport();
      meas.value = sp.measurements;
      nr = noReason(sp.text);
      text.value = nr.text;
    } else {
      const p = ST.parse(t);
      if (p.structured && !ST.needsReader(p.remainder)) meas.value = t.trim();
      else text.value = (nr = noReason(t.trim())).text;
    }
    changed(true);
    leftOut(nr.left);
    copyNote(sp);
  }
  // Atul (Dec 12): the Paste button turns green with "✓ Received" once a paste is in. Atul (Dec 16: "make the paste button
  // stay green until check button pressed"): it stays green until Check report runs (it went back after 2.5 s before);
  // Reset, or both boxes emptied by hand, also put it back, because nothing is "in the boxes" then
  function pasted() {
    const b = $('#slPaste');
    if (!b) return;
    const bb = b.querySelector('b'),
      sm = b.querySelector('small');
    if (!b.dataset.b) {
      b.dataset.b = bb ? bb.textContent : '';
      b.dataset.s = sm ? sm.textContent : '';
    }
    b.classList.add('got');
    if (bb) bb.textContent = '✓ Received';
    if (sm) sm.textContent = 'The report is in the boxes below';
  }
  function unpasted() {
    const b = $('#slPaste');
    if (!b || !b.classList.contains('got')) return;
    const bb = b.querySelector('b'),
      sm = b.querySelector('small');
    b.classList.remove('got');
    if (bb) bb.textContent = b.dataset.b;
    if (sm) sm.textContent = b.dataset.s;
  }
  $('#slPaste').addEventListener('click', async () => {
    let t = '';
    try {
      t = await navigator.clipboard.readText();
    } catch (e) {
      msg(
        'Your browser didn’t let Echo Stoplight read the clipboard. Click in a box, press Ctrl+V (⌘V on a Mac), then Check report.',
        true
      );
      return;
    }
    if (!t.trim()) {
      msg('The clipboard is empty. Click the Copy for Echo Stoplight bookmark on the report page first.', true);
      return;
    }
    if (fits(t) == null) return;
    meas.value = '';
    text.value = '';
    newReport();
    place(t); // a new report: both boxes and the analysis start fresh (Atul, Nov 27)
    pasted();
    // Dec 9, 2026: the report is now in the page, so it is taken off the clipboard (a shared workstation's next user, or a
    // paste into another patient's report, can't get it from there). Windows' own clipboard history is outside the page's reach.
    // ChatGPT security review S18 (Dec 10, 2026): say so when the browser refuses
    const notCleared = () => {
      const el = $('#slMsg');
      if (el)
        el.insertAdjacentHTML('beforeend', '<div class="msg err">The clipboard could not be cleared: copy something else over it.</div>');
    };
    try {
      navigator.clipboard.writeText('').catch(notCleared);
    } catch (e) {
      notCleared();
    }
  });
  function sample() {
    meas.value = SAMPLE.meas;
    text.value = SAMPLE.text;
    S.base = null;
    S.fix = null;
    S.matches = [];
    S.mpick = null;
    S.mopen = false;
    S.rlist = false;
    S.rmUndo = null;
    S.nextAsk = false;
    S.secOpen = undefined;
    S.spop = null;
    S.sedit = false;
    S.sex = 'M';
    $('#slDeid').checked = true;
    S.contrast = false;
    S.resolved.clear();
    S.graded.clear();
    held = [];
    S.measRead = null; // the sample always starts from its own measurements
    changed(true);
    // Atul, Dec 1: one click loads and checks the sample (a made-up resting study; the built-in reader reads all of it)
    return go().then(() => {
      if (S.res) msg('Sample report: a made-up resting echo of a man, checked for you. Nothing was sent.');
      return !!S.res;
    });
  }
  $('#slSample').addEventListener('click', sample);
  $('#slReset').addEventListener('click', () => {
    meas.value = '';
    text.value = '';
    held = [];
    unpasted();
    S.sex = null;
    S.contrast = false;
    $('#slDeid').checked = false;
    if (PX) PX.reset(true);
    Object.assign(S, {
      base: null,
      fix: null,
      matches: [],
      mpick: null,
      mopen: false,
      rlist: false,
      rmUndo: null,
      nextAsk: false,
      secOpen: undefined,
      spop: null,
      sedit: false,
      values: {},
      src: {},
      statements: null,
      textRead: null,
      measRead: null,
      droppedList: [],
      res: null,
      stale: false,
      staleMeas: false,
      notes: [],
      measInfo: null
    });
    S.phiOk.clear();
    S.resolved.clear();
    S.graded.clear();
    msg('');
    renderPhi();
    render();
    sync();
    text.focus();
  });

  /* ---------- reading ---------- */
  function msg(html, err) {
    $('#slMsg').innerHTML = html ? `<div class="msg${err ? ' err' : ''}">${html}</div>` : '';
  }
  async function readMeas(m) {
    S.values = {};
    S.src = {};
    S.notes = [];
    S.measInfo = null;
    S.vitals = {};
    S.edit = false;
    S.pending = {};
    S.edits = {};
    S.changed = null;
    S.orig = null;
    S.asideEdit = {};
    S.kept = 0;
    S.lost = null;
    S.efCat = null; // the LVEF step's answer belongs to one report
    S.efBad = false;
    measRead();
    if (!m.trim()) return;
    const st = ST.parse(m),
      put = (v, src) => {
        if (!byId[v.id] || v.id in S.values) return;
        S.values[v.id] = v.value;
        S.src[v.id] = src;
      };
    if (st.structured) {
      const pre = EchoSanitize.sanitize({ values: st.used.map(b => ({ id: b.id, value: b.value, unit: b.unit })) }, INPUTS);
      for (const v of pre.values) {
        const b = st.used.find(x => x.id === v.id);
        put(v, 'export ' + b.code);
      }
      measRead(st.used, pre.values); // printed rounding, for the discrepancy check (Dec 7)
      // heart rate and blood pressure for the row across the top (Atul, Nov 26); display only, nothing is graded with them
      const raw = c => {
        const b = st.blocks.find(x => x.code === c && String(x.raw || '').trim());
        return b ? String(b.raw).trim() : '';
      };
      const sys = raw(2012),
        dia = raw(2013);
      S.vitals.bp =
        raw(2184) ||
        (sys && dia ? `${sys}/${dia}` : '') ||
        raw(1509) ||
        (st.blocks.find(b => b.iscv && /^blood pressure$/i.test(b.label)) || {}).raw ||
        '';
      S.measInfo = { read: st.used.length, aside: st.blocks.filter(b => b.status === 'ignored').length, unknown: st.unknown.length };
    }
    // Atul (Nov 26): typed measurement lines are read in the browser too (calc/freetext.js), never by the AI; numbers whose
    // names aren't in the table are listed in Detailed analysis to match to a measurement, or ignore
    const rest = st.structured ? st.remainder : m,
      ft = EchoFreeText.read(rest, INPUTS);
    const tv = EchoSanitize.sanitize({ values: ft.values.filter(v => !(v.id in S.values)) }, INPUTS);
    for (const v of tv.values) put(v, 'typed');
    S.measUnknown = ft.unknown.filter(x => !/^(bp|blood pressure|target hr|mets)\b/i.test(x.label));
    S.measIgnored = [];
    if (tv.values.length) S.measInfo = Object.assign(S.measInfo || { read: 0, aside: 0, unknown: 0 }, { typed: tv.values.length });
  }
  function matchBox() {
    const U = S.measUnknown || [];
    if (!U.length) return '';
    const opts = u =>
      EchoFreeText.candidates(u.unit, INPUTS)
        .filter(id => !(id in S.values))
        .map(id => `<option value="${id}">${esc(byId[id].label)}</option>`)
        .join('');
    return `<div class="cunread"><b>${U.length} measurement${U.length > 1 ? 's' : ''} not recognised.</b> Choose which measurement each one is, or ignore it.<ul>${U.map((x, i) => `<li><span>${esc(x.label)} <b>${esc(x.raw)}</b></span><select data-mmatch="${i}"><option value="">Match to…</option>${opts(x)}</select><button type="button" class="linkbtn" data-mignore="${i}">Ignore</button></li>`).join('')}</ul></div>`;
  }
  /* Atul (Dec 2): matching the sentences the built-in reader couldn't read (calc/matching.js). S.matches holds this report's matches
     only, { core, section, kind: 'match' | 'none' | 'skip', list: [statement fields] }; nothing is remembered, saved or sent.
     Each recompute finds the sentence again in the text (an edited sentence loses its match) and turns the match into statements
     quoting the whole sentence, so the comparison grades the measurements and colours it like any other. */
  const coreOf = t => String(t || '').replace(/[.;:\s]+$/, '');
  function userRead() {
    const t = S.textRead || '',
      st = [],
      none = [],
      done = [];
    if (!t.trim() || !(S.matches || []).length) return { st, none, done };
    const sents = RT.sentences(t),
      taken = new Set();
    S.matches.forEach((m, i) => {
      const s =
        sents.find(x => !taken.has(x.start) && coreOf(x.text) === m.core && x.section === m.section) ||
        sents.find(x => !taken.has(x.start) && coreOf(x.text) === m.core);
      if (!s) return; // the sentence was edited away
      taken.add(s.start);
      done.push(Object.assign({ i, start: s.start, end: s.end }, m));
      if (m.kind !== 'match') {
        none.push({ start: s.start, end: s.end });
        return;
      }
      for (const x of MT.build(s.text, m.list, t).statements) {
        x.start = s.start;
        x.end = s.start + x.q.length;
        x.section = s.section;
        x.conclusion = RT.CONCLUSION.test(s.section || '');
        st.push(x);
      }
    });
    return { st, none, done };
  }
  const allSt = () => (S.statements || []).concat(S.U ? S.U.st : []).sort((a, b) => a.start - b.start);
  /* ASE 2025 diastolic algorithm exclusions (Figure 3 legend; Atul, Dec 10). Ids and names as in calc/engine.js (DD_EXCL).
     From the report text only when the built-in reader (or the reader's own match) gives a plain statement: never negated or hedged. */
  const DDX = [
    ['rhythm_af', 'Atrial fibrillation'],
    ['dd_x_ms', 'Mitral stenosis (any degree)'],
    ['dd_x_mr', 'Severe primary MR'],
    ['dd_x_mac', 'Moderate or severe MAC'],
    ['dd_x_mvi', 'Mitral repair, replacement or TEER'],
    ['dd_x_htx', 'Heart transplant'],
    ['dd_x_ph', 'Noncardiac pulmonary hypertension'],
    ['dd_x_cp', 'Pericardial constriction'],
    ['dd_x_lvad', 'LV assist device']
  ];
  // Atul (Dec 25): a valve that the text says was replaced (1) or repaired (2) is not graded for now (calc/valves.js)
  const TREATED = [
    ['x_pav', 'aortic'],
    ['x_pmv', 'mitral'],
    ['x_ptv', 'tricuspid'],
    ['x_ppv', 'pulmonic']
  ];
  const DDX_IDS = DDX.map(x => x[0]).concat(TREATED.map(x => x[0]));
  const DDX_NEG =
    /\b(no|not|without|absent|negative|excluded?|exclude|rule[sd]? out|cannot|can't|possible|possibly|probable|probably|likely|suspected|suspicious|questionable|may|might|consider|versus|vs)\b/i;
  // { id: { v: the value the calculator takes, q: the words } }
  function ddExclText(sts, text) {
    const got = TV.marks(text, sts, RT); // replaced and repaired valves, with the diastolic exclusion for a mitral one
    const set = (id, x) => {
      if (!got[id]) got[id] = { v: 1, q: x.q || '' };
    };
    for (const x of sts) {
      if (x.stress) continue;
      const q = String(x.q || '');
      if (x.d === 'rhythm' && x.v === 'af') set('rhythm_af', x);
      else if (x.d === 'valve' && x.valve === 'mitral') {
        if (x.lesion === 'stenosis' && x.v && !/^(none|trace|normal|unknown)$/.test(x.v)) set('dd_x_ms', x);
        else if (
          x.lesion === 'regurgitation' &&
          x.v === 'severe' &&
          /\b(primary|degenerative)\b/i.test(q) &&
          !/\b(secondary|functional)\b/i.test(q)
        )
          set('dd_x_mr', x);
      } else if (x.d === 'other' && !DDX_NEG.test(q)) {
        if (/\b(moderate|severe)\b/i.test(q) && /mitral annular calcification|\bMAC\b/i.test(q)) set('dd_x_mac', x);
        else if (/left ventricular assist device|\bLVAD\b/i.test(q)) set('dd_x_lvad', x);
        else if (/heart transplant|cardiac transplant|orthotopic heart/i.test(q)) set('dd_x_htx', x);
        else if (/constrict/i.test(q)) set('dd_x_cp', x);
      }
    }
    return got;
  }
  function recompute() {
    S.U = userRead();
    // BSA (Atul, Nov 26): back-calculated from the report's own indexed values when the paste has none (IntelliSpace keeps it in a side panel)
    if (!S.values.bsa && !(S.values.height && S.values.weight)) {
      const d = ST.bsaFromIndices(S.values);
      S.bsaWhy = (d && d.why) || '';
      if (d && d.bsa) {
        S.values.bsa = d.bsa;
        S.src.bsa = 'back-calculated';
        S.bsaHow = d.how;
      }
    }
    // Atul (Dec 2): atrial fibrillation stated in the report text as the rhythm of the study sets the calculator to atrial fibrillation
    // (the diastolic grading chart is not applied) and the page says so; a value from the measurements, an edit or the reader's own
    // choice is left alone. Dec 10 (Atul): the same for the other ASE 2025 Figure 3 exclusions the built-in reader reads plainly.
    {
      const got = ddExclText(allSt(), S.textRead || '');
      S.ddxQ = Object.fromEntries(Object.entries(got).map(([id, x]) => [id, x.q]));
      for (const id of DDX_IDS) {
        if (got[id] && (!(id in S.values) || S.src[id] === 'report text')) {
          S.values[id] = got[id].v;
          S.src[id] = 'report text';
        } else if (!got[id] && S.src[id] === 'report text') {
          delete S.values[id];
          delete S.src[id];
        }
      }
    }
    const methods = {};
    for (const [id, src] of Object.entries(S.src)) {
      const m = /^export (.+)$/.exec(src);
      if (m && ST.METHOD[m[1]]) methods[id] = ST.METHOD[m[1]];
    }
    if (S.src.bsa === 'back-calculated') methods.bsa = S.bsaHow;
    else if (S.src.bsa === 'you typed') methods.bsa = 'Typed in Echo Stoplight';
    const r = EchoEngine.compute(
      { sex: S.sex, values: S.values, contrast: !!S.contrast, methods, efCat: EF ? EF.state(S.efCat, allSt()) : null },
      REF,
      INPUTS
    );
    const rows = EchoSummary.summarize(r, r.values);
    const ck = SL.check(allSt(), r, rows, r.values);
    S.res = {
      r,
      rows,
      ck,
      unread: S.textRead ? RT.unread(S.textRead, allSt().concat(S.noneSpans || [], S.doneSpans || [], S.U.none)) : []
    };
    S.res.ch = S.base != null && S.textRead ? CO.changes(S.base, S.textRead) : { sections: [], marks: [], removed: [], n: 0 };
    if (PX) PX.recomputed();
    render();
  }
  // the built-in reader (calc/reader4/) reads the report text in the browser; sentences it can't read are listed as not read
  function readLib(t) {
    const lib = PH.read(t),
      lv = RT.validate(lib.reply, t),
      sents = RT.sentences(t);
    const noneSpans = sents.filter(x => lib.none.includes(x.start)).map(x => ({ start: x.start, end: x.end }));
    // a sentence the reader read whole: every word is known, so frame words outside the quotes ("There are multiple jets and …")
    // are not listed as unread (Dec 12)
    const doneSpans = sents.filter(x => lib.done.includes(x.start)).map(x => ({ start: x.start, end: x.end }));
    lv.statements.forEach(x => {
      x.by = 'library';
    });
    // Atul (Dec 12): "if it reads a partial phrase and then sentences go on to describe more, read the phrase". A sentence the
    // built-in reader left unread is read in part: the words it knows (structure + grade) are read and the unknown ones passed
    // over, through the same loose reading as Match unread sentences (calc/matching.js). Guard words (possible, history of…) and a
    // passed-over negation, hedge or history word (TURN) still stop it. Marked "Read in part", with the words passed over.
    if (MT && MT.suggest)
      for (const s of sents) {
        if (s.indication || s.quality || !lib.rest.some(r => r.start === s.start && !r.elsewhere)) continue;
        const g = MT.suggest(s.text, s.section);
        if (!g.statements.length) continue;
        const core = s.text.replace(/[.;:\s]+$/, ''),
          known = g.words.map(([a, b]) => [a, b]),
          skip = core
            .split(/\s+/)
            .reduce(
              (acc, w) => {
                const a = core.indexOf(w, acc.at);
                acc.at = a + w.length;
                if (/[a-z]/i.test(w) && !known.some(([x, y]) => a >= x && a < y)) acc.list.push(w.replace(/[^\w'\-\/]/g, ''));
                return acc;
              },
              { at: 0, list: [] }
            )
            .list.filter(Boolean);
        for (const x of MT.build(s.text, g.statements, t).statements) {
          x.start = s.start;
          x.end = s.start + x.q.length;
          x.section = s.section;
          x.conclusion = RT.CONCLUSION.test(s.section || '');
          x.by = 'part';
          x.skip = skip.join(' ');
          lv.statements.push(x);
        }
      }
    return { lv, noneSpans, doneSpans };
  }
  async function go() {
    const m = missing();
    if (m.length) {
      $('#slHint').textContent = hintText(m);
      flash();
      return;
    }
    if (fits(meas.value) == null || fits(text.value) == null) return;
    followed('unseen');
    if (tidy(meas.value) !== meas.value) meas.value = tidy(meas.value);
    if (tidy(text.value) !== text.value) text.value = tidy(text.value);
    followed('page');
    const t = text.value;
    unpasted(); // the check is running: the Paste button goes back to how it was (Atul, Dec 16)
    $('#slGo').disabled = true;
    $('#slMsg').innerHTML = '<div class="wait">Reading the report…</div>';
    try {
      // Atul (Dec 24): the measurements box is as it was at the last check: what the reader did to the measurements (edits,
      // matches) stays, and a line says so. Any change in the box reads it again and starts clean. So does another report put over
      // the last one, also with the same measurements in the box (Dec 25). Known gap, open for Atul: what the reader accepted, graded,
      // matched or picked in the last report is still carried over then.
      const over = box => held.some(h => h.b === box && !h.f.same()),
        same = S.measRead != null && S.measRead === meas.value && !!S.res,
        n = S.measRead != null ? Object.keys(S.edits || {}).length : 0;
      if (same && !over(text) && !over(meas)) {
        S.edit = false;
        S.pending = {};
        S.kept = n;
      } else {
        await readMeas(meas.value);
        if (n) S.lost = { n, why: same ? 'most of the report was replaced' : 'the measurements box has changed' };
      }
      S.measRead = meas.value;
      S.staleMeas = false;
      if (t.trim() && t !== S.textRead) {
        const L = readLib(t);
        S.statements = L.lv.statements.slice().sort((a, b) => a.start - b.start);
        S.dropped = L.lv.dropped.length;
        S.droppedList = L.lv.dropped;
        if (S.base == null) S.base = t; // the text as brought in: edits are listed against it (Atul, Dec 1)
        S.fix = null;
        S.textRead = t;
        S.noneSpans = L.noneSpans;
        S.doneSpans = L.doneSpans;
      } else if (!t.trim()) {
        S.statements = [];
        S.textRead = '';
        S.dropped = 0;
      }
      if (S.base == null && t.trim()) S.base = t;
      S.stale = false;
      hold();
      if (PX) PX.reset();
      S.spop = null;
      S.sedit = false;
      S.tab = 'simple'; // a new check opens on the simplified analysis (Atul, Nov 30)
      if (WS && WS.checked) WS.checked(); // the reading page's Bring in report step moves on to Measurements
      msg('');
      recompute();
      if (WS && WS.checked)
        window.scrollTo({ top: 0 }); // the step row stays in view
      else document.getElementById('slRes').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      msg(esc(e.message || 'Something went wrong.'), true);
      sync();
      return;
    }
    sync();
  }
  $('#slGo').addEventListener('click', go);

  /* Atul (Dec 1): the correction loop. A sentence fixed on the Stoplight (a proposed wording, the reader's own, or an undo) changes
     the Report text box and is checked again at once by the built-in reader. Nothing changes in the reader's own report. */
  function setText(nt) {
    const old = S.textRead || '',
      L = readLib(nt);
    if (S.spop) S.spop = spMove(S.spop, old, nt);
    text.value = nt;
    S.textRead = nt;
    hold();
    S.noneSpans = L.noneSpans;
    S.doneSpans = L.doneSpans;
    S.statements = L.lv.statements.slice().sort((a, b) => a.start - b.start);
    S.stale = !!S.staleMeas;
    if (PX) PX.reset();
    S.fix = null;
    renderPhi();
    recompute();
    sync();
  }
  const sentOf = (t, at) => RT.sentences(t).find(x => at >= x.start && at < x.end);

  /* Atul (Dec 3): click any sentence of the report text and a box opens with what the Stoplight says about it (the same entries as the
     list on the side, or "not read"), with Edit in the top right. Edit changes the sentence here (never the report itself, nothing is
     saved or sent); Confirm re-reads it with the built-in reader at once and the box stays open with the new colour (Atul's choice).
     S.spop { start, end, after } is the sentence's place in the checked text; spMove() keeps it on the same sentence as the text changes. */
  function spMove(sp, was, now) {
    let p = 0;
    while (p < was.length && p < now.length && was[p] === now[p]) p++;
    let q = 0;
    while (q < was.length - p && q < now.length - p && was[was.length - 1 - q] === now[now.length - 1 - q]) q++;
    const d = now.length - was.length,
      oe = was.length - q,
      ne = now.length - q;
    const mv = (x, end) => (x <= p && !(end && x === p && p < oe) ? x : x >= oe ? x + d : end ? ne : p);
    const a = mv(sp.start, false),
      b = Math.max(a + 1, mv(sp.end, true));
    return Object.assign({}, sp, { start: a, end: b });
  }
  function spSents(t) {
    const sp = S.spop;
    return sp ? RT.sentences(t).filter(x => x.start < sp.end && x.end > sp.start) : [];
  }
  function sentPop(V, unread) {
    const t = S.textRead || '',
      sents = spSents(t);
    if (!sents.length) {
      S.spop = null;
      S.sedit = false;
      return '';
    }
    const a = sents[0].start,
      b = sents[sents.length - 1].end,
      inS = (x, y) => sents.some(s => x < s.end && y > s.start);
    const rows = V.rows
      .filter(x => (x.said || []).some(q => inS(q.start, q.end)))
      .concat(S.res.ck.notes.map((x, j) => Object.assign({ i: 'n' + j }, x)).filter(x => (x.said || []).some(q => inS(q.start, q.end))));
    const RK = { red: 0, yellow: 1, blue: 1.5, green: 2, grey: 3 };
    rows.sort((x, y) => RK[x.c] - RK[y.c]);
    const un = unread.filter(u => inS(u.start, u.end)),
      done = (S.U ? S.U.done : []).filter(m => m.kind !== 'match' && inS(m.start, m.end));
    const none = (S.noneSpans || []).some(n => inS(n.start, n.end)),
      ind = sents.every(s => s.indication);
    const busy = S.stale,
      sec = sents[0].section,
      mk = (S.res.ch ? S.res.ch.marks : []).filter(k => k.start < b && k.end > a);
    // what the re-read found, in one line (Atul: the box stays open with the new colour)
    const worst = rows.length ? rows[0].c : null;
    const after = !S.spop.after
      ? ''
      : `<div class="spafter s-${un.length ? 'q' : worst || 'grey'}">${
          un.length
            ? 'Re-read: the built-in reader still can’t read all of it. Edit it again, or match it to what it says.'
            : worst === 'red'
              ? 'Re-read: still <b>definitely different</b> from the measurements.'
              : worst === 'yellow'
                ? 'Re-read: <b>unclear</b> against the measurements.'
                : worst === 'blue'
                  ? 'Re-read: <b>graded by you</b>. It differs from the measurements, which stay as they are.'
                  : worst === 'green'
                    ? 'Re-read: ✓ <b>agrees</b> with the measurements.'
                    : worst === 'grey'
                      ? 'Re-read: read, with <b>no measurement to compare</b>.'
                      : 'Re-read: read, and it states no finding to compare.'
        }</div>`;
    let body = '';
    if (S.sedit) {
      body = `<div class="spedit"><label for="slSpIn">Edit the sentence</label><textarea id="slSpIn" rows="3" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off">${esc(t.slice(a, b))}</textarea>
        <div class="frow"><button type="button" class="vbtn primary" data-spok>Confirm</button><button type="button" class="linkbtn" data-spcancel>Cancel</button></div>
        <p class="fnote">EchoGuide reads the sentence again at once and the colour updates. This changes the text here in Echo Stoplight only: your report does not change, and nothing is saved or sent.</p></div>`;
    }
    body += after;
    body += rows.map(x => rowHtml(x, true)).join('');
    body += un
      .map(
        u =>
          `<div class="slrow c-q"><span class="dot d-q" aria-hidden="true">?</span><div><div class="t">Not read</div><div class="q">${u.part ? `The built-in reader didn’t read “<i>${esc(u.part)}</i>”.` : 'The built-in reader didn’t read this sentence.'} Edit it, or match it to what it says.</div></div><div class="btns"><button type="button" class="go fx" data-spmatch="${u.start}"${busy ? ' disabled' : ''}>Match…</button>${rmBtn()}</div></div>`
      )
      .join('');
    body += done
      .map(
        m =>
          `<div class="slrow c-grey">${dot('grey')}<div><div class="t">${m.kind === 'none' ? 'Not a finding' : 'Skipped'}</div><div class="q">You marked this sentence in Match unread sentences.</div></div><div class="btns"><button type="button" class="go" data-m-undo="${m.i}"${busy ? ' disabled' : ''}>Undo</button>${rmBtn()}</div></div>`
      )
      .join('');
    if (!rows.length && !un.length && !done.length)
      body += `<div class="slrow c-grey">${dot('grey')}<div><div class="t">${ind ? 'Indication' : 'No finding to compare'}</div><div class="q">${ind ? 'Sentences in the indication are not compared with the measurements.' : none ? 'The built-in reader read this sentence: it states no finding to compare with the measurements.' : 'Nothing in this sentence is compared with the measurements.'}</div></div>${ind ? '' : `<div class="btns">${rmBtn()}</div>`}</div>`;
    const was =
      mk.length && !rows.some(x => x.chg)
        ? `<div class="spwas"><span class="k">Before your edit:</span>${mk.map(k => (k.was ? `“<i>${esc(k.was)}</i>”` : '<i>not in the report (added)</i>')).join(' ')} <button type="button" class="linkbtn" data-spundo${busy ? ' disabled' : ''}>Undo my edit</button></div>`
        : '';
    const hd = `<div class="mthead sphead"><div><h3>Sentence</h3>${sec ? `<div class="spsec">in section <b>${esc(sec)}</b></div>` : ''}</div><div class="spbtns">${S.sedit ? '' : `<button type="button" class="vbtn primary" data-spedit${busy ? ' disabled title="Press Check report first: the report text box has changed"' : ''}>✎ Edit</button>`}<button type="button" class="spx" data-spclose aria-label="Close">✕</button></div></div>`;
    return `<div id="slSp" role="dialog" aria-modal="true" aria-label="Sentence"><div class="mtcard spcard">${hd}
      ${S.sedit ? '' : `<blockquote class="spq">${esc(t.slice(a, b))}</blockquote>`}${was}${body}${nextBar(V.rows)}
      ${busy ? '<p class="fnote">The report text box has changed since it was checked: press Check report to edit sentences here.</p>' : ''}</div></div>`;
  }
  function spOpen(at) {
    const s = sentOf(S.textRead || '', at);
    if (!s) return;
    S.spop = { start: s.start, end: s.end };
    S.sedit = false;
    S.fix = null;
    S.nextAsk = false;
    render();
    const f = $('#slSp [data-spedit]') || $('#slSp [data-spclose]');
    if (f) f.focus({ preventScroll: true });
  }
  // Dec 8 (Atul): Remove statement in the sentence box takes the whole sentence out of the text here (never the report itself). A line
  // left empty, or holding only its list number, goes too. It is an edit like any other: listed under "Your edits", undone from there
  // or from the Undo in the note that follows.
  const rmBtn = () =>
    `<button type="button" class="go rm" data-sprm${S.stale ? ' disabled' : ''} title="Takes this sentence out of the text here in Echo Stoplight. Your report does not change.">Remove statement</button>`;
  function spRemove() {
    const t = S.textRead || '',
      sents = spSents(t);
    if (!sents.length || S.stale) return;
    let a = sents[0].start,
      b = sents[sents.length - 1].end;
    const gone = t.slice(a, b);
    const ls = t.lastIndexOf('\n', a - 1) + 1,
      le = t.indexOf('\n', b) < 0 ? t.length : t.indexOf('\n', b);
    if (/^\s*(?:\d+[.)])?\s*$/.test(t.slice(ls, a)) && !t.slice(b, le).trim()) {
      a = ls;
      b = le < t.length ? le + 1 : le;
      if (b === t.length && a > 0) a--; // the last line: take the line break before it
    } else {
      while (b < le && /[ \t]/.test(t[b])) b++;
      if (b === le) while (a > ls && /[ \t]/.test(t[a - 1])) a--;
    }
    S.rmUndo = { text: t, gone };
    S.nextAsk = true;
    S.spop = null;
    S.sedit = false;
    setText(t.slice(0, a) + t.slice(b));
  }
  function spConfirm() {
    const ta = $('#slSpIn'),
      t = S.textRead || '',
      sents = spSents(t);
    if (!ta || !sents.length) return;
    const w = ta.value.replace(/\s+/g, ' ').trim(),
      a = sents[0].start,
      b = sents[sents.length - 1].end;
    if (!w) {
      ta.classList.add('ebad');
      ta.focus();
      return;
    }
    S.sedit = false;
    if (w === t.slice(a, b)) {
      render();
      return;
    }
    S.spop = { start: a, end: b, after: true };
    S.nextAsk = true;
    setText(CO.apply(t, [{ start: a, end: b, text: w }]).text);
  }

  /* ---------- rendering ---------- */
  const dot = c => `<span class="dot d-${c}" aria-hidden="true"></span>`;
  const GC = () => window.EchoGradeChoice || null; // calc/grade-choice.js (Change grade; every Stoplight page since Dec 8, 2026)
  // Atul (Nov 30): the analysis views stacked on the left (Simplified first, the default after Check report), an arrow to the Stoplight,
  // and an arrow to Summary statements (open once the text is approved as final; Approve switches to it)
  function tabs() {
    // Dec 1 (Atul): the tabs continue the panel's numbered steps (4 Measurements, 5 Stoplight, 6 Summary statements); the Stoplight tab
    // carries its red and yellow counts, and the reason Summary statements is greyed is written under it (a hover tip never shows on touch)
    const num = k => `<i class="tnum">${k}</i>`;
    const b = (k, l, c, dis) =>
      `<button type="button" role="tab" data-tab="${k}" class="${c}${S.tab === k ? ' on' : ''}" aria-selected="${S.tab === k}"${dis ? ` disabled title="${dis}"` : ''}>${l}</button>`;
    const arr = `<span class="tarrow" aria-hidden="true"><svg viewBox="0 0 40 16" width="34" height="16"><path d="M2 8h32m-7-6 7 6-7 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
    const n = view(S.res.ck).n,
      hasText = (S.textRead || '').trim();
    // Dec 1 (Atul): one cue, not two. Away from the Stoplight its tab is lit as the next step and shows the red and yellow counts as the
    // same dots the Stoplight view uses; on the Stoplight the counts are in the chips just below, so the tab doesn't repeat them
    const away = S.tab === 'simple' || S.tab === 'detailed',
      lit = away && hasText && !(PX && PX.approved());
    const cnt = !lit
      ? ''
      : n.red || n.yellow
        ? `<span class="tcnt" title="${n.red} definitely different, ${n.yellow} unclear">${n.red ? `<span>${dot('red')}${n.red}</span>` : ''}${n.yellow ? `<span>${dot('yellow')}${n.yellow}</span>` : ''}</span>`
        : `<span class="tcnt" title="Nothing flagged"><span>${dot('green')}✓</span></span>`;
    return (
      `<div class="tabs2" role="tablist"><div class="tgrp"><span class="tlab">${num(4)}Measurements</span><div class="tstack">${b('simple', 'Simplified analysis', '')}${b('detailed', 'Detailed analysis', '')}</div></div>` +
      (lit ? arr.replace('class="tarrow"', 'class="tarrow lit"') : arr) +
      b(
        'stoplight',
        num(5) +
          (cnt
            ? ''
            : '<span class="tdots"><i style="background:#ef5f5f"></i><i style="background:#e7b556"></i><i style="background:#4fc3a1"></i></span>') +
          'Stoplight' +
          cnt,
        'tsl' + (lit ? ' tnext' : '')
      ) +
      (PX ? arr + PX.tab(b, num) : '') +
      '</div>'
    );
  }
  function render() {
    const box = $('#slRes');
    if (!S.res) {
      box.innerHTML = `<div class="panel empty"><h2>Results</h2>
        <ol class="how3">
          <li><b>Bring in the report:</b> its measurements and its text.</li>
          <li><b>Check:</b> Echo Stoplight compares what the text says with EchoGuide's grades of the measurements.</li>
          <li><b>Review:</b> ${PX ? PX.review : 'go through the stoplight. Accept an item as written, or change the statement and copy your edits into your report.'}</li>
        </ol>
        <div class="legend1">${['red', 'yellow', 'green', 'grey'].map(c => `<span>${dot(c)}${C[c]}</span>`).join('')}</div>
        <p style="margin:0">For informational purposes only: a cross-check, not a diagnosis. <button type="button" class="linkbtn" data-help="top">What each colour means</button> · Want to see it first? <button type="button" class="linkbtn" data-sample>Try a sample report</button>.</p></div>`;
      if (WS) WS.afterRender();
      return;
    }
    let h =
      (WS ? WS.top() : tabs()) +
      '<p class="disc">For informational purposes only: a cross-check against reference tables, not a diagnosis. It does not replace clinical judgement. EchoGuide can make mistakes: verify each result against the report and the measurements. You remain responsible for the report.</p>';
    if (S.notes.length) h += S.notes.map(n => `<div class="unreadbox">${esc(n)}</div>`).join('');
    h += S.tab === 'stoplight' ? stoplight() : S.tab === 'summary' && PX ? PX.summary() : S.tab === 'simple' ? simple() : detailed();
    if (WS) h += WS.bar();
    h += `<p class="foot">If you encounter any issues, please email <a href="mailto:echoguide.feedback@gmail.com">echoguide.feedback@gmail.com</a> (no patient identifiers).</p>`;
    const mtTop = $('#slMt') ? $('#slMt').scrollTop : 0;
    box.innerHTML = h;
    if ($('#slMt')) $('#slMt').scrollTop = mtTop;
    if (PX) PX.afterRender();
    if (WS) WS.afterRender();
  }

  // Atul (Nov 24): a red or yellow row can be marked resolved, like a comment: it turns green and moves to "Resolved by you".
  // Dec 13 (Atul, on pre-submission review C3): it stays green on purpose: marking as reviewed is the reader overriding, not a discrepancy. The button reads "Accept as written" (Atul, Dec 13; it was "Mark as reviewed").
  // A resolution is kept while the same finding, text and measurement come back on a later check.
  const sig = x =>
    [x.key, x.c, (x.said || []).map(s => s.q).join('|'), x.measured ? x.measured.word : '', x.missing ? 'm' : ''].join('\u00a6');
  // Dec 8 (Atul): after a change to a flagged item (Change statement, Edit, Remove statement, Accept as written) a prompt offers the
  // next flagged item. S.nextAsk is set by those actions and cleared when the prompt is used or the box or window is closed.
  function flagLeft(rows) {
    const sp = S.spop;
    return rows.filter(
      x => (x.c === 'red' || x.c === 'yellow') && !x.resolved && !(sp && (x.said || []).some(q => q.start < sp.end && q.end > sp.start))
    );
  }
  function nextBar(rows) {
    if (!S.nextAsk || S.stale) return '';
    const n = flagLeft(rows).length;
    return `<div class="nextbar" role="status">${
      n
        ? '<button type="button" class="vbtn primary" data-nextflag>Next flagged item →</button>'
        : `<span>✓ No other flagged items.</span>${PX && !PX.approved() ? '<button type="button" class="vbtn go" data-approve>Approve text → Summary statements</button>' : ''}`
    }</div>`;
  }
  function nextFlag() {
    const rows = flagLeft(view(S.res.ck).rows),
      at = S.spop ? S.spop.start : -1,
      pos = x => ((x.said || [])[0] ? x.said[0].start : Infinity);
    const inList = S.rlist && !S.spop;
    S.nextAsk = false;
    if (!rows.length) return render();
    const x =
      (inList ? null : rows.filter(r => pos(r) > at).sort((p, q) => pos(p) - pos(q))[0]) || rows.slice().sort((p, q) => pos(p) - pos(q))[0];
    if (!inList && (x.said || []).length) {
      S.rlist = false;
      spOpen(x.said[0].start);
      return;
    }
    S.spop = null;
    S.sedit = false;
    S.rlist = true;
    render();
    const r = document.getElementById('slr-' + x.i);
    if (r) {
      r.scrollIntoView({ block: 'center' });
      r.classList.add('cflash');
      setTimeout(() => r.classList.remove('cflash'), 1400);
    }
  }
  function view(ck) {
    const rows = ck.rows.map((x, i) => {
      const g = sig(x),
        r = (x.c === 'red' || x.c === 'yellow') && S.resolved.has(g);
      const marks = S.res && S.res.ch ? S.res.ch.marks : [],
        chg = (x.said || []).map(s => marks.find(k => s.start < k.end && s.end > k.start)).filter(Boolean)[0] || null;
      // physician page (Atul, Dec 8): a grade the reader chose in Change grade that differs from the measurements is "Graded by you":
      // blue, with the measurement still beside it, and not counted as flagged. It holds while the sentences Change grade wrote stand.
      const gy = S.graded.get(x.key),
        gby =
          !r &&
          !!gy &&
          (x.c === 'red' || x.c === 'yellow') &&
          (x.said || []).length > 0 &&
          x.said.every(q => q.v === 'number' || (q.v === gy.v && gy.sentences.includes((sentOf(S.textRead || '', q.start) || {}).text)));
      return Object.assign({}, x, { i, sig: g, was: x.c, resolved: r, graded: gby ? gy : null, c: r ? 'green' : gby ? 'blue' : x.c, chg });
    });
    const n = { red: 0, yellow: 0, green: 0, grey: 0, blue: 0, resolved: 0, changed: S.res && S.res.ch ? S.res.ch.n : 0 };
    for (const x of rows) {
      n[x.c]++;
      if (x.resolved) n.resolved++;
    }
    n.grey += ck.notes.length;
    return { rows, n };
  }
  function stoplight() {
    const { ck, unread } = S.res,
      t = S.textRead || '',
      V = view(ck);
    let h = '';
    h += staleBox();
    const n = V.n;
    // Atul (Nov 27): Edit text / Approve text as final sit on the line with the colour counts, at the top
    const canAct = t.trim() && !S.stale;
    // Dec 8 (Atul, mockup): no Edit report text button for now (sentences are edited in their box); on the physician page Approve
    // sits after Review flagged items, as the next step of one flow
    const acts = canAct && PX ? PX.acts() : '';
    const conf = canAct && PX ? PX.confirmBox(n, unread) : '';
    if (WS)
      return (
        h + WS.findings({ V, ck, unread, t, canAct, conf }) + (S.mopen ? matchPop(unread) : S.spop && t.trim() ? sentPop(V, unread) : '')
      );
    const verdict = !t.trim()
      ? 'No report text: only measurement findings are listed.'
      : !n.red && !n.yellow && (n.resolved || n.blue)
        ? `Every flagged item is ${[n.resolved ? `reviewed (${n.resolved})` : '', n.blue ? `graded by you (${n.blue})` : ''].filter(Boolean).join(' or ')}`
        : n.red
          ? `${n.red} definitely different` + (n.yellow ? `, ${n.yellow} unclear` : '')
          : n.yellow
            ? `Nothing definitely different; ${n.yellow} unclear`
            : n.green
              ? 'The text agrees with every measurement it could be checked against'
              : 'Nothing in the text could be checked against the measurements';
    h += `<div class="counts">${['red', 'yellow', 'green', 'grey'].map(c => `<span class="chip" title="${C[c]}">${dot(c)}${n[c]}</span>`).join('')}${n.resolved ? `<span class="chip done" title="Reviewed by you">✓ ${n.resolved} reviewed</span>` : ''}${n.blue ? `<span class="chip edc" title="Grades you chose that differ from the measurements">${dot('blue')}${n.blue} graded by you</span>` : ''}${n.changed ? (PX ? `<span class="chip edc" title="Sentences you changed in Echo Stoplight">✎ ${n.changed} changed</span>` : `<button type="button" class="chip edc" data-gochg title="Sentences you changed in Echo Stoplight: see them below, to copy into your report">✎ ${n.changed} changed · copy to your report ↓</button>`) : ''}<span class="verdict">${esc(verdict)}.</span></div>${conf}${canAct && !(PX && PX.approved()) ? '<p class="editnote">Changes you make here do not change your report. Make the same change in your reporting app.</p>' : ''}`;
    if (SHOW_EDIT_NOTE && Object.keys(S.edits || {}).length)
      h += `<div class="enote">Uses ${Object.keys(S.edits).length} measurement${Object.keys(S.edits).length > 1 ? 's' : ''} you edited (${Object.entries(
        S.edits
      )
        .map(([id, e]) => esc((byId[id] || {}).label || id))
        .join('; ')}), not the report’s. <button type="button" class="linkbtn" data-gotodet>See Detailed analysis</button></div>`;
    // below the report text (Atul, Nov 26). Dec 2 (Atul): matching is optional: the list stays, and "Match unread sentences" opens the pop-up
    const nDone = S.U ? S.U.done.length : 0;
    const unreadBox =
      !unread.length && !nDone
        ? ''
        : `<div class="unreadbox">${unread.length ? `<b>${unread.length === 1 ? 'One sentence wasn’t' : `${unread.length} sentences weren’t`} fully matched.</b> Check ${unread.length === 1 ? 'it' : 'them'} yourself:<ul>${unread.map(s => `<li>${s.part ? `${esc(s.text)} <span style="color:var(--muted)">(not read: “${esc(s.part)}”)</span>` : esc(s.text)}</li>`).join('')}</ul>` : '<b>Every sentence is read or matched.</b>'}
      <div class="mopen">${unread.length ? `<button type="button" class="vbtn" data-mopen${S.stale ? ' disabled' : ''}>Match unread sentences</button>` : ''}${nDone ? `<button type="button" class="linkbtn" data-mopen>${nDone} matched by you</button>` : ''}</div></div>`;
    // Dec 7, 2026 (Atul): the report text takes the full width, with a Simplified analysis line under each section heading
    // (secRow in highlight(), secRest after the text), and the Stoplight items (Needs attention, Agrees, …) open in a window
    const txtCol =
      (t.trim()
        ? `<h2>Report text</h2>${
            S.rmUndo
              ? `<div class="rmnote" role="status">Removed here: “<i>${esc(S.rmUndo.gone.length > 140 ? S.rmUndo.gone.slice(0, 140) + '…' : S.rmUndo.gone)}</i>”. Your report has not changed: remove it in your reporting app too. <button type="button" class="linkbtn" data-rmundo${S.stale ? ' disabled' : ''}>Undo</button> · <button type="button" class="linkbtn" data-rmok>OK</button></div>`
              : ''
          }<div class="rtext" id="slRtext">${highlight(t, V.rows, ck.notes)}${secRest(t, S.res.rows)}</div>
      <div class="lgd"><span><i style="background:var(--red)"></i>different</span><span><i style="background:var(--yellow)"></i>unclear</span><span><i style="background:var(--green)"></i>agrees</span><span><i style="background:var(--grey)"></i>not compared</span><span style="text-decoration:underline dotted var(--yellow);text-underline-offset:3px">not read</span>${n.changed ? '<span><span class="ed">changed by you</span></span>' : ''}</div>`
        : '<div class="unreadbox">No report text was checked.</div>') + unreadBox;
    let lists = '';
    const rows = V.rows;
    // Needs attention is always open; Reviewed by you (Atul, Dec 3), Agrees and Nothing to compare are folded (counts in their headings).
    // A folder the reader opened stays open when the page redraws (S.grpOpen, this report only).
    const group = (title, list, fold) =>
      !list.length
        ? ''
        : fold
          ? `<details class="grp" data-grp="${title}"${S.grpOpen && S.grpOpen[title] ? ' open' : ''}><summary><h3>${title} (${list.length})</h3></summary>${list.map(x => rowHtml(x)).join('')}</details>`
          : `<div class="grp"><h3>${title}</h3>${list.map(x => rowHtml(x)).join('')}</div>`;
    lists += group(
      'Needs attention',
      rows.filter(x => x.c === 'red' || x.c === 'yellow')
    );
    lists += group(
      'Reviewed by you',
      rows.filter(x => x.resolved),
      true
    );
    lists += group(
      'Graded by you',
      rows.filter(x => x.c === 'blue')
    );
    lists += group(
      'Changed by you',
      rows.filter(x => x.chg && x.c === 'green' && !x.resolved)
    );
    lists += group(
      'Agrees',
      rows.filter(x => x.c === 'green' && !x.resolved && !x.chg),
      true
    );
    lists += group(
      'No measurement to compare',
      rows.filter(x => x.c === 'grey').concat(ck.notes.map((x, j) => Object.assign({ i: 'n' + j }, x))),
      true
    );
    if (!ck.rows.length && !ck.notes.length) lists += '<div class="unreadbox">Nothing to show yet.</div>';
    if (S.dropped)
      lists += `<p class="foot">${S.dropped} reading${S.dropped === 1 ? ' was' : 's were'} set aside because ${S.dropped === 1 ? 'it' : 'they'} didn’t quote the text exactly or used words outside the vocabulary.</p>`;
    const nf = rows.filter(x => (x.c === 'red' || x.c === 'yellow') && !x.resolved).length;
    h += `<div class="rlbar${acts ? ' flow' : ''}${nf ? ' todo' : ''}"><button type="button" class="vbtn${nf ? ' primary' : ''}" data-rlopen>${nf ? `Review ${nf} flagged item${nf > 1 ? 's' : ''}` : acts ? '✓ Flagged items reviewed' : 'See every item'}</button>${acts ? `<span class="flowarr" aria-hidden="true">→</span>${acts}` : ''}<span class="rlhint">Or click any sentence in the report text to see how it compares.</span></div>`;
    h += `<div class="rwide">${txtCol}</div>`;
    if (S.rlist)
      h += `<div id="slRl" role="dialog" aria-modal="true" aria-label="Stoplight items"><div class="mtcard"><div class="mthead"><h3>Stoplight items</h3><button type="button" class="vbtn" data-rlclose>Done</button></div>${S.spop ? '' : nextBar(rows)}${lists}<div class="mtfoot"><button type="button" class="vbtn${PX && canAct && !PX.approved() && !nf ? '' : ' primary'}" data-rlclose>Done</button>${PX && canAct && !PX.approved() ? `<span class="flowarr" aria-hidden="true">→</span><button type="button" class="vbtn go${nf ? ' later' : ''}" data-approve>Approve text → Summary statements</button>` : ''}</div></div></div>`;
    if (!PX && !S.stale) h += changesBox(); // sonographer view: the reader's edits, to copy into the report, sit under the Stoplight (Dec 2)
    if (S.mopen) h += matchPop(unread);
    else if (S.spop && t.trim()) h += sentPop(V, unread);
    return h;
  }
  // Atul (Dec 2): optional "Match unread sentences" window. Each unread sentence gets a suggestion when the built-in reader can make one from words
  // written in it (✓ Yes), or a list to pick what it says, Finding with no measurement, Not a finding, or Skip. Matches last for this report only.
  const sgCache = new Map();
  function sugg(s) {
    const k = (s.section || '') + '\u00a6' + s.text;
    if (!sgCache.has(k)) {
      if (sgCache.size > 300) sgCache.clear();
      sgCache.set(k, MT.suggest(s.text, s.section));
    }
    return sgCache.get(k);
  }
  function quoteHl(text, words) {
    const on = new Uint8Array(text.length);
    for (const [a, b] of words || []) for (let i = a; i < b && i < text.length; i++) on[i] = 1;
    let h = '',
      i = 0;
    while (i < text.length) {
      let j = i + 1;
      while (j < text.length && on[j] === on[i]) j++;
      h += on[i] ? `<mark>${esc(text.slice(i, j))}</mark>` : esc(text.slice(i, j));
      i = j;
    }
    return h;
  }
  // Dec 2 (Atul): an optional pop-up, opened from the list of unread sentences ("Match unread sentences")
  function matchPop(unread) {
    const done = S.U ? S.U.done : [],
      busy = S.stale;
    let h = `<div id="slMt" role="dialog" aria-modal="true" aria-label="Match unread sentences"><div class="mtcard"><div class="mthead"><h3>Match unread sentences</h3><button type="button" class="vbtn" data-mclose>Done</button></div>
      <p class="mnote">The built-in reader didn’t read ${unread.length === 1 ? 'this sentence' : 'these sentences'}. Say what each one states and the measurements are compared with it, as for any other sentence. <b>Finding with no measurement</b> keeps a finding that has nothing to compare with (for example mitral annular calcification) in the author’s words; <b>Not a finding</b> is for procedure, contrast or consent wording. For this report only; nothing is saved or sent.</p>`;
    h += unread.length ? unread.map(s => matchRow(s, busy)).join('') : '<div class="mall">✓ Every sentence is read or matched.</div>';
    if (done.length)
      h +=
        `<h4 class="mth4">Matched by you (${done.length})</h4>` +
        done
          .map(
            m =>
              `<div class="mrow mdone"><div class="mq">“<i>${esc(m.core)}</i>”${m.section ? ` <span class="in">in section</span> <span class="k">${esc(m.section)}</span>` : ''}</div><div class="mtags">${m.kind === 'match' ? m.list.map(x => `<span class="mtag">${esc(MT.label(x))}</span>`).join('') : `<span class="mtag plain">${m.kind === 'none' ? 'Not a finding' : 'Skipped'}</span>`}</div><div class="macts"><button type="button" class="go" data-m-undo="${m.i}"${busy ? ' disabled' : ''}>Undo</button></div></div>`
          )
          .join('');
    return h + `<div class="mtfoot"><button type="button" class="vbtn primary" data-mclose>Done</button></div></div></div>`;
  }
  function matchRow(s, busy) {
    const p = S.mpick && S.mpick.start === s.start && S.mpick.text === s.text ? S.mpick : null,
      g = sugg(s);
    const core = coreOf(s.text),
      sec = s.section ? ` <span class="in">in section</span> <span class="k">${esc(s.section)}</span>` : '';
    const tags = (list, rm) =>
      `<div class="mtags">${list.map((x, k) => `<span class="mtag">${esc(MT.label(x))}${rm ? `<button type="button" data-m-rm="${k}" aria-label="Remove">×</button>` : ''}</span>`).join('')}</div>`;
    const dis = busy ? ' disabled' : '';
    const side = `<button type="button" class="go" data-m-other="${s.start}"${dis} title="A finding with no measurement to compare (e.g. mitral annular calcification): listed grey under No measurement to compare">Finding with no measurement</button><button type="button" class="go" data-m-none="${s.start}"${dis} title="The sentence states no finding (procedure, contrast or consent wording)">Not a finding</button><button type="button" class="linkbtn" data-m-skip="${s.start}"${dis}>Skip</button>`;
    let body;
    if (!p && g.statements.length)
      body = `<div class="ml">Looks like:</div>${tags(g.statements)}<div class="macts"><button type="button" class="vbtn primary" data-m-yes="${s.start}"${dis}>✓ Yes</button><button type="button" class="go fx" data-m-chg="${s.start}"${dis}>Change…</button>${side}</div>`;
    else if (!p)
      body = `<div class="ml">${g.why === 'guard' ? 'It has a word like “possible” or “cannot exclude”, so nothing is suggested.' : g.why === 'turn' ? 'A word in it could change the meaning, so nothing is suggested.' : 'Nothing in it to suggest.'}</div><div class="macts"><button type="button" class="vbtn primary" data-m-chg="${s.start}"${dis}>Pick what it says…</button>${side}</div>`;
    else {
      const ch = p.pickS == null ? null : MT.CHOICES[p.pickS];
      const pick = ch
        ? `<div class="ml">${esc(ch[0])}: what does the sentence say?</div>${ch[1].map(([head, list], gi) => `<div class="mpg">${head ? `<span class="mph">${esc(head)}</span>` : ''}${list.map((o, oi) => `<button type="button" class="mchip" data-m-val="${gi}:${oi}">${esc(o.l)}</button>`).join('')}</div>`).join('')}<button type="button" class="linkbtn" data-m-back>Back</button>`
        : `<div class="ml">${p.tags.length ? 'Another finding in this sentence? What does it describe?' : 'What does the sentence describe?'}</div><div class="mpg">${MT.CHOICES.map((c, k) => `<button type="button" class="mchip" data-m-str="${k}">${esc(c[0])}</button>`).join('')}</div>`;
      body = `<div class="ml">This sentence states:</div>${p.tags.length ? tags(p.tags, true) : '<div class="mnone">Nothing yet: pick below.</div>'}<div class="mpick">${pick}</div>
        <div class="macts"><button type="button" class="vbtn primary" data-m-use="${s.start}"${p.tags.length && !busy ? '' : ' disabled'}>Use this</button>${side}<button type="button" class="linkbtn" data-m-cancel>Cancel</button></div>`;
    }
    return `<div class="mrow" id="mt-${s.start}"><span class="dot d-q" aria-hidden="true">?</span><div><div class="mq">“<i>${quoteHl(core, g.words)}</i>”${sec}</div>${body}</div></div>`;
  }
  // can this row's statement be changed here: a flagged finding with words in the text (or missing from it), or, on the physician
  // page (Atul, Dec 8), any finding that has grades to choose from (green and grey rows too)
  function fixable(x) {
    const flagged =
      (x.c === 'red' || x.c === 'yellow') &&
      !x.resolved &&
      !x.info &&
      !/^(flags|stress)/.test(x.key || '') &&
      (x.missing || (x.said && x.said.length));
    const gradable = !!GC() && !x.resolved && !x.info && !!GC().list(x.key || '') && !!GC().options(x, null);
    return !!((flagged || gradable) && !S.stale && (S.textRead || '').trim());
  }
  function rowHtml(x, inPop) {
    const said =
      x.said && x.said.length
        ? x.said
            .map(
              s =>
                `<div class="q"><span class="k">Report text:</span>“<i>${esc(s.q)}</i>”${s.section ? ` <span class="in">in section</span> <span class="k">${esc(s.section)}</span>` : ''}${s.by === 'user' ? ' <span class="k by-you" title="The built-in reader didn’t read this sentence; you matched it">Matched by you</span>' : s.by === 'part' ? ` <span class="k by-part" title="Words passed over: ${esc(s.skip || '')}">Read in part</span><span class="skipw">passed over: ${esc(s.skip || '')}</span>` : ''}</div>`
            )
            .join('')
        : x.missing
          ? '<div class="q"><span class="k">Report text:</span><i style="color:var(--muted)">Not mentioned</i></div>'
          : '';
    // Atul (Nov 30): "Measurements:" with the grade and the main value in bold; the rest (e.g. the upper limit) plain
    const m = x.measured
      ? (() => {
          const d = x.measured.detail ? mmText(x.measured.detail) : '',
            cut = x.measured.plain ? 0 : d.search(/ \(| · /),
            also = d.indexOf(' · Also measured'),
            // Dec 16: a row that names its deciding measurements (RV function: TAPSE, S′, FAC) shows them all in bold
            main = x.measured.main ? mmText(x.measured.main) : cut < 0 ? d : d.slice(0, cut),
            rest = x.measured.main ? (also < 0 ? '' : d.slice(also)) : cut < 0 ? '' : (x.measured.plain && d ? ' · ' : '') + d.slice(cut); // plain (Dec 3): a list of values, none in bold
          return `<div class="mm"><span class="k">Measurements:</span><b>${esc(x.measured.word)}${main ? ` · ${esc(main)}` : ''}</b>${esc(rest)}</div>`;
        })()
      : '';
    const g = x.measured && x.measured.group && S.res.r.groups.some(gg => gg.key === x.measured.group);
    const canFix = fixable(x);
    const chgd = x.chg
      ? `<div class="was"><span class="k">Before your edit:</span>${x.chg.was ? `“<i>${esc(x.chg.was)}</i>”` : '<i>not in the report (you added this sentence)</i>'}</div>`
      : '';
    const btns = [
      g ? `<button type="button" class="go" data-goto="${x.measured.group}">Details</button>` : '',
      inPop && (x.said || []).length ? rmBtn() : '',
      canFix
        ? `<button type="button" class="go fx" data-fix="${esc(x.sig)}" title="Pick a proposed wording or type your own. Changes the text here, not your report.">${x.missing ? 'Add statement' : 'Change statement'}</button>`
        : '',
      x.chg && !S.stale
        ? `<button type="button" class="go" data-unfix="${x.chg.start}" title="Puts back what the report said">Undo my edit</button>`
        : '',
      x.resolved
        ? `<button type="button" class="go" data-unresolve="${esc(x.sig)}">Undo</button>`
        : x.c === 'red' || x.c === 'yellow'
          ? `<button type="button" class="go rs" data-resolve="${esc(x.sig)}" title="You've looked at this and the text stands: it turns green">Accept as written</button>`
          : ''
    ]
      .filter(Boolean)
      .join('');
    const fixHere = canFix && S.fix === x.sig && (inPop ? true : !S.spop);
    return `<div class="slrow c-${x.c}"${inPop ? '' : ` id="slr-${x.i}"`}>${dot(x.c)}<div><div class="t">${esc(x.label)}${x.resolved ? `<span class="res">✓ Reviewed (was ${x.was})</span>` : ''}${x.graded ? '<span class="res edr">✎ Graded by you</span>' : x.chg ? '<span class="res edr">✎ Changed by you</span>' : ''}</div>${said}${chgd}${m}${x.graded ? `<div class="why">Your grade (${esc(x.graded.label.toLowerCase())}), not the calculator’s. ${esc(mmText(x.why || ''))}</div>` : x.why ? `<div class="why">${esc(mmText(x.why))}</div>` : ''}</div><div class="btns">${btns}</div>${fixHere ? fixBox(x) : ''}</div>`;
  }
  // Atul (Dec 1): fix the sentence on the Stoplight: pick a proposed wording (fixed code, from the calculator's grade) or type your own
  function fixBox(x) {
    const t = S.textRead,
      p = CO.propose(x, t, S.res.ck.M);
    const sens = x.missing
      ? []
      : [
          ...new Map(
            (x.said || [])
              .map(s => sentOf(t, s.start))
              .filter(Boolean)
              .map(s => [s.start, s])
          ).values()
        ];
    const diff = (was, now) => {
      let a = 0;
      while (a < was.length && a < now.length && was[a] === now[a]) a++;
      let b = 0;
      while (b < was.length - a && b < now.length - a && was[was.length - 1 - b] === now[now.length - 1 - b]) b++;
      while (a > 0 && /\w/.test(now[a - 1])) a--;
      while (b > 0 && /\w/.test(now[now.length - b])) b--;
      return esc(now.slice(0, a)) + '<b>' + esc(now.slice(a, now.length - b)) + '</b>' + esc(now.slice(now.length - b));
    };
    // Atul (Dec 1): each option says plainly what it does; the measurement is in the row just above, so it isn't repeated here
    const lab = (o, j) =>
      o.how === 'swap'
        ? 'Your sentence, with the grade changed'
        : o.how === 'add'
          ? `Added at the end of ${o.section ? 'section ' + esc(o.section) : 'the text'}`
          : `Replaces “${esc(((x.said || [])[j] || {}).q || (sens[j] || {}).text || '')}”`;
    // physician page (Atul, Dec 8): "Change grade" beside Use this. The reader picks a grade for this finding (S.fixGrade) and fixed
    // code (calc/grade-choice.js) writes the wording for it; with no pick, the proposed wordings are the ones matching the measurements.
    const go = GC() ? GC().options(x, S.res.ck.M) : null,
      gsel = go
        ? `<label class="gsel"><span>Change grade</span><select data-fixgrade aria-label="Change grade: ${esc(go.title)}"><option value="">${S.fixGrade ? 'Back to the proposed wording' : 'Choose…'}</option><optgroup label="${esc(go.title)}${go.own ? ' (EchoGuide’s own bands)' : ''}">${go.list.map(g => `<option value="${g.v}"${g.v === S.fixGrade ? ' selected' : ''}${g.v === go.cur && g.v !== S.fixGrade ? ' disabled' : ''}>${esc(g.label)}${g.v === go.cur ? ' · in your text now' : ''}${g.match ? ' · matches the measurements' : ''}</option>`).join('')}</optgroup></select></label>`
        : '';
    const picked = go && S.fixGrade ? go.list.find(g => g.v === S.fixGrade) : null,
      rg = picked ? GC().regrade(x, t, picked.v) : null;
    const gopt = picked
      ? rg
        ? `<div class="fopt"><div>${rg.sentences.map((sn, j) => `<div class="fk">${rg.how === 'swap' ? 'Your sentence, with the grade you chose' : j ? '' : rg.how === 'add' ? `Added at the end of ${rg.section ? 'section ' + esc(rg.section) : 'the text'}` : `Replaces “${esc(sens.map(q => q.text).join(' ”, “'))}”`}</div><div class="fs gy">“${rg.how === 'swap' && sens[j] ? diff(sens[j].text, sn) : esc(sn)}”</div>`).join('')}${picked.match ? '' : `<div class="gwarn">Your grade, not the calculator’s.${x.measured ? ` Measurements: ${esc(x.measured.word)}${x.measured.detail ? ` · ${esc(mmText(x.measured.detail))}` : ''}.` : ''} It will be marked “Graded by you”.</div>`}</div><div class="gside">${gsel}<button type="button" class="vbtn go" data-fixuse="grade">Use this</button></div></div>`
        : `<div class="fopt"><div><div class="fwhy">No wording could be built for “${esc(picked.label)}” in this sentence: type your own below.</div></div><div class="gside">${gsel}</div></div>`
      : '';
    const opts =
      gopt ||
      p.options
        .map(
          (o, i) =>
            `<div class="fopt"><div>${o.sentences.map((sn, j) => `<div class="fk">${lab(o, j)}</div><div class="fs">“${o.how === 'swap' && sens[j] ? diff(sens[j].text, sn) : esc(sn)}”</div>`).join('')}</div><div class="gside">${i ? '' : gsel}<button type="button" class="vbtn go" data-fixuse="${i}">Use this</button></div></div>`
        )
        .join('') ||
      (go
        ? `<div class="fopt"><div>${sens.map(sn => `<div class="fk">Your sentence</div><div class="fs">“${esc(sn.text)}”</div>`).join('')}</div><div class="gside">${gsel}</div></div>`
        : '');
    const pl = x.missing ? CO.place(t, x.key) : null;
    const own = x.missing
      ? `<textarea class="fown" rows="2" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" data-own="add" placeholder="Type the sentence to add"></textarea><div class="fk">It is added at the end of ${pl && pl.section ? 'section ' + esc(pl.section) : 'the text'}.</div>`
      : sens
          .map(
            sn =>
              `<textarea class="fown" rows="2" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" data-own="${sn.start}">${esc(sn.text)}</textarea>`
          )
          .join('');
    return `<div class="fix" data-fixsig="${esc(x.sig)}"><div class="fh">${x.missing ? 'Add statement' : 'Change statement'} <span>here in Echo Stoplight. Your report does not change.</span></div>
      <div class="fcols"><div>${opts ? `<div class="fl">${picked ? 'Wording <span>for the grade you chose</span>' : p.options.length ? `Proposed wording${p.options.length > 1 ? 's' : ''} <span>to match the measurements</span>` : 'Change the grade'}</div>${opts}` : p.why ? `<div class="fwhy">${esc(p.why)}</div>` : ''}</div>
      <div><div class="fl">${opts ? 'Or type' : 'Type'} your own</div>${own}
      <div class="frow"><button type="button" class="vbtn" data-fixown>Use my wording</button><button type="button" class="linkbtn" data-fixcancel>Cancel</button></div></div></div>
      <p class="fnote">Proposed wordings are written by fixed code from the calculator's result and are offered only when the calculator has a definite grade. ${go ? 'A grade you choose is your own: it is marked “Graded by you” when it differs from the measurements, and the measurements stay as they are. ' : ''}You decide which words stand.</p></div>`;
  }
  // the report text with each quoted phrase coloured by its worst stoplight row; unread sentences dotted
  // Simplified analysis under each report section heading (Atul, Dec 7, 2026; both pages): one condensed line per section with the
  // calculator's own Simplified analysis rows for that structure (calc/summary.js, fixed code), in words with the measurement in
  // brackets, so the reader doesn't flip between Simplified analysis and the Stoplight. Neutral (no green/yellow/red), so it isn't
  // confused with the Stoplight colours: abnormal readings are in bold, ungraded ones faint. Short labels and abbreviations are for
  // display only; nothing here grades anything. Click a reading for Detailed analysis.
  const SEC = [
    // [section title test, Simplified analysis rows]; a title naming size/function/walls/diastolic narrows the LV/RV rows to those
    [/\bLV\b|left ventric/i, ['lv_size', 'lv_fn', 'lv_wall', 'lv_dd']],
    [/\bRV\b|right ventric/i, ['rv_size', 'rv_fn']],
    [/atri(a|um)|\bLA\b|\bRA\b/i, ['la_size', 'ra_size']],
    [/valv|mitral|tricusp|pulmon(ic|ary) valve/i, ['valves']],
    [/aort(a\b|ic root)|^aorta|great vessel/i, ['aorta']],
    [/pericard/i, ['peri']]
  ];
  const NARROW = {
    lv_size: /size|dimension|dilat/i,
    lv_fn: /function|systol|EF\b/i,
    lv_wall: /wall|thick|mass|hypertroph/i,
    lv_dd: /diast/i,
    rv_size: /size|dilat/i,
    rv_fn: /function|systol/i
  };
  // the measurement it rests on, from the row's own detail line; grade words in brackets after the main value are dropped
  function secMeas(x) {
    if (x.tone === 'na' || !x.detail) return '';
    const seg = x.detail.split(' · ').filter(p => !/not available/.test(p));
    const bare = p => p.replace(/ \((?![^)]*\d)[^)]*\)$/, '').replace(/ \(([a-z ]+);[^)]*\)$/, '');
    if (x.key === 'lv_wall') {
      // a geometry statement rests on the LV mass index and RWT; otherwise the walls themselves
      if (/remodelling|hypertrophy|linear wall/i.test(x.word))
        return (
          seg
            .filter(p => /^(LVMI|RWT) /.test(p))
            .map(bare)
            .join(', ') || seg[0]
        );
      return seg[0];
    }
    // the LV diameter keeps its own grade in brackets only when the row isn't normal (the volume index decides the row)
    if (x.key === 'lv_size') return seg.map((p, k) => (k && x.tone !== 'normal' ? p : bare(p))).join(', ');
    if (x.key === 'aorta')
      return seg
        .map(p =>
          bare(p)
            .replace(/^Root/, 'root')
            .replace(/^Ascending/, 'ascending')
        )
        .join(', ');
    if (x.key === 'valves' || x.key === 'peri') return '';
    if (x.main) return x.main; // RV function: TAPSE, S′ and FAC as measured (Dec 16)
    return bare(seg[0]);
  }
  function secKeys(title) {
    let keys = [];
    for (const [re, ks] of SEC) if (re.test(title)) keys = keys.concat(ks);
    if (/aortic valve/i.test(title)) keys = keys.filter(k => k !== 'aorta');
    const nar = keys.filter(k => NARROW[k] && NARROW[k].test(title));
    if (nar.length) keys = keys.filter(k => !NARROW[k] || nar.includes(k));
    return keys;
  }
  const SHORT = {
    lv_size: 'Size',
    lv_fn: 'Function',
    lv_wall: 'Walls',
    lv_dd: 'Diastolic',
    rv_size: 'Size',
    rv_fn: 'Function',
    la_size: 'LA',
    ra_size: 'RA',
    valves: 'Valves',
    aorta: 'Aorta',
    peri: 'Effusion'
  };
  const abW = w =>
    w
      .replace(/ LV hypertrophy/, ' LVH')
      .replace(/ LV remodelling/, ' remodelling')
      .replace(/^Normal diastolic function$/, 'Normal')
      .replace(/diastolic dysfunction/, 'DD')
      .replace(/^Insufficient measurements to assess$/, 'insufficient data')
      .replace(/^Not graded: not enough information$/, 'not graded (not enough data)')
      .replace(/^Not assessed$/, 'not assessed')
      .replace(/^None moderate or more$/, 'none ≥ moderate')
      .replace(/ \((root|ascending)\)$/, (m, k) => (k === 'root' ? ' root' : ' ascending'))
      .replace(/^Aortic root/, 'Root')
      .replace(/^Ascending aorta/, 'Ascending')
      .replace(/ascending aorta/g, 'ascending');
  const abM = m =>
    m
      .replace(/LVEDV\/BSA/g, 'LVEDVi')
      .replace(/LV mass index/g, 'LVMI')
      .replace(/RV basal index/g, 'RV basal/BSA')
      .replace(/RAVI \(disks\)/g, 'RAVI')
      .replace(/ %/g, '%');
  const seg = x => {
    if (x.tone === 'na' && x.key !== 'lv_dd' && x.key !== 'valves') return null; // nothing measured: left out of the line
    const ms = x.key === 'valves' ? '' : x.key === 'flags' ? x.detail : secMeas(x),
      ab = x.tone !== 'normal' && x.tone !== 'na' && x.tone !== 'warn',
      dim = x.tone === 'na' || x.tone === 'warn';
    return `<span role="button" tabindex="0" class="sseg${ab ? ' ab' : ''}${dim ? ' na' : ''}"${x.group ? ` data-goto="${esc(x.group)}"` : ''} title="${esc(x.label + ': ' + x.word + (x.detail ? ' · ' + mmText(x.detail) : ''))}"><span class="sk">${esc(SHORT[x.key] || x.label)}</span> <span class="sw">${esc(abW(x.word))}</span>${ms ? ` <span class="sm">${esc(abM(mmText(ms)))}</span>` : ''}</span>`;
  };
  const line = list => {
    const parts = list.map(seg).filter(Boolean);
    return parts.length
      ? `<div class="secline" title="Simplified analysis (EchoGuide’s calculator, ASE tables). Not a Stoplight colour.">${parts.join('<span class="ssep">·</span> ')}</div>`
      : '';
  };
  // Dec 8 (Atul): a heading with readings opens and closes them; one open at a time, the left ventricle first
  const secHead = (html, k, open) =>
    `<span class="sec secb" role="button" tabindex="0" data-sec="${k}" aria-expanded="${open}" title="${open ? 'Hide' : 'Show'} the Simplified analysis for this section"><span class="chev" aria-hidden="true">${open ? '▾' : '▸'}</span>${html}</span>`;
  function secRow(title, rows) {
    if (!rows || !title) return '';
    const list = secKeys(title)
      .map(k => rows.find(r => r.key === k))
      .filter(x => x && !(x.key === 'peri' && x.tone === 'na'));
    return list.length ? line(list) : '';
  }
  // Simplified analysis rows that no section heading of this report took (e.g. no AORTA section), plus Other red flags
  function secRest(t, rows) {
    if (!rows) return '';
    const took = new Set();
    for (const s of RT.sections(t)) if (s.head && s.title) secKeys(s.title).forEach(k => took.add(k));
    const list = rows.filter(x => !took.has(x.key) && x.tone !== 'na' && !(x.key === 'flags' && x.tone === 'normal'));
    if (!list.length) return '';
    const open = S.secOpen === 'rest';
    return `<div class="secrest">${secHead('Also in the Simplified analysis', 'rest', open)}${open ? line(list) : ''}</div>`;
  }
  function highlight(t, rows, notes) {
    const RANKC = { grey: 0, green: 1, blue: 2, yellow: 3, red: 4 },
      NAME = ['grey', 'green', 'blue', 'yellow', 'red'];
    const col = new Int8Array(t.length).fill(-1),
      ref = new Array(t.length).fill(''),
      un = new Int32Array(t.length);
    const all = rows.map(x => [x, 'slr-' + x.i]).concat(notes.map((x, j) => [x, 'slr-n' + j]));
    for (const [x, id] of all)
      for (const s of x.said || [])
        for (let i = s.start; i < s.end && i < t.length; i++) {
          if (RANKC[x.c] > col[i]) {
            col[i] = RANKC[x.c];
            ref[i] = id;
          }
        }
    const part = new Uint8Array(t.length);
    for (const [x] of all)
      for (const s of x.said || []) if (s.by === 'part') for (let i = s.start; i < s.end && i < t.length; i++) part[i] = 1;
    for (const s of S.res.unread)
      for (const [a, b] of s.spans) for (let i = a; i < b; i++) if (/\S/.test(t.slice(a, b))) un[i] = s.start + 1;
    const secs = RT.sections(t),
      head = new Uint8Array(t.length),
      ind = new Uint8Array(t.length);
    for (const s of secs) {
      if (s.head) for (let i = s.head[0]; i < s.head[1]; i++) head[i] = 1;
      if (RT.INDICATION.test(s.title) || RT.QUALITY.test(s.title)) for (let i = s.start; i < s.end; i++) ind[i] = 1; // Dec 8: study quality shown faint, not read
    }
    const ed = new Uint8Array(t.length);
    for (const k of S.res.ch ? S.res.ch.marks : []) for (let i = k.start; i < k.end && i < t.length; i++) ed[i] = 1;
    const si = new Int32Array(t.length);
    for (const s of RT.sentences(t))
      if (s.quality)
        for (let i = s.start; i < s.end; i++) ind[i] = 1; // Dec 8: a "Study quality: …" line, shown faint
      else if (!s.indication) for (let i = s.start; i < s.end; i++) si[i] = s.start + 1; // Dec 3: click any sentence
    // which heading's readings are open: the reader's choice, else the first left ventricle section, else the first with readings
    const lines = secs.filter(s => s.head).map(s => secRow(s.title, S.res.rows)),
      lvFirst = secs.filter(s => s.head).findIndex((s, k) => lines[k] && secKeys(s.title).some(x => /^lv_/.test(x))),
      open = S.secOpen !== undefined ? S.secOpen : lvFirst >= 0 ? lvFirst : lines.findIndex(Boolean);
    S.secNow = open;
    let h = '',
      i = 0,
      hk = -1;
    while (i < t.length) {
      let j = i + 1;
      while (
        j < t.length &&
        col[j] === col[i] &&
        ref[j] === ref[i] &&
        un[j] === un[i] &&
        head[j] === head[i] &&
        ind[j] === ind[i] &&
        ed[j] === ed[i] &&
        part[j] === part[i] &&
        si[j] === si[i]
      )
        j++;
      const ds = si[i] && !head[i] ? ` data-s="${si[i] - 1}"` : '';
      const seg = ed[i] && !head[i] ? `<span class="ed" title="Changed by you">${esc(t.slice(i, j))}</span>` : esc(t.slice(i, j));
      if (head[i]) {
        hk++;
        const ttl = seg.replace(/^\[|\]$/g, '');
        if (lines[hk] && !WS) h += secHead(ttl, hk, open === hk) + (open === hk ? lines[hk] : '');
        else h += `<span class="sec">${ttl}</span>`;
        if (t[j] === '\n') j++;
      } // the title is a block; drop its line break
      else if (col[i] >= 0)
        h += `<mark class="h-${NAME[col[i]]}${part[i] ? ' part' : ''}" data-row="${ref[i]}"${ds}${part[i] ? ' title="Read in part: some words were passed over"' : ''}>${seg}</mark>`;
      else if (un[i]) h += `<span class="unread"${ds} title="Not read: click to see it or edit it">${seg}</span>`;
      else if (ind[i]) h += `<span class="ind">${seg}</span>`;
      else h += ds && /\S/.test(t.slice(i, j)) ? `<span class="snt"${ds}>${seg}</span>` : seg;
      i = j;
    }
    return h;
  }
  // Atul (Dec 1): each report section the reader changed, in full, with the edited sentences highlighted, and a line asking
  // them to make the same edits in their own report (Echo Stoplight never writes to it)
  function changesBox() {
    const ch = S.res.ch;
    if (!ch || !ch.n) return '';
    const t = S.textRead,
      k = ch.sections.length;
    const sec = (s, i) => {
      let h = '',
        at = s.start;
      for (const m of s.marks) {
        h += esc(t.slice(at, m.start)) + `<mark>${esc(t.slice(m.start, m.end))}</mark>`;
        at = m.end;
      }
      h += esc(t.slice(at, s.end));
      const was = s.marks
        .map(
          m =>
            `<li>${m.was ? `<span class="k">Before:</span>“${esc(m.was)}” <span class="arr">→</span> <span class="k">Now:</span>“${esc(m.text)}”` : `<span class="k">Added:</span>“${esc(m.text)}”`}</li>`
        )
        .concat(s.removed.map(r => `<li><span class="k">Removed:</span>“<s>${esc(r.text)}</s>”</li>`))
        .join('');
      return `<div class="chgsec"><div class="chgh"><span class="sec">${esc(s.title || 'Report text')}</span>${s.text ? `<button type="button" class="linkbtn" data-copysec="${i}">Copy this section</button>` : ''}</div>${s.text ? `<div class="chgt">${h}</div>` : ''}<ul class="chgwas">${was}</ul></div>`;
    };
    return `<div class="chg" id="slChg"><h3>Your edits to the report text <span>${ch.n} sentence${ch.n === 1 ? '' : 's'} in ${k} section${k === 1 ? '' : 's'}</span></h3>
      <p class="chgask"><b>Your report has not changed.</b> Make the same edits in your reporting app. Each section you changed is shown in full, with the edited sentences highlighted.</p>
      ${ch.sections.map(sec).join('')}
      <div class="row"><button type="button" class="linkbtn" data-undoall>Undo all my edits</button></div></div>`;
  }

  /* simplified and detailed analysis: the calculator's own views (same as the EchoGuide calculator) */
  const TW = {
    normal: 'normal',
    mild: 'mild',
    moderate: 'moderate',
    mod_low: 'moderate',
    mod_high: 'severe',
    severe: 'severe',
    warn: 'warn',
    na: 'na',
    flag: 'flag',
    borderline: 'flag',
    abnormal: 'flag'
  };
  const WARN = {
    boundary: 'On a printed boundary',
    gap: 'Gap in the table',
    below: 'Below normal range',
    above: 'Above normal range',
    'needs-sex': 'Needs sex',
    pattern: 'Pattern only',
    invalid: 'Check value'
  };
  const LABEL = { normal: 'Normal', mild: 'Mildly abnormal', moderate: 'Moderately abnormal', severe: 'Severely abnormal' };
  // the row across the top of both analysis views (Atul, Nov 26): heart rate, blood pressure, BSA side by side
  const SHOW_EDIT_NOTE = true; // mockup (Atul, Nov 26: leaning no)
  let raviShown = 0;
  function vitals(r) {
    const body = r.groups.find(g => g.key === 'body'),
      bsa = body && body.items.find(i => i.id === 'bsa');
    const hr = S.values.hr,
      bp = (S.vitals || {}).bp;
    const cell = (k, v, u) =>
      `<div class="vcell"><span class="vk">${k}:</span> <span class="vv">${v ? esc(String(v)) : '–'}${v && u ? `<small>${u}</small>` : ''}</span></div>`;
    // no BSA in the paste and none back-calculated: a box to type it (Atul, Nov 26)
    const bsaCell =
      bsa || S.values.bsa
        ? cell('BSA', bsa ? bsa.shown : S.values.bsa, 'm²')
        : `<div class="vcell vadd"><span class="vk">BSA:</span> <input id="slBsa" inputmode="decimal" aria-label="BSA in m²" placeholder="e.g. 1.87"><small>m²</small><button type="button" class="linkbtn" data-bsaadd>Add</button><span class="vnote">${esc(S.bsaWhy || 'Not in the paste: add it to index LV volumes, mass and other values.')}</span></div>`;
    return (
      (S.staleMeas ? staleBox() : '') +
      `<div class="vrow">${cell('Heart rate', hr, 'bpm')}${cell('Blood pressure', bp, 'mmHg')}${bsaCell}</div>` +
      refusedLine(r) +
      (S.src.rhythm_af === 'report text'
        ? '<div class="vaf"><b>Rhythm: atrial fibrillation</b> (from the report text). The calculator was set to atrial fibrillation: the diastolic grading chart is not applied.</div>'
        : '') +
      // a treated mitral valve has one line below, for its grading and the diastolic chart together
      DDX.filter(([id]) => id !== 'rhythm_af' && S.src[id] === 'report text' && !(id === 'dd_x_mvi' && S.src.x_pmv === 'report text'))
        .map(
          ([id, name]) =>
            `<div class="vaf"><b>${esc(name)}</b> (from the report text${S.ddxQ && S.ddxQ[id] ? `: \u201c${esc(S.ddxQ[id])}\u201d` : ''}). The ASE 2025 diastolic algorithm is not applied. <button type="button" class="linkbtn" data-ddx="${id}">Not the case</button></div>`
        )
        .join('') +
      TREATED.filter(([id]) => S.src[id] === 'report text')
        .map(
          ([id, valve]) =>
            `<div class="vaf"><b>${S.values[id] === 2 ? 'Repaired' : 'Replaced'} ${valve} valve</b> (from the report text${S.ddxQ && S.ddxQ[id] ? `: \u201c${esc(S.ddxQ[id])}\u201d` : ''}). This valve is not graded for now (EchoGuide\u2019s own rule)${id === 'x_pmv' && S.values.dd_x_mvi === 1 ? ', and the ASE 2025 diastolic algorithm is not applied' : ''}. <button type="button" class="linkbtn" data-ddx="${id}">Not the case</button></div>`
        )
        .join('')
    );
  }
  // Atul (Dec 25; EchoGuide's own rule, C46): every value outside its believable range is named once, above the results
  function refusedLine(r) {
    const n = r.refused.length;
    return n
      ? `<div class="vaf vchk" role="status"><b>Check ${n === 1 ? 'this measurement' : 'these measurements'}:</b> ${r.refused
          .map(x => esc(mmText(`${x.name}${x.calc ? ', calculated' : ''} (believable range ${x.range})`)))
          .join('; ')}. EchoGuide does not use ${n === 1 ? 'it' : 'them'} (its own rule).</div>`
      : '';
  }
  // an entered value that was refused: its own row can be edited, a row calculated in its place can't
  const wasRefused = (r, id) => r.refused.some(x => x.id === id && !x.calc);
  function simple() {
    const { r, rows } = S.res;
    if (!Object.keys(S.values).length) return `${keptNote()}<div class="unreadbox">No measurements were read.</div>`;
    return `<div class="cres">${vitals(r)}${keptNote()}${flags()}<div class="csimple">${rows
      .map(x => {
        const t = TW[x.tone] || 'warn',
          g = r.groups.find(gg => gg.key === x.group);
        return `<div class="srow s-${t}"><div class="sl">${esc(x.label)}</div><div class="sv"><span class="badge2 b-${t}">${esc(x.word)}</span>${x.detail ? `<span class="sd">${esc(mmText(x.detail))}</span>` : ''}${x.note ? `<span class="sd syn">${esc(mmText(x.note))}</span>` : ''}</div>${g ? `<button type="button" class="sgo" data-goto="${x.group}">Details</button>` : '<span></span>'}</div>`;
      })
      .join('')}</div>
      <p class="snote">Each line comes from the graded results in the detailed analysis. Sizes use volume/BSA where available, otherwise a linear dimension.</p></div>`;
  }
  function badge(it) {
    if (it.status === 'graded')
      return `<span class="badge2 b-${it.grades[0]}">${esc(it.word || it.flagWord ? it.message : LABEL[it.grades[0]] || it.message)}</span>`;
    if (it.status === 'warn') return `<span class="badge2 b-warn${it.lean ? ' b-lean' : ''}">${esc(it.warnText || 'Check')}</span>`;
    if (WARN[it.status]) return `<span class="badge2 b-warn">${esc(WARN[it.status])}</span>`;
    return '';
  }
  // Dec 10 (Atul): the reader ticks the ASE 2025 Figure 3 exclusions here; text- and measurement-derived ones show where they came from
  function ddxBox(g) {
    const dg = g.items.find(i => i.id === 'dd_grade');
    if (!dg) return '';
    const exM = (dg.excluded || []).filter(id => S.values[id] !== 1);
    const chip = ([id, name]) => {
      const meas = exM.includes(id),
        on = meas || S.values[id] === 1,
        from = meas
          ? 'from the measurements'
          : S.src[id] === 'report text'
            ? 'from the report text'
            : S.src[id] && S.src[id] !== 'you chose'
              ? 'from the measurements entry'
              : '';
      return `<label class="ddxc${on ? ' on' : ''}"><input type="checkbox" data-ddx="${id}"${on ? ' checked' : ''}${meas ? ' disabled' : ''}> ${esc(name)}${from ? ` <small>(${from})</small>` : ''}</label>`;
    };
    return `<div class="ddx"><div class="ddxh">The ASE 2025 diastolic algorithm (Figure 3) is not applied in:</div><div class="ddxl">${DDX.map(chip).join('')}</div><div class="ddxn">Tick a condition only when the report or the patient\u2019s history states it. EchoGuide doesn\u2019t infer one from a single number, except a mitral valve area of 1.5 cm² or less, a mitral pressure half-time of 150 ms or more, and prosthetic mitral valve measurements.</div></div>`;
  }
  function detailed() {
    const { r } = S.res;
    if (!Object.keys(S.values).length) return `${keptNote()}<div class="unreadbox">No measurements were read.</div>`;
    const info = S.measInfo
      ? `${S.measInfo.read ? `${S.measInfo.read} values read from the report export` : ''}${S.measInfo.typed ? `${S.measInfo.read ? ', ' : ''}${S.measInfo.typed} from typed lines` : ''}${S.measInfo.aside ? `, ${S.measInfo.aside} not used (duplicates, stress data or another method of the same measurement)` : ''}${S.measInfo.unknown ? `, ${S.measInfo.unknown} export codes not known yet` : ''}.`
      : '';
    const notes = r.notes.length ? `<ul class="cnotes">${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
    // Atul (Nov 26): grouped by structure, laid out in columns, with jump buttons (LV, RV, Mitral…) at the top
    const one = g => {
      let c = `<div class="cgrp" id="cg-${g.key}"><div class="cgh"><b>${esc(g.title)}</b>${g.topic ? `<button type="button" class="ctabtn" style="margin:0" data-ase="${esc(g.topic)}" data-img="${g.img || 0}">ASE table</button>` : ''}</div>`;
      if (g.notes && g.notes.length) c += `<ul class="cnotes gnotes">${g.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
      if (g.key === 'dia') c += ddxBox(g);
      // reading test page (Atul, Dec 15): the diastolic chart's rows as one step-by-step block (src/stoplight-diasteps.js, display only)
      const DS = g.key === 'dia' && window.EchoSLDiaSteps && window.EchoSLDiaSteps.ready(g.items) ? window.EchoSLDiaSteps : null;
      for (const it of g.items) {
        if (DS && DS.replaces(it.id)) continue;
        const warnMsg = WARN[it.status] ? it.message : '';
        const meta = [it.normal, warnMsg, it.status === 'info' && it.message ? it.message : ''].filter(Boolean);
        const eid = it.input || it.id,
          own = !(it.derived && wasRefused(r, eid)); // false: calculated in place of a refused value, whose own row is below
        const ck = g.key + ':' + it.id,
          chg = S.changed && S.changed[ck],
          ed = own && S.edits[eid];
        const editable = own && S.edit && byId[eid] && eid in S.values && !it.word;
        const dv = dispVal(it),
          mmb = toMM(it),
          boxV = eid in S.pending ? S.pending[eid] : mmb ? x10(String(S.values[eid])) : S.values[eid];
        const val = editable
          ? `<span class="val"><input class="ein" data-eid="${eid}" data-mm="${mmb ? 1 : ''}" inputmode="decimal" aria-label="${esc(it.label)}" value="${esc(String(boxV))}"> ${dv.unit ? `<small>${esc(dv.unit)}</small>` : ''}</span>`
          : `<span class="val">${it.word && !it.showVal ? '' : esc(dv.shown)}${dv.unit && (!it.word || it.showVal) ? ` <small>${esc(dv.unit)}</small>` : ''}</span>`;
        const marks =
          (ed
            ? `<div class="emark">Edited · ${ed.from === '–' ? 'not in the report' : `was ${esc(mmb ? x10(String(ed.from)) : String(ed.from))}${dv.unit ? ' ' + esc(dv.unit) : ''}`}${ed.how ? ` · ${esc(mmText(ed.how))}` : ''}</div>`
            : '') +
          (chg && !ed ? `<div class="emark">Changed · was ${esc(mmText(chg))}</div>` : '') +
          (S.edit && it.id === 'lavi' ? `<button type="button" class="linkbtn" data-lavhelp>Recalculate LAVI from LA areas</button>` : '') +
          (S.edit && /^ravi_(disks|al)$/.test(it.id) && !raviShown++
            ? `<button type="button" class="linkbtn" data-ravhelp>Recalculate RAVI from RA area</button>`
            : '');
        c += `<div class="citem dense${chg || ed ? ' chg' : ''}"><div class="cl"><span class="nm">${esc(it.label)}</span>${badge(it)}${val}</div>
          ${marks}${meta.length ? `<div class="cmeta">${meta.map(x => esc(mmText(mmb ? String(x).replace(/range \((\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\)/g, (a0, a1, a2) => `range (${x10(a1)}–${x10(a2)} ${dv.unit})`) : x))).join(' · ')}</div>` : ''}${it.how && it.how !== 'As entered' ? `<div class="${it.cta ? 'csum' : 'chow'}">${esc(DS && it.id === 'dd_grade' ? DS.lead : mmText(it.how))}</div>` : ''}${it.link ? `<div><a class="linkbtn" href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.linkText || 'Source')}</a></div>` : ''}${EF ? EF.tag(it, g.items, S) + EF.ask(it, g.items, S, allSt()) : ''}</div>`;
        if (DS && it.id === 'dd_grade') c += DS.html(g.items);
      }
      return c + '</div>';
    };
    const used = new Set(),
      secs = [];
    for (const [id, name, keys] of DSECT) {
      const gs = keys.map(k => r.groups.find(g => g.key === k)).filter(Boolean);
      gs.forEach(g => used.add(g.key));
      if (gs.length) secs.push([id, name, gs]);
    }
    const rest = r.groups.filter(g => !used.has(g.key));
    if (rest.length) {
      const o = secs.find(x => x[0] === 'other');
      if (o) o[2].push(...rest);
      else secs.push(['other', 'Other', rest]);
    }
    const jump = `<nav class="djump" aria-label="Jump to a section">${secs.map(([id, name]) => `<button type="button" data-djump="${id}">${esc(name)}</button>`).join('')}</nav>`;
    raviShown = 0;
    return `<div class="cres dres">${vitals(r)}${keptNote()}${flags()}${notes}${matchBox()}${editBar(info)}${jump}<div class="dcols">${secs.map(([id, name, gs]) => `<section class="dsec" id="ds-${id}"><h3 class="dsh">${esc(name)}</h3>${gs.map(one).join('')}</section>`).join('')}</div></div>`;
  }
  /* ---------- calculated values that don't match their measurements (Atul, Dec 7, 2026; both pages) ----------
     After a report is brought in, calc/recalc-check.js recalculates each printed calculated value from the report's own
     measurements (fixed code); a mismatch beyond rounding + 5% (EchoGuide's own convention) is shown at the top of Simplified
     and Detailed analysis with "Use EchoGuide's value" (through Edit measurements: marked Edited, Reset to the report undoes it)
     or "Keep the report's". Nothing is sent and the report is never changed. */
  const RC = window.EchoRecalc;
  function measRead(used, values) {
    S.rcHalf = used ? RC.halfSteps(used, values) : {};
    S.rcKeep = {};
    S.rcUsed = {};
  }
  const rcUnit = u => (u ? ' ' + u : '');
  function rcFind() {
    if (!RC || !S.values) return [];
    const methods = {};
    for (const [id, src] of Object.entries(S.src || {})) {
      const m = /^export (.+)$/.exec(src);
      if (m && ST.METHOD[m[1]]) methods[id] = ST.METHOD[m[1]];
    }
    // only values as the report gave them (an edited value or one recalculated after an edit isn't checked again)
    const V = {};
    for (const [id, v] of Object.entries(S.values)) if (S.src[id] !== 'edited' && !(S.res && wasRefused(S.res.r, id))) V[id] = v;
    return RC.check(V, S.rcHalf || {}, {
      methods,
      mvaByPht: S.src.mva === 'export 958',
      skipIndex: S.src.bsa === 'back-calculated'
    });
  }
  function flags() {
    const all = rcFind(),
      open = all.filter(x => !(S.rcKeep || {})[x.id]),
      kept = all.filter(x => (S.rcKeep || {})[x.id]),
      used = Object.entries(S.rcUsed || {}).filter(([id]) => S.edits && S.edits[id]);
    if (!open.length && !kept.length && !used.length) return '';
    const fmt = (v, d) => esc(String(+Number(v).toFixed(d)));
    const row = x =>
      `<div class="rcrow"><div class="rcl"><b>${esc(x.label)}</b><div class="rcv"><span class="rch">In your report: <b>${fmt(x.have, x.d)}${rcUnit(x.unit)}</b></span><span class="rcarrow" aria-hidden="true">→</span><span class="rcc">EchoGuide calculates: <b>${esc(x.shown)}${rcUnit(x.unit)}</b></span></div><div class="rchow">${esc(x.how)}${x.others.length ? `<br>${x.others.map(esc).join('<br>')}` : ''}</div></div><div class="rcb"><button type="button" class="vbtn primary" data-rcuse="${x.id}">Use EchoGuide’s value</button><button type="button" class="linkbtn" data-rckeep="${x.id}">Keep the report’s</button></div></div>`;
    let h = '';
    if (open.length)
      h += `<div class="rcbox" role="alert"><div class="rchead"><span class="rcicon" aria-hidden="true">⚠</span><div><b>Measurement discrepancy: ${open.length} calculated value${open.length > 1 ? 's don’t' : ' doesn’t'} match ${open.length > 1 ? 'their' : 'its'} measurements.</b><div class="rcsub">A measurement may have been changed without recalculating. EchoGuide recalculated ${open.length > 1 ? 'them' : 'it'} from the report’s own measurements.</div></div>${open.length > 1 ? '<button type="button" class="vbtn" data-rcuse="*">Use all EchoGuide’s values</button>' : ''}</div>${open.map(row).join('')}<p class="rcfoot">Do you want EchoGuide to recalculate? Using EchoGuide’s value changes the analysis here only. <b>Update it in your reporting app too:</b> EchoGuide never changes your report. A difference counts only when it is beyond the rounding of the printed numbers plus 5% (EchoGuide’s own rule).</p></div>`;
    const done = [
      ...used.map(
        ([id, u]) =>
          `<li>✓ <b>${esc(u.label)}</b>: using EchoGuide’s ${esc(u.to)}${rcUnit(u.unit)} (your report: ${esc(u.from)}${rcUnit(u.unit)}); values calculated from it are recalculated too. <b>Update it in your reporting app.</b> <button type="button" class="linkbtn" data-rcundo="${id}">Undo</button></li>`
      ),
      ...kept.map(
        x =>
          `<li>Kept as in your report: <b>${esc(x.label)}</b> ${fmt(x.have, x.d)}${rcUnit(x.unit)} (EchoGuide calculates ${esc(x.shown)}${rcUnit(x.unit)}). <button type="button" class="linkbtn" data-rcunkeep="${x.id}">Show again</button></li>`
      )
    ];
    if (done.length) h += `<ul class="rcdone">${done.join('')}</ul>`;
    return h;
  }
  function rcClick(e) {
    const u = e.target.closest('[data-rcuse]');
    if (u) {
      const list = rcFind().filter(x => !S.rcKeep[x.id] && (u.dataset.rcuse === '*' || x.id === u.dataset.rcuse));
      if (!list.length) return true;
      const ch = {},
        how = {};
      for (const x of list) {
        const v = +Number(x.calc).toFixed(x.d);
        ch[x.id] = v;
        how[x.id] = 'Recalculated by EchoGuide: ' + x.how;
        S.rcUsed[x.id] = { label: x.label, unit: x.unit, from: String(+Number(x.have).toFixed(x.d)), to: String(v), orig: x.have };
      }
      applyEdits(ch, how);
      return true;
    }
    const k = e.target.closest('[data-rckeep],[data-rcunkeep]');
    if (k) {
      if ('rckeep' in k.dataset) S.rcKeep[k.dataset.rckeep] = true;
      else delete S.rcKeep[k.dataset.rcunkeep];
      render();
      return true;
    }
    const un = e.target.closest('[data-rcundo]');
    if (un) {
      const id = un.dataset.rcundo,
        u = S.rcUsed[id];
      delete S.rcUsed[id];
      if (u) applyEdits({ [id]: u.orig });
      return true;
    }
    return false;
  }

  /* ---------- edit measurements and recalculate (Atul, Nov 26) ----------
     Edits stay in Stoplight: Cerebrum's measurements don't change. A printed value calculated from an edited measurement
     (e.g. the report's LAVI after an LA volume edit) is set aside so EchoGuide recalculates it from the edit. */
  const DEPS = {
    bsa: ['height', 'weight'],
    bmi: ['height', 'weight'],
    lavi: ['lav', 'bsa', 'height', 'weight'],
    ravi_disks: ['rav', 'bsa', 'height', 'weight'],
    ravi_al: ['rav', 'bsa', 'height', 'weight'],
    lvmass_lin: ['ivsd', 'lvpwd', 'lvidd'],
    lvmass_lin_i: ['ivsd', 'lvpwd', 'lvidd', 'lvmass_lin', 'bsa', 'height', 'weight'],
    rwt: ['lvpwd', 'lvidd'],
    fs: ['lvidd', 'lvids'],
    lvidd_i: ['lvidd', 'bsa', 'height', 'weight'],
    lvids_i: ['lvids', 'bsa', 'height', 'weight'],
    lvedv_i: ['lvedv', 'bsa', 'height', 'weight'],
    lvesv_i: ['lvesv', 'bsa', 'height', 'weight'],
    lvef: ['lvedv', 'lvesv'],
    e_avg: ['e_sept', 'e_lat'],
    ee_sept: ['mv_e', 'e_sept'],
    ee_lat: ['mv_e', 'e_lat'],
    ee_avg: ['mv_e', 'e_sept', 'e_lat', 'e_avg'],
    mv_ea: ['mv_e', 'mv_a'],
    ava: ['lvot_d', 'lvot_vti', 'av_vti', 'lvot_vmax', 'av_vmax'],
    avai: ['ava', 'lvot_d', 'lvot_vti', 'av_vti', 'lvot_vmax', 'av_vmax', 'bsa', 'height', 'weight'],
    av_vr: ['lvot_vmax', 'av_vmax'],
    av_pg: ['av_vmax'],
    tr_pg: ['trv'],
    rvsp: ['trv', 'tr_pg', 'rap', 'ivc', 'ivc_collapse'],
    sv: ['lvot_d', 'lvot_vti'],
    svi: ['sv', 'lvot_d', 'lvot_vti', 'bsa', 'height', 'weight'],
    rv_basal_i: ['rv_basal', 'bsa', 'height', 'weight']
  };
  // Atul (Dec 24): after Check again with the same measurements box; and (Dec 25) when edits were not kept, and why
  function keptNote() {
    const n = S.kept;
    if (S.lost)
      return `<div class="enote" role="status">Your ${S.lost.n === 1 ? 'edited measurement was' : `${S.lost.n} edited measurements were`} not kept, because ${S.lost.why}.</div>`;
    return n && Object.keys(S.edits).length
      ? `<div class="enote" role="status">Your ${n === 1 ? 'edited measurement was' : `${n} edited measurements were`} kept, because the measurements box has not changed. <button type="button" class="linkbtn" data-ereset>Reset to the report</button></div>`
      : '';
  }
  function editBar(info) {
    // one line with the 'values read' note (Atul, Nov 26)
    const n = Object.keys(S.edits).length,
      nc = S.changed ? Object.keys(S.changed).length : 0;
    if (S.edit)
      return `<div class="ebar"><span><b>Edit measurements.</b> Change any value, then press Recalculate.</span><button type="button" class="vbtn primary" data-erecalc>Recalculate</button><button type="button" class="linkbtn" data-ecancel>Cancel</button></div>`;
    const tools = `<div class="dtools">
      <button type="button" class="dtool" data-eon><b><span aria-hidden="true">✎</span> ${n ? 'Edit more measurements' : 'Edit measurements'}</b><small>Change a value and recalculate everything downstream</small></button>
      <button type="button" class="dtool" data-ocopen><b><span aria-hidden="true">＋</span> Calculate other measurements</b><small>Dimensionless index, PISA, stroke volume, Qp/Qs and more</small></button></div>`;
    if (!n) return tools + (info ? `<p class="dinfo">${esc(info)} Edits stay in Stoplight; your reporting app isn’t changed.</p>` : '');
    return (
      tools +
      `<div class="ebar done"><span><b>${n} measurement${n > 1 ? 's' : ''} edited</b> (${Object.entries(S.edits)
        .map(([id, e]) => {
          // lengths in mm like the rest of Stoplight (Atul, Dec 8, 2026)
          const u = (byId[id] || {}).unit,
            mm = toMM({ unit: u, id }),
            f = x => (mm && x !== '–' ? x10(x) : String(x));
          return `${esc((byId[id] || {}).label || id)} ${e.from === '–' ? '' : esc(f(e.from)) + ' → '}${esc(f(e.to))}${u ? ' ' + esc(mm ? MMU[u] : u) : ''}${e.how ? ` (${esc(e.how.split(': ')[0])})` : ''}`;
        })
        .join(
          '; '
        )})${nc ? `, ${nc} result${nc > 1 ? 's' : ''} changed (marked)` : ''}. The stoplight colours use the edited values. Update the measurements in your reporting app too.</span>
      <button type="button" class="linkbtn" data-ereset>Reset to the report</button></div>`
    );
  }
  const snap = r => {
    const m = {};
    for (const g of r.groups)
      for (const it of g.items)
        m[g.key + ':' + it.id] =
          `${it.word ? '' : it.shown + (it.unit ? ' ' + it.unit : '')}${it.message && it.status === 'graded' ? (it.word ? '' : ', ') + it.message : ''}`.trim() ||
          it.message ||
          '';
    return m;
  };
  function applyEdits(changes, how, drop) {
    // changes: { id: number }; drop: printed ids the new value replaces
    if (!S.orig) S.orig = { values: Object.assign({}, S.values), src: Object.assign({}, S.src), snap: snap(S.res.r) };
    const before = S.orig.snap; // changes are always shown against the report
    // Atul (Dec 24): the printed values set aside for the earlier edits come back first, and are then set aside again for the edits
    // that remain. So taking an edit back also brings back every printed value it had replaced.
    for (const [id, a] of Object.entries(S.asideEdit || {}))
      if (!(id in S.values)) {
        S.values[id] = a.value;
        S.src[id] = a.src;
      }
    S.asideEdit = {};
    S.kept = 0;
    S.lost = null;
    const aside = id => {
      S.asideEdit[id] = { value: S.values[id], src: S.src[id] };
      delete S.values[id];
    };
    for (const id of drop || [])
      if (S.edits[id] && !(id in changes)) {
        // an earlier edit of a value that this one replaces
        if (id in S.orig.values) {
          S.values[id] = S.orig.values[id];
          S.src[id] = S.orig.src[id];
        } else delete S.values[id];
        delete S.edits[id];
      }
    for (const [id, v] of Object.entries(changes)) {
      const old = S.edits[id],
        from = old ? old.from : id in S.values ? S.values[id] : '–';
      if (!old && from === v) continue;
      S.values[id] = v;
      S.src[id] = 'edited';
      S.edits[id] = { from, to: v, how: (how && how[id]) || (old || {}).how || '', drop: drop || (old || {}).drop || [] };
    }
    // a value put back to the report's own is no longer an edit, unless it is kept against another edit it is calculated from
    for (const [id, e] of Object.entries(S.edits)) {
      if (S.orig.values[id] !== e.to) continue;
      if ((DEPS[id] || []).some(d => d in S.edits && S.orig.values[d] !== S.edits[d].to)) e.how = 'kept as in the report';
      else {
        S.src[id] = S.orig.src[id];
        delete S.edits[id];
      }
    }
    const edited = new Set(Object.keys(S.edits));
    for (const e of Object.values(S.edits))
      for (const id of e.drop)
        if (id in S.values && !(id in S.edits)) {
          aside(id);
          edited.add(id);
        }
    // set aside printed values calculated from an edited measurement, repeatedly (BSA → indexed values)
    let more = true;
    while (more) {
      more = false;
      for (const [id, deps] of Object.entries(DEPS))
        if (id in S.values && S.src[id] !== 'edited' && deps.some(d => edited.has(d))) {
          aside(id);
          edited.add(id);
          more = true;
        }
    }
    S.edit = false;
    S.pending = {};
    recompute();
    const after = snap(S.res.r);
    S.changed = {};
    for (const [k, v] of Object.entries(after)) if (before[k] !== v) S.changed[k] = before[k] === undefined ? 'not calculated' : before[k];
    render();
  }
  function recalcFromBoxes() {
    const ch = {},
      bad = [];
    document.querySelectorAll('.ein').forEach(el => {
      const id = el.dataset.eid,
        t = el.value.trim();
      if (t === '') return;
      const v = Number(t.replace(',', '.')) / (el.dataset.mm ? 10 : 1),
        inp = byId[id] || {},
        pl = inp.plaus;
      if (v === S.values[id]) return; // not changed: the report's own value stays, also one that was refused
      // the believable range where there is one (Atul, Dec 25), else the reader's usual range
      const lim = !!EchoEngine.LIMITS[id];
      if (!isFinite(v) || (lim ? EchoEngine.outside(id, v) : pl && (v < pl[0] || v > pl[1]))) {
        bad.push(`${inp.label || id} (${t}${lim ? `; believable range ${mmText(EchoEngine.believable(id, inp.unit))}` : ''})`);
        el.classList.add('ebad');
        return;
      }
      ch[id] = v;
    });
    if (bad.length) {
      msg('Check these values: ' + esc(bad.join(', ')) + '.', true);
      return;
    }
    if (!Object.keys(ch).length) {
      S.edit = false;
      render();
      return;
    }
    applyEdits(ch);
  }
  // LAVI from the LA areas (Atul, Nov 26): biplane area-length, V = 0.85 × A4C × A2C ÷ L (L = the shorter of the two lengths)
  function lavHelp() {
    const bsa = S.res.r.groups.find(g => g.key === 'body'),
      b = bsa && bsa.items.find(i => i.id === 'bsa'),
      B = b ? Number(b.shown) : S.values.bsa;
    let box = $('#slLav');
    if (!box) {
      box = document.createElement('div');
      box.id = 'slLav';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      document.body.appendChild(box);
    }
    box.innerHTML = `<div class="lavcard"><h3>Recalculate LAVI from the LA areas</h3>
      <p>Biplane area-length: LA volume = 0.85 × A4C × A2C ÷ L, indexed to BSA${B ? ` (${B} m²)` : ''}.</p>
      <label>4-chamber LA area <span><input id="lavA4" inputmode="decimal"> cm²</span></label>
      <label>2-chamber LA area <span><input id="lavA2" inputmode="decimal"> cm²</span></label>
      <label>LA length (the shorter of the two views) <span><input id="lavL" inputmode="decimal"> cm</span></label>
      <p class="lavout" id="lavOut">Enter all three to see the result.</p>
      <div class="lavbtns"><button type="button" class="vbtn primary" data-lavgo disabled>Use and recalculate</button><button type="button" class="linkbtn" data-lavx>Cancel</button></div></div>`;
    box.hidden = false;
    const read = () => {
      const a = Number($('#lavA4').value.replace(',', '.')),
        c = Number($('#lavA2').value.replace(',', '.')),
        l = Number($('#lavL').value.replace(',', '.'));
      const ok = a > 0 && c > 0 && l > 0 && a < 80 && c < 80 && l < 15;
      const v = ok ? (0.85 * a * c) / l : null;
      $('#lavOut').textContent = ok
        ? `LA volume ${Math.round(v * 10) / 10} mL${B ? ` → LAVI ${Math.round((v / B) * 10) / 10} mL/m²` : ''} (0.85 × ${a} × ${c} ÷ ${l})`
        : 'Enter all three to see the result.';
      box.querySelector('[data-lavgo]').disabled = !ok;
      return ok ? { v: Math.round(v * 10) / 10, a, c, l } : null;
    };
    box.oninput = read;
    box.onclick = e => {
      if (e.target.closest('[data-lavx]') || e.target === box) {
        box.hidden = true;
        return;
      }
      if (e.target.closest('[data-lavgo]')) {
        const x = read();
        if (!x) return;
        box.hidden = true;
        applyEdits({ lav: x.v }, { lav: `from LA areas: 0.85 × ${x.a} × ${x.c} ÷ ${x.l}` });
      }
    };
    $('#lavA4').focus();
  }
  // RAVI from the RA area (Atul, Nov 26): single-plane area-length from the apical 4-chamber view, V = 0.85 × A² ÷ L,
  // graded as RA volume/BSA (area-length); the report's RA volume and RAVI by disks are set aside
  function ravHelp() {
    const bsa = S.res.r.groups.find(g => g.key === 'body'),
      b = bsa && bsa.items.find(i => i.id === 'bsa'),
      B = b ? Number(b.shown) : S.values.bsa;
    let box = $('#slLav');
    if (!box) {
      box = document.createElement('div');
      box.id = 'slLav';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      document.body.appendChild(box);
    }
    box.innerHTML = `<div class="lavcard"><h3>Recalculate RAVI from the RA area</h3>
      <p>Single-plane area-length (apical 4-chamber): RA volume = 0.85 × A² ÷ L, indexed to BSA${B ? ` (${B} m²)` : ''}.</p>
      <label>4-chamber RA area <span><input id="ravA" inputmode="decimal"> cm²</span></label>
      <label>RA length (long axis) <span><input id="ravL" inputmode="decimal"> cm</span></label>
      <p class="lavout" id="ravOut">${B ? 'Enter both to see the result.' : 'Needs BSA (height and weight) in the measurements.'}</p>
      <div class="lavbtns"><button type="button" class="vbtn primary" data-ravgo disabled>Use and recalculate</button><button type="button" class="linkbtn" data-lavx>Cancel</button></div></div>`;
    box.hidden = false;
    const read = () => {
      const a = Number($('#ravA').value.replace(',', '.')),
        l = Number($('#ravL').value.replace(',', '.'));
      const ok = !!B && a > 0 && l > 0 && a < 80 && l < 15;
      const v = ok ? (0.85 * a * a) / l : null,
        vi = ok ? Math.round((v / B) * 10) / 10 : null;
      if (B)
        $('#ravOut').textContent = ok
          ? `RA volume ${Math.round(v * 10) / 10} mL → RAVI ${vi} mL/m² (0.85 × ${a}² ÷ ${l})`
          : 'Enter both to see the result.';
      box.querySelector('[data-ravgo]').disabled = !ok;
      return ok ? { vi, v: Math.round(v * 10) / 10, a, l } : null;
    };
    box.oninput = read;
    box.onclick = e => {
      if (e.target.closest('[data-lavx]') || e.target === box) {
        box.hidden = true;
        return;
      }
      if (e.target.closest('[data-ravgo]')) {
        const x = read();
        if (!x) return;
        box.hidden = true;
        applyEdits({ ravi_al: x.vi }, { ravi_al: `from RA area: 0.85 × ${x.a}² ÷ ${x.l} = ${x.v} mL ÷ BSA ${B}` }, ['rav', 'ravi_disks']);
      }
    };
    $('#ravA').focus();
  }
  /* ---------- Calculate other measurements (Atul, Nov 26) ----------
     The pop-up itself is src/ocpop.js (shared with the main page since Dec 3). This page gives it the report's values,
     shows lengths in mm, and sends results EchoGuide grades into the analysis as edits ("Use in the analysis"). */
  function ocPrefill(from) {
    if (!from) return null;
    if (from === 'bsa') {
      const b = S.res && (S.res.r.groups.find(g => g.key === 'body') || { items: [] }).items.find(i => i.id === 'bsa');
      return b ? Number(b.shown) : S.values.bsa || null;
    }
    if (from === '_sbp') {
      const m = /^(\d{2,3})\s*\//.exec((S.vitals || {}).bp || '');
      return m ? Number(m[1]) : null;
    }
    if (from === '_eavg') {
      if (S.values.e_avg) return S.values.e_avg;
      return S.values.e_sept && S.values.e_lat ? Math.round(((S.values.e_sept + S.values.e_lat) / 2) * 100) / 100 : null;
    }
    return from in S.values && !(S.res && wasRefused(S.res.r, from)) ? S.values[from] : null;
  }
  const ocSrc = from =>
    from === 'bsa'
      ? S.src.bsa === 'edited'
        ? 'edited'
        : S.values.bsa
          ? 'from the report'
          : 'calculated from height and weight'
      : from === '_eavg'
        ? S.values.e_avg
          ? 'from the report'
          : 'average of septal and lateral e′'
        : from === '_sbp'
          ? 'from the report (blood pressure)'
          : S.src[from] === 'edited'
            ? 'edited'
            : 'from the report';
  const OCP = EchoOCPop.create({
    REF,
    INPUTS,
    byId,
    LABEL,
    fmt: mmText,
    prefill: ocPrefill,
    src: ocSrc,
    ctx: () => ({ sex: S.sex, contrast: S.contrast }),
    ase: (topic, i) => aseBox(topic, i, true), // the pop-up calculates one value on its own: its card shows no study
    use: {
      can: () => !!S.res,
      onUse: (ch, how) => {
        S.tab = 'detailed';
        applyEdits(ch, how);
        scrollTo(0, 0);
      },
      html: 'Marked “Edited” in Detailed analysis; the stoplight colours update. Your reporting app isn’t changed.',
      none: 'Check a report first to use these results in the analysis.'
    },
    linkLabel: 'Open Diastolic function in Detailed analysis',
    onLink: () => {
      if (S.res) {
        S.tab = 'detailed';
        render();
        const el = document.getElementById('cg-dia');
        if (el) el.scrollIntoView({ block: 'start' });
      }
    }
  });
  const ocOpen = OCP.open;
  $('#slOcBtn').addEventListener('click', ocOpen);

  function resetEdits() {
    if (!S.orig) return;
    S.values = S.orig.values;
    S.src = S.orig.src;
    S.orig = null;
    S.edits = {};
    S.asideEdit = {};
    S.kept = 0;
    S.changed = null;
    S.edit = false;
    S.pending = {};
    recompute();
  }

  // detailed analysis sections, by structure (the engine's own groups, reordered; nothing graded here)
  const DSECT = [
    ['lv', 'LV', ['lv', 'lvgeo', 'dia']],
    ['rv', 'RV', ['rv_size', 'rv_function', 'ivc']],
    ['atria', 'Atria', ['la', 'ra']],
    ['aorta', 'Aorta', ['aorta']],
    ['av', 'Aortic valve', ['av', 'v_as', 'v_ar', 'v_pav', 'v_par', 'v_ppm']],
    ['mv', 'Mitral', ['ms', 'mr', 'v_ms', 'v_mr', 'v_pmv', 'v_pmr']],
    ['tv', 'Tricuspid', ['v_tr', 'v_ts', 'v_ptv']],
    ['pv', 'Pulmonic', ['v_pr']],
    ['other', 'Other', ['flow', 'peri', 'body']]
  ];

  /* ---------- ASE table pop-up (Atul, Nov 26): the original image on this page; click anywhere or Esc to close ---------- */
  // This study on a reference card (Atul, Dec 15, 2026): every result of the current check by its id, as the calculator gave
  // it, with the value as Stoplight shows it (lengths in mm) and, beside it, as the table prints it (cm). The card marks
  // only what these results say (src/refcards.js); nothing is placed or graded here.
  function studyOf() {
    if (!S.res || !S.res.r) return null;
    const items = {};
    for (const g of S.res.r.groups)
      for (const it of g.items) {
        const d = dispVal(it);
        items[it.id] = Object.assign({}, it, {
          disp: `${d.shown}${d.unit ? ' ' + d.unit : ''}`,
          alt: toMM(it) ? `${it.shown} ${it.unit}` : ''
        });
      }
    return { sex: S.sex, items };
  }
  function aseBox(topic, i, plain) {
    const files = IMAGES.filter(f => f.replace(/-\d+\.\w+$/, '') === topic).sort(
      (a, b) => Number(/-(\d+)\./.exec(a)[1]) - Number(/-(\d+)\./.exec(b)[1])
    );
    if (!files.length) {
      window.open(SITE + '#' + topic, '_blank', 'noopener');
      return;
    }
    i = Math.min(Math.max(0, i), files.length - 1);
    let box = $('#slAse');
    if (!box) {
      box = document.createElement('div');
      box.id = 'slAse';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      document.body.appendChild(box);
      box.addEventListener('click', e => {
        const nb = e.target.closest('[data-ase-i]');
        if (nb) {
          e.stopPropagation();
          aseBox(box.dataset.topic, Number(nb.dataset.aseI), box.dataset.plain === '1');
          return;
        }
        if (e.target.closest('a') || e.target.closest('.rc')) return;
        closeAse();
      });
    }
    box.dataset.topic = topic;
    box.dataset.plain = plain ? '1' : '';
    // The downloadable release (Atul, Dec 12, 2026) has no ASE images: it shows EchoGuide's own typed reference card
    // for the same figure (src/refcards.js), with a link to the published guideline
    if (LOCAL && LOCAL.cards && window.EchoRefCards) {
      const m = (LOCAL.cards.topics || {})[topic] || {};
      const card = window.EchoRefCards.html(files[i], {
        ref: m.ref,
        url: m.url,
        cap: (m.caps || [])[i],
        credit: (m.credits || [])[i],
        pics: LOCAL.cards.pics,
        study: plain ? null : studyOf()
      });
      box.innerHTML = `<div class="asewrap">${card}<div class="asebar">${files.length > 1 ? files.map((f, k) => `<button type="button" data-ase-i="${k}"${k === i ? ' aria-current="true"' : ''}>${k + 1}</button>`).join('') : ''}<span>Click outside the card or press Esc to close</span></div></div>`;
      box.hidden = false;
      document.body.classList.add('asebox-open');
      return;
    }
    const src = (LOCAL ? LOCAL.images : LIVE ? '/images/' : SITE + 'images/') + files[i];
    box.innerHTML = `<div class="asewrap"><img src="${src}" alt="ASE reference table: ${esc(topic.replace(/-/g, ' '))} (${i + 1} of ${files.length})">
      <div class="asebar">${files.length > 1 ? files.map((f, k) => `<button type="button" data-ase-i="${k}"${k === i ? ' aria-current="true"' : ''}>${k + 1}</button>`).join('') : ''}<a href="${src}" target="_blank" rel="noopener">Open full size</a><span>Click anywhere or press Esc to close</span></div></div>`;
    box.hidden = false;
    document.body.classList.add('asebox-open');
  }
  function closeAse() {
    const box = $('#slAse');
    if (box) {
      box.hidden = true;
      box.innerHTML = '';
    }
    document.body.classList.remove('asebox-open');
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('#slAse') && !$('#slAse').hidden) {
      e.preventDefault();
      closeAse();
    } else if (e.key === 'Escape' && S.rlist && !S.mopen && !S.spop) {
      e.preventDefault();
      S.rlist = false;
      render();
    } else if (e.key === 'Escape' && S.mopen) {
      e.preventDefault();
      S.mopen = false;
      S.mpick = null;
      render();
    } else if (e.key === 'Escape' && S.spop) {
      e.preventDefault();
      if (S.sedit) S.sedit = false;
      else {
        S.spop = null;
        S.fix = null;
      }
      render();
    }
  });

  /* ---------- result actions ---------- */
  function copy(t) {
    if (navigator.clipboard && navigator.clipboard.writeText)
      return navigator.clipboard.writeText(t).then(
        () => true,
        () => fallback(t)
      );
    return Promise.resolve(fallback(t));
  }
  function fallback(t) {
    const ta = document.createElement('textarea');
    ta.value = t;
    ta.style.cssText = 'position:fixed;left:-9999px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {}
    ta.remove();
    return ok;
  }
  // remember which result folders the reader opened, so a redraw (e.g. after Undo) doesn't close them
  document.addEventListener(
    'toggle',
    e => {
      const d = e.target;
      if (d && d.dataset && d.dataset.grp) (S.grpOpen = S.grpOpen || {})[d.dataset.grp] = d.open;
    },
    true
  );
  $('#slRes').addEventListener('keydown', e => {
    if (e.target.id === 'slSpIn' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      spConfirm();
      return;
    }
  });
  $('#slRes').addEventListener('change', e => {
    const gsel = e.target.closest('[data-fixgrade]');
    if (gsel) {
      S.fixGrade = gsel.value || null;
      render();
      const again = document.querySelector('.fix [data-fixgrade]');
      if (again) again.focus();
      return;
    }
    const sel = e.target.closest('[data-mmatch]');
    if (!sel || !sel.value) return;
    const u = S.measUnknown[Number(sel.dataset.mmatch)],
      id = sel.value;
    if (!u) return;
    const r = EchoSanitize.sanitize({ values: [{ id, value: u.n, unit: u.unit }] }, INPUTS);
    if (!r.values[0]) return;
    S.values[id] = r.values[0].value;
    S.src[id] = `matched by you (${u.label} ${u.raw})`;
    S.measUnknown = S.measUnknown.filter(v => v !== u);
    recompute();
  });
  $('#slRes').addEventListener('click', e => {
    if (rcClick(e)) return;
    if (e.target.closest('[data-approve]') && e.target.closest('#slSp, #slRl, .rmnote')) {
      // approving from a box or the items window closes it first: the confirmation or the summary statements show on the page
      S.spop = null;
      S.sedit = false;
      S.rlist = false;
      S.nextAsk = false;
    }
    if (WS && WS.click(e)) return;
    if (PX && PX.click(e)) return;
    if (e.target.closest('[data-gochg]')) {
      const c = $('#slChg');
      if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const tb = e.target.closest('[data-tab]');
    if (tb) {
      S.tab = tb.dataset.tab;
      S.spop = null;
      S.sedit = false;
      render();
      return;
    }
    // the sentence box (Atul, Dec 3)
    const sn = e.target.closest('#slRtext [data-s]');
    if (sn) {
      spOpen(Number(sn.dataset.s));
      return;
    }
    if (e.target.closest('[data-nextflag]')) {
      nextFlag();
      return;
    }
    if (e.target.closest('[data-spclose]') || e.target.id === 'slSp') {
      S.nextAsk = false;
      S.spop = null;
      S.sedit = false;
      S.fix = null;
      render();
      return;
    }
    if (e.target.closest('[data-spedit]')) {
      S.sedit = true;
      S.fix = null;
      if (S.spop) S.spop.after = false;
      render();
      const ta = $('#slSpIn');
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
      return;
    }
    if (e.target.closest('[data-sprm]')) {
      spRemove();
      return;
    }
    if (e.target.closest('[data-rmundo]')) {
      const u = S.rmUndo;
      S.rmUndo = null;
      if (u && !S.stale) setText(u.text);
      else render();
      return;
    }
    if (e.target.closest('[data-rmok]')) {
      S.nextAsk = false;
      S.rmUndo = null;
      render();
      return;
    }
    if (e.target.closest('[data-spcancel]')) {
      S.sedit = false;
      render();
      return;
    }
    if (e.target.closest('[data-spok]')) {
      spConfirm();
      return;
    }
    const spm = e.target.closest('[data-spmatch]');
    if (spm) {
      S.spop = null;
      S.sedit = false;
      S.mopen = true;
      render();
      const r = document.getElementById('mt-' + spm.dataset.spmatch);
      if (r) {
        r.scrollIntoView({ block: 'center' });
        r.classList.add('cflash');
        setTimeout(() => r.classList.remove('cflash'), 1400);
      }
      return;
    }
    if (e.target.closest('[data-spundo]')) {
      const t = S.textRead,
        mk = S.res.ch.marks.filter(k => S.spop && k.start < S.spop.end && k.end > S.spop.start);
      if (!mk.length) return;
      S.spop.after = true;
      let nt = t;
      for (const m of mk.slice().sort((x, y) => y.start - x.start)) {
        let a = m.start,
          b = m.end;
        if (m.was == null) {
          while (a > 0 && /[ \t]/.test(nt[a - 1])) a--;
          if (a > 0 && nt[a - 1] === '\n' && (b >= nt.length || nt[b] === '\n')) a--;
        }
        nt = nt.slice(0, a) + (m.was || '') + nt.slice(b);
      }
      setText(nt);
      return;
    }
    if (e.target.closest('[data-sample]')) {
      $('#slSample').click();
      return;
    }
    const sb = e.target.closest('[data-sec]');
    if (sb) {
      const k = sb.dataset.sec === 'rest' ? 'rest' : Number(sb.dataset.sec);
      S.secOpen = S.secNow === k || S.secOpen === k ? -1 : k; // the open one closes; another one replaces it
      render();
      const again = $(`#slRes [data-sec="${k}"]`);
      if (again) again.focus({ preventScroll: true });
      return;
    }
    const gt = e.target.closest('[data-goto]');
    const ddx = e.target.closest('[data-ddx]');
    if (ddx) {
      const id = ddx.dataset.ddx,
        on = S.values[id] > 0 ? 0 : 1;
      S.values[id] = on;
      S.src[id] = 'you chose';
      // "mitral repair, replacement or TEER" and a treated mitral valve are one fact: both go, and the text's words count again when ticked
      if (id === 'x_pmv') {
        S.values.dd_x_mvi = on;
        S.src.dd_x_mvi = 'you chose';
      } else if (id === 'dd_x_mvi') {
        if (on) {
          delete S.values.x_pmv;
          delete S.src.x_pmv;
        } else {
          S.values.x_pmv = 0;
          S.src.x_pmv = 'you chose';
        }
      }
      recompute();
      return;
    }
    if (e.target.closest('[data-bsaadd]')) {
      const v = Number(($('#slBsa').value || '').replace(',', '.'));
      if (!(v >= 0.8 && v <= 3.2)) {
        $('#slBsa').classList.add('ebad');
        return;
      }
      S.values.bsa = v;
      S.src.bsa = 'you typed';
      recompute();
      return;
    }
    const mi = e.target.closest('[data-mignore]');
    if (mi) {
      const u = S.measUnknown[Number(mi.dataset.mignore)];
      S.measIgnored.push(u);
      S.measUnknown = S.measUnknown.filter(v => v !== u);
      render();
      return;
    }
    if (e.target.closest('[data-ocopen]')) {
      ocOpen();
      return;
    }
    if (EF && e.target.closest('[data-efcat], [data-efnum], [data-efundo]')) {
      const a = EF.click(e, allSt());
      if (a === undefined) return;
      S.efBad = a === 'bad';
      if (!S.efBad) S.efCat = a;
      recompute();
      return;
    }
    if (e.target.closest('[data-eon]')) {
      S.edit = true;
      render();
      const f = document.querySelector('.ein');
      if (f) f.focus();
      return;
    }
    if (e.target.closest('[data-ecancel]')) {
      S.edit = false;
      S.pending = {};
      render();
      return;
    }
    if (e.target.closest('[data-erecalc]')) {
      recalcFromBoxes();
      return;
    }
    if (e.target.closest('[data-ereset]')) {
      resetEdits();
      return;
    }
    if (e.target.closest('[data-lavhelp]')) {
      lavHelp();
      return;
    }
    if (e.target.closest('[data-ravhelp]')) {
      ravHelp();
      return;
    }
    if (e.target.closest('[data-gotodet]')) {
      S.tab = 'detailed';
      render();
      scrollTo(0, 0);
      return;
    }
    const ab = e.target.closest('[data-ase]');
    if (ab) {
      aseBox(ab.dataset.ase, Number(ab.dataset.img) || 0);
      return;
    }
    const dj = e.target.closest('[data-djump]');
    if (dj) {
      const el = document.getElementById('ds-' + dj.dataset.djump);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (gt) {
      S.tab = 'detailed';
      S.spop = null;
      S.sedit = false;
      render();
      const el = document.getElementById('cg-' + gt.dataset.goto);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.add('cflash');
        setTimeout(() => el.classList.remove('cflash'), 1600);
      }
      return;
    }
    const mk = e.target.closest('mark[data-row]');
    if (mk) {
      const row = document.getElementById(mk.dataset.row);
      if (row) {
        const d = row.closest('details');
        if (d) d.open = true;
        document.querySelectorAll('.slrow.hl').forEach(x => x.classList.remove('hl'));
        row.classList.add('hl');
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    const rw = e.target.closest('.slrow');
    if (rw && !e.target.closest('button') && !e.target.closest('#slSp')) {
      document.querySelectorAll('.slrow.hl').forEach(x => x.classList.remove('hl'));
      rw.classList.add('hl');
      const m = document.querySelector(`mark[data-row="${rw.id}"]`);
      if (m) m.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    if (e.target.closest('[data-edit]')) {
      text.focus();
      text.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const rs = e.target.closest('[data-resolve]');
    if (rs) {
      S.resolved.add(rs.dataset.resolve);
      S.nextAsk = true;
      render();
      return;
    }
    const ur = e.target.closest('[data-unresolve]');
    if (ur) {
      S.resolved.delete(ur.dataset.unresolve);
      render();
      return;
    }
    const fx = e.target.closest('[data-fix]');
    if (fx) {
      S.fix = S.fix === fx.dataset.fix ? null : fx.dataset.fix;
      S.fixGrade = null;
      render();
      const b = document.querySelector('.fix');
      if (b) b.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    if (e.target.closest('[data-fixcancel]')) {
      S.fix = null;
      S.fixGrade = null;
      render();
      return;
    }
    const fb = e.target.closest('.fix');
    if (fb && (e.target.closest('[data-fixuse]') || e.target.closest('[data-fixown]'))) {
      const row = view(S.res.ck).rows.find(x => x.sig === fb.dataset.fixsig),
        t = S.textRead;
      if (!row) return;
      const use = e.target.closest('[data-fixuse]');
      let edits = [];
      if (use && use.dataset.fixuse === 'grade') {
        // the reader's own grade (Change grade): remembered with the sentences written for it, so the row shows "Graded by you"
        const go = GC().options(row, S.res.ck.M),
          g = go && go.list.find(q => q.v === S.fixGrade),
          rg = g && GC().regrade(row, t, g.v);
        if (!rg) return;
        edits = rg.edits;
        S.graded.set(row.key, { v: g.v, label: g.label, sentences: rg.sentences });
      } else if (use) edits = CO.propose(row, t, S.res.ck.M).options[Number(use.dataset.fixuse)].edits;
      else
        for (const ta of fb.querySelectorAll('.fown')) {
          const w = ta.value.replace(/\s+/g, ' ').trim();
          if (!w) {
            ta.classList.add('ebad');
            ta.focus();
            return;
          }
          if (ta.dataset.own === 'add') {
            const pl = CO.place(t, row.key) || { at: t.replace(/\s+$/, '').length, lead: '\n' };
            edits.push({ start: pl.at, end: pl.at, text: pl.lead + w });
          } else {
            const sn = sentOf(t, Number(ta.dataset.own));
            if (sn && sn.text !== w) edits.push({ start: sn.start, end: sn.end, text: w });
          }
        }
      if (!edits.length) {
        S.fix = null;
        render();
        return;
      }
      S.nextAsk = true;
      S.fixGrade = null;
      if (S.spop && fb.closest('#slSp'))
        S.spop.after = true; // changed from the sentence box: it stays open with the new colour
      // Findings (Atul, Dec 12): Use this or Use my wording folds the finding's open row; the review bar's Next goes on from there
      else if (WS && fb.closest('.wsx')) S.wsOpen = null;
      const done = CO.apply(t, edits);
      setText(done.text);
      // Use my wording (Atul, Dec 12): "if i click use my wording it should mark as reviewed". The reader's own words stand: the
      // finding is marked as reviewed even when its new sentence still differs from the measurements or the built-in reader can't
      // read it (then the finding stays "not mentioned" and the sentence is listed as unread).
      if (!use && S.res && !S.stale) {
        const hit = q => done.ranges.some(([a, b]) => q.start < Math.max(b, a + 1) && q.end > a);
        const left = view(S.res.ck).rows.filter(
          x => (x.c === 'red' || x.c === 'yellow') && ((x.missing && x.key === row.key) || (x.said || []).some(hit))
        );
        if (left.length) {
          left.forEach(x => S.resolved.add(x.sig));
          render();
        }
      }
      return;
    }
    const uf = e.target.closest('[data-unfix]');
    if (uf) {
      const m = S.res.ch.marks.find(k => k.start === Number(uf.dataset.unfix)),
        t = S.textRead;
      if (!m) return;
      let a = m.start,
        b = m.end;
      if (m.was == null) {
        while (a > 0 && /[ \t]/.test(t[a - 1])) a--;
        if (a > 0 && t[a - 1] === '\n' && (b >= t.length || t[b] === '\n')) a--;
      }
      setText(t.slice(0, a) + (m.was || '') + t.slice(b));
      return;
    }
    if (e.target.closest('[data-undoall]')) {
      setText(S.base);
      S.tab = 'stoplight';
      render();
      return;
    }
    const cs = e.target.closest('[data-copysec]');
    if (cs) {
      const s = S.res.ch.sections[Number(cs.dataset.copysec)];
      copy(s.text).then(ok => {
        cs.textContent = ok ? 'Copied' : 'Copy blocked: select the text and copy';
        setTimeout(() => {
          cs.textContent = 'Copy this section';
        }, 2500);
      });
      return;
    }
    // matching unread sentences (Atul, Dec 2)
    if (e.target.closest('[data-mopen]')) {
      S.mopen = true;
      render();
      return;
    }
    if (e.target.closest('[data-rlopen]')) {
      S.rlist = true;
      render();
      return;
    }
    if (e.target.closest('[data-rlclose]') || e.target.id === 'slRl') {
      S.rlist = false;
      S.nextAsk = false;
      render();
      return;
    }
    if (e.target.closest('[data-mclose]') || e.target.id === 'slMt') {
      S.mopen = false;
      S.mpick = null;
      render();
      return;
    }
    const uAt = k => S.res.unread.find(x => x.start === Number(k));
    const mAdd = (s, kind, list) => {
      S.matches = (S.matches || []).concat([{ core: coreOf(s.text), section: s.section || '', kind, list: list || [] }]);
      S.mpick = null;
      recompute();
    };
    const my = e.target.closest('[data-m-yes]');
    if (my) {
      const s = uAt(my.dataset.mYes);
      if (s) mAdd(s, 'match', sugg(s).statements);
      return;
    }
    const mo = e.target.closest('[data-m-other]');
    if (mo) {
      const s = uAt(mo.dataset.mOther);
      if (s) mAdd(s, 'match', [{ d: 'other', v: 'stated' }]);
      return;
    }
    const mn = e.target.closest('[data-m-none]');
    if (mn) {
      const s = uAt(mn.dataset.mNone);
      if (s) mAdd(s, 'none');
      return;
    }
    const mk2 = e.target.closest('[data-m-skip]');
    if (mk2) {
      const s = uAt(mk2.dataset.mSkip);
      if (s) mAdd(s, 'skip');
      return;
    }
    const mc = e.target.closest('[data-m-chg]');
    if (mc) {
      const s = uAt(mc.dataset.mChg);
      if (s) {
        S.mpick = { start: s.start, text: s.text, tags: sugg(s).statements.slice(), pickS: null };
        render();
        const r = document.getElementById('mt-' + s.start);
        if (r) r.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }
    if (S.mpick) {
      const ms = e.target.closest('[data-m-str]');
      if (ms) {
        S.mpick.pickS = Number(ms.dataset.mStr);
        render();
        return;
      }
      const mv = e.target.closest('[data-m-val]');
      if (mv) {
        const [gi, oi] = mv.dataset.mVal.split(':').map(Number),
          o = MT.CHOICES[S.mpick.pickS][1][gi][1][oi];
        S.mpick.tags.push(Object.assign({}, o.st));
        S.mpick.pickS = null;
        render();
        return;
      }
      if (e.target.closest('[data-m-back]')) {
        S.mpick.pickS = null;
        render();
        return;
      }
      const mr = e.target.closest('[data-m-rm]');
      if (mr) {
        S.mpick.tags.splice(Number(mr.dataset.mRm), 1);
        render();
        return;
      }
      if (e.target.closest('[data-m-cancel]')) {
        S.mpick = null;
        render();
        return;
      }
      const mu = e.target.closest('[data-m-use]');
      if (mu) {
        const s = uAt(mu.dataset.mUse);
        if (s && S.mpick.tags.length) mAdd(s, 'match', S.mpick.tags);
        return;
      }
    }
    const mx = e.target.closest('[data-m-undo]');
    if (mx) {
      S.matches = (S.matches || []).filter((m, i) => i !== Number(mx.dataset.mUndo));
      recompute();
      return;
    }
  });

  /* ---------- help and bookmark ---------- */
  // Atul (Nov 24): help opens as a drop-down (never by itself), closes with ✕, Esc or a click outside
  function help(on, at) {
    const h = $('#slHelp');
    h.hidden = !on;
    $('#slHelpBtn').setAttribute('aria-expanded', String(on));
    if (on) {
      h.scrollTop = at === 'bm' ? $('#slBmHead').offsetTop - 12 : 0;
    }
  }
  $('#slHelpBtn').addEventListener('click', e => {
    e.stopPropagation();
    help($('#slHelp').hidden);
  });
  $('#slHelpX').addEventListener('click', () => help(false));
  document.addEventListener('click', e => {
    const hb = e.target.closest('[data-help]');
    if (hb) {
      e.stopPropagation();
      help(true, hb.dataset.help);
      return;
    }
    if (!$('#slHelp').hidden && !e.target.closest('#slHelp')) help(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#slHelp').hidden) help(false);
  });
  const BM = D.bookmark;
  const BMI = D.bookmarkISCV; // Philips IntelliSpace (Atul, Nov 26)
  $('#slBmI').setAttribute('href', BMI);
  $('#slBmICode').value = BMI;
  $('#slBmICopy').addEventListener('click', () =>
    copy(BMI).then(ok => {
      $('#slBmICopy').textContent = ok ? 'Copied' : 'Select the code below and copy it';
    })
  );
  $('#slBm').setAttribute('href', BM);
  $('#slBmCode').value = BM;
  $('#slBm').addEventListener('click', e => {
    e.preventDefault();
  });
  $('#slBmCopy').addEventListener('click', () =>
    copy(BM).then(ok => {
      $('#slBmCopy').textContent = ok ? 'Copied' : 'Select the code below and copy it';
    })
  );
  /* Setup box (Atul, Dec 4, 2026): "Set up Echo Stoplight for your reading environment". Opens once per browser right
     after the terms are agreed (echoguide.slSetupDone = "1" once Ready or ✕ is pressed), and again from "Set up" in the
     header or "Set up the bookmark". One page: pick IntelliSpace or Cerebrum (remembered in echoguide.slSoftware), four
     picture steps (show the bookmarks bar, drag the bookmark to it, click it on the echo, press Paste here), then a big
     green Ready to start reading. Replaces the first-visit tip; the first-visit tour waits for it. Nothing is sent. */
  const SW = {
    cerebrum: { bm: BM, name: 'Copy for Echo Stoplight', step3: 'Open the echo report, click the bookmark' },
    iscv: { bm: BMI, name: 'Copy for Echo Stoplight (IntelliSpace)', step3: 'Open the IntelliSpace report, click the bookmark' }
  };
  const ss = $('#slSetup'),
    ssCard = ss.querySelector('.sscard');
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  if (MAC) ss.querySelector('[data-kmod]').textContent = '⌘';
  function ssPick(k) {
    if (!SW[k]) return;
    store.set('echoguide.slSoftware', k);
    ss.querySelectorAll('[data-sw]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.sw === k)));
    const a = $('#slSsBm');
    a.setAttribute('href', SW[k].bm);
    a.querySelector('em').textContent = SW[k].name;
    ss.querySelector('[data-sw3]').textContent = SW[k].step3;
    ss.querySelector('[data-ssname]').textContent = SW[k].name;
    ss.querySelector('#slSsCode textarea').value = SW[k].bm;
    $('#slSetupSteps').hidden = false;
  }
  let ssPrev = null;
  function setupOpen() {
    help(false);
    ssPrev = document.activeElement;
    const k = store.get('echoguide.slSoftware');
    if (SW[k]) ssPick(k);
    else {
      $('#slSetupSteps').hidden = true;
      ss.querySelectorAll('[data-sw]').forEach(b => b.setAttribute('aria-checked', 'false'));
    }
    $('#slSsCode').hidden = true;
    ss.hidden = false;
    ssCard.focus({ preventScroll: true });
    ss.scrollTop = 0;
  }
  function setupClose() {
    store.set('echoguide.slSetupDone', '1');
    ss.hidden = true;
    if (ssPrev && ssPrev.focus) ssPrev.focus();
  }
  ss.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-sw]')) {
      ssPick(t.closest('[data-sw]').dataset.sw);
      return;
    }
    if (t.closest('#slSsBm')) {
      e.preventDefault();
      const a = $('#slSsBm');
      a.classList.add('nudge');
      setTimeout(() => a.classList.remove('nudge'), 600);
      return;
    } // drag it, don't click it here
    if (t.closest('[data-sscode]')) {
      $('#slSsCode').hidden = !$('#slSsCode').hidden;
      return;
    }
    if (t.closest('[data-sscopy]')) {
      const b = t.closest('[data-sscopy]');
      copy(ss.querySelector('#slSsCode textarea').value).then(ok => {
        b.textContent = ok ? 'Copied' : 'Select the code below and copy it';
      });
      return;
    }
    if (t.closest('[data-ssready]') || t.closest('[data-ssx]')) {
      setupClose();
      return;
    }
    if (t.closest('[data-sstour]')) {
      setupClose();
      $('#slTourBtn').click();
      return;
    }
  });
  ss.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setupClose();
    }
  });
  $('#slSetupBtn').addEventListener('click', e => {
    e.stopPropagation();
    setupOpen();
  });
  document.addEventListener(
    'click',
    e => {
      if (e.target.closest('[data-setup]')) {
        e.preventDefault();
        e.stopPropagation();
        setupOpen();
      }
    },
    true
  );
  window.EchoSLSetup = { pending: () => store.get('echoguide.slSetupDone') !== '1', open: setupOpen };
  if (window.EchoTerms)
    EchoTerms.onAgree(() => {
      if (EchoSLSetup.pending()) setupOpen();
    });

  // EchoGuide's own visit counter (Atul, Nov 29, 2026; both pages since Dec 1: src/count.js, netlify/functions/hit.mjs).
  // One small same-site request per event, on the live site only: a view, a check, a sample
  // run and Approve text as final, with yes/no answers for "active today / this week, new or returning".
  // Nothing about the report or the measurements is sent.
  const hit = (e, x) => {
    if (window.EchoCount) EchoCount.hit('stoplight', e, x);
  };
  hit('view');
  store.set('echoguide.slVisited', '1'); // count first: the counter reads "visited before" from this flag
  $('#slGo').addEventListener('click', () => hit('check'));
  $('#slSample').addEventListener('click', () => hit('sample'));

  /* Guided tour (Atul, Dec 1): the tour (src/stoplight-tour.js) loads the sample and walks through its real results.
     own(): the visitor has a report of their own in the boxes (the tour says it will be replaced);
     show(tab, approved): the view the current tour step points at; approving here isn't counted as an Approve. */
  window.EchoSLGuide = {
    own: () => !!(meas.value.trim() || text.value.trim()) && !(meas.value === SAMPLE.meas && text.value === SAMPLE.text),
    sample: () => {
      hit('sample');
      return sample();
    },
    role: () => (PX ? 'physician' : 'sonographer'),
    show: (tab, approved, picking) => {
      if (!S.res) return false;
      if (PX) PX.guide(approved, picking);
      S.tab = tab;
      S.rlist = false;
      render();
      return true;
    }
  };

  // the physician test page's extra file, when loaded (see the top of this file)
  document.body.dataset.role = 'sonographer';
  if (window.EchoSLPhysician)
    PX = window.EchoSLPhysician({
      S,
      $,
      esc,
      mmText,
      store,
      RT,
      SL,
      allSt,
      render,
      msg,
      changed,
      copy,
      view,
      changesBox,
      text,
      hit
    });
  if (window.EchoSLWorkspace)
    WS = window.EchoSLWorkspace({
      S,
      $,
      esc,
      mmText,
      store,
      RT,
      C,
      PX,
      dot,
      view,
      sentOf,
      highlight,
      fixBox,
      fixable,
      spRemove,
      render,
      dispVal,
      badge
    });

  render();
  sync();
})();
