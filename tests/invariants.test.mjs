// Properties that must hold for every input, checked on generated and random cases.
//  1. Monotonic: walking a measurement from low to high never makes its grade jump back.
//  2. Units: the same measurement in any accepted unit reads to the same value.
//  3. Random patients (fuzz): no crash, no NaN/undefined, every grade has its reference, every table link exists.
//  4. Diastolic: a definite grade never changes when a missing measurement is added.
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const require = createRequire(import.meta.url);
const R = require("../calc/classify.js"), E = require("../calc/engine.js");
const REF = require("../calc/reference.json"), INPUTS = require("../calc/inputs.json");
const SAN = require("../calc/sanitize.js"), sanitize = obj => SAN.sanitize(obj, INPUTS);   // the shared unit check both pages use
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// the public Stoplight release has no site/images: its release script writes the image names to tests/figures.json
const IMG_DIR = path.join(ROOT, "site", "images");
const IMAGES = new Set((fs.existsSync(IMG_DIR) ? fs.readdirSync(IMG_DIR) : JSON.parse(fs.readFileSync(path.join(ROOT, "tests", "figures.json"), "utf8"))).map(f => f.replace(/\.[a-z]+$/, "")));

let fail = 0; const bad = {};
const report = (k, m) => { fail++; (bad[k] = bad[k] || []).length < 6 && bad[k].push(m); };
let seed = 20261116; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = a => a[Math.floor(rnd() * a.length)];

// ---------- 1. monotonic ----------
let mono = 0;
const allRows = [];
for (const t of REF.tables) for (const r of t.rows) if (r.id && !r.pattern) allRows.push([`${t.id}.${r.id}`, r]);
for (const v of REF.valves) for (const r of v.rows || []) if (!r.only && r.bands['*'] ? r.bands['*'].length > 1 : true) allRows.push([`valve.${v.id}.${r.id}`, r]);
for (const [name, r] of allRows) for (const key of Object.keys(r.bands)) {
  const bands = r.bands[key]; if (bands.length < 2) continue;
  const order = bands.map(b => b.grade);
  const nums = bands.flatMap(b => [b.lo, b.hi]).filter(x => x !== undefined);
  const lo = Math.max(0, Math.min(...nums) * 0.8), hi = Math.max(...nums) * 1.2, steps = 600;
  const seq = [];
  for (let i = 0; i <= steps; i++) {
    const x = lo + (hi - lo) * i / steps, res = R.classify(r, key === '*' ? undefined : key, x);
    if (res.status === 'graded') seq.push(order.indexOf(res.grades[0]));
  }
  const ups = seq.slice(1).filter((g, i) => g > seq[i]).length, downs = seq.slice(1).filter((g, i) => g < seq[i]).length;
  mono++;
  if (ups && downs) report('monotonic', `${name}[${key}] grade goes up ${ups}× and down ${downs}× along the range`);
}

// ---------- 2. units ----------
let units = 0;
for (const inp of INPUTS) {
  if (inp.options || Object.keys(inp.units).length < 2 || !inp.plaus) continue;
  const c = Math.round(((inp.plaus[0] + inp.plaus[1]) / 2) * 100) / 100;
  for (const [u, f] of Object.entries(inp.units)) {
    const out = sanitize({ values: [{ id: inp.id, value: c / f, unit: u }] });
    const got = out.values[0];
    units++;
    if (!got || Math.abs(got.value - c) > 1e-6 * Math.max(1, c)) report('units', `${inp.id}: ${c / f} ${u} read as ${got && got.value} (expected ${c} ${inp.unit})`);
  }
}

