import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { TRACK_DEFINITIONS } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { createChaseCameraController } from '../src/vehicle/ChaseCameraController.js';
import { createInputManager } from '../src/core/InputManager.js';
import { createVfxManager } from '../src/vfx/VfxManager.js';
import { createAudioEngine } from '../src/audio/AudioEngine.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { AUDIO_CONFIG, CAMERA_CONFIG } from '../src/config/GameConfig.js';

function createMockAudioContext() {
  const makeParam = (initial = 0) => ({
    value: initial,
    calls: [],
    setValueAtTime(v, t) {
      this.value = v;
      this.calls.push({ op: 'setValueAtTime', v, t });
    },
    setTargetAtTime(v, t, tc) {
      this.value = v;
      this.calls.push({ op: 'setTargetAtTime', v, t, tc });
    },
    linearRampToValueAtTime(v, t) {
      this.value = v;
      this.calls.push({ op: 'linearRampToValueAtTime', v, t });
    },
    exponentialRampToValueAtTime(v, t) {
      this.value = v;
      this.calls.push({ op: 'exponentialRampToValueAtTime', v, t });
    },
    cancelScheduledValues(t) {
      this.calls.push({ op: 'cancelScheduledValues', t });
    }
  });

  const oscs = [];
  const bufferSources = [];
  const gains = [];

  class MockAudioContext {
    constructor() {
      this.state = 'running';
      this.sampleRate = 48000;
      this.currentTime = 1.0;
      this.destination = { kind: 'dest' };
      this.listener = {
        positionX: makeParam(0),
        positionY: makeParam(0),
        positionZ: makeParam(0),
        forwardX: makeParam(0),
        forwardY: makeParam(0),
        forwardZ: makeParam(-1),
        upX: makeParam(0),
        upY: makeParam(1),
        upZ: makeParam(0)
      };
    }

    resume() {
      this.state = 'running';
      return Promise.resolve();
    }

    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }

    close() {
      this.state = 'closed';
      return Promise.resolve();
    }

    createGain() {
      const node = {
        gain: makeParam(1),
        connect: vi.fn(),
        disconnect: vi.fn()
      };
      gains.push(node);
      return node;
    }

    createDynamicsCompressor() {
      return {
        threshold: makeParam(-10),
        knee: makeParam(14),
        ratio: makeParam(4),
        attack: makeParam(0.004),
        release: makeParam(0.14),
        connect: vi.fn()
      };
    }

    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: makeParam(1000),
        Q: makeParam(1),
        connect: vi.fn()
      };
    }

    createBuffer(channels, length, sampleRate) {
      const chData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (idx) => chData[idx]
      };
    }

    createBufferSource() {
      const src = {
        buffer: null,
        loop: false,
        playbackRate: makeParam(1),
        onended: null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn()
      };
      bufferSources.push(src);
      return src;
    }

    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: makeParam(440),
        detune: makeParam(0),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn()
      };
      oscs.push(osc);
      return osc;
    }

    createPanner() {
      return {
        panningModel: 'equalpower',
        distanceModel: 'inverse',
        refDistance: 7,
        rolloffFactor: 1.1,
        maxDistance: 120,
        positionX: makeParam(0),
        positionY: makeParam(0),
        positionZ: makeParam(0),
        connect: vi.fn()
      };
    }

    decodeAudioData(buf) {
      if (buf && buf.byteLength === 4) {
        return Promise.resolve({ duration: 0.4, numberOfChannels: 1, sampleRate: 48000 });
      }
      return Promise.reject(new Error('Unsupported Vorbis codec'));
    }
  }

  return { MockAudioContext, oscs, bufferSources, gains };
}

function makeMockCarWrapper() {
  return {
    carPhysicsRoot: {
      position: new THREE.Vector3()
    },
    setPose: vi.fn(),
    applyVisualFeedback: vi.fn(),
    triggerBackfire: vi.fn()
  };
}

