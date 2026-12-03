import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { createLogger } from './Logger.js';

const log = createLogger('AssetManager');

/**
 * Manifest-driven AssetManager for GLTF/GLB (with local DRACO decoder),
 * Poly Haven HDRIs, PBR textures, sprites, and Web Audio OGG buffers.
 */
export const ASSET_MANIFEST = Object.freeze({
  models: {
    // Playable & AI Supercars / Coupes / Pickup / SUV / Buggy (Poly Pizza CC0 & CC-BY)
    'supercar-v12': '/assets/models/supercars/supercar-v12.glb',
    'supercar-wedge': '/assets/models/supercars/supercar-wedge.glb',
    'supercar-rx': '/assets/models/supercars/supercar-rx.glb',
    'supercar-gtr': '/assets/models/supercars/supercar-gtr.glb',
    'supercar-muscle': '/assets/models/supercars/supercar-muscle.glb',
    'vehicle-pickup': '/assets/models/supercars/vehicle-pickup.glb',
    'vehicle-suv': '/assets/models/supercars/vehicle-suv.glb',
    'vehicle-buggy': '/assets/models/supercars/vehicle-buggy.glb',

    // Parked Town Cars (Kenney Car Kit CC0)
    'car-sedan': '/assets/models/cars/sedan.gltf',
    'car-suv': '/assets/models/cars/suv-luxury.gltf',
    'car-taxi': '/assets/models/cars/taxi.gltf',
    'car-hatchback': '/assets/models/cars/hatchback.gltf',
    'car-sports-sedan': '/assets/models/cars/sports-sedan.gltf',
    'car-van': '/assets/models/cars/van.gltf',

    // Nature & Crop Props (Quaternius Ultimate Nature / Crops Pack & Kenney CC0)
    'q-oak-1': '/assets/models/nature/q-oak-1.glb',
    'q-oak-2': '/assets/models/nature/q-oak-2.glb',
    'q-oak-autumn': '/assets/models/nature/q-oak-autumn.glb',
    'q-birch-1': '/assets/models/nature/q-birch-1.glb',
    'q-pine-1': '/assets/models/nature/q-pine-1.glb',
    'q-pine-2': '/assets/models/nature/q-pine-2.glb',
    'q-willow': '/assets/models/nature/q-willow.glb',
    'q-dead-tree': '/assets/models/nature/q-dead-tree.glb',
    'q-palm-1': '/assets/models/nature/q-palm-1.glb',
    'q-palm-2': '/assets/models/nature/q-palm-2.glb',
    'q-bush-1': '/assets/models/nature/q-bush-1.glb',
    'q-bush-berries': '/assets/models/nature/q-bush-berries.glb',
    'q-flowers': '/assets/models/nature/q-flowers.glb',
    'q-grass-1': '/assets/models/nature/q-grass-1.glb',
    'q-grass-2': '/assets/models/nature/q-grass-2.glb',
    'q-wheat': '/assets/models/nature/q-wheat.glb',
    'q-rock-moss': '/assets/models/nature/q-rock-moss.glb',
    'q-wood-log': '/assets/models/nature/q-wood-log.glb',
    'q-cactus-1': '/assets/models/nature/q-cactus-1.glb',
    'q-cactus-2': '/assets/models/nature/q-cactus-2.glb',
    'q-cactus-flower': '/assets/models/nature/q-cactus-flower.glb',
    'q-agave': '/assets/models/nature/q-agave.glb',
    'tractor': '/assets/models/nature/tractor.gltf',
    'q-rock-1': '/assets/models/nature/q-rock-1.glb',
    'q-rock-4': '/assets/models/nature/q-rock-4.glb',
    'q-rock-6': '/assets/models/nature/q-rock-6.glb',
    'wind-turbine': '/assets/models/nature/wind-turbine.gltf',
    'cloud': '/assets/models/kit-platformer/cloud.glb',

    // Racing Props (Kit-Platformer / Kenney CC0)
    'flag': '/assets/models/kit-platformer/flag.glb',
    'barrel': '/assets/models/racing/barrel.gltf',

    // Town Buildings, Farmsteads, Harbor Vessels & Landmarks (Official Quaternius CC0 & Kenney CC0)
    'q-bldg-balcony2': '/assets/models/town/q-bldg-balcony2.glb',
    'q-bldg-columns2': '/assets/models/town/q-bldg-columns2.glb',
    'q-bldg-gable2': '/assets/models/town/q-bldg-gable2.glb',
    'q-bldg-shop2': '/assets/models/town/q-bldg-shop2.glb',
    'q-bldg-wide2': '/assets/models/town/q-bldg-wide2.glb',
    'q-bldg-balcony3': '/assets/models/town/q-bldg-balcony3.glb',
    'q-bldg-slim3': '/assets/models/town/q-bldg-slim3.glb',
    'q-bldg-center4': '/assets/models/town/q-bldg-center4.glb',
    'q-cottage-gable1': '/assets/models/town/q-cottage-gable1.glb',
    'q-cottage-round1': '/assets/models/town/q-cottage-round1.glb',
    'q-barn': '/assets/models/nature/q-barn.glb',
    'q-silo': '/assets/models/nature/q-silo.glb',
    'q-windmill': '/assets/models/town/q-windmill.glb',
    'q-gazebo': '/assets/models/town/q-gazebo.glb',
    'q-market-1': '/assets/models/town/q-market-1.glb',
    'q-market-2': '/assets/models/town/q-market-2.glb',
    'q-crate': '/assets/models/town/q-crate.glb',
    'q-streetlight-single': '/assets/models/town/q-streetlight-single.glb',
    'q-streetlight-double': '/assets/models/town/q-streetlight-double.glb',
    'q-sailboat': '/assets/models/town/q-sailboat.glb',
    'q-cruiseship': '/assets/models/town/q-cruiseship.glb',
    'q-tallship': '/assets/models/town/q-tallship.glb',
    'q-boat-row': '/assets/models/town/q-boat-row.glb',
    'library-large': '/assets/models/town/library-large.gltf',
    'tower': '/assets/models/town/tower.gltf',
    'ferris-wheel': '/assets/models/town/ferris-wheel.gltf',
    'fountain': '/assets/models/kit-city/fountain.glb',
    'bench': '/assets/models/town/bench.gltf'
  },

  textures: {
    'asphalt-diff': { url: '/assets/textures/asphalt_diff.jpg', srgb: true, repeat: true },
    'asphalt-nor': { url: '/assets/textures/asphalt_nor.jpg', srgb: false, repeat: true },
    'asphalt-rough': { url: '/assets/textures/asphalt_rough.jpg', srgb: false, repeat: true },
    'grass-diff': { url: '/assets/textures/grass_diff.jpg', srgb: true, repeat: true },
    'grass-nor': { url: '/assets/textures/grass_nor.jpg', srgb: false, repeat: true },
    'grass-rough': { url: '/assets/textures/grass_rough.jpg', srgb: false, repeat: true },
    'rock-diff': { url: '/assets/textures/rock_diff.jpg', srgb: true, repeat: true },
    'rock-nor': { url: '/assets/textures/rock_nor.jpg', srgb: false, repeat: true },
    'rock-rough': { url: '/assets/textures/rock_rough.jpg', srgb: false, repeat: true },
    'sand-diff': { url: '/assets/textures/sand_diff.jpg', srgb: true, repeat: true },
    'sand-nor': { url: '/assets/textures/sand_nor.jpg', srgb: false, repeat: true },
    'sand-rough': { url: '/assets/textures/sand_rough.jpg', srgb: false, repeat: true },
    'concrete-diff': { url: '/assets/textures/concrete_diff.jpg', srgb: true, repeat: true },
    'concrete-nor': { url: '/assets/textures/concrete_nor.jpg', srgb: false, repeat: true },
    'concrete-rough': { url: '/assets/textures/concrete_rough.jpg', srgb: false, repeat: true },
    'cobble-diff': { url: '/assets/textures/cobble_diff.jpg', srgb: true, repeat: true },
    'cobble-nor': { url: '/assets/textures/cobble_nor.jpg', srgb: false, repeat: true },
    'cobble-rough': { url: '/assets/textures/cobble_rough.jpg', srgb: false, repeat: true },
    'water-nor': { url: '/assets/textures/water_nor.jpg', srgb: false, repeat: true },
    'sprite-smoke': { url: '/assets/sprites/smoke.png', srgb: true, repeat: false },
    'sprite-shadow': { url: '/assets/sprites/blob_shadow.png', srgb: true, repeat: false },
    'sprite-particle': { url: '/assets/sprites/particle.png', srgb: true, repeat: false }
  },

  hdris: {
    showroom: '/assets/hdri/studio_showroom.hdr',
    countryside: '/assets/hdri/countryside_sky.hdr',
    town: '/assets/hdri/town_sky.hdr',
    desert: '/assets/hdri/desert_sky.hdr'
  },

  audio: {
    engine: '/assets/audio/engine.ogg',
    'engine-high': '/assets/audio/engine-high.ogg',
    skid: '/assets/audio/skid.ogg',
    impact: '/assets/audio/impact.ogg',
    ambience: '/assets/audio/ambience.ogg',
    'ui-click': '/assets/audio/ui-click.ogg',
    'ui-confirm': '/assets/audio/ui-confirm.ogg',
    'ui-hover': '/assets/audio/ui-hover.ogg',
    checkpoint: '/assets/audio/checkpoint.ogg',
    'gear-shift': '/assets/audio/gear-shift.ogg',
    'curb-rumble': '/assets/audio/curb-rumble.ogg',
    'nitro-burst': '/assets/audio/nitro-burst.ogg'
  }
});

