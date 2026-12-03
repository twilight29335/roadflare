import { buildRacingLine, findClearestResetLane } from './RacingLine.js';
import { resolveCarCollisions } from '../physics/CollisionSystem.js';
import { RACE_RULES_CONFIG, VEHICLE_TUNING_CONFIG } from '../config/GameConfig.js';
import { GAME_EVENTS } from '../core/EventBus.js';
import { clamp, wrapAngleRad } from '../core/MathUtils.js';

function lerpAngleRad(a, b, t) {
  return a + wrapAngleRad(b - a) * t;
}

/**
 * Interpolates a recorded Time Attack ghost sample array at `elapsedSec`.
 * Samples are sorted ascending by `t` ({ t, x, y, z, yaw, pitch, roll, dist, prog }).
 */
export function sampleGhostRecording(samples, elapsedSec, out = null) {
  const target = out || { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, dist: 0, prog: 0 };
  if (!Array.isArray(samples) || samples.length === 0) return null;
  if (samples.length === 1 || elapsedSec <= samples[0].t) {
    const s = samples[0];
    target.x = s.x;
    target.y = s.y;
    target.z = s.z;
    target.yaw = s.yaw;
    target.pitch = s.pitch;
    target.roll = s.roll;
    target.dist = s.dist;
    target.prog = s.prog;
    return target;
  }
  const last = samples[samples.length - 1];
  if (elapsedSec >= last.t) {
    target.x = last.x;
    target.y = last.y;
    target.z = last.z;
    target.yaw = last.yaw;
    target.pitch = last.pitch;
    target.roll = last.roll;
    target.dist = last.dist;
    target.prog = last.prog;
    return target;
  }
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= elapsedSec) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(1e-6, b.t - a.t);
  const u = Math.max(0, Math.min(1, (elapsedSec - a.t) / span));
  target.x = a.x + (b.x - a.x) * u;
  target.y = a.y + (b.y - a.y) * u;
  target.z = a.z + (b.z - a.z) * u;
  target.yaw = lerpAngleRad(a.yaw, b.yaw, u);
  target.pitch = a.pitch + (b.pitch - a.pitch) * u;
  target.roll = a.roll + (b.roll - a.roll) * u;
  target.dist = a.dist + (b.dist - a.dist) * u;
  target.prog = a.prog + (b.prog - a.prog) * u;
  return target;
}

/**
 * Estimates the recorded ghost's elapsed time when it reached `progMeters`.
 */
export function sampleGhostTimeAtProgress(samples, progMeters) {
  if (!Array.isArray(samples) || samples.length < 2) return null;
  if (progMeters <= samples[0].prog) return samples[0].t;
  const last = samples[samples.length - 1];
  if (progMeters >= last.prog) return last.t;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].prog <= progMeters) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = b.prog - a.prog;
  if (span <= 1e-4) return a.t;
  const u = Math.max(0, Math.min(1, (progMeters - a.prog) / span));
  return a.t + (b.t - a.t) * u;
}

/**
 * Race Session Controller supporting:
 * - Both multi-lap circuits (`isLoop: true`, e.g. 3 Laps) AND point-to-point sprints (`isLoop: false`)
 * - Full 6-car staggered starting grid (Player + 5 AI Rivals)
 * - Sequential sector checkpoints, lap timing, best-lap tracking, live 1st..6th ranking
 * - Car-to-car collision resolution + slipstream drafting detection
 */
