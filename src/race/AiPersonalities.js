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
    name: 'Bea Santos',
    trait: 'Apex Hunter',
    intro: 'Leaves no room on the inside of a corner.',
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
    name: 'Miguel Valdez',
    trait: 'Draft Tactician',
    intro: 'Sits in your slipstream, then strikes.',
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
    name: 'Carmela Reyes',
    trait: 'Precision Pro',
    intro: 'Never misses a braking point.',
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
    name: 'Paolo Lim',
    trait: 'Drift Specialist',
    intro: 'Fastest through tight town corners.',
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
    name: 'Rommel Bautista',
    trait: 'Muscle Defender',
    intro: 'Hard to pass once in front.',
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

/**
 * The one rival to point out before a race, with the reason shown to the player.
 * Cup rounds after the first: the rival closest to you on Cup points.
 * Otherwise: the rival with the best head-to-head record against you this session,
 * or failing that, the rival strongest on this track's terrain.
 * `headToHead` maps rival id -> { theirWins, yourWins }; `cupTotals` maps id -> points (player is 'player').
 */
export function pickRivalToWatch({ trackTheme, headToHead = {}, cupTotals = null } = {}) {
  const roster = AI_RIVAL_ROSTER;
  if (cupTotals && Object.values(cupTotals).some((v) => v > 0)) {
    const mine = cupTotals.player || 0;
    let best = null;
    for (const r of roster) {
      const diff = (cupTotals[r.id] || 0) - mine;
      if (!best || Math.abs(diff) < Math.abs(best.diff) || (Math.abs(diff) === Math.abs(best.diff) && diff > best.diff)) {
        best = { rival: r, diff };
      }
    }
    const n = Math.abs(best.diff);
    const pts = n === 1 ? 'pt' : 'pts';
    const reason =
      best.diff > 0 ? `Cup nemesis, ${n} ${pts} ahead of you` : best.diff < 0 ? `Cup nemesis, ${n} ${pts} behind you` : 'Cup nemesis, level on points';
    return { rival: best.rival, reason };
  }

  let leader = null;
  for (const r of roster) {
    const rec = headToHead[r.id];
    if (!rec) continue;
    const margin = rec.theirWins - rec.yourWins;
    if (margin > 0 && (!leader || margin > leader.margin)) leader = { rival: r, margin, rec };
  }
  if (leader) {
    return { rival: leader.rival, reason: `Leads you ${leader.rec.theirWins}–${leader.rec.yourWins} this session` };
  }

  let fastest = roster[0];
  const pace = (r) => (r.skill || 1) * (r.biomeSkill?.[trackTheme] || 1);
  for (const r of roster) if (pace(r) > pace(fastest)) fastest = r;
  return { rival: fastest, reason: 'Strongest on this track' };
}
