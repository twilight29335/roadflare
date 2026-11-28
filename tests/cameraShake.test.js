// PARKED: written ahead for improvement 6 (smooth trauma-based camera shake), which is not
// implemented yet. Remove `.skip` below once ChaseCameraController exports computeShakeOffset,
// SHAKE_TRAUMA_DECAY_PER_SEC and getShakeTrauma(). See docs/process/IMPROVEMENT_PASS_HANDOFF.md.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as CameraModule from '../src/vehicle/ChaseCameraController.js';

const { createChaseCameraController, computeShakeOffset, SHAKE_TRAUMA_DECAY_PER_SEC } = CameraModule;

function makeRig() {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 2000);
  const root = new THREE.Object3D();
  const state = {
    headingYawRad: 0,
    speedMps: 40,
    lateralSpeedMps: 0,
    steerAngleRad: 0,
    roadPitchRad: 0,
    roadRollRad: 0,
    bodyRollRad: 0,
    isBoosting: false,
    justShifted: 0
  };
  const cam = createChaseCameraController({ camera });
  cam.setTarget({ carPhysicsRoot: root }, { state });
  return { camera, cam };
}

// Runs the chase camera for `seconds` at `hz` and returns the camera position at the end.
function runFor(cam, camera, hz, seconds) {
  const dt = 1 / hz;
  for (let t = 0; t < seconds - 1e-9; t += dt) cam.updateRace(dt, {});
  return camera.position.clone();
}

describe.skip('Camera shake (decaying trauma, smooth noise) — pending improvement 6', () => {
  it('is a smooth function of time: the same instant gives the same offset at any frame rate', () => {
    const a = { x: 0, y: 0, roll: 0 };
    const b = { x: 0, y: 0, roll: 0 };
    computeShakeOffset(0.8, 0.37, a);
    computeShakeOffset(0.8, 0.37, b);
    expect(a).toEqual(b);

    // No per-frame buzz: at 144 Hz consecutive samples move far less than the peak amplitude.
    let peak = 0;
    let maxStep = 0;
    const prev = { x: 0, y: 0, roll: 0 };
    const cur = { x: 0, y: 0, roll: 0 };
    computeShakeOffset(1, 0, prev);
    for (let i = 1; i < 144; i++) {
      computeShakeOffset(1, i / 144, cur);
      peak = Math.max(peak, Math.abs(cur.x), Math.abs(cur.y));
      maxStep = Math.max(maxStep, Math.abs(cur.x - prev.x), Math.abs(cur.y - prev.y));
      prev.x = cur.x;
      prev.y = cur.y;
    }
    expect(peak).toBeGreaterThan(0.2);
    expect(maxStep).toBeLessThan(peak * 0.6);
  });

  it('light hits barely move the camera and heavy hits punch (shake = trauma squared)', () => {
    let lightPeak = 0;
    let heavyPeak = 0;
    const o = { x: 0, y: 0, roll: 0 };
    for (let i = 0; i < 200; i++) {
      computeShakeOffset(0.2, i / 200, o);
      lightPeak = Math.max(lightPeak, Math.hypot(o.x, o.y));
      computeShakeOffset(0.8, i / 200, o);
      heavyPeak = Math.max(heavyPeak, Math.hypot(o.x, o.y));
    }
    expect(heavyPeak / lightPeak).toBeCloseTo(16, 0);
  });

  it('decays to rest within 1/decay seconds at both 60 Hz and 144 Hz', () => {
    const settle = 1 / SHAKE_TRAUMA_DECAY_PER_SEC + 0.6; // trauma gone, then follow smoothing settles
    for (const hz of [60, 144]) {
      const calm = makeRig();
      const shaken = makeRig();
      shaken.cam.addShake(1);
      const restA = runFor(calm.cam, calm.camera, hz, settle);
      const restB = runFor(shaken.cam, shaken.camera, hz, settle);
      expect(restB.distanceTo(restA)).toBeLessThan(1e-3);
      expect(shaken.cam.getShakeTrauma()).toBe(0);
    }
  });

  it('does nothing when camera shake is turned off in settings', () => {
    const { cam } = makeRig();
    cam.setShakeEnabled(false);
    cam.addShake(1);
    expect(cam.getShakeTrauma()).toBe(0);
  });
});