export function createRaceSessionController({
  sampledTrack,
  playerCar,
  playerController,
  aiRivals = [],
  referenceBestTimeSec = null,
  referenceBestLapSec = null,
  personalBestGhost = null,
  eventBus = null,
  onCountdownTick = null,
  onCheckpointPassed = null,
  onLapCompleted = null,
  onOvertake = null,
  onNearMiss = null,
  onRivalTactic = null,
  onSpeedTrap = null,
  onPerfectLaunch = null,
  onOverRevLaunch = null,
  onCollision = null,
  onRaceFinished = null,
  getFairRivals = () => true
}) {
  function emitSessionEvent(eventName, callback, payload) {
    if (eventBus) eventBus.emit(eventName, payload);
    if (callback) callback(payload);
  }
  let track = sampledTrack;
  let racingLine = buildRacingLine(track);
  let difficultyId = 'pro';
  let refBestTime = referenceBestTimeSec;
  let refBestLap = referenceBestLapSec;
  const pbGhost =
    personalBestGhost && Array.isArray(personalBestGhost.samples) && personalBestGhost.samples.length >= 2
      ? personalBestGhost
      : null;
  const GHOST_SAMPLE_INTERVAL_SEC = RACE_RULES_CONFIG.ghostSampleIntervalSec;
  const MAX_GHOST_SAMPLES = RACE_RULES_CONFIG.maxGhostSamples;
  let recordedGhostSamples = [];
  let nextGhostSampleSec = 0;
  const nearMissCooldownById = new Map();
  const rivalTacticCooldownById = new Map();
  let lastGlobalRivalTacticSec = -10;
  const COLLISION_EVENT_REPEAT_SEC = RACE_RULES_CONFIG.collisionEventRepeatSec;
  const lastCollisionEventSecByPair = new Map();

  const sessionState = {
    raceState: 'COUNTDOWN', // 'COUNTDOWN' | 'RACING' | 'FINISHING' | 'FINISHED'
    mode: aiRivals.length === 0 ? 'time-attack' : 'race',
    countdownSeconds: 3.0,
    lastCountdownInt: 4,
    goBannerTimer: 0,
    finishCelebrationTimer: 0,
    elapsedRaceSeconds: 0,
    totalLaps: track.laps || 1,
    isLoop: track.isLoop,
    playerRank: 1,
    totalRacers: 1 + aiRivals.length,
    cleanOvertakes: 0,
    nearMisses: 0,
    cleanSectors: 0,
    wallHits: 0,
    driftBoosts: 0,
    perfectLaunch: false,
    speedTrapBestKmh: 0,
    speedTrapBeaten: 0,
    speedTrapLapTriggered: 0,
    goldPaceDeltaSec: null,
    wasTouchingBoundary: false,
    draftingRivalName: '',
    maxSpeedKmh: 0,
    lastPlayerCollisionSec: -10,
    lastPlayerWallHitSec: -10,
    sectorCleanFlag: true,
    lastSplitDeltaSec: null,
    lastSplitTimer: 0,
    referenceBestTimeSec: refBestTime,
    referenceBestLapSec: refBestLap,
    targetGoldSec: track.targetTimesSec?.gold ?? null,
    goldGhostDistanceMeters: 0,
    hasPersonalBestGhost: Boolean(pbGhost && aiRivals.length === 0),
    pbGhostTotalTimeSec: pbGhost?.totalTimeSec ?? null,
    pbGhostPose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, dist: 0, prog: 0 },
    rivalProxLeft: 0,
    rivalProxRight: 0,
    calloutText: '',
    calloutTimer: 0,
    toastText: '',
    toastTimer: 0
  };

  function makeRacerEntry({ id, name, isPlayer, dotColor, carWrapper, controller, ai }) {
    return {
      id,
      name,
      isPlayer,
      dotColor,
      carWrapper,
      controller,
      ai: ai || null,
      lap: 1,
      lapStartTimeSec: 0,
      bestLapSec: null,
      lastLapSec: null,
      sectorSplitsSec: [],
      bestSectorSplitsSec: [],
      nextCheckpointIndex: 1, // CP 0 is start line; next required is CP 1
      passedCheckpointsInLap: 0,
      lastSampleDist: 0,
      initialGridDist: 0,
      initialGridLat: 0,
      totalProgressMeters: 0,
      hasFinished: false,
      finishTimeSec: null,
      rank: 1
    };
  }

  const racers = [
    makeRacerEntry({
      id: 'player',
      name: 'You',
      isPlayer: true,
      dotColor: '#ff5a1f',
      carWrapper: playerCar,
      controller: playerController
    }),
    ...aiRivals.map((ai) =>
      makeRacerEntry({
        id: ai.id,
        name: ai.name,
        isPlayer: false,
        dotColor: ai.profile.dotColor || '#38bdf8',
        carWrapper: ai.carWrapper,
        controller: ai.vehicleController,
        ai
      })
    )
  ];

  const allControllers = racers.map((r) => r.controller);

  function getGridSlot(slotIndex) {
    // 2x3 staggered motorsport grid behind start line (generous 10.5 m row spacing, ±3.1 m lateral)
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2; // 0 = left, 1 = right
    const startLineDist = track.isLoop ? 0 : track.checkpoints[0].distanceMeters;
    const staggerBack =
      RACE_RULES_CONFIG.gridStartOffsetMeters +
      row * RACE_RULES_CONFIG.gridRowSpacingMeters +
      col * RACE_RULES_CONFIG.gridColStaggerMeters;
    const dist = track.isLoop
      ? ((startLineDist - staggerBack) % track.totalLengthMeters + track.totalLengthMeters) %
        track.totalLengthMeters
      : Math.max(4, startLineDist - staggerBack);
    const lat = col === 0 ? -RACE_RULES_CONFIG.gridHalfLateralMeters : RACE_RULES_CONFIG.gridHalfLateralMeters;
    return { dist, lat, gridOffsetMeters: -staggerBack };
  }

  function resetRace({ newTrack = null, difficulty = difficultyId, skipCountdown = false, gridSlots = null } = {}) {
    if (newTrack) {
      track = newTrack;
      racingLine = buildRacingLine(track);
      for (const r of racers) {
        r.controller.setTrack(track);
      }
    }
    difficultyId = difficulty;

    sessionState.raceState = skipCountdown ? 'RACING' : 'COUNTDOWN';
    sessionState.countdownSeconds = skipCountdown ? 0 : RACE_RULES_CONFIG.countdownSeconds;
    sessionState.lastCountdownInt = 4;
    sessionState.goBannerTimer = skipCountdown ? 0.9 : 0;
    sessionState.finishCelebrationTimer = 0;
    sessionState.elapsedRaceSeconds = 0;
    sessionState.totalLaps = track.laps || 1;
    sessionState.isLoop = track.isLoop;
    sessionState.cleanOvertakes = 0;
    sessionState.nearMisses = 0;
    sessionState.cleanSectors = 0;
    sessionState.wallHits = 0;
    sessionState.driftBoosts = 0;
    sessionState.perfectLaunch = false;
    sessionState.speedTrapBestKmh = 0;
    sessionState.speedTrapBeaten = 0;
    sessionState.speedTrapLapTriggered = 0;
    sessionState.goldPaceDeltaSec = null;
    sessionState.wasTouchingBoundary = false;
    sessionState.draftingRivalName = '';
    sessionState.maxSpeedKmh = 0;
    sessionState.lastPlayerCollisionSec = -10;
    sessionState.lastPlayerWallHitSec = -10;
    sessionState.sectorCleanFlag = true;
    sessionState.lastSplitDeltaSec = null;
    sessionState.lastSplitTimer = 0;
    sessionState.referenceBestTimeSec = refBestTime;
    sessionState.referenceBestLapSec = refBestLap;
    sessionState.targetGoldSec = track.targetTimesSec?.gold ?? null;
    sessionState.goldGhostDistanceMeters = 0;
    sessionState.rivalProxLeft = 0;
    sessionState.rivalProxRight = 0;
    sessionState.calloutText = '';
    sessionState.calloutTimer = 0;
    sessionState.toastText = '';
    sessionState.toastTimer = 0;
    nearMissCooldownById.clear();
    rivalTacticCooldownById.clear();
    lastGlobalRivalTacticSec = -10;
    lastCollisionEventSecByPair.clear();
    recordedGhostSamples = [];
    nextGhostSampleSec = 0;
    sessionState.hasPersonalBestGhost = Boolean(pbGhost && sessionState.mode === 'time-attack');
    sessionState.pbGhostTotalTimeSec = pbGhost?.totalTimeSec ?? null;
    if (sessionState.hasPersonalBestGhost) {
      sampleGhostRecording(pbGhost.samples, 0, sessionState.pbGhostPose);
      sessionState.goldGhostDistanceMeters = sessionState.pbGhostPose.dist;
    }

    // Place AI in slots 0, 1, 2, 4, 5 and Player in slot 3 (P4 — or P1 pole in Time Attack / custom Cup grid order)
    const slotOrder =
      racers.length === 1
        ? [0]
        : Array.isArray(gridSlots) && gridSlots.length === racers.length
          ? gridSlots
          : [3, 0, 1, 2, 4, 5];

    racers.forEach((r, idx) => {
      const slot = getGridSlot(slotOrder[idx] ?? idx);
      r.controller.placeAtTrackDistance(slot.dist, slot.lat);
      r.controller.resetNitro(60);
      if (r.ai) r.ai.reset(difficultyId);

      r.lap = 1;
      r.lapStartTimeSec = 0;
      r.bestLapSec = null;
      r.lastLapSec = null;
      r.sectorSplitsSec = [];
      r.bestSectorSplitsSec = [];
      r.nextCheckpointIndex = 1;
      r.passedCheckpointsInLap = 0;
      r.lastSampleDist = slot.dist;
      r.initialGridDist = slot.dist;
      r.initialGridLat = slot.lat;
      r.totalProgressMeters = slot.gridOffsetMeters;
      r.hasFinished = false;
      r.finishTimeSec = null;
      r.rank = (slotOrder[idx] ?? idx) + 1;
    });

    sessionState.playerRank = racers[0].rank;
  }

  function showToast(text, duration = 2.0) {
    sessionState.toastText = text;
    sessionState.toastTimer = duration;
  }

  function updateRacerCheckpointsAndLaps(r) {
    if (r.hasFinished) return;

    const curDist = r.controller.state.routeDistanceMeters;
    const prevDist = r.lastSampleDist;
    const totalLen = track.totalLengthMeters;

    // Handle wrap-around delta along spline
    let delta = curDist - prevDist;
    if (track.isLoop) {
      if (delta < -totalLen * 0.5) delta += totalLen;
      if (delta > totalLen * 0.5) delta -= totalLen;
    }
    r.lastSampleDist = curDist;

    const cps = track.checkpoints;
    const numCps = cps.length;

    // Track Speed Trap gate crossing along fastest straightaway
    if (r.isPlayer && track.speedTrap && sessionState.speedTrapLapTriggered < r.lap) {
      const trapDist = track.speedTrap.distanceMeters;
      if (delta > 0 && prevDist < trapDist && curDist >= trapDist) {
        sessionState.speedTrapLapTriggered = r.lap;
        const speedKmh = Math.round(r.controller.state.speedKmh || 0);
        const targetKmh = track.speedTrap.targetKmh || 225;
        const beatTarget = speedKmh >= targetKmh;
        if (speedKmh > sessionState.speedTrapBestKmh) {
          sessionState.speedTrapBestKmh = speedKmh;
        }
        if (beatTarget) {
          sessionState.speedTrapBeaten += 1;
          if (playerController.addNitro) playerController.addNitro(6);
        }
        emitSessionEvent(GAME_EVENTS.SPEED_TRAP, onSpeedTrap, {
          speedKmh,
          targetKmh,
          beatTarget,
          label: track.speedTrap.label || 'SPEED TRAP'
        });
      }
    }

    // Check if racer crossed their next required checkpoint
    const targetCp = cps[r.nextCheckpointIndex];
    if (!targetCp) return;

    const cpDist = targetCp.distanceMeters;
    let crossed = false;

    if (track.isLoop && r.nextCheckpointIndex === 0) {
      // Crossing start/finish line (distance 0) after passing all intermediate sectors
      if (delta > 0 && prevDist > totalLen * 0.75 && curDist < totalLen * 0.25) {
        crossed = true;
      }
    } else if (delta > 0) {
      // Exact forward gate crossing
      if (prevDist < cpDist && curDist >= cpDist) {
        crossed = true;
      }
    }

    if (crossed) {
      r.passedCheckpointsInLap += 1;

      if (track.isLoop) {
        if (r.nextCheckpointIndex === 0) {
          // Completed a full lap
          const lapTime = sessionState.elapsedRaceSeconds - r.lapStartTimeSec;
          const prevBest = r.bestLapSec;
          r.lastLapSec = lapTime;
          if (r.bestLapSec === null || lapTime < r.bestLapSec) {
            r.bestLapSec = lapTime;
          }
          r.lapStartTimeSec = sessionState.elapsedRaceSeconds;
          r.passedCheckpointsInLap = 0;

          if (r.lap >= sessionState.totalLaps) {
            finishRacer(r);
          } else {
            r.lap += 1;
            r.nextCheckpointIndex = 1;
            if (r.isPlayer) {
              const isFinal = r.lap === sessionState.totalLaps;
              const compareLap = prevBest ?? refBestLap;
              if (compareLap !== null && compareLap !== undefined) {
                sessionState.lastSplitDeltaSec = lapTime - compareLap;
                sessionState.lastSplitTimer = 3.2;
              }
              // The lap delta is shown in the split pill, so the toast stays short.
              showToast(isFinal ? 'FINAL LAP' : `LAP ${r.lap} / ${sessionState.totalLaps}`, 2.2);
              emitSessionEvent(GAME_EVENTS.LAP_COMPLETED, onLapCompleted, {
                lap: r.lap,
                lastLapSec: lapTime,
                bestLapSec: r.bestLapSec
              });
            }
          }
        } else {
          if (r.isPlayer) {
            const splitSec = sessionState.elapsedRaceSeconds - r.lapStartTimeSec;
            const prevBestSplit = r.bestSectorSplitsSec[r.nextCheckpointIndex];
            if (prevBestSplit === undefined || splitSec < prevBestSplit) {
              r.bestSectorSplitsSec[r.nextCheckpointIndex] = splitSec;
            }
            const targetLapRef =
              r.bestLapSec ??
              refBestLap ??
              (track.targetTimesSec?.gold ? track.targetTimesSec.gold / Math.max(1, sessionState.totalLaps) : null);
            if (prevBestSplit !== undefined) {
              sessionState.lastSplitDeltaSec = splitSec - prevBestSplit;
              sessionState.lastSplitTimer = 2.6;
            } else if (targetLapRef) {
              const expectedAtGate = targetLapRef * (targetCp.distanceMeters / Math.max(1, totalLen));
              sessionState.lastSplitDeltaSec = splitSec - expectedAtGate;
              sessionState.lastSplitTimer = 2.6;
            }
            const isCleanSec = sessionState.sectorCleanFlag;
            if (isCleanSec) {
              sessionState.cleanSectors += 1;
              if (playerController.addNitro) playerController.addNitro(4);
            }
            sessionState.sectorCleanFlag = true;
            showToast(`SECTOR ${r.nextCheckpointIndex}${isCleanSec ? ' · CLEAN +4% N2O' : ''}`, 1.3);
            emitSessionEvent(GAME_EVENTS.CHECKPOINT_PASSED, onCheckpointPassed, {
              orderIndex: r.nextCheckpointIndex,
              total: numCps,
              isClean: isCleanSec
            });
          }
          r.nextCheckpointIndex = (r.nextCheckpointIndex + 1) % numCps;
        }
      } else {
        // Point-to-point sprint
        if (targetCp.isFinish) {
          finishRacer(r);
        } else {
          if (r.isPlayer) {
            const sprintRef = refBestTime ?? track.targetTimesSec?.gold ?? null;
            if (sprintRef) {
              const frac = r.nextCheckpointIndex / Math.max(1, numCps - 1);
              sessionState.lastSplitDeltaSec = sessionState.elapsedRaceSeconds - sprintRef * frac;
              sessionState.lastSplitTimer = 2.6;
            }
            const isCleanSec = sessionState.sectorCleanFlag;
            if (isCleanSec) {
              sessionState.cleanSectors += 1;
              if (playerController.addNitro) playerController.addNitro(4);
            }
            sessionState.sectorCleanFlag = true;
            showToast(`SECTOR ${r.nextCheckpointIndex} / ${numCps - 1}${isCleanSec ? ' · CLEAN +4% N2O' : ''}`, 1.3);
            emitSessionEvent(GAME_EVENTS.CHECKPOINT_PASSED, onCheckpointPassed, {
              orderIndex: r.nextCheckpointIndex,
              total: numCps,
              isClean: isCleanSec
            });
          }
          r.nextCheckpointIndex = Math.min(numCps - 1, r.nextCheckpointIndex + 1);
        }
      }
    }

    // Compute continuous race progress in meters for accurate live 1st..6th ranking
    if (track.isLoop) {
      // Account for being behind start line right at race launch
      const lapDist = r.passedCheckpointsInLap === 0 && curDist > totalLen * 0.85 ? curDist - totalLen : curDist;
      r.totalProgressMeters = (r.lap - 1) * totalLen + lapDist;
    } else {
      r.totalProgressMeters = curDist;
    }
  }

  function finishRacer(r) {
    if (r.hasFinished) return;
    r.hasFinished = true;
    r.finishTimeSec = sessionState.elapsedRaceSeconds;
    r.totalProgressMeters = sessionState.totalLaps * track.totalLengthMeters + (10000 - r.finishTimeSec);

    if (r.isPlayer && sessionState.raceState === 'RACING') {
      updateRankings();
      sessionState.raceState = 'FINISHING';
      sessionState.finishCelebrationTimer = 1.65;
      const rankStr = r.rank === 1 ? '1ST PLACE' : r.rank <= 3 ? `PODIUM · P${r.rank}` : `FINISHED P${r.rank}`;
      showToast(rankStr, 2.2);
    }
  }

  const _sortedRacers = [...racers];
  const _prevByRank = new Array(racers.length + 1).fill(null);
  const _liveStandings = racers.map((r) => ({
    id: r.id,
    name: r.name,
    isPlayer: r.isPlayer,
    dotColor: r.dotColor,
    rank: r.rank,
    hasFinished: r.hasFinished,
    gapToLeaderSec: 0,
    gapToPlayerSec: 0
  }));

  function compareRacersByProgress(a, b) {
    if (a.hasFinished && b.hasFinished) return a.finishTimeSec - b.finishTimeSec;
    if (a.hasFinished) return -1;
    if (b.hasFinished) return 1;
    return b.totalProgressMeters - a.totalProgressMeters;
  }

  function compareRacersByRank(a, b) {
    return a.rank - b.rank;
  }

  function updateRankings() {
    const prevPlayerRank = sessionState.playerRank;
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      _prevByRank[r.rank] = r;
      _sortedRacers[i] = r;
    }
    _sortedRacers.sort(compareRacersByProgress);
    for (let idx = 0; idx < _sortedRacers.length; idx++) {
      _sortedRacers[idx].rank = idx + 1;
    }
    sessionState.playerRank = racers[0].rank;
    if (
      sessionState.raceState === 'RACING' &&
      sessionState.elapsedRaceSeconds > 1.2 &&
      sessionState.playerRank < prevPlayerRank
    ) {
      const passedRival = _prevByRank[sessionState.playerRank] || null;
      const rivalName = passedRival && !passedRival.isPlayer ? passedRival.name : '';
      const isClean = sessionState.elapsedRaceSeconds - sessionState.lastPlayerCollisionSec > 1.25;
      let usedSlingshot = false;
      if (isClean) {
        sessionState.cleanOvertakes += prevPlayerRank - sessionState.playerRank;
        if (playerController.addNitro) playerController.addNitro(8);
        if (playerController.state?.slingshotReady && playerController.triggerSlingshotBurst) {
          usedSlingshot = playerController.triggerSlingshotBurst();
        }
      }
      emitSessionEvent(GAME_EVENTS.OVERTAKE, onOvertake, {
        newRank: sessionState.playerRank,
        prevRank: prevPlayerRank,
        isClean,
        usedSlingshot,
        rivalName
      });
    }
  }

  function getLiveStandings() {
    for (let i = 0; i < racers.length; i++) {
      _sortedRacers[i] = racers[i];
    }
    _sortedRacers.sort(compareRacersByRank);
    const leader = _sortedRacers[0];
    const player = racers[0];
    const refSpeed = Math.max(38, player.controller.state.speedMps || 48);

    for (let i = 0; i < _sortedRacers.length; i++) {
      const r = _sortedRacers[i];
      let gapToLeaderSec = 0;
      if (r !== leader) {
        if (r.hasFinished && leader.hasFinished) {
          gapToLeaderSec = Math.max(0, r.finishTimeSec - leader.finishTimeSec);
        } else {
          const dMeters = Math.max(0, leader.totalProgressMeters - r.totalProgressMeters);
          gapToLeaderSec = dMeters / refSpeed;
        }
      }
      const deltaToPlayerMeters = r.totalProgressMeters - player.totalProgressMeters;
      const gapToPlayerSec = deltaToPlayerMeters / refSpeed;

      const row = _liveStandings[i];
      row.id = r.id;
      row.name = r.name;
      row.isPlayer = r.isPlayer;
      row.dotColor = r.dotColor;
      row.rank = r.rank;
      row.hasFinished = r.hasFinished;
      row.gapToLeaderSec = gapToLeaderSec;
      row.gapToPlayerSec = gapToPlayerSec;
    }
    return _liveStandings;
  }

  function buildFinishSummary() {
    updateRankings();
    const sorted = [...racers].sort((a, b) => a.rank - b.rank);
    const totalTargetMeters = sessionState.totalLaps * track.totalLengthMeters;
    const player = racers[0];
    const pTime = Math.max(1, player.finishTimeSec ?? sessionState.elapsedRaceSeconds);
    const avgSpeedKmh = Math.round((totalTargetMeters / pTime) * 3.6);

    // Compute monotonically ordered finish times so estimated AI times always respect final rank order
    let prevTimeSec = 0;
    const rows = sorted.map((r, idx) => {
      let estTime = r.finishTimeSec;
      if (estTime === null) {
        const remain = Math.max(0, totalTargetMeters - r.totalProgressMeters);
        const avgSpeed = Math.max(36, Math.min(58, r.controller.state.speedMps || 46));
        estTime = sessionState.elapsedRaceSeconds + remain / avgSpeed;
      }
      if (idx > 0 && estTime <= prevTimeSec + 0.18) {
        estTime = prevTimeSec + 0.34 + idx * 0.09;
      }
      prevTimeSec = estTime;

      const carName = r.carWrapper?.spec?.name || 'GT Racer';
      return {
        id: r.id,
        name: r.name,
        carName,
        dotColor: r.dotColor,
        isPlayer: r.isPlayer,
        rank: r.rank,
        timeSec: estTime,
        gapSec: 0,
        bestLapSec: r.bestLapSec
      };
    });

    const winnerTime = rows[0]?.timeSec ?? sessionState.elapsedRaceSeconds;
    for (const row of rows) {
      row.gapSec = Math.max(0, row.timeSec - winnerTime);
    }

    return {
      trackId: track.id,
      trackName: track.name,
      mode: sessionState.mode,
      difficultyId,
      avgSpeedKmh,
      topSpeedKmh: Math.max(avgSpeedKmh, Math.round(sessionState.maxSpeedKmh)),
      speedTrapBestKmh: sessionState.speedTrapBestKmh,
      speedTrapBeaten: sessionState.speedTrapBeaten,
      playerRank: player.rank,
      totalRacers: racers.length,
      playerTimeSec: player.finishTimeSec ?? sessionState.elapsedRaceSeconds,
      bestLapSec: player.bestLapSec,
      targetGoldSec: track.targetTimesSec?.gold ?? null,
      cleanOvertakes: sessionState.cleanOvertakes,
      nearMisses: sessionState.nearMisses,
      cleanSectors: sessionState.cleanSectors,
      wallHits: sessionState.wallHits,
      driftBoosts: sessionState.driftBoosts,
      perfectLaunch: sessionState.perfectLaunch,
      isVictory: player.rank === 1,
      isPodium: player.rank <= 3,
      recordedGhost:
        sessionState.mode === 'time-attack' && recordedGhostSamples.length >= 2
          ? {
              totalTimeSec: player.finishTimeSec ?? sessionState.elapsedRaceSeconds,
              samples: recordedGhostSamples
            }
          : null,
      standings: rows
    };
  }

  function checkPlayerDrafting() {
    if (racers.length <= 1 || sessionState.elapsedRaceSeconds < 2.4) {
      sessionState.draftingRivalName = '';
      return false;
    }
    const p = racers[0];
    const pPos = p.carWrapper.carPhysicsRoot.position;
    const pst = p.controller.state;
    if (pst.speedMps < 26) {
      sessionState.draftingRivalName = '';
      return false;
    }
    const fwdX = -Math.sin(pst.headingYawRad);
    const fwdZ = -Math.cos(pst.headingYawRad);
    const rightX = Math.cos(pst.headingYawRad);
    const rightZ = -Math.sin(pst.headingYawRad);

    for (let i = 1; i < racers.length; i++) {
      const oPos = racers[i].carWrapper.carPhysicsRoot.position;
      const dx = oPos.x - pPos.x;
      const dz = oPos.z - pPos.z;
      const ahead = dx * fwdX + dz * fwdZ;
      const side = Math.abs(dx * rightX + dz * rightZ);
      if (ahead > 4.5 && ahead < 22.0 && side < 2.2) {
        sessionState.draftingRivalName = racers[i].name;
        return true;
      }
    }
    sessionState.draftingRivalName = '';
    return false;
  }

  function resetPlayerToLastCheckpoint() {
    const p = racers[0];
    const cps = track.checkpoints;
    const startLineDist = track.isLoop ? 0 : cps[0].distanceMeters;

    // Prevent start-line teleport exploit: if still in sector 0 on Lap 1 and near/behind start line, reset to initial grid slot
    if (p.lap === 1 && p.passedCheckpointsInLap === 0 && p.totalProgressMeters < startLineDist + 8.0) {
      p.controller.placeAtTrackDistance(p.initialGridDist, p.initialGridLat);
      p.lastSampleDist = p.initialGridDist;
      showToast('RESET TO GRID', 1.1);
      return;
    }

    const lastIdx = (p.nextCheckpointIndex - 1 + cps.length) % cps.length;
    const cp = cps[lastIdx];
    const bestLat = findClearestResetLane(track, cp.distanceMeters, racers, p);

    p.controller.placeAtTrackDistance(cp.distanceMeters, bestLat);
    p.lastSampleDist = cp.distanceMeters;
    showToast('TRACK RESET', 1.1);
  }

  function computeRolloutSteer(ctrl) {
    const vst = ctrl.state;
    const lookSample = track.getSampleAtDistance(vst.routeDistanceMeters + 16.0);
    const pos = ctrl.carWrapper.carPhysicsRoot.position;
    const desiredYaw = Math.atan2(-(lookSample.position.x - pos.x), -(lookSample.position.z - pos.z));
    let yawErr = desiredYaw - vst.headingYawRad;
    while (yawErr > Math.PI) yawErr -= Math.PI * 2;
    while (yawErr < -Math.PI) yawErr += Math.PI * 2;
    return Math.max(-1, Math.min(1, -yawErr * 2.0));
  }

  function updateFixed(dt, playerInput, { steeringSensitivity = 1.0 } = {}) {
    if (sessionState.toastTimer > 0) {
      sessionState.toastTimer = Math.max(0, sessionState.toastTimer - dt);
    }
    if (sessionState.lastSplitTimer > 0) {
      sessionState.lastSplitTimer = Math.max(0, sessionState.lastSplitTimer - dt);
    }
    if (sessionState.goBannerTimer > 0) {
      sessionState.goBannerTimer = Math.max(0, sessionState.goBannerTimer - dt);
    }

    if (sessionState.raceState === 'COUNTDOWN') {
      sessionState.countdownSeconds = Math.max(0, sessionState.countdownSeconds - dt);
      const ceilInt = Math.ceil(sessionState.countdownSeconds);
      if (ceilInt < sessionState.lastCountdownInt && ceilInt > 0) {
        sessionState.lastCountdownInt = ceilInt;
        emitSessionEvent(GAME_EVENTS.COUNTDOWN_TICK, onCountdownTick, ceilInt);
      }

      // Live engine revving during 3-2-1 countdown so player & grid rivals feel alive
      if (playerController.updateCountdownRev) {
        playerController.updateCountdownRev(dt, playerInput);
      }
      const cdPhase = 3.0 - sessionState.countdownSeconds;
      for (let i = 1; i < racers.length; i++) {
        const rv = racers[i];
        if (rv.controller.updateCountdownRev) {
          const pulse = 0.32 + 0.48 * Math.max(0, Math.sin(cdPhase * (4.2 + i * 0.7) + i * 1.4));
          rv.controller.updateCountdownRev(dt, { throttle: pulse, steer: 0 });
        }
      }

      if (sessionState.countdownSeconds <= 1e-6) {
        sessionState.countdownSeconds = 0;
        sessionState.raceState = 'RACING';
        sessionState.goBannerTimer = 1.0;
        emitSessionEvent(GAME_EVENTS.COUNTDOWN_TICK, onCountdownTick, 0);

        const launchRpm = playerController.state.rpmNorm;
        if (
          launchRpm >= VEHICLE_TUNING_CONFIG.launchSweetSpotMinRpmNorm &&
          launchRpm <= VEHICLE_TUNING_CONFIG.launchSweetSpotMaxRpmNorm
        ) {
          sessionState.perfectLaunch = true;
          if (playerController.triggerLaunchBoost) playerController.triggerLaunchBoost(1.0);
          if (playerController.addNitro) playerController.addNitro(25);
          emitSessionEvent(GAME_EVENTS.PERFECT_LAUNCH, onPerfectLaunch, { launchRpm });
          showToast('PERFECT LAUNCH · +25% N2O', 1.85);
        } else if (
          launchRpm >= VEHICLE_TUNING_CONFIG.launchGoodMinRpmNorm &&
          launchRpm < VEHICLE_TUNING_CONFIG.launchSweetSpotMinRpmNorm
        ) {
          if (playerController.triggerLaunchBoost) playerController.triggerLaunchBoost(0.45);
          if (playerController.addNitro) playerController.addNitro(12);
          showToast('GOOD LAUNCH · +12% N2O', 1.35);
        } else if (launchRpm > VEHICLE_TUNING_CONFIG.launchSweetSpotMaxRpmNorm) {
          if (playerController.triggerLaunchBoost) playerController.triggerLaunchBoost(0.25);
          emitSessionEvent(GAME_EVENTS.OVER_REV_LAUNCH, onOverRevLaunch, { launchRpm });
          showToast('WHEELSPIN', 1.35);
        }
      }
      return;
    }

    if (sessionState.raceState === 'FINISHING') {
      sessionState.elapsedRaceSeconds += dt;
      sessionState.finishCelebrationTimer = Math.max(0, sessionState.finishCelebrationTimer - dt);

      // Smooth victory roll-out along the road without reversing
      const steer = computeRolloutSteer(playerController);
      playerController.updateFixed(dt, {
        throttle: 0,
        brake: 0,
        steer,
        handbrake: playerController.state.speedMps > 8,
        nitro: false
      });

      for (let i = 1; i < racers.length; i++) {
        const r = racers[i];
        if (r.hasFinished) {
          r.controller.updateFixed(dt, {
            throttle: 0,
            brake: 0,
            steer: computeRolloutSteer(r.controller),
            handbrake: r.controller.state.speedMps > 8
          });
        } else {
          r.ai.updateFixed(dt, {
            sampledTrack: track,
            racingLine,
            allRacers: racers,
            selfRacer: r,
            playerRacer: racers[0],
            difficultyId,
            fairRivals: getFairRivals()
          });
          updateRacerCheckpointsAndLaps(r);
        }
      }
      updateRankings();

      if (sessionState.finishCelebrationTimer <= 1e-6) {
        sessionState.finishCelebrationTimer = 0;
        sessionState.raceState = 'FINISHED';
        emitSessionEvent(GAME_EVENTS.RACE_FINISHED, onRaceFinished, buildFinishSummary());
      }
      return;
    }

    if (sessionState.raceState === 'FINISHED') {
      const steer = computeRolloutSteer(playerController);
      playerController.updateFixed(dt, {
        throttle: 0,
        brake: 0,
        steer,
        handbrake: playerController.state.speedMps > 3,
        nitro: false
      });
      return;
    }

    // Active racing
    sessionState.elapsedRaceSeconds += dt;

    const drafting = checkPlayerDrafting();
    playerController.updateFixed(dt, playerInput, { draftingBoost: drafting, steeringSensitivity });
    if (playerController.state.justTriggeredDriftPop > 0) {
      sessionState.driftBoosts += 1;
    }
    const touchingNow = Boolean(playerController.state.isTouchingBoundary);
    if (touchingNow) {
      if (!sessionState.wasTouchingBoundary && sessionState.elapsedRaceSeconds - sessionState.lastPlayerWallHitSec > 0.65) {
        sessionState.wallHits += 1;
      }
      sessionState.lastPlayerWallHitSec = sessionState.elapsedRaceSeconds;
      sessionState.sectorCleanFlag = false;
    }
    sessionState.wasTouchingBoundary = touchingNow;
    if (playerController.state.speedKmh > sessionState.maxSpeedKmh) {
      sessionState.maxSpeedKmh = playerController.state.speedKmh;
    }

    for (let i = 1; i < racers.length; i++) {
      const r = racers[i];
      if (r.hasFinished) {
        r.controller.updateFixed(dt, {
          throttle: 0,
          brake: 0,
          steer: computeRolloutSteer(r.controller),
          handbrake: r.controller.state.speedMps > 8
        });
      } else {
        r.ai.updateFixed(dt, {
          sampledTrack: track,
          racingLine,
          allRacers: racers,
          selfRacer: r,
          playerRacer: racers[0],
          difficultyId,
          fairRivals: getFairRivals()
        });
        const cue = r.ai.aiState?.tacticalCue;
        if (
          cue &&
          sessionState.elapsedRaceSeconds > 4.0 &&
          sessionState.calloutTimer <= 0.05 &&
          sessionState.elapsedRaceSeconds - lastGlobalRivalTacticSec >= 6.0 &&
          sessionState.elapsedRaceSeconds >= (rivalTacticCooldownById.get(r.id) || 0)
        ) {
          lastGlobalRivalTacticSec = sessionState.elapsedRaceSeconds;
          rivalTacticCooldownById.set(r.id, sessionState.elapsedRaceSeconds + 14.0);
          emitSessionEvent(GAME_EVENTS.RIVAL_TACTIC, onRivalTactic, {
            rivalId: r.id,
            rivalName: r.name,
            cue
          });
        }
      }
    }

    // Resolve car-to-car collisions across all 6 vehicles, then re-enforce road boundaries
    const colEvents = resolveCarCollisions(allControllers);
    for (let i = 0; i < allControllers.length; i++) {
      allControllers[i].enforceTrackBoundary();
    }
    if (colEvents.length > 0) {
      const now = sessionState.elapsedRaceSeconds;
      for (const ev of colEvents) {
        if (ev.involvesPlayer) {
          sessionState.lastPlayerCollisionSec = now;
        }
        // A sustained scrape re-collides every step; report it to sparks/audio/shake once per window.
        const pairKey = ev.indexA * racers.length + ev.indexB;
        if (now - (lastCollisionEventSecByPair.get(pairKey) ?? -10) < COLLISION_EVENT_REPEAT_SEC) continue;
        lastCollisionEventSecByPair.set(pairKey, now);
        emitSessionEvent(GAME_EVENTS.COLLISION, onCollision, ev);
      }
    }

    // Check high-speed close passes (near-miss precision bonus)
    if (
      sessionState.elapsedRaceSeconds > 2.2 &&
      sessionState.elapsedRaceSeconds - sessionState.lastPlayerCollisionSec > 1.0 &&
      playerController.state.speedMps > 36.0
    ) {
      const pPos = racers[0].carWrapper.carPhysicsRoot.position;
      const pst = playerController.state;
      const fwdX = -Math.sin(pst.headingYawRad);
      const fwdZ = -Math.cos(pst.headingYawRad);
      const rightX = Math.cos(pst.headingYawRad);
      const rightZ = -Math.sin(pst.headingYawRad);
      for (let i = 1; i < racers.length; i++) {
        const rv = racers[i];
        const cdUntil = nearMissCooldownById.get(rv.id) || 0;
        if (sessionState.elapsedRaceSeconds < cdUntil) continue;
        const oPos = rv.carWrapper.carPhysicsRoot.position;
        const dx = oPos.x - pPos.x;
        const dz = oPos.z - pPos.z;
        const ahead = dx * fwdX + dz * fwdZ;
        const side = Math.abs(dx * rightX + dz * rightZ);
        const relSpd = Math.abs(pst.speedMps - (rv.controller.state.speedMps || 0));
        if (Math.abs(ahead) < 3.6 && side >= 2.65 && side <= 4.65 && relSpd > 6.0) {
          nearMissCooldownById.set(rv.id, sessionState.elapsedRaceSeconds + 4.5);
          sessionState.nearMisses += 1;
          if (playerController.addNitro) playerController.addNitro(5);
          emitSessionEvent(GAME_EVENTS.NEAR_MISS, onNearMiss, {
            rivalName: rv.name,
            speedKmh: Math.round(pst.speedKmh)
          });
        }
      }
    }

    // Update rear/side rival proximity radar for clean wheel-to-wheel awareness
    let proxL = 0;
    let proxR = 0;
    if (sessionState.elapsedRaceSeconds > 1.4) {
      const pPos = racers[0].carWrapper.carPhysicsRoot.position;
      const pst = playerController.state;
      const fwdX = -Math.sin(pst.headingYawRad);
      const fwdZ = -Math.cos(pst.headingYawRad);
      const rightX = Math.cos(pst.headingYawRad);
      const rightZ = -Math.sin(pst.headingYawRad);
      for (let i = 1; i < racers.length; i++) {
        const oPos = racers[i].carWrapper.carPhysicsRoot.position;
        const dx = oPos.x - pPos.x;
        const dz = oPos.z - pPos.z;
        const ahead = dx * fwdX + dz * fwdZ;
        const side = dx * rightX + dz * rightZ;
        if (ahead >= -16.0 && ahead <= 2.2 && Math.abs(side) <= 6.2) {
          const strength = 1.0 - Math.min(1.0, Math.abs(ahead) / 16.0);
          if (side <= 0.35) proxL = Math.max(proxL, strength);
          if (side >= -0.35) proxR = Math.max(proxR, strength);
        }
      }
    }
    sessionState.rivalProxLeft = proxL;
    sessionState.rivalProxRight = proxR;

    // Update checkpoints, laps, and live rankings
    for (let i = 0; i < racers.length; i++) {
      updateRacerCheckpointsAndLaps(racers[i]);
    }
    if (sessionState.mode === 'time-attack' && racers[0]) {
      const pr = racers[0];
      const pPos = pr.carWrapper.carPhysicsRoot.position;
      const pst = pr.controller.state;
      const isFinishingNow = pr.hasFinished;
      if (
        (sessionState.elapsedRaceSeconds >= nextGhostSampleSec && recordedGhostSamples.length < MAX_GHOST_SAMPLES) ||
        isFinishingNow
      ) {
        const sample = {
          t: isFinishingNow ? (pr.finishTimeSec ?? sessionState.elapsedRaceSeconds) : sessionState.elapsedRaceSeconds,
          x: pPos.x,
          y: pPos.y,
          z: pPos.z,
          yaw: pst.headingYawRad,
          pitch: pst.roadPitchRad || 0,
          roll: pst.roadRollRad || 0,
          dist: pst.routeDistanceMeters,
          prog: pr.totalProgressMeters
        };
        if (recordedGhostSamples.length < MAX_GHOST_SAMPLES) {
          recordedGhostSamples.push(sample);
        } else {
          recordedGhostSamples[recordedGhostSamples.length - 1] = sample;
        }
        nextGhostSampleSec = sessionState.elapsedRaceSeconds + GHOST_SAMPLE_INTERVAL_SEC;
      }
    }
    if (sessionState.hasPersonalBestGhost && pbGhost && racers[0]) {
      sampleGhostRecording(pbGhost.samples, sessionState.elapsedRaceSeconds, sessionState.pbGhostPose);
      sessionState.goldGhostDistanceMeters = sessionState.pbGhostPose.dist;
      const ghostTimeAtPlayer = sampleGhostTimeAtProgress(pbGhost.samples, racers[0].totalProgressMeters);
      if (typeof ghostTimeAtPlayer === 'number') {
        sessionState.goldPaceDeltaSec = sessionState.elapsedRaceSeconds - ghostTimeAtPlayer;
      }
    } else if (sessionState.targetGoldSec && racers[0]) {
      const totalTargetMeters = Math.max(1, sessionState.totalLaps * track.totalLengthMeters);
      const startOffset = track.isLoop ? 0 : track.checkpoints[0].distanceMeters;
      const runSpanMeters = Math.max(1, totalTargetMeters - startOffset);
      const ghostProg = Math.max(0, Math.min(1, sessionState.elapsedRaceSeconds / sessionState.targetGoldSec));
      const ghostTotalDist = startOffset + ghostProg * runSpanMeters;
      sessionState.goldGhostDistanceMeters = track.isLoop
        ? ghostTotalDist % track.totalLengthMeters
        : Math.min(track.totalLengthMeters, ghostTotalDist);
      const playerRunMeters = Math.max(0, racers[0].totalProgressMeters - startOffset);
      const progFrac = Math.max(0, Math.min(1, playerRunMeters / runSpanMeters));
      sessionState.goldPaceDeltaSec = sessionState.elapsedRaceSeconds - sessionState.targetGoldSec * progFrac;
    }
    updateRankings();
  }

  return {
    sessionState,
    racers,
    playerRacer: racers[0],
    init: resetRace,
    reset: resetRace,
    resetRace,
    resetPlayerToLastCheckpoint,
    getLiveStandings,
    updateFixed,
    fixedUpdate: updateFixed,
    getTrack: () => track,
    getNextCheckpointIndex: () => racers[0].nextCheckpointIndex
  };
}
