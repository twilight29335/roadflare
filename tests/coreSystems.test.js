import { describe, it, expect } from 'vitest';
import { createGearbox } from '../src/vehicle/Gearbox.js';
import { resolveCarCollisions } from '../src/physics/CollisionSystem.js';
import { createSaveSystem } from '../src/core/SaveSystem.js';

describe('Gearbox 6-speed automatic logic', () => {
  it('shifts up smoothly from gear 1 to 6 as speed climbs and engages R in reverse', () => {
    const gb = createGearbox({ maxForwardSpeedMps: 60 });
    let state = gb.update({ forwardSpeedMps: 0, speedMps: 0, throttle: 0, dt: 0.016 });
    expect(state.gearLabel).toBe('1');

    // Accelerate from 0 to 62 m/s over simulated frames
    for (let t = 0; t < 240; t++) {
      const v = (t / 240) * 62;
      state = gb.update({ forwardSpeedMps: v, speedMps: v, throttle: 1, dt: 0.05 });
    }
    expect(state.gearNumber).toBeGreaterThanOrEqual(5);
    expect(state.rpmNorm).toBeGreaterThan(0.5);

    const rev = gb.update({ forwardSpeedMps: -6, speedMps: 6, throttle: 0, dt: 0.05 });
    expect(rev.gearLabel).toBe('R');
  });
});

describe('CollisionSystem car-to-car response', () => {
  it('separates overlapping cars and exchanges closing impulse', () => {
    const makeMock = (x, z, vx) => ({
      carWrapper: { carPhysicsRoot: { position: { x, y: 0, z } } },
      state: { velocityX: vx, velocityZ: 0 }
    });
    const a = makeMock(0, 0, 20);
    const b = makeMock(1.8, 0, 5); // Overlapping (< 2.9m) and closing at 15 m/s

    const events = resolveCarCollisions([a, b]);
    expect(events.length).toBe(1);
    expect(events[0].involvesPlayer).toBe(true);
    expect(b.carWrapper.carPhysicsRoot.position.x - a.carWrapper.carPhysicsRoot.position.x).toBeGreaterThan(2.8);
    expect(a.state.velocityX).toBeLessThan(20);
    expect(b.state.velocityX).toBeGreaterThan(5);
  });
});

describe('SaveSystem progression & persistence', () => {
  it('unlocks next track and car when finishing podium on Greenvale Circuit', () => {
    const mem = new Map();
    const fakeStore = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    };

    const save = createSaveSystem(fakeStore);
    expect(save.isTrackUnlocked('greenvale-circuit')).toBe(true);
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(false);
    expect(save.isCarUnlocked('veloce-f40')).toBe(false);

    const outcome = save.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 112.4,
      bestLapSec: 36.2
    });

    expect(outcome.newlyUnlockedTrackId).toBe('harbor-town-sprint');
    expect(outcome.newlyUnlockedCarId).toBe('veloce-f40');
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(true);
    expect(save.isCarUnlocked('veloce-f40')).toBe(true);

    // Reload from fakeStore and verify persistence
    const save2 = createSaveSystem(fakeStore);
    expect(save2.isTrackUnlocked('harbor-town-sprint')).toBe(true);
    expect(save2.data.tracks['greenvale-circuit'].bestTimeSec).toBeCloseTo(112.4, 2);
  });
});
