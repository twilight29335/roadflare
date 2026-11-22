import * as THREE from 'three';
import { disposeHierarchy } from './WorldDisposal.js';

/**
 * Canonical Countryside + Small-Town World Builder (`PHASE_PROMPTS.md` Phase 5, `ROAD_DATA_SPEC.md` §4).
 *
 * Generates the entire connected two-district world strictly from the shared `roadSampler`
 * route/road samples using `THREE.InstancedMesh` batching to keep draw calls well within
 * the Single Unified Low-End-Compatible Graphics Profile (`<= 150` target / `200` cap).
 */

const _dummy = new THREE.Object3D();
const _forwardNegZ = new THREE.Vector3(0, 0, -1);
const _quat = new THREE.Quaternion();
const _color = new THREE.Color();

export function createHorizonWorldBuilder({ scene }) {
  const worldRoot = new THREE.Group();
  worldRoot.name = 'HorizonWorldRoot';
  scene.add(worldRoot);

  let checkpointGateMeshes = [];

  /**
   * Builds continuous indexed road surface, anti-Z-fighting shoulder skirts (countryside),
   * raised concrete curbs + sidewalks (small-town), and white asphalt edge lines.
   */
  function buildRoadAndShoulderMeshes(samples) {
    const roadGroup = new THREE.Group();
    roadGroup.name = 'CanonicalRoadGeometryGroup';

    const asphaltPos = [];
    const asphaltNorm = [];
    const asphaltUv = [];
    const asphaltIdx = [];

    const edgeStripPos = [];
    const edgeStripNorm = [];
    const edgeStripIdx = [];

    const countryShoulderPos = [];
    const countryShoulderNorm = [];
    const countryShoulderIdx = [];

    const townCurbPos = [];
    const townCurbNorm = [];
    const townCurbIdx = [];

    const roadY = 0.032;
    const edgeLineY = 0.040;
    const skirtTuckY = -0.035;
    const curbTopY = 0.145;
    const sidewalkWidth = 2.6;

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const halfW = s.widthMeters * 0.5;
      const shoulderW = s.shoulderWidthMeters || 1.35;

      const lx = s.position.x - s.right.x * halfW;
      const lz = s.position.z - s.right.z * halfW;
      const rx = s.position.x + s.right.x * halfW;
      const rz = s.position.z + s.right.z * halfW;
      const baseY = s.position.y;

      // 1. Asphalt Road Surface Vertices
      asphaltPos.push(lx, baseY + roadY, lz, rx, baseY + roadY, rz);
      asphaltNorm.push(0, 1, 0, 0, 1, 0);
      const vUv = s.distanceMeters / 10.0;
      asphaltUv.push(0, vUv, 1, vUv);

      // 2. Left & Right White Edge Lines (0.16 m wide each, 4 vertices per sample)
      const elInX = s.position.x - s.right.x * (halfW - 0.12);
      const elInZ = s.position.z - s.right.z * (halfW - 0.12);
      const elOutX = s.position.x - s.right.x * (halfW - 0.28);
      const elOutZ = s.position.z - s.right.z * (halfW - 0.28);

      const erOutX = s.position.x + s.right.x * (halfW - 0.28);
      const erOutZ = s.position.z + s.right.z * (halfW - 0.28);
      const erInX = s.position.x + s.right.x * (halfW - 0.12);
      const erInZ = s.position.z + s.right.z * (halfW - 0.12);

      edgeStripPos.push(
        elInX,
        baseY + edgeLineY,
        elInZ,
        elOutX,
        baseY + edgeLineY,
        elOutZ,
        erOutX,
        baseY + edgeLineY,
        erOutZ,
        erInX,
        baseY + edgeLineY,
        erInZ
      );
      edgeStripNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);

      // 3. Countryside Sloped Gravel Shoulders (4 vertices per sample)
      const lOutCountryX = s.position.x - s.right.x * (halfW + shoulderW);
      const lOutCountryZ = s.position.z - s.right.z * (halfW + shoulderW);
      const rOutCountryX = s.position.x + s.right.x * (halfW + shoulderW);
      const rOutCountryZ = s.position.z + s.right.z * (halfW + shoulderW);

      countryShoulderPos.push(
        lOutCountryX,
        baseY + skirtTuckY,
        lOutCountryZ,
        lx,
        baseY + roadY - 0.003,
        lz,
        rx,
        baseY + roadY - 0.003,
        rz,
        rOutCountryX,
        baseY + skirtTuckY,
        rOutCountryZ
      );
      countryShoulderNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);

      // 4. Small-Town Raised Concrete Curbs & Sidewalks (6 vertices per sample: left outer skirt, left sidewalk outer, left curb inner, right curb inner, right sidewalk outer, right outer skirt)
      const lSwOutX = s.position.x - s.right.x * (halfW + sidewalkWidth);
      const lSwOutZ = s.position.z - s.right.z * (halfW + sidewalkWidth);
      const rSwOutX = s.position.x + s.right.x * (halfW + sidewalkWidth);
      const rSwOutZ = s.position.z + s.right.z * (halfW + sidewalkWidth);

      townCurbPos.push(
        lSwOutX,
        baseY + skirtTuckY,
        lSwOutZ,
        lSwOutX,
        baseY + curbTopY,
        lSwOutZ,
        lx,
        baseY + curbTopY,
        lz,
        rx,
        baseY + curbTopY,
        rz,
        rSwOutX,
        baseY + curbTopY,
        rSwOutZ,
        rSwOutX,
        baseY + skirtTuckY,
        rSwOutZ
      );
      townCurbNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);

      if (i < samples.length - 1) {
        const a = i * 2;
        asphaltIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);

        const eb = i * 4;
        edgeStripIdx.push(eb + 0, eb + 1, eb + 4, eb + 1, eb + 5, eb + 4);
        edgeStripIdx.push(eb + 2, eb + 3, eb + 6, eb + 3, eb + 7, eb + 6);

        const isTown = s.districtId === 'small-town';
        if (!isTown) {
          const sb = i * 4;
          countryShoulderIdx.push(sb + 0, sb + 1, sb + 4, sb + 1, sb + 5, sb + 4);
          countryShoulderIdx.push(sb + 2, sb + 3, sb + 6, sb + 3, sb + 7, sb + 6);
        } else {
          const tb = i * 6;
          // Left sidewalk outer skirt & top
          townCurbIdx.push(tb + 0, tb + 1, tb + 6, tb + 1, tb + 7, tb + 6);
          townCurbIdx.push(tb + 1, tb + 2, tb + 7, tb + 2, tb + 8, tb + 7);
          // Right sidewalk top & outer skirt
          townCurbIdx.push(tb + 3, tb + 4, tb + 9, tb + 4, tb + 10, tb + 9);
          townCurbIdx.push(tb + 4, tb + 5, tb + 10, tb + 5, tb + 11, tb + 10);
        }
      }
    }

    // Asphalt Mesh
    const asphaltGeo = new THREE.BufferGeometry();
    asphaltGeo.setAttribute('position', new THREE.Float32BufferAttribute(asphaltPos, 3));
    asphaltGeo.setAttribute('normal', new THREE.Float32BufferAttribute(asphaltNorm, 3));
    asphaltGeo.setAttribute('uv', new THREE.Float32BufferAttribute(asphaltUv, 2));
    asphaltGeo.setIndex(asphaltIdx);

    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x262b35,
      roughness: 0.84,
      metalness: 0.06
    });
    const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphaltMesh.receiveShadow = true;
    asphaltMesh.name = 'CanonicalRoadAsphaltMesh';
    roadGroup.add(asphaltMesh);

    // Edge Lines Mesh
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeStripPos, 3));
    edgeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(edgeStripNorm, 3));
    edgeGeo.setIndex(edgeStripIdx);

    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
    edgeMesh.name = 'CanonicalRoadEdgeLines';
    roadGroup.add(edgeMesh);

    // Countryside Shoulders Mesh
    const countryShoulderGeo = new THREE.BufferGeometry();
    countryShoulderGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(countryShoulderPos, 3)
    );
    countryShoulderGeo.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(countryShoulderNorm, 3)
    );
    countryShoulderGeo.setIndex(countryShoulderIdx);

    const countryShoulderMat = new THREE.MeshStandardMaterial({
      color: 0x7b735e,
      roughness: 0.94,
      metalness: 0.02
    });
    const countryShoulderMesh = new THREE.Mesh(countryShoulderGeo, countryShoulderMat);
    countryShoulderMesh.receiveShadow = true;
    countryShoulderMesh.name = 'CountrysideShoulderSkirts';
    roadGroup.add(countryShoulderMesh);

    // Small-Town Sidewalks & Curbs Mesh
    const townCurbGeo = new THREE.BufferGeometry();
    townCurbGeo.setAttribute('position', new THREE.Float32BufferAttribute(townCurbPos, 3));
    townCurbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(townCurbNorm, 3));
    townCurbGeo.setIndex(townCurbIdx);

    const townCurbMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.80,
      metalness: 0.05
    });
    const townCurbMesh = new THREE.Mesh(townCurbGeo, townCurbMat);
    townCurbMesh.receiveShadow = true;
    townCurbMesh.name = 'SmallTownCurbsAndSidewalks';
    roadGroup.add(townCurbMesh);

    return roadGroup;
  }

  /**
   * Generates all batched `THREE.InstancedMesh` markings, barriers, wooden fences,
   * curve warning chevrons, countryside hills/trees, and small-town houses/shops/streetlights
   * directly from the shared route samples.
   */
  function buildBatchedDistrictProps(samples) {
    const propsGroup = new THREE.Group();
    propsGroup.name = 'BatchedDistrictPropsGroup';

    // 1. Centerline Dashed Markings
    const dashSamples = samples.filter((_, idx) => idx % 4 === 0 && idx < samples.length - 1);
    const dashGeo = new THREE.BoxGeometry(0.18, 0.008, 2.3);
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashSamples.length);
    dashInst.name = 'InstancedCenterlineDashes';

    dashSamples.forEach((s, i) => {
      _dummy.position.set(s.position.x, s.position.y + 0.041, s.position.z);
      _quat.setFromUnitVectors(_forwardNegZ, s.tangent);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      dashInst.setMatrixAt(i, _dummy.matrix);
    });
    dashInst.instanceMatrix.needsUpdate = true;
    propsGroup.add(dashInst);

    // 2. Roadside Metallic Guardrails along Collision Boundary (Countryside bends & Town turns)
    const railSamples = samples.filter((_, idx) => idx % 2 === 0 && idx < samples.length - 1);
    const railBeamGeo = new THREE.BoxGeometry(0.14, 0.24, 3.05);
    const railBeamMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.52,
      roughness: 0.36
    });
    const railInst = new THREE.InstancedMesh(railBeamGeo, railBeamMat, railSamples.length * 2);
    railInst.name = 'InstancedGuardrailBeams';

    const postGeo = new THREE.BoxGeometry(0.16, 0.64, 0.16);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.25,
      roughness: 0.72
    });
    const postInst = new THREE.InstancedMesh(postGeo, postMat, railSamples.length * 2);
    postInst.name = 'InstancedGuardrailPosts';

    let railCount = 0;
    railSamples.forEach((s) => {
      const latOffset = s.widthMeters * 0.5 + (s.boundaryOffsetMeters ?? 0.75) + 0.07;
      _quat.setFromUnitVectors(_forwardNegZ, s.tangent);

      for (const side of [-1, 1]) {
        _dummy.position
          .copy(s.position)
          .addScaledVector(s.right, side * latOffset);
        _dummy.position.y += 0.46;
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        railInst.setMatrixAt(railCount, _dummy.matrix);

        _dummy.position.y = s.position.y + 0.31;
        _dummy.updateMatrix();
        postInst.setMatrixAt(railCount, _dummy.matrix);
        railCount++;
      }
    });
    railInst.count = railCount;
    postInst.count = railCount;
    railInst.instanceMatrix.needsUpdate = true;
    postInst.instanceMatrix.needsUpdate = true;
    propsGroup.add(railInst);
    propsGroup.add(postInst);

    // 3. High-Curvature Reflective Chevron Signs (Outside of sharp bends)
    const chevronSamples = samples.filter(
      (s, idx) => idx % 5 === 0 && Math.abs(s.curvature) > 0.0075
    );
    if (chevronSamples.length > 0) {
      const chevBoardGeo = new THREE.BoxGeometry(1.1, 0.85, 0.10);
      const chevBoardMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0x664d00,
        emissiveIntensity: 0.35,
        roughness: 0.3
      });
      const chevInst = new THREE.InstancedMesh(
        chevBoardGeo,
        chevBoardMat,
        chevronSamples.length
      );
      chevInst.name = 'InstancedCurveChevronSigns';

      chevronSamples.forEach((s, i) => {
        // Place on the outside of the turn: if curvature > 0 (turning left), outside is right (+1)
        const outsideSign = s.curvature >= 0 ? 1 : -1;
        const latOffset = s.widthMeters * 0.5 + (s.boundaryOffsetMeters ?? 0.75) + 0.65;
        _dummy.position
          .copy(s.position)
          .addScaledVector(s.right, outsideSign * latOffset);
        _dummy.position.y += 1.25;
        _quat.setFromUnitVectors(_forwardNegZ, s.tangent);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        chevInst.setMatrixAt(i, _dummy.matrix);
      });
      chevInst.instanceMatrix.needsUpdate = true;
      propsGroup.add(chevInst);
    }

    // 4. Countryside Wooden Post-and-Rail Fences & Tree Clusters (`districtId === "countryside"`)
    const countrySamples = samples.filter((s) => s.districtId === 'countryside');
    const fenceSamples = countrySamples.filter((_, idx) => idx % 4 === 0);

    if (fenceSamples.length > 0) {
      const fenceGeo = new THREE.BoxGeometry(0.16, 0.85, 5.8);
      const fenceMat = new THREE.MeshStandardMaterial({
        color: 0x8b5a2b,
        roughness: 0.88
      });
      const fenceInst = new THREE.InstancedMesh(fenceGeo, fenceMat, fenceSamples.length * 2);
      fenceInst.name = 'InstancedCountrysideWoodenFences';

      let fIdx = 0;
      fenceSamples.forEach((s) => {
        _quat.setFromUnitVectors(_forwardNegZ, s.tangent);
        const fenceLat = s.widthMeters * 0.5 + 3.2;
        for (const side of [-1, 1]) {
          _dummy.position.copy(s.position).addScaledVector(s.right, side * fenceLat);
          _dummy.position.y += 0.42;
          _dummy.quaternion.copy(_quat);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          fenceInst.setMatrixAt(fIdx++, _dummy.matrix);
        }
      });
      fenceInst.count = fIdx;
      fenceInst.instanceMatrix.needsUpdate = true;
      propsGroup.add(fenceInst);
    }

    // Countryside Rolling Hills (`InstancedMesh`)
    const hillSamples = countrySamples.filter((_, idx) => idx % 14 === 0);
    if (hillSamples.length > 0) {
      const hillGeo = new THREE.SphereGeometry(18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
      const hillMat = new THREE.MeshStandardMaterial({
        color: 0x457336,
        roughness: 0.95
      });
      const hillInst = new THREE.InstancedMesh(hillGeo, hillMat, hillSamples.length * 2);
      hillInst.name = 'InstancedCountrysideRollingHills';

      let hIdx = 0;
      hillSamples.forEach((s, i) => {
        for (const side of [-1, 1]) {
          const distOut = 32 + ((i * 7 + (side > 0 ? 3 : 0)) % 18);
          _dummy.position.copy(s.position).addScaledVector(s.right, side * distOut);
          _dummy.position.y = -0.5;
          _dummy.rotation.set(0, i * 0.7, 0);
          const scXZ = 1.2 + ((i * 3) % 5) * 0.25;
          const scY = 0.38 + ((i * 5) % 4) * 0.14;
          _dummy.scale.set(scXZ, scY, scXZ);
          _dummy.updateMatrix();
          hillInst.setMatrixAt(hIdx++, _dummy.matrix);
        }
      });
      hillInst.count = hIdx;
      hillInst.instanceMatrix.needsUpdate = true;
      propsGroup.add(hillInst);
    }

    // Countryside Tree Clusters (Trunks + Foliage Crowns via 2 `InstancedMesh` batches)
    const treeSamples = countrySamples.filter((_, idx) => idx % 3 === 0);
    if (treeSamples.length > 0) {
      const maxTrees = treeSamples.length * 2;
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.4, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
      trunkInst.name = 'InstancedTreeTrunks';

      const crownGeo = new THREE.ConeGeometry(1.85, 4.6, 8);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.85 });
      const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, maxTrees);
      crownInst.castShadow = true;
      crownInst.name = 'InstancedTreeCrowns';

      let tIdx = 0;
      treeSamples.forEach((s, i) => {
        for (const side of [-1, 1]) {
          const latClearance = s.widthMeters * 0.5 + 6.5 + ((i * 11 + (side > 0 ? 5 : 2)) % 16);
          const scale = 0.85 + ((i * 7 + (side > 0 ? 1 : 3)) % 5) * 0.14;

          _dummy.position.copy(s.position).addScaledVector(s.right, side * latClearance);
          _dummy.position.y = 1.1 * scale;
          _dummy.rotation.set(0, (i * 1.3) % (Math.PI * 2), 0);
          _dummy.scale.set(scale, scale, scale);
          _dummy.updateMatrix();
          trunkInst.setMatrixAt(tIdx, _dummy.matrix);

          _dummy.position.y = 3.5 * scale;
          _dummy.updateMatrix();
          crownInst.setMatrixAt(tIdx, _dummy.matrix);
          tIdx++;
        }
      });
      trunkInst.count = tIdx;
      crownInst.count = tIdx;
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      propsGroup.add(trunkInst);
      propsGroup.add(crownInst);
    }

    // 5. Small-Town District Houses, Shops, and Streetlights (`districtId === "small-town"`)
    const townSamples = samples.filter((s) => s.districtId === 'small-town');

    // Small-Town Modular Buildings & Pitched Roofs / Shop Awnings
    const buildingSamples = townSamples.filter((_, idx) => idx % 8 === 0 && idx < townSamples.length - 4);
    if (buildingSamples.length > 0) {
      const maxBuildings = buildingSamples.length * 2;
      const bldgGeo = new THREE.BoxGeometry(7.2, 6.2, 8.4);
      const bldgMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78
      });
      const bldgInst = new THREE.InstancedMesh(bldgGeo, bldgMat, maxBuildings);
      bldgInst.castShadow = true;
      bldgInst.receiveShadow = true;
      bldgInst.name = 'InstancedSmallTownBuildings';

      const roofGeo = new THREE.ConeGeometry(5.6, 2.4, 4);
      roofGeo.rotateY(Math.PI * 0.25);
      const roofMat = new THREE.MeshStandardMaterial({
        color: 0x9a3412,
        roughness: 0.82
      });
      const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, maxBuildings);
      roofInst.name = 'InstancedSmallTownRoofs';

      const awningGeo = new THREE.BoxGeometry(1.4, 0.35, 6.8);
      const awningMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.6
      });
      const awningInst = new THREE.InstancedMesh(awningGeo, awningMat, maxBuildings);
      awningInst.name = 'InstancedSmallTownShopAwnings';

      const townPalette = [0xf8fafc, 0xfef3c7, 0xe0f2fe, 0xfce7f3, 0xffedd5, 0xf1f5f9];
      const awningPalette = [0xe11d48, 0x0284c7, 0x16a34a, 0xd97706, 0x7c3aed];

      let bIdx = 0;
      buildingSamples.forEach((s, i) => {
        _quat.setFromUnitVectors(_forwardNegZ, s.tangent);
        for (const side of [-1, 1]) {
          // Minimum clearance well outside sidewalk and collision boundary (`±12.2 m`)
          const bldgLat = s.widthMeters * 0.5 + 7.4;
          const hScale = 0.85 + ((i + (side > 0 ? 2 : 0)) % 3) * 0.22;
          const bldgHeight = 6.2 * hScale;

          _dummy.position.copy(s.position).addScaledVector(s.right, side * bldgLat);
          _dummy.position.y = bldgHeight * 0.5;
          _dummy.quaternion.copy(_quat);
          _dummy.scale.set(1, hScale, 1);
          _dummy.updateMatrix();
          bldgInst.setMatrixAt(bIdx, _dummy.matrix);
          _color.setHex(townPalette[(i + (side > 0 ? 1 : 0)) % townPalette.length]);
          bldgInst.setColorAt(bIdx, _color);

          // Roof
          _dummy.position.y = bldgHeight + 1.15;
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          roofInst.setMatrixAt(bIdx, _dummy.matrix);

          // Shopfront Awning facing the street
          _dummy.position
            .copy(s.position)
            .addScaledVector(s.right, side * (bldgLat - 3.85));
          _dummy.position.y = 2.65;
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          awningInst.setMatrixAt(bIdx, _dummy.matrix);
          _color.setHex(awningPalette[(i + (side > 0 ? 3 : 0)) % awningPalette.length]);
          awningInst.setColorAt(bIdx, _color);

          bIdx++;
        }
      });

      bldgInst.count = bIdx;
      roofInst.count = bIdx;
      awningInst.count = bIdx;
      bldgInst.instanceMatrix.needsUpdate = true;
      if (bldgInst.instanceColor) bldgInst.instanceColor.needsUpdate = true;
      roofInst.instanceMatrix.needsUpdate = true;
      awningInst.instanceMatrix.needsUpdate = true;
      if (awningInst.instanceColor) awningInst.instanceColor.needsUpdate = true;

      propsGroup.add(bldgInst);
      propsGroup.add(roofInst);
      propsGroup.add(awningInst);
    }

    // Small-Town Streetlights
    const lampSamples = townSamples.filter((_, idx) => idx % 9 === 0);
    if (lampSamples.length > 0) {
      const maxLamps = lampSamples.length * 2;
      const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 5.2, 8);
      const poleMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.65,
        roughness: 0.35
      });
      const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, maxLamps);
      poleInst.name = 'InstancedTownLampPoles';

      const bulbGeo = new THREE.BoxGeometry(0.65, 0.18, 0.32);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfef08a,
        emissiveIntensity: 0.9
      });
      const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, maxLamps);
      bulbInst.name = 'InstancedTownLampHeads';

      let lIdx = 0;
      lampSamples.forEach((s) => {
        _quat.setFromUnitVectors(_forwardNegZ, s.tangent);
        const lampLat = s.widthMeters * 0.5 + 1.65;
        for (const side of [-1, 1]) {
          _dummy.position.copy(s.position).addScaledVector(s.right, side * lampLat);
          _dummy.position.y = 2.6;
          _dummy.quaternion.copy(_quat);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          poleInst.setMatrixAt(lIdx, _dummy.matrix);

          _dummy.position
            .copy(s.position)
            .addScaledVector(s.right, side * (lampLat - 0.35));
          _dummy.position.y = 5.15;
          _dummy.updateMatrix();
          bulbInst.setMatrixAt(lIdx, _dummy.matrix);
          lIdx++;
        }
      });

      poleInst.count = lIdx;
      bulbInst.count = lIdx;
      poleInst.instanceMatrix.needsUpdate = true;
      bulbInst.instanceMatrix.needsUpdate = true;
      propsGroup.add(poleInst);
      propsGroup.add(bulbInst);
    }

    return propsGroup;
  }

  /**
   * Builds perpendicular 3D Checkpoint Gate Arches (`ROAD_DATA_SPEC.md` §4.6)
   * and the Town Square Finish Plaza Banner.
   */
  function buildCheckpointGateArches(checkpoints) {
    const cpGroup = new THREE.Group();
    cpGroup.name = 'CheckpointArchesGroup';
    checkpointGateMeshes = [];

    if (!Array.isArray(checkpoints)) {
      return cpGroup;
    }

    const pillarGeo = new THREE.BoxGeometry(0.55, 4.8, 0.55);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.45,
      roughness: 0.4
    });

    checkpoints.forEach((cp) => {
      const gateHolder = new THREE.Group();
      gateHolder.name = `CheckpointGate_${cp.orderIndex}`;
      gateHolder.position.copy(cp.position);
      _quat.setFromUnitVectors(_forwardNegZ, cp.tangent);
      gateHolder.quaternion.copy(_quat);

      const spanW = cp.gateWidthMeters || 12.7;
      const halfSpan = spanW * 0.5;

      const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
      leftPillar.position.set(-halfSpan, 2.4, 0);
      leftPillar.castShadow = true;
      gateHolder.add(leftPillar);

      const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
      rightPillar.position.set(halfSpan, 2.4, 0);
      rightPillar.castShadow = true;
      gateHolder.add(rightPillar);

      const bannerColor = cp.isStart ? 0x0284c7 : cp.isFinish ? 0xfacc15 : 0x10b981;
      const bannerEmissive = cp.isStart ? 0x0369a1 : cp.isFinish ? 0xca8a04 : 0x059669;

      const bannerMat = new THREE.MeshStandardMaterial({
        color: bannerColor,
        emissive: bannerEmissive,
        emissiveIntensity: 0.75,
        roughness: 0.25
      });

      const bannerGeo = new THREE.BoxGeometry(spanW + 0.7, cp.isFinish ? 1.15 : 0.75, 0.65);
      const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
      bannerMesh.position.set(0, 4.75, 0);
      gateHolder.add(bannerMesh);

      checkpointGateMeshes.push({
        orderIndex: cp.orderIndex,
        isStart: cp.isStart,
        isFinish: cp.isFinish,
        gateHolder,
        bannerMesh,
        bannerMat
      });

      cpGroup.add(gateHolder);
    });

    return cpGroup;
  }

  /**
   * Highlights the next required checkpoint arch in bright cyan/amber and dims passed gates.
   */
  function updateCheckpointVisuals(nextRequiredCheckpointIndex = 0) {
    for (let i = 0; i < checkpointGateMeshes.length; i++) {
      const item = checkpointGateMeshes[i];
      if (item.orderIndex < nextRequiredCheckpointIndex) {
        // Passed checkpoint
        item.bannerMat.color.setHex(0x475569);
        item.bannerMat.emissive.setHex(0x1e293b);
        item.bannerMat.emissiveIntensity = 0.2;
      } else if (item.orderIndex === nextRequiredCheckpointIndex) {
        // Active target checkpoint
        if (item.isFinish) {
          item.bannerMat.color.setHex(0xfacc15);
          item.bannerMat.emissive.setHex(0xf59e0b);
          item.bannerMat.emissiveIntensity = 1.35;
        } else {
          item.bannerMat.color.setHex(0x38bdf8);
          item.bannerMat.emissive.setHex(0x0284c7);
          item.bannerMat.emissiveIntensity = 1.25;
        }
      } else {
        // Upcoming checkpoint
        item.bannerMat.color.setHex(item.isFinish ? 0xd97706 : 0x10b981);
        item.bannerMat.emissive.setHex(item.isFinish ? 0x92400e : 0x065f46);
        item.bannerMat.emissiveIntensity = 0.45;
      }
    }
  }

  /**
   * Builds (or rebuilds) the complete Countryside + Small-Town world from a composed `RouteDefinition`.
   */
  function buildFromComposedRoute(composedRoute) {
    // Dispose any prior meshes cleanly
    while (worldRoot.children.length > 0) {
      disposeHierarchy(worldRoot.children[0]);
    }

    // 1. Daytime Grass Terrain Base Plane (Y = 0.00 m)
    const terrainGeo = new THREE.PlaneGeometry(1600, 1600, 1, 1);
    terrainGeo.rotateX(-Math.PI * 0.5);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0x4b783b,
      roughness: 0.93,
      metalness: 0.02
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.set(0, 0, -300);
    terrainMesh.receiveShadow = true;
    terrainMesh.name = 'CountrysideTerrainBase';
    worldRoot.add(terrainMesh);

    // 2. Small-Town Urban Ground Apron (Y = 0.004 m under small-town blocks)
    const townGroundGeo = new THREE.PlaneGeometry(360, 380, 1, 1);
    townGroundGeo.rotateX(-Math.PI * 0.5);
    const townGroundMat = new THREE.MeshStandardMaterial({
      color: 0x57606f,
      roughness: 0.90,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    });
    const townGroundMesh = new THREE.Mesh(townGroundGeo, townGroundMat);
    townGroundMesh.position.set(0, 0.004, -505);
    townGroundMesh.receiveShadow = true;
    townGroundMesh.name = 'SmallTownUrbanApron';
    worldRoot.add(townGroundMesh);

    // 3. Canonical Road Surface, Anti-Z-Fighting Shoulders & Small-Town Curbs/Sidewalks
    const roadGroup = buildRoadAndShoulderMeshes(composedRoute.samples);
    worldRoot.add(roadGroup);

    // 4. Batched `InstancedMesh` Markings, Barriers, Chevrons, Countryside & Town Scenery
    const propsGroup = buildBatchedDistrictProps(composedRoute.samples);
    worldRoot.add(propsGroup);

    // 5. Perpendicular Checkpoint Arches & Town Square Finish Banner
    const cpGroup = buildCheckpointGateArches(composedRoute.checkpoints);
    worldRoot.add(cpGroup);
    updateCheckpointVisuals(0);

    return {
      worldRoot,
      roadGroup,
      propsGroup,
      cpGroup
    };
  }

  return {
    worldRoot,
    buildFromComposedRoute,
    updateCheckpointVisuals
  };
}
