import * as THREE from 'three';

const _box = new THREE.Box3();
const _center = new THREE.Vector3();

/**
 * Inspects a cloned Kenney Car Kit GLTF scene, locates its 4 wheel nodes
 * (`wheel_frontLeft`, `wheel_frontRight`, `wheel_backLeft`, `wheel_backRight`),
 * re-centers each wheel mesh's baked vertices around its true axle centroid,
 * and mounts it inside `steerPivot -> spinPivot` so front steering & spinning work accurately.
 */
export function rigCarWheels(carRoot) {
  const wheelNodes = [];

  carRoot.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();
    if (n.includes('wheel_')) {
      wheelNodes.push(obj);
    }
  });

  const rigged = {
    frontSteerPivots: [],
    allSpinPivots: [],
    rearWheelLocalPositions: [],
    wheelRadiusModelSpace: 0.3
  };

  if (wheelNodes.length === 0) {
    return rigged;
  }

  // Ensure world matrices are fresh before measuring local centers
  carRoot.updateMatrixWorld(true);

  for (const node of wheelNodes) {
    const lower = node.name.toLowerCase();
    const isFront = lower.includes('front');

    // Compute wheel bounding box in parent space
    _box.setFromObject(node);
    if (_box.isEmpty()) continue;

    // Convert world-space box center back into node's parent local space
    _box.getCenter(_center);
    const parent = node.parent;
    if (!parent) continue;

    parent.worldToLocal(_center);

    const worldSize = new THREE.Vector3();
    _box.getSize(worldSize);
    const radius = Math.max(0.18, worldSize.y * 0.5);
    rigged.wheelRadiusModelSpace = radius;

    // Build steerPivot (for front wheels) -> spinPivot -> re-centered wheel mesh
    const steerPivot = new THREE.Group();
    steerPivot.name = `${node.name}_SteerPivot`;
    steerPivot.position.copy(_center);

    const spinPivot = new THREE.Group();
    spinPivot.name = `${node.name}_SpinPivot`;
    steerPivot.add(spinPivot);

    // Move node inside spinPivot and offset by -center so its axle is at (0,0,0)!
    parent.add(steerPivot);
    spinPivot.add(node);
    node.position.sub(_center);

    rigged.allSpinPivots.push(spinPivot);
    if (isFront) {
      rigged.frontSteerPivots.push(steerPivot);
    } else {
      rigged.rearWheelLocalPositions.push(_center.clone());
    }
  }

  return rigged;
}
