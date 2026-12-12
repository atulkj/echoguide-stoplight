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
// no script or event attribute can come out of a card
ok(!Object.values(card).some(h => /<script|\son\w+=/i.test(h)), 'no script or event attribute in any card');
console.log(bad ? `${bad} of ${n} reference card checks FAILED` : `all ${n} reference card checks pass (${figs.size} figures)`);
process.exit(bad ? 1 : 0);
