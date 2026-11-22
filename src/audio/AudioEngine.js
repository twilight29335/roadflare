import * as THREE from 'three';

/**
 * Sample-Based Web Audio Engine powered by CC0 Kenney OGG audio buffers:
 * - Dual-layer RPM crossfaded engine loops (`engine.ogg` + `engine-high.ogg`)
 * - Throttle-reactive lowpass filter & gear-shift pitch blip
 * - Real tire squeal (`skid.ogg`), collision impact (`impact.ogg`), outdoor ambience (`ambience.ogg`)
 * - Real UI click/hover/confirm + checkpoint chimes + optional energetic procedural backing music loop
 * - Persistent Master / SFX / Music volume buses
 */
export function createAudioEngine({ assetManager }) {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let isUnlocked = false;
  let isDecoding = false;

  const buffers = new Map();

  // Continuous looping nodes
  let engineLowSrc = null;
  let engineLowGain = null;
  let engineHighSrc = null;
  let engineHighGain = null;
  let engineFilter = null;
  let skidSrc = null;
  let skidGain = null;
  let ambSrc = null;
  let ambGain = null;

  // Settings
  let settings = {
    masterVolume: 0.85,
    sfxVolume: 0.9,
    musicVolume: 0.45,
    muted: false
  };

  // Light rhythmic music scheduler (upbeat driving bassline + arp during races)
  let musicMode = 'none'; // 'none' | 'menu' | 'race'
  let musicTimer = null;
  let musicStep = 0;

  function applyVolumes() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const m = settings.muted ? 0 : settings.masterVolume;
    masterGain.gain.setTargetAtTime(m, now, 0.03);
    sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.03);
    musicGain.gain.setTargetAtTime(settings.musicVolume, now, 0.05);
  }

  function setSettings(partial) {
    settings = { ...settings, ...partial };
    applyVolumes();
  }

  async function unlockAndDecode() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain.connect(masterGain);
      musicGain.connect(masterGain);
      masterGain.connect(ctx.destination);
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
        'checkpoint'
      ];
      await Promise.all(
        keys.map(async (key) => {
          const raw = assetManager.getAudioRaw(key);
          if (!raw) return;
          try {
            // Slice a copy so decodeAudioData never detaches the cached ArrayBuffer
            const decoded = await ctx.decodeAudioData(raw.slice(0));
            buffers.set(key, decoded);
          } catch {
            // Ignore decode errors on unsupported codec
          }
        })
      );
      setupContinuousLoops();
      isUnlocked = true;
      isDecoding = false;
    }
  }

  function setupContinuousLoops() {
    if (!ctx || engineLowSrc) return;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 600;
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

    const ambBuf = buffers.get('ambience');
    if (ambBuf) {
      ambSrc = ctx.createBufferSource();
      ambSrc.buffer = ambBuf;
      ambSrc.loop = true;
      ambGain = ctx.createGain();
      ambGain.gain.value = 0;
      ambSrc.connect(ambGain);
      ambGain.connect(sfxGain);
      ambSrc.start();
    }
  }

  function playOneShot(key, { volume = 0.5, rate = 1.0 } = {}) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const buf = buffers.get(key);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(sfxGain);
    src.start();
  }

  function playTone(freq, dur, type = 'triangle', gainVal = 0.2, dest = null) {
    if (!ctx || ctx.state !== 'running' || settings.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(dest || sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function updateEngine({
    active = false,
    rpmNorm = 0,
    throttle = 0,
    slipRatio = 0,
    isDrifting = false,
    isBoosting = false,
    speedMps = 0,
    engineProfile = 'gt'
  }) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const pitchBias =
      engineProfile === 'formula' ? 1.28 : engineProfile === 'hyper' ? 1.16 : engineProfile === 'rally' ? 1.08 : 0.96;

    if (!active) {
      if (engineLowGain) engineLowGain.gain.setTargetAtTime(0, now, 0.08);
      if (engineHighGain) engineHighGain.gain.setTargetAtTime(0, now, 0.08);
      if (skidGain) skidGain.gain.setTargetAtTime(0, now, 0.06);
      if (ambGain) ambGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const r = THREE.MathUtils.clamp(rpmNorm, 0, 1);
    const load = 0.25 + throttle * 0.75;

    if (engineLowSrc && engineLowGain) {
      engineLowSrc.playbackRate.setTargetAtTime((0.68 + r * 0.92) * pitchBias, now, 0.04);
      const lowVol = (0.28 + (1 - r * 0.55) * 0.26) * load;
      engineLowGain.gain.setTargetAtTime(lowVol, now, 0.05);
    }

    if (engineHighSrc && engineHighGain) {
      engineHighSrc.playbackRate.setTargetAtTime((0.75 + r * 1.15 + (isBoosting ? 0.18 : 0)) * pitchBias, now, 0.04);
      const highVol = Math.max(0, (r - 0.28) * 0.45 + (isBoosting ? 0.16 : 0)) * load;
      engineHighGain.gain.setTargetAtTime(highVol, now, 0.05);
    }

    if (engineFilter) {
      const cutoff = 520 + r * 1950 + throttle * 1100 + (isBoosting ? 900 : 0);
      engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    }

    if (skidGain && skidSrc) {
      const wantSkid = isDrifting || slipRatio > 0.14 ? Math.min(0.42, 0.12 + slipRatio * 0.65) : 0;
      skidGain.gain.setTargetAtTime(wantSkid, now, 0.04);
      skidSrc.playbackRate.setTargetAtTime(0.9 + Math.min(0.4, speedMps * 0.008), now, 0.05);
    }

    if (ambGain) {
      ambGain.gain.setTargetAtTime(0.10 + Math.min(0.18, speedMps * 0.003), now, 0.15);
    }
  }

  function playImpact(intensity = 0.6) {
    playOneShot('impact', {
      volume: Math.min(0.85, 0.25 + intensity * 0.6),
      rate: 0.85 + Math.random() * 0.3
    });
  }

  function playUiHover() {
    playOneShot('ui-hover', { volume: 0.22, rate: 1.15 });
  }

  function playUiClick() {
    playOneShot('ui-click', { volume: 0.35, rate: 1.0 });
  }

  function playUiConfirm() {
    playOneShot('ui-confirm', { volume: 0.45, rate: 1.05 });
  }

  function playCheckpoint() {
    playOneShot('checkpoint', { volume: 0.45, rate: 1.1 });
  }

  function playCountdown(countInt) {
    if (countInt > 0) {
      playTone(440, 0.18, 'triangle', 0.28);
    } else {
      playTone(880, 0.38, 'sawtooth', 0.25);
    }
  }

  function playFinishFanfare(isPodium = true) {
    const notes = isPodium ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 329.63];
    notes.forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.28, 'triangle', 0.24), idx * 120);
    });
  }

  // Tasteful upbeat driving music groove (pure Web Audio, cleanly gated by musicVolume)
  const raceBass = [110, 110, 130.81, 146.83, 98, 98, 123.47, 130.81];
  const raceArp = [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 493.88];
  const menuPad = [220, 261.63, 329.63, 392.0];

  function setMusicMode(mode) {
    if (musicMode === mode) return;
    musicMode = mode;
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
    if (mode === 'none') return;

    musicStep = 0;
    const intervalMs = mode === 'race' ? 185 : 460;
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || settings.muted || settings.musicVolume < 0.02) return;
      if (musicMode === 'race') {
        const bNote = raceBass[Math.floor(musicStep / 2) % raceBass.length];
        playTone(bNote, 0.14, 'sawtooth', 0.12, musicGain);
        if (musicStep % 2 === 0) {
          const aNote = raceArp[musicStep % raceArp.length];
          playTone(aNote, 0.11, 'triangle', 0.06, musicGain);
        }
      } else if (musicMode === 'menu') {
        const pNote = menuPad[musicStep % menuPad.length];
        playTone(pNote, 0.42, 'sine', 0.07, musicGain);
      }
      musicStep++;
    }, intervalMs);
  }

  return {
    unlockAndDecode,
    setSettings,
    updateEngine,
    playImpact,
    playUiHover,
    playUiClick,
    playUiConfirm,
    playCheckpoint,
    playCountdown,
    playFinishFanfare,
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
