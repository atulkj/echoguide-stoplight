// Tests for calc/matching.js (matching unread sentences; Atul, Dec 2, 2026). Run: node calc/matching.test.js
// The sentences are made up (or Atul's own template wording), never from a patient report.
const assert = require('assert');
const M = require('./matching.js'), RT = require('./reporttext.js'), R2 = require('./reader2/reader.js');
let n = 0;
const t = (name, f) => { f(); n++; };
const labels = s => M.suggest(s, '').statements.map(M.label);
// what the page shows for one sentence: read whole if the reader can, else what is suggested for it (a newer reader needs fewer suggestions)
const shown = s => { const o = R2.read(s); return o.rest.length ? labels(s) : o.reply.statements.map(M.label); };

t('a suggestion rests on words written in the sentence; no grade is added', () => {
  assert.deepStrictEqual(labels('Dilated right atrial size [45m/m²].'), ['RA size · Dilated (no grade written)']);
  assert.deepStrictEqual(shown('The right ventricle appears mildly enlarged on subcostal views.'), ['RV size · Mildly dilated']);
  const g = M.suggest('Dilated right atrial size [45m/m²].', '');
  assert.ok(g.words.length >= 2, 'the words it rests on are returned for highlighting');
});
t('a range keeps both of its ends (Atul, Dec 25)', () => {
  assert.deepStrictEqual(shown('Mildly to moderately dilated left atrium on subcostal views.'), ['LA size · Mildly to moderately dilated']);
  assert.deepStrictEqual(shown('Moderate to severe left ventricular hypertrophy.'), ['LV wall thickness · Moderate to severe hypertrophy']);
  const text = 'The left atrium looks mildly to moderately dilated.', v = M.build(text, [{ d: 'la_size', v: 'moderate', lo: 'mild' }], text);
  assert.deepStrictEqual(v.statements.map(x => [x.v, x.lo]), [['moderate', 'mild']]);
  // a milder end that is not one step below the grade, or on a finding that has none, is not kept
  for (const x of [{ d: 'la_size', v: 'severe', lo: 'mild' }, { d: 'la_size', v: 'dilated', lo: 'mild' }, { d: 'peri_eff', v: 'moderate', lo: 'mild' }])
    assert.strictEqual(M.build(text, [x], text).statements[0].lo, undefined);
});
t('numbers are blanked for a second try', () => {
  assert.deepStrictEqual(shown('Moderately dilated left atrium measuring 45 mL/m2 by biplane.'), ['LA size · Moderately dilated']);
});
t('a guard word stops the suggestion', () => {
  const g = M.suggest('Possible small mobile echodensity on the aortic valve.', '');
  assert.strictEqual(g.statements.length, 0); assert.strictEqual(g.why, 'guard');
});
t('a passed-over word that can turn the meaning stops the suggestion', () => {
  const g = M.suggest('Mild aortic regurgitation, previously moderate.', '');
  assert.strictEqual(g.statements.length, 0); assert.strictEqual(g.why, 'turn');
});
t('nothing known → nothing suggested', () => {
  const g = M.suggest('The quick brown fox.', '');
  assert.strictEqual(g.statements.length, 0); assert.strictEqual(g.why, 'none');
});
t('read() itself is unchanged by the loose mode', () => {
  assert.strictEqual(R2.read('Dilated right atrial size [45m/m²].').rest.length, 1);
  assert.strictEqual(R2.tokens('quick brown fox'), null);
  assert.ok(Array.isArray(R2.tokens('quick brown fox', true)));
});
t('every choice in the list is a valid statement in the shared vocabulary', () => {
  let k = 0;
  for (const [, groups] of M.CHOICES) for (const [, list] of groups) for (const o of list) {
    const text = 'Some sentence here.';
    const v = RT.validate({ statements: [Object.assign({}, o.st, { q: 'Some sentence here' })] }, text);
    assert.strictEqual(v.statements.length, 1, `${JSON.stringify(o.st)} dropped: ${JSON.stringify(v.dropped)}`);
    assert.ok(!/ · [a-z_]+$/.test(M.label(o.st)) || /As written/.test(o.l), `label for ${JSON.stringify(o.st)}: ${M.label(o.st)}`);
    k++;
  }
  assert.ok(k > 80);
});
t('build() quotes the whole sentence, marks it as the user\'s, and keeps only numbers written there', () => {
  const text = '[ATRIA]\nDilated right atrial size [45m/m²]. Normal left atrial size.';
  const v = M.build('Dilated right atrial size [45m/m²].', [{ d: 'ra_size', v: 'dilated' }, { d: 'aorta', v: 'mild', level: 'root', n: [99] }], text);
  assert.strictEqual(v.statements.length, 1);
  assert.strictEqual(v.statements[0].by, 'user');
  assert.strictEqual(v.statements[0].q, 'Dilated right atrial size [45m/m²]');
  assert.strictEqual(v.statements[0].section, 'ATRIA');
  assert.strictEqual(v.dropped.length, 1);
});
// Dec 7, 2026 (Gemini review; Atul: "Do 1 and 2"): a negation or hedge the loose reading passed over must stop the suggestion.
// Before the fix "LV systolic function is not reduced." was offered as Reduced and "There is not severe aortic stenosis." as Severe.
t('a passed-over "not", "non", "no longer" or hedge word stops the suggestion', () => {
  for (const s of ['LV systolic function is not reduced.', 'There is not severe aortic stenosis.', 'The left ventricle is not severely dilated.', 'The mitral valve is not stenotic.',
    'Probably moderate mitral regurgitation.', 'Possibly moderate mitral regurgitation.', 'Moderate mitral regurgitation is no longer present.', 'The left ventricle isn\'t severely dilated.',
    'Possibly qqq dilated left atrium.', 'Suspected moderate aortic stenosis.', 'Mildly non-dilated left ventricle.', 'Left ventricular systolic function is never reduced.']) {
    const g = M.suggest(s, '');
    assert.deepStrictEqual(g.statements, [], 'no suggestion for: ' + s + ' → ' + JSON.stringify(g.statements));
  }
  for (const w of ['not', 'non', 'never', 'probably', 'possibly', 'longer', 'borderline', "isn't"]) assert.ok(M.TURN.test(w), w + ' is a turning word');
});
t('"not dilated" is read by the built-in reader as normal size, so it is no longer an unread sentence offered as Dilated', () => {
  for (const [s, want] of [['The left ventricle is not dilated.', 'lv_size'], ['The right ventricle is not dilated.', 'rv_size'], ['The left atrium is not enlarged.', 'la_size'], ['The aortic root is not dilated.', 'aorta'], ['Non-dilated left ventricle.', 'lv_size']]) {
    const o = R2.read(s);
    assert.strictEqual(o.rest.length, 0, 'read: ' + s);
    assert.deepStrictEqual(o.reply.statements.map(x => [x.d, x.v]), [[want, 'normal']], s);
    assert.ok(!M.suggest(s, '').statements.some(x => x.v !== 'normal'), 'never the opposite: ' + s);
  }
});
// Gemini's prosthesis examples did not reproduce; kept as tests so they stay that way
t('a prosthesis sentence with an unknown word gives no suggestion', () => {
  for (const s of ['Bioprosthetic zzz aortic valve with moderate regurgitation.', 'Mechanical qqq mitral valve, mild mitral regurgitation.', 'S/p TAVR qqq with mild aortic regurgitation.'])
    assert.deepStrictEqual(M.suggest(s, '').statements, [], s);
});
console.log(`matching: ${n} tests passed`);
