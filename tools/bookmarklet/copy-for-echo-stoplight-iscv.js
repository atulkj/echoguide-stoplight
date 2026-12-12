// "Copy for Echo Stoplight (IntelliSpace)" bookmark (Atul, Nov 26, 2026), for Philips IntelliSpace Cardiovascular
// (…/ISCV/workspace/Index.aspx), which also runs in Chrome under Citrix.
// It reads only:
//   - six side-panel boxes, by their fixed data-test-id: height, weight, BSA, heart rate, systolic and diastolic BP
//     (never the patient name, MRN, date of birth or any other box), and
//   - the report's own text in the report viewer frame, from "INTERPRETATION SUMMARY" (or the first section heading) to
//     the end, leaving out anything above it ("Performed By", the header) and any signature lines.
// Nothing is sent anywhere: the text goes to the clipboard only, for one paste into Echo Stoplight.
(() => {
  const docs = [];
  const walk = d => { if (!d || docs.includes(d)) return; docs.push(d);
    for (const f of d.querySelectorAll('iframe,frame')) { try { walk(f.contentDocument); } catch (e) {} } };
  walk(document);
  const box = id => { for (const d of docs) { const el = d.querySelector('[data-test-id="' + id + '"]'); if (el && String(el.value || '').trim()) return String(el.value).trim(); } return ''; };
  const ht = box('InformationTabPatientHeightNumberField'), wt = box('InformationTabPatientWeightNumberField'), bsa = box('InformationTabBSANumberField');
  const hr = box('heartRateBPM'), sys = box('systolicPressure'), dia = box('diastolicPressure');
  const top = [];
  if (ht) top.push('Height: ' + ht + ' cm');
  if (wt) top.push('Weight: ' + wt + ' kg');
  if (bsa) top.push('BSA: ' + bsa + ' m2');
  if (hr) top.push('HR: ' + hr + ' bpm');
  if (sys && dia) top.push('Blood pressure: ' + sys + '/' + dia + ' mmHg');
  // the report: the frame whose text has the report's sections or measurement table
  let rep = '';
  for (const d of docs) {
    const t = d.body ? String(d.body.innerText || '') : '';
    if (!/LEFT VENTRICLE|INTERPRETATION SUMMARY|LVIDd|EF\(MOD/i.test(t)) continue;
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
  const all = top.join('\n') + (top.length && rep ? '\n\n' : '') + rep;
  const say = (msg, ok) => { const b = document.createElement('div'); b.textContent = msg;
    b.style.cssText = 'position:fixed;z-index:2147483647;top:16px;right:16px;max-width:420px;background:' + (ok ? '#16294a' : '#7a1f1f') + ';color:#fff;padding:12px 16px;border-radius:8px;font:14px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.3)';
    document.body.appendChild(b); setTimeout(() => b.remove(), 5000); };
  if (!rep && !top.length) { say('Nothing copied: the report text and the side-panel values were not found on this page. Select just the report text (not the patient header) and copy it instead.', false); return; }
  const ta = document.createElement('textarea'); ta.value = all; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove();
  const msg = (rep ? 'Copied the report text' : 'Report text NOT found: no INTERPRETATION SUMMARY or section heading (select and copy just the report text yourself)') + ' and ' + top.length + ' of 5 side-panel values for Echo Stoplight.';
  if (ok) say(msg, !!rep); else if (navigator.clipboard) navigator.clipboard.writeText(all).then(() => say(msg, !!rep), () => say('Copy failed: the browser blocked it.', false));
})();
