import * as THREE from 'three';

const _dummy = new THREE.Object3D();
const _quat = new THREE.Quaternion();
const _forwardNegZ = new THREE.Vector3(0, 0, -1);
const _box = new THREE.Box3();
const _mat4 = new THREE.Matrix4();

function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Extracts all Mesh parts from a GLTF scene, bakes their local node transforms,
 * shifts their base so `minY === 0`, and returns reusable `{ geometry, material }` descriptors
 * ready for `THREE.InstancedMesh` batching.
 */
function extractInstancedParts(gltf, stripBelowY = 0) {
  if (!gltf?.scene) return [];
  gltf.scene.updateMatrixWorld(true);

  // Measure combined bounding box in scene root space
  _box.setFromObject(gltf.scene);
  const minY = Number.isFinite(_box.min.y) ? _box.min.y : 0;
  const centerX = Number.isFinite(_box.min.x) ? (_box.min.x + _box.max.x) * 0.5 : 0;
  const centerZ = Number.isFinite(_box.min.z) ? (_box.min.z + _box.max.z) * 0.5 : 0;

  const offsetMat = new THREE.Matrix4().makeTranslation(-centerX, -minY, -centerZ);
  const parts = [];

  gltf.scene.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    const geo = child.geometry.clone();
    _mat4.multiplyMatrices(offsetMat, child.matrixWorld);
    geo.applyMatrix4(_mat4);

    // Remove baked-in ground tile triangles (all 3 vertices at/below the slab top)
    if (stripBelowY > 0 && geo.index) {
      const pos = geo.getAttribute('position');
      const idx = geo.index.array;
      const kept = [];
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i];
        const b = idx[i + 1];
        const c = idx[i + 2];
        if (pos.getY(a) <= stripBelowY && pos.getY(b) <= stripBelowY && pos.getY(c) <= stripBelowY) {
          continue;
        }
        kept.push(a, b, c);
      }
      geo.setIndex(kept);
    }

    // Clone material slightly so we can safely tune roughness/shadow without mutating asset cache
    const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
    const mat = srcMat ? srcMat.clone() : new THREE.MeshStandardMaterial({ color: 0xcccccc });
    if (mat.isMeshStandardMaterial) {
      mat.roughness = Math.max(0.5, mat.roughness ?? 0.78);
    }
    parts.push({ geometry: geo, material: mat });
  });

  return parts;
}

/**
 * Creates `THREE.InstancedMesh` batches from an array of `{ x, y, z, rotY, sx, sy, sz }` transforms.
 */
function addInstancedBatch(parent, gltf, transforms, { castShadow = true, receiveShadow = true, name = 'Batch', stripBelowY = 0 } = {}) {
  if (!gltf || !transforms.length) return;
  const parts = extractInstancedParts(gltf, stripBelowY);
  for (let p = 0; p < parts.length; p++) {
    const { geometry, material } = parts[p];
    const inst = new THREE.InstancedMesh(geometry, material, transforms.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    inst.name = `${name}_Part${p}`;

    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(t.rotX || 0, t.rotY || 0, t.rotZ || 0);
      _dummy.scale.set(t.sx, t.sy ?? t.sx, t.sz ?? t.sx);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);
  }
}

/**
 * Populates a track with real CC0 Kenney/Quaternius/pmndrs GLB props snapped flush to the
 * carved terrain heightfield, using `InstancedMesh` batching to stay well under 150 draw calls.
 */
