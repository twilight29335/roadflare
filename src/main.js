import * as THREE from 'three';
import {
  UNIFIED_GRAPHICS_PROFILE,
  createUnifiedRenderer,
  createDaytimeSceneAndLights,
  updateDirectionalShadowFollow,
  attachViewportResizeHandler,
  createBoundedLoop
} from './core/GraphicsProfile.js';
import { createInputManager } from './core/InputManager.js';
import { createDefaultRoadDefinitions, HORIZON_ROUTES } from './road/RoadDefinitions.js';
import { roadSampler } from './road/RoadSampler.js';
import { createCarVehicleWrapper } from './vehicle/CarModelWrapper.js';
import { createArcadeVehicleController } from './vehicle/ArcadeVehicleController.js';
import { createChaseCameraController } from './vehicle/ChaseCameraController.js';
import { createHorizonWorldBuilder } from './world/HorizonWorldBuilder.js';
import { createAiRivalController } from './race/AiRivalController.js';
import { createRaceSessionController } from './race/RaceSessionController.js';
import { createStageProgressionManager } from './race/StageProgressionManager.js';
import { DEFAULT_RACE_SEED } from './race/SeededRandom.js';
import { createWebAudioManager } from './ui/WebAudioManager.js';

// ============================================================================
// PHASE 7 — COMPLETE UI/HUD, WEB AUDIO CUES, AND LINKED 3-STAGE PROGRESSION
// ============================================================================

const appContainer = document.getElementById('app');

// HUD DOM Elements
const elHudDistrict = document.getElementById('hud-district');
const elHudRouteTitle = document.getElementById('hud-route-title');
const elHudRank = document.getElementById('hud-rank');
const elHudTimer = document.getElementById('hud-timer');
const elHudCheckpoints = document.getElementById('hud-checkpoints');
const elHudDifficulty = document.getElementById('hud-difficulty');
const elHudProgressPct = document.getElementById('hud-progress-pct');
const elHudProgressFill = document.getElementById('hud-progress-fill');
const elDotPlayer = document.getElementById('dot-player');
const elDotRival1 = document.getElementById('dot-rival1');
const elDotRival2 = document.getElementById('dot-rival2');
const elHudSpeedNum = document.getElementById('hud-speed-num');
const elHudGear = document.getElementById('hud-gear');
const elHudHandling = document.getElementById('hud-handling');
const elHudNitroPct = document.getElementById('hud-nitro-pct');
const elHudNitroFill = document.getElementById('hud-nitro-fill');
const elHudCountdown = document.getElementById('hud-countdown');
const elHudWrongWay = document.getElementById('hud-wrong-way');
const elHudCpToast = document.getElementById('hud-cp-toast');

// Modal Overlays
const elTitleOverlay = document.getElementById('title-overlay');
const elTitleStageCards = document.getElementById('title-stage-cards');
const elPauseOverlay = document.getElementById('pause-overlay');
const elControlsOverlay = document.getElementById('controls-overlay');
const elResultsOverlay = document.getElementById('results-overlay');
const elResultsTitle = document.getElementById('results-title');
const elResultsSubtitle = document.getElementById('results-subtitle');
const elResultsUnlockBanner = document.getElementById('results-unlock-banner');
const elResultsBody = document.getElementById('results-standings-body');
const btnResultsNextStage = document.getElementById('btn-results-next-stage');

