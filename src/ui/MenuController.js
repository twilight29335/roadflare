import { PLAYABLE_CAR_LIST, CAR_CATALOG, PAINT_SWATCHES, PAINT_BY_ID } from '../vehicle/CarCatalog.js';
import { TRACK_LIST, ALL_TRACK_LIST, TRACK_DEFINITIONS } from '../track/TrackDefinitions.js';
import { buildSampledTrack, getMinimapLayout } from '../track/TrackSampler.js';
import { formatRaceTime, formatSpeedValue, getSpeedUnitLabel, KM_TO_MILES } from './HudController.js';
import { GAME_STATES } from '../core/GameStateMachine.js';
import { DEFAULT_KEY_BINDINGS } from '../core/SaveSystem.js';
import { formatKeyCode } from '../core/InputManager.js';
import { ICO } from './icons.js';

// 'AWD HYPER' -> 'AWD Hyper', 'OFF-ROAD BUGGY' -> 'Off-road Buggy': keep short acronyms in capitals.
const CLASS_ACRONYMS = new Set(['AWD', 'GT', 'SUV', 'RWD', '4WD']);
function formatClassLabel(label = '') {
  return label
    .split(' ')
    .map((w) => (CLASS_ACRONYMS.has(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ');
}

const BIOME_LABELS = {
  countryside: 'COUNTRYSIDE CIRCUIT',
  town: 'COASTAL TOWN SPRINT',
  desert: 'DESERT CANYON GP',
  mountain: 'ALPINE PASS'
};

const WEATHER_CHIPS = {
  countryside: 'SUNLIT VALLEY',
  town: 'HARBOR BREEZE',
  desert: 'GOLDEN HOUR'
};

const DIFFICULTY_DESCRIPTIONS = {
  rookie: 'Forgiving rival pace & wider corner margins · 1.0× Cup Points (3-Event Cup +300 CP)',
  pro: 'Balanced 6-car pack battles & slipstream drafting · 1.2× Cup Points (3-Event Cup +300 CP)',
  ace: 'Relentless apex pace & aggressive overtakes · 1.45× Cup Points (3-Event Cup +300 CP)'
};

const REBINDABLE_ACTIONS = [
  { key: 'throttle', label: 'Throttle' },
  { key: 'brake', label: 'Brake / Rev' },
  { key: 'steerLeft', label: 'Steer Left' },
  { key: 'steerRight', label: 'Steer Right' },
  { key: 'handbrake', label: 'Handbrake Drift' },
  { key: 'nitro', label: 'Nitro Boost' },
  { key: 'camera', label: 'Switch Camera' },
  { key: 'lookBack', label: 'Look Back' },
  { key: 'reset', label: 'Track Reset' }
];

const RESERVED_REBIND_KEYS = new Set(['Escape', 'KeyP', 'KeyM', 'Tab', 'Enter']);

/**
 * Manages all non-HUD screens: Loading, Main Menu, How to Play, Garage, Track Select,
 * Settings (with live key rebinding & accessibility options), Pause, Results, and Credits.
 */
export function createMenuController({
  stateMachine,
  saveSystem,
  audioEngine,
  inputManager,
  onScreenShown,
  onPreviewCarChange,
  onPreviewPaintChange,
  onShowroomCameraPreset,
  onRevShowcaseCar,
  onStartRace,
  onStartTimeAttack,
  onStartCup,
  onAdvanceCup,
  onResumeRace,
  onRestartRace,
  onResetCheckpoint,
  onAbortRaceToMenu,
  onSettingsChanged,
  getPauseContext
}) {
  const screens = {
    loading: document.getElementById('screen-loading'),
    mainMenu: document.getElementById('screen-main-menu'),
    howToPlay: document.getElementById('screen-how-to-play'),
    garage: document.getElementById('screen-garage'),
    trackSelect: document.getElementById('screen-track-select'),
    settings: document.getElementById('screen-settings'),
    pause: document.getElementById('screen-pause'),
    results: document.getElementById('screen-results'),
    credits: document.getElementById('screen-credits')
  };
  const globalMuteBtn = document.getElementById('btn-global-mute');
  const globalMuteLbl = document.getElementById('global-mute-label');

  // Precompute SVG circuit maps & 3D elevation profile sparklines for each track card from canonical splines
  const trackPreviews = new Map();
  for (const td of ALL_TRACK_LIST) {
    const sampled = buildSampledTrack(td, { spacingMeters: 12.0 });
    const mm = getMinimapLayout(sampled, 14);
    const ptsAttr = mm.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const tag = mm.isLoop ? 'polygon' : 'polyline';
    const startPt = mm.points[0];
    const endPt = mm.points[mm.points.length - 1];
    const elevSpan = Math.round(sampled.bounds.maxY - sampled.bounds.minY);
    const strokeHex = td.theme === 'desert' ? '#fb923c' : td.theme === 'town' ? '#38bdf8' : '#4ade80';

    const minY = sampled.bounds.minY;
    const maxY = Math.max(minY + 1, sampled.bounds.maxY);
    const elevSteps = 32;
    const elevPts = [];
    for (let k = 0; k <= elevSteps; k++) {
      const idx = Math.min(sampled.samples.length - 1, Math.floor((k / elevSteps) * (sampled.samples.length - 1)));
      const sy = sampled.samples[idx].position.y;
      const ex = (k / elevSteps) * 120;
      const ey = 21 - ((sy - minY) / (maxY - minY)) * 17;
      elevPts.push(`${ex.toFixed(1)},${ey.toFixed(1)}`);
    }

    const finishDot = mm.isLoop
      ? ''
      : `<circle cx="${endPt.x.toFixed(1)}" cy="${endPt.y.toFixed(1)}" r="3.6" fill="#facc15" stroke="#090d16" stroke-width="1.2" />`;

    trackPreviews.set(td.id, {
      lengthMeters: sampled.totalLengthMeters,
      lengthKm: (sampled.totalLengthMeters / 1000).toFixed(1),
      elevSpan,
      sectors: td.sectorCount || 6,
      strokeHex,
      elevSvg: `
        <svg class="elev-sparkline" viewBox="0 0 120 24" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="${elevPts.join(' ')}" fill="none" stroke="${strokeHex}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.9" />
        </svg>
      `,
      svgMarkup: `
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <${tag} points="${ptsAttr}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="7.2" stroke-linejoin="round" stroke-linecap="round" />
          <${tag} points="${ptsAttr}" fill="none" stroke="${strokeHex}" stroke-width="3.0" stroke-linejoin="round" stroke-linecap="round" />
          ${finishDot}
          <circle cx="${startPt.x.toFixed(1)}" cy="${startPt.y.toFixed(1)}" r="3.8" fill="#ffffff" stroke="#090d16" stroke-width="1.2" />
        </svg>
      `
    });
  }

  let previewedCarId = saveSystem.data.selectedCarId;
  let previewingLockedPaintId = null;
  let garageOpenedAtMs = 0;
  let garageReturnState = GAME_STATES.MAIN_MENU;
  let settingsReturnState = GAME_STATES.MAIN_MENU;
  let howToPlayReturnState = GAME_STATES.MAIN_MENU;
  let lastResultsWasCupFinale = false;

  // Destructive button two-step confirmation states
  let resetArmed = false;
  let resetArmTimeout = null;
  let quitArmed = false;
  let quitArmTimeout = null;

  // Key-rebinding state
  let activeRebindAction = null;

  function disarmResetBtn() {
    resetArmed = false;
    if (resetArmTimeout) {
      clearTimeout(resetArmTimeout);
      resetArmTimeout = null;
    }
    const resetBtn = document.getElementById('btn-settings-reset');
    if (resetBtn) {
      resetBtn.classList.remove('armed');
      const sp = resetBtn.querySelector('span');
      if (sp) sp.textContent = 'Reset Session';
    }
  }

  function disarmQuitBtn() {
    quitArmed = false;
    if (quitArmTimeout) {
      clearTimeout(quitArmTimeout);
      quitArmTimeout = null;
    }
    const quitBtn = document.getElementById('btn-pause-menu');
    if (quitBtn) {
      quitBtn.classList.remove('armed');
      const sp = quitBtn.querySelector('span');
      if (sp) sp.textContent = 'Quit to menu';
    }
  }

  function cancelRebindCapture(statusMsg = '') {
    if (!activeRebindAction && !screens.settings?.dataset?.rebinding) return;
    activeRebindAction = null;
    if (screens.settings) screens.settings.dataset.rebinding = '';
    inputManager?.setRebindCaptureActive?.(false);
    renderKeybindGrid(statusMsg);
  }

  function syncMutePill(visible = null) {
    if (!globalMuteBtn) return;
    if (visible !== null) {
      globalMuteBtn.classList.toggle('hidden', !visible);
    }
    const isMuted = Boolean(saveSystem.data.settings.muted);
    globalMuteBtn.classList.toggle('muted', isMuted);
    const globalMuteIconEl = document.getElementById('global-mute-icon');
    if (globalMuteIconEl) {
      globalMuteIconEl.innerHTML = isMuted ? ICO.audioOff : ICO.audioOn;
    }
    if (globalMuteLbl) {
      globalMuteLbl.textContent = isMuted ? 'AUDIO MUTED' : 'AUDIO ON';
    }
  }

  function hideAllScreens() {
    cancelRebindCapture();
    for (const el of Object.values(screens)) {
      if (el) el.classList.add('hidden');
    }
    syncMutePill(false);
  }

  function renderPause() {
    disarmQuitBtn();
    const ctx = typeof getPauseContext === 'function' ? getPauseContext() : null;
    const stripEl = document.getElementById('pause-telemetry-strip');
    const resetLblEl = document.getElementById('pause-reset-label');
    const b = saveSystem.data.settings.keyBindings || DEFAULT_KEY_BINDINGS;
    if (resetLblEl) {
      resetLblEl.textContent = `Reset car to track (${formatKeyCode(b.reset)})`;
    }
    if (stripEl && ctx) {
      stripEl.textContent = ctx.summaryText;
    }
  }

  function showScreen(name) {
    hideAllScreens();
    if (name === 'pause') renderPause();
    if (screens[name]) screens[name].classList.remove('hidden');
    if (name === 'garage') {
      garageOpenedAtMs = performance.now();
      previewingLockedPaintId = null;
    }
    const showAudioPill = name === 'mainMenu' || name === 'garage';
    syncMutePill(showAudioPill);
    if (typeof onScreenShown === 'function') {
      onScreenShown(name, screens[name]);
    }
  }

  function setLoadingProgress({ ratio, label }) {
    const fill = document.getElementById('loading-bar-fill');
    const pct = document.getElementById('loading-pct');
    const lbl = document.getElementById('loading-label');
    const p = Math.round(ratio * 100);
    if (fill) fill.style.width = `${p}%`;
    if (pct) pct.textContent = `${p}%`;
    if (lbl) lbl.textContent = label || 'Loading assets...';
  }

  function showLoadingError(title, message) {
    showScreen('loading');
    const barWrap = document.getElementById('loading-bar-wrap');
    const errBox = document.getElementById('loading-error-box');
    const errTitle = document.getElementById('loading-error-title');
    const errMsg = document.getElementById('loading-error-msg');
    if (barWrap) barWrap.classList.add('hidden');
    if (errBox) errBox.classList.remove('hidden');
    if (errTitle && title) errTitle.textContent = title;
    if (errMsg && message) errMsg.textContent = message;
  }

  function renderHowToPlay(fromState = howToPlayReturnState) {
    const raceBtn = document.getElementById('btn-howto-race');
    if (raceBtn) {
      raceBtn.classList.toggle('hidden', fromState === GAME_STATES.PAUSED);
    }
    const b = saveSystem.data.settings.keyBindings || DEFAULT_KEY_BINDINGS;
    const driftKbd = document.getElementById('howto-key-drift');
    const resetKbd = document.getElementById('howto-key-reset');
    const gridEl = document.getElementById('howto-controls-grid');
    if (driftKbd) driftKbd.textContent = formatKeyCode(b.handbrake);
    if (resetKbd) resetKbd.textContent = formatKeyCode(b.reset);
    if (gridEl) {
      gridEl.innerHTML = `
        <div><kbd>${formatKeyCode(b.throttle)}</kbd>/<kbd>↑</kbd> Gas · <kbd>${formatKeyCode(b.brake)}</kbd>/<kbd>↓</kbd> Brake</div>
        <div><kbd>${formatKeyCode(b.steerLeft)}</kbd>/<kbd>${formatKeyCode(b.steerRight)}</kbd> or <kbd>←</kbd>/<kbd>→</kbd> Steer</div>
        <div><kbd>${formatKeyCode(b.handbrake)}</kbd> Drift · <kbd>${formatKeyCode(b.nitro)}</kbd> Nitro</div>
        <div><kbd>${formatKeyCode(b.camera)}</kbd> Cam · <kbd>${formatKeyCode(b.reset)}</kbd> Reset · <kbd>P</kbd> Pause</div>
      `;
    }
  }

  function renderMainMenuSummary() {
    const car = CAR_CATALOG[saveSystem.data.selectedCarId] || PLAYABLE_CAR_LIST[0];
    const paint = PAINT_BY_ID[saveSystem.data.selectedPaintId] || PAINT_SWATCHES[0];
    const speedUnit = saveSystem.data.settings.speedUnit || 'kmh';
    const elCar = document.getElementById('menu-current-car');
    const elSub = document.getElementById('menu-car-subspec');
    const elDot = document.getElementById('menu-paint-dot');
    const elTrophies = document.getElementById('menu-trophy-pips');
    const elCareer = document.getElementById('menu-career-stats');
    const elDrvLvl = document.getElementById('menu-driver-lvl');
    const elDrvTitle = document.getElementById('menu-driver-title');
    const elDrvFp = document.getElementById('menu-driver-fp');
    const elDrvXpFill = document.getElementById('menu-driver-xp-fill');
    const elQuickLbl = document.getElementById('menu-quick-race-label');
    const elQuickTrack = document.getElementById('menu-quick-race-track');

    const activeTrack = TRACK_DEFINITIONS[saveSystem.data.selectedTrackId] || TRACK_LIST[0];
    if (elQuickLbl) elQuickLbl.textContent = 'Quick race';
    if (elQuickTrack && activeTrack) {
      elQuickTrack.textContent = activeTrack.name.replace(/\s+(Circuit|Sprint|GP)$/i, '');
    }

    const profile = saveSystem.getDriverProfile
      ? saveSystem.getDriverProfile()
      : { level: 1, title: 'Rookie Contender', cupPoints: 0, progressPct: 0 };
    if (elDrvLvl) elDrvLvl.textContent = `LV.${profile.level}`;
    if (elDrvTitle) elDrvTitle.textContent = `Lv.${profile.level} ${profile.title}`;
    if (elDrvFp) elDrvFp.textContent = `${profile.cupPoints} CP`;
    if (elDrvXpFill) elDrvXpFill.style.width = `${profile.progressPct}%`;

    if (elCar) elCar.textContent = car.name;
    if (elSub) {
      elSub.textContent = `${car.horsepower || 700} HP · ${car.drivetrain || 'RWD'} · ${car.powertrain || 'V8'} · ${paint.name}`;
    }
    if (elDot && paint) elDot.style.background = paint.css;

    if (elTrophies) {
      elTrophies.innerHTML = TRACK_LIST.map((td) => {
        const rec = saveSystem.data.tracks?.[td.id];
        const medal = rec?.medal || ((rec?.wins || 0) > 0 ? 'gold' : rec?.bestRank && rec.bestRank <= 3 ? 'bronze' : 'none');
        const cls = medal === 'gold' ? 'gold' : medal === 'silver' ? 'silver' : medal === 'bronze' ? 'podium' : '';
        const shortName = td.name.split(' ')[0];
        return `<span class="trophy-pip ${cls}" title="${td.name} (${medal.toUpperCase()})">${shortName}</span>`;
      }).join('');
    }

    if (elCareer) {
      const trackEntries = Object.values(saveSystem.data.tracks || {});
      const totalWins = trackEntries.reduce((acc, t) => acc + (t.wins || 0), 0);
      const goldCount = trackEntries.filter((t) => t.medal === 'gold' || (t.wins || 0) > 0).length;
      const cupWins = saveSystem.data.career?.cupWins || 0;
      const peakKmh = saveSystem.data.career?.topSpeedKmh || 0;
      const cupSuffix = cupWins > 0 ? ` · ${cupWins} Cup${cupWins === 1 ? '' : 's'}` : '';
      const peakSuffix =
        peakKmh > 0
          ? ` · ${formatSpeedValue(peakKmh, speedUnit)} ${getSpeedUnitLabel(speedUnit).toLowerCase()} Peak`
          : '';
      elCareer.textContent = `${totalWins} ${totalWins === 1 ? 'Win' : 'Wins'} · ${goldCount}/${TRACK_LIST.length} Gold${cupSuffix}${peakSuffix}`;
    }
    syncMutePill();
  }

  function renderGarage() {
    const tabsEl = document.getElementById('garage-car-tabs');
    const descEl = document.getElementById('garage-car-desc');
    const specPillsEl = document.getElementById('garage-spec-pills');
    const unlockEl = document.getElementById('garage-unlock-notice');
    const equipBtn = document.getElementById('btn-garage-equip');
    const swatchEl = document.getElementById('garage-swatches');
    const backLblEl = document.getElementById('garage-back-label');

    if (backLblEl) {
      backLblEl.textContent = 'Back';
    }

    const speedUnit = saveSystem.data.settings.speedUnit || 'kmh';
    const unitLabel = getSpeedUnitLabel(speedUnit);
    const equippedSpec = CAR_CATALOG[saveSystem.data.selectedCarId] || PLAYABLE_CAR_LIST[0];
    const activeSpec = CAR_CATALOG[previewedCarId] || PLAYABLE_CAR_LIST[0];
    const unlocked = saveSystem.isCarUnlocked(activeSpec.id);
    const equipped = saveSystem.data.selectedCarId === activeSpec.id;

    if (tabsEl) {
      tabsEl.innerHTML = PLAYABLE_CAR_LIST.map((c) => {
        const isUnl = saveSystem.isCarUnlocked(c.id);
        const isAct = c.id === activeSpec.id;
        return `
          <button type="button" class="car-tab ${isAct ? 'active' : ''} ${!isUnl ? 'locked' : ''}" data-car-id="${c.id}">
            <div class="c-class">${formatClassLabel(c.classLabel)}</div>
            <div class="c-name">${c.name}</div>
            <div class="c-lock">${isUnl ? (saveSystem.data.selectedCarId === c.id ? 'Equipped' : `${c.horsepower || 650} hp`) : `${ICO.lock} Locked`}</div>
          </button>
        `;
      }).join('');

      tabsEl.querySelectorAll('.car-tab').forEach((btn) => {
        const previewCompare = () => {
          const hoverId = btn.getAttribute('data-car-id');
          if (hoverId && hoverId !== previewedCarId) {
            updateStatBars(CAR_CATALOG[hoverId] || activeSpec, activeSpec);
          }
        };
        btn.addEventListener('mouseenter', () => {
          if (performance.now() - garageOpenedAtMs < 240) return;
          audioEngine.playUiHover();
          previewCompare();
        });
        btn.addEventListener('focus', previewCompare);
        btn.addEventListener('mouseleave', () => {
          updateStatBars(activeSpec, equippedSpec);
        });
        btn.addEventListener('blur', () => {
          updateStatBars(activeSpec, equippedSpec);
        });
        btn.addEventListener('click', () => {
          audioEngine.playUiClick();
          previewedCarId = btn.getAttribute('data-car-id');
          previewingLockedPaintId = null;
          if (saveSystem.isCarUnlocked(previewedCarId)) {
            saveSystem.selectCar(previewedCarId);
          }
          if (onPreviewCarChange) onPreviewCarChange(previewedCarId, saveSystem.data.selectedPaintId);
          if (onPreviewPaintChange) onPreviewPaintChange(saveSystem.data.selectedPaintId);
          renderGarage();
          tabsEl.querySelector(`.car-tab[data-car-id="${previewedCarId}"]`)?.focus({ preventScroll: true });
        });
      });
    }

    if (specPillsEl) {
      const topSpeed = formatSpeedValue((activeSpec.physics?.maxForwardSpeedMps || 62) * 3.6, speedUnit);
      const nitroSpeed = formatSpeedValue((activeSpec.physics?.maxNitroSpeedMps || 74) * 3.6, speedUnit);
      const isOffroadSpec = (activeSpec.physics?.offroadRetention ?? 0.82) >= 0.90;
      const isDriftSpec = (activeSpec.physics?.nitroDriftBonusRegenPerSecond ?? 14) >= 18;
      const specialtyPill = isOffroadSpec
        ? '<span class="spec-pill cyan">ALL-TERRAIN</span>'
        : isDriftSpec
          ? '<span class="spec-pill cyan">DRIFT SPEC</span>'
          : activeSpec.drivetrain === 'AWD'
            ? '<span class="spec-pill cyan">AWD GRIP</span>'
            : '';
      specPillsEl.innerHTML = `
        <span class="spec-pill accent">${activeSpec.horsepower || 700} HP · ${activeSpec.drivetrain || 'RWD'}</span>
        <span class="spec-pill">${topSpeed} ${unitLabel}</span>
        <span class="spec-pill cyan">${nitroSpeed} N2O</span>
        <span class="spec-pill">${activeSpec.weightKg || 1450} KG</span>
        ${specialtyPill}
      `;
    }

    if (descEl) descEl.textContent = activeSpec.description;

    if (unlockEl) {
      unlockEl.classList.toggle('hidden', unlocked);
      unlockEl.textContent = `Locked — ${activeSpec.unlockHint || 'Win races to unlock'}`;
    }

    function updateStatBars(targetSpec, refSpec) {
      const st = targetSpec.displayStats;
      const ref = refSpec.displayStats;
      const statHeaderEl = document.getElementById('garage-stat-header');
      if (statHeaderEl) {
        if (targetSpec.id !== refSpec.id) {
          statHeaderEl.textContent = `Compared with your ${refSpec.name}`;
          statHeaderEl.classList.add('comparing');
        } else {
          statHeaderEl.textContent = '';
          statHeaderEl.classList.remove('comparing');
        }
      }
      const setStat = (id, val, refVal) => {
        const bar = document.getElementById(`stat-bar-${id}`);
        const num = document.getElementById(`stat-num-${id}`);
        const deltaEl = document.getElementById(`stat-delta-${id}`);
        if (bar) bar.style.width = `${val}%`;
        if (num) num.textContent = String(val);
        if (deltaEl) {
          const diff = val - refVal;
          if (diff === 0) {
            deltaEl.textContent = '';
            deltaEl.className = 'stat-delta';
          } else {
            deltaEl.textContent = diff > 0 ? `+${diff}` : `${diff}`;
            deltaEl.className = `stat-delta ${diff > 0 ? 'pos' : 'neg'}`;
          }
        }
      };
      setStat('speed', st.speed, ref.speed);
      setStat('accel', st.accel, ref.accel);
      setStat('handling', st.handling, ref.handling);
      setStat('nitro', st.nitro, ref.nitro);
    }

    updateStatBars(activeSpec, equippedSpec);

    const paintNameEl = document.getElementById('garage-paint-name');
    const paintLockHintEl = document.getElementById('garage-paint-lock-hint');
    const equippedPaint = PAINT_SWATCHES.find((p) => p.id === saveSystem.data.selectedPaintId) || PAINT_SWATCHES[0];

    const syncDefaultPaintLabel = () => {
      if (!paintNameEl) return;
      if (previewingLockedPaintId && PAINT_BY_ID[previewingLockedPaintId]) {
        paintNameEl.textContent = `${PAINT_BY_ID[previewingLockedPaintId].name} (Preview · Equipped: ${equippedPaint.name})`;
      } else if (equippedPaint) {
        paintNameEl.textContent = equippedPaint.name;
      }
    };
    syncDefaultPaintLabel();

    if (paintLockHintEl && !previewingLockedPaintId) {
      paintLockHintEl.classList.add('hidden');
      paintLockHintEl.textContent = '';
    }

    if (swatchEl) {
      swatchEl.innerHTML = PAINT_SWATCHES.map((sw) => {
        const unlockedPaint = saveSystem.isPaintUnlocked ? saveSystem.isPaintUnlocked(sw.id) : true;
        const selectedPaint = saveSystem.data.selectedPaintId === sw.id;
        const titleTxt = unlockedPaint ? sw.name : `${sw.name} — Locked (${sw.unlockReq?.hint || 'Earn CP'})`;
        const iconHtml = !unlockedPaint
          ? `<span class="swatch-lock" aria-hidden="true">${ICO.lock}</span>`
          : '';
        return `<button type="button" class="paint-swatch ${selectedPaint ? 'selected' : ''} ${sw.prestige ? 'prestige' : ''} ${!unlockedPaint ? 'locked' : ''}" data-paint="${sw.id}" aria-label="${titleTxt}" title="${titleTxt}" style="background:${sw.css}">${iconHtml}</button>`;
      }).join('');
      swatchEl.querySelectorAll('.paint-swatch').forEach((btn) => {
        const pid = btn.getAttribute('data-paint');
        const sw = PAINT_BY_ID[pid];
        btn.addEventListener('mouseenter', () => {
          audioEngine.playUiHover();
          if (paintNameEl && sw && !previewingLockedPaintId) {
            paintNameEl.textContent = sw.name;
          }
        });
        btn.addEventListener('focus', () => {
          if (paintNameEl && sw && !previewingLockedPaintId) {
            paintNameEl.textContent = sw.name;
          }
        });
        btn.addEventListener('mouseleave', syncDefaultPaintLabel);
        btn.addEventListener('blur', syncDefaultPaintLabel);
        btn.addEventListener('click', () => {
          const unlockedPaint = saveSystem.isPaintUnlocked ? saveSystem.isPaintUnlocked(pid) : true;
          if (!unlockedPaint) {
            audioEngine.playUiError ? audioEngine.playUiError() : audioEngine.playUiClick();
            previewingLockedPaintId = pid;
            if (onPreviewPaintChange) {
              onPreviewPaintChange(pid);
            }
            syncDefaultPaintLabel();
            if (paintLockHintEl && sw) {
              const prof = saveSystem.getDriverProfile ? saveSystem.getDriverProfile() : { level: 1 };
              const golds = Object.values(saveSystem.data.tracks || {}).filter((t) => t.medal === 'gold' || (t.wins || 0) > 0).length;
              const cups = saveSystem.data.career?.cupWins || 0;
              let prog = '';
              if (sw.unlockReq?.minLevel) prog = ` (${prof.level}/${sw.unlockReq.minLevel})`;
              else if (sw.unlockReq?.minGolds) prog = ` (${golds}/${sw.unlockReq.minGolds})`;
              else if (sw.unlockReq?.cupWin) prog = ` (${cups}/${sw.unlockReq.cupWin})`;
              paintLockHintEl.classList.remove('hidden');
              paintLockHintEl.innerHTML = `${ICO.lock} PRESTIGE FINISH — ${sw.unlockReq?.hint || 'Complete events to unlock'}${prog}`;
            }
            return;
          }
          previewingLockedPaintId = null;
          audioEngine.playUiClick();
          saveSystem.selectPaint(pid);
          if (onPreviewPaintChange) {
            onPreviewPaintChange(pid);
          } else if (onPreviewCarChange) {
            onPreviewCarChange(previewedCarId, pid);
          }
          renderGarage();
          swatchEl.querySelector(`.paint-swatch[data-paint="${pid}"]`)?.focus({ preventScroll: true });
        });
      });
    }

    if (equipBtn) {
      equipBtn.disabled = !unlocked;
      equipBtn.querySelector('span').textContent = !unlocked
        ? 'Locked'
        : garageReturnState === GAME_STATES.TRACK_SELECT
          ? 'Use this car'
          : equipped
            ? 'Continue'
            : 'Use this car';
    }
  }

  function renderTrackSelect() {
    const grid = document.getElementById('track-cards-grid');
    const eqEl = document.getElementById('track-equipped-summary');
    const eqDotEl = document.getElementById('track-equipped-paint-dot');
    const diffDescEl = document.getElementById('diff-desc-text');
    const speedUnit = saveSystem.data.settings.speedUnit || 'kmh';

    if (eqEl || eqDotEl) {
      const car = CAR_CATALOG[saveSystem.data.selectedCarId] || PLAYABLE_CAR_LIST[0];
      const paint = PAINT_BY_ID[saveSystem.data.selectedPaintId] || PAINT_SWATCHES[0];
      if (eqEl) eqEl.textContent = `${car.name} · ${paint.name}`;
      if (eqDotEl && paint) eqDotEl.style.background = paint.css;
    }

    const activeDiff = saveSystem.data.selectedDifficulty || 'pro';
    if (diffDescEl) {
      diffDescEl.textContent = DIFFICULTY_DESCRIPTIONS[activeDiff] || DIFFICULTY_DESCRIPTIONS.pro;
    }

    if (!grid) return;

    const selId = saveSystem.data.selectedTrackId;
    grid.innerHTML = ALL_TRACK_LIST.map((td) => {
      const unlocked = saveSystem.isTrackUnlocked(td.id);
      const selected = td.id === selId;
      const rec = saveSystem.data.tracks[td.id];
      const prev = trackPreviews.get(td.id);
      const distVal =
        speedUnit === 'mph'
          ? `${((prev.lengthMeters / 1000) * KM_TO_MILES).toFixed(1)} mi`
          : `${prev.lengthKm} km`;
      const formatLabel = td.isLoop ? `${td.laps} Laps · ${distVal}/lap` : `Sprint · ${distVal}`;
      const goldTarget = td.targetTimesSec?.gold ? formatRaceTime(td.targetTimesSec.gold) : null;
      const silverTarget = td.targetTimesSec?.silver ? formatRaceTime(td.targetTimesSec.silver) : null;
      const trapBest = rec?.bestTrapKmh ? ` · Trap ${formatSpeedValue(rec.bestTrapKmh, speedUnit)}` : '';
      const prevTrackName = td.unlockAfterTrackId
        ? TRACK_DEFINITIONS[td.unlockAfterTrackId]?.name
        : TRACK_LIST[TRACK_LIST.findIndex((t) => t.id === td.id) - 1]?.name;
      const bestLabel = !unlocked && prevTrackName
        ? `Finish top 3 at ${prevTrackName} to unlock`
        : rec?.bestTimeSec
        ? `Best ${formatRaceTime(rec.bestTimeSec)}${trapBest}`
        : goldTarget
          ? `Gold ${goldTarget}${silverTarget ? ` · Silver ${silverTarget}` : ''}`
          : 'No record';
      const biomeTag = td.isReverse ? 'REVERSE CIRCUIT' : BIOME_LABELS[td.theme] || 'CIRCUIT';
      const medal = rec?.medal || ((rec?.wins || 0) > 0 ? 'gold' : 'none');
      const badgeCls = medal === 'gold' ? 'gold' : medal === 'silver' ? 'silver' : medal === 'bronze' ? 'bronze' : '';
      const badgeLabel = !unlocked
        ? `${ICO.lock} Locked`
        : medal === 'gold'
          ? 'GOLD'
          : medal === 'silver'
            ? 'SILVER'
            : medal === 'bronze'
              ? 'BRONZE'
              : selected
                ? ''
                : '';

      return `
        <button type="button" class="track-card ${selected ? 'selected' : ''} ${!unlocked ? 'locked' : ''}" data-track-id="${td.id}" aria-pressed="${selected}">
          <div class="track-svg-wrap theme-${td.theme}">
            ${prev.svgMarkup}
            <span class="track-biome-tag">${biomeTag}</span>
            <span class="track-badge ${badgeCls} ${!unlocked ? 'locked' : ''}">${badgeLabel}</span>
          </div>
          <div class="track-card-head">
            <h3>${td.name}</h3>
            <span class="weather-chip">${WEATHER_CHIPS[td.theme] || 'DAYTIME'}</span>
          </div>
          <p>${td.subtitle}</p>
          <div class="track-elev-box">
            <div class="elev-meta">
              <span>Elevation ${prev.elevSpan} m</span>
              <span>${prev.sectors} sectors</span>
            </div>
            ${prev.elevSvg}
          </div>
          <div class="track-specs">
            <span>${formatLabel}</span>
            <span>${bestLabel}</span>
          </div>
        </button>
      `;
    }).join('');

    const cupBtn = document.getElementById('btn-track-cup');
    if (cupBtn) {
      const cupOpen = saveSystem.isCupUnlocked();
      cupBtn.disabled = !cupOpen;
      cupBtn.classList.toggle('locked', !cupOpen);
      cupBtn.title = cupOpen
        ? '3-Round Championship Series (Greenvale → Harbor Town → Redrock) · +300 CP Cup Bonus'
        : 'Unlock all three events to enter the Roadflare Cup';
      cupBtn.querySelector('span').innerHTML = cupOpen ? 'Roadflare Cup' : `${ICO.lock} Roadflare Cup`;
    }

    grid.querySelectorAll('.track-card').forEach((card) => {
      card.addEventListener('mouseenter', () => audioEngine.playUiHover());
      card.addEventListener('click', () => {
        const tid = card.getAttribute('data-track-id');
        if (saveSystem.selectTrack(tid)) {
          audioEngine.playUiClick();
          renderTrackSelect();
          grid.querySelector(`.track-card[data-track-id="${tid}"]`)?.focus({ preventScroll: true });
        }
      });
    });

    document.querySelectorAll('#diff-pills .diff-pill').forEach((pill) => {
      pill.classList.toggle('selected', pill.getAttribute('data-diff') === activeDiff);
    });
  }

  function renderKeybindGrid(statusMsg = '') {
    const gridEl = document.getElementById('keybind-grid');
    const statusEl = document.getElementById('rebind-status-msg');
    if (statusEl) {
      statusEl.textContent = statusMsg || 'Arrow keys also steer/drive · P/Esc Pause · M Mute';
      statusEl.classList.toggle('listening', Boolean(activeRebindAction));
    }
    if (!gridEl) return;

    const bindings = saveSystem.data.settings.keyBindings || DEFAULT_KEY_BINDINGS;
    gridEl.innerHTML = REBINDABLE_ACTIONS.map(({ key, label }) => {
      const isListening = activeRebindAction === key;
      const keyTxt = isListening ? 'PRESS KEY...' : formatKeyCode(bindings[key]);
      return `
        <button type="button" class="keybind-btn ${isListening ? 'listening' : ''}" data-rebind-action="${key}">
          <span class="kb-act">${label}</span>
          <kbd class="kb-cap">${keyTxt}</kbd>
        </button>
      `;
    }).join('');

    gridEl.querySelectorAll('.keybind-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => audioEngine.playUiHover());
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-rebind-action');
        if (activeRebindAction === act) {
          audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
          cancelRebindCapture();
          return;
        }
        audioEngine.playUiClick();
        activeRebindAction = act;
        if (screens.settings) screens.settings.dataset.rebinding = '1';
        inputManager?.setRebindCaptureActive?.(true);
        const actionMeta = REBINDABLE_ACTIONS.find((a) => a.key === act);
        renderKeybindGrid(`Press new key for ${actionMeta?.label || act} (Esc to cancel)...`);
        gridEl.querySelector(`.keybind-btn[data-rebind-action="${act}"]`)?.focus({ preventScroll: true });
      });
    });
  }

  function renderSettings() {
    cancelRebindCapture();
    const s = saveSystem.data.settings;
    const bindSlider = (id, valId, value, suffix = '%') => {
      const inp = document.getElementById(id);
      const lbl = document.getElementById(valId);
      const pct = Math.round(value * 100);
      if (inp) inp.value = String(pct);
      if (lbl) lbl.textContent = `${pct}${suffix}`;
    };
    bindSlider('set-master-vol', 'val-master-vol', s.masterVolume);
    bindSlider('set-sfx-vol', 'val-sfx-vol', s.sfxVolume);
    bindSlider('set-ui-vol', 'val-ui-vol', s.uiVolume ?? 0.85);
    bindSlider('set-music-vol', 'val-music-vol', s.musicVolume);
    bindSlider('set-res-scale', 'val-res-scale', s.resolutionScale);
    bindSlider('set-ui-scale', 'val-ui-scale', s.uiScale ?? 1.0);
    bindSlider('set-steer-sens', 'val-steer-sens', s.steeringSensitivity ?? 1.0);

    const setChk = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };
    setChk('set-postfx', s.postFxEnabled);
    setChk('set-cam-shake', s.cameraShake !== false);
    setChk('set-speed-lines', s.speedLinesEnabled !== false);
    setChk('set-driving-hints', s.drivingHints !== false);
    setChk('set-fair-rivals', s.fairRivals !== false);
    setChk('set-quickplay-unlock', saveSystem.data.quickPlayUnlockAll);
    setChk('set-reduced-motion', Boolean(s.reducedMotion));

    const speedUnitSel = document.getElementById('set-speed-unit');
    if (speedUnitSel) speedUnitSel.value = s.speedUnit || 'kmh';
    const hudLayoutSel = document.getElementById('set-hud-layout');
    if (hudLayoutSel) hudLayoutSel.value = s.hudLayout || 'full';

    const touchSel = document.getElementById('set-touch-controls');
    if (touchSel) touchSel.value = s.touchControls || 'auto';

    renderKeybindGrid();
    disarmResetBtn();
  }

  function renderResults(summary, progressionOutcome, cupSummary = null) {
    const titleEl = document.getElementById('results-title');
    const subEl = document.getElementById('results-subtitle');
    const kpiEl = document.getElementById('results-kpi-strip');
    const resLvlEl = document.getElementById('res-driver-lvl');
    const resTitleEl = document.getElementById('res-driver-title');
    const resXpFillEl = document.getElementById('res-driver-xp-fill');
    const resFpEl = document.getElementById('res-driver-fp');
    const fpBreakEl = document.getElementById('results-fp-breakdown');
    const unlockEl = document.getElementById('results-unlock-banner');
    const bodyEl = document.getElementById('results-standings-body');
    const cupThEl = document.getElementById('results-cup-th');
    const nextBtn = document.getElementById('btn-results-next');
    const retryBtn = document.getElementById('btn-results-retry');

    const speedUnit = saveSystem.data.settings.speedUnit || 'kmh';
    const unitLabel = getSpeedUnitLabel(speedUnit);
    const isCupFinale = Boolean(cupSummary && cupSummary.isFinalRound);
    lastResultsWasCupFinale = isCupFinale;
    const isTimeAttack = summary.mode === 'time-attack';
    const medalOutcome = progressionOutcome?.medal || 'none';

    if (titleEl) {
      if (isCupFinale) {
        titleEl.textContent =
          cupSummary.playerCupRank === 1
            ? 'Roadflare Cup champion'
            : cupSummary.playerCupRank <= 3
              ? `Cup podium — P${cupSummary.playerCupRank} overall`
              : `Cup finished — P${cupSummary.playerCupRank} overall`;
        titleEl.style.color = cupSummary.playerCupRank === 1 ? '#fde047' : cupSummary.playerCupRank <= 3 ? '#38bdf8' : '#f8fafc';
      } else if (isTimeAttack) {
        titleEl.textContent =
          medalOutcome === 'gold'
            ? 'Time attack — gold'
            : medalOutcome === 'silver'
              ? 'Time attack — silver'
              : medalOutcome === 'bronze'
                ? 'Time attack — bronze'
                : 'Time attack complete';
        titleEl.style.color = medalOutcome === 'gold' ? '#fde047' : medalOutcome === 'silver' ? '#e2e8f0' : medalOutcome === 'bronze' ? '#fb923c' : '#f8fafc';
      } else {
        titleEl.textContent =
          summary.playerRank === 1
            ? '1st place'
            : summary.isPodium
              ? `${summary.playerRank === 2 ? '2nd' : '3rd'} place`
              : `${summary.playerRank}th place`;
        titleEl.style.color = summary.playerRank === 1 ? '#4ade80' : summary.isPodium ? '#facc15' : '#f8fafc';
      }
    }
    if (subEl) {
      const diffId = summary.difficultyId || saveSystem.data.selectedDifficulty || 'pro';
      const diffLabel = diffId.charAt(0).toUpperCase() + diffId.slice(1);
      const cupPrefix = cupSummary
        ? `Roadflare Cup round ${cupSummary.round}/${cupSummary.totalRounds}  ·  `
        : '';
      const modeTag = isTimeAttack ? 'Time attack' : `${diffLabel} difficulty`;
      const trapTag = summary.speedTrapBestKmh
        ? `  ·  Speed trap ${formatSpeedValue(summary.speedTrapBestKmh, speedUnit)} ${unitLabel}`
        : '';
      subEl.textContent = `${cupPrefix}${summary.trackName}  ·  ${modeTag}${trapTag}`;
    }

    if (kpiEl) {
      const hasBestLap = typeof summary.bestLapSec === 'number' && summary.bestLapSec > 0;
      const thirdKpiLabel = hasBestLap ? 'Best lap' : 'Gold time';
      const thirdKpiVal = hasBestLap
        ? formatRaceTime(summary.bestLapSec)
        : summary.targetGoldSec
          ? formatRaceTime(summary.targetGoldSec)
          : '—';
      const medalStr =
        progressionOutcome?.medal && progressionOutcome.medal !== 'none'
          ? progressionOutcome.medal.toUpperCase()
          : isTimeAttack
            ? 'COMPLETE'
            : `P${summary.playerRank}`;
      const awardValue = isTimeAttack
        ? progressionOutcome?.medal && progressionOutcome.medal !== 'none'
          ? `${medalStr} MEDAL`
          : 'TIME TRIAL'
        : `${medalStr} · P${summary.playerRank}/${summary.totalRacers}`;
      const topSpeedVal = formatSpeedValue(summary.topSpeedKmh || summary.avgSpeedKmh || 185, speedUnit);
      const fpGain = progressionOutcome?.pointsGained
        ? `+${progressionOutcome.pointsGained} CP`
        : `${formatSpeedValue(summary.avgSpeedKmh || 178, speedUnit)} ${unitLabel}`;
      kpiEl.innerHTML = `
        <div class="res-kpi-card">
          <span class="k">${isTimeAttack ? 'Time attack' : 'Result'}</span>
          <span class="v accent">${awardValue}</span>
        </div>
        <div class="res-kpi-card">
          <span class="k">Time</span>
          <span class="v">${formatRaceTime(summary.playerTimeSec)}</span>
        </div>
        <div class="res-kpi-card">
          <span class="k">${thirdKpiLabel}</span>
          <span class="v">${thirdKpiVal}</span>
        </div>
        <div class="res-kpi-card">
          <span class="k">Top speed · points</span>
          <span class="v">${topSpeedVal} ${unitLabel} · ${fpGain}</span>
        </div>
      `;
    }

    const prof = progressionOutcome?.driverProfile || (saveSystem.getDriverProfile ? saveSystem.getDriverProfile() : null);
    if (prof) {
      if (resLvlEl) resLvlEl.textContent = `Lv.${prof.level}`;
      if (resTitleEl) {
        resTitleEl.textContent = prof.nextTitle
          ? `${prof.title} · next rank at ${prof.nextMinPoints} CP`
          : `${prof.title} (top rank)`;
      }
      if (resXpFillEl) resXpFillEl.style.width = `${prof.progressPct}%`;
      if (resFpEl) resFpEl.textContent = `${prof.cupPoints} CP`;
    }

    if (fpBreakEl) {
      const bd = progressionOutcome?.fpBreakdown;
      if (bd) {
        // Three grouped lines; the individual driving bonuses are listed in the tooltip.
        const drivingParts = [
          ['Clean passes', bd.overtakeFp],
          ['Close passes', bd.nearMissFp],
          ['Clean sectors', bd.sectorFp],
          ['Clean race', bd.cleanRaceBonus],
          ['Drift master', bd.driftMasterBonus],
          ['Perfect launch', bd.launchBonus],
          ['Speed trap', bd.speedTrapBonus]
        ].filter(([, pts]) => pts > 0);
        const drivingTotal = drivingParts.reduce((sum, [, pts]) => sum + pts, 0);
        const drivingTip = drivingParts.map(([label, pts]) => `${label} +${pts}`).join(' · ');
        const chips = [`<span>Race Finish <b>+${bd.raceFinishFp}</b></span>`];
        if (drivingTotal > 0) chips.push(`<span class="bonus" title="${drivingTip}">Driving Bonuses <b>+${drivingTotal}</b></span>`);
        const recordsTotal = (bd.recordFp || 0) + (bd.cupBonusFp || 0);
        if (recordsTotal > 0) chips.push(`<span>Records, Medals &amp; Cup <b>+${recordsTotal}</b></span>`);
        fpBreakEl.innerHTML = chips.join('');
        fpBreakEl.classList.remove('hidden');
      } else {
        fpBreakEl.classList.add('hidden');
      }
    }

    const cupBoardEl = document.getElementById('results-cup-standings');
    if (cupBoardEl) {
      if (cupSummary?.cupStandings?.length > 0) {
        cupBoardEl.classList.remove('hidden');
        cupBoardEl.innerHTML = `
          <div class="cup-board-title">Roadflare Cup standings after round ${cupSummary.round}/${cupSummary.totalRounds}</div>
          <div class="cup-board-pills">
            ${cupSummary.cupStandings
              .map(
                (cs) => `
                  <span class="cup-pill ${cs.isPlayer ? 'is-player' : ''}">
                    <b>#${cs.rank}</b>
                    <i style="background:${cs.dotColor}"></i>
                    <span>${cs.name}</span>
                    <em>${cs.total} pts</em>
                  </span>
                `
              )
              .join('')}
          </div>
        `;
      } else {
        cupBoardEl.classList.add('hidden');
        cupBoardEl.innerHTML = '';
      }
    }

    if (unlockEl) {
      const msgs = [];
      const unlockedTrack = TRACK_DEFINITIONS[progressionOutcome?.newlyUnlockedTrackId];
      if (unlockedTrack) {
        msgs.push(`New event unlocked: ${unlockedTrack.name}`);
      }
      if (progressionOutcome?.cupNewlyUnlocked) {
        msgs.push('Roadflare Cup unlocked');
      }
      if (isCupFinale && cupSummary.playerCupRank === 1) {
        msgs.push('Cup won (+300 CP)');
      } else if (isCupFinale && cupSummary.playerCupRank <= 3) {
        msgs.push(`Cup podium, P${cupSummary.playerCupRank} (+150 CP)`);
      }
      if (progressionOutcome?.isNewBest) {
        const savedDelta =
          typeof progressionOutcome.prevBestTimeSec === 'number'
            ? ` (-${Math.abs(progressionOutcome.prevBestTimeSec - summary.playerTimeSec).toFixed(2)}s)`
            : '';
        msgs.push(`New personal best${savedDelta}`);
      }
      if (progressionOutcome?.isNewMedal && progressionOutcome.medal !== 'none') {
        msgs.push(`${progressionOutcome.medal.charAt(0).toUpperCase()}${progressionOutcome.medal.slice(1)} medal`);
      }
      if (progressionOutcome?.leveledUp && progressionOutcome.driverProfile) {
        msgs.push(`Rank up: Lv.${progressionOutcome.driverProfile.level} ${progressionOutcome.driverProfile.title}`);
      }
      const targets = TRACK_DEFINITIONS[summary.trackId]?.targetTimesSec;
      if (targets && progressionOutcome?.medal !== 'gold' && typeof summary.playerTimeSec === 'number') {
        const nextGoal =
          progressionOutcome?.medal === 'silver'
            ? { label: 'Gold', time: targets.gold }
            : progressionOutcome?.medal === 'bronze'
              ? { label: 'Silver', time: targets.silver }
              : { label: 'Bronze', time: targets.bronze };
        const diffSec = summary.playerTimeSec - nextGoal.time;
        if (diffSec > 0) {
          msgs.push(`${nextGoal.label} needs ${formatRaceTime(nextGoal.time)} (${diffSec.toFixed(2)}s faster)`);
        }
      }
      if (msgs.length > 0) {
        unlockEl.classList.remove('hidden');
        unlockEl.innerHTML = msgs.join(' &nbsp;•&nbsp; ');
      } else {
        unlockEl.classList.add('hidden');
      }
    }

    if (cupThEl) {
      cupThEl.classList.toggle('hidden', !cupSummary);
    }
    document.getElementById('results-h2h-th')?.classList.toggle('hidden', isTimeAttack);
    const headToHead = saveSystem.data.headToHead || {};
    const h2hText = (id) => {
      const rec = headToHead[id];
      if (!rec) return '';
      const score = `${rec.yourWins}–${rec.theirWins}`;
      if (rec.yourWins > rec.theirWins) return `<span style="color:#4ade80;">You lead ${score}</span>`;
      if (rec.yourWins < rec.theirWins) return `<span style="color:#f87171;">They lead ${rec.theirWins}–${rec.yourWins}</span>`;
      return `<span style="color:#94a3b8;">Level ${score}</span>`;
    };

    if (bodyEl) {
      bodyEl.innerHTML = summary.standings
        .map((r) => {
          const pClass = r.rank <= 3 ? `p${r.rank}` : '';
          const cupEntry = cupSummary?.cupPointsById?.[r.id];
          const cupTd = cupSummary
            ? `<td style="color:#fde047;font-weight:800;">${cupEntry ? `${cupEntry.total} pts (+${cupEntry.gained})` : '--'}</td>`
            : '';
          return `
            <tr class="${r.isPlayer ? 'player-row' : ''}">
              <td><span class="res-pos-badge ${pClass}">#${r.rank}</span></td>
              <td>
                <div class="res-driver-cell">
                  <span class="res-color-bar" style="background:${r.dotColor || '#ff5a1f'}"></span>
                  <span>${r.isPlayer ? 'You' : r.name}</span>
                </div>
              </td>
              <td style="color:#94a3b8;">${r.carName || 'GT Racer'}</td>
              <td>${formatRaceTime(r.timeSec)}</td>
              <td style="color:${r.rank === 1 ? '#4ade80' : '#38bdf8'};">${r.rank === 1 ? 'WINNER' : `+${r.gapSec.toFixed(2)}s`}</td>
              ${isTimeAttack ? '' : `<td>${r.isPlayer ? '' : h2hText(r.id)}</td>`}
              ${cupTd}
            </tr>
          `;
        })
        .join('');
    }

    if (retryBtn) {
      retryBtn.querySelector('span').innerHTML =
        cupSummary && !isCupFinale ? 'Retry round <kbd>R</kbd>' : 'Race again <kbd>R</kbd>';
    }

    if (nextBtn) {
      if (cupSummary) {
        if (!cupSummary.isFinalRound) {
          nextBtn.classList.remove('hidden');
          nextBtn.dataset.cupAdvance = '1';
          nextBtn.dataset.nextTrackId = '';
          nextBtn.dataset.nextMode = 'race';
          nextBtn.querySelector('span').innerHTML = `Next Cup round (${cupSummary.round + 1}/${cupSummary.totalRounds}) <kbd>Enter</kbd>`;
        } else {
          nextBtn.classList.add('hidden');
          nextBtn.dataset.cupAdvance = '';
        }
      } else {
        nextBtn.dataset.cupAdvance = '';
        const nextTrackId = progressionOutcome?.newlyUnlockedTrackId;
        const idx = TRACK_LIST.findIndex((t) => t.id === summary.trackId);
        const candidate = idx >= 0 && idx + 1 < TRACK_LIST.length ? TRACK_LIST[idx + 1] : null;
        const canAdvance = candidate && (saveSystem.isTrackUnlocked(candidate.id) || nextTrackId === candidate.id);
        nextBtn.classList.toggle('hidden', !canAdvance);
        if (canAdvance) {
          nextBtn.dataset.nextTrackId = candidate.id;
          nextBtn.dataset.nextMode = isTimeAttack ? 'time-attack' : 'race';
          nextBtn.querySelector('span').innerHTML = isTimeAttack
            ? 'Next time attack <kbd>Enter</kbd>'
            : 'Next event <kbd>Enter</kbd>';
        }
      }
    }
  }

  /**
   * Unified Back / Escape / Gamepad-B handler across all game screens.
   */
  function handleEscapeBack() {
    const st = stateMachine.getState();
    if (st === GAME_STATES.SETTINGS && activeRebindAction) {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      cancelRebindCapture();
      return;
    }
    if (st === GAME_STATES.RACE) {
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.PAUSED);
    } else if (st === GAME_STATES.PAUSED) {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      if (onResumeRace) onResumeRace();
    } else if (st === GAME_STATES.SETTINGS) {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(settingsReturnState || GAME_STATES.MAIN_MENU);
    } else if (st === GAME_STATES.HOW_TO_PLAY) {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(howToPlayReturnState || GAME_STATES.MAIN_MENU);
    } else if (st === GAME_STATES.GARAGE) {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      if (onPreviewCarChange) {
        onPreviewCarChange(saveSystem.data.selectedCarId, saveSystem.data.selectedPaintId);
      }
      stateMachine.transition(garageReturnState || GAME_STATES.MAIN_MENU);
    } else if (st === GAME_STATES.TRACK_SELECT || st === GAME_STATES.CREDITS) {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    } else if (st === GAME_STATES.RESULTS) {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(lastResultsWasCupFinale ? GAME_STATES.MAIN_MENU : GAME_STATES.TRACK_SELECT);
    }
  }

  function bindEvents() {
    const unlockAudio = () => audioEngine.unlockAndDecode();
    window.addEventListener('keydown', unlockAudio, { once: true });
    window.addEventListener('pointerdown', unlockAudio, { once: true });

    // Key-rebind capture listener (runs in capture phase so Escape/Arrows don't trigger navigation)
    window.addEventListener(
      'keydown',
      (e) => {
        if (!activeRebindAction || stateMachine.getState() !== GAME_STATES.SETTINGS) return;
        e.preventDefault();
        e.stopPropagation();

        if (e.code === 'Escape') {
          audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
          cancelRebindCapture('Rebind canceled');
          return;
        }
        if (RESERVED_REBIND_KEYS.has(e.code)) {
          audioEngine.playUiError ? audioEngine.playUiError() : audioEngine.playUiClick();
          cancelRebindCapture(`${formatKeyCode(e.code)} is reserved for menu/system controls`);
          return;
        }

        const cur = { ...(saveSystem.data.settings.keyBindings || DEFAULT_KEY_BINDINGS) };
        const prevCode = cur[activeRebindAction];
        let swappedMsg = '';

        // Automatically swap if the pressed key was already bound to another driving action
        for (const [otherAct, otherCode] of Object.entries(cur)) {
          if (otherAct !== activeRebindAction && otherCode === e.code) {
            cur[otherAct] = prevCode;
            const otherMeta = REBINDABLE_ACTIONS.find((a) => a.key === otherAct);
            swappedMsg = ` (swapped with ${otherMeta?.label || otherAct})`;
          }
        }
        cur[activeRebindAction] = e.code;

        const targetAction = activeRebindAction;
        activeRebindAction = null;
        if (screens.settings) screens.settings.dataset.rebinding = '';
        inputManager?.setRebindCaptureActive?.(false);

        saveSystem.updateSettings({ keyBindings: cur });
        if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
        audioEngine.playUiConfirm();

        const meta = REBINDABLE_ACTIONS.find((a) => a.key === targetAction);
        renderKeybindGrid(`Bound ${meta?.label || targetAction} to ${formatKeyCode(e.code)}${swappedMsg}`);
        document.querySelector(`.keybind-btn[data-rebind-action="${targetAction}"]`)?.focus({ preventScroll: true });
      },
      true
    );

    // Backdrop click dismissal on informational & settings modals
    document.querySelectorAll('.modal-backdrop[data-backdrop-close]').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target !== backdrop) return;
        handleEscapeBack();
      });
    });

    globalMuteBtn?.addEventListener('click', () => {
      unlockAudio();
      const nextMuted = !saveSystem.data.settings.muted;
      saveSystem.updateSettings({ muted: nextMuted });
      audioEngine.setSettings(saveSystem.data.settings);
      syncMutePill();
      if (!nextMuted) audioEngine.playUiClick();
    });

    document.querySelectorAll('.race-btn, .menu-link').forEach((btn) => {
      btn.addEventListener('mouseenter', () => audioEngine.playUiHover());
    });

    // Main Menu
    document.getElementById('btn-menu-quick-race')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiConfirm();
      if (onStartRace) onStartRace(saveSystem.data.selectedTrackId);
    });
    document.getElementById('btn-menu-play')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiConfirm();
      stateMachine.transition(GAME_STATES.TRACK_SELECT);
    });
    document.getElementById('btn-menu-garage')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiClick();
      previewedCarId = saveSystem.data.selectedCarId;
      garageReturnState = GAME_STATES.MAIN_MENU;
      stateMachine.transition(GAME_STATES.GARAGE);
    });
    document.getElementById('btn-menu-how-to-play')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiClick();
      howToPlayReturnState = GAME_STATES.MAIN_MENU;
      renderHowToPlay(howToPlayReturnState);
      stateMachine.transition(GAME_STATES.HOW_TO_PLAY);
    });
    document.getElementById('btn-menu-settings')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiClick();
      settingsReturnState = GAME_STATES.MAIN_MENU;
      stateMachine.transition(GAME_STATES.SETTINGS);
    });
    document.getElementById('btn-menu-credits')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.CREDITS);
    });

    // Garage + Camera Presets
    document.getElementById('btn-garage-back')?.addEventListener('click', () => {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      if (onPreviewCarChange) {
        onPreviewCarChange(saveSystem.data.selectedCarId, saveSystem.data.selectedPaintId);
      }
      stateMachine.transition(garageReturnState || GAME_STATES.MAIN_MENU);
    });
    document.getElementById('btn-garage-equip')?.addEventListener('click', () => {
      if (!saveSystem.isCarUnlocked(previewedCarId)) return;
      audioEngine.playUiConfirm();
      saveSystem.selectCar(previewedCarId);
      if (onPreviewPaintChange) {
        onPreviewPaintChange(saveSystem.data.selectedPaintId);
      }
      stateMachine.transition(GAME_STATES.TRACK_SELECT);
    });

    document.getElementById('btn-garage-rev')?.addEventListener('click', (e) => {
      unlockAudio();
      e.currentTarget.blur();
      if (onRevShowcaseCar) onRevShowcaseCar();
    });

    document.querySelectorAll('#garage-cam-bar .cam-preset-btn[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioEngine.playUiClick();
        document.querySelectorAll('#garage-cam-bar .cam-preset-btn[data-cam-preset]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const preset = btn.getAttribute('data-cam-preset');
        if (onShowroomCameraPreset) onShowroomCameraPreset(preset);
      });
    });

    // Track Select
    document.querySelectorAll('#diff-pills .diff-pill').forEach((pill) => {
      pill.addEventListener('mouseenter', () => audioEngine.playUiHover());
      pill.addEventListener('click', () => {
        audioEngine.playUiClick();
        saveSystem.selectDifficulty(pill.getAttribute('data-diff'));
        renderTrackSelect();
      });
    });
    document.getElementById('btn-track-back')?.addEventListener('click', () => {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    });
    document.getElementById('btn-track-garage')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      previewedCarId = saveSystem.data.selectedCarId;
      garageReturnState = GAME_STATES.TRACK_SELECT;
      stateMachine.transition(GAME_STATES.GARAGE);
    });
    document.getElementById('btn-track-timeattack')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiConfirm();
      if (onStartTimeAttack) onStartTimeAttack(saveSystem.data.selectedTrackId);
    });
    document.getElementById('btn-track-cup')?.addEventListener('click', () => {
      if (!saveSystem.isCupUnlocked()) return;
      unlockAudio();
      audioEngine.playUiConfirm();
      if (onStartCup) onStartCup();
    });
    document.getElementById('btn-track-start')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiConfirm();
      if (onStartRace) onStartRace(saveSystem.data.selectedTrackId);
    });

    // Settings sliders & selects
    const wireSlider = (id, valId, key) => {
      const inp = document.getElementById(id);
      const lbl = document.getElementById(valId);
      inp?.addEventListener('input', () => {
        const val = Number(inp.value) / 100;
        if (lbl) lbl.textContent = `${inp.value}%`;
        saveSystem.updateSettings({ [key]: val });
        if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
      });
    };
    wireSlider('set-master-vol', 'val-master-vol', 'masterVolume');
    wireSlider('set-sfx-vol', 'val-sfx-vol', 'sfxVolume');
    wireSlider('set-ui-vol', 'val-ui-vol', 'uiVolume');
    wireSlider('set-music-vol', 'val-music-vol', 'musicVolume');
    wireSlider('set-res-scale', 'val-res-scale', 'resolutionScale');
    wireSlider('set-ui-scale', 'val-ui-scale', 'uiScale');
    wireSlider('set-steer-sens', 'val-steer-sens', 'steeringSensitivity');

    const wireCheckbox = (id, key) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        audioEngine.playUiClick();
        saveSystem.updateSettings({ [key]: e.target.checked });
        if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
      });
    };
    wireCheckbox('set-postfx', 'postFxEnabled');
    wireCheckbox('set-cam-shake', 'cameraShake');
    wireCheckbox('set-speed-lines', 'speedLinesEnabled');
    wireCheckbox('set-driving-hints', 'drivingHints');
    wireCheckbox('set-fair-rivals', 'fairRivals');
    document.getElementById('set-quickplay-unlock')?.addEventListener('change', (e) => {
      audioEngine.playUiClick();
      saveSystem.setQuickPlayUnlockAll(e.target.checked);
    });
    wireCheckbox('set-reduced-motion', 'reducedMotion');

    document.getElementById('set-speed-unit')?.addEventListener('change', (e) => {
      audioEngine.playUiClick();
      saveSystem.updateSettings({ speedUnit: e.target.value });
      if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
    });

    document.getElementById('set-hud-layout')?.addEventListener('change', (e) => {
      audioEngine.playUiClick();
      saveSystem.updateSettings({ hudLayout: e.target.value });
      if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
    });

    document.getElementById('set-touch-controls')?.addEventListener('change', (e) => {
      audioEngine.playUiClick();
      saveSystem.updateSettings({ touchControls: e.target.value });
      if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
    });

    document.getElementById('btn-reset-keys')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      cancelRebindCapture();
      saveSystem.updateSettings({ keyBindings: { ...DEFAULT_KEY_BINDINGS } });
      if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
      renderKeybindGrid('Restored default keyboard bindings');
    });

    document.getElementById('btn-settings-defaults')?.addEventListener('click', () => {
      audioEngine.playUiConfirm();
      saveSystem.resetSettingsToDefaults();
      if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
      renderSettings();
      renderKeybindGrid('Default settings & bindings restored');
    });

    document.getElementById('btn-settings-reset')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const sp = btn.querySelector('span');
      const midRace = settingsReturnState === GAME_STATES.PAUSED;
      if (!resetArmed) {
        audioEngine.playUiError ? audioEngine.playUiError() : audioEngine.playUiClick();
        resetArmed = true;
        btn.classList.add('armed');
        if (sp) sp.textContent = midRace ? 'Confirm Reset & Quit Race?' : 'Confirm Reset?';
        if (resetArmTimeout) clearTimeout(resetArmTimeout);
        resetArmTimeout = setTimeout(disarmResetBtn, 3500);
        return;
      }
      audioEngine.playUiConfirm();
      disarmResetBtn();
      saveSystem.resetSession();
      previewedCarId = saveSystem.data.selectedCarId;
      if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
      if (onPreviewCarChange) {
        onPreviewCarChange(saveSystem.data.selectedCarId, saveSystem.data.selectedPaintId);
      }
      renderSettings();
      renderMainMenuSummary();
      if (midRace && typeof onAbortRaceToMenu === 'function') {
        settingsReturnState = GAME_STATES.MAIN_MENU;
        onAbortRaceToMenu();
      }
    });

    const closeSettings = () => {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      cancelRebindCapture();
      stateMachine.transition(settingsReturnState);
    };
    document.getElementById('btn-settings-close')?.addEventListener('click', closeSettings);
    document.getElementById('btn-settings-top-close')?.addEventListener('click', closeSettings);

    document.getElementById('btn-loading-retry')?.addEventListener('click', () => {
      window.location.reload();
    });

    // How to Play
    const closeHowToPlay = () => {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(howToPlayReturnState);
    };
    document.getElementById('btn-howto-close')?.addEventListener('click', closeHowToPlay);
    document.getElementById('btn-howto-top-close')?.addEventListener('click', closeHowToPlay);
    document.getElementById('btn-howto-race')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiConfirm();
      if (onStartRace) onStartRace(saveSystem.data.selectedTrackId);
    });

    // Credits
    const closeCredits = () => {
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    };
    document.getElementById('btn-credits-close')?.addEventListener('click', closeCredits);
    document.getElementById('btn-credits-top-close')?.addEventListener('click', closeCredits);

    // Pause
    const resumeFromPause = () => {
      audioEngine.playUiClick();
      if (onResumeRace) onResumeRace();
    };
    document.getElementById('btn-pause-resume')?.addEventListener('click', resumeFromPause);
    document.getElementById('btn-pause-top-resume')?.addEventListener('click', resumeFromPause);
    document.getElementById('btn-pause-reset-cp')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      if (onResetCheckpoint) onResetCheckpoint();
    });
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
      audioEngine.playUiConfirm();
      if (onRestartRace) onRestartRace();
    });
    document.getElementById('btn-pause-how-to-play')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      howToPlayReturnState = GAME_STATES.PAUSED;
      renderHowToPlay(howToPlayReturnState);
      stateMachine.transition(GAME_STATES.HOW_TO_PLAY);
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      settingsReturnState = GAME_STATES.PAUSED;
      stateMachine.transition(GAME_STATES.SETTINGS);
    });
    document.getElementById('btn-pause-menu')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const sp = btn.querySelector('span');
      const ctx = typeof getPauseContext === 'function' ? getPauseContext() : null;
      if (!quitArmed) {
        audioEngine.playUiError ? audioEngine.playUiError() : audioEngine.playUiClick();
        quitArmed = true;
        btn.classList.add('armed');
        if (sp) sp.textContent = ctx?.isCup ? 'Press again to quit the Cup' : 'Press again to quit';
        if (quitArmTimeout) clearTimeout(quitArmTimeout);
        quitArmTimeout = setTimeout(disarmQuitBtn, 3500);
        return;
      }
      disarmQuitBtn();
      audioEngine.playUiBack ? audioEngine.playUiBack() : audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    });

    // Results
    document.getElementById('btn-results-next')?.addEventListener('click', (e) => {
      if (e.currentTarget.dataset.cupAdvance === '1') {
        audioEngine.playUiConfirm();
        if (onAdvanceCup) onAdvanceCup();
        return;
      }
      const nextId = e.currentTarget.dataset.nextTrackId;
      const nextMode = e.currentTarget.dataset.nextMode || 'race';
      if (nextId && saveSystem.selectTrack(nextId)) {
        audioEngine.playUiConfirm();
        if (nextMode === 'time-attack' && onStartTimeAttack) {
          onStartTimeAttack(nextId);
        } else if (onStartRace) {
          onStartRace(nextId);
        }
      }
    });
    document.getElementById('btn-results-retry')?.addEventListener('click', () => {
      audioEngine.playUiConfirm();
      if (onRestartRace) onRestartRace();
    });
    document.getElementById('btn-results-tracks')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.TRACK_SELECT);
    });
    document.getElementById('btn-results-menu')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    });
  }

  bindEvents();

  return {
    showScreen,
    hideAllScreens,
    syncMutePill,
    setLoadingProgress,
    showLoadingError,
    renderHowToPlay,
    renderMainMenuSummary,
    renderGarage,
    renderTrackSelect,
    renderSettings,
    renderResults,
    handleEscapeBack
  };
}
