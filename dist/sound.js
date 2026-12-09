/* Hitaya Christmas : sound design de l'Activity.
 * Aucun fichier audio : tous les sons sont synthétisés avec la Web Audio API.
 * Palette : cloches de Noël (partiels inharmoniques), grelots, poudre d'étoiles, pas de sons agressifs.
 * Gamme : do majeur pentatonique, pour que tous les sons s'accordent entre eux. */
(function (root) {
  'use strict';

  const N = {
    C2: 65.41, C3: 130.81, C4: 261.63, E4: 329.63, G4: 392.0,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0,
    C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.0, C7: 2093.0
  };
  const HI = [N.C6, N.D6, N.E6, N.G6, N.A6, N.C7];
  const EPS = 0.0001;
  const MUSIC_URL = '/assets/music/bgm.mp3';
  // Volume de la musique de fond (0 à 1). Le fichier est déjà calé à -20 LUFS ; 0.25 le place environ 12 dB plus bas,
  // sous les sons d'interaction. Monte à 0.35 pour plus de présence, descends à 0.18 pour plus de discrétion.
  const MUSIC_LEVEL = 0.25;
  // Quand un son important joue, la musique s'efface un instant : [facteur de volume, durée en secondes]
  const DUCK = { welcome: [0.7, 1.2], unwrap: [0.7, 0.9], newGift: [0.65, 1.4], rewardCommon: [0.6, 2.0], rewardRare: [0.5, 2.4], rewardEpic: [0.4, 3.2] };

  function createEngine(ctx) {
    /* ---------- Chaîne audio : sons -> (sec + réverbération) -> compresseur -> sortie ---------- */
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.18;
    const master = ctx.createGain(); master.gain.value = 0.5;
    const dry = ctx.createGain();
    const verbIn = ctx.createGain();
    const verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.7);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    verb.buffer = ir;
    dry.connect(master); verbIn.connect(verb); verb.connect(master);
    master.connect(comp); comp.connect(ctx.destination);

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    let lastUnwrap = -10;

    /* ---------- Musique de fond : boucle sans coupure + effacement automatique sous les sons ---------- */
    const musicLevel = ctx.createGain(); musicLevel.gain.value = EPS;
    const musicDuck = ctx.createGain();
    musicLevel.connect(musicDuck); musicDuck.connect(ctx.destination);
    let musicSrc = null;
    function startMusic(buffer, t, fadeIn) {
      if (musicSrc || !buffer) return;
      const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
      src.connect(musicLevel); src.start(t); musicSrc = src;
      const g = musicLevel.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(EPS, t);
      g.linearRampToValueAtTime(MUSIC_LEVEL, t + (fadeIn == null ? 3 : fadeIn));
    }
    function stopMusic(t, fade) {
      if (!musicSrc) return;
      const src = musicSrc; musicSrc = null;
      const f = fade == null ? 0.6 : fade, g = musicLevel.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(Math.max(g.value, EPS), t);
      g.linearRampToValueAtTime(EPS, t + f);
      src.stop(t + f + 0.05);
    }
    function duck(amount, secs, t) {
      const g = musicDuck.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      g.setTargetAtTime(amount, t, 0.04);
      g.setTargetAtTime(1, t + secs, 0.5);
    }

    /* ---------- Briques de base ---------- */
    function route(node, send) {
      node.connect(dry);
      if (send > 0) { const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(verbIn); }
    }
    function env(g, t, peak, attack, dur) {
      g.gain.setValueAtTime(EPS, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(EPS, t + dur);
    }
    function tone(o) {
      const t = o.t, dur = o.dur || 0.1;
      const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.freq, t);
      if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t + dur);
      const g = ctx.createGain(); env(g, t, o.vol == null ? 0.2 : o.vol, o.attack || 0.004, dur);
      osc.connect(g); route(g, o.send == null ? 0.15 : o.send);
      osc.start(t); osc.stop(t + dur + 0.03);
    }
    // Cloche : partiels inharmoniques, les aigus s'éteignent plus vite.
    const PARTIALS = [[1, 1, 1], [2.0, 0.45, 0.55], [2.76, 0.32, 0.4], [4.07, 0.16, 0.28], [5.43, 0.09, 0.18]];
    function bell(freq, o) {
      const t = o.t, dur = o.dur || 1.2, vol = o.vol == null ? 0.25 : o.vol;
      const sum = ctx.createGain();
      for (const p of PARTIALS) {
        const f = freq * p[0]; if (f > 11000) continue;
        const d = Math.max(0.06, dur * p[2]);
        const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
        const g = ctx.createGain(); env(g, t, vol * p[1] * 0.55, 0.003, d);
        osc.connect(g); g.connect(sum);
        osc.start(t); osc.stop(t + d + 0.03);
      }
      route(sum, o.send == null ? 0.35 : o.send);
    }
    function noise(o) {
      const t = o.t, dur = o.dur || 0.1;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
      f.frequency.setValueAtTime(o.f0 || 3000, t);
      if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
      const g = ctx.createGain(); env(g, t, o.vol == null ? 0.1 : o.vol, o.attack || 0.004, dur);
      src.connect(f); f.connect(g); route(g, o.send == null ? 0.2 : o.send);
      src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.03);
    }
    function sleigh(t, n, gap, vol) {
      let tt = t;
      for (let i = 0; i < n; i++) {
        noise({ t: tt, dur: 0.14, vol: vol * (0.6 + Math.random() * 0.4), type: 'bandpass', f0: 5200 + Math.random() * 3800, q: 6, send: 0.3 });
        tt += gap * (0.7 + Math.random() * 0.6);
      }
    }
    function pad(freqs, o) {
      const t = o.t, dur = o.dur || 1.8, vol = o.vol || 0.05;
      for (const f of freqs) {
        const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(EPS, t);
        g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
        g.gain.exponentialRampToValueAtTime(EPS, t + dur);
        osc.connect(g); route(g, 0.4);
        osc.start(t); osc.stop(t + dur + 0.03);
      }
    }
    function sparkle(o) {
      const n = o.n || 8, span = o.span || 1, vol = o.vol || 0.07;
      for (let i = 0; i < n; i++) {
        const k = n > 1 ? i / (n - 1) : 0;
        const idx = Math.min(HI.length - 1, Math.floor(k * HI.length * 0.9 + Math.random() * 1.5));
        bell(HI[idx], { t: o.t + k * span * (0.9 + Math.random() * 0.2), dur: 0.45, vol: vol * (1 - k * 0.4), send: 0.5 });
      }
    }
    function arp(notes, o) {
      notes.forEach((f, i) => bell(f, { t: o.t + i * o.step, dur: o.dur, vol: o.vol, send: o.send == null ? 0.4 : o.send }));
    }

    /* ---------- Les sons ---------- */
    const S = {
      // Interface
      tap: (t) => {
        tone({ t, freq: 900, freqEnd: 560, type: 'triangle', dur: 0.06, vol: 0.2, send: 0.08 });
        noise({ t, dur: 0.025, vol: 0.05, f0: 3200, q: 1.2, send: 0 });
      },
      nav: (t) => {
        tone({ t, freq: 740, freqEnd: 960, dur: 0.07, vol: 0.15, send: 0.15 });
        bell(N.G6, { t: t + 0.015, dur: 0.3, vol: 0.05, send: 0.3 });
      },
      hover: (t) => bell(N.G6, { t, dur: 0.35, vol: 0.05, send: 0.5 }),
      denied: (t) => {                       // case verrouillée ou manquée : doux, jamais agressif
        tone({ t, freq: 196, freqEnd: 150, dur: 0.16, vol: 0.28, send: 0.05 });
        tone({ t: t + 0.09, freq: 155, freqEnd: 118, dur: 0.2, vol: 0.22, send: 0.05 });
      },
      error: (t) => {
        tone({ t, freq: 311, freqEnd: 247, type: 'triangle', dur: 0.13, vol: 0.2, send: 0.1 });
        tone({ t: t + 0.13, freq: 247, freqEnd: 196, type: 'triangle', dur: 0.2, vol: 0.2, send: 0.1 });
      },
      toast: (t) => tone({ t, freq: 880, freqEnd: 1250, dur: 0.08, vol: 0.12, send: 0.2 }),
      modalOpen: (t) => {
        noise({ t, dur: 0.16, vol: 0.05, f0: 500, f1: 2600, q: 0.8, send: 0.1 });
        bell(N.G5, { t, dur: 0.7, vol: 0.18 });
        bell(N.C6, { t: t + 0.07, dur: 0.9, vol: 0.14 });
      },
      modalClose: (t) => tone({ t, freq: 660, freqEnd: 420, dur: 0.12, vol: 0.18, send: 0.1 }),
      sparkleOpen: (t) => arp([N.E5, N.G5, N.C6], { t, step: 0.07, dur: 0.8, vol: 0.16 }),
      soundOn: (t) => arp([N.C6, N.E6], { t, step: 0.08, dur: 0.6, vol: 0.18 }),
      // Accueil : quelques grelots et une petite montée de cloches, très doux
      welcome: (t) => {
        sleigh(t, 7, 0.06, 0.05);
        arp([N.G5, N.C6, N.E6], { t: t + 0.12, step: 0.1, dur: 1.4, vol: 0.14 });
        sparkle({ t: t + 0.4, n: 5, span: 0.6, vol: 0.05 });
      },
      // Mode démo
      demoOn: (t) => arp([N.G5, N.C6, N.E6], { t, step: 0.06, dur: 0.6, vol: 0.15 }),
      demoOff: (t) => arp([N.E6, N.C6, N.G5], { t, step: 0.06, dur: 0.6, vol: 0.15 }),
      // Une nouvelle case est disponible
      newGift: (t) => {
        bell(N.A5, { t, dur: 1.2, vol: 0.2 });
        bell(N.E6, { t: t + 0.14, dur: 1.4, vol: 0.2 });
        sleigh(t + 0.1, 5, 0.06, 0.05);
        sparkle({ t: t + 0.3, n: 6, span: 0.5, vol: 0.06 });
      },
      // Ouverture du cadeau : papier, ruban, petite montée
      unwrap: (t) => {
        lastUnwrap = t;
        noise({ t, dur: 0.42, vol: 0.2, f0: 700, f1: 4200, q: 1.2, send: 0.3 });
        [0.08, 0.15, 0.24].forEach((d) => noise({ t: t + d, dur: 0.05, vol: 0.08, type: 'highpass', f0: 5000, q: 0.7, send: 0.1 }));
        bell(N.G5, { t: t + 0.3, dur: 0.5, vol: 0.14 });
        bell(N.C6, { t: t + 0.36, dur: 0.6, vol: 0.14 });
      },
      // Révélation selon la valeur du lot
      rewardCommon: (t) => {                 // points casino : pièce + arpège de cloches
        tone({ t, freq: 987.77, dur: 0.5, vol: 0.14, send: 0.25 });
        tone({ t: t + 0.07, freq: 1318.51, dur: 0.7, vol: 0.14, send: 0.3 });
        arp([N.C5, N.E5, N.G5, N.C6], { t: t + 0.12, step: 0.09, dur: 1.4, vol: 0.22 });
        sparkle({ t: t + 0.45, n: 5, span: 0.6, vol: 0.07 });
      },
      rewardRare: (t) => {                   // décoration, Nitro 9,99 €, Robux 200
        sleigh(t, 6, 0.05, 0.07);
        pad([N.C4, N.E4, N.G4], { t, dur: 1.8, vol: 0.05 });
        arp([N.C5, N.E5, N.G5, N.C6, N.E6], { t: t + 0.1, step: 0.08, dur: 1.8, vol: 0.25 });
        sparkle({ t: t + 0.5, n: 9, span: 1.0, vol: 0.08 });
      },
      rewardEpic: (t) => {                   // gros lots : fanfare de Noël complète
        tone({ t, freq: 110, freqEnd: 55, dur: 0.35, vol: 0.4, send: 0.1 });
        sleigh(t, 14, 0.045, 0.09);
        pad([N.C3, N.C4, N.E4, N.G4], { t, dur: 2.6, vol: 0.07 });
        arp([N.C5, N.E5, N.G5, N.C6, N.E6, N.G6, N.C7], { t: t + 0.1, step: 0.065, dur: 2.4, vol: 0.26 });
        [N.C6, N.E6, N.G6].forEach((f) => bell(f, { t: t + 0.65, dur: 2.4, vol: 0.2, send: 0.5 }));
        sparkle({ t: t + 0.5, n: 18, span: 1.8, vol: 0.08 });
      }
    };

    function play(name, t) {
      if (!S[name]) return false;
      S[name](t);
      if (DUCK[name]) duck(DUCK[name][0], DUCK[name][1], t);
      return true;
    }
    // Le lot est révélé juste après le bruit de papier, même si le serveur répond très vite.
    function reward(rank, now) {
      const name = rank >= 7 ? 'rewardEpic' : rank >= 4 ? 'rewardRare' : 'rewardCommon';
      play(name, Math.max(now + 0.02, lastUnwrap + 0.42));
    }
    return { play, reward, startMusic, stopMusic, duck, names: Object.keys(S) };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { createEngine };

  /* ---------- Partie navigateur : déverrouillage, préférence, anti-spam ---------- */
  if (typeof window === 'undefined') return;
  const KEY = 'hitaya-sound';
  const MKEY = 'hitaya-music';
  const MIN_GAP = { hover: 140, toast: 120 };
  const last = {};
  let ctx = null, engine = null;
  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let enabled = !reduced;
  try { const s = localStorage.getItem(KEY); if (s !== null) enabled = s === 'on'; } catch (e) { /* stockage indisponible */ }
  let musicOn = true;       // la musique a son propre réglage, indépendant des sons d'interaction
  try { const m = localStorage.getItem(MKEY); if (m !== null) musicOn = m === 'on'; } catch (e) { /* idem */ }
  let musicBuf = null, musicLoading = false, welcomed = false;

  function startMusic() {
    if (!musicOn || !ctx || !engine || !musicBuf || ctx.state !== 'running') return;
    engine.startMusic(musicBuf, ctx.currentTime + 0.05, 3);
  }
  async function loadMusic() {
    if (musicBuf || musicLoading || !ctx) return;
    musicLoading = true;
    try {
      const res = await fetch(MUSIC_URL);
      if (!res.ok) throw new Error('musique introuvable');
      musicBuf = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch (e) { /* sans musique, le reste fonctionne normalement */ }
    musicLoading = false;
    startMusic();
  }

  // Dès que le navigateur autorise l'audio : musique + son d'accueil (une seule fois).
  function onRunning() {
    startMusic();
    if (!welcomed && enabled && !document.hidden) { welcomed = true; try { engine.play('welcome', ctx.currentTime + 0.05); } catch (e) { /* idem */ } }
  }
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { ctx = new AC(); engine = createEngine(ctx); } catch (e) { ctx = null; engine = null; return; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!ctx.onstatechange) ctx.onstatechange = () => { if (ctx.state === 'running') onRunning(); };
    if (musicOn) { if (musicBuf) startMusic(); else loadMusic(); }
    if (ctx.state === 'running') onRunning();
  }
  // Démarrage automatique : on essaie sans attendre de clic. Si le navigateur refuse, on réessaie
  // quelques secondes, et le premier clic ou la première touche prend le relais (voir plus bas).
  function autostart() {
    unlock();
    let tries = 0;
    const timer = setInterval(() => {
      if (!ctx || ctx.state === 'running' || ++tries > 10) { clearInterval(timer); return; }
      if (!document.hidden) ctx.resume().catch(() => {});
    }, 1000);
  }
  // Onglet caché : la musique se met en pause (économie de batterie), elle reprend au retour.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (musicOn || enabled) ctx.resume().catch(() => {});
  });
  // Les navigateurs exigent un geste de l'utilisateur : on déverrouille au premier appui, avant le clic.
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));

  function ready() {
    if (!enabled || !ctx || document.hidden) return false;
    if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return false; }
    return true;
  }
  function play(name) {
    if (!ready()) return;
    const now = performance.now();
    if (last[name] && now - last[name] < (MIN_GAP[name] || 40)) return;
    last[name] = now;
    try { engine.play(name, ctx.currentTime + 0.01); } catch (e) { /* un son raté ne doit jamais casser l'interface */ }
  }
  function reward(rank) {
    if (!ready()) return;
    try { engine.reward(rank || 0, ctx.currentTime); } catch (e) { /* idem */ }
  }
  function setEnabled(v) {
    enabled = !!v;
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch (e) { /* idem */ }
    if (enabled) { unlock(); setTimeout(() => play('soundOn'), 60); }
    return enabled;
  }

  function setMusic(v) {
    musicOn = !!v;
    try { localStorage.setItem(MKEY, musicOn ? 'on' : 'off'); } catch (e) { /* idem */ }
    if (musicOn) { unlock(); startMusic(); }
    else if (engine && ctx) engine.stopMusic(ctx.currentTime, 0.6);
    return musicOn;
  }

  window.HitayaSound = {
    play, reward, unlock, autostart,
    isEnabled: () => enabled, setEnabled, toggle: () => setEnabled(!enabled),
    isMusicEnabled: () => musicOn, setMusic, toggleMusic: () => setMusic(!musicOn)
  };
  window.HitayaSound.autostart();
})(typeof window !== 'undefined' ? window : globalThis);