// Strictly Harbor Town (`theme === 'town'`) scenery models (~3.1 MB) deferred until after Main Menu boot
// so first load reaches the showroom faster, then streamed in the background or awaited on Harbor launch.
export const DEFERRED_TOWN_MODEL_KEYS = Object.freeze([
  'q-bldg-balcony2',
  'q-bldg-columns2',
  'q-bldg-gable2',
  'q-bldg-shop2',
  'q-bldg-wide2',
  'q-bldg-balcony3',
  'q-bldg-slim3',
  'q-bldg-center4',
  'q-streetlight-single',
  'q-streetlight-double',
  'q-sailboat',
  'q-cruiseship',
  'q-tallship',
  'q-boat-row',
  'library-large',
  'tower',
  'fountain',
  'bench',
  'q-crate',
  'car-sedan',
  'car-suv',
  'car-taxi',
  'car-hatchback',
  'car-sports-sedan',
  'car-van'
]);

export function createAssetManager() {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  dracoLoader.setDecoderConfig({ type: 'wasm' });

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  const textureLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();

  const models = new Map();
  const pendingModels = new Map();
  const textures = new Map();
  const hdris = new Map();
  const audioRaw = new Map();

  async function loadModel(key) {
    if (models.has(key)) return models.get(key);
    if (pendingModels.has(key)) return pendingModels.get(key);
    const url = ASSET_MANIFEST.models[key];
    if (!url) throw new Error(`Unknown model key: ${key}`);
    const pending = gltfLoader.loadAsync(url).then((gltf) => {
      models.set(key, gltf);
      return gltf;
    });
    pendingModels.set(key, pending);
    try {
      return await pending;
    } finally {
      pendingModels.delete(key);
    }
  }

  async function loadTexture(key, maxAnisotropy = 4) {
    if (textures.has(key)) return textures.get(key);
    const spec = ASSET_MANIFEST.textures[key];
    if (!spec) throw new Error(`Unknown texture key: ${key}`);
    const tex = await textureLoader.loadAsync(spec.url);
    tex.colorSpace = spec.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (spec.repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    textures.set(key, tex);
    return tex;
  }

  // One fetch per HDRI even when the background preload and a race launch ask at the same time.
  const pendingHdris = new Map();

  async function loadHdri(key) {
    if (hdris.has(key)) return hdris.get(key);
    if (pendingHdris.has(key)) return pendingHdris.get(key);
    const url = ASSET_MANIFEST.hdris[key];
    if (!url) throw new Error(`Unknown HDRI key: ${key}`);
    const pending = rgbeLoader.loadAsync(url).then((tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      hdris.set(key, tex);
      return tex;
    });
    pendingHdris.set(key, pending);
    try {
      return await pending;
    } finally {
      pendingHdris.delete(key);
    }
  }

  async function loadAudioArrayBuffer(key) {
    if (audioRaw.has(key)) return audioRaw.get(key);
    const url = ASSET_MANIFEST.audio[key];
    if (!url) throw new Error(`Unknown audio key: ${key}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch audio ${url}: ${res.status}`);
    const buf = await res.arrayBuffer();
    audioRaw.set(key, buf);
    return buf;
  }

  /**
   * Preloads core game assets with real progress callbacks.
   * Non-critical HDRIs (countryside, mountain) can be deferred until after Main Menu boot
   * so startup feels fast, then streamed in the background.
   */
  async function preloadAll({
    maxAnisotropy = 4,
    onProgress = null,
    deferHdriKeys = ['countryside', 'town', 'desert'],
    deferTownModels = true
  } = {}) {
    const deferredHdriSet = new Set(deferHdriKeys);
    const deferredModelSet = new Set(deferTownModels ? DEFERRED_TOWN_MODEL_KEYS : []);
    const tasks = [];

    for (const key of Object.keys(ASSET_MANIFEST.models)) {
      if (deferredModelSet.has(key)) continue;
      tasks.push({ label: `Model: ${key}`, run: () => loadModel(key) });
    }
    for (const key of Object.keys(ASSET_MANIFEST.textures)) {
      tasks.push({ label: `Texture: ${key}`, run: () => loadTexture(key, maxAnisotropy) });
    }
    for (const key of Object.keys(ASSET_MANIFEST.hdris)) {
      if (deferredHdriSet.has(key)) continue;
      tasks.push({ label: `Sky: ${key}`, run: () => loadHdri(key) });
    }
    for (const key of Object.keys(ASSET_MANIFEST.audio)) {
      tasks.push({ label: `Audio: ${key}`, run: () => loadAudioArrayBuffer(key) });
    }

    const total = tasks.length;
    let completed = 0;

    // Load in batches of 6 to saturate browser connections cleanly without spiking memory
    const concurrency = 6;
    let cursor = 0;

    async function worker() {
      while (cursor < total) {
        const idx = cursor++;
        const task = tasks[idx];
        try {
          await task.run();
        } catch (err) {
          log.warn(`Non-fatal load error (${task.label}):`, err);
        } finally {
          completed++;
          if (onProgress) {
            onProgress({ completed, total, ratio: completed / total, label: task.label });
          }
        }
      }
    }

    const workers = [];
    for (let i = 0; i < concurrency; i++) {
      workers.push(worker());
    }
    await Promise.all(workers);
  }

  async function preloadDeferredHdris() {
    for (const key of Object.keys(ASSET_MANIFEST.hdris)) {
      if (!hdris.has(key)) {
        try {
          await loadHdri(key);
          await new Promise((resolve) => setTimeout(resolve, 350));
        } catch (err) {
          log.warn(`Background HDRI load warning (${key}):`, err);
        }
      }
    }
  }

  async function ensureTrackModels(theme) {
    if (theme !== 'town') return;
    const missing = DEFERRED_TOWN_MODEL_KEYS.filter((k) => !models.has(k));
    if (missing.length === 0) return;
    const concurrency = 6;
    let cursor = 0;
    async function worker() {
      while (cursor < missing.length) {
        const key = missing[cursor++];
        try {
          await loadModel(key);
        } catch (err) {
          log.warn(`Deferred town model warning (${key}):`, err);
        }
      }
    }
    const workers = [];
    for (let i = 0; i < Math.min(concurrency, missing.length); i++) workers.push(worker());
    await Promise.all(workers);
  }

  async function preloadDeferredTownModels() {
    for (const key of DEFERRED_TOWN_MODEL_KEYS) {
      if (!models.has(key)) {
        try {
          await loadModel(key);
          await new Promise((resolve) => setTimeout(resolve, 90));
        } catch (err) {
          log.warn(`Background town model warning (${key}):`, err);
        }
      }
    }
  }

  return {
    preloadAll,
    preloadDeferredHdris,
    preloadDeferredTownModels,
    ensureTrackModels,
    loadModel,
    loadTexture,
    loadHdri,
    loadAudioArrayBuffer,
    getModel: (key) => models.get(key) || null,
    getTexture: (key) => textures.get(key) || null,
    getHdri: (key) => hdris.get(key) || null,
    getAudioRaw: (key) => audioRaw.get(key) || null,
    dispose() {
      dracoLoader.dispose();
      for (const tex of textures.values()) tex.dispose();
      for (const hdr of hdris.values()) hdr.dispose();
      textures.clear();
      hdris.clear();
      models.clear();
      audioRaw.clear();
    }
  };
}
