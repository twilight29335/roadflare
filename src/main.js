import * as THREE from 'three';
import './ui/styles/horizon.css';
import { createEventBus } from './core/EventBus.js';
import { createGameStateMachine, GAME_STATES } from './core/GameStateMachine.js';
import { createSaveSystem } from './core/SaveSystem.js';
import { createAssetManager } from './core/AssetManager.js';
import { createInputManager } from './core/InputManager.js';
import { createBoundedLoop } from './core/GraphicsProfile.js';
import { createLogger } from './core/Logger.js';
import { createRenderer } from './render/Renderer.js';
import { createEnvironmentController } from './render/Environment.js';
import { createPostFX } from './render/PostFX.js';
import { createShaderWarmup } from './render/ShaderWarmup.js';
import { createGarageStage } from './world/GarageStage.js';
import { disposeHierarchy } from './world/WorldDisposal.js';
import { buildCarEntity, disposeProceduralCaches as disposeCarProceduralCaches } from './vehicle/CarBuilder.js';
import { disposeProceduralCaches as disposeTrackProceduralCaches } from './track/TrackMeshBuilder.js';
import { createChaseCameraController } from './vehicle/ChaseCameraController.js';
import { createVfxManager } from './vfx/VfxManager.js';
import { createAudioEngine } from './audio/AudioEngine.js';
import { createRaceScene } from './race/RaceScene.js';
import { createCupSessionManager } from './race/CupSessionManager.js';
import { pickRivalToWatch } from './race/AiPersonalities.js';
import { createHudController, buildCountdownGoalLine } from './ui/HudController.js';
import { createMenuController } from './ui/MenuController.js';
import { createMenuNavigator } from './ui/MenuNavigator.js';
import { TRACK_DEFINITIONS, TRACK_LIST } from './track/TrackDefinitions.js';
import { CAR_CATALOG, PAINT_BY_ID } from './vehicle/CarCatalog.js';

const log = createLogger('Roadflare');

// ============================================================================
// Roadflare — Clean Modular Bootstrap & State Machine Orchestrator
// ============================================================================

const appEl = document.getElementById('app');
const curtainEl = document.getElementById('screen-transition-curtain');
const menuDragHintEl = document.getElementById('menu-drag-hint');
const eventBus = createEventBus();

const stateMachine = createGameStateMachine(eventBus);
const saveSystem = createSaveSystem();
const assetManager = createAssetManager();

function triggerScreenCurtain() {
  if (!curtainEl || saveSystem.data.settings.reducedMotion) return;
  curtainEl.classList.remove('active');
  void curtainEl.offsetWidth;
  curtainEl.classList.add('active');
}

const inputManager = createInputManager({
  initialBindings: saveSystem.data.settings.keyBindings,
  onFocusLost: () => {
    if (stateMachine.getState() === GAME_STATES.RACE) {
      stateMachine.transition(GAME_STATES.PAUSED);
    }
  }
});

// 1. Renderer, Scene, Camera, Environment (HDRI + Sun + Fog), Single-Pass PostFX
let rendererBundle = null;
let renderer = null;
let envController = null;
let postFx = null;
let initError = null;

const scene = new THREE.Scene();
scene.name = 'RoadflareMainScene';
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 2200);

try {
  rendererBundle = createRenderer(appEl, {
    resolutionScale: saveSystem.data.settings.resolutionScale
  });
  renderer = rendererBundle.renderer;
  envController = createEnvironmentController({ scene, renderer, assetManager });
  postFx = createPostFX({
    renderer,
    scene,
    camera,
    enabled: saveSystem.data.settings.postFxEnabled
  });
} catch (err) {
  initError = err;
}

const chaseCamera = createChaseCameraController({ camera });
chaseCamera.setMode(saveSystem.data.settings.cameraMode || 'chase-near');
chaseCamera.setShakeEnabled(saveSystem.data.settings.cameraShake !== false);
inputManager.setHapticsEnabled(saveSystem.data.settings.cameraShake !== false);

const audioEngine = createAudioEngine({ assetManager });
audioEngine.setSettings(saveSystem.data.settings);

const vfxManager = createVfxManager({ scene, assetManager });

// 2. Showroom Turntable Stage & Cup Session Manager
let garageStage = null;
let showcaseCar = null;
let showcaseCarId = null;
let showcasePaintId = null;
let showcaseRevTimer = 0;

const cupManager = createCupSessionManager({ saveSystem });

function triggerShowcaseRev() {
  if (!showcaseCar) return;
  showcaseRevTimer = 0.92;
  showcaseCar.triggerBackfire();
  audioEngine.unlockAndDecode().then(() => {
    audioEngine.playShowroomRev(showcaseCar.spec?.engineProfile || 'hyper');
  });
}

