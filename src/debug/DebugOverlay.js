import { GAME_STATES } from '../core/GameStateMachine.js';

/**
 * DEV-only `?debug` Telemetry & Checkpoint Teleport Overlay (`B-01`, `K-03`).
 * Loaded dynamically under `if (import.meta.env.DEV)` so 0 bytes ship in production builds.
 */
export function createDebugOverlay({
  renderer,
  raceScene,
  chaseCamera,
  saveSystem,
  menuController,
  onLaunchTrack
}) {
  const debugEl = document.createElement('div');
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
  document.getElementById('dbg-t1')?.addEventListener('click', () => onLaunchTrack('greenvale-circuit'));
  document.getElementById('dbg-t2')?.addEventListener('click', () => onLaunchTrack('harbor-town-sprint'));
  document.getElementById('dbg-t3')?.addEventListener('click', () => onLaunchTrack('redrock-canyon-gp'));

  let fpsAccum = 0;
  let fpsFrames = 0;
  let fpsVal = 60;
  let avgMsVal = 16.7;
  let p95MsVal = 16.7;
  let telemetryAccum = 0;
  const frameMsRing = new Float32Array(120);
  const frameMsScratch = new Float32Array(120);
  let frameMsIdx = 0;
  let frameMsCount = 0;
  let lastCpKey = '';

  function update(rawDt, state) {
    if (state === GAME_STATES.RACE) {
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

    fpsAccum += rawDt;
    telemetryAccum += rawDt;
    fpsFrames++;

    frameMsRing[frameMsIdx] = rawDt * 1000;
    frameMsIdx = (frameMsIdx + 1) % frameMsRing.length;
    if (frameMsCount < frameMsRing.length) frameMsCount++;

    if (fpsAccum >= 0.4) {
      fpsVal = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;

      let avgMs = 0;
      let p95Ms = 0;
      if (frameMsCount > 0) {
        for (let i = 0; i < frameMsCount; i++) {
          avgMs += frameMsRing[i];
          frameMsScratch[i] = frameMsRing[i];
        }
        avgMs /= frameMsCount;
        const sub = frameMsScratch.subarray(0, frameMsCount);
        sub.sort();
        p95Ms = sub[Math.min(frameMsCount - 1, Math.floor(frameMsCount * 0.95))];
      }
      avgMsVal = avgMs;
      p95MsVal = p95Ms;
    }

    if (telemetryAccum >= 0.12) {
      telemetryAccum = 0;
      const info = renderer.info.render;
      const mem = renderer.info.memory;
      const pc = raceScene.getPlayerController();
      const rs = raceScene.getRaceSession();
      const trk = raceScene.getSampledTrack();
      const spd = pc ? Math.round(pc.state.speedKmh) : 0;
      const progPct = pc ? (pc.state.normalizedProgress * 100).toFixed(1) : '0.0';
      const zone = pc?.state?.zone || '-';
      const statsEl = document.getElementById('dbg-stats');
      if (statsEl) {
        statsEl.innerHTML =
          `FPS: <b>${fpsVal}</b> (${avgMsVal.toFixed(1)}ms avg / ${p95MsVal.toFixed(1)}ms p95) | Draw: <b>${info.calls}</b> | Tris: <b>${(info.triangles / 1000).toFixed(1)}k</b> | Geos: <b>${mem.geometries}</b> | Texs: <b>${mem.textures}</b><br>` +
          `State: ${state} | ${spd} km/h | Prog: ${progPct}% | Zone: ${zone}`;
      }

      const cpsEl = document.getElementById('dbg-cps');
      if (cpsEl) {
        const cpKey = trk && rs ? `${trk.id}:${trk.checkpoints.length}` : '';
        if (cpKey !== lastCpKey) {
          lastCpKey = cpKey;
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

  function dispose() {
    debugEl.remove();
  }

  return { update, dispose };
}
