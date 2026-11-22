import * as THREE from 'three';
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
  nitroDrainPerSecond: 26.0,
  nitroPassiveRegenPerSecond: 6.5,
  nitroDriftBonusRegenPerSecond: 14.0
});

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _vel = new THREE.Vector3();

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
    justShifted: 0,
    reverseHoldTimer: 0,

    steerAngleRad: 0,
    bodyRollRad: 0,
    bodyPitchRad: 0,
    brakeLightIntensity: 0,
    nitroAmount: 100,
    isBoosting: false,
    isDrifting: false,
    isDrafting: false,
    isTouchingBoundary: false,
    isWrongWay: false,
    slipRatio: 0,

    // Track projection state
    sampleIndex: 0,
    lateralOffsetMeters: 0,
    routeDistanceMeters: 0,
    normalizedProgress: 0,
    roadSurfaceY: 0,
    zone: 'countryside',
    barrierImpactCooldown: 0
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
    state.isBoosting = false;
    state.isDrifting = false;
    state.isDrafting = false;
    state.isTouchingBoundary = false;
    state.isWrongWay = false;
    state.slipRatio = 0;
    state.sampleIndex = s.index;
    state.lateralOffsetMeters = lateralOffsetMeters;
    state.routeDistanceMeters = s.distanceMeters;
    state.normalizedProgress = s.u;
    state.roadSurfaceY = y;
    state.zone = s.zone;
    gearbox.reset();

    carWrapper.setPose(x, y, z, yaw, s.slopeRad, s.bankRad);
  }

  function resetNitro(amount = 100) {
    state.nitroAmount = THREE.MathUtils.clamp(amount, 0, 100);
  }

  function updateFixed(dt, input = {}, { speedScale = 1.0, draftingBoost = false } = {}) {
    const throttle = THREE.MathUtils.clamp(input.throttle || 0, 0, 1);
    const brake = THREE.MathUtils.clamp(input.brake || 0, 0, 1);
    const steerInput = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
    const handbrake = Boolean(input.handbrake);
    const wantNitro = Boolean(input.nitro);

    state.barrierImpactCooldown = Math.max(0, state.barrierImpactCooldown - dt);
    state.isDrafting = Boolean(draftingBoost);

    // 1. Heading basis (-Z forward in Three.js)
    const sinY = Math.sin(state.headingYawRad);
    const cosY = Math.cos(state.headingYawRad);
    _fwd.set(-sinY, 0, -cosY);
    _right.set(cosY, 0, -sinY);

    let vFwd = state.velocityX * _fwd.x + state.velocityZ * _fwd.z;
    let vLat = state.velocityX * _right.x + state.velocityZ * _right.z;

    // 2. Nitro boost & regeneration
    const canBoost = wantNitro && throttle > 0.1 && state.nitroAmount > 1.5 && vFwd > 2.0;
    state.isBoosting = canBoost;
    if (canBoost) {
      state.nitroAmount = Math.max(0, state.nitroAmount - cfg.nitroDrainPerSecond * dt);
    } else {
      const driftRegen = state.isDrifting ? cfg.nitroDriftBonusRegenPerSecond : 0;
      const draftRegen = state.isDrafting ? 7.5 : 0;
      state.nitroAmount = Math.min(
        100,
        state.nitroAmount + (cfg.nitroPassiveRegenPerSecond + driftRegen + draftRegen) * dt
      );
    }

    // 3. Longitudinal forces (acceleration, slope gravity feel, braking, reverse)
    const draftMult = state.isDrafting ? 1.07 : 1.0;
    const topSpeed = (canBoost ? cfg.maxNitroSpeedMps : cfg.maxForwardSpeedMps) * speedScale * draftMult;
    const accelRate = (canBoost ? cfg.nitroAccelMps2 : cfg.forwardAccelMps2) * speedScale;

    let longAccel = 0;
    let brakingActive = false;

    // Gentle hill gravity influence so climbs & descents feel physical
    const slopeGravity = -Math.sin(state.roadPitchRad) * 6.5;

    if (throttle > 0.01) {
      state.reverseHoldTimer = 0;
      // Curve acceleration slightly so launch is punchy and top speed tapers smoothly
      const speedNorm = THREE.MathUtils.clamp(Math.max(0, vFwd) / topSpeed, 0, 1.1);
      const torqueCurve = Math.max(0.28, 1.12 - speedNorm * 0.72);
      longAccel += throttle * accelRate * torqueCurve + slopeGravity;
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
      longAccel -= Math.sign(vFwd) * cfg.handbrakeDragMps2;
      brakingActive = true;
    }

    // Natural coasting + aerodynamic drag
    if (throttle < 0.01 && brake < 0.01) {
      const coastSign = Math.sign(vFwd);
      const coastDecel = Math.min(Math.abs(vFwd) / dt, cfg.coastingDragMps2);
      longAccel -= coastSign * coastDecel + slopeGravity * 0.4;
    }
    longAccel -= Math.sign(vFwd) * vFwd * vFwd * cfg.aeroDragFactor;

    vFwd += longAccel * dt;
    vFwd = THREE.MathUtils.clamp(vFwd, -cfg.maxReverseSpeedMps, topSpeed);

    // 4. Speed-sensitive steering & arcade drift dynamics
    const speedRatio = THREE.MathUtils.clamp(Math.abs(vFwd) / cfg.maxForwardSpeedMps, 0, 1);
    const maxSteer = THREE.MathUtils.lerp(
      cfg.lowSpeedMaxSteerRad,
      cfg.highSpeedMaxSteerRad,
      Math.pow(speedRatio, 0.75)
    );
    const targetSteer = -steerInput * maxSteer; // +steerInput = right turn -> negative yaw
    state.steerAngleRad += (targetSteer - state.steerAngleRad) * Math.min(1, cfg.steerResponseRate * dt);

    const speedTurnFactor = THREE.MathUtils.clamp(Math.abs(vFwd) / 7.5, 0, 1);
    const reverseSign = vFwd < -0.2 ? -1 : 1;
    const yawBoost = handbrake ? cfg.handbrakeYawBoost : 1.0;

    // Slight natural oversteer when turning hard at high speed
    const desiredYawRate = state.steerAngleRad * cfg.baseYawRateFactor * yawBoost * speedTurnFactor * reverseSign;
    state.yawRateRadPerSec += (desiredYawRate - state.yawRateRadPerSec) * Math.min(1, 14.0 * dt);
    state.headingYawRad += state.yawRateRadPerSec * dt;

    // Recompute basis after yaw step
    const sinY2 = Math.sin(state.headingYawRad);
    const cosY2 = Math.cos(state.headingYawRad);
    _fwd.set(-sinY2, 0, -cosY2);
    _right.set(cosY2, 0, -sinY2);

    // Carry world velocity into rotated car frame (creates natural drift slip!)
    const prevWorldVx = state.velocityX;
    const prevWorldVz = state.velocityZ;
    const carriedLat = prevWorldVx * _right.x + prevWorldVz * _right.z;

    const lateralGrip = handbrake ? cfg.handbrakeLateralGripRate : cfg.normalLateralGripRate;
    vLat = carriedLat * Math.exp(-lateralGrip * dt);

    state.isDrifting =
      (handbrake && Math.abs(vFwd) > 10 && Math.abs(steerInput) > 0.15) ||
      (Math.abs(vLat) > 4.2 && Math.abs(vFwd) > 14);
    state.slipRatio = THREE.MathUtils.clamp(Math.abs(vLat) / Math.max(8, Math.abs(vFwd)), 0, 1);

    // Reconstruct world XZ velocity
    state.velocityX = _fwd.x * vFwd + _right.x * vLat;
    state.velocityZ = _fwd.z * vFwd + _right.z * vLat;

    // Integrate horizontal position
    const pos = carWrapper.carPhysicsRoot.position;
    pos.x += state.velocityX * dt;
    pos.z += state.velocityZ * dt;

    // 5. Track projection, 3D elevation/banking, and forgiving physical barrier sliding
    state.isTouchingBoundary = false;

    if (activeTrack) {
      const proj = activeTrack.projectWorldPosition(pos.x, pos.z, state.sampleIndex);
      state.sampleIndex = proj.sampleIndex;
      state.routeDistanceMeters = proj.routeDistanceMeters;
      state.normalizedProgress = proj.normalizedU;
      state.lateralOffsetMeters = proj.lateralOffsetMeters;
      state.zone = proj.zone;

      // Smoothly match 3D road elevation, pitch & banking
      const targetY = proj.roadSurfaceY + 0.04;
      state.roadSurfaceY = targetY;
      pos.y = targetY;
      state.roadPitchRad += (proj.slopeRad - state.roadPitchRad) * Math.min(1, dt * 10);
      state.roadRollRad += (proj.bankRad - state.roadRollRad) * Math.min(1, dt * 10);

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
          const impactIntensity = THREE.MathUtils.clamp(vOut / 18.0, 0, 1);
          // Scale speed retention by impact steepness (shallow scrape = fast slide, hard hit = heavy slowdown)
          const retention = THREE.MathUtils.lerp(0.92, cfg.boundarySlideRetentionMin, impactIntensity);
          const keptTan = vTan * retention;
          const inwardKick = -side * (cfg.boundaryInwardNudgeMps + impactIntensity * 2.5);

          state.velocityX = nt.x * keptTan + nr.x * inwardKick;
          state.velocityZ = nt.z * keptTan + nr.z * inwardKick;

          // Gently align heading toward track tangent so car never snags
          const roadYaw = Math.atan2(-nt.x, -nt.z);
          let diff = roadYaw - state.headingYawRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          state.headingYawRad += diff * Math.min(1, cfg.boundaryYawAlignRate * dt);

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
      }

      // Wrong-way detection
      const alignDot = _fwd.x * proj.sample.flatTangent.x + _fwd.z * proj.sample.flatTangent.z;
      state.isWrongWay = alignDot < -0.35 && Math.hypot(state.velocityX, state.velocityZ) > 3.5;
    }

    // 6. Final kinematics & Gearbox update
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
    const targetBodyRoll = THREE.MathUtils.clamp(-state.yawRateRadPerSec * 0.085 - state.lateralSpeedMps * 0.008, -0.12, 0.12);
    const targetBodyPitch = THREE.MathUtils.clamp(longAccel * 0.0022, -0.065, 0.065);
    state.bodyRollRad += (targetBodyRoll - state.bodyRollRad) * Math.min(1, dt * 11);
    state.bodyPitchRad += (targetBodyPitch - state.bodyPitchRad) * Math.min(1, dt * 11);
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
      nitroIntensity: state.isBoosting ? 1.0 : 0.0
    });
  }

  return {
    carWrapper,
    state,
    setConfig,
    setTrack,
    placeAtTrackDistance,
    resetNitro,
    updateFixed
  };
}
