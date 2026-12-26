// follow() in calc/reporttext.js: does a box still hold the report that was checked? One patient's edits must never pass to the next
// report, however alike the two are (Dec 25, 2026). Every report here is made up. Run: node calc/reporttext.test.js
const RT = require('./reporttext.js');
let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', m);
  }
};
const A =
  'The left ventricle is normal in size. Mildly reduced left ventricular systolic function. The left atrium is normal in size. No aortic stenosis.';
const B = A.replace('Mildly', 'Moderately'); // the next patient's report, written from the same template: one word differs

// a box with a checked report in it, changed the way a reader does it: every step is one change of the box
function box(checked) {
  const f = RT.follow(checked);
  let v = checked;
  const set = (t, how) => {
    v = t;
    f.change(t, how);
  };
  return {
    type(from, to, words) {
      [...words].forEach((c, i) => set(i ? v.slice(0, from + i) + c + v.slice(from + i) : v.slice(0, from) + c + v.slice(to)));
      return this;
    },
    cut(from, to) {
      set(v.slice(0, from) + v.slice(to));
      return this;
    },
    // one insertion over the selected part: a paste, or dictation software
    put(from, to, words) {
      f.replace(from, to);
      set(v.slice(0, from) + words + v.slice(to));
      return this;
    },
    // 'back' = Ctrl+Z or Ctrl+Y brought t, 'unseen' = a program wrote t, 'page' = the page itself took something out
    now(t, how) {
      set(t, how);
      return this;
    },
    text: () => v,
    same: () => f.same()
  };
}
const at = A.indexOf('Mildly'),
  all = A.length;
ok(box(A).same(), 'nothing changed: the same report');
ok(
  box(A)
    .type(at, at + 6, 'Moderately')
    .same(),
  'one word corrected: the same report'
);
ok(
  box(A).type(0, 0, 'Technically difficult study. ').type(all, all, ' Trace mitral regurgitation.').same(),
  'sentences added: the same report'
);
ok(box(A).cut(0, 38).same(), 'one sentence of four taken out: the same report');
ok(!box(A).type(0, all, B).same(), 'another report typed over the selected text');
ok(!box(A).cut(0, all).type(0, 0, B).same(), 'the box emptied, then another report typed');
const again = box(A).cut(0, all).type(0, 0, A);
ok(again.text() === A && !again.same(), 'the same words typed for the next patient are still another report');
ok(
  !box(A)
    .put(0, all - 21, B.slice(0, -21))
    .same(),
  'pasted over all but the last sentence, from the same template'
);
ok(box(A).put(0, 37, 'The left ventricle is mildly dilated.').same(), 'one sentence pasted over: the same report');
ok(!box(A).put(0, all, B).same(), 'another report put over the selected one in one go, from the same template');
ok(!box(A).put(0, all, A).same(), 'also when it has the same words');
{
  // the next report typed below the last one, which is then deleted a sentence at a time
  const x = box(A).type(all, all, '\n' + B);
  ok(x.same(), 'typed below the last report: nothing was taken out yet');
  while (x.text() !== B) x.cut(0, Math.min(40, x.text().length - B.length));
  ok(!x.same(), 'and then the last report deleted in pieces');
}
ok(box(A).cut(0, all).now(A, 'back').same(), 'deleted by mistake and brought back with Ctrl+Z');
ok(!box(A).cut(0, all).now(A.slice(0, 40), 'back').same(), 'only a part brought back');
{
  const x = box(A).type(all - 19, all - 17, 'Mild'),
    edited = x.text();
  ok(x.cut(0, 100).now(edited, 'back').same(), 'a word corrected, most of it deleted by mistake, brought back with Ctrl+Z');
  ok(!x.put(0, edited.length, B).now(edited, 'back').now(B, 'back').same(), 'another report, Ctrl+Z, and Ctrl+Y brings it again');
  ok(x.now(edited, 'back').same(), 'and Ctrl+Z once more is the checked report');
}
ok(!box(A).now(B, 'unseen').same(), 'a program wrote in the box, and nothing told what it replaced: another report');
ok(
  box(A)
    .now(A + ' Trace mitral regurgitation.', 'unseen')
    .same(),
  'a program only added a sentence: the same report'
);
{
  const wide = 'Compared with 2024-03-05.  ' + A.replace(/\. /g, '.  ');
  ok(box(wide).now(A, 'page').same(), 'the page took out a date and the double spaces: the same report');
  ok(!box(wide).put(0, wide.length, wide).now(A, 'page').same(), 'but not when another report was put in before');
}
ok(!box('Normal LV size.').cut(0, 15).same() && box('LVEF 35 %').type(5, 7, '40').same(), 'short texts follow the same rule');

console.log(bad ? `${bad} of ${n} checks on a followed box FAILED` : `all ${n} checks on a followed box pass`);
process.exit(bad ? 1 : 0);
