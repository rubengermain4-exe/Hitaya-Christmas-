// `rank` = points de classement gagnés avec cette récompense (1 à 9).
// Les poids sont exprimés en millionièmes : leur somme vaut exactement 1 000 000 (100 %).
// En cas de lot premium épuisé, le gain est remplacé par 1 000 points casino virtuels.
const rewards = [
  { id: 'points_250', rank: 1, label: '250 points casino', type: 'points', points: 250, weight: 700000, premium: false },
  { id: 'points_500', rank: 2, label: '500 points casino', type: 'points', points: 500, weight: 200000, premium: false },
  { id: 'points_1000', rank: 3, label: '1 000 points casino', type: 'points', points: 1000, weight: 99125, premium: false },
  { id: 'decoration', rank: 4, label: 'Décoration (4,99 €)', type: 'physical', weight: 500, premium: true, stockKey: 'decoration' },
  { id: 'nitro_999', rank: 5, label: 'Nitro (9,99 €)', type: 'physical', weight: 200, premium: true, stockKey: 'nitro_999' },
  { id: 'robux_200', rank: 6, label: '200 Robux', type: 'physical', weight: 100, premium: true, stockKey: 'robux_200' },
  { id: 'robux_500', rank: 7, label: '500 Robux', type: 'physical', weight: 50, premium: true, stockKey: 'robux_500' },
  { id: 'robux_800', rank: 8, label: '800 Robux', type: 'physical', weight: 20, premium: true, stockKey: 'robux_800' },
  { id: 'nitro_9999', rank: 9, label: 'Nitro (99,99 €)', type: 'physical', weight: 5, premium: true, stockKey: 'nitro_9999' }
];

const total = rewards.reduce((sum, reward) => sum + reward.weight, 0);
if (total !== 1_000_000) throw new Error(`Les poids des récompenses doivent totaliser 1 000 000, actuellement : ${total}`);

module.exports = { rewards, TOTAL_WEIGHT: total };
