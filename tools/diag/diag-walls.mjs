// Usage: node tools/diag/diag-walls.mjs "$(pwd)"   (prints every AI barrier impact with the AI state at that moment)
// Log the AI's situation at every barrier impact across all 9 races.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = process.argv[2];
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const THREE = await import(pathToFileURL(path.join(root, 'node_modules/three/build/three.module.js')).href);
const { TRACK_LIST } = await imp('src/track/TrackDefinitions.js');
const { buildSampledTrack } = await imp('src/track/TrackSampler.js');
const { CAR_CATALOG } = await imp('src/vehicle/CarCatalog.js');
const { createArcadeVehicleController } = await imp('src/vehicle/ArcadeVehicleController.js');
const { AI_RIVAL_ROSTER } = await imp('src/race/AiPersonalities.js');
const { createAiRivalController } = await imp('src/race/AiRivalController.js');
const { createRaceSessionController } = await imp('src/race/RaceSessionController.js');
const { buildRacingLine } = await imp('src/race/RacingLine.js');

const stub = (spec) => { const r = { position: new THREE.Vector3() }; return { spec, carPhysicsRoot: r, setPose(x, y, z) { r.position.set(x, y, z); }, applyVisualFeedback() {} }; };
const all = [];
for (const def of TRACK_LIST) for (const diff of ['rookie', 'pro', 'ace']) {
  const track = buildSampledTrack(def, { spacingMeters: 2 });
  const line = buildRacingLine(track);
  const pCar = stub(CAR_CATALOG['apex-v12']);
  const pc = createArcadeVehicleController({ carWrapper: pCar, sampledTrack: track, config: CAR_CATALOG['apex-v12'].physics });
  let sess;
  const ais = AI_RIVAL_ROSTER.map((p) => {
    const s = CAR_CATALOG[p.carId]; const c = stub(s);
    let ai;
    const ctrl = createArcadeVehicleController({ carWrapper: c, sampledTrack: track, config: s.physics, onBarrierImpact: (ev) => {
      const st = ctrl.state; const smp = track.samples[st.sampleIndex % track.samples.length];
      const halfW = smp.widthMeters / 2;
      all.push({ track: def.id.split('-')[0], diff, ai: p.id, t: +sess.sessionState.elapsedRaceSeconds.toFixed(1), beh: ai.aiState.behaviorState,
        lat: +st.lateralOffsetMeters.toFixed(1), tgtLane: +ai.aiState.dynamicOffset.toFixed(1), halfW: +halfW.toFixed(1),
        drift: st.isDrifting, kmh: Math.round(st.speedKmh), tgtKmh: Math.round(ai.aiState.targetSpeedMps * 3.6), lineKmh: Math.round(line.targetSpeedsMps[st.sampleIndex % track.samples.length] * 3.6),
        curv: +(smp.curvature * 1000).toFixed(1), intensity: +ev.intensity.toFixed(2) });
    } });
    ai = createAiRivalController({ profile: p, carWrapper: c, vehicleController: ctrl });
    return ai;
  });
  let cap = {};
  const bot = createAiRivalController({ profile: { id: 'ref', skill: 1 / 0.975, aggression: 0.7, preferredOffset: 0, lineBias: 1 }, carWrapper: pCar, vehicleController: { state: pc.state, updateFixed: (_d, i) => { cap = { ...i }; }, placeAtTrackDistance: (...a) => pc.placeAtTrackDistance(...a), getBaseMaxSpeedMps: () => pc.getBaseMaxSpeedMps() } });
  sess = createRaceSessionController({ sampledTrack: track, playerCar: pCar, playerController: pc, aiRivals: ais });
  sess.resetRace({ difficulty: diff }); bot.reset('ace');
  const R = sess.racers; let steps = 0;
  while (sess.sessionState.raceState !== 'FINISHED' && steps++ < 60 * 300) {
    if (sess.sessionState.raceState === 'COUNTDOWN') sess.updateFixed(1 / 60, { throttle: 0.7 });
    else { bot.updateFixed(1 / 60, { sampledTrack: track, racingLine: line, allRacers: R, selfRacer: R[0], playerRacer: null, difficultyId: 'ace' }); sess.updateFixed(1 / 60, cap); }
  }
}
const count = (f) => { const m = {}; for (const e of all) { const k = f(e); m[k] = (m[k] || 0) + 1; } return m; };
console.log('total', all.length);
console.log('by behaviour', count((e) => e.beh));
console.log('drifting', count((e) => e.drift));
console.log('target lane beyond 0.43*W?', count((e) => Math.abs(e.tgtLane) > e.halfW * 0.86 - 0.01));
console.log('over line speed', count((e) => (e.kmh > e.lineKmh + 5 ? 'faster than line' : 'at/below line')));
console.log('by ai', count((e) => e.ai));
console.log('by track/diff', count((e) => e.track + '/' + e.diff));
console.log('outside lane side matches impact side (wide exit)', count((e) => Math.sign(e.lat) === Math.sign(e.curv) ? 'outside of corner' : 'inside/straight'));
console.table(all.slice(0, 30));
