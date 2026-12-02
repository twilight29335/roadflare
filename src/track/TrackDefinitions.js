/**
 * Three Distinct Full-Scale Spline Tracks for Roadflare:
 * 1. Greenvale Circuit (3 Laps, ~1.9 km/lap, sunlit rolling countryside circuit)
 * 2. Harbor Town Sprint (Point-to-Point, ~2.6 km, coastal approach into bustling small town)
 * 3. Redrock Canyon GP (2 Laps, ~2.5 km/lap, golden-hour desert canyon technical Grand Prix circuit)
 */
function buildReversedControlPoints(controlPoints) {
  if (!Array.isArray(controlPoints) || controlPoints.length === 0) return [];
  const first = controlPoints[0];
  const rest = controlPoints.slice(1).reverse();
  return [first, ...rest].map((cp) => ({
    ...cp,
    pos: [...cp.pos],
    bank: cp.bank ? -cp.bank : 0
  }));
}

const GREENVALE_CONTROL_POINTS = [
  { pos: [0, 2, 120], width: 15.5, bank: 0.0, zone: 'countryside' },      // Start/Finish Straight
  { pos: [0, 3, -50], width: 15.0, bank: 0.0, zone: 'countryside' },      // End of main straight
  { pos: [34, 8, -205], width: 14.5, bank: -0.06, zone: 'countryside' },  // Turn 1 Sweeping Right entry
  { pos: [155, 18, -295], width: 14.0, bank: -0.07, zone: 'countryside' },// Turn 1 Apex uphill
  { pos: [305, 24, -270], width: 14.0, bank: -0.03, zone: 'countryside' },// Ridge crest straight (+24m!)
  { pos: [425, 16, -165], width: 13.8, bank: -0.06, zone: 'countryside' },// Turn 2 Fast Downhill Right
  { pos: [455, 5, -20], width: 13.8, bank: 0.05, zone: 'countryside' },   // Flowing S valley entry
  { pos: [355, -2, 105], width: 13.8, bank: 0.06, zone: 'countryside' },  // Valley chicane (-2m dip!)
  { pos: [418, 7, 255], width: 13.8, bank: -0.07, zone: 'countryside' },  // Southern hairpin climb
  { pos: [305, 14, 375], width: 14.2, bank: -0.08, zone: 'countryside' }, // Hairpin apex
  { pos: [150, 9, 350], width: 14.5, bank: -0.04, zone: 'countryside' },  // Back straight exit
  { pos: [32, 4, 265], width: 15.0, bank: -0.04, zone: 'countryside' }    // Final bend onto front straight
];

