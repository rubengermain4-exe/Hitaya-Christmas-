require('dotenv').config();

function numberFromEnv(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${name} doit être un nombre positif ou nul.`);
  return Math.floor(parsed);
}

const currentYear = new Date().getFullYear();
const configuredYear = process.env.EVENT_YEAR ? Number(process.env.EVENT_YEAR) : currentYear;
if (!Number.isInteger(configuredYear) || configuredYear < 2020 || configuredYear > 2100) {
  throw new Error('EVENT_YEAR doit être une année valide.');
}

module.exports = {
  discordToken: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID,
  clientSecret: process.env.DISCORD_CLIENT_SECRET,
  guildId: process.env.DISCORD_GUILD_ID || '',
  webBaseUrl: (process.env.WEB_BASE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  sessionSecret: process.env.SESSION_SECRET || 'change-me-before-deploying-this-app',
  timezone: process.env.EVENT_TIMEZONE || 'Europe/Paris',
  eventYear: configuredYear,
  startMonth: numberFromEnv('EVENT_START_MONTH', 12),
  startDay: numberFromEnv('EVENT_START_DAY', 10),
  endDay: numberFromEnv('EVENT_END_DAY', 31),
  activityEnabled: String(process.env.ACTIVITY_ENABLED || 'true').toLowerCase() === 'true',
  port: numberFromEnv('PORT', 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databasePath: process.env.DATABASE_PATH || './data/hitaya.sqlite',
  stocks: {
    decoration: numberFromEnv('STOCK_DECORATION', 22),
    nitro_999: numberFromEnv('STOCK_NITRO_999', 9),
    robux_200: numberFromEnv('STOCK_ROBUX_200', 5),
    robux_500: numberFromEnv('STOCK_ROBUX_500', 3),
    robux_800: numberFromEnv('STOCK_ROBUX_800', 1),
    nitro_9999: numberFromEnv('STOCK_NITRO_9999', 1)
  }
};
