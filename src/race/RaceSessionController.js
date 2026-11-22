import * as THREE from 'three';
import { roadSampler } from '../road/RoadSampler.js';
import { createSeededRandom, DEFAULT_RACE_SEED } from './SeededRandom.js';

/**
 * Point-to-Point Race Session, Checkpoint Validation, Live Ranking & AI Orchestrator
 * (`PHASE_PROMPTS.md` Phase 6, `ROAD_DATA_SPEC.md` §4.6 & §4.7, `PROJECT_BRIEF.md` §9.4).
 *
 * Enforces:
 * - `3-2-1-GO!` pre-race countdown with starting grid lock
 * - Sequential ordered checkpoint validation (`orderIndex === nextRequiredCheckpointIndex`)
 *   with physical gate-crossing verification so skipping a checkpoint or teleporting to the
 *   finish gate can NEVER complete the race
 * - Live race rankings (`1st / 3`, `2nd / 3`, `3rd / 3`) sorted by
 *   `(hasFinished, finishTimeSeconds, lastPassedCheckpointIndex, routeDistanceMeters)`
 * - Deterministic fixed-seed (`424242`) AI rival execution
 * - Soft arcade car-to-car collision separation
 * - Next-checkpoint 3D beacon and HUD guidance telemetry
 */

const ORDINAL_LABELS = ['1st', '2nd', '3rd'];
const _toGateVec = new THREE.Vector3();
const _carFwdVec = new THREE.Vector3();
const _sepVec = new THREE.Vector3();

