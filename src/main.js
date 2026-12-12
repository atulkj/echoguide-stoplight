/* EchoGuide main page (echoguide.ca): the ASE reference figures viewer (list/cards, filters, search, hover preview, full-size viewer).
   Data (the topics and their figures) comes from js/data/main-data.js, written by src/build.py from data/EchoGuide_References.xlsx.
   Classic script: its top-level names ($, esc, store, open, hidePeek…) are shared with src/tour.js and src/main-calc.js. */
const TOPICS = window.EchoData.topics;
const GROUPS = [
  { id: 'chamber', name: 'Chambers & vessels' },
  { id: 'valve', name: 'Native valves' },
  { id: 'prosthetic', name: 'Prosthetic valves' }
];
const FILTERS = [
  { id: 'all', name: 'All' },
  { id: 'chamber', name: 'Chambers', dot: 'chamber' },
  { id: 'valve', name: 'Native valves', dot: 'valve' },
  { id: 'prosthetic', name: 'Prosthetic', dot: 'prosthetic' },
  { sep: true },
  { id: 'aortic', name: 'Aortic', sub: true },
  { id: 'mitral', name: 'Mitral', sub: true },
  { id: 'tricuspid', name: 'Tricuspid', sub: true },
  { id: 'pulmonic', name: 'Pulmonic', sub: true }
];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  }
};

// Images live in /images (EchoGuide's own copies). A thumbnail that fails falls back once to the full image; otherwise the image is
// marked broken. Listened for here (capture phase) rather than with an inline onerror, so the page needs no inline script (CSP).
document.addEventListener(
  'error',
  e => {
    const el = e.target;
    if (el && el.tagName === 'IMG' && el.hasAttribute('data-fb')) imgErr(el);
  },
  true
);
function imgErr(el) {
  const fb = (el.dataset.fb || '').split('|').filter(Boolean);
  if (fb.length) {
    el.dataset.fb = fb.slice(1).join('|');
    el.src = fb[0];
  } else {
    el.classList.add('broken');
    el.dispatchEvent(new CustomEvent('gone'));
  }
}
function imgTag(im, extra = '', thumb = false) {
  const first = thumb ? im.thumb : im.src;
  const fb = thumb ? im.src : ''; // Dec 4, 2026: only EchoGuide's own copies (no fallback to the publisher's site)
  return `<img src="${esc(first)}" data-fb="${esc(fb)}" alt="" ${extra}>`;
}

let filter = store.get('eg-filter') || 'all';
let view = store.get('eg-view') === 'cards' ? 'cards' : 'list';
const year = r => (r.match(/(19|20)\d\d/) || [''])[0];
const STACK =
  '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" aria-hidden="true"><rect x="7" y="7" width="14" height="14" rx="2"/><path d="M3 17V5a2 2 0 0 1 2-2h12"/></svg>';
let query = '';
let visible = [];

function matches(t) {
  if (filter === 'chamber' || filter === 'valve' || filter === 'prosthetic') {
    if (t.group !== filter) return false;
  } else if (filter !== 'all' && !t.tags.includes(filter)) return false;
  if (!query) return true;
  const hay = (t.name + ' ' + t.tags.join(' ') + ' ' + t.ref + ' ' + t.images.map(i => i.cap).join(' '))
    .toLowerCase()
    .replace(/\bav\b/g, 'aortic av')
    .replace(/\bmv\b/g, 'mitral mv');
  const words = hay.split(/[^a-z0-9]+/);
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every(w => (ABBR[w] ? abbrev(w, t) || words.includes(w) : hay.includes(w)));
}
const ABBR = {
  as: 'aortic stenosis',
  ar: 'aortic regurgitation',
  ai: 'aortic regurgitation',
  ms: 'mitral stenosis',
  mr: 'mitral regurgitation',
  ts: 'tricuspid stenosis',
  tr: 'tricuspid regurgitation',
  pr: 'pulmonic regurgitation',
  pi: 'pulmonic regurgitation',
  ppm: 'prosthetic ppm',
  ivc: 'ivc',
  diastolic: 'diastology',
  diastology: 'diastology',
  ef: 'lv size',
  wma: 'wall segments',
  pvl: 'prosthetic',
  tavr: 'prosthetic av',
  tavi: 'prosthetic av',
  mismatch: 'ppm',
  la: 'la size',
  ra: 'ra size',
  rv: 'rv ',
  lv: 'lv '
};
function abbrev(w, t) {
  return (t.name.toLowerCase() + ' ').includes(ABBR[w]);
}

