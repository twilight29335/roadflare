import * as THREE from 'three';

/**
 * Precomputes an apex-clipping racing line (lateral offset + target corner speed)
 * for every sample on a `sampledTrack`. `gripMps2` is the lateral acceleration the corner
 * speeds are planned for; AI drivers pass their own car's limit when it is lower.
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
    const desired = THREE.MathUtils.clamp(-s.curvature * 240, -1, 1) * maxOffset;
    rawOff[i] = desired;
  }

  // Smooth lateral offset with a 9-tap Gaussian-like pass so AI transitions smoothly
  for (let pass = 0; pass < 3; pass++) {
    const src = pass === 0 ? rawOff : lateralOffsets.slice();
    for (let i = 0; i < N; i++) {
      let sum = 0;
      let wSum = 0;
      for (let k = -4; k <= 4; k++) {
        const idx = isLoop ? (i + k + N) % N : THREE.MathUtils.clamp(i + k, 0, N - 1);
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
    const bankBonus = Math.abs(samples[i].bankRad || 0) * 48.0;
    const effectiveGrip = gripMps2 + bankBonus;
    const safeCorner = absCurv > 0.002 ? Math.sqrt(effectiveGrip / absCurv) : 92.0;
    targetSpeedsMps[i] = THREE.MathUtils.clamp(safeCorner, 24.0, 78.0);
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
