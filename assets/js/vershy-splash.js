/* =====================================================================
   Vershy Property Care — animated splash screen (approved design).

   Loaded ONLY by the tiny inline snippet in <head> of every page, and only
   on the first page of a browser session (sessionStorage "vs-splash-seen").
   The snippet adds <html class="vs-splash-on">, the CSS (#vs-splash-css) and
   this file (async) — so nothing here blocks HTML parsing or rendering.

   Rules (see the approval brief):
   - no artificial delay: the splash fades in only if the page is still
     loading after ~280 ms, and fades out immediately once the page is ready
     (window "load"), whatever stage the animation is at;
   - never waits longer than MAX_WAIT, hides on the first user interaction;
   - pointer-events:none + CSS failsafe (auto-hide after 6 s) — a JS error
     or a failed request can never lock the site;
   - without JavaScript nothing is shown at all.
   ===================================================================== */
(function () {
  'use strict';

  /* ===== THEME SWITCH ======================================================
     'auto' = New Year design from 1 December to 7 January, standard otherwise.
     Put 'xmas' or 'std' here to force one design all year round.          */
  var THEME = 'auto';
  var MAX_WAIT = 3000;      // ms after the splash appears: hide even if "load" never fires
  var APPEAR_AT = 280;      // ms, equals the CSS fade-in delay
  var LATE_LIMIT = 6000;    // ms since navigation start: never start later than this
  var SHOWN_LIMIT = 700;    // ms the page content may already be on screen before we give up
  var SLOW_AT = 600;       // ms: nothing painted yet by now = slow load -> splash is visible from the first frame
  function fcpEntry() { return window.performance && performance.getEntriesByName && performance.getEntriesByName('first-contentful-paint')[0]; }
  function tooLate() {     // the splash covers the loading moment, it never pops up over a visible page
    var t = now(), fcp = window.performance && performance.getEntriesByName && performance.getEntriesByName('first-contentful-paint')[0];
    return t > LATE_LIMIT || !!(fcp && t - fcp.startTime > SHOWN_LIMIT);
  }

  var d = document, root = d.documentElement;
  var now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };
  function off() { root.classList.remove('vs-splash-on'); }

  try {
    if (!root.classList.contains('vs-splash-on')) return;

    var n = new Date(), m = n.getMonth() + 1;
    var theme = THEME === 'xmas' || THEME === 'std' ? THEME
      : ((m === 12 || (m === 1 && n.getDate() <= 7)) ? 'xmas' : 'std');
    root.setAttribute('data-vs-theme', theme);

    var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var css = d.getElementById('vs-splash-css');
    var started = false, done = false, el = null, t0 = 0, instant = false;

    var STAR = '<svg><use href="#vs-sparkle"/></svg>';
    function stars(list) {
      return list.map(function (s) {
        return '<span class="vs-star" style="--x:' + s[0] + '%;--y:' + s[1] + '%;--s:' + s[2] + '%;--d:' + s[3] + 's;--dl:' + s[4] + 's">' + STAR + '</span>';
      }).join('');
    }
    var BULBS = [[10.7,15.2,0,2.4],[14.2,26.8,2,2.9],[21.6,22.8,1,2.6],[30.8,36.0,3,2.5],[20.8,47.4,4,3.3],
                 [29.9,58.6,5,2.7],[41.6,64.2,6,3.0],[43.3,77.0,7,2.6],[10.8,88.8,8,3.2]];
    var HTML =
      '<svg width="0" height="0" style="position:absolute" focusable="false"><defs>' +
        '<radialGradient id="vs-sp-g" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".9"/>' +
          '<stop offset=".35" stop-color="#cfeaff" stop-opacity=".35"/>' +
          '<stop offset="1" stop-color="#9fd4ff" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<symbol id="vs-sparkle" viewBox="-12 -12 24 24"><circle r="11" fill="url(#vs-sp-g)"/>' +
          '<path d="M0-11C.6-3.2 3.2-.6 11 0 3.2.6.6 3.2 0 11-.6 3.2-3.2.6-11 0-3.2-.6-.6-3.2 0-11Z" fill="#fff"/></symbol>' +
      '</defs></svg>' +
      '<div class="vs-splash__glow"></div>' +
      '<div class="vs-snow vs-xmas-only"></div>' +
      '<div class="vs-splash__inner">' +
        '<div class="vs-logo"><div class="vs-logo__float">' +
          '<div class="vs-logo__layer vs-logo__base"></div>' +
          '<div class="vs-logo__layer vs-shine vs-std-only"></div>' +
          '<div class="vs-logo__layer vs-std-only">' +
            stars([[86,14.9,15,3.4,1.4],[69.3,12.8,7,2.8,2.1],[63.3,19.7,6,3.1,2.7],[94.3,23.1,8,3.6,1.9],[40.7,27.9,8,4.2,3.2]]) +
          '</div>' +
          '<div class="vs-logo__layer vs-xmas-only">' +
            BULBS.map(function (b) {
              return '<span class="vs-bulb" style="--x:' + b[0] + '%;--y:' + b[1] + '%;--i:' + b[2] + ';--t:' + b[3] + 's"></span>';
            }).join('') +
            stars([[31.6,25.6,11,3.4,1.6],[38.1,20.1,7,2.9,2.4],[82.8,27.4,11,3.7,2.0],[76.3,35.2,8,3.1,2.9],
                   [64.6,40.1,5,2.7,3.4],[67.6,35.1,5,3.3,2.2],[58.5,61.9,4.5,2.9,3.8],[82.3,42.9,4.5,3.5,4.4]]) +
          '</div>' +
          '<div class="vs-logo__layer vs-ornament vs-xmas-only"></div>' +
        '</div></div>' +
        '<p class="vs-name">Vershy</p>' +
        '<p class="vs-sub"><span>Property Care</span></p>' +
        '<p class="vs-slogan">' +
          '<span lang="pl">Jedna firma. Pełen zakres usług. Zero szukania dalej.</span>' +
          '<span lang="en">One company. A full range of services. No need to look further.</span>' +
          '<span lang="uk">Одна компанія. Повний спектр послуг. Більше не потрібно шукати.</span>' +
          '<span lang="ru">Одна компания. Полный спектр услуг. Больше не нужно искать.</span>' +
        '</p>' +
        '<div class="vs-dots"><i></i><i></i><i></i></div>' +
      '</div>';

    function snow() {
      if (theme !== 'xmas' || reduced) return;
      var box = el.querySelector('.vs-snow');
      var count = Math.min(innerWidth, innerHeight) < 600 ? 26 : 46;
      var flake = '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 4.2L12 6.4l2.5-2.2M9.5 19.8L12 17.6l2.5 2.2"/></g></svg>';
      var frag = d.createDocumentFragment();
      for (var i = 0; i < count; i++) {
        var f = d.createElement('i'), depth = Math.random(), isStar = depth > 0.82;
        f.className = 'vs-flake' + (isStar ? ' is-star' : '');
        if (isStar) f.innerHTML = flake;
        f.style.cssText =
          '--x:' + (Math.random() * 100).toFixed(2) + '%;' +
          '--s:' + (isStar ? 7 + depth * 6 : 2 + depth * 4.5).toFixed(1) + 'px;' +
          '--o:' + (0.35 + depth * 0.5).toFixed(2) + ';' +
          '--b:' + (depth < 0.25 ? 1.2 : 0) + 'px;' +
          '--d:' + (16 - depth * 7 + Math.random() * 4).toFixed(1) + 's;' +
          '--dl:' + (-Math.random() * 18).toFixed(1) + 's;' +
          '--sway:' + ((Math.random() * 2 - 1) * (14 + depth * 26)).toFixed(0) + 'px';
        frag.appendChild(f);
      }
      box.appendChild(frag);
    }

    function remove() {
      off();
      if (el && el.parentNode) el.parentNode.removeChild(el);
      el = null;
    }
    function hide() {
      if (done) return; done = true;
      if (!el) { off(); return; }
      if (!instant && now() - t0 < APPEAR_AT) { remove(); return; }   // not visible yet: no flash
      el.style.opacity = getComputedStyle(el).opacity;         // fade out from where it is now
      el.classList.add('is-leaving');
      setTimeout(remove, reduced ? 350 : 700);
    }

    function pageReady(cb) {
      var imgs = [].slice.call(d.images).filter(function (i) {
        if (i.complete || i.loading === 'lazy') return false;
        var r = i.getBoundingClientRect();
        return r.width > 0 && r.bottom > 0 && r.top < innerHeight;
      });
      var left = imgs.length;
      if (!left) { cb(); return; }
      imgs.forEach(function (i) {
        var f = function () { if (--left === 0) cb(); };
        i.addEventListener('load', f, { once: true });
        i.addEventListener('error', f, { once: true });
      });
    }

    function start() {
      if (started || done) return;
      if (d.readyState === 'complete' || tooLate()) { done = true; off(); return; }  // page ready / too late
      if (!d.body || !css || !css.sheet) return;                        // wait for <body> and the CSS
      started = true;
      el = d.createElement('div');
      el.id = 'vs-splash';
      instant = !fcpEntry() && now() > SLOW_AT;              // variant B: slow load -> no fade-in delay
      el.className = 'vs-splash' + (instant ? ' is-instant' : '');
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = HTML;
      d.body.insertBefore(el, d.body.firstChild);
      t0 = now();
      snow();
      requestAnimationFrame(function () { setTimeout(hide, MAX_WAIT); });   // counted from the first frame on screen
      // "page ready" = HTML parsed + images of the first screen loaded (splash's own images don't count)
      if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { pageReady(hide); });
      else pageReady(hide);
      ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
        addEventListener(t, hide, { once: true, passive: true });
      });
    }

    if (!css) { off(); return; }
    css.addEventListener('load', start);
    css.addEventListener('error', function () { done = true; off(); });
    d.addEventListener('DOMContentLoaded', start);
    addEventListener('load', function () { if (started) hide(); else { done = true; off(); } });
    addEventListener('pageshow', function (e) { if (e.persisted) { done = true; remove(); } });
    (function poll() { if (!started && !done) { start(); if (!started && !done) requestAnimationFrame(poll); } })();
    setTimeout(function () { if (!started) { done = true; off(); } }, Math.max(0, LATE_LIMIT - now()));   // never start late
  } catch (e) {
    off();
    var s = d.getElementById('vs-splash');
    if (s && s.parentNode) s.parentNode.removeChild(s);
  }
})();
