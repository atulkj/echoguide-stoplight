/* Reference cards (Atul, Dec 12, 2026: "remake figures"): EchoGuide's own typed copies of the reference tables and
   flowcharts, shown by the downloadable Echo Stoplight release in place of the published ASE figures, which can't be
   given out without the publisher's permission. The website keeps showing the original images (CLAUDE.md).

   Everything here is drawn from the data the calculator already grades with (calc/refdata.py and calc/valvedata.py,
   built into calc/reference.json, passed to the page as EchoData.ref): the cells are the text as typed from each
   figure, so a card cannot say something the calculator does not use. Nothing is graded here.

   This study on the card (Atul, Dec 15, 2026: "when you click reference table it shows the patients values in the table"):
   with meta.study = { sex, items: { id: the calculator's own result } } a card also shows the current study. It places
   nothing itself: a cell is marked only where the calculator's result says the number sits (item.cell, the printed
   column; item.crit, item.trace, item.quad and item.row for the criteria lists, the diastolic chart, the LV geometry figure
   and the IVC table), and every sentence is the calculator's own. One blue, never the Stoplight colours.

   EchoRefCards.html(file, meta)  -> the card for one image file name (for example "la-size-1.png"), as HTML
   EchoRefCards.files()           -> every image file name this file can draw a card for
   meta: { ref, url, cap } of the image's topic (from the main page's topic list), and pics: file -> data: URL for the
   two figures that may be shown as they are (EchoGuide's own 17-segment drawing; the ESC/EACTS flowchart, CC BY 4.0). */
