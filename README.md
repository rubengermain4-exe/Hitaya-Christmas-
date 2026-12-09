# Hitaya Christmas 🎄

Bot Discord + calendrier Web interactif, avec Discord.js, Components V2, Express et SQLite. Le fond fourni est installé dans `public/assets/hitaya-background.webp`.

## Fonctionnalités incluses

- Calendrier du 10 au 31 décembre (22 cases).
- Une ouverture par membre et par jour, avec vérification côté serveur et contrainte SQL anti-doublon.
- Fuseau horaire configurable, par défaut `Africa/Libreville`.
- Tirage pondéré et normalisé à chaque ouverture : un seul lot est attribué, même lorsque les poids bruts dépassent 100 %.
- Récompenses Premium débloquées en quatre périodes (10–15, 16–20, 21–26 et 27–31 décembre).
- Chaque exemplaire Premium possède son propre poids initial et gagne +10 points de pourcentage par jour après la fin de sa période de déblocage, jusqu’à ce qu’il soit remporté.
- Les exemplaires gagnés sont retirés individuellement du stock ; un lot épuisé ne participe plus au tirage.
- Bot Discord avec panneau d’accueil Components V2 illustré par l’image Hitaya fournie, calendrier, profil, classement et commandes de gestion.
- Application Web avec connexion Discord OAuth2, calendrier, profil et classement.
- SQLite en mode WAL et transaction atomique pour les ouvertures concurrentes.

## Prérequis

- Node.js 20 ou supérieur.
- Une application créée dans le [Discord Developer Portal](https://discord.com/developers/applications).
- Un serveur Discord où tu peux installer le bot.

## Installation Windows (PowerShell ou CMD)

1. Décompresse le ZIP.
2. Ouvre un terminal dans le dossier `hitaya-christmas`.
3. Installe les dépendances :

```bash
npm install
```

4. Copie `.env.example` vers `.env` :

```powershell
Copy-Item .env.example .env
```

5. Dans Installation > Guild Install du portail Discord, active les scopes `bot` et `applications.commands`, puis autorise au minimum `View Channels` et `Send Messages`. Ajoute le bot au serveur cible.

6. Renseigne dans `.env` :
   - `DISCORD_TOKEN`
   - `DISCORD_CLIENT_ID`
   - `DISCORD_CLIENT_SECRET`
   - `DISCORD_GUILD_ID`
   - `SESSION_SECRET` (une longue valeur aléatoire)

7. Dans Discord Developer Portal > OAuth2 > Redirects, ajoute exactement :

`http://localhost:3000/auth/discord/callback`

8. Déploie les commandes slash :

```bash
npm run commands:deploy
```

9. Démarre le bot et le site :

```bash
npm start
```

- Site Web : http://localhost:3000
- Dans ton serveur Discord : `/hitaya setup`
- Statistiques admin : `/hitaya-stats`

## Système de drop

Les poids bruts sont définis dans `src/db/rewards.js`. Le moteur additionne les poids des récompenses disponibles, puis les normalise proportionnellement pour chaque ouverture. Les trois récompenses Casino conservent leurs rapports historiques (70 / 20 / 9,9125) ; leurs probabilités finales évoluent donc avec les récompenses Premium disponibles.

Taux initiaux Premium :

| Récompense | Taux initial par exemplaire | Stock total |
|---|---:|---:|
| Décoration Discord | 2,5 % | 6 |
| Nitro 9,99 € | 1 % | 5 |
| 400 Robux | 1 % | 4 |
| 800 Robux | 0,5 % | 3 |
| 1 200 Robux | 0,2 % | 2 |
| Nitro 99,99 € | 0,05 % | 1 |
| **Total** | — | **21** |

Le calendrier de déblocage est défini par exemplaire dans `src/db/rewards.js`. Un exemplaire non remporté commence à progresser le lendemain de la fin de sa période : +10 points de pourcentage par jour. Les exemplaires d'une même catégorie sont suivis séparément par période de sortie. Les exemplaires indisponibles, déjà gagnés ou épuisés sont exclus du tirage.

Les valeurs `STOCK_*` du fichier `.env` permettent de réduire le stock maximal par catégorie, sans dépasser le catalogue défini dans le code. Les gains premium sont enregistrés ; leur livraison reste manuelle par l'équipe.

## Calendrier et année

- `EVENT_TIMEZONE=Africa/Libreville`
- `EVENT_YEAR=` vide = année courante du serveur Node.
- Pour tester hors période, définis par exemple `EVENT_YEAR=2026` et adapte la date système ou la logique de test. En production, ne change pas l'année au milieu d'un événement.

Le calendrier autorise l’ouverture du cadeau du jour et la récupération de toute case précédente non ouverte. Les cases futures restent verrouillées. Les cadeaux manqués restent récupérables après le 31 décembre ; le calcul du tirage est alors plafonné au 31 décembre. Pour conserver l’accès à l’événement 2026 après le changement d’année et un redémarrage du serveur, fixe `EVENT_YEAR=2026` dans `.env`.

## Sécurité et déploiement

- Ne partage jamais le token Discord ni le secret OAuth2.
- Ne mets jamais `.env` sur GitHub.
- Pour la production, utilise HTTPS, un `SESSION_SECRET` fort, `NODE_ENV=production`, une URL publique dans `WEB_BASE_URL`, et ajoute l'URL HTTPS de callback dans le portail Discord.
- Le site demande les scopes OAuth2 `identify` et `guilds` afin de vérifier que l'utilisateur appartient à `DISCORD_GUILD_ID`. Le bot doit aussi être installé sur ce serveur.
- La session SQLite est pratique pour une instance unique. Pour plusieurs instances Web, il faudra un store de sessions partagé.
- Prévois des sauvegardes régulières du dossier `data/`.

## Limites de cette première version

- Les récompenses premium sont enregistrées ; leur livraison reste manuelle par l'équipe.
- Les quêtes de messages/vocal, les badges et les rôles automatiques sont prévus pour une phase ultérieure et ne sont pas encore activés dans cette base.
- Le calendrier Web et le bot partagent SQLite et doivent tourner sur le même serveur/disque persistant.
- Les points casino sont virtuels dans cette version. Toute conversion en argent ou en biens doit être étudiée séparément avant activation.


## Règles du calendrier
- Les cases des jours précédents restent ouvrables tant qu'elles n'ont pas été réclamées, y compris après la fin de l'événement.
- Les probabilités Premium sont calculées à la date réelle de l'ouverture (ou au 31 décembre après l'événement), même lorsqu'un joueur récupère un cadeau manqué.
- Le mode démo simule localement les mêmes récompenses, stocks, périodes de déblocage et augmentations quotidiennes que le moteur réel. Les données de démonstration ne sont jamais enregistrées dans SQLite.
