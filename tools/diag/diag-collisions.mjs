// Usage: node tools/diag/diag-collisions.mjs "$(pwd)" [trackId] [rookie|pro|ace]   (classifies car-to-car contacts)
// Classify collision events in the headless race: who hits whom, nose-to-tail vs side, closing speed.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = process.argv[2];
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const THREE = await import(pathToFileURL(path.join(root, 'node_modules/three/build/three.module.js')).href);
const { TRACK_DEFINITIONS } = await imp('src/track/TrackDefinitions.js');
const { buildSampledTrack } = await imp('src/track/TrackSampler.js');
const { CAR_CATALOG } = await imp('src/vehicle/CarCatalog.js');
const { createArcadeVehicleController } = await imp('src/vehicle/ArcadeVehicleController.js');
const { AI_RIVAL_ROSTER } = await imp('src/race/AiPersonalities.js');
const { createAiRivalController } = await imp('src/race/AiRivalController.js');
const { createRaceSessionController } = await imp('src/race/RaceSessionController.js');
const { buildRacingLine } = await imp('src/race/RacingLine.js');

const stub = (spec) => { const r = { position: new THREE.Vector3() }; return { spec, carPhysicsRoot: r, setPose(x, y, z) { r.position.set(x, y, z); }, applyVisualFeedback() {} }; };
const trackId = process.argv[3] || 'redrock-canyon-gp';
const diff = process.argv[4] || 'ace';
const track = buildSampledTrack(TRACK_DEFINITIONS[trackId], { spacingMeters: 2 });
const line = buildRacingLine(track);
const pCar = stub(CAR_CATALOG['apex-v12']);
const pc = createArcadeVehicleController({ carWrapper: pCar, sampledTrack: track, config: CAR_CATALOG['apex-v12'].physics });
const ais = AI_RIVAL_ROSTER.map((p) => { const s = CAR_CATALOG[p.carId]; const c = stub(s); return createAiRivalController({ profile: p, carWrapper: c, vehicleController: createArcadeVehicleController({ carWrapper: c, sampledTrack: track, config: s.physics }) }); });
let cap = {};
const bot = createAiRivalController({ profile: { id: 'ref', skill: 1 / 0.975, aggression: 0.7, preferredOffset: 0, lineBias: 1 }, carWrapper: pCar, vehicleController: { state: pc.state, updateFixed: (_d, i) => { cap = { ...i }; }, placeAtTrackDistance: (...a) => pc.placeAtTrackDistance(...a), getBaseMaxSpeedMps: () => pc.getBaseMaxSpeedMps() } });
const events = [];
const sess = createRaceSessionController({ sampledTrack: track, playerCar: pCar, playerController: pc, aiRivals: ais, onCollision: (ev) => events.push({ ...ev, t: sess.sessionState.elapsedRaceSeconds }) });
sess.resetRace({ difficulty: diff });
bot.reset('ace');
const R = sess.racers;
let steps = 0;
while (sess.sessionState.raceState !== 'FINISHED' && steps++ < 60 * 300) {
  if (sess.sessionState.raceState === 'COUNTDOWN') sess.updateFixed(1 / 60, { throttle: 0.7 });
  else { bot.updateFixed(1 / 60, { sampledTrack: track, racingLine: line, allRacers: R, selfRacer: R[0], playerRacer: null, difficultyId: 'ace' }); sess.updateFixed(1 / 60, cap); }
  // classify events from this step using current positions
  for (const ev of events) {
    if (ev.done) continue; ev.done = true;
    const near = R.map((r) => ({ r, d: Math.hypot(r.carWrapper.carPhysicsRoot.position.x - ev.x, r.carWrapper.carPhysicsRoot.position.z - ev.z) })).sort((a, b) => a.d - b.d).slice(0, 2);
    const [A, B] = near.map((n) => n.r);
    const yaw = A.controller.state.headingYawRad; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const dx = B.carWrapper.carPhysicsRoot.position.x - A.carWrapper.carPhysicsRoot.position.x, dz = B.carWrapper.carPhysicsRoot.position.z - A.carWrapper.carPhysicsRoot.position.z;
    const ahead = dx * fx + dz * fz, side = dx * rx + dz * rz;
    const yawDiff = Math.abs(((B.controller.state.headingYawRad - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    ev.kind = Math.abs(ahead) > Math.abs(side) * 1.5 ? 'nose-tail' : Math.abs(side) > Math.abs(ahead) * 1.5 ? 'side' : 'corner';
    ev.pair = `${A.id}/${B.id}`; ev.ahead = +ahead.toFixed(2); ev.side = +side.toFixed(2); ev.yawDiffDeg = Math.round(yawDiff * 57.3); ev.speed = Math.round(A.controller.state.speedKmh);
  }
}
const byKind = {}; for (const e of events) byKind[e.kind] = (byKind[e.kind] || 0) + 1;
const inStart = events.filter((e) => e.t < 5).length;
console.log(trackId, diff, 'events', events.length, byKind, 'first5s', inStart);
console.log('intensity avg', (events.reduce((a, e) => a + e.intensity, 0) / Math.max(1, events.length)).toFixed(2));
// group bursts: events of same pair within 0.5 s
const bursts = []; for (const e of events) { const b = bursts.find((x) => x.pair === e.pair && e.t - x.tEnd < 0.6); if (b) { b.n++; b.tEnd = e.t; } else bursts.push({ pair: e.pair, t: e.t, tEnd: e.t, n: 1, kind: e.kind, ahead: e.ahead, side: e.side, yaw: e.yawDiffDeg, kmh: e.speed }); }
console.log('distinct contact bursts', bursts.length);
console.table(bursts.slice(0, 25).map((b) => ({ ...b, t: +b.t.toFixed(1), tEnd: +b.tEnd.toFixed(1) })));
