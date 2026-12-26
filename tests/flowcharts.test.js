// Exhaustive flowchart tests.
//  A. Regurgitation flowcharts (AR, MR, TR, PR, prosthetic AR/MR): every combination of the criterion inputs
//     (absent / meets mild / meets severe / in between) x every quantitative band.
//     - The test recounts the specific criteria itself from the typed criteria and checks the calculator's counts.
//     - Same counts + same quantitative grade must always give the same verdict (no hidden dependence).
//  B. Diastolic 2025 chart and prosthetic AV flowchart: every combination of the decision inputs.
//  C, D, E. Aortic, mitral and tricuspid stenosis (tables, not flowcharts): every combination is recounted from Atul's rule, typed here on its own.
//  Every verdict of B is compared with tests/golden/flowcharts.json, a snapshot that Atul signs off
//  from tests/golden/flowcharts-review.xlsx. Run with --update to rewrite the snapshot after a reviewed change.
const fs = require('fs'), path = require('path');
const E = require('../calc/engine.js'), VALVES = require('../calc/valves.js');
const REF = require('../calc/reference.json'), INPUTS = require('../calc/inputs.json');
const BY = Object.fromEntries(INPUTS.map(i => [i.id, i]));
const GOLD = path.join(__dirname, 'golden', 'flowcharts.json');
const UPDATE = process.argv.includes('--update');
let fail = 0; const bad = {};
const report = (k, m) => { fail++; (bad[k] = bad[k] || []).length < 8 && bad[k].push(m); };
const OPS = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '==': (a, b) => a === b };
const table = {};       // case key -> { verdict, tone, path, inputs }

function verdictOf(groups, vid) {
  const g = groups.find(x => x.key === 'v_' + vid); if (!g) return null;
  const v = g.items.find(i => i.id === `${vid}:verdict`);
  const cm = g.items.find(i => i.id === `${vid}:crit_mild`), cs = g.items.find(i => i.id === `${vid}:crit_severe`);
  return v && { verdict: v.message, tone: v.status === 'warn' ? 'warn' : v.grades[0], path: v.how, mild: cm && parseInt(cm.shown), severe: cs && parseInt(cs.shown) };
}