function formatRaceTime(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const centis = Math.floor((s - Math.floor(s)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

// 1. Unified Low-End-Compatible WebGLRenderer (DPR capped at <= 1.5)
const renderer = createUnifiedRenderer(appContainer);

// 2. Daytime Scene, Horizon-Matched Fog, Hemisphere Fill, and Single Sun Shadow Map
const { scene, camera, sunLight } = createDaytimeSceneAndLights();

// 3. Keyboard Input Manager & Procedural Web Audio Synthesizer
const inputManager = createInputManager();
const audioManager = createWebAudioManager();
const progressionManager = createStageProgressionManager();

// 4. Canonical Single-Source Road & Route Network (`ROAD_DATA_SPEC.md`)
const roadsById = createDefaultRoadDefinitions();
let activeRouteId = 'countryside-to-town-sprint';
let composedRoute = roadSampler.composeRoute(HORIZON_ROUTES[activeRouteId], roadsById, {
  spacingMeters: 1.5
});

// 5. Countryside + Small-Town World Builder (Batched `THREE.InstancedMesh`)
const worldBuilder = createHorizonWorldBuilder({ scene });
worldBuilder.buildFromComposedRoute(composedRoute);

// 6. Player Vehicle (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`) & Controller
const playerCar = createCarVehicleWrapper({
  liveryKey: 'player',
  modelKey: 'procedural-sports-car'
});
scene.add(playerCar.carPhysicsRoot);

const playerVehicleController = createArcadeVehicleController({
  carWrapper: playerCar,
  roadData: composedRoute
});

// 7. Dynamic Third-Person Chase Camera Controller
const chaseCamera = createChaseCameraController({
  camera,
  carWrapper: playerCar,
  vehicleController: playerVehicleController
});

// 8. Two Competitive AI Rivals (`Azure Pulse` left lane -2.1m, `Solar Vanguard` right lane +2.1m)
const rival01Car = createCarVehicleWrapper({
  liveryKey: 'rival01',
  modelKey: 'procedural-sports-car'
});
scene.add(rival01Car.carPhysicsRoot);

const rival01VehicleController = createArcadeVehicleController({
  carWrapper: rival01Car,
  roadData: composedRoute
});

const rival01Ai = createAiRivalController({
  id: 'rival01',
  name: 'Azure Pulse (AI 1)',
  carWrapper: rival01Car,
  vehicleController: rival01VehicleController,
  baseLateralOffsetMeters: -2.1,
  paceProfile: { baseCruiseSpeedMps: 32.8, cornerSensitivity: 24.5 }
});

const rival02Car = createCarVehicleWrapper({
  liveryKey: 'rival02',
  modelKey: 'procedural-sports-car'
});
scene.add(rival02Car.carPhysicsRoot);

const rival02VehicleController = createArcadeVehicleController({
  carWrapper: rival02Car,
  roadData: composedRoute
});

const rival02Ai = createAiRivalController({
  id: 'rival02',
  name: 'Solar Vanguard (AI 2)',
  carWrapper: rival02Car,
  vehicleController: rival02VehicleController,
  baseLateralOffsetMeters: 2.1,
  paceProfile: { baseCruiseSpeedMps: 33.2, cornerSensitivity: 25.5 }
});

// 9. UI State & Modal Management
let uiModalState = 'NONE'; // 'NONE' | 'TITLE' | 'PAUSED' | 'CONTROLS' | 'RESULTS'
let previousModalBeforeControls = 'NONE';
let pendingNextStageRouteId = null;
let debugTools = null;

function syncModalInputBlocking() {
  const isBlocked = uiModalState !== 'NONE';
  inputManager.setBlocked(isBlocked);

  if (elTitleOverlay) elTitleOverlay.style.display = uiModalState === 'TITLE' ? 'flex' : 'none';
  if (elPauseOverlay) elPauseOverlay.style.display = uiModalState === 'PAUSED' ? 'flex' : 'none';
  if (elControlsOverlay) elControlsOverlay.style.display = uiModalState === 'CONTROLS' ? 'flex' : 'none';
  if (elResultsOverlay) elResultsOverlay.style.display = uiModalState === 'RESULTS' ? 'flex' : 'none';
}

function updateMuteButtonsText() {
  const label = `Audio: ${audioManager.isMuted() ? 'MUTED' : 'ON'}`;
  const hudBtn = document.getElementById('btn-hud-mute');
  const titleBtn = document.getElementById('btn-title-mute');
  const pauseBtn = document.getElementById('btn-pause-mute');
  if (hudBtn) hudBtn.textContent = `${label} (M)`;
  if (titleBtn) titleBtn.textContent = label;
  if (pauseBtn) pauseBtn.textContent = label;
}

function renderTitleStageCards() {
  if (!elTitleStageCards) return;
  const stages = progressionManager.getStagesList();
  const selId = progressionManager.getSelectedRouteId();

  elTitleStageCards.innerHTML = stages
    .map((st) => {
      const isSelected = st.routeId === selId;
      const statusText = st.isCleared
        ? 'CLEARED ★'
        : st.isUnlocked
          ? 'UNLOCKED'
          : 'LOCKED';
      const bestText =
        st.bestTimeSeconds !== null
          ? `Best: ${formatRaceTime(st.bestTimeSeconds)} (#${st.bestRank})`
          : `${st.routeDef.checkpointDistancesMeters.length} Checkpoints`;

      return `
        <div class="stage-card ${isSelected ? 'selected' : ''} ${!st.isUnlocked ? 'locked' : ''}" data-route-id="${st.routeId}">
          <div class="stage-card-header">
            <span class="stage-card-num">Stage ${st.stageNumber}</span>
            <span class="stage-status-pill ${!st.isUnlocked ? 'locked' : ''}">${statusText}</span>
          </div>
          <div class="stage-card-title">${st.title}</div>
          <div class="stage-card-desc">${st.description}</div>
          <div class="stage-card-meta">${bestText}</div>
        </div>
      `;
    })
    .join('');

  elTitleStageCards.querySelectorAll('.stage-card').forEach((card) => {
    card.addEventListener('click', () => {
      const routeId = card.getAttribute('data-route-id');
      if (progressionManager.selectStage(routeId)) {
        renderTitleStageCards();
      }
    });
  });
}

function renderFinishResultsModal(summary) {
  const progOutcome = progressionManager.recordStageResult(
    activeRouteId,
    summary.playerRank,
    summary.playerTimeSeconds
  );
  pendingNextStageRouteId = progOutcome.nextStageRouteId;

  audioManager.playFinishFanfare(summary.isVictory);
  uiModalState = 'RESULTS';
  syncModalInputBlocking();

  if (elResultsTitle) {
    elResultsTitle.textContent = summary.isVictory
      ? 'VICTORY — 1ST PLACE!'
      : `FINISHED ${summary.playerRank === 2 ? '2ND' : '3RD'} PLACE`;
    elResultsTitle.style.color = summary.isVictory ? '#4ade80' : '#facc15';
  }
  if (elResultsSubtitle) {
    const diffPreset = progressionManager.getSelectedDifficultyPreset();
    elResultsSubtitle.textContent = `${composedRoute.routeName} (${diffPreset.label} AI) • Your Time: ${formatRaceTime(summary.playerTimeSeconds)}`;
  }
  if (elResultsUnlockBanner) {
    if (progOutcome.newlyUnlockedStage) {
      elResultsUnlockBanner.style.display = 'block';
      elResultsUnlockBanner.textContent = `NEW STAGE UNLOCKED: ${progOutcome.newlyUnlockedStage.title}!`;
    } else {
      elResultsUnlockBanner.style.display = 'none';
    }
  }
  if (btnResultsNextStage) {
    btnResultsNextStage.style.display = pendingNextStageRouteId ? 'inline-block' : 'none';
  }
  if (elResultsBody) {
    elResultsBody.innerHTML = summary.standings
      .map(
        (r) => `
        <tr style="${r.isPlayer ? 'color:#38bdf8;font-weight:700;' : ''}">
          <td>${r.rankLabel}</td>
          <td>${r.name}</td>
          <td>${r.passedCheckpointsCount} / ${r.totalCheckpoints}</td>
          <td>${r.hasFinished ? formatRaceTime(r.finishTimeSeconds) : `${(r.normalizedProgress * 100).toFixed(0)}%`}</td>
        </tr>
      `
      )
      .join('');
  }
}

// 10. Point-to-Point Race Session Controller (Fixed Seed `424242`)
const raceSession = createRaceSessionController({
  scene,
  worldBuilder,
  playerCar,
  playerVehicleController,
  chaseCamera,
  aiRivalControllers: [rival01Ai, rival02Ai],
  initialRoute: composedRoute,
  onCountdownTick: (countInt) => {
    audioManager.playCountdownBeep(countInt);
  },
  onCheckpointPassed: (cp, orderIndex) => {
    audioManager.playCheckpointChime(orderIndex, cp.isStart);
  },
  onRaceFinished: (summary) => {
    renderFinishResultsModal(summary);
  }
});

/**
 * Loads a selected stage route (`stage-1-countryside-sprint`, `stage-2-town-approach`, or `countryside-to-town-sprint`),
 * rebuilds the canonical road/world geometry for that route, and starts the race session.
 */
function launchStageRace(routeId = activeRouteId, options = {}) {
  const targetDef = HORIZON_ROUTES[routeId] || HORIZON_ROUTES['countryside-to-town-sprint'];
  activeRouteId = targetDef.id;
  progressionManager.selectStage(activeRouteId, { forceUnlock: true });

  composedRoute = roadSampler.composeRoute(targetDef, roadsById, {
    spacingMeters: 1.5
  });
  worldBuilder.buildFromComposedRoute(composedRoute);

  const difficultyKey =
    options.difficultyKey || progressionManager.getSelectedDifficultyKey();
  const seed = typeof options.seed === 'number' ? options.seed : DEFAULT_RACE_SEED;

  uiModalState = 'NONE';
  syncModalInputBlocking();

  raceSession.resetRace({
    composedRoute,
    seed,
    difficultyKey,
    skipCountdown: Boolean(options.skipCountdown)
  });

  if (import.meta.env.DEV && debugTools) {
    debugTools.setRoadAndRouteData(composedRoute);
  }
  return composedRoute;
}

// 11. Responsive Viewport Resize Handler (`1366×768` and `1920×1080`)
attachViewportResizeHandler(renderer, camera);

// 12. Single-Source Live Road Regeneration (`ROAD_DATA_SPEC.md` §8.2)
let singleSourceToggleState = false;

function rebuildCanonicalWorld() {
  return launchStageRace(activeRouteId);
}

function triggerSingleSourceUpdateTest() {
  singleSourceToggleState = !singleSourceToggleState;
  const countryRoad = roadsById['countryside-main-01'];
  countryRoad.centerline[3][0] = singleSourceToggleState ? 15 : 10;
  countryRoad.version += 1;
  return rebuildCanonicalWorld();
}

// 13. Wire All UI Buttons (Every visible button verified functional)
function openTitleModal() {
  renderTitleStageCards();
  uiModalState = 'TITLE';
  syncModalInputBlocking();
}

function openControlsModal() {
  previousModalBeforeControls = uiModalState;
  uiModalState = 'CONTROLS';
  syncModalInputBlocking();
}

function closeControlsModal() {
  uiModalState = previousModalBeforeControls;
  syncModalInputBlocking();
}

// Difficulty buttons on Title Screen
document.querySelectorAll('#title-difficulty-buttons .diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const diffKey = btn.getAttribute('data-diff');
    if (progressionManager.selectDifficulty(diffKey)) {
      document
        .querySelectorAll('#title-difficulty-buttons .diff-btn')
        .forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
    }
    btn.blur();
  });
});

