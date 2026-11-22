import * as THREE from 'three';
import { createProceduralCar, CAR_LIVERIES } from './ProceduralCar.js';

/**
 * Per-asset normalization metadata registry (`AGENT_RULES.md` §5, `ASSET_CREDITS.md` §2).
 * Every correction (yaw, scale, pivot offset) is applied strictly inside `CarVisualRoot`
 * so `CarPhysicsRoot` always operates in canonical metric space:
 *   1 unit = 1 meter, World Up = +Y, Vehicle Forward = local -Z, ground contact at Y = 0.
 */
export const ASSET_NORMALIZATION_REGISTRY = {
  'procedural-sports-car': {
    modelKey: 'procedural-sports-car',
    sourceType: 'procedural',
    nativeForwardAxis: '-Z',
    yawCorrectionRad: 0.0,
    scaleFactor: 1.0,
    pivotOffsetMeters: [0.0, 0.0, 0.0],
    expectedDimensionsMeters: { width: 1.90, height: 1.38, length: 4.50 },
    licenseVerified: true
  }
};

const FORWARD_AXIS_TO_YAW_RAD = {
  '-Z': 0.0,
  '+Z': Math.PI,
  '+X': Math.PI * 0.5,
  '-X': -Math.PI * 0.5
};

// Module-scoped scratch objects for zero-allocation bounds measurement
const _scratchBox = new THREE.Box3();
const _scratchSize = new THREE.Vector3();
const _scratchCenter = new THREE.Vector3();

/**
 * Normalizes an arbitrary imported 3D model scene strictly inside an isolated normalization node
 * beneath `CarVisualRoot`, aligning its forward axis to `-Z`, scaling to metric dimensions,
 * centering laterally/longitudinally between axles, and planting its lowest tire point at `Y = 0`.
 */
export function normalizeModelInsideVisualRoot(modelObject3D, metadata = {}) {
  const normHolder = new THREE.Group();
  normHolder.name = 'NormalizedAssetContainer';

  const yawRad =
    typeof metadata.yawCorrectionRad === 'number'
      ? metadata.yawCorrectionRad
      : FORWARD_AXIS_TO_YAW_RAD[metadata.nativeForwardAxis || '-Z'] || 0.0;

  const scaleFactor = typeof metadata.scaleFactor === 'number' ? metadata.scaleFactor : 1.0;

  modelObject3D.rotation.y = yawRad;
  modelObject3D.scale.setScalar(scaleFactor);
  normHolder.add(modelObject3D);

  if (Array.isArray(metadata.pivotOffsetMeters) && metadata.pivotOffsetMeters.length === 3) {
    modelObject3D.position.set(
      metadata.pivotOffsetMeters[0],
      metadata.pivotOffsetMeters[1],
      metadata.pivotOffsetMeters[2]
    );
  } else if (metadata.autoCenterAndGround) {
    normHolder.updateMatrixWorld(true);
    _scratchBox.setFromObject(modelObject3D);
    _scratchBox.getCenter(_scratchCenter);
    modelObject3D.position.x -= _scratchCenter.x;
    modelObject3D.position.z -= _scratchCenter.z;
    modelObject3D.position.y -= _scratchBox.min.y;
  }

  normHolder.updateMatrixWorld(true);
  return normHolder;
}

/**
 * Builds the canonical vehicle wrapper (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar | ImportedModel`).
 *
 * Hierarchy Contract (`AGENT_RULES.md` §5, `PROJECT_BRIEF.md` §7):
 * - `CarPhysicsRoot`: owns world position, heading yaw, velocity, and collision bounds.
 *                     Centered on vehicle centerline (X=0), halfway between axles (Z=0), at ground level (Y=0).
 *                     Forward direction is local -Z (0, 0, -1).
 * - `CarVisualRoot`:  child of `CarPhysicsRoot`; owns asset-specific scale/pivot/yaw normalization
 *                     PLUS dynamic visual body roll, pitch, wheel steering yaw, wheel rolling spin,
 *                     brake taillight glow, and nitro exhaust flare.
 */
