/**
 * 5 Distinct Named AI Rivals (making a full 6-car starting grid) + Difficulty Presets.
 */
export const AI_DIFFICULTY_LEVELS = Object.freeze({
  rookie: {
    id: 'rookie',
    label: 'Rookie',
    basePace: 0.85,
    rubberBandUp: 0.045,
    rubberBandDown: 0.11,
    reactionDelayMax: 0.36
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    basePace: 0.925,
    rubberBandUp: 0.065,
    rubberBandDown: 0.075,
    reactionDelayMax: 0.22
  },
  ace: {
    id: 'ace',
    label: 'Ace',
    basePace: 0.975,
    rubberBandUp: 0.075,
    rubberBandDown: 0.045,
    reactionDelayMax: 0.12
  }
});

export const AI_RIVAL_ROSTER = Object.freeze([
  {
    id: 'rival-1',
    name: 'Elena Rossi',
    trait: 'Apex Hunter',
    carId: 'veloce-strada',
    modelKey: 'supercar-wedge',
    paintHex: 0xff6b1a,
    dotColor: '#ff6b1a',
    skill: 1.01,
    aggression: 0.82,
    preferredOffset: -0.9,
    lineBias: 1.12,
    biomeSkill: { countryside: 1.02, town: 0.985, desert: 1.005 }
  },
  {
    id: 'rival-2',
    name: 'Marcus Vance',
    trait: 'Draft Tactician',
    carId: 'spectre-vanta',
    modelKey: 'supercar-gtr',
    paintHex: 0x1d6ff2,
    dotColor: '#3b82f6',
    skill: 0.995,
    aggression: 0.68,
    preferredOffset: 0.9,
    lineBias: 0.95,
    draftSeek: true,
    biomeSkill: { countryside: 0.995, town: 1.005, desert: 1.015 }
  },
  {
    id: 'rival-3',
    name: 'Sofia Lind',
    trait: 'Precision Pro',
    carId: 'apex-v12',
    modelKey: 'supercar-v12',
    paintHex: 0x8b5cf6,
    dotColor: '#a78bfa',
    skill: 0.985,
    aggression: 0.74,
    preferredOffset: -0.5,
    lineBias: 1.02,
    biomeSkill: { countryside: 1.01, town: 0.995, desert: 0.995 }
  },
  {
    id: 'rival-4',
    name: 'Kenji Sato',
    trait: 'Drift Specialist',
    carId: 'kuro-rx',
    modelKey: 'supercar-rx',
    paintHex: 0x10b981,
    dotColor: '#34d399',
    skill: 0.97,
    aggression: 0.85,
    preferredOffset: 1.4,
    lineBias: 0.90,
    biomeSkill: { countryside: 0.98, town: 1.035, desert: 0.99 }
  },
  {
    id: 'rival-5',
    name: 'Viktor Novak',
    trait: 'Muscle Defender',
    carId: 'titan-v8',
    modelKey: 'supercar-muscle',
    paintHex: 0xf5b700,
    dotColor: '#facc15',
    skill: 0.955,
    aggression: 0.62,
    preferredOffset: -1.5,
    lineBias: 0.78,
    defendInside: true,
    biomeSkill: { countryside: 0.985, town: 0.97, desert: 1.03 }
  }
]);
