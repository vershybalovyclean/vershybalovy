/* Vershy "Nowość" page — light particles, pointer light / parallax, touch response.
   Loaded only on the nowosc pages. Progressive enhancement: the page is complete without it. */
(function () {
  'use strict';
  var d = document;
  var stage = d.querySelector('.nw-stage');
  if (!stage) return;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isStatic = reduced || stage.classList.contains('nw-static');
  var finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var svg = stage.querySelector('.nw-qm svg');
  var light = d.getElementById('nwq-light');

  if (isStatic && svg && svg.pauseAnimations) { svg.pauseAnimations(); if (svg.setCurrentTime) svg.setCurrentTime(0); }

  /* ---------- particles ---------- */
  var cvs = stage.querySelector('.nw-particles');
  var ctx = cvs && cvs.getContext('2d');
  var W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var parts = [], sprites = [];
  function sprite(rgb) {
    var c = d.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(.25, 'rgba(' + rgb + ',.55)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  }
  function make(anywhere) {
    var z = Math.random();                        // depth: 0 far .. 1 near
    return {
      x: Math.random() * W, y: anywhere ? Math.random() * H : H + 20,
      z: z, r: 2 + z * 9, a: .18 + z * .5,
      vy: -(4 + z * 14), ph: Math.random() * 6.28, sw: 6 + Math.random() * 18,
      s: sprites[(Math.random() * sprites.length) | 0]
    };
  }
  function resize() {
    if (!ctx) return;
    W = cvs.clientWidth; H = cvs.clientHeight;
    cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var want = Math.round(Math.min(80, Math.max(24, W * H / 16000)));
    while (parts.length < want) parts.push(make(true));
    parts.length = want;
  }
  if (ctx) {
    sprites = [sprite('255,255,255'), sprite('160,220,255'), sprite('150,235,120'), sprite('120,190,255')];
    resize();
    addEventListener('resize', resize);
  }

  /* ---------- pointer light + parallax (inside the stage only) ---------- */
  var tx = .5, ty = .42, cx = .5, cy = .42;       // target / current pointer (0..1 of the stage)
  var lx = -40, ly = -80, tlx = -40, tly = -80;   // light position on the question mark (svg units)
  var hovering = false;
  function aim(clientX, clientY) {
    var s = stage.getBoundingClientRect();
    tx = (clientX - s.left) / s.width; ty = (clientY - s.top) / s.height;
    if (!svg) return;
    var r = svg.getBoundingClientRect();
    tlx = Math.max(-200, Math.min(200, (clientX - r.left) / r.width * 300 - 150));
    tly = Math.max(-230, Math.min(230, (clientY - r.top) / r.height * 340 - 170));
  }
  function rest() { tx = .5; ty = .42; tlx = -40; tly = -80; }
  if (!isStatic) {
    if (finePointer) {
      stage.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        aim(e.clientX, e.clientY); hovering = true; stage.classList.add('nw-pointer');
      }, { passive: true });
      stage.addEventListener('pointerleave', function () { hovering = false; rest(); stage.classList.remove('nw-pointer'); });
    }
    var touchTimer;
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      var rp = d.createElement('i'); rp.className = 'nw-ripple';
      rp.style.left = e.clientX + 'px'; rp.style.top = e.clientY + 'px';
      stage.appendChild(rp); setTimeout(function () { if (rp.parentNode) rp.parentNode.removeChild(rp); }, 1500);
      aim(e.clientX, e.clientY);
      stage.classList.add('nw-touch'); clearTimeout(touchTimer);
      touchTimer = setTimeout(function () { stage.classList.remove('nw-touch'); rest(); }, 1600);
    }, { passive: true });
  }

  /* ---------- loop (runs only while the stage is on screen and the tab is visible) ---------- */
  var last = 0, running = false, t0 = performance.now(), onScreen = true;
  function frame(now) {
    if (!running) return;
    var dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    var t = (now - t0) / 1000;
    cx += (tx - cx) * Math.min(1, dt * 3.2); cy += (ty - cy) * Math.min(1, dt * 3.2);
    lx += (tlx - lx) * Math.min(1, dt * 4);  ly += (tly - ly) * Math.min(1, dt * 4);
    var px = (cx - .5) * 2, py = (cy - .42) * 2;
    stage.style.setProperty('--mx', cx.toFixed(4)); stage.style.setProperty('--my', cy.toFixed(4));
    stage.style.setProperty('--px', px.toFixed(4)); stage.style.setProperty('--py', py.toFixed(4));
    if (light) {                                   // idle: the light slowly wanders over the surface
      var ix = hovering ? 0 : Math.sin(t * .35) * 45, iy = hovering ? 0 : Math.cos(t * .27) * 35;
      light.setAttribute('cx', (lx + ix).toFixed(1)); light.setAttribute('cy', (ly + iy).toFixed(1));
    }
    if (ctx) {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.y += p.vy * dt; p.ph += dt * .5;
        if (p.y < -30) { parts[i] = p = make(false); }
        ctx.globalAlpha = p.a * (.75 + .25 * Math.sin(p.ph * 2.3));
        ctx.drawImage(p.s, p.x + Math.sin(p.ph) * p.sw - px * 18 * p.z - p.r, p.y - py * 12 * p.z - p.r, p.r * 2, p.r * 2);
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  }
  function sync() {
    var go = !isStatic && onScreen && !d.hidden;
    if (go && !running) { running = true; last = 0; requestAnimationFrame(frame); if (svg && svg.unpauseAnimations) svg.unpauseAnimations(); }
    else if (!go && running) { running = false; if (svg && svg.pauseAnimations) svg.pauseAnimations(); }
  }

  if (isStatic) {
    if (ctx) for (var i = 0; i < parts.length; i++) { var p = parts[i]; ctx.globalAlpha = p.a; ctx.drawImage(p.s, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
  } else {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; sync(); }).observe(stage);
    }
    d.addEventListener('visibilitychange', sync);
    sync();
  }
})();