/* ---------- A. regurgitation flowcharts ---------- */
const EPS = { '<': -1, '<=': 0, '>': 1, '>=': 0, '==': 0 };
for (const v of REF.valves.filter(x => x.method === 'zoghbi' || x.method === 'most')) {
  const crits = [...v.mild.map(c => ({ ...c, kind: 'mild' })), ...v.severe.map(c => ({ ...c, kind: 'severe' }))];
  const flat = crits.flatMap(c => c.any ? c.any.map(a => ({ ...a, kind: c.kind })) : (c.id ? [c] : []));
  const ids = [...new Set(flat.map(c => c.id))];
  // candidate values per input: absent, one meeting each criterion, and ones in between / meeting none
  const cand = {};
  for (const id of ids) {
    const inp = BY[id];
    if (inp.options) { cand[id] = [null, ...inp.options.map(o => o[0])]; continue; }
    const cs = flat.filter(c => c.id === id), step = Math.pow(10, -Math.max(2, ...cs.map(c => (String(c.v).split('.')[1] || '').length + 1)));
    const vals = new Set([null]);
    for (const c of cs) { vals.add(+(c.v + EPS[c.op] * step).toFixed(6)); vals.add(+(c.v - (EPS[c.op] || 1) * step * (c.op.includes('<') ? -1 : 1)).toFixed(6)); }
    const ts = cs.map(c => c.v).sort((a, b) => a - b); if (ts.length > 1) vals.add(+((ts[0] + ts[ts.length - 1]) / 2).toFixed(6));
    cand[id] = [...vals];
  }
  const quantRows = v.rows.filter(r => r.quant);
  const q = quantRows.find(r => !ids.includes(r.id)) || quantRows[0];   // vary a quantitative input that isn't also a criterion
  const qvals = [null, ...q.bands['*'].map(b => b.lo !== undefined && b.hi !== undefined ? (b.lo + b.hi) / 2 : b.lo !== undefined ? b.lo * 1.2 + 0.01 : b.hi * 0.5)];
  const extra = v.id === 'mr' || v.id === 'pmr' ? { alias_v: 35 } : {};
  const seen = {}; let n = 0;
  const walk = (i, vals) => {
    if (i < ids.length) { for (const x of cand[ids[i]]) walk(i + 1, x === null ? vals : { ...vals, [ids[i]]: x }); return; }
    for (const qx of qvals) {
      const V = { ...extra, ...vals }; if (qx !== null) V[q.id] = qx;
      const has = id => typeof V[id] === 'number';
      const res = VALVES.evaluate(REF, { V, has, G: {}, calc: {}, pasp: null, inputs: INPUTS, prosthetic: true });
      const out = verdictOf(res.groups, v.id); if (!out) continue;
      n++;
      // independent recount (derived criteria are absent here: no chamber data)
      const AL = x => V[({ tr_pisa_r: 'tr_alias_v', pmr_pisa_r: 'pmr_alias_v' }[x.id]) || 'alias_v'];
      const nyqOut = x => x.nyquist && (AL(x) < 30 || AL(x) > 40);
      const met = k => crits.filter(c => c.kind === k).filter(c => {
        const one = x => has(x.id) && !nyqOut(x) && OPS[x.op](V[x.id], x.v);
        return c.any ? c.any.some(one) : c.id ? one(c) : false;
      }).length;
      const mM = met('mild'), mS = met('severe');
      // distinct measurements the data actually decides (a measurement on both lists counts once; Nov 17)
      const decided = new Set(crits.filter(c => {
        const one = x => has(x.id) && !nyqOut(x);
        if (c.any) return c.any.some(x => one(x) && OPS[x.op](V[x.id], x.v)) || c.any.every(one);
        return c.id ? one(c) : false;
      }).map(c => c.id || c.any.map(x => x.id).join('+'))).size;
      if (out.mild !== mM || out.severe !== mS) report('counts', `${v.id} ${JSON.stringify(V)}: calculator counts mild ${out.mild}/severe ${out.severe}, recount ${mM}/${mS}`);
      // quantitative grade(s) from every quantitative measurement present (e.g. TR vena contracta is both)
      const inBand = (b, x) => (b.lo === undefined || (b.loInc ? x >= b.lo : x > b.lo)) && (b.hi === undefined || (b.hiInc ? x <= b.hi : x < b.hi));
      const qg = quantRows.filter(r => has(r.id)).map(r => { const b = r.bands['*'].find(b => inBand(b, V[r.id])); return b ? b.grade : 'ungraded'; }).sort();
      const qGrade = qg.length ? qg.join('+') : 'none';
      // Atul (Dec 13, 2026): regurgitation is never graded. The result only says how many findings fall in each range, so every
      // combination is checked against an independent recount instead of a signed-off snapshot: each measurement counts once,
      // a quantitative value by its printed range, a specific criterion by the list it is met on.
      const FIN = g => (g === 'mod_low' || g === 'mod_high' ? 'moderate' : g);
      const rng = { severe: new Set(), moderate: new Set(), mild: new Set() };
      quantRows.filter(r => has(r.id)).forEach(r => { const b = r.bands['*'].find(b => inBand(b, V[r.id])); if (b) rng[FIN(b.grade)].add(r.id); });
      const taken = new Set([...rng.severe, ...rng.moderate, ...rng.mild]);
      for (const k of ['severe', 'mild']) crits.filter(c => c.kind === k).forEach(c => {
        const one = x => has(x.id) && !nyqOut(x) && OPS[x.op](V[x.id], x.v);
        const id = c.id || (c.any || []).map(x => x.id).join('+');
        if ((c.any ? c.any.some(one) : c.id ? one(c) : false) && !taken.has(id)) { rng[k].add(id); taken.add(id); }
      });
      const dirs = ['severe', 'moderate', 'mild'].filter(k => rng[k].size), tot = taken.size;
      const want = !tot ? 'Not graded – nothing entered falls in a range' : dirs.length > 1 ? 'Not graded – findings in different ranges'
        : `Not graded – ${tot} finding${tot > 1 ? 's' : ''} in the ${dirs[0]} range`;
      if (out.tone !== 'warn') report('regurgitation graded', `${v.id} ${JSON.stringify(V)}: ${out.tone} | ${out.verdict}`);
      if (out.verdict !== want) report('regurgitation wording', `${v.id} ${JSON.stringify(V)}: "${out.verdict}", recount "${want}"`);
      seen[`${dirs.join('+') || 'none'}|${Math.min(tot, 3)}`] = 1;
      void qGrade; void decided;
    }
  };
  walk(0, {});
  console.log(`  ${v.title}: ${n} combinations → ${Object.keys(seen).length} kinds of result, each recounted independently (never graded)`);
}