document.getElementById('btn-title-start')?.addEventListener('click', (e) => {
  audioManager.ensureContext();
  launchStageRace(progressionManager.getSelectedRouteId());
  e.currentTarget.blur();
});

document.getElementById('btn-title-showcase')?.addEventListener('click', (e) => {
  audioManager.ensureContext();
  launchStageRace('countryside-to-town-sprint');
  e.currentTarget.blur();
});

document.getElementById('btn-title-unlock-all')?.addEventListener('click', (e) => {
  progressionManager.unlockAllStages();
  renderTitleStageCards();
  e.currentTarget.blur();
});

document.getElementById('btn-title-controls')?.addEventListener('click', (e) => {
  openControlsModal();
  e.currentTarget.blur();
});

document.getElementById('btn-title-mute')?.addEventListener('click', (e) => {
  audioManager.toggleMute();
  updateMuteButtonsText();
  e.currentTarget.blur();
});

// HUD Quick Action Buttons
document.getElementById('btn-hud-pause')?.addEventListener('click', (e) => {
  if (uiModalState === 'NONE') {
    uiModalState = 'PAUSED';
    syncModalInputBlocking();
  }
  e.currentTarget.blur();
});

document.getElementById('btn-hud-controls')?.addEventListener('click', (e) => {
  openControlsModal();
  e.currentTarget.blur();
});

