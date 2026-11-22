import * as THREE from 'three';

/**
 * Phase 4 Arcade Vehicle Physics & Visual "Juice" Controller
 * (`AGENT_RULES.md` §3.7, §5, §9.2.4, `PROJECT_BRIEF.md` §2.3, `ROAD_DATA_SPEC.md` §4.3).
 *
 * Features:
 * - True 2D horizontal velocity vector (forward + lateral slip decomposition)
 * - Responsive arcade acceleration, service braking, full stop, and reverse gear (`D` / `N` / `R`)
 * - Speed-sensitive steering (agile at low speed, stable at high speed)
 * - Predictable lateral tire grip + handbrake (`Space`) drift slip initiation & auto counter-steer stabilization
 * - Forgiving boundary slide collision: clamps lateral position inside road corridor, projects velocity
 *   onto the boundary tangent with light angle-proportional friction, applies a gentle inward normal nudge,
 *   and softly aligns heading toward the road tangent (never dead-stops or snags)
 * - Dynamic visual feedback on `CarVisualRoot`: chassis roll, braking/throttle pitch, wheel spin,
 *   front-wheel steer yaw, taillight brake glow, and nitro exhaust flare
 * - Safe track reset (`R`) and teleport alignment
 * - Zero per-frame heap allocations (all vector math uses module-scoped scratch vectors)
 */

export const DEFAULT_VEHICLE_CONFIG = Object.freeze({
  carHalfWidthMeters: 0.95,          // Canonical 1.90 m width * 0.5
  carHalfLengthMeters: 2.25,         // Canonical 4.50 m length * 0.5
  maxForwardSpeedMps: 33.5,          // ~120.6 km/h standard top speed
  maxNitroSpeedMps: 42.5,            // ~153.0 km/h nitro boost top speed
  maxReverseSpeedMps: 12.0,          // ~43.2 km/h reverse top speed
  forwardAccelMps2: 17.5,            // Punchy arcade acceleration
  nitroAccelMps2: 26.0,              // Nitro boost acceleration
  serviceBrakeDecelMps2: 29.0,       // Crisp braking deceleration
  reverseAccelMps2: 11.0,            // Reverse gear acceleration
  coastingDragMps2: 3.4,             // Natural throttle-off coasting deceleration
  aeroDragFactor: 0.0028,            // Quadratic air resistance
  handbrakeDragMps2: 6.2,            // Mild longitudinal drag while handbrake drifting
  lowSpeedMaxSteerRad: 0.48,         // ~27.5 deg max steer angle at low speed
  highSpeedMaxSteerRad: 0.20,        // ~11.5 deg max steer angle at top speed
  steerResponseRate: 15.0,           // Steering actuator response speed
  baseYawRateFactor: 2.15,           // Yaw rate responsiveness
  handbrakeYawBoost: 1.36,           // Extra yaw rotation authority during handbrake slip
  normalLateralGripRate: 13.5,       // Strong lateral slip damping under normal grip
  handbrakeLateralGripRate: 3.1,     // Relaxed lateral slip damping during handbrake drift
  boundarySlideRetentionMin: 0.78,   // Minimum tangent speed retention on shallow/moderate wall scrape
  boundaryInwardNudgeMps: 0.75,      // Gentle inward normal velocity nudge on boundary contact
  boundaryYawAlignRate: 5.5,         // Soft heading alignment toward road tangent along wall
  nitroDrainPerSecond: 28.0,         // % nitro consumed per second while boosting
  nitroPassiveRegenPerSecond: 9.5,   // % nitro regenerated per second while not boosting
  nitroDriftBonusRegenPerSecond: 8.0 // Extra % nitro regen while drifting cleanly
});

// Module-scoped scratch vectors for zero-allocation 60 Hz physics steps
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _segVec = new THREE.Vector3();
const _relVec = new THREE.Vector3();
const _projPoint = new THREE.Vector3();
const _interpTangent = new THREE.Vector3();
const _interpRight = new THREE.Vector3();

