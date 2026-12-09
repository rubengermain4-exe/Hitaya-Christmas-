(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const Sound = window.HitayaSound || { play() {}, reward() {}, unlock() {}, isEnabled: () => false, toggle() {}, isMusicEnabled: () => false, toggleMusic() {} };
  let chimedFor = null;     // évite de rejouer le carillon « nouvelle case » en boucle
  const MONTHS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  const fmtInt = (n) => new Intl.NumberFormat('fr-FR').format(n || 0);

  let token = null;
  let calendar = null;      // dernière réponse de /api/calendar
  let me = null;            // dernière réponse de /api/me
  let pendingDay = null;
  let toastTimer = null;
  let refreshTimer = null;

  /* ---------- Barème du classement (même table que le serveur : src/db/rewards.js) ---------- */
  const REWARD_META = {
    points_250:  { label: '250 points casino', icon: 'casino', casino: 250, rank: 1 },
    points_500:  { label: '500 points casino', icon: 'casino', casino: 500, rank: 2 },
    points_1000: { label: '1 000 points casino', icon: 'casino', casino: 1000, rank: 3 },
    decoration:  { label: 'Décoration Discord', icon: 'decoration', rank: 4 },
    nitro_999:   { label: 'Nitro (9,99 €)', icon: 'nitro', rank: 5 },
    robux_400:   { label: '400 Robux', icon: 'robux', rank: 6 },
    robux_800:   { label: '800 Robux', icon: 'robux', rank: 7 },
    robux_1200:  { label: '1 200 Robux', icon: 'robux', rank: 8 },
    nitro_9999:  { label: 'Nitro (99,99 €)', icon: 'nitro', rank: 9 }
  };
  function metaOf(entry) {
    if (entry.reward_id && REWARD_META[entry.reward_id]) return REWARD_META[entry.reward_id];
    return Object.values(REWARD_META).find((m) => m.label === entry.reward_label) || { icon: 'casino', rank: 0 };
  }
  const ptsText = (n) => n + ' pt' + (n > 1 ? 's' : '');

  /* ---------- Mode démo : mêmes poids, stocks et paliers que le moteur serveur ---------- */
  const DEMO_CASINO = [
    { id: 'points_250', label: '250 points casino', type: 'points', points: 250, weight: 700000, rank: 1 },
    { id: 'points_500', label: '500 points casino', type: 'points', points: 500, weight: 200000, rank: 2 },
    { id: 'points_1000', label: '1 000 points casino', type: 'points', points: 1000, weight: 99125, rank: 3 }
  ];
  const DEMO_PREMIUM = [
    { id: 'decoration', label: 'Décoration Discord', initialPercent: 2.5, releases: [{id:'decoration_s1',start:10,end:15,quantity:1},{id:'decoration_s2',start:16,end:20,quantity:2},{id:'decoration_s3',start:21,end:26,quantity:1},{id:'decoration_s4',start:27,end:31,quantity:2}] },
    { id: 'nitro_999', label: 'Nitro (9,99 €)', initialPercent: 1, releases: [{id:'nitro_999_s1',start:10,end:15,quantity:1},{id:'nitro_999_s2',start:16,end:20,quantity:1},{id:'nitro_999_s3',start:21,end:26,quantity:1},{id:'nitro_999_s4',start:27,end:31,quantity:2}] },
    { id: 'robux_400', label: '400 Robux', initialPercent: 1, releases: [{id:'robux_400_s1',start:10,end:15,quantity:1},{id:'robux_400_s2',start:16,end:20,quantity:1},{id:'robux_400_s3',start:21,end:26,quantity:1},{id:'robux_400_s4',start:27,end:31,quantity:1}] },
    { id: 'robux_800', label: '800 Robux', initialPercent: 0.5, releases: [{id:'robux_800_s2',start:16,end:20,quantity:1},{id:'robux_800_s3',start:21,end:26,quantity:1},{id:'robux_800_s4',start:27,end:31,quantity:1}] },
    { id: 'robux_1200', label: '1 200 Robux', initialPercent: 0.2, releases: [{id:'robux_1200_s3',start:21,end:26,quantity:1},{id:'robux_1200_s4',start:27,end:31,quantity:1}] },
    { id: 'nitro_9999', label: 'Nitro (99,99 €)', initialPercent: 0.05, releases: [{id:'nitro_9999_s4',start:27,end:31,quantity:1}] }
  ];
  const DEMO_STOCK = { decoration: 6, nitro_999: 5, robux_400: 4, robux_800: 3, robux_1200: 2, nitro_9999: 1 };
  let demo = null;   // null = mode normal ; sinon { day, claimed, points, history, clockEnd, real }

  function demoBounds() {
    const days = demo.real.calendar.days;
    return { first: days[0].day, last: days[days.length - 1].day };
  }
  function demoBuildPool(day) {
    const pool = DEMO_CASINO.map((reward) => ({ ...reward, premium: false, releaseId: null }));
    for (const reward of DEMO_PREMIUM) {
      let assigned = 0;
      for (const release of reward.releases) {
        if (day < release.start) continue;
        const stockLimit = Math.max(0, Math.floor(demo.real.calendar.stocks?.[reward.id] ?? DEMO_STOCK[reward.id]));
        const configured = Math.min(release.quantity, Math.max(0, stockLimit - assigned));
        assigned += release.quantity;
        const won = demo.wins[release.id] || 0;
        const remaining = Math.max(0, configured - won);
        if (!remaining) continue;
        const percent = reward.initialPercent + Math.max(0, day - release.end) * 10;
        const weight = Math.max(1, Math.round(percent * 10000));
        for (let i = 0; i < remaining; i++) {
          pool.push({ id: reward.id, label: reward.label, type: 'physical', premium: true, rank: REWARD_META[reward.id].rank, releaseId: release.id, weight });
        }
      }
    }
    return pool;
  }
  function demoRoll(day) {
    const pool = demoBuildPool(day);
    const total = pool.reduce((sum, reward) => sum + reward.weight, 0);
    let ticket = Math.floor(Math.random() * total);
    for (const reward of pool) {
      if (ticket < reward.weight) return reward;
      ticket -= reward.weight;
    }
    return pool[pool.length - 1];
  }
  function demoRender() {
    const { first, last } = demoBounds();
    const before = demo.day < first, after = demo.day > last, inPeriod = !before && !after;
    const days = demo.real.calendar.days.map((d) => ({ day: d.day, claimed: Object.prototype.hasOwnProperty.call(demo.claimed, d.day), reward: demo.claimed[d.day] || null }));
    calendar = {
      days,
      status: { month: 12, year: demo.real.calendar.status.year, before, after, inPeriod, availableDay: inPeriod ? demo.day : null },
      nextOpenAt: (before || (inPeriod && demo.day < last)) ? demo.clockEnd : null,
      history: demo.history.slice()
    };
    me = { user: demo.real.me.user, profile: Object.assign({}, demo.real.me.profile, { points: demo.points }) };
    renderUser(); renderDoors(); tick();
    $('#demo-date').textContent = before ? 'Veille de l’événement' : after ? 'Événement terminé' : 'Jour simulé : ' + demo.day + ' ' + MONTHS[11];
    $('#demo-next').disabled = after;
  }
  function demoReset() {
    demo.day = demoBounds().first;
    demo.claimed = {}; demo.wins = {}; demo.points = 0; demo.history = [];
    demo.clockEnd = Date.now() + 86400000;
    demoRender();
  }
  function demoNext() {
    if (!demo || demo.day > demoBounds().last) return;
    demo.day += 1;
    demo.clockEnd = Date.now() + 86400000;
    demoRender();
    Sound.play('newGift');
  }
  function demoScore() {
    return demo.history.reduce((sum, h) => sum + metaOf(h).rank, 0);
  }
  function demoClaim(day) {
    if (demo.claimed[day]) throw new Error('Ce cadeau a déjà été ouvert dans la simulation.');
    if (day > demo.day) throw new Error('Ce cadeau n’est pas encore disponible dans la simulation.');
    const roll = demoRoll(Math.min(demo.day, demoBounds().last));
    demo.claimed[day] = roll.label;
    if (roll.premium) demo.wins[roll.releaseId] = (demo.wins[roll.releaseId] || 0) + 1;
    if (roll.type === 'points') demo.points += roll.points;
    demo.history.push({ day, reward_id: roll.id, reward_label: roll.label, reward_type: roll.type });
    return roll;
  }
  function enterDemo() {
    if (demo || !calendar || !me || !calendar.days.length) return;
    demo = { day: calendar.days[0].day, claimed: {}, wins: {}, points: 0, history: [], clockEnd: Date.now() + 86400000, real: { me, calendar } };
    document.body.classList.add('demo-mode');
    $('#demo-bar').hidden = false;
    demoRender();
    Sound.play('demoOn');
    toast('Mode démo activé : tout est simulé, rien n’est enregistré.');
  }
  function exitDemo() {
    if (!demo) return;
    const real = demo.real;
    demo = null;
    document.body.classList.remove('demo-mode');
    $('#demo-bar').hidden = true;
    me = real.me; calendar = real.calendar;
    renderUser(); renderDoors(); tick();
    load().catch(() => {});
    Sound.play('demoOff');
    toast('Mode démo quitté. Tu retrouves ton vrai calendrier.');
  }
  function askDemo() {
    if (!calendar || !me) return;
    const leaving = !!demo;
    $('#demo-title').textContent = leaving ? 'Quitter le mode démo ?' : 'Entrer en mode démo ?';
    $('#demo-text').textContent = leaving
      ? 'La simulation sera effacée et tu retrouveras ton vrai calendrier, tel que tu l’as laissé.'
      : 'Tu pourras faire passer les jours et ouvrir les cases pour tester le calendrier. Tout est simulé : aucune vraie récompense, aucun point et aucune ouverture ne sont enregistrés.';
    $('#demo-yes').textContent = leaving ? 'Quitter la démo' : '🧪 Entrer en mode démo';
    $('#demo-no').textContent = leaving ? 'Rester en démo' : 'Annuler';
    openModal($('#demo-dialog'));
  }

  function toast(msg, quiet) {
    if (!quiet) Sound.play('toast');
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3600);
  }
  function showFatal(title, text) {
    const boot = $('#boot');
    boot.hidden = false;
    boot.querySelector('.dialog').innerHTML = '';
    const h = document.createElement('h2'); h.textContent = title;
    const p = document.createElement('p'); p.textContent = text;
    boot.querySelector('.dialog').append(h, p);
  }
  async function api(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (token) headers.Authorization = 'Bearer ' + token;
    if (options.body) headers['Content-Type'] = 'application/json';
    const res = await fetch(path, Object.assign({}, options, { headers }));
    let data = null;
    try { data = await res.json(); } catch (_) { /* réponse vide */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || 'Une erreur est survenue.');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  /* ---------- Connexion via le SDK Discord ---------- */
  async function connect() {
    const cfgRes = await fetch('/api/activity-config');
    const cfg = await cfgRes.json();
    if (!cfg.clientId) throw new Error('Identifiant de l’application manquant côté serveur.');
    const sdk = new window.DiscordSDKBundle.DiscordSDK(cfg.clientId);
    await Promise.race([
      sdk.ready(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('NOT_IN_DISCORD')), 9000))
    ]);
    const { code } = await sdk.commands.authorize({
      client_id: cfg.clientId, response_type: 'code', state: '', prompt: 'none', scope: ['identify']
    });
    const tokenRes = await fetch('/api/token', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code })
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok) throw new Error(tokenData.error || 'Connexion Discord refusée.');
    token = tokenData.access_token;
    await sdk.commands.authenticate({ access_token: token });
  }

  /* ---------- Affichage ---------- */
  function dayState(day, claimed, status) {
    if (claimed) return 'open';
    if (status.after) return 'missed';
    if (status.inPeriod) {
      if (day < status.availableDay) return 'missed';
      if (day === status.availableDay) return 'today';
    }
    return 'future';
  }
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function dateLabel(day) {
    const s = calendar.status;
    return day + ' ' + MONTHS[(s.month || 12) - 1];
  }
  function renderDoors() {
    const box = $('#doors');
    box.textContent = '';
    const { days, status } = calendar;
    $('#tagline').textContent = days.length + ' jours. ' + days.length + ' surprises.';
    $('#total').textContent = String(days.length);
    $('#opened').textContent = String(days.filter((d) => d.claimed).length);
    $('#profile-opened').textContent = String(days.filter((d) => d.claimed).length);
    for (const item of days) {
      const st = dayState(item.day, item.claimed, status);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'door is-' + st;
      btn.dataset.day = String(item.day);
      const label = { open: 'ouverte' + (item.reward ? ' : ' + item.reward : ''), today: 'disponible, à ouvrir', missed: 'manquée', future: 'pas encore disponible' }[st];
      btn.setAttribute('aria-label', 'Case du ' + dateLabel(item.day) + ', ' + label);
      if (st === 'open' && item.reward) btn.title = item.reward;
      if (st !== 'today' && st !== 'missed') btn.setAttribute('aria-disabled', 'true');
      const gift = document.createElement('img');
      gift.className = 'gift-illustration';
      gift.src = '/assets/gifts/gift-' + String(item.day - 9).padStart(2, '0') + '.png';
      gift.alt = '';
      gift.setAttribute('aria-hidden', 'true');
      gift.loading = 'lazy';
      gift.decoding = 'async';
      const num = document.createElement('span'); num.className = 'num'; num.textContent = String(item.day);
      const state = document.createElement('span'); state.className = 'state';
      if (st === 'open') state.innerHTML = CHECK + '<span>Ouverte</span>';
      else if (st === 'missed') state.innerHTML = '<span>Manquée</span>';
      else if (st === 'future') state.innerHTML = LOCK + '<span>Bientôt</span>';
      else state.innerHTML = '<span>À ouvrir</span>';
      btn.append(gift, num, state);
      if (st === 'today') {
        const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = 'Aujourd’hui';
        btn.append(tag);
        btn.addEventListener('click', () => askOpen(item.day));
        btn.addEventListener('mouseenter', () => Sound.play('hover'));
      } else if (st === 'future') {
        btn.addEventListener('click', () => { Sound.play('denied'); toast('Cette case s’ouvrira le ' + dateLabel(item.day) + ' à minuit.', true); });
      } else if (st === 'missed') {
        btn.addEventListener('click', () => askOpen(item.day));
      } else if (item.reward) {
        btn.addEventListener('click', () => { Sound.play('tap'); toast('Case du ' + dateLabel(item.day) + ' : ' + item.reward, true); });
      }
      box.append(btn);
    }
    const last = (calendar.history || []).slice(-1)[0];
    $('#last-reward').textContent = last
      ? 'Dernier cadeau : ' + last.reward_label + ' (case du ' + dateLabel(last.day) + ').'
      : 'Les cadeaux des jours précédents restent disponibles : tu peux les récupérer à tout moment pendant l’événement.';
  }
  function renderUser() {
    const u = me.user;
    $('#username').textContent = u.username;
    const img = $('#avatar'), ini = $('#initial');
    const m = (u.username || '').match(/[\p{L}\p{N}]/u);
    ini.textContent = (m ? m[0] : '?').toUpperCase();
    if (u.avatar) {
      img.src = u.avatar; img.hidden = false; ini.hidden = true;
      img.onerror = () => { img.hidden = true; ini.hidden = false; };
    } else { img.hidden = true; ini.hidden = false; }
    $('#user').hidden = false;
    $('#points').textContent = fmtInt(me.profile && me.profile.points);
    $('#mobile-user').hidden = false;
    $('#mobile-username').textContent = u.username;
    const mobileAvatar = $('#mobile-avatar');
    if (u.avatar) { mobileAvatar.src = u.avatar; mobileAvatar.hidden = false; }
    else mobileAvatar.hidden = true;
  }

  /* ---------- Compte à rebours ---------- */
  function tick() {
    const label = $('#clock-label'), digits = $('#clock-digits'), message = $('#clock-message');
    const s = calendar && calendar.status;
    if (!s) return;
    if (calendar.nextOpenAt) {
      const diff = Math.max(0, calendar.nextOpenAt - Date.now());
      label.textContent = s.before ? 'OUVERTURE DU CALENDRIER' : 'PROCHAINE CASE DISPONIBLE';
      message.hidden = true;
      digits.hidden = false;
      const total = Math.floor(diff / 1000);
      const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
      $('#cd-h').textContent = String(h).padStart(2, '0');
      $('#cd-m').textContent = String(m).padStart(2, '0');
      $('#cd-s').textContent = String(sec).padStart(2, '0');
      if (diff === 0) {
        if (chimedFor !== calendar.nextOpenAt) { chimedFor = calendar.nextOpenAt; Sound.play('newGift'); }
        clearTimeout(refreshTimer); refreshTimer = setTimeout(load, 1500);
      }
    } else {
      digits.hidden = true;
      message.hidden = false;
      message.textContent = s.after ? 'Le calendrier est terminé. Merci d’avoir joué !' : 'Dernière case du calendrier, c’est aujourd’hui !';
    }
  }

  async function load() {
    if (demo) return; // la démo reste isolée des vraies données
    const [m, c] = await Promise.all([api('/api/me'), api('/api/calendar')]);
    me = m; calendar = c;
    renderUser(); renderDoors(); tick();
  }

  /* ---------- Fenêtres ---------- */
  function openModal(el) {
    el.hidden = false;
    const b = el.querySelector('button.primary'); if (b) b.focus();
    if (el.id === 'confirm' || el.id === 'demo-dialog') Sound.play('modalOpen');
    else if (el.id === 'board' || el.id === 'rewards-dialog') Sound.play('sparkleOpen');
    // la fenêtre « reward » a son propre son (Sound.reward), joué au moment de la révélation
  }
  function closeModal(el, silent) {
    const wasOpen = !el.hidden;
    el.hidden = true;
    if (wasOpen && !silent) Sound.play('modalClose');
    if (el.id === 'board' || el.id === 'rewards-dialog') setActiveNav('nav-calendar');
  }
  function askOpen(day) {
    pendingDay = day;
    $('#confirm-text').textContent = 'Le cadeau du ' + dateLabel(day) + ' est toujours disponible. Tu peux le récupérer maintenant ; chaque cadeau ne peut être ouvert qu’une seule fois.';
    openModal($('#confirm'));
  }
  async function confirmOpen() {
    const day = pendingDay;
    const yes = $('#confirm-yes'); yes.disabled = true;
    Sound.play('unwrap');
    try {
      if (demo) {
        const roll = demoClaim(day);
        closeModal($('#confirm'), true);
        $('#reward-prize').textContent = roll.label;
        $('#reward-note').textContent = roll.type === 'physical'
          ? 'Simulation : dans le vrai calendrier, un membre de l’équipe te contacterait pour te remettre ce lot. Rien n’est enregistré.'
          : 'Mode démo : tu as ' + fmtInt(demo.points) + ' points casino fictifs. Rien n’est enregistré.';
        $('#reward-note').textContent += ' +' + ptsText(metaOf({ reward_id: roll.id }).rank) + ' au classement.';
        openModal($('#reward'));
        Sound.reward(metaOf({ reward_id: roll.id }).rank);
        demoRender();
        return;
      }
      const r = await api('/api/claim', { method: 'POST', body: JSON.stringify({ day }) });
      closeModal($('#confirm'), true);
      $('#reward-prize').textContent = r.reward;
      $('#reward-note').textContent = r.type === 'physical'
        ? 'Un membre de l’équipe te contactera pour te remettre ton lot. Pense à garder tes messages privés ouverts.'
        : 'Tu as maintenant ' + fmtInt(r.balance) + ' points casino.';
      if (r.rank) $('#reward-note').textContent += ' +' + ptsText(r.rank) + ' au classement.';
      openModal($('#reward'));
      Sound.reward(r.rank);
      await load();
    } catch (e) {
      closeModal($('#confirm'), true);
      Sound.play('error');
      toast(e.message, true);
      if (e.status === 409) load().catch(() => {});
    } finally { yes.disabled = false; }
  }
  async function openBoard() {
    const list = $('#rank');
    list.textContent = '';
    let rows = [];
    try {
      rows = (await api('/api/leaderboard')).rows || [];
    } catch (e) {
      if (!demo) { toast(e.message); return; }   // en démo, on peut très bien afficher le classement sans les vrais joueurs
    }
    const myId = me && me.user && me.user.id;
    if (demo) {
      // Démo : ton score fictif remplace ta vraie ligne et se compare aux vrais joueurs.
      rows = rows.filter((r) => !(myId && r.user_id === myId));
      rows.push({ user_id: myId || 'demo', username: me.user.username, score: demoScore(), opened: Object.keys(demo.claimed).length });
      rows.sort((a, b) => (b.score - a.score) || (b.opened - a.opened) || String(a.username).localeCompare(String(b.username), 'fr', { sensitivity: 'base' }));
      rows = rows.slice(0, 20);
    }
    $('#board-note').textContent = demo
      ? '🧪 Démo : ton score fictif est comparé aux vrais joueurs. Rien n’est enregistré.'
      : 'Chaque récompense rapporte de 1 à 9 points de classement selon sa valeur.';
    if (!rows.length) { const li = document.createElement('li'); li.textContent = 'Personne n’a encore ouvert de case. Sois le premier !'; list.append(li); }
    rows.forEach((row, i) => {
      const li = document.createElement('li');
      const mine = demo ? row.user_id === (myId || 'demo') : !!(myId && row.user_id === myId);
      if (mine) li.className = 'me';
      const n = document.createElement('span'); n.className = 'n'; n.textContent = String(i + 1);
      const who = document.createElement('span'); who.className = 'who'; who.textContent = row.username + (mine ? (demo ? ' (toi · démo)' : ' (toi)') : '');
      const pts = document.createElement('span'); pts.className = 'pts';
      pts.textContent = fmtInt(row.score) + ' pts · ' + row.opened + ' case' + (row.opened > 1 ? 's' : '');
      li.append(n, who, pts); list.append(li);
    });
    openModal($('#board'));
  }

  /* ---------- Mes récompenses (reçues) ---------- */
  function openRewards() {
    const history = ((calendar && calendar.history) || []).slice().sort((a, b) => b.day - a.day);
    const total = history.reduce((sum, h) => sum + metaOf(h).rank, 0);
    const casino = history.reduce((sum, h) => sum + (metaOf(h).casino || 0), 0);
    $('#rewards-note').textContent = demo ? '🧪 Démo : ces récompenses sont fictives et ne sont pas enregistrées.' : '';
    $('#rewards-note').hidden = !demo;
    $('#rw-count').textContent = String(history.length);
    $('#rw-rank').textContent = fmtInt(total);
    $('#rw-casino').textContent = fmtInt(casino);
    const list = $('#rewards-list');
    list.textContent = '';
    if (!history.length) {
      const li = document.createElement('li'); li.className = 'empty';
      li.textContent = 'Tu n’as pas encore reçu de récompense. Ouvre la case du jour pour commencer !';
      list.append(li);
    }
    for (const h of history) {
      const m = metaOf(h);
      const li = document.createElement('li');
      const img = document.createElement('img'); img.src = '/assets/rewards/' + m.icon + '.webp'; img.alt = ''; img.width = 44; img.height = 44;
      const main = document.createElement('div'); main.className = 'rl-main';
      const b = document.createElement('b'); b.textContent = h.reward_label;
      const sp = document.createElement('span'); sp.textContent = 'Case du ' + dateLabel(h.day);
      main.append(b, sp);
      const pts = document.createElement('span'); pts.className = 'rl-pts'; pts.textContent = '+' + ptsText(m.rank);
      li.append(img, main, pts);
      list.append(li);
    }
    openModal($('#rewards-dialog'));
  }
  // Barème affiché dans « Mes récompenses »
  function renderScale() {
    const ul = $('#rank-scale');
    if (!ul || ul.childElementCount) return;
    for (const m of Object.values(REWARD_META)) {
      const li = document.createElement('li');
      const a = document.createElement('span'); a.textContent = m.label;
      const b = document.createElement('b'); b.textContent = ptsText(m.rank);
      li.append(a, b); ul.append(li);
    }
  }

  /* ---------- Navigation visuelle ---------- */
  function setActiveNav(id) {
    document.querySelectorAll('.nav-link:not(.sound-toggle)').forEach((el) => el.classList.toggle('active', el.id === id));
  }

  /* ---------- Démarrage ---------- */
  function wire() {
    $('#confirm-no').addEventListener('click', () => closeModal($('#confirm')));
    $('#confirm-yes').addEventListener('click', confirmOpen);
    $('#reward-close').addEventListener('click', () => closeModal($('#reward')));
    $('#board-close').addEventListener('click', () => closeModal($('#board')));
    $('#nav-board').addEventListener('click', () => { setActiveNav('nav-board'); openBoard(); });
    // Clic sur la photo de profil : entrer / quitter le mode démo (avec confirmation)
    for (const el of [$('.avatar-wrap'), $('#mobile-avatar')].filter(Boolean)) {
      el.classList.add('demo-trigger');
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.title = 'Mode démo';
      el.addEventListener('click', askDemo);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); askDemo(); } });
    }
    $('#demo-no').addEventListener('click', () => closeModal($('#demo-dialog')));
    $('#demo-yes').addEventListener('click', () => { closeModal($('#demo-dialog'), true); if (demo) exitDemo(); else enterDemo(); });
    $('#demo-next').addEventListener('click', demoNext);
    $('#demo-reset').addEventListener('click', () => { if (demo) { demoReset(); toast('Démo réinitialisée.'); } });
    const soundBtn = $('#nav-sound');
    const paintSound = () => {
      const on = Sound.isEnabled();
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.title = on ? 'Couper le son' : 'Activer le son';
      soundBtn.querySelector('.nav-icon').textContent = on ? '🔔' : '🔕';
    };
    soundBtn.addEventListener('click', () => { Sound.toggle(); paintSound(); });
    paintSound();
    const musicBtn = $('#nav-music');
    const paintMusic = () => {
      const on = Sound.isMusicEnabled();
      musicBtn.setAttribute('aria-pressed', String(on));
      musicBtn.title = on ? 'Couper la musique' : 'Activer la musique';
      musicBtn.querySelector('.nav-icon').textContent = on ? '🎵' : '🔇';
    };
    musicBtn.addEventListener('click', () => { Sound.toggleMusic(); paintMusic(); });
    paintMusic();
    $('#nav-calendar').addEventListener('click', () => { Sound.play('nav'); setActiveNav('nav-calendar'); $('.calendar-panel').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    $('#nav-rewards').addEventListener('click', () => { setActiveNav('nav-rewards'); openRewards(); });
    $('#rewards-close').addEventListener('click', () => closeModal($('#rewards-dialog')));
    renderScale();
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const id of ['#confirm', '#reward', '#board', '#rewards-dialog', '#demo-dialog']) closeModal($(id));
    });
    for (const id of ['#confirm', '#reward', '#board', '#rewards-dialog', '#demo-dialog']) {
      $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeModal($(id)); });
    }
  }

  async function boot() {
    wire();
    try {
      await connect();
      $('#boot-text').textContent = 'Chargement du calendrier…';
      await load();
      $('#boot').hidden = true;
      setInterval(tick, 1000);
      setInterval(() => load().catch(() => {}), 60000);
    } catch (e) {
      console.error(e);
      if (e.message === 'NOT_IN_DISCORD') showFatal('Ouvre le calendrier depuis Discord', 'Cette page ne fonctionne que dans Discord. Clique sur « Ouvrir le calendrier » dans le salon du bot.');
      else if (e.status === 403) showFatal('Accès réservé aux membres', e.message);
      else showFatal('Connexion impossible', e.message + ' Ferme l’Activité puis relance-la depuis le bouton du bot.');
    }
  }
  boot();
})();
