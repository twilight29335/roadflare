import * as THREE from 'three';

/**
 * Single Unified Low-End-Compatible Graphics Profile (`AGENT_RULES.md` §9, `PROJECT_BRIEF.md` §9).
 * No multi-tier (LOW / MEDIUM / HIGH / AUTO) preset menu is used; all engineering budget is
 * invested in one vibrant daytime visual profile optimized for integrated GPUs and standard PCs.
 */
export const UNIFIED_GRAPHICS_PROFILE = Object.freeze({
  profileName: 'KESTREL_Unified_Daytime_LowEndCompatible_v1',
  maxPixelRatio: 1.5,
  targetDrawCalls: 150,
  hardCapDrawCalls: 200,
  targetStandardFps: 55,
  floorLowEndFps: 30,
  targetP95FrameTimeMs: 20.0,
  floorLowEndP95FrameTimeMs: 33.3,
  maxDirectionalShadowMapSize: 1024, // <= 2048x2048 cap; 1024x1024 keeps integrated GPU fill-rate fast
  maxTextureDimension: 1024,
  maxVisiblePropInstances: 2500,
  maxDeltaSeconds: 0.05,             // 50 ms clamp prevents tab-switch physics jumps
  fixedStepSeconds: 1 / 60,          // 60 Hz deterministic simulation step
  maxSubStepsPerFrame: 4,
  skyHorizonColor: 0x8cc7fa,
  skyZenithColor: 0xdff1ff,
  groundBounceColor: 0x5d724e,
  sunColor: 0xfff5e0,
  fogNearMeters: 110,
  fogFarMeters: 330,
  cameraFarMeters: 350
});

// Module-scoped scratch vector for zero-allocation shadow camera tracking
const _scratchSunOffset = new THREE.Vector3(38, 64, -42);

/**
 * Creates the WebGLRenderer configured strictly for the Single Unified Graphics Profile.
 */
export function createUnifiedRenderer(containerElement) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
    depth: true
  });

  const cappedPixelRatio = Math.min(
    window.devicePixelRatio || 1,
    UNIFIED_GRAPHICS_PROFILE.maxPixelRatio
  );
  renderer.setPixelRatio(cappedPixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  if (containerElement) {
    containerElement.appendChild(renderer.domElement);
  }

  return renderer;
}

/**
 * Creates the daytime scene, horizon-matched distance fog, perspective camera,
 * hemisphere ambient fill, and single directional sunlight shadow caster.
 */
export function createDaytimeSceneAndLights() {
  const scene = new THREE.Scene();
  scene.name = 'KestrelDaytimeScene';
  scene.background = new THREE.Color(UNIFIED_GRAPHICS_PROFILE.skyHorizonColor);
  scene.fog = new THREE.Fog(
    UNIFIED_GRAPHICS_PROFILE.skyHorizonColor,
    UNIFIED_GRAPHICS_PROFILE.fogNearMeters,
    UNIFIED_GRAPHICS_PROFILE.fogFarMeters
  );

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.15,
    UNIFIED_GRAPHICS_PROFILE.cameraFarMeters
  );
  camera.name = 'MainChaseCamera';

  // 1. Daytime Sky/Ground Hemisphere Ambient Fill
  const hemiLight = new THREE.HemisphereLight(
    UNIFIED_GRAPHICS_PROFILE.skyZenithColor,
    UNIFIED_GRAPHICS_PROFILE.groundBounceColor,
    0.92
  );
  hemiLight.position.set(0, 80, 0);
  hemiLight.name = 'DaytimeHemisphereLight';
  scene.add(hemiLight);

  // 2. Single Directional Sunlight with Tight Frustum Shadow Map (<= 1024x1024)
  const sunLight = new THREE.DirectionalLight(UNIFIED_GRAPHICS_PROFILE.sunColor, 1.65);
  sunLight.name = 'DaytimeSunLight';
  sunLight.position.copy(_scratchSunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = UNIFIED_GRAPHICS_PROFILE.maxDirectionalShadowMapSize;
  sunLight.shadow.mapSize.height = UNIFIED_GRAPHICS_PROFILE.maxDirectionalShadowMapSize;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 160;

  const shadowRadius = 36;
  sunLight.shadow.camera.left = -shadowRadius;
  sunLight.shadow.camera.right = shadowRadius;
  sunLight.shadow.camera.top = shadowRadius;
  sunLight.shadow.camera.bottom = -shadowRadius;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.015;

  scene.add(sunLight);
  scene.add(sunLight.target);

  return {
    scene,
    camera,
    hemiLight,
    sunLight
  };
}

