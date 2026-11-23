import * as THREE from 'three';

const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

export const CAMERA_MODES = Object.freeze(['chase-near', 'chase-far', 'hood']);

/**
 * Dynamic Arcade Racing Camera Controller:
 * - 3 driving views (Chase Near, Chase Far, Hood)
 * - Look-back support (B / Q)
 * - Speed & Nitro FOV expansion (60° -> 78°), drift lateral swing, impact camera shake
 * - Smooth showroom turntable orbit for Main Menu & Garage
 */
export function createChaseCameraController({ camera }) {
  let targetCar = null;
  let targetController = null;
  let mode = 'chase-near';
  let shakeIntensity = 0;
  let currentFov = 60;

  const smoothPos = new THREE.Vector3(0, 4, 10);
  const smoothLook = new THREE.Vector3(0, 1, 0);

  // Showroom turntable orbit state
  let orbitYaw = 0.65;
  let orbitPitch = 0.24;
  let orbitDist = 6.6;
  let autoSpin = true;

  function setTarget(carWrapper, vehicleController) {
    targetCar = carWrapper;
    targetController = vehicleController;
    snapToTarget();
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

  function addShake(amount) {
    shakeIntensity = Math.min(1.0, shakeIntensity + amount);
  }

  function snapToTarget() {
    if (!targetCar || !targetController) return;
    const pos = targetCar.carPhysicsRoot.position;
    const yaw = targetController.state.headingYawRad;
    _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    smoothPos.set(pos.x - _fwd.x * 7.2, pos.y + 3.0, pos.z - _fwd.z * 7.2);
    smoothLook.set(pos.x + _fwd.x * 8.0, pos.y + 1.2, pos.z + _fwd.z * 8.0);
    camera.position.copy(smoothPos);
    camera.lookAt(smoothLook);
    currentFov = 62;
    camera.fov = currentFov;
    camera.updateProjectionMatrix();
  }

  function updateRace(dt, { lookBack = false } = {}) {
    if (!targetCar || !targetController) return;

    const st = targetController.state;
    const pos = targetCar.carPhysicsRoot.position;
    const yaw = st.headingYawRad;
    _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    _right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    const speedNorm = THREE.MathUtils.clamp(st.speedMps / 65.0, 0, 1.2);
    const boostAdd = st.isBoosting ? 1.0 : 0.0;

    if (mode === 'hood' && !lookBack) {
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
    } else {
      const backDist = mode === 'chase-far' ? 7.2 : 5.5;
      const height = mode === 'chase-far' ? 2.85 : 2.22;
      const dirSign = lookBack ? -1 : 1;

      // Subtle lateral swing on drift so player sees the exciting car angle!
      const driftSwing = lookBack ? 0 : THREE.MathUtils.clamp(-st.lateralSpeedMps * 0.12, -1.4, 1.4);
      const pullBack = backDist + speedNorm * 0.65 + boostAdd * 0.75;

      _desiredPos.set(
        pos.x - _fwd.x * pullBack * dirSign + _right.x * driftSwing,
        pos.y + height - Math.sin(st.roadPitchRad) * 1.2,
        pos.z - _fwd.z * pullBack * dirSign + _right.z * driftSwing
      );

      _desiredLook.set(
        pos.x + _fwd.x * 11.5 * dirSign,
        pos.y + 1.15 + Math.sin(st.roadPitchRad) * 5.0,
        pos.z + _fwd.z * 11.5 * dirSign
      );

      const posDamp = lookBack ? 1.0 : 1.0 - Math.exp(-10.5 * dt);
      const lookDamp = lookBack ? 1.0 : 1.0 - Math.exp(-14.0 * dt);
      smoothPos.lerp(_desiredPos, posDamp);
      smoothLook.lerp(_desiredLook, lookDamp);
    }

    // Impact shake decay
    let sx = 0;
    let sy = 0;
    if (shakeIntensity > 0.005) {
      sx = (Math.random() - 0.5) * shakeIntensity * 0.55;
      sy = (Math.random() - 0.5) * shakeIntensity * 0.42;
      shakeIntensity = Math.max(0, shakeIntensity - dt * 2.8);
    }

    camera.position.set(smoothPos.x + sx, smoothPos.y + sy, smoothPos.z);
    camera.lookAt(smoothLook);

    // Dynamic speed + nitro FOV punch
    const baseFov = mode === 'hood' ? 68 : 60;
    const targetFov = baseFov + speedNorm * 10.5 + boostAdd * 7.5;
    currentFov += (targetFov - currentFov) * Math.min(1, dt * 6.5);
    if (Math.abs(camera.fov - currentFov) > 0.05) {
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }
  }

  function updateShowroom(dt, { isGarage = false } = {}) {
    if (autoSpin) {
      orbitYaw += dt * (isGarage ? 0.32 : 0.24);
    }
    const targetDist = isGarage ? 6.2 : 7.0;
    orbitDist += (targetDist - orbitDist) * Math.min(1, dt * 4);
    const lookX = isGarage ? -0.9 : -1.1; // Offset car slightly right so left menu doesn't cover it!

    const cx = Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
    const cy = 1.45 + Math.sin(orbitPitch) * orbitDist;
    const cz = Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist;

    camera.position.lerp(_desiredPos.set(cx + lookX, cy, cz), Math.min(1, dt * 6));
    camera.lookAt(lookX * 0.65, 0.95, 0);

    if (Math.abs(camera.fov - 46) > 0.1) {
      camera.fov += (46 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
  }

  function dragOrbit(deltaX, deltaY) {
    autoSpin = false;
    orbitYaw -= deltaX * 0.008;
    orbitPitch = THREE.MathUtils.clamp(orbitPitch + deltaY * 0.005, 0.06, 0.72);
  }

  function resumeAutoOrbit() {
    autoSpin = true;
  }

  return {
    setTarget,
    setMode,
    getMode: () => mode,
    cycleMode,
    addShake,
    snapToTarget,
    updateRace,
    updateShowroom,
    dragOrbit,
    resumeAutoOrbit
  };
}
