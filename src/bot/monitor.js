
const config = require('../config');

const API_URL = process.env.BOT_MANAGER_URL;
const API_SECRET = process.env.BOT_MANAGER_SECRET;
const BOT_ID = process.env.BOT_MANAGER_BOT_ID;

async function sendHeartbeat() {
  if (!API_URL || !API_SECRET || !BOT_ID) {
    console.warn('[Bot Manager] Configuration incomplète.');
    return;
  }

  try {
    const response = await fetch(
      `${API_URL.replace(/\/$/, '')}/v1/heartbeat`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bot ${API_SECRET}`
        },
        body: JSON.stringify({
          bot_id: BOT_ID,
          sent_at: new Date().toISOString()
        })
      }
    );

    if (!response.ok) {
      console.error('[Bot Manager] Erreur API :', response.status);
      return;
    }

    console.log('[Bot Manager] Présence envoyée.');
  } catch (error) {
    console.error('[Bot Manager] Connexion impossible :', error.message);
  }
}

function startMonitor() {
  sendHeartbeat();
  setInterval(sendHeartbeat, 60 * 1000);
}

module.exports = { startMonitor };