document.getElementById('btn-hud-mute')?.addEventListener('click', (e) => {
  audioManager.toggleMute();
  updateMuteButtonsText();
  e.currentTarget.blur();
});

// Pause Overlay Buttons
document.getElementById('btn-pause-resume')?.addEventListener('click', (e) => {
  uiModalState = 'NONE';
  syncModalInputBlocking();
  e.currentTarget.blur();
});

document.getElementById('btn-pause-reset-cp')?.addEventListener('click', (e) => {
  uiModalState = 'NONE';
  syncModalInputBlocking();
  raceSession.resetPlayerToLastCheckpoint();
  e.currentTarget.blur();
});

document.getElementById('btn-pause-restart')?.addEventListener('click', (e) => {
  launchStageRace(activeRouteId);
  e.currentTarget.blur();
});

document.getElementById('btn-pause-controls')?.addEventListener('click', (e) => {
  openControlsModal();
  e.currentTarget.blur();
});

document.getElementById('btn-pause-mute')?.addEventListener('click', (e) => {
  audioManager.toggleMute();
  updateMuteButtonsText();
  e.currentTarget.blur();
});

document.getElementById('btn-pause-title')?.addEventListener('click', (e) => {
  openTitleModal();
  e.currentTarget.blur();
});

// Controls Guide Close Button
document.getElementById('btn-controls-close')?.addEventListener('click', (e) => {
  closeControlsModal();
  e.currentTarget.blur();
});