export function createRaceSessionController({
  scene,
  worldBuilder,
  playerCar,
  playerVehicleController,
  chaseCamera,
  aiRivalControllers = [],
  initialRoute = null,
  onCheckpointPassed = null,
  onCountdownTick = null,
  onRaceFinished = null
}) {
  let composedRoute = initialRoute;
  let currentSeed = DEFAULT_RACE_SEED;
  let currentDifficultyKey = 'standard';
  const rng = createSeededRandom(currentSeed);

  // Floating 3D Next-Checkpoint Beacon Marker in the Scene
  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'NextCheckpointGuidanceBeacon';
  const beaconConeGeo = new THREE.ConeGeometry(0.95, 1.8, 4);
  beaconConeGeo.rotateX(Math.PI); // Point downward at the active checkpoint arch
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8
  });
  const beaconMesh = new THREE.Mesh(beaconConeGeo, beaconMat);
  beaconGroup.add(beaconMesh);
  scene.add(beaconGroup);

  const sessionState = {
    raceState: 'COUNTDOWN', // 'COUNTDOWN' | 'RACING' | 'FINISHED'
    countdownSeconds: 3.0,
    lastCountdownInteger: 4,
    goBannerTimer: 0.0,
    elapsedRaceSeconds: 0.0,
    seed: currentSeed,
    difficultyKey: currentDifficultyKey,
    routeId: initialRoute?.routeId || 'countryside-to-town-sprint',
    routeName: initialRoute?.routeName || 'Horizon Sprint',
    totalCheckpoints: initialRoute?.checkpoints?.length || 0,
    finishOrderCounter: 0,
    playerRank: 1,
    playerRankText: '1st / 3',
    nextGateDistanceMeters: 0.0,
    nextGateBearingRad: 0.0,
    checkpointToastText: '',
    checkpointToastTimer: 0.0
  };

  // Unified Racer Entries (Player + 2 AI Rivals)
  const racers = [
    {
      id: 'player',
      name: 'Apex GT (You)',
      isPlayer: true,
      carWrapper: playerCar,
      vehicleController: playerVehicleController,
      aiController: null,
      gridDistanceMeters: 8.5,
      gridLateralOffsetMeters: 0.0,
      prevRouteDistanceMeters: 8.5,
      routeDistanceMeters: 8.5,
      lateralOffsetMeters: 0.0,
      speedMps: 0.0,
      lastPassedCheckpointIndex: -1,
      nextRequiredCheckpointIndex: 0,
      passedCheckpointsCount: 0,
      hasFinished: false,
      finishTimeSeconds: null,
      finishRank: null,
      liveRank: 3
    },
    ...aiRivalControllers.map((ai, idx) => ({
      id: ai.id,
      name: ai.name,
      isPlayer: false,
      carWrapper: ai.carWrapper,
      vehicleController: ai.vehicleController,
      aiController: ai,
      gridDistanceMeters: idx === 0 ? 15.0 : 11.8,
      gridLateralOffsetMeters: ai.aiState.baseLateralOffsetMeters,
      prevRouteDistanceMeters: idx === 0 ? 15.0 : 11.8,
      routeDistanceMeters: idx === 0 ? 15.0 : 11.8,
      lateralOffsetMeters: ai.aiState.baseLateralOffsetMeters,
      speedMps: 0.0,
      lastPassedCheckpointIndex: -1,
      nextRequiredCheckpointIndex: 0,
      passedCheckpointsCount: 0,
      hasFinished: false,
      finishTimeSeconds: null,
      finishRank: null,
      liveRank: idx + 1
    }))
  ];

  const playerRacer = racers[0];

  /**
   * Resets the race to the exact deterministic start state (`PROJECT_BRIEF.md` §9.4).
   */
  function resetRace(options = {}) {
    if (options.composedRoute) {
      composedRoute = options.composedRoute;
    }
    if (typeof options.seed === 'number') {
      currentSeed = options.seed;
    }
    if (typeof options.difficultyKey === 'string') {
      currentDifficultyKey = options.difficultyKey;
    }

    rng.reset(currentSeed);

    sessionState.raceState =
      options.skipCountdown === true ? 'RACING' : 'COUNTDOWN';
    sessionState.countdownSeconds = options.skipCountdown === true ? 0.0 : 3.0;
    sessionState.lastCountdownInteger = 4;
    sessionState.goBannerTimer = options.skipCountdown === true ? 0.8 : 0.0;
    sessionState.elapsedRaceSeconds = 0.0;
    sessionState.seed = currentSeed;
    sessionState.difficultyKey = currentDifficultyKey;
    sessionState.routeId = composedRoute.routeId;
    sessionState.routeName = composedRoute.routeName;
    sessionState.totalCheckpoints = composedRoute.checkpoints.length;
    sessionState.finishOrderCounter = 0;
    sessionState.checkpointToastText = '';
    sessionState.checkpointToastTimer = 0.0;

    // Reset Player on Starting Grid
    playerVehicleController.setRoadData(composedRoute);
    const playerStartSample = roadSampler.interpolateSampleAtDistance(
      composedRoute.samples,
      playerRacer.gridDistanceMeters
    );
    if (playerStartSample) {
      const startPos = playerStartSample.position
        .clone()
        .addScaledVector(playerStartSample.right, playerRacer.gridLateralOffsetMeters);
      playerVehicleController.teleportToTarget({
        position: startPos,
        tangent: playerStartSample.tangent,
        distanceMeters: playerRacer.gridDistanceMeters
      });
    }
    playerVehicleController.state.nitroAmount = 100.0;

    // Reset AI Rivals on Starting Grid with Fixed Seed PRNG
    for (let i = 1; i < racers.length; i++) {
      const r = racers[i];
      r.aiController.setRouteAndDifficulty(composedRoute, currentDifficultyKey, rng);
      r.aiController.spawnOnGrid(r.gridDistanceMeters, r.gridLateralOffsetMeters);
      r.vehicleController.state.nitroAmount = 100.0;
    }

    // Reset Checkpoint & Finish Counters for All Racers
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      const vst = r.vehicleController.state;
      r.prevRouteDistanceMeters = vst.routeDistanceMeters;
      r.routeDistanceMeters = vst.routeDistanceMeters;
      r.lateralOffsetMeters = vst.lateralOffsetMeters;
      r.speedMps = 0.0;
      r.lastPassedCheckpointIndex = -1;
      r.nextRequiredCheckpointIndex = 0;
      r.passedCheckpointsCount = 0;
      r.hasFinished = false;
      r.finishTimeSeconds = null;
      r.finishRank = null;
    }

    if (chaseCamera) {
      chaseCamera.snapToTarget();
    }
    if (worldBuilder) {
      worldBuilder.updateCheckpointVisuals(0);
    }

    updateLiveRankings();
    updateNextGateGuidance(0);
  }

  /**
   * Safe Checkpoint Reset (`R` key during race):
   * Returns the player car to the last passed checkpoint (or starting grid if CP 0 not yet passed)
   * aligned with the forward road tangent, preserving checkpoint order integrity.
   */
  function resetPlayerToLastCheckpoint() {
    if (!composedRoute || !Array.isArray(composedRoute.checkpoints)) return;
    let targetDist = playerRacer.gridDistanceMeters;
    if (
      playerRacer.lastPassedCheckpointIndex >= 0 &&
      composedRoute.checkpoints[playerRacer.lastPassedCheckpointIndex]
    ) {
      targetDist =
        composedRoute.checkpoints[playerRacer.lastPassedCheckpointIndex].distanceMeters;
    }
    const sample = roadSampler.interpolateSampleAtDistance(
      composedRoute.samples,
      targetDist
    );
    if (sample) {
      playerVehicleController.teleportToTarget({
        position: sample.position,
        tangent: sample.tangent,
        distanceMeters: targetDist
      });
      playerRacer.prevRouteDistanceMeters = playerVehicleController.state.routeDistanceMeters;
      playerRacer.routeDistanceMeters = playerVehicleController.state.routeDistanceMeters;
      if (chaseCamera) {
        chaseCamera.snapToTarget();
      }
    }
  }

  /**
   * Direct Debug Teleport Hook (`?debug` buttons):
   * By default (`syncCheckpoints = false`), teleporting to a later checkpoint does NOT mark
   * skipped prior checkpoints as passed, allowing direct verification of the anti-shortcut rule!
   */
  function debugTeleportPlayer(targetSpec, { syncCheckpoints = false } = {}) {
    playerVehicleController.teleportToTarget(targetSpec);
    const newDist = playerVehicleController.state.routeDistanceMeters;
    playerRacer.prevRouteDistanceMeters = newDist;
    playerRacer.routeDistanceMeters = newDist;

    if (syncCheckpoints && typeof targetSpec.orderIndex === 'number') {
      playerRacer.lastPassedCheckpointIndex = targetSpec.orderIndex - 1;
      playerRacer.nextRequiredCheckpointIndex = targetSpec.orderIndex;
      playerRacer.passedCheckpointsCount = Math.max(0, targetSpec.orderIndex);
      if (worldBuilder) {
        worldBuilder.updateCheckpointVisuals(playerRacer.nextRequiredCheckpointIndex);
      }
    }

    if (chaseCamera) {
      chaseCamera.snapToTarget();
    }
  }

  /**
   * Validates ordered checkpoint crossing for a single racer (`ROAD_DATA_SPEC.md` §4.6 & §4.7).
   *
   * Strict Anti-Shortcut Rules:
   * 1. Only `checkpoints[racer.nextRequiredCheckpointIndex]` is eligible to trigger.
   * 2. The racer's previous step distance (`prevRouteDistanceMeters`) must have approached
   *    from before/near the gate (`prevDist <= cp.distanceMeters + 12.0`), and the current
   *    distance (`routeDistanceMeters`) must have reached or crossed `cp.distanceMeters - 1.5`.
   * 3. The racer's lateral offset must lie within the gate width (`abs(lat) <= cp.gateWidthMeters * 0.55`).
   * 4. The Finish Gate (`isFinish === true`) can ONLY complete the race when all prior checkpoints
   *    (`0 .. N-2`) have already been passed in sequential order (`nextRequiredCheckpointIndex === N-1`).
   */
  function evaluateRacerCheckpoints(racer) {
    if (racer.hasFinished) return;
    const checkpoints = composedRoute?.checkpoints;
    if (!checkpoints || checkpoints.length === 0) return;

    const reqIdx = racer.nextRequiredCheckpointIndex;
    if (reqIdx < 0 || reqIdx >= checkpoints.length) return;

    const cp = checkpoints[reqIdx];
    const prevDist = racer.prevRouteDistanceMeters;
    const currDist = racer.routeDistanceMeters;
    const halfGateW = (cp.gateWidthMeters || 12.7) * 0.55;

    const approachedLegally = prevDist <= cp.distanceMeters + 12.0;
    const crossedPlane = currDist >= cp.distanceMeters - 1.5;
    const withinGateWidth = Math.abs(racer.lateralOffsetMeters) <= halfGateW;

    if (approachedLegally && crossedPlane && withinGateWidth) {
      racer.lastPassedCheckpointIndex = reqIdx;
      racer.passedCheckpointsCount = reqIdx + 1;
      racer.nextRequiredCheckpointIndex = reqIdx + 1;

      // Check if this was the final Finish Gate and all prior checkpoints were passed in order
      if (cp.isFinish && racer.passedCheckpointsCount === checkpoints.length) {
        racer.hasFinished = true;
        racer.finishTimeSeconds = Number(sessionState.elapsedRaceSeconds.toFixed(3));
        sessionState.finishOrderCounter += 1;
        racer.finishRank = sessionState.finishOrderCounter;

        if (racer.isPlayer) {
          sessionState.raceState = 'FINISHED';
          sessionState.checkpointToastText = `FINISH! ${ORDINAL_LABELS[racer.finishRank - 1] || `${racer.finishRank}th`} PLACE`;
          sessionState.checkpointToastTimer = 3.5;
          if (typeof onRaceFinished === 'function') {
            onRaceFinished({
              playerRank: racer.finishRank,
              playerTimeSeconds: racer.finishTimeSeconds,
              isVictory: racer.finishRank === 1,
              standings: getStandingsSnapshot()
            });
          }
        }
      } else if (racer.isPlayer) {
        sessionState.checkpointToastText = cp.isStart
          ? 'START GATE PASSED'
          : `CHECKPOINT ${reqIdx} / ${checkpoints.length - 1}`;
        sessionState.checkpointToastTimer = 1.6;
        if (worldBuilder) {
          worldBuilder.updateCheckpointVisuals(racer.nextRequiredCheckpointIndex);
        }
        if (typeof onCheckpointPassed === 'function') {
          onCheckpointPassed(cp, reqIdx, checkpoints.length);
        }
      }
    }
  }

  /**
   * Resolves soft arcade car-to-car separation between the 3 racers so vehicles do not overlap.
   */
  function resolveCarToCarCollisions() {
    const minLongitudinalDist = 4.35;
    const minLateralDist = 1.88;

    for (let i = 0; i < racers.length; i++) {
      for (let j = i + 1; j < racers.length; j++) {
        const a = racers[i];
        const b = racers[j];
        const posA = a.carWrapper.carPhysicsRoot.position;
        const posB = b.carWrapper.carPhysicsRoot.position;

        const dx = posB.x - posA.x;
        const dz = posB.z - posA.z;
        const distSq = dx * dx + dz * dz;

        if (distSq > 22.0 || distSq < 1e-6) continue;

        const dRoute = Math.abs(b.routeDistanceMeters - a.routeDistanceMeters);
        const dLat = Math.abs(b.lateralOffsetMeters - a.lateralOffsetMeters);

        if (dRoute < minLongitudinalDist && dLat < minLateralDist) {
          const dist = Math.sqrt(distSq);
          const overlap = Math.min(0.35, (2.25 - dist) * 0.5);
          if (overlap > 0) {
            _sepVec.set(dx / dist, 0, dz / dist);
            posA.addScaledVector(_sepVec, -overlap * 0.5);
            posB.addScaledVector(_sepVec, overlap * 0.5);

            // Gentle velocity exchange dampening
            const avgVx = (a.vehicleController.state.velocityX + b.vehicleController.state.velocityX) * 0.5;
            const avgVz = (a.vehicleController.state.velocityZ + b.vehicleController.state.velocityZ) * 0.5;
            a.vehicleController.state.velocityX = THREE.MathUtils.lerp(
              a.vehicleController.state.velocityX,
              avgVx,
              0.25
            );
            a.vehicleController.state.velocityZ = THREE.MathUtils.lerp(
              a.vehicleController.state.velocityZ,
              avgVz,
              0.25
            );
            b.vehicleController.state.velocityX = THREE.MathUtils.lerp(
              b.vehicleController.state.velocityX,
              avgVx,
              0.25
            );
            b.vehicleController.state.velocityZ = THREE.MathUtils.lerp(
              b.vehicleController.state.velocityZ,
              avgVz,
              0.25
            );
          }
        }
      }
    }
  }

  /**
   * Sorts live race rankings (`1st`, `2nd`, `3rd`) by:
   * `(hasFinished, finishTimeSeconds, lastPassedCheckpointIndex, routeDistanceMeters)` (`ROAD_DATA_SPEC.md` §4.7).
   */
  function updateLiveRankings() {
    const sorted = [...racers].sort((a, b) => {
      if (a.hasFinished !== b.hasFinished) {
        return a.hasFinished ? -1 : 1;
      }
      if (a.hasFinished && b.hasFinished) {
        return (a.finishRank || 99) - (b.finishRank || 99);
      }
      if (a.lastPassedCheckpointIndex !== b.lastPassedCheckpointIndex) {
        return b.lastPassedCheckpointIndex - a.lastPassedCheckpointIndex;
      }
      return b.routeDistanceMeters - a.routeDistanceMeters;
    });

    for (let i = 0; i < sorted.length; i++) {
      sorted[i].liveRank = i + 1;
    }

    sessionState.playerRank = playerRacer.liveRank;
    const ord = ORDINAL_LABELS[playerRacer.liveRank - 1] || `${playerRacer.liveRank}th`;
    sessionState.playerRankText = `${ord} / ${racers.length}`;
  }

  /**
   * Updates the 3D floating next-checkpoint beacon and HUD bearing angle.
   */
  function updateNextGateGuidance(elapsedSec = 0) {
    const checkpoints = composedRoute?.checkpoints;
    if (!checkpoints || playerRacer.hasFinished) {
      beaconGroup.visible = false;
      sessionState.nextGateDistanceMeters = 0;
      sessionState.nextGateBearingRad = 0;
      return;
    }

    const reqIdx = THREE.MathUtils.clamp(
      playerRacer.nextRequiredCheckpointIndex,
      0,
      checkpoints.length - 1
    );
    const targetCp = checkpoints[reqIdx];
    beaconGroup.visible = true;

    const bobOffset = Math.sin(elapsedSec * 5.0) * 0.45;
    beaconGroup.position.set(
      targetCp.position.x,
      targetCp.position.y + 7.2 + bobOffset,
      targetCp.position.z
    );
    beaconGroup.rotation.y = elapsedSec * 2.2;
    beaconMat.color.setHex(targetCp.isFinish ? 0xfacc15 : 0x38bdf8);

    const playerPos = playerCar.carPhysicsRoot.position;
    _toGateVec.subVectors(targetCp.position, playerPos);
    sessionState.nextGateDistanceMeters = Math.hypot(_toGateVec.x, _toGateVec.z);

    const yaw = playerVehicleController.state.headingYawRad;
    _carFwdVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const gateAngle = Math.atan2(-_toGateVec.x, -_toGateVec.z);
    let relBearing = gateAngle - yaw;
    while (relBearing > Math.PI) relBearing -= Math.PI * 2;
    while (relBearing < -Math.PI) relBearing += Math.PI * 2;
    sessionState.nextGateBearingRad = relBearing;
  }

  /**
   * Returns a clean standings array for the results screen and automated verification.
   */
  function getStandingsSnapshot() {
    const sorted = [...racers].sort((a, b) => a.liveRank - b.liveRank);
    return sorted.map((r) => ({
      id: r.id,
      name: r.name,
      isPlayer: r.isPlayer,
      rank: r.liveRank,
      rankLabel: ORDINAL_LABELS[r.liveRank - 1] || `${r.liveRank}th`,
      hasFinished: r.hasFinished,
      finishTimeSeconds: r.finishTimeSeconds,
      passedCheckpointsCount: r.passedCheckpointsCount,
      totalCheckpoints: composedRoute?.checkpoints?.length || 0,
      routeDistanceMeters: Number(r.routeDistanceMeters.toFixed(1)),
      normalizedProgress: Number(
        (r.routeDistanceMeters / Math.max(1, composedRoute?.totalLengthMeters || 1)).toFixed(3)
      )
    }));
  }

  /**
   * Fixed 60 Hz race session step.
   */
  function updateFixed(fixedDt, playerInputState) {
    if (sessionState.checkpointToastTimer > 0) {
      sessionState.checkpointToastTimer = Math.max(
        0,
        sessionState.checkpointToastTimer - fixedDt
      );
    }

    // 1. Handle 3-2-1-GO! Pre-Race Countdown
    if (sessionState.raceState === 'COUNTDOWN') {
      sessionState.countdownSeconds = Math.max(0.0, sessionState.countdownSeconds - fixedDt);
      const currentInt = Math.ceil(sessionState.countdownSeconds);

      if (currentInt !== sessionState.lastCountdownInteger && currentInt >= 1) {
        sessionState.lastCountdownInteger = currentInt;
        if (typeof onCountdownTick === 'function') {
          onCountdownTick(currentInt);
        }
      }

      // Keep all vehicles locked stationary on the starting grid during 3..2..1 (handbrake holds 0 speed without engaging Reverse)
      playerVehicleController.updateFixed(fixedDt, {
        throttle: 0,
        brake: 0,
        steerAxis: 0,
        handbrake: true,
        nitro: false
      });

      for (let i = 1; i < racers.length; i++) {
        racers[i].aiController.updateFixed(fixedDt, {
          raceActive: false,
          hasFinished: false,
          otherRacers: racers,
          rng
        });
      }

      if (sessionState.countdownSeconds <= 0.0) {
        sessionState.raceState = 'RACING';
        sessionState.goBannerTimer = 1.0;
        if (typeof onCountdownTick === 'function') {
          onCountdownTick(0); // 0 = GO!
        }
      }

      updateNextGateGuidance(0);
      return;
    }

    // 2. Active Race or Post-Finish AI Completion
    if (sessionState.goBannerTimer > 0) {
      sessionState.goBannerTimer = Math.max(0.0, sessionState.goBannerTimer - fixedDt);
    }

    const allRacersFinished = racers.every((r) => r.hasFinished);
    if (!allRacersFinished) {
      sessionState.elapsedRaceSeconds += fixedDt;
    }

    // Record previous route distances before advancing physics
    for (let i = 0; i < racers.length; i++) {
      racers[i].prevRouteDistanceMeters = racers[i].vehicleController.state.routeDistanceMeters;
    }

    // Advance Player Vehicle (if player finished, smoothly coast/handbrake to a stop in finish plaza without reversing)
    if (!playerRacer.hasFinished) {
      playerVehicleController.updateFixed(fixedDt, playerInputState);
    } else {
      const pst = playerVehicleController.state;
      playerVehicleController.updateFixed(fixedDt, {
        throttle: 0,
        brake: 0,
        steerAxis: THREE.MathUtils.clamp(-pst.lateralOffsetMeters * 0.15, -0.3, 0.3),
        handbrake: true,
        nitro: false
      });
    }

    // Advance Both AI Rivals
    for (let i = 1; i < racers.length; i++) {
      const r = racers[i];
      r.aiController.updateFixed(fixedDt, {
        raceActive: true,
        hasFinished: r.hasFinished,
        otherRacers: racers,
        rng
      });
    }

    // Soft Car-to-Car Collision Separation
    resolveCarToCarCollisions();

    // Sync Racer Telemetry & Evaluate Sequential Ordered Checkpoints
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      const vst = r.vehicleController.state;
      r.routeDistanceMeters = vst.routeDistanceMeters;
      r.lateralOffsetMeters = vst.lateralOffsetMeters;
      r.speedMps = vst.speedMps;

      evaluateRacerCheckpoints(r);
    }

    updateLiveRankings();
    updateNextGateGuidance(sessionState.elapsedRaceSeconds);
  }

  // Initialize first race grid
  if (composedRoute) {
    resetRace({ composedRoute, seed: DEFAULT_RACE_SEED, difficultyKey: 'standard' });
  }

  return {
    sessionState,
    racers,
    playerRacer,
    rng,
    resetRace,
    resetPlayerToLastCheckpoint,
    debugTeleportPlayer,
    updateFixed,
    getStandingsSnapshot
  };
}
