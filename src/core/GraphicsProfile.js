import { SIMULATION_CONFIG } from '../config/GameConfig.js';

/**
 * Single Unified Low-End-Compatible Graphics Profile (`AGENT_RULES.md` §9, `B-04`).
 * Authoritative render budget & simulation timing constants shared with `Renderer.js`.
 */
export const UNIFIED_GRAPHICS_PROFILE = Object.freeze({
  profileName: 'ROADFLARE_Stylized_Daytime_v2',
  maxPixelRatio: 1.5,
  targetDrawCalls: 250,
  hardCapDrawCalls: 300,
  targetStandardFps: 55,
  floorLowEndFps: 30,
  targetP95FrameTimeMs: 20.0,
  floorLowEndP95FrameTimeMs: 33.3,
  shadowMapSize: 1024,
  maxDirectionalShadowMapSize: 1024,
  maxTextureDimension: 1024,
  maxVisiblePropInstances: 3500,
  maxDeltaSeconds: SIMULATION_CONFIG.maxDeltaSeconds,
  fixedStepSeconds: SIMULATION_CONFIG.fixedStepSeconds,
  maxSubStepsPerFrame: SIMULATION_CONFIG.maxSubStepsPerFrame,
  cameraFarMeters: 2200
});

/**
 * Creates a zero-allocation fixed/bounded timestep update loop (`AGENT_RULES.md` §9.2.4).
 * Clamps raw delta time to `maxDeltaSeconds` (50 ms) so tab switching never causes physics spikes.
 */
export function createBoundedLoop({ onFixedStep, onFrameRender }) {
  let running = false;
  let rafId = 0;
  let lastTimestampMs = 0;
  let accumulator = 0;

  const fixedDt = UNIFIED_GRAPHICS_PROFILE.fixedStepSeconds;
  const maxDt = UNIFIED_GRAPHICS_PROFILE.maxDeltaSeconds;
  const maxSubSteps = UNIFIED_GRAPHICS_PROFILE.maxSubStepsPerFrame;

  function tick(nowMs) {
    if (!running) {
      return;
    }
    rafId = requestAnimationFrame(tick);

    if (lastTimestampMs === 0) {
      lastTimestampMs = nowMs;
    }

    const rawDeltaSeconds = Math.max(0, (nowMs - lastTimestampMs) * 0.001);
    lastTimestampMs = nowMs;

    // Clamp delta to prevent tab-switch physics explosions
    const clampedDeltaSeconds = Math.min(rawDeltaSeconds, maxDt);
    accumulator += clampedDeltaSeconds;

    let subSteps = 0;
    while (accumulator >= fixedDt && subSteps < maxSubSteps) {
      if (typeof onFixedStep === 'function') {
        onFixedStep(fixedDt);
      }
      accumulator -= fixedDt;
      subSteps++;
    }

    // Prevent spiral of death if frame took longer than maxSubSteps * fixedDt
    if (subSteps === maxSubSteps) {
      accumulator = 0;
    }

    const alpha = accumulator / fixedDt;
    if (typeof onFrameRender === 'function') {
      onFrameRender(clampedDeltaSeconds, rawDeltaSeconds, alpha);
    }
  }

  // Reset clock smoothly when returning from a backgrounded browser tab
  function onVisibilityChange() {
    if (document.visibilityState === 'visible') {
      lastTimestampMs = performance.now();
      accumulator = 0;
    }
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastTimestampMs = performance.now();
      accumulator = 0;
      document.addEventListener('visibilitychange', onVisibilityChange);
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}