/* ---------- B1. diastolic 2025 ---------- */
{
  const e = { 'reduced (septal 5)': { e_sept: 5 }, 'normal (septal 9)': { e_sept: 9 }, 'not given': {} };
  const ee = { 'increased (avg 16)': { ee_avg: 16 }, 'normal (avg 9)': { ee_avg: 9 }, 'not given': {} };
  const tr = { 'increased (3.0)': { trv: 3.0 }, 'normal (2.3)': { trv: 2.3 }, 'not given': {} };
  const ea = { '≤0.8 (0.7)': { mv_ea: 0.7 }, '0.8–2 (1.3)': { mv_ea: 1.3 }, '≥2 (2.4)': { mv_ea: 2.4 }, 'not given': {} };
  const lap = { 'present (LAVI 40)': { lavi: 40 }, 'absent (LAVI 28)': { lavi: 28 }, 'not given': {} };
  let n = 0;
  for (const [a, va] of Object.entries(e)) for (const [b, vb] of Object.entries(ee)) for (const [c, vc] of Object.entries(tr))
    for (const [d, vd] of Object.entries(ea)) for (const [f, vf] of Object.entries(lap)) {
      const V = { ...va, ...vb, ...vc, ...vd, ...vf }; if (!Object.keys(V).length) continue;
      const r = E.compute({ sex: 'M', values: V }, REF, INPUTS);
      const g = r.groups.find(x => x.key === 'dia'); if (!g) continue;
      const it = id => g.items.find(i => i.id === id);
      const G = it('dd_grade'), L = it('dd_lap');
      n++;
      // independent oracle of Atul's strict rule (Nov 17): Step 1–2 first, grading chart only if present; missing = not available
      const e1 = 'e_sept' in V ? V.e_sept <= 6 : null, EAv = 'mv_ea' in V ? V.mv_ea : null, LAVIv = 'lavi' in V ? V.lavi : null;
      const k = ['ee_avg' in V && V.ee_avg > 14, EAv !== null && (EAv <= 0.8 || EAv >= 2), LAVIv !== null && LAVIv > 34].filter(Boolean).length;
      const pres = e1 === true ? k >= 1 : k >= 2;
      const A = e1 === true, B = 'ee_avg' in V && V.ee_avg >= 14, D = 'trv' in V && V.trv >= 2.8, cnt = A + B + D;
      const mark = LAVIv === null ? null : LAVIv > 34;
      const GR = { N: 'Normal diastolic function', G1: 'Grade 1 (impaired relaxation, normal LAP)', G2: 'Grade 2 (mild/moderately increased LAP)', G3: 'Grade 3 (markedly increased LAP)', NC: 'Diastolic dysfunction – grade undetermined', NG: 'Diastolic dysfunction – grade undetermined' };
      const incO = () => EAv === null ? ['NG', 'Increased'] : [EAv >= 2 ? 'G3' : 'G2', 'Increased'];
      const purO = () => mark === null ? ['NG', ''] : mark ? incO() : (A ? ['G1', 'Normal'] : ['NC', 'Normal']);
      let exp;
      // Atul, Dec 3: EchoGuide's rule for missing measurements. Not positive → Normal only with a normal e′, or a reduced
      // e′ with one Step 2 marker measured; never without e′; positive without e′ and nothing abnormal → undetermined
      const meas = ['ee_avg' in V, EAv !== null, LAVIv !== null].filter(Boolean).length;
      GR.INS = 'Insufficient measurements to assess';
      if (!pres) exp = [e1 === false || (e1 === true && meas >= 1) ? 'N' : 'INS', ''];
      else if (cnt === 0) exp = e1 === null ? ['NG', ''] : ['N', 'Normal'];
      else if (cnt === 3) exp = incO();
      else if (A && cnt === 1) exp = EAv === null ? (mark === false ? ['G1', 'Normal'] : ['NG', '']) : EAv <= 0.8 ? ['G1', 'Normal'] : purO();
      else exp = purO();
      const got = [G.status === 'warn' ? G.warnText : G.message, L ? L.shown : ''];
      if (got[0] !== GR[exp[0]] || got[1] !== exp[1]) report('diastolic oracle', `${JSON.stringify(V)}: calculator "${got.join(' / ')}", oracle "${GR[exp[0]]} / ${exp[1]}"`);
      table[`diastolic|e′ ${a}|E/e′ ${b}|TR ${c}|E/A ${d}|LAP marker ${f}`] = { verdict: G.status === 'warn' ? (G.warnText === 'Indeterminate' ? 'Indeterminate' : G.warnText) : G.message, tone: G.status === 'warn' ? 'warn' : G.grades[0],
        lap: L ? L.shown : '', path: G.how, example: V };
    }
  console.log(`  Diastolic function: ${n} combinations`);
}

