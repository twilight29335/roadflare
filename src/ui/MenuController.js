import { PLAYABLE_CAR_LIST, CAR_CATALOG, PAINT_SWATCHES } from '../vehicle/CarCatalog.js';
import { TRACK_LIST, TRACK_DEFINITIONS } from '../track/TrackDefinitions.js';
import { buildSampledTrack, getMinimapLayout } from '../track/TrackSampler.js';
import { formatRaceTime } from './HudController.js';
import { GAME_STATES } from '../core/GameStateMachine.js';

/**
 * Manages all non-HUD screens: Loading, Main Menu, Garage, Track Select,
 * Settings, Pause, Results, and Credits. Zero dev/course jargon anywhere.
 */
export function createMenuController({
  stateMachine,
  saveSystem,
  audioEngine,
  onPreviewCarChange,
  onStartRace,
  onResumeRace,
  onRestartRace,
  onResetCheckpoint,
  onSettingsChanged
}) {
  const screens = {
    loading: document.getElementById('screen-loading'),
    mainMenu: document.getElementById('screen-main-menu'),
    garage: document.getElementById('screen-garage'),
    trackSelect: document.getElementById('screen-track-select'),
    settings: document.getElementById('screen-settings'),
    pause: document.getElementById('screen-pause'),
    results: document.getElementById('screen-results'),
    credits: document.getElementById('screen-credits')
  };

  // Precompute lightweight SVG paths for each track card directly from canonical splines!
  const trackPreviews = new Map();
  for (const td of TRACK_LIST) {
    const sampled = buildSampledTrack(td, { spacingMeters: 12.0 });
    const mm = getMinimapLayout(sampled, 14);
    const ptsAttr = mm.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const tag = mm.isLoop ? 'polygon' : 'polyline';
    trackPreviews.set(td.id, {
      lengthKm: (sampled.totalLengthMeters / 1000).toFixed(1),
      svgMarkup: `
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
          <${tag} points="${ptsAttr}" fill="none" stroke="rgba(255,90,31,0.28)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" />
          <${tag} points="${ptsAttr}" fill="none" stroke="#ff5a1f" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" />
          <circle cx="${mm.points[0].x.toFixed(1)}" cy="${mm.points[0].y.toFixed(1)}" r="3.6" fill="#ffffff" />
        </svg>
      `
    });
  }

  let previewedCarId = saveSystem.data.selectedCarId;
  let settingsReturnState = GAME_STATES.MAIN_MENU;

  function hideAllScreens() {
    for (const el of Object.values(screens)) {
      if (el) el.classList.add('hidden');
    }
  }

  function showScreen(name) {
    hideAllScreens();
    if (screens[name]) screens[name].classList.remove('hidden');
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

  function renderMainMenuSummary() {
    const car = CAR_CATALOG[saveSystem.data.selectedCarId] || PLAYABLE_CAR_LIST[0];
    const elCar = document.getElementById('menu-current-car');
    if (elCar) elCar.textContent = `${car.name} — ${car.classLabel}`;
  }

  function renderGarage() {
    const tabsEl = document.getElementById('garage-car-tabs');
    const descEl = document.getElementById('garage-car-desc');
    const unlockEl = document.getElementById('garage-unlock-notice');
    const equipBtn = document.getElementById('btn-garage-equip');
    const swatchEl = document.getElementById('garage-swatches');

    const activeSpec = CAR_CATALOG[previewedCarId] || PLAYABLE_CAR_LIST[0];
    const unlocked = saveSystem.isCarUnlocked(activeSpec.id);
    const equipped = saveSystem.data.selectedCarId === activeSpec.id;

    if (tabsEl) {
      tabsEl.innerHTML = PLAYABLE_CAR_LIST.map((c) => {
        const isUnl = saveSystem.isCarUnlocked(c.id);
        const isAct = c.id === activeSpec.id;
        return `
          <button type="button" class="car-tab ${isAct ? 'active' : ''} ${!isUnl ? 'locked' : ''}" data-car-id="${c.id}">
            <div class="c-class">${c.classLabel}</div>
            <div class="c-name">${c.name}</div>
            <div class="c-lock">${isUnl ? (saveSystem.data.selectedCarId === c.id ? 'EQUIPPED' : 'OWNED') : 'LOCKED'}</div>
          </button>
        `;
      }).join('');

      tabsEl.querySelectorAll('.car-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          audioEngine.playUiClick();
          previewedCarId = btn.getAttribute('data-car-id');
          if (saveSystem.isCarUnlocked(previewedCarId)) {
            saveSystem.selectCar(previewedCarId);
          }
          if (onPreviewCarChange) onPreviewCarChange(previewedCarId, saveSystem.data.selectedPaintId);
          renderGarage();
        });
      });
    }

    if (descEl) descEl.textContent = activeSpec.description;
    if (unlockEl) {
      unlockEl.classList.toggle('hidden', unlocked);
      unlockEl.textContent = `LOCKED — ${activeSpec.unlockHint}`;
    }

    // Update stat bars
    const st = activeSpec.displayStats;
    const setStat = (id, val) => {
      const bar = document.getElementById(`stat-bar-${id}`);
      const num = document.getElementById(`stat-num-${id}`);
      if (bar) bar.style.width = `${val}%`;
      if (num) num.textContent = String(val);
    };
    setStat('speed', st.speed);
    setStat('accel', st.accel);
    setStat('handling', st.handling);
    setStat('nitro', st.nitro);

    if (swatchEl) {
      swatchEl.innerHTML = PAINT_SWATCHES.map(
        (sw) =>
          `<button type="button" class="paint-swatch ${saveSystem.data.selectedPaintId === sw.id ? 'selected' : ''}" data-paint="${sw.id}" title="${sw.name}" style="background:${sw.css}"></button>`
      ).join('');
      swatchEl.querySelectorAll('.paint-swatch').forEach((btn) => {
        btn.addEventListener('click', () => {
          audioEngine.playUiClick();
          const pid = btn.getAttribute('data-paint');
          saveSystem.selectPaint(pid);
          if (onPreviewCarChange) onPreviewCarChange(previewedCarId, pid);
          renderGarage();
        });
      });
    }

    if (equipBtn) {
      equipBtn.disabled = !unlocked;
      equipBtn.querySelector('span').textContent = !unlocked
        ? 'Locked'
        : equipped
          ? 'Continue to Tracks →'
          : 'Select Car & Race →';
    }
  }

  function renderTrackSelect() {
    const grid = document.getElementById('track-cards-grid');
    if (!grid) return;

    const selId = saveSystem.data.selectedTrackId;
    grid.innerHTML = TRACK_LIST.map((td) => {
      const unlocked = saveSystem.isTrackUnlocked(td.id);
      const selected = td.id === selId;
      const rec = saveSystem.data.tracks[td.id];
      const prev = trackPreviews.get(td.id);
      const formatLabel = td.isLoop ? `${td.laps} Laps` : 'Point-to-Point';
      const bestLabel = rec?.bestTimeSec ? `Best ${formatRaceTime(rec.bestTimeSec)}` : 'No record yet';

      return `
        <div class="track-card ${selected ? 'selected' : ''} ${!unlocked ? 'locked' : ''}" data-track-id="${td.id}">
          <div class="track-svg-wrap">
            ${prev.svgMarkup}
            <span class="track-badge ${!unlocked ? 'locked' : ''}">${unlocked ? (rec?.wins > 0 ? 'CLEARED ★' : 'OPEN') : 'LOCKED'}</span>
          </div>
          <h3>${td.name}</h3>
          <p>${td.subtitle}</p>
          <div class="track-specs">
            <span>${formatLabel} · ${prev.lengthKm} km</span>
            <span>${bestLabel}</span>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.track-card').forEach((card) => {
      card.addEventListener('click', () => {
        const tid = card.getAttribute('data-track-id');
        if (saveSystem.selectTrack(tid)) {
          audioEngine.playUiClick();
          renderTrackSelect();
        }
      });
    });

    // Difficulty pills
    document.querySelectorAll('#diff-pills .diff-pill').forEach((pill) => {
      pill.classList.toggle('selected', pill.getAttribute('data-diff') === saveSystem.data.selectedDifficulty);
    });
  }

  function renderSettings() {
    const s = saveSystem.data.settings;
    const bindSlider = (id, valId, value, suffix = '%') => {
      const inp = document.getElementById(id);
      const lbl = document.getElementById(valId);
      if (inp) inp.value = String(Math.round(value * 100));
      if (lbl) lbl.textContent = `${Math.round(value * 100)}${suffix}`;
    };
    bindSlider('set-master-vol', 'val-master-vol', s.masterVolume);
    bindSlider('set-sfx-vol', 'val-sfx-vol', s.sfxVolume);
    bindSlider('set-music-vol', 'val-music-vol', s.musicVolume);
    bindSlider('set-res-scale', 'val-res-scale', s.resolutionScale);

    const postFxChk = document.getElementById('set-postfx');
    if (postFxChk) postFxChk.checked = Boolean(s.postFxEnabled);
  }

  function renderResults(summary, progressionOutcome) {
    const titleEl = document.getElementById('results-title');
    const subEl = document.getElementById('results-subtitle');
    const unlockEl = document.getElementById('results-unlock-banner');
    const bodyEl = document.getElementById('results-standings-body');
    const nextBtn = document.getElementById('btn-results-next');

    if (titleEl) {
      titleEl.textContent =
        summary.playerRank === 1
          ? '1ST PLACE — VICTORY!'
          : summary.isPodium
            ? `PODIUM FINISH — ${summary.playerRank === 2 ? '2ND' : '3RD'} PLACE`
            : `FINISHED ${summary.playerRank}TH PLACE`;
      titleEl.style.color = summary.playerRank === 1 ? '#4ade80' : summary.isPodium ? '#facc15' : '#f8fafc';
    }
    if (subEl) {
      const bestLapStr = summary.bestLapSec ? ` · Best Lap ${formatRaceTime(summary.bestLapSec)}` : '';
      subEl.textContent = `${summary.trackName} · Total ${formatRaceTime(summary.playerTimeSec)}${bestLapStr}`;
    }

    if (unlockEl) {
      const msgs = [];
      if (progressionOutcome.newlyUnlockedTrackId) {
        const nt = TRACK_DEFINITIONS[progressionOutcome.newlyUnlockedTrackId];
        if (nt) msgs.push(`TRACK UNLOCKED: ${nt.name}`);
      }
      if (progressionOutcome.newlyUnlockedCarId) {
        const nc = CAR_CATALOG[progressionOutcome.newlyUnlockedCarId];
        if (nc) msgs.push(`CAR UNLOCKED: ${nc.name}`);
      }
      if (msgs.length > 0) {
        unlockEl.classList.remove('hidden');
        unlockEl.textContent = msgs.join('  •  ');
      } else {
        unlockEl.classList.add('hidden');
      }
    }

    if (bodyEl) {
      bodyEl.innerHTML = summary.standings
        .map(
          (r) => `
          <tr class="${r.isPlayer ? 'player-row' : ''}">
            <td>#${r.rank}</td>
            <td>${r.name}</td>
            <td>${formatRaceTime(r.timeSec)}</td>
            <td>${r.rank === 1 ? 'WINNER' : `+${r.gapSec.toFixed(2)}s`}</td>
          </tr>
        `
        )
        .join('');
    }

    if (nextBtn) {
      const nextTrackId = progressionOutcome.newlyUnlockedTrackId;
      const idx = TRACK_LIST.findIndex((t) => t.id === summary.trackId);
      const candidate = idx >= 0 && idx + 1 < TRACK_LIST.length ? TRACK_LIST[idx + 1] : null;
      const canAdvance = candidate && (saveSystem.isTrackUnlocked(candidate.id) || nextTrackId === candidate.id);
      nextBtn.classList.toggle('hidden', !canAdvance);
      if (canAdvance) {
        nextBtn.dataset.nextTrackId = candidate.id;
      }
    }
  }

  // Wire all UI buttons once
  function bindEvents() {
    const unlockAudio = () => audioEngine.unlockAndDecode();

    // Main Menu
    document.getElementById('btn-menu-play')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiConfirm();
      stateMachine.transition(GAME_STATES.TRACK_SELECT);
    });
    document.getElementById('btn-menu-garage')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiClick();
      previewedCarId = saveSystem.data.selectedCarId;
      stateMachine.transition(GAME_STATES.GARAGE);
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

    // Garage
    document.getElementById('btn-garage-back')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      if (onPreviewCarChange) {
        onPreviewCarChange(saveSystem.data.selectedCarId, saveSystem.data.selectedPaintId);
      }
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    });
    document.getElementById('btn-garage-equip')?.addEventListener('click', () => {
      if (!saveSystem.isCarUnlocked(previewedCarId)) return;
      audioEngine.playUiConfirm();
      saveSystem.selectCar(previewedCarId);
      stateMachine.transition(GAME_STATES.TRACK_SELECT);
    });

    // Track Select
    document.querySelectorAll('#diff-pills .diff-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        audioEngine.playUiClick();
        saveSystem.selectDifficulty(pill.getAttribute('data-diff'));
        renderTrackSelect();
      });
    });
    document.getElementById('btn-track-back')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    });
    document.getElementById('btn-track-garage')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      previewedCarId = saveSystem.data.selectedCarId;
      stateMachine.transition(GAME_STATES.GARAGE);
    });
    document.getElementById('btn-track-start')?.addEventListener('click', () => {
      unlockAudio();
      audioEngine.playUiConfirm();
      if (onStartRace) onStartRace(saveSystem.data.selectedTrackId);
    });

    // Settings sliders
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
    wireSlider('set-music-vol', 'val-music-vol', 'musicVolume');
    wireSlider('set-res-scale', 'val-res-scale', 'resolutionScale');

    document.getElementById('set-postfx')?.addEventListener('change', (e) => {
      saveSystem.updateSettings({ postFxEnabled: e.target.checked });
      if (onSettingsChanged) onSettingsChanged(saveSystem.data.settings);
    });

    document.getElementById('btn-settings-close')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      stateMachine.transition(settingsReturnState);
    });

    // Credits
    document.getElementById('btn-credits-close')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    });

    // Pause
    document.getElementById('btn-pause-resume')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      if (onResumeRace) onResumeRace();
    });
    document.getElementById('btn-pause-reset-cp')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      if (onResetCheckpoint) onResetCheckpoint();
    });
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
      audioEngine.playUiConfirm();
      if (onRestartRace) onRestartRace();
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      settingsReturnState = GAME_STATES.PAUSED;
      stateMachine.transition(GAME_STATES.SETTINGS);
    });
    document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
      audioEngine.playUiClick();
      stateMachine.transition(GAME_STATES.MAIN_MENU);
    });

    // Results
    document.getElementById('btn-results-next')?.addEventListener('click', (e) => {
      const nextId = e.currentTarget.dataset.nextTrackId;
      if (nextId && saveSystem.selectTrack(nextId)) {
        audioEngine.playUiConfirm();
        if (onStartRace) onStartRace(nextId);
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
    setLoadingProgress,
    renderMainMenuSummary,
    renderGarage,
    renderTrackSelect,
    renderSettings,
    renderResults
  };
}
