const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { mainPanel } = require('./ui');
const { getPrizeStats,getStockStatus } = require('../db/database');
const config=require('../config');

const commands=[
  new SlashCommandBuilder().setName('hitaya').setDescription('Hitaya Christmas').addSubcommand(s=>s.setName('setup').setDescription('Publier le panneau du calendrier')).setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('hitaya-stats').setDescription('Voir les statistiques de Hitaya Christmas').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
];
async function handleCommand(interaction) {
  if(interaction.commandName==='hitaya') {
    await interaction.reply({content:'🎄 Panneau Hitaya Christmas publié.',ephemeral:true});
    await interaction.channel.send(mainPanel());
  } else if(interaction.commandName==='hitaya-stats') {
    const wins=getPrizeStats(interaction.guildId,config.eventYear);
    const stocks=getStockStatus(interaction.guildId,config.eventYear);
    const winText=wins.length?wins.map(w=>`• ${w.reward_label} : ${w.count}`).join('\n'):'Aucun lot premium distribué.';
    const stockText=stocks.map(s=>`• ${s.reward_id} : ${s.awarded}/${s.stock_limit}`).join('\n')||'Stocks non initialisés.';
    await interaction.reply({content:`**Lots premium distribués**\n${winText}\n\n**Stocks**\n${stockText}`,ephemeral:true});
  }
}
module.exports={commands,handleCommand};