/* ---------- B2. prosthetic aortic valve ---------- */
{
  let n = 0;
  for (const vmax of [2.5, 3.5]) for (const [ct, cv] of Object.entries({ 'early (AT 70)': { pav_at: 70 }, 'late (AT 120)': { pav_at: 120 }, 'not given': {} }))
    for (const [dl, dv] of Object.entries({ 'DVI 0.36': { pav_dvi: 0.36 }, 'DVI 0.32': { pav_dvi: 0.32 }, 'DVI 0.27': { pav_dvi: 0.27 }, 'DVI 0.22': { pav_dvi: 0.22 }, 'DVI not given': {} }))
      for (const [ml, mv] of Object.entries({ 'MG 15': { pav_meangrad: 15 }, 'MG 25': { pav_meangrad: 25 }, 'MG 38': { pav_meangrad: 38 }, 'MG not given': {} })) {
        const V = { pav_vmax: vmax, ...cv, ...dv, ...mv };
        const res = VALVES.evaluate(REF, { V, has: id => typeof V[id] === 'number', G: {}, calc: {}, pasp: null, inputs: INPUTS, prosthetic: true });
        const out = verdictOf(res.groups, 'pav'); if (!out) continue;
        n++;
        table[`prosthetic AV|Vmax ${vmax}|contour ${ct}|${dl}|${ml}`] = { verdict: out.verdict, tone: out.tone, path: out.path, example: V };
      }
  console.log(`  Prosthetic aortic valve: ${n} combinations`);
}