(function () {
  const esc = s =>
    String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const REF = () => (window.EchoData && window.EchoData.ref) || { tables: [], rules: [], valves: [] };
  const topicOf = f => f.replace(/-\d+\.\w+$/, '');
  const indexOf = f => Number(/-(\d+)\.\w+$/.exec(f)[1]) - 1;

  // chamber tables: the four printed columns
  const CHAMBER = { normal: 'Normal range', mild: 'Mildly abnormal', moderate: 'Moderately abnormal', severe: 'Severely abnormal' };
  const KEYS = { M: 'Men', F: 'Women', B0: 'BMI <30', B1: 'BMI ≥30' };

  // ---------- this study (see the note at the top) ----------
  let ST = null;
  const PLAIN = ['Normal', 'Mildly abnormal', 'Moderately abnormal', 'Severely abnormal'];
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const who = () => (ST.sex === 'M' ? 'Male' : ST.sex === 'F' ? 'Female' : 'Sex not chosen');
  // the value as the page shows it (Stoplight shows lengths in mm), then as the table prints it
  const val = it =>
    `<b class="rc-val">${esc(it.disp || `${it.shown}${it.unit ? ' ' + it.unit : ''}`)}</b>${it.alt ? ` <span class="rc-small">(${esc(it.alt)})</span>` : ''}`;
  const why = t => (t ? `<span class="rc-why">${t}</span>` : '');
  // the "This study" cell of a table row: the value, and the calculator's own words wherever they say more than the marked
  // column does (a boundary, one of EchoGuide's own readings, a value the table does not place, a calculation)
  function mine(it, valve) {
    if (!it) return '<td class="rc-me rc-none">–</td>';
    const cell = it.cell || [];
    let note = '';
    if (it.status === 'boundary' || (valve && !cell.length)) note = esc(it.message);
    else if (!valve && (!cell.length || !same(cell, it.grades || [])))
      note = `<b>${esc(it.message)}</b>${it.how ? ' ' + esc(it.how) + '.' : ''}${/^EchoGuide|^Contrast/.test(it.normal || '') ? ' ' + esc(it.normal) + '.' : ''}`;
    else if (!valve && it.message && !PLAIN.includes(it.message)) note = esc(it.message);
    else if (it.derived && it.how) note = 'Calculated: ' + esc(it.how);
    return `<td class="rc-me">${val(it)}${why(note)}</td>`;
  }
  const KEY1 = '<i class="rc-sw1"></i>the printed range the value is in';
  const KEY2 = '<i class="rc-sw2"></i>between two printed ranges, or printed in both';
  const studyBar = (text, key) => `<div class="rc-study"><b>This study</b> ${text}<span class="rc-key">${key}</span></div>`;
  const tableBar = (n, total, what) =>
    studyBar(`${who()}${ST.items.bsa ? ` · BSA ${esc(ST.items.bsa.shown)} m²` : ''} · ${n} of ${total} ${what} measured`, KEY1 + KEY2);
  const result = it =>
    it
      ? `<div class="rc-res"><span class="rc-reslab">The calculator’s result for this study</span><b>${esc(it.warnText || it.message || it.shown)}</b>${why(esc(it.how || ''))}</div>`
      : '';

  function cellLines(pairs, sexKey) {
    // pairs: [[key, text]]; a single "*" key is shown alone, sex or BMI keys get a small label each
    const shown = pairs.filter(p => p[1]);
    if (!shown.length) return '<span class="rc-none">–</span>';
    if (shown.length === 1 && shown[0][0] === '*') return esc(shown[0][1]);
    return shown
      .map(
        ([k, t]) =>
          `<span class="rc-line${sexKey ? (k === sexKey ? ' rc-mine' : ' rc-off') : ''}"><span class="rc-k2">${esc(KEYS[k] || k)}</span> ${esc(t)}</span>`
      )
      .join('');
  }

  function chamberTable(t) {
    const g = t.grades;
    const real = t.rows.filter(r => !r.group);
    let h = ST ? tableBar(real.filter(r => ST.items[r.id]).length, real.length, 'rows') : '';
    h += `<table class="rc-t${ST ? ' rc-st' : ''}"><thead><tr><th scope="col">Parameter</th><th scope="col">Unit</th>${ST ? '<th scope="col" class="rc-me">This study</th>' : ''}${g.map(x => `<th scope="col">${esc(CHAMBER[x] || x)}</th>`).join('')}</tr></thead><tbody>`;
    for (const r of t.rows) {
      if (r.group) {
        h += `<tr class="rc-g"><th colspan="${g.length + (ST ? 3 : 2)}" scope="colgroup">${esc(r.group)}</th></tr>`;
        continue;
      }
      const keys = Object.keys(r.printed);
      const it = ST && ST.items[r.id];
      const sexKey = it && r.sex && ST.sex ? ST.sex : null;
      const hits = (it && it.cell) || [];
      const cells = g.map((x, i) => {
        let c = cellLines(
          keys.map(k => [k, r.printed[k][i]]),
          sexKey
        );
        if (r.pattern && r.pattern[i]) c = `<span class="rc-k2">${esc(r.pattern[i])}</span> ${c}`;
        if (r.extra && r.extra[i]) c += ` <span class="rc-small">(${esc(r.extra[i])})</span>`;
        if (r.override && r.override[x]) c += `<span class="rc-read">EchoGuide reads it as ${esc(r.override[x])}</span>`;
        const hit = hits.includes(x);
        return `<td${hit ? ` class="rc-hit${hits.length > 1 ? ' rc-two' : ''}"` : ''}>${c}</td>`;
      });
      h += `<tr${ST ? (it ? ' class="rc-has"' : ' class="rc-no"') : ''}><th scope="row">${esc(r.label)}</th><td class="rc-u">${esc(r.unit)}</td>${ST ? mine(it) : ''}${cells.join('')}</tr>`;
    }
    h += '</tbody></table>';
    if (t.note) h += `<p class="rc-note">${esc(t.note)}</p>`;
    return h;
  }

  // a figure that EchoGuide doesn't grade by (mitral stenosis): its table as printed, then EchoGuide's own limits below it
  const figureTable = F =>
    `<p class="rc-note"><b>${esc(F.title)}</b></p><table class="rc-t rc-fig"><thead><tr><th scope="col">Parameter</th><th scope="col">Unit</th>${F.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${F.rows.map(([p, u, ...cells]) => `<tr><th class="rc-f" scope="row">${esc(p)}</th><td class="rc-u">${esc(u)}</td>${cells.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${F.note ? `<p class="rc-note">${esc(F.note)}</p>` : ''}<p class="rc-note"><b>What EchoGuide uses: its own rule</b></p>`;

  // valve tables: one column per grade the rows use, in the order of the lesion's grades
  const ORDER = ['sclerosis', 'normal', 'flag', 'mild', 'mod_low', 'moderate', 'mod_high', 'possible', 'severe', 'significant'];
  function valveTable(v) {
    const rows = v.rows.filter(r => r.bands);
    if (!rows.length) return '';
    const used = new Set();
    rows.forEach(r => Object.values(r.bands).forEach(bs => bs.forEach(b => used.add(b.grade))));
    const cols = (v.grades || ORDER).filter(g => used.has(g));
    const lab = g => (v.labels && v.labels[g]) || g;
    const got = id => ST && ST.items[v.id + ':' + id];
    let h = ST ? tableBar(rows.filter(r => got(r.id)).length, rows.length, 'parameters') : '';
    h += `<table class="rc-t${ST ? ' rc-st' : ''}"><thead><tr><th scope="col">Parameter</th><th scope="col">Unit</th>${ST ? '<th scope="col" class="rc-me">This study</th>' : ''}${cols.map(g => `<th scope="col">${esc(lab(g))}</th>`).join('')}</tr></thead><tbody>`;
    for (const r of rows) {
      const keys = Object.keys(r.bands);
      const it = got(r.id);
      const hits = (it && it.cell) || [];
      const cells = cols.map(g => {
        const c = cellLines(
          keys.map(k => [k, ((r.bands[k] || []).find(b => b.grade === g) || {}).printed]),
          it && it.cellKey ? it.cellKey : null
        );
        return `<td${hits.includes(g) ? ` class="rc-hit${hits.length > 1 ? ' rc-two' : ''}"` : ''}>${c}</td>`;
      });
      const tag = r.quant
        ? ' <span class="rc-tag">quantitative</span>'
        : r.context
          ? ' <span class="rc-tag">supportive</span>'
          : r.specific
            ? ' <span class="rc-tag">specific</span>'
            : '';
      h += `<tr${ST ? (it ? ' class="rc-has"' : ' class="rc-no"') : ''}><th scope="row">${esc(r.label)}${tag}</th><td class="rc-u">${esc(r.unit)}</td>${ST ? mine(it, true) : ''}${cells.join('')}</tr>`;
    }
    h += '</tbody></table>';
    return h;
  }

  // a criteria list; with the calculator's result for each criterion (item.crit) when a study is shown
  const list = (head, items, crit) => {
    if (!items || !items.length) return '';
    const mark = t =>
      !crit
        ? ''
        : crit.met.includes(t)
          ? '<span class="rc-mk rc-met">Met</span>'
          : crit.aside.includes(t)
            ? '<span class="rc-mk rc-aside">Met, not counted</span>'
            : crit.not.includes(t)
              ? '<span class="rc-mk rc-not">Not met</span>'
              : '<span class="rc-mk rc-ng">Not available</span>';
    const count = crit
      ? ` <span class="rc-cnt">${crit.met.length} of ${items.length} met in this study${crit.aside.length ? `; ${crit.aside.length} more met but not counted: not a valve measurement (EchoGuide’s own rule)` : ''}</span>`
      : '';
    return `<div class="rc-box${crit ? ' rc-crit' : ''}"><h3>${esc(head)}${count}</h3><ul>${items.map(c => `<li${crit && crit.met.includes(c.t) ? ' class="rc-lmet"' : ''}>${mark(c.t)}${esc(c.t)}</li>`).join('')}</ul></div>`;
  };

  function valveCriteria(v) {
    let h = '';
    if (v.method === 'zoghbi' || v.method === 'most') {
      const rule =
        v.method === 'most'
          ? 'The flowchart: definitive when most of one list is met.'
          : 'The flowchart: definitive when 4 or more of one list are met.';
      const cm = ST && ST.items[v.id + ':crit_mild'],
        cs = ST && ST.items[v.id + ':crit_severe'];
      if (cm || cs) h += studyBar(who(), 'Not available: not given, or not usable');
      h += `<div class="rc-cols">${list('Specific criteria for mild', v.mild, cm && cm.crit)}${list('Specific criteria for severe', v.severe, cs && cs.crit)}</div>`;
      h += `<p class="rc-note">${esc(rule)} Otherwise the quantitative parameters grade it${
        v.quant_map
          ? ` (${Object.entries(v.quant_map)
              .map(([g, q]) => `${q} = ${String((v.labels && v.labels[g]) || g).toLowerCase()}`)
              .join(', ')})`
          : ''
      }${v.grade3_upgrade ? `; ${esc(v.grade3_upgrade)} with a Grade III result make it severe` : ''}.${PROSTH.test(v.id) ? '' : ' EchoGuide’s own rule: it does not grade regurgitation. It reports how many findings fall in each range.'}</p>`;
      if (v.table12) h += list('Findings that suggest significant prosthetic MR (mechanical valve with a normal PHT)', v.table12);
    } else if (v.method === 'findings') {
      h += `<div class="rc-cols">${list('Findings', v.findings)}${list('Supportive findings', v.supportive)}</div>`;
    } else if (v.method === 'pav' && v.algo) {
      const A = v.algo;
      h += `<p class="rc-note">The flowchart for a prosthetic aortic valve with a peak jet velocity above 3 m/s:</p>
<table class="rc-t"><thead><tr><th scope="col">Jet contour</th><th scope="col">DVI</th><th scope="col">Result</th></tr></thead><tbody>
<tr><td>Early peaking (acceleration time &lt;${A.early.at} ms, AT/ET &lt;${A.early.at_et})</td><td>≥${A.dvi_normal.toFixed(2)}</td><td>Normal</td></tr>
<tr><td>Early or late peaking</td><td>${(A.dvi_normal - 0.01).toFixed(2)}–${A.dvi_low.toFixed(2)}</td><td>Possible stenosis</td></tr>
<tr><td>Late peaking (acceleration time &gt;${A.early.at} ms, AT/ET &gt;${A.early.at_et})</td><td>&lt;${A.dvi_low.toFixed(2)}</td><td>Stenosis</td></tr>
<tr><td colspan="2">Any other combination</td><td>Not drawn in the flowchart</td></tr></tbody></table>`;
    }
    return h;
  }

  // the tables for prosthetic valves (pav, par, pmv, pmr, ptv, ppm): the ranges are shown, but nothing is graded by them (Atul, Dec 25)
  const PROSTH = /^p[amt][vr]$|^ppm$/;
  const ASIDE =
    '<p class="rc-note"><b>EchoGuide’s own rule: a replaced or repaired valve is not graded for now.</b> The ranges are the guideline’s.</p>';

  const notes = n => (n && n.length ? `<ul class="rc-notes">${n.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');

  function rule(r) {
    const two = (rows, a, b) =>
      `<table class="rc-t"><thead><tr><th scope="col">${esc(a)}</th><th scope="col">${esc(b)}</th></tr></thead><tbody>${rows.map(([x, y]) => `<tr><th scope="row">${esc(x)}</th><td>${esc(y)}</td></tr>`).join('')}</tbody></table>`;
    const I = id => ST && ST.items[id];
    // a two-column table with a third column for this study: cells[i] = { html, on } for row i (on: the study is on this row)
    const three = (rows, a, b, cells) =>
      `<table class="rc-t rc-st rc-steps"><thead><tr><th scope="col">${esc(a)}</th><th scope="col">${esc(b)}</th><th scope="col" class="rc-me">This study</th></tr></thead><tbody>${rows
        .map(([x, y], i) => {
          const c = cells[i] || {};
          return `<tr class="${c.on ? 'rc-path' : c.html ? 'rc-has' : 'rc-no'}"><th scope="row">${esc(x)}</th><td>${esc(y)}</td><td class="rc-me">${c.html || '<span class="rc-none">–</span>'}</td></tr>`;
        })
        .join('')}</tbody></table>`;
    if (r.id === 'ivc_rap') {
      const e = I('rap_est');
      if (!e || e.row == null) return two(r.printed, 'IVC', 'Estimated RA pressure (mmHg)');
      const cells = [];
      cells[e.row] = { on: 1, html: `<b>${esc(e.how)}</b>${why(`Estimated RA pressure ${esc(e.shown)} mmHg`)}` };
      return (
        studyBar(who(), '<i class="rc-sw1"></i>the row this study is on') + three(r.printed, 'IVC', 'Estimated RA pressure (mmHg)', cells)
      );
    }
    if (r.id === 'diastology_2025') {
      const g = I('dd_grade'),
        t = g && g.trace;
      if (!t) return two(r.printed, 'Step', 'Criteria');
      // the chart's rows by the words they start with (tools/release/refcards.test.mjs checks each is found)
      const at = start => r.printed.findIndex(p => p[0].startsWith(start));
      const cells = [];
      const put = (start, c) => at(start) >= 0 && (cells[at(start)] = c);
      const yn = v =>
        v.met === null
          ? '<span class="rc-mk rc-ng">Not available</span>'
          : `<span class="rc-mk ${v.met ? 'rc-met' : 'rc-not'}">${v.met ? 'Yes' : 'No'}</span>${esc(v.why)}`;
      const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
      if (t.excluded) put('Except in', { on: 1, html: `<b>${esc(cap(t.excluded.join(', ')))}</b>${why('The chart is not applied')}` });
      else {
        put('Step 1', { html: yn({ met: t.step1.reduced, why: t.step1.why }) });
        const s2 = [
          t.step2.present.length && `Present: ${t.step2.present.join(', ')}`,
          t.step2.normal.length && `Normal: ${t.step2.normal.join(', ')}`,
          t.step2.na.length && `Not available: ${t.step2.na.join(', ')}`
        ].filter(Boolean);
        put('Step 2', { html: s2.map(esc).join('<br>') });
        const sc = I('dd_screen');
        put('Diastolic dysfunction present', {
          on: 1,
          html: `<b>${esc(t.screen === 'not_assessed' ? 'Not assessed' : (sc && sc.message) || '')}</b>${t.screen === 'not_present' ? why('The grading chart is not applied') : ''}`
        });
        if (t.vars) {
          t.vars.forEach((v, k) => put(`Grading variable ${k + 1}`, { html: yn(v) }));
          const n = t.vars.filter(v => v.met === true).length;
          const row = { all_normal: 'All normal', e_only: 'Reduced e′ only', other: 'TR/PASP only', three: '3 of the above' }[t.row];
          if (row) put(row, { on: 1, html: `<b>This study</b>${why(`${n} of the 3 grading variables abnormal`)}` });
          if (t.markers)
            put('LAP markers', {
              on: 1,
              html: `<b>${t.markers.present === null ? 'None available' : t.markers.present ? 'Present' : 'None present'}</b>${why(esc(t.markers.how))}`
            });
          if (t.lap === 'Increased')
            put('Increased LAP', {
              on: 1,
              html: `<b>${t.grade ? esc(t.grade) : 'Grade 2 or 3: E/A not available'}</b>${t.ea ? why(`E/A ${esc(t.ea)}`) : ''}`
            });
        }
      }
      return `${studyBar(who(), '<i class="rc-sw1"></i>the steps this study went through')}${three(r.printed, 'Step', 'Criteria', cells)}${result(g)}`;
    }
    if (r.id === 'aortic_root_mean') {
      // the value is compared with mean + 2 SD, which the table does not print: no cell is marked, the row carries the
      // calculator's sentence and the printed mean ± SD it used is outlined
      const byRow = {};
      if (ST) for (const [id, u] of Object.entries(r.uln || {})) if (ST.items[id]) byRow[u.row] = ST.items[id];
      const any = ST && Object.keys(byRow).length;
      const col = ST && ST.sex === 'F' ? 1 : 0;
      const me = it =>
        it
          ? `<td class="rc-me">${val(it)}${why(`<b>${esc(it.message)}</b> ${esc(it.how)}. ${esc(it.normal)}.`)}</td>`
          : '<td class="rc-me rc-none">–</td>';
      return `${any ? studyBar(who(), '<i class="rc-sw3"></i>the printed mean ± SD the value is compared with') : ''}<table class="rc-t${any ? ' rc-st' : ''}"><thead><tr><th scope="col">Level</th>${any ? '<th scope="col" class="rc-me">This study</th>' : ''}${r.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.rows
        .map(
          row =>
            `<tr${any ? (byRow[row[0]] ? ' class="rc-has"' : ' class="rc-no"') : ''}><th scope="row">${esc(row[0])}</th>${any ? me(byRow[row[0]]) : ''}${row
              .slice(1)
              .map((c, k) => `<td${any && ST.sex && byRow[row[0]] && k === col ? ' class="rc-used"' : ''}>${esc(c)}</td>`)
              .join('')}</tr>`
        )
        .join(
          ''
        )}</tbody></table><p class="rc-note">Mean ± SD. EchoGuide grades the aortic root and the proximal ascending aorta against mean + 2 SD, which the table does not print; the mild, moderate and severe bands above it are EchoGuide's own convention, labelled in each result.</p>`;
    }
    // the figure prints one decimal (3.0, 4.0): keep it
    const cm1 = v => (typeof v === 'number' ? v.toFixed(1) : esc(v));
    if (r.id === 'aortic_root_age')
      return `<table class="rc-t"><thead><tr><th scope="col">Age (years)</th><th scope="col">Men: mean (cm)</th><th scope="col">Men: upper limit (cm)</th><th scope="col">Women: mean (cm)</th><th scope="col">Women: upper limit (cm)</th></tr></thead><tbody>${r.ages
        .map(
          (a, i) =>
            `<tr><th scope="row">${esc(a)}</th><td>${cm1(r.male.mean[i])}</td><td>${cm1(r.male.uln[i])}</td><td>${cm1(r.female.mean[i])}</td><td>${cm1(r.female.uln[i])}</td></tr>`
        )
        .join(
          ''
        )}</tbody></table><p class="rc-note">For a BSA of ${r.male.bsa} m² (men) and ${r.female.bsa} m² (women). Shown for reference only: EchoGuide grades the aortic root by the mean ± SD table.</p>`;
    if (r.id === 'aortic_height_index') {
      const z = { g: 'rc-zg', y: 'rc-zy', o: 'rc-zo', r: 'rc-zr' };
      const ahi = ST ? Object.values(ST.items).filter(it => /_ahi$/.test(it.id)) : [];
      const mineAhi = ahi.length
        ? studyBar(who(), '') +
          `<ul class="rc-notes rc-ahi">${ahi.map(it => `<li><b>${esc(it.label)}: ${esc(it.shown)} ${esc(it.unit)}, ${esc(it.message)}</b> (${esc(it.how)}). Not marked on the grid: the value can lie between two printed heights or sizes.</li>`).join('')}</ul>`
        : '';
      return `${mineAhi}<p class="rc-note">Aortic height index = aortic size (cm) ÷ height (m). Rows: height; columns: aortic size.</p><div class="rc-scroll"><table class="rc-t rc-grid"><thead><tr><th scope="col">Height</th>${r.sizes.map(s => `<th scope="col">${s.toFixed(1)} cm</th>`).join('')}</tr></thead><tbody>${r.heights
        .map(
          ([inch, m], i) =>
            `<tr><th scope="row">${m.toFixed(2)} m (${inch} in)</th>${r.grid[i].map(c => `<td class="${z[c.slice(-1)] || ''}">${esc(c.slice(0, -1))}</td>`).join('')}</tr>`
        )
        .join('')}</tbody></table></div><ul class="rc-legend">${Object.entries(r.zones)
        .map(([k, t]) => `<li><span class="rc-sw ${z[k]}"></span>${esc(t)}</li>`)
        .join('')}</ul>`;
    }
    if (r.id === 'lv_geometry') {
      const geo = I('geometry'),
        rwt = I('rwt'),
        mi = I('lvmass_lin_i'),
        q = geo && geo.quad;
      const td = (t, lvh, inc) =>
        q && q.lvh === lvh && q.rwt === inc ? `<td class="rc-hit">${t}<span class="rc-here">This study</span></td>` : `<td>${t}</td>`;
      const hc = on => (q && on ? ' class="rc-axis"' : '');
      const bar =
        ST && (rwt || mi)
          ? studyBar(
              `${who()}${mi ? ` · LV mass index ${esc(mi.shown)} g/m²` : ''}${rwt ? ` · RWT ${esc(rwt.shown)}${rwt.derived ? ` (${esc(rwt.how)})` : ''}` : ''}${q ? '' : ' · not placed: LV geometry needs the LV mass index (linear) and the sex'}`,
              q ? '<i class="rc-sw1"></i>where this study is' : ''
            )
          : '';
      return `${bar}<table class="rc-t rc-2x2"><thead><tr><th scope="col"></th><th scope="col"${hc(q && !q.rwt)}>RWT ≤0.42</th><th scope="col"${hc(q && q.rwt)}>RWT &gt;0.42</th></tr></thead><tbody>
<tr><th scope="row"${hc(q && q.lvh)}>LV mass index increased (&gt;95 g/m² women, &gt;115 g/m² men)</th>${td('Eccentric hypertrophy', true, false)}${td('Concentric hypertrophy', true, true)}</tr>
<tr><th scope="row"${hc(q && !q.lvh)}>LV mass index normal</th>${td('Normal geometry', false, false)}${td('Concentric remodelling', false, true)}</tr></tbody></table>
<p class="rc-note">RWT (relative wall thickness) = 2 × posterior wall thickness ÷ LV diastolic diameter.</p>`;
    }
    return '';
  }

  // which typed data each image holds
  function parts(file) {
    const R = REF(),
      topic = topicOf(file),
      i = indexOf(file),
      out = [];
    R.tables.filter(t => t.src && t.src.img === file).forEach(t => out.push({ title: t.title, html: chamberTable(t) }));
    R.rules
      .filter(r => r.src && r.src.img === file && !['lv_contrast', 'wase_sv_lln'].includes(r.id))
      .forEach(r => out.push({ title: r.title, html: rule(r) }));
    R.valves
      .filter(v => v.topic === topic)
      .forEach(v => {
        const flow = v.img === i,
          table = v.img_table === i || (v.img_table == null && flow);
        if (!flow && !table) return;
        let h = PROSTH.test(v.id) ? ASIDE : '';
        if (flow) h += valveCriteria(v);
        if (table) h += (v.figure ? figureTable(v.figure) : '') + valveTable(v);
        const part = flow && !table ? ': criteria of the flowchart' : table && !flow ? ': grading table' : '';
        out.push({ title: v.title + part, html: h + result(ST && ST.items[v.id + ':verdict']) + notes(v.notes) });
      });
    return out;
  }

  function files() {
    const R = REF(),
      f = new Set();
    R.tables.forEach(t => t.src && t.src.img && f.add(t.src.img));
    R.rules.forEach(r => r.src && r.src.img && f.add(r.src.img));
    return [...f];
  }

  function html(file, meta) {
    meta = meta || {};
    const pic = meta.pics && meta.pics[file];
    ST = meta.study && meta.study.items ? meta.study : null;
    const ps = pic ? [] : parts(file);
    ST = null;
    const shown = ps.some(p => p.html.includes('rc-study'));
    const src = `${meta.ref ? esc(meta.ref) : 'the published guideline'}${meta.cap ? ` (${esc(meta.cap)})` : ''}`;
    const link = meta.url ? ` <a href="${esc(meta.url)}" target="_blank" rel="noopener">Open the guideline</a>` : '';
    let body;
    if (pic)
      body = `<img class="rc-pic" src="${esc(pic)}" alt="${esc(meta.cap || 'Figure')}">${meta.credit ? `<p class="rc-note">${esc(meta.credit)}</p>` : ''}`;
    else if (ps.length) body = ps.map(p => `<section><h3>${esc(p.title)}</h3>${p.html}</section>`).join('');
    else body = `<p>This figure is not included in the download. It is in the published guideline.${link}</p>`;
    const head = pic ? `<p class="rc-src">${src}.${link}</p>` : `<p class="rc-src">Typed by EchoGuide from ${src}.${link}</p>`;
    const foot = pic
      ? ''
      : (shown
          ? '<p class="rc-foot rc-foot1">“This study” shows the calculator’s own results, the same as in Detailed analysis. Nothing is graded on this card.</p>'
          : '') +
        '<p class="rc-foot">A typed copy of what the calculator uses, not the published figure, which may hold more rows and footnotes. Check a value against the guideline before relying on it. Copyright in the guideline remains with its publisher.</p>';
    return `<div class="rc" role="document"><div class="rc-kick">EchoGuide reference card</div>${head}${body}${foot}</div>`;
  }

  const CSS = `#slAse .rc{background:#fff;color:#1b1f24;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.6);max-width:min(96vw,1100px);max-height:calc(100vh - 90px);overflow:auto;padding:18px 22px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:auto;text-align:left}
#slAse .rc a{color:#0b5cad}
#slAse .rc h3{font-size:16px;margin:16px 0 8px}
#slAse .rc section:first-of-type h3{margin-top:6px}
#slAse .rc-kick{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:#57606a;font-weight:600}
#slAse .rc-src{margin:2px 0 6px;color:#3b4652}
#slAse .rc-t{border-collapse:collapse;width:100%;margin:4px 0 8px;font-size:13.5px}
#slAse .rc-t th,#slAse .rc-t td{border:1px solid #d5dae0;padding:5px 8px;vertical-align:top;text-align:left}
#slAse .rc-t thead th{background:#eef1f4;font-weight:600}
#slAse .rc-t tbody th{font-weight:600}
#slAse .rc-g th{background:#f6f7f9;font-style:italic;font-weight:600}
#slAse .rc-u{color:#57606a;white-space:nowrap}
#slAse .rc-line{display:block;white-space:nowrap}
#slAse .rc-k2{color:#57606a;font-size:12px}
#slAse .rc-small,#slAse .rc-tag{color:#57606a;font-size:12px}
#slAse .rc-tag{font-weight:400;display:block}
#slAse .rc-read{display:block;font-size:12px;color:#8a4b00}
#slAse .rc-note,#slAse .rc-notes{color:#3b4652;font-size:13px;margin:4px 0 8px}
#slAse .rc-notes{padding-left:18px}
#slAse .rc-foot{border-top:1px solid #e4e8ec;margin:12px 0 0;padding-top:8px;color:#57606a;font-size:12.5px}
#slAse .rc-cols{display:flex;flex-wrap:wrap;gap:12px}
#slAse .rc-box{flex:1 1 300px;border:1px solid #d5dae0;border-radius:8px;padding:8px 12px}
#slAse .rc-box h3{margin:2px 0 6px;font-size:14px}
#slAse .rc-box ul{margin:0;padding-left:18px}
#slAse .rc-scroll{overflow-x:auto}
#slAse .rc-grid td{text-align:center;padding:4px 6px}
#slAse .rc-zg{background:#d7f0d4}#slAse .rc-zy{background:#fbf0b4}#slAse .rc-zo{background:#f9d5ae}#slAse .rc-zr{background:#f5b9b4}
#slAse .rc-legend{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:6px 16px;font-size:13px}
#slAse .rc-sw{display:inline-block;width:12px;height:12px;border:1px solid #b8c0c8;margin-right:6px;vertical-align:-1px}
#slAse .rc-pic{max-width:100%;height:auto;display:block}
#slAse .rc-none{color:#8b949e}
#slAse .rc-study{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;background:#eef4fd;border:1px solid #c5d8f3;border-radius:8px;padding:7px 11px;margin:6px 0;font-size:13.5px;color:#1b2a3f}
#slAse .rc-study>b{color:#0b4a94}
#slAse .rc-key{margin-left:auto;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;font-size:12.5px;color:#3b4652}
#slAse .rc-key i{display:inline-block;width:16px;height:12px;border-radius:3px;margin-left:10px}
#slAse .rc-sw1{background:#d6e7ff;box-shadow:inset 0 0 0 2px #1763c7}
#slAse .rc-sw2{background:repeating-linear-gradient(135deg,#d6e7ff 0 4px,#fff 4px 8px);box-shadow:inset 0 0 0 2px #1763c7}
#slAse .rc-sw3{background:#f1f5fb;box-shadow:inset 0 0 0 1.5px #7fa6d9}
#slAse .rc-st th.rc-me{background:#dbe8fa;color:#0b4a94;min-width:118px}
#slAse .rc-st td.rc-me{background:#f5f9ff;max-width:250px}
#slAse .rc-steps td.rc-me{min-width:230px;max-width:330px}
#slAse .rc-st td.rc-me b{color:#0b2f5e}
#slAse .rc-st td.rc-me b.rc-val{font-size:14.5px;white-space:nowrap}
#slAse .rc-st tr.rc-no th,#slAse .rc-st tr.rc-no td{color:#8a939c}
#slAse .rc-st tr.rc-no .rc-k2,#slAse .rc-st tr.rc-no .rc-small,#slAse .rc-st tr.rc-no .rc-tag,#slAse .rc-st tr.rc-no .rc-read{color:#a3abb3}
#slAse .rc-st tr.rc-has>th,#slAse .rc-st tr.rc-path>th{box-shadow:inset 3px 0 0 #1763c7}
#slAse .rc-st .rc-off,#slAse .rc-st .rc-off .rc-k2{color:#9aa3ac}
#slAse .rc-st .rc-mine .rc-k2{color:#3b4652}
#slAse .rc-hit{background:#d6e7ff;box-shadow:inset 0 0 0 2px #1763c7;font-weight:600;color:#0b2f5e}
#slAse .rc-hit .rc-off{font-weight:400}
#slAse .rc-hit.rc-two{background:repeating-linear-gradient(135deg,#d6e7ff 0 6px,#f4f8ff 6px 12px)}
#slAse .rc-used{background:#f1f5fb;box-shadow:inset 0 0 0 1.5px #7fa6d9}
#slAse .rc-why{display:block;font-size:12px;color:#4a5560;line-height:1.35;margin-top:2px;font-weight:400}
#slAse .rc-why b{font-size:12.5px}
#slAse .rc-res{border:1px solid #c5d8f3;border-left:4px solid #1763c7;background:#f5f9ff;border-radius:6px;padding:8px 12px;margin:8px 0}
#slAse .rc-res>b{display:block;font-size:15px;color:#0b2f5e}
#slAse .rc-reslab{display:block;font-size:11.5px;letter-spacing:.05em;text-transform:uppercase;color:#0b4a94;font-weight:600}
#slAse .rc-mk{display:inline-block;font-size:11.5px;font-weight:600;border-radius:10px;padding:0 7px;margin-right:6px;white-space:nowrap;border:1px solid}
#slAse .rc-met{background:#1763c7;border-color:#1763c7;color:#fff}
#slAse .rc-aside{background:#eef4fd;border-color:#1763c7;color:#0b4a94}
#slAse .rc-not{background:#fff;border-color:#9aa3ac;color:#4a5560}
#slAse .rc-ng{background:#fff;border-color:#c3cad1;color:#7a838c;border-style:dashed}
#slAse .rc-crit ul{list-style:none;padding-left:0}
#slAse .rc-crit li{padding:3px 0;color:#57606a}
#slAse .rc-crit li.rc-lmet{color:#0b2f5e;font-weight:600}
#slAse .rc-cnt{font-weight:400;font-size:12.5px;color:#0b4a94;margin-left:6px}
#slAse .rc-st tr.rc-path th,#slAse .rc-st tr.rc-path td{background:#e6f0ff}
#slAse .rc-st tr.rc-path td.rc-me{background:#d6e7ff}
#slAse .rc-2x2 td{padding:14px 12px;font-size:14.5px}
#slAse .rc-2x2 .rc-axis{background:#dbe8fa;color:#0b4a94}
#slAse .rc-here{display:block;font-size:11.5px;letter-spacing:.05em;text-transform:uppercase;color:#0b4a94;margin-top:2px}
#slAse .rc-ahi{color:#1b2a3f}
#slAse .rc-foot1{border-top:0;margin:8px 0 0;padding-top:0;color:#0b4a94}`;
  function style() {
    if (typeof document === 'undefined' || document.getElementById('rcStyle')) return;
    const s = document.createElement('style');
    s.id = 'rcStyle';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  const api = { html: (f, m) => (style(), html(f, m)), files, parts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.EchoRefCards = api;
})();
