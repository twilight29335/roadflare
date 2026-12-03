import { clamp, lerp, wrapAngleRad, expDampFactor, vec3Create } from '../core/MathUtils.js';
import { AI_TUNING_CONFIG } from '../config/GameConfig.js';
import { AI_DIFFICULTY_LEVELS } from './AiPersonalities.js';
import { buildRacingLine, DEFAULT_LINE_GRIP_MPS2, findClearestResetLane } from './RacingLine.js';

export const AI_STATES = Object.freeze({
  LAUNCH: 'LAUNCH',
  RACING: 'RACING',
  OVERTAKING: 'OVERTAKING',
  DRAFTING: 'DRAFTING',
  DEFENDING: 'DEFENDING',
  BRAKING: 'BRAKING',
  RECOVERING: 'RECOVERING'
});

// >1 makes up for tyre slip: the car's path curves a little less than its heading does.
const AI_STEER_GAIN = AI_TUNING_CONFIG.steerGain;
// Cars whose cornering limit (at ~145 km/h, with this margin) is below the shared racing line's
// plan get their own, slower corner speeds instead of sliding wide at their limit.
const CORNER_REF_SPEED_MPS = AI_TUNING_CONFIG.cornerRefSpeedMps;
const AI_CORNER_GRIP_MARGIN = AI_TUNING_CONFIG.cornerGripMargin;

const _lookSample = {
  position: vec3Create(),
  tangent: vec3Create(),
  flatTangent: vec3Create(),
  right: vec3Create(),
  flatRight: vec3Create(),
  up: vec3Create()
};

/**
 * Upgraded AI Rival Controller (Zero Three.js dependency, `B-03`, `I-02`, `I-04`):
 * - Follows precomputed apex-clipping `RacingLine` + smooth look-ahead steering
 * - Dynamic lane-shift overtaking when approaching a car ahead
 * - Fair difficulty scaling + subtle rubber-banding (never blatantly cheats)
 * - Safe multi-lane stuck recovery
 */

/**
 * Pace multiplier from the rival's gap to the player (positive gap = rival ahead).
 * Rivals far ahead ease off so a trailing player can catch up. Rivals far behind
 * only speed up past their normal pace when Fair Rivals is off.
 */
