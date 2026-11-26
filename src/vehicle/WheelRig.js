import * as THREE from 'three';

const _box = new THREE.Box3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();

/**
 * Finds wheel nodes across all Poly Pizza / Quaternius / Kenney vehicle GLBs,
 * computes each wheel's true axle centroid in canonical `carVisualRoot` space
 * (-Z forward, +X right, +Y up), and mounts it inside canonical `steerPivot -> spinPivot`.
 */
export function rigCarWheels(normHolder, carVisualRoot, { wheelNodeNames = null } = {}) {
  const explicitNames = Array.isArray(wheelNodeNames) && wheelNodeNames.length > 0
    ? new Set(wheelNodeNames)
    : null;
  const wheelNodes = [];

  normHolder.traverse((obj) => {
    // Skip child sub-meshes if parent wheel group is already collected
    if (obj.parent && wheelNodes.includes(obj.parent)) return;
    const rawName = obj.name || '';
    const n = rawName.toLowerCase();

    if (explicitNames) {
      if (explicitNames.has(rawName)) {
        wheelNodes.push(obj);
      }
      return;
    }

    if (n.includes('spare')) return;

    const isWheelGroup =
      n.includes('wheel') ||
      n.includes('tire') ||
      /^circle(\.?\d+)?$/.test(n) ||
      /^mesh[3567][\s_]*model$/.test(n);

    if (isWheelGroup) {
      wheelNodes.push(obj);
    }
  });

  const rigged = {
    frontSteerPivots: [],
    allSpinPivots: [],
    rearWheelLocalPositions: [],
    wheelRadiusMeters: 0.35
  };

  if (wheelNodes.length === 0) {
    return rigged;
  }

  carVisualRoot.updateMatrixWorld(true);

  let radiusSum = 0;
  let radiusCount = 0;

  for (const node of wheelNodes) {
    const lower = (node.name || '').toLowerCase();

    _box.setFromObject(node);
    if (_box.isEmpty()) continue;

    _box.getCenter(_center);
    _box.getSize(_size);
    carVisualRoot.worldToLocal(_center);

    // In canonical carVisualRoot space, -Z is forward and +Z is rear
    const explicitlyRear =
      lower.includes('back') ||
      lower.includes('rear') ||
      lower.includes('rl_') ||
      lower.includes('rr_') ||
      lower.includes('_rl') ||
      lower.includes('_rr');
    const explicitlyFront =
      lower.includes('front') ||
      lower.includes('fl_') ||
      lower.includes('fr_') ||
      lower.includes('_fl') ||
      lower.includes('_fr');
    const isFront = explicitlyFront || (!explicitlyRear && _center.z < -0.1);

    const radius = Math.max(0.22, _size.y * 0.5);
    radiusSum += radius;
    radiusCount++;

    const steerPivot = new THREE.Group();
    steerPivot.name = `${node.name}_SteerPivot`;
    steerPivot.position.copy(_center);

    const spinPivot = new THREE.Group();
    spinPivot.name = `${node.name}_SpinPivot`;
    steerPivot.add(spinPivot);

    carVisualRoot.add(steerPivot);
    spinPivot.updateMatrixWorld(true);
    spinPivot.attach(node);

    rigged.allSpinPivots.push(spinPivot);
    if (isFront && !lower.includes('backwheels')) {
      rigged.frontSteerPivots.push(steerPivot);
    } else {
      rigged.rearWheelLocalPositions.push(_center.clone());
    }
  }

  if (radiusCount > 0) {
    rigged.wheelRadiusMeters = radiusSum / radiusCount;
  }

  return rigged;
}
