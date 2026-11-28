import * as THREE from 'three';

/**
 * Unified Low-End-Friendly WebGLRenderer with resolution scale support and bounded 60 Hz loop.
 */
export const RENDER_PROFILE = Object.freeze({
  profileName: 'ROADFLARE_Stylized_Daytime_v2',
  maxPixelRatio: 1.5,
  targetDrawCalls: 250,
  hardCapDrawCalls: 300,
  shadowMapSize: 1024,
  maxDeltaSeconds: 0.05,
  fixedStepSeconds: 1 / 60,
  maxSubStepsPerFrame: 4
});

// Objects on this layer are drawn only by the sun's shadow camera, never by the main camera.
export const SHADOW_PROXY_LAYER = 1;

export function createRenderer(containerElement, { resolutionScale = 1.0 } = {}) {
  const renderer = new THREE.WebGLRenderer({
    antialias: false, // Handled by SMAAEffect in PostFX (or crisp DPR)
    powerPreference: 'high-performance',
    stencil: false,
    depth: true
  });

  let currentResScale = THREE.MathUtils.clamp(resolutionScale, 0.5, 1.0);

  function applySize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, RENDER_PROFILE.maxPixelRatio) * currentResScale;
    renderer.setPixelRatio(Math.max(0.5, dpr));
    renderer.setSize(w, h);
    return { width: w, height: h, dpr };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  applySize();

  if (containerElement) {
    containerElement.appendChild(renderer.domElement);
  }

  return {
    renderer,
    applySize,
    setResolutionScale(scale) {
      currentResScale = THREE.MathUtils.clamp(scale, 0.5, 1.0);
      return applySize();
    },
    getResolutionScale: () => currentResScale,
    getMaxAnisotropy: () => Math.min(8, renderer.capabilities.getMaxAnisotropy())
  };
}
