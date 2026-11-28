import * as THREE from 'three';
import { RENDER_PROFILE, SHADOW_PROXY_LAYER } from './Renderer.js';

/**
 * Per-theme daytime atmosphere: Poly Haven 2K Pure Sky HDRI + PMREM IBL,
 * aligned golden directional sun light, natural hemisphere bounce fill, and horizon-matched fog.
 */
export const ENVIRONMENT_THEMES = Object.freeze({
  countryside: {
    hdriKey: 'countryside',
    skyFallback: 0x76b6ec,
    fogColor: 0xc6e0f5,
    fogNear: 310,
    fogFar: 1520,
    sunColor: 0xfff3d6,
    sunIntensity: 2.15,
    sunOffset: new THREE.Vector3(78, 86, -62),
    hemiSky: 0xc2e2ff,
    hemiGround: 0x5c7c48,
    hemiIntensity: 0.80,
    envIntensity: 0.82,
    exposure: 1.00
  },
  town: {
    hdriKey: 'town',
    skyFallback: 0x7ec0f2,
    fogColor: 0xcae3f7,
    fogNear: 295,
    fogFar: 1460,
    sunColor: 0xfff5e0,
    sunIntensity: 2.08,
    sunOffset: new THREE.Vector3(-68, 82, -66),
    hemiSky: 0xc4e5ff,
    hemiGround: 0x677280,
    hemiIntensity: 0.80,
    envIntensity: 0.82,
    exposure: 1.00
  },
  desert: {
    hdriKey: 'desert',
    skyFallback: 0xdf9c6e,
    fogColor: 0xe8be9a,
    fogNear: 280,
    fogFar: 1360,
    sunColor: 0xffcb88,
    sunIntensity: 2.12,
    sunOffset: new THREE.Vector3(114, 50, -56),
    hemiSky: 0xffdfb8,
    hemiGround: 0xa15534,
    hemiIntensity: 0.84,
    envIntensity: 0.82,
    exposure: 1.00
  },
  garage: {
    hdriKey: 'showroom',
    skyFallback: 0x070b14,
    fogColor: 0x070b14,
    fogNear: 24,
    fogFar: 64,
    sunColor: 0xfff5e6,
    sunIntensity: 1.32,
    sunOffset: new THREE.Vector3(9, 16, 11),
    hemiSky: 0x8bb8f8,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.50,
    envIntensity: 0.74,
    exposure: 0.98
  }
});

export function createEnvironmentController({ scene, renderer, assetManager }) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envMapCache = new Map();
  let activeTheme = ENVIRONMENT_THEMES.countryside;
  let activeThemeName = 'countryside';

  // Hemisphere Fill
  const hemiLight = new THREE.HemisphereLight(0xbce0ff, 0x5c7246, 0.72);
  hemiLight.position.set(0, 120, 0);
  hemiLight.name = 'DaytimeHemisphereLight';
  scene.add(hemiLight);

  // Single Directional Sun with shadow frustum tracking the player
  const sunLight = new THREE.DirectionalLight(0xfff3d6, 2.2);
  sunLight.name = 'DaytimeSunLight';
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = RENDER_PROFILE.shadowMapSize;
  sunLight.shadow.mapSize.height = RENDER_PROFILE.shadowMapSize;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 210;

  const shadowRadius = 46;
  sunLight.shadow.camera.left = -shadowRadius;
  sunLight.shadow.camera.right = shadowRadius;
  sunLight.shadow.camera.top = shadowRadius;
  sunLight.shadow.camera.bottom = -shadowRadius;
  sunLight.shadow.bias = -0.00025;
  sunLight.shadow.normalBias = 0.020;
  sunLight.shadow.camera.layers.enable(SHADOW_PROXY_LAYER);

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

  function applyHdriToScene(cached, themeName, cfg) {
    scene.environment = cached.envMap;
    scene.environmentIntensity = cfg.envIntensity;
    if (themeName === 'garage') {
      scene.background = new THREE.Color(cfg.skyFallback);
      scene.backgroundBlurriness = 0;
    } else {
      scene.background = cached.rawTex;
      // Softened painterly sky so photographic HDRI clouds unify with stylized meshes.
      scene.backgroundBlurriness = 0.042;
      scene.backgroundIntensity = themeName === 'desert' ? 0.96 : 0.94;
    }
  }

  function applyTheme(themeName = 'countryside') {
    const cfg = ENVIRONMENT_THEMES[themeName] || ENVIRONMENT_THEMES.countryside;
    activeTheme = cfg;
    activeThemeName = themeName;

    const cached = getOrBuildPmrem(cfg.hdriKey);
    if (cached) {
      applyHdriToScene(cached, themeName, cfg);
    } else {
      scene.environment = null;
      scene.background = new THREE.Color(cfg.skyFallback);
      if (assetManager?.loadHdri) {
        assetManager
          .loadHdri(cfg.hdriKey)
          .then(() => {
            if (activeThemeName !== themeName) return;
            const loaded = getOrBuildPmrem(cfg.hdriKey);
            if (loaded) applyHdriToScene(loaded, themeName, cfg);
          })
          .catch(() => {});
      }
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

  /**
   * Resolves once the theme's HDRI is loaded and applied (environment map built). Shader warm-up
   * waits for this: a map that arrives later changes every material's program and recompiles them.
   */
  function whenThemeReady(themeName = activeThemeName) {
    const cfg = ENVIRONMENT_THEMES[themeName] || ENVIRONMENT_THEMES.countryside;
    if (envMapCache.has(cfg.hdriKey) || !assetManager?.loadHdri) return Promise.resolve();
    return assetManager
      .loadHdri(cfg.hdriKey)
      .then(() => {
        if (activeThemeName !== themeName) return;
        const loaded = getOrBuildPmrem(cfg.hdriKey);
        if (loaded) applyHdriToScene(loaded, themeName, cfg);
      })
      .catch(() => {});
  }

  function updateShadowTarget(pos) {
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
    whenThemeReady,
    updateShadowTarget,
    dispose
  };
}
