import { getMinimapLayout } from '../track/TrackSampler.js';
import { TRACK_DEFINITIONS } from '../track/TrackDefinitions.js';
import { DEFAULT_TRACK_ORDER, PODIUM_RANK } from '../core/SaveSystem.js';
import { formatKeyCode } from '../core/InputManager.js';
import { VEHICLE_TUNING_CONFIG } from '../config/GameConfig.js';
import { ICO } from './icons.js';

export const KM_TO_MILES = 0.621371;

const _minimapPt = { x: 0, y: 0 };
const _ghostSample = {
  position: { x: 0, y: 0, z: 0 },
  tangent: { x: 0, y: 0, z: -1 },
  flatTangent: { x: 0, y: 0, z: -1 },
  right: { x: 1, y: 0, z: 0 },
  flatRight: { x: 1, y: 0, z: 0 },
  up: { x: 0, y: 1, z: 0 }
};

function restartCssAnimation(el, className) {
  if (!el) return;
  el.classList.remove(className);
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => el.classList.add(className));
  } else {
    el.classList.add(className);
  }
}

export function formatSpeedValue(kmh, speedUnit = 'kmh') {
  const val = typeof kmh === 'number' && Number.isFinite(kmh) ? Math.max(0, kmh) : 0;
  return Math.round(speedUnit === 'mph' ? val * KM_TO_MILES : val);
}

export function getSpeedUnitLabel(speedUnit = 'kmh') {
  return speedUnit === 'mph' ? 'MPH' : 'KM/H';
}

