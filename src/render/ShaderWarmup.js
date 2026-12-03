import * as THREE from 'three';
import { createLogger } from '../core/Logger.js';

const log = createLogger('ShaderWarmup');

const ENV_READY_TIMEOUT_MS = 6000;
const SHADER_WARMUP_TIMEOUT_MS = 4000;
const waitAtMost = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

/**
 * Pre-compiles race shaders and pre-uploads textures & geometry behind the loading curtain (`B-01`),
 * preventing mid-race GPU stalls on first sight of scenery/shadow casters.
 */
export function createShaderWarmup({ renderer, scene, camera, envController, postFx, raceScene }) {
  // Shader variants depend on the bound render target: with PostFX on, the scene is drawn into a
  // half-float buffer (linear output, no tone mapping), so compile against a matching target.
  let warmupTarget = null;
  let inFlightCompile = null;

  async function waitIdle() {
    if (inFlightCompile) {
      try {
        await inFlightCompile;
      } catch {
        // Ignore stale warmup errors
      }
    }
  }

  async function warmUpRaceShaders(themeName) {
    if (!renderer?.compileAsync) return;
    await waitIdle();
    await waitAtMost(envController.whenThemeReady(themeName), ENV_READY_TIMEOUT_MS);
    const prevTarget = renderer.getRenderTarget();
    try {
      if (postFx?.isEnabled()) {
        warmupTarget ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
        renderer.setRenderTarget(warmupTarget);
      } else {
        renderer.setRenderTarget(null);
      }
      raceScene.setVisible(true);
      const compiling = Promise.resolve(renderer.compileAsync(scene, camera)).catch(() => {});
      inFlightCompile = compiling;
      raceScene.setVisible(false);
      renderer.setRenderTarget(prevTarget);
      await waitAtMost(compiling, SHADER_WARMUP_TIMEOUT_MS);
    } catch (err) {
      renderer.setRenderTarget(prevTarget);
      log.warn('Shader warm-up failed:', err);
    } finally {
      inFlightCompile = null;
    }
  }

  function uploadSceneTextures(root = scene) {
    const textures = new Set();
    const collect = (value) => {
      if (value?.isTexture && !value.isRenderTargetTexture) textures.add(value);
    };
    root.traverse((obj) => {
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) {
        for (const key in m) collect(m[key]);
        if (m.uniforms) for (const key in m.uniforms) collect(m.uniforms[key]?.value);
      }
    });
    for (const tex of textures) renderer.initTexture(tex);
  }

  function uploadSceneGeometry(root = scene) {
    if (!warmupTarget) return;
    const unculled = [];
    root.traverse((obj) => {
      if (obj.frustumCulled && (obj.isMesh || obj.isPoints || obj.isLine)) {
        obj.frustumCulled = false;
        unculled.push(obj);
      }
    });
    const prevTarget = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = true;
    renderer.setRenderTarget(warmupTarget);
    renderer.render(root, camera);
    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    for (const obj of unculled) obj.frustumCulled = true;
  }

  function dispose() {
    if (warmupTarget) {
      warmupTarget.dispose();
      warmupTarget = null;
    }
  }

  return {
    warmUpRaceShaders,
    waitIdle,
    uploadSceneTextures,
    uploadSceneGeometry,
    dispose
  };
}