function refreshShowcaseCar(carId, paintId) {
  if (!garageStage) return;
  if (showcaseCar && showcaseCarId === carId) {
    if (showcasePaintId !== paintId) {
      const paint = PAINT_BY_ID[paintId];
      if (paint) showcaseCar.setPaintColor(paint.hex);
      showcasePaintId = paintId;
    }
    return;
  }
  while (garageStage.turntableMount.children.length > 0) {
    disposeHierarchy(garageStage.turntableMount.children[0]);
  }
  showcaseCar = buildCarEntity({ carId, paintId, assetManager });
  showcaseCarId = carId;
  showcasePaintId = paintId;
  garageStage.turntableMount.add(showcaseCar.carPhysicsRoot);
}

function enterShowroomMode() {
  raceScene.setVisible(false);
  raceScene.unload();
  if (garageStage) garageStage.group.visible = true;
  if (envController) {
    envController.applyTheme('garage');
    envController.updateShadowTarget({ x: 0, y: 0, z: 0 });
  }
  refreshShowcaseCar(saveSystem.data.selectedCarId, saveSystem.data.selectedPaintId);
  hudController.setVisible(false);
  inputManager.setBlocked(true);
  audioEngine.updateEngine({ active: false });
  audioEngine.updateRivalEngines({ active: false });
  audioEngine.setMusicMode('menu');
}

// 3. Race Scene & HUD
let sawTouchInteraction = false;
function isCoarsePointerDevice() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return Boolean(window.matchMedia('(pointer: coarse)').matches);
}
function isTouchCapableDevice() {
  if (sawTouchInteraction) return true;
  return isCoarsePointerDevice();
}

const hudController = createHudController({
  inputManager,
  audioEngine,
  onPauseRequest: () => {
    if (stateMachine.getState() === GAME_STATES.RACE) {
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.PAUSED);
    }
  },
  onCameraCycleRequest: () => {
    if (stateMachine.getState() === GAME_STATES.RACE) {
      audioEngine.playUiClick();
      inputManager.triggerCameraCycle();
    }
  },
  onResetRequest: () => {
    if (stateMachine.getState() === GAME_STATES.RACE) {
      audioEngine.playUiClick();
      inputManager.triggerReset();
    }
  }
});

function syncShowroomHintLabel(touchActive) {
  if (!menuDragHintEl) return;
  if (touchActive) {
    menuDragHintEl.textContent = 'Swipe to rotate · Tap the car to rev';
  } else if (inputManager.getActiveDevice() === 'gamepad') {
    menuDragHintEl.innerHTML = 'Drag to rotate · <kbd>A</kbd> select';
  } else {
    menuDragHintEl.innerHTML = 'Drag to rotate · <kbd>Space</kbd> to rev';
  }
}

let initializedTouchDefault = false;
function syncTouchControlsVisibility() {
  const pref = saveSystem.data.settings.touchControls || 'auto';
  const show = pref === 'on' ? true : pref === 'off' ? false : isTouchCapableDevice();
  hudController.setTouchControlsVisible(show);
  inputManager.setTouchAutoAccelerate(show);
  if (show && (pref === 'on' || !initializedTouchDefault) && inputManager.getActiveDevice() !== 'gamepad') {
    inputManager.setActiveDevice('touch');
  } else if (!show && inputManager.getActiveDevice() === 'touch') {
    inputManager.setActiveDevice('keyboard');
  }
  initializedTouchDefault = true;
  syncShowroomHintLabel(show);
}

function applyUiVisualSettings(settings) {
  const scale = settings.uiScale ?? 1.0;
  document.documentElement?.style.setProperty('--ui-scale', String(scale));
  document.body?.classList.toggle('reduced-motion', Boolean(settings.reducedMotion));
  document.body?.classList.toggle('hud-minimal', settings.hudLayout === 'minimal');
  inputManager.setKeyBindings(settings.keyBindings);
  hudController.setHudPreferences({
    speedUnit: settings.speedUnit || 'kmh',
    drivingHints: settings.drivingHints !== false,
    speedLines: settings.speedLinesEnabled !== false,
    reducedMotion: Boolean(settings.reducedMotion)
  });
  syncTouchControlsVisibility();
}

applyUiVisualSettings(saveSystem.data.settings);

window.addEventListener(
  'touchstart',
  () => {
    if (!sawTouchInteraction) {
      sawTouchInteraction = true;
      inputManager.setActiveDevice('touch');
      syncTouchControlsVisibility();
    }
  },
  { passive: true }
);

