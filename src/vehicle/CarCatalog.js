/**
 * Full Vehicle Catalog: Supercars, Street Tuners, Muscle GT, 4x4 Pickup, Performance SUV, and Off-Road Buggy.
 * Normalized to athletic motorsport proportions (~4.45–4.80 m length, ~1.85–2.15 m width).
 */
export const PAINT_SWATCHES = Object.freeze([
  { id: 'crimson', name: 'Signal Red', hex: 0xd91424, css: '#e62937' },
  { id: 'cobalt', name: 'Cobalt Blue', hex: 0x155ee0, css: '#1d6ff2' },
  { id: 'solar', name: 'Solar Orange', hex: 0xf2560d, css: '#ff6b1a' },
  { id: 'emerald', name: 'Pine Emerald', hex: 0x0b9668, css: '#10b981' },
  { id: 'gold', name: 'Sunflower Gold', hex: 0xeba800, css: '#f5b700' },
  { id: 'miami', name: 'Riviera Cyan', hex: 0x00a8cc, css: '#06b6d4' },
  { id: 'pearl', name: 'Pearl White', hex: 0xeef2f7, css: '#f1f5f9' },
  { id: 'violet', name: 'Hyper Violet', hex: 0x7642eb, css: '#8b5cf6' },
  { id: 'magenta', name: 'Flare Rose', hex: 0xd61f69, css: '#ec4899' },
  { id: 'verde', name: 'Meadow Lime', hex: 0x65c914, css: '#84cc16' },
  { id: 'titanium', name: 'Liquid Silver', hex: 0x9aa6b8, css: '#cbd5e1' },
  { id: 'stealth', name: 'Stealth Carbon', hex: 0x1e2634, css: '#263040' },
  {
    id: 'champ-gold',
    name: 'Championship Gold',
    hex: 0xe6af2e,
    css: 'linear-gradient(135deg, #fde047, #b45309)',
    prestige: true,
    unlockReq: { minLevel: 2, hint: 'Reach Driver LV.2 (Club Racer)' }
  },
  {
    id: 'flare-copper',
    name: 'Fairground Copper',
    hex: 0xc2491d,
    css: 'linear-gradient(135deg, #fb923c, #7c2d12)',
    prestige: true,
    unlockReq: { minLevel: 3, hint: 'Reach Driver LV.3 (Street Apex)' }
  },
  {
    id: 'emerald-prism',
    name: 'Emerald Prism',
    hex: 0x059669,
    css: 'linear-gradient(135deg, #34d399, #065f46)',
    prestige: true,
    unlockReq: { minGolds: 2, hint: 'Earn 2 Event Gold Medals' }
  },
  {
    id: 'apex-obsidian',
    name: 'Cup Obsidian',
    hex: 0x111827,
    css: 'linear-gradient(135deg, #475569, #090d16)',
    prestige: true,
    unlockReq: { cupWin: 1, hint: 'Win the 3-Event Roadflare Cup' }
  }
]);

export const PAINT_BY_ID = Object.freeze(
  Object.fromEntries(PAINT_SWATCHES.map((p) => [p.id, p]))
);

