// "Copy for Echo Stoplight" bookmarklet (Atul, Nov 24). Runs on the reporting app's report page when clicked.
// 1) Measurements: only inputs whose id is txtVal_<n>_<code>, first value per code (visible and non-empty),
//    copied as "Label - code (unit)" / value lines.
// 2) Report text: only the free-text boxes (textareas whose id starts txtReportPhrase_), visible and non-empty,
//    each under its section title in square brackets, e.g. "[LEFT VENTRICLE]". A box whose title looks like
//    patient details (name, date of birth, MRN, address, phone) is skipped.
// The two parts are separated by a line "=== Report text (Echo Stoplight) ===". Nothing else on the page is read,
// and nothing is sent anywhere: the text goes to the clipboard only.
(() => {
  const docs = [], walk = w => { try { docs.push(w.document); for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); } catch (e) {} };
  walk(window);
  const seen = new Set(), out = [];
  for (const d of docs) for (const el of d.querySelectorAll('input[id^="txtVal_"],select[id^="txtVal_"],textarea[id^="txtVal_"]')) {
    const m = /^txtVal_\d+_(\d{1,5})$/.exec(el.id); if (!m) continue;
    const code = m[1], v = String(el.value || '').trim();
    if (!v || seen.has(code) || el.offsetParent === null) continue;
    seen.add(code);
    let label = '', unit = '';
    for (let c = el.parentElement, k = 0; c && k < 6 && !label; c = c.parentElement, k++) {
      const lines = (c.innerText || '').split('\n').map(s => s.trim());
      const i = lines.findIndex(s => new RegExp('\\s-\\s' + code + '(\\s*\\(|\\s*$)').test(s));
      if (i < 0) continue;
      const lm = new RegExp('^(.*\\S)\\s+-\\s+' + code + '\\s*(?:\\(([^)]*)\\))?\\s*$').exec(lines[i]);
      if (!lm) continue;
      label = lm[1]; unit = lm[2] !== undefined ? lm[2] : ((/^\(([^)]*)\)$/.exec(lines[i + 1] || '') || [])[1] || '');
    }
    out.push(`${label || 'Measurement'} - ${code} (${unit})\n${v}`);
  }
  // section title of a text box: its <label for>, aria-label, or the nearest short text before it in the page
  const PERSONAL = /patient|name|birth|dob|mrn|record|address|phone|health ?card|ohip|accession|physician|doctor|referr/i;
  const titleOf = (el, d) => {
    const lab = el.id && d.querySelector('label[for="' + el.id + '"]');
    if (lab && lab.innerText.trim()) return lab.innerText.trim();
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label').trim();
    for (let node = el, k = 0; node && k < 5; node = node.parentElement, k++) {
      for (let s = node.previousElementSibling; s; s = s.previousElementSibling) {
        if (s.querySelector && s.querySelector('textarea,input[type="text"]')) break;
        const t = (s.innerText || '').trim();
        if (t && t.length <= 80 && t.indexOf('\n') < 0) return t;
        if (t) break;
      }
    }
    return '';
  };
  const text = [], tseen = new Set();
  let n = 0;
  for (const d of docs) for (const el of d.querySelectorAll('textarea[id^="txtReportPhrase_"]')) {
    const v = String(el.value || '').trim();
    if (!v || tseen.has(el.id) || el.offsetParent === null) continue;
    tseen.add(el.id); n++;
    const t = titleOf(el, d).replace(/[:\s]+$/, '');
    if (PERSONAL.test(t)) continue;
    text.push(`[${t || 'Section ' + n}]\n${v}`);
  }
  const all = out.join('\n') + (text.length ? `\n=== Report text (Echo Stoplight) ===\n${text.join('\n')}` : '');
  const ta = document.createElement('textarea'); ta.value = all; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove();
  const done = () => { const b = document.createElement('div');
    b.textContent = out.length || text.length ? `Copied ${out.length} measurements and ${text.length} text boxes for Echo Stoplight.` : 'No measurements or report text found on this page.';
    b.style.cssText = 'position:fixed;z-index:2147483647;top:16px;right:16px;background:#16294a;color:#fff;padding:12px 16px;border-radius:8px;font:14px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.3)';
    document.body.appendChild(b); setTimeout(() => b.remove(), 3500); };
  if (ok || !all) done(); else if (navigator.clipboard) navigator.clipboard.writeText(all).then(done, () => alert('Copy failed: your browser blocked it.'));
})();