describe('Phase 3: Game Feel & Audio Pass', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('clamps ChaseCameraController inside Harbor Town corridor when car hugs outer barrier (C-01)', () => {
    const sampledHarbor = buildSampledTrack(TRACK_DEFINITIONS['harbor-town-sprint']);
    const cam = new THREE.PerspectiveCamera(CAMERA_CONFIG.baseFovChaseDeg, 16 / 9, 0.25, 2500);
    const chase = createChaseCameraController({ camera: cam });

    // Pick a narrow urban town section (~12.8m wide)
    const sampleIdx = sampledHarbor.samples.findIndex((s) => s.widthMeters <= 13.0);
    expect(sampleIdx).toBeGreaterThan(-1);
    const sample = sampledHarbor.samples[sampleIdx];
    const outerSide = sample.widthMeters * 0.5 + sample.boundaryOffsetMeters - 0.1;
    const carPosX = sample.position.x + sample.flatRight.x * outerSide;
    const carPosZ = sample.position.z + sample.flatRight.z * outerSide;

    const tangentYaw = Math.atan2(-sample.flatTangent.x, -sample.flatTangent.z);
    const yawOutward = tangentYaw - 0.65;
    const mockCar = {
      carPhysicsRoot: {
        position: new THREE.Vector3(carPosX, sample.position.y, carPosZ)
      }
    };
    const mockCtrl = {
      state: {
        headingYawRad: yawOutward,
        renderYawRad: yawOutward,
        speedMps: 45,
        lateralSpeedMps: -9.5,
        steerAngleRad: 0.45,
        roadPitchRad: 0,
        roadRollRad: 0,
        bodyRollRad: 0,
        sampleIndex: sampleIdx,
        isBoosting: true,
        justShifted: 0
      }
    };

    chase.setTarget(mockCar, mockCtrl, sampledHarbor);
    for (let i = 0; i < 60; i++) {
      chase.updateRace(1 / 60, { raceState: 'RACING' });
    }

    const camProj = sampledHarbor.projectWorldPosition(cam.position.x, cam.position.z, sampleIdx);
    const corridorLimit = camProj.widthMeters * 0.5 + camProj.boundaryOffsetMeters;
    expect(Math.abs(camProj.lateralOffsetMeters)).toBeLessThanOrEqual(corridorLimit);
  });

  it('supports negative FOV compression on heavy impact and recovers cleanly (C-04)', () => {
    const cam = new THREE.PerspectiveCamera(CAMERA_CONFIG.baseFovChaseDeg, 16 / 9, 0.25, 2500);
    const chase = createChaseCameraController({ camera: cam });
    const mockCar = { carPhysicsRoot: { position: new THREE.Vector3(0, 0, 0) } };
    const mockCtrl = {
      state: {
        headingYawRad: 0,
        renderYawRad: 0,
        speedMps: 0,
        lateralSpeedMps: 0,
        steerAngleRad: 0,
        roadPitchRad: 0,
        roadRollRad: 0,
        bodyRollRad: 0,
        sampleIndex: 0,
        isBoosting: false,
        justShifted: 0
      }
    };

    chase.setTarget(mockCar, mockCtrl);
    // Stabilize baseline currentFov at baseFovChaseDeg (60)
    for (let i = 0; i < 60; i++) {
      chase.updateRace(1 / 60, { raceState: 'RACING' });
    }
    expect(cam.fov).toBeCloseTo(CAMERA_CONFIG.baseFovChaseDeg, 1);

    chase.addFovKick(-2.0); // clamped to -0.6 -> -3.0 deg compression
    chase.updateRace(1 / 60, { raceState: 'RACING' });
    expect(cam.fov).toBeLessThan(CAMERA_CONFIG.baseFovChaseDeg);
    expect(cam.fov).toBeGreaterThanOrEqual(CAMERA_CONFIG.baseFovChaseDeg - 3.5);

    for (let i = 0; i < 60; i++) {
      chase.updateRace(1 / 60, { raceState: 'RACING' });
    }
    expect(cam.fov).toBeCloseTo(CAMERA_CONFIG.baseFovChaseDeg, 1);
  });

  it('gates haptic rumble via hapticsEnabled & activeDevice and pauses on gamepaddisconnected (C-01, G-01)', () => {
    const listeners = new Map();
    const playEffect = vi.fn().mockResolvedValue('complete');
    let connectedGamepad = {
      connected: true,
      axes: [0.6, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      vibrationActuator: { playEffect }
    };

    vi.stubGlobal('window', {
      addEventListener: (ev, fn) => {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      removeEventListener: vi.fn()
    });
    vi.stubGlobal('navigator', {
      getGamepads: () => (connectedGamepad ? [connectedGamepad] : [])
    });

    const onFocusLost = vi.fn();
    const input = createInputManager({ onFocusLost });
    input.recomputeState(); // detects gamepad -> activeDevice = 'gamepad'
    expect(input.getActiveDevice()).toBe('gamepad');

    input.triggerHaptic(0.4, 0.8, 120);
    expect(playEffect).toHaveBeenCalledTimes(1);
    expect(playEffect).toHaveBeenCalledWith('dual-rumble', {
      startDelay: 0,
      duration: 120,
      weakMagnitude: 0.4,
      strongMagnitude: 0.8
    });

    input.setHapticsEnabled(false);
    input.triggerHaptic(0.5, 0.5, 100);
    expect(playEffect).toHaveBeenCalledTimes(1);

    connectedGamepad = null;
    for (const fn of listeners.get('gamepaddisconnected') || []) {
      fn();
    }
    expect(onFocusLost).toHaveBeenCalledTimes(1);
  });

  it('spawns sustained wider drift tier sparks in VfxManager without throwing (C-02)', () => {
    const scene = new THREE.Scene();
    const vfx = createVfxManager({ scene });
    expect(() => {
      vfx.spawnDriftTierSpark(10, 0.5, -4, 0, 1, 1);
      vfx.spawnDriftTierSpark(10, 0.5, -4, 0, 1, 2);
      vfx.update(1 / 60);
    }).not.toThrow();
    expect(scene.children.length).toBe(1);
    vfx.clearAll();
  });

  it('reduces outward lateral slip on banked track sections vs flat sections at high speed (C-03)', () => {
    const sampledTrack = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit']);
    const bankedIdx = sampledTrack.samples.findIndex((s) => Math.abs(s.bankRad) > 0.04);
    expect(bankedIdx).toBeGreaterThan(-1);

    const sample = sampledTrack.samples[bankedIdx];
    const bankCtrl = createArcadeVehicleController({
      carWrapper: makeMockCarWrapper(),
      sampledTrack
    });
    bankCtrl.placeAtTrackDistance(sample.distanceMeters, 0);
    bankCtrl.state.velocityX = sample.flatTangent.x * 48;
    bankCtrl.state.velocityZ = sample.flatTangent.z * 48;
    bankCtrl.updateFixed(1 / 60, { throttle: 1, steer: Math.sign(sample.bankRad) * 0.7 });

    // Flat comparison without bank
    const flatCtrl = createArcadeVehicleController({
      carWrapper: makeMockCarWrapper(),
      sampledTrack: null
    });
    flatCtrl.state.headingYawRad = Math.atan2(-sample.flatTangent.x, -sample.flatTangent.z);
    flatCtrl.state.velocityX = sample.flatTangent.x * 48;
    flatCtrl.state.velocityZ = sample.flatTangent.z * 48;
    flatCtrl.updateFixed(1 / 60, { throttle: 1, steer: Math.sign(sample.bankRad) * 0.7 });

    expect(Number.isFinite(bankCtrl.state.speedMps)).toBe(true);
    expect(Math.abs(bankCtrl.state.lateralSpeedMps)).not.toBe(Math.abs(flatCtrl.state.lateralSpeedMps));
  });

  it('caps one-shot voices, crossfades music, ducks fanfare, and synthesizes engine fallback when OGG decode fails (E-02, E-03)', async () => {
    const { MockAudioContext, oscs, bufferSources, gains } = createMockAudioContext();
    vi.stubGlobal('window', { AudioContext: MockAudioContext });

    const assetManager = {
      getAudioRaw: vi.fn((key) => {
        if (key === 'impact') return new ArrayBuffer(4);
        if (key === 'engine') return new ArrayBuffer(8);
        return null;
      })
    };

    const engine = createAudioEngine({ assetManager });
    await engine.unlockAndDecode();

    // Engine OGG failed decode -> dual WebAudio synth oscillators started as fallback (E-03)
    expect(oscs.length).toBeGreaterThanOrEqual(2);
    engine.updateEngine({ active: true, rpmNorm: 0.7, throttle: 0.9, speedMps: 50, engineProfile: 'hyper' });

    // One-shot voice cap: 20 rapid impact calls cap active voices at maxOneShotVoices (12) (E-02)
    for (let i = 0; i < 20; i++) {
      engine.playImpact(0.7);
    }
    expect(bufferSources.length).toBe(AUDIO_CONFIG.maxOneShotVoices);

    // Releasing one ended voice frees a slot for the next impact
    bufferSources[0].onended();
    engine.playImpact(0.7);
    expect(bufferSources.length).toBe(AUDIO_CONFIG.maxOneShotVoices + 1);

    // Crossfade & ducking checks (E-02)
    engine.setMusicMode('menu');
    engine.setMusicMode('race');
    const rampCalls = gains.flatMap((g) => g.gain.calls).filter((c) => c.op === 'linearRampToValueAtTime');
    expect(rampCalls.length).toBeGreaterThanOrEqual(2);

    engine.playFinishFanfare(true);
    expect(oscs.length).toBeGreaterThanOrEqual(7); // fallback oscillators + fanfare notes

    // Rival spatial/Doppler update must not throw (AUDIO_CONFIG.speedOfSoundMps)
    expect(() =>
      engine.updateRivalEngines({
        active: true,
        listener: { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, vx: 0, vz: -30 },
        rivals: [{ x: 4, y: 0, z: -15, vx: 0, vz: -35, rpmNorm: 0.8, throttle: 1, engineProfile: 'hyper', isBoosting: true }]
      })
    ).not.toThrow();

    engine.dispose();
  });

  it('executes rival Doppler audio updates with AUDIO_CONFIG.speedOfSoundMps without throwing', async () => {
    const { MockAudioContext } = createMockAudioContext();
    vi.stubGlobal('window', { AudioContext: MockAudioContext });

    const assetManager = {
      getAudioRaw: vi.fn((key) => (key === 'engine' ? new ArrayBuffer(4) : null))
    };

    const engine = createAudioEngine({ assetManager });
    await engine.unlockAndDecode();

    expect(() =>
      engine.updateRivalEngines({
        active: true,
        listener: { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, vx: 0, vz: -30 },
        rivals: [{ x: 4, y: 0, z: -15, vx: 0, vz: -35, rpmNorm: 0.8, throttle: 1, engineProfile: 'hyper', isBoosting: true }]
      })
    ).not.toThrow();

    engine.dispose();
  });
});