window.addEventListener('keydown', () => {
  if (sawTouchInteraction && !isCoarsePointerDevice()) {
    sawTouchInteraction = false;
    syncTouchControlsVisibility();
  }
});

window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'mouse' && sawTouchInteraction && !isCoarsePointerDevice()) {
      sawTouchInteraction = false;
      inputManager.setActiveDevice('keyboard');
      syncTouchControlsVisibility();
    }
  },
  { passive: true }
);

const raceScene = createRaceScene({
  scene,
  assetManager,
  vfxManager,
  chaseCamera,
  audioEngine,
  inputManager,
  eventBus,
  getSpeedUnit: () => saveSystem.data.settings.speedUnit || 'kmh',
  getFairRivals: () => saveSystem.data.settings.fairRivals !== false,
  onRaceFinished: (summary) => {
    const outcome = saveSystem.recordRaceResult({
      trackId: summary.trackId,
      rank: summary.playerRank,
      totalTimeSec: summary.playerTimeSec,
      bestLapSec: summary.bestLapSec,
      mode: summary.mode || 'race',
      difficultyId: summary.difficultyId,
      cleanOvertakes: summary.cleanOvertakes || 0,
      nearMisses: summary.nearMisses || 0,
      cleanSectors: summary.cleanSectors || 0,
      wallHits: summary.wallHits ?? 0,
      driftBoosts: summary.driftBoosts || 0,
      perfectLaunch: Boolean(summary.perfectLaunch),
      speedTrapBestKmh: summary.speedTrapBestKmh || 0,
      speedTrapBeaten: summary.speedTrapBeaten || 0,
      topSpeedKmh: summary.topSpeedKmh || 0
    });
    if (summary.mode !== 'time-attack') {
      saveSystem.recordHeadToHead(summary.standings);
    } else if (summary.recordedGhost) {
      saveSystem.setTimeAttackGhost(summary.trackId, {
        ...summary.recordedGhost,
        carId: saveSystem.data.selectedCarId
      });
    }

    const cupSummary = cupManager.isActive() ? cupManager.recordRoundResult(summary.standings) : null;
    menuController.renderResults(summary, outcome, cupSummary);
    stateMachine.transition(GAME_STATES.RESULTS);
  }
});

const shaderWarmup = createShaderWarmup({
  renderer,
  scene,
  camera,
  envController,
  postFx,
  raceScene
});

// 4. Menu Navigator & Menu Controller
let menuController = null;
const menuNavigator = createMenuNavigator({
  stateMachine,
  audioEngine,
  inputManager,
  onBackRequest: () => menuController?.handleEscapeBack()
});

let lastEventMode = 'race';

function buildPauseContext() {
  const rs = raceScene.getRaceSession();
  const trk = raceScene.getSampledTrack();
  const car = CAR_CATALOG[saveSystem.data.selectedCarId];
  const cupMeta = cupManager.getMeta();
  if (!rs || !trk) {
    return { isCup: Boolean(cupMeta), summaryText: 'Race Suspended' };
  }
  const sst = rs.sessionState;
  const pr = rs.playerRacer;
  const modeStr =
    sst.mode === 'time-attack'
      ? 'Time Attack'
      : cupMeta
        ? `Roadflare Cup Rd ${cupMeta.round}/${cupMeta.totalRounds}`
        : `${(saveSystem.data.selectedDifficulty || 'pro').toUpperCase()} AI`;
  const progStr = sst.isLoop
    ? `Lap ${pr.lap}/${sst.totalLaps}`
    : `${Math.round((rs.playerRacer.controller.state.normalizedProgress || 0) * 100)}%`;
  const posStr = sst.mode === 'time-attack' ? 'Solo' : `P${sst.playerRank}/${sst.totalRacers}`;
  return {
    isCup: Boolean(cupMeta),
    summaryText: `${trk.name} · ${modeStr} · ${progStr} · ${posStr}${car ? ` · ${car.name}` : ''}`
  };
}

