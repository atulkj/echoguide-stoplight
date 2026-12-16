// "Copy for Echo Stoplight (IntelliSpace)" bookmark (Atul, Nov 26, 2026), for Philips IntelliSpace Cardiovascular
// (…/ISCV/workspace/Index.aspx), which also runs in Chrome under Citrix.
// It reads only:
//   - six side-panel boxes, by their fixed data-test-id: height, weight, BSA, heart rate, systolic and diastolic BP
//     (never the patient name, MRN, date of birth or any other box), and
//   - the report's own text in the report viewer frame shown on screen, from "INTERPRETATION SUMMARY" (or the first
//     section heading) to the end, leaving out anything above it ("Performed By", the header, and any measurement table
//     printed above the summary) and any signature lines.
// Nothing is sent anywhere: the text goes to the clipboard only, for one paste into Echo Stoplight.
(() => {
  const docs = [];
  const walk = d => { if (!d || docs.includes(d)) return; docs.push(d);
    for (const f of d.querySelectorAll('iframe,frame')) { try { walk(f.contentDocument); } catch (e) {} } };
  walk(document);
  // Dec 16, 2026 (Atul: "its cutting off and not bringing in measurements sometimes"; his paste held the side-panel values
  // and two "margin-bottom: 0.9em;" lines). Two causes:
  // 1. A page that is not laid out on screen (a frame under display:none, in a closed panel, or with its body hidden while
  //    it loads) has no innerText of its own: the browser returns the raw text, with the style sheet on its own lines and
  //    the measurement table run together. The bookmark read every frame in page order, so such a frame could be taken
  //    even with the report open, and it may hold an older or another report. A page that is not laid out is never read
  //    for the report now (shown(): its body has a box on screen; a display:contents body has none but is laid out).
  // 2. Not fixed here, by Atul's choice (Dec 16: "keep old boundary no reading above summary"): the measurement tables of
  //    a resting echo sit above "INTERPRETATION SUMMARY" (his six reports of Nov 26; the stress layout has them after the
  //    text), and nothing above that heading is read, so those reports come in without their measurements. A version
  //    that kept measurement lines from above the heading was built and taken out the same day (commit 8e60e5c). The note
  //    says how many measurement lines the copy holds, and Echo Stoplight says what to do when there are few.
  const shown = d => { const b = d.body; if (!b) return false; if (b.getClientRects().length) return true;
    try { return d.documentElement.getClientRects().length > 0 && d.defaultView.getComputedStyle(b).display === 'contents'; } catch (e) { return false; } };
  const live = docs.filter(shown), rest = docs.filter(d => !live.includes(d));
  // the side-panel boxes: a page shown on screen first
  const box = id => { for (const d of live.concat(rest)) { const el = d.querySelector('[data-test-id="' + id + '"]'); if (el && String(el.value || '').trim()) return String(el.value).trim(); } return ''; };
  const ht = box('InformationTabPatientHeightNumberField'), wt = box('InformationTabPatientWeightNumberField'), bsa = box('InformationTabBSANumberField');
  const hr = box('heartRateBPM'), sys = box('systolicPressure'), dia = box('diastolicPressure');
  const top = [];
  if (ht) top.push('Height: ' + ht + ' cm');
  if (wt) top.push('Weight: ' + wt + ' kg');
  if (bsa) top.push('BSA: ' + bsa + ' m2');
  if (hr) top.push('HR: ' + hr + ' bpm');
  if (sys && dia) top.push('Blood pressure: ' + sys + '/' + dia + ' mmHg');
  // a measurement line, counted for the note only (nothing is kept or left out by it): "label: number unit" with the unit
  // from a fixed list of echo units, or a ratio written with a decimal and no unit ("DVI: 0.41"). The normal range
  // printed in the label, "(F 3.8-5.2: M 4.2-5.8)", is passed over.
  const UNITS = ' cm mm m cm2 mm2 m2 cm3 cm/s cm/sec m/s m/sec m/s2 mmhg mmhg/s mmhg/sec \x25 ml cc l ml/m2 ml/m2.7 ml/beat ml/min l/min l/min/m2 g grams g/m2 grams/m2 g/m2.7 cm/m2 mm/m2 s sec ms msec bpm kg (mm:ss) ';
  const meas = l => {
    const m = l.replace(/\s*\(\s*[FM]\b[^)]*\)/gi, '').match(/^\s*([^:\n]{1,60}?)\s*:\s*(\d{2,3}\/\d{2,3}|\d{1,2}:\d{2}|-?\d{1,4}(?:[.,]\d+)?)\s*(\S.*)?$/);
    if (!m || !/[a-z]/i.test(m[1]) || /\.\s/.test(m[1]) || /\b(?:age|date|born|birth|dob|mrn|id|no|number|accession|account|order|visit|encounter|phone|tel|fax|ext|room|bed|page|version)\b/i.test(m[1])) return false;
    const u = (m[3] || '').replace(/[\s*.]+$/, '').replace(/\u00c2/g, '').replace(/\u00b2/g, '2').toLowerCase();
    return u ? UNITS.includes(' ' + u + ' ') : /^-?\d{1,2}[.,]\d+$/.test(m[2]) && /\/|\b(?:DVI|RWT|ratio|index)\b/i.test(m[1]);
  };
  const MARK = /LEFT VENTRICLE|INTERPRETATION SUMMARY|LVIDd|EF\(MOD/i;
  // the report: the frame whose text has the report's sections or measurement table
  let rep = '';
  for (const d of live) {
    const t = String(d.body.innerText || '');
    if (!MARK.test(t)) continue;
    if (d === document && docs.length > 1) continue;
    // Nov 29: the report text starts at "INTERPRETATION SUMMARY" or, when a report has no summary yet, at its first
    // clinical section heading from a fixed list (PROCEDURE:, LEFT VENTRICLE:, …). Any other heading is not a start, and
    // with none of them nothing is read: it never falls back to the top of the page, where the patient details are.
    // a heading on its own line only, not the words anywhere on the page (ChatGPT security review S7, Dec 10, 2026)
    let s = t.search(/^[ \t]*INTERPRETATION SUMMARY[ \t]*:?[ \t]*$/im);
    const sec = t.search(/^[ \t]*(?:PROCEDURE|STRESS RESULTS|LEFT VENTRICLE|RIGHT VENTRICLE|ATRIA|LEFT ATRIUM|RIGHT ATRIUM|AORTIC VALVE|MITRAL VALVE|TRICUSPID VALVE|PULMONIC VALVE|PULMONARY VALVE|ARTERIES|AORTA|VENOUS|EFFUSION|PERICARDIUM|FINDINGS|CONCLUSIONS?|IMPRESSION)[ \t]*:[ \t]*$/m);
    if (sec >= 0 && (s < 0 || sec < s)) s = sec;
    if (s < 0) continue;
    rep = t.slice(s);
    const e = rep.search(/^.*\b(electronically signed|signed by|signature|dictated by|transcribed by|reviewed by|reading physician|interpreting physician)\b.*$/im);
    if (e > 0) rep = rep.slice(0, e);
    // 1.2.0: lines that carry a patient-header label are dropped wherever they appear (a repeated page footer, for example)
    rep = rep.split('\n').filter(l => !/^\s*(?:patient(?:'s)?(?: name| id)?|name|mrn|medical record(?: number| no\.?)?|dob|date of birth|birth ?date|health card(?: number| no\.?)?|hcn|ohip|accession(?: number| no\.?)?|referring(?: physician| md| doctor)?|copy to|cc)\s*[:\u0023]/i.test(l)).join('\n');
    rep = rep.replace(/\t+/g, '\n').replace(/^[ ]*\d{1,2}-[A-Za-z]{3}-\d{4}, \d{1,2}:\d{2} [AP]M[ ]*$/gm, '').replace(/[ ]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (rep) break;
  }
  // how many measurement lines the copy holds, said in the note: none is worth knowing before the paste
  const n = rep.split('\n').filter(meas).length;
  // a report on a page that is not laid out was not read: say so
  const hid = !rep && rest.some(d => d.body && !(d === document && docs.length > 1) && MARK.test(String(d.body.textContent || '')));
  const all = top.join('\n') + (top.length && rep ? '\n\n' : '') + rep;
  const say = (msg, ok) => { const b = document.createElement('div'); b.textContent = msg;
    b.style.cssText = 'position:fixed;z-index:2147483647;top:16px;right:16px;max-width:420px;background:' + (ok ? '#16294a' : '#7a1f1f') + ';color:#fff;padding:12px 16px;border-radius:8px;font:14px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.3)';
    document.body.appendChild(b); setTimeout(() => b.remove(), ok ? 5000 : 10000); };
  if (!rep && !top.length) { say(hid ? 'Nothing copied: the report is not showing on screen. Open the report, then click this bookmark again.' : 'Nothing copied: the report text and the side-panel values were not found on this page. Select just the report text (not the patient header) and copy it instead.', false); return; }
  const ta = document.createElement('textarea'); ta.value = all; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove();
  const msg = (rep ? 'Copied the report text' + (n ? ' with ' + n + ' measurement line' + (n > 1 ? 's' : '') : ', but NO measurements were found in it') : hid ? 'Report NOT copied: it is not showing on screen (open the report, then click this bookmark again). Copied' : 'Report text NOT found: no INTERPRETATION SUMMARY or section heading (select and copy just the report text yourself). Copied') + (rep ? ' and ' : ' only ') + top.length + ' of 5 side-panel values for Echo Stoplight.';
  if (ok) say(msg, !!rep && n > 0); else if (navigator.clipboard) navigator.clipboard.writeText(all).then(() => say(msg, !!rep && n > 0), () => say('Copy failed: the browser blocked it.', false));
})();
