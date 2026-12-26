/* Echo Stoplight, reading workspace (Atul, Dec 8, 2026). echoguide.ca/stoplight/reading/ only: an unlisted test page, a fork of the
   physician page for trying a layout closer to reading software. Loaded after src/stoplight-physician.js and before src/stoplight.js,
   which calls window.EchoSLWorkspace(P) when present and uses its hooks through WS (top, findings, bar, click, afterRender; and inputs, checked, hint on the reading page, from src/stoplight-intake.js).
   What it changes, and only on this page:
   - the Stoplight is a findings table: one row per finding, the report's own words beside the calculator's result; a row opens to
     show the measurements behind the result and Change statement / Change grade (the same fixed code as the physician page);
   - once a report is in, the left panel folds into a one-line strip;
   - a review bar fixed to the bottom (status, flagged items left, Previous / Next, Accept as written, Approve) with keys J K R A;
   Nothing here grades or reads anything: every word comes from calc/stoplight.js, calc/summary.js and the engine. */
(function () {
  'use strict';
  document.body.classList.add('ws');

  window.EchoSLWorkspace = function (P) {
    const { S, $, esc, mmText, C, PX, dot, view, sentOf, highlight, fixBox, fixable, spRemove, render, dispVal, badge } = P;
    S.wsOpen = null; // the open row's id
    S.wsFilter = 'all';
    S.wsSec = {}; // sections the reader opened by their title: name → true

    /* ---------- rows ---------- */
    const GROUPS = [
      ['Left ventricle', k => /^lv_|^lvef|^wma|^global/.test(k)],
      ['Right ventricle', k => /^rv_|^rvh/.test(k)],
      ['Atria', k => /^(la|ra)_/.test(k)],
      ['Pressures', k => /^rvsp|^rap|^pulm/.test(k)],
      ['Aorta', k => /^aorta/.test(k)],
      ['Valves', k => /^valve/.test(k)],
      ['Pericardium', k => /^peri/.test(k)]
    ];
    const groupOf = x => {
      const k = String(x.key || x.d || '').replace(/^stress:/, '');
      const g = GROUPS.findIndex(([, f]) => f(k));
      return g < 0 ? GROUPS.length : g;
    };
    // the findings every report is expected to state, in reading order: [Simplified analysis row, which Stoplight rows cover it]
    const CORE = [
      ['lv_size', k => k === 'lv_size'],
      ['lv_fn', k => k === 'lv_fn'],
      ['lv_dd', k => k === 'lv_dd'],
      ['lv_wall', k => k === 'lv_wall'],
      ['rv_size', k => k === 'rv_size'],
      ['rv_fn', k => k === 'rv_fn'],
      ['la_size', k => k === 'la_size'],
      ['ra_size', k => k === 'ra_size'],
      ['aorta', k => /^aorta/.test(k)],
      ['valves', k => /^valve/.test(k)],
      ['peri', k => k === 'peri_eff']
    ];
    const isFlag = x => (x.c === 'red' || x.c === 'yellow') && !x.resolved;
    // the reading page's "Bring in report" step (src/stoplight-intake.js, loaded only there): it draws the step row in place of
    // the tabs and of the strip's [Show] link; null on every other page
    const IN = window.EchoSLIntake ? window.EchoSLIntake(P, { isFlag }) : null;
    // every row of the Stoplight (findings, then the grey notes), each with a stable id, in structure order
    function rowsOf(V, ck) {
      const seen = {},
        at = x => ((x.said || []).length ? Math.min(...x.said.map(q => q.start)) : Infinity); // within a structure, the order of the text
      const all = V.rows.concat(
        ck.notes.map((x, j) => Object.assign({ said: [], measured: null }, x, { i: 'n' + j, c: 'grey', note: true }))
      );
      // the core findings are always listed, in the same order, whatever the text says (Atul, Dec 8): one the Stoplight has no row
      // for (the text doesn't state it, or the sentence wasn't read) gets a grey row with the Simplified analysis result beside it
      CORE.forEach(([k, has]) => {
        if (all.some(x => has(String(x.key || '').replace(/^stress:/, '')))) return;
        const sx = (S.res.rows || []).find(y => y.key === k);
        if (!sx) return;
        all.push({
          key: k === 'peri' ? 'peri_eff' : k,
          label: sx.label,
          said: [],
          c: 'grey',
          note: true,
          core: true,
          i: 'c' + k,
          why: '',
          measured: sx.tone === 'na' && !sx.main ? null : { word: sx.word, detail: sx.detail || '', group: sx.group, plain: false, main: sx.main }
        });
      });
      const rank = x => {
        const k = String(x.key || '').replace(/^stress:/, ''),
          r = CORE.findIndex(([, has]) => has(k));
        return r < 0 ? CORE.length : r;
      };
      return all
        .map((x, n) => {
          const k = String(x.key || x.label || 'row');
          seen[k] = (seen[k] || 0) + 1;
          return Object.assign({}, x, { id: k + '#' + seen[k], g: groupOf(x), n });
        })
        .sort((a, b) => a.g - b.g || rank(a) - rank(b) || at(a) - at(b) || a.n - b.n);
    }
    const shown = rows => {
      const f = S.wsFilter;
      return f === 'all' ? rows : rows.filter(x => x.c === f);
    };

    /* ---------- the top: strip, tabs ---------- */
    function strip() {
      const r = S.res.r,
        body = r.groups.find(g => g.key === 'body'),
        bsa = body && body.items.find(i => i.id === 'bsa'),
        bp = (S.vitals || {}).bp,
        nv = Object.keys(S.values).filter(k => k !== 'rhythm_af' && !/^dd_x_/.test(k)).length; // conditions (AF, diastolic exclusions) aren't measurements
      const open = document.body.classList.contains('ws-show');
      const bits = [
        `<b>${S.wsSample ? 'Sample report' : 'Report'}</b> brought in` +
          (IN
            ? ''
            : ` <button type="button" class="linkbtn wsshow" data-wscontents aria-expanded="${open}" title="${open ? 'Hides the report panel on the left' : 'Opens the report panel on the left: the measurements and report text boxes'}">[${open ? 'Hide' : 'Show'}]</button>`),
        S.sex ? (S.sex === 'M' || S.sex === 'male' ? 'Male' : 'Female') : '',
        S.contrast ? 'Contrast' : '',
        `${nv} value${nv === 1 ? '' : 's'}`,
        S.values.hr ? `HR <b>${esc(String(S.values.hr))}</b> bpm` : '',
        bp ? `BP <b>${esc(String(bp))}</b> mmHg` : '',
        bsa || S.values.bsa ? `BSA <b>${esc(String(bsa ? bsa.shown : S.values.bsa))}</b> m²` : 'BSA not given'
      ].filter(Boolean);
      return `<div class="wsstrip"><button type="button" class="vbtn" data-wsnew title="Clears this report, as the Reset button does, so you can bring in the next one">Reset</button>${bits.map(b => `<span>${b}</span>`).join('')}</div>`;
    }
    function top() {
      const ok = PX.approved(),
        b = (k, l, on, dis) =>
          `<button type="button" role="tab" data-tab="${k}" class="${on ? 'on' : ''}" aria-selected="${on}"${dis ? ` disabled title="${dis}"` : ''}>${l}</button>`;
      const meas = S.tab === 'simple' || S.tab === 'detailed';
      const V = view(S.res.ck),
        nf = V.rows.filter(isFlag).length;
      return (
        strip() +
        (IN
          ? ''
          : `<div class="wstabs" role="tablist">${b('simple', 'Measurements', meas)}${b('stoplight', `Findings${nf && S.tab !== 'stoplight' ? `<span class="wscnt">${nf} flagged</span>` : ''}`, S.tab === 'stoplight')}${b('summary', `${ok ? '<span class="tok">✓</span> ' : ''}Summary statements`, S.tab === 'summary', ok ? '' : 'Approve the text on Findings first')}</div>`) +
        bar() +
        (meas
          ? `<div class="wsseg" role="group" aria-label="Measurements view">${b('simple', 'Simplified', S.tab === 'simple')}${b('detailed', 'Detailed', S.tab === 'detailed')}</div>`
          : '')
      );
    }

    /* ---------- the findings table ---------- */
    const mainOf = x => {
      if (!x.measured) return '';
      if (x.measured.main) return mmText(x.measured.main); // every measurement the row rests on (TAPSE and S′, Dec 16)
      const d = x.measured.detail ? mmText(x.measured.detail) : '',
        cut = x.measured.plain ? -1 : d.search(/ \(| · /);
      return cut < 0 ? d : d.slice(0, cut);
    };
    const marksOf = x =>
      (x.resolved ? `<span class="wsmk ok">✓ Reviewed</span>` : '') +
      (x.graded ? '<span class="wsmk">✎ Graded by you</span>' : x.chg ? '<span class="wsmk">✎ Changed by you</span>' : '') +
      ((x.said || []).some(s => s.by === 'user') ? '<span class="wsmk">Matched by you</span>' : '');
    function rowLine(x, open) {
      const said = (x.said || []).length
        ? [...new Set(x.said.map(s => s.q))].map(q => `<span class="wsq">${esc(q)}</span>`).join('') +
          (x.said.some(s => s.by === 'part')
            ? ` <span class="wspart" title="Words passed over: ${esc(x.said.find(s => s.by === 'part').skip || '')}">Read in part</span>`
            : '')
        : x.missing
          ? '<span class="wsno">Not mentioned</span>'
          : x.core
            ? '<span class="wsno">Not stated in the text</span>'
            : '<span class="wsno">–</span>';
      const m = x.measured
        ? `<span class="wsw">${esc(x.measured.word)}</span>${mainOf(x) ? ` <span class="wsd">· ${esc(mainOf(x))}</span>` : ''}`
        : `<span class="wsno">${x.core ? 'Not assessed' : x.c === 'grey' ? 'No measurement to compare' : '–'}</span>`;
      return `<div class="wsr c-${x.c}${isFlag(x) ? ' flag' : ''}${open ? ' open' : ''}" role="button" tabindex="0" aria-expanded="${open}" data-wsrow="${esc(x.id)}" id="wsr-${x.i}"><span class="wsst">${dot(x.c)}</span><span class="wsnm">${esc(x.label)}${marksOf(x)}</span><span class="wssay">${said}</span><span class="wscalc">${m}</span><span class="wscar" aria-hidden="true">${open ? '▾' : '▸'}</span></div>`;
    }
    function evidence(x) {
      const g = x.measured && x.measured.group ? S.res.r.groups.find(gg => gg.key === x.measured.group) : null;
      const line = it => {
        const dv = dispVal(it),
          ab = it.status === 'graded' && it.grades && it.grades[0] !== 'normal';
        const val = it.word && !it.showVal ? '' : `${esc(dv.shown)}${dv.unit ? ` <small>${esc(dv.unit)}</small>` : ''}`;
        return `<div class="wsit${ab ? ' ab' : ''}"><span>${esc(it.label)}${ab || it.status !== 'graded' ? badge(it) : ''}</span><span class="v">${val}</span><span class="n">${it.normal ? esc(mmText(it.normal)).replace(/^ASE /, '') : ''}</span></div>`;
      };
      const isAb = it => (it.status !== 'graded' ? !!badge(it) : it.grades && it.grades[0] !== 'normal');
      const abn = g ? g.items.filter(isAb) : [],
        rest = g ? g.items.filter(it => !isAb(it)) : [];
      const items = g
        ? `<details class="wsmore"><summary>${g.items.length} measurement${g.items.length > 1 ? 's' : ''} behind this result</summary><div class="wsits">${abn.concat(rest).map(line).join('')}</div></details>`
        : '';
      const was = x.chg
        ? `<div class="wswas">Before your edit: ${x.chg.was ? `“<i>${esc(x.chg.was)}</i>”` : '<i>not in the report (you added this sentence)</i>'}</div>`
        : '';
      // the row above already shows the sentence and the result (Atul, Dec 9): here only the reason for a flag or a grade of the
      // reader's own, the edit's before, and the way to the measurements
      // a reason that only names the result again is left out (Atul, Dec 9): it is already on the right of the row
      const word = ((x.measured && x.measured.word) || '').toLowerCase();
      const repeats = !!word && (x.why || '').toLowerCase().includes(word);
      const why = x.graded
        ? `Your grade (${esc(x.graded.label.toLowerCase())}), not the calculator’s. ${esc(mmText(x.why || ''))}`
        : (isFlag(x) || x.resolved) && !repeats
          ? esc(mmText(x.why || ''))
          : '';
      const links = g
        ? `<div class="wsevb">${g.topic ? `<button type="button" class="linkbtn" data-ase="${esc(g.topic)}" data-img="${g.img || 0}">Open the ASE table</button>` : ''}<button type="button" class="linkbtn" data-goto="${esc(g.key)}">See in Measurements</button></div>`
        : '';
      return {
        head: (why ? `<div class="wswhy">${why}</div>` : '') + was,
        foot: items || links ? `<div class="wsev">${links}${items}</div>` : ''
      };
    }
    function actions(x) {
      const t = S.textRead || '',
        ss = [...new Set((x.said || []).map(s => (sentOf(t, s.start) || {}).start).filter(v => v != null))];
      const b = [
        x.resolved
          ? `<button type="button" class="vbtn" data-unresolve="${esc(x.sig)}">Undo reviewed</button>`
          : isFlag(x)
            ? `<button type="button" class="vbtn" data-resolve="${esc(x.sig)}" title="You've looked at this and the text stands: it turns green">Accept as written<kbd>R</kbd></button>`
            : '',
        x.chg && !S.stale
          ? `<button type="button" class="vbtn" data-unfix="${x.chg.start}" title="Puts back what the report said">Undo my edit</button>`
          : '',
        ss.length === 1 && !S.stale && !x.note
          ? `<button type="button" class="vbtn rm" data-wsrm="${ss[0]}" title="Takes this sentence out of the text here in Echo Stoplight. Your report does not change.">Remove statement</button>`
          : ''
      ]
        .filter(Boolean)
        .join('');
      const fix = !x.note && fixable(x) ? fixBox(x) : '';
      // Atul, Dec 9: the row's own buttons first, then Change statement with its two parts side by side (CSS)
      return `<div class="wsact">${b ? `<div class="wsbtns">${b}</div>` : ''}${fix}</div>`;
    }
    function findings({ V, ck, unread, t, canAct, conf }) {
      const rows = rowsOf(V, ck),
        n = V.n,
        f = S.wsFilter;
      if (S.wsOpen && !rows.some(x => x.id === S.wsOpen)) S.wsOpen = null;
      const chip = (k, l) =>
        `<button type="button" class="chip${f === k ? ' on' : ''}" data-wsf="${k}" aria-pressed="${f === k}">${k === 'all' ? '' : dot(k)}${l}</button>`;
      let h = conf || '';
      if (S.rmUndo)
        h += `<div class="rmnote" role="status">Removed here: “<i>${esc(S.rmUndo.gone.length > 140 ? S.rmUndo.gone.slice(0, 140) + '…' : S.rmUndo.gone)}</i>”. Your report has not changed: remove it in your reporting app too. <button type="button" class="linkbtn" data-rmundo${S.stale ? ' disabled' : ''}>Undo</button> · <button type="button" class="linkbtn" data-rmok>OK</button></div>`;
      const list = shown(rows);
      let body = '',
        g = -1;
      // a section where no row has a measurement to compare (and none is flagged) starts folded to its title (Atul, Dec 9):
      // a click on the title opens or folds it; the open row's section and the "not compared" filter always show
      let fold = false;
      for (const x of list) {
        if (x.g !== g) {
          g = x.g;
          const nm = g < GROUPS.length ? GROUPS[g][0] : 'Other',
            mine = list.filter(y => y.g === g),
            quiet = mine.every(y => !y.measured && !isFlag(y)),
            forced = f === 'grey' || mine.some(y => y.id === S.wsOpen);
          fold = quiet && !forced && S.wsSec[nm] !== true;
          body += quiet
            ? `<div class="wssec fold" role="button" tabindex="0" aria-expanded="${!fold}" data-wssec="${esc(nm)}" data-open="${!fold}" title="${fold ? 'Show' : 'Hide'} this section"><span class="wscar" aria-hidden="true">${fold ? '▸' : '▾'}</span>${nm}<span class="wssn">${mine.length} finding${mine.length > 1 ? 's' : ''} · no measurement to compare</span></div>`
            : `<div class="wssec">${nm}</div>`;
        }
        if (fold) continue;
        const open = S.wsOpen === x.id;
        body += rowLine(x, open);
        if (open) {
          const ev = evidence(x);
          body += `<div class="wsx c-${x.c}">${ev.head}${actions(x)}${ev.foot}</div>`;
        }
      }
      if (!list.length) body = `<div class="wsempty">${rows.length ? 'No items of this kind.' : 'Nothing to show yet.'}</div>`;
      const nDone = S.U ? S.U.done.length : 0;
      const table = `<div class="wspanel"><div class="wschips">${chip('all', `All ${rows.length}`)}${chip('red', `${n.red} different`)}${chip('yellow', `${n.yellow} unclear`)}${chip('green', `${n.green} agree`)}${chip('grey', `${rows.filter(x => x.c === 'grey').length} not compared`)}${n.blue ? chip('blue', `${n.blue} graded by you`) : ''}${n.resolved ? `<span class="wsmk ok">✓ ${n.resolved} reviewed</span>` : ''}${n.changed ? `<span class="wsmk">✎ ${n.changed} changed</span>` : ''}</div>
        <div class="wshead"><span></span><span>Finding</span><span>Your report says</span><span>Measurements say</span><span></span></div>${body}</div>`;
      const text = t.trim()
        ? `<div class="wspanel wstext"><div class="wsth"><span>Report text, as written</span>${unread.length ? `<button type="button" class="linkbtn" data-mopen${S.stale ? ' disabled' : ''}>${unread.length} unread sentence${unread.length > 1 ? 's' : ''}</button>` : nDone ? `<button type="button" class="linkbtn" data-mopen>${nDone} matched by you</button>` : ''}</div><div class="rtext" id="slRtext">${highlight(t, V.rows, ck.notes)}</div>
          <div class="lgd"><span><i style="background:var(--red)"></i>different</span><span><i style="background:var(--yellow)"></i>unclear</span><span><i style="background:var(--green)"></i>agrees</span><span><i style="background:var(--grey)"></i>not compared</span><span style="text-decoration:underline dotted var(--yellow);text-underline-offset:3px">not read</span></div></div>`
        : '<div class="unreadbox">No report text was checked: only measurement findings are listed.</div>';
      return h + `<div class="wsgrid">${table}${text}</div>`;
    }

    /* ---------- the review bar ---------- */
    function bar() {
      const V = view(S.res.ck),
        nf = V.rows.filter(isFlag).length,
        ok = PX.approved(),
        t = (S.textRead || '').trim(),
        on = S.tab === 'stoplight';
      const open = on && S.wsOpen ? rowsOf(V, S.res.ck).find(x => x.id === S.wsOpen) : null;
      const left = !t
        ? 'No report text'
        : nf
          ? `<b>${nf}</b> flagged item${nf > 1 ? 's' : ''} left${V.n.resolved ? ` · ${V.n.resolved} reviewed` : ''}`
          : V.n.resolved || V.n.blue
            ? '✓ Every flagged item is reviewed or graded by you'
            : '✓ Nothing flagged';
      const nav = on
        ? `<button type="button" class="vbtn" data-wsprev${nf ? '' : ' disabled'}>Previous<kbd>K</kbd></button><button type="button" class="vbtn${nf ? ' primary' : ''}" data-wsnext${nf ? '' : ' disabled'}>Next flagged item<kbd>J</kbd></button><button type="button" class="vbtn" data-wsrev${open && isFlag(open) ? '' : ' disabled'}>Accept as written<kbd>R</kbd></button>`
        : `<button type="button" class="vbtn primary" data-tab="stoplight">Findings →</button>`;
      const end =
        !t || S.stale
          ? ''
          : ok
            ? S.tab === 'summary'
              ? ''
              : '<span class="wsarr" aria-hidden="true">→</span><button type="button" class="vbtn go" data-tab="summary">Summary statements →</button>'
            : on
              ? `<span class="wsarr" aria-hidden="true">→</span><button type="button" class="vbtn go${nf ? ' later' : ''}" data-approve title="Approve the text to see proposed summary statements">Approve text → Summary statements<kbd>A</kbd></button>`
              : '';
      return `<div class="wsbar" id="slWsBar"><span class="wsstat${ok ? ' ok' : ''}">${ok ? 'Text approved' : 'Draft'}</span><span class="wsleft">${PX.unapproved() ? '<b>Approval cleared:</b> something changed after you approved. Approve again · ' : ''}${left}</span><span class="wssp"></span>${nav}${end}</div>`;
    }

    /* ---------- moving through the flagged items ---------- */
    function openRow(id, scroll) {
      S.wsOpen = id;
      S.fix = null;
      S.fixGrade = null;
      S.nextAsk = false;
      render();
      if (!scroll || !id) return;
      const r = document.querySelector(`[data-wsrow="${window.CSS && CSS.escape ? CSS.escape(id) : id}"]`);
      if (r) {
        r.scrollIntoView({ block: 'center' });
        r.focus({ preventScroll: true });
      }
    }
    function step(d) {
      if (S.wsFilter !== 'all' && S.wsFilter !== 'red' && S.wsFilter !== 'yellow') S.wsFilter = 'all';
      const V = view(S.res.ck),
        rows = shown(rowsOf(V, S.res.ck)),
        fl = rows.filter(isFlag);
      if (!fl.length) return openRow(null);
      const at = rows.findIndex(x => x.id === S.wsOpen);
      const nx =
        d > 0
          ? fl.find(x => rows.indexOf(x) > at) || fl[0]
          : [...fl].reverse().find(x => at < 0 || rows.indexOf(x) < at) || fl[fl.length - 1];
      openRow(nx.id, true);
    }
    function review() {
      const V = view(S.res.ck),
        x = rowsOf(V, S.res.ck).find(r => r.id === S.wsOpen);
      if (!x || !isFlag(x)) return;
      S.resolved.add(x.sig);
      step(1);
    }

    function click(e) {
      const t = e.target;
      if (t.closest('[data-wscontents]')) {
        document.body.classList.toggle('ws-show');
        render();
        if (document.body.classList.contains('ws-show')) window.scrollTo({ top: 0 });
        return true;
      }
      if (t.closest('[data-wsnew]')) {
        $('#slReset').click();
        return true;
      }
      const f = t.closest('[data-wsf]');
      if (f) {
        S.wsFilter = S.wsFilter === f.dataset.wsf ? 'all' : f.dataset.wsf;
        render();
        return true;
      }
      const sec = t.closest('[data-wssec]');
      if (sec) {
        const open = sec.dataset.open === 'true';
        if (open) {
          const V = view(S.res.ck),
            o = rowsOf(V, S.res.ck).find(r => r.id === S.wsOpen);
          if (o && (o.g < GROUPS.length ? GROUPS[o.g][0] : 'Other') === sec.dataset.wssec) S.wsOpen = null;
        }
        S.wsSec[sec.dataset.wssec] = !open;
        render();
        return true;
      }
      if (t.closest('[data-wsnext]')) return (step(1), true);
      if (t.closest('[data-wsprev]')) return (step(-1), true);
      if (t.closest('[data-wsrev]')) return (review(), true);
      const rm = t.closest('[data-wsrm]');
      if (rm) {
        const s = sentOf(S.textRead || '', Number(rm.dataset.wsrm));
        if (s) {
          S.spop = { start: s.start, end: s.end };
          spRemove();
        }
        return true;
      }
      const row = t.closest('[data-wsrow]');
      if (row) {
        openRow(S.wsOpen === row.dataset.wsrow ? null : row.dataset.wsrow);
        return true;
      }
      // a sentence of the report text: open its finding's row; a sentence with no finding falls through to the sentence box
      const sn = t.closest('#slRtext [data-s]');
      if (sn && S.res) {
        const s = sentOf(S.textRead || '', Number(sn.dataset.s)),
          V = view(S.res.ck),
          rows = rowsOf(V, S.res.ck),
          hit =
            s &&
            (rows.find(x => isFlag(x) && (x.said || []).some(q => q.start < s.end && q.end > s.start)) ||
              rows.find(x => (x.said || []).some(q => q.start < s.end && q.end > s.start)));
        if (hit) {
          if (!shown(rows).includes(hit)) S.wsFilter = 'all';
          openRow(hit.id, true);
          return true;
        }
      }
      return false;
    }
    // keys on Findings: J / K next and previous flagged item, R mark as reviewed, A approve, Esc closes the open row.
    // Not while typing, with a modifier key, or with a window open.
    document.addEventListener('keydown', e => {
      if (!S.res || S.tab !== 'stoplight' || e.ctrlKey || e.metaKey || e.altKey || (IN && IN.on())) return;
      const el = e.target;
      const sec = el.closest && el.closest('[data-wssec]');
      if (sec && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        sec.click();
        return;
      }
      const row = el.closest && el.closest('[data-wsrow]');
      if (row && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        openRow(S.wsOpen === row.dataset.wsrow ? null : row.dataset.wsrow, true);
        return;
      }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) return;
      if (
        S.spop ||
        S.mopen ||
        S.rlist ||
        document.querySelector('.terms-open, #slSetup:not([hidden]), #slHelp:not([hidden]), .ocpop, #egTour:not([hidden])')
      )
        return;
      const k = e.key.toLowerCase();
      if (k === 'j') step(1);
      else if (k === 'k') step(-1);
      else if (k === 'r') review();
      else if (k === 'a') {
        const b = document.querySelector('#slWsBar [data-approve]');
        if (b) b.click();
      } else if (k === 'escape' && S.wsOpen) openRow(null);
      else return;
      e.preventDefault();
    });

    let had = false;
    // the review row stays at the top while the page scrolls (Atul, Dec 10): what sticks under it starts below its height
    function barHeight() {
      const b = document.getElementById('slWsBar');
      document.documentElement.style.setProperty('--wsbar-h', (b ? b.offsetHeight : 0) + 'px');
    }
    window.addEventListener('resize', barHeight);
    function afterRender() {
      const has = !!S.res;
      document.body.classList.toggle('ws-in', has);
      if (IN) IN.afterRender();
      barHeight();
      if (!has) document.body.classList.remove('ws-show');
      if (has && !had) window.scrollTo({ top: 0 });
      if (!has) {
        S.wsOpen = null;
        S.wsFilter = 'all';
        S.wsSec = {};
      }
      had = has;
      // the open row's sentences are outlined in the report text
      if (has && S.wsOpen && S.tab === 'stoplight') {
        const r = document.querySelector('.wsr.open');
        if (r) document.querySelectorAll(`#slRtext mark[data-row="slr-${r.id.slice(4)}"]`).forEach(m => m.classList.add('cur'));
      }
    }
    // which report is in: the sample button sets it, anything else clears it
    document.addEventListener(
      'click',
      e => {
        if (e.target.closest('#slSample, [data-sample]')) S.wsSample = true;
        else if (e.target.closest('#slPaste, #slCheck, #slReset')) S.wsSample = false;
      },
      true
    );
    // the guided tour on /stoplight/ (src/stoplight-tour.js): show or fold the report panel, open the first flagged row
    window.EchoSLWsGuide = {
      contents: on => {
        if (IN) return IN.show(on);
        if (S.res) document.body.classList.toggle('ws-show', !!on);
        if (on) window.scrollTo({ top: 0 });
      },
      row: open => {
        if (!S.res) return;
        const f = open ? rowsOf(view(S.res.ck), S.res.ck).find(x => x.c === 'red' || x.c === 'yellow') : null;
        S.wsFilter = 'all';
        S.wsOpen = f ? f.id : null;
        S.fix = null;
        render();
      }
    };
    return {
      top,
      findings,
      bar: () => '',
      click,
      afterRender,
      inputs: IN && IN.inputs,
      checked: IN && IN.checked,
      hint: IN && IN.hint
    };
  };
})();
