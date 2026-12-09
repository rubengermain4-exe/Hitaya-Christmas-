// Poids bruts du tirage. Ils sont normalisés à chaque ouverture : ce ne sont
// pas des pourcentages finaux. 1 point de pourcentage = 10 000 unités.
// Les trois récompenses Casino conservent leurs anciens rapports de poids.
const casinoRewards = [
  { id: 'points_250', rank: 1, label: '250 points casino', type: 'points', points: 250, weight: 700000, premium: false },
  { id: 'points_500', rank: 2, label: '500 points casino', type: 'points', points: 500, weight: 200000, premium: false },
  { id: 'points_1000', rank: 3, label: '1 000 points casino', type: 'points', points: 1000, weight: 99125, premium: false }
];

// Chaque ligne représente un exemplaire distinct du stock. Les exemplaires
// multiples ont chacun le poids initial de leur catégorie et progressent
// individuellement à partir du lendemain de la fin de leur période.
const premiumRewards = [
  { id: 'decoration', rank: 4, label: 'Décoration Discord', type: 'physical', stockKey: 'decoration', premium: true, initialPercent: 2.5,
    releases: [{ id: 'decoration_s1', start: 10, end: 15, quantity: 1 }, { id: 'decoration_s2', start: 16, end: 20, quantity: 2 }, { id: 'decoration_s3', start: 21, end: 26, quantity: 1 }, { id: 'decoration_s4', start: 27, end: 31, quantity: 2 }] },
  { id: 'nitro_999', rank: 5, label: 'Nitro (9,99 €)', type: 'physical', stockKey: 'nitro_999', premium: true, initialPercent: 1,
    releases: [{ id: 'nitro_999_s1', start: 10, end: 15, quantity: 1 }, { id: 'nitro_999_s2', start: 16, end: 20, quantity: 1 }, { id: 'nitro_999_s3', start: 21, end: 26, quantity: 1 }, { id: 'nitro_999_s4', start: 27, end: 31, quantity: 2 }] },
  { id: 'robux_400', rank: 6, label: '400 Robux', type: 'physical', stockKey: 'robux_400', premium: true, initialPercent: 1,
    releases: [{ id: 'robux_400_s1', start: 10, end: 15, quantity: 1 }, { id: 'robux_400_s2', start: 16, end: 20, quantity: 1 }, { id: 'robux_400_s3', start: 21, end: 26, quantity: 1 }, { id: 'robux_400_s4', start: 27, end: 31, quantity: 1 }] },
  { id: 'robux_800', rank: 7, label: '800 Robux', type: 'physical', stockKey: 'robux_800', premium: true, initialPercent: 0.5,
    releases: [{ id: 'robux_800_s2', start: 16, end: 20, quantity: 1 }, { id: 'robux_800_s3', start: 21, end: 26, quantity: 1 }, { id: 'robux_800_s4', start: 27, end: 31, quantity: 1 }] },
  { id: 'robux_1200', rank: 8, label: '1 200 Robux', type: 'physical', stockKey: 'robux_1200', premium: true, initialPercent: 0.2,
    releases: [{ id: 'robux_1200_s3', start: 21, end: 26, quantity: 1 }, { id: 'robux_1200_s4', start: 27, end: 31, quantity: 1 }] },
  { id: 'nitro_9999', rank: 9, label: 'Nitro (99,99 €)', type: 'physical', stockKey: 'nitro_9999', premium: true, initialPercent: 0.05,
    releases: [{ id: 'nitro_9999_s4', start: 27, end: 31, quantity: 1 }] }
];

const totalStock = Object.fromEntries(premiumRewards.map(r => [r.stockKey, r.releases.reduce((n, s) => n + s.quantity, 0)]));
module.exports = { casinoRewards, premiumRewards, totalStock };
