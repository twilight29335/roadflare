/**
 * Canonical Road & Route Definitions (`ROAD_DATA_SPEC.md` §2 & §5).
 *
 * Single source of truth for HORIZON's connected two-district world:
 * 1. `countryside-main-01` ("countryside"): Open rural highway with sweeping high-speed bends.
 * 2. `town-approach-01`    ("countryside" -> "small-town"): Transitional gateway curve into town.
 * 3. `town-main-01`        ("small-town"): Curbed small-town streets, 90° corners, S-bend, and Town Square Finish Plaza.
 *
 * All downstream systems (road mesh, anti-Z-fighting shoulder/curb skirts, markings, sliding
 * collision boundaries, batched `InstancedMesh` roadside props, AI waypoints, checkpoints,
 * race progress projection, and `?debug` overlays) derive strictly from these definitions.
 */

export function createDefaultRoadDefinitions() {
  return {
    'countryside-main-01': {
      id: 'countryside-main-01',
      version: 1,
      name: 'Countryside Highway',
      centerline: [
        [0, 0, 18],      // Rear of starting grid
        [0, 0, 0],       // Start line (z = 0)
        [0, 0, -42],     // High-speed launch straight
        [10, 0, -88],    // Sweeping rural right bend entry
        [34, 0, -132],   // Sweeping right apex through rolling hills
        [44, 0, -172],   // Rural crest straight
        [24, 0, -210],   // Sweeping left realignment into approach tangent
        [24, 0, -230],   // Colinear junction approach
        [24, 0, -250]    // Junction 1 -> meets `town-approach-01` at (24, 0, -250)
      ],
      widthMeters: 10.0,
      shoulderWidthMeters: 1.35,
      boundaryOffsetMeters: 0.75,
      surfaceType: 'asphalt',
      districtId: 'countryside',
      isDrivable: true,
      connections: ['town-approach-01']
    },

    'town-approach-01': {
      id: 'town-approach-01',
      version: 1,
      name: 'Small-Town Gateway Approach',
      centerline: [
        [24, 0, -250],   // Junction 1 <- meets `countryside-main-01`
        [24, 0, -270],   // Colinear departure
        [24, 0, -290],   // Approach straight
        [8, 0, -318],    // Gateway left bend entry (chevron warning zone)
        [-22, 0, -334],  // Gateway bend mid
        [-36, 0, -352],  // Town perimeter entry alignment
        [-36, 0, -372],  // Colinear junction approach
        [-36, 0, -390]   // Junction 2 -> meets `town-main-01` at (-36, 0, -390)
      ],
      widthMeters: 10.0,
      shoulderWidthMeters: 1.40,
      boundaryOffsetMeters: 0.75,
      surfaceType: 'asphalt',
      districtId: 'countryside',
      districtTransitionAtU: 0.55, // Transitions visually from countryside to small-town curbs/lamps
      isDrivable: true,
      connections: ['countryside-main-01', 'town-main-01']
    },

    'town-main-01': {
      id: 'town-main-01',
      version: 1,
      name: 'Small-Town Main Street & Plaza',
      centerline: [
        [-36, 0, -390],  // Junction 2 <- meets `town-approach-01`
        [-36, 0, -410],  // Town welcome avenue
        [-36, 0, -432],  // Main street straight past shops
        [-24, 0, -462],  // Technical right town corner (90-deg feel)
        [8, 0, -478],    // Cross-street connector
        [32, 0, -496],   // Town Square S-bend entry (left curve)
        [40, 0, -526],   // S-bend apex into finish avenue
        [40, 0, -565],   // Town Square Finish Straight
        [40, 0, -605],   // Finish Gate Plaza Banner (~z = -595)
        [40, 0, -625]    // Run-off braking zone past finish gate
      ],
      widthMeters: 10.0,
      shoulderWidthMeters: 1.50,
      boundaryOffsetMeters: 0.75,
      surfaceType: 'asphalt',
      districtId: 'small-town',
      isDrivable: true,
      connections: ['town-approach-01']
    }
  };
}

/**
 * Multi-Road Route Definitions (`ROAD_DATA_SPEC.md` §5, `GAME_DESIGN_DOCUMENT.md` §2.6.B).
 * Includes the primary complete sprint (`countryside-to-town-sprint`) and the 3 linked
 * progressive stages across the connected road network.
 */
export const HORIZON_ROUTES = Object.freeze({
  'countryside-to-town-sprint': {
    id: 'countryside-to-town-sprint',
    stageNumber: 3,
    name: 'Horizon Sprint: Countryside to Town Square',
    shortTitle: 'Stage 3: Full Horizon Run',
    description: 'Complete point-to-point sprint from the open Countryside into Small-Town Square.',
    legs: [
      { roadId: 'countryside-main-01', direction: 1 },
      { roadId: 'town-approach-01', direction: 1 },
      { roadId: 'town-main-01', direction: 1 }
    ],
    checkpointDistancesMeters: [22, 130, 240, 355, 470, 585, 695]
  },

  'stage-1-countryside-sprint': {
    id: 'stage-1-countryside-sprint',
    stageNumber: 1,
    name: 'Stage 1: Countryside Sprint',
    shortTitle: 'Stage 1: Countryside Sprint',
    description: 'High-speed rural opening through sweeping countryside bends to the Town Gateway.',
    legs: [
      { roadId: 'countryside-main-01', direction: 1 },
      { roadId: 'town-approach-01', direction: 1 }
    ],
    checkpointDistancesMeters: [22, 120, 220, 320, 425]
  },

  'stage-2-town-approach': {
    id: 'stage-2-town-approach',
    stageNumber: 2,
    name: 'Stage 2: Town Approach & Technical Streets',
    shortTitle: 'Stage 2: Town Approach',
    description: 'Technical gateway corner and tight curbed small-town streets to Town Square.',
    legs: [
      { roadId: 'town-approach-01', direction: 1 },
      { roadId: 'town-main-01', direction: 1 }
    ],
    checkpointDistancesMeters: [20, 115, 210, 310, 412]
  }
});
