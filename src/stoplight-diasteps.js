/* Echo Stoplight: the diastolic chart laid out step by step (Atul, Dec 15, 2026: the Step 1–2 line was "too confusing";
   he chose layout B on the card). In Detailed analysis the rows "Step 1–2", "Left atrial pressure" and the three variables
   become one block read top to bottom: Step 1, Step 2, Steps 1–2, the grading chart, the result. Each measurement shows
   its value, the chart's cut-off and what it counted as.

   Display only. Nothing is graded or compared here: every value, cut-off, yes/no and sentence is taken from the trace the
   calculator hands over (dd_grade.trace, calc/engine.js). Loaded by src/build.py on the reading test page only;
   src/stoplight.js calls window.EchoSLDiaSteps when it is there. */
(function () {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const badge = (cls, text) => `<span class="badge2 b-${cls}">${esc(text)}</span>`;
  const head = (k, q, b) => `<div class="dsh"><span class="dsk">${esc(k)}</span><span class="dsq">${esc(q)}</span>${b || ''}</div>`;
  const SKIP = /^dd_(screen|lap|v[123])$/;

  // the rows this block stands in for
  function replaces(id) {
    return SKIP.test(id);
  }
  // usable only for a chart that was run (an exclusion, or no diastolic measurements, keeps the ordinary rows)
  function ready(items) {
    const g = items.find(i => i.id === 'dd_grade');
    return !!(
      g &&
      g.trace &&
      g.trace.step1 &&
      g.trace.step1.items &&
      g.trace.step2 &&
      g.trace.step2.items &&
      items.some(i => i.id === 'dd_screen')
    );
  }
  function html(items) {
    const grade = items.find(i => i.id === 'dd_grade'),
      screen = items.find(i => i.id === 'dd_screen'),
      lap = items.find(i => i.id === 'dd_lap'),
      t = grade.trace;
    let h = '<div class="dsteps">';

    // Step 1
    const s1 = t.step1;
    h += head(
      'Step 1',
      'Is e′ reduced?',
      s1.reduced === null ? badge('na', 'Not measured') : badge(s1.reduced ? 'mild' : 'normal', s1.reduced ? 'Yes' : 'No')
    );
    if (s1.items.length)
      h += `<table>${s1.items.map(x => `<tr><td>${esc(x.name)}</td><td class="v">${esc(x.shown)} ${esc(x.unit)}</td><td>${x.met ? `<b>reduced</b> (${esc(x.cut)})` : `not reduced (reduced at ${esc(x.cut)})`}</td></tr>`).join('')}</table>`;

    // Step 2
    const s2 = t.step2.items,
      meas = s2.filter(x => x.state !== 'na'),
      ab = meas.filter(x => x.state === 'abnormal').length;
    h += head(
      'Step 2',
      'Are other markers abnormal?',
      !meas.length ? badge('na', 'None measured') : badge(ab ? 'mild' : 'normal', `${ab || 'None'} of ${meas.length} measured`)
    );
    h += `<table>${s2
      .slice()
      .sort((a, b) => (a.state === 'na') - (b.state === 'na'))
      .map(x =>
        x.state === 'na'
          ? `<tr class="na"><td>${esc(x.name)}</td><td class="v">–</td><td>not measured (abnormal at ${esc(x.cut)})</td></tr>`
          : `<tr><td>${esc(x.name)}</td><td class="v">${esc(x.shown)}${x.unit ? (x.unit === '%' ? '' : ' ') + esc(x.unit) : ''}</td><td>${x.state === 'abnormal' ? `<b>abnormal</b> (${esc(x.cut)})` : `normal (abnormal at ${esc(x.cut)})`}</td></tr>`
      )
      .join('')}</table>`;

    // Steps 1–2: the screen, in the calculator's words
    const sb =
      t.screen === 'positive'
        ? badge('step', screen.message)
        : t.screen === 'not_present'
          ? badge('normal', 'Not present')
          : badge('na', 'Not assessed');
    h += head('Steps 1–2', 'Diastolic dysfunction present?', sb);
    h += `<div class="dss">${esc(t.rule)}</div>`;

    const result = () => {
      const gb = grade.status === 'warn' ? badge('na', grade.warnText) : badge(grade.grades[0], grade.shown);
      return `<div class="dsh${t.vars ? '' : ' dsr'}"><span class="dsk">Result</span>${lap ? `<span class="dsq">Left atrial pressure</span>${badge(lap.grades[0], lap.message)}` : ''}<span class="dsq">Diastolic function</span>${gb}</div>`;
    };

    if (!t.vars) {
      // the grading chart isn't reached: the calculator's own sentence says why
      h += result() + `<div class="dss">${esc(grade.how)}</div>`;
    } else {
      const n = t.vars.filter(v => v.met === true).length;
      h +=
        `<div class="dsh dsr"><span class="dsk">Grading</span><span class="dsq">Which of the chart’s three variables are abnormal?</span>${badge('step', `${n || 'None'} of 3`)}</div>` +
        `<table>${t.vars
          .map(
            (v, i) =>
              `<tr${v.met === null ? ' class="na"' : ''}><td>${esc(v.name)}</td><td class="v">${v.met === null ? '–' : v.met ? '<b>Yes</b>' : 'No'}</td><td>${
                v.met === null
                  ? `not measured (${esc(v.cut)})`
                  : i === 0
                    ? 'as in Step 1'
                    : `${esc(v.why)} (increased at ${esc(v.cut.replace(/^TR velocity /, ''))})`
              }</td></tr>`
          )
          .join('')}</table>`;
      if (t.path && t.path.length)
        h += `<div class="dss">Then, on the chart:</div><ol class="dsp">${t.path.map(p => `<li>${esc(p)}</li>`).join('')}</ol>`;
      h += result();
      // a grade the chart can't give: the calculator's sentence says why
      if (t.undetermined) h += `<div class="dss">${esc(grade.how.replace(/^Step 1–2 screen positive → grading chart: /, ''))}</div>`;
    }
    return h + '</div>';
  }

  window.EchoSLDiaSteps = { ready, replaces, html, lead: 'How the ASE chart was followed for this study:' };
})();
