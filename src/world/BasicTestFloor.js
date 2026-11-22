import * as THREE from 'three';

/**
 * Phase 3 & 4 Test Track & Reference Corridor (`PHASE_PROMPTS.md` Phase 3 & Phase 4).
 *
 * Provides:
 * - Daytime countryside terrain base (`Y = 0.00 m`)
 * - Anti-Z-fighting raised asphalt test track (`Y = +0.03 m`, width `10.0 m`) with gravel shoulders
 * - Dashed centerline markings (`Y = +0.038 m`) and white asphalt edge lines
 * - Visible batched `THREE.InstancedMesh` roadside guardrails & posts placed at the exact collision
 *   boundary offset (`±(widthMeters / 2 + boundaryOffsetMeters) = ±5.75 m`) so scraping a barrier
 *   visually matches the forgiving boundary slide response
 * - Reference samples, checkpoints, and AI waypoint preview hooks conforming to `ROAD_DATA_SPEC.md`
 */
export function createBasicTestFloor() {
  const group = new THREE.Group();
  group.name = 'BasicTestFloorGroup';

  // 1. Daytime Grass Terrain Base Plane (Y = 0.00 m)
  const terrainGeo = new THREE.PlaneGeometry(700, 700, 1, 1);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x4f7c3f,
    roughness: 0.92,
    metalness: 0.02
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.name = 'TerrainBasePlane';
  group.add(terrainMesh);

  // 2. Reference Spline Curve along -Z with High-Speed Sweep & Technical S-Bend (~265 m)
  const controlPoints = [
    new THREE.Vector3(0, 0, 18),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -55),
    new THREE.Vector3(16, 0, -110),
    new THREE.Vector3(24, 0, -155),
    new THREE.Vector3(2, 0, -200),
    new THREE.Vector3(-4, 0, -248)
  ];
  const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', 0.5);
  const totalLengthMeters = curve.getLength();

  const widthMeters = 10.0;
  const shoulderWidthMeters = 1.25;
  const boundaryOffsetMeters = 0.75;
  const spacingMeters = 1.5;
  const sampleCount = Math.max(2, Math.round(totalLengthMeters / spacingMeters));
  const worldUp = new THREE.Vector3(0, 1, 0);

  const samples = [];
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const position = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

    samples.push({
      index: i,
      u,
      position,
      tangent,
      right,
      up,
      distanceMeters: u * totalLengthMeters,
      curvature: 0.0,
      widthMeters,
      shoulderWidthMeters,
      boundaryOffsetMeters,
      districtId: 'countryside',
      roadId: 'test-corridor-01'
    });
  }

  // Compute signed horizontal curvature from adjacent tangents
  for (let i = 1; i < samples.length - 1; i++) {
    const prevT = samples[i - 1].tangent;
    const nextT = samples[i + 1].tangent;
    const ds = Math.max(0.1, samples[i + 1].distanceMeters - samples[i - 1].distanceMeters);
    const crossY = prevT.z * nextT.x - prevT.x * nextT.z;
    const dotXZ = THREE.MathUtils.clamp(prevT.x * nextT.x + prevT.z * nextT.z, -1, 1);
    const dAngle = Math.atan2(crossY, dotXZ);
    samples[i].curvature = dAngle / ds;
  }

  // 3. Build Anti-Z-Fighting Asphalt Surface (+0.03 m) & Sloped Shoulder Skirts (-0.02 m outer tuck)
  const asphaltPositions = [];
  const asphaltNormals = [];
  const asphaltUvs = [];
  const asphaltIndices = [];

  const shoulderPositions = [];
  const shoulderNormals = [];
  const shoulderIndices = [];

  const roadYOffset = 0.03;
  const skirtOuterY = -0.02;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const halfW = s.widthMeters * 0.5;
    const outerW = halfW + s.shoulderWidthMeters;

    const leftEdge = new THREE.Vector3()
      .copy(s.position)
      .addScaledVector(s.right, -halfW);
    leftEdge.y += roadYOffset;

    const rightEdge = new THREE.Vector3()
      .copy(s.position)
      .addScaledVector(s.right, halfW);
    rightEdge.y += roadYOffset;

    const leftSkirt = new THREE.Vector3()
      .copy(s.position)
      .addScaledVector(s.right, -outerW);
    leftSkirt.y += skirtOuterY;

    const rightSkirt = new THREE.Vector3()
      .copy(s.position)
      .addScaledVector(s.right, outerW);
    rightSkirt.y += skirtOuterY;

    asphaltPositions.push(leftEdge.x, leftEdge.y, leftEdge.z);
    asphaltPositions.push(rightEdge.x, rightEdge.y, rightEdge.z);
    asphaltNormals.push(0, 1, 0, 0, 1, 0);
    const vCoord = s.distanceMeters / 10.0;
    asphaltUvs.push(0, vCoord, 1, vCoord);

    shoulderPositions.push(
      leftSkirt.x,
      leftSkirt.y,
      leftSkirt.z,
      leftEdge.x,
      leftEdge.y,
      leftEdge.z,
      rightEdge.x,
      rightEdge.y,
      rightEdge.z,
      rightSkirt.x,
      rightSkirt.y,
      rightSkirt.z
    );
    shoulderNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);

    if (i < samples.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      asphaltIndices.push(a, b, c, b, d, c);

      const sb = i * 4;
      shoulderIndices.push(sb + 0, sb + 1, sb + 4, sb + 1, sb + 5, sb + 4);
      shoulderIndices.push(sb + 2, sb + 3, sb + 6, sb + 3, sb + 7, sb + 6);
    }
  }

  const asphaltGeo = new THREE.BufferGeometry();
  asphaltGeo.setAttribute('position', new THREE.Float32BufferAttribute(asphaltPositions, 3));
  asphaltGeo.setAttribute('normal', new THREE.Float32BufferAttribute(asphaltNormals, 3));
  asphaltGeo.setAttribute('uv', new THREE.Float32BufferAttribute(asphaltUvs, 2));
  asphaltGeo.setIndex(asphaltIndices);

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f3a,
    roughness: 0.84,
    metalness: 0.06
  });
  const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphaltMesh.receiveShadow = true;
  asphaltMesh.name = 'TestCorridorAsphaltMesh';
  group.add(asphaltMesh);

  const shoulderGeo = new THREE.BufferGeometry();
  shoulderGeo.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPositions, 3));
  shoulderGeo.setAttribute('normal', new THREE.Float32BufferAttribute(shoulderNormals, 3));
  shoulderGeo.setIndex(shoulderIndices);

  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x7b7462,
    roughness: 0.94,
    metalness: 0.02
  });
  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  shoulderMesh.name = 'TestCorridorShoulderSkirts';
  group.add(shoulderMesh);

  // 4. Batched Dashed Centerline Markings (+0.038 m with polygonOffset)
  const dashGeo = new THREE.BoxGeometry(0.18, 0.008, 2.4);
  const dashMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const dashSamples = samples.filter((_, idx) => idx % 4 === 0 && idx < samples.length - 1);
  const dashInstanced = new THREE.InstancedMesh(dashGeo, dashMat, dashSamples.length);
  dashInstanced.name = 'TestCorridorCenterlineDashes';
  const dummy = new THREE.Object3D();
  const forwardNegZ = new THREE.Vector3(0, 0, -1);
  const rotQuat = new THREE.Quaternion();

  dashSamples.forEach((s, i) => {
    dummy.position.copy(s.position);
    dummy.position.y += 0.038;
    rotQuat.setFromUnitVectors(forwardNegZ, s.tangent);
    dummy.quaternion.copy(rotQuat);
    dummy.updateMatrix();
    dashInstanced.setMatrixAt(i, dummy.matrix);
  });
  dashInstanced.instanceMatrix.needsUpdate = true;
  group.add(dashInstanced);

  // 5. Batched `InstancedMesh` Roadside Guardrails Aligned with Collision Boundary (±5.75 m)
  const railSamples = samples.filter((_, idx) => idx % 2 === 0 && idx < samples.length - 1);
  const railBeamGeo = new THREE.BoxGeometry(0.14, 0.24, 3.05);
  const railBeamMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.55,
    roughness: 0.35
  });
  const railInstanced = new THREE.InstancedMesh(railBeamGeo, railBeamMat, railSamples.length * 2);
  railInstanced.name = 'TestCorridorGuardrailBeams';
  railInstanced.castShadow = true;

  const postGeo = new THREE.BoxGeometry(0.16, 0.65, 0.16);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.3,
    roughness: 0.7
  });
  const postInstanced = new THREE.InstancedMesh(postGeo, postMat, railSamples.length * 2);
  postInstanced.name = 'TestCorridorGuardrailPosts';

  const barrierLatOffset = widthMeters * 0.5 + boundaryOffsetMeters + 0.07;
  let instanceIdx = 0;
  railSamples.forEach((s) => {
    rotQuat.setFromUnitVectors(forwardNegZ, s.tangent);

    // Left barrier
    dummy.position.copy(s.position).addScaledVector(s.right, -barrierLatOffset);
    dummy.position.y += 0.48;
    dummy.quaternion.copy(rotQuat);
    dummy.updateMatrix();
    railInstanced.setMatrixAt(instanceIdx, dummy.matrix);

    dummy.position.y = s.position.y + 0.32;
    dummy.updateMatrix();
    postInstanced.setMatrixAt(instanceIdx, dummy.matrix);
    instanceIdx++;

    // Right barrier
    dummy.position.copy(s.position).addScaledVector(s.right, barrierLatOffset);
    dummy.position.y += 0.48;
    dummy.quaternion.copy(rotQuat);
    dummy.updateMatrix();
    railInstanced.setMatrixAt(instanceIdx, dummy.matrix);

    dummy.position.y = s.position.y + 0.32;
    dummy.updateMatrix();
    postInstanced.setMatrixAt(instanceIdx, dummy.matrix);
    instanceIdx++;
  });
  railInstanced.instanceMatrix.needsUpdate = true;
  postInstanced.instanceMatrix.needsUpdate = true;
  group.add(railInstanced);
  group.add(postInstanced);

  // 6. Reference Checkpoints & AI Waypoints for Debug Hooks
  const checkpointFractions = [0.07, 0.36, 0.66, 0.93];
  const checkpoints = checkpointFractions.map((frac, orderIndex) => {
    const idx = Math.min(samples.length - 1, Math.round(frac * (samples.length - 1)));
    const s = samples[idx];
    return {
      id: `cp-${orderIndex}`,
      orderIndex,
      distanceMeters: Number(s.distanceMeters.toFixed(1)),
      position: s.position.clone(),
      tangent: s.tangent.clone(),
      right: s.right.clone(),
      gateWidthMeters: s.widthMeters + s.shoulderWidthMeters * 2,
      isStart: orderIndex === 0,
      isFinish: orderIndex === checkpointFractions.length - 1
    };
  });

  const aiWaypoints = samples
    .filter((_, idx) => idx % 2 === 0)
    .map((s) => ({
      sampleIndex: s.index,
      distanceMeters: s.distanceMeters,
      position: s.position.clone(),
      tangent: s.tangent.clone(),
      right: s.right.clone(),
      curvature: s.curvature,
      leftLaneTarget: s.position.clone().addScaledVector(s.right, -2.1),
      rightLaneTarget: s.position.clone().addScaledVector(s.right, 2.1)
    }));

  return {
    group,
    roadData: {
      roadId: 'test-corridor-01',
      routeName: 'Phase 4 Arcade Vehicle & Boundary Slide Test Track',
      totalLengthMeters,
      widthMeters,
      shoulderWidthMeters,
      boundaryOffsetMeters,
      samples,
      checkpoints,
      aiWaypoints
    }
  };
}
