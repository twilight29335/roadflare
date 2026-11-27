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
    const b = makeMock(1.8, 0, 5); // Overlapping (< 2.9m) and closing at 15 m/s

    const events = resolveCarCollisions([a, b]);
    expect(events.length).toBe(1);
    expect(events[0].involvesPlayer).toBe(true);
    expect(b.carWrapper.carPhysicsRoot.position.x - a.carWrapper.carPhysicsRoot.position.x).toBeGreaterThan(2.8);
    expect(a.state.velocityX).toBeLessThan(20);
    expect(b.state.velocityX).toBeGreaterThan(5);
  });
});

describe('SaveSystem session isolation & settings persistence', () => {
  it('keeps all tracks and cars unlocked, keeps progress in-memory only, and persists only settings', () => {
    const mem = new Map();
    const fakeStore = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    };

    const save = createSaveSystem(fakeStore);
    expect(save.isTrackUnlocked('greenvale-circuit')).toBe(true);
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(true);
    expect(save.isTrackUnlocked('redrock-canyon-gp')).toBe(true);
    expect(save.isCarUnlocked('bramble-4x4')).toBe(true);

    save.updateSettings({ masterVolume: 0.6, steeringSensitivity: 1.25, speedLinesEnabled: false });
    save.selectCar('grenadine-rs');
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
    expect(save2.data.selectedCarId).toBe('vantor-x');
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

  it('rigs Wheel.001..004, Circle* (with or without dot), Tire* (skipping Spare Tire), Mesh3..7 (space or underscore), and explicit Kenney wheel-* nodes', () => {
    const cases = [
      { names: ['Wheel.001', 'Wheel.002', 'Wheel.003', 'Wheel.004'] },
      { names: ['Circle', 'Circle.001', 'Circle.002', 'Circle.003'] },
      { names: ['Circle', 'Circle001', 'Circle002', 'Circle003'] },
      { names: ['Spare Tire', 'Tire1', 'Tire2', 'Tire3', 'Tire4'] },
      { names: ['Mesh3 Model', 'Mesh5 Model', 'Mesh6 Model', 'Mesh7 Model'] },
      { names: ['Mesh3_Model', 'Mesh5_Model', 'Mesh6_Model', 'Mesh7_Model'] },
      { names: CAR_CATALOG['moraine-sport'].wheelNodeNames, explicit: true }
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
