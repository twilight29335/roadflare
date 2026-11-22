import * as THREE from 'three';

/**
 * Distant stylized horizon mountain range + drifting CC0 low-poly clouds
 * so the world never terminates in an empty flat plane.
 */
export function buildHorizonBackdrop(sampledTrack, trackDef, assetManager) {
  const group = new THREE.Group();
  group.name = 'HorizonBackdropGroup';

  const cx = (sampledTrack.bounds.minX + sampledTrack.bounds.maxX) * 0.5;
  const cz = (sampledTrack.bounds.minZ + sampledTrack.bounds.maxZ) * 0.5;
  const trackSpan = Math.max(
    sampledTrack.bounds.maxX - sampledTrack.bounds.minX,
    sampledTrack.bounds.maxZ - sampledTrack.bounds.minZ
  );
  const innerRadius = Math.max(460, trackSpan * 0.68);
  const outerRadius = innerRadius + 240;

  // 1. Distant Mountain Silhouette Ring (single draw call)
  const radialSegs = 84;
  const positions = [];
  const colors = [];
  const indices = [];

  const isMountain = trackDef.theme === 'mountain';
  const baseCol = new THREE.Color(isMountain ? 0x5c768e : 0x6f94a8);
  const peakCol = new THREE.Color(isMountain ? 0xdbeafe : 0x9ab8cf);
  const lowCol = new THREE.Color(isMountain ? 0x456054 : 0x5d8262);
  const tmpCol = new THREE.Color();

  for (let i = 0; i <= radialSegs; i++) {
    const a = (i / radialSegs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    const h =
      (Math.sin(a * 5 + 0.4) * 0.5 + 0.5) * (isMountain ? 155 : 95) +
      (Math.sin(a * 11 - 1.2) * 0.5 + 0.5) * (isMountain ? 75 : 42) +
      (Math.cos(a * 19 + 2.1) * 0.5 + 0.5) * 28 +
      25;

    const baseY = sampledTrack.bounds.minY - 22;

    positions.push(cx + ca * innerRadius, baseY, cz + sa * innerRadius);
    colors.push(lowCol.r, lowCol.g, lowCol.b);

    const midR = innerRadius + 95;
    positions.push(cx + ca * midR, baseY + h, cz + sa * midR);
    tmpCol.copy(baseCol).lerp(peakCol, THREE.MathUtils.clamp((h - 40) / 160, 0, 1));
    colors.push(tmpCol.r, tmpCol.g, tmpCol.b);

    positions.push(cx + ca * outerRadius, baseY - 10, cz + sa * outerRadius);
    colors.push(baseCol.r, baseCol.g, baseCol.b);

    if (i < radialSegs) {
      const b = i * 3;
      const n = (i + 1) * 3;
      indices.push(b + 0, b + 1, n + 0, b + 1, n + 1, n + 0);
      indices.push(b + 1, b + 2, n + 1, b + 2, n + 2, n + 1);
    }
  }

  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  ringGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ringGeo.setIndex(indices);
  ringGeo.computeVertexNormals();

  const ringMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.name = 'DistantMountainRing';
  group.add(ringMesh);

  // 2. Drifting Stylized Sky Clouds (Kenney cloud.glb)
  const cloudGltf = assetManager?.getModel('cloud');
  const cloudAnchors = [];
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'DriftingClouds';

  if (cloudGltf) {
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + (i % 3) * 0.25;
      const dist = 160 + ((i * 83) % 420);
      const clone = cloudGltf.scene.clone(true);
      const sx = 12 + (i % 5) * 4.5;
      const sy = 5 + (i % 3) * 2.2;
      const sz = 10 + ((i * 3) % 5) * 3.8;
      clone.scale.set(sx, sy, sz);
      clone.position.set(
        cx + Math.cos(ang) * dist,
        sampledTrack.bounds.maxY + 95 + (i % 4) * 18,
        cz + Math.sin(ang) * dist
      );
      clone.rotation.y = ang;
      clone.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = false;
          c.receiveShadow = false;
          c.material = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.9,
            metalness: 0.0,
            fog: true
          });
        }
      });
      cloudGroup.add(clone);
      cloudAnchors.push({ mesh: clone, speed: 1.5 + (i % 4) * 0.6 });
    }
    group.add(cloudGroup);
  }

  function update(dt) {
    for (let i = 0; i < cloudAnchors.length; i++) {
      const c = cloudAnchors[i];
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > cx + outerRadius) {
        c.mesh.position.x = cx - outerRadius;
      }
    }
  }

  return { group, update };
}
