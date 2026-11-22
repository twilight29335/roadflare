import * as THREE from 'three';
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
import { createHudController } from './ui/HudController.js';
import { createMenuController } from './ui/MenuController.js';
import { TRACK_DEFINITIONS } from './track/TrackDefinitions.js';

// ============================================================================
// HORIZON — Clean Modular Bootstrap & State Machine Orchestrator
// ============================================================================

const appEl = document.getElementById('app');
const eventBus = createEventBus();
const stateMachine = createGameStateMachine(eventBus);
const saveSystem = createSaveSystem();
const assetManager = createAssetManager();
const inputManager = createInputManager();

// 1. Renderer, Scene, Camera, Environment (HDRI + Sun + Fog), Single-Pass PostFX
const rendererBundle = createRenderer(appEl, {
  resolutionScale: saveSystem.data.settings.resolutionScale
});
const { renderer } = rendererBundle;

const scene = new THREE.Scene();
scene.name = 'HorizonMainScene';

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 1400);
const envController = createEnvironmentController({ scene, renderer, assetManager });
const postFx = createPostFX({
  renderer,
  scene,
  camera,
  enabled: saveSystem.data.settings.postFxEnabled
});

const chaseCamera = createChaseCameraController({ camera });
chaseCamera.setMode(saveSystem.data.settings.cameraMode || 'chase-near');

const audioEngine = createAudioEngine({ assetManager });
audioEngine.setSettings(saveSystem.data.settings);

const vfxManager = createVfxManager({ scene, assetManager });

// 2. Showroom Turntable Stage (for Main Menu & Garage)
let garageStage = null;
let showcaseCar = null;

function refreshShowcaseCar(carId, paintId) {
  if (!garageStage) return;
  while (garageStage.turntableMount.children.length > 0) {
    disposeHierarchy(garageStage.turntableMount.children[0]);
  }
  showcaseCar = buildCarEntity({ carId, paintId, assetManager });
  garageStage.turntableMount.add(showcaseCar.carPhysicsRoot);
}

function enterShowroomMode() {
  raceScene.setVisible(false);
  if (garageStage) garageStage.group.visible = true;
  envController.applyTheme('garage');
  envController.updateShadowTarget({ x: 0, y: 0, z: 0 });
  refreshShowcaseCar(saveSystem.data.selectedCarId, saveSystem.data.selectedPaintId);
  hudController.setVisible(false);
  inputManager.setBlocked(true);
  audioEngine.updateEngine({ active: false });
  audioEngine.setMusicMode('menu');
}

// 3. Race Scene & HUD
const hudController = createHudController();
const raceScene = createRaceScene({
  scene,
  assetManager,
  vfxManager,
  chaseCamera,
  audioEngine,
  onRaceFinished: (summary) => {
    const outcome = saveSystem.recordRaceResult({
      trackId: summary.trackId,
      rank: summary.playerRank,
      totalTimeSec: summary.playerTimeSec,
      bestLapSec: summary.bestLapSec
    });
    menuController.renderResults(summary, outcome);
    stateMachine.transition(GAME_STATES.RESULTS);
  }
});

// 4. Menu Controller
const menuController = createMenuController({
  stateMachine,
  saveSystem,
  audioEngine,
  onPreviewCarChange: (carId, paintId) => {
    refreshShowcaseCar(carId, paintId);
  },
  onStartRace: (trackId) => {
    launchRace(trackId);
  },
  onResumeRace: () => {
    stateMachine.transition(GAME_STATES.RACE);
  },
  onRestartRace: () => {
    const tid = raceScene.getActiveTrackId() || saveSystem.data.selectedTrackId;
    launchRace(tid);
  },
  onResetCheckpoint: () => {
    const rs = raceScene.getRaceSession();
    if (rs) rs.resetPlayerToLastCheckpoint();
    stateMachine.transition(GAME_STATES.RACE);
  },
  onSettingsChanged: (settings) => {
    audioEngine.setSettings(settings);
    postFx.setEnabled(settings.postFxEnabled);
    const sz = rendererBundle.setResolutionScale(settings.resolutionScale);
    postFx.setSize(sz.width, sz.height);
  }
});

