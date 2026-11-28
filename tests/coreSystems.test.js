import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { createGearbox } from '../src/vehicle/Gearbox.js';
import { resolveCarCollisions } from '../src/physics/CollisionSystem.js';
import { createSaveSystem } from '../src/core/SaveSystem.js';
import { disposeHierarchy } from '../src/world/WorldDisposal.js';
import { rigCarWheels } from '../src/vehicle/WheelRig.js';
import { CAR_CATALOG } from '../src/vehicle/CarCatalog.js';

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
    const b = makeMock(1.8, 0, 5); // Side by side (heading 0 faces -Z), overlapping the 2.1 m width, closing at 15 m/s

    const events = resolveCarCollisions([a, b]);
    expect(events.length).toBe(1);
    expect(events[0].involvesPlayer).toBe(true);
    expect(b.carWrapper.carPhysicsRoot.position.x - a.carWrapper.carPhysicsRoot.position.x).toBeGreaterThanOrEqual(2.1);
    expect(a.state.velocityX).toBeLessThan(20);
    expect(b.state.velocityX).toBeGreaterThan(5);
  });

  // Cars are 2.1 m wide and 4.5 m long. Heading 0 faces -Z, so Z offsets are nose-to-tail.
  const car = (x, z, yaw = 0) => ({
    carWrapper: { carPhysicsRoot: { position: { x, y: 0, z } } },
    state: { velocityX: 0, velocityZ: 0, headingYawRad: yaw }
  });
  const touches = (a, b) => {
    const before = { ...b.carWrapper.carPhysicsRoot.position };
    resolveCarCollisions([a, b]);
    const after = b.carWrapper.carPhysicsRoot.position;
    return before.x !== after.x || before.z !== after.z;
  };

  it('uses the car box shape: nose-to-tail contact at 4.5 m, side-by-side contact at 2.1 m', () => {
    expect(touches(car(0, 0), car(0, 4.3))).toBe(true); // 0.2 m into the rear bumper
    expect(touches(car(0, 0), car(0, 4.7))).toBe(false); // 0.2 m gap (circles collided up to 2.9 m)
    expect(touches(car(0, 0), car(2.0, 0))).toBe(true);
    expect(touches(car(0, 0), car(2.3, 0))).toBe(false); // circles collided here: the old phantom side gap
  });

  it('respects heading: a car turned 90 degrees presents its long side', () => {
    // B turned sideways: ahead of A the contact distance is 2.25 + 1.05 = 3.3 m (A's nose to B's side),
    // and beside A it is 1.05 + 2.25 = 3.3 m (A's side to B's nose).
    expect(touches(car(0, 0), car(0, 3.2, Math.PI / 2))).toBe(true);
    expect(touches(car(0, 0), car(0, 3.4, Math.PI / 2))).toBe(false);
    expect(touches(car(0, 0), car(3.2, 0, Math.PI / 2))).toBe(true);
    expect(touches(car(0, 0), car(3.4, 0, Math.PI / 2))).toBe(false);
  });

  it('pushes a rear-ended car forward along the road, not sideways', () => {
    const a = car(0, 0);
    const b = car(0.3, -4.2); // B is ahead (-Z) and slightly offset
    a.state.velocityZ = -40; // A closing from behind at 40 m/s vs B at 30 m/s
    b.state.velocityZ = -30;
    resolveCarCollisions([a, b]);
    expect(b.state.velocityZ).toBeLessThan(-30); // B gains forward speed
    expect(Math.abs(b.state.velocityX)).toBeLessThan(0.01); // no sideways kick
  });
});

describe('SaveSystem session isolation & settings persistence', () => {
  it('starts with only the first track open, keeps all cars unlocked, keeps progress in-memory only, and persists only settings', () => {
    const mem = new Map();
    const fakeStore = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    };

    const save = createSaveSystem(fakeStore);
    expect(save.isTrackUnlocked('greenvale-circuit')).toBe(true);
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(false);
    expect(save.isTrackUnlocked('redrock-canyon-gp')).toBe(false);
    expect(save.isCarUnlocked('atlas-4x4')).toBe(true);

    save.updateSettings({ masterVolume: 0.6, steeringSensitivity: 1.25, speedLinesEnabled: false });
    save.selectCar('spectre-vanta');
    save.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 112.4,
      bestLapSec: 36.2
    });
    expect(save.data.tracks['greenvale-circuit'].bestTimeSec).toBeCloseTo(112.4, 2);
    expect(save.data.career.cupPoints).toBeGreaterThan(0);

    // Reload from fakeStore: settings persist, but gameplay progress resets cleanly for a fresh session
    const save2 = createSaveSystem(fakeStore);
    expect(save2.data.settings.masterVolume).toBeCloseTo(0.6, 2);
    expect(save2.data.settings.steeringSensitivity).toBeCloseTo(1.25, 2);
    expect(save2.data.settings.speedLinesEnabled).toBe(false);
    expect(save2.data.tracks['greenvale-circuit'].bestTimeSec).toBeNull();
    expect(save2.data.career.cupPoints).toBe(0);
    expect(save2.data.selectedCarId).toBe('apex-v12');
  });
});

