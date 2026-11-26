import * as THREE from 'three';

/**
 * Sample-Based + Precision Lookahead-Scheduled Web Audio Engine:
 * - Dual-layer RPM crossfaded engine loops (`engine.ogg` + `engine-high.ogg`)
 * - Exhaust liftoff crackle/burble + mechanical gear-shift clunk & turbo flutter (`gear-shift.ogg`)
 * - Nitro ignition punch (`nitro-burst.ogg`) + Slipstream aero wind whoosh + Overtake chime
 * - Apex curb rumble loop (`curb-rumble.ogg`) + real tire squeal (`skid.ogg`)
 * - Sample-accurate `AudioContext.currentTime` lookahead soundtrack synthesizer:
 *     * Race Mode (126 BPM Horizon Festival Electro-Drive: Kick, Snare, 16th Hats, 4-Chord Bass & Stereo Arp)
 *     * Menu Mode (94 BPM Showroom Chill-Synth: Warm Maj7/m9 Pads, Sub-Pulse & Shimmer Bells)
 */
export function createAudioEngine({ assetManager }) {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let sfxGain = null;
  let uiGain = null;
  let musicGain = null;
  let noiseBuffer = null;
  let isUnlocked = false;
  let isDecoding = false;
  let lastHoverAtMs = 0;
  let lastEmptyNitroAtMs = 0;

  const buffers = new Map();

  // Continuous looping nodes
  let engineLowSrc = null;
  let engineLowGain = null;
  let engineHighSrc = null;
  let engineHighGain = null;
  let engineFilter = null;
  let skidSrc = null;
  let skidGain = null;
  let curbSrc = null;
  let curbGain = null;
  let ambSrc = null;
  let ambGain = null;
  let ambFilter = null;

  let prevBoosting = false;
  let prevThrottle = 0;
  let isTabHidden = false;

  let settings = {
    masterVolume: 0.85,
    sfxVolume: 0.9,
    uiVolume: 0.85,
    musicVolume: 0.45,
    muted: false
  };

  let musicMode = 'none';
  let isPaused = false;
  let musicIntensity = 0;
  let schedulerTimer = null;
  let nextStepTime = 0;
  let currentStep = 0;

  function applyVolumes() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const m = settings.muted || isTabHidden ? 0 : settings.masterVolume;
    const musicTarget = settings.musicVolume * (isPaused ? 0.28 : 1.0);
    masterGain.gain.setTargetAtTime(m, now, 0.03);
    sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.03);
    if (uiGain) {
      uiGain.gain.setTargetAtTime(settings.uiVolume ?? 0.85, now, 0.03);
    }
    musicGain.gain.setTargetAtTime(musicTarget, now, 0.06);
  }

  function setTabHidden(hidden) {
    isTabHidden = Boolean(hidden);
    applyVolumes();
    if (!ctx) return;
    if (isTabHidden) {
      if (ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    } else if (isUnlocked && ctx.state === 'suspended') {
      ctx.resume()
        .then(() => {
          if (ctx && musicMode !== 'none') {
            nextStepTime = ctx.currentTime + 0.05;
          }
        })
        .catch(() => {});
    }
  }

  function setPaused(paused) {
    isPaused = Boolean(paused);
    applyVolumes();
  }

  function setSettings(partial) {
    settings = { ...settings, ...partial };
    applyVolumes();
  }

  function ensureNoiseBuffer() {
    if (!ctx || noiseBuffer) return;
    const len = Math.floor(ctx.sampleRate * 0.4);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  async function unlockAndDecode() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 14;
      compressor.ratio.value = 4.0;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;
      sfxGain = ctx.createGain();
      uiGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain.connect(compressor);
      uiGain.connect(compressor);
      musicGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);
      ensureNoiseBuffer();
      applyVolumes();
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Wait for user gesture
      }
    }

    if (!isUnlocked && !isDecoding && assetManager) {
      isDecoding = true;
      const keys = [
        'engine',
        'engine-high',
        'skid',
        'impact',
        'ambience',
        'ui-click',
        'ui-confirm',
        'ui-hover',
        'checkpoint',
        'gear-shift',
        'curb-rumble',
        'nitro-burst'
      ];
      await Promise.all(
        keys.map(async (key) => {
          const raw = assetManager.getAudioRaw(key);
          if (!raw) return;
          try {
            const decoded = await ctx.decodeAudioData(raw.slice(0));
            buffers.set(key, decoded);
          } catch {
            // Ignore unsupported codec
          }
        })
      );
      setupContinuousLoops();
      isUnlocked = true;
      isDecoding = false;
      if (musicMode !== 'none' && ctx.state === 'running') {
        nextStepTime = ctx.currentTime + 0.05;
      }
    }
  }

  function setupContinuousLoops() {
    if (!ctx || engineLowSrc) return;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 650;
    engineFilter.connect(sfxGain);

    const lowBuf = buffers.get('engine');
    if (lowBuf) {
      engineLowSrc = ctx.createBufferSource();
      engineLowSrc.buffer = lowBuf;
      engineLowSrc.loop = true;
      engineLowGain = ctx.createGain();
      engineLowGain.gain.value = 0;
      engineLowSrc.connect(engineLowGain);
      engineLowGain.connect(engineFilter);
      engineLowSrc.start();
    }

    const highBuf = buffers.get('engine-high');
    if (highBuf) {
      engineHighSrc = ctx.createBufferSource();
      engineHighSrc.buffer = highBuf;
      engineHighSrc.loop = true;
      engineHighGain = ctx.createGain();
      engineHighGain.gain.value = 0;
      engineHighSrc.connect(engineHighGain);
      engineHighGain.connect(engineFilter);
      engineHighSrc.start();
    }

    const skidBuf = buffers.get('skid');
    if (skidBuf) {
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = skidBuf;
      skidSrc.loop = true;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidGain);
      skidGain.connect(sfxGain);
      skidSrc.start();
    }

    const curbBuf = buffers.get('curb-rumble');
    if (curbBuf) {
      curbSrc = ctx.createBufferSource();
      curbSrc.buffer = curbBuf;
      curbSrc.loop = true;
      curbGain = ctx.createGain();
      curbGain.gain.value = 0;
      curbSrc.connect(curbGain);
      curbGain.connect(sfxGain);
      curbSrc.start();
    }

    const ambBuf = buffers.get('ambience');
    if (ambBuf) {
      ambSrc = ctx.createBufferSource();
      ambSrc.buffer = ambBuf;
      ambSrc.loop = true;
      ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 600;
      ambGain = ctx.createGain();
      ambGain.gain.value = 0;
      ambSrc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(sfxGain);
      ambSrc.start();
    }
  }

  function playOneShot(key, { volume = 0.5, rate = 1.0, dest = null } = {}) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const buf = buffers.get(key);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(dest || sfxGain);
    src.start();
  }

  function scheduleSynthVoice({
    when,
    freq,
    dur,
    type = 'triangle',
    gainVal = 0.14,
    dest = null,
    filterHz = 2200,
    detuneCents = 0
  }) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, when);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filterHz, when);
    g.gain.setValueAtTime(0.0008, when);
    g.gain.linearRampToValueAtTime(gainVal, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest || sfxGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  function scheduleKick(when, gainVal = 0.22) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, when);
    osc.frequency.exponentialRampToValueAtTime(44, when + 0.11);
    g.gain.setValueAtTime(gainVal, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.19);
    osc.connect(g);
    g.connect(musicGain);
    osc.start(when);
    osc.stop(when + 0.21);
  }

  function scheduleNoisePerc(when, { dur = 0.08, hpHz = 2800, gainVal = 0.07 } = {}) {
    if (!ctx || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.setValueAtTime(hpHz, when);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(musicGain);
    src.start(when);
    src.stop(when + dur + 0.02);
  }

  function playTone(freq, dur, type = 'triangle', gainVal = 0.2, dest = null, filterHz = 2400) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    scheduleSynthVoice({ when: ctx.currentTime, freq, dur, type, gainVal, dest, filterHz });
  }

  function playGearShift(direction = 1, engineProfile = 'gt') {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    playOneShot('gear-shift', {
      volume: 0.30,
      rate: direction > 0 ? 1.18 : 0.92
    });
    if (direction > 0) {
      playTone(640, 0.075, 'sine', 0.06, sfxGain, 1700);
      // Crisp twin-turbo wastegate flutter on upshift for boosted drivetrains
      if (engineProfile === 'formula' || engineProfile === 'rally' || engineProfile === 'hyper') {
        const now = ctx.currentTime;
        scheduleSynthVoice({ when: now + 0.02, freq: 1850, dur: 0.045, type: 'sine', gainVal: 0.032, dest: sfxGain, filterHz: 3400 });
        scheduleSynthVoice({ when: now + 0.07, freq: 1420, dur: 0.045, type: 'sine', gainVal: 0.022, dest: sfxGain, filterHz: 2900 });
      }
    } else {
      playTone(115, 0.09, 'sawtooth', 0.08, sfxGain, 520);
    }
  }

  function playExhaustBurble() {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    scheduleSynthVoice({ when: now, freq: 92, dur: 0.065, type: 'sawtooth', gainVal: 0.07, dest: sfxGain, filterHz: 480 });
    scheduleSynthVoice({ when: now + 0.055, freq: 78, dur: 0.07, type: 'sawtooth', gainVal: 0.055, dest: sfxGain, filterHz: 420 });
  }

  function playNitroEngage() {
    playOneShot('nitro-burst', { volume: 0.50, rate: 0.94 });
    playTone(135, 0.28, 'sawtooth', 0.16, sfxGain, 950);
    playTone(360, 0.24, 'triangle', 0.11, sfxGain, 1950);
  }

  function playOvertake(gained = true) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    if (gained) {
      scheduleSynthVoice({ when: now, freq: 587.33, dur: 0.11, type: 'triangle', gainVal: 0.12, dest: sfxGain, filterHz: 2600 });
      scheduleSynthVoice({ when: now + 0.07, freq: 880.0, dur: 0.16, type: 'triangle', gainVal: 0.14, dest: sfxGain, filterHz: 3000 });
    }
  }

  function playNearMiss() {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    ensureNoiseBuffer();
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.Q.setValueAtTime(2.4, now);
      flt.frequency.setValueAtTime(1450, now);
      flt.frequency.exponentialRampToValueAtTime(360, now + 0.24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      src.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      src.start(now);
      src.stop(now + 0.28);
    }
    scheduleSynthVoice({ when: now + 0.02, freq: 659.25, dur: 0.09, type: 'triangle', gainVal: 0.09, dest: sfxGain, filterHz: 2800 });
    scheduleSynthVoice({ when: now + 0.08, freq: 987.77, dur: 0.14, type: 'triangle', gainVal: 0.11, dest: sfxGain, filterHz: 3200 });
  }

  function playDriftTierReady(tier = 1) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    const f1 = tier >= 2 ? 783.99 : 587.33;
    const f2 = tier >= 2 ? 1174.66 : 783.99;
    scheduleSynthVoice({ when: now, freq: f1, dur: 0.08, type: 'sine', gainVal: 0.09, dest: sfxGain, filterHz: 3000 });
    scheduleSynthVoice({ when: now + 0.055, freq: f2, dur: 0.13, type: 'triangle', gainVal: 0.11, dest: sfxGain, filterHz: 3400 });
  }

  function playDriftReleasePop(tier = 1) {
    playOneShot('nitro-burst', {
      volume: tier >= 2 ? 0.34 : 0.22,
      rate: tier >= 2 ? 1.22 : 1.12
    });
    playTone(tier >= 2 ? 293.66 : 220.0, 0.18, 'triangle', 0.09, sfxGain, 1800);
  }

  function playSlingshotBurst() {
    playOneShot('nitro-burst', { volume: 0.38, rate: 1.28 });
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    scheduleSynthVoice({ when: now, freq: 392.0, dur: 0.14, type: 'triangle', gainVal: 0.11, dest: sfxGain, filterHz: 2600 });
    scheduleSynthVoice({ when: now + 0.06, freq: 587.33, dur: 0.22, type: 'triangle', gainVal: 0.13, dest: sfxGain, filterHz: 3200 });
  }

  function playSuspensionThump(intensity = 0.5) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.18, 0.06 + intensity * 0.12);
    scheduleSynthVoice({ when: now, freq: 68, dur: 0.11, type: 'sine', gainVal: vol, dest: sfxGain, filterHz: 240 });
  }

  function playSpeedTrap(beatTarget = false) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    scheduleSynthVoice({ when: now, freq: 1046.5, dur: 0.065, type: 'sine', gainVal: 0.11, dest: sfxGain, filterHz: 3400 });
    scheduleSynthVoice({
      when: now + 0.06,
      freq: beatTarget ? 1567.98 : 1174.66,
      dur: 0.14,
      type: 'triangle',
      gainVal: 0.13,
      dest: sfxGain,
      filterHz: 3600
    });
  }

  function updateEngine({
    active = false,
    rpmNorm = 0,
    throttle = 0,
    slipRatio = 0,
    isDrifting = false,
    isBoosting = false,
    isManualNitro = false,
    isDrafting = false,
    isOnCurb = false,
    isOffRoad = false,
    isTouchingBoundary = false,
    surfaceType = 'asphalt',
    isFinalLap = false,
    isCloseBattle = false,
    justShifted = 0,
    speedMps = 0,
    engineProfile = 'gt'
  }) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    musicIntensity = active && (isFinalLap || isBoosting || isCloseBattle) ? 1.0 : 0.0;

    const pitchBias =
      engineProfile === 'formula' ? 1.28 : engineProfile === 'hyper' ? 1.16 : engineProfile === 'rally' ? 1.08 : 0.94;

    if (!active) {
      prevBoosting = false;
      prevThrottle = 0;
      if (engineLowGain) engineLowGain.gain.setTargetAtTime(0, now, 0.08);
      if (engineHighGain) engineHighGain.gain.setTargetAtTime(0, now, 0.08);
      if (skidGain) skidGain.gain.setTargetAtTime(0, now, 0.06);
      if (curbGain) curbGain.gain.setTargetAtTime(0, now, 0.05);
      if (ambGain) ambGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    if (justShifted !== 0 && speedMps > 8) {
      playGearShift(justShifted, engineProfile);
    }
    if (prevThrottle > 0.7 && throttle < 0.15 && rpmNorm > 0.62 && speedMps > 24) {
      playExhaustBurble();
    }
    prevThrottle = throttle;

    if (isManualNitro && !prevBoosting) {
      playNitroEngage();
    }
    prevBoosting = Boolean(isManualNitro);

    const r = THREE.MathUtils.clamp(rpmNorm, 0, 1);
    const load = 0.26 + throttle * 0.74;
    const lowBias = engineProfile === 'gt' ? 1.18 : engineProfile === 'rally' ? 1.04 : 0.96;
    const highBias = engineProfile === 'formula' || engineProfile === 'hyper' ? 1.16 : engineProfile === 'rally' ? 1.08 : 0.88;

    if (engineLowSrc && engineLowGain) {
      engineLowSrc.playbackRate.setTargetAtTime((0.68 + r * 0.92) * pitchBias, now, 0.04);
      const lowVol = (0.28 + (1 - r * 0.55) * 0.26) * load * lowBias;
      engineLowGain.gain.setTargetAtTime(lowVol, now, 0.05);
    }

    if (engineHighSrc && engineHighGain) {
      engineHighSrc.playbackRate.setTargetAtTime((0.75 + r * 1.16 + (isBoosting ? 0.20 : 0)) * pitchBias, now, 0.04);
      const highVol = Math.max(0, (r - 0.26) * 0.46 + (isBoosting ? 0.18 : 0)) * load * highBias;
      engineHighGain.gain.setTargetAtTime(highVol, now, 0.05);
    }

    if (engineFilter) {
      const profileCutoffScale = engineProfile === 'gt' ? 0.86 : engineProfile === 'formula' ? 1.12 : 1.0;
      const cutoff = (540 + r * 2050 + throttle * 1150 + (isBoosting ? 950 : 0)) * profileCutoffScale;
      engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
      engineFilter.Q.setTargetAtTime(engineProfile === 'rally' ? 2.6 : engineProfile === 'gt' ? 1.4 : 1.0, now, 0.06);
    }

    if (skidGain && skidSrc) {
      const wantSkid = isDrifting || slipRatio > 0.14 ? Math.min(0.42, 0.12 + slipRatio * 0.65) : 0;
      skidGain.gain.setTargetAtTime(wantSkid, now, 0.04);
      skidSrc.playbackRate.setTargetAtTime(0.9 + Math.min(0.4, speedMps * 0.008), now, 0.05);
    }

    if (curbGain && curbSrc) {
      const isCobble = surfaceType === 'cobble';
      const wantCurb = isOnCurb && speedMps > 8 ? Math.min(0.26, 0.08 + speedMps * 0.003) : 0;
      const wantOffroad = !isOnCurb && isOffRoad && speedMps > 9 ? Math.min(0.20, 0.06 + speedMps * 0.0024) : 0;
      const wantCobble = !isOnCurb && isCobble && speedMps > 12 ? Math.min(0.11, 0.03 + speedMps * 0.0014) : 0;
      const wantScrape = isTouchingBoundary && speedMps > 10 ? Math.min(0.24, 0.09 + speedMps * 0.0028) : 0;
      curbGain.gain.setTargetAtTime(Math.max(wantCurb, wantOffroad, wantCobble, wantScrape), now, 0.03);
      const rate = isTouchingBoundary
        ? 1.35 + Math.min(0.55, speedMps * 0.01)
        : isOnCurb
          ? 0.75 + Math.min(0.95, speedMps * 0.018)
          : isCobble
            ? 1.15 + Math.min(0.55, speedMps * 0.012)
            : 0.52 + Math.min(0.45, speedMps * 0.009);
      curbSrc.playbackRate.setTargetAtTime(rate, now, 0.04);
    }

    if (ambGain && ambSrc) {
      const draftRush = isDrafting ? 0.11 : 0.0;
      const boostRush = isBoosting ? 0.09 : 0.0;
      ambGain.gain.setTargetAtTime(0.08 + Math.min(0.24, speedMps * 0.0036) + draftRush + boostRush, now, 0.12);
      ambSrc.playbackRate.setTargetAtTime(0.92 + Math.min(0.42, speedMps * 0.005) + (isDrafting ? 0.18 : 0), now, 0.12);
      if (ambFilter) {
        const windHz = 480 + Math.min(2600, speedMps * 36) + (isBoosting || isDrafting ? 850 : 0);
        ambFilter.frequency.setTargetAtTime(windHz, now, 0.10);
      }
    }
  }

  function playImpact(intensity = 0.6) {
    playOneShot('impact', {
      volume: Math.min(0.85, 0.25 + intensity * 0.6),
      rate: 0.85 + Math.random() * 0.3
    });
  }

  function playUiHover() {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - lastHoverAtMs < 45) return;
    lastHoverAtMs = nowMs;
    playOneShot('ui-hover', { volume: 0.16, rate: 1.18, dest: uiGain || sfxGain });
  }

  function playUiClick() {
    playOneShot('ui-click', { volume: 0.32, rate: 1.04, dest: uiGain || sfxGain });
  }

  function playUiConfirm() {
    playOneShot('ui-confirm', { volume: 0.44, rate: 1.05, dest: uiGain || sfxGain });
  }

  function playUiBack() {
    playOneShot('ui-click', { volume: 0.28, rate: 0.84, dest: uiGain || sfxGain });
    if (ctx && ctx.state === 'running' && !settings.muted) {
      scheduleSynthVoice({
        when: ctx.currentTime,
        freq: 330,
        dur: 0.085,
        type: 'triangle',
        gainVal: 0.065,
        dest: uiGain || sfxGain,
        filterHz: 1600
      });
    }
  }

  function playUiError() {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    const target = uiGain || sfxGain;
    scheduleSynthVoice({ when: now, freq: 220, dur: 0.08, type: 'sawtooth', gainVal: 0.075, dest: target, filterHz: 900 });
    scheduleSynthVoice({ when: now + 0.065, freq: 174.61, dur: 0.12, type: 'sawtooth', gainVal: 0.075, dest: target, filterHz: 780 });
  }

  function playEmptyNitro() {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - lastEmptyNitroAtMs < 420) return;
    lastEmptyNitroAtMs = nowMs;
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    scheduleSynthVoice({ when: now, freq: 196, dur: 0.075, type: 'triangle', gainVal: 0.085, dest: uiGain || sfxGain, filterHz: 1100 });
    scheduleSynthVoice({ when: now + 0.06, freq: 146.83, dur: 0.095, type: 'triangle', gainVal: 0.075, dest: uiGain || sfxGain, filterHz: 900 });
  }

  function playRankUp() {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    const target = uiGain || sfxGain;
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, idx) => {
      scheduleSynthVoice({
        when: now + idx * 0.075,
        freq: f,
        dur: 0.24,
        type: 'triangle',
        gainVal: 0.14,
        dest: target,
        filterHz: 3200
      });
    });
  }

  function playCheckpoint(isClean = false) {
    playOneShot('checkpoint', { volume: 0.46, rate: isClean ? 1.18 : 1.08 });
    if (isClean && ctx && ctx.state === 'running' && !settings.muted) {
      scheduleSynthVoice({ when: ctx.currentTime + 0.04, freq: 1046.5, dur: 0.12, type: 'sine', gainVal: 0.075, dest: sfxGain, filterHz: 3200 });
    }
  }

  function playCountdown(countInt) {
    if (countInt > 0) {
      const pitch = countInt === 3 ? 415.3 : countInt === 2 ? 493.88 : 587.33;
      playTone(pitch, 0.18, 'triangle', 0.28, sfxGain, 2400);
    } else {
      playTone(880, 0.38, 'sawtooth', 0.24, sfxGain, 2800);
      playTone(1318.5, 0.34, 'triangle', 0.17, sfxGain, 3200);
    }
  }

  function playFinishFanfare(isPodium = true) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    const notes = isPodium ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [392.0, 349.23, 329.63];
    notes.forEach((f, idx) => {
      scheduleSynthVoice({
        when: now + idx * 0.105,
        freq: f,
        dur: 0.34,
        type: 'triangle',
        gainVal: 0.23,
        dest: sfxGain,
        filterHz: 2900
      });
    });
  }

  function playShowroomRev(engineProfile = 'hyper') {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    const pitchBias =
      engineProfile === 'formula' ? 1.28 : engineProfile === 'hyper' ? 1.16 : engineProfile === 'rally' ? 1.08 : 0.94;

    const hiBuf = buffers.get('engine-high') || buffers.get('engine');
    if (hiBuf) {
      const src = ctx.createBufferSource();
      src.buffer = hiBuf;
      src.loop = true;
      src.playbackRate.setValueAtTime(0.76 * pitchBias, now);
      src.playbackRate.exponentialRampToValueAtTime(1.78 * pitchBias, now + 0.36);
      src.playbackRate.exponentialRampToValueAtTime(0.84 * pitchBias, now + 0.92);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(800, now);
      flt.frequency.linearRampToValueAtTime(3200, now + 0.35);
      flt.frequency.exponentialRampToValueAtTime(750, now + 0.92);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.46, now + 0.16);
      g.gain.linearRampToValueAtTime(0.38, now + 0.38);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.94);

      src.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      src.start(now);
      src.stop(now + 0.96);
    }

    // Twin exhaust liftoff crackle pops as revs fall
    scheduleSynthVoice({ when: now + 0.44, freq: 96, dur: 0.065, type: 'sawtooth', gainVal: 0.09, dest: sfxGain, filterHz: 520 });
    scheduleSynthVoice({ when: now + 0.54, freq: 82, dur: 0.075, type: 'sawtooth', gainVal: 0.075, dest: sfxGain, filterHz: 460 });
    scheduleSynthVoice({ when: now + 0.66, freq: 74, dur: 0.07, type: 'sawtooth', gainVal: 0.06, dest: sfxGain, filterHz: 410 });
  }

  // =========================================================================
  // PRECISION LOOKAHEAD FESTIVAL SYNTHWAVE & SHOWROOM SOUNDTRACK SCHEDULER
  // =========================================================================
  // 8-Bar Progression: Am7 -> Fmaj7 -> Cmaj7 -> G6 | Am7 -> Fmaj7 -> Dm9 -> E7sus4 (128 sixteenth-note steps)
  const RACE_CHORDS = [
    { bass: 55.0, arp: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63] },     // Am7
    { bass: 43.65, arp: [174.61, 220.0, 261.63, 329.63, 349.23, 329.63, 261.63, 220.0] },  // Fmaj7
    { bass: 65.41, arp: [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63] },  // Cmaj7
    { bass: 49.0, arp: [196.0, 246.94, 293.66, 392.0, 440.0, 392.0, 293.66, 246.94] },     // G6
    { bass: 55.0, arp: [220.0, 261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63] },     // Am7 lift
    { bass: 43.65, arp: [174.61, 220.0, 261.63, 349.23, 440.0, 349.23, 261.63, 220.0] },   // Fmaj7 lift
    { bass: 73.42, arp: [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23] },  // Dm9
    { bass: 82.41, arp: [329.63, 392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 392.0] }    // Em7/E7sus
  ];

  const MENU_CHORDS = [
    [220.0, 261.63, 329.63, 493.88],  // Am9
    [174.61, 220.0, 261.63, 329.63],  // Fmaj7
    [196.0, 246.94, 293.66, 392.0],   // G6
    [164.81, 246.94, 329.63, 392.0]   // Em7
  ];

  function scheduleStep(step, when) {
    if (!ctx || settings.muted || settings.musicVolume < 0.02) return;

    if (musicMode === 'race') {
      const bar = Math.floor(step / 16) % RACE_CHORDS.length;
      const posInBar = step % 16;
      const chord = RACE_CHORDS[bar];

      // Kick on 0, 4, 8, 12 + syncopated ghost on 14
      if (posInBar % 4 === 0) {
        scheduleKick(when, 0.21);
      } else if (posInBar === 14 && bar % 2 === 1) {
        scheduleKick(when, 0.12);
      }

      // Crisp snare on beats 2 & 4 (steps 4, 12) + subtle 8-bar turnaround fill on bar 7 step 14-15
      if (posInBar === 4 || posInBar === 12 || (bar === 7 && (posInBar === 14 || posInBar === 15))) {
        scheduleNoisePerc(when, { dur: 0.11, hpHz: 1650, gainVal: 0.085 });
      }

      // Driving off-beat / 16th hi-hats
      if (posInBar % 2 === 1) {
        scheduleNoisePerc(when, { dur: posInBar % 4 === 2 ? 0.065 : 0.035, hpHz: 6200, gainVal: 0.038 });
      }

      // Rolling octave bassline
      if (posInBar % 2 === 0 || posInBar === 3 || posInBar === 11) {
        const oct = posInBar % 4 === 2 ? 2.0 : 1.0;
        scheduleSynthVoice({
          when,
          freq: chord.bass * oct,
          dur: 0.16,
          type: 'sawtooth',
          gainVal: 0.11,
          dest: musicGain,
          filterHz: 520 + musicIntensity * 240,
          detuneCents: 6
        });
      }

      // Shimmering Horizon Synth Arp (brightens during Final Lap / Boost)
      const arpNote = chord.arp[posInBar % chord.arp.length];
      scheduleSynthVoice({
        when,
        freq: arpNote,
        dur: 0.14,
        type: 'triangle',
        gainVal: posInBar % 4 === 0 ? 0.068 : 0.045,
        dest: musicGain,
        filterHz: 2300 + musicIntensity * 900
      });

      // High-energy Final Lap / Boost octave lead sparkle
      if (musicIntensity > 0.5 && (posInBar === 0 || posInBar === 6 || posInBar === 10)) {
        scheduleSynthVoice({
          when,
          freq: arpNote * 2.0,
          dur: 0.16,
          type: 'sine',
          gainVal: 0.042,
          dest: musicGain,
          filterHz: 3600
        });
      }
    } else if (musicMode === 'menu') {
      const bar = Math.floor(step / 8) % MENU_CHORDS.length;
      const posInBar = step % 8;
      const notes = MENU_CHORDS[bar];

      if (posInBar === 0) {
        // Warm sustained chord pad
        for (let i = 0; i < notes.length; i++) {
          scheduleSynthVoice({
            when,
            freq: notes[i],
            dur: 2.35,
            type: 'sine',
            gainVal: 0.042,
            dest: musicGain,
            filterHz: 1100,
            detuneCents: i % 2 === 0 ? 5 : -5
          });
        }
        // Deep showroom sub root
        scheduleSynthVoice({
          when,
          freq: notes[0] * 0.5,
          dur: 1.9,
          type: 'triangle',
          gainVal: 0.075,
          dest: musicGain,
          filterHz: 320
        });
      }

      // Delicate bell shimmer notes
      if (posInBar === 2 || posInBar === 5) {
        const bellFreq = notes[(posInBar + bar) % notes.length] * 2;
        scheduleSynthVoice({
          when,
          freq: bellFreq,
          dur: 0.65,
          type: 'sine',
          gainVal: 0.03,
          dest: musicGain,
          filterHz: 2600
        });
      }
    }
  }

  function runLookaheadScheduler() {
    if (!ctx || ctx.state !== 'running' || musicMode === 'none') return;
    const stepDur = musicMode === 'race' ? 60 / 126 / 4 : 60 / 94 / 2; // 16ths at 126 BPM or 8ths at 94 BPM
    if (nextStepTime < ctx.currentTime - 0.1) {
      nextStepTime = ctx.currentTime + 0.02;
    }
    while (nextStepTime < ctx.currentTime + 0.14) {
      scheduleStep(currentStep, nextStepTime);
      nextStepTime += stepDur;
      currentStep++;
    }
  }

  function setMusicMode(mode) {
    if (musicMode === mode) return;
    musicMode = mode;
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
    if (mode === 'none') return;

    currentStep = 0;
    if (ctx && ctx.state === 'running') {
      nextStepTime = ctx.currentTime + 0.04;
    }
    schedulerTimer = setInterval(runLookaheadScheduler, 35);
  }

  return {
    unlockAndDecode,
    setSettings,
    setPaused,
    setTabHidden,
    updateEngine,
    playImpact,
    playOvertake,
    playNearMiss,
    playDriftTierReady,
    playDriftReleasePop,
    playSlingshotBurst,
    playSuspensionThump,
    playSpeedTrap,
    playUiHover,
    playUiClick,
    playUiConfirm,
    playUiBack,
    playUiError,
    playEmptyNitro,
    playRankUp,
    playCheckpoint,
    playCountdown,
    playFinishFanfare,
    playShowroomRev,
    setMusicMode,
    dispose() {
      setMusicMode('none');
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    }
  };
}
