/* Echo Stoplight, physician test page only: echoguide.ca/stoplight/physician/ (unlisted; Atul, Dec 3–4, 2026).
   src/build.py loads this file (and calc/summary-statements.js) on that page only, before src/stoplight.js; the sonographer
   page /stoplight/ never loads them, so none of this exists there.
   What it adds to the shared page (src/stoplight.js):
   - Approve text → Add other findings (double-click, or tap, any other sentence: it goes in as written) → Summary statements
     as a drag-and-drop list (reorder; drop one on another to share a numbered line; Split, ↑ ↓, Join ↑, ✎, ✕; Edit as plain text).
   This page is the sandbox for new features (Atul, Dec 4, 2026): try them here first; they move to /stoplight/ only once Atul approves.
   src/stoplight.js calls window.EchoSLPhysician(P) once, with the shared state and helpers in P, and uses the object it returns. */
(function () {
  'use strict';
  window.EchoSLPhysician = function (P) {
    const { S, $, esc, mmText, RT, allSt, render, msg, changed, copy, view, changesBox, text, hit, applyEdits, byId } = P;
    const SS = window.EchoSummaryStatements,
      res = $('#slRes');
    const TOUCH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
    Object.assign(S, {
      approved: false,
      impression: null,
      impText: null,
      impList: null,
      picking: false,
      picks: [],
      confirm: false,
      apFor: null,
      unapp: false
    });
    document.body.dataset.role = 'physician';

    function summary() {
      if (S.approved && S.impression && S.picking) return pickView();
      if (S.approved && S.impression) return impressionBox() + changesBox();
      if (S.unapp && !S.stale)
        return '<div class="unreadbox"><b>Something changed after you approved the text</b> (a measurement, Male or Female, Contrast, or how a sentence is read), so the approval was cleared. Approve the text again on <button type="button" class="linkbtn" data-tab="stoplight">Findings</button> to rebuild the summary statements.</div>';
      return `<div class="unreadbox">${S.stale ? '<b>The report text has changed.</b> Press Check report again, then approve the text on the Stoplight to rebuild the summary statements.' : 'Approve the text as final on the <button type="button" class="linkbtn" data-tab="stoplight">Stoplight</button> to see the proposed summary statements.'}</div>`;
    }
    function impressionBox() {
      const im = S.impression;
      return `<div class="imp" id="slImpBox"><h3>Proposed summary statements <span class="ok">Text approved</span><span style="font-size:12.5px;color:var(--muted);font-weight:500">Built from your approved text, in the ASE 2025 summary order</span></h3>
        <p class="disc" style="margin:0 0 8px">For informational purposes only. EchoGuide can make mistakes: verify each statement before use. You remain responsible for the report. Nothing goes into the report unless you copy it there.</p>
        ${S.impNote ? `<div class="unreadbox">${esc(S.impNote)}</div>` : ''}${S.impPlain ? '<textarea id="slImp" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" aria-label="Proposed summary statements"></textarea>' : impListHtml()}
        <div class="row"><button type="button" class="vbtn primary" data-copy-imp>Copy summary statements</button><button type="button" class="linkbtn" data-imp-plain>${S.impPlain ? 'Back to the list (drag to reorder)' : 'Edit as plain text'}</button><button type="button" class="linkbtn" data-imp-reset>Rebuild from the text</button><button type="button" class="linkbtn" data-pickopen title="Back to the report text: double-click any other sentence to add it">＋ Add other findings${S.impression.added ? ` (${S.impression.added} added)` : ''}</button>
          ${im.checklist.some(c => /Comparison/.test(c.t) && !c.ok) ? `<button type="button" class="linkbtn" data-add-cmp title="Adds this line at the end of the summary statements, unnumbered; nothing is added unless you click">Add “${esc(NO_PRIOR)}”</button>` : ''}</div>
        <ul class="chk">${im.checklist.map(c => `<li${c.ok ? '' : ' class="need"'}><span class="${c.ok ? 'y' : 'n'}">${c.ok ? '✓' : '!'}</span><span>${esc(c.t)}${c.ok ? '' : ` <span style="color:var(--muted)">· ${esc(c.need)}</span>`}</span></li>`).join('')}</ul>
        ${im.sources.length ? `<p class="src">Added from the measurements: ${esc(im.sources.join('; '))}.</p>` : ''}
        <p class="src">These statements only restate what the approved text says, in standard ASE wording; they add no interpretation. The report text was read by EchoGuide's built-in reader in your browser; the measurements were graded by fixed code applying American Society of Echocardiography algorithms.</p></div>`;
    }

    /* Summary statements as a list (Atul, Dec 3, 2026): drag ⋮⋮ to reorder; drop a statement on another to put both on one numbered
       line (Split undoes it); ↑ ↓ and Join ↑ do the same from the keyboard; ✎ or a double-click edits the words; ✕ removes one.
       S.impList { head, body: [{ parts }], tail } holds the list; S.impText (what is copied) is always its numbered text. A limited-
       study line (head) and the comparison line (tail) stay unnumbered in their places. "Edit as plain text" switches to the box. */
    function impFrom(text) {
      const head = [],
        body = [],
        tail = [];
      let seen = false,
        blank = false;
      for (const raw of String(text || '').split('\n')) {
        const l = raw.trim();
        if (!l) {
          blank = true;
          continue;
        }
        const m = /^\d+[.)]\s+(.*)$/.exec(l);
        if (m && !blank) {
          body.push({ parts: [m[1]] });
          seen = true;
        } else if (!seen && !blank) head.push(l);
        else tail.push(l);
      }
      return { head, body, tail };
    }
    const impSer = L =>
      [[L.head.join('\n'), L.body.map((b, i) => `${i + 1}. ${b.parts.join(' ')}`).join('\n')].filter(Boolean).join('\n'), L.tail.join('\n')]
        .filter(Boolean)
        .join('\n\n');
    const impSet = L => {
      S.impList = L;
      S.impText = impSer(L);
    };
    const impBuild = () => {
      impSet(impFrom(mmText(S.impression.text)));
      S.iedit = null;
    };
    const impCopy = () => JSON.parse(JSON.stringify(S.impList || impFrom(S.impText || '')));
    function impListHtml() {
      const L = S.impList || impFrom(S.impText || ''),
        n = L.body.length;
      const fixed = l => `<div class="ifix">${esc(l)}</div>`;
      const row = (b, i) =>
        S.iedit === i
          ? `<li class="iline iedit" data-il="${i}"><span class="ihandle off" aria-hidden="true">⋮⋮</span><span class="inum">${i + 1}.</span><textarea class="iedin" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" data-iedin="${i}" rows="2" aria-label="Statement ${i + 1}">${esc(b.parts.join(' '))}</textarea><span class="iacts on"><button type="button" data-isave="${i}">Done</button></span></li>`
          : `<li class="iline${S.isel === i ? ' isel' : ''}" data-il="${i}"><span class="ihandle" data-ih="${i}" title="Drag to move. Drop it on another statement to put both on one line.">⋮⋮</span><span class="inum">${i + 1}.</span><span class="itext" data-iedit="${i}">${b.parts.map(esc).join(' ')}</span>` +
            `<span class="iacts">${b.parts.length > 1 ? `<button type="button" data-isplit="${i}" title="Back to separate lines">Split</button>` : ''}<button type="button" data-iup="${i}"${i ? '' : ' disabled'} aria-label="Move up" title="Move up">↑</button><button type="button" data-idn="${i}"${i < n - 1 ? '' : ' disabled'} aria-label="Move down" title="Move down">↓</button><button type="button" data-ijoin="${i}"${i ? '' : ' disabled'} title="Put on the same line as the statement above">Join ↑</button><button type="button" data-ied="${i}" aria-label="Edit the words" title="Edit the words">✎</button><button type="button" data-idel="${i}" aria-label="Remove this statement" title="Remove this statement">✕</button></span></li>`;
      return `<div class="implist" id="slImpList">${L.head.map(fixed).join('')}<ol>${L.body.map(row).join('')}</ol>${L.tail.length ? '<div class="igap"></div>' + L.tail.map(fixed).join('') : ''}${!n && !L.head.length && !L.tail.length ? '<div class="ifix">No statements.</div>' : ''}</div>
        <p class="ihint">${TOUCH ? 'Hold ⋮⋮ and drag' : 'Drag ⋮⋮'} to move a statement. Drop it on another statement to put both on the same line. ${TOUCH ? 'Tap a statement for ↑ ↓, Join, ✎ (change its words) and ✕.' : 'Double-click a statement or press ✎ to change its words.'}</p>`;
    }
    function impAct(kind, i) {
      const L = impCopy(),
        b = L.body;
      if (kind === 'up' && i > 0) [b[i - 1], b[i]] = [b[i], b[i - 1]];
      else if (kind === 'dn' && i < b.length - 1) [b[i + 1], b[i]] = [b[i], b[i + 1]];
      else if (kind === 'join' && i > 0) {
        b[i - 1].parts = b[i - 1].parts.concat(b[i].parts);
        b.splice(i, 1);
      } else if (kind === 'split' && b[i]) b.splice(i, 1, ...b[i].parts.map(p => ({ parts: [p] })));
      else if (kind === 'del') b.splice(i, 1);
      else return;
      S.isel = S.isel == null ? null : kind === 'up' || kind === 'join' ? i - 1 : kind === 'dn' ? i + 1 : null; // the tapped row stays selected as it moves
      S.iedit = null;
      impSet(L);
      render();
    }
    function impSaveEdit(i, val) {
      const L = impCopy(),
        v = String(val || '')
          .replace(/\s+/g, ' ')
          .trim();
      if (L.body[i]) {
        if (v) L.body[i].parts = [v];
        else L.body.splice(i, 1);
      }
      S.iedit = null;
      impSet(L);
      render();
    }
    // dragging with pointer events, so it works with a mouse, a pen and a finger
    let idrag = null;
    function dragMove(e) {
      const d = idrag;
      if (!d) return;
      d.li.style.transform = `translate(18px, ${e.clientY - d.y0}px)`;
      const items = [...d.ol.children];
      items.forEach(x => x.classList.remove('jtgt', 'dbefore', 'dafter'));
      let t = null;
      for (let k = 0; k < items.length; k++) {
        if (k === d.from) continue;
        const r = items[k].getBoundingClientRect();
        if (e.clientY >= r.top && e.clientY <= r.bottom) {
          const f = (e.clientY - r.top) / r.height;
          t = { k, how: f < 0.28 ? 'before' : f > 0.72 ? 'after' : 'join' };
          break;
        }
      }
      if (!t && items.length > 1) {
        const a = items[0].getBoundingClientRect(),
          z = items[items.length - 1].getBoundingClientRect();
        if (e.clientY < a.top) t = { k: 0, how: 'before' };
        else if (e.clientY > z.bottom) t = { k: items.length - 1, how: 'after' };
      }
      if (t && t.k === d.from) t = null;
      d.tgt = t;
      if (t) items[t.k].classList.add(t.how === 'join' ? 'jtgt' : t.how === 'before' ? 'dbefore' : 'dafter');
      if (t && t.how === 'join') {
        const w = (d.li.querySelector('.itext') || {}).textContent || '';
        items[t.k].dataset.jl = `Add “${w.length > 44 ? w.slice(0, 42) + '…' : w}” to this line`;
      }
      if (e.clientY < 70) scrollBy(0, -14);
      else if (e.clientY > innerHeight - 70) scrollBy(0, 14);
    }
    function dragEnd() {
      const d = idrag;
      if (!d) return;
      idrag = null;
      if (!d.tgt) {
        render();
        return;
      }
      const L = impCopy(),
        b = L.body,
        src = b[d.from];
      if (d.tgt.how === 'join') {
        b[d.tgt.k].parts = b[d.tgt.k].parts.concat(src.parts);
        b.splice(d.from, 1);
      } else {
        b.splice(d.from, 1);
        let to = d.tgt.k + (d.tgt.how === 'after' ? 1 : 0);
        if (d.from < to) to--;
        b.splice(to, 0, src);
      }
      S.iedit = null;
      impSet(L);
      render();
    }

    // Atul (Nov 24): never added by default; one click adds it at the end (unnumbered since Nov 27)
    const NO_PRIOR = 'No prior study available for comparison.';
    function addLine(line) {
      const cur = (S.impText != null ? S.impText : mmText(S.impression.text)).replace(/\s+$/, '');
      if (cur.includes(line)) return;
      // Atul (Nov 27): the comparison statement goes last, unnumbered, after a blank line
      const L = impFrom(cur);
      L.tail.push(line);
      impSet(L);
      render();
    }

    /* ---------- Add other findings (physician view; Atul, Dec 3, 2026) ----------
       With no AI, sentences the built-in reader doesn't turn into a summary line (a finding outside the fixed list, a sentence it
       didn't read) would be left out. After Approve, the reader double-clicks (on a phone, taps) any other sentence they want in the
       summary statements; it goes in as written, in report order, after the other findings. Nothing is saved or sent. */
    const pickedTexts = () => {
      if (!S.picks || !S.picks.length || !S.textRead) return [];
      return RT.sentences(S.textRead)
        .map(x => x.text.trim())
        .filter((q, i, a) => S.picks.includes(q) && a.indexOf(q) === i);
    };
    const normLine = q =>
      String(q)
        .toLowerCase()
        .replace(/[.;,\s]+$/, '')
        .replace(/\s+/g, ' ')
        .trim();
    function pickText(t) {
      const secs = RT.sections(t),
        sents = RT.sentences(t),
        on = new Set(pickedTexts());
      const head = new Uint8Array(t.length);
      for (const s of secs) if (s.head) for (let i = s.head[0]; i < s.head[1]; i++) head[i] = 1;
      const gap = (a, b) => {
        let o = '',
          i = a;
        while (i < b) {
          let j = i + 1;
          while (j < b && head[j] === head[i]) j++;
          const seg = esc(t.slice(i, j));
          if (head[i]) {
            o += `<span class="sec">${seg.replace(/^\[|\]$/g, '')}</span>`;
            if (t[j] === '\n') j++;
          } else o += seg;
          i = j;
        }
        return o;
      };
      let h = '',
        at = 0;
      sents.forEach((x, k) => {
        if (x.start < at) return;
        h += gap(at, x.start);
        const p = on.has(x.text.trim());
        h += `<span class="psent${p ? ' on' : ''}" data-ps="${k}" role="button" tabindex="0" aria-pressed="${p}" title="${p ? 'Added. ' + (TOUCH ? 'Tap' : 'Double-click') + ' to take it out' : (TOUCH ? 'Tap' : 'Double-click') + ' to add it to the summary statements'}">${esc(x.text)}${p ? '<i class="ptag">✓ added</i>' : ''}</span>`;
        at = x.end;
      });
      return h + gap(at, t.length);
    }
    function pickView() {
      const im = S.impression,
        t = S.textRead || '',
        added = new Set(pickedTexts().map(normLine)),
        act = TOUCH ? 'Tap' : 'Double-click';
      const li = l =>
        `<li${added.has(normLine(l)) ? ' class="padd"' : ''}>${esc(mmText(l))}${added.has(normLine(l)) ? ' <i class="ptag">added by you</i>' : ''}</li>`;
      const prev =
        (im.head.length ? `<p class="pplain">${im.head.map(l => esc(mmText(l))).join('<br>')}</p>` : '') +
        (im.body.length ? `<ol>${im.body.map(li).join('')}</ol>` : '<p class="pplain">No statements yet.</p>') +
        (im.tail.length ? `<p class="pplain">${im.tail.map(l => esc(mmText(l))).join('<br>')}</p>` : '');
      const n = im.added || 0;
      return `<div class="pickhd" id="slPickHd"><h3><i class="tnum">6</i>Before the summary statements: add other findings</h3>
        <p>The summary statements below are built from the sentences the built-in reader understood. If the report text has another finding you want in them, <b>${act.toLowerCase()} its sentence</b> in the report text. It goes in as written, in your words, after the other findings. ${act} it again to take it out.</p></div>
        <div class="grid2 pickgrid"><div><h2>Report text <span class="phint">${act} a sentence to add it</span></h2><div class="rtext pickt" id="slPickT">${pickText(t)}</div></div>
        <div><h2>Summary statements so far</h2><div class="pickprev">${prev}</div><p class="src">You can still edit the statements on the next screen.</p></div></div>
        <div class="pickbar"><span class="pcount">${n ? `<b>${n}</b> finding${n === 1 ? '' : 's'} added by you` : 'Nothing added yet'}</span><button type="button" class="linkbtn" data-tab="stoplight">Back to the Stoplight</button><button type="button" class="vbtn go" data-pickdone>${n ? 'Continue' : 'Nothing to add: continue'} to summary statements →</button></div>`;
    }
    function togglePick(k) {
      const x = RT.sentences(S.textRead || '')[k];
      if (!x) return;
      const q = x.text.trim(),
        i = S.picks.indexOf(q);
      if (i >= 0) S.picks.splice(i, 1);
      else S.picks.push(q);
      const typed = S.impression && S.impText != null && S.impText !== mmText(S.impression.text);
      S.impression = SS.impression(allSt(), S.res.ck, S.values, pickedTexts());
      impBuild();
      if (typed) S.impNote = 'Rebuilt with the findings you added. Changes you had typed into the statements were replaced.';
      const y = window.scrollY,
        pt = $('#slPickT'),
        ps = pt ? pt.scrollTop : 0;
      render();
      window.scrollTo(0, y);
      if ($('#slPickT')) $('#slPickT').scrollTop = ps;
    }
    // what the statements are built from: the approval holds only for these (Atul, Dec 23, 2026: "Clear the approval")
    const basis = () => JSON.stringify([S.sex, !!S.contrast, S.values, allSt().map(x => [x.d, x.v, x.start, x.q, x.by])]);
    function approve() {
      hit('approve');
      S.approved = true;
      S.apFor = basis();
      S.unapp = false;
      S.confirm = false;
      S.impression = SS.impression(allSt(), S.res.ck, S.values, pickedTexts());
      impBuild();
      S.impNote = '';
      S.picking = true;
      S.tab = 'summary';
      render();
      const b = $('#slRes');
      if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Add other findings: double-click a sentence (a tap on touch screens, handled with the clicks below); Enter or Space from the keyboard.
    // A second click of a double-click would select a word: stop that inside the report text of this step only.
    res.addEventListener('dblclick', e => {
      const ps = e.target.closest('[data-ps]');
      if (ps && !TOUCH) {
        e.preventDefault();
        togglePick(+ps.dataset.ps);
      }
    });
    res.addEventListener('mousedown', e => {
      if (e.detail > 1 && e.target.closest('[data-ps],[data-iedit]')) e.preventDefault();
    });
    res.addEventListener('dblclick', e => {
      const t = e.target.closest('[data-iedit]');
      if (t) {
        S.iedit = Number(t.dataset.iedit);
        render();
      }
    });
    res.addEventListener('pointerdown', e => {
      const h = e.target.closest('[data-ih]');
      if (!h || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      const li = h.closest('.iline');
      idrag = { from: Number(h.dataset.ih), li, ol: li.parentElement, y0: e.clientY, tgt: null };
      li.classList.add('dragging');
      try {
        h.setPointerCapture(e.pointerId);
      } catch (err) {}
    });
    res.addEventListener('pointermove', e => {
      if (idrag) {
        e.preventDefault();
        dragMove(e);
      }
    });
    res.addEventListener('pointerup', () => dragEnd());
    res.addEventListener('pointercancel', () => {
      if (idrag) {
        idrag = null;
        render();
      }
    });
    res.addEventListener('keydown', e => {
      const ta = e.target.closest('.iedin');
      if (!ta) return;
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        impSaveEdit(Number(ta.dataset.iedin), ta.value);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        S.iedit = null;
        render();
      }
    });
    res.addEventListener('keydown', e => {
      const ps = e.target.closest('[data-ps]');
      if (ps && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        const k = +ps.dataset.ps;
        togglePick(k);
        const el = document.querySelector(`[data-ps="${k}"]`);
        if (el) el.focus();
      }
    });

    /* ---------- hooks used by src/stoplight.js ---------- */
    // a new report, a new check or a text edit drops the approval (all = a new report or Reset: the added findings go too)
    function reset(all) {
      Object.assign(S, {
        approved: false,
        impression: null,
        impText: null,
        impList: null,
        picking: false,
        confirm: false,
        apFor: null,
        unapp: false
      });
      if (all) S.picks = [];
    }
    const tab = (b, num) =>
      `<div class="tgrp tg3">` +
      b(
        'summary',
        `${num(6)}${S.approved ? '<span class="tok">✓</span>' : ''}Summary statements`,
        'tsl tsum',
        S.approved ? '' : 'Approve the text on the Stoplight first'
      ) +
      (S.approved ? '' : '<span class="twhy">after you approve the text</span>') +
      `</div>`;
    const acts = () =>
      `<span class="cacts">${S.approved ? '<span class="ok">✓ Approved</span><button type="button" class="vbtn go" data-tab="summary">Summary statements →</button>' : ''}${S.approved ? '' : '<button type="button" class="vbtn go" data-approve title="Approve the text to see proposed summary statements">Approve text → Summary statements</button>'}</span>`;
    const confirmBox = (n, unread) =>
      !S.confirm
        ? ''
        : `<div class="confirm">${[n.red ? `${n.red} red item${n.red === 1 ? ' hasn\u2019t' : 's haven\u2019t'} been accepted as written` : '', unread.length ? `${unread.length} sentence${unread.length === 1 ? ' wasn\u2019t' : 's weren\u2019t'} read or matched` : ''].filter(Boolean).join(', and ')}. Approve the text anyway? <button type="button" class="vbtn" data-approve-yes>Approve anyway</button>${unread.length && window.EchoSLWorkspace ? '<button type="button" class="vbtn" data-approve-unread>Check unread sentences</button>' : ''}<button type="button" class="linkbtn" data-approve-no>Cancel</button></div>`;
    function afterRender() {
      if (S.tab === 'summary' && S.approved) {
        const ta = $('#slImp');
        if (ta && S.impression) {
          ta.value = S.impText != null ? S.impText : mmText(S.impression.text);
          ta.addEventListener('input', () => {
            S.impText = ta.value;
            S.impList = impFrom(ta.value);
          });
        }
      }
      const ie = $('#slRes .iedin');
      if (ie) {
        ie.focus();
        ie.setSelectionRange(ie.value.length, ie.value.length);
      }
    }
    // Atul (Dec 23, 2026): a changed measurement, sex or contrast (or a newly matched sentence) clears the approval, as a text edit
    // does, so no statement keeps an old number. The findings the reader added stay picked. Before, the list kept the old numbers.
    function recomputed() {
      if (!S.approved || S.apFor === basis()) return;
      reset();
      S.unapp = true;
    }
    // the guided tour: approve (not counted as an Approve) or un-approve the sample for the step it shows
    function guide(approved, picking) {
      if (approved && !S.approved) {
        S.approved = true;
        S.apFor = basis();
        S.unapp = false;
        S.confirm = false;
        S.impression = SS.impression(allSt(), S.res.ck, S.values, pickedTexts());
        impBuild();
      }
      if (!approved && S.approved) {
        S.approved = false;
        S.impression = null;
        S.impText = null;
        S.impList = null;
      }
      S.picking = !!picking;
      S.confirm = false;
    }
    // clicks in the results that belong to this page; true when handled
    function click(e) {
      if (e.target.closest('[data-pickdone]')) {
        S.picking = false;
        render();
        const b = $('#slRes');
        if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
      if (e.target.closest('[data-pickopen]')) {
        S.picking = true;
        render();
        const b = $('#slRes');
        if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
      if (TOUCH) {
        const ps = e.target.closest('[data-ps]');
        if (ps) {
          togglePick(+ps.dataset.ps);
          return true;
        }
        const il = e.target.closest('.iline[data-il]');
        if (il && !e.target.closest('button,textarea,[data-ih]')) {
          const k = Number(il.dataset.il);
          S.isel = S.isel === k ? null : k;
          render();
          return true;
        }
      }
      if (e.target.closest('[data-approve]')) {
        if (view(S.res.ck).n.red || S.res.unread.length) {
          S.confirm = true;
          render();
        } else approve();
        return true;
      } // Atul (Dec 2): unmatched sentences remind, never block
      if (e.target.closest('[data-approve-yes]')) {
        approve();
        return true;
      }
      // Atul (Dec 10): from the reminder straight to the unread sentences (the matching window)
      if (e.target.closest('[data-approve-unread]')) {
        S.confirm = false;
        S.mopen = true;
        render();
        return true;
      }
      if (e.target.closest('[data-approve-no]')) {
        S.confirm = false;
        render();
        return true;
      }
      const ac = e.target.closest('[data-add-cmp]');
      if (ac) {
        addLine(NO_PRIOR);
        ac.textContent = 'Added';
        ac.disabled = true;
        return true;
      }
      if (e.target.closest('[data-imp-reset]')) {
        impBuild();
        S.impNote = '';
        render();
        return true;
      }
      if (e.target.closest('[data-imp-plain]')) {
        S.impPlain = !S.impPlain;
        S.iedit = null;
        if (!S.impPlain) S.impList = impFrom(S.impText);
        render();
        return true;
      }
      {
        const ib = e.target.closest('[data-iup],[data-idn],[data-ijoin],[data-isplit],[data-idel],[data-ied],[data-isave]');
        if (ib) {
          const k = ['iup', 'idn', 'ijoin', 'isplit', 'idel', 'ied', 'isave'].find(x => x in ib.dataset),
            i = Number(ib.dataset[k]);
          if (k === 'ied') {
            S.iedit = i;
            render();
          } else if (k === 'isave') {
            const ta = $('#slRes .iedin');
            impSaveEdit(i, ta ? ta.value : '');
          } else impAct({ iup: 'up', idn: 'dn', ijoin: 'join', isplit: 'split', idel: 'del' }[k], i);
          return true;
        }
      }
      const cp = e.target.closest('[data-copy-imp]');
      if (cp)
        copy(S.impText || '').then(ok => {
          cp.textContent = ok ? 'Copied' : 'Copy blocked: select the text and copy';
          setTimeout(() => {
            cp.textContent = 'Copy summary statements';
          }, 2500);
        });
      return false;
    }

    return {
      reset,
      approved: () => !!S.approved,
      unapproved: () => !!S.unapp && !S.stale,
      tab,
      acts,
      confirmBox,
      summary,
      afterRender,
      recomputed,
      guide,
      click,
      review: 'go through the stoplight, approve the text, add any other findings, then copy the proposed summary statements.'
    };
  };
})();