export function computeRubberBand(gapMeters, diff, fairRivals = true) {
  if (gapMeters < -40) {
    if (fairRivals) return 1.0;
    const behindFrac = clamp((-gapMeters - 40) / 90, 0, 1);
    return 1.0 + diff.rubberBandUp * behindFrac;
  }
  if (gapMeters > 35) {
    const aheadFrac = clamp((gapMeters - 35) / 85, 0, 1);
    return 1.0 - diff.rubberBandDown * aheadFrac;
  }
  return 1.0;
}
export function createAiRivalController({
  profile,
  carWrapper,
  vehicleController
}) {
  const aiState = {
    behaviorState: AI_STATES.RACING,
    targetSpeedMps: 50,
    dynamicOffset: profile.preferredOffset || 0,
    committedAvoidLane: null,
    laneHoldTimer: 0,
    launchLaneHoldTimer: 0,
    stuckTimer: 0,
    launchReactionTimer: 0,
    isUsingNitro: false,
    tacticalCue: null
  };

  const input = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false
  };

  let speedLine = null;
  let speedLineTrack = null;

  function getSpeedLine(sampledTrack, racingLine) {
    if (speedLineTrack !== sampledTrack) {
      speedLineTrack = sampledTrack;
      const maxYaw = vehicleController.getMaxYawRateRadPerSec?.(CORNER_REF_SPEED_MPS) ?? 0;
      const carGrip = maxYaw * CORNER_REF_SPEED_MPS * AI_CORNER_GRIP_MARGIN;
      speedLine = carGrip > 0 && carGrip < DEFAULT_LINE_GRIP_MPS2 ? buildRacingLine(sampledTrack, { gripMps2: carGrip }) : racingLine;
    }
    return speedLine;
  }

  function reset(difficultyId = 'pro') {
    const diff = AI_DIFFICULTY_LEVELS[difficultyId] || AI_DIFFICULTY_LEVELS.pro;
    const skillFactor = clamp((1.05 - (profile.skill || 1.0)) * 4.5, 0.15, 1.0);
    aiState.launchReactionTimer = (diff.reactionDelayMax ?? 0.22) * (0.35 + skillFactor * 0.65);
    aiState.behaviorState = aiState.launchReactionTimer > 0 ? AI_STATES.LAUNCH : AI_STATES.RACING;
    aiState.dynamicOffset = vehicleController.state.lateralOffsetMeters || profile.preferredOffset || 0;
    aiState.committedAvoidLane = null;
    aiState.laneHoldTimer = 0;
    aiState.launchLaneHoldTimer = 1.6;
    aiState.stuckTimer = 0;
    aiState.isUsingNitro = false;
    aiState.tacticalCue = null;
  }

  function updateFixed(dt, { sampledTrack, racingLine, allRacers, selfRacer, playerRacer, difficultyId = 'pro', fairRivals = true }) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const diff = AI_DIFFICULTY_LEVELS[difficultyId] || AI_DIFFICULTY_LEVELS.pro;
    const vst = vehicleController.state;
    const N = sampledTrack.samples.length;
    const isLoop = sampledTrack.isLoop;

    if (aiState.launchReactionTimer > 0) {
      aiState.launchReactionTimer = Math.max(0, aiState.launchReactionTimer - dt);
      aiState.behaviorState = AI_STATES.LAUNCH;
      input.throttle = 0.18;
      input.brake = 0;
      input.steer = 0;
      input.handbrake = false;
      input.nitro = false;
      vehicleController.updateFixed(dt, input, { speedScale: diff.basePace });
      return;
    }
    if (aiState.launchLaneHoldTimer > 0) {
      aiState.launchLaneHoldTimer = Math.max(0, aiState.launchLaneHoldTimer - dt);
    }
    if (aiState.laneHoldTimer > 0) {
      aiState.laneHoldTimer = Math.max(0, aiState.laneHoldTimer - dt);
    }

    // 1. Stuck recovery check (uses safest unoccupied lane instead of blind centerline spawn)
    if (vst.speedMps < AI_TUNING_CONFIG.stuckSpeedThresholdMps) {
      aiState.stuckTimer += dt;
      if (aiState.stuckTimer > AI_TUNING_CONFIG.stuckTimeoutSec) {
        const recoverDist = vst.routeDistanceMeters + 4;
        const safeLat = findClearestResetLane(sampledTrack, recoverDist, allRacers, selfRacer);
        vehicleController.placeAtTrackDistance(recoverDist, safeLat);
        aiState.behaviorState = AI_STATES.RECOVERING;
        aiState.stuckTimer = 0;
        return;
      }
    } else {
      aiState.stuckTimer = Math.max(0, aiState.stuckTimer - dt * 2);
    }

    // 2. Multi-lane clearance evaluation so AI threads open gaps cleanly (zero start-grid pileups)
    let avoidShift = null;
    let urgentAvoid = false;
    const myPos = carWrapper.carPhysicsRoot.position;
    const myFwdX = -Math.sin(vst.headingYawRad);
    const myFwdZ = -Math.cos(vst.headingYawRad);
    const myRightX = Math.cos(vst.headingYawRad);
    const myRightZ = -Math.sin(vst.headingYawRad);

    let blockedAhead = false;
    let draftingAhead = false;
    let draftingPlayer = false;
    let minAheadDist = Infinity;
    let closestOverlapDist = Infinity;
    let closestOverlapSpeed = Infinity;
    for (let i = 0; i < allRacers.length; i++) {
      const other = allRacers[i];
      if (other === selfRacer) continue;
      const oPos = other.carWrapper.carPhysicsRoot.position;
      const dx = oPos.x - myPos.x;
      const dz = oPos.z - myPos.z;
      const ahead = dx * myFwdX + dz * myFwdZ;
      const side = dx * myRightX + dz * myRightZ;
      if (ahead > 0.5 && ahead < 26.0 && Math.abs(side) < 3.05) {
        blockedAhead = true;
        if (ahead < minAheadDist) minAheadDist = ahead;
      }
      if (ahead > 4.5 && ahead < 21.0 && Math.abs(side) < 2.15 && vst.speedMps > 24) {
        draftingAhead = true;
        if (other === playerRacer) draftingPlayer = true;
      }
      if (ahead > 0.2 && ahead < 11.5 && Math.abs(side) < 2.15 && ahead < closestOverlapDist) {
        closestOverlapDist = ahead;
        closestOverlapSpeed = other.controller.state.speedMps || 0;
      }
    }

    const curSample = sampledTrack.samples[vst.sampleIndex % N];
    const maxSafeLat = curSample.widthMeters * 0.43;

    if (blockedAhead) {
      if (aiState.laneHoldTimer > 0 && aiState.committedAvoidLane !== null) {
        avoidShift = clamp(aiState.committedAvoidLane, -maxSafeLat, maxSafeLat);
      } else {
        // Score 5 candidate track lanes across the asphalt width and pick the clearest corridor
        const rawCandidates = AI_TUNING_CONFIG.overtakeCandidateLanesMeters;
        let bestCand = 0.0;
        let bestScore = -1e9;
        for (let cIdx = 0; cIdx < rawCandidates.length; cIdx++) {
          const candLat = clamp(rawCandidates[cIdx], -maxSafeLat, maxSafeLat);
          let laneClearance = 40.0;
          for (let i = 0; i < allRacers.length; i++) {
            const other = allRacers[i];
            if (other === selfRacer) continue;
            const oPos = other.carWrapper.carPhysicsRoot.position;
            const dx = oPos.x - myPos.x;
            const dz = oPos.z - myPos.z;
            const ahead = dx * myFwdX + dz * myFwdZ;
            if (ahead < -2.0 || ahead > 30.0) continue;
            const otherLat = other.controller.state.lateralOffsetMeters || 0;
            if (Math.abs(otherLat - candLat) < 2.95) {
              laneClearance = Math.min(laneClearance, Math.max(0, ahead));
            }
          }
          const shiftCost = Math.abs(candLat - vst.lateralOffsetMeters) * 0.15;
          const score = laneClearance - shiftCost;
          if (score > bestScore) {
            bestScore = score;
            bestCand = candLat;
          }
        }
        avoidShift = bestCand;
        aiState.committedAvoidLane = bestCand;
        aiState.laneHoldTimer = 0.65;
      }
      urgentAvoid = minAheadDist < 15.0;
      aiState.behaviorState = AI_STATES.OVERTAKING;
    } else if (aiState.laneHoldTimer <= 0) {
      aiState.committedAvoidLane = null;
    }

    const baseLineOff = (racingLine.lateralOffsets[vst.sampleIndex % N] || 0) * (profile.lineBias || 1.0);
    let tacticalOffset = baseLineOff * 0.65 + (profile.preferredOffset || 0) * 0.45;
    aiState.tacticalCue = null;
    if (profile.defendInside && playerRacer && Math.abs(selfRacer.totalProgressMeters - playerRacer.totalProgressMeters) < 18) {
      const pLat = playerRacer.controller.state.lateralOffsetMeters || 0;
      tacticalOffset = lerp(tacticalOffset, pLat * 0.55, 0.55);
      const aheadOfPlayer = selfRacer.totalProgressMeters - playerRacer.totalProgressMeters;
      if (aheadOfPlayer > 1.5 && aheadOfPlayer < 16.0 && vst.speedMps > 20) {
        aiState.tacticalCue = 'defend';
      }
    }
    if (profile.draftSeek) {
      if (draftingPlayer) {
        aiState.tacticalCue = 'draft';
      }
      if (!avoidShift) {
        for (let i = 0; i < allRacers.length; i++) {
          const other = allRacers[i];
          if (other === selfRacer) continue;
          const dProg = other.totalProgressMeters - selfRacer.totalProgressMeters;
          if (dProg > 6.5 && dProg < 24.0) {
            tacticalOffset = other.controller.state.lateralOffsetMeters || tacticalOffset;
            if (other === playerRacer && vst.speedMps > 24) {
              aiState.tacticalCue = 'draft';
            }
            break;
          }
        }
      }
    }
    const desiredOffset = clamp(
      avoidShift !== null
        ? avoidShift
        : aiState.launchLaneHoldTimer > 0
          ? lerp(tacticalOffset, vst.lateralOffsetMeters, aiState.launchLaneHoldTimer / 1.6)
          : tacticalOffset,
      -maxSafeLat,
      maxSafeLat
    );
    aiState.dynamicOffset += (desiredOffset - aiState.dynamicOffset) * expDampFactor(urgentAvoid ? 12.15 : 3.93, dt);

    // 3. Look-ahead target point on spline (tightens when dodging a close/stalled car ahead, zero allocations)
    const baseLookAhead = clamp(12.0 + vst.speedMps * 0.42, 12.0, 38.0);
    const lookAheadMeters = urgentAvoid
      ? Math.min(baseLookAhead, Math.max(6.2, minAheadDist * 0.62))
      : baseLookAhead;
    sampledTrack.getSampleAtDistanceInto(vst.routeDistanceMeters + lookAheadMeters, _lookSample);
    const tx = _lookSample.position.x + _lookSample.flatRight.x * aiState.dynamicOffset;
    const tz = _lookSample.position.z + _lookSample.flatRight.z * aiState.dynamicOffset;

    const toTargetX = tx - myPos.x;
    const toTargetZ = tz - myPos.z;
    const desiredYaw = Math.atan2(-toTargetX, -toTargetZ);
    const yawErr = wrapAngleRad(desiredYaw - vst.headingYawRad);

    // Pure pursuit: the yaw rate that arcs the car onto the look-ahead point is v * 2 sin(err) / distance.
    // Dividing by what this car can yaw at full lock gives a steering input matched to the car, so it
    // holds its line through long corners instead of only turning once it has slid metres wide.
    // Remember: +steerInput = turn RIGHT (negative yaw), so invert sign.
    const maxYawRate = vehicleController.getMaxYawRateRadPerSec?.(vst.speedMps) ?? 0;
    if (maxYawRate > 0.05 && vst.speedMps > 3) {
      const targetDist = Math.max(1, Math.hypot(toTargetX, toTargetZ));
      const neededYawRate = (vst.speedMps * 2 * Math.sin(yawErr)) / targetDist;
      input.steer = clamp((-neededYawRate / maxYawRate) * AI_STEER_GAIN, -1, 1);
    } else {
      input.steer = clamp(-yawErr * 2.25, -1, 1);
    }

    // 4. Target speed from RacingLine + Difficulty + Fair Rubber-banding
    const idxA = vst.sampleIndex % N;
    const idxB = isLoop ? (idxA + 8) % N : Math.min(N - 1, idxA + 8);
    const carLine = getSpeedLine(sampledTrack, racingLine);
    const lineSpeed = Math.min(carLine.targetSpeedsMps[idxA], carLine.targetSpeedsMps[idxB]);

    let rubberBand = 1.0;
    let gapMeters = 0;
    let classMatch = 1.0;
    if (playerRacer) {
      gapMeters = selfRacer.totalProgressMeters - playerRacer.totalProgressMeters;
      rubberBand = computeRubberBand(gapMeters, diff, fairRivals);

      // Match AI pace bracket smoothly to player's vehicle class (so Trucks/SUVs/Buggies & Hypercars all race fairly)
      const pBase = playerRacer.controller?.getBaseMaxSpeedMps?.() || 65.0;
      const myBase = vehicleController.getBaseMaxSpeedMps?.() || 65.0;
      classMatch = clamp(lerp(1.0, pBase / Math.max(40, myBase), 0.55), 0.86, 1.05);
    }

    const biomeAffinity = profile.biomeSkill?.[sampledTrack.theme] || 1.0;
    const paceScale = diff.basePace * (profile.skill || 1.0) * biomeAffinity * classMatch * rubberBand;
    const cornerAggression = 0.96 + (profile.aggression || 0.7) * 0.04;
    let targetSpeed = lineSpeed * paceScale * cornerAggression;
    if (closestOverlapDist < 12.0) {
      // Smoothly lift while steering around a close/stationary car directly ahead until laterally clear.
      // Cars are 4.5 m long (centre to centre), so close in only down to ~1 m behind the bumper ahead.
      const safeApproachSpeed = closestOverlapSpeed + Math.max(-3.0, (closestOverlapDist - 5.5) * 1.35);
      targetSpeed = Math.min(targetSpeed, safeApproachSpeed);
    }
    aiState.targetSpeedMps = targetSpeed;

    if (vst.speedMps > targetSpeed + 1.2) {
      input.throttle = 0;
      input.brake = clamp((vst.speedMps - targetSpeed) / 11.0, 0.25, 1.0);
      input.nitro = false;
      aiState.isUsingNitro = false;
      aiState.behaviorState = AI_STATES.BRAKING;
    } else {
      input.throttle = closestOverlapDist < 10.5 ? clamp((targetSpeed - vst.speedMps) * 0.35 + 0.32, 0.15, 1.0) : 1.0;
      input.brake = 0;
      // Use nitro competitively on straightaways with hysteresis latch (eliminates rapid ON/OFF flickering)
      const isStraight = Math.abs(curSample.curvature) < 0.0045 && Math.abs(yawErr) < 0.14;
      const competitiveBoost =
        rubberBand > 1.0 || aiState.behaviorState === AI_STATES.OVERTAKING || Math.abs(gapMeters) < 52;
      if (!aiState.isUsingNitro) {
        if (closestOverlapDist >= 12.0 && isStraight && competitiveBoost && vst.nitroAmount >= 55) {
          aiState.isUsingNitro = true;
        }
      } else if (closestOverlapDist < 10.0 || !isStraight || vst.nitroAmount <= 18) {
        aiState.isUsingNitro = false;
      }
      input.nitro = aiState.isUsingNitro;
      if (!avoidShift) {
        aiState.behaviorState =
          aiState.tacticalCue === 'defend'
            ? AI_STATES.DEFENDING
            : draftingAhead || aiState.tacticalCue === 'draft'
              ? AI_STATES.DRAFTING
              : AI_STATES.RACING;
      }
    }
    // Aggressive street/rally AI kicks a controlled apex drift flick into tight hairpins
    input.handbrake =
      (profile.aggression || 0.7) >= 0.72 &&
      Math.abs(curSample.curvature) > 0.017 &&
      Math.abs(yawErr) > 0.22 &&
      vst.speedMps > 24 &&
      closestOverlapDist > 10.0;

    vehicleController.updateFixed(dt, input, { speedScale: paceScale, draftingBoost: draftingAhead });
  }

  return {
    id: profile.id,
    name: profile.name,
    profile,
    carWrapper,
    vehicleController,
    aiState,
    init: reset,
    reset,
    updateFixed,
    fixedUpdate: updateFixed
  };
}
