const Database = require('better-sqlite3');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('../config');
const { casinoRewards, premiumRewards, totalStock } = require('./rewards');

const dbPath = path.resolve(process.cwd(), config.databasePath);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  guild_id TEXT NOT NULL, user_id TEXT NOT NULL, username TEXT NOT NULL, avatar TEXT,
  points INTEGER NOT NULL DEFAULT 0 CHECK(points >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (guild_id, user_id)
);
CREATE TABLE IF NOT EXISTS claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
  event_year INTEGER NOT NULL, day INTEGER NOT NULL, reward_id TEXT NOT NULL,
  reward_label TEXT NOT NULL, reward_type TEXT NOT NULL, points_awarded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(guild_id, user_id, event_year, day)
);
CREATE TABLE IF NOT EXISTS prize_wins (
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
  event_year INTEGER NOT NULL, reward_id TEXT NOT NULL, reward_label TEXT NOT NULL,
  release_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reward_stocks (
  guild_id TEXT NOT NULL, event_year INTEGER NOT NULL, reward_id TEXT NOT NULL,
  stock_limit INTEGER NOT NULL, awarded INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(guild_id,event_year,reward_id)
);
CREATE INDEX IF NOT EXISTS idx_claims_leaderboard ON claims(guild_id, event_year, user_id);
CREATE INDEX IF NOT EXISTS idx_prize_wins_event ON prize_wins(guild_id, event_year);
`);

// Migration sans perte pour les bases créées avec l'ancienne version.
const prizeColumns = db.prepare('PRAGMA table_info(prize_wins)').all().map(c => c.name);
if (!prizeColumns.includes('release_id')) db.exec('ALTER TABLE prize_wins ADD COLUMN release_id TEXT');

const upsertUser = db.prepare(`INSERT INTO users(guild_id,user_id,username,avatar)
VALUES(@guildId,@userId,@username,@avatar)
ON CONFLICT(guild_id,user_id) DO UPDATE SET username=excluded.username, avatar=excluded.avatar, updated_at=CURRENT_TIMESTAMP`);
const getUser = db.prepare('SELECT * FROM users WHERE guild_id=? AND user_id=?');
const getClaim = db.prepare('SELECT * FROM claims WHERE guild_id=? AND user_id=? AND event_year=? AND day=?');
const insertClaim = db.prepare(`INSERT INTO claims(guild_id,user_id,event_year,day,reward_id,reward_label,reward_type,points_awarded)
VALUES(@guildId,@userId,@year,@day,@rewardId,@rewardLabel,@rewardType,@points)`);
const addPoints = db.prepare(`INSERT INTO users(guild_id,user_id,username,avatar,points) VALUES(@guildId,@userId,@username,@avatar,@points)
ON CONFLICT(guild_id,user_id) DO UPDATE SET points=users.points+excluded.points, username=excluded.username, avatar=excluded.avatar, updated_at=CURRENT_TIMESTAMP`);
const stockRow = db.prepare('SELECT stock_limit,awarded FROM reward_stocks WHERE guild_id=? AND event_year=? AND reward_id=?');
const upsertStock = db.prepare(`INSERT INTO reward_stocks(guild_id,event_year,reward_id,stock_limit,awarded)
VALUES(?,?,?,?,0) ON CONFLICT(guild_id,event_year,reward_id) DO UPDATE SET stock_limit=excluded.stock_limit`);
const incrementStock = db.prepare('UPDATE reward_stocks SET awarded=awarded+1 WHERE guild_id=? AND event_year=? AND reward_id=? AND awarded<stock_limit');
const insertPrizeWin = db.prepare('INSERT INTO prize_wins(guild_id,user_id,event_year,reward_id,reward_label,release_id) VALUES(?,?,?,?,?,?)');
const winsByRelease = db.prepare(`SELECT release_id,COUNT(*) AS count FROM prize_wins
WHERE guild_id=? AND event_year=? AND reward_id=? GROUP BY release_id`);

function initializeStocks(guildId, year, stockConfig = config.stocks) {
  if (!guildId) return;
  const tx = db.transaction(() => {
    for (const reward of premiumRewards) {
      // Les quantités du catalogue constituent la règle de l'événement.
      // Les variables .env permettent de réduire un stock, jamais de dépasser le catalogue.
      const requested = stockConfig[reward.stockKey] ?? totalStock[reward.stockKey];
      const limit = Math.min(totalStock[reward.stockKey], Math.max(0, Math.floor(requested)));
      upsertStock.run(guildId, year, reward.id, limit);
    }
  });
  tx();
}

function buildAvailablePool({ guildId, year, day, stockConfig = config.stocks }) {
  const pool = casinoRewards.map(reward => ({ ...reward, releaseId: null, weight: reward.weight }));
  for (const reward of premiumRewards) {
    const stock = stockRow.get(guildId, year, reward.id);
    const configuredLimit = Math.min(totalStock[reward.stockKey], Math.max(0, Math.floor(stockConfig[reward.stockKey] ?? totalStock[reward.stockKey])));
    const wins = new Map(winsByRelease.all(guildId, year, reward.id).map(row => [row.release_id, row.count]));
    let alreadyAssigned = 0;
    for (const release of reward.releases) {
      if (day < release.start) continue;
      const availableCount = Math.min(release.quantity, Math.max(0, configuredLimit - alreadyAssigned));
      alreadyAssigned += release.quantity;
      const won = wins.get(release.id) || 0;
      const remaining = Math.max(0, availableCount - won);
      if (!remaining) continue;
      const daysEscalated = Math.max(0, day - release.end);
      const percent = reward.initialPercent + daysEscalated * 10;
      const weight = Math.max(1, Math.round(percent * 10000));
      for (let i = 0; i < remaining; i++) {
        pool.push({ ...reward, releaseId: release.id, weight });
      }
    }
    // Les anciennes victoires sans release_id (issues d'une ancienne version)
    // sont prises en compte dans le plafond global, sans être réattribuées.
    const legacyWon = wins.get(null) || 0;
    if (legacyWon && pool.some(item => item.id === reward.id)) {
      let toRemove = legacyWon;
      for (let i = pool.length - 1; i >= 0 && toRemove > 0; i--) {
        if (pool[i].id === reward.id) { pool.splice(i, 1); toRemove--; }
      }
    }
    if (stock && stock.awarded >= stock.stock_limit) {
      for (let i = pool.length - 1; i >= 0; i--) if (pool[i].id === reward.id) pool.splice(i, 1);
    }
  }
  return pool;
}

function randomReward(pool) {
  const totalWeight = pool.reduce((sum, reward) => sum + reward.weight, 0);
  if (!Number.isSafeInteger(totalWeight) || totalWeight <= 0) throw new Error('Aucun poids de récompense valide pour ce tirage.');
  let ticket = crypto.randomInt(totalWeight);
  for (const reward of pool) {
    if (ticket < reward.weight) return reward;
    ticket -= reward.weight;
  }
  return pool[pool.length - 1];
}

function claimDay({ guildId, userId, username, avatar, year, day, drawDay = day, stockConfig = config.stocks }) {
  const tx = db.transaction(() => {
    upsertUser.run({ guildId, userId, username, avatar: avatar || null });
    const existing = getClaim.get(guildId, userId, year, day);
    if (existing) return { ok: false, reason: 'ALREADY_CLAIMED', claim: existing };

    const pool = buildAvailablePool({ guildId, year, day: drawDay, stockConfig });
    const reward = randomReward(pool);
    if (reward.premium) {
      const stock = stockRow.get(guildId, year, reward.id);
      if (!stock || incrementStock.run(guildId, year, reward.id).changes !== 1) {
        throw new Error(`Le stock de ${reward.label} a changé pendant le tirage.`);
      }
      insertPrizeWin.run(guildId, userId, year, reward.id, reward.label, reward.releaseId);
    }

    const points = reward.type === 'points' ? reward.points : 0;
    if (points > 0) addPoints.run({ guildId, userId, username, avatar: avatar || null, points });
    insertClaim.run({ guildId, userId, year, day, rewardId: reward.id, rewardLabel: reward.label, rewardType: reward.type, points });
    return { ok: true, reward, points, balance: getUser.get(guildId, userId).points };
  });
  return tx();
}

function getCalendar(guildId, userId, year, startDay=10, endDay=31) {
  const claims = db.prepare('SELECT day,reward_label,reward_id,created_at FROM claims WHERE guild_id=? AND user_id=? AND event_year=? ORDER BY day').all(guildId,userId,year);
  const byDay = new Map(claims.map(c => [c.day,c]));
  return Array.from({length:endDay-startDay+1},(_,i)=> {
    const day=startDay+i; const claim=byDay.get(day);
    return { day, claimed:!!claim, reward:claim?.reward_label || null };
  });
}
function getProfile(guildId,userId) { return getUser.get(guildId,userId) || null; }
const allRewards = [...casinoRewards, ...premiumRewards];
const RANK_CASE = 'CASE c.reward_id ' + allRewards.map(r => `WHEN '${r.id}' THEN ${Number(r.rank) || 0}`).join(' ') + ' ELSE 0 END';
function getLeaderboard(guildId,year,limit=10) {
  return db.prepare(`SELECT u.user_id,u.username,u.avatar,u.points,COUNT(c.id) AS opened,COALESCE(SUM(${RANK_CASE}),0) AS score
    FROM users u LEFT JOIN claims c ON c.guild_id=u.guild_id AND c.user_id=u.user_id AND c.event_year=?
    WHERE u.guild_id=? GROUP BY u.guild_id,u.user_id ORDER BY score DESC,opened DESC,u.username COLLATE NOCASE ASC LIMIT ?`).all(year,guildId,limit);
}
function getPrizeStats(guildId,year) {
  return db.prepare('SELECT reward_id,reward_label,COUNT(*) AS count FROM prize_wins WHERE guild_id=? AND event_year=? GROUP BY reward_id,reward_label').all(guildId,year);
}
function getClaimHistory(guildId,userId,year) {
  return db.prepare('SELECT day,reward_id,reward_label,reward_type,created_at FROM claims WHERE guild_id=? AND user_id=? AND event_year=? ORDER BY day').all(guildId,userId,year);
}
function getStockStatus(guildId,year) {
  return db.prepare('SELECT reward_id,stock_limit,awarded,(stock_limit-awarded) AS remaining FROM reward_stocks WHERE guild_id=? AND event_year=? ORDER BY reward_id').all(guildId,year);
}
module.exports = { db, initializeStocks, claimDay, getCalendar, getProfile, getLeaderboard, getPrizeStats, getClaimHistory, getStockStatus, buildAvailablePool };
