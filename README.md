# Hitaya Christmas 🎄

Bot Discord + calendrier Web interactif, avec Discord.js, Components V2, Express et SQLite. Le fond fourni est installé dans `public/assets/hitaya-background.webp`.

## Fonctionnalités incluses

- Calendrier du 10 au 31 décembre (22 cases).
- Une ouverture par membre et par jour, avec vérification côté serveur et contrainte SQL anti-doublon.
- Fuseau horaire configurable, par défaut `Africa/Libreville`.
- Tirage pondéré avec les pourcentages fournis : 70 %, 20 %, 9,9125 %, 0,05 %, 0,02 %, 0,01 %, 0,005 %, 0,002 %, 0,0005 %.
- Stocks premium plafonnés. Si un lot premium est épuisé, le gain est remplacé par 1 000 points casino virtuels.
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

## Configuration des lots

Les poids sont dans `src/db/rewards.js`. Leur somme doit rester égale à 1 000 000 (100 %).

Stocks par défaut (à modifier dans `.env`) :

| Lot | Stock maximal |
|---|---:|
| Décoration 4,99 € | 22 |
| Nitro 9,99 € | 9 |
| 200 Robux | 5 |
| 500 Robux | 3 |
| 800 Robux | 1 |
| Nitro 99,99 € | 1 |

Ces plafonds sont des valeurs initiales proposées, pas une garantie de budget global. Vérifie les prix, taxes, conditions des fournisseurs et ton budget avant de lancer l'événement. Les lots physiques sont enregistrés comme gains à remettre manuellement ; le bot n'effectue aucun achat ni transfert automatique.

## Calendrier et année

- `EVENT_TIMEZONE=Africa/Libreville`
- `EVENT_YEAR=` vide = année courante du serveur Node.
- Pour tester hors période, définis par exemple `EVENT_YEAR=2026` et adapte la date système ou la logique de test. En production, ne change pas l'année au milieu d'un événement.

Le calendrier n'autorise l'ouverture que le jour courant, entre le 10 et le 31 décembre. Les cases passées non ouvertes ne peuvent pas être récupérées.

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
