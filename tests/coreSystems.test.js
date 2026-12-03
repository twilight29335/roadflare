import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { createGearbox } from '../src/vehicle/Gearbox.js';
import { resolveCarCollisions } from '../src/physics/CollisionSystem.js';
import { createSaveSystem } from '../src/core/SaveSystem.js';
import { disposeHierarchy } from '../src/world/WorldDisposal.js';
import { rigCarWheels } from '../src/vehicle/WheelRig.js';
import { CAR_CATALOG } from '../src/vehicle/CarCatalog.js';
import { TRACK_DEFINITIONS } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { createRaceSessionController } from '../src/race/RaceSessionController.js';
import { createRenderer } from '../src/render/Renderer.js';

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
  it('starts with all tracks, Cup, cars, and paints open, keeps session records in-memory only, and persists only settings', () => {
    const mem = new Map();
    const fakeStore = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    };

    const save = createSaveSystem(fakeStore);
    expect(save.isTrackUnlocked('greenvale-circuit')).toBe(true);
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(true);
    expect(save.isTrackUnlocked('redrock-canyon-gp')).toBe(true);
    expect(save.isCupUnlocked()).toBe(true);
    expect(save.isCarUnlocked('atlas-4x4')).toBe(true);
    expect(save.isPaintUnlocked('champ-gold')).toBe(true);

    save.updateSettings({ masterVolume: 0.6, steeringSensitivity: 1.25, speedLinesEnabled: false });
    save.selectCar('spectre-vanta');
    save.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 112.4,
      bestLapSec: 36.2
    });
    expect(save.data.tracks['greenvale-circuit'].bestTimeSec).toBeCloseTo(112.4, 2);
    expect(save.data.career.cupPoints).toBe(0);

    // Reload from fakeStore: settings persist, but gameplay records reset cleanly for a fresh session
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
  it('preserves shared textures when disposeTextures is false (default) while disposing scene-owned cloned textures', () => {
    const sharedTex = new THREE.Texture();
    const sharedSpy = vi.spyOn(sharedTex, 'dispose');
    const ownedTex = new THREE.Texture();
    ownedTex.userData.ownedByScene = true;
    const ownedSpy = vi.spyOn(ownedTex, 'dispose');

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const geoSpy = vi.spyOn(geo, 'dispose');
    const mat = new THREE.MeshStandardMaterial({ map: sharedTex, normalMap: ownedTex });
    const matSpy = vi.spyOn(mat, 'dispose');

    const root = new THREE.Group();
    root.add(new THREE.Mesh(geo, mat));
    disposeHierarchy(root);

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(sharedSpy).not.toHaveBeenCalled();
    expect(ownedSpy).toHaveBeenCalledTimes(1);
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

describe('Play-only track and cup availability', () => {
  it('keeps all tracks and Roadflare Cup selectable immediately without unlock progression', () => {
    const save = createSaveSystem(null);
    expect(save.isCupUnlocked()).toBe(true);
    expect(save.selectTrack('harbor-town-sprint')).toBe(true);
    expect(save.selectTrack('redrock-canyon-gp')).toBe(true);

    const outcome = save.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 105,
      bestLapSec: 34,
      mode: 'race'
    });
    expect(outcome.newlyUnlockedTrackId).toBeNull();
    expect(outcome.cupNewlyUnlocked).toBe(false);
    expect(outcome.pointsGained).toBe(0);
    expect(outcome.leveledUp).toBe(false);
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

describe('Phase 1 stability & determinism guards', () => {
  it('derives SaveSystem track records from TRACK_DEFINITIONS and auto-initializes missing track entries', () => {
    const save = createSaveSystem(null);
    expect(Object.keys(save.data.tracks)).toEqual(Object.keys(TRACK_DEFINITIONS));

    delete save.data.tracks['greenvale-circuit'];
    const out = save.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 118
    });
    expect(out.isNewBest).toBe(true);
    expect(out.medal).toBe('gold');
    expect(save.data.tracks['greenvale-circuit'].wins).toBe(1);

    const unknown = save.recordRaceResult({
      trackId: 'nonexistent-track',
      rank: 1,
      totalTimeSec: 100
    });
    expect(unknown.isNewBest).toBe(false);
    expect(save.data.tracks['nonexistent-track']).toBeUndefined();
  });

  it('drives countdown rev deterministically from fixed dt without performance.now()', () => {
    const sampled = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 8.0 });
    const makeRun = () => {
      const carWrapper = {
        carPhysicsRoot: new THREE.Group(),
        setPose: (x, y, z, yaw, pitch, roll) => {
          carWrapper.carPhysicsRoot.position.set(x, y, z);
          carWrapper.carPhysicsRoot.rotation.set(pitch, yaw, roll, 'YXZ');
        },
        applyVisualFeedback: vi.fn()
      };
      const ctrl = createArcadeVehicleController({ carWrapper, sampledTrack: sampled });
      ctrl.placeAtTrackDistance(0, 0);
      for (let i = 0; i < 45; i++) {
        ctrl.updateCountdownRev(1 / 60, { throttle: 0.85, steer: 0.25 });
      }
      return {
        rpmNorm: ctrl.state.rpmNorm,
        bodyRollRad: ctrl.state.bodyRollRad,
        bodyPitchRad: ctrl.state.bodyPitchRad
      };
    };

    const origNow = performance.now;
    performance.now = () => 1000;
    const runA = makeRun();
    performance.now = () => 987654;
    const runB = makeRun();
    performance.now = origNow;

    expect(runA.rpmNorm).toBeCloseTo(runB.rpmNorm, 12);
    expect(runA.bodyRollRad).toBeCloseTo(runB.bodyRollRad, 12);
    expect(runA.bodyPitchRad).toBeCloseTo(runB.bodyPitchRad, 12);
  });

  it('caps Time Attack ghost samples at 6000 over long idle/roam runs', () => {
    const sampled = buildSampledTrack(TRACK_DEFINITIONS['harbor-town-sprint'], { spacingMeters: 8.0 });
    const carWrapper = {
      carPhysicsRoot: new THREE.Group(),
      setPose: (x, y, z, yaw, pitch, roll) => {
        carWrapper.carPhysicsRoot.position.set(x, y, z);
        carWrapper.carPhysicsRoot.rotation.set(pitch, yaw, roll, 'YXZ');
      },
      applyVisualFeedback: vi.fn()
    };
    const playerCtrl = createArcadeVehicleController({ carWrapper, sampledTrack: sampled });
    let capturedSummary = null;
    const session = createRaceSessionController({
      sampledTrack: sampled,
      playerCar: carWrapper,
      playerController: playerCtrl,
      aiRivals: [],
      onRaceFinished: (summary) => {
        capturedSummary = summary;
      }
    });
    session.resetRace({ skipCountdown: true });

    // Simulate > 10 minutes (610s at 10 Hz)
    for (let i = 0; i < 6100; i++) {
      session.updateFixed(0.1, { throttle: 0, brake: 0, steer: 0 });
    }
    // Cross finish line to record final summary
    const finishCp = sampled.checkpoints[sampled.checkpoints.length - 1];
    session.playerRacer.passedCheckpointsInLap = sampled.checkpoints.length - 1;
    session.playerRacer.nextCheckpointIndex = sampled.checkpoints.length - 1;
    session.playerRacer.lastSampleDist = finishCp.distanceMeters - 5;
    playerCtrl.placeAtTrackDistance(finishCp.distanceMeters + 2, 0);
    session.updateFixed(0.1, { throttle: 1, brake: 0, steer: 0 });
    for (let i = 0; i < 50 && !capturedSummary; i++) {
      session.updateFixed(0.1, { throttle: 0, brake: 0, steer: 0 });
    }

    expect(capturedSummary).toBeTruthy();
    expect(capturedSummary.recordedGhost.samples.length).toBe(6000);
    expect(capturedSummary.recordedGhost.samples[5999].t).toBeCloseTo(
      capturedSummary.playerTimeSec,
      2
    );
  });

  it('throws WEBGL2_UNSUPPORTED when WebGL2 context is unavailable', () => {
    const origDoc = globalThis.document;
    globalThis.document = {
      createElement: () => ({
        getContext: () => null
      })
    };
    try {
      expect(() => createRenderer(null)).toThrowError(/WebGL2/);
      try {
        createRenderer(null);
      } catch (err) {
        expect(err.code).toBe('WEBGL2_UNSUPPORTED');
      }
    } finally {
      globalThis.document = origDoc;
    }
  });
});
