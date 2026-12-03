import { clamp, lerp, wrapAngleRad, expDampFactor, vec3Create } from '../core/MathUtils.js';
import { VEHICLE_TUNING_CONFIG } from '../config/GameConfig.js';
import { createGearbox } from './Gearbox.js';

/**
 * Upgraded 3D-Elevation Arcade Vehicle Physics Controller.
 * Supports:
 * - Per-car physics presets from CarCatalog (198–248 km/h + nitro up to 284 km/h)
 * - 3D track elevation, road pitch & banking alignment
 * - Responsive drift slip that builds Nitro + slipstream drafting behind rivals
 * - Physical barrier collision with angle-proportional energy loss, slide & impact callbacks
 * - Integrated 6-speed automatic Gearbox (RPM, gear shifts, redline)
 * - Zero per-frame heap allocations
 */
export const DEFAULT_VEHICLE_CONFIG = Object.freeze({
  carHalfWidthMeters: 1.05,
  carHalfLengthMeters: 2.25,
  maxForwardSpeedMps: 59.0,
  maxNitroSpeedMps: 71.0,
  maxReverseSpeedMps: 15.0,
  forwardAccelMps2: 24.5,
  nitroAccelMps2: 36.0,
  serviceBrakeDecelMps2: 40.0,
  reverseAccelMps2: 14.0,
  coastingDragMps2: 4.5,
  aeroDragFactor: 0.0014,
  handbrakeDragMps2: 7.5,
  lowSpeedMaxSteerRad: 0.48,
  highSpeedMaxSteerRad: 0.19,
  steerResponseRate: 14.0,
  baseYawRateFactor: 2.2,
  handbrakeYawBoost: 1.42,
  normalLateralGripRate: 13.5,
  handbrakeLateralGripRate: 3.1,
  boundarySlideRetentionMin: 0.72,
  boundaryInwardNudgeMps: 1.4,
  boundaryYawAlignRate: 6.5,
  offroadRetention: 0.82,
  nitroDrainPerSecond: 26.0,
  nitroPassiveRegenPerSecond: 6.5,
  nitroDriftBonusRegenPerSecond: 14.0
});

const _fwd = vec3Create();
const _right = vec3Create();
const _projOut = {};

/**
 * Helper converting a 60 Hz linear step rate `k` (`min(1, k * dt)`) into the
 * equivalent continuous exponential rate `-60 * ln(1 - k/60)` so `expDampFactor`
 * preserves exact 60 Hz handling while remaining invariant at 50 Hz / 120 Hz.
 */
function rate60ToExp(linearRate) {
  const frac = Math.min(0.95, Math.max(0, linearRate / 60));
  return -60 * Math.log(1 - frac);
}

