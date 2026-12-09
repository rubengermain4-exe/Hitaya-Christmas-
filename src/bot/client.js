const { Client, GatewayIntentBits, Partials, Events }=require('discord.js');
const config=require('../config');
const { initializeStocks,claimDay }=require('../db/database');
const { eventStatus }=require('../game/time');
const { calendarPanel,profilePanel,leaderboardPanel,mainPanel,rewardPanel }=require('./ui');
const { handleCommand }=require('./commands');
const { startMonitor } = require('./monitor');

const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages],partials:[Partials.Channel]});
client.once(Events.ClientReady||'ready',()=>{
  console.log(`🤍 Hitaya connecté en tant que ${client.user.tag}`);
  client.user.setActivity('Hitaya Christmas 🎄');
});
startMonitor();
client.on('interactionCreate',async interaction=>{
  try {
    if(interaction.isChatInputCommand()) return await handleCommand(interaction);
    if(!interaction.isButton() || !interaction.customId.startsWith('hitaya:')) return;
    const [,action,param]=interaction.customId.split(':');
    if(!interaction.guildId) return interaction.reply({content:'Cette fonctionnalité doit être utilisée dans un serveur.',ephemeral:true});
    initializeStocks(interaction.guildId,config.eventYear,config.stocks);
    if(action==='home') return interaction.update(mainPanel());
    if(action==='calendar') {
      if(config.activityEnabled) {
        try { return await interaction.launchActivity(); }
        catch(e) { console.error('Lancement de l’Activité impossible, ouverture du calendrier classique :',e.message); }
      }
      return interaction.reply(calendarPanel(interaction.guildId,interaction.user.id));
    }
    if(action==='profile') return interaction.reply(profilePanel(interaction.guildId,interaction.user.id));
    if(action==='leaderboard') return interaction.reply(leaderboardPanel(interaction.guildId));
    if(action==='open') {
      const day=Number(param);
      const status=eventStatus();
      if(!Number.isInteger(day) || day<config.startDay || day>config.endDay) return interaction.reply({content:'Case invalide.',ephemeral:true});
      const canOpen = Number.isInteger(day) && day>=config.startDay && day<=config.endDay && !status.before && (status.after || (status.inPeriod && day<=status.availableDay));
      if(!canOpen) return interaction.reply({content:'Cette case n’est pas encore disponible.',ephemeral:true});
      const result=claimDay({guildId:interaction.guildId,userId:interaction.user.id,username:interaction.user.username,avatar:interaction.user.displayAvatarURL(),year:config.eventYear,day,drawDay:status.inPeriod?status.availableDay:config.endDay,stockConfig:config.stocks});
      if(!result.ok) return interaction.reply({content:'Tu as déjà ouvert ce cadeau.',ephemeral:true});
      return interaction.reply(rewardPanel(result.reward,result.balance));
    }
  } catch(error) {
    console.error('Erreur interaction :',error);
    const payload={content:'Une erreur est survenue. Réessaie dans quelques instants.',ephemeral:true};
    if(interaction.replied || interaction.deferred) await interaction.followUp(payload).catch(()=>{});
    else await interaction.reply(payload).catch(()=>{});
  }
});

function startBot(){
  if(!config.discordToken) { console.warn('DISCORD_TOKEN absent : bot non démarré.'); return; }
  if(!config.clientId) { console.warn('DISCORD_CLIENT_ID absent : bot non démarré.'); return; }
  client.login(config.discordToken);
}
module.exports={client,startBot};
