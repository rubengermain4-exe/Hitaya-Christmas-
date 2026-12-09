const express=require('express');
const session=require('express-session');
const SQLiteStore=require('connect-sqlite3')(session);
const path=require('node:path');
const crypto=require('node:crypto');
const config=require('../config');
const {eventStatus,localMidnightUnix}=require('../game/time');
const {client}=require('../bot/client');
const {claimDay,getCalendar,getProfile,getLeaderboard,getClaimHistory}=require('../db/database');

const app=express();
app.set('trust proxy',1);
app.use(express.json());
app.use(session({
  store:new SQLiteStore({db:'sessions.sqlite',dir:path.resolve('./data')}),
  secret:config.sessionSecret,
  resave:false,saveUninitialized:false,
  cookie:{httpOnly:true,sameSite:'lax',secure:config.nodeEnv==='production',maxAge:7*24*60*60*1000}
}));
app.get('/terms',(req,res)=>res.sendFile(path.resolve('./public/terms.html')));
app.get('/privacy',(req,res)=>res.sendFile(path.resolve('./public/privacy.html')));
app.get('/',(req,res,next)=>req.query.frame_id?res.sendFile(path.resolve('./public/activity.html')):next());
app.use(express.static(path.resolve('./public')));

// --- Appartenance au serveur : vérifiée via le bot (met en cache 60 s) ---
const memberCache=new Map();
async function isMember(userId){
  const hit=memberCache.get(userId);if(hit&&hit.exp>Date.now())return hit.ok;
  const guild=client.guilds.cache.get(config.guildId);
  if(!guild)return null; // bot pas encore connecté
  let ok;
  try{await guild.members.fetch(userId);ok=true;}
  catch(e){if(e&&e.code===10007)ok=false;else return null;} // 10007 = membre inconnu
  memberCache.set(userId,{ok,exp:Date.now()+60000});
  return ok;
}
// --- Jeton de l'Activité Discord -> utilisateur (cache 5 min) ---
const tokenCache=new Map();
async function userFromToken(token){
  const hit=tokenCache.get(token);if(hit&&hit.exp>Date.now())return hit.user;
  const r=await fetch('https://discord.com/api/users/@me',{headers:{Authorization:`Bearer ${token}`}});
  if(!r.ok)return null;
  const d=await r.json();if(!d.id)return null;
  const user={id:d.id,username:d.global_name||d.username,avatar:d.avatar?`https://cdn.discordapp.com/avatars/${d.id}/${d.avatar}.png?size=128`:null};
  if(tokenCache.size>2000)tokenCache.clear();
  tokenCache.set(token,{user,exp:Date.now()+300000});
  return user;
}
async function requireAuth(req,res,next){
  try{
    const h=req.headers.authorization||'';
    if(h.startsWith('Bearer ')){
      const user=await userFromToken(h.slice(7));
      if(!user)return res.status(401).json({error:'Connexion Discord requise.'});
      const member=await isMember(user.id);
      if(member===null)return res.status(503).json({error:'Le bot n’est pas encore connecté. Réessaie dans un instant.'});
      if(!member)return res.status(403).json({error:'Tu dois être membre du serveur Discord pour participer.'});
      req.user=user;return next();
    }
    if(req.session.discordUser){req.user=req.session.discordUser;return next();}
    return res.status(401).json({error:'Connexion Discord requise.'});
  }catch(e){console.error('Auth error',e);return res.status(500).json({error:'Erreur de connexion.'});}
}
function oauthConfigOk(){return config.clientId&&config.clientSecret&&config.guildId;}
app.get('/auth/discord',(req,res)=>{
  if(!oauthConfigOk())return res.status(503).send('Configure DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET et DISCORD_GUILD_ID dans .env.');
  const state=crypto.randomBytes(24).toString('hex');req.session.oauthState=state;
  const redirect=`${config.webBaseUrl}/auth/discord/callback`;
  const params=new URLSearchParams({client_id:config.clientId,redirect_uri:redirect,response_type:'code',scope:'identify guilds',state});
  res.redirect(`https://discord.com/oauth2/authorize?${params}`);
});
app.get('/auth/discord/callback',async(req,res)=>{
  try{
    if(!req.query.code||!req.query.state||req.query.state!==req.session.oauthState)return res.status(400).send('État OAuth invalide. Recommence la connexion.');
    delete req.session.oauthState;
    const redirect=`${config.webBaseUrl}/auth/discord/callback`;
    const tokenResponse=await fetch('https://discord.com/api/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,grant_type:'authorization_code',code:req.query.code,redirect_uri:redirect})});
    const tokenData=await tokenResponse.json();if(!tokenResponse.ok)throw new Error(tokenData.error_description||'Échec OAuth2');
    const headers={Authorization:`Bearer ${tokenData.access_token}`};
    const userResponse=await fetch('https://discord.com/api/users/@me',{headers});const user=await userResponse.json();
    const guildsResponse=await fetch('https://discord.com/api/users/@me/guilds',{headers});
    if(!guildsResponse.ok)throw new Error('Impossible de vérifier les serveurs Discord du compte.');
    const guilds=await guildsResponse.json();
    if(!guilds.some(g=>g.id===config.guildId))return res.status(403).send('Tu dois être membre du serveur Discord associé pour accéder au calendrier.');
    req.session.discordUser={id:user.id,username:user.global_name||user.username,avatar:user.avatar?`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`:null};
    res.redirect('/');
  }catch(error){console.error('OAuth error',error);res.status(500).send('Connexion Discord impossible. Vérifie la configuration OAuth2.');}
});
app.post('/auth/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/me',requireAuth,(req,res)=>{
  const u=req.user;
  const profile=getProfile(config.guildId,u.id);
  res.json({user:u,profile,year:config.eventYear,timezone:config.timezone});
});
app.get('/api/calendar',requireAuth,(req,res)=>{
  const status=eventStatus();
  let nextOpenAt=null; // moment (ms) de la prochaine ouverture, pour le compte à rebours
  if(status.before)nextOpenAt=localMidnightUnix(config.eventYear,config.startMonth,config.startDay)*1000;
  else if(status.inPeriod&&status.availableDay<config.endDay)nextOpenAt=localMidnightUnix(config.eventYear,config.startMonth,status.availableDay+1)*1000;
  res.json({days:getCalendar(config.guildId,req.user.id,config.eventYear,config.startDay,config.endDay),status,nextOpenAt,history:getClaimHistory(config.guildId,req.user.id,config.eventYear),stocks:config.stocks});
});
app.post('/api/claim',requireAuth,async(req,res)=>{
  const status=eventStatus();const day=Number(req.body.day);
  const canOpen = Number.isInteger(day) && day >= config.startDay && day <= config.endDay && !status.before && (status.after || (status.inPeriod && day <= status.availableDay));
  if(!canOpen)return res.status(400).json({error:'Cette case n’est pas encore disponible.'});
  const member=await isMember(req.user.id);
  if(member===null)return res.status(503).json({error:'Le bot n’est pas encore connecté. Réessaie dans un instant.'});
  if(!member)return res.status(403).json({error:'Tu dois être membre du serveur Discord pour participer.'});
  const u=req.user;
  const result=claimDay({guildId:config.guildId,userId:u.id,username:u.username,avatar:u.avatar,year:config.eventYear,day,drawDay:status.inPeriod?status.availableDay:config.endDay,stockConfig:config.stocks});
  if(!result.ok)return res.status(409).json({error:'Tu as déjà ouvert cette case.'});
  res.json({ok:true,reward:result.reward.label,points:result.points,balance:result.balance,type:result.reward.type,rank:result.reward.rank});
});
app.get('/api/activity-config',(req,res)=>res.json({clientId:config.clientId}));
app.post('/api/token',async(req,res)=>{
  try{
    const code=req.body&&req.body.code;
    if(!code||typeof code!=='string')return res.status(400).json({error:'Code manquant.'});
    if(!config.clientId||!config.clientSecret)return res.status(503).json({error:'OAuth2 non configuré.'});
    const r=await fetch('https://discord.com/api/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,grant_type:'authorization_code',code})});
    const d=await r.json();
    if(!r.ok)return res.status(400).json({error:d.error_description||'Échec OAuth2'});
    res.json({access_token:d.access_token});
  }catch(e){console.error('Token error',e);res.status(500).json({error:'Connexion Discord impossible.'});}
});
app.get('/api/leaderboard',requireAuth,(req,res)=>res.json({rows:getLeaderboard(config.guildId,config.eventYear,20)}));
app.get('/api/logout',(req,res)=>req.session.destroy(()=>res.redirect('/')));

function startWeb(){app.listen(config.port,()=>console.log(`🌸 Site Hitaya : ${config.webBaseUrl} (port ${config.port})`));}
module.exports={app,startWeb};