function launchRace(trackId) {
  const trackDef = TRACK_DEFINITIONS[trackId] || TRACK_DEFINITIONS['greenvale-circuit'];
  if (garageStage) garageStage.group.visible = false;
  envController.applyTheme(trackDef.theme);

  const loaded = raceScene.loadEvent({
    trackId: trackDef.id,
    carId: saveSystem.data.selectedCarId,
    paintId: saveSystem.data.selectedPaintId,
    difficultyId: saveSystem.data.selectedDifficulty
  });

  hudController.setupMinimap(loaded.sampledTrack, loaded.raceSession.racers);
  stateMachine.transition(GAME_STATES.RACE, { force: true });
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
    enterShowroomMode();
    menuController.renderMainMenuSummary();
    menuController.showScreen('mainMenu');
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
    if (garageStage) garageStage.group.visible = true;
    menuController.renderTrackSelect();
    menuController.showScreen('trackSelect');
    hudController.setVisible(false);
    inputManager.setBlocked(true);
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
    menuController.hideAllScreens();
    hudController.setVisible(true);
    inputManager.setBlocked(false);
    audioEngine.setMusicMode('race');
  }
});

stateMachine.register(GAME_STATES.PAUSED, {
  onEnter() {
    menuController.showScreen('pause');
    inputManager.setBlocked(true);
    audioEngine.updateEngine({ active: false });
  }
});

stateMachine.register(GAME_STATES.RESULTS, {
  onEnter() {
    menuController.showScreen('results');
    hudController.setVisible(false);
    inputManager.setBlocked(true);
    audioEngine.updateEngine({ active: false });
    audioEngine.setMusicMode('menu');
  }
});

// 6. Interactive Turntable Drag in Main Menu & Garage
let isDraggingTurntable = false;
let lastPointerX = 0;
let lastPointerY = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  const st = stateMachine.getState();
  if (st !== GAME_STATES.MAIN_MENU && st !== GAME_STATES.GARAGE) return;
  isDraggingTurntable = true;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!isDraggingTurntable) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  chaseCamera.dragOrbit(dx, dy);
});

window.addEventListener('pointerup', () => {
  isDraggingTurntable = false;
});

// 7. Responsive Resize Handler
function onResize() {
  const sz = rendererBundle.applySize();
  camera.aspect = sz.width / sz.height;
  camera.updateProjectionMatrix();
  postFx.setSize(sz.width, sz.height);
}
window.addEventListener('resize', onResize);

// 8. Dev-Only `?debug` Telemetry & Unlock Overlay (`import.meta.env.DEV` stripped in production!)
let debugEl = null;
let debugFpsAccum = 0;
let debugFpsFrames = 0;
let debugFpsVal = 60;

if (import.meta.env.DEV) {
  const params = new URLSearchParams(window.location.search);
  if (params.has('debug')) {
    debugEl = document.createElement('div');
    debugEl.style.cssText =
      'position:fixed;top:10px;right:10px;z-index:999;background:rgba(8,12,22,0.88);border:1px solid #38bdf8;color:#e2e8f0;padding:10px 12px;font:12px/1.5 Consolas,monospace;min-width:220px;';
    debugEl.innerHTML = `
      <div style="color:#38bdf8;font-weight:700;margin-bottom:4px;">HORIZON DEV ?debug</div>
      <div id="dbg-stats">Loading...</div>
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
        <button id="dbg-unlock" style="padding:3px 7px;background:#0284c7;color:#fff;border:0;cursor:pointer;font-size:11px;">Unlock All</button>
        <button id="dbg-t1" style="padding:3px 7px;background:#334155;color:#fff;border:0;cursor:pointer;font-size:11px;">Track 1</button>
        <button id="dbg-t2" style="padding:3px 7px;background:#334155;color:#fff;border:0;cursor:pointer;font-size:11px;">Track 2</button>
        <button id="dbg-t3" style="padding:3px 7px;background:#334155;color:#fff;border:0;cursor:pointer;font-size:11px;">Track 3</button>
      </div>
    `;
    document.body.appendChild(debugEl);

    document.getElementById('dbg-unlock')?.addEventListener('click', () => {
      saveSystem.unlockAllForDebug();
      menuController.renderTrackSelect();
      menuController.renderGarage();
    });
    document.getElementById('dbg-t1')?.addEventListener('click', () => launchRace('greenvale-circuit'));
    document.getElementById('dbg-t2')?.addEventListener('click', () => launchRace('harbor-town-sprint'));
    document.getElementById('dbg-t3')?.addEventListener('click', () => launchRace('pine-ridge-pass'));
  }
}

