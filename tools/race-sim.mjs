// Headless Kestrel Run race simulation.
// Runs the real track, vehicle, AI, collision and race-session code with stub car meshes,
// so handling stats and lap times can be compared before and after a change.
//
// Usage: node tools/race-sim.mjs [--json out.json]
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import * as THREE from 'three';
import { TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { CAR_CATALOG } from '../src/vehicle/CarCatalog.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { AI_RIVAL_ROSTER } from '../src/race/AiPersonalities.js';
import { createAiRivalController } from '../src/race/AiRivalController.js';
import { createRaceSessionController } from '../src/race/RaceSessionController.js';
import { buildRacingLine } from '../src/race/RacingLine.js';

const DT = 1 / 60;
const DIFFICULTIES = ['rookie', 'pro', 'ace'];

// Reference driver for the player car: the game's own AI logic at pace 1.0 with no rubber band.
const REF_PROFILE = { id: 'ref', name: 'Ref', skill: 1 / 0.975, aggression: 0.7, preferredOffset: 0, lineBias: 1.0 };

function stubCar(spec) {
  const carPhysicsRoot = { position: new THREE.Vector3() };
  return {
    spec,
    carPhysicsRoot,
    setPose(x, y, z) {
      carPhysicsRoot.position.set(x, y, z);
    },
    applyVisualFeedback() {}
  };
}

function runRace(trackDef, difficultyId, playerCarId = 'apex-v12') {
  const track = buildSampledTrack(trackDef, { spacingMeters: 2.0 });
  const racingLine = buildRacingLine(track);
  const pSpec = CAR_CATALOG[playerCarId];
  const playerCar = stubCar(pSpec);
  const playerController = createArcadeVehicleController({ carWrapper: playerCar, sampledTrack: track, config: pSpec.physics });

  let aiWallHits = 0;
  const aiRivals = AI_RIVAL_ROSTER.map((profile) => {
    const spec = CAR_CATALOG[profile.carId];
    const car = stubCar(spec);
    const ctrl = createArcadeVehicleController({
      carWrapper: car,
      sampledTrack: track,
      config: spec.physics,
      onBarrierImpact: () => aiWallHits++
    });
    return createAiRivalController({ profile, carWrapper: car, vehicleController: ctrl });
  });

  // The bot writes its input into a proxy instead of stepping the car; the session then steps it.
  let botInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
  const proxy = {
    state: playerController.state,
    updateFixed: (_dt, input) => {
      botInput = { ...input };
    },
    placeAtTrackDistance: (...a) => playerController.placeAtTrackDistance(...a),
    getBaseMaxSpeedMps: () => playerController.getBaseMaxSpeedMps(),
    getMaxYawRateRadPerSec: (v) => playerController.getMaxYawRateRadPerSec?.(v)
  };
  const bot = createAiRivalController({ profile: REF_PROFILE, carWrapper: playerCar, vehicleController: proxy });

  // collisions = events reported to VFX/audio; contacts = distinct touches (same pair, < 0.6 s apart = one contact)
  let collisions = 0;
  let playerCollisions = 0;
  let contacts = 0;
  let playerContacts = 0;
  const lastEventByPair = new Map();
  const session = createRaceSessionController({
    sampledTrack: track,
    playerCar,
    playerController,
    aiRivals,
    onCollision: (ev) => {
      collisions++;
      if (ev.involvesPlayer) playerCollisions++;
      // Identify the pair as the two cars nearest the impact point (works for any resolver version)
      const near = session.racers
        .map((r, idx) => ({ idx, d: Math.hypot(r.carWrapper.carPhysicsRoot.position.x - ev.x, r.carWrapper.carPhysicsRoot.position.z - ev.z) }))
        .sort((p, q) => p.d - q.d);
      const key = [near[0].idx, near[1].idx].sort().join('/');
      const t = session.sessionState.elapsedRaceSeconds;
      if (t - (lastEventByPair.get(key) ?? -10) > 0.6) {
        contacts++;
        if (ev.involvesPlayer) playerContacts++;
      }
      lastEventByPair.set(key, t);
    }
  });
  session.resetRace({ difficulty: difficultyId });
  bot.reset('ace');

  const racers = session.racers;
  const st = session.sessionState;
  const spreadSamples = [];
  let steps = 0;
  while (st.raceState !== 'FINISHED' && steps < 60 * 400) {
    if (st.raceState === 'COUNTDOWN') {
      session.updateFixed(DT, { throttle: 0.7, brake: 0, steer: 0, handbrake: false, nitro: false });
    } else {
      bot.updateFixed(DT, { sampledTrack: track, racingLine, allRacers: racers, selfRacer: racers[0], playerRacer: null, difficultyId: 'ace' });
      session.updateFixed(DT, botInput);
    }
    if (st.raceState === 'RACING' && steps % 60 === 0) {
      const prog = racers.map((r) => r.totalProgressMeters);
      spreadSamples.push(Math.max(...prog) - Math.min(...prog));
    }
    steps++;
  }

  // Keep driving unfinished rivals so every car gets a real finish time.
  const finishDist = track.isLoop
    ? st.totalLaps * track.totalLengthMeters
    : track.checkpoints.find((c) => c.isFinish).distanceMeters;
  let extra = 0;
  while (racers.some((r) => !r.hasFinished) && extra < 60 * 120) {
    st.elapsedRaceSeconds += DT;
    for (let i = 1; i < racers.length; i++) {
      const r = racers[i];
      if (r.hasFinished) continue;
      r.ai.updateFixed(DT, { sampledTrack: track, racingLine, allRacers: racers, selfRacer: r, playerRacer: racers[0], difficultyId });
      const d = r.controller.state.routeDistanceMeters;
      if (r._acc === undefined) {
        r._acc = r.totalProgressMeters;
        r._lastD = d;
      }
      let delta = d - r._lastD;
      if (track.isLoop && delta < -track.totalLengthMeters / 2) delta += track.totalLengthMeters;
      r._lastD = d;
      r._acc += Math.max(0, delta);
      if (r._acc >= finishDist) {
        r.hasFinished = true;
        r.finishTimeSec = st.elapsedRaceSeconds;
      }
    }
    extra++;
  }

  const p = racers[0];
  const finishOrder = [...racers].sort((a, b) => (a.finishTimeSec ?? 1e9) - (b.finishTimeSec ?? 1e9));
  const aiTimes = racers.slice(1).map((r) => r.finishTimeSec ?? NaN);
  const avgSpread = spreadSamples.reduce((a, b) => a + b, 0) / Math.max(1, spreadSamples.length);
  return {
    track: trackDef.id,
    difficulty: difficultyId,
    gold: trackDef.targetTimesSec.gold,
    refBotTimeSec: +(p.finishTimeSec ?? NaN).toFixed(2),
    refBotBestLapSec: p.bestLapSec ? +p.bestLapSec.toFixed(2) : null,
    refBotRank: finishOrder.indexOf(p) + 1,
    aiFastestSec: +Math.min(...aiTimes).toFixed(2),
    aiSlowestSec: +Math.max(...aiTimes).toFixed(2),
    avgFieldSpreadM: Math.round(avgSpread),
    collisions,
    playerCollisions,
    contacts,
    playerContacts,
    refBotWallHits: st.wallHits,
    aiWallHits
  };
}

function handling(carId) {
  const spec = CAR_CATALOG[carId];
  const make = () => createArcadeVehicleController({ carWrapper: stubCar(spec), sampledTrack: null, config: spec.physics });
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

  // Straight-line acceleration and top speed
  const c = make();
  let t = 0;
  let t100 = null;
  let t200 = null;
  while (t < 30) {
    c.updateFixed(DT, { throttle: 1 });
    t += DT;
    if (t100 === null && c.state.speedKmh >= 100) t100 = t;
    if (t200 === null && c.state.speedKmh >= 200) t200 = t;
  }

  // Braking 100 -> 0 km/h
  const c2 = make();
  while (c2.state.speedKmh < 100) c2.updateFixed(DT, { throttle: 1 });
  const p0 = c2.carWrapper.carPhysicsRoot.position.clone();
  let bt = 0;
  while (c2.state.speedMps > 0.7 && bt < 10) {
    c2.updateFixed(DT, { brake: 1 });
    bt += DT;
  }
  const brakeDist = c2.carWrapper.carPhysicsRoot.position.distanceTo(p0);

  // Steady full-lock turn at ~120 km/h
  const c3 = make();
  while (c3.state.speedKmh < 120) c3.updateFixed(DT, { throttle: 1 });
  const yawRates = [];
  const latAcc = [];
  for (let i = 0; i < 180; i++) {
    c3.updateFixed(DT, { throttle: c3.state.speedKmh < 120 ? 1 : 0.35, steer: 1 });
    if (i > 90) {
      yawRates.push(Math.abs(c3.state.yawRateRadPerSec));
      latAcc.push(Math.abs(c3.state.yawRateRadPerSec) * c3.state.speedMps);
    }
  }

  // Steering response: time to reach 90% of the steady yaw rate
  const c4 = make();
  while (c4.state.speedKmh < 120) c4.updateFixed(DT, { throttle: 1 });
  const target = avg(yawRates) * 0.9;
  let tr = 0;
  while (Math.abs(c4.state.yawRateRadPerSec) < target && tr < 2) {
    c4.updateFixed(DT, { throttle: 0.35, steer: 1 });
    tr += DT;
  }

  return {
    car: carId,
    zeroTo100s: +t100.toFixed(2),
    zeroTo200s: t200 ? +t200.toFixed(2) : null,
    topSpeedKmh: Math.round(c.state.speedKmh),
    brake100to0m: +brakeDist.toFixed(1),
    yawRate120Deg: +(avg(yawRates) * 57.3).toFixed(1),
    latG120: +(avg(latAcc) / 9.81).toFixed(2),
    steerTo90pctMs: Math.round(tr * 1000)
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1]);
if (isMain) {
  const jsonIdx = process.argv.indexOf('--json');
  const handlingRows = Object.keys(CAR_CATALOG).map(handling);
  const raceRows = [];
  for (const def of TRACK_LIST) for (const d of DIFFICULTIES) raceRows.push(runRace(def, d));
  console.table(handlingRows);
  console.table(raceRows);
  if (jsonIdx > 0) {
    fs.writeFileSync(process.argv[jsonIdx + 1], JSON.stringify({ handling: handlingRows, races: raceRows }, null, 2));
  }
}

export { runRace, handling };
