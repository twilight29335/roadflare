import * as THREE from 'three';
import { RENDER_PROFILE } from './Renderer.js';

/**
 * Per-theme daytime atmosphere: Poly Haven Pure Sky HDRI + PMREM IBL,
 * aligned golden directional sun light, hemisphere bounce fill, and horizon-matched fog.
 */
export const ENVIRONMENT_THEMES = Object.freeze({
  countryside: {
    hdriKey: 'countryside',
    skyFallback: 0x8cc8f5,
    fogColor: 0xcbe3f7,
    fogNear: 140,
    fogFar: 620,
    sunColor: 0xfff3d6,
    sunIntensity: 2.35,
    sunOffset: new THREE.Vector3(65, 78, -55),
    hemiSky: 0xbce0ff,
    hemiGround: 0x5c7246,
    hemiIntensity: 0.72,
    envIntensity: 0.9,
    exposure: 1.02
  },
  town: {
    hdriKey: 'town',
    skyFallback: 0x99cef5,
    fogColor: 0xd4e5f5,
    fogNear: 130,
    fogFar: 560,
    sunColor: 0xfff5e4,
    sunIntensity: 2.25,
    sunOffset: new THREE.Vector3(-58, 72, -62),
    hemiSky: 0xc8e4ff,
    hemiGround: 0x6b6f7a,
    hemiIntensity: 0.76,
    envIntensity: 0.95,
    exposure: 1.04
  },
  mountain: {
    hdriKey: 'mountain',
    skyFallback: 0x9ec8f0,
    fogColor: 0xcfdff2,
    fogNear: 150,
    fogFar: 680,
    sunColor: 0xffe8c2,
    sunIntensity: 2.55,
    sunOffset: new THREE.Vector3(75, 62, 48),
    hemiSky: 0xbad9ff,
    hemiGround: 0x52635a,
    hemiIntensity: 0.68,
    envIntensity: 0.88,
    exposure: 1.05
  },
  garage: {
    hdriKey: 'town',
    skyFallback: 0x1e293b,
    fogColor: 0x162032,
    fogNear: 28,
    fogFar: 95,
    sunColor: 0xfff6e5,
    sunIntensity: 2.1,
    sunOffset: new THREE.Vector3(12, 16, 14),
    hemiSky: 0x93c5fd,
    hemiGround: 0x334155,
    hemiIntensity: 0.85,
    envIntensity: 1.15,
    exposure: 1.08
  }
});

export function createEnvironmentController({ scene, renderer, assetManager }) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envMapCache = new Map();
  let activeTheme = ENVIRONMENT_THEMES.countryside;

  // Hemisphere Fill
  const hemiLight = new THREE.HemisphereLight(0xbce0ff, 0x5c7246, 0.72);
  hemiLight.position.set(0, 120, 0);
  hemiLight.name = 'DaytimeHemisphereLight';
  scene.add(hemiLight);

  // Single Directional Sun with tight shadow frustum tracking the player
  const sunLight = new THREE.DirectionalLight(0xfff3d6, 2.35);
  sunLight.name = 'DaytimeSunLight';
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = RENDER_PROFILE.shadowMapSize;
  sunLight.shadow.mapSize.height = RENDER_PROFILE.shadowMapSize;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 230;

  const shadowRadius = 52;
  sunLight.shadow.camera.left = -shadowRadius;
  sunLight.shadow.camera.right = shadowRadius;
  sunLight.shadow.camera.top = shadowRadius;
  sunLight.shadow.camera.bottom = -shadowRadius;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.028;

  scene.add(sunLight);
  scene.add(sunLight.target);

  function getOrBuildPmrem(hdriKey) {
    if (envMapCache.has(hdriKey)) return envMapCache.get(hdriKey);
    const hdrTex = assetManager?.getHdri(hdriKey);
    if (!hdrTex) return null;
    const rt = pmremGenerator.fromEquirectangular(hdrTex);
    envMapCache.set(hdriKey, { envMap: rt.texture, rawTex: hdrTex, rt });
    return envMapCache.get(hdriKey);
  }

  function applyTheme(themeName = 'countryside') {
    const cfg = ENVIRONMENT_THEMES[themeName] || ENVIRONMENT_THEMES.countryside;
    activeTheme = cfg;

    const cached = getOrBuildPmrem(cfg.hdriKey);
    if (cached) {
      scene.environment = cached.envMap;
      scene.environmentIntensity = cfg.envIntensity;
      if (themeName === 'garage') {
        scene.background = new THREE.Color(cfg.skyFallback);
      } else {
        scene.background = cached.rawTex;
        scene.backgroundBlurriness = 0.015;
        scene.backgroundIntensity = 0.96;
      }
    } else {
      scene.environment = null;
      scene.background = new THREE.Color(cfg.skyFallback);
    }

    scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear, cfg.fogFar);

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;
    renderer.toneMappingExposure = cfg.exposure;

    updateShadowTarget({ x: 0, y: 0, z: 0 });
  }

  function updateShadowTarget(pos) {
    // Snap shadow frustum to texel grid to prevent shimmering shadows while moving
    const snap = 0.5;
    const tx = Math.round(pos.x / snap) * snap;
    const ty = Math.round(pos.y / snap) * snap;
    const tz = Math.round(pos.z / snap) * snap;
    sunLight.target.position.set(tx, ty, tz);
    sunLight.position.set(
      tx + activeTheme.sunOffset.x,
      ty + activeTheme.sunOffset.y,
      tz + activeTheme.sunOffset.z
    );
  }

  function dispose() {
    for (const entry of envMapCache.values()) {
      entry.rt.dispose();
    }
    envMapCache.clear();
    pmremGenerator.dispose();
  }

  return {
    sunLight,
    hemiLight,
    applyTheme,
    updateShadowTarget,
    dispose
  };
}
