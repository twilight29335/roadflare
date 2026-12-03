/**
 * Zero-dependency Pure Math Utilities (`B-03`, `L-05`).
 * Shared by simulation, AI, camera, and audio modules without importing Three.js,
 * mapping 1:1 to UnityEngine.Mathf / Unity.Mathematics helpers.
 */

/** @typedef {{ x: number, y: number, z: number }} Vec3 */

export function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const span = edge1 - edge0;
  if (span === 0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / span, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Wraps an angle in radians into (-PI, PI].
 */
export function wrapAngleRad(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Frame-rate-independent exponential smoothing factor (`1 - exp(-rate * dt)`).
 * Replaces `Math.min(1, rate * dt)` so 50 Hz Unity `FixedUpdate`, 60 Hz sim,
 * and 144 Hz `Update` converge identically.
 */
export function expDampFactor(ratePerSec, dt) {
  if (dt <= 0 || ratePerSec <= 0) return 0;
  return 1 - Math.exp(-ratePerSec * dt);
}

/**
 * Allocates a plain 3D vector struct `{ x, y, z }`.
 * @returns {Vec3}
 */
export function vec3Create(x = 0, y = 0, z = 0) {
  return { x, y, z };
}
