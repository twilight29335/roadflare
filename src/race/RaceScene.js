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
import { formatSpeedValue, getSpeedUnitLabel } from '../ui/HudController.js';
import { createPoseInterpolator } from '../core/PoseInterpolator.js';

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
  inputManager = null,
  eventBus = null,
  getSpeedUnit = () => 'kmh',
  getFairRivals = () => true,
  onRaceFinished
}) {
  const root = new THREE.Group();
  root.name = 'ActiveRaceSceneRoot';
  root.visible = false;
  scene.add(root);

  let sampledTrack = null;
  let terrainBundle = null;
  let trackMeshBundle = null;
  let backdropBundle = null;
  let populatorBundle = null;
  let playerCar = null;
  let playerController = null;
  let ghostCar = null;
  let ghostHoloMat = null;
  let ghostLastDist = 0;
  const _ghostSample = {
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    flatTangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    flatRight: new THREE.Vector3(),
    up: new THREE.Vector3()
  };
  let aiRivals = [];
  let raceSession = null;
  let activeTrackId = null;
  let visualClock = 0;
  const poseInterpolator = createPoseInterpolator();

  function unload() {
    while (root.children.length > 0) {
      disposeHierarchy(root.children[0]);
    }
    if (vfxManager) vfxManager.clearAll();
    if (chaseCamera?.setTrack) chaseCamera.setTrack(null);
    poseInterpolator.clear();
    sampledTrack = null;
    terrainBundle = null;
    trackMeshBundle = null;
    backdropBundle = null;
    populatorBundle = null;
    playerCar = null;
    playerController = null;
    ghostCar = null;
    ghostHoloMat = null;
    ghostLastDist = 0;
    aiRivals = [];
    raceSession = null;
    activeTrackId = null;
    visualClock = 0;
  }

  function loadEvent({
    trackId,
    carId,
    paintId,
    difficultyId = 'pro',
    mode = 'race',
    referenceBestTimeSec = null,
    referenceBestLapSec = null,
    personalBestGhost = null,
    gridSlots = null
  }) {
    unload();

    const trackDef = TRACK_DEFINITIONS[trackId] || TRACK_DEFINITIONS['greenvale-circuit'];
    activeTrackId = trackDef.id;
    sampledTrack = buildSampledTrack(trackDef, { spacingMeters: 2.0 });

    // 1. Spline-Carved Heightfield Terrain (guaranteed zero road clipping)
    terrainBundle = buildCarvedTerrain(sampledTrack, trackDef, assetManager);
    root.add(terrainBundle.mesh);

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
      terrain: terrainBundle,
      assetManager
    });
    root.add(populatorBundle.group);

    // 5. Player Car + Physics Controller
    const carSpec = CAR_CATALOG[carId] || CAR_CATALOG['apex-v12'];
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
        if (chaseCamera) {
          chaseCamera.addShake(ev.intensity * 0.55);
          if (ev.intensity > 0.45) chaseCamera.addFovKick?.(-0.35 * ev.intensity);
        }
        inputManager?.triggerHaptic?.(ev.intensity * 0.45, ev.intensity * 0.85, 65 + ev.intensity * 85);
      }
    });
    playerController.isPlayerVehicle = true;

    // 6. Five Distinct Named AI Rivals (Full 6-Car Grid in Race Mode, or Solo in Time Attack)
    aiRivals =
      mode === 'time-attack'
        ? []
        : AI_RIVAL_ROSTER.map((profile) => {
            const rSpec = CAR_CATALOG[profile.carId] || CAR_CATALOG['apex-v12'];
            const rCar = buildCarEntity({
              carId: rSpec.id,
              overrideColorHex: profile.paintHex,
              overrideModelKey: profile.modelKey,
              assetManager,
              isPlayer: false
            });
            root.add(rCar.carPhysicsRoot);

            const rCtrl = createArcadeVehicleController({
              carWrapper: rCar,
              sampledTrack,
              config: rSpec.physics,
              onBarrierImpact: (ev) => {
                if (vfxManager) vfxManager.spawnSparks(ev.x, ev.y, ev.z, ev.intensity);
              }
            });
            rCtrl.isPlayerVehicle = false;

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
      referenceBestTimeSec,
      referenceBestLapSec,
      personalBestGhost,
      eventBus,
      getFairRivals,
      onCountdownTick: (n) => {
        if (audioEngine) audioEngine.playCountdown(n);
      },
      onCheckpointPassed: ({ isClean = false } = {}) => {
        if (audioEngine) audioEngine.playCheckpoint(isClean);
      },
      onLapCompleted: () => {
        if (audioEngine) audioEngine.playCheckpoint(true);
      },
      onOvertake: ({ newRank, isClean, usedSlingshot, rivalName }) => {
        if (audioEngine?.playOvertake) audioEngine.playOvertake(true);
        if (raceSession) {
          sessionOvertakeCallout(newRank, isClean, usedSlingshot, rivalName);
        }
      },
      onNearMiss: ({ speedKmh }) => {
        if (audioEngine?.playNearMiss) audioEngine.playNearMiss();
        if (raceSession) {
          sessionNearMissCallout(speedKmh);
        }
      },
      onRivalTactic: ({ rivalName, cue }) => {
        if (!raceSession || raceSession.sessionState.calloutTimer > 0.1) return;
        const name = (rivalName || 'RIVAL').toUpperCase();
        raceSession.sessionState.calloutText =
          cue === 'defend'
            ? `${name} DEFENDING THE INSIDE`
            : `${name} DRAFTING BEHIND YOU`;
        raceSession.sessionState.calloutTimer = 1.8;
      },
      onSpeedTrap: ({ speedKmh, targetKmh, beatTarget, label }) => {
        if (audioEngine?.playSpeedTrap) audioEngine.playSpeedTrap(beatTarget);
        if (raceSession) {
          const u = getSpeedUnit();
          const uLbl = getSpeedUnitLabel(u);
          const spd = formatSpeedValue(speedKmh, u);
          const tgt = formatSpeedValue(targetKmh, u);
          raceSession.sessionState.calloutText = beatTarget
            ? `TRAP ${label}: ${spd} ${uLbl}! (TARGET ${tgt}) +6% N2O`
            : `TRAP ${label}: ${spd} ${uLbl} (TARGET ${tgt})`;
          raceSession.sessionState.calloutTimer = 1.85;
        }
      },
      onPerfectLaunch: () => {
        if (audioEngine?.playSlingshotBurst) audioEngine.playSlingshotBurst();
        if (chaseCamera) chaseCamera.addShake(0.24);
        if (vfxManager && playerCar && playerController) {
          const p = playerCar.carPhysicsRoot.position;
          vfxManager.spawnShockwave(p.x, p.y, p.z, playerController.state.headingYawRad);
        }
      },
      onOverRevLaunch: () => {
        if (audioEngine?.playImpact) audioEngine.playImpact(0.28);
        if (chaseCamera) chaseCamera.addShake(0.22);
        if (vfxManager && playerCar) {
          const p = playerCar.carPhysicsRoot.position;
          vfxManager.spawnSmoke(p.x - 0.65, p.y + 0.1, p.z + 1.4, 0, 0, 0xe2e8f0);
          vfxManager.spawnSmoke(p.x + 0.65, p.y + 0.1, p.z + 1.4, 0, 0, 0xe2e8f0);
        }
      },
      onCollision: (ev) => {
        if (vfxManager) vfxManager.spawnSparks(ev.x, ev.y, ev.z, ev.intensity);
        if (ev.involvesPlayer) {
          if (audioEngine) audioEngine.playImpact(ev.intensity);
          if (chaseCamera) {
            chaseCamera.addShake(ev.intensity * 0.72);
            if (ev.intensity > 0.45) chaseCamera.addFovKick?.(-0.35 * ev.intensity);
          }
          inputManager?.triggerHaptic?.(ev.intensity * 0.5, ev.intensity * 0.9, 75 + ev.intensity * 95);
        }
      },
      onRaceFinished: (summary) => {
        if (audioEngine) audioEngine.playFinishFanfare(summary.isPodium);
        if (summary.isPodium && vfxManager?.spawnCelebrationBurst && playerCar) {
          const p = playerCar.carPhysicsRoot.position;
          vfxManager.spawnCelebrationBurst(p.x, p.y, p.z);
        }
        if (onRaceFinished) onRaceFinished(summary);
      }
    });

    function sessionOvertakeCallout(newRank, isClean = false, usedSlingshot = false, rivalName = '') {
      if (!raceSession) return;
      const targetTag = rivalName ? ` ${rivalName.toUpperCase()}` : '';
      raceSession.sessionState.calloutText = usedSlingshot
        ? `SLINGSHOT PASS${targetTag ? ` ON${targetTag}` : ''}! P${newRank}  +13% N2O`
        : isClean
          ? `CLEAN PASS${targetTag ? ` ON${targetTag}` : ''}! P${newRank}  +8% N2O`
          : `PASSED${targetTag || ' RIVAL'} · P${newRank}`;
      raceSession.sessionState.calloutTimer = 1.65;
    }

    function sessionNearMissCallout(speedKmh = 0) {
      if (!raceSession) return;
      const u = getSpeedUnit();
      raceSession.sessionState.calloutText = `CLOSE PASS! ${formatSpeedValue(speedKmh, u)} ${getSpeedUnitLabel(u)}  +5% N2O`;
      raceSession.sessionState.calloutTimer = 1.45;
    }

    raceSession.resetRace({ difficulty: difficultyId, gridSlots });
    chaseCamera.setTarget(playerCar, playerController, sampledTrack);
    trackMeshBundle.updateCheckpointVisuals(raceSession.getNextCheckpointIndex());

    // 8. Time Attack 3D Ghost Hologram Car (Session Personal Best if available, else Gold-Pace marker)
    const hasPbGhost = Boolean(raceSession.sessionState.hasPersonalBestGhost);
    if (mode === 'time-attack' && (hasPbGhost || sampledTrack.targetTimesSec?.gold)) {
      const ghostCarId = hasPbGhost && personalBestGhost?.carId ? personalBestGhost.carId : carSpec.id;
      const ghostTint = hasPbGhost ? 0x38bdf8 : 0xfde047;
      ghostCar = buildCarEntity({
        carId: ghostCarId,
        overrideColorHex: ghostTint,
        assetManager,
        isPlayer: false
      });
      ghostHoloMat = new THREE.MeshStandardMaterial({
        name: hasPbGhost ? 'PersonalBestGhostHologram' : 'GoldPaceGhostHologram',
        color: ghostTint,
        emissive: hasPbGhost ? 0x38bdf8 : 0x00e5ff,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.34,
        roughness: 0.25,
        metalness: 0.35,
        depthWrite: false
      });
      ghostCar.carPhysicsRoot.traverse((ch) => {
        if (!ch.isMesh) return;
        ch.castShadow = false;
        ch.receiveShadow = false;
        const name = (ch.name || '').toLowerCase();
        if (name === '' && ch.parent === ghostCar.carPhysicsRoot) {
          ch.visible = false; // Hide ground light/shadow quads on ghost
          return;
        }
        if (ch.material) {
          if (Array.isArray(ch.material)) ch.material.forEach((m) => m?.dispose?.());
          else ch.material.dispose?.();
        }
        ch.material = ghostHoloMat;
      });
      const startGhostDist = sampledTrack.isLoop ? 0 : sampledTrack.checkpoints[0].distanceMeters;
      ghostLastDist = startGhostDist;
      if (hasPbGhost) {
        const pb = raceSession.sessionState.pbGhostPose;
        ghostLastDist = pb.dist;
        ghostCar.setPose(pb.x, pb.y, pb.z, pb.yaw, pb.pitch, pb.roll);
      } else {
        sampledTrack.getSampleAtDistanceInto(startGhostDist, _ghostSample);
        const gyaw = Math.atan2(-_ghostSample.flatTangent.x, -_ghostSample.flatTangent.z);
        ghostCar.setPose(
          _ghostSample.position.x,
          _ghostSample.position.y + 0.04,
          _ghostSample.position.z,
          gyaw,
          _ghostSample.slopeRad,
          _ghostSample.bankRad
        );
      }
      root.add(ghostCar.carPhysicsRoot);
    }

    poseInterpolator.track(playerCar.carPhysicsRoot, playerController.state);
    for (const ai of aiRivals) {
      poseInterpolator.track(ai.carWrapper.carPhysicsRoot, ai.vehicleController.state);
    }
    if (ghostCar) poseInterpolator.track(ghostCar.carPhysicsRoot);

    root.visible = true;

    return {
      trackDef,
      sampledTrack,
      raceSession,
      playerController
    };
  }

  function updateFixed(dt, playerInput, opts = {}) {
    if (!raceSession) return;
    if (raceSession.sessionState.calloutTimer > 0) {
      raceSession.sessionState.calloutTimer = Math.max(0, raceSession.sessionState.calloutTimer - dt);
    }
    raceSession.updateFixed(dt, playerInput, opts);

    if (playerController) {
      const pst = playerController.state;
      if (pst.justChargedDriftTier > 0) {
        audioEngine?.playDriftTierReady?.(pst.justChargedDriftTier);
      }
      if (pst.justTriggeredDriftPop > 0) {
        const tier = pst.justTriggeredDriftPop;
        audioEngine?.playDriftReleasePop?.(tier);
        chaseCamera?.addShake?.(tier >= 2 ? 0.22 : 0.12);
        chaseCamera?.addFovKick?.(tier >= 2 ? 1.0 : 0.6);
        playerCar?.triggerBackfire?.();
        inputManager?.triggerHaptic?.(tier >= 2 ? 0.55 : 0.35, tier >= 2 ? 0.45 : 0.25, tier >= 2 ? 120 : 85);
        if (vfxManager && playerCar) {
          const p = playerCar.carPhysicsRoot.position;
          const backX = Math.sin(pst.headingYawRad);
          const backZ = Math.cos(pst.headingYawRad);
          const sparks = tier >= 2 ? 22 : 12;
          for (let i = 0; i < sparks; i++) {
            vfxManager.spawnDriftTierSpark(p.x + backX * 2.1, p.y + 0.2, p.z + backZ * 2.1, backX, backZ, tier);
          }
        }
        if (raceSession.sessionState.calloutTimer <= 0.1) {
          raceSession.sessionState.calloutText = tier >= 2 ? 'DRIFT BOOST II  +10% N2O' : 'DRIFT BOOST  +5% N2O';
          raceSession.sessionState.calloutTimer = 1.1;
        }
      }
      if (pst.justTriggeredSlingshot) {
        audioEngine?.playSlingshotBurst?.();
        chaseCamera?.addShake?.(0.18);
        if (vfxManager && playerCar) {
          const p = playerCar.carPhysicsRoot.position;
          vfxManager.spawnShockwave(p.x, p.y, p.z, pst.headingYawRad);
        }
        if (raceSession.sessionState.calloutTimer <= 0.1) {
          raceSession.sessionState.calloutText = 'SLIPSTREAM SLINGSHOT! +5% N2O';
          raceSession.sessionState.calloutTimer = 1.45;
        }
      }
      if (pst.justLandedCrest > 0) {
        audioEngine?.playSuspensionThump?.(pst.justLandedCrest);
        chaseCamera?.addShake?.(pst.justLandedCrest * 0.14);
        inputManager?.triggerHaptic?.(0.25 * pst.justLandedCrest, 0.5 * pst.justLandedCrest, 75);
      }
    }

    if (trackMeshBundle) {
      const nextCpIdx = raceSession.getNextCheckpointIndex();
      trackMeshBundle.updateCheckpointVisuals(nextCpIdx, visualClock);
      if (trackMeshBundle.updateStartGantryLights) {
        const sst = raceSession.sessionState;
        trackMeshBundle.updateStartGantryLights(sst.raceState, sst.countdownSeconds, sst.goBannerTimer, nextCpIdx);
      }
    }
    if (ghostCar && ghostHoloMat && sampledTrack && raceSession) {
      const sst = raceSession.sessionState;
      const gDist = sst.goldGhostDistanceMeters || 0;
      if (sst.hasPersonalBestGhost && sst.pbGhostPose) {
        const pb = sst.pbGhostPose;
        ghostCar.setPose(pb.x, pb.y, pb.z, pb.yaw, pb.pitch, pb.roll);
      } else {
        sampledTrack.getSampleAtDistanceInto(gDist, _ghostSample);
        const gyaw = Math.atan2(-_ghostSample.flatTangent.x, -_ghostSample.flatTangent.z);
        ghostCar.setPose(
          _ghostSample.position.x,
          _ghostSample.position.y + 0.04,
          _ghostSample.position.z,
          gyaw,
          _ghostSample.slopeRad,
          _ghostSample.bankRad
        );
      }
      let stepDist = gDist - ghostLastDist;
      if (sampledTrack.isLoop && stepDist < -sampledTrack.totalLengthMeters * 0.5) {
        stepDist += sampledTrack.totalLengthMeters;
      }
      ghostLastDist = gDist;
      const gSpeed = sst.raceState === 'RACING' ? Math.max(0, stepDist / Math.max(0.001, dt)) : 0;
      ghostCar.applyVisualFeedback({ forwardSpeedMps: gSpeed, dt, brakeIntensity: 0, nitroIntensity: 0 });
      if (playerCar) {
        const dSq = ghostCar.carPhysicsRoot.position.distanceToSquared(playerCar.carPhysicsRoot.position);
        const fade = Math.max(0, Math.min(1, (Math.sqrt(dSq) - 2.0) / 3.0));
        ghostHoloMat.opacity = 0.34 * fade;
        ghostCar.carPhysicsRoot.visible = fade > 0.04;
      }
    }
    if (vfxManager) {
      if (playerController) vfxManager.emitForVehicle(playerController, dt);
      for (let i = 0; i < aiRivals.length; i++) {
        vfxManager.emitForVehicle(aiRivals[i].vehicleController, dt);
      }
    }
  }

  function updateVisuals(dt, camera) {
    visualClock += dt;
    if (terrainBundle?.update) terrainBundle.update(dt);
    if (backdropBundle) backdropBundle.update(dt);
    if (populatorBundle) populatorBundle.update(dt, camera);
    if (vfxManager) vfxManager.update(dt, camera, playerController?.state?.zone);
  }

  return {
    root,
    loadEvent,
    init: loadEvent,
    unload,
    dispose: unload,
    setVisible(v) {
      root.visible = Boolean(v);
    },
    updateFixed,
    fixedUpdate: updateFixed,
    updateVisuals,
    update: updateVisuals,
    // Render interpolation: snapshot before each fixed step, apply before drawing, restore after.
    snapshotPoses: () => poseInterpolator.snapshot(),
    applyRenderInterpolation: (alpha) => poseInterpolator.apply(alpha),
    restorePhysicsPoses: () => poseInterpolator.restore(),
    getActiveTrackId: () => activeTrackId,
    getRaceSession: () => raceSession,
    getPlayerController: () => playerController,
    getPlayerCar: () => playerCar,
    getSampledTrack: () => sampledTrack
  };
}
