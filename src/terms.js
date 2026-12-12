/* Terms of use (Atul, Nov 26, 2026): a disclaimer that must be agreed before using the calculator (main page) or Echo
   Stoplight. Asked once per browser session: agreement is a session cookie (no expiry date), so it lasts until the browser
   is closed and is shared by every echoguide.ca page and tab. Changing the wording: bump VERSION so everyone agrees again.
   EchoTerms.agreed() · EchoTerms.open() · EchoTerms.gate(el) (block use of el until agreed) · EchoTerms.onAgree(fn) */
(function () {
  const VERSION = '7',
    NAME = 'eg_terms'; // 7: Dec 9, 2026 (follows Health Canada's four criteria more closely: works only on what you enter, shows what was left out, does not acquire or analyze images or signals, does not replace clinical judgement); 6: Dec 8, 2026 (intended use described: reference calculator and consistency check; "not intended for clinical use" removed; your institution's rules apply); 5: Dec 2, 2026 (AI analysis turned off: nothing is sent); 4: Dec 1, 2026 ("phrase library" reworded "built-in reader"); 3: Nov 29, 2026 (who it is for, beta, AI retention, governing law)
  // Where the browser keeps no cookie (a copy of the page opened as a local file), the agreement is kept in the tab's
  // sessionStorage instead, for the same length of time; on echoguide.ca the cookie is used and this is never written.
  const local = () => {
    try {
      return sessionStorage.getItem(NAME) === VERSION;
    } catch (err) {
      return false;
    }
  };
  let mem = false;
  const agreed = () => mem || document.cookie.split(/;\s*/).includes(NAME + '=' + VERSION) || local();
  const waiting = [];
  const css = `#egTerms{position:fixed;inset:0;z-index:2147483000;background:var(--scrim);display:flex;align-items:center;justify-content:center;padding:16px}
#egTerms[hidden]{display:none}
#egTerms .tcard{background:var(--card);color:var(--ink);border:1px solid var(--line-2);border-radius:14px;max-width:620px;width:100%;max-height:92vh;overflow:auto;padding:22px 24px;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5)}
#egTerms h2{margin:0 0 10px;font-size:20px}
#egTerms p{margin:0 0 10px}
#egTerms ul{margin:0 0 14px;padding-left:20px}
#egTerms li{margin:0 0 8px}
#egTerms a{color:var(--accent)}
#egTerms .tbtns{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:6px}
#egTerms button{font:inherit;font-weight:600;border-radius:8px;padding:11px 20px;min-height:44px;cursor:pointer}
#egTerms .tcard:focus{outline:none}
#egTerms .tbtns{position:sticky;bottom:-22px;background:var(--card);padding:10px 0 14px;margin-bottom:-14px}
#egTerms .tok{background:var(--hi);color:var(--on-hi);border:1px solid var(--hi)}
#egTerms .tno{background:transparent;color:var(--ink);border:1px solid var(--line-2)}`;
  const html = `<div class="tcard" role="dialog" aria-modal="true" aria-labelledby="egTermsH">
<h2 id="egTermsH">Before you use EchoGuide</h2>
<p>EchoGuide is a reference for health professionals trained in echocardiography: the original ASE reference tables, a calculator for standard echo formulas, and Echo Stoplight.</p>
<p>Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography. It works only on the measurements and report text you enter. It grades the measurements against published reference tables and flowcharts, mainly those of the American Society of Echocardiography, and a small number of EchoGuide’s own conventions, each labelled where it is used. It then flags where the report text differs from those grades. Each result shows the measurements used, what was left out or could not be graded, and a link to the table or flowchart applied, so you can review the basis yourself and rely on your own judgement.</p>
<ul>
<li><b>What it does not do.</b> EchoGuide does not acquire or analyze images or signals, and does not recommend tests or treatment. A grade is the published criteria applied to the numbers entered, not a diagnosis. It supports your review and does not replace your clinical judgement.</li>
<li><b>You remain responsible.</b> The reporting physician remains responsible for the report and for all clinical decisions.</li>
<li><b>Beta, and not reviewed by a regulator.</b> EchoGuide is in beta testing. It has not been reviewed or licensed by Health Canada or any other regulator, and it can make mistakes: check results against the original guideline images and your own measurements.</li>
<li><b>Your institution’s rules apply.</b> Use EchoGuide with patient reports only as your institution permits.</li>
<li><b>Do not enter patient identifiers.</b> Enter only measurements and report text, with identifiers removed: no names, dates of birth, health card or record numbers, addresses, or anything else that could identify a patient.</li>
<li><b>We don’t store your data.</b> Measurements and report text are read and graded in your browser and are never sent or kept. <a href="/stoplight/privacy/" target="_blank" rel="noopener">Privacy</a></li>
<li><b>No liability.</b> EchoGuide is provided “as is”, without warranty of any kind. To the extent the law allows, its authors accept no liability for any loss or harm arising from its use or from reliance on its results. These terms are governed by the laws of Ontario, Canada.</li>
</ul>
<p style="font-size:13px;color:var(--muted)">Terms version 7 · December 9, 2026</p>
<div class="tbtns"><button type="button" class="tno" data-tno></button><button type="button" class="tok" data-tok>I agree</button></div>
</div>`;
  let box = null,
    leave = 'Not now',
    onLeave = null,
    prevFocus = null;
  function build() {
    if (box) return;
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    box = document.createElement('div');
    box.id = 'egTerms';
    box.hidden = true;
    box.innerHTML = html;
    document.body.appendChild(box);
    box.querySelector('[data-tno]').textContent = leave;
    box.addEventListener('click', e => {
      if (e.target.closest('[data-tok]')) {
        document.cookie = NAME + '=' + VERSION + '; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
        if (!agreed()) {
          mem = true; // the cookie was not kept
          try {
            sessionStorage.setItem(NAME, VERSION);
          } catch (err) {}
        }
        box.hidden = true;
        if (prevFocus && prevFocus.focus) prevFocus.focus();
        while (waiting.length) {
          try {
            waiting.shift()();
          } catch (err) {}
        }
      } else if (e.target.closest('[data-tno]')) {
        box.hidden = true;
        if (onLeave) onLeave();
      }
    });
    box.addEventListener('keydown', e => {
      // keep the keyboard inside the dialog
      if (e.key !== 'Tab') return;
      const b = [...box.querySelectorAll('a,button')],
        i = b.indexOf(document.activeElement);
      if (i < 0) {
        e.preventDefault();
        b[e.shiftKey ? b.length - 1 : 0].focus();
        return;
      }
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        b[b.length - 1].focus();
      } else if (!e.shiftKey && i === b.length - 1) {
        e.preventDefault();
        b[0].focus();
      }
    });
  }
  function open() {
    build();
    prevFocus = document.activeElement;
    box.hidden = false;
    const card = box.querySelector('.tcard');
    card.setAttribute('tabindex', '-1');
    card.focus({ preventScroll: true });
    card.scrollTop = 0;
  } // Nov 29: open at the top (focusing “I agree” scrolled a phone past the heading)
  // block any use of el (click, typing, pasting, focus) until agreed; the first attempt opens the terms
  function gate(el) {
    if (!el) return;
    const stop = e => {
      if (agreed()) return;
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
      if (!box || box.hidden) open();
    };
    for (const t of ['pointerdown', 'mousedown', 'click', 'keydown', 'paste', 'focusin']) el.addEventListener(t, stop, true);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-terms]')) {
      e.preventDefault();
      open();
    }
  }); // "Terms of use" links
  window.EchoTerms = {
    agreed,
    open,
    gate,
    onAgree: fn => {
      if (agreed()) fn();
      else waiting.push(fn);
    },
    setup: o => {
      leave = o.leave || leave;
      onLeave = o.onLeave || null;
    }
  };
})();
