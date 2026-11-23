/**
 * Playable Supercar & Sports Car Catalog backed by Poly Pizza CC0 / CC-BY GLBs.
 * Every model is normalized to ~4.45–4.75 m length, -Z forward, minY = 0 inside CarVisualRoot.
 */
export const PAINT_SWATCHES = Object.freeze([
  { id: 'crimson', name: 'Corsa Red', hex: 0xe62937, css: '#e62937' },
  { id: 'cobalt', name: 'Cobalt Blue', hex: 0x1d6ff2, css: '#1d6ff2' },
  { id: 'solar', name: 'Solar Orange', hex: 0xff6b1a, css: '#ff6b1a' },
  { id: 'emerald', name: 'British Emerald', hex: 0x10b981, css: '#10b981' },
  { id: 'gold', name: 'Giallo Gold', hex: 0xf5b700, css: '#f5b700' },
  { id: 'pearl', name: 'Pearl White', hex: 0xf1f5f9, css: '#f1f5f9' },
  { id: 'violet', name: 'Hyper Violet', hex: 0x8b5cf6, css: '#8b5cf6' },
  { id: 'stealth', name: 'Stealth Carbon', hex: 0x263040, css: '#263040' }
]);

export const PAINT_BY_ID = Object.freeze(
  Object.fromEntries(PAINT_SWATCHES.map((p) => [p.id, p]))
);

export const CAR_CATALOG = Object.freeze({
  'apex-v12': {
    id: 'apex-v12',
    name: 'Apex V12',
    classLabel: 'SUPERCAR',
    description: 'Mid-engine V12 flagship with razor-sharp aerodynamics and blistering straight-line pace.',
    unlockHint: 'Unlocked from start',
    modelKey: 'supercar-v12',
    scaleFactor: 0.0095,
    yawCorrectionRad: Math.PI,
    engineProfile: 'hyper',
    displayStats: { speed: 94, accel: 90, handling: 88, nitro: 88 },
    physics: {
      maxForwardSpeedMps: 66.0, // ~238 km/h
      maxNitroSpeedMps: 77.5,   // ~279 km/h
      forwardAccelMps2: 28.5,
      nitroAccelMps2: 41.0,
      lowSpeedMaxSteerRad: 0.49,
      highSpeedMaxSteerRad: 0.20,
      baseYawRateFactor: 2.3,
      normalLateralGripRate: 14.8,
      handbrakeLateralGripRate: 3.3,
      nitroDrainPerSecond: 24.0,
      nitroDriftBonusRegenPerSecond: 15.0
    }
  },

  'kuro-rx': {
    id: 'kuro-rx',
    name: 'Kuro RX',
    classLabel: 'STREET TUNER',
    description: 'Twin-rotor street coupe tuned for effortless drifts, fast nitro charge, and tight town corners.',
    unlockHint: 'Unlocked from start',
    modelKey: 'supercar-rx',
    scaleFactor: 1.03,
    yawCorrectionRad: Math.PI,
    engineProfile: 'rally',
    displayStats: { speed: 80, accel: 86, handling: 94, nitro: 92 },
    physics: {
      maxForwardSpeedMps: 59.5, // ~214 km/h
      maxNitroSpeedMps: 72.0,   // ~259 km/h
      forwardAccelMps2: 27.0,
      nitroAccelMps2: 40.0,
      lowSpeedMaxSteerRad: 0.53,
      highSpeedMaxSteerRad: 0.22,
      baseYawRateFactor: 2.45,
      normalLateralGripRate: 14.0,
      handbrakeLateralGripRate: 2.9,
      nitroDrainPerSecond: 22.0,
      nitroDriftBonusRegenPerSecond: 19.0
    }
  },

  'titan-v8': {
    id: 'titan-v8',
    name: 'Titan V8',
    classLabel: 'MUSCLE GT',
    description: 'Supercharged V8 brute with massive launch torque and rock-solid high-speed stability.',
    unlockHint: 'Unlocked from start',
    modelKey: 'supercar-muscle',
    scaleFactor: 0.415,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    displayStats: { speed: 86, accel: 92, handling: 78, nitro: 84 },
    physics: {
      maxForwardSpeedMps: 62.5, // ~225 km/h
      maxNitroSpeedMps: 74.0,   // ~266 km/h
      forwardAccelMps2: 30.0,
      nitroAccelMps2: 42.0,
      lowSpeedMaxSteerRad: 0.46,
      highSpeedMaxSteerRad: 0.18,
      baseYawRateFactor: 2.15,
      normalLateralGripRate: 13.0,
      handbrakeLateralGripRate: 3.0,
      nitroDrainPerSecond: 25.0,
      nitroDriftBonusRegenPerSecond: 14.0
    }
  },

  'veloce-f40': {
    id: 'veloce-f40',
    name: 'Veloce F40',
    classLabel: 'CLASSIC SUPER',
    description: 'Featherweight twin-turbo wedge icon with ferocious cornering grip and raw turbo punch.',
    unlockHint: 'Finish Top 3 on Greenvale Circuit',
    modelKey: 'supercar-wedge',
    scaleFactor: 0.59,
    yawCorrectionRad: Math.PI,
    engineProfile: 'formula',
    displayStats: { speed: 92, accel: 91, handling: 95, nitro: 86 },
    physics: {
      maxForwardSpeedMps: 65.5, // ~236 km/h
      maxNitroSpeedMps: 77.0,   // ~277 km/h
      forwardAccelMps2: 29.5,
      nitroAccelMps2: 42.5,
      lowSpeedMaxSteerRad: 0.51,
      highSpeedMaxSteerRad: 0.22,
      baseYawRateFactor: 2.48,
      normalLateralGripRate: 16.0,
      handbrakeLateralGripRate: 3.6,
      nitroDrainPerSecond: 24.0,
      nitroDriftBonusRegenPerSecond: 15.0
    }
  },

  'spectre-gtr': {
    id: 'spectre-gtr',
    name: 'Spectre GT-R',
    classLabel: 'AWD HYPER',
    description: 'All-wheel-drive track weapon engineered to dominate mountain hairpins and summit straights.',
    unlockHint: 'Finish Top 3 on Harbor Town Sprint',
    modelKey: 'supercar-gtr',
    scaleFactor: 0.745,
    yawCorrectionRad: Math.PI,
    engineProfile: 'hyper',
    displayStats: { speed: 97, accel: 96, handling: 93, nitro: 95 },
    physics: {
      maxForwardSpeedMps: 68.5, // ~247 km/h
      maxNitroSpeedMps: 80.0,   // ~288 km/h
      forwardAccelMps2: 31.5,
      nitroAccelMps2: 45.0,
      lowSpeedMaxSteerRad: 0.50,
      highSpeedMaxSteerRad: 0.21,
      baseYawRateFactor: 2.4,
      normalLateralGripRate: 15.8,
      handbrakeLateralGripRate: 3.4,
      nitroDrainPerSecond: 21.0,
      nitroDriftBonusRegenPerSecond: 16.0
    }
  }
});

export const PLAYABLE_CAR_LIST = Object.freeze([
  CAR_CATALOG['apex-v12'],
  CAR_CATALOG['kuro-rx'],
  CAR_CATALOG['titan-v8'],
  CAR_CATALOG['veloce-f40'],
  CAR_CATALOG['spectre-gtr']
]);
