require('dotenv').config();
const {REST,Routes}=require('discord.js');
const {commands}=require('../src/bot/commands');
const token=process.env.DISCORD_TOKEN,clientId=process.env.DISCORD_CLIENT_ID,guildId=process.env.DISCORD_GUILD_ID;
if(!token||!clientId||!guildId)throw new Error('DISCORD_TOKEN, DISCORD_CLIENT_ID et DISCORD_GUILD_ID sont requis.');
const rest=new REST({version:'10'}).setToken(token);
(async()=>{try{console.log('Déploiement des commandes Hitaya...');await rest.put(Routes.applicationGuildCommands(clientId,guildId),{body:commands.map(c=>c.toJSON())});console.log('Commandes déployées.');}catch(e){console.error(e);process.exit(1);}})();
