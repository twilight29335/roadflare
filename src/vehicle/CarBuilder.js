import * as THREE from 'three';
import { CAR_CATALOG, PAINT_BY_ID } from './CarCatalog.js';
import { rigCarWheels } from './WheelRig.js';
import { createProceduralCar, getContactShadowTexture } from './ProceduralCar.js';

const _box = new THREE.Box3();

/**
 * Builds a normalized vehicle hierarchy (`CarPhysicsRoot -> CarVisualRoot -> Kenney GLTF`)
 * with:
 * - Strict canonical axes: 1 unit = 1 m, +Y up, -Z forward, minY = 0.00 m
 * - Dynamic metallic clearcoat paint swapping (for Garage & AI liveries)
 * - Emissive headlights + dynamic brake lights that glow & bloom in PostFX
 * - Rigged front-steering & spinning wheels
 * - Grounding contact shadow quad + nitro twin exhaust flames
 */
export function buildCarEntity({
  carId = 'apex-gt',
  paintId = 'crimson',
  overrideColorHex = null,
  overrideModelKey = null,
  assetManager = null
} = {}) {
  const spec = CAR_CATALOG[carId] || CAR_CATALOG['apex-gt'];
  const paintHex = overrideColorHex ?? (PAINT_BY_ID[paintId]?.hex ?? 0xe62937);
  const modelKey = overrideModelKey || spec.modelKey;

  const carPhysicsRoot = new THREE.Group();
  carPhysicsRoot.name = `CarPhysicsRoot_${carId}`;

  const carVisualRoot = new THREE.Group();
  carVisualRoot.name = `CarVisualRoot_${carId}`;
  carPhysicsRoot.add(carVisualRoot);

  // Under-car contact shadow quad (always grounds the vehicle cleanly)
  const blobTex = assetManager?.getTexture('sprite-shadow') || getContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(2.75, 4.95);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.y = 0.035;
  contactShadowMesh.renderOrder = 1;
  carPhysicsRoot.add(contactShadowMesh);

  // Twin Nitro Exhaust Cones (placed at canonical rear +Z in CarVisualRoot)
  const nitroMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flameGeo = new THREE.ConeGeometry(0.14, 1.15, 8);
  flameGeo.rotateX(Math.PI * 0.5); // Tip points toward +Z (behind car)
  const nitroLeft = new THREE.Mesh(flameGeo, nitroMat);
  const nitroRight = new THREE.Mesh(flameGeo, nitroMat);
  nitroLeft.position.set(-0.42, 0.34, 2.55);
  nitroRight.position.set(0.42, 0.34, 2.55);
  nitroLeft.visible = false;
  nitroRight.visible = false;
  carVisualRoot.add(nitroLeft, nitroRight);

  let paintMaterials = [];
  let brakeMaterials = [];
  let wheelRig = { frontSteerPivots: [], allSpinPivots: [], rearWheelLocalPositions: [] };
  let proceduralFallback = null;
  let wheelSpinAccum = 0;

  const gltf = assetManager?.getModel(modelKey);

  if (gltf?.scene) {
    const model = gltf.scene.clone(true);

    // Clone materials per car instance so paint & brake light changes never bleed across cars
    model.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;

      const matName = (child.material?.name || '').toLowerCase();
      const origMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const cloned = origMat ? origMat.clone() : new THREE.MeshStandardMaterial({ color: paintHex });

      // Identify body paint, glass, headlights, taillights, and tires
      if (matName.startsWith('paint') && !matName.includes('yellow') || (matName.startsWith('paint') && modelKey !== 'car-race' && modelKey !== 'car-future')) {
        // Primary paintable body shell — give it crisp glossy automotive sheen!
        const glossy = new THREE.MeshPhysicalMaterial({
          color: paintHex,
          metalness: 0.35,
          roughness: 0.24,
          clearcoat: 0.85,
          clearcoatRoughness: 0.14
        });
        child.material = glossy;
        paintMaterials.push(glossy);
      } else if (matName.includes('window')) {
        child.material = new THREE.MeshPhysicalMaterial({
          color: 0x0f172a,
          metalness: 0.25,
          roughness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05
        });
      } else if (matName.includes('lightback')) {
        cloned.color.setHex(0xef4444);
        cloned.emissive = new THREE.Color(0xdc2626);
        cloned.emissiveIntensity = 0.65;
        cloned.roughness = 0.2;
        child.material = cloned;
        brakeMaterials.push(cloned);
      } else if (matName.includes('lightfront')) {
        cloned.color.setHex(0xffffff);
        cloned.emissive = new THREE.Color(0xfff7ed);
        cloned.emissiveIntensity = 1.6;
        cloned.roughness = 0.15;
        child.material = cloned;
      } else if (matName.includes('cartire') || matName.includes('plastic')) {
        cloned.roughness = 0.82;
        cloned.metalness = 0.08;
        child.material = cloned;
      } else {
        child.material = cloned;
      }
    });

    // If a car (like race-car) only matched 'paintRed' and skipped accent yellow, ensure we got paintMaterials
    if (paintMaterials.length === 0) {
      model.traverse((child) => {
        if (!child.isMesh) return;
        const n = (child.material?.name || '').toLowerCase();
        if (n.startsWith('paint')) {
          const glossy = new THREE.MeshPhysicalMaterial({
            color: paintHex,
            metalness: 0.35,
            roughness: 0.24,
            clearcoat: 0.85,
            clearcoatRoughness: 0.14
          });
          child.material = glossy;
          paintMaterials.push(glossy);
        }
      });
    }

    // Rig wheels BEFORE applying parent yaw/scale so local wheel bounding boxes are axis-aligned!
    wheelRig = rigCarWheels(model);

    // Apply normalization transform strictly inside a holder under CarVisualRoot
    const normHolder = new THREE.Group();
    normHolder.name = 'NormalizedModelHolder';
    normHolder.rotation.y = spec.yawCorrectionRad ?? Math.PI;
    normHolder.scale.setScalar(spec.scaleFactor ?? 1.65);
    normHolder.add(model);

    // Snap minY cleanly to 0.00 m
    normHolder.updateMatrixWorld(true);
    _box.setFromObject(normHolder);
    if (Number.isFinite(_box.min.y)) {
      normHolder.position.y -= _box.min.y;
    }

    carVisualRoot.add(normHolder);
  } else {
    // Graceful emergency fallback to procedural sports car
    proceduralFallback = createProceduralCar({ liveryKey: 'player' });
    carVisualRoot.add(proceduralFallback.root);
  }

  function setPaintColor(hex) {
    for (const m of paintMaterials) {
      m.color.setHex(hex);
    }
  }

  function setPose(x, y, z, yawRad, pitchRad = 0, rollRad = 0) {
    carPhysicsRoot.position.set(x, y, z);
    carPhysicsRoot.rotation.set(pitchRad, yawRad, rollRad, 'YXZ');
  }

  function applyVisualFeedback({
    steerAngleRad = 0,
    forwardSpeedMps = 0,
    dt = 1 / 60,
    bodyRollRad = 0,
    bodyPitchRad = 0,
    brakeIntensity = 0,
    nitroIntensity = 0
  }) {
    // Suspension roll & pitch on CarVisualRoot
    carVisualRoot.rotation.z = THREE.MathUtils.clamp(bodyRollRad, -0.14, 0.14);
    carVisualRoot.rotation.x = THREE.MathUtils.clamp(bodyPitchRad, -0.09, 0.09);

    if (proceduralFallback) {
      proceduralFallback.setWheelSteer(steerAngleRad);
      proceduralFallback.spinWheels(forwardSpeedMps * dt);
      proceduralFallback.setBrakeIntensity(brakeIntensity);
      proceduralFallback.setNitroIntensity(nitroIntensity);
      return;
    }

    // Because Kenney model inside normHolder is rotated by Math.PI (facing -Z),
    // wheel forward spin and front steer sign are aligned in model local space:
    const wheelR = (wheelRig.wheelRadiusModelSpace || 0.3) * (spec.scaleFactor ?? 1.65);
    wheelSpinAccum += (forwardSpeedMps * dt) / Math.max(0.2, wheelR);

    for (let i = 0; i < wheelRig.allSpinPivots.length; i++) {
      // Model local +Z is forward -> rolling forward rotates around +X!
      wheelRig.allSpinPivots[i].rotation.x = wheelSpinAccum;
    }
    for (let i = 0; i < wheelRig.frontSteerPivots.length; i++) {
      wheelRig.frontSteerPivots[i].rotation.y = steerAngleRad;
    }

    // Dynamic glowing brake lights (bloom nicely in PostFX when braking!)
    const emissiveBoost = 0.55 + THREE.MathUtils.clamp(brakeIntensity, 0, 1) * 3.4;
    for (let i = 0; i < brakeMaterials.length; i++) {
      brakeMaterials[i].emissiveIntensity = emissiveBoost;
    }

    // Twin nitro flame cones
    const showNitro = nitroIntensity > 0.05;
    nitroLeft.visible = showNitro;
    nitroRight.visible = showNitro;
    if (showNitro) {
      const flicker = 0.85 + Math.random() * 0.4;
      const len = (0.75 + nitroIntensity * 0.9) * flicker;
      nitroLeft.scale.set(1, 1, len);
      nitroRight.scale.set(1, 1, len);
    }
  }

  return {
    carId,
    spec,
    carPhysicsRoot,
    carVisualRoot,
    setPaintColor,
    setPose,
    applyVisualFeedback
  };
}