/* ---------- C. native aortic stenosis (Dec 24, 2026: before, a changed AS rule passed this file unnoticed) ---------- */
// The columns are typed again from the ASE table, and the rule from Atul's words (limits C39 and C40), without the calculator's code.
// Values between two printed columns of the velocity row (2.51–2.59, 2.91–2.99) are left to calc/valves.test.js.
{
  const NAME = { none: 'No AS (aortic sclerosis column)', mild: 'Mild AS', moderate: 'Moderate AS', severe: 'Severe AS' };
  const TONE = { none: 'normal', mild: 'mild', moderate: 'moderate', severe: 'severe' }, UP = ['none', 'mild', 'moderate', 'severe'];
  const vCol = x => (x <= 2.5 ? 'none' : x <= 2.9 ? 'mild' : x < 4 ? 'moderate' : 'severe');
  const gCol = x => (x < 20 ? 'mild' : x < 40 ? 'moderate' : 'severe');
  const aCol = x => (x > 1.5 ? 'mild' : x >= 1 ? 'moderate' : 'severe');
  const iCol = x => (x > 0.85 ? 'mild' : x >= 0.6 ? 'moderate' : 'severe');
  const rCol = x => (x > 0.5 ? 'mild' : x >= 0.25 ? 'moderate' : 'severe');
  const expected = V => {
    const has = id => id in V;
    const area = [has('ava') && aCol(V.ava), has('avai') && iCol(V.avai)].filter(Boolean), ratio = has('av_vr') ? [rCol(V.av_vr)] : [];
    const others = [...area, ...ratio];
    if (has('av_vmax') || has('av_meangrad')) {
      const v = has('av_vmax') ? vCol(V.av_vmax) : null;
      let g = has('av_meangrad') ? gCol(V.av_meangrad) : null;
      if (v === 'none' && g === 'mild') g = 'none';
      const lead = UP[Math.max(UP.indexOf(v), UP.indexOf(g))];
      const small = (has('ava') && V.ava <= 1) || (has('avai') && V.avai <= 0.6);
      if (lead !== 'severe' && small) {
        if (!has('svi')) return ['Low-gradient AS with a small valve area – not graded', 'warn'];
        if (V.svi > 35) return ['Normal-flow, low-gradient AS (severe AS less likely)', 'warn'];
        if (!has('lvef')) return ['Low-flow, low-gradient AS – not graded', 'warn'];
        return [V.lvef >= 50 ? 'Consider paradoxical low-flow, low-gradient severe AS' : 'Consider classical low-flow, low-gradient severe AS (or pseudo-severe AS)', 'warn'];
      }
      if (v === null && lead === 'mild')
        return [others.some(c => c !== 'mild') ? 'Parameters disagree' : 'No significant AS (mild column, which includes normal valves)', 'warn'];
      return [NAME[lead], TONE[lead]];
    }
    if ((area.length ? 1 : 0) + ratio.length < 2) // Dec 25: one severe value alone (AVA and indexed AVA are one) is enough for "Consider"
      return [others.every(c => c === 'severe') ? 'Consider severe AS' : others.includes('severe') ? 'Parameters disagree' : 'Not enough information to grade', 'warn'];
    if (new Set(others).size > 1) return ['Parameters disagree', 'warn'];
    return others[0] === 'mild' ? ['No significant AS (mild column, which includes normal valves)', 'warn'] : [NAME[others[0]], TONE[others[0]]];
  };
  const GRID = {
    av_vmax: [null, 2.0, 2.5, 2.6, 2.9, 3.0, 3.9, 4.0], av_meangrad: [null, 19.9, 20, 39.9, 40],
    ava: [null, 0.9, 1.0, 1.01, 1.5, 1.6], avai: [null, 0.6, 0.61, 0.9], av_vr: [null, 0.2, 0.3, 0.6], svi: [null, 35, 35.1], lvef: [null, 49.9, 50]
  };
  const ids = Object.keys(GRID), kinds = new Set(), ONLY = { ...REF, valves: REF.valves.filter(v => v.id === 'as') }; // only this table: faster
  let n = 0;
  const walk = (i, V) => {
    if (i < ids.length) { for (const x of GRID[ids[i]]) walk(i + 1, x === null ? V : { ...V, [ids[i]]: x }); return; }
    const out = verdictOf(VALVES.evaluate(ONLY, { V, has: id => typeof V[id] === 'number', G: {}, calc: {}, pasp: null, inputs: INPUTS }).groups, 'as');
    if (!out) return;
    n++;
    const [say, tone] = expected(V);
    kinds.add(out.verdict);
    if (out.verdict !== say || out.tone !== tone) report('aortic stenosis', `${JSON.stringify(V)}: calculator "${out.verdict}" (${out.tone}), recount "${say}" (${tone})`);
  };
  walk(0, {});
  console.log(`  Aortic stenosis: ${n} combinations → ${kinds.size} kinds of result, each recounted independently`);
}

/* ---------- D. native mitral stenosis (Atul, Dec 25, 2026) ---------- */
// "we should only report consider severe MS if Mitral valve area ≤1.5 cm2 or Diastolic pressure half-time ≥150 ms is present … And then
// if MG is 5 or more we flag consider mitral stenosis (assuming the other measurements are not in severe range)" (limits C45)
{
  const expected = V => {
    if (V.mva <= 1.5 || V.mv_pht >= 150) return 'Consider severe mitral stenosis';
    if (V.ms_meangrad >= 5) return 'Consider mitral stenosis';
    return 'mva' in V || 'mv_pht' in V ? 'No significant MS (mild column, which includes normal valves)' : 'Not enough information to grade';
  };
  const GRID = { mva: [null, 0.4, 0.99, 1.0, 1.5, 1.51, 2.5, 4.2], mv_pht: [null, 60, 149, 149.9, 150, 220, 400], ms_meangrad: [null, 1, 4.9, 5, 10, 10.1, 25] };
  const kinds = new Set();
  let n = 0;
  for (const a of GRID.mva) for (const p of GRID.mv_pht) for (const g of GRID.ms_meangrad) for (const rvsp of [null, 25, 60]) {
    const V = Object.fromEntries(Object.entries({ mva: a, mv_pht: p, ms_meangrad: g, rvsp }).filter(([, x]) => x !== null));
    const out = verdictOf(E.compute({ sex: 'M', values: V }, REF, INPUTS).groups, 'ms');
    if (a === null && p === null && g === null) { if (out) report('mitral stenosis', `${JSON.stringify(V)}: a result with no mitral value`); continue; }
    n++; kinds.add(out && out.verdict);
    if (!out || out.verdict !== expected(V) || out.tone !== 'warn') report('mitral stenosis', `${JSON.stringify(V)}: calculator "${out && out.verdict}" (${out && out.tone}), recount "${expected(V)}"`);
  }
  console.log(`  Mitral stenosis: ${n} combinations → ${kinds.size} kinds of result, each recounted independently (never a definite grade)`);
}

