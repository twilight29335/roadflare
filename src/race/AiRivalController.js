import * as THREE from 'three';
import { AI_DIFFICULTY_LEVELS } from './AiPersonalities.js';

/**
 * Upgraded AI Rival Controller:
 * - Follows precomputed apex-clipping `RacingLine` + smooth look-ahead steering
 * - Dynamic lane-shift overtaking when approaching a car ahead
 * - Fair difficulty scaling + subtle rubber-banding (never blatantly cheats)
 * - Automatic stuck recovery
 */
export function createAiRivalController({
  profile,
  carWrapper,
  vehicleController
}) {
  const aiState = {
    behaviorState: 'RACING',
    targetSpeedMps: 50,
    dynamicOffset: profile.preferredOffset || 0,
    stuckTimer: 0
  };

  const input = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false
  };

  function reset() {
    aiState.behaviorState = 'RACING';
    aiState.dynamicOffset = profile.preferredOffset || 0;
    aiState.stuckTimer = 0;
  }

  function updateFixed(dt, { sampledTrack, racingLine, allRacers, selfRacer, playerRacer, difficultyId = 'pro' }) {
    const diff = AI_DIFFICULTY_LEVELS[difficultyId] || AI_DIFFICULTY_LEVELS.pro;
    const vst = vehicleController.state;
    const N = sampledTrack.samples.length;
    const isLoop = sampledTrack.isLoop;

    // 1. Stuck recovery check
    if (vst.speedMps < 2.2) {
      aiState.stuckTimer += dt;
      if (aiState.stuckTimer > 2.6) {
        vehicleController.placeAtTrackDistance(vst.routeDistanceMeters + 4, 0);
        aiState.stuckTimer = 0;
        return;
      }
    } else {
      aiState.stuckTimer = Math.max(0, aiState.stuckTimer - dt * 2);
    }

    // 2. Dynamic overtaking offset if another car is directly ahead within 18m
    let avoidShift = 0;
    const myPos = carWrapper.carPhysicsRoot.position;
    const myFwdX = -Math.sin(vst.headingYawRad);
    const myFwdZ = -Math.cos(vst.headingYawRad);
    const myRightX = Math.cos(vst.headingYawRad);
    const myRightZ = -Math.sin(vst.headingYawRad);

    for (let i = 0; i < allRacers.length; i++) {
      const other = allRacers[i];
      if (other === selfRacer) continue;
      const oPos = other.carWrapper.carPhysicsRoot.position;
      const dx = oPos.x - myPos.x;
      const dz = oPos.z - myPos.z;
      const ahead = dx * myFwdX + dz * myFwdZ;
      const side = dx * myRightX + dz * myRightZ;
      if (ahead > 1.5 && ahead < 20.0 && Math.abs(side) < 3.4) {
        // Steer away from the car ahead (bias toward road center)
        avoidShift = side >= 0 ? -3.0 : 3.0;
        aiState.behaviorState = 'OVERTAKING';
        break;
      }
    }

    const baseLineOff = racingLine.lateralOffsets[vst.sampleIndex % N] || 0;
    const curSample = sampledTrack.samples[vst.sampleIndex % N];
    const maxSafeLat = curSample.widthMeters * 0.40;
    const desiredOffset = THREE.MathUtils.clamp(
      baseLineOff * 0.65 + (profile.preferredOffset || 0) * 0.45 + avoidShift,
      -maxSafeLat,
      maxSafeLat
    );
    aiState.dynamicOffset += (desiredOffset - aiState.dynamicOffset) * Math.min(1, dt * 3.5);

    // 3. Look-ahead target point on spline (scales with speed for smooth high-speed stability)
    const lookAheadMeters = THREE.MathUtils.clamp(12.0 + vst.speedMps * 0.42, 12.0, 38.0);
    const lookSample = sampledTrack.getSampleAtDistance(vst.routeDistanceMeters + lookAheadMeters);
    const tx = lookSample.position.x + lookSample.flatRight.x * aiState.dynamicOffset;
    const tz = lookSample.position.z + lookSample.flatRight.z * aiState.dynamicOffset;

    const toTargetX = tx - myPos.x;
    const toTargetZ = tz - myPos.z;
    const desiredYaw = Math.atan2(-toTargetX, -toTargetZ);
    let yawErr = desiredYaw - vst.headingYawRad;
    while (yawErr > Math.PI) yawErr -= Math.PI * 2;
    while (yawErr < -Math.PI) yawErr += Math.PI * 2;

    // Remember: +steerInput = turn RIGHT (negative yaw), so invert sign
    input.steer = THREE.MathUtils.clamp(-yawErr * 2.25, -1, 1);

    // 4. Target speed from RacingLine + Difficulty + Fair Rubber-banding
    const idxA = vst.sampleIndex % N;
    const idxB = isLoop ? (idxA + 8) % N : Math.min(N - 1, idxA + 8);
    const lineSpeed = Math.min(racingLine.targetSpeedsMps[idxA], racingLine.targetSpeedsMps[idxB]);

    let rubberBand = 1.0;
    if (playerRacer) {
      const gapMeters = selfRacer.totalProgressMeters - playerRacer.totalProgressMeters;
      if (gapMeters < -75) {
        // AI far behind player -> mild catch-up
        rubberBand = 1.0 + diff.rubberBandUp;
      } else if (gapMeters > 95) {
        // AI far ahead of player -> mild ease-off so race stays engaging
        rubberBand = 1.0 - diff.rubberBandDown;
      }
    }

    const paceScale = diff.basePace * (profile.skill || 1.0) * rubberBand;
    const targetSpeed = lineSpeed * paceScale;
    aiState.targetSpeedMps = targetSpeed;

    if (vst.speedMps > targetSpeed + 2.5) {
      input.throttle = 0;
      input.brake = THREE.MathUtils.clamp((vst.speedMps - targetSpeed) / 14.0, 0.25, 1.0);
      input.nitro = false;
      aiState.behaviorState = 'BRAKING';
    } else {
      input.throttle = 1.0;
      input.brake = 0;
      // Use nitro on straightaways when behind
      const isStraight = Math.abs(curSample.curvature) < 0.004 && Math.abs(yawErr) < 0.14;
      input.nitro = isStraight && rubberBand > 1.0 && vst.nitroAmount > 45;
      if (!avoidShift) aiState.behaviorState = 'RACING';
    }
    input.handbrake = false;

    vehicleController.updateFixed(dt, input, { speedScale: paceScale });
  }

  return {
    id: profile.id,
    name: profile.name,
    profile,
    carWrapper,
    vehicleController,
    aiState,
    reset,
    updateFixed
  };
}
