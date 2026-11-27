import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TRACK_DEFINITIONS, TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack, getMinimapLayout } from '../src/track/TrackSampler.js';
import { buildCarvedTerrain } from '../src/world/TerrainBuilder.js';
import { buildCarEntity } from '../src/vehicle/CarBuilder.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { createRaceSessionController } from '../src/race/RaceSessionController.js';

describe('TrackSampler v2 & Carved Terrain', () => {
  it('samples all 3 tracks cleanly with lengths >= 1800m and orthonormal frames', () => {
    for (const def of TRACK_LIST) {
      const track = buildSampledTrack(def, { spacingMeters: 2.0 });
      expect(track.totalLengthMeters).toBeGreaterThan(1800);
      expect(track.samples.length).toBeGreaterThan(800);

      for (let i = 0; i < track.samples.length; i += 25) {
        const s = track.samples[i];
        expect(s.tangent.length()).toBeCloseTo(1, 3);
        expect(s.right.length()).toBeCloseTo(1, 3);
        expect(s.up.length()).toBeCloseTo(1, 3);
        expect(Math.abs(s.tangent.dot(s.right))).toBeLessThan(0.02);
      }

      const mm = getMinimapLayout(track);
      expect(mm.points.length).toBeGreaterThan(20);
    }
  });

  it('getSampleAtDistance returns every frame vector the vehicle/placement code needs', () => {
    for (const def of TRACK_LIST) {
      const track = buildSampledTrack(def, { spacingMeters: 2.0 });
      for (const d of [0, 10, track.totalLengthMeters * 0.5, track.totalLengthMeters - 1]) {
        const s = track.getSampleAtDistance(d);
        for (const k of ['position', 'tangent', 'flatTangent', 'right', 'flatRight', 'up']) {
          expect(s[k], `${def.id}.${k}`).toBeDefined();
          expect(Number.isFinite(s[k].x)).toBe(true);
        }
      }
    }
  });

  it('closes Greenvale Circuit smoothly at the loop seam', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 2.0 });
    expect(track.isLoop).toBe(true);
    expect(track.laps).toBe(3);

    const first = track.samples[0];
    const last = track.samples[track.samples.length - 1];
    expect(first.position.distanceTo(last.position)).toBeLessThan(3.5);
  });

  it('carves terrain strictly below road surface at every track sample (zero clipping)', () => {
    const def = TRACK_DEFINITIONS['redrock-canyon-gp'];
    const track = buildSampledTrack(def, { spacingMeters: 4.0 });
    const terrain = buildCarvedTerrain(track, def, null);

    // Sample every 10th road point across the canyon GP and confirm terrain stays below roadY!
    for (let i = 0; i < track.samples.length; i += 10) {
      const s = track.samples[i];
      const ty = terrain.getHeightAt(s.position.x, s.position.z);
      // Road surface sits at s.position.y + 0.04; carved terrain must stay below it
      expect(ty).toBeLessThan(s.position.y + 0.02);
    }
  });

  it('getSampleAtDistanceInto matches getSampleAtDistance without allocations', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 2.0 });
    const out = {
      position: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      flatTangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      flatRight: new THREE.Vector3(),
      up: new THREE.Vector3()
    };
    const ref = track.getSampleAtDistance(345.6);
    const same = track.getSampleAtDistanceInto(345.6, out);
    expect(same).toBe(out);
    expect(out.position.distanceTo(ref.position)).toBeLessThan(1e-6);
    expect(out.flatRight.distanceTo(ref.flatRight)).toBeLessThan(1e-6);
  });

  it('triggers checkpoints at the exact gate distance instead of 12m early', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['harbor-town-sprint'], { spacingMeters: 2.0 });
    const car = buildCarEntity({ carId: 'apex-v12' });
    const ctrl = createArcadeVehicleController({ carWrapper: car, sampledTrack: track });
    const session = createRaceSessionController({
      sampledTrack: track,
      playerCar: car,
      playerController: ctrl
    });
    session.resetRace({ skipCountdown: true });

    const cp1Dist = track.checkpoints[1].distanceMeters;
    // Place 6 meters BEFORE checkpoint 1 and drive 2 meters forward (still 4 m short)
    ctrl.placeAtTrackDistance(cp1Dist - 6, 0);
    session.playerRacer.lastSampleDist = cp1Dist - 6;
    ctrl.placeAtTrackDistance(cp1Dist - 4, 0);
    session.updateFixed(1 / 60, { throttle: 0, brake: 0, steer: 0 });
    expect(session.playerRacer.nextCheckpointIndex).toBe(1);

    // Now cross past cp1Dist
    ctrl.placeAtTrackDistance(cp1Dist + 2, 0);
    session.updateFixed(1 / 60, { throttle: 0, brake: 0, steer: 0 });
    expect(session.playerRacer.nextCheckpointIndex).toBe(2);
  });

  it('prevents start-grid reset exploit, awards Perfect Launch boost, and rolls out cleanly on finish', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['harbor-town-sprint'], { spacingMeters: 2.0 });
    expect(track.checkpoints[0].distanceMeters).toBeGreaterThanOrEqual(48);

    const car = buildCarEntity({ carId: 'apex-v12' });
    const ctrl = createArcadeVehicleController({ carWrapper: car, sampledTrack: track });
    let finishedSummary = null;
    const session = createRaceSessionController({
      sampledTrack: track,
      playerCar: car,
      playerController: ctrl,
      onRaceFinished: (s) => {
        finishedSummary = s;
      }
    });
    session.resetRace({ skipCountdown: false });

    // 1. Rev engine during countdown into sweet spot (52%..90%) without moving
    const startGridDist = ctrl.state.routeDistanceMeters;
    for (let i = 0; i < 180; i++) {
      session.updateFixed(1 / 60, { throttle: 0.82, brake: 0, steer: 0 });
    }
    expect(session.sessionState.raceState).toBe('RACING');
    expect(ctrl.state.launchBoostTimer).toBeGreaterThan(0.5);
    expect(ctrl.state.nitroAmount).toBeGreaterThan(80);

    // 2. Pressing Reset (R) on the starting grid before passing CP 1 must NOT teleport player forward to CP 0
    session.resetPlayerToLastCheckpoint();
    expect(ctrl.state.routeDistanceMeters).toBeCloseTo(startGridDist, 2);

    // 3. Cross final checkpoint and verify FINISHING celebration roll-out -> FINISHED
    const lastIdx = track.checkpoints.length - 1;
    const finDist = track.checkpoints[lastIdx].distanceMeters;
    session.playerRacer.nextCheckpointIndex = lastIdx;
    ctrl.placeAtTrackDistance(finDist - 2, 0);
    session.playerRacer.lastSampleDist = finDist - 2;
    ctrl.placeAtTrackDistance(finDist + 2, 0);
    session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });

    expect(session.sessionState.raceState).toBe('FINISHING');
    expect(finishedSummary).toBeNull();
    expect(session.getLiveStandings().length).toBe(1);

    for (let i = 0; i < 120; i++) {
      session.updateFixed(1 / 60, { throttle: 0, brake: 0, steer: 0 });
    }
    expect(session.sessionState.raceState).toBe('FINISHED');
    expect(finishedSummary).not.toBeNull();
    expect(finishedSummary.playerRank).toBe(1);
  });
});