/* ---------- E. native tricuspid stenosis (Atul, Dec 25, 2026) ---------- */
// the four printed findings, typed again; one alone: "Consider", none against and two or more: significant, on both sides: no grade
{
  const FOUND = { ts_meangrad: x => x >= 5, ts_vti: x => x > 60, ts_pht: x => x >= 190, ts_area: x => x <= 1 };
  const GRID = { ts_meangrad: [null, 2, 4.9, 5, 8], ts_vti: [null, 50, 60, 60.1, 80], ts_pht: [null, 100, 189, 190, 250], ts_area: [null, 0.7, 1, 1.01, 2] };
  const kinds = new Set();
  let n = 0;
  for (const a of GRID.ts_meangrad) for (const b of GRID.ts_vti) for (const c of GRID.ts_pht) for (const d of GRID.ts_area) {
    const V = Object.fromEntries(Object.entries({ ts_meangrad: a, ts_vti: b, ts_pht: c, ts_area: d }).filter(([, x]) => x !== null)), ids = Object.keys(V);
    if (!ids.length) continue;
    const yes = ids.filter(id => FOUND[id](V[id])).length;
    const want = !yes ? ['No specific finding of significant TS', 'normal'] : yes < ids.length ? ['Not graded – measurements disagree', 'warn']
      : yes === 1 ? ['Consider significant tricuspid stenosis', 'warn'] : ['Consistent with haemodynamically significant TS', 'severe'];
    const out = verdictOf(E.compute({ sex: 'M', values: V }, REF, INPUTS).groups, 'ts');
    n++; kinds.add(out && out.verdict);
    if (!out || out.verdict !== want[0] || out.tone !== want[1]) report('tricuspid stenosis', `${JSON.stringify(V)}: calculator "${out && out.verdict}" (${out && out.tone}), recount "${want.join('" (')})`);
  }
  console.log(`  Tricuspid stenosis: ${n} combinations → ${kinds.size} kinds of result, each recounted independently`);
}

/* ---------- golden snapshot ---------- */
const now = Object.fromEntries(Object.entries(table).map(([k, x]) => [k, `${x.tone} | ${x.verdict}${x.lap ? ' | LAP ' + x.lap : ''}`]));
if (UPDATE || !fs.existsSync(GOLD)) {
  fs.mkdirSync(path.dirname(GOLD), { recursive: true });
  fs.writeFileSync(GOLD, JSON.stringify(now, null, 1));
  fs.writeFileSync(path.join(path.dirname(GOLD), 'flowcharts-detail.json'), JSON.stringify(table, null, 1));
  console.log(`  snapshot written: ${Object.keys(now).length} flowchart outcomes`);
} else {
  const gold = JSON.parse(fs.readFileSync(GOLD, 'utf8'));
  for (const k of new Set([...Object.keys(gold), ...Object.keys(now)])) if (gold[k] !== now[k]) report('snapshot', `${k}\n      signed-off: ${gold[k]}\n      now:        ${now[k]}`);
}
for (const [k, list] of Object.entries(bad)) { console.log(`FAIL [${k}]`); list.forEach(m => console.log('   ', m)); }
console.log(fail ? `${fail} flowchart problems` : `all flowchart checks pass (${Object.keys(now).length} distinct outcomes match the snapshot)`);
process.exit(fail ? 1 : 0);
