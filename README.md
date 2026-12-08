# HITAYA — L’hiver se joue ici

Refonte responsive et animée de l’activité saisonnière du bot Discord Hitaya. Elle reprend les 22 cases du calendrier du 10 au 31 décembre, les points casino, les neuf récompenses, le classement et les commandes d’administration visibles dans le bot fourni.

## Lancer le site

```bash
pnpm install
pnpm dev
```

`pnpm build` génère la version de production dans `dist/`.

## Prévisualisation

Le site fourni est un aperçu interactif autonome. Les données de joueur, l’horloge, les ouvertures de cases et le classement sont simulés et conservés localement dans le navigateur; aucune authentification Discord ni requête au bot n’est effectuée. Les visuels du calendrier et les illustrations Hitaya proviennent de l’archive fournie.
