import * as THREE from 'three';

/**
 * Sleek motorsport showroom turntable stage used for Main Menu & Garage scenes.
 */
export function createGarageStage({ assetManager } = {}) {
  const group = new THREE.Group();
  group.name = 'GarageShowroomStage';

  const concreteDiff = assetManager?.getTexture('concrete-diff');
  const concreteRough = assetManager?.getTexture('concrete-rough');

  // Wide dark studio floor
  const floorGeo = new THREE.CircleGeometry(42, 48);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1a2234,
    map: concreteDiff || null,
    roughnessMap: concreteRough || null,
    roughness: 0.42,
    metalness: 0.35
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.14;
  floor.receiveShadow = true;
  group.add(floor);

  // Rotating brushed-slate circular turntable plinth
  const plinthGeo = new THREE.CylinderGeometry(3.8, 4.15, 0.14, 48);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x263145,
    roughness: 0.28,
    metalness: 0.6
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -0.07;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Subtle glowing amber-orange motorsport ring around the plinth (blooms nicely!)
  const ringGeo = new THREE.TorusGeometry(3.84, 0.04, 10, 64);
  ringGeo.rotateX(Math.PI * 0.5);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xff6a2b,
    emissive: 0xff5a1f,
    emissiveIntensity: 1.9,
    roughness: 0.2
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.01;
  group.add(ring);

  // Overhead studio softbox light strips (adds sleek reflections on the car hood/glass!)
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdbeafe,
    emissiveIntensity: 2.2,
    roughness: 0.1
  });
  for (const offsetX of [-3.2, 0, 3.2]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 7.5), stripMat);
    strip.position.set(offsetX, 6.2, 0);
    group.add(strip);
  }

  // Rim accent light pointing at car from back-left
  const rimLight = new THREE.PointLight(0x38bdf8, 18, 22, 1.8);
  rimLight.position.set(-5.5, 3.2, -5.5);
  group.add(rimLight);

  const warmKey = new THREE.PointLight(0xffb27d, 14, 22, 1.8);
  warmKey.position.set(5.5, 3.4, 5.2);
  group.add(warmKey);

  // Anchor where the showcase car sits
  const turntableMount = new THREE.Group();
  turntableMount.name = 'GarageTurntableMount';
  group.add(turntableMount);

  return {
    group,
    turntableMount
  };
}
