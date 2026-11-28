import * as THREE from 'three';

/**
 * Render interpolation between fixed physics steps.
 *
 * Physics runs at a fixed 60 Hz and writes car poses straight into their Object3D roots.
 * On displays faster than 60 Hz (or when a frame gets 0 or 2 steps) that makes cars and the
 * chase camera stand still on some frames and jump on others. This keeps the pose from before
 * the latest step, shows a blend of previous -> current for the frame being drawn, then puts
 * the exact physics pose back so the simulation never sees interpolated values.
 *
 * Unity equivalent: Rigidbody.interpolation = Interpolate on the player and rivals.
 */
const SNAP_DISTANCE_SQ = 10 * 10; // teleports (resets, stuck recovery) are shown instantly

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createPoseInterpolator() {
  const entries = [];

  /**
   * @param {THREE.Object3D} root  object whose position/quaternion physics writes each step
   * @param {object|null} state    vehicle state; gets a view-only `renderYawRad` for the camera
   */
  function track(root, state = null) {
    entries.push({
      root,
      state,
      hasPrev: false,
      applied: false,
      prevPos: new THREE.Vector3(),
      prevQuat: new THREE.Quaternion(),
      prevYaw: 0,
      curPos: new THREE.Vector3(),
      curQuat: new THREE.Quaternion()
    });
  }

  function clear() {
    entries.length = 0;
  }

  /** Call at the start of every fixed step, before physics moves anything. */
  function snapshot() {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.prevPos.copy(e.root.position);
      e.prevQuat.copy(e.root.quaternion);
      if (e.state) e.prevYaw = e.state.headingYawRad;
      e.hasPrev = true;
    }
  }

  /** Call once per rendered frame, before the camera reads car poses. alpha is in [0, 1). */
  function apply(alpha) {
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const root = e.root;
      e.curPos.copy(root.position);
      e.curQuat.copy(root.quaternion);
      if (!e.hasPrev || e.prevPos.distanceToSquared(e.curPos) > SNAP_DISTANCE_SQ) {
        if (e.state) e.state.renderYawRad = e.state.headingYawRad;
        continue;
      }
      root.position.lerpVectors(e.prevPos, e.curPos, t);
      root.quaternion.slerpQuaternions(e.prevQuat, e.curQuat, t);
      if (e.state) {
        e.state.renderYawRad = e.prevYaw + wrapAngle(e.state.headingYawRad - e.prevYaw) * t;
      }
      e.applied = true;
    }
  }

  /** Call right after rendering so physics continues from its own pose. */
  function restore() {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (!e.applied) continue;
      e.root.position.copy(e.curPos);
      e.root.quaternion.copy(e.curQuat);
      e.applied = false;
    }
  }

  return { track, clear, snapshot, apply, restore };
}