// 9. Fixed 60 Hz Simulation Step
function onFixedStep(dt) {
  if (inputManager.consumeMute()) {
    const nextMuted = !saveSystem.data.settings.muted;
    saveSystem.updateSettings({ muted: nextMuted });
    audioEngine.setSettings(saveSystem.data.settings);
  }

  if (inputManager.consumePause()) {
    const st = stateMachine.getState();
    if (st === GAME_STATES.RACE) {
      stateMachine.transition(GAME_STATES.PAUSED);
    } else if (st === GAME_STATES.PAUSED) {
      stateMachine.transition(GAME_STATES.RACE);
    } else if (st === GAME_STATES.SETTINGS) {
      stateMachine.transition(stateMachine.getPreviousState() || GAME_STATES.MAIN_MENU);
    }
  }

  if (stateMachine.getState() !== GAME_STATES.RACE) return;

  if (inputManager.consumeCameraCycle()) {
    const nextCam = chaseCamera.cycleMode();
    saveSystem.updateSettings({ cameraMode: nextCam });
  }

  if (inputManager.consumeReset()) {
    const rs = raceScene.getRaceSession();
    if (rs) rs.resetPlayerToLastCheckpoint();
    return;
  }

  inputManager.recomputeState();
  raceScene.updateFixed(dt, inputManager.state);

  const pc = raceScene.getPlayerController();
  const rs = raceScene.getRaceSession();
  if (pc && rs) {
    const pst = pc.state;
    audioEngine.updateEngine({
      active: rs.sessionState.raceState === 'RACING' || rs.sessionState.raceState === 'COUNTDOWN',
      rpmNorm: pst.rpmNorm,
      throttle: inputManager.state.throttle,
      slipRatio: pst.slipRatio,
      isDrifting: pst.isDrifting,
      isBoosting: pst.isBoosting,
      speedMps: pst.speedMps,
      engineProfile: pc.carWrapper.spec?.engineProfile || 'gt'
    });
  }
}

// 10. Per-Frame Render Loop
let hudTimer = 0;

function onFrameRender(clampedDt, rawDt) {
  const st = stateMachine.getState();

  if (st === GAME_STATES.MAIN_MENU || st === GAME_STATES.GARAGE || st === GAME_STATES.TRACK_SELECT || st === GAME_STATES.CREDITS) {
    chaseCamera.updateShowroom(clampedDt, { isGarage: st === GAME_STATES.GARAGE });
    postFx.setNitroBoostVisual(0);
  } else if (st === GAME_STATES.RACE) {
    chaseCamera.updateRace(clampedDt, { lookBack: inputManager.state.lookBack });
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
    if (hudTimer >= 0.04) {
      hudTimer = 0;
      const rs = raceScene.getRaceSession();
      if (rs && pc) {
        hudController.update({ raceSession: rs, playerController: pc });
      }
    }
  }

  postFx.render(clampedDt);

  if (import.meta.env.DEV && debugEl) {
    debugFpsAccum += rawDt;
    debugFpsFrames++;
    if (debugFpsAccum >= 0.4) {
      debugFpsVal = Math.round(debugFpsFrames / debugFpsAccum);
      debugFpsAccum = 0;
      debugFpsFrames = 0;
      const info = renderer.info.render;
      const pc = raceScene.getPlayerController();
      const spd = pc ? Math.round(pc.state.speedKmh) : 0;
      const statsEl = document.getElementById('dbg-stats');
      if (statsEl) {
        statsEl.innerHTML = `FPS: <b>${debugFpsVal}</b> | Draw: <b>${info.calls}</b> | Tris: <b>${(info.triangles / 1000).toFixed(1)}k</b><br>State: ${st} | Speed: ${spd} km/h`;
      }
    }
  }
}

// 11. Boot & Preload All CC0 Assets
async function boot() {
  stateMachine.transition(GAME_STATES.LOADING);

  await assetManager.preloadAll({
    maxAnisotropy: rendererBundle.getMaxAnisotropy(),
    onProgress: (prog) => {
      menuController.setLoadingProgress(prog);
    }
  });

  garageStage = createGarageStage({ assetManager });
  scene.add(garageStage.group);

  const loop = createBoundedLoop({ onFixedStep, onFrameRender });
  loop.start();

  stateMachine.transition(GAME_STATES.MAIN_MENU);
}

boot();

// Clean runtime debug handle in DEV only
if (import.meta.env.DEV) {
  window.__HORIZON__ = {
    stateMachine,
    saveSystem,
    launchRace,
    raceScene,
    renderer
  };
}
