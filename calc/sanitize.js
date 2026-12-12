/* EchoGuide calculator: checks values against the measurement catalog, converts them to canonical units and flags
   implausible ones. Used by both pages (export reader and typed measurements). */
(function (root) {
  'use strict';
  const normUnit = u =>
    String(u || '')
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/²/g, '2')
      .replace(/^mm\/?hg$/, 'mmhg')
      .replace(/^msec$/, 'ms');
  const fmt = x => String(Math.round(x * 1000) / 1000);

  // Validate the model's output against the catalog; convert to canonical units; flag implausible values.
  function sanitize(obj, INPUTS) {
    const BY_ID = Object.fromEntries(INPUTS.map(i => [i.id, i]));
    const out = { sex: obj && (obj.sex === 'M' || obj.sex === 'F') ? obj.sex : null, values: [], unmatched: [], focus: [] };
    const seen = new Set();
    for (const v of obj && Array.isArray(obj.values) ? obj.values : []) {
      const inp = v && BY_ID[v.id];
      const raw = Number(v && v.value);
      if (!inp || !isFinite(raw) || seen.has(inp.id)) continue;
      if (inp.options) {
        // finding: must be one of the listed codes
        if (inp.options.some(o => o[0] === raw)) {
          seen.add(inp.id);
          out.values.push({ id: inp.id, value: raw, note: v.note || (v.approx ? 'Approximated from the wording; please check' : '') });
        } else out.unmatched.push(`${inp.label}: unrecognised finding`);
        continue;
      }
      const u = normUnit(v.unit);
      let factor = u === '' ? 1 : inp.units[u];
      if (factor === undefined) {
        out.unmatched.push(`${inp.label} ${fmt(raw)} ${String(v.unit).slice(0, 12)} (unit not understood)`);
        continue;
      }
      let value = raw * factor,
        note = v.note || (v.approx ? 'Approximated from the wording; please check' : '');
      const ok = x => !inp.plaus || (Math.abs(x) >= inp.plaus[0] && Math.abs(x) <= inp.plaus[1]);
      if (!ok(value)) {
        // likely a unit slip (mm vs cm, cm/s vs m/s): use the one alternative unit that makes it plausible
        const alts = Object.entries(inp.units).filter(([k, f]) => f !== factor && ok(raw * f));
        if (alts.length === 1 && (u === '' || inp.units[u] === 1)) {
          value = raw * alts[0][1];
          note = `Read as ${fmt(raw)} ${alts[0][0]} (${fmt(value)} ${inp.unit}); please check`;
        } else note = 'Unusual value; please check';
      }
      seen.add(inp.id);
      out.values.push({ id: inp.id, value: Math.round(value * 1e6) / 1e6, note });
    }
    out.unmatched.push(
      ...(obj && Array.isArray(obj.unmatched) ? obj.unmatched : [])
        .map(s => String(s).replace(/\s+/g, ' ').trim().slice(0, 80))
        .filter(Boolean)
    );
    out.unmatched = out.unmatched.slice(0, 25);
    out.focus = (obj && Array.isArray(obj.focus) ? obj.focus : []).filter(id => BY_ID[id] || id === 'diastolic').slice(0, 10);
    return out;
  }

  const api = { sanitize, normUnit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoSanitize = api;
})(typeof window !== 'undefined' ? window : this);