function renderChips() {
  $('#chips').innerHTML = FILTERS.map(f =>
    f.sep
      ? '<span class="sep" aria-hidden="true"></span>'
      : `<button class="chip${f.sub ? ' sub' : ''}" data-f="${f.id}" aria-pressed="${f.id === filter}">${f.dot ? `<span class="dot d-${f.dot}"></span>` : ''}${esc(f.name)}</button>`
  ).join('');
}
function render() {
  visible = TOPICS.filter(matches);
  document.querySelectorAll('.vt button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === view));
  let h = '';
  if (view === 'list') {
    for (const g of GROUPS) {
      const ts = visible.filter(t => t.group === g.id);
      if (!ts.length) continue;
      h += `<section class="lst"><h2><span class="dot d-${g.id}"></span>${esc(g.name)} <span class="n">${ts.length}</span></h2>`;
      h += ts
        .map(
          t => `<button class="row" data-id="${t.id}" title="${esc(t.ref)}">
        <span class="nm">${esc(t.name)}</span>${t.images.length > 1 ? `<span class="ct" aria-label="${t.images.length} images">${STACK}${t.images.length}</span>` : ''}<span class="yr">${year(t.ref)}</span>
        <svg class="ch" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>`
        )
        .join('');
      h += '</section>';
    }
    if (h) h = `<div class="cols">${h}</div>`;
  } else
    for (const g of GROUPS) {
      const ts = visible.filter(t => t.group === g.id);
      if (!ts.length) continue;
      h += `<section class="grp"><h2><span class="dot d-${g.id}"></span>${esc(g.name)} <span class="n">${ts.length}</span></h2><div class="grid">`;
      h += ts
        .map(
          t => `<button class="card" data-id="${t.id}" aria-label="${esc(t.name)}: open reference table">
      <div class="pv">${t.images.length > 1 ? `<span class="badge"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><rect x="7" y="7" width="14" height="14" rx="2"/><path d="M3 17V5a2 2 0 0 1 2-2h12"/></svg>${t.images.length}</span>` : ''}${imgTag(t.images[0], 'loading="lazy" decoding="async"', true)}</div>
      <div class="cb"><b>${esc(t.name)}</b><small><span class="dot d-${t.group}"></span><span class="lbl">${esc(t.ref)}</span></small></div>
    </button>`
        )
        .join('');
      h += '</div></section>';
    }
  $('#list').innerHTML = h || `<div class="empty">No matches. <a href="#" id="reset">Clear search and filters</a></div>`;
  // re-order visible to match on-screen grouping (used for flipping)
  visible = GROUPS.flatMap(g => visible.filter(t => t.group === g.id));
}

$('#chips').addEventListener('click', e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  filter = b.dataset.f;
  store.set('eg-filter', filter);
  renderChips();
  render();
});
$('#q').addEventListener('input', e => {
  query = e.target.value.trim();
  render();
});
$('#list').addEventListener('click', e => {
  if (e.target.id === 'reset') {
    e.preventDefault();
    filter = 'all';
    query = '';
    $('#q').value = '';
    store.set('eg-filter', 'all');
    renderChips();
    render();
    return;
  }
  const c = e.target.closest('.card,.row');
  if (c) {
    hidePeek();
    open(c.dataset.id, 0, true);
  }
});
document.querySelector('.vt').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  view = b.dataset.v;
  store.set('eg-view', view);
  render();
});