export function createArcadeVehicleController({
  carWrapper,
  sampledTrack = null,
  config = {},
  onBarrierImpact = null
}) {
  let cfg = { ...DEFAULT_VEHICLE_CONFIG, ...config };
  let activeTrack = sampledTrack;
  const gearbox = createGearbox({ maxForwardSpeedMps: cfg.maxForwardSpeedMps });

  const state = {
    velocityX: 0,
    velocityZ: 0,
    forwardSpeedMps: 0,
    lateralSpeedMps: 0,
    speedMps: 0,
    speedKmh: 0,
    headingYawRad: 0,
    roadPitchRad: 0,
    roadRollRad: 0,
    yawRateRadPerSec: 0,
    gear: '1',
    gearNumber: 1,
    rpm: 1150,
    rpmNorm: 0,
    throttle: 0,
    justShifted: 0,
    reverseHoldTimer: 0,

    steerAngleRad: 0,
    bodyRollRad: 0,
    bodyPitchRad: 0,
    brakeLightIntensity: 0,
    nitroAmount: 100,
    isBoosting: false,
    isManualNitro: false,
    isDrifting: false,
    wasHandbraking: false,
    isDrafting: false,
    isOnCurb: false,
    isOffRoad: false,
    surfaceType: 'asphalt',
    isTouchingBoundary: false,
    isWrongWay: false,
    upcomingTurnDir: 0,
    upcomingTurnSeverity: 0,
    slipRatio: 0,
    launchBoostTimer: 0,
    launchBoostStrength: 0,
    draftCharge: 0,
    slingshotReady: false,
    slingshotTimer: 0,
    justTriggeredSlingshot: false,
    justLandedCrest: 0,
    wrongWayTimer: 0,
    driftDurationSec: 0,
    driftChargeTier: 0,
    justChargedDriftTier: 0,
    pendingDriftBoostTier: 0,
    pendingDriftBoostTimer: 0,
    driftGripRecoveryTimer: 0,
    driftExitBoostTimer: 0,
    driftExitBoostTier: 0,
    justTriggeredDriftPop: 0,
    dynamicSpeedCapMps: cfg.maxForwardSpeedMps,

    // Track projection state
    sampleIndex: 0,
    lateralOffsetMeters: 0,
    routeDistanceMeters: 0,
    normalizedProgress: 0,
    roadSurfaceY: 0,
    suspensionOffsetY: 0,
    suspensionVelY: 0,
    prevRoadPitchRad: 0,
    zone: 'countryside',
    barrierImpactCooldown: 0,
    countdownClockSec: 0
  };

  function setConfig(newConfig = {}) {
    cfg = { ...DEFAULT_VEHICLE_CONFIG, ...newConfig };
    gearbox.setMaxForwardSpeed(cfg.maxForwardSpeedMps);
  }

  function setTrack(track) {
    activeTrack = track;
    state.sampleIndex = 0;
  }

  function placeAtTrackDistance(distanceMeters, lateralOffsetMeters = 0) {
    if (!activeTrack) return;
    const s = activeTrack.getSampleAtDistance(distanceMeters);
    const x = s.position.x + s.flatRight.x * lateralOffsetMeters;
    const z = s.position.z + s.flatRight.z * lateralOffsetMeters;
    const y = s.position.y + Math.sin(s.bankRad) * lateralOffsetMeters + 0.04;
    const yaw = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);

    state.velocityX = 0;
    state.velocityZ = 0;
    state.forwardSpeedMps = 0;
    state.lateralSpeedMps = 0;
    state.speedMps = 0;
    state.speedKmh = 0;
    state.headingYawRad = yaw;
    state.roadPitchRad = s.slopeRad;
    state.roadRollRad = s.bankRad;
    state.yawRateRadPerSec = 0;
    state.steerAngleRad = 0;
    state.bodyRollRad = 0;
    state.bodyPitchRad = 0;
    state.brakeLightIntensity = 0;
    state.throttle = 0;
    state.isBoosting = false;
    state.isDrifting = false;
    state.wasHandbraking = false;
    state.isDrafting = false;
    state.isOnCurb = false;
    state.isOffRoad = false;
    state.surfaceType = 'asphalt';
    state.isTouchingBoundary = false;
    state.isWrongWay = false;
    state.upcomingTurnDir = 0;
    state.upcomingTurnSeverity = 0;
    state.slipRatio = 0;
    state.launchBoostTimer = 0;
    state.launchBoostStrength = 0;
    state.draftCharge = 0;
    state.slingshotReady = false;
    state.slingshotTimer = 0;
    state.justTriggeredSlingshot = false;
    state.justLandedCrest = 0;
    state.wrongWayTimer = 0;
    state.driftDurationSec = 0;
    state.driftChargeTier = 0;
    state.justChargedDriftTier = 0;
    state.pendingDriftBoostTier = 0;
    state.pendingDriftBoostTimer = 0;
    state.driftGripRecoveryTimer = 0;
    state.driftExitBoostTimer = 0;
    state.driftExitBoostTier = 0;
    state.justTriggeredDriftPop = 0;
    state.dynamicSpeedCapMps = cfg.maxForwardSpeedMps;
    state.sampleIndex = s.index;
    state.lateralOffsetMeters = lateralOffsetMeters;
    state.routeDistanceMeters = s.distanceMeters;
    state.normalizedProgress = s.u;
    state.roadSurfaceY = y;
    state.suspensionOffsetY = 0;
    state.suspensionVelY = 0;
    state.prevRoadPitchRad = s.slopeRad;
    state.zone = s.zone;
    state.countdownClockSec = 0;
    gearbox.reset();

    carWrapper.setPose(x, y, z, yaw, s.slopeRad, s.bankRad);
  }

  function enforceTrackBoundary() {
    if (!activeTrack) return;
    const pos = carWrapper.carPhysicsRoot.position;
    const proj = activeTrack.projectWorldPositionInto
      ? activeTrack.projectWorldPositionInto(pos.x, pos.z, state.sampleIndex, _projOut)
      : activeTrack.projectWorldPosition(pos.x, pos.z, state.sampleIndex);
    state.sampleIndex = proj.sampleIndex;
    state.routeDistanceMeters = proj.routeDistanceMeters;
    state.normalizedProgress = proj.normalizedU;
    state.lateralOffsetMeters = proj.lateralOffsetMeters;
    state.zone = proj.zone;
    state.roadSurfaceY = proj.roadSurfaceY + 0.04;

    const maxLat = proj.widthMeters * 0.5 + proj.boundaryOffsetMeters - cfg.carHalfWidthMeters;
    if (Math.abs(proj.lateralOffsetMeters) > maxLat) {
      const side = Math.sign(proj.lateralOffsetMeters);
      const clampedLat = side * maxLat;
      const nr = proj.sample.flatRight;
      pos.x = proj.closestPointX + nr.x * clampedLat;
      pos.z = proj.closestPointZ + nr.z * clampedLat;
      state.lateralOffsetMeters = clampedLat;
      state.isTouchingBoundary = true;
    }

    pos.y = state.roadSurfaceY + state.suspensionOffsetY;
    carWrapper.setPose(
      pos.x,
      pos.y,
      pos.z,
      state.headingYawRad,
      state.roadPitchRad,
      state.roadRollRad
    );
  }

  /**
   * Yaw rate this car reaches at full steering lock at a given speed (same model as updateFixed,
   * without the lift-off turn-in bonus). AI drivers divide the yaw rate they need by this to get
   * a steering input that matches the car.
   */
  function getMaxYawRateRadPerSec(speedMps) {
    const v = Math.abs(speedMps);
    const speedRatio = clamp(v / cfg.maxForwardSpeedMps, 0, 1);
    const maxSteer = lerp(cfg.lowSpeedMaxSteerRad, cfg.highSpeedMaxSteerRad, Math.pow(speedRatio, 0.75));
    return maxSteer * cfg.baseYawRateFactor * clamp(v / 7.5, 0, 1);
  }

  function resetNitro(amount = 100) {
    state.nitroAmount = clamp(amount, 0, 100);
  }

  function addNitro(deltaAmount = 0) {
    state.nitroAmount = clamp(state.nitroAmount + deltaAmount, 0, 100);
  }

  /**
   * Stationary engine revving during the 3-2-1 countdown:
   * - Builds RPM needle based on throttle input so the player can time a Perfect Launch
   * - Rocks the chassis with engine torque twist and lights brake lamps
   */
  function updateCountdownRev(dt, input = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const throttle = clamp(input.throttle || 0, 0, 1);
    const steerInput = clamp(input.steer || 0, -1, 1);
    state.throttle = throttle;
    state.countdownClockSec += dt;

    // Deterministic rev climb: holding 100% throttle climbs cleanly past 0.88 into redline
    // so hitting the green [0.54..0.88] launch window rewards real throttle timing.
    const jitter = throttle > 0.15 ? Math.sin(state.countdownClockSec * 22) * 0.008 : 0;
    const targetRpmNorm = throttle > 0.05 ? clamp(throttle * 0.96 + jitter, 0.02, 0.98) : 0.02;
    const rate = throttle > 0.05 ? 2.45 : 2.3;
    state.rpmNorm = clamp(state.rpmNorm + (targetRpmNorm - state.rpmNorm) * expDampFactor(rate60ToExp(rate), dt), 0, 1);
    state.rpm = 1150 + state.rpmNorm * 7050;
    state.gear = '1';
    state.gearNumber = 1;
    state.justShifted = 0;

    const targetSteer = -steerInput * cfg.lowSpeedMaxSteerRad;
    state.steerAngleRad += (targetSteer - state.steerAngleRad) * expDampFactor(rate60ToExp(cfg.steerResponseRate), dt);

    // Subtle chassis torque rock when revving on the grid
    const revRock = state.rpmNorm * Math.sin(state.countdownClockSec * 38) * 0.014;
    state.bodyRollRad += (revRock - state.bodyRollRad) * expDampFactor(rate60ToExp(14), dt);
    state.bodyPitchRad += (state.rpmNorm * 0.018 - state.bodyPitchRad) * expDampFactor(rate60ToExp(10), dt);
    state.brakeLightIntensity = 1.0;

    carWrapper.applyVisualFeedback({
      steerAngleRad: state.steerAngleRad,
      forwardSpeedMps: 0,
      dt,
      bodyRollRad: state.bodyRollRad,
      bodyPitchRad: state.bodyPitchRad,
      brakeIntensity: 1.0,
      nitroIntensity: state.rpmNorm > 0.72 ? 0.35 : 0
    });
  }

  function triggerLaunchBoost(strength = 1.0) {
    state.launchBoostTimer = VEHICLE_TUNING_CONFIG.launchBoostDurationSec;
    state.launchBoostStrength = clamp(strength, 0.2, 1.2);
  }

  function triggerSlingshotBurst() {
    if (state.slingshotTimer > 0.3) return false;
    state.slingshotTimer = VEHICLE_TUNING_CONFIG.slingshotDurationSec;
    state.slingshotReady = false;
    state.draftCharge = 0;
    state.justTriggeredSlingshot = true;
    addNitro(5);
    return true;
  }

  function updateFixed(
    dt,
    input = {},
    { speedScale = 1.0, draftingBoost = false, steeringSensitivity = 1.0, steerSensitivity = null } = {}
  ) {
    if (!Number.isFinite(dt) || dt <= 0) return;

    const posCheck = carWrapper.carPhysicsRoot.position;
    if (
      !Number.isFinite(state.velocityX) ||
      !Number.isFinite(state.velocityZ) ||
      !Number.isFinite(state.headingYawRad) ||
      !Number.isFinite(posCheck.x) ||
      !Number.isFinite(posCheck.z)
    ) {
      if (activeTrack) {
        const safeDist = Number.isFinite(state.routeDistanceMeters) ? state.routeDistanceMeters : 0;
        placeAtTrackDistance(safeDist, 0);
      } else {
        state.velocityX = 0;
        state.velocityZ = 0;
        state.headingYawRad = 0;
      }
    }

    const throttle = clamp(input.throttle || 0, 0, 1);
    const brake = clamp(input.brake || 0, 0, 1);
    state.throttle = throttle;
    const steerSens = clamp(steerSensitivity ?? steeringSensitivity ?? 1.0, 0.7, 1.4);
    const steerInput = clamp((input.steer || 0) * steerSens, -1, 1);
    const handbrake = Boolean(input.handbrake);
    const wantNitro = Boolean(input.nitro);

    state.barrierImpactCooldown = Math.max(0, state.barrierImpactCooldown - dt);
    state.launchBoostTimer = Math.max(0, state.launchBoostTimer - dt);
    state.driftExitBoostTimer = Math.max(0, state.driftExitBoostTimer - dt);
    state.pendingDriftBoostTimer = Math.max(0, state.pendingDriftBoostTimer - dt);
    if (state.pendingDriftBoostTimer <= 0) state.pendingDriftBoostTier = 0;
    state.driftGripRecoveryTimer = Math.max(0, state.driftGripRecoveryTimer - dt);
    state.slingshotTimer = Math.max(0, state.slingshotTimer - dt);
    state.justChargedDriftTier = 0;
    state.justTriggeredDriftPop = 0;
    state.justTriggeredSlingshot = false;
    state.justLandedCrest = 0;
    state.isDrafting = Boolean(draftingBoost);

    // 1. Heading basis (-Z forward in Three.js)
    const sinY = Math.sin(state.headingYawRad);
    const cosY = Math.cos(state.headingYawRad);
    _fwd.x = -sinY;
    _fwd.z = -cosY;
    _right.x = cosY;
    _right.z = -sinY;

    let vFwd = state.velocityX * _fwd.x + state.velocityZ * _fwd.z;
    let vLat = state.velocityX * _right.x + state.velocityZ * _right.z;

    // Slipstream Slingshot charging & pull-out burst
    if (state.isDrafting && vFwd > 24.0) {
      state.draftCharge = Math.min(1.0, state.draftCharge + dt * VEHICLE_TUNING_CONFIG.draftChargeRatePerSec);
      if (state.draftCharge >= 0.99) {
        state.slingshotReady = true;
      }
    } else {
      if (state.slingshotReady && throttle > 0.45 && vFwd > 26.0) {
        triggerSlingshotBurst();
      } else {
        state.draftCharge = Math.max(0, state.draftCharge - dt * VEHICLE_TUNING_CONFIG.draftDecayRatePerSec);
        if (state.draftCharge < 0.25) state.slingshotReady = false;
      }
    }

    // 2. Nitro boost, launch boost, slingshot, apex curb bonus & regeneration
    const canNitro = wantNitro && throttle > 0.1 && state.nitroAmount > 1.5 && vFwd > 2.0;
    const hasLaunchOrDriftPop = state.launchBoostTimer > 0 || state.driftExitBoostTimer > 0 || state.slingshotTimer > 0;
    state.isManualNitro = canNitro;
    state.isBoosting = canNitro || hasLaunchOrDriftPop;
    if (canNitro) {
      state.nitroAmount = Math.max(0, state.nitroAmount - cfg.nitroDrainPerSecond * dt);
    } else {
      const driftRegen = state.isDrifting ? cfg.nitroDriftBonusRegenPerSecond : 0;
      const draftRegen = state.isDrafting ? 7.5 : 0;
      const apexCurbRegen = state.isOnCurb && !state.isTouchingBoundary && vFwd > 22 ? 5.5 : 0;
      state.nitroAmount = Math.min(
        100,
        state.nitroAmount + (cfg.nitroPassiveRegenPerSecond + driftRegen + draftRegen + apexCurbRegen) * dt
      );
    }

    // 3. Longitudinal forces (smooth overspeed coasting + gentle off-road rolling resistance)
    const draftMult = state.slingshotTimer > 0 ? 1.11 : state.isDrafting ? 1.07 : 1.0;
    const offroadRet = state.isOffRoad ? (cfg.offroadRetention ?? 0.82) : 1.0;
    const targetTopSpeed = (state.isBoosting ? cfg.maxNitroSpeedMps : cfg.maxForwardSpeedMps) * speedScale * draftMult * offroadRet;
    if (targetTopSpeed >= state.dynamicSpeedCapMps) {
      state.dynamicSpeedCapMps = targetTopSpeed;
    } else {
      state.dynamicSpeedCapMps = Math.max(targetTopSpeed, state.dynamicSpeedCapMps - (state.isOffRoad ? 12.0 : 11.0) * dt);
    }
    const topSpeed = state.dynamicSpeedCapMps;
    const baseAccelRate = (canNitro ? cfg.nitroAccelMps2 : cfg.forwardAccelMps2) * speedScale;
    const bonusAccelMult =
      state.launchBoostTimer > 0
        ? 1.0 + 0.34 * state.launchBoostStrength
        : state.slingshotTimer > 0
          ? 1.26
          : state.driftExitBoostTimer > 0
            ? state.driftExitBoostTier >= 2
              ? 1.24
              : 1.15
            : 1.0;
    const accelRate = baseAccelRate * bonusAccelMult;

    let longAccel = 0;
    let brakingActive = false;

    // Gentle hill gravity influence so climbs & descents feel physical
    const slopeGravity = -Math.sin(state.roadPitchRad) * 6.5;

    if (throttle > 0.01) {
      state.reverseHoldTimer = 0;
      if (vFwd < -0.5) {
        // Snappy braking out of reverse before accelerating forward
        longAccel += throttle * cfg.serviceBrakeDecelMps2;
      } else if (vFwd < targetTopSpeed) {
        const speedNorm = clamp(Math.max(0, vFwd) / Math.max(1, targetTopSpeed), 0, 1.1);
        const torqueCurve = Math.max(0.28, 1.12 - speedNorm * 0.72);
        longAccel += throttle * accelRate * torqueCurve + slopeGravity;
      } else {
        longAccel += slopeGravity * 0.5;
      }
    }

    if (brake > 0.01) {
      if (vFwd > 0.65) {
        longAccel -= brake * cfg.serviceBrakeDecelMps2;
        brakingActive = true;
      } else {
        state.reverseHoldTimer += dt;
        if (state.reverseHoldTimer > 0.14 || vFwd <= 0.1) {
          longAccel -= brake * cfg.reverseAccelMps2;
        } else {
          vFwd = 0;
        }
        brakingActive = true;
      }
    } else {
      state.reverseHoldTimer = 0;
    }

    if (handbrake && Math.abs(vFwd) > 1.5) {
      const driftDrag = throttle > 0.5 && state.isDrifting ? cfg.handbrakeDragMps2 * 0.48 : cfg.handbrakeDragMps2;
      longAccel -= Math.sign(vFwd) * driftDrag;
      brakingActive = true;
    }

    // Natural coasting + aerodynamic drag + off-road surface resistance
    if (throttle < 0.01 && brake < 0.01) {
      const coastSign = Math.sign(vFwd);
      const coastDecel = Math.min(Math.abs(vFwd) / dt, cfg.coastingDragMps2);
      longAccel -= coastSign * coastDecel + slopeGravity * 0.4;
    }
    if (state.isOffRoad && !state.isBoosting && Math.abs(vFwd) > 8.0) {
      const offroadDrag = (1.0 - (cfg.offroadRetention ?? 0.82)) * 20.0;
      longAccel -= Math.sign(vFwd) * offroadDrag;
    }
    longAccel -= Math.sign(vFwd) * vFwd * vFwd * cfg.aeroDragFactor;

    vFwd += longAccel * dt;
    vFwd = clamp(vFwd, -cfg.maxReverseSpeedMps, topSpeed);

    // 4. Speed-sensitive steering, lift-off / trail-brake turn-in bite & arcade drift dynamics
    const speedRatio = clamp(Math.abs(vFwd) / cfg.maxForwardSpeedMps, 0, 1);
    const baseMaxSteer = lerp(
      cfg.lowSpeedMaxSteerRad,
      cfg.highSpeedMaxSteerRad,
      Math.pow(speedRatio, 0.75)
    );
    const trailTurnInBonus =
      vFwd > 14.0 && !handbrake
        ? 1.0 + (1.0 - throttle) * 0.08 + Math.min(0.08, brake * 0.12)
        : 1.0;
    const maxSteer = baseMaxSteer * trailTurnInBonus;
    const targetSteer = -steerInput * maxSteer; // +steerInput = right turn -> negative yaw
    state.steerAngleRad += (targetSteer - state.steerAngleRad) * expDampFactor(rate60ToExp(cfg.steerResponseRate), dt);

    const speedTurnFactor = clamp(Math.abs(vFwd) / 7.5, 0, 1);
    const reverseSign = vFwd < -0.2 ? -1 : 1;
    const yawBoost = handbrake ? cfg.handbrakeYawBoost : 1.0;

    // Slight natural oversteer when turning hard at high speed + gentle counter-steer stability
    const driftStabilizer = state.isDrifting && Math.abs(steerInput) < 0.2 ? -vLat * 0.045 : 0;
    const desiredYawRate = state.steerAngleRad * cfg.baseYawRateFactor * yawBoost * speedTurnFactor * reverseSign + driftStabilizer;
    state.yawRateRadPerSec += (desiredYawRate - state.yawRateRadPerSec) * expDampFactor(rate60ToExp(14.0), dt);
    state.headingYawRad += state.yawRateRadPerSec * dt;

    // Recompute basis after yaw step
    const sinY2 = Math.sin(state.headingYawRad);
    const cosY2 = Math.cos(state.headingYawRad);
    _fwd.x = -sinY2;
    _fwd.z = -cosY2;
    _right.x = cosY2;
    _right.z = -sinY2;

    // Carry world velocity into rotated car frame (creates natural drift slip)
    const prevWorldVx = state.velocityX;
    const prevWorldVz = state.velocityZ;
    const carriedLat = prevWorldVx * _right.x + prevWorldVz * _right.z;

    const recoverySec = VEHICLE_TUNING_CONFIG.driftGripRecoverySec;
    const recoveryFrac = state.driftGripRecoveryTimer > 0 ? 1.0 - state.driftGripRecoveryTimer / recoverySec : 1.0;
    const baseLateralGrip = handbrake
      ? cfg.handbrakeLateralGripRate
      : lerp(cfg.handbrakeLateralGripRate, cfg.normalLateralGripRate, recoveryFrac);
    const surfaceGripMult = state.isOffRoad
      ? 0.68 + 0.24 * (cfg.offroadRetention ?? 0.82)
      : state.surfaceType === 'cobble'
        ? 0.94
        : 1.0;
    const bankGripMult = 1.0 + Math.abs(state.roadRollRad || 0) * VEHICLE_TUNING_CONFIG.bankGripBonusFactor;
    const lateralGrip = baseLateralGrip * surfaceGripMult * bankGripMult;
    const bankGravityLat =
      Math.abs(vFwd) > 5.0 ? -Math.sin(state.roadRollRad || 0) * 9.81 * dt : 0;
    vLat = carriedLat * Math.exp(-lateralGrip * dt) + bankGravityLat;

    const wasDrifting = state.isDrifting;
    state.isDrifting =
      (handbrake && Math.abs(vFwd) > 10 && Math.abs(steerInput) > 0.15) ||
      (Math.abs(vLat) > 4.2 && Math.abs(vFwd) > 14);
    state.slipRatio = clamp(Math.abs(vLat) / Math.max(8, Math.abs(vFwd)), 0, 1);

    const releasedHandbrake = state.wasHandbraking && !handbrake;
    if (releasedHandbrake && wasDrifting) {
      state.driftGripRecoveryTimer = recoverySec;
    }
    state.wasHandbraking = handbrake;

    // Trigger Drift Exit Boost when releasing a charged drift (with a 0.36s grace window if throttle resumes right after apex)
    if (state.driftChargeTier > 0 && (releasedHandbrake || (wasDrifting && !state.isDrifting))) {
      state.pendingDriftBoostTier = state.driftChargeTier;
      state.pendingDriftBoostTimer = VEHICLE_TUNING_CONFIG.driftPendingGraceSec;
      state.driftDurationSec = 0;
      state.driftChargeTier = 0;
    }

    if (
      state.pendingDriftBoostTier > 0 &&
      state.pendingDriftBoostTimer > 0 &&
      throttle > 0.40 &&
      vFwd > 14 &&
      !state.isTouchingBoundary
    ) {
      const popTier = state.pendingDriftBoostTier;
      state.driftExitBoostTier = popTier;
      state.driftExitBoostTimer =
        popTier >= 2
          ? VEHICLE_TUNING_CONFIG.driftBoostTier2DurationSec
          : VEHICLE_TUNING_CONFIG.driftBoostTier1DurationSec;
      state.isBoosting = true;
      state.justTriggeredDriftPop = popTier;
      addNitro(
        popTier >= 2
          ? VEHICLE_TUNING_CONFIG.driftBoostTier2NitroGain
          : VEHICLE_TUNING_CONFIG.driftBoostTier1NitroGain
      );
      state.pendingDriftBoostTier = 0;
      state.pendingDriftBoostTimer = 0;
    } else if (state.isDrifting) {
      const prevTier = state.driftChargeTier;
      state.driftDurationSec += dt;
      state.driftChargeTier =
        state.driftDurationSec >= VEHICLE_TUNING_CONFIG.driftTier2DurationSec
          ? 2
          : state.driftDurationSec >= VEHICLE_TUNING_CONFIG.driftTier1DurationSec
            ? 1
            : 0;
      if (state.driftChargeTier > prevTier) {
        state.justChargedDriftTier = state.driftChargeTier;
      }
    } else {
      state.driftDurationSec = 0;
      state.driftChargeTier = 0;
    }

    // Reconstruct world XZ velocity
    state.velocityX = _fwd.x * vFwd + _right.x * vLat;
    state.velocityZ = _fwd.z * vFwd + _right.z * vLat;

    // Integrate horizontal position
    const pos = carWrapper.carPhysicsRoot.position;
    pos.x += state.velocityX * dt;
    pos.z += state.velocityZ * dt;

    // 5. Track projection, 3D elevation/banking, surface type, apex curb rumble, and forgiving physical barrier sliding
    state.isTouchingBoundary = false;
    state.isOnCurb = false;
    state.isOffRoad = false;
    state.surfaceType = 'asphalt';
    state.upcomingTurnDir = 0;
    state.upcomingTurnSeverity = 0;

    if (activeTrack) {
      const proj = activeTrack.projectWorldPositionInto
        ? activeTrack.projectWorldPositionInto(pos.x, pos.z, state.sampleIndex, _projOut)
        : activeTrack.projectWorldPosition(pos.x, pos.z, state.sampleIndex);
      state.sampleIndex = proj.sampleIndex;
      state.routeDistanceMeters = proj.routeDistanceMeters;
      state.normalizedProgress = proj.normalizedU;
      state.lateralOffsetMeters = proj.lateralOffsetMeters;
      state.zone = proj.zone;

      // Check if tires are riding over red-and-white apex racing curbs or off-road grass/sand shoulders
      // Ensure legal FIA apex curbs (up to halfW + 1.05m) reward N2O trickle instead of triggering off-road drag
      const halfW = proj.widthMeters * 0.5;
      const absLat = Math.abs(proj.lateralOffsetMeters);
      if (proj.zone !== 'town' && proj.sample.curbSide !== 0 && absLat > halfW - 1.35 && absLat < halfW + 1.05) {
        state.isOnCurb = true;
      }
      const offRoadLimit = halfW + (state.isOnCurb ? 1.18 : 0.72);
      if (absLat > offRoadLimit) {
        if (proj.zone === 'town') {
          state.surfaceType = 'cobble';
        } else {
          state.surfaceType = 'offroad';
          state.isOffRoad = true;
        }
      }

      // Upcoming sharp corner lookahead (for player HUD motorsport pace-note cue)
      if (state.speedMps > 24) {
        const samplesArr = activeTrack.samples;
        const sCount = samplesArr.length;
        const isLp = activeTrack.isLoop;
        const maxLook = Math.min(54, Math.round(22 + state.speedMps * 0.45));
        let peakCurv = 0;
        let peakAbs = 0;
        for (let k = 10; k <= maxLook; k += 2) {
          if (!isLp && proj.sampleIndex + k >= sCount) break;
          const idxLook = isLp ? (proj.sampleIndex + k) % sCount : proj.sampleIndex + k;
          const c = samplesArr[idxLook].curvature;
          if (Math.abs(c) > peakAbs) {
            peakAbs = Math.abs(c);
            peakCurv = c;
          }
        }
        if (peakAbs > 0.0085 && Math.abs(proj.curvature) < 0.0095) {
          // curvature > 0 => left (-1), curvature < 0 => right (+1)
          state.upcomingTurnDir = peakCurv > 0 ? -1 : 1;
          state.upcomingTurnSeverity = peakAbs > 0.0155 ? 2 : 1;
        }
      }

      // Smoothly match 3D road elevation, pitch & banking + tactile crest suspension spring + curb/off-road rumble
      const targetY = proj.roadSurfaceY + 0.04;
      state.roadSurfaceY = targetY;
      const pitchDelta = proj.slopeRad - state.prevRoadPitchRad;
      state.prevRoadPitchRad = proj.slopeRad;
      // Cresting a hill (pitch drops) gives a light upward heave; bottoming out compresses slightly
      const prevSuspVelY = state.suspensionVelY;
      state.suspensionVelY += -pitchDelta * Math.min(2.8, state.speedMps * 0.045);
      const springForce = -state.suspensionOffsetY * 40.0 - state.suspensionVelY * 8.8;
      state.suspensionVelY += springForce * dt;
      state.suspensionOffsetY = clamp(
        state.suspensionOffsetY + state.suspensionVelY * dt,
        -0.08,
        0.16
      );
      if (prevSuspVelY < -0.26 && state.suspensionOffsetY <= -0.025 && state.speedMps > 25) {
        state.justLandedCrest = Math.min(1, Math.abs(prevSuspVelY) / 0.9);
      }
      const curbVibration = state.isOnCurb && state.speedMps > 8 ? Math.sin(state.routeDistanceMeters * 3.4) * 0.015 : 0;
      const offroadVibration = state.isOffRoad && state.speedMps > 10 ? Math.sin(state.routeDistanceMeters * 4.7) * 0.014 : 0;
      pos.y = targetY + state.suspensionOffsetY + curbVibration + offroadVibration;
      const pitchRollDamp = expDampFactor(rate60ToExp(10), dt);
      state.roadPitchRad += (proj.slopeRad - state.roadPitchRad) * pitchRollDamp;
      state.roadRollRad += (proj.bankRad - state.roadRollRad) * pitchRollDamp;

      // Barrier collision check along Armco guardrail
      const maxLat = proj.widthMeters * 0.5 + proj.boundaryOffsetMeters - cfg.carHalfWidthMeters;
      if (Math.abs(proj.lateralOffsetMeters) > maxLat) {
        state.isTouchingBoundary = true;
        const side = Math.sign(proj.lateralOffsetMeters);
        const clampedLat = side * maxLat;

        // Clamp position flush inside barrier
        const nr = proj.sample.flatRight;
        const nt = proj.sample.flatTangent;
        pos.x = proj.closestPointX + nr.x * clampedLat;
        pos.z = proj.closestPointZ + nr.z * clampedLat;
        state.lateralOffsetMeters = clampedLat;

        // Decompose velocity onto barrier tangent & outward normal
        const vTan = state.velocityX * nt.x + state.velocityZ * nt.z;
        const vOut = (state.velocityX * nr.x + state.velocityZ * nr.z) * side;

        if (vOut > 0) {
          const impactIntensity = clamp(vOut / 18.0, 0, 1);
          // Scale speed retention by impact steepness (shallow scrape = fast slide, hard hit = heavy slowdown)
          const retention = lerp(0.92, cfg.boundarySlideRetentionMin, impactIntensity);
          const keptTan = vTan * retention;
          const inwardKick = -side * (cfg.boundaryInwardNudgeMps + impactIntensity * 2.5);

          state.velocityX = nt.x * keptTan + nr.x * inwardKick;
          state.velocityZ = nt.z * keptTan + nr.z * inwardKick;

          // Gently align heading toward track tangent (stronger deflection on steep hits so car never snags)
          const roadYaw = Math.atan2(-nt.x, -nt.z);
          const diff = wrapAngleRad(roadYaw - state.headingYawRad);
          const deflectRate = cfg.boundaryYawAlignRate * (1.0 + impactIntensity * 2.2);
          state.headingYawRad += diff * expDampFactor(rate60ToExp(deflectRate), dt);

          if (onBarrierImpact && vOut > 2.2 && state.barrierImpactCooldown <= 0) {
            state.barrierImpactCooldown = 0.14;
            onBarrierImpact({
              x: pos.x + nr.x * side * cfg.carHalfWidthMeters,
              y: pos.y + 0.55,
              z: pos.z + nr.z * side * cfg.carHalfWidthMeters,
              intensity: impactIntensity
            });
          }
        }

        // Prevent getting wedged perpendicular to a guardrail when trying to accelerate out
        if (throttle > 0.25 && Math.hypot(state.velocityX, state.velocityZ) < 5.0) {
          const roadYaw = Math.atan2(-nt.x, -nt.z);
          const diff = wrapAngleRad(roadYaw - state.headingYawRad);
          state.headingYawRad += diff * expDampFactor(rate60ToExp(3.2), dt);
        }
      }

      // Wrong-way detection (debounced 0.42s so quick drift recoveries never false-trigger)
      const alignDot = _fwd.x * proj.sample.flatTangent.x + _fwd.z * proj.sample.flatTangent.z;
      if (alignDot < -0.40 && Math.hypot(state.velocityX, state.velocityZ) > 3.5) {
        state.wrongWayTimer += dt;
      } else {
        state.wrongWayTimer = 0;
      }
      state.isWrongWay = state.wrongWayTimer >= VEHICLE_TUNING_CONFIG.wrongWayDebounceSec;
    }

    // 6. Final kinematics & Gearbox update
    // UNITY: Three.js vehicle forward is (-sin(yaw), 0, -cos(yaw)); Unity (+Z forward) uses (sin(yaw), 0, cos(yaw)) with clockwise-positive yaw.
    const sinF = Math.sin(state.headingYawRad);
    const cosF = Math.cos(state.headingYawRad);
    state.forwardSpeedMps = state.velocityX * -sinF + state.velocityZ * -cosF;
    state.lateralSpeedMps = state.velocityX * cosF + state.velocityZ * -sinF;
    state.speedMps = Math.hypot(state.velocityX, state.velocityZ);
    state.speedKmh = state.speedMps * 3.6;

    const gb = gearbox.update({
      forwardSpeedMps: state.forwardSpeedMps,
      speedMps: state.speedMps,
      throttle,
      isBoosting: state.isBoosting,
      dt
    });
    state.gear = gb.gearLabel;
    state.gearNumber = gb.gearNumber;
    state.rpm = gb.rpm;
    state.rpmNorm = gb.rpmNorm;
    state.justShifted = gb.justShifted;

    // 7. Visual body roll/pitch + wheel steer/spin + glowing brake lights + nitro flames
    const targetBodyRoll = clamp(-state.yawRateRadPerSec * 0.085 - state.lateralSpeedMps * 0.008, -0.12, 0.12);
    const targetBodyPitch = clamp(longAccel * 0.0022, -0.065, 0.065);
    const bodyDamp = expDampFactor(rate60ToExp(11), dt);
    state.bodyRollRad += (targetBodyRoll - state.bodyRollRad) * bodyDamp;
    state.bodyPitchRad += (targetBodyPitch - state.bodyPitchRad) * bodyDamp;
    state.brakeLightIntensity = brakingActive ? 1.0 : 0.0;

    carWrapper.setPose(
      pos.x,
      pos.y,
      pos.z,
      state.headingYawRad,
      state.roadPitchRad,
      state.roadRollRad
    );
    carWrapper.applyVisualFeedback({
      steerAngleRad: state.steerAngleRad,
      forwardSpeedMps: state.forwardSpeedMps,
      dt,
      bodyRollRad: state.bodyRollRad,
      bodyPitchRad: state.bodyPitchRad,
      brakeIntensity: state.brakeLightIntensity,
      nitroIntensity: state.isBoosting ? 1.0 : 0.0,
      isReversing: state.gear === 'R',
      justShifted: throttle > 0.5 && state.forwardSpeedMps > 24 ? state.justShifted : 0
    });
  }

  return {
    carWrapper,
    state,
    getConfig: () => cfg,
    setConfig,
    setTrack,
    placeAtTrackDistance,
    reset: (dist = 0, lat = 0) => placeAtTrackDistance(dist, lat),
    enforceTrackBoundary,
    resetNitro,
    addNitro,
    getBaseMaxSpeedMps: () => cfg.maxForwardSpeedMps,
    getMaxYawRateRadPerSec,
    updateCountdownRev,
    triggerLaunchBoost,
    triggerSlingshotBurst,
    updateFixed,
    fixedUpdate: updateFixed
  };
}
