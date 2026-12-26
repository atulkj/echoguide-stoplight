/* "Calculate other measurements" pop-up, shared by Echo Stoplight and the main page (Atul, Dec 3, 2026: the main page's
   calculator button opens the same pop-up as Stoplight). Built from Stoplight's Nov 26 / Nov 30 code, unchanged in behaviour there.
   A fixed list of calculators (calc/othercalcs.js). Pick one from the menu, or type a request: interpret() picks the calculator
   and copies the numbers typed, in the browser (no AI). Every input is marked with where it came from, every result shows its
   formula. A result with an ASE table shows how that value alone grades on it (EchoEngine, fixed code); this file grades nothing.
   EchoOCPop.create(o) → { open, close, render }. The page supplies:
     REF, INPUTS, byId, LABEL   the engine's data
     fmt(text)                  how ranges are shown (default: lengths in cm written as mm)
   Lengths are in mm everywhere in the pop-up (Atul, Dec 8, 2026: "make sure we're using mm consistently"): a length input
   (unit cm, not a VTI) is shown and typed in mm, its prefill is × 10, a typed "21 mm" / "2.1 cm" goes in as 21 mm, and the
   value is ÷ 10 before calc/othercalcs.js (which stays in cm, like the engine); a length result is shown in mm.
     prefill(from), src(from)   values already known (Stoplight: the report) and where they came from
     ctx()                      { sex, contrast } for the single-value grade
     askSex                     show a Male / Female choice in the pop-up (main page: no report to take it from)
     ase(topic, img)            open an ASE table
     use                        { can(), onUse(changes, how), html } "Use in the analysis" (Stoplight only)
     linkLabel, onLink()        the diastolic item's button
     footer                     extra HTML at the end (main page: the link to Echo Stoplight)
     onCalc()                   called on each Calculate (counter; never the numbers)
     onClose()                  called when the pop-up closes
     onBuild(box)               called once when the pop-up is first made */