export function populateTrackEnvironment({ sampledTrack, trackDef, terrain, assetManager }) {
  const group = new THREE.Group();
  group.name = 'WorldPopulatorGroup';
  const rng = seededRng(trackDef.order * 9187 + 1337);
  const animatedTurbines = [];

  const samples = sampledTrack.samples;
  const N = samples.length;
  const theme = trackDef.theme;

  // Helper: verify a candidate (x, z) is safely outside the track corridor
  function isClearOfRoad(x, z, extraClearance = 3.5) {
    const near = sampledTrack.queryNearestForTerrain(x, z, 28);
    if (!near) return true;
    return near.distance >= near.halfWidth + near.shoulderWidth + extraClearance;
  }

  // Transform buckets per model key
  const buckets = {
    'tree-big': [],
    'tree-small': [],
    'tree-pine': [],
    'trees-cluster': [],
    'trees-tall': [],
    'rock-large': [],
    'rock-small': [],
    'stone-large': [],
    'building-a': [],
    'building-b': [],
    'building-c': [],
    'building-d': [],
    'building-garage': [],
    'house-3': [],
    'house-4': [],
    'house-5': [],
    'house-6': [],
    'house-7': [],
    'house-18': [],
    'bench': [],
    'racing-tents': [],
    'track-tents': [],
    'flag': [],
    'barrel': [],
    'car-sedan': [],
    'car-taxi': [],
    'car-suv': []
  };

  // =========================================================================
  // 1. TRACKSIDE RACING PROPS (Start/Finish Paddock Tents, Flags, Barrels)
  // =========================================================================
  const startSample = samples[0];
  const startYaw = Math.atan2(-startSample.flatTangent.x, -startSample.flatTangent.z);
  for (let k = -2; k <= 2; k++) {
    const sIdx = ((k * 8) % N + N) % N;
    const s = samples[sIdx];
    const yaw = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);
    for (const side of [-1, 1]) {
      const lat = s.widthMeters * 0.5 + 9.5;
      const x = s.position.x + s.flatRight.x * side * lat;
      const z = s.position.z + s.flatRight.z * side * lat;
      if (isClearOfRoad(x, z, 5.0)) {
        const y = terrain.getHeightAt(x, z) - 0.08;
        buckets[side > 0 ? 'racing-tents' : 'track-tents'].push({
          x,
          y,
          z,
          rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
          sx: 1.05
        });
      }
    }
  }

  // Racing flags along sweeping corners & start/finish
  for (let i = 0; i < N; i += 14) {
    const s = samples[i];
    if (Math.abs(s.curvature) < 0.0055 && i > 20 && i < N - 20) continue;
    const side = s.curvature >= 0 ? 1 : -1;
    const lat = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 2.4;
    const x = s.position.x + s.flatRight.x * side * lat;
    const z = s.position.z + s.flatRight.z * side * lat;
    if (isClearOfRoad(x, z, 1.8)) {
      buckets['flag'].push({
        x,
        y: terrain.getHeightAt(x, z) - 0.05,
        z,
        rotY: rng() * Math.PI * 2,
        sx: 1.85
      });
    }
  }

  // =========================================================================
  // 2. DISTRICT-SPECIFIC ROADSIDE ARCHITECTURE & PROPS
  // =========================================================================
  const townBuildingKeys = [
    'building-a',
    'building-b',
    'building-c',
    'building-d',
    'building-garage',
    'house-3',
    'house-4',
    'house-5',
    'house-6',
    'house-7',
    'house-18'
  ];

  // Lamp posts for town zones (curved metal pole + warm glowing lantern)
  const lampTransforms = [];

  for (let i = 4; i < N - 4; i++) {
    const s = samples[i];
    const yaw = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);

    if (s.zone === 'town') {
      // Varied Kenney town buildings lining both sides of the street
      if (i % 7 === 0) {
        for (const side of [-1, 1]) {
          const bKey = townBuildingKeys[Math.floor(rng() * townBuildingKeys.length)];
          const isKitCity = bKey.startsWith('building-');
          // Kit-city buildings are ~1m native -> scale 9.0x = ~9m tall; house-* are ~1.5m native -> scale 5.8x
          const sc = isKitCity ? 8.5 + rng() * 2.8 : 5.4 + rng() * 1.5;
          const lat = s.widthMeters * 0.5 + 10.5 + rng() * 2.5;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (isClearOfRoad(x, z, 5.2)) {
            buckets[bKey].push({
              x,
              y: terrain.getHeightAt(x, z) - 0.1,
              z,
              rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
              sx: sc
            });
          }
        }
      }

      // Streetlamps + Benches + Parked Cars along town sidewalks
      if (i % 10 === 0) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + 2.55;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          lampTransforms.push({
            x,
            y: s.position.y + 0.16,
            z,
            rotY: yaw + (side > 0 ? Math.PI : 0)
          });
        }
      }
      if (i % 18 === 5) {
        const side = rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 3.8;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 1.4)) {
          buckets['bench'].push({
            x,
            y: s.position.y + 0.16,
            z,
            rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
            sx: 0.9
          });
        }
      }
      if (i % 24 === 12) {
        const side = rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 4.2;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 2.2)) {
          const parkedKeys = ['car-sedan', 'car-taxi', 'car-suv'];
          const pKey = parkedKeys[Math.floor(rng() * parkedKeys.length)];
          buckets[pKey].push({
            x,
            y: terrain.getHeightAt(x, z) + 0.02,
            z,
            rotY: yaw + (side > 0 ? 0 : Math.PI),
            sx: 1.55
          });
        }
      }
      // Town trees tucked between buildings
      if (i % 9 === 3) {
        const side = rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 15.5 + rng() * 14;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 5.0)) {
            buckets['trees-cluster'].push({
              x,
              y: terrain.getHeightAt(x, z) - 0.1,
              z,
              rotY: rng() * Math.PI * 2,
              sx: 6.5 + rng() * 3.0
            });
        }
      }
    } else if (s.zone === 'mountain') {
      // Alpine cliff rocks & towering pine forests
      if (i % 4 === 0) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + 7.5 + rng() * 34;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(x, z, 4.2)) continue;
          const y = terrain.getHeightAt(x, z) - 0.15;
          const r = rng();
          if (r < 0.36) {
            buckets['trees-tall'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 7.5 + rng() * 4.0 });
          } else if (r < 0.68) {
            buckets['tree-pine'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 3.4 + rng() * 2.4 });
          } else if (r < 0.86) {
            buckets['rock-large'].push({ x, y: y - 0.3, z, rotY: rng() * Math.PI * 2, sx: 3.6 + rng() * 4.2 });
          } else {
            buckets['stone-large'].push({ x, y: y - 0.3, z, rotY: rng() * Math.PI * 2, sx: 3.4 + rng() * 3.6 });
          }
        }
      }
      // Occasional alpine cabins on flat shelves
      if (i % 45 === 15) {
        const side = rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 18 + rng() * 10;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 8.0)) {
          buckets['house-18'].push({
            x,
            y: terrain.getHeightAt(x, z) - 0.35,
            z,
            rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
            sx: 5.8
          });
        }
      }
    } else {
      // Countryside: sunlit meadows, varied tree groves, boulders, scattered cottages
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + 8.0 + rng() * 44;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(x, z, 4.5)) continue;
          const y = terrain.getHeightAt(x, z) - 0.12;
          const r = rng();
          if (r < 0.32) {
            buckets['trees-cluster'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 7.2 + rng() * 3.6 });
          } else if (r < 0.56) {
            buckets['trees-tall'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 7.4 + rng() * 3.8 });
          } else if (r < 0.76) {
            buckets['tree-pine'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 3.2 + rng() * 2.2 });
          } else if (r < 0.88) {
            buckets['tree-big'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 11.5 + rng() * 5.5 });
          } else {
            buckets['rock-small'].push({ x, y: y - 0.15, z, rotY: rng() * Math.PI * 2, sx: 2.6 + rng() * 2.4 });
          }
        }
      }
      // Rural cottages nestled in the countryside hills
      if (i % 52 === 24) {
        const side = rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 24 + rng() * 14;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 10.0)) {
          const ruralHouses = ['house-3', 'house-4', 'house-5'];
          buckets[ruralHouses[Math.floor(rng() * ruralHouses.length)]].push({
            x,
            y: terrain.getHeightAt(x, z) - 0.35,
            z,
            rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
            sx: 5.5
          });
        }
      }
    }
  }

  // =========================================================================
  // 3. TOWN SQUARE FOUNTAIN LANDMARK (at Finish Plaza on Harbor Town Sprint)
  // =========================================================================
  if (theme === 'town') {
    const finCp = sampledTrack.checkpoints[sampledTrack.checkpoints.length - 1];
    const finS = sampledTrack.getSampleAtDistance(finCp.distanceMeters + 26);
    const fountainGltf = assetManager?.getModel('fountain');
    if (fountainGltf) {
      const fClone = fountainGltf.scene.clone(true);
      const fx = finS.position.x + finS.flatRight.x * 16;
      const fz = finS.position.z + finS.flatRight.z * 16;
      fClone.position.set(fx, terrain.getHeightAt(fx, fz), fz);
      fClone.scale.setScalar(9.5);
      fClone.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
      group.add(fClone);
    }
  }

  // =========================================================================
  // 4. ANIMATED WIND TURBINE LANDMARKS (Countryside & Mountain Ridge)
  // =========================================================================
  const turbineGltf = assetManager?.getModel('wind-turbine');
  if (turbineGltf && (theme === 'countryside' || theme === 'mountain')) {
    const turbineIndices = [Math.floor(N * 0.22), Math.floor(N * 0.54), Math.floor(N * 0.78)];
    turbineIndices.forEach((sIdx, tNum) => {
      const s = samples[sIdx % N];
      const side = tNum % 2 === 0 ? 1 : -1;
      const lat = 48 + tNum * 12;
      const x = s.position.x + s.flatRight.x * side * lat;
      const z = s.position.z + s.flatRight.z * side * lat;
      if (!isClearOfRoad(x, z, 14)) return;

      const clone = turbineGltf.scene.clone(true);
      clone.position.set(x, terrain.getHeightAt(x, z) - 0.5, z);
      clone.scale.setScalar(5.5);
      clone.rotation.y = tNum * 1.1;
      let bladesNode = null;
      clone.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
        if (c.name && c.name.toLowerCase().includes('blade')) {
          bladesNode = c;
        }
      });
      group.add(clone);
      if (bladesNode) {
        animatedTurbines.push({ node: bladesNode, speed: 1.15 + tNum * 0.22 });
      }
    });
  }

  // =========================================================================
  // 5. INSTANCED TOWN STREETLAMPS (Slender pole + angled arm + glowing lantern)
  // =========================================================================
  if (lampTransforms.length > 0) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x263244, metalness: 0.7, roughness: 0.35 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 1.6,
      roughness: 0.2
    });
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 5.6, 8);
    const armGeo = new THREE.BoxGeometry(1.3, 0.1, 0.1);
    const headGeo = new THREE.SphereGeometry(0.24, 8, 6);

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampTransforms.length);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, lampTransforms.length);
    const headInst = new THREE.InstancedMesh(headGeo, glowMat, lampTransforms.length);
    poleInst.castShadow = true;

    lampTransforms.forEach((lt, idx) => {
      _dummy.position.set(lt.x, lt.y + 2.8, lt.z);
      _dummy.rotation.set(0, lt.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      poleInst.setMatrixAt(idx, _dummy.matrix);

      // Arm extends inward toward road (-X in rotated local space)
      const cosY = Math.cos(lt.rotY);
      const sinY = Math.sin(lt.rotY);
      _dummy.position.set(lt.x + cosY * 0.55, lt.y + 5.55, lt.z - sinY * 0.55);
      _dummy.updateMatrix();
      armInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(lt.x + cosY * 1.1, lt.y + 5.38, lt.z - sinY * 1.1);
      _dummy.updateMatrix();
      headInst.setMatrixAt(idx, _dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst, armInst, headInst);
  }

  // =========================================================================
  // 6. FLUSH ALL INSTANCED GLB/GLTF BATCHES
  // =========================================================================
  for (const [key, list] of Object.entries(buckets)) {
    if (list.length === 0) continue;
    const gltf = assetManager?.getModel(key);
    if (!gltf) continue;
    const cast = !key.startsWith('rock-') && !key.startsWith('stone-');
    const hasGroundTile = key === 'trees-cluster' || key === 'trees-tall';
    addInstancedBatch(group, gltf, list, {
      castShadow: cast,
      receiveShadow: true,
      name: `Inst_${key}`,
      stripBelowY: hasGroundTile ? 0.105 : 0
    });
  }

  function update(dt) {
    for (let i = 0; i < animatedTurbines.length; i++) {
      animatedTurbines[i].node.rotation.z += animatedTurbines[i].speed * dt;
    }
  }

  return { group, update };
}
