/* Echo Stoplight: answer the one step the ESC/EACTS 2025 AS flowchart stops on when the report has no LVEF (Atul, Dec 16, 2026:
   "should we have button to insert missing measurement"; "often its visual normal ef"; he chose "LVEF ≥50% or <50% in the row"
   on the card). The low-flow, low-gradient side of the flowchart asks only whether the LVEF is ≥50% or <50%, so the row asks
   that question and nothing more: no LVEF number is added to the measurements.

   - "Use the report text" is offered only when every resting LV systolic function statement in the text gives the same side of
     50%: normal or hyperdynamic → ≥50%; moderately or severely reduced → <50%; an LVEF number written in the text → by its value.
     "Mildly reduced", "reduced" without a grade and "low normal" are not offered (their range crosses 50% or isn't printed).
     Taking the text's "normal" as ≥50% is EchoGuide's own convention, said in the row.
   - Or the reader chooses ≥50% / <50%, or types an LVEF, which is turned into the side of 50% at once and kept only as that.
   - The answer (S.efCat = { cat: 'ge50' | 'lt50', how: 'text' | 'chose' | 'typed', q }) goes to the calculator as state.efCat,
     which only the flowchart's last step reads (efStep() in calc/valves.js). LV systolic function, the Simplified analysis, the
     Stoplight colours and the summary statements never see it. Nothing is saved or sent; a new report, Reset and the sample
     clear it, and a text answer is dropped when the text no longer gives it.
   Loaded by src/build.py on /stoplight/ (so the download has it) and the reading test page; src/stoplight.js calls window.EchoSLEfStep when it is there. */
(function () {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ME = 'EchoGuide’s own convention: the text’s “normal” LV systolic function is taken as an LVEF of 50% or more.';

  // the side of 50% the report text gives, or null (statements: the built-in reader's, and the ones matched by the reader)
  function textCat(statements) {
    const sides = [];
    let q = '';
    for (const st of statements || []) {
      if (st.d !== 'lv_fn' || st.stress) continue;
      let c = null;
      if (st.n && st.n.length) c = st.n.every(x => x >= 50) ? 'ge50' : st.n.every(x => x < 50) && !st.gt ? 'lt50' : 'mixed';
      else if (st.v === 'normal' || st.v === 'hyperdynamic') c = 'ge50';
      else if (st.v === 'moderate' || st.v === 'severe') c = 'lt50';
      else c = 'mixed';
      sides.push(c);
      if (!q) q = st.q || '';
    }
    if (!sides.length || sides.some(c => c !== sides[0]) || sides[0] === 'mixed') return null;
    return { cat: sides[0], q };
  }
  // what goes to the calculator: a text answer only while the text still gives it
  function state(a, statements) {
    if (!a) return null;
    if (a.how === 'text') {
      const t = textCat(statements);
      if (!t || t.cat !== a.cat) return null;
    }
    return { cat: a.cat, from: a.how === 'chose' ? '' : from(a) };
  }
  function from(a) {
    if (a.how === 'text') return `from the report text “${a.q}”`;
    if (a.how === 'typed') return `from the LVEF you typed (${a.n}%), kept only as ${a.cat === 'ge50' ? '≥' : '<'}50%`;
    return 'chosen by you';
  }
  const side = c => (c === 'ge50' ? '≥50%' : '<50%');

  // the box under a row that stopped on the LVEF; on the ESC row it only points to the Overall row when that one asks too
  function ask(it, items, S, statements) {
    if (!it.askEf) return '';
    if (it.id === 'as:esc' && items.some(x => x.id === 'as:verdict' && x.askEf))
      return `<div class="efask efask-s"><small>Needs the LVEF: answer it once in the Overall row above.</small></div>`;
    const t = textCat(statements);
    return `<div class="efask" role="group" aria-label="LVEF for the flowchart's next step">
      <b>The next step needs the LVEF: is it 50% or more?</b>
      <div class="efq">The report has no LVEF measurement. The flowchart only asks whether it is ≥50% or &lt;50%.</div>
      ${t ? `<div class="efopts"><button type="button" class="vbtn eftxt" data-efcat="text">Use the report text: “${esc(t.q)}” → ${side(t.cat)}</button></div>` : ''}
      <div class="efopts"><span class="efor">${t ? 'or choose:' : 'Choose:'}</span><button type="button" class="vbtn" data-efcat="ge50">LVEF ≥50%</button><button type="button" class="vbtn" data-efcat="lt50">LVEF &lt;50%</button><span class="efor">or type it:</span><input class="efnum${S.efBad ? ' ebad' : ''}" inputmode="decimal" aria-label="LVEF in percent" placeholder="55"><small>%</small><button type="button" class="linkbtn" data-efnum>Use</button></div>
      <small class="efsm">Used for this step only, and only as ≥50% or &lt;50%. It is not a measurement: LV systolic function is not graded from it, and it is not added to the summary statements. Your reporting app is not changed.${t ? ' ' + ME : ''}</small>
    </div>`;
  }
  // the tag on a row whose result used the reader's answer
  function tag(it, items, S) {
    if (!it.efYou || !S.efCat) return '';
    const undo = it.id === 'as:verdict' || !items.some(x => x.id === 'as:verdict' && x.efYou);
    const a = S.efCat;
    if (!undo) return `<div class="eftag">✎ Supplied by you · LVEF ${side(a.cat)} (see the Overall row)</div>`;
    return `<div class="eftag">✎ Supplied by you · LVEF ${side(a.cat)}, ${esc(from(a))} (no LVEF in the measurements)${a.how === 'text' ? '. ' + ME : ''} <button type="button" class="linkbtn" data-efundo>Undo</button></div>`;
  }
  // a click in the box: returns the new answer, null to clear it, or undefined when the click isn't ours
  function click(e, statements) {
    if (e.target.closest('[data-efundo]')) return null;
    const b = e.target.closest('[data-efcat]');
    if (b) {
      const c = b.dataset.efcat;
      if (c === 'text') {
        const t = textCat(statements);
        return t ? { cat: t.cat, how: 'text', q: t.q } : undefined;
      }
      return { cat: c, how: 'chose' };
    }
    if (e.target.closest('[data-efnum]')) {
      const box = e.target.closest('.efask').querySelector('.efnum');
      const raw = (box.value || '').trim().replace(',', '.');
      const n = /^\d{1,2}(\.\d)?$/.test(raw) ? Number(raw) : NaN;
      if (!(n >= 5 && n <= 95)) return 'bad';
      return { cat: n >= 50 ? 'ge50' : 'lt50', how: 'typed', n: Math.round(n) };
    }
    return undefined;
  }
  const api = { textCat, state, ask, tag, click };
  window.EchoSLEfStep = api;
})();
