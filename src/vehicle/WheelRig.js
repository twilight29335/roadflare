import * as THREE from 'three';

const _box = new THREE.Box3();
const _center = new THREE.Vector3();

/**
 * Finds wheel nodes across Kenney, Quaternius, and Poly Pizza supercar GLBs,
 * re-centers each wheel around its true axle centroid, and mounts it inside
 * `steerPivot -> spinPivot` for front-wheel steering & rolling spin.
 */
export function rigCarWheels(carRoot) {
  const wheelNodes = [];

  carRoot.traverse((obj) => {
    // Skip child sub-meshes if parent wheel group is already collected
    if (obj.parent && wheelNodes.includes(obj.parent)) return;
    const n = (obj.name || '').toLowerCase();
    const isWheelGroup =
      n.includes('wheel_') ||
      n.includes('_wheel') ||
      n.includes('wheels') ||
      /^wheel00[1-4]$/.test(n);

    if (isWheelGroup) {
      wheelNodes.push(obj);
    }
  });

  const rigged = {
    frontSteerPivots: [],
    allSpinPivots: [],
    rearWheelLocalPositions: [],
    wheelRadiusModelSpace: 0.34
  };

  if (wheelNodes.length === 0) {
    return rigged;
  }

  carRoot.updateMatrixWorld(true);

  for (const node of wheelNodes) {
    const lower = node.name.toLowerCase();

    _box.setFromObject(node);
    if (_box.isEmpty()) continue;

    _box.getCenter(_center);
    const parent = node.parent;
    if (!parent) continue;

    parent.worldToLocal(_center);

    // Determine front vs rear by node name OR Z coordinate (+Z is front before Math.PI yaw)
    const isFront =
      lower.includes('front') ||
      lower.includes('fl_') ||
      lower.includes('fr_') ||
      lower.includes('_fl') ||
      lower.includes('_fr') ||
      (!lower.includes('back') && !lower.includes('rl_') && !lower.includes('rr_') && _center.z > 0.1);

    const worldSize = new THREE.Vector3();
    _box.getSize(worldSize);
    const radius = Math.max(0.18, worldSize.y * 0.5);
    rigged.wheelRadiusModelSpace = radius;

    const steerPivot = new THREE.Group();
    steerPivot.name = `${node.name}_SteerPivot`;
    steerPivot.position.copy(_center);

    const spinPivot = new THREE.Group();
    spinPivot.name = `${node.name}_SpinPivot`;
    steerPivot.add(spinPivot);

    parent.add(steerPivot);
    spinPivot.add(node);
    node.position.sub(_center);

    rigged.allSpinPivots.push(spinPivot);
    if (isFront && !lower.includes('backwheels')) {
      rigged.frontSteerPivots.push(steerPivot);
    } else {
      rigged.rearWheelLocalPositions.push(_center.clone());
    }
  }

  return rigged;
}
