// Checks the reference cards (src/refcards.js) against the typed reference data they are drawn from: every figure the
// calculator has typed data for gets a card, and every printed value of every table row, valve row and criterion
// appears on its card, unchanged. Usage: node tools/release/refcards.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ref = JSON.parse(fs.readFileSync(path.join(root, 'calc/reference.json'), 'utf8'));
globalThis.window = { EchoData: { ref } };
await import(path.join(root, 'src/refcards.js'));
const RC = globalThis.window.EchoRefCards;
let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', m);
  }
};
const esc = s =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// every figure with typed data
const figs = new Set(RC.files());
ref.valves.forEach(v => {
  figs.add(`${v.topic}-${v.img + 1}`);
  if (v.img_table != null) figs.add(`${v.topic}-${v.img_table + 1}`);
});
const byStem = f => f.replace(/\.\w+$/, '');
const files = fs.existsSync(path.join(root, 'site/images'))
  ? fs.readdirSync(path.join(root, 'site/images')).filter(f => /-\d+\.(png|jpe?g)$/.test(f))
  : [...figs].map(f => (/\.\w+$/.test(f) ? f : f + '.png'));
const card = {};
for (const f of files) card[byStem(f)] = RC.html(f, { ref: 'Guideline', url: 'https://example.org/' });
for (const f of figs) ok(card[byStem(f)] && !/not included in the download/.test(card[byStem(f)]), `${f}: has a card`);

// tables: every printed cell
for (const t of ref.tables) {
  const h = card[byStem(t.src.img)];
  for (const r of t.rows.filter(r => !r.group)) {
    ok(h.includes(esc(r.label)), `${t.id}: row ${r.label}`);
    for (const [k, cells] of Object.entries(r.printed))
      cells.forEach((c, i) => c && ok(h.includes(esc(c)), `${t.id}/${r.id}/${k}[${i}]: “${c}”`));
  }
}
// valves: every row's printed band and every criterion
for (const v of ref.valves) {
  const flow = card[`${v.topic}-${v.img + 1}`],
    table = card[`${v.topic}-${(v.img_table ?? v.img) + 1}`];
  for (const r of v.rows.filter(r => r.bands)) {
    ok(table.includes(esc(r.label)), `${v.id}: row ${r.label}`);
    for (const [k, bs] of Object.entries(r.bands))
      bs.forEach(b => ok(table.includes(esc(b.printed)), `${v.id}/${r.id}/${k}: “${b.printed}”`));
  }
  // a figure that EchoGuide shows but doesn't grade by: every printed cell, before EchoGuide's own limits
  if (v.figure) {
    const own = table.indexOf('What EchoGuide uses: its own rule');
    ok(table.includes(esc(v.figure.title)) && /not used by EchoGuide/.test(v.figure.title), `${v.id}: the figure is labelled as not used`);
    v.figure.rows.flat().forEach(c => ok(own > 0 && table.slice(0, own).includes(esc(c)), `${v.id}/figure: “${c}”`));
  }
  for (const list of ['mild', 'severe', 'findings', 'supportive', 'table12'])
    (v[list] || []).forEach(c => ok(flow.includes(esc(c.t)), `${v.id}/${list}: “${c.t}”`));
}
// rules
const rule = id => ref.rules.find(r => r.id === id);
for (const [a, b] of rule('diastology_2025').printed)
  ok(card['lv-diastology-1'].includes(esc(a)) && card['lv-diastology-1'].includes(esc(b)), `diastology: “${a}”`);
for (const [a, b] of rule('ivc_rap').printed)
  ok(card['ivc-dimensions-1'].includes(esc(a)) && card['ivc-dimensions-1'].includes(esc(b)), `ivc: “${a}”`);
for (const row of rule('aortic_root_mean').rows) row.forEach(c => ok(card['aorta-size-1'].includes(esc(c)), `aortic root: “${c}”`));
rule('aortic_height_index')
  .grid.flat()
  .forEach(c => ok(card['aorta-size-3'].includes(c.slice(0, -1)), `height index: ${c}`));
