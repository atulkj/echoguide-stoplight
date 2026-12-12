/* EchoGuide's own visit counter, browser side (Atul, Dec 1, 2026). Loaded by the main page and Echo Stoplight as its own
   file (inlined only into the private stats page) by src/build.py; the server side is netlify/functions/hit.mjs, the totals are shown at /stats/.
   The browser keeps a few dates in its own storage (first visit, the weeks it was active, the last active day and month)
   and sends only yes/no answers worked out from them ("first visit this week", "came back after an earlier week").
   No visitor id, no date, nothing typed or pasted is ever sent.
   ?me marks a browser as Atul's (his use is counted apart; ?me=off undoes it; opening the stats page with the key does
   the same). ?via=<group> remembers the invite group of a coded link (first one wins; groups only, never a person). */
var EchoCount = (function () {
  var VIA = ['residents', 'fellows', 'sonographers', 'cardiologists', 'colleagues', 'test']; // same list in hit.mjs
  var USE = { check: 1, calc: 1 }; // using the tool, not just visiting
  var LIVE = /^(www\.)?echoguide\.ca$|^echoguideline\.netlify\.app$/;
  var KEY = 'echoguide.count',
    ME = 'echoguide.me';
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch (e) {
      return null;
    }
  }
  function today(now) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      now || new Date()
    );
  }
  function shift(day, n) {
    var d = new Date(day + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function weekOf(day) {
    return shift(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7));
  } // its Monday
  function load() {
    try {
      var s = JSON.parse(ls(KEY) || '{}');
      return s && typeof s === 'object' ? s : {};
    } catch (e) {
      return {};
    }
  }
  function isMe() {
    return ls(ME) === '1';
  }
  function mark(on) {
    ls(ME, on ? '1' : null);
  }

  // The yes/no answers for one event, updating the browser's own record `s` in place. `before`: the page knew this browser
  // had visited before this counter existed (Stoplight's "visited" flag). Pure apart from `s`, so it can be tested.
  function step(s, page, e, now, before) {
    var day = today(now),
      wk = weekOf(day),
      mo = day.slice(0, 7),
      P = (s[page] = s[page] || {}),
      a = {};
    var first = !P.f && !before;
    if (!P.f) P.f = before ? 'earlier' : day;
    if (P.d !== day) {
      a.d = true;
      P.d = day;
    }
    var w = Array.isArray(P.w) ? P.w.slice() : [];
    if (w.indexOf(wk) < 0) {
      a.w = true;
      a.ret = w.length > 0 || P.f === 'earlier' || P.f < wk; // active in an earlier week
      var prev = 0;
      for (var i = 1; i <= 3; i++) if (w.indexOf(shift(wk, -7 * i)) >= 0) prev++;
      a.reg = prev >= 2; // active in 3 of the last 4 weeks, this one included
      w.push(wk);
      P.w = w.slice(-8);
    }
    if (P.m !== mo) {
      a.m = true;
      P.m = mo;
      a.coh = P.f === 'earlier' ? 'earlier' : P.f.slice(0, 7);
    } // month of first visit
    if (USE[e]) {
      if (P.ud !== day) {
        a.ud = true;
        P.ud = day;
      }
      if (P.uw !== wk) {
        a.uw = true;
        P.uw = wk;
      }
    }
    return { a: a, first: first };
  }

  var sent = []; // off the live site, what would have been sent (for tests and previews)
  function hit(page, e, x) {
    try {
      var s = load(),
        r = step(s, page, e, new Date(), page === 'stoplight' && ls('echoguide.slVisited') === '1');
      ls(KEY, JSON.stringify(s));
      var who = isMe() ? 'me' : VIA.indexOf(s.via) >= 0 ? 'inv' : 'org';
      var body = { p: page, e: e, who: who, a: r.a };
      if (who === 'inv') body.via = s.via;
      if (e === 'view') {
        body.first = r.first;
        body.device = matchMedia('(max-width:899px)').matches ? 'phone' : 'desktop';
        try {
          body.ref = document.referrer ? new URL(document.referrer).hostname : '';
        } catch (err) {
          body.ref = '';
        }
      }
      for (var k in x || {}) body[k] = x[k];
      if (!LIVE.test(location.hostname)) {
        sent.push(body);
        return;
      }
      fetch('/api/hit', {
        method: 'POST',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
      }).catch(function () {});
    } catch (err) {}
  }

  // ?me / ?me=off / ?via=<group>, then tidy the address bar
  try {
    var u = new URL(location.href),
      q = u.searchParams,
      changed = false; // searchParams only to read
    if (q.has('me')) {
      mark(q.get('me') !== 'off');
      q.delete('me');
      changed = true;
    }
    if (q.has('via')) {
      var v = (q.get('via') || '').toLowerCase(),
        s0 = load();
      if (VIA.indexOf(v) >= 0 && !s0.via) {
        s0.via = v;
        ls(KEY, JSON.stringify(s0));
      }
      q.delete('via');
      changed = true;
    }
    if (changed) {
      // drop only these two, leaving other parameters exactly as written (e.g. ?calc)
      var rest = location.search
        .slice(1)
        .split('&')
        .filter(function (x) {
          return x && !/^(me|via)(=|$)/i.test(x);
        })
        .join('&');
      history.replaceState(history.state, '', u.pathname + (rest ? '?' + rest : '') + u.hash);
    }
  } catch (e) {}

  return { hit: hit, mark: mark, isMe: isMe, step: step, weekOf: weekOf, today: today, sent: sent, VIA: VIA };
})();
