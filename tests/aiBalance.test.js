import { describe, it, expect } from 'vitest';
import { TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { runRace } from '../tools/race-sim.mjs';

// Full headless races (real track, physics, AI and race session; ~1 s for all 9).
const results = {};
for (const def of TRACK_LIST) {
  results[def.id] = {};
  for (const d of ['rookie', 'pro', 'ace']) results[def.id][d] = runRace(def, d);
}

describe('AI difficulty and driving quality', () => {
  it('each difficulty is clearly faster than the one below it on every track', () => {
    for (const def of TRACK_LIST) {
      const r = results[def.id];
      expect(r.rookie.aiFastestSec - r.pro.aiFastestSec).toBeGreaterThan(2.0);
      expect(r.pro.aiFastestSec - r.ace.aiFastestSec).toBeGreaterThan(2.0);
    }
  });

  it('AI cars rarely hit the barriers (baseline was 107 hits over the 9 races)', () => {
    let hits = 0;
    for (const def of TRACK_LIST) for (const d of ['rookie', 'pro', 'ace']) hits += results[def.id][d].aiWallHits;
    expect(hits).toBeLessThanOrEqual(53);
  });

  it('every AI car finishes every race', () => {
    for (const def of TRACK_LIST) {
      for (const d of ['rookie', 'pro', 'ace']) {
        expect(Number.isFinite(results[def.id][d].aiSlowestSec)).toBe(true);
      }
    }
  });
});
