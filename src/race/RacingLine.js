import { clamp, vec3Create } from '../core/MathUtils.js';
import { RACE_RULES_CONFIG, VEHICLE_TUNING_CONFIG } from '../config/GameConfig.js';

const _resetSample = {
  position: vec3Create(),
  tangent: vec3Create(),
  flatTangent: vec3Create(),
  right: vec3Create(),
  flatRight: vec3Create(),
  up: vec3Create()
};

/**
 * Picks the clearest lateral reset lane (`[0, -2.4, 2.4]`) at `distMeters` away from other racers (`I-02`).
 * Shared by both player track reset (`R`) and AI stuck recovery.
 */
export function findClearestResetLane(
  sampledTrack,
  distMeters,
  racers,
  selfRacer = null,
  candidateLats = RACE_RULES_CONFIG.resetCandidateLanesMeters
) {
  if (!sampledTrack || !Array.isArray(racers) || racers.length <= 1) {
    return 0;
  }
  const s = sampledTrack.getSampleAtDistanceInto
    ? sampledTrack.getSampleAtDistanceInto(distMeters, _resetSample)
    : sampledTrack.getSampleAtDistance(distMeters);
  let bestLat = 0;
  let bestClearanceSq = -1;
  for (let c = 0; c < candidateLats.length; c++) {
    const candLat = candidateLats[c];
    const cx = s.position.x + s.flatRight.x * candLat;
    const cz = s.position.z + s.flatRight.z * candLat;
    let minOtherDistSq = Infinity;
    for (let i = 0; i < racers.length; i++) {
      const other = racers[i];
      if (!other || other === selfRacer) continue;
      const rp = other.carWrapper?.carPhysicsRoot?.position;
      if (!rp) continue;
      const dx = rp.x - cx;
      const dz = rp.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < minOtherDistSq) minOtherDistSq = dSq;
    }
    if (minOtherDistSq > bestClearanceSq) {
      bestClearanceSq = minOtherDistSq;
      bestLat = candLat;
    }
  }
  return bestLat;
}

/**
 * Precomputes an apex-clipping racing line (lateral offset + target corner speed)
 * for every sample on a `sampledTrack`. `gripMps2` is the lateral acceleration the corner
 * speeds are planned for; AI drivers pass their own car's limit when it is lower.
 * Zero Three.js dependency (`B-03`).
 */
export const DEFAULT_LINE_GRIP_MPS2 = 22.8;

export function buildRacingLine(sampledTrack, { gripMps2 = DEFAULT_LINE_GRIP_MPS2 } = {}) {
  const samples = sampledTrack.samples;
  const N = samples.length;
  const isLoop = sampledTrack.isLoop;

  const lateralOffsets = new Float32Array(N);
  const targetSpeedsMps = new Float32Array(N);

  // 1. Raw ideal offset: pull toward the inside apex of turns, swing slightly wide before/after
  const rawOff = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const s = samples[i];
    const maxOffset = Math.max(1.5, s.widthMeters * 0.34);
    // curvature > 0 => left turn => inside is -right; curvature < 0 => right turn => inside is +right
    const desired = clamp(-s.curvature * 240, -1, 1) * maxOffset;
    rawOff[i] = desired;
  }

  // Smooth lateral offset with a 9-tap Gaussian-like pass so AI transitions smoothly
  for (let pass = 0; pass < 3; pass++) {
    const src = pass === 0 ? rawOff : lateralOffsets.slice();
    for (let i = 0; i < N; i++) {
      let sum = 0;
      let wSum = 0;
      for (let k = -4; k <= 4; k++) {
        const idx = isLoop ? (i + k + N) % N : clamp(i + k, 0, N - 1);
        const w = 5 - Math.abs(k);
        sum += src[idx] * w;
        wSum += w;
      }
      lateralOffsets[i] = sum / wSum;
    }
  }

  // 2. Curvature + camber banking safe cornering speed + backward braking propagation
  for (let i = 0; i < N; i++) {
    const absCurv = Math.abs(samples[i].curvature);
    const bankBonus = Math.abs(samples[i].bankRad || 0) * VEHICLE_TUNING_CONFIG.racingLineBankGripMps2PerRad;
    const effectiveGrip = gripMps2 + bankBonus;
    const safeCorner = absCurv > 0.002 ? Math.sqrt(effectiveGrip / absCurv) : 92.0;
    targetSpeedsMps[i] = clamp(safeCorner, 24.0, 78.0);
  }

  // Propagate braking zones backward (2 passes for loops)
  const brakeDecel = 24.5;
  const ds = sampledTrack.spacingMeters;
  const passes = isLoop ? 2 : 1;
  for (let p = 0; p < passes; p++) {
    for (let i = N - 1; i >= 0; i--) {
      const nextIdx = isLoop ? (i + 1) % N : Math.min(N - 1, i + 1);
      if (nextIdx === i) continue;
      const vNext = targetSpeedsMps[nextIdx];
      const maxAllow = Math.sqrt(vNext * vNext + 2 * brakeDecel * ds);
      if (targetSpeedsMps[i] > maxAllow) {
        targetSpeedsMps[i] = maxAllow;
      }
    }
  }

  return {
    lateralOffsets,
    targetSpeedsMps
  };
}