// Finish Results Overlay Buttons
document.getElementById('btn-results-next-stage')?.addEventListener('click', (e) => {
  if (pendingNextStageRouteId) {
    launchStageRace(pendingNextStageRouteId);
  }
  e.currentTarget.blur();
});

document.getElementById('btn-results-restart')?.addEventListener('click', (e) => {
  launchStageRace(activeRouteId);
  e.currentTarget.blur();
});

document.getElementById('btn-results-title')?.addEventListener('click', (e) => {
  openTitleModal();
  e.currentTarget.blur();
});

// 14. Compile-Time Gated Development-Only `?debug` Tools (`import.meta.env.DEV`)
if (import.meta.env.DEV) {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('debug')) {
    import('./debug/DebugTools.js').then(({ createDebugTools }) => {
      debugTools = createDebugTools({
        scene,
        renderer,
        roadData: composedRoute,
        onTeleport: (targetSpec) => {
          uiModalState = 'NONE';
          syncModalInputBlocking();
          raceSession.debugTeleportPlayer(targetSpec, { syncCheckpoints: false });
        },
        onSingleSourceRebuildTest: () => {
          triggerSingleSourceUpdateTest();
        }
      });
    });
  }
}

// 15. Fixed 60 Hz Simulation Step
function onFixedStep(fixedDt) {
  if (inputManager.consumeMute()) {
    audioManager.toggleMute();
    updateMuteButtonsText();
  }

  if (inputManager.consumePause()) {
    if (uiModalState === 'CONTROLS') {
      closeControlsModal();
    } else if (uiModalState === 'PAUSED') {
      uiModalState = 'NONE';
      syncModalInputBlocking();
    } else if (uiModalState === 'NONE') {
      uiModalState = 'PAUSED';
      syncModalInputBlocking();
    }
  }

  if (uiModalState !== 'NONE') {
    audioManager.updateContinuousAudio({ active: false });
    return;
  }

  if (inputManager.consumeReset()) {
    raceSession.resetPlayerToLastCheckpoint();
    return;
  }

  inputManager.recomputeState();
  raceSession.updateFixed(fixedDt, inputManager.state);

  const pst = playerVehicleController.state;
  audioManager.updateContinuousAudio({
    active: raceSession.sessionState.raceState === 'RACING',
    speedMps: pst.speedMps,
    throttle: inputManager.state.throttle,
    isDrifting: pst.isDrifting,
    isTouchingBoundary: pst.isTouchingBoundary,
    isBoosting: pst.isBoosting
  });
}

