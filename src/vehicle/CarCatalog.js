/**
 * Playable & AI Vehicle Catalog backed by CC0 Kenney Car Kit GLTF models.
 * Every Kenney Car Kit vehicle faces +Z natively, so `yawCorrectionRad: Math.PI`
 * aligns it cleanly onto our canonical -Z forward axis inside `CarVisualRoot`.
 */
export const PAINT_SWATCHES = Object.freeze([
  { id: 'crimson', name: 'Crimson Red', hex: 0xe62937, css: '#e62937' },
  { id: 'cobalt', name: 'Cobalt Blue', hex: 0x1d6ff2, css: '#1d6ff2' },
  { id: 'solar', name: 'Solar Orange', hex: 0xff6b1a, css: '#ff6b1a' },
  { id: 'emerald', name: 'Emerald GT', hex: 0x10b981, css: '#10b981' },
  { id: 'gold', name: 'Trophy Gold', hex: 0xf5b700, css: '#f5b700' },
  { id: 'pearl', name: 'Pearl White', hex: 0xf1f5f9, css: '#f1f5f9' },
  { id: 'violet', name: 'Hyper Violet', hex: 0x8b5cf6, css: '#8b5cf6' },
  { id: 'stealth', name: 'Stealth Slate', hex: 0x334155, css: '#334155' }
]);

export const PAINT_BY_ID = Object.freeze(
  Object.fromEntries(PAINT_SWATCHES.map((p) => [p.id, p]))
);

export const CAR_CATALOG = Object.freeze({
  'apex-gt': {
    id: 'apex-gt',
    name: 'Apex GT',
    classLabel: 'GT COUPE',
    description: 'Balanced grand tourer with crisp turn-in and predictable drift recovery.',
    unlockHint: 'Unlocked from start',
    modelKey: 'car-sports-sedan',
    scaleFactor: 1.68,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    // Display stat bars (0..100)
    displayStats: { speed: 78, accel: 76, handling: 82, nitro: 78 },
    // Arcade physics parameters
    physics: {
      maxForwardSpeedMps: 59.0, // ~212 km/h
      maxNitroSpeedMps: 71.0,   // ~256 km/h
      forwardAccelMps2: 24.5,
      nitroAccelMps2: 36.0,
      lowSpeedMaxSteerRad: 0.48,
      highSpeedMaxSteerRad: 0.19,
      baseYawRateFactor: 2.2,
      normalLateralGripRate: 13.5,
      handbrakeLateralGripRate: 3.1,
      nitroDrainPerSecond: 26.0,
      nitroDriftBonusRegenPerSecond: 14.0
    }
  },

  'strada-rs': {
    id: 'strada-rs',
    name: 'Strada RS',
    classLabel: 'RALLY HATCH',
    description: 'Lightweight hot-hatch built for tight hairpins, agile drifting, and fast launches.',
    unlockHint: 'Unlocked from start',
    modelKey: 'car-hatchback',
    scaleFactor: 1.62,
    yawCorrectionRad: Math.PI,
    engineProfile: 'rally',
    displayStats: { speed: 70, accel: 86, handling: 92, nitro: 82 },
    physics: {
      maxForwardSpeedMps: 55.0, // ~198 km/h
      maxNitroSpeedMps: 67.5,   // ~243 km/h
      forwardAccelMps2: 27.5,
      nitroAccelMps2: 39.0,
      lowSpeedMaxSteerRad: 0.54,
      highSpeedMaxSteerRad: 0.22,
      baseYawRateFactor: 2.45,
      normalLateralGripRate: 15.0,
      handbrakeLateralGripRate: 3.5,
      nitroDrainPerSecond: 24.0,
      nitroDriftBonusRegenPerSecond: 18.0
    }
  },

  'veloce-f1': {
    id: 'veloce-f1',
    name: 'Veloce F1',
    classLabel: 'TRACK SPECIAL',
    description: 'Open-wheel circuit weapon with huge aero grip and blistering corner speed.',
    unlockHint: 'Finish Top 3 on Greenvale Circuit',
    modelKey: 'car-race',
    scaleFactor: 1.72,
    yawCorrectionRad: Math.PI,
    engineProfile: 'formula',
    displayStats: { speed: 90, accel: 88, handling: 96, nitro: 80 },
    physics: {
      maxForwardSpeedMps: 64.5, // ~232 km/h
      maxNitroSpeedMps: 75.5,   // ~272 km/h
      forwardAccelMps2: 29.0,
      nitroAccelMps2: 41.0,
      lowSpeedMaxSteerRad: 0.50,
      highSpeedMaxSteerRad: 0.22,
      baseYawRateFactor: 2.5,
      normalLateralGripRate: 16.5,
      handbrakeLateralGripRate: 4.0,
      nitroDrainPerSecond: 27.0,
      nitroDriftBonusRegenPerSecond: 13.0
    }
  },

  'hyperion-x': {
    id: 'hyperion-x',
    name: 'Hyperion X',
    classLabel: 'HYPERCAR',
    description: 'Prototype hypercar with ferocious top-end velocity and twin-stage nitro thrust.',
    unlockHint: 'Finish Top 3 on Harbor Town Sprint',
    modelKey: 'car-future',
    scaleFactor: 1.70,
    yawCorrectionRad: Math.PI,
    engineProfile: 'hyper',
    displayStats: { speed: 98, accel: 94, handling: 88, nitro: 96 },
    physics: {
      maxForwardSpeedMps: 68.5, // ~247 km/h
      maxNitroSpeedMps: 79.0,   // ~284 km/h
      forwardAccelMps2: 31.0,
      nitroAccelMps2: 45.0,
      lowSpeedMaxSteerRad: 0.49,
      highSpeedMaxSteerRad: 0.20,
      baseYawRateFactor: 2.35,
      normalLateralGripRate: 14.8,
      handbrakeLateralGripRate: 3.3,
      nitroDrainPerSecond: 21.0,
      nitroDriftBonusRegenPerSecond: 16.0
    }
  }
});

export const PLAYABLE_CAR_LIST = Object.freeze([
  CAR_CATALOG['apex-gt'],
  CAR_CATALOG['strada-rs'],
  CAR_CATALOG['veloce-f1'],
  CAR_CATALOG['hyperion-x']
]);
