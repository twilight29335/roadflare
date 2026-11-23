import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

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
    'supercar-quaternius': '/assets/models/supercars/supercar-quaternius.glb',
    'vehicle-pickup': '/assets/models/supercars/vehicle-pickup.glb',
    'vehicle-suv': '/assets/models/supercars/vehicle-suv.glb',
    'vehicle-buggy': '/assets/models/supercars/vehicle-buggy.glb',

    // Parked Town Cars (Kenney Car Kit CC0)
    'car-sedan': '/assets/models/cars/sedan.gltf',
    'car-suv': '/assets/models/cars/suv-luxury.gltf',
    'car-taxi': '/assets/models/cars/taxi.gltf',

    // Nature Props (Kenney / CreativeTrio / SaraVieira CC0)
    'tree-big': '/assets/models/nature/tree-big.gltf',
    'tree-small': '/assets/models/nature/tree-small.gltf',
    'tree-pine': '/assets/models/nature/low-poly-tree.gltf',
    'rock-large': '/assets/models/nature/rock-large.gltf',
    'rock-small': '/assets/models/nature/rock-small.gltf',
    'stone-large': '/assets/models/nature/stone-large.gltf',
    'wind-turbine': '/assets/models/nature/wind-turbine.gltf',
    'trees-cluster': '/assets/models/kit-city/trees-cluster.glb',
    'trees-tall': '/assets/models/kit-city/trees-tall.glb',
    'forest-cluster': '/assets/models/kit-racing/forest-cluster.glb',
    'cloud': '/assets/models/kit-platformer/cloud.glb',

    // Racing Props (Kenney Starter-Kit-Racing / Platformer CC0)
    'track-finish': '/assets/models/kit-racing/track-finish.glb',
    'racing-tents': '/assets/models/kit-racing/tents.glb',
    'track-tents': '/assets/models/kit-racing/track-tents.glb',
    'flag': '/assets/models/kit-platformer/flag.glb',
    'barrel': '/assets/models/racing/barrel.gltf',

    // Town Buildings & Props (Kenney City Builder / Suburban CC0)
    'building-a': '/assets/models/kit-city/building-a.glb',
    'building-b': '/assets/models/kit-city/building-b.glb',
    'building-c': '/assets/models/kit-city/building-c.glb',
    'building-d': '/assets/models/kit-city/building-d.glb',
    'building-garage': '/assets/models/kit-city/building-garage.glb',
    'fountain': '/assets/models/kit-city/fountain.glb',
    'house-3': '/assets/models/town/house-3.gltf',
    'house-4': '/assets/models/town/house-4.gltf',
    'house-5': '/assets/models/town/house-5.gltf',
    'house-6': '/assets/models/town/house-6.gltf',
    'house-7': '/assets/models/town/house-7.gltf',
    'house-18': '/assets/models/town/house-18.gltf',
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
    'concrete-diff': { url: '/assets/textures/concrete_diff.jpg', srgb: true, repeat: true },
    'concrete-nor': { url: '/assets/textures/concrete_nor.jpg', srgb: false, repeat: true },
    'concrete-rough': { url: '/assets/textures/concrete_rough.jpg', srgb: false, repeat: true },
    'sprite-smoke': { url: '/assets/sprites/smoke.png', srgb: true, repeat: false },
    'sprite-shadow': { url: '/assets/sprites/blob_shadow.png', srgb: true, repeat: false },
    'sprite-particle': { url: '/assets/sprites/particle.png', srgb: true, repeat: false }
  },

  hdris: {
    countryside: '/assets/hdri/countryside_sky.hdr',
    town: '/assets/hdri/town_sky.hdr',
    mountain: '/assets/hdri/mountain_sky.hdr'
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
    checkpoint: '/assets/audio/checkpoint.ogg'
  }
});

export function createAssetManager() {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  dracoLoader.setDecoderConfig({ type: 'wasm' });

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  const textureLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();

  const models = new Map();
  const textures = new Map();
  const hdris = new Map();
  const audioRaw = new Map();

  async function loadModel(key) {
    if (models.has(key)) return models.get(key);
    const url = ASSET_MANIFEST.models[key];
    if (!url) throw new Error(`Unknown model key: ${key}`);
    const gltf = await gltfLoader.loadAsync(url);
    models.set(key, gltf);
    return gltf;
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

  async function loadHdri(key) {
    if (hdris.has(key)) return hdris.get(key);
    const url = ASSET_MANIFEST.hdris[key];
    if (!url) throw new Error(`Unknown HDRI key: ${key}`);
    const tex = await rgbeLoader.loadAsync(url);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    hdris.set(key, tex);
    return tex;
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
   * Preloads all core game assets with real progress callbacks.
   * Non-critical failures are logged and skipped rather than crashing boot.
   */
  async function preloadAll({ maxAnisotropy = 4, onProgress = null } = {}) {
    const tasks = [];

    for (const key of Object.keys(ASSET_MANIFEST.models)) {
      tasks.push({ label: `Model: ${key}`, run: () => loadModel(key) });
    }
    for (const key of Object.keys(ASSET_MANIFEST.textures)) {
      tasks.push({ label: `Texture: ${key}`, run: () => loadTexture(key, maxAnisotropy) });
    }
    for (const key of Object.keys(ASSET_MANIFEST.hdris)) {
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
          console.warn(`[AssetManager] Non-fatal load error (${task.label}):`, err);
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

  return {
    preloadAll,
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