(function (root) {
  const esc = s =>
    String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // lengths in mm (Atul, Dec 8, 2026); VTIs, velocities, areas stay as they are
  const isLen = i => !!i && i.unit === 'cm' && !/vti/i.test(i.k + ' ' + (i.label || ''));
  const decs = t => (String(t).split('.')[1] || '').length;
  const x10 = t => {
    const v = Number(String(t).replace(',', '.')) * 10;
    return t === '' || t == null || !isFinite(v) ? String(t == null ? '' : t) : String(+v.toFixed(Math.max(0, decs(t) - 1)));
  };
  const d10 = t => {
    const v = Number(String(t).replace(',', '.'));
    return t === '' || !isFinite(v) ? t : String(+(v / 10).toFixed(decs(t) + 1));
  };
  const LEN_OUT = { cm: 'mm', 'cm/m²': 'mm/m²', 'cm/m': 'mm/m' }; // length results shown in mm
  const mmText = str =>
    String(str == null ? '' : str).replace(
      /(\d+(?:\.\d+)?)(\s*[–-]\s*)?(\d+(?:\.\d+)?)?\s?cm(\/m[²2])?(?![\w/²])/g,
      (all, a, dash, b, per, off, whole) => {
        const before = whole.slice(Math.max(0, off - 24), off);
        if (/vti|height|velocity time/i.test(before) || Number(a) >= 20 || (b && Number(b) >= 20)) return all;
        return `${x10(a)}${b ? dash + x10(b) : ''} mm${per ? '/m²' : ''}`;
      }
    );
  function create(o) {
    const OC = root.EchoOtherCalcs,
      fmt = o.fmt || mmText;
    const unitOf = i => (isLen(i) ? 'mm' : i.unit || '');
    const st = { id: null, typed: {}, res: null, sex: null };
    const $ = s => document.querySelector(s);
    const ctx = () => Object.assign({}, o.ctx ? o.ctx() : {}, o.askSex && st.sex ? { sex: st.sex } : {});
    const pre = from => (from && o.prefill ? o.prefill(from) : null);
    const srcOf = from => (o.src ? o.src(from) : 'from the report');

    function open() {
      let box = $('#slOc');
      if (!box) {
        box = document.createElement('div');
        box.id = 'slOc';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'Calculate other measurements');
        document.body.appendChild(box);
        box.addEventListener('click', click);
        box.addEventListener('keydown', e => {
          if (e.key === 'Escape') close();
          if (e.key === 'Enter' && e.target.id === 'ocAsk') {
            e.preventDefault();
            ask();
          } else if (e.key === 'Enter' && e.target.closest('.ocin')) {
            e.preventDefault();
            run();
          }
        });
        box.addEventListener('input', e => {
          if (e.target.id === 'ocFind') menu();
          const i = e.target.closest('[data-ock]');
          if (i) {
            st.typed[i.dataset.ock] = i.value;
            st.res = null;
            const sl = i.closest('.ocin').querySelector('.ocsrc');
            if (sl) {
              sl.textContent = i.value.trim() ? 'you typed' : 'needed';
              sl.classList.toggle('need', !i.value.trim());
            }
            const r = $('#ocRes');
            if (r) r.innerHTML = '';
          }
        });
        box.addEventListener('change', e => {
          if (e.target.id === 'ocPick') choose(e.target.value);
          const i = e.target.closest('[data-ock]');
          if (i && i.tagName === 'SELECT') st.typed[i.dataset.ock] = i.value;
        });
        if (o.onBuild) o.onBuild(box);
      }
      box.hidden = false;
      render();
      const f = $('#ocAsk');
      if (f) f.focus();
    }
    function close() {
      const b = $('#slOc');
      if (b) b.hidden = true;
      if (o.onClose) o.onClose();
    }
    function choose(id) {
      st.id = id || null;
      st.typed = {};
      st.res = null;
      render();
      const f = document.querySelector('#slOc .ocin input:not([readonly])');
      if (f) f.focus();
    }
    function menu() {
      const q = ($('#ocFind') || {}).value || '',
        list = OC.search(q),
        groups = [...new Set(list.map(c => c.g))];
      $('#ocPick').innerHTML =
        `<option value="">${list.length ? `Choose a calculation (${list.length})…` : 'No calculation matches'}</option>` +
        groups
          .map(
            g =>
              `<optgroup label="${esc(g)}">${list
                .filter(c => c.g === g)
                .map(c => `<option value="${c.id}"${c.id === st.id ? ' selected' : ''}>${esc(c.name)}</option>`)
                .join('')}</optgroup>`
          )
          .join('');
    }
    function render() {
      const c = st.id && OC.byId[st.id];
      let h = `<div class="occard"><div class="ochead"><h3>Calculate other measurements</h3><button type="button" class="linkbtn" data-ocx>Close</button></div>
      <label class="oclab" for="ocAsk">Type what to calculate</label>
      <div class="ocrow"><input id="ocAsk" placeholder="e.g. dimensionless index for the aortic valve, or: PISA radius 9 mm, give me the MR regurgitant volume" maxlength="${OC.MAX_CHARS}"><button type="button" class="vbtn" data-ocask>Ask</button></div>
      <p class="ocsmall">Read in your browser (nothing is sent): EchoGuide picks the calculation from your words and copies the numbers you typed; its own code does the arithmetic.</p>
      <label class="oclab" for="ocFind">or choose from the list</label>
      <div class="ocrow"><input id="ocFind" placeholder="Search, e.g. PISA" aria-label="Search calculations"><select id="ocPick" aria-label="Calculation"></select></div>
      ${
        o.askSex
          ? `<div class="ocsex"><span id="ocSexL">Sex</span><span class="ocseg" role="radiogroup" aria-labelledby="ocSexL">${[
              ['M', 'Male'],
              ['F', 'Female']
            ]
              .map(([k, l]) => `<button type="button" role="radio" data-ocsex="${k}" aria-checked="${st.sex === k}">${l}</button>`)
              .join('')}</span><small>Optional: some ASE grades depend on it</small></div>`
          : ''
      }
      <div id="ocMsg"></div>`;
      if (c) {
        h += `<div class="ocform"><h4>${esc(c.name)}</h4>`;
        if (c.link)
          h += `<p class="ocnote">${esc(c.run().note)}</p>${o.onLink ? `<button type="button" class="vbtn" data-ocdia>${esc(o.linkLabel || 'Open')}</button>` : ''}`;
        else {
          h +=
            c.inputs
              .map(i => {
                const typed = i.k in st.typed,
                  p0 = pre(i.from),
                  p = p0 != null && isLen(i) ? x10(p0) : p0,
                  val = typed ? st.typed[i.k] : p != null ? p : i.def != null ? i.def : '';
                const src = typed
                  ? st.typed[i.k] === ''
                    ? ''
                    : 'you typed'
                  : p != null
                    ? srcOf(i.from)
                    : i.def != null
                      ? 'default'
                      : i.opt
                        ? 'optional'
                        : 'needed';
                const ctl = i.choice
                  ? `<select data-ock="${i.k}">${i.choice.map(x => `<option${x === val ? ' selected' : ''}>${x}</option>`).join('')}</select>`
                  : `<input data-ock="${i.k}" inputmode="decimal" value="${esc(String(val))}">`;
                return `<label class="ocin"><span>${esc(i.label)}</span><span class="ocv">${ctl}<small>${esc(unitOf(i))}</small></span><em class="ocsrc ${src === 'needed' ? 'need' : ''}">${esc(src)}</em></label>`;
              })
              .join('') +
            `<div class="ocrow"><button type="button" class="vbtn primary" data-ocgo>Calculate</button></div><div id="ocRes">${st.res ? result() : ''}</div>`;
        }
        h += `</div>`;
      }
      h += `<p class="ocsmall">For informational purposes only. EchoGuide can make mistakes: verify each result. ${o.use ? 'Results with an ASE table show how that value alone grades; send them into the analysis for the overall grade.' : 'Results with an ASE table show how that value alone grades on it.'}</p>${o.footer || ''}</div>`;
      $('#slOc').innerHTML = h;
      menu();
    }
    // Atul (Nov 30): a result that has an ASE table shows how that value alone grades on it, with the table one click away
    function one(x) {
      if (!x.feed || !o.byId[x.feed] || typeof x.value !== 'number') return null;
      try {
        const k = ctx(),
          res = root.EchoEngine.compute(
            {
              sex: k.sex === 'M' || k.sex === 'F' ? k.sex : undefined,
              values: { [x.feed]: x.value },
              contrast: !!k.contrast,
              prosthetic: true // Atul (Dec 25): one prosthetic value alone is still looked up in its ASE 2024 table here
            },
            o.REF,
            o.INPUTS
          );
        const no = res.refused.find(y => y.id === x.feed);
        if (no) return { no };
        for (const g of res.groups)
          for (const it of g.items || [])
            if ((it.id === x.feed || it.id.endsWith(':' + x.feed)) && it.status === 'graded' && it.grades && it.grades.length)
              return { it, g };
      } catch (e) {}
      return null;
    }
    function result() {
      const r = st.res;
      if (!r.ok) return `<div class="msg err">${r.missing ? 'Needed: ' + esc(r.missing.join(', ')) + '.' : esc(r.error)}</div>`;
      const feeds = r.out.filter(x => x.feed && o.byId[x.feed]).length || r.feedAll;
      const tbl = {};
      const rows = r.out
        .map(x => {
          const q0 = one(x),
            q = q0 && !q0.no ? q0 : null;
          if (q && q.g.topic && !tbl[q.g.topic]) tbl[q.g.topic] = q.g.img || q.it.img || 0;
          const gb = q
            ? `<span class="badge2 b-${q.it.grades[0]}" title="This value alone, on the ASE table">${esc(q.it.message || o.LABEL[q.it.grades[0]] || q.it.grades[0])}</span>`
            : q0
              ? `<span class="badge2 b-warn" title="${esc(fmt(`Believable range ${q0.no.range} (EchoGuide’s own rule)`))}">Not graded: check the measurements</span>`
              : '';
          const nm = q && q.it.normal ? `<div class="ochow">${esc(fmt(q.it.normal))}</div>` : '';
          return `<div class="ocr"><div><b>${esc(x.label)}</b> <span class="ocnum">${esc(LEN_OUT[x.unit] ? x10(String(x.value)) : String(x.value))}${x.unit ? ` <small>${esc(LEN_OUT[x.unit] || x.unit)}</small>` : ''}</span>${gb}${o.use && x.feed && o.byId[x.feed] ? '<span class="ocg">graded in the analysis</span>' : ''}</div>${nm}<div class="ochow">${esc(x.how)}</div></div>`;
        })
        .join('');
      const tb = Object.entries(tbl)
        .map(([t, i]) => `<button type="button" class="ctabtn" data-ase="${esc(t)}" data-img="${i}">ASE table</button>`)
        .join(' ');
      const tail = !feeds
        ? '<p class="ocsmall">Not graded (no ASE table for this result).</p>'
        : !o.use
          ? ''
          : o.use.can()
            ? `<button type="button" class="vbtn" data-ocuse>Use in the analysis</button> <span class="ocsmall">${o.use.html}</span>`
            : `<p class="ocsmall">${o.use.none}</p>`;
      return `<div class="ocout">${rows}${Object.keys(tbl).length ? `<p class="ocsmall">Each badge grades that one value on the ASE table${o.use ? '; the overall grade comes from all the parameters together in Detailed analysis' : ''}. ${tb}</p>` : ''}
      ${r.note ? `<p class="ocnote">${esc(r.note)}</p>` : ''}${cmNote() ? `<p class="ocsmall">${esc(cmNote())}</p>` : ''}${tail}</div>`;
    }
    function vals(raw) {
      const c = OC.byId[st.id],
        v = {};
      for (const i of c.inputs) {
        const el = document.querySelector(`#slOc [data-ock="${i.k}"]`),
          t = el ? el.value.trim().replace(',', '.') : '';
        v[i.k] = !raw && isLen(i) ? d10(t) : t;
      }
      return v;
    }
    // a note under the result when a length typed in mm went into a formula written in cm
    function cmNote() {
      const c = OC.byId[st.id],
        v = vals(true),
        l = c.inputs.filter(i => isLen(i) && v[i.k] !== '' && isFinite(Number(v[i.k])));
      return l.length ? `Formulas use cm: ${l.map(i => `${v[i.k]} mm = ${d10(v[i.k])} cm`).join(', ')}.` : '';
    }
    function run() {
      if (!st.id) return;
      st.typed = Object.assign(st.typed, vals(true));
      st.res = OC.run(st.id, vals());
      $('#ocRes').innerHTML = result();
      if (o.onCalc) o.onCalc();
    }
    function ask(pick) {
      // Atul (Nov 26): read in the browser, no AI (calc/othercalcs.js interpret)
      const t = ($('#ocAsk').value || '').trim();
      if (!t) return;
      const v = OC.interpret(t),
        top = pick || (v.ranked[0] && v.ranked[0].id);
      if (!top) {
        $('#ocMsg').innerHTML =
          '<div class="msg err">That doesn’t match a calculation on the list. Try other words (e.g. “AVA”, “Qp/Qs”, “LV mass”), or choose from the list.</div>';
        return;
      }
      const gv = pick ? OC.interpret(t, pick) : v,
        got = gv.values,
        gu = gv.units || {};
      st.id = top;
      st.typed = {};
      st.res = null;
      const keys = new Set(OC.byId[top].inputs.map(i => i.k));
      for (const [k, x] of Object.entries(got))
        if (keys.has(k)) {
          const inp = OC.byId[top].inputs.find(i => i.k === k),
            u = String(gu[k] || '').toLowerCase();
          // a length goes in as mm: "2.1 cm" → 21; "21 mm" or no unit → as typed
          st.typed[k] = isLen(inp) && u === 'cm' ? x10(String(x)) : String(x);
        }
      const keep = $('#ocAsk').value;
      render();
      $('#ocAsk').value = keep;
      const n = Object.keys(st.typed).length,
        alts = v.ranked.filter(r => r.id !== top && r.score >= v.ranked[0].score - 1).slice(0, 3);
      $('#ocMsg').innerHTML =
        `<div class="msg">Chose <b>${esc(OC.byId[top].name)}</b>${n ? ` and copied ${n} number${n > 1 ? 's' : ''} you typed` : ''}. Check the inputs, then press Calculate.${alts.length ? `<br>Or did you mean: ${alts.map(r => `<button type="button" class="linkbtn" data-ocpick="${r.id}">${esc(OC.byId[r.id].name)}</button>`).join(' · ')}?` : ''}</div>`;
      const c = OC.byId[top];
      if (!c.link) {
        const p = OC.run(top, vals());
        if (p.ok) {
          st.res = p;
          $('#ocRes').innerHTML = result();
        }
      }
    }
    function use() {
      const r = st.res,
        c = OC.byId[st.id];
      if (!r || !r.ok || !o.use || !o.use.can()) return;
      const ch = {},
        how = {};
      for (const x of r.out)
        if (x.feed && o.byId[x.feed]) {
          ch[x.feed] = x.value;
          how[x.feed] = `${c.name}: ${x.how}`;
        }
      if (r.feedAll)
        for (const [k, x] of Object.entries(r.feedAll)) {
          ch[k] = x;
          how[k] = c.name;
        }
      close();
      o.use.onUse(ch, how);
    }
    function click(e) {
      if (e.target.id === 'slOc' || e.target.closest('[data-ocx]')) {
        close();
        return;
      }
      {
        const ab = e.target.closest('[data-ase]');
        if (ab) {
          if (o.ase) o.ase(ab.dataset.ase, Number(ab.dataset.img) || 0);
          return;
        }
      }
      if (e.target.closest('[data-ocask]')) {
        ask();
        return;
      }
      const pk = e.target.closest('[data-ocpick]');
      if (pk) {
        ask(pk.dataset.ocpick);
        return;
      }
      const sx = e.target.closest('[data-ocsex]');
      if (sx) {
        st.sex = st.sex === sx.dataset.ocsex ? null : sx.dataset.ocsex;
        document.querySelectorAll('#slOc [data-ocsex]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.ocsex === st.sex)));
        if (st.res) $('#ocRes').innerHTML = result();
        return;
      }
      if (e.target.closest('[data-ocgo]')) {
        run();
        return;
      }
      if (e.target.closest('[data-ocuse]')) {
        use();
        return;
      }
      if (e.target.closest('[data-ocdia]')) {
        close();
        if (o.onLink) o.onLink();
        return;
      }
    }
    return { open, close, render };
  }
  root.EchoOCPop = { create };
})(window);
