/* Reference cards (Atul, Dec 12, 2026: "remake figures"): EchoGuide's own typed copies of the reference tables and
   flowcharts, shown by the downloadable Echo Stoplight release in place of the published ASE figures, which can't be
   given out without the publisher's permission. The website keeps showing the original images (CLAUDE.md).

   Everything here is drawn from the data the calculator already grades with (calc/refdata.py and calc/valvedata.py,
   built into calc/reference.json, passed to the page as EchoData.ref): the cells are the text as typed from each
   figure, so a card cannot say something the calculator does not use. Nothing is graded here.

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

  function cellLines(pairs) {
    // pairs: [[key, text]]; a single "*" key is shown alone, sex or BMI keys get a small label each
    const shown = pairs.filter(p => p[1]);
    if (!shown.length) return '<span class="rc-none">–</span>';
    if (shown.length === 1 && shown[0][0] === '*') return esc(shown[0][1]);
    return shown.map(([k, t]) => `<span class="rc-line"><span class="rc-k2">${esc(KEYS[k] || k)}</span> ${esc(t)}</span>`).join('');
  }

  function chamberTable(t) {
    const g = t.grades;
    let h = `<table class="rc-t"><thead><tr><th scope="col">Parameter</th><th scope="col">Unit</th>${g.map(x => `<th scope="col">${esc(CHAMBER[x] || x)}</th>`).join('')}</tr></thead><tbody>`;
    for (const r of t.rows) {
      if (r.group) {
        h += `<tr class="rc-g"><th colspan="${g.length + 2}" scope="colgroup">${esc(r.group)}</th></tr>`;
        continue;
      }
      const keys = Object.keys(r.printed);
      const cells = g.map((x, i) => {
        let c = cellLines(keys.map(k => [k, r.printed[k][i]]));
        if (r.pattern && r.pattern[i]) c = `<span class="rc-k2">${esc(r.pattern[i])}</span> ${c}`;
        if (r.extra && r.extra[i]) c += ` <span class="rc-small">(${esc(r.extra[i])})</span>`;
        if (r.override && r.override[x]) c += `<span class="rc-read">EchoGuide reads it as ${esc(r.override[x])}</span>`;
        return `<td>${c}</td>`;
      });
      h += `<tr><th scope="row">${esc(r.label)}</th><td class="rc-u">${esc(r.unit)}</td>${cells.join('')}</tr>`;
    }
    h += '</tbody></table>';
    if (t.note) h += `<p class="rc-note">${esc(t.note)}</p>`;
    return h;
  }

  // valve tables: one column per grade the rows use, in the order of the lesion's grades
  const ORDER = ['sclerosis', 'normal', 'mild', 'mod_low', 'moderate', 'mod_high', 'possible', 'severe', 'significant'];
  function valveTable(v) {
    const rows = v.rows.filter(r => r.bands);
    if (!rows.length) return '';
    const used = new Set();
    rows.forEach(r => Object.values(r.bands).forEach(bs => bs.forEach(b => used.add(b.grade))));
    const cols = (v.grades || ORDER).filter(g => used.has(g));
    const lab = g => (v.labels && v.labels[g]) || g;
    let h = `<table class="rc-t"><thead><tr><th scope="col">Parameter</th><th scope="col">Unit</th>${cols.map(g => `<th scope="col">${esc(lab(g))}</th>`).join('')}</tr></thead><tbody>`;
    for (const r of rows) {
      const keys = Object.keys(r.bands);
      const cells = cols.map(g => cellLines(keys.map(k => [k, ((r.bands[k] || []).find(b => b.grade === g) || {}).printed])));
      const tag = r.quant
        ? ' <span class="rc-tag">quantitative</span>'
        : r.context
          ? ' <span class="rc-tag">supportive</span>'
          : r.specific
            ? ' <span class="rc-tag">specific</span>'
            : '';
      h += `<tr><th scope="row">${esc(r.label)}${tag}</th><td class="rc-u">${esc(r.unit)}</td>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
    }
    return h + '</tbody></table>';
  }

  const list = (head, items) =>
    items && items.length
      ? `<div class="rc-box"><h3>${esc(head)}</h3><ul>${items.map(c => `<li>${esc(c.t)}</li>`).join('')}</ul></div>`
      : '';

  function valveCriteria(v) {
    let h = '';
    if (v.method === 'zoghbi' || v.method === 'most') {
      const rule =
        v.method === 'most'
          ? 'The flowchart: definitive when most of one list is met.'
          : 'The flowchart: definitive when 4 or more of one list are met.';
      h += `<div class="rc-cols">${list('Specific criteria for mild', v.mild)}${list('Specific criteria for severe', v.severe)}</div>`;
      h += `<p class="rc-note">${esc(rule)} Otherwise the quantitative parameters grade it${
        v.quant_map
          ? ` (${Object.entries(v.quant_map)
              .map(([g, q]) => `${q} = ${String((v.labels && v.labels[g]) || g).toLowerCase()}`)
              .join(', ')})`
          : ''
      }${v.grade3_upgrade ? `; ${esc(v.grade3_upgrade)} with a Grade III result make it severe` : ''}. EchoGuide’s own rule: it does not grade regurgitation. It reports how many findings fall in each range.</p>`;
      if (v.table12) h += list('Findings that suggest significant prosthetic MR (mechanical valve with a normal PHT)', v.table12);
    } else if (v.method === 'findings') {
      h += `<div class="rc-cols">${list('Findings', v.findings)}${list('Supportive findings', v.supportive)}</div>`;
    } else if (v.method === 'pav' && v.algo) {
      const A = v.algo;
      h += `<p class="rc-note">For a prosthetic aortic valve with a peak jet velocity above 3 m/s, as EchoGuide applies the flowchart:</p>
<table class="rc-t"><thead><tr><th scope="col">Jet contour</th><th scope="col">DVI</th><th scope="col">Result</th></tr></thead><tbody>
<tr><td>Early peaking (acceleration time &lt;${A.early.at} ms, AT/ET &lt;${A.early.at_et})</td><td>≥${A.dvi_normal.toFixed(2)}</td><td>Normal</td></tr>
<tr><td>Early or late peaking</td><td>${(A.dvi_normal - 0.01).toFixed(2)}–${A.dvi_low.toFixed(2)}</td><td>Possible stenosis</td></tr>
<tr><td>Late peaking (acceleration time &gt;${A.early.at} ms, AT/ET &gt;${A.early.at_et})</td><td>&lt;${A.dvi_low.toFixed(2)}</td><td>Stenosis</td></tr>
<tr><td colspan="2">Any other combination</td><td>Not graded by EchoGuide</td></tr></tbody></table>`;
    }
    return h;
  }

  const notes = n => (n && n.length ? `<ul class="rc-notes">${n.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');

  function rule(r) {
    const two = (rows, a, b) =>
      `<table class="rc-t"><thead><tr><th scope="col">${esc(a)}</th><th scope="col">${esc(b)}</th></tr></thead><tbody>${rows.map(([x, y]) => `<tr><th scope="row">${esc(x)}</th><td>${esc(y)}</td></tr>`).join('')}</tbody></table>`;
    if (r.id === 'ivc_rap') return two(r.printed, 'IVC', 'Estimated RA pressure (mmHg)');
    if (r.id === 'diastology_2025') return two(r.printed, 'Step', 'Criteria');
    if (r.id === 'aortic_root_mean')
      return `<table class="rc-t"><thead><tr><th scope="col">Level</th>${r.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.rows
        .map(
          row =>
            `<tr><th scope="row">${esc(row[0])}</th>${row
              .slice(1)
              .map(c => `<td>${esc(c)}</td>`)
              .join('')}</tr>`
        )
        .join(
          ''
        )}</tbody></table><p class="rc-note">Mean ± SD. EchoGuide grades the aortic root and the proximal ascending aorta against mean + 2 SD; the mild, moderate and severe bands above it are EchoGuide's own convention, labelled in each result.</p>`;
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
      return `<p class="rc-note">Aortic height index = aortic size (cm) ÷ height (m). Rows: height; columns: aortic size.</p><div class="rc-scroll"><table class="rc-t rc-grid"><thead><tr><th scope="col">Height</th>${r.sizes.map(s => `<th scope="col">${s.toFixed(1)} cm</th>`).join('')}</tr></thead><tbody>${r.heights
        .map(
          ([inch, m], i) =>
            `<tr><th scope="row">${m.toFixed(2)} m (${inch} in)</th>${r.grid[i].map(c => `<td class="${z[c.slice(-1)] || ''}">${esc(c.slice(0, -1))}</td>`).join('')}</tr>`
        )
        .join('')}</tbody></table></div><ul class="rc-legend">${Object.entries(r.zones)
        .map(([k, t]) => `<li><span class="rc-sw ${z[k]}"></span>${esc(t)}</li>`)
        .join('')}</ul>`;
    }
    if (r.id === 'lv_geometry')
      return `<table class="rc-t rc-2x2"><thead><tr><th scope="col"></th><th scope="col">RWT ≤0.42</th><th scope="col">RWT &gt;0.42</th></tr></thead><tbody>
<tr><th scope="row">LV mass index increased (&gt;95 g/m² women, &gt;115 g/m² men)</th><td>Eccentric hypertrophy</td><td>Concentric hypertrophy</td></tr>
<tr><th scope="row">LV mass index normal</th><td>Normal geometry</td><td>Concentric remodelling</td></tr></tbody></table>
<p class="rc-note">RWT (relative wall thickness) = 2 × posterior wall thickness ÷ LV diastolic diameter.</p>`;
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
        let h = '';
        if (flow) h += valveCriteria(v);
        if (table) h += valveTable(v);
        const part = flow && !table ? ': criteria of the flowchart' : table && !flow ? ': grading table' : '';
        if (h) out.push({ title: v.title + part, html: h + notes(v.notes) });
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
    const ps = pic ? [] : parts(file);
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
      : '<p class="rc-foot">A typed copy of what the calculator uses, not the published figure, which may hold more rows and footnotes. Check a value against the guideline before relying on it. Copyright in the guideline remains with its publisher.</p>';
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
#slAse .rc-none{color:#8b949e}`;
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