menuController = createMenuController({
  stateMachine,
  saveSystem,
  audioEngine,
  inputManager,
  onScreenShown: (screenName, rootEl) => {
    menuNavigator.onScreenShown(screenName, rootEl);
  },
  getPauseContext: buildPauseContext,
  onPreviewCarChange: (carId, paintId) => {
    refreshShowcaseCar(carId, paintId);
  },
  onPreviewPaintChange: (paintId) => {
    if (showcaseCar) {
      const paint = PAINT_BY_ID[paintId];
      if (paint) showcaseCar.setPaintColor(paint.hex);
      showcasePaintId = paintId;
    }
  },
  onShowroomCameraPreset: (preset) => {
    chaseCamera.setShowroomPreset(preset);
  },
  onRevShowcaseCar: () => {
    triggerShowcaseRev();
  },
  onStartRace: (trackId) => {
    cupManager.clear();
    launchRace(trackId, { mode: 'race' });
  },
  onStartTimeAttack: (trackId) => {
    cupManager.clear();
    launchRace(trackId, { mode: 'time-attack' });
  },
  onStartCup: () => {
    const trackIds = TRACK_LIST.map((t) => t.id);
    cupManager.start(trackIds);
    saveSystem.selectTrack(trackIds[0]);
    launchRace(trackIds[0], { mode: 'race' });
  },
  onAdvanceCup: () => {
    const nextTid = cupManager.advanceRound();
    if (!nextTid) return;
    saveSystem.selectTrack(nextTid);
    launchRace(nextTid, { mode: 'race' });
  },
  onResumeRace: () => {
    stateMachine.transition(GAME_STATES.RACE);
  },
  onRestartRace: () => {
    cupManager.prepareRestartRound();
    const tid = raceScene.getActiveTrackId() || saveSystem.data.selectedTrackId;
    const activeMode = raceScene.getRaceSession()?.sessionState?.mode || lastEventMode || 'race';
    launchRace(tid, { mode: activeMode });
  },
  onResetCheckpoint: () => {
    const rs = raceScene.getRaceSession();
    if (rs) rs.resetPlayerToLastCheckpoint();
    stateMachine.transition(GAME_STATES.RACE);
  },
  onAbortRaceToMenu: () => {
    cupManager.clear();
    stateMachine.transition(GAME_STATES.MAIN_MENU);
  },
  onSettingsChanged: (settings) => {
    audioEngine.setSettings(settings);
    chaseCamera.setShakeEnabled(settings.cameraShake !== false);
    inputManager.setHapticsEnabled(settings.cameraShake !== false);
    applyUiVisualSettings(settings);
    if (postFx) postFx.setEnabled(settings.postFxEnabled);
    if (rendererBundle) {
      const sz = rendererBundle.setResolutionScale(settings.resolutionScale);
      if (postFx) postFx.setSize(sz.width, sz.height);
    }
  }
});

let raceLaunchToken = 0;

function launchRace(trackId, { mode = 'race' } = {}) {
  lastEventMode = mode;
  triggerScreenCurtain();
  const trackDef = TRACK_DEFINITIONS[trackId] || TRACK_DEFINITIONS['greenvale-circuit'];
  if (garageStage) garageStage.group.visible = false;
  envController.applyTheme(trackDef.theme);

  const token = ++raceLaunchToken;
  raceScene.setVisible(false);
  curtainEl?.classList.add('hold');

  // Ensure any deferred track-specific scenery models (e.g. Harbor Town GLBs) are loaded before
  // building the race scene, then compile shaders and upload textures/geometry behind the curtain.
  assetManager
    .ensureTrackModels(trackDef.theme)
    .then(() => shaderWarmup.waitIdle())
    .then(() => {
      if (token !== raceLaunchToken) return null;

      const savedRec = saveSystem.data.tracks?.[trackDef.id];
      const pbGhost = mode === 'time-attack' ? saveSystem.getTimeAttackGhost(trackDef.id) : null;
      const cupGridSlots = cupManager.getGridSlots();
      const loaded = raceScene.loadEvent({
        trackId: trackDef.id,
        carId: saveSystem.data.selectedCarId,
        paintId: saveSystem.data.selectedPaintId,
        difficultyId: saveSystem.data.selectedDifficulty,
        mode,
        referenceBestTimeSec: savedRec?.bestTimeSec ?? null,
        referenceBestLapSec: savedRec?.bestLapSec ?? null,
        personalBestGhost: pbGhost,
        gridSlots: cupGridSlots
      });

      const cupMeta = cupManager.getMeta();
      const rivalToWatch =
        mode === 'time-attack'
          ? null
          : pickRivalToWatch({
              trackTheme: trackDef.theme,
              headToHead: saveSystem.data.headToHead,
              cupTotals: cupManager.getSnapshotTotals()
            });
      const goalLine = buildCountdownGoalLine({
        trackDef,
        mode,
        cupMeta,
        pbTimeSec: pbGhost?.totalTimeSec ?? savedRec?.bestTimeSec ?? null
      });
      hudController.setupMinimap(loaded.sampledTrack, loaded.raceSession.racers, {
        cupMeta,
        mode,
        rivalToWatch,
        goalLine,
        pbTimeSec: pbGhost?.totalTimeSec ?? null
      });
      hudController.setCameraModeLabel(chaseCamera.getMode());

      raceScene.setVisible(false);
      return shaderWarmup.warmUpRaceShaders(trackDef.theme).then(() => loaded);
    })
    .then((loaded) => {
      // A newer launch, or leaving to a menu, replaced or unloaded this race while it compiled.
      if (!loaded || token !== raceLaunchToken || raceScene.getRaceSession() !== loaded.raceSession) {
        if (token === raceLaunchToken) curtainEl?.classList.remove('hold');
        return;
      }
      raceScene.setVisible(true);
      shaderWarmup.uploadSceneTextures(scene);
      shaderWarmup.uploadSceneGeometry(scene);
      chaseCamera.snapToTarget();
      const pCar = raceScene.getPlayerCar();
      if (pCar) envController.updateShadowTarget(pCar.carPhysicsRoot.position);
      if (!webglContextLost && postFx) postFx.render(0);
      curtainEl?.classList.remove('hold');
      stateMachine.transition(GAME_STATES.RACE, { force: true });
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        stateMachine.transition(GAME_STATES.PAUSED);
      }
    })
    .catch((err) => {
      if (token !== raceLaunchToken) return;
      curtainEl?.classList.remove('hold');
      raceScene.unload();
      log.warn('Race launch failed:', err);
      stateMachine.transition(GAME_STATES.TRACK_SELECT, { force: true });
    });
}

