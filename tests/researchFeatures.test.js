import { describe, it, expect } from 'vitest';
import { TRACK_DEFINITIONS, ALL_TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { buildCarvedTerrain } from '../src/world/TerrainBuilder.js';
import { createSaveSystem } from '../src/core/SaveSystem.js';
import { ASSET_MANIFEST, DEFERRED_TOWN_MODEL_KEYS } from '../src/core/AssetManager.js';
import { buildCountdownGoalLine } from '../src/ui/HudController.js';
import { sampleGhostRecording, sampleGhostTimeAtProgress } from '../src/race/RaceSessionController.js';
import { CAR_CATALOG, PLAYABLE_CAR_LIST } from '../src/vehicle/CarCatalog.js';
import { AI_RIVAL_ROSTER } from '../src/race/AiPersonalities.js';
import { createAiRivalController } from '../src/race/AiRivalController.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { buildCarEntity } from '../src/vehicle/CarBuilder.js';
import { buildRacingLine } from '../src/race/RacingLine.js';

describe('Research backlog features & handling tuning', () => {
  it('builds a concise countdown goal line for unlocks, Time Attack, PB, and Cup', () => {
    const gv = TRACK_DEFINITIONS['greenvale-circuit'];
    const lockedGoal = buildCountdownGoalLine({
      trackDef: gv,
      mode: 'race',
      unlockedTracks: ['greenvale-circuit'],
      quickPlayUnlockAll: false
    });
    expect(lockedGoal).toContain('Top 3 unlocks Harbor Town Sprint');
    expect(lockedGoal).toContain('Gold 01:48.00');

    const taGoal = buildCountdownGoalLine({ trackDef: gv, mode: 'time-attack' });
    expect(taGoal).toContain('Gold 01:48.00');
    expect(taGoal).toContain('Silver');

    const taPbGoal = buildCountdownGoalLine({ trackDef: gv, mode: 'time-attack', pbTimeSec: 103.42 });
    expect(taPbGoal).toContain('Beat your best 01:43.42');

    const cupGoal = buildCountdownGoalLine({
      trackDef: gv,
      mode: 'race',
      cupMeta: { round: 1, totalRounds: 3 }
    });
    expect(cupGoal).toContain('25 pts');
  });

  it('interpolates recorded Time Attack PB ghosts smoothly and keeps them session-only', () => {
    const samples = [
      { t: 0, x: 0, y: 2, z: 0, yaw: 0, pitch: 0, roll: 0, dist: 0, prog: 0 },
      { t: 1, x: 10, y: 4, z: -20, yaw: 0.4, pitch: 0.05, roll: -0.02, dist: 22, prog: 22 },
      { t: 2, x: 20, y: 6, z: -40, yaw: 0.8, pitch: 0.1, roll: -0.04, dist: 44, prog: 44 }
    ];
    const mid = sampleGhostRecording(samples, 0.5);
    expect(mid.x).toBeCloseTo(5, 4);
    expect(mid.z).toBeCloseTo(-10, 4);
    expect(mid.yaw).toBeCloseTo(0.2, 4);
    expect(sampleGhostTimeAtProgress(samples, 33)).toBeCloseTo(1.5, 4);

    const storeData = new Map();
    const fakeStorage = {
      getItem: (k) => storeData.get(k) ?? null,
      setItem: (k, v) => storeData.set(k, String(v))
    };
    const save = createSaveSystem(fakeStorage);
    expect(save.setTimeAttackGhost('greenvale-circuit', { totalTimeSec: 105, carId: 'apex-v12', samples })).toBe(true);
    // Slower ghost must not overwrite PB
    expect(save.setTimeAttackGhost('greenvale-circuit', { totalTimeSec: 112, carId: 'apex-v12', samples })).toBe(false);
    expect(save.getTimeAttackGhost('greenvale-circuit').totalTimeSec).toBe(105);
    // Faster ghost overwrites PB
    expect(save.setTimeAttackGhost('greenvale-circuit', { totalTimeSec: 99.5, carId: 'apex-v12', samples })).toBe(true);
    expect(save.getTimeAttackGhost('greenvale-circuit').totalTimeSec).toBe(99.5);
    // Must not persist ghosts into localStorage
    save.save();
    for (const v of storeData.values()) {
      expect(v).not.toContain('timeAttackGhosts');
    }
  });

  it('defines Reverse Greenvale cleanly from forward control points with zero terrain clipping', () => {
    const fwd = TRACK_DEFINITIONS['greenvale-circuit'];
    const rev = TRACK_DEFINITIONS['greenvale-circuit-rev'];
    expect(rev).toBeTruthy();
    expect(ALL_TRACK_LIST.some((t) => t.id === 'greenvale-circuit-rev')).toBe(true);
    expect(rev.controlPoints[0].pos).toEqual(fwd.controlPoints[0].pos);
    expect(rev.controlPoints[1].pos).toEqual(fwd.controlPoints[fwd.controlPoints.length - 1].pos);
    expect(rev.controlPoints[2].bank).toBeCloseTo(-fwd.controlPoints[fwd.controlPoints.length - 2].bank, 6);
    expect(rev.speedTrap.u).toBeCloseTo(1 - fwd.speedTrap.u, 6);

    const sampled = buildSampledTrack(rev, { spacingMeters: 2.0 });
    expect(sampled.totalLengthMeters).toBeGreaterThan(1500);
    const terrain = buildCarvedTerrain(sampled, rev, null);
    for (let i = 0; i < sampled.samples.length; i += 8) {
      const s = sampled.samples[i];
      const h = terrain.getHeightAt(s.position.x, s.position.z);
      expect(h).toBeLessThanOrEqual(s.position.y + 0.08);
    }

    const save = createSaveSystem();
    expect(save.isTrackUnlocked('greenvale-circuit-rev')).toBe(false);
    save.recordRaceResult({ trackId: 'greenvale-circuit', rank: 2, totalTimeSec: 112 });
    expect(save.isTrackUnlocked('harbor-town-sprint')).toBe(true);
    expect(save.isTrackUnlocked('greenvale-circuit-rev')).toBe(true);
  });

  it('defers only valid Harbor Town models and never defers playable cars', () => {
    expect(DEFERRED_TOWN_MODEL_KEYS.length).toBeGreaterThanOrEqual(20);
    const playableModelKeys = new Set(PLAYABLE_CAR_LIST.map((c) => c.modelKey));
    for (const key of DEFERRED_TOWN_MODEL_KEYS) {
      expect(ASSET_MANIFEST.models[key], `Deferred key missing from manifest: ${key}`).toBeTruthy();
      expect(playableModelKeys.has(key)).toBe(false);
    }
  });

  it('sets tacticalCue when defending or draft-seeking against the player', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 2.0 });
    const line = buildRacingLine(track);

    const playerCar = buildCarEntity({ carId: 'apex-v12' });
    const playerCtrl = createArcadeVehicleController({ carWrapper: playerCar, sampledTrack: track, config: CAR_CATALOG['apex-v12'].physics });
    playerCtrl.placeAtTrackDistance(120, 0);
    playerCtrl.state.speedMps = 40;

    const defenderProfile = AI_RIVAL_ROSTER.find((r) => r.defendInside);
    const defCar = buildCarEntity({ carId: defenderProfile.carId });
    const defCtrl = createArcadeVehicleController({ carWrapper: defCar, sampledTrack: track, config: CAR_CATALOG[defenderProfile.carId].physics });
    defCtrl.placeAtTrackDistance(128, 0.5);
    defCtrl.state.speedMps = 40;
    const defAi = createAiRivalController({ profile: defenderProfile, carWrapper: defCar, vehicleController: defCtrl });
    defAi.reset('pro');
    defAi.aiState.launchReactionTimer = 0;

    const drafterProfile = AI_RIVAL_ROSTER.find((r) => r.draftSeek);
    const drfCar = buildCarEntity({ carId: drafterProfile.carId });
    const drfCtrl = createArcadeVehicleController({ carWrapper: drfCar, sampledTrack: track, config: CAR_CATALOG[drafterProfile.carId].physics });
    drfCtrl.placeAtTrackDistance(106, 0.2);
    drfCtrl.state.speedMps = 42;
    const drfAi = createAiRivalController({ profile: drafterProfile, carWrapper: drfCar, vehicleController: drfCtrl });
    drfAi.reset('pro');
    drfAi.aiState.launchReactionTimer = 0;

    const pRacer = { id: 'player', isPlayer: true, carWrapper: playerCar, controller: playerCtrl, totalProgressMeters: 120 };
    const defRacer = { id: defenderProfile.id, isPlayer: false, carWrapper: defCar, controller: defCtrl, totalProgressMeters: 128 };
    const drfRacer = { id: drafterProfile.id, isPlayer: false, carWrapper: drfCar, controller: drfCtrl, totalProgressMeters: 106 };
    const all = [pRacer, defRacer, drfRacer];

    // Give vehicles real forward velocity so speedMps stays > 24 during updateFixed
    defCtrl.state.velocityX = -Math.sin(defCtrl.state.headingYawRad) * 40;
    defCtrl.state.velocityZ = -Math.cos(defCtrl.state.headingYawRad) * 40;
    drfCtrl.state.velocityX = -Math.sin(drfCtrl.state.headingYawRad) * 42;
    drfCtrl.state.velocityZ = -Math.cos(drfCtrl.state.headingYawRad) * 42;

    defAi.updateFixed(1 / 60, { sampledTrack: track, racingLine: line, allRacers: all, selfRacer: defRacer, playerRacer: pRacer });
    expect(defAi.aiState.tacticalCue).toBe('defend');

    drfAi.updateFixed(1 / 60, { sampledTrack: track, racingLine: line, allRacers: all, selfRacer: drfRacer, playerRacer: pRacer });
    expect(drfAi.aiState.tacticalCue).toBe('draft');
  });

  it('gives all 8 cars distinct braking and steering response matched to vehicle class', () => {
    for (const car of PLAYABLE_CAR_LIST) {
      expect(typeof car.physics.serviceBrakeDecelMps2).toBe('number');
      expect(typeof car.physics.steerResponseRate).toBe('number');
    }
    expect(CAR_CATALOG['veloce-strada'].physics.serviceBrakeDecelMps2).toBeGreaterThan(
      CAR_CATALOG['atlas-4x4'].physics.serviceBrakeDecelMps2
    );
    expect(CAR_CATALOG['dune-buggy'].physics.steerResponseRate).toBeGreaterThan(
      CAR_CATALOG['atlas-4x4'].physics.steerResponseRate
    );
  });
});
