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

  // Réglages rapides
  var DENSITY = 0.00011;   // flocons par pixel² (monte pour plus de neige)
  var MAX_FLAKES = 260;
  var WIND = 14;           // dérive horizontale moyenne (px/s)

  var W = 0, H = 0, dpr = 1, flakes = [], running = false, last = 0, t = 0;

  // Sprites pré-dessinés (beaucoup plus léger et sans artefacts de bord)
  var SPRITES = [];
  var SPRITE_COUNT = 8;
  function buildSprites() {
    for (var i = 0; i < SPRITE_COUNT; i++) {
      var r = 0.8 + (i / (SPRITE_COUNT - 1)) * 2.8;
      var size = Math.ceil(r * 4 + 2);
      var c = document.createElement('canvas');
      c.width = c.height = size;
      var g = c.getContext('2d');
      var m = size / 2;
      var grad = g.createRadialGradient(m, m, 0, m, m, r * 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,245,255,.7)');
      grad.addColorStop(1, 'rgba(255,240,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
      SPRITES.push({ img: c, size: size });
    }
  }

  function makeFlake(initial) {
    var depth = Math.random();                  // 0 = loin, 1 = proche
    return {
      x: Math.random() * W,
      y: initial ? Math.random() * H : -10 - Math.random() * 40,
      s: Math.min(SPRITE_COUNT - 1, Math.floor(depth * SPRITE_COUNT)),
      r: 0.8 + depth * 2.8,
      vy: 22 + depth * 62,                      // vitesse de chute (px/s)
      sway: 6 + Math.random() * 18,             // balancement
      freq: 0.4 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      a: 0.35 + depth * 0.55                    // opacité
    };
  }

  // Mesure la vraie taille visible (iframe Discord comprise) et ajuste le canvas
  function resize() {
    var de = document.documentElement;
    var nw = Math.max(de.clientWidth || 0, window.innerWidth || 0);
    var nh = Math.max(de.clientHeight || 0, window.innerHeight || 0);
    var nd = Math.min(window.devicePixelRatio || 1, 2);
    if (nw === W && nh === H && nd === dpr) return;
    W = nw; H = nh; dpr = nd;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var target = Math.min(MAX_FLAKES, Math.round(W * H * DENSITY));
    while (flakes.length < target) flakes.push(makeFlake(true));
    if (flakes.length > target) flakes.length = target;
    // redistribue les flocons sur toute la nouvelle surface
    for (var i = 0; i < flakes.length; i++) {
      if (flakes[i].x > W) flakes[i].x = Math.random() * W;
      if (flakes[i].y > H) flakes[i].y = Math.random() * H;
    }
  }

  function frame(now) {
    if (!running) return;
    resize(); // vérifie la taille à chaque image : jamais de zone sans neige
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now; t += dt;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt;
      f.x += (WIND * (0.4 + f.r / 3) + Math.sin(t * f.freq + f.phase) * f.sway) * dt;
      if (f.y - f.r > H || f.x - f.r > W + 20) {
        flakes[i] = makeFlake(false);
        flakes[i].x = Math.random() * W;
        continue;
      }
      if (f.x + f.r < -20) f.x = W + 10;
      var sp = SPRITES[f.s];
      ctx.globalAlpha = f.a;
      ctx.drawImage(sp.img, f.x - sp.size / 2, f.y - sp.size / 2);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  buildSprites();
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(document.documentElement);
  document.addEventListener('visibilitychange', function () {
    document.hidden ? stop() : start();
  });
  resize(); start();
})();