// 16. Per-Frame Render & Telemetry Update
let hudRefreshTimer = 0;

function onFrameRender(clampedDt, rawDt) {
  if (uiModalState === 'NONE') {
    chaseCamera.update(clampedDt);
  }

  // Keep single directional shadow map centered on player car
  updateDirectionalShadowFollow(sunLight, playerCar.carPhysicsRoot.position);

  renderer.render(scene, camera);

  // Update Live HUD
  hudRefreshTimer += clampedDt;
  if (hudRefreshTimer >= 0.06) {
    hudRefreshTimer = 0;
    const pst = playerVehicleController.state;
    const sst = raceSession.sessionState;
    const pr = raceSession.playerRacer;
    const totalLen = Math.max(1, composedRoute.totalLengthMeters);

    if (elHudRouteTitle) {
      elHudRouteTitle.textContent = composedRoute.shortTitle || sst.routeName;
    }
    if (elHudRank) {
      elHudRank.textContent = sst.playerRankText;
      elHudRank.style.color =
        sst.playerRank === 1 ? '#4ade80' : sst.playerRank === 2 ? '#facc15' : '#f87171';
    }
    if (elHudTimer) {
      elHudTimer.textContent = formatRaceTime(sst.elapsedRaceSeconds);
    }
    if (elHudCheckpoints) {
      elHudCheckpoints.textContent = `${pr.passedCheckpointsCount} / ${sst.totalCheckpoints} (${Math.round(sst.nextGateDistanceMeters)}m)`;
    }
    if (elHudDifficulty) {
      const diffPreset = progressionManager.getSelectedDifficultyPreset();
      elHudDifficulty.textContent = diffPreset.label;
    }

    const playerPct = THREE.MathUtils.clamp((pr.routeDistanceMeters / totalLen) * 100, 0, 100);
    const r1Pct = THREE.MathUtils.clamp(
      (raceSession.racers[1].routeDistanceMeters / totalLen) * 100,
      0,
      100
    );
    const r2Pct = THREE.MathUtils.clamp(
      (raceSession.racers[2].routeDistanceMeters / totalLen) * 100,
      0,
      100
    );

    if (elHudProgressPct) {
      elHudProgressPct.textContent = `${playerPct.toFixed(1)}%`;
    }
    if (elHudProgressFill) {
      elHudProgressFill.style.width = `${playerPct.toFixed(1)}%`;
    }
    if (elDotPlayer) elDotPlayer.style.left = `${playerPct.toFixed(1)}%`;
    if (elDotRival1) elDotRival1.style.left = `${r1Pct.toFixed(1)}%`;
    if (elDotRival2) elDotRival2.style.left = `${r2Pct.toFixed(1)}%`;

    if (elHudSpeedNum) {
      elHudSpeedNum.textContent = String(Math.round(pst.speedKmh));
    }
    if (elHudGear) {
      elHudGear.textContent = pst.gear;
    }
    if (elHudDistrict) {
      const isTown = pst.districtId === 'small-town';
      elHudDistrict.textContent = isTown ? 'SMALL TOWN' : 'COUNTRYSIDE';
      elHudDistrict.style.background = isTown
        ? 'rgba(56, 189, 248, 0.22)'
        : 'rgba(16, 185, 129, 0.22)';
      elHudDistrict.style.borderColor = isTown
        ? 'rgba(56, 189, 248, 0.55)'
        : 'rgba(16, 185, 129, 0.55)';
      elHudDistrict.style.color = isTown ? '#7dd3fc' : '#6ee7b7';
    }
    if (elHudHandling) {
      if (pst.isTouchingBoundary) {
        elHudHandling.textContent = 'WALL SLIDE';
        elHudHandling.style.color = '#fbbf24';
      } else if (pst.isBoosting) {
        elHudHandling.textContent = 'NITRO BOOST';
        elHudHandling.style.color = '#38bdf8';
      } else if (pst.isDrifting) {
        elHudHandling.textContent = 'HANDBRAKE DRIFT';
        elHudHandling.style.color = '#f472b6';
      } else {
        elHudHandling.textContent = 'GRIP';
        elHudHandling.style.color = '#4ade80';
      }
    }
    if (elHudNitroPct) {
      elHudNitroPct.textContent = `NITRO ${Math.round(pst.nitroAmount)}%`;
    }
    if (elHudNitroFill) {
      elHudNitroFill.style.width = `${pst.nitroAmount.toFixed(1)}%`;
    }

    // Countdown Banner
    if (elHudCountdown) {
      if (sst.raceState === 'COUNTDOWN') {
        elHudCountdown.style.display = 'block';
        elHudCountdown.textContent = String(Math.max(1, Math.ceil(sst.countdownSeconds)));
        elHudCountdown.style.color = '#facc15';
      } else if (sst.goBannerTimer > 0) {
        elHudCountdown.style.display = 'block';
        elHudCountdown.textContent = 'GO!';
        elHudCountdown.style.color = '#4ade80';
      } else {
        elHudCountdown.style.display = 'none';
      }
    }

    // Wrong-Way Warning Banner
    if (elHudWrongWay) {
      elHudWrongWay.style.display = pst.isWrongWay ? 'block' : 'none';
    }

    // Checkpoint Pass Toast
    if (elHudCpToast) {
      if (sst.checkpointToastTimer > 0 && sst.checkpointToastText) {
        elHudCpToast.style.display = 'block';
        elHudCpToast.textContent = sst.checkpointToastText;
      } else {
        elHudCpToast.style.display = 'none';
      }
    }
  }

  // Update Dev-Only `?debug` Overlay if active
  if (import.meta.env.DEV && debugTools) {
    const pst = playerVehicleController.state;
    const sst = raceSession.sessionState;
    const pr = raceSession.playerRacer;

    debugTools.update(rawDt, {
      speedMetersPerSecond: pst.speedMps,
      roadId: pst.roadId,
      sampleIndex: pst.sampleIndex,
      lateralOffsetMeters: pst.lateralOffsetMeters,
      routeDistanceMeters: pst.routeDistanceMeters,
      normalizedProgress: pst.normalizedProgress,
      nextRequiredCheckpointIndex: pr.nextRequiredCheckpointIndex,
      rankText: sst.playerRankText,
      aiStates: [
        {
          state: rival01Ai.aiState.behaviorState,
          speedMps: rival01VehicleController.state.speedMps,
          lateralOffset: rival01VehicleController.state.lateralOffsetMeters,
          stuckTimer: rival01Ai.aiState.stuckTimer
        },
        {
          state: rival02Ai.aiState.behaviorState,
          speedMps: rival02VehicleController.state.speedMps,
          lateralOffset: rival02VehicleController.state.lateralOffsetMeters,
          stuckTimer: rival02Ai.aiState.stuckTimer
        }
      ]
    });
  }
}

// Boot cleanly onto Title Screen
openTitleModal();

const loop = createBoundedLoop({
  onFixedStep,
  onFrameRender
});
loop.start();

// Expose Phase 7 runtime API for inspection and testing
window.__HORIZON_APP__ = {
  profile: UNIFIED_GRAPHICS_PROFILE.profileName,
  raceSession,
  progressionManager,
  audioManager,
  roadsById,
  getComposedRoute: () => composedRoute,
  launchStageRace,
  openTitleModal,
  openControlsModal,
  closeControlsModal,
  rebuildCanonicalWorld,
  triggerSingleSourceUpdateTest
};
