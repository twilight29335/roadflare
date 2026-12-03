import * as THREE from 'three';
import { clamp, wrapAngleRad, expDampFactor } from '../core/MathUtils.js';
import { CAMERA_CONFIG } from '../config/GameConfig.js';

const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _shakeOut = { x: 0, y: 0, roll: 0 };
const _camProjOut = {};

export const CAMERA_MODES = CAMERA_CONFIG.modes;
export const SHAKE_TRAUMA_DECAY_PER_SEC = CAMERA_CONFIG.shakeTraumaDecayPerSec;

/**
 * Pure smooth trauma-based shake function (frame-rate independent).
 * Shake amplitude scales with trauma^2 so light grazes stay subtle while heavy impacts punch.
 */
export function computeShakeOffset(trauma, timeSec, out = { x: 0, y: 0, roll: 0 }) {
  const t = clamp(trauma || 0, 0, 1);
  const s = t * t;
  if (s <= 1e-6) {
    out.x = 0;
    out.y = 0;
    out.roll = 0;
    return out;
  }
  const twoPi = Math.PI * 2;
  out.x = (0.45 * s * (Math.sin(twoPi * 11 * timeSec) + 0.5 * Math.sin(twoPi * 17.3 * timeSec + 1.3))) / 1.5;
  out.y = (0.34 * s * (Math.sin(twoPi * 13.1 * timeSec + 0.7) + 0.5 * Math.sin(twoPi * 19.7 * timeSec + 2.1))) / 1.5;
  out.roll = 0.022 * s * Math.sin(twoPi * 7.3 * timeSec + 0.4);
  return out;
}

/**
 * Dynamic Arcade Racing Camera Controller:
 * - 3 driving views (Chase Near, Chase Far, Hood) + Look-back (B / Q)
 * - Pre-Race Grid Intro Sweep during the 3-2-1 Countdown -> locks smoothly behind car before GO
 * - Speed & Nitro FOV expansion (60° -> 79°), drift lateral swing, road banking roll, upshift kick & impact shake
 * - Screen-space-offset Showroom turntable orbit
 */
