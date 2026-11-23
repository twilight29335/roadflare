import * as THREE from 'three';
import { CAR_CATALOG, PAINT_BY_ID } from './CarCatalog.js';
import { rigCarWheels } from './WheelRig.js';
import { createProceduralCar, getContactShadowTexture } from './ProceduralCar.js';

const _box = new THREE.Box3();
const _center = new THREE.Vector3();

/**
 * Builds a normalized supercar/vehicle hierarchy (`CarPhysicsRoot -> CarVisualRoot -> GLTF/GLB`)
 * with:
 * - Exact centering in X/Z and ground contact at Y = 0.00 m
 * - Glossy automotive clearcoat paint swapping (for Garage & AI liveries)
 * - Tinted reflective glass + emissive headlights & dynamic brake lights (bloom in PostFX)
 * - Rigged front-steering & spinning wheels
 * - Grounding contact shadow quad + twin nitro exhaust flames
 */
export function buildCarEntity({
  carId = 'apex-v12',
  paintId = 'crimson',
  overrideColorHex = null,
  overrideModelKey = null,
  assetManager = null
} = {}) {
  const spec = CAR_CATALOG[carId] || CAR_CATALOG['apex-v12'];
  const paintHex = overrideColorHex ?? (PAINT_BY_ID[paintId]?.hex ?? 0xe62937);
  const modelKey = overrideModelKey || spec.modelKey;

  const carPhysicsRoot = new THREE.Group();
  carPhysicsRoot.name = `CarPhysicsRoot_${carId}`;

  const carVisualRoot = new THREE.Group();
  carVisualRoot.name = `CarVisualRoot_${carId}`;
  carPhysicsRoot.add(carVisualRoot);

  // Under-car contact shadow quad
  const blobTex = assetManager?.getTexture('sprite-shadow') || getContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(2.65, 5.15);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.y = 0.03;
  contactShadowMesh.renderOrder = 1;
  carPhysicsRoot.add(contactShadowMesh);

  // Twin Nitro Exhaust Cones (at canonical rear +Z)
  const nitroMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flameGeo = new THREE.ConeGeometry(0.13, 1.25, 8);
  flameGeo.rotateX(Math.PI * 0.5);
  const nitroLeft = new THREE.Mesh(flameGeo, nitroMat);
  const nitroRight = new THREE.Mesh(flameGeo, nitroMat);
  nitroLeft.position.set(-0.38, 0.34, 2.5);
  nitroRight.position.set(0.38, 0.34, 2.5);
  nitroLeft.visible = false;
  nitroRight.visible = false;
  carVisualRoot.add(nitroLeft, nitroRight);

  const paintMaterials = [];
  const brakeMaterials = [];
  let wheelRig = { frontSteerPivots: [], allSpinPivots: [], rearWheelLocalPositions: [] };
  let proceduralFallback = null;
  let wheelSpinAccum = 0;

  const gltf = assetManager?.getModel(modelKey);

  if (gltf?.scene) {
    const model = gltf.scene.clone(true);

    model.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;

      // Ensure every mesh has valid normals (prevents NaN in MeshPhysicalMaterial + Bloom!)
      if (child.geometry && !child.geometry.attributes.normal) {
        child.geometry.computeVertexNormals();
      }

      const matName = (child.material?.name || '').toLowerCase();
      const origMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const cloned = origMat ? origMat.clone() : new THREE.MeshStandardMaterial({ color: paintHex });

      // Match paintable body materials across Poly Pizza supercars, pickups, SUVs & Kenney kits
      const isPaint =
        matName.includes('bodysg') ||
        matName === 'body' ||
        matName === 'bodywork' ||
        matName === 'body_paint' ||
        matName === 'chasis' ||
        matName === 'chasis_none' ||
        matName === 'frontcolor' ||
        matName === 'texture' ||
        matName === 'white' ||
        (matName.startsWith('paint') && !matName.includes('yellow'));

      const isGlass =
        matName.includes('glass') ||
        matName.includes('window');

      const isBrakeLight =
        matName.includes('lightback') ||
        matName.includes('taillight') ||
        matName.includes('tailight') ||
        matName.includes('brakelight') ||
        matName.includes('back_lights') ||
        matName.includes('redlight');

      const isHeadLight =
        matName.includes('lightfront') ||
        matName.includes('headlight') ||
        matName.includes('front_lights') ||
        matName === 'light' ||
        matName.includes('emission');

      if (isPaint) {
        const hasDiffuseTex = Boolean(origMat?.map);
        const glossy = new THREE.MeshPhysicalMaterial({
          color: hasDiffuseTex ? 0xffffff : paintHex,
          map: origMat?.map || null,
          metalness: hasDiffuseTex ? 0.25 : 0.42,
          roughness: hasDiffuseTex ? 0.24 : 0.19,
          clearcoat: 0.92,
          clearcoatRoughness: 0.10
        });
        child.material = glossy;
        if (!hasDiffuseTex) {
          paintMaterials.push(glossy);
        } else {
          // Still allow subtle tinting on textured body shells in Garage
          glossy.color.setHex(paintHex).lerp(new THREE.Color(0xffffff), 0.35);
          paintMaterials.push(glossy);
        }
      } else if (isGlass) {
        child.material = new THREE.MeshPhysicalMaterial({
          color: 0x0b1322,
          metalness: 0.25,
          roughness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04
        });
      } else if (isBrakeLight) {
        cloned.color.setHex(0xff1e2d);
        cloned.emissive = new THREE.Color(0xe11d48);
        cloned.emissiveIntensity = 0.85;
        cloned.roughness = 0.2;
        child.material = cloned;
        brakeMaterials.push(cloned);
      } else if (isHeadLight) {
        cloned.color.setHex(0xffffff);
        cloned.emissive = new THREE.Color(0xfffbeb);
        cloned.emissiveIntensity = 1.7;
        cloned.roughness = 0.15;
        child.material = cloned;
      } else if (matName.includes('rim') || matName.includes('metal')) {
        cloned.metalness = 0.78;
        cloned.roughness = 0.25;
        child.material = cloned;
      } else if (matName.includes('tire') || matName.includes('wheel') || matName.includes('plastic') || matName.includes('black')) {
        cloned.roughness = 0.85;
        cloned.metalness = 0.06;
        child.material = cloned;
      } else {
        child.material = cloned;
      }
    });

    // Rig wheels BEFORE applying parent yaw/scale
    wheelRig = rigCarWheels(model);

    const normHolder = new THREE.Group();
    normHolder.name = 'NormalizedModelHolder';
    normHolder.rotation.y = spec.yawCorrectionRad ?? Math.PI;
    normHolder.scale.setScalar(spec.scaleFactor ?? 1.0);
    normHolder.add(model);

    // Center X and Z cleanly at (0,0) AND snap minY cleanly to 0.00 m!
    normHolder.updateMatrixWorld(true);
    _box.setFromObject(normHolder);
    if (!_box.isEmpty()) {
      _box.getCenter(_center);
      normHolder.position.x -= _center.x;
      normHolder.position.z -= _center.z;
      normHolder.position.y -= _box.min.y;
    }

    carVisualRoot.add(normHolder);
  } else {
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
    carVisualRoot.rotation.z = THREE.MathUtils.clamp(bodyRollRad, -0.14, 0.14);
    carVisualRoot.rotation.x = THREE.MathUtils.clamp(bodyPitchRad, -0.09, 0.09);

    if (proceduralFallback) {
      proceduralFallback.setWheelSteer(steerAngleRad);
      proceduralFallback.spinWheels(forwardSpeedMps * dt);
      proceduralFallback.setBrakeIntensity(brakeIntensity);
      proceduralFallback.setNitroIntensity(nitroIntensity);
      return;
    }

    const wheelR = (wheelRig.wheelRadiusModelSpace || 0.34) * (spec.scaleFactor ?? 1.0);
    wheelSpinAccum += (forwardSpeedMps * dt) / Math.max(0.22, wheelR);

    for (let i = 0; i < wheelRig.allSpinPivots.length; i++) {
      wheelRig.allSpinPivots[i].rotation.x = wheelSpinAccum;
    }
    for (let i = 0; i < wheelRig.frontSteerPivots.length; i++) {
      wheelRig.frontSteerPivots[i].rotation.y = steerAngleRad;
    }

    const emissiveBoost = 0.75 + THREE.MathUtils.clamp(brakeIntensity, 0, 1) * 3.6;
    for (let i = 0; i < brakeMaterials.length; i++) {
      brakeMaterials[i].emissiveIntensity = emissiveBoost;
    }

    const showNitro = nitroIntensity > 0.05;
    nitroLeft.visible = showNitro;
    nitroRight.visible = showNitro;
    if (showNitro) {
      const flicker = 0.85 + Math.random() * 0.4;
      const len = (0.8 + nitroIntensity * 0.95) * flicker;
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
