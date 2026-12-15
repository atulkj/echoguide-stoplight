/* EchoGuide calculator: grade a measurement against the typed ASE reference rows.
   Shared by the site and the check sheet. Works in the browser (window.RefCalc) and in Node (module.exports). */
(function (root) {
  const LABEL = { normal: 'Normal', mild: 'Mildly abnormal', moderate: 'Moderately abnormal', severe: 'Severely abnormal' };

  function roundTo(v, p) {
    if (p === undefined || p === null) return v;
    const k = Math.pow(10, p);
    return Math.round((v + Math.sign(v) * 1e-9) * k) / k;
  }
  function inBand(b, v) {
    if (b.lo !== undefined && !(b.loInc ? v >= b.lo : v > b.lo)) return false;
    if (b.hi !== undefined && !(b.hiInc ? v <= b.hi : v < b.hi)) return false;
    return true;
  }
  // a cell printed as a range ("35–41"), as the LV and LA tables are; cells printed with ≤ ≥ signs (TR velocity, RVSP) keep
  // their rounding to the printed step
  const ranged = b => /^\s*[\d.]+\s*[–-]\s*[\d.]+\s*$/.test(b.printed || '');
  function bandsFor(row, key) {
    if (!row.sex) return row.bands['*'];
    return row.bands[key] || null; // 'M'/'F' for chamber tables; other keys (e.g. BMI class) for valve rows
  }
  function rowPrecision(bands) {
    const ps = bands.map(b => b.round).filter(p => p !== undefined);
    return ps.length ? Math.max(...ps) : undefined;
  }
  function fmt(b) {
    if (b.printed) return b.read_as || b.printed;
    const lo = b.lo !== undefined ? (b.loInc ? '≥' : '>') + b.lo : '';
    const hi = b.hi !== undefined ? (b.hiInc ? '≤' : '<') + b.hi : '';
    if (b.round !== undefined && b.lo !== undefined && b.hi !== undefined && b.loInc && b.hiInc) return `${b.lo}–${b.hi}`;
    return [lo, hi].filter(Boolean).join(' and ');
  }

  /* Returns {status, grades[], value, used, message}
     status: graded | boundary | below | above | gap | pattern | needs-sex | invalid */
  function classify(row, sex, raw, opts) {
    const L = g => (row.labels && row.labels[g]) || LABEL[g] || g;
    const value = Number(raw);
    if (!isFinite(value)) return { status: 'invalid', grades: [], message: 'Not a number.' };
    const bands = bandsFor(row, sex);
    if (!bands) return { status: 'needs-sex', grades: [], message: `Sex is needed: ${row.label} has separate ranges for men and women.` };
    let v = row.absolute ? Math.abs(value) : value;
    const p = rowPrecision(bands);
    // grade the exact value. A value that falls between two printed ranges (LAVI 34.4 between 16–34 and 35–41) is not rounded
    // into one of them: it is "on the boundary" of both (Atul, Dec 13: "if it's on the boundary, don't round arbitrarily").
    // Before, it was rounded to the table's precision. Rounding is kept only at the outer edge of the printed table, where
    // there is no second range to be on the boundary with (a normal range's lower limit).
    // (opts.noRound: valve parameters are never rounded and stay in the gap; Atul, Nov 17)
    let used = v,
      hits = bands.filter(b => inBand(b, v)),
      between = false,
      gap = null; // the two printed values a boundary value lies between
    const canRound = p !== undefined && !(opts && opts.noRound);
    const step = canRound ? Math.pow(10, -p) : 0,
      E = 1e-9;
    if (!hits.length && canRound) {
      const lower = bands.filter(b => b.hi !== undefined && b.hi < v).sort((a, b) => b.hi - a.hi)[0],
        upper = bands.filter(b => b.lo !== undefined && b.lo > v).sort((a, b) => a.lo - b.lo)[0];
      if (lower && upper && upper.lo - lower.hi <= step + E && ranged(lower) && ranged(upper)) {
        hits = [lower, upper];
        between = true;
        gap = [lower.hi, upper.lo];
      } else {
        used = roundTo(v, p);
        hits = bands.filter(b => inBand(b, used));
      }
    }
    // an open-ended cell printed beside whole-step ranges (LAVI 42–48 | >48, LVEF 30–40 | <30) starts at the next printed step
    // (Dec 2 reading), so a value between the range's end and that step (48.4, 48.6) is between the two as well
    else if (canRound && hits.length === 1 && hits[0].round === undefined) {
      const h = hits[0];
      const nb =
        h.lo !== undefined && !h.loInc && v < h.lo + step - E
          ? bands.find(b => b !== h && b.hiInc && b.hi === h.lo)
          : h.hi !== undefined && !h.hiInc && v > h.hi - step + E
            ? bands.find(b => b !== h && b.loInc && b.lo === h.hi)
            : null;
      if (nb) {
        hits = h.lo !== undefined && !h.loInc ? [nb, h] : [h, nb];
        between = true;
        gap = h.lo !== undefined && !h.loInc ? [h.lo, h.lo + step] : [h.hi - step, h.hi];
      }
    }
    const out = { value, used, precision: p, grades: hits.map(b => b.grade) };

    if (row.pattern) {
      const names = hits.map(b => row.pattern[['normal', 'mild', 'moderate', 'severe'].indexOf(b.grade)]);
      return {
        ...out,
        status: 'pattern',
        patterns: names,
        message: names.length
          ? `Fits the printed pattern${names.length > 1 ? 's' : ''}: ${names.join(' / ')}. E/A alone is not graded.`
          : 'Outside the printed patterns.'
      };
    }
    if (hits.length === 1) return { ...out, status: 'graded', message: L(hits[0].grade) };
    // the value in the message: one more decimal than the table prints, as the result shows it (a calculated index was
    // written out in full, "30.303030303030305"; Dec 15), and more only if that would land on one of the two ranges
    let said = used;
    if (between && gap)
      for (let d = p + 1; d <= p + 4; d++) {
        said = roundTo(used, d);
        if (said > gap[0] + E && said < gap[1] - E) break;
      }
    if (hits.length > 1)
      return {
        ...out,
        status: 'boundary',
        between,
        message: between
          ? `On the boundary: ${said}${/^cm/.test(row.unit || '') ? ' ' + row.unit : ''} lies between ${L(hits[0].grade).toLowerCase()} (${fmt(hits[0])}${/^cm/.test(row.unit || '') ? ' ' + row.unit : ''}) and ${L(hits[1].grade).toLowerCase()} (${fmt(hits[1])}${/^cm/.test(row.unit || '') ? ' ' + row.unit : ''}).`
          : `On the printed boundary: ${used} fits both ${hits.map(b => L(b.grade).toLowerCase()).join(' and ')}.`
      };
    if (row.only)
      return {
        ...out,
        status: 'outside',
        message: `Not in the ${L(row.only).toLowerCase()} range (the table defines only ${L(row.only).toLowerCase()}: ${bands[0].printed})`
      };

    // no band: below/above the normal range, or a gap between printed bands
    const normal = bands.find(b => b.grade === 'normal');
    if (!normal) {
      const sorted0 = bands.slice().sort((a, b) => (a.lo ?? -1e9) - (b.lo ?? -1e9));
      const lo0 = sorted0.filter(b => b.hi !== undefined && b.hi <= used).pop(),
        up0 = sorted0.find(b => b.lo !== undefined && b.lo >= used);
      return {
        ...out,
        status: 'gap',
        message: `Falls in a gap in the printed table${lo0 && up0 ? ` between ${L(lo0.grade).toLowerCase()} (${fmt(lo0)}) and ${L(up0.grade).toLowerCase()} (${fmt(up0)})` : ''}.`
      };
    }
    const abn = bands.filter(b => b.grade !== 'normal');
    const upward = abn.every(b => (b.lo !== undefined && normal.hi !== undefined && b.lo >= normal.hi) || b.hi === undefined);
    if (upward && normal.lo !== undefined && used < normal.lo)
      return { ...out, status: 'below', message: `Below the normal range (${fmt(normal)}); the table doesn't grade low values.` };
    if (!upward && normal.hi !== undefined && used > normal.hi)
      return { ...out, status: 'above', message: `Above the normal range (${fmt(normal)}); the table doesn't grade high values.` };
    const sorted = bands.slice().sort((a, b) => (a.lo ?? -1e9) - (b.lo ?? -1e9));
    const lower = sorted.filter(b => b.hi !== undefined && b.hi <= used).pop(),
      upper = sorted.find(b => b.lo !== undefined && b.lo >= used);
    return {
      ...out,
      status: 'gap',
      message: `Falls in a gap in the printed table${lower && upper ? ` between ${L(lower.grade).toLowerCase()} (${fmt(lower)}) and ${L(upper.grade).toLowerCase()} (${fmt(upper)})` : ''}.`
    };
  }

  /* Sweep a row for printed gaps/overlaps (used by the build test and the check sheet). */
  function audit(row) {
    const findings = [];
    for (const sx of Object.keys(row.bands)) {
      if (row.pattern) continue;
      const bands = row.bands[sx];
      const p = rowPrecision(bands);
      const nums = bands.flatMap(b => [b.lo, b.hi]).filter(x => x !== undefined);
      const dec = Math.max(...nums.map(n => (String(n).split('.')[1] || '').length));
      const step = Math.pow(10, -(dec + 1));
      const lo = Math.min(...nums),
        hi = Math.max(...nums);
      let cur = null;
      const flush = () => {
        if (cur) {
          findings.push(cur);
          cur = null;
        }
      };
      for (let x = lo; x <= hi + 1e-9; x += step) {
        const v = Math.round(x / step) * step;
        const r = classify(row, sx === '*' ? undefined : sx, v);
        if (row.only) continue;
        if ((r.status === 'boundary' && !r.between) || r.status === 'gap') {
          const key = r.status + ':' + r.used;
          if (cur && cur.key === key) {
            cur.to = v;
            continue;
          }
          flush();
          cur = { key, sex: sx, status: r.status, used: r.used, from: v, to: v, message: r.message };
        } else flush();
      }
      flush();
    }
    return findings;
  }

  const api = { classify, audit, roundTo, LABEL, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RefCalc = api;
})(typeof window !== 'undefined' ? window : this);