export const TRACK_DEFINITIONS = Object.freeze({
  'greenvale-circuit': {
    id: 'greenvale-circuit',
    order: 1,
    name: 'Greenvale Circuit',
    subtitle: 'Sunlit rolling hills, sweeping bends, and grandstands',
    theme: 'countryside',
    isLoop: true,
    laps: 3,
    defaultWidthMeters: 14.0,
    shoulderWidthMeters: 2.4,
    boundaryOffsetMeters: 2.2,
    sectorCount: 6,
    speedTrap: { u: 0.86, targetKmh: 230, label: 'VALLEY STRAIGHT' },
    targetTimesSec: { gold: 108.0, silver: 118.0, bronze: 132.0 },
    terrainConfig: {
      marginMeters: 160,
      cellSizeMeters: 6,
      hillAmplitude: 18,
      noiseScale: 0.0065,
      baseColor: 0x4f7d38,
      slopeRockColor: 0x766e60,
      shoulderColor: 0x9b8b69
    },
    // Clean non-self-intersecting clockwise rollercoaster circuit with -2..24 m elevation
    controlPoints: GREENVALE_CONTROL_POINTS
  },

  'harbor-town-sprint': {
    id: 'harbor-town-sprint',
    order: 2,
    name: 'Harbor Town Sprint',
    subtitle: 'Highland overlook diving into coastal harbor boulevards & fountain plaza',
    theme: 'town',
    isLoop: false,
    laps: 1,
    defaultWidthMeters: 13.2,
    shoulderWidthMeters: 2.4,
    boundaryOffsetMeters: 1.8,
    sectorCount: 7,
    speedTrap: { u: 0.72, targetKmh: 225, label: 'HARBOR PIER' },
    targetTimesSec: { gold: 46.5, silver: 52.0, bronze: 60.0 },
    hasHarborWater: true,
    terrainConfig: {
      marginMeters: 165,
      cellSizeMeters: 6,
      hillAmplitude: 16,
      noiseScale: 0.0068,
      baseColor: 0x557b42,
      slopeRockColor: 0x7a766d,
      shoulderColor: 0x8f8a7d
    },
    // Point-to-point from +26m countryside ridge into urban blocks, harbor promenade & western plaza finish
    controlPoints: [
      { pos: [-160, 26, 80], width: 14.2, bank: 0.0, zone: 'countryside' },
      { pos: [-120, 22, -80], width: 14.2, bank: 0.0, zone: 'countryside' },
      { pos: [-20, 14, -230], width: 13.8, bank: -0.05, zone: 'countryside' },
      { pos: [95, 7, -370], width: 13.6, bank: -0.04, zone: 'countryside' },
      { pos: [45, 2, -520], width: 13.6, bank: 0.05, zone: 'countryside' },
      { pos: [-75, 0.8, -640], width: 13.2, bank: 0.0, zone: 'town' },        // Town Gateway
      { pos: [-220, 0.8, -715], width: 13.0, bank: 0.0, zone: 'town' },       // West Market Street
      { pos: [-235, 0.8, -880], width: 12.8, bank: 0.0, zone: 'town' },       // Civic Corner
      { pos: [-80, 0.8, -955], width: 12.8, bank: 0.0, zone: 'town' },        // Cross-Town Boulevard
      { pos: [125, 0.8, -965], width: 12.8, bank: 0.0, zone: 'town' },        // Harbor Approach
      { pos: [215, 0.8, -1085], width: 13.0, bank: 0.0, zone: 'town' },       // Waterfront Promenade Entry
      { pos: [215, 0.8, -1315], width: 13.2, bank: 0.0, zone: 'town' },       // Harbor Pier Straight
      { pos: [115, 0.8, -1455], width: 13.4, bank: 0.0, zone: 'town' },       // Fountain District Turn
      { pos: [-40, 0.8, -1480], width: 13.8, bank: 0.0, zone: 'town' },       // Grand Plaza Straight
      { pos: [-185, 0.8, -1480], width: 14.8, bank: 0.0, zone: 'town' },      // Town Square Finish
      { pos: [-295, 0.8, -1480], width: 14.8, bank: 0.0, zone: 'town' }       // Plaza Run-off
    ]
  },

  'redrock-canyon-gp': {
    id: 'redrock-canyon-gp',
    order: 3,
    name: 'Redrock Canyon GP',
    subtitle: 'Golden-hour desert canyon Grand Prix: 500m nitro straight, mesa chicane & stone arches',
    theme: 'desert',
    isLoop: true,
    laps: 2,
    defaultWidthMeters: 14.2,
    shoulderWidthMeters: 2.6,
    boundaryOffsetMeters: 2.0,
    sectorCount: 7,
    speedTrap: { u: 0.14, targetKmh: 245, label: 'NITRO STRAIGHT' },
    targetTimesSec: { gold: 82.0, silver: 90.0, bronze: 100.0 },
    terrainConfig: {
      marginMeters: 190,
      cellSizeMeters: 6,
      hillAmplitude: 34,
      noiseScale: 0.0062,
      baseColor: 0xc97b4b,
      slopeRockColor: 0x8c3b24,
      shoulderColor: 0xd9a875
    },
    // Iconic horizontal Grand Prix circuit: long southern nitro straight, East hairpin,
    // elevated North-East mesa chicane (+28m), fast northern rim sweeper & flowing West gorge S-bends
    controlPoints: [
      { pos: [-235, 4, 150], width: 15.2, bank: 0.0, zone: 'desert' },      // Start/Finish Straight West
      { pos: [-30, 4, 150], width: 15.0, bank: 0.0, zone: 'desert' },       // Start/Finish Straight Mid
      { pos: [190, 5, 150], width: 14.8, bank: 0.0, zone: 'desert' },       // End of 500m Nitro Straight
      { pos: [365, 8, 118], width: 14.4, bank: 0.05, zone: 'desert' },      // Turn 1 Braking Entry
      { pos: [432, 15, 18], width: 14.2, bank: 0.08, zone: 'desert' },      // Turn 1 Sunset Hairpin Apex
      { pos: [358, 23, -84], width: 14.0, bank: 0.05, zone: 'desert' },     // Mesa Climb Exit
      { pos: [215, 28, -74], width: 14.0, bank: -0.04, zone: 'desert' },    // Turn 3 Inner Mesa Sweep
      { pos: [108, 28, -162], width: 14.0, bank: 0.04, zone: 'desert' },    // Turn 4 Mesa Crest Flick
      { pos: [-5, 26, -242], width: 14.0, bank: 0.04, zone: 'desert' },     // North Mesa Crest
      { pos: [-165, 20, -236], width: 14.2, bank: 0.05, zone: 'desert' },   // High-Speed Canyon Rim
      { pos: [-312, 12, -168], width: 14.2, bank: 0.06, zone: 'desert' },   // Downhill Sweeper
      { pos: [-404, 6, -72], width: 14.2, bank: 0.05, zone: 'desert' },     // West Gorge Entry
      { pos: [-372, 2.5, 28], width: 14.2, bank: -0.04, zone: 'desert' },   // Gorge S-Bend Mid
      { pos: [-345, 3.2, 118], width: 14.8, bank: 0.06, zone: 'desert' }    // Final Banked Slingshot onto Straight
    ]
  },

  'greenvale-circuit-rev': {
    id: 'greenvale-circuit-rev',
    order: 4,
    isReverse: true,
    baseTrackId: 'greenvale-circuit',
    unlockAfterTrackId: 'greenvale-circuit',
    name: 'Greenvale Reverse',
    subtitle: 'Counter-clockwise trial layout — reverse corners and downhill braking zones',
    theme: 'countryside',
    isLoop: true,
    laps: 3,
    defaultWidthMeters: 14.0,
    shoulderWidthMeters: 2.4,
    boundaryOffsetMeters: 2.2,
    sectorCount: 6,
    speedTrap: { u: 1 - 0.86, targetKmh: 225, label: 'REVERSE STRAIGHT' },
    targetTimesSec: { gold: 109.0, silver: 119.0, bronze: 133.0 },
    terrainConfig: {
      marginMeters: 160,
      cellSizeMeters: 6,
      hillAmplitude: 18,
      noiseScale: 0.0065,
      baseColor: 0x4f7d38,
      slopeRockColor: 0x766e60,
      shoulderColor: 0x9b8b69
    },
    controlPoints: buildReversedControlPoints(GREENVALE_CONTROL_POINTS)
  }
});

// Core 3-round progression & Roadflare Cup tracks
export const TRACK_LIST = Object.freeze([
  TRACK_DEFINITIONS['greenvale-circuit'],
  TRACK_DEFINITIONS['harbor-town-sprint'],
  TRACK_DEFINITIONS['redrock-canyon-gp']
]);

// All playable tracks shown on the Events screen (including bonus reverse trial)
export const ALL_TRACK_LIST = Object.freeze([
  ...TRACK_LIST,
  TRACK_DEFINITIONS['greenvale-circuit-rev']
]);