// hover preview in list view (mouse only): fills the space beside the hovered column
const peek = $('#peek'),
  peekImg = peek.querySelector('img'),
  canHover = matchMedia('(hover:hover) and (pointer:fine)').matches;
const PEEK_DELAY = 300,
  GAP = 16,
  EDGE = 12;
let peekId = null,
  peekTimer = null,
  hideTimer = null,
  peekRow = null,
  peekY = 0;
const dims = {};
function hidePeek() {
  clearTimeout(peekTimer);
  clearTimeout(hideTimer);
  peek.classList.remove('on');
  peekId = null;
  peekRow = null;
}
function showPeek(row) {
  const id = row.dataset.id,
    t = TOPICS.find(x => x.id === id),
    im = t.images[0];
  peekId = id;
  peekRow = row;
  const loader = new Image();
  const chain = [im.peek, im.src];
  let k = 0;
  loader.onerror = () => {
    if (++k < chain.length) loader.src = chain[k];
  };
  loader.onload = () => {
    if (peekId !== id) return; // moved on while loading
    dims[id] = [loader.naturalWidth, loader.naturalHeight];
    peekImg.src = loader.src;
    placePeek();
    peek.classList.add('on');
  };
  loader.src = chain[0];
}
function placePeek() {
  if (!peekRow || !dims[peekId]) return;
  const col = peekRow.closest('.lst').getBoundingClientRect();
  const [nw, nh] = dims[peekId];
  const leftSpace = col.left - GAP - EDGE,
    rightSpace = innerWidth - col.right - GAP - EDGE;
  const right = rightSpace >= leftSpace;
  const W = Math.max(right ? rightSpace : leftSpace, 260),
    H = innerHeight - EDGE * 2;
  const k = Math.min(W / nw, H / nh, 1.25);
  const w = Math.round(nw * k),
    h = Math.round(nh * k);
  const L = right ? col.right + GAP : col.left - GAP - w;
  const T = Math.min(Math.max(EDGE, peekY - h / 2), innerHeight - h - EDGE); // centred on the hovered row
  peek.style.width = w + 'px';
  peek.style.height = h + 'px';
  peek.style.transform = `translate(${Math.round(Math.max(EDGE, L))}px,${Math.round(T)}px)`;
}
if (canHover) {
  $('#list').addEventListener('mouseover', e => {
    const r = e.target.closest('.row');
    if (!r || r.dataset.id === peekId) return;
    clearTimeout(hideTimer);
    clearTimeout(peekTimer);
    const rr = r.getBoundingClientRect();
    peekY = rr.top + rr.height / 2;
    if (peek.classList.contains('on'))
      showPeek(r); // already open: switch straight away
    else {
      peekId = null;
      peekTimer = setTimeout(() => showPeek(r), PEEK_DELAY);
    }
  });
  $('#list').addEventListener('mouseout', e => {
    const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.row');
    if (to) return;
    clearTimeout(peekTimer);
    hideTimer = setTimeout(hidePeek, 120);
  });
  addEventListener('scroll', hidePeek, { passive: true });
  addEventListener('resize', hidePeek);
}

/* ---------- viewer ---------- */
const V = $('#viewer'),
  stage = $('#stage');
let seq = [],
  pos = 0,
  pushed = false,
  lastFocus = null;