// 5. Register Game States
stateMachine.register(GAME_STATES.LOADING, {
  onEnter() {
    menuController.showScreen('loading');
    hudController.setVisible(false);
    inputManager.setBlocked(true);
  }
});

stateMachine.register(GAME_STATES.MAIN_MENU, {
  onEnter() {
    cupManager.clear();
    audioEngine.setPaused?.(false);
    enterShowroomMode();
    menuController.renderMainMenuSummary();
    menuController.showScreen('mainMenu');
  }
});

stateMachine.register(GAME_STATES.HOW_TO_PLAY, {
  onEnter() {
    menuController.showScreen('howToPlay');
    inputManager.setBlocked(true);
  }
});

stateMachine.register(GAME_STATES.GARAGE, {
  onEnter() {
    enterShowroomMode();
    menuController.renderGarage();
    menuController.showScreen('garage');
  }
});

stateMachine.register(GAME_STATES.TRACK_SELECT, {
  onEnter() {
    cupManager.clear();
    enterShowroomMode();
    menuController.renderTrackSelect();
    menuController.showScreen('trackSelect');
  }
});

stateMachine.register(GAME_STATES.SETTINGS, {
  onEnter() {
    menuController.renderSettings();
    menuController.showScreen('settings');
    inputManager.setBlocked(true);
  }
});

stateMachine.register(GAME_STATES.CREDITS, {
  onEnter() {
    menuController.showScreen('credits');
    inputManager.setBlocked(true);
  }
});

stateMachine.register(GAME_STATES.RACE, {
  onEnter() {
    audioEngine.setPaused?.(false);
    menuController.hideAllScreens();
    hudController.setVisible(true);
    inputManager.setBlocked(false);
    audioEngine.setMusicMode('race');
  }
});

stateMachine.register(GAME_STATES.PAUSED, {
  onEnter() {
    audioEngine.setPaused?.(true);
    menuController.showScreen('pause');
    inputManager.setBlocked(true);
    audioEngine.updateEngine({ active: false });
    audioEngine.updateRivalEngines({ active: false });
  }
});

stateMachine.register(GAME_STATES.RESULTS, {
  onEnter() {
    audioEngine.setPaused?.(false);
    menuController.showScreen('results');
    hudController.setVisible(false);
    inputManager.setBlocked(true);
    audioEngine.updateEngine({ active: false });
    audioEngine.updateRivalEngines({ active: false });
    audioEngine.setMusicMode('menu');
  }
});

// 6. Interactive Turntable Drag / Tap-Rev in Main Menu & Garage + WebGL Context Recovery
let isDraggingTurntable = false;
let pointerMovedDist = 0;
let lastPointerX = 0;
let lastPointerY = 0;
let webglContextLost = false;
const webglBannerEl = document.getElementById('webgl-context-banner');

