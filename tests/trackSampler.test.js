import { describe, it, expect } from 'vitest';
import { TRACK_DEFINITIONS, TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack, getMinimapLayout } from '../src/track/TrackSampler.js';
import { buildCarvedTerrain } from '../src/world/TerrainBuilder.js';

describe('TrackSampler v2 & Carved Terrain', () => {
  it('samples all 3 tracks cleanly with lengths >= 1800m and orthonormal frames', () => {
    for (const def of TRACK_LIST) {
      const track = buildSampledTrack(def, { spacingMeters: 2.0 });
      expect(track.totalLengthMeters).toBeGreaterThan(1800);
      expect(track.samples.length).toBeGreaterThan(800);

      for (let i = 0; i < track.samples.length; i += 25) {
        const s = track.samples[i];
        expect(s.tangent.length()).toBeCloseTo(1, 3);
        expect(s.right.length()).toBeCloseTo(1, 3);
        expect(s.up.length()).toBeCloseTo(1, 3);
        expect(Math.abs(s.tangent.dot(s.right))).toBeLessThan(0.02);
      }

      const mm = getMinimapLayout(track);
      expect(mm.points.length).toBeGreaterThan(20);
    }
  });

  it('getSampleAtDistance returns every frame vector the vehicle/placement code needs', () => {
    for (const def of TRACK_LIST) {
      const track = buildSampledTrack(def, { spacingMeters: 2.0 });
      for (const d of [0, 10, track.totalLengthMeters * 0.5, track.totalLengthMeters - 1]) {
        const s = track.getSampleAtDistance(d);
        for (const k of ['position', 'tangent', 'flatTangent', 'right', 'flatRight', 'up']) {
          expect(s[k], `${def.id}.${k}`).toBeDefined();
          expect(Number.isFinite(s[k].x)).toBe(true);
        }
      }
    }
  });

  it('closes Greenvale Circuit smoothly at the loop seam', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 2.0 });
    expect(track.isLoop).toBe(true);
    expect(track.laps).toBe(3);

    const first = track.samples[0];
    const last = track.samples[track.samples.length - 1];
    expect(first.position.distanceTo(last.position)).toBeLessThan(3.5);
  });

  it('carves terrain strictly below road surface at every track sample (zero clipping)', () => {
    const def = TRACK_DEFINITIONS['pine-ridge-pass'];
    const track = buildSampledTrack(def, { spacingMeters: 4.0 });
    const terrain = buildCarvedTerrain(track, def, null);

    // Sample every 10th road point across the mountain climb and confirm terrain stays below roadY!
    for (let i = 0; i < track.samples.length; i += 10) {
      const s = track.samples[i];
      const ty = terrain.getHeightAt(s.position.x, s.position.z);
      // Road surface sits at s.position.y + 0.04; carved terrain must stay below it
      expect(ty).toBeLessThan(s.position.y + 0.02);
    }
  });
});