export function createArcadeVehicleController({
  carWrapper,
  roadData = null,
  config = {}
}) {
  const cfg = { ...DEFAULT_VEHICLE_CONFIG, ...config };
  let activeRoadData = roadData;

  const state = {
    // Kinematics
    velocityX: 0.0,
    velocityZ: 0.0,
    forwardSpeedMps: 0.0,
    lateralSpeedMps: 0.0,
    speedMps: 0.0,
    speedKmh: 0.0,
    headingYawRad: 0.0,
    yawRateRadPerSec: 0.0,
    gear: 'D', // 'D' | 'R' | 'N'
    reverseHoldTimer: 0.0,

    // Controls & Visual Feedback
    steerAngleRad: 0.0,
    rollAngleRad: 0.0,
    pitchAngleRad: 0.0,
    slipAngleRad: 0.0,
    isDrifting: false,
    isBraking: false,
    isBoosting: false,
    nitroAmount: 100.0, // [0..100]

    // Boundary & Route Projection
    roadId: roadData?.roadId || 'test-corridor-01',
    sampleIndex: 0,
    routeDistanceMeters: 0.0,
    normalizedProgress: 0.0,
    lateralOffsetMeters: 0.0,
    allowedHalfWidthMeters: 4.8,
    headingAlignment: 1.0,
    isWrongWay: false,
    wrongWayTimer: 0.0,
    isTouchingBoundary: false,
    lastBoundarySide: 0, // -1 = left, +1 = right, 0 = none
    boundarySlideCount: 0
  };

  /**
   * Computes forward unit vector (-Z rotated by yaw around +Y) and right unit vector (+X rotated by yaw).
   */
  function updateBasisVectors(yawRad) {
    const sinY = Math.sin(yawRad);
    const cosY = Math.cos(yawRad);
    // Local -Z (0, 0, -1) rotated by +yaw around +Y => (-sin(yaw), 0, -cos(yaw))
    _fwd.set(-sinY, 0, -cosY);
    // Local +X (1, 0, 0) rotated by +yaw around +Y => (cos(yaw), 0, -sin(yaw))
    _right.set(cosY, 0, -sinY);
  }

  /**
   * Projects vehicle world position onto the continuous road segment polyline.
   * Uses a local window around `state.sampleIndex` first, falling back to full scan if far away.
   */
  function projectOntoRoad(fullScan = false) {
    if (!activeRoadData || !Array.isArray(activeRoadData.samples) || activeRoadData.samples.length < 2) {
      return null;
    }

    const samples = activeRoadData.samples;
    const numSegments = samples.length - 1;
    const pos = carWrapper.carPhysicsRoot.position;

    let startSeg = 0;
    let endSeg = numSegments - 1;
    if (!fullScan && numSegments > 24) {
      startSeg = Math.max(0, state.sampleIndex - 14);
      endSeg = Math.min(numSegments - 1, state.sampleIndex + 18);
    }

    let bestSegIdx = startSeg;
    let bestT = 0.0;
    let bestDistSq = Infinity;

    for (let i = startSeg; i <= endSeg; i++) {
      const s0 = samples[i];
      const s1 = samples[i + 1];
      _segVec.subVectors(s1.position, s0.position);
      const segLenSq = Math.max(1e-6, _segVec.x * _segVec.x + _segVec.z * _segVec.z);

      _relVec.subVectors(pos, s0.position);
      const t = THREE.MathUtils.clamp(
        (_relVec.x * _segVec.x + _relVec.z * _segVec.z) / segLenSq,
        0.0,
        1.0
      );

      const px = s0.position.x + _segVec.x * t;
      const pz = s0.position.z + _segVec.z * t;
      const dx = pos.x - px;
      const dz = pos.z - pz;
      const distSq = dx * dx + dz * dz;

      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestSegIdx = i;
        bestT = t;
      }
    }

    // If local search drifted too far (> 25 m), run full scan once
    if (!fullScan && bestDistSq > 625) {
      return projectOntoRoad(true);
    }

    const sA = samples[bestSegIdx];
    const sB = samples[bestSegIdx + 1];

    _projPoint.lerpVectors(sA.position, sB.position, bestT);
    _interpTangent.lerpVectors(sA.tangent, sB.tangent, bestT).normalize();
    _interpRight.lerpVectors(sA.right, sB.right, bestT).normalize();

    _relVec.subVectors(pos, _projPoint);
    const signedLateral = _relVec.x * _interpRight.x + _relVec.z * _interpRight.z;
    const routeDist = THREE.MathUtils.lerp(sA.distanceMeters, sB.distanceMeters, bestT);
    const totalLen = Math.max(1, activeRoadData.totalLengthMeters || sB.distanceMeters || 1);

    const widthMeters = THREE.MathUtils.lerp(
      sA.widthMeters || 10.0,
      sB.widthMeters || 10.0,
      bestT
    );
    const boundaryOffsetMeters = THREE.MathUtils.lerp(
      sA.boundaryOffsetMeters ?? 0.75,
      sB.boundaryOffsetMeters ?? 0.75,
      bestT
    );
    const allowedHalfWidth = Math.max(
      1.5,
      widthMeters * 0.5 + boundaryOffsetMeters - cfg.carHalfWidthMeters
    );

    updateBasisVectors(state.headingYawRad);
    const headingAlignment = _fwd.x * _interpTangent.x + _fwd.z * _interpTangent.z;

    state.sampleIndex = bestSegIdx;
    state.roadId = sA.roadId || activeRoadData.roadId || 'road-01';
    state.districtId = sA.districtId || 'countryside';
    state.routeDistanceMeters = routeDist;
    state.normalizedProgress = THREE.MathUtils.clamp(routeDist / totalLen, 0, 1);
    state.lateralOffsetMeters = signedLateral;
    state.allowedHalfWidthMeters = allowedHalfWidth;
    state.headingAlignment = headingAlignment;

    return {
      segIndex: bestSegIdx,
      t: bestT,
      centerPoint: _projPoint,
      tangent: _interpTangent,
      right: _interpRight,
      signedLateral,
      allowedHalfWidth
    };
  }

  /**
   * Forgiving Boundary Slide Collision Response (`ROAD_DATA_SPEC.md` §4.3):
   * Clamps vehicle inside corridor, projects velocity onto boundary tangent with light
   * impact-angle friction, applies a gentle inward normal nudge, and softly aligns heading.
   */
  function resolveBoundaryCollision(proj, fixedDt) {
    if (!proj) {
      state.isTouchingBoundary = false;
      state.lastBoundarySide = 0;
      return;
    }

    const signedLat = proj.signedLateral;
    const limit = proj.allowedHalfWidth;

    if (Math.abs(signedLat) <= limit) {
      state.isTouchingBoundary = false;
      state.lastBoundarySide = 0;
      return;
    }

    const sideSign = Math.sign(signedLat); // -1 = left boundary, +1 = right boundary
    const penetration = Math.abs(signedLat) - limit;

    if (!state.isTouchingBoundary) {
      state.boundarySlideCount++;
    }
    state.isTouchingBoundary = true;
    state.lastBoundarySide = sideSign;

    // 1. Clamp lateral position cleanly inside the boundary corridor
    const clampedLat = sideSign * limit;
    const pos = carWrapper.carPhysicsRoot.position;
    pos.x = proj.centerPoint.x + proj.right.x * clampedLat;
    pos.z = proj.centerPoint.z + proj.right.z * clampedLat;
    pos.y = proj.centerPoint.y;
    state.lateralOffsetMeters = clampedLat;

    // 2. Project velocity vector onto boundary tangent + gentle inward normal nudge
    const vx = state.velocityX;
    const vz = state.velocityZ;
    const currentSpeed = Math.hypot(vx, vz);

    if (currentSpeed > 0.05) {
      const vDotTan = vx * proj.tangent.x + vz * proj.tangent.z;
      const vDotRight = vx * proj.right.x + vz * proj.right.z;

      // Only apply wall slide response if velocity is pushing outward into the barrier
      if (vDotRight * sideSign > -0.05) {
        const sinImpactAngle = THREE.MathUtils.clamp(
          Math.abs(vDotRight) / currentSpeed,
          0.0,
          1.0
        );
        // Light angle-proportional friction (never dead-stops on shallow/moderate impacts)
        const slideRetention = Math.max(
          cfg.boundarySlideRetentionMin,
          1.0 - 0.24 * sinImpactAngle
        );
        const tangentSpeed = vDotTan * slideRetention;

        // Gentle inward normal velocity nudge away from the wall
        const inwardSpeed = -sideSign * Math.min(cfg.boundaryInwardNudgeMps, 0.35 + penetration * 1.5);

        state.velocityX = proj.tangent.x * tangentSpeed + proj.right.x * inwardSpeed;
        state.velocityZ = proj.tangent.z * tangentSpeed + proj.right.z * inwardSpeed;
      }
    }

    // 3. Softly guide vehicle heading yaw toward the boundary tangent so it doesn't stay snagged
    const tangentYaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
    let yawDiff = tangentYaw - state.headingYawRad;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    // If car is facing roughly forward along the road (within 95 deg), gently align nose
    if (Math.abs(yawDiff) < 1.65) {
      const alignAlpha = 1.0 - Math.exp(-cfg.boundaryYawAlignRate * fixedDt);
      state.headingYawRad += yawDiff * alignAlpha;
      carWrapper.carPhysicsRoot.rotation.y = state.headingYawRad;
    }

    // Recompute local forward/lateral speed components after slide projection
    updateBasisVectors(state.headingYawRad);
    state.forwardSpeedMps = state.velocityX * _fwd.x + state.velocityZ * _fwd.z;
    state.lateralSpeedMps = state.velocityX * _right.x + state.velocityZ * _right.z;
    state.speedMps = Math.hypot(state.velocityX, state.velocityZ);
    state.speedKmh = state.speedMps * 3.6;
  }

  /**
   * Repositions the vehicle cleanly to a target sample or checkpoint, zeroes velocity/slip,
   * and aligns heading yaw with the forward tangent.
   */
  function teleportToTarget(targetSpec) {
    if (!targetSpec || !targetSpec.position || !targetSpec.tangent) {
      return;
    }

    const pos = targetSpec.position;
    const tan = targetSpec.tangent;
    carWrapper.carPhysicsRoot.position.set(pos.x, pos.y, pos.z);

    const alignedYaw = Math.atan2(-tan.x, -tan.z);
    state.headingYawRad = alignedYaw;
    state.yawRateRadPerSec = 0.0;
    state.velocityX = 0.0;
    state.velocityZ = 0.0;
    state.forwardSpeedMps = 0.0;
    state.lateralSpeedMps = 0.0;
    state.speedMps = 0.0;
    state.speedKmh = 0.0;
    state.gear = 'D';
    state.reverseHoldTimer = 0.0;
    state.steerAngleRad = 0.0;
    state.rollAngleRad = 0.0;
    state.pitchAngleRad = 0.0;
    state.slipAngleRad = 0.0;
    state.isDrifting = false;
    state.isBraking = false;
    state.isBoosting = false;
    state.isTouchingBoundary = false;
    state.lastBoundarySide = 0;
    state.wrongWayTimer = 0.0;
    state.isWrongWay = false;

    carWrapper.carPhysicsRoot.rotation.set(0, alignedYaw, 0);
    carWrapper.setVisualDynamics({
      steerAngleRad: 0,
      rollAngleRad: 0,
      pitchAngleRad: 0,
      brakeIntensity: 0,
      nitroIntensity: 0
    });

    projectOntoRoad(true);
  }

  /**
   * Safe Track Reset (`R` key):
   * Returns vehicle to the centerline of the current nearest road sample facing forward.
   */
  function resetToCurrentSample() {
    if (!activeRoadData || !Array.isArray(activeRoadData.samples) || activeRoadData.samples.length === 0) {
      return;
    }
    const idx = THREE.MathUtils.clamp(
      state.sampleIndex,
      0,
      activeRoadData.samples.length - 1
    );
    teleportToTarget(activeRoadData.samples[idx]);
  }

  /**
   * Advances vehicle simulation by one fixed timestep (`fixedDt = 1/60 s`).
   */
  function updateFixed(fixedDt, inputState) {
    const throttle = inputState?.throttle ?? 0;
    const brake = inputState?.brake ?? 0;
    const steerAxis = inputState?.steerAxis ?? 0; // +1 left, -1 right
    const handbrake = Boolean(inputState?.handbrake);
    const wantsNitro = Boolean(inputState?.nitro);

    updateBasisVectors(state.headingYawRad);

    // Decompose current world velocity into vehicle local forward (-Z) and right (+X)
    let fwdSpeed = state.velocityX * _fwd.x + state.velocityZ * _fwd.z;
    let latSpeed = state.velocityX * _right.x + state.velocityZ * _right.z;
    const prevFwdSpeed = fwdSpeed;

    // 1. Nitro Resource Rules
    const canBoost =
      wantsNitro &&
      throttle > 0 &&
      fwdSpeed > 3.0 &&
      (state.isBoosting ? state.nitroAmount > 0.5 : state.nitroAmount >= 10.0);

    state.isBoosting = canBoost;
    if (canBoost) {
      state.nitroAmount = Math.max(0.0, state.nitroAmount - cfg.nitroDrainPerSecond * fixedDt);
    } else {
      const driftBonus = state.isDrifting ? cfg.nitroDriftBonusRegenPerSecond : 0.0;
      state.nitroAmount = Math.min(
        100.0,
        state.nitroAmount + (cfg.nitroPassiveRegenPerSecond + driftBonus) * fixedDt
      );
    }

    // 2. Longitudinal Forces (Throttle, Service Brake, Stop Hold, and Reverse Gear)
    state.isBraking = false;

    if (throttle > 0) {
      state.reverseHoldTimer = 0.0;
      if (fwdSpeed < -0.4) {
        // Braking while rolling backward
        state.isBraking = true;
        fwdSpeed = Math.min(0.0, fwdSpeed + cfg.serviceBrakeDecelMps2 * fixedDt);
      } else {
        state.gear = 'D';
        const topSpeed = canBoost ? cfg.maxNitroSpeedMps : cfg.maxForwardSpeedMps;
        const accel = canBoost ? cfg.nitroAccelMps2 : cfg.forwardAccelMps2;
        // Arcade torque curve: strong launch, tapers near top speed
        const speedNorm = THREE.MathUtils.clamp(fwdSpeed / topSpeed, 0.0, 1.0);
        const effectiveAccel = accel * (1.0 - 0.35 * speedNorm * speedNorm);
        fwdSpeed = Math.min(topSpeed, fwdSpeed + effectiveAccel * fixedDt);
      }
    } else if (brake > 0) {
      if (fwdSpeed > 0.35) {
        // Service braking while moving forward
        state.isBraking = true;
        state.gear = 'D';
        fwdSpeed = Math.max(0.0, fwdSpeed - cfg.serviceBrakeDecelMps2 * fixedDt);
      } else {
        // Brief transition pause at 0 m/s, then engage Reverse Gear ('R')
        state.reverseHoldTimer += fixedDt;
        if (state.reverseHoldTimer >= 0.08 || fwdSpeed < -0.1) {
          state.gear = 'R';
          fwdSpeed = Math.max(
            -cfg.maxReverseSpeedMps,
            fwdSpeed - cfg.reverseAccelMps2 * fixedDt
          );
        } else {
          fwdSpeed = 0.0;
          state.isBraking = true;
        }
      }
    } else {
      state.reverseHoldTimer = 0.0;
      // Coasting rolling resistance + quadratic aero drag
      const aeroDecel = cfg.aeroDragFactor * fwdSpeed * fwdSpeed;
      const totalDrag = (cfg.coastingDragMps2 + aeroDecel) * fixedDt;
      if (Math.abs(fwdSpeed) <= totalDrag + 0.06) {
        fwdSpeed = 0.0;
      } else {
        fwdSpeed -= Math.sign(fwdSpeed) * totalDrag;
      }
    }

    // Apply mild longitudinal handbrake drag if handbrake is held at speed
    if (handbrake && Math.abs(fwdSpeed) > 0.2) {
      const hbDecel = cfg.handbrakeDragMps2 * fixedDt;
      if (Math.abs(fwdSpeed) <= hbDecel) {
        fwdSpeed = 0.0;
      } else {
        fwdSpeed -= Math.sign(fwdSpeed) * hbDecel;
        state.isBraking = true;
      }
    }

    // 3. Speed-Sensitive Steering & Handbrake Drift Initiation
    const absFwdSpeed = Math.abs(fwdSpeed);
    const speedRatio = THREE.MathUtils.clamp(absFwdSpeed / cfg.maxForwardSpeedMps, 0.0, 1.0);
    const maxSteerRad = THREE.MathUtils.lerp(
      cfg.lowSpeedMaxSteerRad,
      cfg.highSpeedMaxSteerRad,
      speedRatio
    );
    const targetSteerRad = steerAxis * maxSteerRad;
    state.steerAngleRad = THREE.MathUtils.lerp(
      state.steerAngleRad,
      targetSteerRad,
      1.0 - Math.exp(-cfg.steerResponseRate * fixedDt)
    );

    // Turning authority scales smoothly from standstill so car cannot pivot while parked
    const rollingAuthority = THREE.MathUtils.clamp(absFwdSpeed / 3.8, 0.0, 1.0);
    const travelSign = fwdSpeed >= -0.05 ? 1.0 : -1.0;
    const isHandbrakeDrift = handbrake && fwdSpeed > 4.5 && Math.abs(state.steerAngleRad) > 0.04;
    const yawBoost = isHandbrakeDrift ? cfg.handbrakeYawBoost : 1.0;

    state.yawRateRadPerSec =
      state.steerAngleRad * rollingAuthority * cfg.baseYawRateFactor * yawBoost * travelSign;

    state.headingYawRad += state.yawRateRadPerSec * fixedDt;

    // Update basis vectors to new heading yaw!
    // Because world velocity was pointing along the old heading, rotating the basis naturally
    // induces lateral velocity (`latSpeed`), which the tires then grip or drift-damp!
    const oldWorldVx = _fwd.x * fwdSpeed + _right.x * latSpeed;
    const oldWorldVz = _fwd.z * fwdSpeed + _right.z * latSpeed;
    updateBasisVectors(state.headingYawRad);

    fwdSpeed = oldWorldVx * _fwd.x + oldWorldVz * _fwd.z;
    latSpeed = oldWorldVx * _right.x + oldWorldVz * _right.z;

    // Apply lateral tire grip damping (relaxed during handbrake drift so tail slides smoothly)
    const gripRate =
      handbrake && absFwdSpeed > 4.0
        ? cfg.handbrakeLateralGripRate
        : cfg.normalLateralGripRate;
    latSpeed *= Math.exp(-gripRate * fixedDt);
    if (Math.abs(latSpeed) < 0.03) {
      latSpeed = 0.0;
    }

    // Recompose world velocity vector
    state.velocityX = _fwd.x * fwdSpeed + _right.x * latSpeed;
    state.velocityZ = _fwd.z * fwdSpeed + _right.z * latSpeed;
    state.forwardSpeedMps = fwdSpeed;
    state.lateralSpeedMps = latSpeed;
    state.speedMps = Math.hypot(state.velocityX, state.velocityZ);
    state.speedKmh = state.speedMps * 3.6;

    state.slipAngleRad =
      absFwdSpeed > 1.5 ? Math.atan2(latSpeed, absFwdSpeed) : 0.0;
    state.isDrifting =
      absFwdSpeed > 5.0 && (Math.abs(state.slipAngleRad) > 0.11 || isHandbrakeDrift);

    // 4. Integrate World Position & Wheel Spin
    const pos = carWrapper.carPhysicsRoot.position;
    pos.x += state.velocityX * fixedDt;
    pos.z += state.velocityZ * fixedDt;
    carWrapper.carPhysicsRoot.rotation.y = state.headingYawRad;
    carWrapper.advanceWheelSpin(fwdSpeed * fixedDt);

    // 5. Project onto Road & Resolve Forgiving Boundary Slide Collision
    const proj = projectOntoRoad(false);
    resolveBoundaryCollision(proj, fixedDt);

    // Wrong-way detection timer
    if (state.headingAlignment < -0.35 && state.speedMps > 2.0) {
      state.wrongWayTimer += fixedDt;
      if (state.wrongWayTimer >= 0.85) {
        state.isWrongWay = true;
      }
    } else {
      state.wrongWayTimer = Math.max(0.0, state.wrongWayTimer - fixedDt * 2.0);
      if (state.wrongWayTimer <= 0.1) {
        state.isWrongWay = false;
      }
    }

    // 6. Visual Chassis Roll, Pitch, Taillight Glow & Nitro Flare on `CarVisualRoot`
    const longAccel = (fwdSpeed - prevFwdSpeed) / Math.max(0.001, fixedDt);
    const centripetalAccel = state.yawRateRadPerSec * fwdSpeed;

    const targetRollRad = THREE.MathUtils.clamp(
      -centripetalAccel * 0.0038 - state.steerAngleRad * speedRatio * 0.09,
      -0.075,
      0.075
    );
    const targetPitchRad = THREE.MathUtils.clamp(
      longAccel * 0.0018 + (state.isBraking ? -0.022 : canBoost ? 0.020 : 0.0),
      -0.045,
      0.042
    );

    const visualLerp = 1.0 - Math.exp(-13.0 * fixedDt);
    state.rollAngleRad = THREE.MathUtils.lerp(state.rollAngleRad, targetRollRad, visualLerp);
    state.pitchAngleRad = THREE.MathUtils.lerp(state.pitchAngleRad, targetPitchRad, visualLerp);

    carWrapper.setVisualDynamics({
      steerAngleRad: state.steerAngleRad,
      rollAngleRad: state.rollAngleRad,
      pitchAngleRad: state.pitchAngleRad,
      brakeIntensity: state.isBraking ? 1.0 : 0.0,
      nitroIntensity: canBoost ? 1.0 : 0.0
    });
  }

  function setRoadData(newRoadData) {
    activeRoadData = newRoadData;
    projectOntoRoad(true);
  }

  return {
    state,
    config: cfg,
    updateFixed,
    teleportToTarget,
    resetToCurrentSample,
    setRoadData,
    projectOntoRoad
  };
}
