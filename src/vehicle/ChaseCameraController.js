import * as THREE from 'three';

/**
 * Dynamic Third-Person Chase Camera Controller (`PROJECT_BRIEF.md` §2.1, `PHASE_PROMPTS.md` Phase 4).
 *
 * Features:
 * - Frame-rate-independent exponential spring damping (no rigid parenting jitter or oscillation)
 * - Speed-based FOV expansion (`60°` base -> `70°` top speed -> `74°` nitro boost)
 * - Subtle distance pull-back under nitro boost and cornering apex look-ahead offset
 * - Ground clearance floor clamp so camera never clips below the road surface
 * - Zero per-frame heap allocations
 */

const _carFwd = new THREE.Vector3();
const _carRight = new THREE.Vector3();
const _velDir = new THREE.Vector3();
const _followDir = new THREE.Vector3();
const _idealPos = new THREE.Vector3();
const _idealLook = new THREE.Vector3();

export function createChaseCameraController({
  camera,
  carWrapper,
  vehicleController
}) {
  const currentPos = new THREE.Vector3(0, 2.5, 6.4);
  const currentLook = new THREE.Vector3(0, 0.85, -6.0);
  let currentLookAheadLateral = 0.0;

  function computeFollowBasis() {
    const st = vehicleController.state;
    const sinY = Math.sin(st.headingYawRad);
    const cosY = Math.cos(st.headingYawRad);
    _carFwd.set(-sinY, 0, -cosY);
    _carRight.set(cosY, 0, -sinY);

    // Blend heading forward with velocity direction during high-speed forward drifts
    _followDir.copy(_carFwd);
    if (st.forwardSpeedMps > 4.0 && st.speedMps > 4.0) {
      _velDir.set(st.velocityX / st.speedMps, 0, st.velocityZ / st.speedMps);
      _followDir.lerp(_velDir, 0.28).normalize();
    }
  }

  /**
   * Immediately snaps the camera behind the vehicle (used on spawn, `R` reset, and `?debug` teleport).
   */
  function snapToTarget() {
    computeFollowBasis();
    const carPos = carWrapper.carPhysicsRoot.position;
    currentLookAheadLateral = 0.0;

    currentPos
      .copy(carPos)
      .addScaledVector(_followDir, -6.2)
      .add({ x: 0, y: 2.38, z: 0 });

    currentLook
      .copy(carPos)
      .addScaledVector(_carFwd, 6.5)
      .add({ x: 0, y: 0.82, z: 0 });

    camera.position.copy(currentPos);
    camera.lookAt(currentLook);
  }

  /**
   * Smoothly updates camera position, look-at target, and speed-based FOV every rendered frame.
   */
  function update(dt) {
    const st = vehicleController.state;
    const carPos = carWrapper.carPhysicsRoot.position;
    computeFollowBasis();

    const speedRatio = THREE.MathUtils.clamp(st.speedMps / 34.0, 0.0, 1.0);
    const nitroExtra = st.isBoosting ? 1.0 : 0.0;

    // Pull camera back slightly at top speed / nitro boost
    const followDistance = 6.1 + speedRatio * 0.35 + nitroExtra * 0.45;
    const followHeight = 2.32 + speedRatio * 0.12;

    _idealPos
      .copy(carPos)
      .addScaledVector(_followDir, -followDistance)
      .add({ x: 0, y: followHeight, z: 0 });

    // Ground clearance floor clamp (never clip below terrain/asphalt)
    const minCameraY = carPos.y + 1.25;
    if (_idealPos.y < minCameraY) {
      _idealPos.y = minCameraY;
    }

    // Smooth cornering look-ahead offset into the turn apex
    const targetLookLateral = -st.steerAngleRad * 1.45;
    currentLookAheadLateral = THREE.MathUtils.lerp(
      currentLookAheadLateral,
      targetLookLateral,
      1.0 - Math.exp(-7.5 * dt)
    );

    _idealLook
      .copy(carPos)
      .addScaledVector(_carFwd, 6.6 + speedRatio * 1.8)
      .addScaledVector(_carRight, currentLookAheadLateral)
      .add({ x: 0, y: 0.80, z: 0 });

    const posAlpha = 1.0 - Math.exp(-11.5 * dt);
    const lookAlpha = 1.0 - Math.exp(-14.5 * dt);

    currentPos.lerp(_idealPos, posAlpha);
    currentLook.lerp(_idealLook, lookAlpha);

    camera.position.copy(currentPos);
    camera.lookAt(currentLook);

    // Dynamic speed + nitro FOV pull-back
    const targetFov = 60.0 + speedRatio * 9.5 + nitroExtra * 4.5;
    if (Math.abs(camera.fov - targetFov) > 0.04) {
      camera.fov = THREE.MathUtils.lerp(
        camera.fov,
        targetFov,
        1.0 - Math.exp(-8.5 * dt)
      );
      camera.updateProjectionMatrix();
    }
  }

  return {
    currentPos,
    currentLook,
    snapToTarget,
    update
  };
}