export const CAR_CATALOG = Object.freeze({
  'apex-v12': {
    id: 'apex-v12',
    name: 'Apex V12',
    classLabel: 'SUPERCAR',
    powertrain: '6.5L V12',
    drivetrain: 'RWD',
    horsepower: 770,
    weightKg: 1420,
    description: 'Mid-engine V12 flagship with razor-sharp aerodynamics and blistering straight-line pace.',
    modelKey: 'supercar-v12',
    scaleFactor: 0.0094,
    yawCorrectionRad: Math.PI,
    engineProfile: 'hyper',
    displayStats: { speed: 98, accel: 91, handling: 89, nitro: 89 },
    physics: {
      maxForwardSpeedMps: 68.5,
      maxNitroSpeedMps: 80.5,
      forwardAccelMps2: 29.0,
      nitroAccelMps2: 41.5,
      serviceBrakeDecelMps2: 41.5,
      lowSpeedMaxSteerRad: 0.49,
      highSpeedMaxSteerRad: 0.20,
      steerResponseRate: 14.2,
      baseYawRateFactor: 2.32,
      normalLateralGripRate: 15.0,
      handbrakeLateralGripRate: 3.3,
      nitroDrainPerSecond: 24.0,
      nitroDriftBonusRegenPerSecond: 15.0
    }
  },

  'veloce-strada': {
    id: 'veloce-strada',
    name: 'Veloce Strada',
    classLabel: 'CLASSIC SUPER',
    powertrain: '2.9L TT V8',
    drivetrain: 'RWD',
    horsepower: 685,
    weightKg: 1190,
    description: 'Featherweight twin-turbo wedge icon with ferocious cornering grip and raw turbo punch.',
    modelKey: 'supercar-wedge',
    scaleFactor: 0.58,
    yawCorrectionRad: Math.PI,
    engineProfile: 'formula',
    displayStats: { speed: 93, accel: 92, handling: 97, nitro: 87 },
    physics: {
      maxForwardSpeedMps: 65.5,
      maxNitroSpeedMps: 77.5,
      forwardAccelMps2: 29.8,
      nitroAccelMps2: 43.0,
      serviceBrakeDecelMps2: 44.0,
      lowSpeedMaxSteerRad: 0.52,
      highSpeedMaxSteerRad: 0.22,
      steerResponseRate: 15.2,
      baseYawRateFactor: 2.52,
      normalLateralGripRate: 16.5,
      handbrakeLateralGripRate: 3.6,
      nitroDrainPerSecond: 24.0,
      nitroDriftBonusRegenPerSecond: 15.0
    }
  },

  'spectre-vanta': {
    id: 'spectre-vanta',
    name: 'Spectre Vanta',
    classLabel: 'AWD HYPER',
    powertrain: '3.8L TT V6',
    drivetrain: 'AWD',
    horsepower: 820,
    weightKg: 1540,
    description: 'All-wheel-drive track weapon engineered to dominate mountain hairpins and summit straights.',
    modelKey: 'supercar-gtr',
    scaleFactor: 0.75,
    yawCorrectionRad: Math.PI,
    engineProfile: 'hyper',
    displayStats: { speed: 95, accel: 98, handling: 93, nitro: 94 },
    physics: {
      maxForwardSpeedMps: 67.2,
      maxNitroSpeedMps: 79.0,
      forwardAccelMps2: 32.5,
      nitroAccelMps2: 45.5,
      serviceBrakeDecelMps2: 42.5,
      lowSpeedMaxSteerRad: 0.50,
      highSpeedMaxSteerRad: 0.21,
      steerResponseRate: 14.6,
      baseYawRateFactor: 2.42,
      normalLateralGripRate: 15.8,
      handbrakeLateralGripRate: 3.4,
      nitroDrainPerSecond: 21.5,
      nitroDriftBonusRegenPerSecond: 16.0
    }
  },

  'kuro-rx': {
    id: 'kuro-rx',
    name: 'Kuro RX',
    classLabel: 'STREET TUNER',
    powertrain: '1.3L TT ROTARY',
    drivetrain: 'RWD',
    horsepower: 540,
    weightKg: 1240,
    description: 'Twin-rotor street coupe tuned for effortless drifts, fast nitro charge, and tight town corners.',
    modelKey: 'supercar-rx',
    scaleFactor: 1.04,
    yawCorrectionRad: Math.PI,
    engineProfile: 'rally',
    displayStats: { speed: 81, accel: 87, handling: 95, nitro: 95 },
    physics: {
      maxForwardSpeedMps: 60.0,
      maxNitroSpeedMps: 73.0,
      forwardAccelMps2: 27.4,
      nitroAccelMps2: 40.5,
      serviceBrakeDecelMps2: 43.0,
      lowSpeedMaxSteerRad: 0.53,
      highSpeedMaxSteerRad: 0.22,
      steerResponseRate: 15.8,
      baseYawRateFactor: 2.48,
      normalLateralGripRate: 14.2,
      handbrakeLateralGripRate: 2.9,
      nitroDrainPerSecond: 21.0,
      nitroDriftBonusRegenPerSecond: 21.0
    }
  },

  'titan-v8': {
    id: 'titan-v8',
    name: 'Titan V8',
    classLabel: 'MUSCLE GT',
    powertrain: '6.2L SC V8',
    drivetrain: 'RWD',
    horsepower: 715,
    weightKg: 1760,
    description: 'Supercharged V8 brute with massive launch torque and rock-solid high-speed stability.',
    modelKey: 'supercar-muscle',
    scaleFactor: 0.41,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    displayStats: { speed: 86, accel: 92, handling: 78, nitro: 84 },
    physics: {
      maxForwardSpeedMps: 62.5,
      maxNitroSpeedMps: 74.0,
      forwardAccelMps2: 30.0,
      nitroAccelMps2: 42.0,
      serviceBrakeDecelMps2: 36.5,
      lowSpeedMaxSteerRad: 0.46,
      highSpeedMaxSteerRad: 0.18,
      steerResponseRate: 12.2,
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
    powertrain: '5.0L V8 4WD',
    drivetrain: '4WD',
    horsepower: 560,
    weightKg: 2120,
    description: 'Heavy-duty crew-cab pickup with unstoppable momentum, high ride height, and bully weight.',
    modelKey: 'vehicle-pickup',
    scaleFactor: 2.28,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    displayStats: { speed: 78, accel: 84, handling: 76, nitro: 85 },
    physics: {
      maxForwardSpeedMps: 58.5,
      maxNitroSpeedMps: 71.0,
      forwardAccelMps2: 28.0,
      nitroAccelMps2: 40.5,
      serviceBrakeDecelMps2: 34.0,
      lowSpeedMaxSteerRad: 0.47,
      highSpeedMaxSteerRad: 0.19,
      steerResponseRate: 11.2,
      baseYawRateFactor: 2.1,
      normalLateralGripRate: 12.8,
      handbrakeLateralGripRate: 3.0,
      nitroDrainPerSecond: 23.0,
      nitroDriftBonusRegenPerSecond: 14.0,
      offroadRetention: 0.94
    }
  },

  'nomad-suv': {
    id: 'nomad-suv',
    name: 'Nomad V8 SUV',
    classLabel: 'SPORT SUV',
    powertrain: '4.4L TT V8',
    drivetrain: 'AWD',
    horsepower: 635,
    weightKg: 2040,
    description: 'Twin-turbocharged luxury SUV blending commanding road presence with all-terrain poise.',
    modelKey: 'vehicle-suv',
    scaleFactor: 0.72,
    yawCorrectionRad: Math.PI,
    engineProfile: 'gt',
    displayStats: { speed: 80, accel: 84, handling: 80, nitro: 84 },
    physics: {
      maxForwardSpeedMps: 59.5,
      maxNitroSpeedMps: 72.0,
      forwardAccelMps2: 27.8,
      nitroAccelMps2: 40.0,
      serviceBrakeDecelMps2: 35.5,
      lowSpeedMaxSteerRad: 0.48,
      highSpeedMaxSteerRad: 0.20,
      steerResponseRate: 12.0,
      baseYawRateFactor: 2.2,
      normalLateralGripRate: 13.5,
      handbrakeLateralGripRate: 3.2,
      nitroDrainPerSecond: 23.0,
      nitroDriftBonusRegenPerSecond: 14.0,
      offroadRetention: 0.91
    }
  },

  'dune-buggy': {
    id: 'dune-buggy',
    name: 'Dune Raid',
    classLabel: 'OFF-ROAD BUGGY',
    powertrain: '2.4L TURBO',
    drivetrain: 'RWD',
    horsepower: 490,
    weightKg: 890,
    description: 'Tubular desert rail buggy with instant steering response and wild drift angles.',
    modelKey: 'vehicle-buggy',
    scaleFactor: 1.16,
    yawCorrectionRad: -Math.PI * 0.5,
    wheelNodeNames: ['group228842624', 'group1863958756', 'group552694142', 'group35187853'],
    engineProfile: 'rally',
    displayStats: { speed: 76, accel: 89, handling: 94, nitro: 90 },
    physics: {
      maxForwardSpeedMps: 57.5,
      maxNitroSpeedMps: 70.0,
      forwardAccelMps2: 29.2,
      nitroAccelMps2: 42.0,
      serviceBrakeDecelMps2: 43.5,
      lowSpeedMaxSteerRad: 0.54,
      highSpeedMaxSteerRad: 0.23,
      steerResponseRate: 16.5,
      baseYawRateFactor: 2.5,
      normalLateralGripRate: 13.8,
      handbrakeLateralGripRate: 2.8,
      nitroDrainPerSecond: 22.0,
      nitroDriftBonusRegenPerSecond: 18.0,
      offroadRetention: 0.96
    }
  }
});

export const PLAYABLE_CAR_LIST = Object.freeze([
  CAR_CATALOG['apex-v12'],
  CAR_CATALOG['veloce-strada'],
  CAR_CATALOG['spectre-vanta'],
  CAR_CATALOG['kuro-rx'],
  CAR_CATALOG['titan-v8'],
  CAR_CATALOG['atlas-4x4'],
  CAR_CATALOG['nomad-suv'],
  CAR_CATALOG['dune-buggy']
]);