export function createCarVehicleWrapper(options = {}) {
  const liveryKey = options.liveryKey || 'player';
  const livery = CAR_LIVERIES[liveryKey] || CAR_LIVERIES.player;
  const modelKey = options.modelKey || 'procedural-sports-car';
  const normalizationMeta =
    options.normalizationMetadata ||
    ASSET_NORMALIZATION_REGISTRY[modelKey] ||
    ASSET_NORMALIZATION_REGISTRY['procedural-sports-car'];

  // 1. Physics / Gameplay Root (Canonical World Transform Node)
  const carPhysicsRoot = new THREE.Group();
  carPhysicsRoot.name = 'CarPhysicsRoot';

  // 2. Visual Wrapper Node (Asset Normalization + Dynamic Visual Feedback)
  const carVisualRoot = new THREE.Group();
  carVisualRoot.name = 'CarVisualRoot';
  carPhysicsRoot.add(carVisualRoot);

  // 3. Instantiate Procedural Sports Car Fallback (or wrap an optional verified imported model)
  // Note: When `options.importedModel` is provided, `normalizeModelInsideVisualRoot` applies
  // `yawCorrectionRad`, `scaleFactor`, and `pivotOffsetMeters` once inside `CarVisualRoot`.
  let modelNode;
  if (options.importedModel) {
    modelNode = normalizeModelInsideVisualRoot(options.importedModel, normalizationMeta);
  } else {
    carVisualRoot.rotation.y = normalizationMeta.yawCorrectionRad || 0.0;
    carVisualRoot.scale.setScalar(normalizationMeta.scaleFactor || 1.0);
    if (Array.isArray(normalizationMeta.pivotOffsetMeters)) {
      carVisualRoot.position.set(
        normalizationMeta.pivotOffsetMeters[0] || 0,
        normalizationMeta.pivotOffsetMeters[1] || 0,
        normalizationMeta.pivotOffsetMeters[2] || 0
      );
    }
    modelNode = createProceduralCar({ livery });
  }

  carVisualRoot.add(modelNode);

  const parts = modelNode.userData?.parts || null;

  // Dynamic visual state (zero per-frame heap allocation)
  const visualState = {
    steerAngleRad: 0.0,
    wheelSpinRad: 0.0,
    rollAngleRad: 0.0,
    pitchAngleRad: 0.0,
    brakeIntensity: 0.0,
    nitroIntensity: 0.0,
    frontWheelRadiusMeters: 0.35
  };

  /**
   * Updates visual-only suspension tilt, wheel steering yaw, wheel spin, brake lights, and nitro flame.
   * Zero object allocations inside this method so it is safe to call every frame in the update loop.
   */
  function setVisualDynamics(params = {}) {
    if (typeof params.steerAngleRad === 'number') {
      visualState.steerAngleRad = params.steerAngleRad;
    }
    if (typeof params.wheelSpinRad === 'number') {
      visualState.wheelSpinRad = params.wheelSpinRad;
    }
    if (typeof params.rollAngleRad === 'number') {
      visualState.rollAngleRad = params.rollAngleRad;
    }
    if (typeof params.pitchAngleRad === 'number') {
      visualState.pitchAngleRad = params.pitchAngleRad;
    }
    if (typeof params.brakeIntensity === 'number') {
      visualState.brakeIntensity = THREE.MathUtils.clamp(params.brakeIntensity, 0, 1);
    }
    if (typeof params.nitroIntensity === 'number') {
      visualState.nitroIntensity = THREE.MathUtils.clamp(params.nitroIntensity, 0, 1);
    }

    if (parts) {
      // A. Chassis suspension body roll (around Z) and pitch (around X: negative pitch = nose dive on braking)
      parts.chassisTiltGroup.rotation.z = visualState.rollAngleRad;
      parts.chassisTiltGroup.rotation.x = visualState.pitchAngleRad;

      // B. Front-wheel steering yaw around local +Y (positive steerAngleRad turns front wheels left)
      parts.frontLeftWheelSteer.rotation.y = visualState.steerAngleRad;
      parts.frontRightWheelSteer.rotation.y = visualState.steerAngleRad;

      // C. Continuous 4-wheel rolling rotation around local X
      parts.frontLeftWheelSpin.rotation.x = visualState.wheelSpinRad;
      parts.frontRightWheelSpin.rotation.x = visualState.wheelSpinRad;
      parts.rearLeftWheelSpin.rotation.x = visualState.wheelSpinRad;
      parts.rearRightWheelSpin.rotation.x = visualState.wheelSpinRad;

      // D. Emissive taillight glow under braking
      parts.taillightMaterial.emissiveIntensity = 0.75 + visualState.brakeIntensity * 2.45;

      // E. Nitro exhaust flare visibility and scale
      const nitroActive = visualState.nitroIntensity > 0.02;
      parts.leftNitroFlame.visible = nitroActive;
      parts.rightNitroFlame.visible = nitroActive;
      if (nitroActive) {
        const s = 0.65 + visualState.nitroIntensity * 0.65;
        parts.leftNitroFlame.scale.set(1.0, s, 1.0);
        parts.rightNitroFlame.scale.set(1.0, s, 1.0);
        parts.nitroFlameMaterial.opacity = 0.45 + visualState.nitroIntensity * 0.45;
      } else {
        parts.leftNitroFlame.scale.set(0.01, 0.01, 0.01);
        parts.rightNitroFlame.scale.set(0.01, 0.01, 0.01);
        parts.nitroFlameMaterial.opacity = 0.0;
      }
    } else {
      // Fallback if an imported model without separated sub-parts is attached
      carVisualRoot.rotation.z = visualState.rollAngleRad;
      carVisualRoot.rotation.x = visualState.pitchAngleRad;
    }
  }

  /**
   * Advances wheel rolling spin angle from signed forward travel distance along local -Z.
   * Moving forward (+distance along -Z) rotates wheels by -distance / radius around +X.
   */
  function advanceWheelSpin(signedForwardDistanceMeters) {
    visualState.wheelSpinRad -= signedForwardDistanceMeters / visualState.frontWheelRadiusMeters;
    if (parts) {
      parts.frontLeftWheelSpin.rotation.x = visualState.wheelSpinRad;
      parts.frontRightWheelSpin.rotation.x = visualState.wheelSpinRad;
      parts.rearLeftWheelSpin.rotation.x = visualState.wheelSpinRad;
      parts.rearRightWheelSpin.rotation.x = visualState.wheelSpinRad;
    }
  }

  /**
   * Measures the vehicle's actual world/local bounding box in meters to verify canonical dimensions
   * (~4.50 m length × 1.90 m width × 1.38 m height) and ground contact (minY = 0.00 m).
   */
  function measureBounds() {
    // Save current dynamic visual state so bounds are measured in neutral rest pose
    const savedSteer = visualState.steerAngleRad;
    const savedSpin = visualState.wheelSpinRad;
    const savedRoll = visualState.rollAngleRad;
    const savedPitch = visualState.pitchAngleRad;
    const savedNitro = visualState.nitroIntensity;

    setVisualDynamics({
      steerAngleRad: 0,
      wheelSpinRad: 0,
      rollAngleRad: 0,
      pitchAngleRad: 0,
      nitroIntensity: 0
    });

    carPhysicsRoot.updateMatrixWorld(true);
    _scratchBox.setFromObject(carVisualRoot);
    _scratchBox.getSize(_scratchSize);
    _scratchBox.getCenter(_scratchCenter);

    const report = {
      widthMeters: Number(_scratchSize.x.toFixed(2)),
      heightMeters: Number(_scratchSize.y.toFixed(2)),
      lengthMeters: Number(_scratchSize.z.toFixed(2)),
      minX: Number(_scratchBox.min.x.toFixed(3)),
      maxX: Number(_scratchBox.max.x.toFixed(3)),
      minY: Number(_scratchBox.min.y.toFixed(3)),
      maxY: Number(_scratchBox.max.y.toFixed(3)),
      minZ: Number(_scratchBox.min.z.toFixed(3)),
      maxZ: Number(_scratchBox.max.z.toFixed(3)),
      centerX: Number(_scratchCenter.x.toFixed(3)),
      centerZ: Number(_scratchCenter.z.toFixed(3)),
      forwardAxis: '-Z (0, 0, -1)',
      upAxis: '+Y (0, 1, 0)',
      hierarchyPath: `${carPhysicsRoot.name} -> ${carVisualRoot.name} -> ${modelNode.name}`
    };

    // Restore dynamic pose
    setVisualDynamics({
      steerAngleRad: savedSteer,
      wheelSpinRad: savedSpin,
      rollAngleRad: savedRoll,
      pitchAngleRad: savedPitch,
      nitroIntensity: savedNitro
    });

    return report;
  }

  // Expose metadata on CarPhysicsRoot for easy inspection
  carPhysicsRoot.userData = {
    wrapperType: 'HORIZON_CanonicalCarWrapper',
    modelKey,
    liveryId: livery.id,
    liveryName: livery.name,
    normalizationMeta
  };

  return {
    carPhysicsRoot,
    carVisualRoot,
    modelNode,
    visualState,
    setVisualDynamics,
    advanceWheelSpin,
    measureBounds
  };
}
