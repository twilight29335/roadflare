import { describe, it, expect } from 'vitest';
import { computeRubberBand } from '../src/race/AiRivalController.js';
import { AI_DIFFICULTY_LEVELS } from '../src/race/AiPersonalities.js';
import { createSaveSystem } from '../src/core/SaveSystem.js';
import { createAiRivalController } from '../src/race/AiRivalController.js';
import { AI_RIVAL_ROSTER } from '../src/race/AiPersonalities.js';
import { createRaceSessionController } from '../src/race/RaceSessionController.js';
import { TRACK_DEFINITIONS } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { buildCarEntity } from '../src/vehicle/CarBuilder.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';

function runRaceRecordingFairFlag(getFairRivals) {
  const track = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 4.0 });
  const playerCar = buildCarEntity({ carId: 'apex-v12' });
  const playerController = createArcadeVehicleController({ carWrapper: playerCar, sampledTrack: track });
  const seen = [];
  const aiRivals = AI_RIVAL_ROSTER.map((profile) => {
    const rCar = buildCarEntity({ carId: profile.carId, overrideColorHex: profile.paintHex });
    const rCtrl = createArcadeVehicleController({ carWrapper: rCar, sampledTrack: track });
    const ai = createAiRivalController({ profile, carWrapper: rCar, vehicleController: rCtrl });
    const update = ai.updateFixed;
    ai.updateFixed = (dt, opts) => {
      seen.push(opts.fairRivals);
      return update(dt, opts);
    };
    return ai;
  });
  const session = createRaceSessionController({
    sampledTrack: track,
    playerCar,
    playerController,
    aiRivals,
    ...(getFairRivals ? { getFairRivals } : {})
  });
  session.resetRace({ skipCountdown: true });
  for (let i = 0; i < 30; i++) session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
  return seen;
}

const levels = Object.values(AI_DIFFICULTY_LEVELS);

describe('Fair Rivals', () => {
  it('never speeds a trailing rival past its normal pace when on', () => {
    for (const diff of levels) {
      for (const gap of [-41, -80, -130, -500]) {
        expect(computeRubberBand(gap, diff, true)).toBe(1.0);
      }
    }
  });

  it('keeps the old catch-up when off', () => {
    for (const diff of levels) {
      expect(computeRubberBand(-130, diff, false)).toBeCloseTo(1.0 + diff.rubberBandUp, 6);
    }
  });

  it('still eases off rivals far ahead of the player either way', () => {
    for (const diff of levels) {
      for (const fair of [true, false]) {
        expect(computeRubberBand(120, diff, fair)).toBeCloseTo(1.0 - diff.rubberBandDown, 6);
        expect(computeRubberBand(0, diff, fair)).toBe(1.0);
      }
    }
  });

  it('passes the setting from the race session to every rival', () => {
    const byDefault = runRaceRecordingFairFlag(null);
    expect(byDefault.length).toBeGreaterThan(0);
    expect(byDefault.every((v) => v === true)).toBe(true);
    const off = runRaceRecordingFairFlag(() => false);
    expect(off.length).toBeGreaterThan(0);
    expect(off.every((v) => v === false)).toBe(true);
  });

  it('defaults to on and remembers the setting', () => {
    const mem = new Map();
    const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    const save = createSaveSystem(store);
    expect(save.data.settings.fairRivals).toBe(true);
    save.updateSettings({ fairRivals: false });
    expect(createSaveSystem(store).data.settings.fairRivals).toBe(false);
    save.updateSettings({ fairRivals: 'yes' });
    expect(createSaveSystem(store).data.settings.fairRivals).toBe(true);
  });
});
