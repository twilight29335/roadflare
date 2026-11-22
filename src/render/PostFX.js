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
  ToneMappingMode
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
    luminanceThreshold: 0.94,
    luminanceSmoothing: 0.28,
    intensity: 0.45,
    radius: 0.55
  });

  const vignetteEffect = new VignetteEffect({
    eskil: false,
    offset: 0.34,
    darkness: 0.32
  });

  const toneMappingEffect = new ToneMappingEffect({
    mode: ToneMappingMode.ACES_FILMIC
  });

  const effectPass = new EffectPass(
    camera,
    smaaEffect,
    bloomEffect,
    vignetteEffect,
    toneMappingEffect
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

  function render(deltaSec) {
    renderer.info.reset();
    renderer.info.autoReset = false;
    if (isEnabled) {
      composer.render(deltaSec);
    } else {
      renderer.render(scene, camera);
    }
  }

  function setNitroBoostVisual(boostRatio) {
    // Subtly punch bloom & vignette when boosting
    bloomEffect.intensity = 0.45 + boostRatio * 0.35;
    vignetteEffect.darkness = 0.32 + boostRatio * 0.16;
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