function buildSeq() {
  const list = visible.length ? visible : TOPICS;
  seq = [];
  list.forEach(t => t.images.forEach((im, i) => seq.push([t, i])));
}
function open(id, imgIdx = 0, push = false) {
  buildSeq();
  let k = seq.findIndex(([t, i]) => t.id === id && i === imgIdx);
  if (k < 0) {
    // topic hidden by current filter: flip through everything instead
    seq = [];
    TOPICS.forEach(t => t.images.forEach((im, i) => seq.push([t, i])));
    k = seq.findIndex(([t, i]) => t.id === id && i === imgIdx);
  }
  if (k < 0) return;
  if (!V.classList.contains('on')) {
    if (window.EchoCount) EchoCount.hit('main', 'figure', { topic: id }); // which ASE figure was opened (counter, Dec 1)
    lastFocus = document.activeElement;
    V.hidden = false;
    requestAnimationFrame(() => V.classList.add('on'));
    document.body.style.overflow = 'hidden';
    if (push && location.hash.slice(1) !== id) {
      history.pushState({ eg: 1 }, '', '#' + id);
      pushed = true;
    }
  }
  show(k);
  $('#vclose').focus({ preventScroll: true });
}
function close(fromPop = false) {
  if (!V.classList.contains('on')) return;
  V.classList.remove('on');
  document.body.style.overflow = '';
  setTimeout(() => {
    if (!V.classList.contains('on')) {
      V.hidden = true;
      stage.innerHTML = '';
    }
  }, 180);
  if (!fromPop) {
    if (pushed) {
      pushed = false;
      history.back();
    } else if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  } else pushed = false;
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
function show(k) {
  pos = Math.max(0, Math.min(seq.length - 1, k));
  const [t, i] = seq[pos],
    im = t.images[i];
  $('#vt').textContent = t.name;
  $('#vref').textContent = t.ref + (t.images.length > 1 ? ` · ${i + 1} of ${t.images.length}` : '');
  $('#vdot').className = 'dot d-' + t.group;
  const L = $('#vlink');
  if (t.url) {
    L.href = t.url;
    L.hidden = false;
  } else L.hidden = true;
  stage.classList.remove('zoom');
  stage.innerHTML = imgTag(im, `alt="${esc(t.name + (im.cap ? ' — ' + im.cap : ''))}"`);
  const img = stage.querySelector('img');
  img.addEventListener('load', () => size(img));
  if (img.complete && img.naturalWidth) size(img);
  img.addEventListener('gone', () => {
    stage.innerHTML = `<div class="msg">This image couldn't be loaded.<br>${t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">Open the guideline</a>` : ''}</div>`;
  });
  $('#thumbs').innerHTML =
    t.images.length > 1
      ? t.images
          .map(
            (m, j) =>
              `<button data-j="${j}" aria-label="Image ${j + 1}${m.cap ? ': ' + esc(m.cap) : ''}" aria-current="${j === i}">${imgTag(m, 'loading="lazy"', true)}</button>`
          )
          .join('')
      : '';
  $('#cap').innerHTML = [
    esc(im.cap || ''),
    im.credit ? (im.url ? `<a href="${esc(im.url)}" target="_blank" rel="noopener">${esc(im.credit)}</a>` : esc(im.credit)) : ''
  ]
    .filter(Boolean)
    .join(' · '); // Atul (Nov 27): attribution for non-ASE figures
  const p = seq[pos - 1],
    n = seq[pos + 1];
  $('#prev').disabled = !p;
  $('#next').disabled = !n;
  $('#prevlab').textContent = p ? (p[0] === t ? 'Previous' : p[0].name) : '';
  $('#nextlab').textContent = n ? (n[0] === t ? 'Next image' : n[0].name) : '';
  if (location.hash.slice(1) !== t.id) history.replaceState(history.state, '', '#' + t.id);
  [seq[pos + 1], seq[pos - 1]].forEach(s => {
    if (s) {
      const m = s[0].images[s[1]];
      const x = new Image();
      x.src = m.src;
    }
  });
}
function size(img) {
  if (!img || !img.naturalWidth) return;
  const pad = window.innerWidth <= 760 ? 16 : 36;
  const W = stage.clientWidth - pad,
    H = stage.clientHeight - pad;
  const nw = img.naturalWidth,
    nh = img.naturalHeight;
  const fit = Math.min(W / nw, H / nh, 1.5); // fit to screen, upscale small images at most 1.5x
  const zoom = Math.max(1, fit * 2); // zoom: native resolution, or 2x the fitted size
  const k = stage.classList.contains('zoom') ? zoom : fit;
  img.style.width = Math.round(nw * k) + 'px';
  img.style.height = Math.round(nh * k) + 'px';
}
window.addEventListener('resize', () => size(stage.querySelector('img')));
const step = d => {
  if (seq[pos + d]) show(pos + d);
};

$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
$('#vclose').onclick = () => close();
$('#thumbs').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const t = seq[pos][0];
  show(seq.findIndex(([x, i]) => x === t && i === +b.dataset.j));
});
stage.addEventListener('click', e => {
  if (e.target.tagName === 'IMG') {
    const img = e.target,
      r = img.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width,
      fy = (e.clientY - r.top) / r.height;
    stage.classList.toggle('zoom');
    size(img);
    if (stage.classList.contains('zoom')) {
      stage.scrollLeft = fx * img.offsetWidth - stage.clientWidth / 2;
      stage.scrollTop = fy * img.offsetHeight - stage.clientHeight / 2;
    }
  } else if (e.target === stage || e.target.classList.contains('msg')) close();
});
V.addEventListener('click', e => {
  if (e.target === V) close();
});

const inv = $('#inv');
function setInv(on) {
  V.classList.toggle('inv', on);
  inv.setAttribute('aria-pressed', on);
  store.set('eg-inv', on ? '1' : '0');
}
inv.onclick = () => setInv(!V.classList.contains('inv'));
setInv(store.get('eg-inv') === '1');

// swipe to flip (only when not zoomed)
let tx = null,
  ty = 0;
stage.addEventListener(
  'touchstart',
  e => {
    if (e.touches.length === 1 && !stage.classList.contains('zoom')) {
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
    } else tx = null;
  },
  { passive: true }
);
stage.addEventListener(
  'touchend',
  e => {
    if (tx === null) return;
    const t = e.changedTouches[0],
      dx = t.clientX - tx,
      dy = t.clientY - ty;
    tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && (!window.visualViewport || visualViewport.scale <= 1.01))
      step(dx < 0 ? 1 : -1);
  },
  { passive: true }
);

document.addEventListener('keydown', e => {
  if (V.classList.contains('on')) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'Tab') {
      // keep focus inside the viewer
      const f = [...V.querySelectorAll('button:not([disabled]),a[href]:not([hidden])')].filter(x => x.offsetParent);
      if (!f.length) return;
      const a = f[0],
        z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    }
    return;
  }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (e.key === '/' && !typing) {
    e.preventDefault();
    $('#q').focus();
  } else if (e.key === 'Escape' && document.activeElement === $('#q')) {
    $('#q').value = '';
    query = '';
    render();
    $('#q').blur();
  } else if (e.key === 'Enter' && document.activeElement === $('#q') && visible.length) {
    open(visible[0].id, 0, true);
  }
});

function fromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  const about = id === 'about';
  $('#about').hidden = !about;
  $('.bar').hidden = about;
  $('#list').hidden = about;
  if ($('#askbar')) $('#askbar').hidden = about;
  if (about) $('#aboutlink').setAttribute('aria-current', 'page');
  else $('#aboutlink').removeAttribute('aria-current');
  document.title = about ? 'About — EchoGuide' : 'EchoGuide — ASE Echo Reference Tables';
  if (about) {
    close(true);
    hidePeek();
    scrollTo(0, 0);
    return;
  }
  const t = TOPICS.find(x => x.id === id);
  if (t) {
    if (!V.classList.contains('on') || seq[pos][0].id !== id) open(id, 0, false);
  } else close(true);
}
window.addEventListener('popstate', fromHash);
window.addEventListener('hashchange', fromHash);
const goHome = e => {
  e.preventDefault();
  if (location.hash) {
    history.pushState(null, '', location.pathname + location.search);
    fromHash();
  }
  scrollTo(0, 0);
};
$('#home').addEventListener('click', goHome);
$('#back').addEventListener('click', goHome);

renderChips();
render();
if (location.hash) fromHash();