/**
 * Updates the single directional shadow frustum to follow a target world position
 * without allocating any objects per frame.
 */
export function updateDirectionalShadowFollow(sunLight, targetPosition) {
  sunLight.target.position.set(targetPosition.x, targetPosition.y, targetPosition.z);
  sunLight.position.set(
    targetPosition.x + _scratchSunOffset.x,
    targetPosition.y + _scratchSunOffset.y,
    targetPosition.z + _scratchSunOffset.z
  );
}

/**
 * Attaches clean viewport resize handling (tested at 1366x768, 1920x1080, and arbitrary sizes).
 */
export function attachViewportResizeHandler(renderer, camera, onResizeCallback = null) {
  function applyResize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const cappedDpr = Math.min(
      window.devicePixelRatio || 1,
      UNIFIED_GRAPHICS_PROFILE.maxPixelRatio
    );
    renderer.setPixelRatio(cappedDpr);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (typeof onResizeCallback === 'function') {
      onResizeCallback(width, height, cappedDpr);
    }
  }

  window.addEventListener('resize', applyResize);
  applyResize();

  return {
    applyResize,
    dispose() {
      window.removeEventListener('resize', applyResize);
    }
  };
}

/**
 * Creates a zero-allocation fixed/bounded timestep update loop (`AGENT_RULES.md` §9.2.4).
 * Clamps raw delta time to `maxDeltaSeconds` (50 ms) so tab switching never causes physics spikes.
 */
export function createBoundedLoop({ onFixedStep, onFrameRender }) {
  let running = false;
  let rafId = 0;
  let lastTimestampMs = 0;
  let accumulator = 0;

  const fixedDt = UNIFIED_GRAPHICS_PROFILE.fixedStepSeconds;
  const maxDt = UNIFIED_GRAPHICS_PROFILE.maxDeltaSeconds;
  const maxSubSteps = UNIFIED_GRAPHICS_PROFILE.maxSubStepsPerFrame;

  function tick(nowMs) {
    if (!running) {
      return;
    }
    rafId = requestAnimationFrame(tick);

    if (lastTimestampMs === 0) {
      lastTimestampMs = nowMs;
    }

    const rawDeltaSeconds = Math.max(0, (nowMs - lastTimestampMs) * 0.001);
    lastTimestampMs = nowMs;

    // Clamp delta to prevent tab-switch physics explosions
    const clampedDeltaSeconds = Math.min(rawDeltaSeconds, maxDt);
    accumulator += clampedDeltaSeconds;

    let subSteps = 0;
    while (accumulator >= fixedDt && subSteps < maxSubSteps) {
      if (typeof onFixedStep === 'function') {
        onFixedStep(fixedDt);
      }
      accumulator -= fixedDt;
      subSteps++;
    }

    // Prevent spiral of death if frame took longer than maxSubSteps * fixedDt
    if (subSteps === maxSubSteps) {
      accumulator = 0;
    }

    const alpha = accumulator / fixedDt;
    if (typeof onFrameRender === 'function') {
      onFrameRender(clampedDeltaSeconds, rawDeltaSeconds, alpha);
    }
  }

  // Reset clock smoothly when returning from a backgrounded browser tab
  function onVisibilityChange() {
    if (document.visibilityState === 'visible') {
      lastTimestampMs = performance.now();
      accumulator = 0;
    }
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastTimestampMs = performance.now();
      accumulator = 0;
      document.addEventListener('visibilitychange', onVisibilityChange);
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}
