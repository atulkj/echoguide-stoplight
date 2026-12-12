/* Echo calculator (Atul, Dec 3, 2026): the calculator button opens Echo Stoplight's "Calculate other measurements" pop-up
   (src/ocpop.js). Grading a whole set of measurements lives in Echo Stoplight only ("the same functionality in one spot").
   Nothing here is prefilled or sent; the terms must be agreed before the pop-up can be used (Nov 26 rule). */
EchoTerms.setup({ leave: 'Not now' });
window.EchoCalcPop = (function () {
  const INPUTS = window.EchoData.inputs,
    REF = window.EchoData.ref;
  const LABEL = { normal: 'Normal', mild: 'Mildly abnormal', moderate: 'Moderately abnormal', severe: 'Severely abnormal' };
  let back = null;
  const pop = EchoOCPop.create({
    REF,
    INPUTS,
    byId: Object.fromEntries(INPUTS.map(i => [i.id, i])),
    LABEL,
    askSex: true,
    ase: (topic, img) => open(topic, img, true),
    linkLabel: 'Open the ASE diastolic function chart',
    onLink: () => open('lv-diastology', 0, true),
    footer:
      '<div class="ocfull"><p class="ocsmall">To grade a full set of measurements against the ASE tables and flowcharts, or check a report, use Echo Stoplight.</p><a class="vbtn" href="https://github.com/atulkj/echoguide-stoplight/releases/latest" target="_blank" rel="noopener">Download Echo Stoplight</a></div>',
    onCalc: () => {
      if (window.EchoCount) EchoCount.hit('main', 'calc');
    }, // counts the click only, never the numbers
    onClose: () => {
      document.body.style.overflow = '';
      if (back && back.focus) back.focus();
    }
  });
  let wait = false;
  const show = () => {
    if (!EchoTerms.agreed()) {
      if (!wait) {
        wait = true;
        EchoTerms.onAgree(() => {
          wait = false;
          show();
        });
      }
      EchoTerms.open();
      return;
    } // terms first; "Not now" just closes them
    back = document.activeElement;
    document.body.style.overflow = 'hidden';
    pop.open();
  };
  document.getElementById('calcToggle').addEventListener('click', show);
  document.getElementById('ocBar').addEventListener('click', show);
  if (new URLSearchParams(location.search).has('calc')) show(); // old ?calc links open the calculator
  return { open: show, close: pop.close };
})();
// EchoGuide's own visit counter (Atul, Dec 1, 2026; src/count.js, netlify/functions/hit.mjs): totals only, no visitor id.
// The standalone local pages are built without the counter (tools/release/standalone.py), so it is used only where it is loaded.
if (window.EchoCount) EchoCount.hit('main', 'view');
if (window.EchoCount && location.hash.length > 1 && !document.getElementById('viewer').hidden)
  EchoCount.hit('main', 'figure', { topic: location.hash.slice(1) }); // a deep link opened a figure before the counter loaded