if (renderer?.domElement) {
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    webglContextLost = true;
    shaderWarmup.dispose();
    disposeTrackProceduralCaches();
    disposeCarProceduralCaches();
    if (webglBannerEl) webglBannerEl.classList.remove('hidden');
    if (stateMachine.getState() === GAME_STATES.RACE) {
      stateMachine.transition(GAME_STATES.PAUSED);
    }
  });

  renderer.domElement.addEventListener('webglcontextrestored', () => {
    webglContextLost = false;
    if (webglBannerEl) webglBannerEl.classList.add('hidden');
    onResize();
  });

  renderer.domElement.addEventListener('contextmenu', (e) => {
    if (stateMachine.getState() === GAME_STATES.RACE) {
      e.preventDefault();
    }
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    const st = stateMachine.getState();
    if (st !== GAME_STATES.MAIN_MENU && st !== GAME_STATES.GARAGE) return;
    isDraggingTurntable = true;
    pointerMovedDist = 0;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  });
}

window.addEventListener('pointermove', (e) => {
  if (!isDraggingTurntable) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  pointerMovedDist += Math.hypot(dx, dy);
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  chaseCamera.dragOrbit(dx, dy);
});

window.addEventListener('pointerup', (e) => {
  if (isDraggingTurntable && pointerMovedDist < 6 && e.pointerType === 'touch') {
    const st = stateMachine.getState();
    if (st === GAME_STATES.MAIN_MENU || st === GAME_STATES.GARAGE) {
      triggerShowcaseRev();
    }
  }
  isDraggingTurntable = false;
});

// Showroom Engine Rev shortcut (Results R/Enter shortcuts live in MenuController)
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const st = stateMachine.getState();
  if (
    (e.code === 'KeyV' || (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON')) &&
    (st === GAME_STATES.MAIN_MENU || st === GAME_STATES.GARAGE)
  ) {
    e.preventDefault();
    triggerShowcaseRev();
  }
});

// 7. Responsive Resize Handler
function onResize() {
  if (!rendererBundle || !postFx) return;
  const sz = rendererBundle.applySize();
  camera.aspect = sz.width / sz.height;
  camera.updateProjectionMatrix();
  postFx.setSize(sz.width, sz.height);
}
window.addEventListener('resize', onResize);

// 8. Dev-Only `?debug` Telemetry & Checkpoint Teleport Overlay (`import.meta.env.DEV` stripped in production)
let debugOverlay = null;
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug')) {
  import('./debug/DebugOverlay.js').then(({ createDebugOverlay }) => {
    debugOverlay = createDebugOverlay({
      renderer,
      raceScene,
      chaseCamera,
      saveSystem,
      menuController,
      onLaunchTrack: (tid) => launchRace(tid)
    });
  });
}

// 9. Fixed 60 Hz Simulation Step
const _rivalCamForward = new THREE.Vector3();
const _rivalListener = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, vx: 0, vz: 0 };
const _rivalAudioList = [];