// a figure shown as it is
const pic = RC.html('aortic-stenosis-2.png', { pics: { 'aortic-stenosis-2.png': 'data:image/png;base64,AAAA' }, credit: 'CC BY 4.0' });
ok(
  /<img class="rc-pic" src="data:image\/png;base64,AAAA"/.test(pic) && /CC BY 4\.0/.test(pic),
  'a CC BY figure is shown as it is, with its credit'
);

// ---------- this study on the cards (Dec 15, 2026): the card marks only what the calculator's own result says ----------
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const Engine = require(path.join(root, 'calc/engine.js'));
const study = (values, sex, more) => {
  const r = Engine.compute(Object.assign({ values, sex }, more || {}), ref);
  const items = {};
  for (const g of r.groups) for (const it of g.items) items[it.id] = it;
  return { sex, items };
};
const withStudy = (f, st) => RC.html(f, { ref: 'Guideline', url: 'https://example.org/', study: st });
const hits = h => (h.match(/class="rc-hit[ "]/g) || []).length;
const rowOf = (h, label) => {
  const i = h.indexOf(`<th scope="row">${esc(label)}`);
  return i < 0 ? '' : h.slice(h.lastIndexOf('<tr', i), h.indexOf('</tr>', i));
};
const VALS = [
  [
    {
      bsa: 1.98,
      height: 175,
      weight: 82,
      lvidd: 6.0,
      lvids: 4.1,
      ivsd: 1.3,
      lvpwd: 1.2,
      lvedv: 152,
      lvesv: 62,
      lvef: 59,
      lav: 76,
      av_vmax: 4.1
    },
    'M'
  ],
  [{ av_vmax: 4.0, av_meangrad: 36, ava: 0.9, bsa: 1.98, e_sept: 6, e_lat: 10, mv_e: 80, mv_a: 70, ee_avg: 10, trv: 2.9, lavi: 38 }, 'M'],
  [{ bsa: 1.68, lav: 70, mr_vcw: 0.75, mr_eroa: 0.45, mr_rvol: 48, tapse: 1.3, rv_s: 10, rv_basal: 4.4, trv: 2.6, rap: 16, lvef: 78 }, 'F'],
  [{ lvidd: 3.5, lavi: 12, rap: 5, rv_ea: 1.2, ivc: 1.8, ivc_collapse: 60, ao_sinus: 4.1, ao_asc: 3.6, height: 175 }, 'M'],
  [{ lvidd: 5.0, lvef: 45, lavi: 30 }, null]
];
// a card with no study is the card as before, and a study never takes a printed value off a card
for (const f of files) {
  ok(RC.html(f, { ref: 'Guideline', url: 'https://example.org/', study: null }) === card[byStem(f)], `${f}: no study, same card`);
  ok(!/rc-study|rc-hit|rc-me/.test(card[byStem(f)]), `${f}: nothing about a study without one`);
}
for (const [values, sex] of VALS) {
  const st = study(values, sex);
  for (const t of ref.tables) {
    const h = withStudy(t.src.img, st);
    const rows = t.rows.filter(r => !r.group);
    for (const r of rows)
      for (const cells of Object.values(r.printed))
        cells.forEach(c => c && ok(h.includes(esc(c)), `${t.id}/${r.id}: “${c}” still on the card`));
    // every marked cell is one the calculator placed, in that row, and nothing else is marked
    let want = 0;
    for (const r of rows) {
      const it = st.items[r.id],
        tr = rowOf(h, r.label);
      const n = it ? it.cell.length : 0;
      want += n;
      ok(hits(tr) === n, `${t.id}/${r.id}: ${n} cell(s) marked, as the calculator placed it (${hits(tr)})`);
      if (it) {
        const tds = tr.split('<td').slice(3); // after the unit and This study cells
        t.grades.forEach((g, i) => ok(/^ class="rc-hit/.test(tds[i]) === it.cell.includes(g), `${t.id}/${r.id}: the ${g} column`));
      }
    }
    ok(hits(h) === want, `${t.id}: no other cell marked`);
  }
  for (const v of ref.valves) {
    const h = withStudy(`${v.topic}-${(v.img_table ?? v.img) + 1}.png`, st);
    for (const r of v.rows.filter(r => r.bands)) {
      const it = st.items[`${v.id}:${r.id}`];
      ok(hits(rowOf(h, r.label)) === (it ? it.cell.length : 0), `${v.id}/${r.id}: marked as the calculator placed it`);
    }
    const vd = st.items[`${v.id}:verdict`];
    if (vd) ok(h.includes(esc(vd.warnText || vd.message)), `${v.id}: the calculator’s result is on the card`);
  }
}
{
  // EchoGuide's own readings: the cell is where the number sits in the printed table, the words are the calculator's
  const st = study(VALS[2][0], 'F'),
    h = withStudy('rv-function-1.png', st),
    rap = rowOf(h, 'RAP');
  ok(
    /class="rc-hit">[^<]*≥15/.test(rap) && /Elevated/.test(rap) && /EchoGuide’s wording/.test(rap),
    'RAP 16: the ≥15 cell, “Elevated”, EchoGuide’s wording'
  );
  ok(hits(rowOf(h, 'TAPSE')) === 2 && /printed boundary/.test(rowOf(h, 'TAPSE')), 'TAPSE 1.3: both printed columns');
  const ef = rowOf(withStudy('lv-size-and-function-1.png', st), 'LV EF');
  ok(
    hits(ef) === 0 && /Hyperdynamic/.test(ef) && /EchoGuide’s own word/.test(ef),
    'LVEF 78: no cell, hyperdynamic labelled EchoGuide’s own'
  );
  ok(
    /rc-mine[^>]*><span class="rc-k2">Women/.test(ef) && /rc-off[^>]*><span class="rc-k2">Men/.test(ef),
    'the study’s sex is the line shown, the other is greyed'
  );
  const la = rowOf(withStudy('la-size-1.png', st), 'Maximum LA volume/BSA');
  ok(hits(la) === 2 && /On the boundary: 41\.7 lies between/.test(la), 'LAVI 41.7: between two ranges, value not written out in full');
  const cr = withStudy('mitral-regurgitation-1.jpg', study(Object.assign({ lvidd: 6.2 }, VALS[2][0]), 'F'));
  ok(
    (cr.match(/rc-met">Met</g) || []).length === 1 && /Met, not counted<\/span>Enlarged LV/.test(cr),
    'MR criteria: met, and met but not counted'
  );
  ok(/Not graded/.test(cr), 'MR: the calculator’s “not graded” result is on the criteria card');
  const small = study(VALS[3][0], 'M'),
    lv = rowOf(withStudy('lv-size-and-function-1.png', small), 'LV diastolic diameter');
  ok(hits(lv) === 0 && /EchoGuide treats a small LV as normal/.test(lv), 'a small LV: no cell marked, EchoGuide’s reading said');
  ok(/class="rc-path"><th scope="row">IVC &lt;2\.1cm, &gt;50%/.test(withStudy('ivc-dimensions-1.png', small)), 'IVC: the row of the table');
  const ao = withStudy('aorta-size-1.png', small);
  ok(
    hits(ao) === 0 && /Mildly dilated/.test(ao) && /EchoGuide’s own bands/.test(ao),
    'aorta: no cell marked, the calculator’s sentence with its bands labelled'
  );
  const none = study(VALS[4][0], null),
    lvn = withStudy('lv-size-and-function-1.png', none);
  ok(hits(lvn) === 0 && /Sex is needed/.test(rowOf(lvn, 'LV diastolic diameter')), 'no sex: sex-specific rows are not placed');
  const con = rowOf(
    withStudy('lv-size-and-function-1.png', study({ bsa: 1.98, lvedv: 200 }, 'M', { contrast: true })),
    'LV diastolic volume/BSA'
  );
  ok(
    hits(con) === 0 && /Dilated LV/.test(con) && /contrast cut-off/i.test(con),
    'contrast: compared with the contrast cut-off, no cell of the table'
  );
}
{
  // LV geometry: the quadrant
  const g = withStudy('lv-size-and-function-2.jpg', study(VALS[0][0], 'M'));
  ok(hits(g) === 1 && /class="rc-hit">Eccentric hypertrophy/.test(g), 'LV geometry: the quadrant the calculator gave');
  ok(
    hits(withStudy('lv-size-and-function-2.jpg', study({ lvidd: 5, lvpwd: 1.2 }, 'M'))) === 0,
    'LV geometry: not placed without the mass index'
  );
}
{
  // the diastolic chart: the rows are found by the words they start with, and the path is the calculator's
  const D = rule('diastology_2025').printed.map(p => p[0]);
  for (const s of [
    'Step 1',
    'Step 2',
    'Diastolic dysfunction present',
    'Grading variable 1',
    'Grading variable 2',
    'Grading variable 3',
    'All normal',
    'Reduced e′ only',
    'TR/PASP only',
    '3 of the above',
    'LAP markers',
    'Increased LAP',
    'Except in'
  ])
    ok(D.filter(x => x.startsWith(s)).length === 1, `diastology: one row starts “${s}”`);
  const path = h => [...h.matchAll(/<tr class="rc-path"><th scope="row">([^<]*)/g)].map(m => m[1].slice(0, 12));
  const dia = (v, sex) => withStudy('lv-diastology-1.jpg', study(v, sex || 'M'));
  const two = dia(VALS[1][0]);
  ok(
    path(two).join('|') === 'Diastolic dy|TR/PASP only|LAP markers|Increased LA',
    'diastology: two abnormal → LAP markers → increased LAP: ' + path(two).join('|')
  );
  ok(
    /Grade 2 \(mild\/moderately increased LAP\)/.test(two) && (two.match(/rc-met">Yes</g) || []).length === 3,
    'diastology: grade and the Yes marks'
  );
  const normal = dia({ e_sept: 9, e_lat: 12, mv_e: 70, mv_a: 60, lavi: 28 });
  ok(
    path(normal).join('|') === 'Diastolic dy' && /Normal diastolic function/.test(normal),
    'diastology: not present → normal, no chart row'
  );
  const three = dia({ e_sept: 5, e_lat: 6, mv_e: 100, mv_a: 40, trv: 3.1, lavi: 40 });
  ok(
    path(three).join('|') === 'Diastolic dy|3 of the abo|Increased LA' && /Grade 3/.test(three),
    'diastology: three abnormal → Grade 3: ' + path(three).join('|')
  );
  const eonly = dia({ e_sept: 5, e_lat: 6, mv_e: 50, mv_a: 80, lavi: 30, trv: 2.4 });
  ok(
    path(eonly).join('|') === 'Diastolic dy|Reduced e′ o' && /Grade 1/.test(eonly),
    'diastology: reduced e′ only, E/A ≤0.8 → Grade 1: ' + path(eonly).join('|')
  );
  const af = dia({ e_sept: 5, e_lat: 6, mv_e: 100, mv_a: 40, trv: 3.1, lavi: 40, rhythm_af: 1 });
  ok(
    path(af).join('|') === 'Except in' && /Atrial fibrillation/.test(af) && /Not graded/.test(af),
    'diastology: an exclusion marks only “Except in”: ' + path(af).join('|')
  );
  ok(!/rc-study/.test(dia({ lvidd: 5 })), 'diastology: no diastolic measurements, no study on the card');
}
// no script or event attribute can come out of a card, with or without a study
ok(!Object.values(card).some(h => /<script|\son\w+=/i.test(h)), 'no script or event attribute in any card');
for (const [values, sex] of VALS) {
  const st = study(values, sex);
  ok(!files.some(f => /<script|\son\w+=/i.test(withStudy(f, st))), 'no script or event attribute in any card with a study');
}
console.log(bad ? `${bad} of ${n} reference card checks FAILED` : `all ${n} reference card checks pass (${figs.size} figures)`);
process.exit(bad ? 1 : 0);
