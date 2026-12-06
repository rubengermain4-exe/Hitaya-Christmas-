# Hitaya Christmas — refonte de la Discord Activity

Cette version remplace l'ancienne interface de l'Activity par une mise en page inspirée de la maquette fournie : navigation latérale, calendrier central, profil, compte à rebours et panneaux de récompenses.

## Fichiers modifiés
- `public/activity.html` : nouvelle structure de l'interface.
- `public/activity.css` : nouveau thème graphique responsive (ordinateur, tablette et mobile).
- `public/activity.js` : branchement des nouveaux éléments de navigation et des compteurs sur les API déjà existantes.

## Installation
1. Fais une copie de sauvegarde de ton projet actuel.
2. Remplace les trois fichiers ci-dessus par ceux de cette archive.
3. **Conserve ton fichier `.env` actuel localement** : il n'est volontairement pas inclus dans cette archive.
4. Dans le dossier du projet, exécute `npm install` si nécessaire.
5. Lance le bot avec `npm start`, puis ouvre l'Activity depuis Discord.

La refonte conserve les routes existantes (`/api/me`, `/api/calendar`, `/api/claim`, `/api/leaderboard`) et ne change pas le système de récompenses ou la base SQLite.

## À savoir
- Les points, l'avatar, le nom, les cases ouvertes, le calendrier, le compte à rebours et le classement utilisent les données de ton serveur.
- Les visuels de récompenses dans le panneau latéral sont des aperçus décoratifs des catégories, pas une promesse de lots précis.
- Le menu « Quêtes » affiche volontairement un message « bientôt » : le projet ne possède pas encore de système de quêtes côté serveur.
- L'interface utilise l'image `public/assets/hitaya-background.webp` déjà présente dans le projet.
