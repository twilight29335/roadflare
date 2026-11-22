import { describe, it, expect } from 'vitest';
import { createDefaultRoadDefinitions, HORIZON_ROUTES } from '../src/road/RoadDefinitions.js';
import { roadSampler } from '../src/road/RoadSampler.js';

describe('RoadSampler baseline safety net', () => {
  it('composes the default route with monotonically increasing arc length', () => {
    const roads = createDefaultRoadDefinitions();
    const composed = roadSampler.composeRoute(HORIZON_ROUTES['countryside-to-town-sprint'], roads, {
      spacingMeters: 1.5
    });

    expect(composed.samples.length).toBeGreaterThan(100);
    expect(composed.totalLengthMeters).toBeGreaterThan(500);

    for (let i = 1; i < composed.samples.length; i++) {
      expect(composed.samples[i].distanceMeters).toBeGreaterThan(
        composed.samples[i - 1].distanceMeters
      );
    }
  });

  it('produces unit-length tangent and right vectors at every sample', () => {
    const roads = createDefaultRoadDefinitions();
    const composed = roadSampler.composeRoute(HORIZON_ROUTES['stage-1-countryside-sprint'], roads, {
      spacingMeters: 2.0
    });

    for (const s of composed.samples) {
      expect(s.tangent.length()).toBeCloseTo(1, 3);
      expect(s.right.length()).toBeCloseTo(1, 3);
      expect(Math.abs(s.tangent.dot(s.right))).toBeLessThan(0.01);
    }
  });
});
