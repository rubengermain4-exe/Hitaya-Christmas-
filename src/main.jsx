import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, AudioLines, BadgeCheck,
  Bell, Bot, CalendarCheck2, CalendarDays, Check, ChevronDown, ChevronLeft,
  ChevronRight, CircleHelp, Clock3, Coins, Crown, Disc3, ExternalLink, Flame,
  Gift, Headphones, LayoutDashboard, LockKeyhole, Medal, Menu, Music2, Package,
  RotateCcw, Settings2, ShieldCheck, Snowflake, Sparkles, Star, TrendingUp,
  Trophy, UsersRound, Volume2, VolumeX, WandSparkles, X, Zap
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import './styles.css';

const REWARDS = [
  { id: 'points_250', label: '250 points casino', type: 'points', points: 250, weight: 700000, rank: 1, art: 'casino', group: 'points', chance: '70 %' },
  { id: 'points_500', label: '500 points casino', type: 'points', points: 500, weight: 200000, rank: 2, art: 'casino', group: 'points', chance: '20 %' },
  { id: 'points_1000', label: '1 000 points casino', type: 'points', points: 1000, weight: 99125, rank: 3, art: 'casino', group: 'points', chance: '9,9125 %' },
  { id: 'decoration', label: 'Décoration', detail: 'Valeur : 4,99 €', type: 'physical', weight: 500, rank: 4, art: 'decoration', group: 'premium', chance: '0,05 %' },
  { id: 'nitro_999', label: 'Nitro', detail: 'Valeur : 9,99 €', type: 'physical', weight: 200, rank: 5, art: 'nitro', group: 'premium', chance: '0,02 %' },
  { id: 'robux_200', label: '200 Robux', type: 'physical', weight: 100, rank: 6, art: 'robux', group: 'premium', chance: '0,01 %' },
  { id: 'robux_500', label: '500 Robux', type: 'physical', weight: 50, rank: 7, art: 'robux', group: 'premium', chance: '0,005 %' },
  { id: 'robux_800', label: '800 Robux', type: 'physical', weight: 20, rank: 8, art: 'robux', group: 'premium', chance: '0,002 %' },
  { id: 'nitro_9999', label: 'Nitro Ultra', detail: 'Valeur : 99,99 €', type: 'physical', weight: 5, rank: 9, art: 'nitro', group: 'premium', chance: '0,0005 %' }
];
const INITIAL_DEMO = {
  currentDay: 17,
  claimed: [10, 11, 12, 13, 14, 15, 16],
  points: 3000,
  rankPoints: 11,
  history: [
    { day: 16, rewardId: 'points_250' }, { day: 15, rewardId: 'points_500' },
    { day: 14, rewardId: 'points_250' }, { day: 13, rewardId: 'points_1000' },
    { day: 12, rewardId: 'points_250' }, { day: 11, rewardId: 'points_500' },
    { day: 10, rewardId: 'points_250' }
  ]
};
const NAV = [
  { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { id: 'calendar', label: 'Calendrier', icon: CalendarDays, badge: '22' },
  { id: 'leaderboard', label: 'Classement', icon: Trophy },
  { id: 'rewards', label: 'Récompenses', icon: Gift },
  { id: 'bot', label: 'Le bot Hitaya', icon: Bot }
];
const INITIAL_RANKS = [
  { name: 'Mika Tsuki', score: 42, opened: 18, color: 'lavender' },
  { name: 'NekoKitsune', score: 36, opened: 16, color: 'pink' },
  { name: 'Yori', score: 31, opened: 15, color: 'blue' },
  { name: 'Akari', score: 26, opened: 14, color: 'gold' },
  { name: 'Haru', score: 24, opened: 13, color: 'mint' },
  { name: 'Ren', score: 21, opened: 12, color: 'blue' },
  { name: 'Sora', score: 19, opened: 12, color: 'pink' },
  { name: 'Aiko', score: 16, opened: 10, color: 'lavender' },
  { name: 'Kira', score: 12, opened: 9, color: 'gold' },
  { name: 'Mitsu', score: 8, opened: 7, color: 'mint' }
];
const MONEY = new Intl.NumberFormat('fr-FR');
const rewardById = (id) => REWARDS.find((reward) => reward.id === id) || REWARDS[0];
const rewardIcon = { casino: Coins, decoration: Sparkles, nitro: Disc3, robux: Star };

function loadDemo() {
  try {
    const saved = localStorage.getItem('hitaya-demo-v1');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.claimed) && Array.isArray(parsed.history) && parsed.currentDay >= 10) return parsed;
    }
  } catch { /* Première visite ou stockage indisponible. */ }
  return INITIAL_DEMO;
}
function rollReward() {
  let needle = Math.random() * 1_000_000;
  for (const reward of REWARDS) {
    if (needle < reward.weight) return reward;
    needle -= reward.weight;
  }
  return REWARDS[0];
}
function Snowfall() {
  const flakes = useMemo(() => Array.from({ length: 25 }, (_, index) => ({
    id: index, left: `${(index * 37 + 11) % 100}%`, delay: `${-((index * 13) % 24)}s`,
    duration: `${17 + ((index * 7) % 17)}s`, size: `${2 + ((index * 5) % 4)}px`,
    opacity: 0.15 + ((index * 11) % 5) * 0.07
  })), []);
  return <div className="snowfall" aria-hidden="true">{flakes.map((flake) => <i key={flake.id} style={{ '--left': flake.left, '--delay': flake.delay, '--duration': flake.duration, '--size': flake.size, '--flake-opacity': flake.opacity }} />)}</div>;
}
function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><span className="brand-mark-core">H</span><i /><b /></span>;
}
function Avatar({ name = 'Aiko', size = 'normal' }) {
  return <span className={`avatar avatar-${size}`} aria-label={`Profil de ${name}`}><span>{name.slice(0, 1).toUpperCase()}</span><i /></span>;
}
function ProgressBar({ value, max = 22 }) {
  return <div className="progress-track" role="progressbar" aria-valuenow={value} aria-valuemin="0" aria-valuemax={max}><motion.span initial={{ width: 0 }} animate={{ width: `${Math.min(100, (value / max) * 100)}%` }} transition={{ duration: 1.1, ease: 'easeOut' }} /></div>;
}
function Button({ children, className = '', onClick, icon: Icon, type = 'button', disabled = false }) {
  return <button type={type} className={`button ${className}`} onClick={onClick} disabled={disabled}>{Icon && <Icon size={16} strokeWidth={1.8} />}{children}</button>;
}
function SectionTitle({ eyebrow, title, description, action }) {
  return <div className="section-title-row"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{description && <p className="section-description">{description}</p>}</div>{action}</div>;
}
function Sidebar({ view, setView, sound, setSound, music, setMusic }) {
  const select = (id) => setView(id);
  return <>
    <aside className="sidebar">
      <button className="brand-lockup" onClick={() => select('overview')} aria-label="Retour à la vue d’ensemble">
        <BrandMark /><span><b>HITAYA</b><small>WINTER EVENT · 2026</small></span>
      </button>
      <div className="side-season"><div className="season-spark"><Snowflake size={16} /></div><div><b>LE JARDIN D’HITAYA</b><span>ÉDITION HIVERNALE</span></div><span className="season-dot" /></div>
      <p className="nav-caption">ESPACE JOUEUR</p>
      <nav className="nav-list" aria-label="Navigation principale">
        {NAV.map(({ id, label, icon: Icon, badge }) => <button key={id} className={`nav-item ${view === id ? 'is-active' : ''}`} onClick={() => select(id)} aria-current={view === id ? 'page' : undefined}>
          <span className="nav-icon"><Icon size={18} strokeWidth={1.8} /></span><span>{label}</span>{badge && <span className="nav-count">{badge}</span>}{view === id && <motion.i layoutId="nav-indicator" className="nav-indicator" />}
        </button>)}
      </nav>
      <div className="side-rule" />
      <p className="nav-caption">TON AMBIANCE</p>
      <button className={`sound-row ${sound ? 'on' : ''}`} onClick={() => setSound(!sound)}><span className="sound-icon"><Volume2 size={17} /></span><span>Effets sonores</span><span className="toggle"><i /></span></button>
      <button className={`sound-row ${music ? 'on' : ''}`} onClick={() => setMusic(!music)}><span className="sound-icon"><Music2 size={17} /></span><span>Musique d’hiver</span><span className="toggle"><i /></span></button>
      <div className="sidebar-spacer" />
      <div className="sidebar-event-card">
        <div className="sidebar-art" />
        <div className="sidebar-event-copy"><span>10 — 31 DÉCEMBRE</span><b>22 jours de magie.</b><small>Une surprise à chaque ouverture.</small></div>
        <Snowflake className="side-flake" size={16} />
      </div>
      <div className="sidebar-foot"><span className="online-pip" />ACTIVITÉ EN APERÇU <span>·</span> <span>v26.12</span></div>
    </aside>
    <nav className="mobile-nav" aria-label="Navigation mobile">{NAV.map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? 'is-active' : ''} onClick={() => select(id)} aria-label={label}><Icon size={20} /><span>{label === 'Vue d’ensemble' ? 'Accueil' : label === 'Le bot Hitaya' ? 'Le bot' : label}</span></button>)}</nav>
  </>;
}
function Topbar({ sound, setSound, music, setMusic, reset, notify }) {
  return <header className="topbar">
    <div className="crumbs"><span>HITAYA</span><ChevronRight size={14} /><span className="crumb-current">L’ACTIVITÉ</span></div>
    <div className="topbar-actions">
      <div className="preview-pill"><span className="preview-pulse" />APERÇU INTERACTIF <span className="pill-divider" />DÉMO LOCALE</div>
      <button className="icon-button top-audio" title={sound ? 'Couper les effets sonores' : 'Activer les effets sonores'} onClick={() => setSound(!sound)}>{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>
      <button className="icon-button top-audio" title={music ? 'Couper la musique' : 'Activer la musique'} onClick={() => setMusic(!music)}>{music ? <AudioLines size={17} /> : <Headphones size={17} />}</button>
      <button className="icon-button bell-button" aria-label="À propos de cette démo" onClick={notify}><CircleHelp size={17} /><i /></button>
      <button className="user-chip" onClick={reset} title="Réinitialiser la démonstration"><Avatar name="Aiko" size="small" /><span><b>Aiko</b><small>Profil de démonstration</small></span><RotateCcw size={14} className="user-reset" /></button>
    </div>
  </header>;
}
function SeasonHero({ goCalendar, demo }) {
  return <motion.section className="hero-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
    <div className="hero-image" />
    <div className="hero-glass" />
    <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
    <div className="hero-content">
      <div className="hero-kicker"><span className="kicker-star">✳</span> LA SAISON EST LÀ <span className="kicker-line" /></div>
      <h1>L’hiver<br /><em>se joue ici.</em></h1>
      <p>Un jour, une case. Et parfois… un cadeau qui change tout.</p>
      <div className="hero-ctas"><Button className="button-primary" icon={Gift} onClick={goCalendar}>Rejoindre le calendrier <ArrowRight size={15} /></Button><span className="hero-date"><CalendarDays size={15} /> 10 — 31 DÉC. 2026</span></div>
    </div>
    <div className="hero-side-note"><span className="hero-snow"><Snowflake size={19} /></span><span><b>22</b><small>surprises</small></span><span className="hero-note-rule" /><span className="hero-side-script">faites<br />pour toi</span></div>
    <div className="hero-bottomline"><span>HITAYA COMMUNITY</span><span>ÉDITION FÉERIQUE <i>✦</i> 2026</span></div>
  </motion.section>;
}
function StatCard({ icon: Icon, label, value, note, accent, trend }) {
  return <motion.article className={`stat-card accent-${accent}`} whileHover={{ y: -4, transition: { duration: 0.22 } }}>
    <div className="stat-top"><span className="stat-icon"><Icon size={17} /></span><span className="stat-label">{label}</span>{trend && <span className="stat-trend">{trend}</span>}</div>
    <div className="stat-value">{value}</div><div className="stat-note">{note}</div><span className="stat-orb" />
  </motion.article>;
}
function Door({ day, status, reward, onClick, compact = false }) {
  const Icon = status === 'claimed' ? Check : status === 'locked' || status === 'missed' ? LockKeyhole : Sparkles;
  const imageNumber = String(day - 9).padStart(2, '0');
  return <motion.button type="button" className={`door-card door-${status} ${compact ? 'door-compact' : ''}`} onClick={() => onClick(day, status)} whileHover={status !== 'locked' && status !== 'missed' ? { y: -5, rotate: status === 'today' ? 0 : -1.1, transition: { duration: 0.22 } } : { y: -2, transition: { duration: 0.2 } }} whileTap={{ scale: 0.97 }} aria-label={`Case du ${day} décembre${status === 'today' ? ', disponible dans la démonstration' : status === 'claimed' ? ', ouverte' : status === 'missed' ? ', indisponible' : ', bientôt disponible'}`}>
    <span className="door-topline"><span>{day < 20 ? 'DÉC' : 'DÉC.'}</span>{status === 'today' ? <i>À OUVRIR</i> : status === 'claimed' ? <Icon size={13} /> : <span>· · ·</span>}</span>
    <img src={`/assets/gifts/gift-${imageNumber}.png`} alt="" className="door-gift" loading="lazy" />
    <span className="door-number">{String(day).padStart(2, '0')}</span>
    <span className="door-state">{status === 'claimed' ? (reward?.label || 'Ouverte') : status === 'today' ? 'La tienne, aujourd’hui' : status === 'missed' ? 'Non récupérée' : 'Encore un peu de magie'}</span>
    {status === 'today' && <span className="door-glint" />}
  </motion.button>;
}
function MiniCalendar({ demo, openDoor, goCalendar }) {
  const days = Array.from({ length: 22 }, (_, index) => index + 10);
  const statusFor = (day) => demo.claimed.includes(day) ? 'claimed' : day === demo.currentDay && day <= 31 ? 'today' : day < demo.currentDay ? 'missed' : 'locked';
  return <section className="panel calendar-preview">
    <div className="panel-head"><div><p className="eyebrow">TON RENDEZ-VOUS QUOTIDIEN</p><h2>Le calendrier magique</h2></div><button className="text-link" onClick={goCalendar}>Les 22 cases <ArrowUpRight size={15} /></button></div>
    <div className="mini-calendar-grid">{days.map((day) => <Door key={day} day={day} status={statusFor(day)} reward={demo.history.find((entry) => entry.day === day) && rewardById(demo.history.find((entry) => entry.day === day).rewardId)} onClick={openDoor} compact />)}</div>
    <div className="calendar-foot"><span><span className="legend-dot dot-open" /> Ouverte</span><span><span className="legend-dot dot-today" /> Ta case du jour</span><span><span className="legend-dot dot-lock" /> À venir</span><span className="foot-progress">{demo.claimed.length}<i>/</i>22 <small>ouvertes</small></span></div>
  </section>;
}
function CountdownCard({ currentDay }) {
  const [remaining, setRemaining] = useState(11 * 3600 + 23 * 60 + 41);
  useEffect(() => { const timer = window.setInterval(() => setRemaining((value) => value <= 0 ? 86399 : value - 1), 1000); return () => window.clearInterval(timer); }, []);
  const h = String(Math.floor(remaining / 3600)).padStart(2, '0');
  const m = String(Math.floor((remaining % 3600) / 60)).padStart(2, '0');
  const s = String(remaining % 60).padStart(2, '0');
  return <div className="panel countdown-panel"><div className="countdown-top"><span className="countdown-icon"><Clock3 size={17} /></span><span className="eyebrow">HORLOGE DE DÉMO</span><span className="countdown-ambient">{currentDay <= 31 ? 'EN COURS' : 'TERMINÉ'}</span></div><div className="countdown-copy"><b>La prochaine case<br />n’attend que toi.</b><span>OUVERTURE N° {String(Math.min(currentDay, 31)).padStart(2, '0')}</span></div><div className="time-row">{[[h, 'HEURES'], [m, 'MINUTES'], [s, 'SECONDES']].map(([value, label], index) => <React.Fragment key={label}><div className="time-unit"><b>{value}</b><small>{label}</small></div>{index < 2 && <i>:</i>}</React.Fragment>)}</div><p className="demo-time-note">Tempo indicatif · cette horloge est simulée</p></div>;
}
function RankingCard({ demo, goLeaderboard }) {
  const rows = useMemo(() => {
    const list = INITIAL_RANKS.map((row) => ({ ...row }));
    list.push({ name: 'Aiko (toi)', score: demo.rankPoints, opened: demo.claimed.length, color: 'white', me: true });
    return list.sort((a, b) => b.score - a.score || b.opened - a.opened).slice(0, 4);
  }, [demo.rankPoints, demo.claimed.length]);
  return <section className="panel mini-rank-panel"><div className="panel-head"><div><p className="eyebrow">LE CERCLE DES LÉGENDES</p><h2>Classement</h2></div><button className="icon-inline" onClick={goLeaderboard} aria-label="Voir le classement complet"><ArrowUpRight size={18} /></button></div><div className="mini-rank-list">{rows.map((row, index) => <div className={`mini-rank-row ${row.me ? 'is-me' : ''}`} key={row.name}><span className={`mini-rank-num rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span><Avatar name={row.name} size="tiny" /><span className="mini-rank-name">{row.name.replace(' (toi)', '')}{row.me && <small>TOI · DÉMO</small>}</span><span className="mini-rank-score">{row.score}<small>pts</small></span></div>)}</div><button className="rank-open" onClick={goLeaderboard}>Explorer le classement <ArrowRight size={14} /></button></section>;
}
function FeatureRewards({ goRewards }) {
  const cards = [
    { name: 'Points casino', detail: '250 · 500 · 1 000 pts', image: 'casino', rarity: 'COMMUN' },
    { name: 'Décoration', detail: 'Valeur 4,99 €', image: 'decoration', rarity: 'ÉVÉNEMENT' },
    { name: 'Robux', detail: '200 · 500 · 800', image: 'robux', rarity: 'PREMIUM' },
    { name: 'Nitro', detail: '9,99 € · 99,99 €', image: 'nitro', rarity: 'ULTRA' }
  ];
  return <section className="panel feature-rewards"><div className="panel-head"><div><p className="eyebrow">LE BUTIN D’HIVER</p><h2>À décrocher</h2></div><button className="icon-inline" onClick={goRewards} aria-label="Voir toutes les récompenses"><ArrowUpRight size={18} /></button></div><div className="featured-grid">{cards.map((card) => <button className="featured-item" key={card.image} onClick={goRewards}><span className="featured-art"><img src={`/assets/rewards/${card.image}.webp`} alt="" /></span><span className="featured-copy"><small>{card.rarity}</small><b>{card.name}</b><i>{card.detail}</i></span><ChevronRight size={15} className="featured-arrow" /></button>)}</div><button className="subtle-link" onClick={goRewards}>Découvrir le tirage <ArrowRight size={14} /></button></section>;
}
function Overview({ demo, openDoor, setView, openRewardModal }) {
  return <motion.div className="view-content" key="overview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.32 }}>
    <SeasonHero goCalendar={() => setView('calendar')} demo={demo} />
    <div className="stats-grid">
      <StatCard icon={Coins} label="TON SOLDE CASINO" value={MONEY.format(demo.points)} note="points en simulation" accent="pink" trend={<><Sparkles size={13} /> DÉMO</>} />
      <StatCard icon={CalendarCheck2} label="CASES OUVERTES" value={`${String(demo.claimed.length).padStart(2, '0')} / 22`} note="La magie s’accumule, jour après jour" accent="ice" />
      <StatCard icon={Trophy} label="POINTS DE CLASSEMENT" value={String(demo.rankPoints).padStart(2, '0')} note="1 à 9 pts selon le cadeau" accent="gold" />
      <StatCard icon={Flame} label="SÉRIE EN COURS" value={`${demo.claimed.length} jours`} note="Reste dans la légende" accent="violet" />
    </div>
    <div className="overview-grid"><div className="overview-primary"><MiniCalendar demo={demo} openDoor={openDoor} goCalendar={() => setView('calendar')} /><FeatureRewards goRewards={() => setView('rewards')} /></div><aside className="overview-aside"><CountdownCard currentDay={demo.currentDay} /><RankingCard demo={demo} goLeaderboard={() => setView('leaderboard')} /><div className="quote-card"><div className="quote-snow"><Snowflake size={21} /></div><p>« Les plus beaux cadeaux ne sont pas toujours ceux qu’on attend. »</p><span>— LE JARDIN D’HITAYA</span></div></aside></div>
    <DemoNotice />
  </motion.div>;
}
function DemoNotice() {
  return <div className="demo-notice"><span className="notice-mark"><ShieldCheck size={15} /></span><span><b>Tu es dans une simulation locale.</b> Aucun vrai compte Discord, point ou cadeau n’est modifié.</span><button onClick={() => window.dispatchEvent(new Event('hitaya:info'))}>En savoir plus <ArrowUpRight size={13} /></button></div>;
}
function CalendarView({ demo, openDoor, setView }) {
  const days = Array.from({ length: 22 }, (_, index) => index + 10);
  const statusFor = (day) => demo.claimed.includes(day) ? 'claimed' : day === demo.currentDay && day <= 31 ? 'today' : day < demo.currentDay ? 'missed' : 'locked';
  return <motion.div className="view-content subview" key="calendar" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.32 }}>
    <SubpageIntro icon={CalendarDays} eyebrow="10 — 31 DÉCEMBRE 2026" title={<>22 jours.<br /><em>22 surprises.</em></>} description="Chaque jour, une case à ouvrir. Chaque case, une nouvelle chance d’entrer dans la légende." />
    <div className="calendar-toolbar"><div className="calendar-total"><span className="total-number">{String(demo.claimed.length).padStart(2, '0')}</span><span><b>cases ouvertes</b><small>sur les 22 cadeaux de la saison</small></span></div><div className="calendar-progress-wrap"><div className="calendar-progress-copy"><span>TA PROGRESSION</span><b>{Math.round((demo.claimed.length / 22) * 100)}%</b></div><ProgressBar value={demo.claimed.length} /></div></div>
    <section className="panel full-calendar-panel"><div className="full-calendar-grid">{days.map((day) => <Door key={day} day={day} status={statusFor(day)} reward={demo.history.find((entry) => entry.day === day) && rewardById(demo.history.find((entry) => entry.day === day).rewardId)} onClick={openDoor} />)}</div><div className="calendar-key"><span><span className="legend-dot dot-open" /> CASE OUVERTE</span><span><span className="legend-dot dot-today" /> CASE DU JOUR · CLIQUE POUR OUVRIR</span><span><span className="legend-dot dot-lock" /> À VENIR</span></div></section>
    <div className="calendar-bottom-note"><Sparkles size={17} /><span><b>Un peu de patience, beaucoup de magie.</b> Les récompenses premium dépendent des stocks disponibles.</span><button className="text-link" onClick={() => setView('rewards')}>Le détail des lots <ArrowRight size={14} /></button></div><DemoNotice />
  </motion.div>;
}
function SubpageIntro({ icon: Icon, eyebrow, title, description }) {
  return <div className="subpage-intro"><div className="intro-orbit"><span><Icon size={21} /></span></div><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="intro-desc">{description}</p></div><div className="intro-deco">✳<span>✦</span>❄</div></div>;
}
function LeaderboardView({ demo }) {
  const rows = useMemo(() => {
    const list = INITIAL_RANKS.map((row) => ({ ...row }));
    list.push({ name: 'Aiko (toi)', score: demo.rankPoints, opened: demo.claimed.length, color: 'white', me: true });
    return list.sort((a, b) => b.score - a.score || b.opened - a.opened);
  }, [demo.rankPoints, demo.claimed.length]);
  const rank = rows.findIndex((row) => row.me) + 1;
  return <motion.div className="view-content subview" key="leaderboard" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.32 }}>
    <SubpageIntro icon={Trophy} eyebrow="LES PLUS GRANDS LUTINS" title={<>Le cercle<br /><em>des légendes.</em></>} description="Chaque cadeau fait grimper ton score. Les lots les plus rares valent jusqu’à 9 points." />
    <div className="rank-summary-row"><div className="panel rank-highlight"><span className="rank-highlight-icon"><Medal size={20} /></span><span><small>TON RANG · APERÇU DÉMO</small><b>#{String(rank).padStart(2, '0')} <i>sur {rows.length}</i></b></span><span className="rank-highlight-score">{demo.rankPoints}<small>PTS</small></span></div><div className="panel rank-rule"><span className="rule-icon"><Sparkles size={19} /></span><span><small>LE BARÈME</small><b>1 à 9 points</b><i>selon la valeur de la récompense</i></span><ArrowRight size={16} /></div></div>
    <section className="panel leaderboard-table"><div className="panel-head"><div><p className="eyebrow">LES JOUEURS EN LICE</p><h2>Classement de la saison</h2></div><span className="mock-data-tag"><span /> EXEMPLE LOCAL</span></div><div className="rank-table-head"><span>RANG</span><span>JOUEUR</span><span>CASES</span><span>POINTS</span></div>{rows.map((row, index) => <motion.div key={row.name} className={`rank-table-row ${row.me ? 'is-me' : ''} ${index < 3 ? `top-${index + 1}` : ''}`} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.035 }}><span className={`rank-number ${index < 3 ? `podium-${index + 1}` : ''}`}>{index === 0 ? <Crown size={17} /> : String(index + 1).padStart(2, '0')}</span><span className="rank-player"><Avatar name={row.name} size="small" /><b>{row.name.replace(' (toi)', '')}{row.me && <i>TOI</i>}</b></span><span className="rank-opened">{String(row.opened).padStart(2, '0')} <small>/ 22</small></span><span className="rank-points">{row.score}<small> pts</small></span></motion.div>)}<div className="rank-table-foot"><span><span className="online-pip" /> Données fictives pour la prévisualisation.</span><span>Actualisé à l’instant <RotateCcw size={12} /></span></div></section><DemoNotice />
  </motion.div>;
}
function RewardsView({ demo }) {
  const [filter, setFilter] = useState('all');
  const visible = REWARDS.filter((reward) => filter === 'all' || reward.group === filter);
  const counts = { all: REWARDS.length, points: REWARDS.filter((reward) => reward.group === 'points').length, premium: REWARDS.filter((reward) => reward.group === 'premium').length };
  return <motion.div className="view-content subview" key="rewards" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.32 }}>
    <SubpageIntro icon={Gift} eyebrow="LE BUTIN DE LA SAISON" title={<>Des surprises<br /><em>à ta mesure.</em></>} description="Des points casino aux lots premium : chaque case cache un tirage au sort pondéré." />
    <div className="reward-overview-strip"><div className="reward-overview-main"><span className="overview-gift"><Gift size={22} /></span><span><small>9 RÉCOMPENSES POSSIBLES</small><b>À chaque case, son destin.</b></span></div><div className="reward-overview-stat"><b>70<span>%</span></b><small>chance de gagner<br />250 points casino</small></div><div className="reward-overview-stat"><b>1—9</b><small>points de classement<br />selon le lot</small></div></div>
    <section className="rewards-section"><div className="reward-filter-row"><div><p className="eyebrow">LE TIRAGE HITAYA</p><h2>Collection de récompenses</h2></div><div className="filter-pills" aria-label="Filtrer les récompenses">{[['all', 'Tout', counts.all], ['points', 'Points casino', counts.points], ['premium', 'Lots premium', counts.premium]].map(([id, label, count]) => <button key={id} className={filter === id ? 'selected' : ''} onClick={() => setFilter(id)}>{label}<small>{count}</small></button>)}</div></div><div className="rewards-grid">{visible.map((reward, index) => { const Icon = rewardIcon[reward.art]; return <motion.article className={`reward-card reward-${reward.group}`} key={reward.id} layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: index * 0.04 }} whileHover={{ y: -5 }}><div className="reward-card-top"><span className="reward-type">{reward.group === 'points' ? 'POINTS CASINO' : 'LOT PREMIUM'}</span><span className="reward-rank">+{reward.rank}<small>PTS RANG</small></span></div><div className="reward-image-wrap"><span className="reward-halo" /><img src={`/assets/rewards/${reward.art}.webp`} alt="" /><span className="reward-sparkle"><Sparkles size={17} /></span></div><div className="reward-copy"><h3>{reward.label}</h3><p>{reward.detail || (reward.points ? `${MONEY.format(reward.points)} points à ajouter au solde` : 'Récompense livrée par l’équipe')}</p></div><div className="reward-card-foot"><span>CHANCE DE TIRAGE</span><b>{reward.chance}</b></div><Icon className="reward-watermark" size={88} strokeWidth={0.7} /></motion.article>; })}</div><div className="stock-note"><span className="note-shield"><ShieldCheck size={18} /></span><p><b>À savoir sur les lots premium</b>Si un lot premium est épuisé, le bot le remplace par <strong>1 000 points casino</strong>. Dans l’activité réelle, l’équipe contacte les gagnants de lots.</p></div><DemoNotice /></section>
  </motion.div>;
}
function BotView() {
  return <motion.div className="view-content subview" key="bot" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.32 }}>
    <SubpageIntro icon={Bot} eyebrow="TON COMPAGNON DE DÉCEMBRE" title={<>La magie,<br /><em>côté Discord.</em></>} description="Hitaya transforme chaque jour de décembre en rendez-vous communautaire. Voici comment le rejoindre." />
    <div className="bot-feature-grid"><section className="panel bot-guide-card"><div className="bot-card-icon"><CalendarDays size={21} /></div><p className="eyebrow">CÔTÉ JOUEUR</p><h2>Une case. Une fois.<br /><em>Une surprise.</em></h2><p>Du 10 au 31 décembre, ouvre le calendrier dans l’activité Discord. Chaque membre reçoit son propre calendrier : une case par jour, points casino ou lots à la clé.</p><div className="guide-steps"><div><span>01</span><p><b>Ouvre l’activité</b><small>Lance le calendrier Hitaya depuis le salon Discord.</small></p><Check size={16} /></div><div><span>02</span><p><b>Récupère ta case du jour</b><small>Une seule ouverture quotidienne, sans retour en arrière.</small></p><Check size={16} /></div><div><span>03</span><p><b>Entre dans le classement</b><small>Chaque récompense ajoute de 1 à 9 points de classement.</small></p><Check size={16} /></div></div></section><div className="bot-side-stack"><section className="panel bot-command-card"><div className="command-title"><span className="command-bot-icon"><Bot size={18} /></span><span><p className="eyebrow">POUR LE STAFF</p><h2>Commandes du bot</h2></span></div><div className="command-line"><span className="slash">/</span><b>hitaya setup</b><small>Publier le panneau du calendrier</small><ArrowUpRight size={15} /></div><div className="command-line"><span className="slash">/</span><b>hitaya-stats</b><small>Voir les lots et stocks</small><ArrowUpRight size={15} /></div><p className="command-foot"><ShieldCheck size={14} /> Réservées aux membres avec la permission de gestion du serveur.</p></section><section className="panel bot-identity-card"><div className="bot-orb"><BrandMark /></div><div><p className="eyebrow">UNE CRÉATION HITAYA</p><h3>Fait pour la communauté.</h3><p>22 jours de générosité, de petits miracles et de souvenirs partagés.</p></div><span className="bot-year">2026</span></section></div></div><DemoNotice />
  </motion.div>;
}
function Modal({ modal, close, confirm }) {
  if (!modal) return null;
  const reward = modal.reward;
  const Icon = reward ? rewardIcon[reward.art] : modal.kind === 'info' ? CircleHelp : Gift;
  return <AnimatePresence><motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><motion.section className={`modal-card ${modal.kind === 'reveal' ? 'modal-reveal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title" initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }} transition={{ type: 'spring', stiffness: 270, damping: 24 }}>
    <button className="modal-close" onClick={close} aria-label="Fermer"><X size={17} /></button>
    {modal.kind === 'info' ? <><span className="modal-emblem"><ShieldCheck size={24} /></span><p className="eyebrow">MODE PRÉVISUALISATION</p><h2 id="modal-title">Une démo, pas le bot en direct.</h2><p>Cette refonte est un aperçu interactif construit à partir des fichiers du bot fourni. Les joueurs, le solde, le classement, l’horloge et les ouvertures sont simulés dans ton navigateur ; aucune donnée Discord n’est envoyée ni modifiée.</p><Button className="button-primary modal-action" onClick={close}>Compris <ArrowRight size={15} /></Button></> : modal.kind === 'confirm' ? <><span className="modal-emblem gift-emblem"><Icon size={27} /></span><p className="eyebrow">UNE SURPRISE T’ATTEND</p><h2 id="modal-title">Ouvrir la case du {modal.day} ?</h2><p>Dans cette simulation, le tirage sera fait une seule fois. Dans le bot réel, l’ouverture quotidienne n’est pas réversible.</p><div className="modal-actions"><Button className="button-secondary" onClick={close}>Plus tard</Button><Button className="button-primary" onClick={confirm}>Découvrir mon cadeau <Sparkles size={15} /></Button></div></> : <><span className="modal-emblem reward-emblem"><img src={`/assets/rewards/${reward.art}.webp`} alt="" /></span><p className="eyebrow">LE HASARD A CHOISI</p><h2 id="modal-title">C’est ton jour, Aiko.</h2><div className="modal-prize">{reward.label}</div><p>{reward.type === 'points' ? `${MONEY.format(reward.points)} points casino simulés viennent d’être ajoutés à ton solde.` : 'Dans l’activité réelle, l’équipe Hitaya te contacterait pour te remettre ce lot.'} <span className="prize-rank">+{reward.rank} pt{reward.rank > 1 ? 's' : ''} au classement</span></p><Button className="button-primary modal-action" onClick={close}>Magnifique <ArrowRight size={15} /></Button></>}
  </motion.section></motion.div></AnimatePresence>;
}
let interfaceAudioContext = null;
function playInterfaceTone() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    interfaceAudioContext ||= new AudioContextClass();
    if (interfaceAudioContext.state === 'suspended') interfaceAudioContext.resume();
    const oscillator = interfaceAudioContext.createOscillator();
    const gain = interfaceAudioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(660, interfaceAudioContext.currentTime);
    gain.gain.setValueAtTime(0.025, interfaceAudioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, interfaceAudioContext.currentTime + 0.09);
    oscillator.connect(gain);
    gain.connect(interfaceAudioContext.destination);
    oscillator.start();
    oscillator.stop(interfaceAudioContext.currentTime + 0.09);
  } catch { /* Le son reste facultatif si le navigateur le bloque. */ }
}
function App() {
  const [view, setView] = useState('overview');
  const [demo, setDemo] = useState(loadDemo);
  const [modal, setModal] = useState(null);
  const [sound, setSound] = useState(false);
  const [music, setMusic] = useState(false);
  const [toast, setToast] = useState('');
  const [filterToastTimer, setFilterToastTimer] = useState(null);
  const playButtonTone = (event) => { if (sound && event.target.closest('button')) playInterfaceTone(); };
  useEffect(() => { try { localStorage.setItem('hitaya-demo-v1', JSON.stringify(demo)); } catch { /* Stockage local facultatif. */ } }, [demo]);
  useEffect(() => { const listener = () => setModal({ kind: 'info' }); window.addEventListener('hitaya:info', listener); return () => window.removeEventListener('hitaya:info', listener); }, []);
  useEffect(() => () => window.clearTimeout(filterToastTimer), [filterToastTimer]);
  useEffect(() => { const key = (event) => { if (event.key === 'Escape') setModal(null); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, []);
  const showToast = (message) => { setToast(message); window.clearTimeout(filterToastTimer); const timer = window.setTimeout(() => setToast(''), 3200); setFilterToastTimer(timer); };
  const openDoor = (day, status) => {
    if (status === 'today') { setModal({ kind: 'confirm', day }); return; }
    if (status === 'claimed') {
      const entry = demo.history.find((item) => item.day === day);
      showToast(entry ? `Case du ${day} décembre · ${rewardById(entry.rewardId).label}` : `Case du ${day} décembre ouverte.`);
      return;
    }
    if (status === 'missed') { showToast('Cette case n’a pas été ouverte à temps et ne peut plus l’être.'); return; }
    showToast(`La case du ${day} décembre n’est pas encore disponible.`);
  };
  const confirmOpen = () => {
    const reward = rollReward();
    const day = modal.day;
    setDemo((previous) => ({
      ...previous,
      currentDay: Math.min(32, day + 1),
      claimed: previous.claimed.includes(day) ? previous.claimed : [...previous.claimed, day],
      points: previous.points + (reward.points || 0),
      rankPoints: previous.rankPoints + reward.rank,
      history: [{ day, rewardId: reward.id }, ...previous.history]
    }));
    setModal({ kind: 'reveal', reward });
  };
  const resetDemo = () => { setDemo({ ...INITIAL_DEMO, claimed: [...INITIAL_DEMO.claimed], history: [...INITIAL_DEMO.history] }); setModal(null); showToast('La démonstration a été réinitialisée.'); };
  const page = view === 'calendar' ? <CalendarView demo={demo} openDoor={openDoor} setView={setView} />
    : view === 'leaderboard' ? <LeaderboardView demo={demo} />
    : view === 'rewards' ? <RewardsView demo={demo} />
    : view === 'bot' ? <BotView />
    : <Overview demo={demo} openDoor={openDoor} setView={setView} />;
  return <MotionConfig reducedMotion="user"><div className="app-shell" onClick={playButtonTone}><div className="background-image" /><div className="ambient ambient-pink" /><div className="ambient ambient-blue" /><Snowfall />
    <Sidebar view={view} setView={setView} sound={sound} setSound={setSound} music={music} setMusic={setMusic} />
    <main className="main-shell"><Topbar sound={sound} setSound={setSound} music={music} setMusic={setMusic} reset={resetDemo} notify={() => setModal({ kind: 'info' })} /><div className="page-scroll"><AnimatePresence mode="wait">{page}</AnimatePresence><footer className="page-footer"><span><BrandMark /> HITAYA <i>·</i> LE JARDIN D’HIVER</span><span>Fait avec <b>✦</b> pour la communauté</span></footer></div></main>
    <Modal modal={modal} close={() => setModal(null)} confirm={confirmOpen} />
    <AnimatePresence>{toast && <motion.div className="toast-message" role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}><Sparkles size={16} /><span>{toast}</span></motion.div>}</AnimatePresence>
    {music && <audio className="ambient-music" src="/assets/bgm.mp3" autoPlay loop onError={() => setMusic(false)} />}
  </div></MotionConfig>;
}

createRoot(document.getElementById('root')).render(<App />);