export function createChaseCameraController({ camera }) {
  let targetCar = null;
  let targetController = null;
  let activeTrack = null;
  let mode = 'chase-near';
  let shakeEnabled = true;
  let trauma = 0;
  let shakeTimeSec = 0;
  let upshiftKick = 0;
  let fovKick = 0;
  let currentFov = 60;
  let currentRoll = 0;

  const smoothPos = new THREE.Vector3(0, 4, 10);
  const smoothLook = new THREE.Vector3(0, 1, 0);

  // Showroom turntable orbit state (heroic front-3/4 angle on launch)
  let orbitYaw = Math.PI * 0.78;
  let orbitPitch = 0.20;
  let orbitDist = 6.6;
  let targetOrbitYaw = null;
  let targetOrbitPitch = null;
  let autoSpin = true;

  function setTarget(carWrapper, vehicleController, sampledTrack = null) {
    targetCar = carWrapper;
    targetController = vehicleController;
    if (sampledTrack !== null) activeTrack = sampledTrack;
    snapToTarget();
  }

  function setTrack(sampledTrack) {
    activeTrack = sampledTrack || null;
  }

  function setMode(newMode) {
    if (CAMERA_MODES.includes(newMode)) {
      mode = newMode;
    }
  }

  function cycleMode() {
    const idx = CAMERA_MODES.indexOf(mode);
    mode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    return mode;
  }

  function setShakeEnabled(enabled) {
    shakeEnabled = Boolean(enabled);
    if (!shakeEnabled) {
      trauma = 0;
    }
  }

  function addShake(amount) {
    if (!shakeEnabled) return;
    trauma = clamp(trauma + amount, 0, 1.0);
  }

  function getShakeTrauma() {
    return trauma;
  }

  // A quick field-of-view punch (drift boost release or heavy impact compress). Off with camera shake setting.
  function addFovKick(amount) {
    if (!shakeEnabled) return;
    fovKick = clamp(fovKick + amount, -0.6, 1.0);
  }

  function snapToTarget() {
    if (!targetCar || !targetController) return;
    const pos = targetCar.carPhysicsRoot.position;
    const yaw = targetController.state.headingYawRad;
    _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    smoothPos.set(pos.x - _fwd.x * 7.0, pos.y + 2.8, pos.z - _fwd.z * 7.0);
    smoothLook.set(pos.x + _fwd.x * 8.5, pos.y + 1.2, pos.z + _fwd.z * 8.5);
    camera.up.set(0, 1, 0);
    camera.position.copy(smoothPos);
    camera.lookAt(smoothLook);
    trauma = 0;
    shakeTimeSec = 0;
    upshiftKick = 0;
    fovKick = 0;
    finishOrbitAngle = 0;
    currentFov = 61;
    currentRoll = 0;
    camera.fov = currentFov;
    camera.updateProjectionMatrix();
  }

  function updateRace(dt, { lookBack = false, countdownSeconds = 0, raceState = 'RACING' } = {}) {
    if (!targetCar || !targetController) return;

    const st = targetController.state;
    const pos = targetCar.carPhysicsRoot.position;
    const yaw = st.renderYawRad ?? st.headingYawRad;
    // UNITY: Right-handed -Z forward -> in Unity, use transform.forward (+Z) and transform.right (+X) from smoothed target rotation.
    _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    _right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    if (st.justShifted > 0 && st.speedMps > 12) {
      upshiftKick = 1.0;
    }
    upshiftKick = Math.max(0, upshiftKick - dt * 5.2);
    if (fovKick > 0) {
      fovKick = Math.max(0, fovKick - dt * 3.2);
    } else if (fovKick < 0) {
      fovKick = Math.min(0, fovKick + dt * 4.5);
    }

    const speedNorm = clamp(st.speedMps / 65.0, 0, 1.2);
    const boostAdd = st.isBoosting ? 1.0 : 0.0;

    // Pre-Race Grid Sweep during 3..2..1 Countdown (sweeps from ¾ side grid angle into behind-car view)
    if (raceState === 'COUNTDOWN' && countdownSeconds > 0.01 && !lookBack) {
      const u = clamp(countdownSeconds / 3.0, 0, 1); // 1.0 at start -> 0.0 at GO!
      const sweepEase = u * u * (3 - 2 * u);
      const sideAngle = sweepEase * 0.44; // Hero grid angle sweeping cleanly without cropping left-lane grid cars
      const camYaw = yaw + sideAngle;
      const dist = 6.1 + sweepEase * 1.45;
      const h = 2.15 - sweepEase * 0.28;

      _desiredPos.set(
        pos.x + Math.sin(camYaw) * dist,
        pos.y + h,
        pos.z + Math.cos(camYaw) * dist
      );
      _desiredLook.set(
        pos.x + _fwd.x * (13.4 - sweepEase * 6.8),
        pos.y + 1.12 + sweepEase * 0.35,
        pos.z + _fwd.z * (13.4 - sweepEase * 6.8)
      );
      smoothPos.lerp(_desiredPos, expDampFactor(9.0, dt));
      smoothLook.lerp(_desiredLook, expDampFactor(11.0, dt));
      currentRoll += (0 - currentRoll) * expDampFactor(8.0, dt);
    } else if (mode === 'hood' && !lookBack) {
      _desiredPos.set(
        pos.x + _fwd.x * 0.45,
        pos.y + 1.48,
        pos.z + _fwd.z * 0.45
      );
      _desiredLook.set(
        pos.x + _fwd.x * 26.0,
        pos.y + 1.35 + Math.sin(st.roadPitchRad) * 14.0,
        pos.z + _fwd.z * 26.0
      );
      smoothPos.copy(_desiredPos);
      smoothLook.copy(_desiredLook);
      const targetRoll = clamp(-st.roadRollRad * 0.45 - st.bodyRollRad * 0.25, -0.09, 0.09);
      currentRoll += (targetRoll - currentRoll) * expDampFactor(10.0, dt);
    } else {
      const backDist = mode === 'chase-far' ? CAMERA_CONFIG.chaseFarBackDistM : CAMERA_CONFIG.chaseNearBackDistM;
      const height = mode === 'chase-far' ? CAMERA_CONFIG.chaseFarHeightM : CAMERA_CONFIG.chaseNearHeightM;
      const dirSign = lookBack ? -1 : 1;

      const driftSwing = lookBack ? 0 : clamp(-st.lateralSpeedMps * 0.125, -1.4, 1.4);
      const steerLookOffset = lookBack ? 0 : clamp(-st.steerAngleRad * 3.15, -1.6, 1.6);
      const pullBack = backDist + speedNorm * 0.58 + boostAdd * 0.74 - upshiftKick * 0.24;

      _desiredPos.set(
        pos.x - _fwd.x * pullBack * dirSign + _right.x * driftSwing,
        pos.y + height - Math.sin(st.roadPitchRad) * 1.15,
        pos.z - _fwd.z * pullBack * dirSign + _right.z * driftSwing
      );

      // Keep chase camera inside street/barrier corridor so narrow Harbor Town walls never clip view (`C-01`)
      if (!lookBack && (activeTrack?.projectWorldPositionInto || activeTrack?.projectWorldPosition)) {
        const camProj = activeTrack.projectWorldPositionInto
          ? activeTrack.projectWorldPositionInto(_desiredPos.x, _desiredPos.z, st.sampleIndex, _camProjOut)
          : activeTrack.projectWorldPosition(_desiredPos.x, _desiredPos.z, st.sampleIndex);
        const maxCamLat = Math.max(2.2, camProj.widthMeters * 0.5 + camProj.boundaryOffsetMeters - 0.45);
        const absCamLat = Math.abs(camProj.lateralOffsetMeters);
        if (absCamLat > maxCamLat) {
          const side = Math.sign(camProj.lateralOffsetMeters);
          const clampedLat = side * maxCamLat;
          _desiredPos.x = camProj.closestPointX + camProj.sample.flatRight.x * clampedLat;
          _desiredPos.z = camProj.closestPointZ + camProj.sample.flatRight.z * clampedLat;
          _desiredPos.y += Math.min(0.85, (absCamLat - maxCamLat) * 0.45);
        }
      }

      _desiredLook.set(
        pos.x + _fwd.x * 13.4 * dirSign + _right.x * steerLookOffset,
        pos.y + 1.12 + Math.sin(st.roadPitchRad) * 5.2,
        pos.z + _fwd.z * 13.4 * dirSign + _right.z * steerLookOffset
      );

      const posDamp = lookBack ? 1.0 : expDampFactor(11.2, dt);
      const lookDamp = lookBack ? 1.0 : expDampFactor(14.8, dt);
      smoothPos.lerp(_desiredPos, posDamp);
      smoothLook.lerp(_desiredLook, lookDamp);

      const targetRoll = lookBack
        ? 0
        : clamp(-st.roadRollRad * 0.28 - st.bodyRollRad * 0.20, -0.065, 0.065);
      currentRoll += (targetRoll - currentRoll) * expDampFactor(8.5, dt);
    }

    shakeTimeSec += dt;
    if (shakeEnabled && trauma > 0) {
      computeShakeOffset(trauma, shakeTimeSec, _shakeOut);
      trauma = Math.max(0, trauma - dt * SHAKE_TRAUMA_DECAY_PER_SEC);
    } else {
      _shakeOut.x = 0;
      _shakeOut.y = 0;
      _shakeOut.roll = 0;
    }

    camera.up.set(0, 1, 0);
    _camRight.subVectors(smoothLook, smoothPos).cross(camera.up);
    if (_camRight.lengthSq() > 1e-6) {
      _camRight.normalize();
    } else {
      _camRight.copy(_right);
    }
    camera.position.set(
      smoothPos.x + _camRight.x * _shakeOut.x,
      smoothPos.y + _shakeOut.y,
      smoothPos.z + _camRight.z * _shakeOut.x
    );
    camera.lookAt(smoothLook);
    const totalRoll = currentRoll + _shakeOut.roll;
    if (Math.abs(totalRoll) > 0.0005) {
      camera.rotateZ(totalRoll);
    }

    const baseFov = mode === 'hood' ? CAMERA_CONFIG.baseFovHoodDeg : CAMERA_CONFIG.baseFovChaseDeg;
    const targetFov = baseFov + speedNorm * 10.8 + boostAdd * 8.2 + upshiftKick * 1.8;
    currentFov += (targetFov - currentFov) * expDampFactor(7.0, dt);
    // The kick is added after smoothing so it snaps in instead of easing in
    const shownFov = currentFov + fovKick * 5.0;
    if (Math.abs(camera.fov - shownFov) > 0.05) {
      camera.fov = shownFov;
      camera.updateProjectionMatrix();
    }
  }

  function updateShowroom(dt, { isGarage = false } = {}) {
    if (targetOrbitYaw !== null) {
      const diff = wrapAngleRad(targetOrbitYaw - orbitYaw);
      orbitYaw += diff * expDampFactor(6.5, dt);
      if (targetOrbitPitch !== null) {
        orbitPitch += (targetOrbitPitch - orbitPitch) * expDampFactor(6.5, dt);
      }
      if (Math.abs(diff) < 0.01) {
        targetOrbitYaw = null;
        targetOrbitPitch = null;
      }
    } else if (autoSpin) {
      orbitYaw += dt * (isGarage ? 0.28 : 0.22);
    }

    const targetDist = isGarage ? 7.15 : 6.65;
    orbitDist += (targetDist - orbitDist) * expDampFactor(4.5, dt);

    const sinY = Math.sin(orbitYaw);
    const cosY = Math.cos(orbitYaw);
    const cosP = Math.cos(orbitPitch);

    const camRightX = cosY;
    const camRightZ = -sinY;

    const screenShift = isGarage ? 1.30 : 0.92;
    const shiftX = -camRightX * screenShift;
    const shiftZ = -camRightZ * screenShift;

    const cx = sinY * cosP * orbitDist + shiftX;
    const cy = 1.28 + Math.sin(orbitPitch) * orbitDist;
    const cz = cosY * cosP * orbitDist + shiftZ;

    camera.up.set(0, 1, 0);
    camera.position.lerp(_desiredPos.set(cx, cy, cz), expDampFactor(7.0, dt));
    _desiredLook.set(shiftX, 0.78, shiftZ);
    smoothLook.lerp(_desiredLook, expDampFactor(7.0, dt));
    camera.lookAt(smoothLook);

    if (Math.abs(camera.fov - 44) > 0.1) {
      camera.fov += (44 - camera.fov) * expDampFactor(6.0, dt);
      camera.updateProjectionMatrix();
    }
  }

  function setShowroomPreset(preset) {
    if (preset === 'orbit') {
      autoSpin = true;
      targetOrbitYaw = null;
      targetOrbitPitch = null;
      return;
    }
    autoSpin = false;
    if (preset === 'front') {
      targetOrbitYaw = Math.PI * 0.74;
      targetOrbitPitch = 0.20;
    } else if (preset === 'side') {
      targetOrbitYaw = Math.PI * 0.5;
      targetOrbitPitch = 0.14;
    } else if (preset === 'rear') {
      targetOrbitYaw = 0.24;
      targetOrbitPitch = 0.21;
    } else if (preset === 'top') {
      targetOrbitYaw = 0.65;
      targetOrbitPitch = 0.52;
    }
  }

  let finishOrbitAngle = 0;

  function updateFinishOrbit(dt) {
    if (!targetCar || !targetController) return;
    finishOrbitAngle += dt * 0.72;
    const pos = targetCar.carPhysicsRoot.position;
    const yaw = (targetController.state.renderYawRad ?? targetController.state.headingYawRad) + 0.55 + finishOrbitAngle;
    const radius = 6.2;
    _desiredPos.set(
      pos.x + Math.sin(yaw) * radius,
      pos.y + 1.85,
      pos.z + Math.cos(yaw) * radius
    );
    _desiredLook.set(pos.x, pos.y + 0.85, pos.z);
    smoothPos.lerp(_desiredPos, expDampFactor(5.0, dt));
    smoothLook.lerp(_desiredLook, expDampFactor(9.0, dt));
    camera.up.set(0, 1, 0);
    camera.position.copy(smoothPos);
    camera.lookAt(smoothLook);
    if (Math.abs(camera.fov - 52) > 0.1) {
      camera.fov += (52 - camera.fov) * expDampFactor(4.5, dt);
      camera.updateProjectionMatrix();
    }
  }

  function dragOrbit(deltaX, deltaY) {
    autoSpin = false;
    targetOrbitYaw = null;
    targetOrbitPitch = null;
    orbitYaw -= deltaX * 0.008;
    orbitPitch = clamp(orbitPitch + deltaY * 0.005, 0.06, 0.70);
  }

  function resumeAutoOrbit() {
    autoSpin = true;
    targetOrbitYaw = null;
  }

  return {
    setTarget,
    setTrack,
    setMode,
    getMode: () => mode,
    cycleMode,
    setShakeEnabled,
    addShake,
    getShakeTrauma,
    addFovKick,
    snapToTarget,
    reset: snapToTarget,
    updateRace,
    lateUpdate: updateRace,
    updateFinishOrbit,
    updateShowroom,
    setShowroomPreset,
    dragOrbit,
    resumeAutoOrbit
  };
}
