import * as THREE from 'three';
import './ui/styles/horizon.css';
import { createEventBus } from './core/EventBus.js';
import { createGameStateMachine, GAME_STATES } from './core/GameStateMachine.js';
import { createSaveSystem } from './core/SaveSystem.js';
import { createAssetManager } from './core/AssetManager.js';
import { createInputManager } from './core/InputManager.js';
import { createBoundedLoop } from './core/GraphicsProfile.js';
import { createRenderer } from './render/Renderer.js';
import { createEnvironmentController } from './render/Environment.js';
import { createPostFX } from './render/PostFX.js';
import { createGarageStage } from './world/GarageStage.js';
import { disposeHierarchy } from './world/WorldDisposal.js';
import { buildCarEntity } from './vehicle/CarBuilder.js';
import { createChaseCameraController } from './vehicle/ChaseCameraController.js';
import { createVfxManager } from './vfx/VfxManager.js';
import { createAudioEngine } from './audio/AudioEngine.js';
import { createRaceScene } from './race/RaceScene.js';
import { pickRivalToWatch } from './race/AiPersonalities.js';
import { createHudController, buildCountdownGoalLine } from './ui/HudController.js';
import { createMenuController } from './ui/MenuController.js';
import { createMenuNavigator } from './ui/MenuNavigator.js';
import { TRACK_DEFINITIONS, TRACK_LIST } from './track/TrackDefinitions.js';
import { CAR_CATALOG, PAINT_BY_ID } from './vehicle/CarCatalog.js';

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

const audioEngine = createAudioEngine({ assetManager });
audioEngine.setSettings(saveSystem.data.settings);

const vfxManager = createVfxManager({ scene, assetManager });

// 2. Showroom Turntable Stage (for Main Menu & Garage)
let garageStage = null;
let showcaseCar = null;
let showcaseCarId = null;
let showcasePaintId = null;
let showcaseRevTimer = 0;

