import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TRACK_DEFINITIONS } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { buildCarEntity } from '../src/vehicle/CarBuilder.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { createChaseCameraController } from '../src/vehicle/ChaseCameraController.js';
import { createVfxManager } from '../src/vfx/VfxManager.js';

function settledChase() {
  const track = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 4.0 });
  const car = buildCarEntity({ carId: 'apex-v12' });
  const ctrl = createArcadeVehicleController({ carWrapper: car, sampledTrack: track });
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 1000);
  const chase = createChaseCameraController({ camera: cam });
  chase.setTarget(car, ctrl);
  for (let i = 0; i < 120; i++) chase.updateRace(1 / 60, { raceState: 'RACING' });
  return { chase, cam };
}

describe('Drift boost release feedback', () => {
  it('snaps the field of view wider, then settles back', () => {
    const { chase, cam } = settledChase();
    const base = cam.fov;
    chase.addFovKick(1.0);
    chase.updateRace(1 / 60, { raceState: 'RACING' });
    expect(cam.fov).toBeGreaterThan(base + 4);
    for (let i = 0; i < 60; i++) chase.updateRace(1 / 60, { raceState: 'RACING' });
    expect(Math.abs(cam.fov - base)).toBeLessThan(0.2);
  });

  it('skips the kick when camera shake is off', () => {
    const { chase, cam } = settledChase();
    const base = cam.fov;
    chase.setShakeEnabled(false);
    chase.addFovKick(1.0);
    chase.updateRace(1 / 60, { raceState: 'RACING' });
    expect(Math.abs(cam.fov - base)).toBeLessThan(0.2);
  });

  it('exposes the drift spark burst used on release', () => {
    const vfx = createVfxManager({ scene: new THREE.Scene() });
    expect(typeof vfx.spawnDriftTierSpark).toBe('function');
    expect(() => vfx.spawnDriftTierSpark(0, 0, 0, 0, 1, 2)).not.toThrow();
  });
});
