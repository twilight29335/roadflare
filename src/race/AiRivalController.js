import * as THREE from 'three';
import { roadSampler } from '../road/RoadSampler.js';

/**
 * Competitive AI Rival Controller (`PROJECT_BRIEF.md` §9.4, `ROAD_DATA_SPEC.md` §4.5, `PHASE_PROMPTS.md` Phase 6).
 *
 * Features:
 * - Follows shared ordered route samples using a distinct `baseLateralOffsetMeters`
 *   (Rival 01: -2.1 m left lane; Rival 02: +2.1 m right lane, bounded within ±(widthMeters * 0.3))
 * - Curvature look-ahead corner braking (`10..36 m` look-ahead window)
 * - Car-to-car avoidance and lateral lane shifting when approaching a slower vehicle ahead
 * - Deterministic behavior seeded by `424242` (`SeededRandom`)
 * - Stuck detection (`stuckTimer >= 1.8 s`) with automatic clean route-sample reset
 * - Supports pre-race AI difficulty presets (`Casual: 0.88`, `Standard: 1.00`, `Challenger: 1.07`)
 * - Zero per-frame heap allocations
 */

export const AI_DIFFICULTY_PRESETS = Object.freeze({
  casual: {
    id: 'casual',
    label: 'Casual',
    speedMultiplier: 0.88,
    cornerAggression: 0.90,
    nitroChanceScale: 0.55
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    speedMultiplier: 1.0,
    cornerAggression: 1.0,
    nitroChanceScale: 1.0
  },
  challenger: {
    id: 'challenger',
    label: 'Challenger',
    speedMultiplier: 1.07,
    cornerAggression: 1.08,
    nitroChanceScale: 1.35
  }
});

const _targetWorldPos = new THREE.Vector3();
const _toTargetVec = new THREE.Vector3();

