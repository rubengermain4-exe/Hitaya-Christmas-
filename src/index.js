const config=require('./config');
const {initializeStocks}=require('./db/database');
const {startBot}=require('./bot/client');
const {startWeb}=require('./web/server');

if(!config.guildId) console.warn('⚠️ DISCORD_GUILD_ID non défini : le site Web et les commandes serveur ne seront pas pleinement opérationnels.');
else initializeStocks(config.guildId,config.eventYear,config.stocks);
startBot();
startWeb();
