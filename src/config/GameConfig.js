/**
 * Centralized Gameplay, Simulation, Camera, Audio, VFX & Input Configuration (`B-02`, `G-03`).
 * Structured in frozen, unit-commented blocks mapping 1:1 to Unity `ScriptableObject` assets.
 */

export const SIMULATION_CONFIG = Object.freeze({
  fixedStepSeconds: 1 / 60,
  maxDeltaSeconds: 0.05,
  maxSubStepsPerFrame: 4
});

export const VEHICLE_TUNING_CONFIG = Object.freeze({
  launchSweetSpotMinRpmNorm: 0.54,
  launchSweetSpotMaxRpmNorm: 0.88,
  launchGoodMinRpmNorm: 0.34,
  launchBoostDurationSec: 1.15,
  slingshotDurationSec: 1.15,
  draftChargeRatePerSec: 0.84,
  draftDecayRatePerSec: 0.45,
  driftTier1DurationSec: 0.42,
  driftTier2DurationSec: 0.90,
  driftPendingGraceSec: 0.36,
  driftGripRecoverySec: 0.16,
  driftBoostTier1DurationSec: 0.62,
  driftBoostTier2DurationSec: 0.95,
  driftBoostTier1NitroGain: 5,
  driftBoostTier2NitroGain: 10,
  wrongWayDebounceSec: 0.42,
  bankGripBonusFactor: 2.1,
  racingLineBankGripMps2PerRad: 48.0
});

export const RACE_RULES_CONFIG = Object.freeze({
  countdownSeconds: 3.0,
  gridStartOffsetMeters: 7.0,
  gridRowSpacingMeters: 10.5,
  gridColStaggerMeters: 4.0,
  gridHalfLateralMeters: 3.1,
  cupPointsTable: Object.freeze([25, 18, 15, 12, 10, 8]),
  ghostSampleIntervalSec: 0.1,
  maxGhostSamples: 6000,
  collisionEventRepeatSec: 0.25,
  resetCandidateLanesMeters: Object.freeze([0, -2.4, 2.4])
});

export const AI_TUNING_CONFIG = Object.freeze({
  steerGain: 1.15,
  cornerRefSpeedMps: 40,
  cornerGripMargin: 0.85,
  overtakeCandidateLanesMeters: Object.freeze([0.0, -3.4, 3.4, -5.6, 5.6]),
  stuckSpeedThresholdMps: 2.2,
  stuckTimeoutSec: 2.6
});

export const CAMERA_CONFIG = Object.freeze({
  modes: Object.freeze(['chase-near', 'chase-far', 'hood']),
  shakeTraumaDecayPerSec: 1.6,
  baseFovChaseDeg: 60,
  baseFovHoodDeg: 68,
  chaseNearBackDistM: 5.85,
  chaseNearHeightM: 2.08,
  chaseFarBackDistM: 7.45,
  chaseFarHeightM: 2.68
});

export const AUDIO_CONFIG = Object.freeze({
  speedOfSoundMps: 343,
  maxOneShotVoices: 12,
  musicCrossfadeSec: 0.25
});

export const VFX_CONFIG = Object.freeze({
  maxSmokeParticles: 90,
  maxSparkParticles: 110
});

/**
 * Input action schema aligned with Unity Input System `.inputactions` (`Driving` & `UI` maps).
 */
export const INPUT_ACTIONS = Object.freeze({
  throttle: Object.freeze({
    map: 'Driving',
    defaultKey: 'KeyW',
    fallbackKey: 'ArrowUp',
    unityBindings: Object.freeze(['<Keyboard>/w', '<Keyboard>/upArrow', '<Gamepad>/rightTrigger', '<Gamepad>/buttonSouth'])
  }),
  brake: Object.freeze({
    map: 'Driving',
    defaultKey: 'KeyS',
    fallbackKey: 'ArrowDown',
    unityBindings: Object.freeze(['<Keyboard>/s', '<Keyboard>/downArrow', '<Gamepad>/leftTrigger', '<Gamepad>/buttonWest'])
  }),
  steerLeft: Object.freeze({
    map: 'Driving',
    defaultKey: 'KeyA',
    fallbackKey: 'ArrowLeft',
    unityBindings: Object.freeze(['<Keyboard>/a', '<Keyboard>/leftArrow', '<Gamepad>/leftStick/left', '<Gamepad>/dpad/left'])
  }),
  steerRight: Object.freeze({
    map: 'Driving',
    defaultKey: 'KeyD',
    fallbackKey: 'ArrowRight',
    unityBindings: Object.freeze(['<Keyboard>/d', '<Keyboard>/rightArrow', '<Gamepad>/leftStick/right', '<Gamepad>/dpad/right'])
  }),
  handbrake: Object.freeze({
    map: 'Driving',
    defaultKey: 'Space',
    fallbackKey: null,
    unityBindings: Object.freeze(['<Keyboard>/space', '<Gamepad>/buttonEast', '<Gamepad>/rightShoulder'])
  }),
  nitro: Object.freeze({
    map: 'Driving',
    defaultKey: 'ShiftLeft',
    fallbackKey: 'ShiftRight',
    unityBindings: Object.freeze(['<Keyboard>/leftShift', '<Gamepad>/buttonNorth', '<Gamepad>/leftShoulder'])
  }),
  camera: Object.freeze({
    map: 'Driving',
    defaultKey: 'KeyC',
    fallbackKey: null,
    unityBindings: Object.freeze(['<Keyboard>/c', '<Gamepad>/select'])
  }),
  lookBack: Object.freeze({
    map: 'Driving',
    defaultKey: 'KeyB',
    fallbackKey: 'KeyQ',
    unityBindings: Object.freeze(['<Keyboard>/b', '<Keyboard>/q', '<Gamepad>/rightStickPress', '<Gamepad>/dpad/down'])
  }),
  reset: Object.freeze({
    map: 'Driving',
    defaultKey: 'KeyR',
    fallbackKey: null,
    unityBindings: Object.freeze(['<Keyboard>/r', '<Gamepad>/dpad/up'])
  }),
  pause: Object.freeze({
    map: 'UI',
    defaultKey: 'Escape',
    fallbackKey: 'KeyP',
    unityBindings: Object.freeze(['<Keyboard>/escape', '<Keyboard>/p', '<Gamepad>/start'])
  }),
  mute: Object.freeze({
    map: 'UI',
    defaultKey: 'KeyM',
    fallbackKey: null,
    unityBindings: Object.freeze(['<Keyboard>/m'])
  })
});

/**
 * Unity PhysX Layer & Collision Interaction Matrix (`H-03`).
 * Layer indices 6..12 follow Unity's user layer slots (`0..5` are built-in).
 */
export const PHYSICS_LAYERS = Object.freeze({
  Default: 0,
  Player: 6,
  Rival: 7,
  Barrier: 8,
  CheckpointTrigger: 9,
  SpeedTrapTrigger: 10,
  Terrain: 11,
  ShadowProxy: 12,
  matrix: Object.freeze({
    Player: Object.freeze(['Player', 'Rival', 'Barrier', 'CheckpointTrigger', 'SpeedTrapTrigger', 'Terrain']),
    Rival: Object.freeze(['Player', 'Rival', 'Barrier', 'CheckpointTrigger', 'Terrain']),
    Barrier: Object.freeze(['Player', 'Rival']),
    CheckpointTrigger: Object.freeze(['Player', 'Rival']),
    SpeedTrapTrigger: Object.freeze(['Player']),
    Terrain: Object.freeze(['Player', 'Rival']),
    ShadowProxy: Object.freeze([])
  })
});
