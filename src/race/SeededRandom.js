/**
 * Deterministic Seeded PRNG (Mulberry32) (`AGENT_RULES.md` §8, `PROJECT_BRIEF.md` §9.4).
 * Default seed is `424242` so consecutive race runs from the same start state
 * execute with 100% repeatable AI behavior.
 */
export const DEFAULT_RACE_SEED = 424242;

export function createSeededRandom(seed = DEFAULT_RACE_SEED) {
  let state = (seed >>> 0) || DEFAULT_RACE_SEED;

  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + nextFloat() * (max - min);
  }

  function reset(newSeed = DEFAULT_RACE_SEED) {
    state = (newSeed >>> 0) || DEFAULT_RACE_SEED;
  }

  return {
    getSeed: () => seed,
    nextFloat,
    range,
    reset
  };
}
