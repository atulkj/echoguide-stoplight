// EchoGuide looks (Atul, Dec 8, 2026): Graphite (dark, the default) or Paper (light). The colours are in src/look.css; this file
// only sets <html data-look="paper"> from the visitor's choice, remembered in this browser (echoguide.look), and adds the
// header's Look button. Loaded in the head of the page so the page is drawn once, in the chosen look. Nothing is sent.
(function () {
  'use strict';
  const KEY = 'echoguide.look';
  const get = () => {
    try {
      return localStorage.getItem(KEY) === 'paper' ? 'paper' : 'graphite';
    } catch (e) {
      return 'graphite';
    }
  };
  const meta = () => document.querySelector('meta[name="theme-color"]');
  function apply(look) {
    if (look === 'paper') document.documentElement.setAttribute('data-look', 'paper');
    else document.documentElement.removeAttribute('data-look');
    const m = meta();
    if (m) m.setAttribute('content', look === 'paper' ? '#ffffff' : '#131315');
    document.querySelectorAll('[data-looktoggle]').forEach(label);
  }
  // The button is an icon (Atul, Dec 8, 2026): a sun in Graphite (switch to the light look), a moon in Paper (switch to the dark one).
  const SUN =
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/></svg>';
  const MOON =
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z"/></svg>';
  function label(b) {
    const paper = get() === 'paper';
    b.innerHTML = paper ? MOON : SUN;
    b.title = paper ? 'Switch to the dark look (Graphite)' : 'Switch to the light look (Paper)';
    b.setAttribute('aria-label', b.title);
  }
  function set(look) {
    try {
      if (look === 'paper') localStorage.setItem(KEY, 'paper');
      else localStorage.removeItem(KEY);
    } catch (e) {}
    apply(look);
  }
  apply(get());
  function button() {
    const nav = document.querySelector('header.top nav') || document.querySelector('[data-looknav]');
    if (!nav || nav.querySelector('[data-looktoggle]')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lookbtn';
    b.setAttribute('data-looktoggle', '');
    label(b);
    b.addEventListener('click', () => set(get() === 'paper' ? 'graphite' : 'paper'));
    nav.appendChild(b);
    apply(get());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', button);
  else button();
  window.addEventListener('storage', e => {
    if (e.key === KEY) apply(get());
  });
  window.EchoLook = { get, set };
})();
