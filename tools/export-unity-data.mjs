/**
 * Exports live Roadflare track splines, car specs, paint palettes, AI roster,
 * and centralized GameConfig into versioned JSON files for Unity 6 Editor import (`I-03`).
 *
 * Usage:
 *   npm run export:unity [outDir]
 *   node tools/export-unity-data.mjs ./unity-export
 */
import fs from 'node:fs';
import path from 'node:path';
import { TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { PLAYABLE_CAR_LIST, PAINT_SWATCHES } from '../src/vehicle/CarCatalog.js';
import { AI_DIFFICULTY_LEVELS, AI_RIVAL_ROSTER } from '../src/race/AiPersonalities.js';
import {
  SIMULATION_CONFIG,
  VEHICLE_TUNING_CONFIG,
  RACE_RULES_CONFIG,
  AI_TUNING_CONFIG,
  CAMERA_CONFIG,
  AUDIO_CONFIG,
  VFX_CONFIG,
  INPUT_ACTIONS,
  PHYSICS_LAYERS
} from '../src/config/GameConfig.js';

const outDir = path.resolve(process.argv[2] || 'unity-export');
fs.mkdirSync(outDir, { recursive: true });

function writeJson(filename, payload) {
  const fullPath = path.join(outDir, filename);
  fs.writeFileSync(fullPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return fullPath;
}

const tracksPayload = {
  schemaVersion: 1,
  coordinateConversion: {
    source: 'Three.js right-handed (+X right, +Y up, -Z forward)',
    target: 'Unity left-handed (+X right, +Y up, +Z forward)',
    rule: 'posUnity = (x, y, -z); bankRadUnity = -bankRad'
  },
  tracks: TRACK_LIST.map((def) => {
    const sampled = buildSampledTrack(def, { spacingMeters: 2.0 });
    return {
      id: def.id,
      order: def.order,
      name: def.name,
      subtitle: def.subtitle,
      theme: def.theme,
      isLoop: Boolean(def.isLoop),
      laps: def.laps || 1,
      defaultWidthMeters: def.defaultWidthMeters,
      shoulderWidthMeters: def.shoulderWidthMeters,
      boundaryOffsetMeters: def.boundaryOffsetMeters,
      sectorCount: def.sectorCount,
      totalLengthMeters: Number(sampled.totalLengthMeters.toFixed(3)),
      speedTrap: def.speedTrap || null,
      targetTimesSec: def.targetTimesSec || null,
      terrainConfig: def.terrainConfig || null,
      controlPoints: def.controlPoints.map((cp) => ({
        threePos: cp.pos,
        unityPos: [cp.pos[0], cp.pos[1], -cp.pos[2]],
        width: cp.width,
        bankRad: cp.bank || 0,
        unityBankRad: -(cp.bank || 0),
        zone: cp.zone
      })),
      checkpoints: sampled.checkpoints.map((cp, idx) => ({
        index: idx,
        distanceMeters: Number(cp.distanceMeters.toFixed(3)),
        gateWidthMeters: Number((cp.gateWidthMeters ?? def.defaultWidthMeters).toFixed(2)),
        unityPos: [
          Number(cp.position.x.toFixed(3)),
          Number(cp.position.y.toFixed(3)),
          Number((-cp.position.z).toFixed(3))
        ],
        unityForward: [
          Number(cp.flatTangent.x.toFixed(5)),
          0,
          Number((-cp.flatTangent.z).toFixed(5))
        ]
      }))
    };
  })
};

const carsPayload = {
  schemaVersion: 1,
  cars: PLAYABLE_CAR_LIST.map((car) => ({
    id: car.id,
    name: car.name,
    classLabel: car.classLabel,
    powertrain: car.powertrain,
    drivetrain: car.drivetrain,
    horsepower: car.horsepower,
    weightKg: car.weightKg,
    description: car.description,
    modelKey: car.modelKey,
    defaultPaintId: car.defaultPaintId || 'crimson',
    engineProfile: car.engineProfile,
    yawCorrectionRad: car.yawCorrectionRad ?? Math.PI,
    scaleFactor: car.scaleFactor ?? 1.0,
    displayStats: car.displayStats,
    physicsConfig: car.physics
  }))
};

const paintsPayload = {
  schemaVersion: 1,
  paints: PAINT_SWATCHES.map((p) => ({
    id: p.id,
    name: p.name,
    hex: `0x${p.hex.toString(16).padStart(6, '0')}`,
    hexRgb: `#${p.hex.toString(16).padStart(6, '0')}`,
    prestige: Boolean(p.prestige)
  }))
};

const rivalsPayload = {
  schemaVersion: 1,
  difficultyLevels: AI_DIFFICULTY_LEVELS,
  roster: AI_RIVAL_ROSTER
};

const configPayload = {
  schemaVersion: 1,
  simulation: SIMULATION_CONFIG,
  vehicleTuning: VEHICLE_TUNING_CONFIG,
  raceRules: RACE_RULES_CONFIG,
  aiTuning: AI_TUNING_CONFIG,
  camera: CAMERA_CONFIG,
  audio: AUDIO_CONFIG,
  vfx: VFX_CONFIG,
  inputActions: INPUT_ACTIONS,
  physicsLayers: PHYSICS_LAYERS
};

const written = [
  writeJson('tracks.json', tracksPayload),
  writeJson('cars.json', carsPayload),
  writeJson('paints.json', paintsPayload),
  writeJson('rivals.json', rivalsPayload),
  writeJson('config.json', configPayload)
];

console.log(`Exported ${written.length} Unity JSON data files to ${outDir}`);
