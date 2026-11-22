import { buildRacingLine } from './RacingLine.js';
import { resolveCarCollisions } from '../physics/CollisionSystem.js';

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
  onCountdownTick = null,
  onCheckpointPassed = null,
  onLapCompleted = null,
  onCollision = null,
  onRaceFinished = null
}) {
  let track = sampledTrack;
  let racingLine = buildRacingLine(track);
  let difficultyId = 'pro';

  const sessionState = {
    raceState: 'COUNTDOWN', // 'COUNTDOWN' | 'RACING' | 'FINISHED'
    countdownSeconds: 3.0,
    lastCountdownInt: 4,
    goBannerTimer: 0,
    elapsedRaceSeconds: 0,
    totalLaps: track.laps || 1,
    isLoop: track.isLoop,
    playerRank: 1,
    totalRacers: 1 + aiRivals.length,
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
      nextCheckpointIndex: 1, // CP 0 is start line; next required is CP 1
      passedCheckpointsInLap: 0,
      lastSampleDist: 0,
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
    // 2x3 staggered motorsport grid behind start line (row spacing 7.5 m, lateral ±2.7 m)
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2; // 0 = left, 1 = right
    const startLineDist = track.isLoop ? 0 : track.checkpoints[0].distanceMeters;
    const staggerBack = 6.0 + row * 8.0 + col * 2.5;
    const dist = track.isLoop
      ? ((startLineDist - staggerBack) % track.totalLengthMeters + track.totalLengthMeters) %
        track.totalLengthMeters
      : Math.max(4, startLineDist - staggerBack);
    const lat = col === 0 ? -2.7 : 2.7;
    return { dist, lat, gridOffsetMeters: -staggerBack };
  }

  function resetRace({ newTrack = null, difficulty = difficultyId, skipCountdown = false } = {}) {
    if (newTrack) {
      track = newTrack;
      racingLine = buildRacingLine(track);
      for (const r of racers) {
        r.controller.setTrack(track);
      }
    }
    difficultyId = difficulty;

    sessionState.raceState = skipCountdown ? 'RACING' : 'COUNTDOWN';
    sessionState.countdownSeconds = skipCountdown ? 0 : 3.0;
    sessionState.lastCountdownInt = 4;
    sessionState.goBannerTimer = skipCountdown ? 0.9 : 0;
    sessionState.elapsedRaceSeconds = 0;
    sessionState.totalLaps = track.laps || 1;
    sessionState.isLoop = track.isLoop;
    sessionState.toastText = '';
    sessionState.toastTimer = 0;

    // Place AI in slots 0, 1, 2, 4, 5 and Player in slot 3 (P4 — thrilling immediate action!)
    const slotOrder = [3, 0, 1, 2, 4, 5];

    racers.forEach((r, idx) => {
      const slot = getGridSlot(slotOrder[idx] ?? idx);
      r.controller.placeAtTrackDistance(slot.dist, slot.lat);
      r.controller.resetNitro(100);
      if (r.ai) r.ai.reset();

      r.lap = 1;
      r.lapStartTimeSec = 0;
      r.bestLapSec = null;
      r.lastLapSec = null;
      r.nextCheckpointIndex = 1;
      r.passedCheckpointsInLap = 0;
      r.lastSampleDist = slot.dist;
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

    // Check if racer crossed their next required checkpoint
    const targetCp = cps[r.nextCheckpointIndex];
    if (!targetCp) return;

    const cpDist = targetCp.distanceMeters;
    let crossed = false;

    if (track.isLoop && r.nextCheckpointIndex === 0) {
      // Crossing start/finish line (distance 0) after passing all intermediate sectors!
      if (delta > 0 && prevDist > totalLen * 0.75 && curDist < totalLen * 0.25) {
        crossed = true;
      }
    } else if (delta > 0) {
      // Normal forward crossing
      if (prevDist < cpDist && curDist >= cpDist) {
        crossed = true;
      } else if (Math.abs(curDist - cpDist) < 12 && prevDist <= cpDist + 4) {
        crossed = true;
      }
    }

    if (crossed) {
      r.passedCheckpointsInLap += 1;

      if (track.isLoop) {
        if (r.nextCheckpointIndex === 0) {
          // Completed a full lap!
          const lapTime = sessionState.elapsedRaceSeconds - r.lapStartTimeSec;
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
              showToast(isFinal ? 'FINAL LAP!' : `LAP ${r.lap} / ${sessionState.totalLaps}`, 2.4);
              if (onLapCompleted) onLapCompleted({ lap: r.lap, lastLapSec: lapTime, bestLapSec: r.bestLapSec });
            }
          }
        } else {
          if (r.isPlayer && onCheckpointPassed) {
            onCheckpointPassed({ orderIndex: r.nextCheckpointIndex, total: numCps });
          }
          r.nextCheckpointIndex = (r.nextCheckpointIndex + 1) % numCps;
        }
      } else {
        // Point-to-point sprint
        if (targetCp.isFinish) {
          finishRacer(r);
        } else {
          if (r.isPlayer) {
            showToast(`SECTOR ${r.nextCheckpointIndex} / ${numCps - 1}`, 1.3);
            if (onCheckpointPassed) onCheckpointPassed({ orderIndex: r.nextCheckpointIndex, total: numCps });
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

    if (r.isPlayer && sessionState.raceState !== 'FINISHED') {
      sessionState.raceState = 'FINISHED';
      updateRankings();
      if (onRaceFinished) {
        onRaceFinished(buildFinishSummary());
      }
    }
  }

  function updateRankings() {
    const sorted = [...racers].sort((a, b) => {
      if (a.hasFinished && b.hasFinished) return a.finishTimeSec - b.finishTimeSec;
      if (a.hasFinished) return -1;
      if (b.hasFinished) return 1;
      return b.totalProgressMeters - a.totalProgressMeters;
    });
    sorted.forEach((r, idx) => {
      r.rank = idx + 1;
    });
    sessionState.playerRank = racers[0].rank;
  }

  function buildFinishSummary() {
    updateRankings();
    const sorted = [...racers].sort((a, b) => a.rank - b.rank);
    const totalTargetMeters = sessionState.totalLaps * track.totalLengthMeters;
    const player = racers[0];
    const winnerTime = sorted[0].finishTimeSec ?? sessionState.elapsedRaceSeconds;

    return {
      trackId: track.id,
      trackName: track.name,
      playerRank: player.rank,
      totalRacers: racers.length,
      playerTimeSec: player.finishTimeSec ?? sessionState.elapsedRaceSeconds,
      bestLapSec: player.bestLapSec,
      isVictory: player.rank === 1,
      isPodium: player.rank <= 3,
      standings: sorted.map((r) => {
        // Estimate clean finish time for AI still on track
        let estTime = r.finishTimeSec;
        if (estTime === null) {
          const remain = Math.max(0, totalTargetMeters - r.totalProgressMeters);
          const avgSpeed = Math.max(30, r.controller.state.speedMps || 42);
          estTime = sessionState.elapsedRaceSeconds + remain / avgSpeed;
        }
        return {
          id: r.id,
          name: r.name,
          isPlayer: r.isPlayer,
          rank: r.rank,
          timeSec: estTime,
          gapSec: Math.max(0, estTime - winnerTime),
          bestLapSec: r.bestLapSec
        };
      })
    };
  }

  function checkPlayerDrafting() {
    const p = racers[0];
    const pPos = p.carWrapper.carPhysicsRoot.position;
    const pst = p.controller.state;
    if (pst.speedMps < 26) return false;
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
        return true;
      }
    }
    return false;
  }

  function resetPlayerToLastCheckpoint() {
    const p = racers[0];
    const cps = track.checkpoints;
    const lastIdx = (p.nextCheckpointIndex - 1 + cps.length) % cps.length;
    const cp = cps[lastIdx];
    p.controller.placeAtTrackDistance(cp.distanceMeters, 0);
    p.lastSampleDist = cp.distanceMeters;
  }

  function updateFixed(dt, playerInput) {
    if (sessionState.toastTimer > 0) {
      sessionState.toastTimer = Math.max(0, sessionState.toastTimer - dt);
    }
    if (sessionState.goBannerTimer > 0) {
      sessionState.goBannerTimer = Math.max(0, sessionState.goBannerTimer - dt);
    }

    if (sessionState.raceState === 'COUNTDOWN') {
      sessionState.countdownSeconds = Math.max(0, sessionState.countdownSeconds - dt);
      const ceilInt = Math.ceil(sessionState.countdownSeconds);
      if (ceilInt < sessionState.lastCountdownInt && ceilInt > 0) {
        sessionState.lastCountdownInt = ceilInt;
        if (onCountdownTick) onCountdownTick(ceilInt);
      }
      // Allow player to rev engine during countdown without moving
      if (sessionState.countdownSeconds <= 0) {
        sessionState.raceState = 'RACING';
        sessionState.goBannerTimer = 1.0;
        if (onCountdownTick) onCountdownTick(0);
      }
      return;
    }

    if (sessionState.raceState === 'FINISHED') {
      // Gentle coast/autopilot roll-out after finish line
      playerController.updateFixed(dt, { throttle: 0, brake: 0.45, steer: 0, handbrake: false, nitro: false });
      return;
    }

    // Active racing
    sessionState.elapsedRaceSeconds += dt;

    const drafting = checkPlayerDrafting();
    playerController.updateFixed(dt, playerInput, { draftingBoost: drafting });

    for (let i = 1; i < racers.length; i++) {
      const r = racers[i];
      if (r.hasFinished) {
        r.controller.updateFixed(dt, { throttle: 0, brake: 0.4, steer: 0 });
      } else {
        r.ai.updateFixed(dt, {
          sampledTrack: track,
          racingLine,
          allRacers: racers,
          selfRacer: r,
          playerRacer: racers[0],
          difficultyId
        });
      }
    }

    // Resolve car-to-car collisions across all 6 vehicles
    const colEvents = resolveCarCollisions(allControllers);
    if (onCollision && colEvents.length > 0) {
      for (const ev of colEvents) onCollision(ev);
    }

    // Update checkpoints, laps, and live rankings
    for (let i = 0; i < racers.length; i++) {
      updateRacerCheckpointsAndLaps(racers[i]);
    }
    updateRankings();
  }

  return {
    sessionState,
    racers,
    playerRacer: racers[0],
    resetRace,
    resetPlayerToLastCheckpoint,
    updateFixed,
    getTrack: () => track,
    getNextCheckpointIndex: () => racers[0].nextCheckpointIndex
  };
}
