/**
 * Vehicle catalog: six original cars built from the Kenney Car Kit (CC0), scaled to ~4.5–4.9 m long.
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
  { id: 'magenta', name: 'Kestrel Rose', hex: 0xd61f69, css: '#ec4899' },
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
    id: 'kestrel-copper',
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
    unlockReq: { cupWin: 1, hint: 'Win the 3-Event Kestrel Cup' }
  }
]);

export const PAINT_BY_ID = Object.freeze(
  Object.fromEntries(PAINT_SWATCHES.map((p) => [p.id, p]))
);

// Kenney Car Kit (CC0) models share one 512x512 colormap laid out as a 16x4 grid of
// palette cells (32x128 px each). `paintCells` lists the [column, row] cells used for the
// body paint of each model; `tailCells` are the red taillight cells that glow when braking.
const KENNEY_WHEEL_NODES = Object.freeze(['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right']);
const KENNEY_TAIL_CELLS = Object.freeze([[4, 3], [5, 3]]);

export const CAR_CATALOG = Object.freeze({
  'vantor-x': {
    id: 'vantor-x',
    name: 'Vantor X',
    classLabel: 'PROTOTYPE',
    powertrain: '4.0L V10 HYBRID',
    drivetrain: 'RWD',
    horsepower: 780,
    weightKg: 1380,
    description: 'Low-slung track prototype with the highest top speed in the paddock.',
    modelKey: 'kenney-race-future',
    scaleFactor: 1.7,
    yawCorrectionRad: Math.PI,
    wheelNodeNames: KENNEY_WHEEL_NODES,
    paintCells: [[14, 1], [15, 1]],
    tailCells: KENNEY_TAIL_CELLS,
    engineProfile: 'hyper',
    displayStats: { speed: 98, accel: 91, handling: 89, nitro: 89 },
    physics: {
      maxForwardSpeedMps: 68.5,
      maxNitroSpeedMps: 80.5,
      forwardAccelMps2: 29.0,
      nitroAccelMps2: 41.5,
      lowSpeedMaxSteerRad: 0.49,
      highSpeedMaxSteerRad: 0.20,
      baseYawRateFactor: 2.32,
      normalLateralGripRate: 15.0,
      handbrakeLateralGripRate: 3.3,
      nitroDrainPerSecond: 24.0,
      nitroDriftBonusRegenPerSecond: 15.0
    }
  },

  'pinwheel-f': {
    id: 'pinwheel-f',
    name: 'Pinwheel F',
    classLabel: 'OPEN-WHEEL',
    powertrain: '3.0L V8',
    drivetrain: 'RWD',
    horsepower: 650,
    weightKg: 980,
    description: 'Featherweight open-wheeler with the sharpest turn-in and the most grip of any car.',
    modelKey: 'kenney-race',
    scaleFactor: 1.75,
    yawCorrectionRad: Math.PI,
    wheelNodeNames: KENNEY_WHEEL_NODES,
    paintCells: [[12, 1], [13, 1]],
    tailCells: KENNEY_TAIL_CELLS,
    engineProfile: 'formula',
    displayStats: { speed: 93, accel: 92, handling: 97, nitro: 87 },
    physics: {
      maxForwardSpeedMps: 65.5,
      maxNitroSpeedMps: 77.5,
      forwardAccelMps2: 29.8,
      nitroAccelMps2: 43.0,
      lowSpeedMaxSteerRad: 0.52,
      highSpeedMaxSteerRad: 0.22,
      baseYawRateFactor: 2.52,
      normalLateralGripRate: 16.5,
      handbrakeLateralGripRate: 3.6,
      nitroDrainPerSecond: 24.0,
      nitroDriftBonusRegenPerSecond: 15.0
    }
  },

  'grenadine-rs': {
    id: 'grenadine-rs',
    name: 'Grenadine RS',
    classLabel: 'AWD SPORT',
    powertrain: '2.5L TURBO I5',
    drivetrain: 'AWD',
    horsepower: 560,
    weightKg: 1490,
    description: 'All-wheel-drive sport sedan with explosive launches and a planted, forgiving balance.',
    modelKey: 'kenney-sedan-sports',
    scaleFactor: 1.75,
    yawCorrectionRad: Math.PI,
    wheelNodeNames: KENNEY_WHEEL_NODES,
    paintCells: [[12, 1], [13, 1]],
    tailCells: KENNEY_TAIL_CELLS,
    engineProfile: 'hyper',
    displayStats: { speed: 90, accel: 98, handling: 93, nitro: 94 },
    physics: {
      maxForwardSpeedMps: 66.0,
      maxNitroSpeedMps: 78.0,
      forwardAccelMps2: 32.5,
      nitroAccelMps2: 45.5,
      lowSpeedMaxSteerRad: 0.50,
      highSpeedMaxSteerRad: 0.21,
      baseYawRateFactor: 2.42,
      normalLateralGripRate: 15.8,
      handbrakeLateralGripRate: 3.4,
      nitroDrainPerSecond: 21.5,
      nitroDriftBonusRegenPerSecond: 16.0
    }
  },

  'kiwi-turbo': {
    id: 'kiwi-turbo',
    name: 'Kiwi Turbo',
    classLabel: 'HOT HATCH',
    powertrain: '1.6L TURBO I4',
    drivetrain: 'FWD',
    horsepower: 420,
    weightKg: 1180,
    description: 'Nimble hot hatch that drifts easily, charges nitro fast, and loves tight town corners.',
    modelKey: 'kenney-hatchback-sports',
    scaleFactor: 1.6,
    yawCorrectionRad: Math.PI,
    wheelNodeNames: KENNEY_WHEEL_NODES,
    paintCells: [[6, 1], [7, 1]],
    tailCells: KENNEY_TAIL_CELLS,
    engineProfile: 'rally',
    displayStats: { speed: 81, accel: 87, handling: 95, nitro: 95 },
    physics: {
      maxForwardSpeedMps: 60.0,
      maxNitroSpeedMps: 73.0,
      forwardAccelMps2: 27.4,
      nitroAccelMps2: 40.5,
      lowSpeedMaxSteerRad: 0.53,
      highSpeedMaxSteerRad: 0.22,
      baseYawRateFactor: 2.48,
      normalLateralGripRate: 14.2,
      handbrakeLateralGripRate: 2.9,
      nitroDrainPerSecond: 21.0,
      nitroDriftBonusRegenPerSecond: 21.0
    }
  },

  'bramble-4x4': {
    id: 'bramble-4x4',
    name: 'Bramble 4x4',
    classLabel: 'PICKUP',
    powertrain: '5.0L V8 4WD',
    drivetrain: '4WD',
    horsepower: 520,
    weightKg: 2120,
    description: 'Heavy pickup with unstoppable momentum that shrugs off grass, sand and contact.',
    modelKey: 'kenney-truck',
    scaleFactor: 1.65,
    yawCorrectionRad: Math.PI,
    wheelNodeNames: KENNEY_WHEEL_NODES,
    paintCells: [[6, 1], [7, 1]],
    tailCells: KENNEY_TAIL_CELLS,
    engineProfile: 'gt',
    displayStats: { speed: 78, accel: 84, handling: 76, nitro: 85 },
    physics: {
      maxForwardSpeedMps: 58.5,
      maxNitroSpeedMps: 71.0,
      forwardAccelMps2: 28.0,
      nitroAccelMps2: 40.5,
      lowSpeedMaxSteerRad: 0.47,
      highSpeedMaxSteerRad: 0.19,
      baseYawRateFactor: 2.1,
      normalLateralGripRate: 12.8,
      handbrakeLateralGripRate: 3.0,
      nitroDrainPerSecond: 23.0,
      nitroDriftBonusRegenPerSecond: 14.0,
      offroadRetention: 0.94
    }
  },

  'moraine-sport': {
    id: 'moraine-sport',
    name: 'Moraine Sport',
    classLabel: 'SPORT SUV',
    powertrain: '3.6L TURBO V6',
    drivetrain: 'AWD',
    horsepower: 540,
    weightKg: 1980,
    description: 'Tall all-wheel-drive SUV that stays composed off the racing line.',
    modelKey: 'kenney-suv',
    scaleFactor: 1.85,
    yawCorrectionRad: Math.PI,
    wheelNodeNames: KENNEY_WHEEL_NODES,
    paintCells: [[6, 1], [7, 1]],
    tailCells: KENNEY_TAIL_CELLS,
    engineProfile: 'gt',
    displayStats: { speed: 80, accel: 84, handling: 80, nitro: 84 },
    physics: {
      maxForwardSpeedMps: 59.5,
      maxNitroSpeedMps: 72.0,
      forwardAccelMps2: 27.8,
      nitroAccelMps2: 40.0,
      lowSpeedMaxSteerRad: 0.48,
      highSpeedMaxSteerRad: 0.20,
      baseYawRateFactor: 2.2,
      normalLateralGripRate: 13.5,
      handbrakeLateralGripRate: 3.2,
      nitroDrainPerSecond: 23.0,
      nitroDriftBonusRegenPerSecond: 14.0,
      offroadRetention: 0.91
    }
  }
});

export const DEFAULT_CAR_ID = 'vantor-x';

export const PLAYABLE_CAR_LIST = Object.freeze(Object.values(CAR_CATALOG));