// 3-Event Roadflare Cup Championship Session State
const CUP_POINTS_TABLE = [25, 18, 15, 12, 10, 8];
let cupSession = null; // { roundIndex, trackIds, totalsById, snapshotBeforeRound, finaleRecorded }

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
    speedLines: settings.speedLinesEnabled !== false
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

    let cupSummary = null;
    if (cupSession) {
      const baseTotals = cupSession.snapshotBeforeRound || { ...cupSession.totalsById };
      cupSession.snapshotBeforeRound = { ...baseTotals };
      const nextTotals = { ...baseTotals };
      const cupPointsById = {};

      for (const row of summary.standings) {
        const gained = CUP_POINTS_TABLE[row.rank - 1] ?? 6;
        nextTotals[row.id] = (nextTotals[row.id] || 0) + gained;
        cupPointsById[row.id] = {
          gained,
          total: nextTotals[row.id],
          name: row.isPlayer ? 'You' : row.name,
          dotColor: row.dotColor
        };
      }
      cupSession.totalsById = nextTotals;

      const isFinalRound = cupSession.roundIndex >= cupSession.trackIds.length - 1;
      const cupStandings = Object.entries(nextTotals)
        .sort((a, b) => b[1] - a[1])
        .map(([id, total], idx) => ({
          id,
          name: cupPointsById[id]?.name || id,
          dotColor: cupPointsById[id]?.dotColor || '#ff5a1f',
          total,
          gained: cupPointsById[id]?.gained || 0,
          rank: idx + 1,
          isPlayer: id === 'player'
        }));
      const playerCupRank = Math.max(1, cupStandings.findIndex((r) => r.id === 'player') + 1);

      if (isFinalRound && !cupSession.finaleRecorded) {
        cupSession.finaleRecorded = true;
        const cupReward = saveSystem.recordCupCompletion(playerCupRank);
        if (cupReward) {
          outcome.driverProfile = cupReward;
          if (cupReward.cupBonusFp > 0) {
            outcome.pointsGained = (outcome.pointsGained || 0) + cupReward.cupBonusFp;
            if (outcome.fpBreakdown) {
              outcome.fpBreakdown.cupBonusFp = cupReward.cupBonusFp;
            }
          }
          if (cupReward.leveledUp) {
            outcome.leveledUp = true;
          }
        }
      }

      cupSummary = {
        round: cupSession.roundIndex + 1,
        totalRounds: cupSession.trackIds.length,
        isFinalRound,
        playerCupRank,
        cupPointsById,
        cupStandings
      };
    }

    if (outcome.leveledUp) {
      setTimeout(() => audioEngine.playRankUp?.(), 380);
    }

    menuController.renderResults(summary, outcome, cupSummary);
    stateMachine.transition(GAME_STATES.RESULTS);
  }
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
  if (!rs || !trk) {
    return { isCup: Boolean(cupSession), summaryText: 'Race Suspended' };
  }
  const sst = rs.sessionState;
  const pr = rs.playerRacer;
  const modeStr =
    sst.mode === 'time-attack'
      ? 'Time Attack'
      : cupSession
        ? `Roadflare Cup Rd ${cupSession.roundIndex + 1}/${cupSession.trackIds.length}`
        : `${(saveSystem.data.selectedDifficulty || 'pro').toUpperCase()} AI`;
  const progStr = sst.isLoop
    ? `Lap ${pr.lap}/${sst.totalLaps}`
    : `${Math.round((rs.playerRacer.controller.state.normalizedProgress || 0) * 100)}%`;
  const posStr = sst.mode === 'time-attack' ? 'Solo' : `P${sst.playerRank}/${sst.totalRacers}`;
  return {
    isCup: Boolean(cupSession),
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
    cupSession = null;
    launchRace(trackId, { mode: 'race' });
  },
  onStartTimeAttack: (trackId) => {
    cupSession = null;
    launchRace(trackId, { mode: 'time-attack' });
  },
  onStartCup: () => {
    const trackIds = TRACK_LIST.map((t) => t.id);
    cupSession = {
      roundIndex: 0,
      trackIds,
      totalsById: {},
      snapshotBeforeRound: {},
      finaleRecorded: false
    };
    saveSystem.selectTrack(trackIds[0]);
    launchRace(trackIds[0], { mode: 'race' });
  },
  onAdvanceCup: () => {
    if (!cupSession) return;
    if (cupSession.roundIndex + 1 < cupSession.trackIds.length) {
      cupSession.roundIndex += 1;
      cupSession.snapshotBeforeRound = { ...cupSession.totalsById };
      const nextTid = cupSession.trackIds[cupSession.roundIndex];
      saveSystem.selectTrack(nextTid);
      launchRace(nextTid, { mode: 'race' });
    }
  },
  onResumeRace: () => {
    stateMachine.transition(GAME_STATES.RACE);
  },
  onRestartRace: () => {
    if (cupSession && cupSession.snapshotBeforeRound) {
      cupSession.totalsById = { ...cupSession.snapshotBeforeRound };
      cupSession.finaleRecorded = false;
    }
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
    cupSession = null;
    stateMachine.transition(GAME_STATES.MAIN_MENU);
  },
  onSettingsChanged: (settings) => {
    audioEngine.setSettings(settings);
    chaseCamera.setShakeEnabled(settings.cameraShake !== false);
    applyUiVisualSettings(settings);
    if (postFx) postFx.setEnabled(settings.postFxEnabled);
    if (rendererBundle) {
      const sz = rendererBundle.setResolutionScale(settings.resolutionScale);
      if (postFx) postFx.setSize(sz.width, sz.height);
    }
  }
});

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
    .then(() => {
      if (token !== raceLaunchToken) return null;

      const savedRec = saveSystem.data.tracks?.[trackDef.id];
      const pbGhost = mode === 'time-attack' ? saveSystem.getTimeAttackGhost(trackDef.id) : null;
      // In Roadflare Cup Rounds 2 & 3, derive starting grid from Cup standings (reverse championship order -> overtakes)
      let cupGridSlots = null;
      if (cupSession && cupSession.roundIndex > 0) {
        const ids = ['player', 'rival-1', 'rival-2', 'rival-3', 'rival-4', 'rival-5'];
        const totals = cupSession.totalsById || {};
        const sortedAsc = [...ids].sort((a, b) => (totals[a] || 0) - (totals[b] || 0));
        cupGridSlots = ids.map((id) => sortedAsc.indexOf(id));
      }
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

      const cupMeta = cupSession
        ? { round: cupSession.roundIndex + 1, totalRounds: cupSession.trackIds.length }
        : null;
      const rivalToWatch =
        mode === 'time-attack'
          ? null
          : pickRivalToWatch({
              trackTheme: trackDef.theme,
              headToHead: saveSystem.data.headToHead,
              cupTotals: cupSession?.snapshotBeforeRound || null
            });
      const goalLine = buildCountdownGoalLine({
        trackDef,
        mode,
        cupMeta,
        unlockedTracks: saveSystem.data.unlockedTracks,
        quickPlayUnlockAll: saveSystem.data.quickPlayUnlockAll,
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
      return warmUpRaceShaders(trackDef.theme).then(() => loaded);
    })
    .then((loaded) => {
      // A newer launch, or leaving to a menu, replaced or unloaded this race while it compiled.
      if (!loaded || token !== raceLaunchToken || raceScene.getRaceSession() !== loaded.raceSession) {
        if (token === raceLaunchToken) curtainEl?.classList.remove('hold');
        return;
      }
      raceScene.setVisible(true);
      // Upload every texture the race uses (compileAsync builds programs but uploads nothing), then
      // draw one real frame from the grid while the curtain still covers the screen: that builds the
      // shadow-depth programs and the view-dependent work before the countdown is visible.
      uploadSceneTextures(scene);
      uploadSceneGeometry(scene);
      chaseCamera.snapToTarget();
      const pCar = raceScene.getPlayerCar();
      if (pCar) envController.updateShadowTarget(pCar.carPhysicsRoot.position);
      if (!webglContextLost && postFx) postFx.render(0);
      curtainEl?.classList.remove('hold');
      stateMachine.transition(GAME_STATES.RACE, { force: true });
    });
}

let raceLaunchToken = 0;
// Upper bounds so a slow disk or driver can never hold the curtain forever.
const ENV_READY_TIMEOUT_MS = 6000;
const SHADER_WARMUP_TIMEOUT_MS = 4000;
const waitAtMost = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

// Shader variants depend on the bound render target: with PostFX on, the scene is drawn into a
// half-float buffer (linear output, no tone mapping), so compile against a matching target.
let warmupTarget = null;

async function warmUpRaceShaders(themeName) {
  if (!renderer?.compileAsync) return;
  // The track's sky HDRI becomes every material's environment map; compiling before it arrives
  // builds programs the race never uses and recompiles them all mid-race when it lands.
  await waitAtMost(envController.whenThemeReady(themeName), ENV_READY_TIMEOUT_MS);
  const prevTarget = renderer.getRenderTarget();
  try {
    if (postFx?.isEnabled()) {
      warmupTarget ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      renderer.setRenderTarget(warmupTarget);
    } else {
      renderer.setRenderTarget(null);
    }
    // compile() only counts lights on visible objects (models can carry their own lights), so the
    // race is visible for this synchronous call; no frame can be drawn in between.
    raceScene.setVisible(true);
    const compiling = renderer.compileAsync(scene, camera);
    raceScene.setVisible(false);
    renderer.setRenderTarget(prevTarget);
    await waitAtMost(compiling, SHADER_WARMUP_TIMEOUT_MS);
  } catch (err) {
    renderer.setRenderTarget(prevTarget);
    if (import.meta.env.DEV) console.warn('[Roadflare] Shader warm-up failed:', err);
  }
}

function uploadSceneTextures(root) {
  const textures = new Set();
  const collect = (value) => {
    if (value?.isTexture && !value.isRenderTargetTexture) textures.add(value);
  };
  root.traverse((obj) => {
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    for (const m of mats) {
      for (const key in m) collect(m[key]);
      if (m.uniforms) for (const key in m.uniforms) collect(m.uniforms[key]?.value);
    }
  });
  for (const tex of textures) renderer.initTexture(tex);
}

// Vertex and instance buffers upload the first time an object is drawn, so scenery coming into
// view mid-race stalls. One 1x1 draw with culling off uploads them all, and the shadow pass that
// runs with it builds the depth programs for every shadow caster.
function uploadSceneGeometry(root) {
  if (!warmupTarget) return;
  const unculled = [];
  root.traverse((obj) => {
    if (obj.frustumCulled && (obj.isMesh || obj.isPoints || obj.isLine)) {
      obj.frustumCulled = false;
      unculled.push(obj);
    }
  });
  const prevTarget = renderer.getRenderTarget();
  const prevShadowAuto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = true;
  renderer.setRenderTarget(warmupTarget);
  renderer.render(root, camera);
  renderer.setRenderTarget(prevTarget);
  renderer.shadowMap.autoUpdate = prevShadowAuto;
  for (const obj of unculled) obj.frustumCulled = true;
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
    cupSession = null;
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
    cupSession = null;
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

// Showroom Engine Rev & Results Quick Shortcuts
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const st = stateMachine.getState();
  if (
    (e.code === 'Space' || e.code === 'KeyV') &&
    (st === GAME_STATES.MAIN_MENU || st === GAME_STATES.GARAGE) &&
    document.activeElement?.tagName !== 'BUTTON'
  ) {
    e.preventDefault();
    triggerShowcaseRev();
  } else if (e.code === 'KeyV' && (st === GAME_STATES.MAIN_MENU || st === GAME_STATES.GARAGE)) {
    e.preventDefault();
    triggerShowcaseRev();
  } else if (e.code === 'Space' && (st === GAME_STATES.MAIN_MENU || st === GAME_STATES.GARAGE) && document.activeElement === document.body) {
    e.preventDefault();
    triggerShowcaseRev();
  } else if (e.code === 'KeyR' && st === GAME_STATES.RESULTS) {
    document.getElementById('btn-results-retry')?.click();
  } else if (e.code === 'Enter' && st === GAME_STATES.RESULTS && document.activeElement?.tagName !== 'BUTTON') {
    const nextBtn = document.getElementById('btn-results-next');
    if (nextBtn && !nextBtn.classList.contains('hidden')) {
      nextBtn.click();
    } else {
      document.getElementById('btn-results-retry')?.click();
    }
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
let debugEl = null;
let debugFpsAccum = 0;
let debugFpsFrames = 0;
let debugFpsVal = 60;
let debugAvgMsVal = 16.7;
let debugP95MsVal = 16.7;
let debugTelemetryAccum = 0;
const debugFrameMsRing = import.meta.env.DEV ? new Float32Array(120) : null;
const debugFrameMsScratch = import.meta.env.DEV ? new Float32Array(120) : null;
let debugFrameMsIdx = 0;
let debugFrameMsCount = 0;
let debugLastCpKey = '';

if (import.meta.env.DEV) {
  const params = new URLSearchParams(window.location.search);
  if (params.has('debug')) {
    debugEl = document.createElement('div');
    debugEl.style.cssText =
      'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:999;background:rgba(8,12,22,0.92);border:1px solid #38bdf8;color:#e2e8f0;padding:4px 10px;font:11px/1.35 Consolas,monospace;min-width:340px;max-width:62vw;text-align:center;pointer-events:auto;border-radius:4px;';
    debugEl.innerHTML = `
      <div style="color:#38bdf8;font-weight:700;margin-bottom:3px;">ROADFLARE DEV ?debug</div>
      <div id="dbg-stats">Loading...</div>
      <div style="margin-top:5px;display:flex;gap:5px;flex-wrap:wrap;justify-content:center;">
        <button id="dbg-unlock" style="padding:2px 6px;background:#0284c7;color:#fff;border:0;cursor:pointer;font-size:10.5px;">Unlock All</button>
        <button id="dbg-t1" style="padding:2px 6px;background:#334155;color:#fff;border:0;cursor:pointer;font-size:10.5px;">Greenvale</button>
        <button id="dbg-t2" style="padding:2px 6px;background:#334155;color:#fff;border:0;cursor:pointer;font-size:10.5px;">Harbor</button>
        <button id="dbg-t3" style="padding:2px 6px;background:#334155;color:#fff;border:0;cursor:pointer;font-size:10.5px;">Redrock</button>
      </div>
      <div id="dbg-cps" style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;justify-content:center;"></div>
    `;
    document.body.appendChild(debugEl);

    document.getElementById('dbg-unlock')?.addEventListener('click', () => {
      saveSystem.unlockAllForDebug();
      menuController.renderTrackSelect();
      menuController.renderGarage();
    });
    document.getElementById('dbg-t1')?.addEventListener('click', () => launchRace('greenvale-circuit'));
    document.getElementById('dbg-t2')?.addEventListener('click', () => launchRace('harbor-town-sprint'));
    document.getElementById('dbg-t3')?.addEventListener('click', () => launchRace('redrock-canyon-gp'));
  }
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
  const interpolateCars = st === GAME_STATES.RACE || st === GAME_STATES.RESULTS || st === GAME_STATES.PAUSED;
  if (interpolateCars) raceScene.applyRenderInterpolation(alpha);
  menuNavigator.updateGamepadNav(clampedDt);

  if (st === GAME_STATES.MAIN_MENU || st === GAME_STATES.GARAGE || st === GAME_STATES.TRACK_SELECT || st === GAME_STATES.CREDITS) {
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

  if (import.meta.env.DEV && debugEl) {
    if (st === GAME_STATES.RACE) {
      debugEl.style.top = '86px';
      debugEl.style.left = '24px';
      debugEl.style.transform = 'none';
      debugEl.style.textAlign = 'left';
    } else {
      debugEl.style.top = '6px';
      debugEl.style.left = '50%';
      debugEl.style.transform = 'translateX(-50%)';
      debugEl.style.textAlign = 'center';
    }
    debugEl.style.bottom = 'auto';
    debugFpsAccum += rawDt;
    debugTelemetryAccum += rawDt;
    debugFpsFrames++;
    if (debugFrameMsRing) {
      debugFrameMsRing[debugFrameMsIdx] = rawDt * 1000;
      debugFrameMsIdx = (debugFrameMsIdx + 1) % debugFrameMsRing.length;
      if (debugFrameMsCount < debugFrameMsRing.length) debugFrameMsCount++;
    }
    if (debugFpsAccum >= 0.4) {
      debugFpsVal = Math.round(debugFpsFrames / debugFpsAccum);
      debugFpsAccum = 0;
      debugFpsFrames = 0;

      let avgMs = 0;
      let p95Ms = 0;
      if (debugFrameMsCount > 0 && debugFrameMsRing && debugFrameMsScratch) {
        for (let i = 0; i < debugFrameMsCount; i++) {
          avgMs += debugFrameMsRing[i];
          debugFrameMsScratch[i] = debugFrameMsRing[i];
        }
        avgMs /= debugFrameMsCount;
        const sub = debugFrameMsScratch.subarray(0, debugFrameMsCount);
        sub.sort();
        p95Ms = sub[Math.min(debugFrameMsCount - 1, Math.floor(debugFrameMsCount * 0.95))];
      }
      debugAvgMsVal = avgMs;
      debugP95MsVal = p95Ms;
    }

    if (debugTelemetryAccum >= 0.12) {
      debugTelemetryAccum = 0;
      const info = renderer.info.render;
      const pc = raceScene.getPlayerController();
      const rs = raceScene.getRaceSession();
      const trk = raceScene.getSampledTrack();
      const spd = pc ? Math.round(pc.state.speedKmh) : 0;
      const progPct = pc ? (pc.state.normalizedProgress * 100).toFixed(1) : '0.0';
      const zone = pc?.state?.zone || '-';
      const statsEl = document.getElementById('dbg-stats');
      if (statsEl) {
        statsEl.innerHTML =
          `FPS: <b>${debugFpsVal}</b> (${debugAvgMsVal.toFixed(1)}ms avg / ${debugP95MsVal.toFixed(1)}ms p95) | Draw: <b>${info.calls}</b> | Tris: <b>${(info.triangles / 1000).toFixed(1)}k</b><br>` +
          `State: ${st} | ${spd} km/h | Prog: ${progPct}% | Zone: ${zone}`;
      }

      const cpsEl = document.getElementById('dbg-cps');
      if (cpsEl) {
        const cpKey = trk && rs ? `${trk.id}:${trk.checkpoints.length}` : '';
        if (cpKey !== debugLastCpKey) {
          debugLastCpKey = cpKey;
          if (trk && rs) {
            cpsEl.innerHTML = trk.checkpoints
              .map(
                (cp, idx) =>
                  `<button data-cp-dist="${cp.distanceMeters}" data-cp-idx="${idx}" style="padding:1px 5px;background:#1e293b;border:1px solid #475569;color:#cbd5e1;cursor:pointer;font-size:10px;">CP${idx}</button>`
              )
              .join('');
            cpsEl.querySelectorAll('button[data-cp-dist]').forEach((btn) => {
              btn.addEventListener('click', () => {
                const curPc = raceScene.getPlayerController();
                const curRs = raceScene.getRaceSession();
                const curTrk = raceScene.getSampledTrack();
                if (!curPc || !curRs || !curTrk) return;
                const d = Number(btn.getAttribute('data-cp-dist')) || 0;
                const cpIdx = Number(btn.getAttribute('data-cp-idx')) || 0;
                curPc.placeAtTrackDistance(d, 0);
                curRs.playerRacer.lastSampleDist = d;
                curRs.playerRacer.lastCheckpointIndex = cpIdx;
                curRs.playerRacer.nextCheckpointIndex = (cpIdx + 1) % curTrk.checkpoints.length;
                chaseCamera.snapToTarget();
              });
            });
          } else {
            cpsEl.innerHTML = '';
          }
        }
      }
    }
  }
}

// 11. Boot & Preload All CC0 Assets
async function boot() {
  stateMachine.transition(GAME_STATES.LOADING);

  if (initError || !rendererBundle || !postFx || !envController) {
    menuController.showLoadingError(
      '3D Graphics Unavailable',
      'Your browser or device could not initialize WebGL 3D graphics. Enable hardware acceleration or try a modern Chrome, Firefox, Edge, or Safari browser.'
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
    if (import.meta.env.DEV) {
      console.error('[Roadflare] Boot failure:', err);
    }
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
