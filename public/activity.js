(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const MONTHS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  const fmtInt = (n) => new Intl.NumberFormat('fr-FR').format(n || 0);

  let token = null;
  let calendar = null;      // dernière réponse de /api/calendar
  let me = null;            // dernière réponse de /api/me
  let pendingDay = null;
  let toastTimer = null;
  let refreshTimer = null;

  function toast(msg) {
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
      if (st !== 'today') btn.setAttribute('aria-disabled', 'true');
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
      } else if (st === 'future') {
        btn.addEventListener('click', () => toast('Cette case s’ouvrira le ' + dateLabel(item.day) + ' à minuit.'));
      } else if (st === 'missed') {
        btn.addEventListener('click', () => toast('Cette case n’a pas été ouverte à temps et ne peut plus l’être.'));
      } else if (item.reward) {
        btn.addEventListener('click', () => toast('Case du ' + dateLabel(item.day) + ' : ' + item.reward));
      }
      box.append(btn);
    }
    const last = (calendar.history || []).slice(-1)[0];
    $('#last-reward').textContent = last
      ? 'Dernier cadeau : ' + last.reward_label + ' (case du ' + dateLabel(last.day) + ').'
      : 'Les cases manquées ne peuvent pas être récupérées.';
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
      if (diff === 0) { clearTimeout(refreshTimer); refreshTimer = setTimeout(load, 1500); }
    } else {
      digits.hidden = true;
      message.hidden = false;
      message.textContent = s.after ? 'Le calendrier est terminé. Merci d’avoir joué !' : 'Dernière case du calendrier, c’est aujourd’hui !';
    }
  }

  async function load() {
    const [m, c] = await Promise.all([api('/api/me'), api('/api/calendar')]);
    me = m; calendar = c;
    renderUser(); renderDoors(); tick();
  }

  /* ---------- Fenêtres ---------- */
  function openModal(el) { el.hidden = false; const b = el.querySelector('button.primary'); if (b) b.focus(); }
  function closeModal(el) { el.hidden = true; }
  function askOpen(day) {
    pendingDay = day;
    $('#confirm-text').textContent = 'La case du ' + dateLabel(day) + ' contient une surprise. Tu ne pourras l’ouvrir qu’une seule fois.';
    openModal($('#confirm'));
  }
  async function confirmOpen() {
    const day = pendingDay;
    const yes = $('#confirm-yes'); yes.disabled = true;
    try {
      const r = await api('/api/claim', { method: 'POST', body: JSON.stringify({ day }) });
      closeModal($('#confirm'));
      $('#reward-prize').textContent = r.reward;
      $('#reward-note').textContent = r.type === 'physical'
        ? 'Un membre de l’équipe te contactera pour te remettre ton lot. Pense à garder tes messages privés ouverts.'
        : 'Tu as maintenant ' + fmtInt(r.balance) + ' points casino.';
      openModal($('#reward'));
      await load();
    } catch (e) {
      closeModal($('#confirm'));
      toast(e.message);
      if (e.status === 409) load().catch(() => {});
    } finally { yes.disabled = false; }
  }
  async function openBoard() {
    const list = $('#rank');
    list.textContent = '';
    try {
      const { rows } = await api('/api/leaderboard');
      if (!rows.length) { const li = document.createElement('li'); li.textContent = 'Personne n’a encore ouvert de case. Sois le premier !'; list.append(li); }
      rows.forEach((row, i) => {
        const li = document.createElement('li');
        const n = document.createElement('span'); n.className = 'n'; n.textContent = String(i + 1);
        const who = document.createElement('span'); who.className = 'who'; who.textContent = row.username;
        const pts = document.createElement('span'); pts.className = 'pts';
        pts.textContent = fmtInt(row.points) + ' pts · ' + row.opened + ' case' + (row.opened > 1 ? 's' : '');
        li.append(n, who, pts); list.append(li);
      });
    } catch (e) { toast(e.message); return; }
    openModal($('#board'));
  }

  /* ---------- Navigation visuelle ---------- */
  function setActiveNav(id) {
    document.querySelectorAll('.nav-link').forEach((el) => el.classList.toggle('active', el.id === id));
  }

  /* ---------- Démarrage ---------- */
  function wire() {
    $('#confirm-no').addEventListener('click', () => closeModal($('#confirm')));
    $('#confirm-yes').addEventListener('click', confirmOpen);
    $('#reward-close').addEventListener('click', () => closeModal($('#reward')));
    $('#board-close').addEventListener('click', () => closeModal($('#board')));
    $('#help-close').addEventListener('click', () => closeModal($('#help')));
    $('#nav-board').addEventListener('click', () => { setActiveNav('nav-board'); openBoard(); });
    $('#nav-calendar').addEventListener('click', () => { setActiveNav('nav-calendar'); $('.calendar-panel').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    $('#nav-rewards').addEventListener('click', () => { setActiveNav('nav-rewards'); $('#rewards-panel').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    $('#nav-profile').addEventListener('click', () => { setActiveNav('nav-profile'); $('#user').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    $('#nav-quests').addEventListener('click', () => { setActiveNav('nav-quests'); toast('Les quêtes arrivent bientôt dans Hitaya Christmas !'); });
    $('#nav-help').addEventListener('click', () => { setActiveNav('nav-help'); openModal($('#help')); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const id of ['#confirm', '#reward', '#board', '#help']) closeModal($(id));
    });
    for (const id of ['#confirm', '#reward', '#board', '#help']) {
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