function onFixedStep(dt) {
  // Keep the pre-step pose for render interpolation (every tick, so paused cars stay still).
  raceScene.snapshotPoses();

  if (inputManager.consumeMute()) {
    const nextMuted = !saveSystem.data.settings.muted;
    saveSystem.updateSettings({ muted: nextMuted });
    audioEngine.setSettings(saveSystem.data.settings);
    menuController.syncMutePill();
  }

  if (inputManager.consumePause()) {
    menuController.handleEscapeBack();
  }

  if (stateMachine.getState() !== GAME_STATES.RACE) return;

  if (inputManager.consumeCameraCycle()) {
    const nextCam = chaseCamera.cycleMode();
    saveSystem.updateSettings({ cameraMode: nextCam });
    hudController.setCameraModeLabel(nextCam);
  }

  if (inputManager.consumeReset()) {
    const rs = raceScene.getRaceSession();
    if (rs) rs.resetPlayerToLastCheckpoint();
    return;
  }

  const curRs = raceScene.getRaceSession();
  const curPc = raceScene.getPlayerController();
  inputManager.setRaceContext({
    raceState: curRs?.sessionState?.raceState || 'RACING',
    speedMps: curPc?.state?.forwardSpeedMps ?? 0
  });
  inputManager.recomputeState();
  raceScene.updateFixed(dt, inputManager.state, {
    steeringSensitivity: saveSystem.data.settings.steeringSensitivity ?? 1.0
  });

  const pc = raceScene.getPlayerController();
  const rs = raceScene.getRaceSession();
  if (inputManager.consumeNitroAttempt()) {
    if (
      rs?.sessionState?.raceState === 'RACING' &&
      pc &&
      pc.state.nitroAmount <= 2.5 &&
      !pc.state.isBoosting
    ) {
      hudController.triggerEmptyNitroWarning();
      audioEngine.playEmptyNitro?.();
    }
  }

  if (pc && rs) {
    const pst = pc.state;
    const engineActive =
      rs.sessionState.raceState === 'RACING' || rs.sessionState.raceState === 'COUNTDOWN';
    const isFinalLap = rs.sessionState.isLoop
      ? rs.playerRacer.lap >= rs.sessionState.totalLaps
      : pst.normalizedProgress >= 0.75;
    audioEngine.updateEngine({
      active: engineActive,
      rpmNorm: pst.rpmNorm,
      throttle: inputManager.state.throttle,
      slipRatio: pst.slipRatio,
      isDrifting: pst.isDrifting,
      isBoosting: pst.isBoosting,
      isManualNitro: pst.isManualNitro,
      isDrafting: pst.isDrafting,
      isOnCurb: pst.isOnCurb,
      isOffRoad: pst.isOffRoad,
      isTouchingBoundary: pst.isTouchingBoundary,
      surfaceType: pst.surfaceType,
      isFinalLap,
      isCloseBattle: rs.playerRacer.rank <= 2 && isFinalLap,
      justShifted: pst.justShifted,
      speedMps: pst.speedMps,
      engineProfile: pc.carWrapper.spec?.engineProfile || 'gt'
    });

    camera.getWorldDirection(_rivalCamForward);
    _rivalListener.x = camera.position.x;
    _rivalListener.y = camera.position.y;
    _rivalListener.z = camera.position.z;
    _rivalListener.fx = _rivalCamForward.x;
    _rivalListener.fy = _rivalCamForward.y;
    _rivalListener.fz = _rivalCamForward.z;
    _rivalListener.vx = pst.velocityX || 0;
    _rivalListener.vz = pst.velocityZ || 0;

    let rivalCount = 0;
    for (let i = 1; i < rs.racers.length; i++) {
      const r = rs.racers[i];
      const st = r?.controller?.state;
      const pos = r?.carWrapper?.carPhysicsRoot?.position;
      if (!st || !pos) continue;
      let entry = _rivalAudioList[rivalCount];
      if (!entry) {
        entry = { x: 0, y: 0, z: 0, vx: 0, vz: 0, rpmNorm: 0, throttle: 0, isBoosting: false, engineProfile: 'gt' };
        _rivalAudioList[rivalCount] = entry;
      }
      entry.x = pos.x;
      entry.y = pos.y;
      entry.z = pos.z;
      entry.vx = st.velocityX || 0;
      entry.vz = st.velocityZ || 0;
      entry.rpmNorm = st.rpmNorm || 0;
      entry.throttle = st.throttle || 0;
      entry.isBoosting = Boolean(st.isBoosting);
      entry.engineProfile = r.carWrapper.spec?.engineProfile || 'gt';
      rivalCount++;
    }
    _rivalAudioList.length = rivalCount;

    audioEngine.updateRivalEngines({
      active: engineActive && rivalCount > 0,
      listener: _rivalListener,
      rivals: _rivalAudioList
    });
  }
}

// 10. Per-Frame Render Loop
let hudTimer = 0;

