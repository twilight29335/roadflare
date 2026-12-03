import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { TRACK_DEFINITIONS } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack, getMinimapLayout } from '../src/track/TrackSampler.js';
import { buildHorizonBackdrop } from '../src/world/Backdrop.js';
import { populateTrackEnvironment } from '../src/world/WorldPopulator.js';
import { resolveCarCollisions } from '../src/physics/CollisionSystem.js';
import { createRaceSessionController } from '../src/race/RaceSessionController.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';

function makeMockCar(spec = { id: 'apex-v12', name: 'Apex V12', weightKg: 1450 }, cfg = null) {
  return {
    carWrapper: {
      spec,
      carPhysicsRoot: { position: new THREE.Vector3() },
      setPose: vi.fn(),
      applyVisualFeedback: vi.fn()
    },
    state: {
      headingYawRad: 0,
      velocityX: 0,
      velocityZ: 0
    },
    getConfig: () => cfg || { carHalfWidthMeters: 1.05, carHalfLengthMeters: 2.25 }
  };
}

describe('Phase 5: Performance Pass', () => {
  it('reuses CollisionSystem event pool & respects per-car half-extents (H-01)', () => {
    const a = makeMockCar({ weightKg: 1500 }, { carHalfWidthMeters: 1.25, carHalfLengthMeters: 2.5 });
    const b = makeMockCar({ weightKg: 1200 }, { carHalfWidthMeters: 0.9, carHalfLengthMeters: 2.0 });
    a.carWrapper.carPhysicsRoot.position.set(0, 0, 0);
    b.carWrapper.carPhysicsRoot.position.set(1.6, 0, 0);
    a.state.velocityX = 12;
    b.state.velocityX = -12;

    const ev1 = resolveCarCollisions([a, b]);
    expect(ev1.length).toBe(1);
    const firstEventRef = ev1[0];

    // Second step with no overlap resets length cleanly while keeping array & pool identity
    a.carWrapper.carPhysicsRoot.position.set(0, 0, 0);
    b.carWrapper.carPhysicsRoot.position.set(10, 0, 0);
    const ev2 = resolveCarCollisions([a, b]);
    expect(ev2).toBe(ev1);
    expect(ev2.length).toBe(0);

    // Third collision reuses pre-allocated object at slot 0
    b.carWrapper.carPhysicsRoot.position.set(1.5, 0, 0);
    a.state.velocityX = 10;
    b.state.velocityX = -10;
    const ev3 = resolveCarCollisions([a, b]);
    expect(ev3[0]).toBe(firstEventRef);
  });

  it('matches projectWorldPosition via zero-alloc projectWorldPositionInto and worldToMapInto (J-01)', () => {
    const sampled = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit']);
    const s = sampled.samples[25];
    const testX = s.position.x + s.flatRight.x * 2.5;
    const testZ = s.position.z + s.flatRight.z * 2.5;

    const allocProj = sampled.projectWorldPosition(testX, testZ, 24);
    const out = {};
    const pooledProj = sampled.projectWorldPositionInto(testX, testZ, 24, out);
    expect(pooledProj).toBe(out);
    expect(pooledProj.sampleIndex).toBe(allocProj.sampleIndex);
    expect(pooledProj.lateralOffsetMeters).toBeCloseTo(allocProj.lateralOffsetMeters, 6);
    expect(pooledProj.routeDistanceMeters).toBeCloseTo(allocProj.routeDistanceMeters, 6);
    expect(pooledProj.roadSurfaceY).toBeCloseTo(allocProj.roadSurfaceY, 6);

    const mm = getMinimapLayout(sampled);
    const ptRef = { x: 0, y: 0 };
    const ptAlloc = mm.worldToMap(testX, testZ);
    const ptOut = mm.worldToMapInto(testX, testZ, ptRef);
    expect(ptOut).toBe(ptRef);
    expect(ptOut.x).toBeCloseTo(ptAlloc.x, 6);
    expect(ptOut.y).toBeCloseTo(ptAlloc.y, 6);
  });

  it('reuses RaceSessionController getLiveStandings row pool across ticks (J-01)', () => {
    const sampled = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit']);
    const makeRacerWrapper = () => ({
      spec: { id: 'apex-v12', name: 'Apex V12', weightKg: 1450 },
      carPhysicsRoot: { position: new THREE.Vector3() },
      setPose: vi.fn(),
      applyVisualFeedback: vi.fn()
    });
    const playerCar = makeRacerWrapper();
    const playerCtrl = createArcadeVehicleController({ carWrapper: playerCar, sampledTrack: sampled });
    const aiCtrls = Array.from({ length: 5 }, (_, i) => {
      const w = makeRacerWrapper();
      return {
        id: `ai-${i}`,
        name: `Rival ${i}`,
        profile: { dotColor: '#ffffff', skill: 0.9, aggression: 0.4, preferredOffset: 0, lineBias: 1 },
        carWrapper: w,
        vehicleController: createArcadeVehicleController({ carWrapper: w, sampledTrack: sampled }),
        reset: vi.fn(),
        updateFixed: vi.fn()
      };
    });

    const session = createRaceSessionController({
      sampledTrack: sampled,
      playerCar,
      playerController: playerCtrl,
      aiRivals: aiCtrls
    });
    session.resetRace({ track: sampled, skipCountdown: true });

    const rowsA = session.getLiveStandings();
    const row0Ref = rowsA[0];
    session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false });
    const rowsB = session.getLiveStandings();
    expect(rowsB).toBe(rowsA);
    expect(rowsB[0]).toBe(row0Ref);
    expect(rowsB.length).toBe(6);
  });

  it('omits 0-count balloon meshes in Backdrop and applies tightened Harbor Town zone visibility in WorldPopulator (J-02, J-03)', () => {
    const harborDef = TRACK_DEFINITIONS['harbor-town-sprint'];
    const harborSampled = buildSampledTrack(harborDef);
    const harborBackdrop = buildHorizonBackdrop(harborSampled, harborDef, null);
    expect(harborBackdrop.group.getObjectByName('FairBalloonEnvelopes')).toBeFalsy();
    expect(harborBackdrop.group.getObjectByName('FairBalloonBaskets')).toBeFalsy();
    expect(() => harborBackdrop.update(0.016)).not.toThrow();

    const pop = populateTrackEnvironment({
      sampledTrack: harborSampled,
      trackDef: harborDef,
      terrain: { getHeightAt: () => 0 },
      assetManager: null
    });

    const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 2200);
    cam.position.set(-160, 26, 0);
    pop.update(0.016, cam);
    expect(pop.group.getObjectByName('HarborTownNearDetails').visible).toBe(false);
    expect(pop.group.getObjectByName('HarborMarinaDistrict').visible).toBe(false);

    cam.position.set(200, 4, -1100);
    pop.update(0.016, cam);
    expect(pop.group.getObjectByName('HarborTownNearDetails').visible).toBe(true);
    expect(pop.group.getObjectByName('HarborTownSouthZone').visible).toBe(true);
    expect(pop.group.getObjectByName('HarborMarinaDistrict').visible).toBe(true);
    expect(pop.group.getObjectByName('HarborNorthRuralGroup').visible).toBe(false);
  });
});
