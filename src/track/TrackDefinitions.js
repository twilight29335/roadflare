/**
 * Three Full-Scale Spline Tracks for HORIZON:
 * 1. Greenvale Circuit (3 Laps, ~2.2 km/lap, rolling countryside circuit)
 * 2. Harbor Town Sprint (Point-to-Point, ~2.6 km, coastal approach into bustling small town)
 * 3. Pine Ridge Pass (Point-to-Point, ~2.9 km, dramatic alpine mountain climb with switchbacks)
 */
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
    terrainConfig: {
      marginMeters: 160,
      cellSizeMeters: 6,
      hillAmplitude: 18,
      noiseScale: 0.0065,
      baseColor: 0x4f7d38,
      slopeRockColor: 0x766e60,
      shoulderColor: 0x9b8b69
    },
    // Clean non-self-intersecting ~2,150 m clockwise circuit with gentle 0..14 m elevation
    controlPoints: [
      { pos: [0, 0, 120], width: 15.0, bank: 0.0, zone: 'countryside' },      // Start/Finish Straight
      { pos: [0, 0, -40], width: 15.0, bank: 0.0, zone: 'countryside' },      // End of main straight
      { pos: [28, 3, -195], width: 14.5, bank: -0.05, zone: 'countryside' },  // Turn 1 Sweeping Right entry
      { pos: [145, 8, -285], width: 14.0, bank: -0.06, zone: 'countryside' }, // Turn 1 Apex uphill
      { pos: [290, 12, -265], width: 14.0, bank: -0.03, zone: 'countryside' },// Ridge crest straight
      { pos: [410, 10, -170], width: 13.5, bank: -0.05, zone: 'countryside' },// Turn 2 Fast Right
      { pos: [445, 6, -30], width: 13.5, bank: 0.04, zone: 'countryside' },   // Flowing S left entry
      { pos: [355, 8, 95], width: 13.5, bank: 0.05, zone: 'countryside' },    // Valley chicane
      { pos: [410, 12, 245], width: 13.5, bank: -0.06, zone: 'countryside' }, // Southern hairpin entry
      { pos: [305, 9, 365], width: 14.0, bank: -0.07, zone: 'countryside' },  // Hairpin apex
      { pos: [155, 5, 345], width: 14.0, bank: -0.03, zone: 'countryside' },  // Back straight exit
      { pos: [35, 2, 260], width: 14.5, bank: -0.04, zone: 'countryside' }    // Final bend onto front straight
    ]
  },

  'harbor-town-sprint': {
    id: 'harbor-town-sprint',
    order: 2,
    name: 'Harbor Town Sprint',
    subtitle: 'Countryside overlook diving into tight curbed town avenues',
    theme: 'town',
    isLoop: false,
    laps: 1,
    defaultWidthMeters: 13.0,
    shoulderWidthMeters: 2.4,
    boundaryOffsetMeters: 1.9,
    sectorCount: 7,
    terrainConfig: {
      marginMeters: 150,
      cellSizeMeters: 6,
      hillAmplitude: 14,
      noiseScale: 0.007,
      baseColor: 0x557b42,
      slopeRockColor: 0x7a766d,
      shoulderColor: 0x8f8a7d
    },
    // ~2,550 m point-to-point from sunlit rural hills into vibrant town streets & fountain plaza
    controlPoints: [
      { pos: [0, 10, 40], width: 14.0, bank: 0.0, zone: 'countryside' },
      { pos: [0, 10, -80], width: 14.0, bank: 0.0, zone: 'countryside' },
      { pos: [45, 9, -220], width: 13.5, bank: -0.04, zone: 'countryside' },
      { pos: [165, 6, -340], width: 13.5, bank: -0.04, zone: 'countryside' },
      { pos: [210, 3, -490], width: 13.5, bank: 0.04, zone: 'countryside' },
      { pos: [115, 1, -625], width: 13.0, bank: 0.04, zone: 'town' },         // Town Gateway
      { pos: [-15, 0, -720], width: 12.8, bank: 0.0, zone: 'town' },          // West Avenue
      { pos: [-130, 0, -830], width: 12.5, bank: -0.03, zone: 'town' },       // Market Corner
      { pos: [-110, 0, -985], width: 12.5, bank: -0.03, zone: 'town' },       // North Boulevard
      { pos: [35, 0, -1080], width: 12.5, bank: -0.04, zone: 'town' },        // Harbor Cross-Street
      { pos: [175, 0, -1145], width: 12.5, bank: 0.04, zone: 'town' },        // Chicane Entry
      { pos: [215, 0, -1290], width: 12.5, bank: 0.04, zone: 'town' },        // Clocktower Bend
      { pos: [95, 0, -1410], width: 13.0, bank: 0.0, zone: 'town' },          // Grand Promenade
      { pos: [-25, 0, -1535], width: 13.5, bank: -0.02, zone: 'town' },       // Plaza Approach
      { pos: [-25, 0, -1720], width: 14.5, bank: 0.0, zone: 'town' },         // Town Square Finish
      { pos: [-25, 0, -1820], width: 14.5, bank: 0.0, zone: 'town' }          // Run-off
    ]
  },

  'pine-ridge-pass': {
    id: 'pine-ridge-pass',
    order: 3,
    name: 'Pine Ridge Pass',
    subtitle: 'Alpine switchbacks, towering pine cliffs, and summit rush',
    theme: 'mountain',
    isLoop: false,
    laps: 1,
    defaultWidthMeters: 12.6,
    shoulderWidthMeters: 2.3,
    boundaryOffsetMeters: 1.8,
    sectorCount: 8,
    terrainConfig: {
      marginMeters: 180,
      cellSizeMeters: 6,
      hillAmplitude: 34,
      noiseScale: 0.0058,
      baseColor: 0x3d6338,
      slopeRockColor: 0x6f6c68,
      shoulderColor: 0x867a68
    },
    // ~2,850 m mountain ascent (+56 m elevation) with sweeping switchbacks & thrilling descent
    controlPoints: [
      { pos: [0, 0, 40], width: 13.5, bank: 0.0, zone: 'mountain' },
      { pos: [0, 2, -90], width: 13.2, bank: 0.0, zone: 'mountain' },
      { pos: [65, 7, -230], width: 12.8, bank: -0.05, zone: 'mountain' },
      { pos: [200, 14, -310], width: 12.5, bank: -0.06, zone: 'mountain' },   // Switchback 1 climb
      { pos: [285, 22, -430], width: 12.5, bank: 0.06, zone: 'mountain' },    // Hairpin 1 apex
      { pos: [155, 29, -535], width: 12.5, bank: 0.05, zone: 'mountain' },    // Alpine ledge
      { pos: [-20, 35, -575], width: 12.5, bank: -0.05, zone: 'mountain' },   // Switchback 2 entry
      { pos: [-145, 42, -680], width: 12.5, bank: -0.07, zone: 'mountain' },  // Hairpin 2 apex
      { pos: [-50, 48, -815], width: 12.5, bank: -0.04, zone: 'mountain' },   // Cliffside traverse
      { pos: [125, 54, -890], width: 12.8, bank: 0.04, zone: 'mountain' },    // High ridge sweep
      { pos: [220, 56, -1040], width: 13.0, bank: 0.05, zone: 'mountain' },   // Summit Crest (+56 m!)
      { pos: [110, 50, -1195], width: 13.0, bank: 0.04, zone: 'mountain' },   // Summit descent left
      { pos: [-45, 42, -1315], width: 13.2, bank: -0.04, zone: 'mountain' },  // Fast canyon sweep
      { pos: [-95, 34, -1480], width: 13.5, bank: -0.03, zone: 'mountain' },  // Final S-curve
      { pos: [-20, 28, -1660], width: 14.0, bank: 0.0, zone: 'mountain' },    // Overlook Finish Straight
      { pos: [-20, 28, -1780], width: 14.0, bank: 0.0, zone: 'mountain' }     // Finish Run-off
    ]
  }
});

export const TRACK_LIST = Object.freeze([
  TRACK_DEFINITIONS['greenvale-circuit'],
  TRACK_DEFINITIONS['harbor-town-sprint'],
  TRACK_DEFINITIONS['pine-ridge-pass']
]);
