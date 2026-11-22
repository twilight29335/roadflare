/**
 * Lightweight Procedural Web Audio API Sound Effects & Engine Synthesizer
 * (`PROJECT_BRIEF.md` §5.1, §10 Phase 7, `PHASE_PROMPTS.md` Phase 7).
 *
 * Synthesizes all game audio natively via the browser Web Audio API:
 * - Continuous RPM-modulated engine hum (dual oscillator + lowpass filter)
 * - Tire slip / handbrake drift scrub & wall-slide friction sound (bandpass filtered noise)
 * - Nitro boost turbine whoosh
 * - 3-2-1-GO! countdown beeps
 * - Checkpoint pass arpeggio chime
 * - Finish line victory / completion fanfare
 * - Zero external audio file dependencies or licensing risks; gracefully no-ops in headless/Node environments.
 */

export function createWebAudioManager() {
  let ctx = null;
  let isMuted = false;
  let isInitialized = false;

  // Continuous synthesis nodes
  let masterGain = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineFilter = null;
  let engineGain = null;

  let slipNoiseNode = null;
  let slipFilter = null;
  let slipGain = null;

  let nitroOsc = null;
  let nitroGain = null;

  function ensureContext() {
    if (isInitialized) {
      if (ctx && ctx.state === 'suspended' && !isMuted) {
        ctx.resume().catch(() => {});
      }
      return Boolean(ctx);
    }

    if (typeof window === 'undefined') {
      return false;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return false;
    }

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = isMuted ? 0.0 : 0.32;
      masterGain.connect(ctx.destination);

      // 1. Continuous Engine Hum Synth
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;

      engineOsc1 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc1.frequency.value = 58;

      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'triangle';
      engineOsc2.frequency.value = 116;

      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);

      engineOsc1.start();
      engineOsc2.start();

      // 2. Tire Slip / Wall Scrape Noise Generator
      const bufferSize = ctx.sampleRate * 1.5;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      slipNoiseNode = ctx.createBufferSource();
      slipNoiseNode.buffer = noiseBuffer;
      slipNoiseNode.loop = true;

      slipFilter = ctx.createBiquadFilter();
      slipFilter.type = 'bandpass';
      slipFilter.frequency.value = 950;
      slipFilter.Q.value = 2.2;

      slipGain = ctx.createGain();
      slipGain.gain.value = 0.0;

      slipNoiseNode.connect(slipFilter);
      slipFilter.connect(slipGain);
      slipGain.connect(masterGain);
      slipNoiseNode.start();

      // 3. Nitro Turbine Synth
      nitroOsc = ctx.createOscillator();
      nitroOsc.type = 'sine';
      nitroOsc.frequency.value = 280;

      nitroGain = ctx.createGain();
      nitroGain.gain.value = 0.0;

      nitroOsc.connect(nitroGain);
      nitroGain.connect(masterGain);
      nitroOsc.start();

      isInitialized = true;
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  /**
   * Plays a short pitched tone envelope for UI, countdown, checkpoint, and finish cues.
   */
  function playTone(freqHz, durationSec, type = 'triangle', delaySec = 0, gainLevel = 0.28) {
    if (isMuted || !ensureContext() || !ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqHz, now);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(g);
      g.connect(masterGain);

      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  function playCountdownBeep(countdownInt) {
    if (countdownInt > 0) {
      playTone(440, 0.16, 'sine', 0, 0.30);
    } else {
      // GO! chord
      playTone(587.33, 0.28, 'triangle', 0, 0.32);
      playTone(880.0, 0.34, 'triangle', 0.04, 0.35);
    }
  }

  function playCheckpointChime(orderIndex = 0, isStart = false) {
    if (isStart) {
      playTone(523.25, 0.14, 'triangle', 0, 0.25);
      playTone(659.25, 0.18, 'triangle', 0.07, 0.28);
    } else {
      const baseBoost = Math.min(orderIndex * 22, 140);
      playTone(587.33 + baseBoost, 0.14, 'triangle', 0, 0.28);
      playTone(880.0 + baseBoost, 0.22, 'sine', 0.08, 0.30);
    }
  }

  function playFinishFanfare(isVictory = true) {
    if (isVictory) {
      playTone(523.25, 0.16, 'triangle', 0.0, 0.32);
      playTone(659.25, 0.16, 'triangle', 0.12, 0.32);
      playTone(783.99, 0.18, 'triangle', 0.24, 0.34);
      playTone(1046.5, 0.45, 'triangle', 0.36, 0.38);
    } else {
      playTone(440.0, 0.20, 'triangle', 0.0, 0.28);
      playTone(392.0, 0.35, 'triangle', 0.18, 0.28);
    }
  }

  /**
   * Modulates continuous engine RPM, tire slip scrub, and nitro turbine audio every frame.
   */
  function updateContinuousAudio({
    active = true,
    speedMps = 0,
    throttle = 0,
    isDrifting = false,
    isTouchingBoundary = false,
    isBoosting = false
  }) {
    if (!isInitialized || !ctx || isMuted) {
      return;
    }

    const now = ctx.currentTime;
    if (!active) {
      engineGain.gain.setTargetAtTime(0.0, now, 0.06);
      slipGain.gain.setTargetAtTime(0.0, now, 0.05);
      nitroGain.gain.setTargetAtTime(0.0, now, 0.05);
      return;
    }

    const speedRatio = Math.min(1.2, Math.abs(speedMps) / 34.0);
    const baseFreq = 54 + speedRatio * 145 + throttle * 22 + (isBoosting ? 35 : 0);

    engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);
    engineFilter.frequency.setTargetAtTime(260 + speedRatio * 680 + throttle * 220, now, 0.06);
    engineGain.gain.setTargetAtTime(0.08 + speedRatio * 0.12 + throttle * 0.06, now, 0.06);

    // Tire slip / boundary wall scrape sound
    const wantsSlipSound = (isDrifting || isTouchingBoundary) && Math.abs(speedMps) > 3.5;
    const targetSlipGain = wantsSlipSound
      ? isTouchingBoundary
        ? 0.16
        : 0.11
      : 0.0;
    slipFilter.frequency.setTargetAtTime(isTouchingBoundary ? 620 : 1050, now, 0.05);
    slipGain.gain.setTargetAtTime(targetSlipGain, now, 0.05);

    // Nitro boost turbine whoosh
    if (isBoosting) {
      nitroOsc.frequency.setTargetAtTime(320 + speedRatio * 240, now, 0.06);
      nitroGain.gain.setTargetAtTime(0.14, now, 0.05);
    } else {
      nitroGain.gain.setTargetAtTime(0.0, now, 0.06);
    }
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(isMuted ? 0.0 : 0.32, ctx.currentTime, 0.04);
    }
    return isMuted;
  }

  function toggleMute() {
    ensureContext();
    return setMuted(!isMuted);
  }

  return {
    ensureContext,
    playCountdownBeep,
    playCheckpointChime,
    playFinishFanfare,
    updateContinuousAudio,
    setMuted,
    toggleMute,
    isMuted: () => isMuted
  };
}
