const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder,
  TextDisplayBuilder, SeparatorBuilder, MediaGalleryBuilder,
  MediaGalleryItemBuilder, AttachmentBuilder, MessageFlags
} = require('discord.js');
const config = require('../config');
const { eventStatus, localMidnightUnix } = require('../game/time');
const { getCalendar, getProfile, getLeaderboard } = require('../db/database');

const V2 = MessageFlags.IsComponentsV2;
const accent = 0xC52C55;
function text(content) { return new TextDisplayBuilder().setContent(content); }
function container() { return new ContainerBuilder().setAccentColor(accent); }
function calendarRows(guildId,userId) {
  const days = getCalendar(guildId,userId,config.eventYear,config.startDay,config.endDay);
  const status = eventStatus();
  const rows=[];
  for(let i=0;i<days.length;i+=5) {
    const buttons=days.slice(i,i+5).map(item=> {
      const isToday=status.availableDay===item.day;
      let label=String(item.day);
      let style=ButtonStyle.Secondary;
      let disabled=true;
      if(item.claimed) { label=`✓ ${item.day}`; style=ButtonStyle.Success; }
      else if(isToday) { label=`🎁 ${item.day}`; style=ButtonStyle.Primary; disabled=false; }
      else if(status.availableDay && item.day < status.availableDay) { label=`⌛ ${item.day}`; }
      else { label=`🔒 ${item.day}`; }
      return new ButtonBuilder().setCustomId(`hitaya:open:${item.day}`).setLabel(label).setStyle(style).setDisabled(disabled);
    });
    rows.push(new ActionRowBuilder().addComponents(buttons));
  }
  return rows;
}
function mainPanel() {
  // Le visuel principal est une image PNG : c’est la seule façon fiable
  // d’obtenir une mise en page graphique riche dans un message Discord.
  // Les actions restent de vrais boutons Discord interactifs.
  const c = new ContainerBuilder().setAccentColor(0xD63384);
  const imagePath = require('node:path').join(__dirname, '../../public/assets/hitaya-discord-panel.png');
  const imageName = 'hitaya-discord-panel.png';

  c.addMediaGalleryComponents(
    new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder()
        .setURL(`attachment://${imageName}`)
        .setDescription('Présentation Hitaya Christmas : calendrier, période, récompenses et participation')
    )
  );

  c.addActionRowComponents(new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('hitaya:calendar')
      .setLabel('Ouvrir le calendrier')
      .setEmoji('🎁')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('hitaya:profile')
      .setLabel('Mon profil')
      .setEmoji('👤')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('hitaya:leaderboard')
      .setLabel('Classement')
      .setEmoji('🏆')
      .setStyle(ButtonStyle.Secondary)
  ));

  return {
    components: [c],
    files: [new AttachmentBuilder(imagePath, { name: imageName })],
    flags: V2
  };
}
function calendarPanel(guildId,userId) {
  const status=eventStatus();
  const c=container();
  c.addTextDisplayComponents(text('# 🎁 Ton calendrier de l’Avent\nChaque case correspond à une journée. Seule la case du jour peut être ouverte.'));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addTextDisplayComponents(text(`**Période :** 10–31 décembre ${config.eventYear}\n**Aujourd’hui :** ${status.inPeriod ? `${status.availableDay} décembre` : 'Hors période de l’événement'}\n**Fuseau horaire :** ${config.timezone}`));
  const rows=calendarRows(guildId,userId);
  // Les 22 cases occupent cinq rangées ; le bouton Retour tient dans la dernière rangée.
  rows[rows.length-1].addComponents(new ButtonBuilder().setCustomId('hitaya:home').setLabel('Retour').setStyle(ButtonStyle.Secondary));
  c.addActionRowComponents(...rows);
  return { components:[c], flags:V2, ephemeral:true };
}
function profilePanel(guildId,userId) {
  const profile=getProfile(guildId,userId);
  const c=container();
  c.addTextDisplayComponents(text('# 👤 Ton profil Hitaya\n' + (profile ? `**${profile.username}**\n💎 Solde : **${profile.points.toLocaleString('fr-FR')} points casino**` : 'Tu n’as pas encore participé au calendrier.')));
  c.addTextDisplayComponents(text('Les points affichés sont une monnaie virtuelle du jeu.'));
  c.addActionRowComponents(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('hitaya:calendar').setLabel('Voir mon calendrier').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('hitaya:home').setLabel('Retour').setStyle(ButtonStyle.Secondary)));
  return {components:[c],flags:V2,ephemeral:true};
}
function leaderboardPanel(guildId) {
  const rows=getLeaderboard(guildId,config.eventYear,10);
  const body=rows.length ? rows.map((r,i)=>`${i+1}. **${r.username}** — ${r.score.toLocaleString('fr-FR')} pts · ${r.opened}/22 cases`).join('\n') : 'Le classement apparaîtra après les premières ouvertures.';
  const c=container();
  c.addTextDisplayComponents(text('# 🏆 Classement Hitaya\n' + body));
  c.addActionRowComponents(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('hitaya:home').setLabel('Retour').setStyle(ButtonStyle.Secondary)));
  return {components:[c],flags:V2,ephemeral:true};
}
function rewardPanel(reward,balance) {
  const c=container();
  c.addTextDisplayComponents(text('# 🎉 Félicitations !\nTu viens d’ouvrir ta case Hitaya Christmas.'));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addTextDisplayComponents(text(`## 🎁 ${reward.label}\n${reward.type==='points' ? `Ton nouveau solde : **${balance.toLocaleString('fr-FR')} points casino**.` : 'Un membre de l’équipe te contactera pour organiser la remise de ton lot. Pense à ouvrir tes messages privés.'}`));
  c.addTextDisplayComponents(text('Merci de participer à Hitaya Christmas !'));
  return {components:[c],flags:V2,ephemeral:true};
}
module.exports={V2,mainPanel,calendarPanel,profilePanel,leaderboardPanel,rewardPanel};
