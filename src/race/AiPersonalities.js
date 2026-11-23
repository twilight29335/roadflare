/**
 * 5 Distinct Named AI Rivals (making a full 6-car starting grid) + Difficulty Presets.
 */
export const AI_DIFFICULTY_LEVELS = Object.freeze({
  rookie: {
    id: 'rookie',
    label: 'Rookie',
    basePace: 0.80,
    rubberBandUp: 0.03,
    rubberBandDown: 0.08
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    basePace: 0.91,
    rubberBandUp: 0.05,
    rubberBandDown: 0.06
  },
  ace: {
    id: 'ace',
    label: 'Ace',
    basePace: 1.01,
    rubberBandUp: 0.06,
    rubberBandDown: 0.03
  }
});

export const AI_RIVAL_ROSTER = Object.freeze([
  {
    id: 'rival-1',
    name: 'Elena Rossi',
    carId: 'veloce-f40',
    modelKey: 'supercar-wedge',
    paintHex: 0xff6b1a,
    dotColor: '#ff6b1a',
    skill: 1.03,
    aggression: 0.85,
    preferredOffset: -1.1
  },
  {
    id: 'rival-2',
    name: 'Marcus Vance',
    carId: 'spectre-gtr',
    modelKey: 'supercar-gtr',
    paintHex: 0x1d6ff2,
    dotColor: '#3b82f6',
    skill: 1.00,
    aggression: 0.65,
    preferredOffset: 1.1
  },
  {
    id: 'rival-3',
    name: 'Sofia Lind',
    carId: 'apex-v12',
    modelKey: 'supercar-v12',
    paintHex: 0x8b5cf6,
    dotColor: '#a78bfa',
    skill: 0.98,
    aggression: 0.78,
    preferredOffset: -0.6
  },
  {
    id: 'rival-4',
    name: 'Kenji Sato',
    carId: 'kuro-rx',
    modelKey: 'supercar-rx',
    paintHex: 0x10b981,
    dotColor: '#34d399',
    skill: 0.95,
    aggression: 0.72,
    preferredOffset: 1.6
  },
  {
    id: 'rival-5',
    name: 'Viktor Novak',
    carId: 'titan-v8',
    modelKey: 'supercar-muscle',
    paintHex: 0xf5b700,
    dotColor: '#facc15',
    skill: 0.92,
    aggression: 0.55,
    preferredOffset: -1.8
  }
]);