export function formatRaceTime(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '--:--.--';
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const centis = Math.floor((s - Math.floor(s)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

/**
 * Concise single-line pre-race goal shown on the countdown banner.
 */
export function buildCountdownGoalLine({
  trackDef,
  mode = 'race',
  cupMeta = null,
  unlockedTracks = [],
  quickPlayUnlockAll = true,
  pbTimeSec = null
} = {}) {
  if (!trackDef) return '';
  const gold = trackDef.targetTimesSec?.gold;
  const silver = trackDef.targetTimesSec?.silver;
  const goldPart = typeof gold === 'number' ? `Gold ${formatRaceTime(gold)}` : '';
  const parts = [];

  if (mode === 'time-attack') {
    if (typeof pbTimeSec === 'number') {
      parts.push(`Beat your best ${formatRaceTime(pbTimeSec)}`);
      if (goldPart) parts.push(goldPart);
    } else {
      if (goldPart) parts.push(goldPart);
      if (typeof silver === 'number') parts.push(`Silver ${formatRaceTime(silver)}`);
    }
    return parts.join(' · ');
  }

  if (cupMeta) {
    parts.push(`Finish 1st for 25 pts`);
    if (goldPart) parts.push(goldPart);
    return parts.join(' · ');
  }

  const orderIdx = DEFAULT_TRACK_ORDER.indexOf(trackDef.id);
  const nextTrackId = orderIdx >= 0 ? DEFAULT_TRACK_ORDER[orderIdx + 1] : null;
  const nextTrack = nextTrackId ? TRACK_DEFINITIONS[nextTrackId] : null;
  const nextLocked = Boolean(nextTrack && !quickPlayUnlockAll && !unlockedTracks.includes(nextTrackId));

  if (nextLocked) {
    parts.push(`Top ${PODIUM_RANK} unlocks ${nextTrack.name}`);
  } else if (typeof pbTimeSec === 'number') {
    parts.push(`Best ${formatRaceTime(pbTimeSec)}`);
  } else {
    parts.push('Win for 1st');
  }
  if (goldPart) parts.push(goldPart);
  return parts.join(' · ');
}

function ordinal(n) {
  if (n === 1) return '1ST';
  if (n === 2) return '2ND';
  if (n === 3) return '3RD';
  return `${n}TH`;
}

const CAM_LABELS = {
  'chase-near': 'CHASE',
  'chase-far': 'FAR',
  hood: 'HOOD'
};

const WEATHER_TAGS = {
  countryside: '23°C SUNNY VALLEY',
  town: '21°C COASTAL BREEZE',
  desert: '29°C GOLDEN HOUR'
};

// Dirty-checked DOM write helpers: skip identical writes inside the 50 Hz HUD update loop
// to prevent unnecessary layout/style invalidation and MutationObserver churn.
const _domCache = new WeakMap();
function _cacheFor(el) {
  let c = _domCache.get(el);
  if (!c) {
    c = Object.create(null);
    _domCache.set(el, c);
  }
  return c;
}
function setText(el, val) {
  if (!el) return;
  const s = String(val);
  const c = _cacheFor(el);
  if (c.text === s) return;
  c.text = s;
  el.textContent = s;
}
function setHtml(el, val) {
  if (!el) return;
  const s = String(val);
  const c = _cacheFor(el);
  if (c.html === s) return;
  c.html = s;
  el.innerHTML = s;
}
function setStyle(el, prop, val) {
  if (!el) return;
  const s = String(val);
  const key = `s:${prop}`;
  const c = _cacheFor(el);
  if (c[key] === s) return;
  c[key] = s;
  el.style[prop] = s;
}
function setAttr(el, name, val) {
  if (!el) return;
  const s = String(val);
  const key = `a:${name}`;
  const c = _cacheFor(el);
  if (c[key] === s) return;
  c[key] = s;
  el.setAttribute(name, s);
}
function setClassName(el, val) {
  if (!el) return;
  const c = _cacheFor(el);
  if (c.clsName === val) return;
  c.clsName = val;
  el.className = val;
}
function setClass(el, cls, active) {
  if (!el) return;
  const b = Boolean(active);
  const key = `c:${cls}`;
  const c = _cacheFor(el);
  if (c[key] === b) return;
  c[key] = b;
  el.classList.toggle(cls, b);
}

/**
 * Live Motorsport Race HUD Controller:
 * - Dynamic Position Plate (Gold 1ST / Podium Blue / Overtake Pop animation)
 * - Current Lap Split + Total Time + Best Lap Telemetry (with ▲ / ▼ colorblind-safe split symbols)
 * - Pre-Race Event Intro Banner + 5-Lamp Start Gantry Pod + Green Launch Sweet-Spot Arc
 * - Precision Radial SVG Tachometer with Physical Needle, 6-LED Shift-Light Strip & KM/H or MPH units
 * - Input-device-aware control hints (Keyboard custom bindings, Gamepad buttons, or Touch pedals)
 * - Non-intrusive contextual first-time coaching prompts & empty-Nitro tactile feedback
 */
export function createHudController({
  onPauseRequest = null,
  onCameraCycleRequest = null,
  onResetRequest = null,
  inputManager = null,
  audioEngine = null
} = {}) {
  const elHudLayer = document.getElementById('hud-layer');
  const elBtnHudPause = document.getElementById('btn-hud-pause');
  const elBtnHudCam = document.getElementById('btn-hud-cam');
  const elBtnHudReset = document.getElementById('btn-hud-reset');
  const elBtnTouchPause = document.getElementById('btn-touch-pause');
  const elBtnTouchCam = document.getElementById('btn-touch-cam');
  const elBtnTouchReset = document.getElementById('btn-touch-reset');
  const elTouchTopBar = document.getElementById('hud-touch-top-bar');
  const elDesktopKeyHints = document.getElementById('hud-desktop-key-hints');
  const elTouchControls = document.getElementById('hud-touch-controls');

  const wireHudAction = (btn, handler) => {
    if (btn && typeof handler === 'function') {
      btn.addEventListener('click', () => {
        btn.blur();
        handler();
      });
    }
  };
  wireHudAction(elBtnHudPause, onPauseRequest);
  wireHudAction(elBtnHudCam, onCameraCycleRequest);
  wireHudAction(elBtnHudReset, onResetRequest);
  wireHudAction(elBtnTouchPause, onPauseRequest);
  wireHudAction(elBtnTouchCam, onCameraCycleRequest);
  wireHudAction(elBtnTouchReset, onResetRequest);

  let touchVisible = false;
  let speedLinesEnabled = true;
  let speedUnit = 'kmh';
  let drivingHintsEnabled = true;
  let reducedMotionEnabled = false;
  let currentCamMode = 'chase-near';
  let lastDeviceKeySignature = '';
  let lastLapLabelLoop = null;
  let lastDriftLabelKey = '';

  // Contextual coaching memory for the current play session (never nags once used)
  let hasUsedDriftInSession = false;
  let hasUsedNitroInSession = false;
  let nitroHintTimerSec = 0;
  let emptyNitroWarnTimer = 0;

  const elSteerPad = document.getElementById('touch-steer-pad');
  const elSteerLeftBtn = elSteerPad?.querySelector('[data-touch-ctrl="left"]') || null;
  const elSteerRightBtn = elSteerPad?.querySelector('[data-touch-ctrl="right"]') || null;
  const actionButtons = elTouchControls
    ? Array.from(elTouchControls.querySelectorAll('.touch-action-pad [data-touch-ctrl]'))
    : [];
  const touchBtnClearers = [];
  let elTouchNitroBtn = null;

  // Steer pad tracks pointer coordinates across both arrows so sliding a thumb switches direction smoothly.
  if (elSteerPad && elSteerLeftBtn && elSteerRightBtn) {
    const steerPtrs = new Map();
    const resolveSteerSide = (clientX) => {
      const lRect = elSteerLeftBtn.getBoundingClientRect();
      const rRect = elSteerRightBtn.getBoundingClientRect();
      const midX = (lRect.right + rRect.left) * 0.5;
      return clientX <= midX ? 'left' : 'right';
    };
    const syncSteerState = () => {
      let wantLeft = false;
      let wantRight = false;
      for (const side of steerPtrs.values()) {
        if (side === 'left') wantLeft = true;
        else if (side === 'right') wantRight = true;
      }
      elSteerLeftBtn.classList.toggle('active', wantLeft);
      elSteerRightBtn.classList.toggle('active', wantRight);
      if (inputManager?.setTouchControl) {
        inputManager.setTouchControl('left', wantLeft);
        inputManager.setTouchControl('right', wantRight);
      }
    };

    touchBtnClearers.push(() => {
      steerPtrs.clear();
      syncSteerState();
    });

    elSteerPad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audioEngine?.unlockAndDecode?.();
      steerPtrs.set(e.pointerId, resolveSteerSide(e.clientX));
      if (elSteerPad.setPointerCapture) {
        try {
          elSteerPad.setPointerCapture(e.pointerId);
        } catch {
          // Ignore unsupported capture
        }
      }
      syncSteerState();
    });

    elSteerPad.addEventListener('pointermove', (e) => {
      if (!steerPtrs.has(e.pointerId)) return;
      const nextSide = resolveSteerSide(e.clientX);
      if (steerPtrs.get(e.pointerId) !== nextSide) {
        steerPtrs.set(e.pointerId, nextSide);
        syncSteerState();
      }
    });

    const onSteerEnd = (e) => {
      if (!steerPtrs.has(e.pointerId)) return;
      steerPtrs.delete(e.pointerId);
      syncSteerState();
    };
    elSteerPad.addEventListener('pointerup', onSteerEnd);
    elSteerPad.addEventListener('pointercancel', onSteerEnd);
    elSteerPad.addEventListener('lostpointercapture', onSteerEnd);
    elSteerPad.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  for (const btn of actionButtons) {
    const ctrlName = btn.getAttribute('data-touch-ctrl');
    if (ctrlName === 'nitro') elTouchNitroBtn = btn;
    const activePtrs = new Set();

    const releaseAll = () => {
      if (activePtrs.size > 0) {
        activePtrs.clear();
      }
      btn.classList.remove('active');
      if (inputManager?.setTouchControl) {
        inputManager.setTouchControl(ctrlName, false);
      }
    };
    touchBtnClearers.push(releaseAll);

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audioEngine?.unlockAndDecode?.();
      activePtrs.add(e.pointerId);
      btn.classList.add('active');
      if (btn.setPointerCapture) {
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore unsupported capture
        }
      }
      if (inputManager?.setTouchControl) {
        inputManager.setTouchControl(ctrlName, true);
      }
    });

    const onPointerEnd = (e) => {
      if (!activePtrs.has(e.pointerId)) return;
      activePtrs.delete(e.pointerId);
      if (activePtrs.size === 0) {
        btn.classList.remove('active');
        if (inputManager?.setTouchControl) {
          inputManager.setTouchControl(ctrlName, false);
        }
      }
    };

    btn.addEventListener('pointerup', onPointerEnd);
    btn.addEventListener('pointercancel', onPointerEnd);
    btn.addEventListener('lostpointercapture', onPointerEnd);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function clearTouchButtons() {
    for (let i = 0; i < touchBtnClearers.length; i++) {
      touchBtnClearers[i]();
    }
  }

  function setTouchControlsVisible(visible) {
    touchVisible = Boolean(visible);
    if (elTouchControls) {
      elTouchControls.classList.toggle('hidden', !touchVisible);
    }
    if (elTouchTopBar) {
      elTouchTopBar.classList.toggle('hidden', !touchVisible);
    }
    if (elDesktopKeyHints) {
      elDesktopKeyHints.classList.toggle('hidden', touchVisible);
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('touch-controls-active', touchVisible);
    }
    if (!touchVisible) {
      clearTouchButtons();
    }
    lastDeviceKeySignature = '';
  }

  const elSpeedLines = document.getElementById('speed-lines');
  const elPosPlate = document.getElementById('hud-pos-plate');
  const elPosNum = document.getElementById('hud-pos-num');
  const elLapLabel = document.getElementById('hud-lap-label');
  const elLapVal = document.getElementById('hud-lap-val');
  const elTimerVal = document.getElementById('hud-timer-val');
  const elCurLapBlock = document.getElementById('hud-cur-lap-block');
  const elCurLapVal = document.getElementById('hud-cur-lap-val');
  const elBestLabel = document.getElementById('hud-best-label');
  const elBestVal = document.getElementById('hud-best-val');
  const elSplitPill = document.getElementById('hud-split-pill');

  const elSpeedNum = document.getElementById('hud-speed-num');
  const elSpeedUnit = document.getElementById('hud-speed-unit');
  const elGearVal = document.getElementById('hud-gear-val');
  const elStatusVal = document.getElementById('hud-status-val');
  const elTachArc = document.getElementById('hud-tach-arc');
  const elTachLaunchZone = document.getElementById('hud-tach-launch-zone');
  const elTachTicks = document.getElementById('hud-tach-ticks');
  const elTachNeedle = document.getElementById('hud-tach-needle');
  const elShiftLedsWrap = document.getElementById('hud-shift-leds');
  const shiftLeds = elShiftLedsWrap ? Array.from(elShiftLedsWrap.querySelectorAll('.shift-led')) : [];
  const elNitroWrap = document.getElementById('hud-nitro-wrap');
  const elNitroKey = document.getElementById('hud-nitro-key');
  const elNitroPct = document.getElementById('hud-nitro-pct');
  const elNitroFill = document.getElementById('hud-nitro-fill');

  const elIntroBanner = document.getElementById('hud-intro-banner');
  const elIntroKicker = document.getElementById('hud-intro-kicker');
  const elIntroTitle = document.getElementById('hud-intro-title');
  const elIntroGoal = document.getElementById('hud-intro-goal');
  const elIntroRival = document.getElementById('hud-intro-rival');
  const elStartLights = document.getElementById('hud-start-lights');
  const gantryLamps = elStartLights ? Array.from(elStartLights.querySelectorAll('.gantry-lamp')) : [];
  const elCountdown = document.getElementById('hud-countdown');
  const elLaunchMeter = document.getElementById('hud-launch-meter');
  const elLaunchNeedle = document.getElementById('hud-launch-needle');
  const elLaunchHint = document.getElementById('hud-launch-hint');
  const elControlsTip = document.getElementById('hud-controls-tip');
  const elToast = document.getElementById('hud-toast');
  const elCalloutPill = document.getElementById('hud-callout-pill');
  const elDriftMeter = document.getElementById('hud-drift-meter');
  const elDriftFill = document.getElementById('hud-drift-fill');
  const elDriftLabel = document.getElementById('hud-drift-label');
  const elCornerCue = document.getElementById('hud-corner-cue');
  const elCoachingPill = document.getElementById('hud-coaching-pill');
  const elWrongWay = document.getElementById('hud-wrong-way');
  const elProxLeft = document.getElementById('hud-prox-left');
  const elProxRight = document.getElementById('hud-prox-right');
  const elStandingsBoard = document.getElementById('hud-standings-board');
  const elStandingsRows = document.getElementById('hud-standings-rows');
  const elTimeAttackCard = document.getElementById('hud-timeattack-card');
  const elTaPaceDelta = document.getElementById('hud-ta-pace-delta');
  const elTaTargetsList = document.getElementById('hud-ta-targets-list');
  const elPosLabel = elPosPlate?.querySelector('.hud-pos-label') || null;
  let standingsRowEls = [];
  let lastCountdownDisplayed = '';

  const elMinimapTrackName = document.getElementById('hud-minimap-track-name');
  const elMinimapZone = document.getElementById('hud-minimap-zone');
  const elMinimapSvg = document.getElementById('hud-minimap-svg');
  const elCamLabel = document.getElementById('hud-cam-label');
  const elResetLabel = document.getElementById('hud-reset-label');
  const elPauseLabel = document.getElementById('hud-pause-label');

  const TACH_RADIUS = 82;
  const TACH_CIRCUMFERENCE = 2 * Math.PI * TACH_RADIUS;
  const TACH_ARC_FRACTION = 0.722; // ~260 degree sweep
  const TACH_MAX_DASH = TACH_CIRCUMFERENCE * TACH_ARC_FRACTION;

  let minimapLayout = null;
  let minimapDots = [];
  let minimapPlayerArrow = null;
  let minimapNextCpEl = null;
  let minimapGhostEl = null;
  let minimapCheckpoints = [];
  let activeSampledTrack = null;
  let lastRank = null;
  let activeTrackMeta = { name: 'GREENVALE CIRCUIT', format: '3 LAPS', weather: '23°C SUNNY VALLEY' };

  // Populate radial 0..8k RPM ticks & numerals once
  if (elTachTicks) {
    const cx = 110;
    const cy = 102;
    const startDeg = 140;
    const sweepDeg = 260;
    const parts = [];
    for (let i = 0; i <= 16; i++) {
      const frac = i / 16;
      const deg = startDeg + frac * sweepDeg;
      const rad = (deg * Math.PI) / 180;
      const isMajor = i % 2 === 0;
      const isRed = i >= 14;
      const rOuter = 74;
      const rInner = isMajor ? 66 : 70;
      const x1 = cx + Math.cos(rad) * rInner;
      const y1 = cy + Math.sin(rad) * rInner;
      const x2 = cx + Math.cos(rad) * rOuter;
      const y2 = cy + Math.sin(rad) * rOuter;
      const stroke = isRed ? '#ef4444' : isMajor ? 'rgba(248,250,252,0.75)' : 'rgba(148,163,184,0.4)';
      parts.push(
        `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${isMajor ? 2 : 1.2}" />`
      );
      if (isMajor) {
        const num = i / 2;
        const rTxt = 56;
        const tx = cx + Math.cos(rad) * rTxt;
        const ty = cy + Math.sin(rad) * rTxt + 3.5;
        parts.push(
          `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${isRed ? '#f87171' : '#94a3b8'}" font-size="10.5" font-weight="800" text-anchor="middle">${num}</text>`
        );
      }
    }
    elTachTicks.innerHTML = parts.join('');
  }

  function getActivePromptTokens() {
    const dev = touchVisible ? 'touch' : inputManager?.getActiveDevice?.() || 'keyboard';
    const b = inputManager?.getBindings?.() || {};
    if (dev === 'touch') {
      return {
        dev,
        gas: 'GAS',
        steer: 'L / R',
        drift: 'DRIFT',
        nitro: 'N2O',
        cam: 'CAM',
        reset: 'RESET',
        pause: 'PAUSE'
      };
    }
    if (dev === 'gamepad') {
      return {
        dev,
        gas: 'RT / A',
        steer: 'L-STICK',
        drift: 'B / RB',
        nitro: 'Y / LB',
        cam: 'VIEW',
        reset: 'D-UP',
        pause: 'START'
      };
    }
    return {
      dev: 'keyboard',
      gas: formatKeyCode(b.throttle || 'KeyW'),
      steer: `${formatKeyCode(b.steerLeft || 'KeyA')}/${formatKeyCode(b.steerRight || 'KeyD')}`,
      drift: formatKeyCode(b.handbrake || 'Space'),
      nitro: formatKeyCode(b.nitro || 'ShiftLeft'),
      cam: formatKeyCode(b.camera || 'KeyC'),
      reset: formatKeyCode(b.reset || 'KeyR'),
      pause: 'P'
    };
  }

  function syncDeviceChipLabels() {
    const t = getActivePromptTokens();
    const sig = `${t.dev}:${currentCamMode}:${t.cam}:${t.reset}:${t.pause}`;
    if (sig === lastDeviceKeySignature) return;
    lastDeviceKeySignature = sig;

    const camName = CAM_LABELS[currentCamMode] || 'CAM';
    if (elCamLabel) elCamLabel.innerHTML = `<b>${t.cam}</b> ${camName}`;
    if (elResetLabel) elResetLabel.innerHTML = `<b>${t.reset}</b> RESET`;
    if (elPauseLabel) elPauseLabel.innerHTML = `<b>${t.pause}</b> PAUSE`;
    if (elBtnTouchCam) elBtnTouchCam.innerHTML = `${ICO.camera} <span>${camName}</span>`;
    if (elWrongWay) {
      elWrongWay.innerHTML =
        t.dev === 'touch'
          ? `${ICO.refresh} WRONG WAY — TURN AROUND OR TAP RESET`
          : `${ICO.refresh} WRONG WAY — TURN AROUND OR PRESS ${t.reset}`;
    }
  }

  function setVisible(visible) {
    if (!elHudLayer) return;
    setClass(elHudLayer, 'hidden', !visible);
    if (!visible) {
      clearTouchButtons();
      setStyle(elSpeedLines, 'opacity', '0');
    }
  }

  function setCameraModeLabel(mode) {
    currentCamMode = mode || 'chase-near';
    lastDeviceKeySignature = '';
    syncDeviceChipLabels();
  }

  function setHudPreferences({ speedUnit: nextUnit, drivingHints, speedLines, reducedMotion } = {}) {
    if (nextUnit === 'kmh' || nextUnit === 'mph') {
      speedUnit = nextUnit;
      if (elSpeedUnit) elSpeedUnit.textContent = getSpeedUnitLabel(speedUnit);
      if (activeSampledTrack && elTaTargetsList && !elTimeAttackCard?.classList.contains('hidden')) {
        renderTimeAttackTargets(activeSampledTrack);
      }
    }
    if (typeof drivingHints === 'boolean') {
      drivingHintsEnabled = drivingHints;
      if (!drivingHintsEnabled) {
        setClass(elCoachingPill, 'hidden', true);
      }
    }
    if (typeof speedLines === 'boolean') {
      setSpeedLinesEnabled(speedLines);
    }
    if (typeof reducedMotion === 'boolean') {
      reducedMotionEnabled = reducedMotion;
    }
    lastDeviceKeySignature = '';
    syncDeviceChipLabels();
  }

  function triggerEmptyNitroWarning() {
    emptyNitroWarnTimer = 0.55;
    if (elNitroWrap) {
      restartCssAnimation(elNitroWrap, 'empty-warn');
    }
  }

  let activePbTimeSec = null;

  function renderTimeAttackTargets(sampledTrack, pbTimeSec = activePbTimeSec) {
    if (!elTaTargetsList || !sampledTrack) return;
    const t = sampledTrack.targetTimesSec || {};
    const trap = sampledTrack.speedTrap;
    const rows = [];
    if (typeof pbTimeSec === 'number') {
      rows.push(`<div class="ta-target-row pb"><span>YOUR PB</span><b>${formatRaceTime(pbTimeSec)}</b></div>`);
    }
    if (t.gold) rows.push(`<div class="ta-target-row gold"><span>GOLD</span><b>${formatRaceTime(t.gold)}</b></div>`);
    if (t.silver) rows.push(`<div class="ta-target-row silver"><span>SILVER</span><b>${formatRaceTime(t.silver)}</b></div>`);
    if (t.bronze) rows.push(`<div class="ta-target-row bronze"><span>BRONZE</span><b>${formatRaceTime(t.bronze)}</b></div>`);
    if (trap) {
      rows.push(
        `<div class="ta-target-row trap"><span>TRAP</span><b>${formatSpeedValue(trap.targetKmh, speedUnit)} ${getSpeedUnitLabel(speedUnit)}</b></div>`
      );
    }
    elTaTargetsList.innerHTML = rows.join('');
  }

  function setupMinimap(
    sampledTrack,
    racers,
    { cupMeta = null, mode = 'race', rivalToWatch = null, goalLine = '', pbTimeSec = null } = {}
  ) {
    if (!elMinimapSvg) return;
    lastRank = null;
    lastCountdownDisplayed = '';
    nitroHintTimerSec = 0;
    emptyNitroWarnTimer = 0;
    if (elNitroWrap) {
      elNitroWrap.classList.remove('empty-warn');
      setClass(elNitroWrap, 'ready', false);
    }

    for (const el of [
      elToast,
      elCalloutPill,
      elWrongWay,
      elSplitPill,
      elDriftMeter,
      elCornerCue,
      elCoachingPill,
      elProxLeft,
      elProxRight,
      elLaunchMeter,
      elControlsTip,
      elStartLights,
      elCountdown
    ]) {
      setClass(el, 'hidden', true);
    }
    const isTimeAttack = mode === 'time-attack';
    setClass(elStandingsBoard, 'hidden', isTimeAttack);
    setClass(elTimeAttackCard, 'hidden', !isTimeAttack);
    setText(elPosLabel, isTimeAttack ? 'MODE' : 'POS');
    activeSampledTrack = sampledTrack;
    activePbTimeSec = typeof pbTimeSec === 'number' ? pbTimeSec : null;
    if (isTimeAttack) {
      renderTimeAttackTargets(sampledTrack, activePbTimeSec);
    }
    if (elTaPaceDelta) {
      setText(elTaPaceDelta, activePbTimeSec !== null ? '--.--s VS PB' : '--.--s VS GOLD');
      setClassName(elTaPaceDelta, 'ta-pace-delta');
    }
    if (elPosPlate) {
      setClass(elPosPlate, 'leader', false);
      setClass(elPosPlate, 'podium', false);
      elPosPlate.classList.remove('rank-pop');
    }
    setStyle(elSpeedLines, 'opacity', '0');
    setText(elSpeedUnit, getSpeedUnitLabel(speedUnit));
    syncDeviceChipLabels();

    const fmt = sampledTrack.isLoop ? `${sampledTrack.laps} LAPS` : 'POINT-TO-POINT SPRINT';
    const distStr =
      speedUnit === 'mph'
        ? `${((sampledTrack.totalLengthMeters / 1000) * KM_TO_MILES).toFixed(1)} MI`
        : `${(sampledTrack.totalLengthMeters / 1000).toFixed(1)} KM`;
    const cupPrefix = isTimeAttack
      ? 'TIME ATTACK  ·  '
      : cupMeta
        ? `ROADFLARE CUP ROUND ${cupMeta.round}/${cupMeta.totalRounds}  ·  `
        : '';
    activeTrackMeta = {
      name: sampledTrack.name.toUpperCase(),
      format: `${cupPrefix}${fmt}  ·  ${distStr}  ·  ${WEATHER_TAGS[sampledTrack.theme] || 'DAYTIME'}`,
      weather: WEATHER_TAGS[sampledTrack.theme] || 'DAYTIME'
    };

    if (elIntroTitle) elIntroTitle.textContent = activeTrackMeta.name;
    if (elIntroKicker) elIntroKicker.textContent = activeTrackMeta.format;
    if (elIntroGoal) {
      const hasGoal = Boolean(goalLine);
      setClass(elIntroGoal, 'hidden', !hasGoal);
      if (hasGoal) setText(elIntroGoal, goalLine);
    }
    if (elIntroRival) {
      const r = rivalToWatch?.rival;
      elIntroRival.classList.toggle('hidden', !r);
      if (r) {
        document.getElementById('hud-intro-rival-reason').textContent = `Rival to watch · ${rivalToWatch.reason}`;
        document.getElementById('hud-intro-rival-dot').style.background = r.dotColor;
        document.getElementById('hud-intro-rival-name').textContent = r.name;
        document.getElementById('hud-intro-rival-intro').textContent = `— ${r.intro}`;
      }
    }

    if (elMinimapTrackName) {
      elMinimapTrackName.textContent = sampledTrack.name.replace(/\s+(Circuit|Sprint|GP)$/i, '').toUpperCase();
    }

    minimapLayout = getMinimapLayout(sampledTrack, 11);
    const ptsAttr = minimapLayout.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const shapeTag = minimapLayout.isLoop ? 'polygon' : 'polyline';

    const startPt = minimapLayout.points[0];
    const finishPt = minimapLayout.points[minimapLayout.points.length - 1];
    minimapCheckpoints = sampledTrack.checkpoints.map((cp) => minimapLayout.worldToMap(cp.position.x, cp.position.z));

    const cpMarkers = minimapCheckpoints
      .map((p, idx) =>
        idx === 0
          ? ''
          : `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.7" fill="#64748b" opacity="0.85" />`
      )
      .join('');

    const aiDotsMarkup = racers
      .map((r, i) =>
        r.isPlayer
          ? ''
          : `<circle id="mm-dot-${i}" cx="${startPt.x}" cy="${startPt.y}" r="3.1" fill="${r.dotColor}" stroke="#090d16" stroke-width="1.0" />`
      )
      .join('');

    const playerArrowMarkup = `
      <g id="mm-player-arrow" transform="translate(${startPt.x}, ${startPt.y}) rotate(0)">
        <polygon points="0,-6.4 4.8,4.8 0,2.4 -4.8,4.8" fill="${racers[0].dotColor}" stroke="#ffffff" stroke-width="1.35" stroke-linejoin="round" />
      </g>
    `;

    const finishMarker = minimapLayout.isLoop
      ? ''
      : `<circle cx="${finishPt.x.toFixed(1)}" cy="${finishPt.y.toFixed(1)}" r="3.6" fill="#facc15" stroke="#090d16" stroke-width="1.1" />`;

    let trapMarker = '';
    if (sampledTrack.speedTrap?.position) {
      const tp = minimapLayout.worldToMap(sampledTrack.speedTrap.position.x, sampledTrack.speedTrap.position.z);
      trapMarker = `<rect x="${(tp.x - 2.3).toFixed(1)}" y="${(tp.y - 2.3).toFixed(1)}" width="4.6" height="4.6" transform="rotate(45 ${tp.x.toFixed(1)} ${tp.y.toFixed(1)})" fill="#00e5ff" stroke="#090d16" stroke-width="0.9" />`;
    }

    const ghostMarker = isTimeAttack
      ? `<circle id="mm-gold-ghost" cx="${startPt.x}" cy="${startPt.y}" r="3.4" fill="#fde047" stroke="#090d16" stroke-width="1.1" opacity="0.92" />`
      : '';

    elMinimapSvg.innerHTML = `
      <${shapeTag} points="${ptsAttr}" fill="none" stroke="rgba(15,23,42,0.95)" stroke-width="7.2" stroke-linejoin="round" stroke-linecap="round" />
      <${shapeTag} points="${ptsAttr}" fill="none" stroke="#94a3b8" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round" />
      ${cpMarkers}
      ${trapMarker}
      <circle cx="${startPt.x}" cy="${startPt.y}" r="3.5" fill="#ffffff" stroke="#090d16" stroke-width="1.0" />
      ${finishMarker}
      <circle id="mm-next-cp" cx="${startPt.x}" cy="${startPt.y}" r="5.2" fill="none" stroke="#00e5ff" stroke-width="1.7" />
      ${ghostMarker}
      ${aiDotsMarkup}
      ${playerArrowMarkup}
    `;

    minimapDots = racers.map((_, i) => (i === 0 ? null : document.getElementById(`mm-dot-${i}`)));
    minimapPlayerArrow = document.getElementById('mm-player-arrow');
    minimapNextCpEl = document.getElementById('mm-next-cp');
    minimapGhostEl = document.getElementById('mm-gold-ghost');

    // Pre-create reusable DOM rows for Live Standings to avoid innerHTML thrashing 50x/sec
    if (elStandingsRows) {
      elStandingsRows.innerHTML = '';
      standingsRowEls = racers.map(() => {
        const row = document.createElement('div');
        row.className = 'hud-st-row';
        const posEl = document.createElement('span');
        posEl.className = 'st-pos';
        const dotEl = document.createElement('span');
        dotEl.className = 'st-dot';
        const nameEl = document.createElement('span');
        nameEl.className = 'st-name';
        const gapEl = document.createElement('span');
        gapEl.className = 'st-gap';
        row.append(posEl, dotEl, nameEl, gapEl);
        elStandingsRows.appendChild(row);
        return { row, posEl, dotEl, nameEl, gapEl };
      });
    }
  }

  function update({ raceSession, playerController, dt = 0.02 }) {
    const sst = raceSession.sessionState;
    const pr = raceSession.playerRacer;
    const pst = playerController.state;

    syncDeviceChipLabels();
    const tokens = getActivePromptTokens();

    if (pst.isDrifting) hasUsedDriftInSession = true;
    if (pst.isManualNitro) hasUsedNitroInSession = true;
    if (emptyNitroWarnTimer > 0) {
      emptyNitroWarnTimer = Math.max(0, emptyNitroWarnTimer - dt);
      if (emptyNitroWarnTimer <= 0 && elNitroWrap) {
        elNitroWrap.classList.remove('empty-warn');
      }
    }

    const isTimeAttack = sst.mode === 'time-attack';
    setHtml(
      elPosNum,
      isTimeAttack
        ? '<span style="font-size:26px;letter-spacing:0.06em;">SOLO</span>'
        : `${ordinal(sst.playerRank)}<small>/${sst.totalRacers}</small>`
    );
    if (elPosPlate) {
      setClass(elPosPlate, 'leader', !isTimeAttack && sst.playerRank === 1);
      setClass(elPosPlate, 'podium', !isTimeAttack && (sst.playerRank === 2 || sst.playerRank === 3));
      if (!isTimeAttack && lastRank !== null && lastRank !== sst.playerRank && !reducedMotionEnabled) {
        restartCssAnimation(elPosPlate, 'rank-pop');
      }
      lastRank = sst.playerRank;
    }

    if (elLapLabel && elLapVal) {
      if (sst.isLoop) {
        if (lastLapLabelLoop !== true) {
          lastLapLabelLoop = true;
          elLapLabel.innerHTML = `${ICO.lap} <span>LAP</span>`;
        }
        setText(elLapVal, `${pr.lap} / ${sst.totalLaps}`);
      } else {
        if (lastLapLabelLoop !== false) {
          lastLapLabelLoop = false;
          elLapLabel.textContent = 'PROGRESS';
        }
        const pct = Math.min(100, Math.max(0, Math.round(pst.normalizedProgress * 100)));
        setText(elLapVal, `${pct}%`);
      }
    }

    if (elCurLapBlock && elCurLapVal) {
      setClass(elCurLapBlock, 'hidden', !sst.isLoop);
      if (sst.isLoop) {
        const curLapSec = Math.max(0, sst.elapsedRaceSeconds - pr.lapStartTimeSec);
        setText(elCurLapVal, formatRaceTime(curLapSec));
      }
    }

    setText(elTimerVal, formatRaceTime(sst.elapsedRaceSeconds));
    if (elBestVal) {
      if (sst.isLoop) {
        setText(elBestLabel, 'BEST LAP');
        const bestLap = pr.bestLapSec ?? sst.referenceBestLapSec;
        setText(elBestVal, bestLap ? formatRaceTime(bestLap) : '--:--.--');
      } else if (typeof sst.referenceBestTimeSec === 'number') {
        setText(elBestLabel, 'BEST RUN');
        setText(elBestVal, formatRaceTime(sst.referenceBestTimeSec));
      } else if (typeof sst.targetGoldSec === 'number') {
        setText(elBestLabel, 'GOLD TARGET');
        setText(elBestVal, formatRaceTime(sst.targetGoldSec));
      } else {
        setText(elBestLabel, 'BEST RUN');
        setText(elBestVal, '--:--.--');
      }
    }

    // Colorblind-safe directional arrow symbols on splits (- ahead / + behind)
    if (elSplitPill) {
      if (sst.lastSplitTimer > 0 && typeof sst.lastSplitDeltaSec === 'number') {
        const d = sst.lastSplitDeltaSec;
        const ahead = d <= 0;
        setClass(elSplitPill, 'hidden', false);
        setClass(elSplitPill, 'ahead', ahead);
        setClass(elSplitPill, 'behind', !ahead);
        setText(elSplitPill, `${ahead ? '-' : '+'}${Math.abs(d).toFixed(2)}s`);
      } else {
        setClass(elSplitPill, 'hidden', true);
      }
    }

    if (elMinimapZone && pst.zone) {
      setText(
        elMinimapZone,
        pst.zone === 'town' ? 'COASTAL' : pst.zone === 'desert' ? 'MESA' : 'VALLEY'
      );
    }

    // Speedometer, Gear, Status & Tachometer SVG Arc + Physical Needle + Shift LEDs
    if (elSpeedNum) {
      setText(elSpeedNum, formatSpeedValue(pst.speedKmh, speedUnit));
      setClass(elSpeedNum, 'boosting', Boolean(pst.isBoosting));
    }
    if (elGearVal) {
      setText(elGearVal, pst.gear);
      setClass(elGearVal, 'redline', pst.rpmNorm > 0.86);
    }
    if (elStatusVal) {
      let statusText = 'GRIP';
      let statusColor = '#94a3b8';
      if (pst.launchBoostTimer > 0) {
        statusText = 'LAUNCH BOOST';
        statusColor = '#4ade80';
      } else if (pst.slingshotTimer > 0) {
        statusText = 'SLINGSHOT!';
        statusColor = '#38bdf8';
      } else if (pst.driftExitBoostTimer > 0) {
        statusText = pst.driftExitBoostTier >= 2 ? 'SUPER DRIFT!' : 'DRIFT POP!';
        statusColor = '#4ade80';
      } else if (pst.isBoosting) {
        statusText = 'NITRO';
        statusColor = '#00e5ff';
      } else if (pst.slingshotReady) {
        statusText = 'SLINGSHOT RDY';
        statusColor = '#4ade80';
      } else if (pst.isDrafting) {
        statusText = 'SLIPSTREAM';
        statusColor = '#4ade80';
      } else if (pst.isDrifting) {
        statusText = pst.driftChargeTier >= 2 ? 'SUPER DRIFT' : 'DRIFT +N2O';
        statusColor = pst.driftChargeTier >= 2 ? '#4ade80' : '#facc15';
      } else if (pst.isOnCurb) {
        statusText = 'APEX +N2O';
        statusColor = '#fb923c';
      } else if (pst.isOffRoad) {
        statusText = 'OFF-ROAD';
        statusColor = '#f59e0b';
      }
      setText(elStatusVal, statusText);
      setStyle(elStatusVal, 'color', statusColor);
    }

    setClass(elTachLaunchZone, 'hidden', sst.raceState !== 'COUNTDOWN');

    const rpmNorm = Math.min(1, Math.max(0, pst.rpmNorm));
    if (elTachArc) {
      const dashLen = rpmNorm * TACH_MAX_DASH;
      setAttr(elTachArc, 'stroke-dasharray', `${dashLen.toFixed(1)} ${TACH_CIRCUMFERENCE.toFixed(1)}`);
      const isLaunchSweet =
        sst.raceState === 'COUNTDOWN' &&
        rpmNorm >= VEHICLE_TUNING_CONFIG.launchSweetSpotMinRpmNorm &&
        rpmNorm <= VEHICLE_TUNING_CONFIG.launchSweetSpotMaxRpmNorm;
      setAttr(
        elTachArc,
        'stroke',
        isLaunchSweet
          ? '#4ade80'
          : rpmNorm > 0.86
            ? '#ef4444'
            : rpmNorm > 0.65
              ? '#ff5a1f'
              : '#00e5ff'
      );
    }

    if (elTachNeedle) {
      const needleDeg = -130 + rpmNorm * 260;
      setAttr(elTachNeedle, 'transform', `translate(110 102) rotate(${needleDeg.toFixed(1)})`);
    }

    if (shiftLeds.length > 0) {
      const activeLeds = Math.floor(Math.max(0, (rpmNorm - 0.36) / 0.58) * shiftLeds.length);
      const isRedlineBlink =
        rpmNorm > 0.90 &&
        (reducedMotionEnabled || Math.floor(performance.now() * 0.018) % 2 === 0);
      for (let i = 0; i < shiftLeds.length; i++) {
        const led = shiftLeds[i];
        const on = isRedlineBlink || i < activeLeds;
        const cls = on ? (i < 2 ? 'shift-led green' : i < 4 ? 'shift-led amber' : 'shift-led red') : 'shift-led';
        setClassName(led, cls);
      }
    }

    const nitroRounded = Math.round(pst.nitroAmount);
    setText(elNitroPct, `${nitroRounded}%`);
    if (elNitroFill) {
      setStyle(elNitroFill, 'width', `${pst.nitroAmount.toFixed(1)}%`);
      setClass(elNitroFill, 'boosting', Boolean(pst.isBoosting));
    }
    setClass(elNitroWrap, 'ready', nitroRounded >= 98 && !pst.isBoosting);
    if (elNitroKey) {
      let nitroKeyTxt;
      if (emptyNitroWarnTimer > 0) {
        nitroKeyTxt = 'EMPTY · DRIFT!';
      } else if (pst.isBoosting) {
        nitroKeyTxt = 'ACTIVE';
      } else if (nitroRounded >= 98) {
        nitroKeyTxt = tokens.dev === 'touch' ? 'READY' : `FULL · ${tokens.nitro}`;
      } else {
        nitroKeyTxt = tokens.dev === 'touch' ? 'BOOST' : tokens.nitro;
      }
      setText(elNitroKey, nitroKeyTxt);
    }

    // Speed lines above 175 km/h or boosting
    if (elSpeedLines) {
      if (!speedLinesEnabled) {
        setStyle(elSpeedLines, 'opacity', '0');
      } else {
        const over = Math.max(0, (pst.speedKmh - 175) / 90) + (pst.isBoosting ? 0.36 : 0);
        setStyle(elSpeedLines, 'opacity', Math.min(0.85, over).toFixed(2));
      }
    }

    // Pre-race Event Intro Banner
    setClass(elIntroBanner, 'hidden', sst.raceState !== 'COUNTDOWN');

    // 5-Lamp Motorsport Start Gantry Pod + Countdown Number
    if (elStartLights) {
      if (sst.raceState === 'COUNTDOWN') {
        setClass(elStartLights, 'hidden', false);
        const litCount = Math.min(5, Math.max(1, Math.ceil(((3.0 - sst.countdownSeconds) / 2.75) * 5)));
        for (let idx = 0; idx < gantryLamps.length; idx++) {
          setClass(gantryLamps[idx], 'red', idx < litCount);
          setClass(gantryLamps[idx], 'green', false);
        }
      } else if (sst.goBannerTimer > 0) {
        setClass(elStartLights, 'hidden', false);
        for (let idx = 0; idx < gantryLamps.length; idx++) {
          setClass(gantryLamps[idx], 'red', false);
          setClass(gantryLamps[idx], 'green', true);
        }
      } else {
        setClass(elStartLights, 'hidden', true);
      }
    }

    if (elCountdown) {
      if (sst.raceState === 'COUNTDOWN') {
        const txt = String(Math.max(1, Math.ceil(sst.countdownSeconds)));
        setClass(elCountdown, 'hidden', false);
        setClass(elCountdown, 'go', false);
        if (txt !== lastCountdownDisplayed) {
          lastCountdownDisplayed = txt;
          setText(elCountdown, txt);
          if (!reducedMotionEnabled) {
            restartCssAnimation(elCountdown, 'pop');
          }
        }
      } else if (sst.goBannerTimer > 0) {
        setClass(elCountdown, 'hidden', false);
        setClass(elCountdown, 'go', true);
        if (lastCountdownDisplayed !== 'GO!') {
          lastCountdownDisplayed = 'GO!';
          setText(elCountdown, 'GO!');
          if (!reducedMotionEnabled) {
            restartCssAnimation(elCountdown, 'pop');
          }
        }
      } else {
        setClass(elCountdown, 'hidden', true);
      }
    }

    if (elLaunchMeter && elLaunchHint) {
      if (sst.raceState === 'COUNTDOWN') {
        setClass(elLaunchMeter, 'hidden', false);
        const inZone =
          pst.rpmNorm >= VEHICLE_TUNING_CONFIG.launchSweetSpotMinRpmNorm &&
          pst.rpmNorm <= VEHICLE_TUNING_CONFIG.launchSweetSpotMaxRpmNorm;
        const overRev = pst.rpmNorm > VEHICLE_TUNING_CONFIG.launchSweetSpotMaxRpmNorm;
        setClass(elLaunchMeter, 'ready', inZone);
        setClass(elLaunchMeter, 'overrev', overRev);
        setStyle(elLaunchNeedle, 'left', `${(rpmNorm * 100).toFixed(1)}%`);
        setText(
          elLaunchHint,
          inZone
            ? 'LAUNCH ZONE LOCKED — HOLD!'
            : overRev
              ? 'OVER-REV — FEATHER THROTTLE INTO GREEN'
              : tokens.dev === 'touch'
                ? 'HOLD / FEATHER N2O INTO GREEN LAUNCH ZONE'
                : tokens.dev === 'gamepad'
                  ? 'FEATHER RT / A INTO GREEN LAUNCH ZONE'
                  : `HOLD / FEATHER ${tokens.gas} OR UP IN GREEN ZONE`
        );
      } else {
        setClass(elLaunchMeter, 'hidden', true);
      }
    }

    if (elControlsTip) {
      if (sst.raceState === 'COUNTDOWN' || sst.goBannerTimer > 0) {
        setClass(elControlsTip, 'hidden', false);
        setText(
          elControlsTip,
          tokens.dev === 'touch'
            ? 'AUTO-GAS ON  ·  L / R STEER  ·  DRIFT/BRAKE IN CORNERS  ·  TAP N2O'
            : `${tokens.steer} STEER  ·  ${tokens.drift} DRIFT  ·  ${tokens.nitro} NITRO  ·  ${tokens.cam} CAMERA  ·  ${tokens.reset} RESET`
        );
      } else {
        setClass(elControlsTip, 'hidden', true);
      }
    }

    if (elTouchNitroBtn) {
      setClass(elTouchNitroBtn, 'boosting', Boolean(pst.isBoosting));
      setClass(elTouchNitroBtn, 'depleted', pst.nitroAmount < 5);
    }

    // Live 6-Car Standings (Race Mode) OR Gold Pace Delta (Time Attack Mode)
    if (isTimeAttack && elTaPaceDelta) {
      if (sst.raceState === 'COUNTDOWN') {
        setText(elTaPaceDelta, 'READY ON POLE');
        setClassName(elTaPaceDelta, 'ta-pace-delta');
      } else if (typeof sst.goldPaceDeltaSec === 'number') {
        const d = sst.goldPaceDeltaSec;
        const ahead = d <= 0;
        const refLabel = sst.hasPersonalBestGhost ? 'PB' : 'GOLD';
        setText(elTaPaceDelta, `${ahead ? '-' : '+'}${Math.abs(d).toFixed(2)}s VS ${refLabel}`);
        setClassName(elTaPaceDelta, `ta-pace-delta ${ahead ? 'ahead' : 'behind'}`);
      }
    } else if (elStandingsRows && raceSession.getLiveStandings && standingsRowEls.length > 0) {
      const standings = raceSession.getLiveStandings();
      for (let i = 0; i < standings.length && i < standingsRowEls.length; i++) {
        const s = standings[i];
        const els = standingsRowEls[i];
        let gapText;
        if (s.hasFinished) {
          gapText = s.rank === 1 ? 'WIN' : 'FIN';
        } else if (s.rank === 1) {
          gapText = 'LEADER';
        } else {
          gapText = `+${s.gapToLeaderSec.toFixed(1)}s`;
        }
        setClass(els.row, 'is-player', Boolean(s.isPlayer));
        setText(els.posEl, s.rank);
        setStyle(els.dotEl, 'background', s.dotColor);
        setText(els.nameEl, s.isPlayer ? 'YOU' : s.name);
        setText(els.gapEl, gapText);
      }
    }

    // Center text messages are shown one at a time, in priority order:
    // sector/lap toast > action callout > first-time coaching hint > corner cue.
    const toastShown = Boolean(sst.toastTimer > 0 && sst.toastText);
    let calloutShown = false;
    let coachShown = false;

    // Sector / Lap toast
    if (elToast) {
      setClass(elToast, 'hidden', !toastShown);
      if (toastShown) {
        setText(elToast, sst.toastText);
      }
    }

    // Dynamic Action Callout Pill (Overtake / Slipstream Slingshot / Drift Pop Ready)
    if (elCalloutPill) {
      // Drift charge is already shown by the drift meter, so it gets no callout here.
      let callout = '';
      if (toastShown) {
        callout = '';
      } else if (sst.calloutTimer > 0 && sst.calloutText) {
        callout = sst.calloutText;
      } else if (sst.raceState === 'RACING') {
        if (pst.slingshotReady) {
          callout = 'SLINGSHOT CHARGED — PULL OUT TO SURGE!';
        } else if (pst.isDrafting) {
          const pct = Math.round((pst.draftCharge || 0) * 100);
          const draftTarget = sst.draftingRivalName ? ` ${sst.draftingRivalName.toUpperCase()}` : ' TOW';
          callout = `SLIPSTREAM${draftTarget} (${pct}%)  +SPEED & N2O`;
        }
      }
      calloutShown = Boolean(callout);
      setClass(elCalloutPill, 'hidden', !calloutShown);
      if (callout) {
        let calloutIcon = '';
        if (callout.startsWith('DRIFT BOOST')) calloutIcon = `${ICO.drift} `;
        else if (
          callout.startsWith('SLINGSHOT') ||
          callout.startsWith('SLIPSTREAM') ||
          callout.startsWith('SUPER DRIFT')
        ) {
          calloutIcon = `${ICO.nitro} `;
        }
        setHtml(elCalloutPill, `${calloutIcon}${callout}`);
      }
    }

    // Rival Rear/Side Proximity Edge Radar
    if (elProxLeft) {
      const showL = sst.raceState === 'RACING' && (sst.rivalProxLeft || 0) > 0.15;
      setClass(elProxLeft, 'hidden', !showL);
      if (showL) {
        setStyle(elProxLeft, 'opacity', (0.35 + sst.rivalProxLeft * 0.65).toFixed(2));
        setClass(elProxLeft, 'close', sst.rivalProxLeft > 0.62);
      }
    }
    if (elProxRight) {
      const showR = sst.raceState === 'RACING' && (sst.rivalProxRight || 0) > 0.15;
      setClass(elProxRight, 'hidden', !showR);
      if (showR) {
        setStyle(elProxRight, 'opacity', (0.35 + sst.rivalProxRight * 0.65).toFixed(2));
        setClass(elProxRight, 'close', sst.rivalProxRight > 0.62);
      }
    }

    // Live Drift Boost Charge Bar
    if (elDriftMeter && elDriftFill && elDriftLabel) {
      const showDrift = sst.raceState === 'RACING' && pst.isDrifting;
      setClass(elDriftMeter, 'hidden', !showDrift);
      if (showDrift) {
        const pct = Math.min(100, Math.round((pst.driftDurationSec / 0.90) * 100));
        setStyle(elDriftFill, 'width', `${pct}%`);
        setClass(elDriftMeter, 'tier1', pst.driftChargeTier === 1);
        setClass(elDriftMeter, 'tier2', pst.driftChargeTier >= 2);
        const driftKey = pst.driftChargeTier >= 2 ? 't2' : pst.driftChargeTier === 1 ? 't1' : 't0';
        if (driftKey !== lastDriftLabelKey) {
          lastDriftLabelKey = driftKey;
          const labelTxt =
            driftKey === 't2'
              ? 'TIER 2 SUPER DRIFT (+10% N2O)'
              : driftKey === 't1'
                ? 'TIER 1 DRIFT BOOST (+5% N2O)'
                : 'CHARGING DRIFT BOOST...';
          setHtml(elDriftLabel, `${ICO.drift} <span>${labelTxt}</span>`);
        }
      }
    }

    // Lightweight Contextual First-Time Coaching Prompts (dismissed immediately upon use)
    if (elCoachingPill) {
      let coachText = '';
      if (
        drivingHintsEnabled &&
        !toastShown &&
        !calloutShown &&
        sst.raceState === 'RACING' &&
        sst.elapsedRaceSeconds > 2.4 &&
        !pst.isWrongWay
      ) {
        if (!hasUsedDriftInSession && pst.upcomingTurnDir !== 0 && !pst.isDrifting) {
          coachText =
            tokens.dev === 'touch'
              ? 'HOLD DRIFT/BRAKE WHILE TURNING TO DRIFT & CHARGE BOOST'
              : `HOLD ${tokens.drift} WHILE TURNING TO DRIFT & CHARGE N2O`;
        } else if (
          !hasUsedNitroInSession &&
          pst.nitroAmount >= 95 &&
          pst.upcomingTurnDir === 0 &&
          pst.speedKmh > 115 &&
          !pst.isBoosting &&
          nitroHintTimerSec < 6.5
        ) {
          nitroHintTimerSec += dt;
          coachText =
            tokens.dev === 'touch'
              ? 'N2O FULL — TAP OR HOLD N2O ON STRAIGHTS FOR TOP SPEED!'
              : `N2O FULL — HOLD ${tokens.nitro} ON STRAIGHTS TO BOOST!`;
        }
      }
      coachShown = Boolean(coachText);
      setClass(elCoachingPill, 'hidden', !coachShown);
      if (coachText) {
        setText(elCoachingPill, coachText);
      }
    }

    // Upcoming Sharp Corner Pace-Note Cue
    if (elCornerCue) {
      const showCorner =
        sst.raceState === 'RACING' &&
        pst.upcomingTurnDir !== 0 &&
        !pst.isWrongWay &&
        !toastShown &&
        !calloutShown &&
        !coachShown;
      setClass(elCornerCue, 'hidden', !showCorner);
      if (showCorner) {
        const isHairpin = pst.upcomingTurnSeverity >= 2;
        setClass(elCornerCue, 'hairpin', isHairpin);
        setText(
          elCornerCue,
          pst.upcomingTurnDir < 0
            ? isHairpin
              ? 'HAIRPIN LEFT — BRAKE'
              : 'SHARP LEFT'
            : isHairpin
              ? 'HAIRPIN RIGHT — BRAKE'
              : 'SHARP RIGHT'
        );
      }
    }

    // Wrong way
    setClass(elWrongWay, 'hidden', !pst.isWrongWay);

    // Update live Minimap dots, directional player arrow, and next checkpoint highlight
    if (minimapLayout) {
      if (minimapNextCpEl && minimapCheckpoints.length > 0) {
        const nextCp = minimapCheckpoints[pr.nextCheckpointIndex % minimapCheckpoints.length];
        if (nextCp) {
          setAttr(minimapNextCpEl, 'cx', nextCp.x.toFixed(1));
          setAttr(minimapNextCpEl, 'cy', nextCp.y.toFixed(1));
        }
      }
      if (minimapGhostEl && activeSampledTrack && isTimeAttack) {
        const gs = activeSampledTrack.getSampleAtDistanceInto
          ? activeSampledTrack.getSampleAtDistanceInto(sst.goldGhostDistanceMeters || 0, _ghostSample)
          : activeSampledTrack.getSampleAtDistance(sst.goldGhostDistanceMeters || 0);
        const gp = minimapLayout.worldToMapInto
          ? minimapLayout.worldToMapInto(gs.position.x, gs.position.z, _minimapPt)
          : minimapLayout.worldToMap(gs.position.x, gs.position.z);
        setAttr(minimapGhostEl, 'cx', gp.x.toFixed(1));
        setAttr(minimapGhostEl, 'cy', gp.y.toFixed(1));
      }
      if (minimapPlayerArrow) {
        const pPos = raceSession.racers[0].carWrapper.carPhysicsRoot.position;
        const mp = minimapLayout.worldToMapInto
          ? minimapLayout.worldToMapInto(pPos.x, pPos.z, _minimapPt)
          : minimapLayout.worldToMap(pPos.x, pPos.z);
        const deg = (-pst.headingYawRad * 180) / Math.PI;
        setAttr(
          minimapPlayerArrow,
          'transform',
          `translate(${mp.x.toFixed(1)}, ${mp.y.toFixed(1)}) rotate(${deg.toFixed(1)})`
        );
      }
      for (let i = 1; i < raceSession.racers.length; i++) {
        const dot = minimapDots[i];
        if (!dot) continue;
        const pos = raceSession.racers[i].carWrapper.carPhysicsRoot.position;
        const mp = minimapLayout.worldToMapInto
          ? minimapLayout.worldToMapInto(pos.x, pos.z, _minimapPt)
          : minimapLayout.worldToMap(pos.x, pos.z);
        setAttr(dot, 'cx', mp.x.toFixed(1));
        setAttr(dot, 'cy', mp.y.toFixed(1));
      }
    }
  }

  function setSpeedLinesEnabled(enabled) {
    speedLinesEnabled = Boolean(enabled);
    if (!speedLinesEnabled) {
      setStyle(elSpeedLines, 'opacity', '0');
    }
  }

  return {
    setVisible,
    setTouchControlsVisible,
    setSpeedLinesEnabled,
    setHudPreferences,
    setCameraModeLabel,
    triggerEmptyNitroWarning,
    setupMinimap,
    update
  };
}