function onFrameRender(clampedDt, rawDt, alpha = 0) {
  const st = stateMachine.getState();
  const isInRaceFlow = raceScene.getRaceSession() !== null;
  const interpolateCars =
    isInRaceFlow &&
    (st === GAME_STATES.RACE ||
      st === GAME_STATES.RESULTS ||
      st === GAME_STATES.PAUSED ||
      st === GAME_STATES.SETTINGS ||
      st === GAME_STATES.HOW_TO_PLAY);
  if (interpolateCars) raceScene.applyRenderInterpolation(alpha);
  menuNavigator.updateGamepadNav(clampedDt);

  if (!isInRaceFlow && garageStage?.group?.visible) {
    if (garageStage?.update) garageStage.update(clampedDt);
    if (showcaseCar) {
      if (showcaseRevTimer > 0) {
        showcaseRevTimer = Math.max(0, showcaseRevTimer - clampedDt);
        const env = Math.sin((showcaseRevTimer / 0.92) * Math.PI);
        const rockRoll = Math.sin(performance.now() * 0.045) * 0.022 * env;
        const squatPitch = 0.020 * env;
        showcaseCar.applyVisualFeedback({
          steerAngleRad: 0.16,
          forwardSpeedMps: 0,
          dt: clampedDt,
          bodyRollRad: rockRoll,
          bodyPitchRad: squatPitch,
          brakeIntensity: env,
          nitroIntensity: showcaseRevTimer > 0.55 ? 0.45 : 0
        });
      } else {
        showcaseCar.applyVisualFeedback({
          steerAngleRad: 0.16,
          forwardSpeedMps: 0,
          dt: clampedDt,
          bodyRollRad: 0,
          bodyPitchRad: 0,
          brakeIntensity: 0.15,
          nitroIntensity: 0
        });
      }
    }
    chaseCamera.updateShowroom(clampedDt, { isGarage: st === GAME_STATES.GARAGE });
    postFx.setNitroBoostVisual(0);
  } else if (st === GAME_STATES.RACE) {
    const rs = raceScene.getRaceSession();
    if (rs && rs.sessionState.raceState === 'FINISHING') {
      chaseCamera.updateFinishOrbit(clampedDt);
    } else {
      chaseCamera.updateRace(clampedDt, {
        lookBack: inputManager.state.lookBack,
        countdownSeconds: rs?.sessionState?.countdownSeconds ?? 0,
        raceState: rs?.sessionState?.raceState || 'RACING'
      });
    }
    raceScene.updateVisuals(clampedDt, camera);

    const pCar = raceScene.getPlayerCar();
    if (pCar) {
      envController.updateShadowTarget(pCar.carPhysicsRoot.position);
    }
    const pc = raceScene.getPlayerController();
    if (pc) {
      postFx.setNitroBoostVisual(pc.state.isBoosting ? 1.0 : 0.0);
    }

    hudTimer += clampedDt;
    if (hudTimer >= 0.02) {
      const stepDt = hudTimer;
      hudTimer = 0;
      if (rs && pc) {
        hudController.update({ raceSession: rs, playerController: pc, dt: stepDt });
      }
    }
  } else if (st === GAME_STATES.RESULTS) {
    chaseCamera.updateFinishOrbit(clampedDt);
    raceScene.updateVisuals(clampedDt, camera);
    postFx.setNitroBoostVisual(0);
  }

  if (!webglContextLost && postFx) {
    postFx.render(clampedDt);
  }
  if (interpolateCars) raceScene.restorePhysicsPoses();

  if (import.meta.env.DEV && debugOverlay) {
    debugOverlay.update(rawDt, st);
  }
}

// 11. Boot & Preload All CC0 Assets
async function boot() {
  stateMachine.transition(GAME_STATES.LOADING);

  if (initError || !rendererBundle || !postFx || !envController) {
    const isWebGL2Err = initError?.code === 'WEBGL2_UNSUPPORTED';
    menuController.showLoadingError(
      isWebGL2Err ? 'WebGL2 Required' : '3D Graphics Unavailable',
      isWebGL2Err
        ? 'Roadflare requires WebGL2 to render 3D graphics. Please enable hardware acceleration or use a modern Chrome, Firefox, Edge, or Safari browser.'
        : 'Your browser or device could not initialize WebGL 3D graphics. Enable hardware acceleration or try a modern Chrome, Firefox, Edge, or Safari browser.'
    );
    return;
  }

  try {
    await assetManager.preloadAll({
      maxAnisotropy: rendererBundle.getMaxAnisotropy(),
      onProgress: (prog) => {
        menuController.setLoadingProgress(prog);
      }
    });
    vfxManager.refreshAssets?.();

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]);
    }

    document.addEventListener('visibilitychange', () => {
      const hidden = document.visibilityState !== 'visible';
      audioEngine.setTabHidden?.(hidden);
      if (hidden && stateMachine.getState() === GAME_STATES.RACE) {
        stateMachine.transition(GAME_STATES.PAUSED);
      }
    });

    garageStage = createGarageStage({ assetManager });
    scene.add(garageStage.group);

    // Pre-compile showroom shaders while loading bar is visible so Main Menu opens stutter-free
    enterShowroomMode();
    chaseCamera.updateShowroom(0.016, { isGarage: false });
    if (renderer.compile) {
      renderer.compile(scene, camera);
    }

    const loop = createBoundedLoop({ onFixedStep, onFrameRender });
    loop.start();

    stateMachine.transition(GAME_STATES.MAIN_MENU);
    setTimeout(() => {
      assetManager.preloadDeferredHdris();
      assetManager.preloadDeferredTownModels();
    }, 1600);
  } catch (err) {
    log.error('Boot failure:', err);
    menuController.showLoadingError(
      'Failed to Start Game',
      'A required game resource could not be initialized. Check your connection or browser settings and try reloading.'
    );
  }
}

boot();

// Clean runtime debug handle in DEV only
if (import.meta.env.DEV) {
  window.__ROADFLARE__ = {
    stateMachine,
    saveSystem,
    inputManager,
    audioEngine,
    launchRace,
    raceScene,
    renderer
  };
}