export function createAiRivalController({
  id,
  name,
  carWrapper,
  vehicleController,
  baseLateralOffsetMeters = -2.1,
  paceProfile = { baseCruiseSpeedMps: 32.8, cornerSensitivity: 24.5 }
}) {
  let composedRoute = null;
  let difficultyPreset = AI_DIFFICULTY_PRESETS.standard;

  const aiState = {
    id,
    name,
    behaviorState: 'STANDBY', // 'STANDBY' | 'CRUISING' | 'CORNER_BRAKING' | 'OVERTAKING' | 'BOOSTING' | 'RECOVERING' | 'FINISHED'
    baseLateralOffsetMeters,
    targetLateralOffsetMeters: baseLateralOffsetMeters,
    currentLateralTargetMeters: baseLateralOffsetMeters,
    targetSpeedMps: 0.0,
    maxCurvatureAhead: 0.0,
    stuckTimer: 0.0,
    recoveryCount: 0,
    nitroBurstTimer: 0.0,
    seededVariationFactor: 1.0
  };

  // Synthetic input object fed into `vehicleController.updateFixed(fixedDt, syntheticInput)`
  const syntheticInput = {
    throttle: 0,
    brake: 0,
    steerAxis: 0,
    handbrake: false,
    nitro: false
  };

  function setRouteAndDifficulty(newComposedRoute, difficultyKey = 'standard', rng = null) {
    composedRoute = newComposedRoute;
    difficultyPreset =
      AI_DIFFICULTY_PRESETS[difficultyKey] || AI_DIFFICULTY_PRESETS.standard;
    vehicleController.setRoadData(newComposedRoute);

    // Deterministic per-race slight pace variation from fixed seed (`424242`)
    aiState.seededVariationFactor = rng ? rng.range(0.985, 1.015) : 1.0;
    aiState.targetLateralOffsetMeters = baseLateralOffsetMeters;
    aiState.currentLateralTargetMeters = baseLateralOffsetMeters;
    aiState.stuckTimer = 0.0;
    aiState.nitroBurstTimer = 0.0;
    aiState.behaviorState = 'STANDBY';
  }

  /**
   * Places AI vehicle at an exact arc-length `startDistanceMeters` and `lateralOffsetMeters` on the starting grid.
   */
  function spawnOnGrid(startDistanceMeters, lateralOffset = baseLateralOffsetMeters) {
    if (!composedRoute || !Array.isArray(composedRoute.samples)) return;
    const sample = roadSampler.interpolateSampleAtDistance(
      composedRoute.samples,
      startDistanceMeters
    );
    if (!sample) return;

    const maxBound = sample.widthMeters * 0.3;
    const clampedLat = THREE.MathUtils.clamp(lateralOffset, -maxBound, maxBound);

    const gridPos = sample.position.clone().addScaledVector(sample.right, clampedLat);
    vehicleController.teleportToTarget({
      position: gridPos,
      tangent: sample.tangent,
      distanceMeters: startDistanceMeters
    });

    aiState.targetLateralOffsetMeters = clampedLat;
    aiState.currentLateralTargetMeters = clampedLat;
    aiState.stuckTimer = 0.0;
    aiState.nitroBurstTimer = 0.0;
    aiState.behaviorState = 'STANDBY';
  }

  /**
   * Scans look-ahead route samples (`6 m .. 36 m` ahead) to find maximum horizontal curvature.
   */
  function computeMaxCurvatureAhead(currentSampleIndex) {
    if (!composedRoute || !Array.isArray(composedRoute.samples)) return 0.0;
    const samples = composedRoute.samples;
    const startIdx = Math.min(samples.length - 1, currentSampleIndex + 3);
    const endIdx = Math.min(samples.length - 1, currentSampleIndex + 24);

    let maxCurv = 0.0;
    for (let i = startIdx; i <= endIdx; i++) {
      const c = Math.abs(samples[i].curvature || 0.0);
      if (c > maxCurv) {
        maxCurv = c;
      }
    }
    return maxCurv;
  }

  /**
   * Evaluates car-to-car proximity against other racers and adjusts lateral lane offset
   * or speed to overtake cleanly without ramming or stacking.
   */
  function evaluateAvoidanceAndOvertaking(otherRacers, maxLateralBound) {
    const myDist = vehicleController.state.routeDistanceMeters;
    const myLat = vehicleController.state.lateralOffsetMeters;

    let desiredLateral = baseLateralOffsetMeters;
    let isOvertaking = false;
    let speedCapFromTrafficAhead = Infinity;

    if (Array.isArray(otherRacers)) {
      for (let i = 0; i < otherRacers.length; i++) {
        const other = otherRacers[i];
        if (!other || other.id === id) continue;

        const deltaDist = other.routeDistanceMeters - myDist;
        const deltaLat = other.lateralOffsetMeters - myLat;

        // Vehicle directly ahead within 0.5 m .. 15.0 m and within 2.15 m lateral corridor
        if (deltaDist > -1.0 && deltaDist < 15.0 && Math.abs(deltaLat) < 2.15) {
          isOvertaking = true;
          // Shift to the side of the road opposite the blocking car
          const passSign = other.lateralOffsetMeters >= 0 ? -1 : 1;
          desiredLateral = passSign * Math.min(2.35, maxLateralBound);

          // If very close behind (< 5.2 m) and not yet clear laterally, match speed slightly
          if (deltaDist > 0 && deltaDist < 5.2 && Math.abs(deltaLat) < 1.55) {
            speedCapFromTrafficAhead = Math.min(
              speedCapFromTrafficAhead,
              Math.max(12.0, other.speedMps * 0.96)
            );
          }
        }
      }
    }

    aiState.targetLateralOffsetMeters = THREE.MathUtils.clamp(
      desiredLateral,
      -maxLateralBound,
      maxLateralBound
    );

    return { isOvertaking, speedCapFromTrafficAhead };
  }

  /**
   * Fixed 60 Hz AI step.
   */
  function updateFixed(fixedDt, { raceActive = true, hasFinished = false, otherRacers = [], rng = null }) {
    const vst = vehicleController.state;

    // During pre-race 3-2-1 countdown, hold stationary on grid (use handbrake so Reverse never engages)
    if (!raceActive) {
      aiState.behaviorState = 'STANDBY';
      syntheticInput.throttle = 0;
      syntheticInput.brake = 0;
      syntheticInput.steerAxis = 0;
      syntheticInput.handbrake = true;
      syntheticInput.nitro = false;
      vehicleController.updateFixed(fixedDt, syntheticInput);
      return;
    }

    // After crossing finish line, coast/handbrake gently to a safe stop in the finish plaza
    if (hasFinished) {
      aiState.behaviorState = 'FINISHED';
      syntheticInput.throttle = 0;
      syntheticInput.brake = 0;
      syntheticInput.steerAxis = THREE.MathUtils.clamp(-vst.lateralOffsetMeters * 0.15, -0.3, 0.3);
      syntheticInput.handbrake = true;
      syntheticInput.nitro = false;
      vehicleController.updateFixed(fixedDt, syntheticInput);
      return;
    }

    const samples = composedRoute?.samples;
    if (!samples || samples.length < 2) {
      return;
    }

    // 1. Stuck Detection & Automatic Recovery (`PHASE_PROMPTS.md` Phase 6)
    const isStalledOrMisaligned =
      vst.forwardSpeedMps < 2.2 || vst.headingAlignment < 0.25;
    if (isStalledOrMisaligned) {
      aiState.stuckTimer += fixedDt;
    } else {
      aiState.stuckTimer = Math.max(0.0, aiState.stuckTimer - fixedDt * 1.5);
    }

    if (aiState.stuckTimer >= 1.8) {
      // Recover cleanly to the current route sample at the assigned base lateral offset
      const safeIdx = THREE.MathUtils.clamp(vst.sampleIndex + 1, 1, samples.length - 2);
      const safeSample = samples[safeIdx];
      const maxBound = safeSample.widthMeters * 0.3;
      const clampedLat = THREE.MathUtils.clamp(baseLateralOffsetMeters, -maxBound, maxBound);
      const recoverPos = safeSample.position
        .clone()
        .addScaledVector(safeSample.right, clampedLat);

      vehicleController.teleportToTarget({
        position: recoverPos,
        tangent: safeSample.tangent,
        distanceMeters: safeSample.distanceMeters
      });
      aiState.stuckTimer = 0.0;
      aiState.recoveryCount++;
      aiState.behaviorState = 'RECOVERING';
      return;
    }

    // 2. Lateral Lane Offset & Car-to-Car Avoidance
    const currSample = samples[THREE.MathUtils.clamp(vst.sampleIndex, 0, samples.length - 1)];
    const maxLateralBound = (currSample.widthMeters || 10.0) * 0.3; // ±3.0 m
    const { isOvertaking, speedCapFromTrafficAhead } = evaluateAvoidanceAndOvertaking(
      otherRacers,
      maxLateralBound
    );

    aiState.currentLateralTargetMeters = THREE.MathUtils.lerp(
      aiState.currentLateralTargetMeters,
      aiState.targetLateralOffsetMeters,
      1.0 - Math.exp(-4.5 * fixedDt)
    );

    // 3. Look-Ahead Waypoint Steering Target
    const lookAheadSteps = Math.max(
      5,
      Math.min(14, Math.round((10.0 + vst.speedMps * 0.38) / 1.5))
    );
    const targetIdx = Math.min(samples.length - 1, vst.sampleIndex + lookAheadSteps);
    const targetSample = samples[targetIdx];

    _targetWorldPos
      .copy(targetSample.position)
      .addScaledVector(targetSample.right, aiState.currentLateralTargetMeters);

    _toTargetVec.subVectors(_targetWorldPos, carWrapper.carPhysicsRoot.position);
    const desiredYaw = Math.atan2(-_toTargetVec.x, -_toTargetVec.z);

    let yawError = desiredYaw - vst.headingYawRad;
    while (yawError > Math.PI) yawError -= Math.PI * 2;
    while (yawError < -Math.PI) yawError += Math.PI * 2;

    const steerCommand = THREE.MathUtils.clamp(yawError * 2.45, -1.0, 1.0);

    // 4. Curvature Look-Ahead Target Speed & Corner Braking
    const maxCurvAhead = computeMaxCurvatureAhead(vst.sampleIndex);
    aiState.maxCurvatureAhead = maxCurvAhead;

    const baseCruise =
      paceProfile.baseCruiseSpeedMps *
      difficultyPreset.speedMultiplier *
      aiState.seededVariationFactor;

    const cornerPenalty = 1.0 + maxCurvAhead * (paceProfile.cornerSensitivity / difficultyPreset.cornerAggression);
    const cornerSafeSpeed = THREE.MathUtils.clamp(
      baseCruise / cornerPenalty,
      14.5 * difficultyPreset.speedMultiplier,
      baseCruise
    );

    const targetSpeedMps = Math.min(cornerSafeSpeed, speedCapFromTrafficAhead);
    aiState.targetSpeedMps = targetSpeedMps;

    // 5. Throttle, Braking & Seeded Nitro Decisions
    let throttleCmd = 0;
    let brakeCmd = 0;
    let wantsNitro = false;

    if (vst.forwardSpeedMps > targetSpeedMps + 1.4) {
      // Corner braking zone
      throttleCmd = 0;
      brakeCmd = THREE.MathUtils.clamp((vst.forwardSpeedMps - targetSpeedMps) * 0.25, 0.25, 0.95);
    } else if (vst.forwardSpeedMps > targetSpeedMps + 0.3) {
      // Coasting into apex
      throttleCmd = 0.15;
      brakeCmd = 0;
    } else {
      throttleCmd = 1.0;
      brakeCmd = 0;
    }

    // Trigger nitro on straightaways (`maxCurvAhead < 0.0045`) when tank is healthy
    if (aiState.nitroBurstTimer > 0) {
      aiState.nitroBurstTimer = Math.max(0.0, aiState.nitroBurstTimer - fixedDt);
      wantsNitro = maxCurvAhead < 0.007 && throttleCmd > 0.8;
    } else if (
      maxCurvAhead < 0.0042 &&
      vst.forwardSpeedMps > 18.0 &&
      vst.nitroAmount > 48.0 &&
      throttleCmd > 0.9
    ) {
      const roll = rng ? rng.nextFloat() : 0.5;
      if (roll < 0.025 * difficultyPreset.nitroChanceScale) {
        aiState.nitroBurstTimer = 1.15;
        wantsNitro = true;
      }
    }

    // Update readable AI behavior state for `?debug` telemetry
    if (brakeCmd > 0.15) {
      aiState.behaviorState = 'CORNER_BRAKING';
    } else if (wantsNitro && vst.isBoosting) {
      aiState.behaviorState = 'BOOSTING';
    } else if (isOvertaking) {
      aiState.behaviorState = 'OVERTAKING';
    } else {
      aiState.behaviorState = 'CRUISING';
    }

    syntheticInput.throttle = throttleCmd;
    syntheticInput.brake = brakeCmd;
    syntheticInput.steerAxis = steerCommand;
    syntheticInput.handbrake = false;
    syntheticInput.nitro = wantsNitro;

    vehicleController.updateFixed(fixedDt, syntheticInput);
  }

  return {
    id,
    name,
    carWrapper,
    vehicleController,
    aiState,
    setRouteAndDifficulty,
    spawnOnGrid,
    updateFixed
  };
}