describe('WorldDisposal texture safety & WheelRig canonical rigging', () => {
  it('preserves shared textures when disposeTextures is false (default)', () => {
    const tex = new THREE.Texture();
    const texSpy = vi.spyOn(tex, 'dispose');
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const geoSpy = vi.spyOn(geo, 'dispose');
    const mat = new THREE.MeshStandardMaterial({ map: tex });
    const matSpy = vi.spyOn(mat, 'dispose');

    const root = new THREE.Group();
    root.add(new THREE.Mesh(geo, mat));
    disposeHierarchy(root);

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).not.toHaveBeenCalled();
  });

  it('rigs Wheel.001..004, Circle* (with or without dot), Tire* (skipping Spare Tire), Mesh3..7 (space or underscore), and explicit buggy wheels', () => {
    const cases = [
      { names: ['Wheel.001', 'Wheel.002', 'Wheel.003', 'Wheel.004'] },
      { names: ['Circle', 'Circle.001', 'Circle.002', 'Circle.003'] },
      { names: ['Circle', 'Circle001', 'Circle002', 'Circle003'] },
      { names: ['Spare Tire', 'Tire1', 'Tire2', 'Tire3', 'Tire4'] },
      { names: ['Mesh3 Model', 'Mesh5 Model', 'Mesh6 Model', 'Mesh7 Model'] },
      { names: ['Mesh3_Model', 'Mesh5_Model', 'Mesh6_Model', 'Mesh7_Model'] },
      { names: CAR_CATALOG['dune-buggy'].wheelNodeNames, explicit: true }
    ];

    for (const c of cases) {
      const visualRoot = new THREE.Group();
      const normHolder = new THREE.Group();
      visualRoot.add(normHolder);

      const coords = [
        [-0.9, 0.35, -1.4],
        [0.9, 0.35, -1.4],
        [-0.9, 0.35, 1.4],
        [0.9, 0.35, 1.4],
        [0.0, 0.9, 2.2]
      ];
      let wheelPosIdx = 0;
      c.names.forEach((name) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.7), new THREE.MeshBasicMaterial());
        m.name = name;
        const p = name.toLowerCase().includes('spare') ? coords[4] : coords[wheelPosIdx++ % 4];
        m.position.set(p[0], p[1], p[2]);
        normHolder.add(m);
      });

      const rig = rigCarWheels(normHolder, visualRoot, {
        wheelNodeNames: c.explicit ? c.names : null
      });
      expect(rig.allSpinPivots.length).toBe(4);
      expect(rig.frontSteerPivots.length).toBe(2);
    }
  });
});

describe('Session track progression', () => {
  const race = (save, trackId, rank, mode = 'race') =>
    save.recordRaceResult({ trackId, rank, totalTimeSec: 120, bestLapSec: 40, mode });

  it('unlocks the next track after a podium finish and reports it once', () => {
    const save = createSaveSystem(null);
    const outcome = race(save, 'greenvale-circuit', 3);
    expect(outcome.newlyUnlockedTrackId).toBe('harbor-town-sprint');
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(true);
    expect(race(save, 'greenvale-circuit', 1).newlyUnlockedTrackId).toBeNull();
  });

  it('does not unlock anything for 4th place or a time attack run', () => {
    const save = createSaveSystem(null);
    expect(race(save, 'greenvale-circuit', 4).newlyUnlockedTrackId).toBeNull();
    expect(race(save, 'greenvale-circuit', 1, 'time-attack').newlyUnlockedTrackId).toBeNull();
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(false);
    expect(save.selectTrack('harbor-town-sprint')).toBe(false);
  });

  it('opens the Roadflare Cup only once all three tracks are unlocked', () => {
    const save = createSaveSystem(null);
    expect(save.isCupUnlocked()).toBe(false);
    race(save, 'greenvale-circuit', 2);
    const last = race(save, 'harbor-town-sprint', 1);
    expect(last.newlyUnlockedTrackId).toBe('redrock-canyon-gp');
    expect(last.cupNewlyUnlocked).toBe(true);
    expect(save.isCupUnlocked()).toBe(true);
  });

  it('quick play opens every event for the session and survives a session reset', () => {
    const save = createSaveSystem(null);
    save.setQuickPlayUnlockAll(true);
    expect(save.isTrackUnlocked('redrock-canyon-gp')).toBe(true);
    expect(save.isCupUnlocked()).toBe(true);
    save.resetSession();
    expect(save.isCupUnlocked()).toBe(true);
    save.setQuickPlayUnlockAll(false);
    expect(save.isTrackUnlocked('redrock-canyon-gp')).toBe(false);
  });

  it('starts locked again on a fresh launch', () => {
    const mem = new Map();
    const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    const save = createSaveSystem(store);
    race(save, 'greenvale-circuit', 1);
    save.save();
    expect(createSaveSystem(store).isTrackUnlocked('harbor-town-sprint')).toBe(false);
  });
});

describe('HUD layout setting', () => {
  it('defaults to Full, persists Minimal, and rejects unknown values', () => {
    const mem = new Map();
    const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    const save = createSaveSystem(store);
    expect(save.data.settings.hudLayout).toBe('full');
    save.updateSettings({ hudLayout: 'minimal' });
    expect(createSaveSystem(store).data.settings.hudLayout).toBe('minimal');
    save.updateSettings({ hudLayout: 'tiny' });
    expect(save.data.settings.hudLayout).toBe('full');
  });
});
