import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  SMAAEffect,
  SMAAPreset,
  VignetteEffect,
  ToneMappingEffect,
  ToneMappingMode,
  HueSaturationEffect,
  BrightnessContrastEffect
} from 'postprocessing';

/**
 * Lightweight single-merged-pass PostFX pipeline (`postprocessing`).
 * Combines SMAA, selective mipmap bloom (emissive brake lights/nitro/glints),
 * subtle vignette, and ACES Filmic tone mapping into ONE EffectPass.
 */
export function createPostFX({ renderer, scene, camera, enabled = true }) {
  let isEnabled = Boolean(enabled);

  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: 0
  });

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const smaaEffect = new SMAAEffect({
    preset: SMAAPreset.MEDIUM
  });

  const bloomEffect = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: 1.12,
    luminanceSmoothing: 0.24,
    intensity: 0.36,
    radius: 0.52
  });

  const vignetteEffect = new VignetteEffect({
    eskil: false,
    offset: 0.36,
    darkness: 0.24
  });

  const toneMappingEffect = new ToneMappingEffect({
    mode: ToneMappingMode.ACES_FILMIC
  });

  // One shared grade for every track: slightly less saturation and a touch more contrast,
  // so the bright low-poly scenery sits closer to the photo skies and glossy cars.
  const saturationEffect = new HueSaturationEffect({ saturation: -0.12 });
  const contrastEffect = new BrightnessContrastEffect({ contrast: 0.07 });

  const effectPass = new EffectPass(
    camera,
    smaaEffect,
    bloomEffect,
    vignetteEffect,
    toneMappingEffect,
    saturationEffect,
    contrastEffect
  );
  composer.addPass(effectPass);

  function syncRendererToneMapping() {
    // Avoid double tone-mapping when EffectComposer's ToneMappingEffect is active
    renderer.toneMapping = isEnabled ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  }
  syncRendererToneMapping();

  function setEnabled(flag) {
    isEnabled = Boolean(flag);
    syncRendererToneMapping();
  }

  function setSize(width, height) {
    composer.setSize(width, height, false);
  }

  let targetBoost = 0;
  let currentBoost = 0;

  function render(deltaSec) {
    const dt = Math.min(0.1, Math.max(0, deltaSec || 1 / 60));
    currentBoost += (targetBoost - currentBoost) * (1 - Math.exp(-8.5 * dt));
    bloomEffect.intensity = 0.36 + currentBoost * 0.34;
    vignetteEffect.darkness = 0.24 + currentBoost * 0.16;

    renderer.info.reset();
    renderer.info.autoReset = false;
    if (isEnabled) {
      composer.render(deltaSec);
    } else {
      renderer.render(scene, camera);
    }
  }

  function setNitroBoostVisual(boostRatio) {
    targetBoost = THREE.MathUtils.clamp(boostRatio, 0, 1);
  }

  function dispose() {
    composer.dispose();
  }

  return {
    render,
    setSize,
    setEnabled,
    isEnabled: () => isEnabled,
    setNitroBoostVisual,
    dispose
  };
}
