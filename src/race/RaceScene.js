import * as THREE from 'three';
import { TRACK_DEFINITIONS } from '../track/TrackDefinitions.js';
import { buildSampledTrack } from '../track/TrackSampler.js';
import { buildTrackMeshes } from '../track/TrackMeshBuilder.js';
import { buildCarvedTerrain } from '../world/TerrainBuilder.js';
import { buildHorizonBackdrop } from '../world/Backdrop.js';
import { populateTrackEnvironment } from '../world/WorldPopulator.js';
import { disposeHierarchy } from '../world/WorldDisposal.js';
import { CAR_CATALOG } from '../vehicle/CarCatalog.js';
import { buildCarEntity } from '../vehicle/CarBuilder.js';
import { createArcadeVehicleController } from '../vehicle/ArcadeVehicleController.js';
import { AI_RIVAL_ROSTER } from './AiPersonalities.js';
import { createAiRivalController } from './AiRivalController.js';
import { createRaceSessionController } from './RaceSessionController.js';

/**
 * Encapsulates an entire playable 3D Race Event (Track, Spline-Carved Terrain,
 * Batched CC0 Scenery, Backdrop, Player Car + 5 AI Rivals, and Race Session).
 * Disposes cleanly when switching tracks or returning to Showroom.
 */
export function createRaceScene({
  scene,
  assetManager,
  vfxManager,
  chaseCamera,
  audioEngine,
  onRaceFinished
}) {
  const root = new THREE.Group();
  root.name = 'ActiveRaceSceneRoot';
  root.visible = false;
  scene.add(root);

  let sampledTrack = null;
  let trackMeshBundle = null;
  let backdropBundle = null;
  let populatorBundle = null;
  let playerCar = null;
  let playerController = null;
  let aiRivals = [];
  let raceSession = null;
  let activeTrackId = null;

  function unload() {
    while (root.children.length > 0) {
      disposeHierarchy(root.children[0]);
    }
    if (vfxManager) vfxManager.clearAll();
    sampledTrack = null;
    trackMeshBundle = null;
    backdropBundle = null;
    populatorBundle = null;
    playerCar = null;
    playerController = null;
    aiRivals = [];
    raceSession = null;
  }

  function loadEvent({ trackId, carId, paintId, difficultyId = 'pro' }) {
    unload();

    const trackDef = TRACK_DEFINITIONS[trackId] || TRACK_DEFINITIONS['greenvale-circuit'];
    activeTrackId = trackDef.id;
    sampledTrack = buildSampledTrack(trackDef, { spacingMeters: 2.0 });

    // 1. Spline-Carved Heightfield Terrain (guaranteed zero road clipping)
    const terrain = buildCarvedTerrain(sampledTrack, trackDef, assetManager);
    root.add(terrain.mesh);

    // 2. Textured PBR Road Ribbon, Curbs, Continuous Armco Barriers, Chevrons & Start Gantry
    trackMeshBundle = buildTrackMeshes(sampledTrack, assetManager);
    root.add(trackMeshBundle.group);

    // 3. Distant Mountain Backdrop & Drifting Sky Clouds
    backdropBundle = buildHorizonBackdrop(sampledTrack, trackDef, assetManager);
    root.add(backdropBundle.group);

    // 4. Batched CC0 Kenney/Quaternius Scenery (Trees, Houses, Buildings, Tents, Lamps, Turbines)
    populatorBundle = populateTrackEnvironment({
      sampledTrack,
      trackDef,
      terrain,
      assetManager
    });
    root.add(populatorBundle.group);

    // 5. Player Car + Physics Controller
    const carSpec = CAR_CATALOG[carId] || CAR_CATALOG['apex-gt'];
    playerCar = buildCarEntity({
      carId: carSpec.id,
      paintId,
      assetManager
    });
    root.add(playerCar.carPhysicsRoot);

    playerController = createArcadeVehicleController({
      carWrapper: playerCar,
      sampledTrack,
      config: carSpec.physics,
      onBarrierImpact: (ev) => {
        if (vfxManager) vfxManager.spawnSparks(ev.x, ev.y, ev.z, ev.intensity);
        if (audioEngine) audioEngine.playImpact(ev.intensity);
        if (chaseCamera) chaseCamera.addShake(ev.intensity * 0.55);
      }
    });

    // 6. Five Distinct Named AI Rivals (Full 6-Car Grid)
    aiRivals = AI_RIVAL_ROSTER.map((profile) => {
      const rSpec = CAR_CATALOG[profile.carId] || CAR_CATALOG['apex-gt'];
      const rCar = buildCarEntity({
        carId: rSpec.id,
        overrideColorHex: profile.paintHex,
        overrideModelKey: profile.modelKey,
        assetManager
      });
      root.add(rCar.carPhysicsRoot);

      const rCtrl = createArcadeVehicleController({
        carWrapper: rCar,
        sampledTrack,
        config: rSpec.physics
      });

      return createAiRivalController({
        profile,
        carWrapper: rCar,
        vehicleController: rCtrl
      });
    });

    // 7. Race Session Controller (Laps or Sprint, 6-Car Grid, Collisions)
    raceSession = createRaceSessionController({
      sampledTrack,
      playerCar,
      playerController,
      aiRivals,
      onCountdownTick: (n) => {
        if (audioEngine) audioEngine.playCountdown(n);
      },
      onCheckpointPassed: () => {
        if (audioEngine) audioEngine.playCheckpoint();
      },
      onLapCompleted: () => {
        if (audioEngine) audioEngine.playCheckpoint();
      },
      onCollision: (ev) => {
        if (vfxManager) vfxManager.spawnSparks(ev.x, ev.y, ev.z, ev.intensity);
        if (ev.involvesPlayer) {
          if (audioEngine) audioEngine.playImpact(ev.intensity);
          if (chaseCamera) chaseCamera.addShake(ev.intensity * 0.72);
        }
      },
      onRaceFinished: (summary) => {
        if (audioEngine) audioEngine.playFinishFanfare(summary.isPodium);
        if (onRaceFinished) onRaceFinished(summary);
      }
    });

    raceSession.resetRace({ difficulty: difficultyId });
    chaseCamera.setTarget(playerCar, playerController);
    trackMeshBundle.updateCheckpointVisuals(raceSession.getNextCheckpointIndex());
    root.visible = true;

    return {
      trackDef,
      sampledTrack,
      raceSession,
      playerController
    };
  }

  function updateFixed(dt, playerInput) {
    if (!raceSession) return;
    raceSession.updateFixed(dt, playerInput);

    if (trackMeshBundle) {
      trackMeshBundle.updateCheckpointVisuals(raceSession.getNextCheckpointIndex());
    }
    if (vfxManager && playerController) {
      vfxManager.emitForVehicle(playerController, dt);
    }
  }

  function updateVisuals(dt, camera) {
    if (backdropBundle) backdropBundle.update(dt);
    if (populatorBundle) populatorBundle.update(dt);
    if (vfxManager) vfxManager.update(dt, camera);
  }

  return {
    root,
    loadEvent,
    unload,
    setVisible(v) {
      root.visible = Boolean(v);
    },
    updateFixed,
    updateVisuals,
    getActiveTrackId: () => activeTrackId,
    getRaceSession: () => raceSession,
    getPlayerController: () => playerController,
    getPlayerCar: () => playerCar,
    getSampledTrack: () => sampledTrack
  };
}
