import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TRACK_DEFINITIONS, TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { buildTrackMeshes } from '../src/track/TrackMeshBuilder.js';
import { buildCarvedTerrain } from '../src/world/TerrainBuilder.js';
import { buildHorizonBackdrop } from '../src/world/Backdrop.js';
import { populateTrackEnvironment } from '../src/world/WorldPopulator.js';
import { buildCarEntity } from '../src/vehicle/CarBuilder.js';
import { PAINT_SWATCHES, PLAYABLE_CAR_LIST } from '../src/vehicle/CarCatalog.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { AI_RIVAL_ROSTER } from '../src/race/AiPersonalities.js';
import { createAiRivalController } from '../src/race/AiRivalController.js';
import { createRaceSessionController } from '../src/race/RaceSessionController.js';
import { createVfxManager } from '../src/vfx/VfxManager.js';
import { ASSET_MANIFEST } from '../src/core/AssetManager.js';
import { createSaveSystem, evaluateEventMedal, getDriverProfile } from '../src/core/SaveSystem.js';
import { resolveCarCollisions } from '../src/physics/CollisionSystem.js';
import { createChaseCameraController } from '../src/vehicle/ChaseCameraController.js';
import { createGearbox } from '../src/vehicle/Gearbox.js';

describe('Game Polish & Visual/Presentation Regression Suite', () => {
  it('registers studio showroom & distinct track HDRIs, water/sand/cobble PBR maps, Quaternius props, and SFX in ASSET_MANIFEST', () => {
    expect(ASSET_MANIFEST.hdris.showroom).toBe('/assets/hdri/studio_showroom.hdr');
    expect(ASSET_MANIFEST.hdris.town).toBe('/assets/hdri/town_sky.hdr');
    expect(ASSET_MANIFEST.hdris.desert).toBe('/assets/hdri/desert_sky.hdr');
    expect(ASSET_MANIFEST.textures['sand-diff']).toBeDefined();
    expect(ASSET_MANIFEST.textures['cobble-diff']).toBeDefined();
    expect(ASSET_MANIFEST.textures['cobble-nor']).toBeDefined();
    expect(ASSET_MANIFEST.textures['water-nor']).toBeDefined();
    expect(ASSET_MANIFEST.models['ferris-wheel']).toBeDefined();
    expect(ASSET_MANIFEST.models['library-large']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-tallship']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-sailboat']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-bldg-balcony2']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-oak-1']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-palm-1']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-cactus-1']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-grass-1']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-wheat']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-windmill']).toBeDefined();
    expect(ASSET_MANIFEST.models['q-market-1']).toBeDefined();
    expect(ASSET_MANIFEST.audio['gear-shift']).toBeDefined();
    expect(ASSET_MANIFEST.audio['curb-rumble']).toBeDefined();
    expect(ASSET_MANIFEST.audio['nitro-burst']).toBeDefined();
    expect(PAINT_SWATCHES.length).toBeGreaterThanOrEqual(10);
    for (const car of PLAYABLE_CAR_LIST) {
      expect(car.horsepower).toBeGreaterThan(400);
      expect(car.drivetrain).toBeTruthy();
      expect(car.powertrain).toBeTruthy();
    }
  });

  it('builds 5-across crowned rubberized asphalt, sector portals, 3D start gantry lamps, backdrop balloons/birds, and scenery cleanly across all 3 tracks', () => {
    for (const def of TRACK_LIST) {
      const sampled = buildSampledTrack(def, { spacingMeters: 4.0 });
      const terrain = buildCarvedTerrain(sampled, def, null);
      terrain.update(0.5);

      const bundle = buildTrackMeshes(sampled, null);
      const asphalt = bundle.group.getObjectByName('TrackAsphaltMesh');
      expect(asphalt).toBeTruthy();
      expect(asphalt.geometry.getAttribute('color')).toBeDefined();
      bundle.updateCheckpointVisuals(2);
      bundle.updateStartGantryLights('COUNTDOWN', 1.8, 0);
      bundle.updateStartGantryLights('RACING', 0, 0.8);

      const backdrop = buildHorizonBackdrop(sampled, def, null);
      expect(backdrop.group.getObjectByName('HorizonValleySkirt')).toBeTruthy();
      expect(backdrop.group.getObjectByName('FestivalBalloonEnvelopes')).toBeTruthy();
      expect(backdrop.group.getObjectByName('SoaringBirdFlock')).toBeTruthy();
      backdrop.update(0.16);

      const populator = populateTrackEnvironment({
        sampledTrack: sampled,
        trackDef: def,
        terrain,
        assetManager: null
      });
      expect(populator.group.getObjectByName('GrandstandSpectatorCrowd')).toBeTruthy();
      populator.update(0.16);
    }
  });

  it('runs pooled VFX shockwave, confetti burst, aero vapor, and biome air motes with zero errors', () => {
    const scene = new THREE.Scene();
    const vfx = createVfxManager({ scene, assetManager: null });
    vfx.refreshAssets();
    const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 1000);
    cam.position.set(10, 4, 20);
    vfx.spawnSmoke(0, 0.2, 0, 12, 0, 0xe7b68a);
    vfx.spawnShockwave(0, 1, 0, 0);
    vfx.spawnCelebrationBurst(0, 1, 0);
    vfx.update(0.05, cam, 'desert');
    vfx.clearAll();
  });

  it('guarantees strictly monotonic finish times and includes carName, avgSpeedKmh & dotColor in Results standings', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 4.0 });
    const playerCar = buildCarEntity({ carId: 'apex-v12' });
    const playerCtrl = createArcadeVehicleController({ carWrapper: playerCar, sampledTrack: track });

    const aiRivals = AI_RIVAL_ROSTER.map((profile) => {
      const rCar = buildCarEntity({ carId: profile.carId, overrideColorHex: profile.paintHex });
      const rCtrl = createArcadeVehicleController({ carWrapper: rCar, sampledTrack: track });
      return createAiRivalController({ profile, carWrapper: rCar, vehicleController: rCtrl });
    });

    let summary = null;
    const session = createRaceSessionController({
      sampledTrack: track,
      playerCar,
      playerController: playerCtrl,
      aiRivals,
      onRaceFinished: (s) => {
        summary = s;
      }
    });
    session.resetRace({ skipCountdown: true });

    session.racers[1].totalProgressMeters = 5200;
    session.racers[1].controller.state.speedMps = 32;
    session.racers[2].totalProgressMeters = 5195;
    session.racers[2].controller.state.speedMps = 66;

    session.playerRacer.lap = session.sessionState.totalLaps;
    session.playerRacer.nextCheckpointIndex = 0;
    playerCtrl.placeAtTrackDistance(track.totalLengthMeters - 3, 0);
    session.playerRacer.lastSampleDist = track.totalLengthMeters - 3;
    playerCtrl.placeAtTrackDistance(2, 0);

    for (let i = 0; i < 120; i++) {
      session.updateFixed(1 / 60, { throttle: 0, brake: 0, steer: 0 });
    }

    expect(summary).not.toBeNull();
    expect(summary.standings.length).toBe(6);
    expect(summary.avgSpeedKmh).toBeGreaterThan(20);
    for (let i = 1; i < summary.standings.length; i++) {
      expect(summary.standings[i].timeSec).toBeGreaterThan(summary.standings[i - 1].timeSec);
      expect(summary.standings[i].carName.length).toBeGreaterThan(2);
    }
  });

  it('guarantees zero off-camber banking and smooth FIA corner radii across all 3 tracks', () => {
    for (const def of TRACK_LIST) {
      expect(def.targetTimesSec).toBeDefined();
      const sampled = buildSampledTrack(def, { spacingMeters: 2.0 });
      for (const s of sampled.samples) {
        if (Math.abs(s.curvature) > 0.006 && Math.abs(s.bankRad) > 0.005) {
          expect(s.curvature * s.bankRad).toBeGreaterThanOrEqual(0);
        }
        expect(Math.abs(s.curvature)).toBeLessThan(0.032);
      }
    }
  });

  it('coasts boost overspeed smoothly, awards 2-tier drift boost, and weights collisions by vehicle mass', () => {
    // Use Redrock Canyon GP's 500m flat start straight so straight-line nitro reaches full top speed
    const track = buildSampledTrack(TRACK_DEFINITIONS['redrock-canyon-gp'], { spacingMeters: 2.0 });
    const pCar = buildCarEntity({ carId: 'apex-v12' });
    const ctrl = createArcadeVehicleController({
      carWrapper: pCar,
      sampledTrack: track,
      config: PLAYABLE_CAR_LIST[0].physics
    });
    ctrl.placeAtTrackDistance(12, 0);

    // Accelerate with nitro along the 500m straight to exceed normal top speed (66 m/s)
    for (let i = 0; i < 200; i++) {
      const look = track.getSampleAtDistance(ctrl.state.routeDistanceMeters + 18);
      const pos = pCar.carPhysicsRoot.position;
      const desYaw = Math.atan2(-(look.position.x - pos.x), -(look.position.z - pos.z));
      let err = desYaw - ctrl.state.headingYawRad;
      while (err > Math.PI) err -= Math.PI * 2;
      while (err < -Math.PI) err += Math.PI * 2;
      ctrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: -err * 2.0, nitro: true });
    }
    const boostedSpeed = ctrl.state.speedMps;
    expect(boostedSpeed).toBeGreaterThan(68);

    // Release nitro while holding throttle: speed must decay smoothly, NOT chop by > 1.0 m/s in 1 frame
    ctrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, nitro: false });
    expect(boostedSpeed - ctrl.state.speedMps).toBeLessThan(1.0);

    // Hold a realistic sweeping drift (> 0.90s) then release with throttle to trigger Tier-2 Super Drift Boost
    const openCtrl = createArcadeVehicleController({
      carWrapper: buildCarEntity({ carId: 'kuro-rx' }),
      sampledTrack: null,
      config: PLAYABLE_CAR_LIST[3].physics
    });
    for (let i = 0; i < 75; i++) {
      openCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, nitro: false });
    }
    openCtrl.resetNitro(50);
    for (let i = 0; i < 60; i++) {
      openCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0.45, handbrake: true, nitro: false });
    }
    expect(openCtrl.state.driftChargeTier).toBe(2);
    const nitroBeforeRelease = openCtrl.state.nitroAmount;
    openCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false });
    expect(openCtrl.state.driftExitBoostTimer).toBeGreaterThan(0.8);
    expect(openCtrl.state.nitroAmount).toBeGreaterThan(nitroBeforeRelease + 8);

    // Mass-weighted collision: Atlas 4x4 (2120 kg) vs Dune Raid (890 kg)
    const heavyTruck = {
      carWrapper: { spec: { weightKg: 2120 }, carPhysicsRoot: { position: { x: 0, y: 0, z: 0 } } },
      state: { velocityX: 10, velocityZ: 0 }
    };
    const lightBuggy = {
      carWrapper: { spec: { weightKg: 890 }, carPhysicsRoot: { position: { x: 2.0, y: 0, z: 0 } } },
      state: { velocityX: -10, velocityZ: 0 }
    };
    resolveCarCollisions([heavyTruck, lightBuggy]);
    const truckDeltaV = Math.abs(heavyTruck.state.velocityX - 10);
    const buggyDeltaV = Math.abs(lightBuggy.state.velocityX - -10);
    expect(buggyDeltaV).toBeGreaterThan(truckDeltaV * 2.0);
  });

  it('awards Event Medals, Festival Driver Rank XP, and Championship Cup completions in SaveSystem', () => {
    const mem = new Map();
    const save = createSaveSystem({
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    });

    expect(evaluateEventMedal('harbor-town-sprint', 4, 46.5)).toBe('gold');
    expect(evaluateEventMedal('harbor-town-sprint', 2, 58.0)).toBe('silver');

    const res = save.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 109.5,
      bestLapSec: 35.8,
      difficultyId: 'ace',
      cleanOvertakes: 3
    });
    expect(res.medal).toBe('gold');
    expect(res.isNewMedal).toBe(true);
    expect(res.pointsGained).toBeGreaterThan(350);
    expect(res.fpBreakdown).toBeDefined();
    expect(
      res.fpBreakdown.raceFinishFp +
        res.fpBreakdown.recordFp +
        res.fpBreakdown.overtakeFp +
        res.fpBreakdown.nearMissFp +
        res.fpBreakdown.sectorFp
    ).toBe(res.pointsGained);
    expect(res.leveledUp).toBe(true);
    expect(res.driverProfile.level).toBeGreaterThanOrEqual(2);

    const afterCup = save.recordCupCompletion(1);
    expect(save.data.career.cupWins).toBe(1);
    expect(getDriverProfile(afterCup.festivalPoints).festivalPoints).toBeGreaterThan(650);
  });

  it('awards High-Speed Close Pass (+5% N2O & +10 FP), smooths terrain past 86m, and honors Camera Shake toggle', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['redrock-canyon-gp'], { spacingMeters: 4.0 });
    const terrain = buildCarvedTerrain(track, TRACK_DEFINITIONS['redrock-canyon-gp'], null);

    // Verify smooth terrain profile perpendicular to the straight across the former 86m search boundary
    const s0 = track.samples[20];
    let maxStep = 0;
    let prevH = terrain.getHeightAt(s0.position.x + s0.flatRight.x * 50, s0.position.z + s0.flatRight.z * 50);
    for (let d = 54; d <= 156; d += 4) {
      const h = terrain.getHeightAt(s0.position.x + s0.flatRight.x * d, s0.position.z + s0.flatRight.z * d);
      maxStep = Math.max(maxStep, Math.abs(h - prevH));
      prevH = h;
    }
    expect(maxStep).toBeLessThan(4.8);

    // Verify High-Speed Close Pass / Near-Miss detection
    const playerCar = buildCarEntity({ carId: 'apex-v12' });
    const playerCtrl = createArcadeVehicleController({ carWrapper: playerCar, sampledTrack: track });
    const aiRivals = AI_RIVAL_ROSTER.map((profile) => {
      const rCar = buildCarEntity({ carId: profile.carId, overrideColorHex: profile.paintHex });
      const rCtrl = createArcadeVehicleController({ carWrapper: rCar, sampledTrack: track });
      return createAiRivalController({ profile, carWrapper: rCar, vehicleController: rCtrl });
    });

    let nearMissEvents = 0;
    const session = createRaceSessionController({
      sampledTrack: track,
      playerCar,
      playerController: playerCtrl,
      aiRivals,
      onNearMiss: () => {
        nearMissEvents++;
      }
    });
    session.resetRace({ skipCountdown: true });
    session.sessionState.elapsedRaceSeconds = 3.0;
    playerCtrl.placeAtTrackDistance(120, -1.6);
    aiRivals[0].vehicleController.placeAtTrackDistance(120.5, 1.8);
    playerCtrl.resetNitro(40);
    playerCtrl.state.speedMps = 55;
    playerCtrl.state.speedKmh = 198;
    const fwd = track.getSampleAtDistance(120).tangent;
    playerCtrl.state.velocityX = fwd.x * 55;
    playerCtrl.state.velocityZ = fwd.z * 55;
    aiRivals[0].vehicleController.state.speedMps = 35;
    aiRivals[0].vehicleController.state.velocityX = fwd.x * 35;
    aiRivals[0].vehicleController.state.velocityZ = fwd.z * 35;

    session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, nitro: false });
    expect(nearMissEvents).toBe(1);
    expect(session.sessionState.nearMisses).toBe(1);
    expect(playerCtrl.state.nitroAmount).toBeGreaterThan(44.5);

    // Verify SaveSystem persists nearMisses & cameraShake setting + ChaseCameraController toggle
    const mem = new Map();
    const save = createSaveSystem({
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    });
    expect(save.data.settings.cameraShake).toBe(true);
    save.updateSettings({ cameraShake: false });
    expect(save.data.settings.cameraShake).toBe(false);

    const out = save.recordRaceResult({
      trackId: 'redrock-canyon-gp',
      rank: 2,
      totalTimeSec: 120.0,
      difficultyId: 'pro',
      nearMisses: 3,
      topSpeedKmh: 258
    });
    expect(out.pointsGained).toBeGreaterThan(200);
    expect(save.data.career.nearMisses).toBe(3);
    expect(save.data.career.topSpeedKmh).toBe(258);

    const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 1000);
    const chase = createChaseCameraController({ camera: cam });
    chase.setTarget(playerCar, playerCtrl);
    chase.setShakeEnabled(false);
    chase.addShake(1.0);
    chase.updateRace(1 / 60, { raceState: 'RACING' });
    const p1 = cam.position.clone();
    chase.updateRace(1 / 60, { raceState: 'RACING' });
    expect(cam.position.distanceTo(p1)).toBeLessThan(0.5);
  });

  it('detects off-road shoulders, triggers upcoming turn pace-notes, unlocks prestige paints by rank, and keeps Harbor ocean east of seawall', () => {
    const greenvale = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 2.0 });
    const superCar = buildCarEntity({ carId: 'apex-v12' });
    const superCtrl = createArcadeVehicleController({
      carWrapper: superCar,
      sampledTrack: greenvale,
      config: PLAYABLE_CAR_LIST[0].physics
    });
    // Place on outer grass shoulder (lateral = halfW + 1.4m)
    const s0 = greenvale.samples[10];
    superCtrl.placeAtTrackDistance(s0.distanceMeters, s0.widthMeters * 0.5 + 1.4);
    superCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    expect(superCtrl.state.isOffRoad).toBe(true);
    expect(superCtrl.state.surfaceType).toBe('offroad');

    // Legal FIA apex curb riding (curbSide !== 0, lateral = halfW + 0.65m) must reward curb N2O instead of triggering off-road!
    const curbSample = greenvale.samples.find((s) => s.curbSide !== 0);
    expect(curbSample).toBeTruthy();
    superCtrl.placeAtTrackDistance(curbSample.distanceMeters, curbSample.curbSide * (curbSample.widthMeters * 0.5 + 0.65));
    superCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    expect(superCtrl.state.isOnCurb).toBe(true);
    expect(superCtrl.state.isOffRoad).toBe(false);

    // Upcoming corner lookahead before Greenvale's 954m hairpin
    superCtrl.placeAtTrackDistance(900, 0);
    superCtrl.state.speedMps = 45;
    const fwd = greenvale.getSampleAtDistance(900).flatTangent;
    superCtrl.state.velocityX = fwd.x * 45;
    superCtrl.state.velocityZ = fwd.z * 45;
    superCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    expect(Math.abs(superCtrl.state.upcomingTurnDir)).toBe(1);

    // Prestige paint unlocking: locked at LV.1, unlocks at LV.2
    const mem = new Map();
    const save = createSaveSystem({
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    });
    expect(save.isPaintUnlocked('crimson')).toBe(true);
    expect(save.isPaintUnlocked('champ-gold')).toBe(false);
    expect(save.selectPaint('champ-gold')).toBe(false);
    save.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 104.0,
      difficultyId: 'pro',
      cleanSectors: 5
    });
    expect(save.isPaintUnlocked('champ-gold')).toBe(true);
    expect(save.selectPaint('champ-gold')).toBe(true);

    // Harbor Town ocean west edge must stay >= 238m (east of seawall) so highland road never floods
    const harborDef = TRACK_DEFINITIONS['harbor-town-sprint'];
    const harborTrack = buildSampledTrack(harborDef, { spacingMeters: 4.0 });
    const harborBackdrop = buildHorizonBackdrop(harborTrack, harborDef, null);
    const waterMesh = harborBackdrop.group.getObjectByName('HarborWaterPlane');
    expect(waterMesh).toBeTruthy();
    waterMesh.geometry.computeBoundingBox();
    const westEdge = waterMesh.position.x + waterMesh.geometry.boundingBox.min.x;
    const northEdge = waterMesh.position.z + waterMesh.geometry.boundingBox.max.z;
    expect(westEdge).toBeGreaterThanOrEqual(238);
    expect(northEdge).toBeLessThanOrEqual(-540);
  });

  it('keeps positive determinant on left-turn chevron signs, uses AI nitro hysteresis, debounces wrong-way, and awards slipstream slingshot burst', () => {
    // 1. Positive determinant on every InstancedMesh in TrackMeshBuilder (no inverted backface culling)
    const greenvale = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 2.0 });
    const bundle = buildTrackMeshes(greenvale, null);
    const mat4 = new THREE.Matrix4();
    bundle.group.traverse((obj) => {
      if (obj.isInstancedMesh) {
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, mat4);
          expect(mat4.determinant()).toBeGreaterThan(0);
        }
      }
    });

    // 2. Deterministic countdown rev climbs above 0.88 at full throttle (no RNG oscillation trap)
    const pCar = buildCarEntity({ carId: 'apex-v12' });
    const pCtrl = createArcadeVehicleController({
      carWrapper: pCar,
      sampledTrack: greenvale,
      config: PLAYABLE_CAR_LIST[0].physics
    });
    pCtrl.placeAtTrackDistance(0, 0);
    for (let i = 0; i < 180; i++) {
      pCtrl.updateCountdownRev(1 / 60, { throttle: 1, steer: 0 });
    }
    expect(pCtrl.state.rpmNorm).toBeGreaterThan(0.90);

    // 3. Slipstream Slingshot charging -> pull-out burst -> +5% N2O
    pCtrl.placeAtTrackDistance(50, 0);
    const fwd = greenvale.getSampleAtDistance(50).flatTangent;
    pCtrl.state.velocityX = fwd.x * 48;
    pCtrl.state.velocityZ = fwd.z * 48;
    pCtrl.resetNitro(40);
    for (let i = 0; i < 75; i++) {
      pCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 }, { draftingBoost: true });
    }
    expect(pCtrl.state.slingshotReady).toBe(true);
    pCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 }, { draftingBoost: false });
    expect(pCtrl.state.justTriggeredSlingshot).toBe(true);
    expect(pCtrl.state.slingshotTimer).toBeGreaterThan(1.0);
    expect(pCtrl.state.nitroAmount).toBeGreaterThan(44.5);

    // 4. Wrong-way debounce: single frame backwards does not flash wrong-way; sustained 0.5s does
    pCtrl.placeAtTrackDistance(100, 0);
    pCtrl.state.headingYawRad += Math.PI;
    pCtrl.state.velocityX = -fwd.x * 18;
    pCtrl.state.velocityZ = -fwd.z * 18;
    pCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    expect(pCtrl.state.isWrongWay).toBe(false);
    for (let i = 0; i < 32; i++) {
      pCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    }
    expect(pCtrl.state.isWrongWay).toBe(true);

    // 5. AI nitro hysteresis & Rival rear proximity radar
    const aiRivals = AI_RIVAL_ROSTER.map((profile) => {
      const rCar = buildCarEntity({ carId: profile.carId, overrideColorHex: profile.paintHex });
      const rCtrl = createArcadeVehicleController({ carWrapper: rCar, sampledTrack: greenvale });
      return createAiRivalController({ profile, carWrapper: rCar, vehicleController: rCtrl });
    });
    const session = createRaceSessionController({
      sampledTrack: greenvale,
      playerCar: pCar,
      playerController: pCtrl,
      aiRivals
    });
    session.resetRace({ skipCountdown: true });
    session.sessionState.elapsedRaceSeconds = 3.0;
    pCtrl.placeAtTrackDistance(150, 0);
    aiRivals[0].vehicleController.placeAtTrackDistance(144, -2.2);
    session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    expect(session.sessionState.rivalProxLeft).toBeGreaterThan(0.3);
  });

  it('downshifts responsively under braking, supports drift-exit throttle grace window, and awards Clean Race / Drift Master bonuses', () => {
    // 1. Gearbox downshift from 6th gear at ~108 km/h (30 m/s)
    const gb = createGearbox({ maxForwardSpeedMps: 66 });
    let st = gb.update({ forwardSpeedMps: 65, speedMps: 65, throttle: 1, dt: 0.05 });
    for (let i = 0; i < 60; i++) {
      st = gb.update({ forwardSpeedMps: 65, speedMps: 65, throttle: 1, dt: 0.05 });
    }
    expect(st.gearNumber).toBe(6);
    for (let i = 0; i < 20; i++) {
      st = gb.update({ forwardSpeedMps: 30, speedMps: 30, throttle: 0, dt: 0.05 });
    }
    expect(st.gearNumber).toBeLessThanOrEqual(5);

    // 2. Drift-exit grace window: release handbrake without throttle, then apply throttle 0.15s later -> still triggers boost!
    const ctrl = createArcadeVehicleController({
      carWrapper: buildCarEntity({ carId: 'kuro-rx' }),
      sampledTrack: null,
      config: PLAYABLE_CAR_LIST[3].physics
    });
    for (let i = 0; i < 75; i++) ctrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    for (let i = 0; i < 36; i++) ctrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0.5, handbrake: true });
    expect(ctrl.state.driftChargeTier).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 8; i++) ctrl.updateFixed(1 / 60, { throttle: 0, brake: 0, steer: 0, handbrake: false });
    ctrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false });
    expect(ctrl.state.driftExitBoostTimer).toBeGreaterThan(0.4);

    // 3. Clean Race / Drift Master / Perfect Launch bonus FP
    const mem = new Map();
    const save = createSaveSystem({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) });
    const res = save.recordRaceResult({
      trackId: 'harbor-town-sprint',
      rank: 1,
      totalTimeSec: 45.2,
      difficultyId: 'pro',
      wallHits: 0,
      driftBoosts: 2,
      perfectLaunch: true
    });
    expect(res.fpBreakdown.cleanRaceBonus).toBe(40);
    expect(res.fpBreakdown.driftMasterBonus).toBe(30);
    expect(res.fpBreakdown.launchBonus).toBe(25);
    expect(res.fpBreakdown.bonusFp).toBe(95);
  });

  it('triggers Speed Trap telemetry & +6% N2O bonus and runs solo Time Attack mode cleanly', () => {
    const track = buildSampledTrack(TRACK_DEFINITIONS['redrock-canyon-gp'], { spacingMeters: 2.0 });
    expect(track.speedTrap).toBeTruthy();
    expect(track.speedTrap.targetKmh).toBeGreaterThanOrEqual(220);

    const pCar = buildCarEntity({ carId: 'spectre-gtr' });
    const pCtrl = createArcadeVehicleController({
      carWrapper: pCar,
      sampledTrack: track,
      config: PLAYABLE_CAR_LIST[2].physics
    });
    let trapEvent = null;
    const session = createRaceSessionController({
      sampledTrack: track,
      playerCar: pCar,
      playerController: pCtrl,
      aiRivals: [],
      onSpeedTrap: (ev) => {
        trapEvent = ev;
      }
    });
    session.resetRace({ skipCountdown: true });
    expect(session.sessionState.mode).toBe('time-attack');
    expect(session.racers.length).toBe(1);

    const trapDist = track.speedTrap.distanceMeters;
    pCtrl.placeAtTrackDistance(trapDist - 3, 0);
    session.playerRacer.lastSampleDist = trapDist - 3;
    pCtrl.placeAtTrackDistance(trapDist + 2, 0);
    pCtrl.resetNitro(50);
    const fwd = track.getSampleAtDistance(trapDist).flatTangent;
    pCtrl.state.speedMps = 74;
    pCtrl.state.speedKmh = 266.4;
    pCtrl.state.velocityX = fwd.x * 74;
    pCtrl.state.velocityZ = fwd.z * 74;
    session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, nitro: true });

    expect(trapEvent).not.toBeNull();
    expect(trapEvent.beatTarget).toBe(true);
    expect(session.sessionState.speedTrapBestKmh).toBeGreaterThanOrEqual(260);
    expect(session.sessionState.speedTrapBeaten).toBe(1);
    expect(pCtrl.state.nitroAmount).toBeGreaterThan(55.5);
    expect(typeof session.sessionState.goldPaceDeltaSec).toBe('number');
  });

  it('honors steeringSensitivity, prevents Harbor Town sprint grid reset exploit after launch, and advances Time Attack gold ghost', () => {
    const lowSensCtrl = createArcadeVehicleController({
      carWrapper: buildCarEntity({ carId: 'apex-v12' }),
      sampledTrack: null,
      config: PLAYABLE_CAR_LIST[0].physics
    });
    const highSensCtrl = createArcadeVehicleController({
      carWrapper: buildCarEntity({ carId: 'apex-v12' }),
      sampledTrack: null,
      config: PLAYABLE_CAR_LIST[0].physics
    });
    for (let i = 0; i < 40; i++) {
      lowSensCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0.6 }, { steeringSensitivity: 0.7 });
      highSensCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0.6 }, { steeringSensitivity: 1.4 });
    }
    expect(Math.abs(highSensCtrl.state.headingYawRad)).toBeGreaterThan(Math.abs(lowSensCtrl.state.headingYawRad) * 1.4);

    const harbor = buildSampledTrack(TRACK_DEFINITIONS['harbor-town-sprint'], { spacingMeters: 2.0 });
    const hCar = buildCarEntity({ carId: 'apex-v12' });
    const hCtrl = createArcadeVehicleController({ carWrapper: hCar, sampledTrack: harbor });
    const session = createRaceSessionController({
      sampledTrack: harbor,
      playerCar: hCar,
      playerController: hCtrl,
      aiRivals: []
    });
    session.resetRace({ skipCountdown: true });
    const gridDist = hCtrl.state.routeDistanceMeters;
    for (let i = 0; i < 10; i++) {
      session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    }
    expect(session.sessionState.goldGhostDistanceMeters).toBeGreaterThan(harbor.checkpoints[0].distanceMeters);
    session.resetPlayerToLastCheckpoint();
    expect(hCtrl.state.routeDistanceMeters).toBeCloseTo(gridDist, 2);

    // Verify manual nitro flag stays false during drift-exit boost (prevents double audio trigger)
    const driftCtrl = createArcadeVehicleController({
      carWrapper: buildCarEntity({ carId: 'kuro-rx' }),
      sampledTrack: null,
      config: PLAYABLE_CAR_LIST[3].physics
    });
    for (let i = 0; i < 65; i++) driftCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    for (let i = 0; i < 35; i++) driftCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0.5, handbrake: true });
    driftCtrl.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false });
    expect(driftCtrl.state.isBoosting).toBe(true);
    expect(driftCtrl.state.isManualNitro).toBe(false);
  });
});
