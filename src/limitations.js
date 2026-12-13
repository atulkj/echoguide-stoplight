// Conventions and known limits page (echoguide.ca/limitations/): the search box and the filter buttons. The entries are
// in the page as written by src/build.py, so the page reads the same with this script off. Nothing is saved or sent.
(function () {
  'use strict';
  const grid = document.getElementById('lmGrid');
  const tools = document.getElementById('lmTools');
  if (!grid || !tools) return;
  const cards = Array.from(grid.querySelectorAll('.e'));
  const chips = Array.from(document.querySelectorAll('#lmChips button'));
  const search = document.getElementById('lmSearch');
  const none = document.getElementById('lmNone');
  const state = { kind: '', area: '', q: '' };
  tools.hidden = false;

  function apply() {
    const q = state.q.trim().toLowerCase();
    let shown = 0;
    cards.forEach(function (c) {
      const ok =
        (!state.kind || c.dataset.kind === state.kind) &&
        (!state.area || c.dataset.area === state.area) &&
        (!q || c.textContent.toLowerCase().indexOf(q) !== -1);
      c.hidden = !ok;
      if (ok) shown++;
    });
    none.hidden = shown !== 0;
    chips.forEach(function (b) {
      const on =
        b.dataset.all !== undefined
          ? !state.kind && !state.area
          : b.dataset.kind !== undefined
            ? b.dataset.kind === state.kind
            : b.dataset.area === state.area;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function reset() {
    state.kind = '';
    state.area = '';
    state.q = '';
    search.value = '';
    apply();
  }
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.dataset.all !== undefined) {
        state.kind = '';
        state.area = '';
      } else if (b.dataset.kind !== undefined) {
        state.kind = state.kind === b.dataset.kind ? '' : b.dataset.kind;
        state.area = '';
      } else {
        state.area = state.area === b.dataset.area ? '' : b.dataset.area;
        state.kind = '';
      }
      apply();
    });
  });
  search.addEventListener('input', function () {
    state.q = search.value;
    apply();
  });
  document.getElementById('lmClear').addEventListener('click', function (ev) {
    ev.preventDefault();
    reset();
  });
  // a link to one entry (…/limitations/#C13) always shows that entry
  window.addEventListener('hashchange', function () {
    const t = document.getElementById(location.hash.slice(1));
    if (t && t.hidden) {
      reset();
      t.scrollIntoView();
    }
  });
  apply();
})();
