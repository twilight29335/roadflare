/**
 * Full Vehicle Catalog: Supercars, Street Tuners, Muscle GT, 4x4 Pickup, Performance SUV, and Off-Road Buggy.
 * All vehicles scaled to bold arcade proportions (~5.1–5.6 m) so they read heroically in the chase camera.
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
    modelKey: 'supercar-v12',
    scaleFactor: 0.0114,
    yawCorrectionRad: Math.PI,
    engineProfile: 'hyper',
    displayStats: { speed: 94, accel: 90, handling: 88, nitro: 88 },
    physics: {
      maxForwardSpeedMps: 66.0,
      maxNitroSpeedMps: 77.5,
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

  'veloce-f40': {
    id: 'veloce-f40',
    name: 'Veloce F40',
    classLabel: 'CLASSIC SUPER',
    description: 'Featherweight twin-turbo wedge icon with ferocious cornering grip and raw turbo punch.',
    modelKey: 'supercar-wedge',
    scaleFactor: 0.70,
    yawCorrectionRad: Math.PI,
    engineProfile: 'formula',
    displayStats: { speed: 92, accel: 91, handling: 95, nitro: 86 },
    physics: {
      maxForwardSpeedMps: 65.5,
      maxNitroSpeedMps: 77.0,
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
    modelKey: 'supercar-gtr',
    scaleFactor: 0.89,
    yawCorrectionRad: Math.PI,
    engineProfile: 'hyper',
    displayStats: { speed: 97, accel: 96, handling: 93, nitro: 95 },
    physics: {
      maxForwardSpeedMps: 68.5,
      maxNitroSpeedMps: 80.0,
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
  },

  'kuro-rx': {
    id: 'kuro-rx',
    name: 'Kuro RX',
    classLabel: 'STREET TUNER',
    description: 'Twin-rotor street coupe tuned for effortless drifts, fast nitro charge, and tight town corners.',
    modelKey: 'supercar-rx',
    scaleFactor: 1.24,
    yawCorrectionRad: Math.PI,
    engineProfile: 'rally',
    displayStats: { speed: 80, accel: 86, handling: 94, nitro: 92 },
    physics: {
      maxForwardSpeedMps: 59.5,
      maxNitroSpeedMps: 72.0,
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
    modelKey: 'supercar-muscle',
    scaleFactor: 0.49,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    displayStats: { speed: 86, accel: 92, handling: 78, nitro: 84 },
    physics: {
      maxForwardSpeedMps: 62.5,
      maxNitroSpeedMps: 74.0,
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

  'atlas-4x4': {
    id: 'atlas-4x4',
    name: 'Atlas 4x4',
    classLabel: 'PICKUP TRUCK',
    description: 'Heavy-duty crew-cab pickup with unstoppable momentum, high ride height, and bully weight.',
    modelKey: 'vehicle-pickup',
    scaleFactor: 2.65,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    displayStats: { speed: 74, accel: 82, handling: 76, nitro: 85 },
    physics: {
      maxForwardSpeedMps: 56.5,
      maxNitroSpeedMps: 68.5,
      forwardAccelMps2: 26.5,
      nitroAccelMps2: 39.0,
      lowSpeedMaxSteerRad: 0.47,
      highSpeedMaxSteerRad: 0.19,
      baseYawRateFactor: 2.1,
      normalLateralGripRate: 12.8,
      handbrakeLateralGripRate: 3.0,
      nitroDrainPerSecond: 23.0,
      nitroDriftBonusRegenPerSecond: 14.0
    }
  },

  'nomad-suv': {
    id: 'nomad-suv',
    name: 'Nomad V8 SUV',
    classLabel: 'SPORT SUV',
    description: 'Twin-turbocharged luxury SUV blending commanding road presence with all-terrain poise.',
    modelKey: 'vehicle-suv',
    scaleFactor: 0.85,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    displayStats: { speed: 78, accel: 84, handling: 80, nitro: 84 },
    physics: {
      maxForwardSpeedMps: 58.0,
      maxNitroSpeedMps: 70.0,
      forwardAccelMps2: 27.0,
      nitroAccelMps2: 39.5,
      lowSpeedMaxSteerRad: 0.48,
      highSpeedMaxSteerRad: 0.20,
      baseYawRateFactor: 2.2,
      normalLateralGripRate: 13.5,
      handbrakeLateralGripRate: 3.2,
      nitroDrainPerSecond: 23.0,
      nitroDriftBonusRegenPerSecond: 14.0
    }
  },

  'dune-buggy': {
    id: 'dune-buggy',
    name: 'Dune Raid',
    classLabel: 'OFF-ROAD BUGGY',
    description: 'Tubular desert rail buggy with instant steering response and wild drift angles.',
    modelKey: 'vehicle-buggy',
    scaleFactor: 1.42,
    yawCorrectionRad: Math.PI * 0.5,
    engineProfile: 'rally',
    displayStats: { speed: 76, accel: 90, handling: 96, nitro: 90 },
    physics: {
      maxForwardSpeedMps: 57.5,
      maxNitroSpeedMps: 70.0,
      forwardAccelMps2: 30.5,
      nitroAccelMps2: 43.0,
      lowSpeedMaxSteerRad: 0.56,
      highSpeedMaxSteerRad: 0.24,
      baseYawRateFactor: 2.6,
      normalLateralGripRate: 14.5,
      handbrakeLateralGripRate: 2.8,
      nitroDrainPerSecond: 22.0,
      nitroDriftBonusRegenPerSecond: 18.0
    }
  }
});

export const PLAYABLE_CAR_LIST = Object.freeze([
  CAR_CATALOG['apex-v12'],
  CAR_CATALOG['veloce-f40'],
  CAR_CATALOG['spectre-gtr'],
  CAR_CATALOG['kuro-rx'],
  CAR_CATALOG['titan-v8'],
  CAR_CATALOG['atlas-4x4'],
  CAR_CATALOG['nomad-suv'],
  CAR_CATALOG['dune-buggy']
]);
