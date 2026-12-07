/* Neige qui tombe sur toute l'interface de l'Activity.
   Canvas plein écran, non cliquable, au-dessus du décor mais sous les fenêtres (overlay). */
(function () {
  'use strict';
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var canvas = document.createElement('canvas');
  canvas.id = 'snow-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var W = 0, H = 0, dpr = 1, flakes = [], running = false, last = 0, t = 0;

  // Réglages rapides
  var DENSITY = 0.00009;   // flocons par pixel² (monte pour plus de neige)
  var MAX_FLAKES = 220;
  var WIND = 14;           // dérive horizontale moyenne (px/s)

  function makeFlake(initial) {
    var depth = Math.random();                  // 0 = loin, 1 = proche
    return {
      x: Math.random() * W,
      y: initial ? Math.random() * H : -10 - Math.random() * 40,
      r: 0.8 + depth * 2.8,                     // rayon
      vy: 22 + depth * 62,                      // vitesse de chute (px/s)
      sway: 6 + Math.random() * 18,             // amplitude du balancement
      freq: 0.4 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      a: 0.35 + depth * 0.55                    // opacité
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var target = Math.min(MAX_FLAKES, Math.round(W * H * DENSITY));
    while (flakes.length < target) flakes.push(makeFlake(true));
    if (flakes.length > target) flakes.length = target;
  }

  function frame(now) {
    if (!running) return;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now; t += dt;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt;
      f.x += (WIND * (0.4 + f.r / 3) + Math.sin(t * f.freq + f.phase) * f.sway) * dt;
      if (f.y - f.r > H || f.x - f.r > W + 20) {
        flakes[i] = makeFlake(false);
        if (Math.random() < 0.5) flakes[i].x = Math.random() * W;
        continue;
      }
      if (f.x + f.r < -20) f.x = W + 10;
      // flocon avec halo doux
      var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2);
      g.addColorStop(0, 'rgba(255,255,255,' + f.a + ')');
      g.addColorStop(0.45, 'rgba(255,245,255,' + (f.a * 0.7) + ')');
      g.addColorStop(1, 'rgba(255,240,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () {
    document.hidden ? stop() : start();
  });
  resize(); start();
})();
