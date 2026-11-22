import { getMinimapLayout } from '../track/TrackSampler.js';

export function formatRaceTime(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '--:--.--';
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const centis = Math.floor((s - Math.floor(s)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1ST';
  if (n === 2) return '2ND';
  if (n === 3) return '3RD';
  return `${n}TH`;
}

/**
 * Live Motorsport Race HUD Controller:
 * - Position plate (1ST / 6), Lap/Sprint & Timer
 * - Live SVG Minimap drawn from the canonical track spline with 6 real-time racer dots
 * - Radial SVG Arc Tachometer + Digital Speedometer + 6-Speed Gear + Nitro Bar
 * - Speed lines intensity, Countdown, Sector/Lap Toasts, Wrong-Way Alert
 */
export function createHudController() {
  const elHudLayer = document.getElementById('hud-layer');
  const elSpeedLines = document.getElementById('speed-lines');
  const elPosNum = document.getElementById('hud-pos-num');
  const elLapLabel = document.getElementById('hud-lap-label');
  const elLapVal = document.getElementById('hud-lap-val');
  const elTimerVal = document.getElementById('hud-timer-val');
  const elBestVal = document.getElementById('hud-best-val');

  const elSpeedNum = document.getElementById('hud-speed-num');
  const elGearVal = document.getElementById('hud-gear-val');
  const elStatusVal = document.getElementById('hud-status-val');
  const elTachArc = document.getElementById('hud-tach-arc');
  const elNitroPct = document.getElementById('hud-nitro-pct');
  const elNitroFill = document.getElementById('hud-nitro-fill');

  const elCountdown = document.getElementById('hud-countdown');
  const elToast = document.getElementById('hud-toast');
  const elWrongWay = document.getElementById('hud-wrong-way');

  const elMinimapSvg = document.getElementById('hud-minimap-svg');

  const TACH_CIRCUMFERENCE = 2 * Math.PI * 84;
  const TACH_ARC_FRACTION = 0.72; // 260 degree sweep
  const TACH_MAX_DASH = TACH_CIRCUMFERENCE * TACH_ARC_FRACTION;

  let minimapLayout = null;
  let minimapDots = [];

  function setVisible(visible) {
    if (!elHudLayer) return;
    elHudLayer.classList.toggle('hidden', !visible);
    if (!visible && elSpeedLines) {
      elSpeedLines.style.opacity = '0';
    }
  }

  function setupMinimap(sampledTrack, racers) {
    if (!elMinimapSvg) return;
    minimapLayout = getMinimapLayout(sampledTrack, 11);
    const ptsAttr = minimapLayout.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const shapeTag = minimapLayout.isLoop ? 'polygon' : 'polyline';

    const startPt = minimapLayout.points[0];
    const dotsMarkup = racers
      .map(
        (r, i) =>
          `<circle id="mm-dot-${i}" cx="${startPt.x}" cy="${startPt.y}" r="${r.isPlayer ? 4.4 : 3.0}" fill="${r.dotColor}" stroke="${r.isPlayer ? '#ffffff' : '#090d16'}" stroke-width="${r.isPlayer ? 1.6 : 1.0}" />`
      )
      .join('');

    elMinimapSvg.innerHTML = `
      <${shapeTag} points="${ptsAttr}" fill="none" stroke="rgba(15,23,42,0.9)" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round" />
      <${shapeTag} points="${ptsAttr}" fill="none" stroke="#94a3b8" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" />
      <circle cx="${startPt.x}" cy="${startPt.y}" r="3.2" fill="#ffffff" />
      ${dotsMarkup}
    `;

    minimapDots = racers.map((_, i) => document.getElementById(`mm-dot-${i}`));
  }

  function update({ raceSession, playerController }) {
    const sst = raceSession.sessionState;
    const pr = raceSession.playerRacer;
    const pst = playerController.state;

    if (elPosNum) {
      elPosNum.innerHTML = `${ordinal(sst.playerRank)}<small>/${sst.totalRacers}</small>`;
    }

    if (elLapLabel && elLapVal) {
      if (sst.isLoop) {
        elLapLabel.textContent = 'LAP';
        elLapVal.textContent = `${pr.lap} / ${sst.totalLaps}`;
      } else {
        elLapLabel.textContent = 'PROGRESS';
        const pct = Math.min(100, Math.max(0, Math.round(pst.normalizedProgress * 100)));
        elLapVal.textContent = `${pct}%`;
      }
    }

    if (elTimerVal) {
      elTimerVal.textContent = formatRaceTime(sst.elapsedRaceSeconds);
    }
    if (elBestVal) {
      elBestVal.textContent = pr.bestLapSec ? formatRaceTime(pr.bestLapSec) : '--:--.--';
    }

    // Speedometer, Gear, Status & Tachometer SVG Arc
    if (elSpeedNum) {
      elSpeedNum.textContent = String(Math.round(pst.speedKmh));
    }
    if (elGearVal) {
      elGearVal.textContent = pst.gear;
    }
    if (elStatusVal) {
      if (pst.isBoosting) {
        elStatusVal.textContent = 'NITRO';
        elStatusVal.style.color = '#00e5ff';
      } else if (pst.isDrafting) {
        elStatusVal.textContent = 'SLIPSTREAM';
        elStatusVal.style.color = '#4ade80';
      } else if (pst.isDrifting) {
        elStatusVal.textContent = 'DRIFT +N2O';
        elStatusVal.style.color = '#facc15';
      } else {
        elStatusVal.textContent = 'GRIP';
        elStatusVal.style.color = '#94a3b8';
      }
    }

    if (elTachArc) {
      const rpmNorm = Math.min(1, Math.max(0, pst.rpmNorm));
      const dashLen = rpmNorm * TACH_MAX_DASH;
      elTachArc.setAttribute('stroke-dasharray', `${dashLen.toFixed(1)} ${TACH_CIRCUMFERENCE.toFixed(1)}`);
      elTachArc.setAttribute(
        'stroke',
        rpmNorm > 0.86 ? '#ef4444' : rpmNorm > 0.65 ? '#ff5a1f' : '#00e5ff'
      );
    }

    if (elNitroPct) {
      elNitroPct.textContent = `${Math.round(pst.nitroAmount)}%`;
    }
    if (elNitroFill) {
      elNitroFill.style.width = `${pst.nitroAmount.toFixed(1)}%`;
    }

    // Speed lines above 180 km/h or boosting
    if (elSpeedLines) {
      const over = Math.max(0, (pst.speedKmh - 175) / 90) + (pst.isBoosting ? 0.35 : 0);
      elSpeedLines.style.opacity = String(Math.min(0.85, over));
    }

    // Countdown banner
    if (elCountdown) {
      if (sst.raceState === 'COUNTDOWN') {
        elCountdown.classList.remove('hidden', 'go');
        elCountdown.textContent = String(Math.max(1, Math.ceil(sst.countdownSeconds)));
      } else if (sst.goBannerTimer > 0) {
        elCountdown.classList.remove('hidden');
        elCountdown.classList.add('go');
        elCountdown.textContent = 'GO!';
      } else {
        elCountdown.classList.add('hidden');
      }
    }

    // Sector / Lap toast
    if (elToast) {
      if (sst.toastTimer > 0 && sst.toastText) {
        elToast.classList.remove('hidden');
        elToast.textContent = sst.toastText;
      } else {
        elToast.classList.add('hidden');
      }
    }

    // Wrong way
    if (elWrongWay) {
      elWrongWay.classList.toggle('hidden', !pst.isWrongWay);
    }

    // Update live Minimap dots
    if (minimapLayout && minimapDots.length > 0) {
      for (let i = 0; i < raceSession.racers.length; i++) {
        const dot = minimapDots[i];
        if (!dot) continue;
        const pos = raceSession.racers[i].carWrapper.carPhysicsRoot.position;
        const mp = minimapLayout.worldToMap(pos.x, pos.z);
        dot.setAttribute('cx', mp.x.toFixed(1));
        dot.setAttribute('cy', mp.y.toFixed(1));
      }
    }
  }

  return {
    setVisible,
    setupMinimap,
    update
  };
}