// ---------- 3. fuzz ----------
const N = 4000; let items = 0;
const numeric = INPUTS.filter(i => !i.options && i.plaus), opts = INPUTS.filter(i => i.options);
for (let k = 0; k < N; k++) {
  const values = {}, n = 3 + Math.floor(rnd() * 40);
  for (let j = 0; j < n; j++) {
    if (rnd() < 0.2) { const o = pick(opts); values[o.id] = pick(o.options)[0]; continue; }
    const i = pick(numeric); const [a, b] = i.plaus;
    values[i.id] = Math.round((a + (b - a) * rnd()) * 100) / 100;
  }
  const sex = pick(['M', 'F', null]);
  let r;
  try { r = E.compute({ sex, values }, REF, INPUTS); } catch (e) { report('crash', `${e.message} for ${JSON.stringify({ sex, values })}`); continue; }
  for (const g of r.groups) {
    if (g.topic && !IMAGES.has(`${g.topic}-${(g.img || 0) + 1}`)) report('links', `${g.key}: ASE table link ${g.topic} #${(g.img || 0) + 1} has no image`);
    for (const it of g.items) {
      items++;
      const text = [it.label, it.shown, it.message, it.how, it.normal, it.warnText].join(' ');
      if (/NaN|undefined|Infinity|null|\[object/.test(text)) report('text', `${g.key}/${it.id}: "${text.slice(0, 160)}"`);
      if (it.status === 'graded' && (!it.grades || it.grades.length !== 1)) report('grade', `${g.key}/${it.id} graded without exactly one grade`);
      if (it.status === 'graded' && !it.word && !it.normal) report('reference', `${g.key}/${it.id} graded but shows no reference range`);
      if (it.img !== undefined && g.topic && !IMAGES.has(`${g.topic}-${it.img + 1}`)) report('links', `${g.key}/${it.id}: table link #${it.img + 1} has no image`);
    }
  }
}

// ---------- 4. diastolic: a missing measurement counts as not available, never as abnormal ----------
// Atul, Nov 17 (follow the chart strictly, use only what's entered): leaving a grading variable out must give the
// same grade and LAP as entering it with a clearly normal value. (Abnormal values are new information and may change it.)
const VARS = { e: { e_sept: [4, 6, 7, 9, 11], e_lat: [5, 7, 8, 10, 13] }, ee: { ee_avg: [8, 13.9, 14, 16, 20] }, tr: { trv: [2.2, 2.7, 2.8, 3.3] } };
const NORMAL = { e: { e_sept: 9, e_lat: 10 }, ee: { ee_avg: 8 }, tr: { trv: 2.2 } };
const OTHER = { mv_ea: [0.6, 0.8, 0.9, 1.5, 2, 2.5], lavi: [25, 34, 35, 45], lars: [12, 18, 19, 30], pv_sd: [0.5, 0.67, 1.2] };
const outOf = r => { const g = r.groups.find(x => x.key === 'dia'); if (!g) return null; const it = id => g.items.find(i => i.id === id);
  const G = it('dd_grade'), L = it('dd_lap'); return `${G ? (G.status === 'warn' ? G.warnText : G.message) : ''} | ${L ? L.shown : ''}`; };
let dia = 0;
for (let k = 0; k < 4000; k++) {
  const base = {}, missing = [];
  for (const [v, ids] of Object.entries(VARS)) { if (rnd() < 0.6) for (const [id, vals] of Object.entries(ids)) { if (rnd() < 0.7) base[id] = pick(vals); } if (!Object.keys(ids).some(id => id in base)) missing.push(v); }
  for (const [id, vals] of Object.entries(OTHER)) if (rnd() < 0.5) base[id] = pick(vals);
  if (!missing.length || missing.length === 3) continue;
  const o0 = outOf(E.compute({ sex: 'M', values: base }, REF, INPUTS)); if (!o0) continue;
  for (const v of missing) {
    dia++;
    const o1 = outOf(E.compute({ sex: 'M', values: { ...base, ...NORMAL[v] } }, REF, INPUTS));
    // Atul, Dec 3 (EchoGuide's own rule for missing measurements): "insufficient measurements" may become Normal once the
    // missing normal value is entered, and a positive screen without e′ ("grade undetermined") may become the chart's
    // Normal DF once a normal e′ is entered. Nothing else may change.
    const N = 'Normal diastolic function';
    if (o0.startsWith('Insufficient measurements to assess') && o1.startsWith(N)) continue;
    if (v === 'e' && !('e_sept' in base) && !('e_lat' in base) && o0.startsWith('Diastolic dysfunction – grade undetermined') && o1 === N + ' | Normal') continue;
    if (o1 !== o0) report('diastolic', `${JSON.stringify(base)} gave "${o0}"; entering a normal ${v} gives "${o1}"`);
  }
}

for (const [k, list] of Object.entries(bad)) { console.log(`FAIL [${k}]`); list.forEach(m => console.log('   ', m)); }
console.log(fail ? `${fail} property violations` :
  `all properties hold: ${mono} rows monotonic, ${units} unit conversions, ${N} random patients (${items} results), ${dia} diastolic missing-data checks`);
process.exit(fail ? 1 : 0);
