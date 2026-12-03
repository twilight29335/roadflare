import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHADOW_PROXY_LAYER } from '../render/Renderer.js';

const _dummy = new THREE.Object3D();
const _box = new THREE.Box3();
const _mat4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _tintCol = new THREE.Color();

/**
 * Merges static child Mesh nodes inside `container` that share the exact same Material reference
 * into one single Mesh per Material, cutting multi-part landmark draw calls by 80–90%
 */
function mergeStaticGroupMeshes(container) {
  container.updateMatrixWorld(true);
  const invRoot = container.matrixWorld.clone().invert();
  const buckets = new Map();

  container.traverse((child) => {
    if (!child.isMesh || !child.geometry || Array.isArray(child.material)) return;
    let list = buckets.get(child.material);
    if (!list) {
      list = [];
      buckets.set(child.material, list);
    }
    _mat4.multiplyMatrices(invRoot, child.matrixWorld);
    list.push({
      mesh: child,
      matrix: _mat4.clone(),
      castShadow: child.castShadow,
      receiveShadow: child.receiveShadow
    });
  });

  for (const [mat, items] of buckets.entries()) {
    if (items.length < 2) continue;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    let vOff = 0;
    let anyCast = false;
    let anyRecv = false;

    for (const it of items) {
      anyCast = anyCast || it.castShadow;
      anyRecv = anyRecv || it.receiveShadow;
      const g = it.mesh.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(it.matrix);
      const pos = g.getAttribute('position');
      const nor = g.getAttribute('normal');
      const uv = g.getAttribute('uv');
      for (let i = 0; i < pos.count; i++) {
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        if (nor) normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
        else normals.push(0, 1, 0);
        if (uv) uvs.push(uv.getX(i), uv.getY(i));
        else uvs.push(0, 0);
      }
      if (g.index) {
        const arr = g.index.array;
        for (let i = 0; i < arr.length; i++) indices.push(arr[i] + vOff);
      } else {
        for (let i = 0; i < pos.count; i++) indices.push(vOff + i);
      }
      vOff += pos.count;
      g.dispose();
      if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mergedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    mergedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    mergedGeo.setIndex(indices);
    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = anyCast;
    mergedMesh.receiveShadow = anyRecv;
    container.add(mergedMesh);
  }
}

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
 * Extracts all Mesh parts from a GLTF/GLB scene, shifts base so `minY === 0`,
 * and automatically bakes untextured palette materials (`!mat.map`) into vertex colors
 * This collapses 9-material architectural buildings into 2 InstancedMeshes (1 Matte + 1 Reflective Glass)
 * and multi-material trees/ships/cars into 1–2 InstancedMeshes, keeping total draw calls ~120
 */
function extractInstancedParts(
  gltf,
  { stripBelowY = 0, wallTintHex = null, wallTintStrength = 0.0, unifyStreetlightMetal = false, smoothNormals = false } = {}
) {
  if (!gltf?.scene) return [];
  gltf.scene.updateMatrixWorld(true);

  _box.setFromObject(gltf.scene);
  const minY = Number.isFinite(_box.min.y) ? _box.min.y : 0;
  const centerX = Number.isFinite(_box.min.x) ? (_box.min.x + _box.max.x) * 0.5 : 0;
  const centerZ = Number.isFinite(_box.min.z) ? (_box.min.z + _box.max.z) * 0.5 : 0;

  const offsetMat = new THREE.Matrix4().makeTranslation(-centerX, -minY, -centerZ);
  const rawParts = [];
  let postStripMinY = Infinity;

  gltf.scene.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    let geo = child.geometry.clone();
    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }
    _mat4.multiplyMatrices(offsetMat, child.matrixWorld);
    geo.applyMatrix4(_mat4);

    if (stripBelowY > 0 && geo.index) {
      const pos = geo.getAttribute('position');
      const idx = geo.index.array;
      const kept = [];
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i];
        const b = idx[i + 1];
        const c = idx[i + 2];
        const ya = pos.getY(a);
        const yb = pos.getY(b);
        const yc = pos.getY(c);
        if (ya <= stripBelowY && yb <= stripBelowY && yc <= stripBelowY) {
          continue;
        }
        kept.push(a, b, c);
        if (ya < postStripMinY) postStripMinY = ya;
        if (yb < postStripMinY) postStripMinY = yb;
        if (yc < postStripMinY) postStripMinY = yc;
      }
      if (kept.length === 0) {
        geo.dispose();
        return;
      }
      geo.setIndex(kept);
    }
    if (smoothNormals) {
      // Weld the faceted low-poly shell so foliage and rocks shade softly, closer to the glossy cars
      geo.deleteAttribute('normal');
      geo = mergeVertices(geo, 1e-3);
      geo.computeVertexNormals();
    }

    const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
    const matName = (srcMat?.name || '').toLowerCase();
    const hasMap = Boolean(srcMat?.map);

    if (!hasMap) {
      // Bake material baseColor into vertex colors and classify into Matte vs Glossy Glass
      const posAttr = geo.getAttribute('position');
      const existingCol = geo.getAttribute('color');
      const vCount = posAttr.count;
      const bakedCols = new Float32Array(vCount * 3);

      _col.copy(srcMat?.color || new THREE.Color(0xcccccc));
      if (
        wallTintHex !== null &&
        wallTintStrength > 0.01 &&
        (matName === 'main' || matName.startsWith('_defaultmat'))
      ) {
        _col.lerp(_tintCol.setHex(wallTintHex), wallTintStrength);
      }

      const isGlass = matName.includes('glass') || matName.includes('window') || matName.includes('wndow');
      if (isGlass) {
        _col.setHex(0x182b45);
      } else if (unifyStreetlightMetal && (matName.includes('green') || matName.includes('pole') || matName.includes('metal'))) {
        _col.setHex(0x1e293b);
      } else if (matName.includes('cartire')) {
        _col.setHex(0x15181f);
      } else if (matName.startsWith('lightback')) {
        _col.setHex(0x7f111a);
      } else if (matName.startsWith('lightfront')) {
        _col.setHex(0xdbe6f2);
      } else if (matName.startsWith('plastic')) {
        _col.setHex(0x232a36);
      } else if (matName.startsWith('paintred')) {
        _col.setHex(0xb4363c);
      } else if (matName.startsWith('paintgreen')) {
        _col.setHex(0x397b68);
      } else if (matName.startsWith('paintyellow')) {
        _col.setHex(0xd49b2a);
      } else if (matName.startsWith('paintblue')) {
        _col.setHex(0x2e4e7e);
      }

      for (let i = 0; i < vCount; i++) {
        const cr = existingCol ? existingCol.getX(i) * _col.r : _col.r;
        const cg = existingCol ? existingCol.getY(i) * _col.g : _col.g;
        const cb = existingCol ? existingCol.getZ(i) * _col.b : _col.b;
        bakedCols[i * 3 + 0] = cr;
        bakedCols[i * 3 + 1] = cg;
        bakedCols[i * 3 + 2] = cb;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(bakedCols, 3));

      const bucketKey = isGlass ? '__untex_glass__' : '__untex_matte__';
      const sharedMat = isGlass
        ? new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.10,
            metalness: 0.45
          })
        : new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.72,
            metalness: 0.08
          });

      rawParts.push({ geometry: geo, material: sharedMat, matSig: bucketKey, hasVertColor: true });
    } else {
      const mat = srcMat.clone();
      const hasVertColor = Boolean(geo.attributes.color);
      if (hasVertColor) mat.vertexColors = true;
      if (mat.isMeshStandardMaterial) {
        mat.roughness = Math.max(0.55, mat.roughness ?? 0.78);
      }
      const matSig = `tex_${mat.map?.uuid || ''}_${hasVertColor ? 'vc' : 'novc'}`;
      rawParts.push({ geometry: geo, material: mat, matSig, hasVertColor });
    }
  });

  if (stripBelowY > 0 && Number.isFinite(postStripMinY) && postStripMinY > 0.001) {
    for (const part of rawParts) {
      part.geometry.translate(0, -postStripMinY, 0);
    }
  }

  const bySig = new Map();
  for (const part of rawParts) {
    let bucket = bySig.get(part.matSig);
    if (!bucket) {
      bucket = [];
      bySig.set(part.matSig, bucket);
    }
    bucket.push(part);
  }

  const finalParts = [];
  for (const bucket of bySig.values()) {
    if (bucket.length === 1) {
      finalParts.push({ geometry: bucket[0].geometry, material: bucket[0].material });
      continue;
    }
    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const useColor = bucket[0].hasVertColor;
    let vOff = 0;

    for (const item of bucket) {
      const g = item.geometry;
      const posAttr = g.getAttribute('position');
      const normAttr = g.getAttribute('normal');
      const uvAttr = g.getAttribute('uv');
      const colAttr = g.getAttribute('color');
      const count = posAttr.count;

      for (let i = 0; i < count; i++) {
        positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
        if (normAttr) normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
        else normals.push(0, 1, 0);
        if (uvAttr) uvs.push(uvAttr.getX(i), uvAttr.getY(i));
        else uvs.push(0, 0);
        if (useColor) {
          if (colAttr) colors.push(colAttr.getX(i), colAttr.getY(i), colAttr.getZ(i));
          else colors.push(1, 1, 1);
        }
      }

      if (g.index) {
        const arr = g.index.array;
        for (let i = 0; i < arr.length; i++) indices.push(arr[i] + vOff);
      } else {
        for (let i = 0; i < count; i++) indices.push(vOff + i);
      }
      vOff += count;
      g.dispose();
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mergedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    mergedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (useColor) {
      mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
    mergedGeo.setIndex(indices);
    finalParts.push({ geometry: mergedGeo, material: bucket[0].material });
  }

  return finalParts;
}

function addInstancedBatch(
  parent,
  gltf,
  transforms,
  {
    castShadow = true,
    receiveShadow = true,
    name = 'Batch',
    stripBelowY = 0,
    tintHex = null,
    tintStrength = 1.0,
    wallTintHex = null,
    wallTintStrength = 0.0,
    unifyStreetlightMetal = false,
    overrideMap = null,
    overrideNormalMap = null,
    windSwayUniform = null,
    windSwayStrength = 0.0,
    smoothNormals = false,
    shadowCells = false
  } = {}
) {
  if (!gltf || !transforms.length) return null;
  // With shadowCells, the visible batch skips the shadow pass and small shadow-only copies
  // (one per SHADOW_CELL_METERS grid cell) cast instead, so the shadow pass only draws the
  // cells inside the player-following shadow box.
  const useShadowCells = castShadow && shadowCells;
  const parts = extractInstancedParts(gltf, { stripBelowY, wallTintHex, wallTintStrength, unifyStreetlightMetal, smoothNormals });
  const created = [];
  // Spatial Chunking for large batches:
  // Enables Three.js frustum culling on behind-camera quarters while keeping draw calls tightly bounded
  let transformChunks = [transforms];
  if (transforms.length >= 160) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.z < minZ) minZ = t.z;
      if (t.z > maxZ) maxZ = t.z;
    }
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    if (Math.max(spanX, spanZ) > 240) {
      if (transforms.length < 192) {
        // 2-way split along dominant axis for medium-large batches
        const splitX = spanX >= spanZ;
        const mid = splitX ? (minX + maxX) * 0.5 : (minZ + maxZ) * 0.5;
        const halves = [[], []];
        for (let i = 0; i < transforms.length; i++) {
          const t = transforms[i];
          halves[(splitX ? t.x : t.z) >= mid ? 1 : 0].push(t);
        }
        const nonEmpty = halves.filter((h) => h.length > 0);
        if (nonEmpty.length > 1) transformChunks = nonEmpty;
      } else {
        // 2x2 Quadrant split for dense batches (130+ instances)
        const midX = (minX + maxX) * 0.5;
        const midZ = (minZ + maxZ) * 0.5;
        const quads = [[], [], [], []];
        for (let i = 0; i < transforms.length; i++) {
          const t = transforms[i];
          const q = (t.x >= midX ? 1 : 0) + (t.z >= midZ ? 2 : 0);
          quads[q].push(t);
        }
        const nonEmpty = quads.filter((q) => q.length > 0);
        if (nonEmpty.length > 1) {
          transformChunks = nonEmpty;
        }
      }
    }
  }

  for (let p = 0; p < parts.length; p++) {
    const { geometry, material } = parts[p];
    if (overrideMap && material) {
      material.map = overrideMap;
      material.vertexColors = false;
      material.needsUpdate = true;
    }
    if (overrideNormalMap && material) {
      material.normalMap = overrideNormalMap;
      material.normalScale = new THREE.Vector2(0.75, 0.75);
      material.needsUpdate = true;
    }
    if (tintHex !== null && material?.color) {
      if (tintStrength >= 0.99) {
        material.color.setHex(tintHex);
      } else {
        material.color.lerp(new THREE.Color(tintHex), tintStrength);
      }
    }
    if (windSwayUniform && windSwayStrength > 0.001 && material) {
      const swayAmt = windSwayStrength;
      material.customProgramCacheKey = () => `horizon_wind_sway_${swayAmt.toFixed(3)}_${material.vertexColors ? 1 : 0}`;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windSwayUniform;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uWindTime;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            #ifdef USE_INSTANCING
              vec3 instWorldOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            #else
              vec3 instWorldOrigin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            #endif
            float hFactor = clamp(transformed.y * 1.15, 0.0, 1.6);
            float gust = sin(uWindTime * 2.35 + instWorldOrigin.x * 0.28 + instWorldOrigin.z * 0.22)
                       + 0.45 * cos(uWindTime * 3.8 - instWorldOrigin.z * 0.41);
            transformed.x += gust * hFactor * ${swayAmt.toFixed(4)};
            transformed.z += gust * hFactor * ${(swayAmt * 0.55).toFixed(4)};`
          );
      };
    }

    for (let chIdx = 0; chIdx < transformChunks.length; chIdx++) {
      const chunkList = transformChunks[chIdx];
      const chunkGeo = chIdx === 0 ? geometry : geometry.clone();
      const inst = new THREE.InstancedMesh(chunkGeo, material, chunkList.length);
      inst.castShadow = castShadow && !useShadowCells;
      inst.receiveShadow = receiveShadow;
      inst.name = transformChunks.length > 1 ? `${name}_Part${p}_C${chIdx}` : `${name}_Part${p}`;

      for (let i = 0; i < chunkList.length; i++) {
        const t = chunkList[i];
        _dummy.position.set(t.x, t.y, t.z);
        _dummy.rotation.set(t.rotX || 0, t.rotY || 0, t.rotZ || 0);
        _dummy.scale.set(t.sx, t.sy ?? t.sx, t.sz ?? t.sx);
        _dummy.updateMatrix();
        inst.setMatrixAt(i, _dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      parent.add(inst);
      created.push(inst);
    }

    if (useShadowCells) {
      addShadowCells(parent, geometry, material, transforms, `${name}_Part${p}`);
    }
  }
  return created;
}

const SHADOW_CELL_METERS = 64;

function addShadowCells(parent, geometry, material, transforms, baseName) {
  const cells = new Map();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    const key = `${Math.floor(t.x / SHADOW_CELL_METERS)}_${Math.floor(t.z / SHADOW_CELL_METERS)}`;
    let list = cells.get(key);
    if (!list) {
      list = [];
      cells.set(key, list);
    }
    list.push(t);
  }
  for (const [key, list] of cells) {
    const caster = new THREE.InstancedMesh(geometry, material, list.length);
    caster.name = `${baseName}_Shadow_${key}`;
    caster.castShadow = true;
    caster.receiveShadow = false;
    caster.layers.set(SHADOW_PROXY_LAYER);
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(t.rotX || 0, t.rotY || 0, t.rotZ || 0);
      _dummy.scale.set(t.sx, t.sy ?? t.sx, t.sz ?? t.sx);
      _dummy.updateMatrix();
      caster.setMatrixAt(i, _dummy.matrix);
    }
    caster.instanceMatrix.needsUpdate = true;
    caster.computeBoundingSphere();
    parent.add(caster);
  }
}

/**
 * Populates each track with cohesive, district-Quaternius & Kenney CC0 scenery:
 * - Greenvale Circuit: oak/birch/pine woodlands, berry hedgerows, wildflowers, post-and-rail fences,
 * farm cottages with tractors & hay bales, grandstands, and county fair Ferris wheel.
 * - Harbor Town Sprint: Multi-story coastal European shops, apartments & colonnaded townhouses facing
 * level granite/cobblestone plazas, palm-lined marina seawall, sailboats & tall ship, headland lighthouse,
 * and grand Civic Hall & fountain square at the Finish Gate.
 * - Redrock Canyon GP: Terracotta & ochre sandstone spires, natural rock-formation arches, multi-species
 * saguaro/prickly-pear cacti & agave scrub, and desert motorsport pit canopies.
 */
export function populateTrackEnvironment({ sampledTrack, trackDef, terrain, assetManager }) {
  const group = new THREE.Group();
  group.name = 'WorldPopulatorGroup';
  const rng = seededRng(trackDef.order * 9187 + 1337);

  const animatedTurbines = [];
  const animatedWindmillBlades = [];
  const animatedBoats = [];
  const animatedBoatBatches = [];
  const animatedFountainJets = [];
  const windUniform = { value: 0 };
  const crowdUniform = { value: 0 };
  let lighthouseBeam = null;

  const samples = sampledTrack.samples;
  const N = samples.length;
  const theme = trackDef.theme;
  const hasGuardrailLeft = sampledTrack.hasGuardrailLeft;
  const hasGuardrailRight = sampledTrack.hasGuardrailRight;

  function isClearOfRoad(x, z, extraClearance = 3.8) {
    if (trackDef.hasHarborWater && x > 236 && z < -568) return false;
    const near = sampledTrack.queryNearestForTerrain(x, z, 34);
    if (!near) return true;
    return near.distance >= near.halfWidth + near.shoulderWidth + extraClearance;
  }

  function groundMinY(x, z, radius = 3.0) {
    let minY = terrain.getHeightAt(x, z);
    minY = Math.min(minY, terrain.getHeightAt(x + radius, z));
    minY = Math.min(minY, terrain.getHeightAt(x - radius, z));
    minY = Math.min(minY, terrain.getHeightAt(x, z + radius));
    minY = Math.min(minY, terrain.getHeightAt(x, z - radius));
    return minY;
  }

  const buckets = {
    'q-oak-1': [],
    'q-oak-2': [],
    'q-oak-autumn': [],
    'q-birch-1': [],
    'q-pine-1': [],
    'q-pine-2': [],
    'q-willow': [],
    'q-dead-tree': [],
    'q-palm-1': [],
    'q-palm-2': [],
    'q-bush-1': [],
    'q-bush-berries': [],
    'q-flowers': [],
    'q-grass-1': [],
    'q-grass-2': [],
    'q-grass-desert': [],
    'q-wheat': [],
    'q-rock-moss': [],
    'q-wood-log': [],
    'q-cactus-1': [],
    'q-cactus-2': [],
    'q-cactus-flower': [],
    'q-agave': [],
    tractor: [],
    'q-rock-1': [],
    'q-rock-1-ochre': [],
    'q-rock-4': [],
    'q-rock-6': [],
    'q-bldg-balcony2': [],
    'q-bldg-columns2': [],
    'q-bldg-gable2': [],
    'q-bldg-shop2': [],
    'q-bldg-wide2': [],
    'q-bldg-balcony3': [],
    'q-bldg-slim3': [],
    'q-bldg-center4': [],
    'q-cottage-gable1': [],
    'q-cottage-round1': [],
    'q-barn': [],
    'q-silo': [],
    'q-gazebo': [],
    'q-market-1': [],
    'q-market-2': [],
    'q-crate': [],
    'q-streetlight-single': [],
    'q-streetlight-double': [],
    bench: [],
    flag: [],
    barrel: [],
    'car-sedan': [],
    'car-taxi': [],
    'car-suv': [],
    'car-hatchback': []
  };

  // =========================================================================
  // 1. UNIFIED PADDOCK CANOPIES & FLAGS
  // =========================================================================
  const townNorthRuralGroup = new THREE.Group();
  townNorthRuralGroup.name = 'HarborNorthRuralGroup';
  if (theme === 'town') {
    group.add(townNorthRuralGroup);
  }

  {
    const paddockGroup = new THREE.Group();
    const canopyPrimaryHex =
      theme === 'desert' ? 0xc2410c : theme === 'town' ? 0x0284c7 : 0x166534;
    const canopyAltHex =
      theme === 'desert' ? 0xe8d1ae : theme === 'town' ? 0xf8fafc : 0xf4efe1;
    const legHex = theme === 'desert' ? 0x4a2e1d : theme === 'town' ? 0x94a3b8 : 0x1e293b;
    const canopyMat = new THREE.MeshStandardMaterial({ color: canopyPrimaryHex, roughness: 0.62 });
    const canopyAltMat = new THREE.MeshStandardMaterial({ color: canopyAltHex, roughness: 0.62 });
    const legMat = new THREE.MeshStandardMaterial({ color: legHex, metalness: 0.48, roughness: 0.42 });
    const offsets =
      theme === 'desert'
        ? [-20, -10, 0, 10, 20]
        : sampledTrack.isLoop
          ? [-16, -8, 0, 8, 16]
          : [6, 14];

    for (const off of offsets) {
      const sIdx = ((off % N) + N) % N;
      const s = samples[sIdx];
      if (!s) continue;
      const yaw = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);
      const lat = s.widthMeters * 0.5 + (theme === 'desert' ? 12.2 : 12.6);
      const x = s.position.x + s.flatRight.x * lat;
      const z = s.position.z + s.flatRight.z * lat;
      if (!isClearOfRoad(x, z, 5.8)) continue;
      const y = groundMinY(x, z, 3.6) - 0.04;

      const pav = new THREE.Group();
      pav.position.set(x, y, z);
      pav.rotation.y = yaw;
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(6.0, 0.38, 6.0),
        Math.abs(off) % 16 === 0 || (theme === 'desert' && Math.abs(off) % 20 === 0) ? canopyMat : canopyAltMat
      );
      fascia.position.y = 3.25;
      fascia.castShadow = theme !== 'town';
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(4.3, 1.25, 4),
        Math.abs(off) % 16 === 0 || (theme === 'desert' && Math.abs(off) % 20 === 0) ? canopyMat : canopyAltMat
      );
      peak.position.y = 4.05;
      peak.rotation.y = Math.PI * 0.25;
      peak.castShadow = theme !== 'town';
      pav.add(fascia, peak);
      for (const lx of [-2.75, 2.75]) {
        for (const lz of [-2.75, 2.75]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.25, 6), legMat);
          pole.position.set(lx, 1.62, lz);
          pav.add(pole);
        }
      }
      paddockGroup.add(pav);
      if (theme === 'desert') {
        buckets.barrel.push({ x: x - 3.3, y, z: z + 2.2, rotY: 0.4, sx: 1.4 });
      }
    }
    mergeStaticGroupMeshes(paddockGroup);
    (theme === 'town' ? townNorthRuralGroup : group).add(paddockGroup);
  }

  // Trackside flags along corners & start/finish
  for (let i = 0; i < N; i += 14) {
    const s = samples[i];
    if (Math.abs(s.curvature) < 0.0055 && i > 22 && i < N - 22) continue;
    const side = s.curvature >= 0 ? 1 : -1;
    const lat = s.widthMeters * 0.5 + (s.zone === 'town' ? 3.5 : s.boundaryOffsetMeters + 2.6);
    const x = s.position.x + s.flatRight.x * side * lat;
    const z = s.position.z + s.flatRight.z * side * lat;
    if (isClearOfRoad(x, z, 1.8)) {
      buckets.flag.push({
        x,
        y: s.zone === 'town' ? s.position.y + 0.21 : terrain.getHeightAt(x, z) - 0.05,
        z,
        rotY: rng() * Math.PI * 2,
        sx: 1.8
      });
    }
  }

  // =========================================================================
  // 2. DISTRICT ARCHITECTURE, QUATERNIUS FOLIAGE & ENVIRONMENTAL DETAILS
  // =========================================================================
  const townBuildingSpecs = [
    { key: 'q-bldg-balcony2', scale: 3.35, halfW: 3.7, halfD: 4.3 },
    { key: 'q-bldg-columns2', scale: 3.35, halfW: 3.7, halfD: 4.3 },
    { key: 'q-bldg-gable2', scale: 3.35, halfW: 3.7, halfD: 4.2 },
    { key: 'q-bldg-shop2', scale: 3.35, halfW: 3.7, halfD: 4.2 },
    { key: 'q-bldg-wide2', scale: 3.05, halfW: 5.8, halfD: 4.0 },
    { key: 'q-bldg-balcony3', scale: 3.15, halfW: 3.5, halfD: 4.0 },
    { key: 'q-bldg-slim3', scale: 3.25, halfW: 2.0, halfD: 3.6 },
    { key: 'q-bldg-center4', scale: 2.95, halfW: 3.6, halfD: 3.8 }
  ];
  const parkedCarKeys = ['car-sedan', 'car-taxi', 'car-suv', 'car-hatchback'];

  const lampTransforms = [];
  const planterTransforms = [];
  const buntingSpans = [];
  const fenceTransforms = [];
  const hayBaleTransforms = [];
  const tireStackTransforms = [];
  const placedTownStructures = [];
  const placedSidewalkProps = [];

  function isClearOfTownStructures(x, z, radius) {
    for (let k = 0; k < placedTownStructures.length; k++) {
      const st = placedTownStructures[k];
      const dx = x - st.x;
      const dz = z - st.z;
      const minSep = radius + st.r;
      if (dx * dx + dz * dz < minSep * minSep) return false;
    }
    return true;
  }

  function isClearOfSidewalkProps(x, z, radius) {
    for (let k = 0; k < placedSidewalkProps.length; k++) {
      const sp = placedSidewalkProps[k];
      const dx = x - sp.x;
      const dz = z - sp.z;
      const minSep = radius + sp.r;
      if (dx * dx + dz * dz < minSep * minSep) return false;
    }
    return true;
  }

  for (let i = 4; i < N - 4; i++) {
    const s = samples[i];
    const yaw = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);

    // Red/White corner tire stacks on outside of tight turns
    if (i % 4 === 0 && Math.abs(s.curvature) > 0.013 && s.zone !== 'town') {
      const outSign = s.curvature > 0 ? 1 : -1;
      const lat = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 1.05;
      const x = s.position.x + s.flatRight.x * outSign * lat;
      const z = s.position.z + s.flatRight.z * outSign * lat;
      tireStackTransforms.push({ x, y: s.position.y, z, isRed: i % 8 === 0 });
    }

    if (s.zone === 'town') {
      const onWaterfrontEast =
        trackDef.hasHarborWater && s.position.x > 165 && s.position.z < -1035 && s.position.z > -1370;

      // Cohesive Multi-Story Coastal European Architecture facing the street (`+Z` front facade)
      if (i % 7 === 0) {
        for (const side of [-1, 1]) {
          if (onWaterfrontEast && side === 1) continue;

          const bSpec = townBuildingSpecs[Math.floor(rng() * townBuildingSpecs.length)];
          const sc = bSpec.scale * (0.94 + rng() * 0.14);
          // Front wall sits flush at outer edge of the 4.2m granite sidewalk (`halfW + 4.35 + halfD`)
          const lat = s.widthMeters * 0.5 + 4.45 + bSpec.halfD * (sc / bSpec.scale);
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          const bRadius = Math.max(bSpec.halfW, bSpec.halfD) * 0.92;

          if (isClearOfRoad(x, z, 4.4) && isClearOfTownStructures(x, z, bRadius)) {
            placedTownStructures.push({ x, z, r: bRadius });
            // Left side (`side = -1`): rotate `+Z` front facade to `+flatRight` (`yaw + PI/2`)
            // Right side (`side = +1`): rotate `+Z` front facade to `-flatRight` (`yaw - PI/2`)
            buckets[bSpec.key].push({
              x,
              y: s.position.y + 0.17,
              z,
              rotY: yaw + (side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
              sx: sc
            });
          }
        }
      }

      // Streetlights placed cleanly first on fixed 10-sample cadence so planters & benches never overlap lamp bases
      if (i % 10 === 0) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + 1.50;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfSidewalkProps(x, z, 1.4)) continue;
          placedSidewalkProps.push({ x, z, r: 1.5 });
          if (onWaterfrontEast) {
            buckets['q-streetlight-double'].push({
              x,
              y: s.position.y + 0.21,
              z,
              rotY: yaw + Math.PI * 0.5,
              sx: 5.1
            });
          } else {
            buckets['q-streetlight-single'].push({
              x,
              y: s.position.y + 0.21,
              z,
              rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
              sx: 5.1
            });
          }
        }
      }

      // Coastal Quaternius Palm Trees along Waterfront Promenade + Oak Street Planters in Town
      if (onWaterfrontEast && i % 10 === 5) {
        const lat = s.widthMeters * 0.5 + 2.85;
        const px = s.position.x + s.flatRight.x * lat;
        const pz = s.position.z + s.flatRight.z * lat;
        if (isClearOfSidewalkProps(px, pz, 2.2)) {
          placedSidewalkProps.push({ x: px, z: pz, r: 2.0 });
          planterTransforms.push({ x: px, y: s.position.y + 0.21, z: pz, rotY: yaw });
          buckets[i % 20 === 5 ? 'q-palm-1' : 'q-palm-2'].push({
            x: px,
            y: s.position.y + 0.42,
            z: pz,
            rotY: rng() * Math.PI * 2,
            sx: 2.05 + rng() * 0.35
          });
        }
      } else if (!onWaterfrontEast && i % 16 === 4) {
        const side = i % 32 === 4 ? -1 : 1;
        const lat = s.widthMeters * 0.5 + 2.75;
        const px = s.position.x + s.flatRight.x * side * lat;
        const pz = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(px, pz, 1.4) && isClearOfSidewalkProps(px, pz, 2.2)) {
          placedSidewalkProps.push({ x: px, z: pz, r: 1.9 });
          planterTransforms.push({ x: px, y: s.position.y + 0.21, z: pz, rotY: yaw });
          buckets['q-birch-1'].push({
            x: px,
            y: s.position.y + 0.42,
            z: pz,
            rotY: rng() * Math.PI * 2,
            sx: 1.75 + rng() * 0.35
          });
        }
      }

      if (!onWaterfrontEast && i % 28 === 12) {
        buntingSpans.push(s);
      }

      // Coastal Market Stalls & Cafe Bistros along Waterfront & Town Boulevards
      if (i % 24 === 8) {
        const side = onWaterfrontEast ? 1 : rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + (onWaterfrontEast ? 3.2 : 3.4);
        const mx = s.position.x + s.flatRight.x * side * lat;
        const mz = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(mx, mz, 2.0) && isClearOfTownStructures(mx, mz, 2.4) && isClearOfSidewalkProps(mx, mz, 2.4)) {
          placedTownStructures.push({ x: mx, z: mz, r: 2.2 });
          placedSidewalkProps.push({ x: mx, z: mz, r: 2.4 });
          buckets[i % 48 === 8 ? 'q-market-1' : 'q-market-2'].push({
            x: mx,
            y: s.position.y + 0.21,
            z: mz,
            rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
            sx: 2.75
          });
          buckets['q-crate'].push({
            x: mx + s.flatTangent.x * 2.1,
            y: s.position.y + 0.21,
            z: mz + s.flatTangent.z * 2.1,
            rotY: yaw + 0.35,
            sx: 5.4
          });
        }
      }

      if (i % 15 === 3) {
        const side = onWaterfrontEast ? 1 : rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 2.65;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 1.4) && isClearOfSidewalkProps(x, z, 1.8)) {
          placedSidewalkProps.push({ x, z, r: 1.5 });
          buckets.bench.push({
            x,
            y: s.position.y + 0.21,
            z,
            rotY: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
            sx: 0.9
          });
        }
      }

      if (i % 10 === 5) {
        const side = onWaterfrontEast ? -1 : rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 6.4;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 4.2) && isClearOfTownStructures(x, z, 2.8)) {
          placedTownStructures.push({ x, z, r: 2.6 });
          const pKey = parkedCarKeys[Math.floor(rng() * parkedCarKeys.length)];
          buckets[pKey].push({
            x,
            y: s.position.y + 0.17,
            z,
            rotY: yaw + (side > 0 ? 0 : Math.PI),
            sx: 1.48
          });
        }
      }

      // backdrop oaks & pines rising behind town rooflines
      if (i % 9 === 3) {
        const side = onWaterfrontEast ? -1 : rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 19.5 + rng() * 16;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 6.0) && isClearOfTownStructures(x, z, 4.2)) {
          buckets[i % 14 === 3 ? 'q-oak-1' : 'q-pine-2'].push({
            x,
            y: groundMinY(x, z, 2.5) - 0.12,
            z,
            rotY: rng() * Math.PI * 2,
            sx: 2.8 + rng() * 0.9
          });
        }
      }
    } else if (s.zone === 'desert') {
      // Redrock Canyon GP: Sedona boulders, sandstone spires, and real 3D Quaternius saguaro/prickly-pear cacti & agave
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + 8.5 + rng() * 52;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(x, z, 4.8)) continue;
          const y = groundMinY(x, z, 2.4) - 0.28;
          const r = rng();
          if (r < 0.24) {
            buckets['q-rock-1'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 7.5 + rng() * 6.5, sy: 8.5 + rng() * 8.0 });
          } else if (r < 0.44) {
            buckets['q-rock-1-ochre'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 6.8 + rng() * 5.8, sy: 5.8 + rng() * 5.2 });
          } else if (r < 0.62) {
            buckets['q-rock-4'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 6.2 + rng() * 5.8, sy: 4.5 + rng() * 3.8 });
          } else if (r < 0.78) {
            buckets['q-rock-6'].push({ x, y: y + 0.08, z, rotY: rng() * Math.PI * 2, sx: 3.6 + rng() * 3.2 });
          } else {
            const cKey = r < 0.90 ? 'q-cactus-1' : 'q-cactus-flower';
            buckets[cKey].push({
              x,
              y: terrain.getHeightAt(x, z) - 0.06,
              z,
              rotY: rng() * Math.PI * 2,
              sx: cKey === 'q-cactus-1' ? 2.4 + rng() * 1.4 : 1.7 + rng() * 0.8
            });
          }
        }
      }

      // Roadside desert saguaro, prickly-pear, sun-bleached canyon deadwood & dry scrub grass
      if (i % 4 === 1) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + 6.4 + rng() * 15;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(x, z, 3.4)) continue;
          const ty = terrain.getHeightAt(x, z) - 0.05;
          const r = rng();
          if (r < 0.24) {
            buckets['q-cactus-1'].push({ x, y: ty, z, rotY: rng() * Math.PI * 2, sx: 2.2 + rng() * 1.3 });
          } else if (r < 0.42) {
            buckets['q-cactus-2'].push({ x, y: ty, z, rotY: rng() * Math.PI * 2, sx: 1.9 + rng() * 0.9 });
          } else if (r < 0.58) {
            buckets['q-cactus-flower'].push({ x, y: ty, z, rotY: rng() * Math.PI * 2, sx: 1.5 + rng() * 0.7 });
          } else if (r < 0.74) {
            buckets['q-agave'].push({ x, y: ty, z, rotY: rng() * Math.PI * 2, sx: 1.2 + rng() * 0.8 });
          } else if (r < 0.88) {
            buckets['q-dead-tree'].push({ x, y: ty - 0.06, z, rotY: rng() * Math.PI * 2, sx: 2.4 + rng() * 1.1 });
          } else {
            buckets['q-wood-log'].push({ x, y: ty + 0.02, z, rotY: rng() * Math.PI * 2, sx: 1.3 + rng() * 0.5 });
          }
        }
      }

      // Dry desert bunchgrass tufts along canyon shoulders (wind-animated)
      if (i % 3 === 2) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + s.shoulderWidthMeters + 2.4 + rng() * 7.5;
          const gx = s.position.x + s.flatRight.x * side * lat;
          const gz = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(gx, gz, 1.9)) continue;
          buckets['q-grass-desert'].push({
            x: gx,
            y: terrain.getHeightAt(gx, gz) - 0.04,
            z: gz,
            rotY: rng() * Math.PI * 2,
            sx: 1.65 + rng() * 0.85,
            sy: 1.35 + rng() * 0.65,
            sz: 1.65 + rng() * 0.85
          });
        }
      }
    } else {
      // Countryside (Greenvale Circuit & Harbor Town Highland Overlook):
      // Rich natural Quaternius oak, birch, pine, weeping willow & golden-autumn woodlands
      if (i % 7 === 0) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + 9.2 + rng() * 52;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(x, z, 4.8)) continue;
          const y = groundMinY(x, z, 2.2) - 0.14;
          const r = rng();
          if (s.position.y < 4.5 && r < 0.22) {
            buckets['q-willow'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 3.1 + rng() * 1.1 });
          } else if (r < 0.28) {
            buckets['q-oak-1'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 3.1 + rng() * 1.4 });
          } else if (r < 0.48) {
            buckets['q-oak-2'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 2.7 + rng() * 1.2 });
          } else if (r < 0.62) {
            buckets['q-birch-1'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 2.6 + rng() * 1.1 });
          } else if (r < 0.78) {
            buckets['q-pine-1'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 3.0 + rng() * 1.3 });
          } else if (r < 0.90) {
            buckets['q-oak-autumn'].push({ x, y, z, rotY: rng() * Math.PI * 2, sx: 2.6 + rng() * 1.1 });
          } else if (r < 0.96) {
            buckets['q-rock-moss'].push({
              x,
              y: y + 0.05,
              z,
              rotY: rng() * Math.PI * 2,
              sx: 2.4 + rng() * 1.8,
              sy: 1.6 + rng() * 1.1,
              sz: 2.4 + rng() * 1.8
            });
          } else {
            buckets['q-wood-log'].push({ x, y: y + 0.10, z, rotY: rng() * Math.PI * 2, sx: 1.4 + rng() * 0.45 });
          }
        }
      }

      // Wind-Swaying 3D Countryside Verge Grass Tufts (`q-grass-1`, `q-grass-2`) — eliminates bare shoulder triangles
      if (i % 5 === 0) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + s.shoulderWidthMeters + 1.95 + rng() * 8.0;
          const gx = s.position.x + s.flatRight.x * side * lat;
          const gz = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(gx, gz, 1.5)) continue;
          const gy = terrain.getHeightAt(gx, gz) - 0.04;
          if (rng() < 0.52) {
            buckets['q-grass-1'].push({
              x: gx,
              y: gy,
              z: gz,
              rotY: rng() * Math.PI * 2,
              sx: 1.55 + rng() * 0.75,
              sy: 0.78 + rng() * 0.35,
              sz: 1.55 + rng() * 0.75
            });
          } else {
            buckets['q-grass-2'].push({
              x: gx,
              y: gy,
              z: gz,
              rotY: rng() * Math.PI * 2,
              sx: 2.15 + rng() * 0.90,
              sy: 1.65 + rng() * 0.65,
              sz: 2.15 + rng() * 0.90
            });
          }
        }
      }

      // 3D Quaternius Hedgerow Bushes, Berry Shrubs & Wildflowers
      if (i % 6 === 2) {
        for (const side of [-1, 1]) {
          const lat = s.widthMeters * 0.5 + s.shoulderWidthMeters + 3.8 + rng() * 10.5;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (!isClearOfRoad(x, z, 2.6)) continue;
          const ty = terrain.getHeightAt(x, z) - 0.05;
          buckets[rng() < 0.55 ? 'q-bush-1' : 'q-bush-berries'].push({
            x,
            y: ty,
            z,
            rotY: rng() * Math.PI * 2,
            sx: 1.05 + rng() * 0.70
          });
          if (rng() < 0.65) {
            const fx = x + (rng() - 0.5) * 2.4;
            const fz = z + (rng() - 0.5) * 2.4;
            buckets['q-flowers'].push({
              x: fx,
              y: terrain.getHeightAt(fx, fz) - 0.04,
              z: fz,
              rotY: rng() * Math.PI * 2,
              sx: 1.25 + rng() * 0.65
            });
          }
        }
      }

      // Countryside Wooden Post-and-Rail Fences ONLY on open sides WITHOUT steel guardrails
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const hasSteel = side < 0 ? hasGuardrailLeft?.[i] : hasGuardrailRight?.[i];
          if (hasSteel) continue;
          const lat = s.widthMeters * 0.5 + s.shoulderWidthMeters + 2.8;
          const x = s.position.x + s.flatRight.x * side * lat;
          const z = s.position.z + s.flatRight.z * side * lat;
          if (isClearOfRoad(x, z, 1.8)) {
            fenceTransforms.push({ x, y: terrain.getHeightAt(x, z), z, rotY: yaw });
          }
        }
      }

      // Distant hillside pine stands
      if (i % 22 === 8) {
        const side = rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 42 + rng() * 48;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 14.0)) {
          buckets['q-pine-2'].push({
            x,
            y: groundMinY(x, z, 3.0) - 0.25,
            z,
            rotY: rng() * Math.PI * 2,
            sx: 3.8 + rng() * 1.6
          });
        }
      }

      // Rural Countryside Cottages (`q-cottage-*`), Farmsteads, Tractors & Golden Hay Bales
      if (i % 46 === 22) {
        const side = rng() > 0.5 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + 24 + rng() * 12;
        const x = s.position.x + s.flatRight.x * side * lat;
        const z = s.position.z + s.flatRight.z * side * lat;
        if (isClearOfRoad(x, z, 10.0)) {
          const ruralCottages = ['q-cottage-gable1', 'q-cottage-round1'];
          const rKey = ruralCottages[Math.floor(rng() * ruralCottages.length)];
          buckets[rKey].push({
            x,
            y: groundMinY(x, z, 3.5) - 0.16,
            z,
            rotY: yaw + (side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
            sx: 3.2
          });
          buckets.tractor.push({
            x: x + 6.4,
            y: terrain.getHeightAt(x + 6.4, z + 3.0) - 0.04,
            z: z + 3.0,
            rotY: yaw + 0.6,
            sx: 2.2
          });
          for (let b = 0; b < 3; b++) {
            const bx = x + (b - 1) * 5.6 + 4.5;
            const bz = z - 6.5 - b * 3.4;
            if (isClearOfRoad(bx, bz, 6.0)) {
              hayBaleTransforms.push({
                x: bx,
                y: terrain.getHeightAt(bx, bz) + 0.65,
                z: bz,
                rotY: rng() * Math.PI
              });
            }
          }
          // Golden wind-swaying wheat field patch beside each farmstead
          for (let wr = 0; wr < 4; wr++) {
            for (let wc = 0; wc < 4; wc++) {
              const wx = x + (side > 0 ? 11.5 : -11.5) + (wc - 1.5) * 2.1 + (rng() - 0.5) * 0.6;
              const wz = z + (wr - 1.5) * 2.1 + (rng() - 0.5) * 0.6;
              if (isClearOfRoad(wx, wz, 5.5)) {
                buckets['q-wheat'].push({
                  x: wx,
                  y: terrain.getHeightAt(wx, wz) - 0.05,
                  z: wz,
                  rotY: rng() * Math.PI * 2,
                  sx: 7.5 + rng() * 2.2,
                  sy: 1.35 + rng() * 0.35,
                  sz: 7.5 + rng() * 2.2
                });
              }
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // 3. SIGNATURE BIOME LANDMARKS
  // =========================================================================

  // 3A. GREENVALE CIRCUIT: Fair Ferris Wheel + Paddock Village + Red Timber Barns, Grain Silos & Animated Windmills
  let ferrisLightWheel = null;
  if (theme === 'countryside') {
    const ferrisGltf = assetManager?.getModel('ferris-wheel');
    if (ferrisGltf) {
      const s = sampledTrack.getSampleAtDistance(52);
      const fx = s.position.x + s.flatRight.x * 34;
      const fz = s.position.z + s.flatRight.z * 34;
      if (isClearOfRoad(fx, fz, 12)) {
        const fy = groundMinY(fx, fz, 4.5) - 0.1;
        addInstancedBatch(
          group,
          ferrisGltf,
          [{ x: fx, y: fy, z: fz, rotY: 0.65, sx: 13.5 }],
          { castShadow: true, receiveShadow: true, name: 'Inst_FairFerrisWheel' }
        );

        // Rotating illuminated fair LED Rim & Gondola Lights around the Ferris wheel hub
        ferrisLightWheel = new THREE.Group();
        ferrisLightWheel.position.set(fx, fy + 16.2, fz);
        ferrisLightWheel.rotation.y = 0.65;
        const ledRingMat = new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          emissive: 0xff6b2b,
          emissiveIntensity: 1.9,
          roughness: 0.2
        });
        const ledCyanMat = new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0x00e5ff,
          emissiveIntensity: 1.9,
          roughness: 0.2
        });
        const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.14, 8, 36), ledRingMat);
        const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.11, 8, 28), ledCyanMat);
        ferrisLightWheel.add(outerHalo, innerHalo);
        for (let sp = 0; sp < 12; sp++) {
          const a = (sp / 12) * Math.PI * 2;
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 8, 6),
            sp % 2 === 0 ? ledRingMat : ledCyanMat
          );
          bulb.position.set(Math.cos(a) * 9.2, Math.sin(a) * 9.2, 0.22);
          ferrisLightWheel.add(bulb);
        }
        mergeStaticGroupMeshes(ferrisLightWheel);
        group.add(ferrisLightWheel);

        // Fair Village Gazebo & Market Stalls beside the Ferris Wheel
        buckets['q-gazebo'].push({ x: fx - 12.5, y: terrain.getHeightAt(fx - 12.5, fz + 8), z: fz + 8, rotY: -0.6, sx: 3.5 });
        buckets['q-market-1'].push({ x: fx - 15.0, y: terrain.getHeightAt(fx - 15.0, fz - 4), z: fz - 4, rotY: -0.8, sx: 2.8 });
        buckets['q-market-2'].push({ x: fx - 11.0, y: terrain.getHeightAt(fx - 11.0, fz - 9), z: fz - 9, rotY: -0.4, sx: 2.8 });
      }
    }

    // Stylized Quaternius Barns & Grain Silos on Countryside Ridges
    for (const dFrac of [0.17, 0.64]) {
      const bs = sampledTrack.getSampleAtDistance(sampledTrack.totalLengthMeters * dFrac);
      const side = dFrac < 0.4 ? -1 : 1;
      const bx = bs.position.x + bs.flatRight.x * side * 36;
      const bz = bs.position.z + bs.flatRight.z * side * 36;
      if (!isClearOfRoad(bx, bz, 14)) continue;
      const by = groundMinY(bx, bz, 5.5) - 0.15;
      const bYaw = Math.atan2(-bs.flatTangent.x, -bs.flatTangent.z) + (side < 0 ? 0.4 : -0.4);
      buckets['q-barn'].push({ x: bx, y: by, z: bz, rotY: bYaw, sx: 1.9 });
      const sxPos = bx + Math.cos(bYaw) * 10.5 - Math.sin(bYaw) * -3.5;
      const szPos = bz - Math.sin(bYaw) * 10.5 + Math.cos(bYaw) * -3.5;
      if (isClearOfRoad(sxPos, szPos, 8)) {
        buckets['q-silo'].push({
          x: sxPos,
          y: groundMinY(sxPos, szPos, 2.5) - 0.10,
          z: szPos,
          rotY: bYaw,
          sx: 1.85
        });
      }
    }

    // Animated Stone & Timber Countryside Windmills (`q-windmill` with merged tower + spinning `Mill_Blades`)
    const millGltf = assetManager?.getModel('q-windmill');
    if (millGltf?.scene) {
      for (const [mIdx, dFrac] of [0.34, 0.84].entries()) {
        const ms = sampledTrack.getSampleAtDistance(sampledTrack.totalLengthMeters * dFrac);
        const side = mIdx === 0 ? 1 : -1;
        const mx = ms.position.x + ms.flatRight.x * side * 34;
        const mz = ms.position.z + ms.flatRight.z * side * 34;
        if (!isClearOfRoad(mx, mz, 12)) continue;

        const millClone = millGltf.scene.clone(true);
        millClone.position.set(mx, groundMinY(mx, mz, 4.0) - 0.12, mz);
        millClone.scale.setScalar(3.35);
        millClone.rotation.y = Math.atan2(-ms.flatTangent.x, -ms.flatTangent.z) + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);

        millClone.updateMatrixWorld(true);
        let bladesNode = null;
        millClone.traverse((c) => {
          if (c.name === 'Mill_Blades') {
            bladesNode = c;
          }
        });
        const bladeMatInMill = bladesNode
          ? millClone.matrixWorld.clone().invert().multiply(bladesNode.matrixWorld)
          : null;
        if (bladesNode && bladesNode.parent) {
          bladesNode.parent.remove(bladesNode);
        }
        millClone.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = mIdx === 0;
            c.receiveShadow = true;
          }
        });
        mergeStaticGroupMeshes(millClone);
        if (bladesNode) {
          if (bladeMatInMill) {
            bladeMatInMill.decompose(bladesNode.position, bladesNode.quaternion, bladesNode.scale);
          }
          bladesNode.traverse((c) => {
            if (c.isMesh) {
              c.castShadow = false;
              c.receiveShadow = true;
            }
          });
          millClone.add(bladesNode);
          animatedWindmillBlades.push({ node: bladesNode, speed: 0.95 + mIdx * 0.22 });
        }
        group.add(millClone);
      }
    }
  }

  // 3B. HARBOR TOWN SPRINT: Mediterranean Civic Piazza & Fountain Square + Marina Fleet + Lighthouse
  const townNearDetailGroup = new THREE.Group();
  townNearDetailGroup.name = 'HarborTownNearDetails';
  const townMidDetailGroup = new THREE.Group();
  townMidDetailGroup.name = 'HarborTownMidDetails';
  const townNorthZoneGroup = new THREE.Group();
  townNorthZoneGroup.name = 'HarborTownNorthZone';
  const townSouthZoneGroup = new THREE.Group();
  townSouthZoneGroup.name = 'HarborTownSouthZone';
  let marinaGroup = null;
  if (theme === 'town') {
    group.add(townNearDetailGroup, townMidDetailGroup, townNorthZoneGroup, townSouthZoneGroup);
    const finCp = sampledTrack.checkpoints[sampledTrack.checkpoints.length - 1];
    const finS = sampledTrack.getSampleAtDistance(finCp.distanceMeters + 22);
    const yawFin = Math.atan2(-finS.flatTangent.x, -finS.flatTangent.z);

    const fountainGltf = assetManager?.getModel('fountain');
    if (fountainGltf) {
      const fx = finS.position.x + finS.flatRight.x * 14.0;
      const fz = finS.position.z + finS.flatRight.z * 14.0;
      const fy = finS.position.y + 0.17;
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(4.6, 5.0, 0.30, 24),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.76 })
      );
      plinth.position.set(fx, fy + 0.08, fz);
      plinth.receiveShadow = true;
      townNearDetailGroup.add(plinth);

      addInstancedBatch(
        townNearDetailGroup,
        fountainGltf,
        [{ x: fx, y: fy + 0.20, z: fz, rotY: 0, sx: 6.5 }],
        { castShadow: false, receiveShadow: true, name: 'Inst_fountain', stripBelowY: 0.055 }
      );

      // Shimmering turquoise basin disk + animated rising water spray plumes inside the Finish Plaza Fountain
      const basinWater = new THREE.Mesh(
        new THREE.CircleGeometry(3.45, 24),
        new THREE.MeshStandardMaterial({
          color: 0x14b8a6,
          emissive: 0x0d9488,
          emissiveIntensity: 0.45,
          roughness: 0.12,
          metalness: 0.55
        })
      );
      basinWater.rotation.x = -Math.PI * 0.5;
      basinWater.position.set(fx, fy + 0.88, fz);
      townNearDetailGroup.add(basinWater);

      const jetMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const jetInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 2.0, 10), jetMat, 5);
      for (let j = 0; j < 5; j++) {
        const isCenter = j === 0;
        const a = ((j - 1) / 4) * Math.PI * 2;
        const rJet = isCenter ? 0 : 1.35;
        const baseJetY = fy + (isCenter ? 2.45 : 1.65);
        const sx = isCenter ? 1.4 : 0.88;
        const syBase = isCenter ? 1.4 : 0.85;
        const jx = fx + Math.cos(a) * rJet;
        const jz = fz + Math.sin(a) * rJet;
        _dummy.position.set(jx, baseJetY, jz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(sx, syBase, sx);
        _dummy.updateMatrix();
        jetInst.setMatrixAt(j, _dummy.matrix);
        animatedFountainJets.push({ inst: jetInst, idx: j, x: jx, baseY: baseJetY, z: jz, sx, syBase, phase: j * 1.1 });
      }
      jetInst.instanceMatrix.needsUpdate = true;
      townNearDetailGroup.add(jetInst);

      // Flanking Scenic Park Gazebo & Market Stalls strictly off-road along the Civic Finish Square
      const gazeboX = fx + finS.flatRight.x * 16.0;
      const gazeboZ = fz + finS.flatRight.z * 16.0;
      if (isClearOfRoad(gazeboX, gazeboZ, 4.5)) {
        buckets['q-gazebo'].push({ x: gazeboX, y: fy + 0.05, z: gazeboZ, rotY: yawFin, sx: 3.6 });
      }
      for (const [mIdx, tangentOff] of [-9.5, 9.5].entries()) {
        const mx = fx + finS.flatTangent.x * tangentOff + finS.flatRight.x * 4.5;
        const mz = fz + finS.flatTangent.z * tangentOff + finS.flatRight.z * 4.5;
        if (isClearOfRoad(mx, mz, 3.8)) {
          buckets[mIdx === 0 ? 'q-market-1' : 'q-market-2'].push({
            x: mx,
            y: fy + 0.05,
            z: mz,
            rotY: yawFin + (mIdx === 0 ? -0.45 : 0.45),
            sx: 2.8
          });
        }
      }
    }

    // Cohesive Mediterranean Civic Piazza framing the Harbor Town Finish Gate vista
    {
      const endS = sampledTrack.samples[sampledTrack.samples.length - 1];
      const lx = endS.position.x + endS.flatTangent.x * 20.0;
      const lz = endS.position.z + endS.flatTangent.z * 20.0;
      const ly = endS.position.y + 0.10;
      const faceYaw = yawFin; // Front facades & balconies facing approaching racers down the finish straight

      const plazaSlab = new THREE.Mesh(
        new THREE.BoxGeometry(66, 0.45, 48),
        new THREE.MeshStandardMaterial({
          color: 0xd6d3c8,
          map: assetManager?.getTexture('cobble-diff') || assetManager?.getTexture('concrete-diff') || null,
          roughness: 0.84
        })
      );
      plazaSlab.position.set(lx, ly - 0.12, lz);
      plazaSlab.rotation.y = yawFin;
      plazaSlab.receiveShadow = true;
      townSouthZoneGroup.add(plazaSlab);

      // Curved arc of matching Quaternius coastal facades closing the horizon behind the finish line
      const piazzaSpecs = [
        { key: 'q-bldg-center4', fwd: 10.0, lat: 0.0, rotOff: 0.0, sx: 4.35 },
        { key: 'q-bldg-columns2', fwd: 4.0, lat: -15.5, rotOff: 0.32, sx: 3.75 },
        { key: 'q-bldg-balcony3', fwd: 4.0, lat: 15.5, rotOff: -0.32, sx: 3.75 },
        { key: 'q-bldg-wide2', fwd: -5.5, lat: -26.5, rotOff: 0.65, sx: 3.55 },
        { key: 'q-bldg-gable2', fwd: -5.5, lat: 26.5, rotOff: -0.65, sx: 3.65 }
      ];
      for (const spec of piazzaSpecs) {
        const bx = lx + endS.flatTangent.x * spec.fwd + endS.flatRight.x * spec.lat;
        const bz = lz + endS.flatTangent.z * spec.fwd + endS.flatRight.z * spec.lat;
        if (buckets[spec.key]) {
          buckets[spec.key].push({ x: bx, y: ly + 0.08, z: bz, rotY: faceYaw + spec.rotOff, sx: spec.sx });
        }
      }

      // Coastal palms & lush oaks framing the Civic Piazza silhouette
      for (const [pIdx, pSpec] of [
        { fwd: -2.0, lat: -10.5, key: 'q-palm-1', sx: 4.4 },
        { fwd: -2.0, lat: 10.5, key: 'q-palm-2', sx: 4.5 },
        { fwd: 8.0, lat: -22.0, key: 'q-oak-1', sx: 4.6 },
        { fwd: 8.0, lat: 22.0, key: 'q-oak-2', sx: 4.6 },
        { fwd: 16.0, lat: -9.0, key: 'q-pine-1', sx: 4.8 },
        { fwd: 16.0, lat: 9.0, key: 'q-pine-2', sx: 4.8 }
      ].entries()) {
        const px = lx + endS.flatTangent.x * pSpec.fwd + endS.flatRight.x * pSpec.lat;
        const pz = lz + endS.flatTangent.z * pSpec.fwd + endS.flatRight.z * pSpec.lat;
        if (buckets[pSpec.key]) {
          buckets[pSpec.key].push({ x: px, y: ly + 0.05, z: pz, rotY: pIdx * 1.1, sx: pSpec.sx });
        }
      }

      // Coastal stone civic tower rising behind the center plaza facade as a skyline anchor
      const piazzaTowerGltf = assetManager?.getModel('tower');
      if (piazzaTowerGltf) {
        const tx = lx + endS.flatTangent.x * 22.0;
        const tz = lz + endS.flatTangent.z * 22.0;
        addInstancedBatch(
          townSouthZoneGroup,
          piazzaTowerGltf,
          [{ x: tx, y: ly, z: tz, rotY: faceYaw, sx: 6.2 }],
          { castShadow: false, receiveShadow: true, name: 'Inst_CivicPiazzaTower', tintHex: 0xefe5d2, tintStrength: 0.45 }
        );
      }
    }

    // Overhead fair bunting across narrow Town Boulevards
    if (buntingSpans.length > 0) {
      const cableGeo = new THREE.BoxGeometry(1.0, 0.035, 0.035);
      const cableMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
      const cableInst = new THREE.InstancedMesh(cableGeo, cableMat, buntingSpans.length);

      const pennantColors = [0xe04812, 0x0284c7, 0xeab308, 0x0d9488, 0xe11d48];
      const penGeo = new THREE.ConeGeometry(0.22, 0.50, 3);
      penGeo.rotateX(Math.PI);
      const penMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const penInst = new THREE.InstancedMesh(penGeo, penMat, buntingSpans.length * 9);
      const _pCol = new THREE.Color();
      let fIdx = 0;

      buntingSpans.forEach((bs, sIdx) => {
        const spanW = bs.widthMeters + 3.2;
        const yawB = Math.atan2(-bs.flatTangent.x, -bs.flatTangent.z);
        _dummy.position.set(bs.position.x, bs.position.y + 5.5, bs.position.z);
        _dummy.rotation.set(0, yawB, 0);
        _dummy.scale.set(spanW, 1, 1);
        _dummy.updateMatrix();
        cableInst.setMatrixAt(sIdx, _dummy.matrix);

        const cosB = Math.cos(yawB);
        const sinB = Math.sin(yawB);
        for (let k = -4; k <= 4; k++) {
          const lx = k * (spanW / 10);
          const ly = -0.24 - (1 - Math.abs(k) / 5) * 0.20;
          _dummy.position.set(bs.position.x + cosB * lx, bs.position.y + 5.5 + ly, bs.position.z - sinB * lx);
          _dummy.rotation.set(0, yawB, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          penInst.setMatrixAt(fIdx, _dummy.matrix);
          _pCol.setHex(pennantColors[(k + sIdx + 10) % pennantColors.length]);
          penInst.setColorAt(fIdx, _pCol);
          fIdx++;
        }
      });
      cableInst.instanceMatrix.needsUpdate = true;
      penInst.instanceMatrix.needsUpdate = true;
      if (penInst.instanceColor) penInst.instanceColor.needsUpdate = true;
      townNearDetailGroup.add(cableInst, penInst);
    }
  }

  if (trackDef.hasHarborWater) {
    marinaGroup = new THREE.Group();
    marinaGroup.name = 'HarborMarinaDistrict';

    // Granite Waterfront Seawall & Promenade Balustrade
    const seawallMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: assetManager?.getTexture('concrete-diff') || null,
      roughness: 0.80
    });
    const railIronMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 390), seawallMat);
    seawall.position.set(239.0, -0.55, -1195);
    seawall.receiveShadow = true;
    marinaGroup.add(seawall);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 384), railIronMat);
    topRail.position.set(237.2, 2.02, -1195);
    marinaGroup.add(topRail);

    // Timber Marina Piers & Mooring Pilings
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.86 });
    const pilingMat = new THREE.MeshStandardMaterial({ color: 0x453222, roughness: 0.9 });
    for (const pierZ of [-1145, -1245]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.42, 7.0), deckMat);
      deck.position.set(260, -0.22, pierZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      marinaGroup.add(deck);
      for (let px = 242; px <= 280; px += 6.2) {
        for (const pz of [pierZ - 3.0, pierZ + 3.0]) {
          const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.2, 8), pilingMat);
          pile.position.set(px, -1.9, pz);
          marinaGroup.add(pile);
        }
      }
    }

    mergeStaticGroupMeshes(marinaGroup);

    // Multi-Material Quaternius Tall Ship (`q-tallship`), Coastal Cruiser (`q-cruiseship`), and Marina Sailboats (`q-sailboat`)
    const tallShipGltf = assetManager?.getModel('q-tallship');
    if (tallShipGltf) {
      const tallShipTransforms = [{ x: 322, y: -1.22, z: -1195, rotY: -0.45, sx: 3.5 }];
      const tallMeshes = addInstancedBatch(marinaGroup, tallShipGltf, tallShipTransforms, {
        castShadow: false,
        receiveShadow: true,
        name: 'Inst_HarborTallShip'
      });
      if (tallMeshes) {
        animatedBoatBatches.push({ meshes: tallMeshes, transforms: tallShipTransforms });
      }
    }

    const cruiseGltf = assetManager?.getModel('q-cruiseship');
    if (cruiseGltf) {
      addInstancedBatch(
        marinaGroup,
        cruiseGltf,
        [{ x: 385, y: -1.28, z: -1310, rotY: 0.35, sx: 2.1 }],
        { castShadow: false, receiveShadow: true, name: 'Inst_HarborCruiseShip' }
      );
    }

    const sailboatGltf = assetManager?.getModel('q-sailboat');
    if (sailboatGltf) {
      const sailTransforms = [
        { x: 274, y: -1.22, z: -1136, rotY: 0.2, sx: 8.5 },
        { x: 282, y: -1.22, z: -1254, rotY: -0.3, sx: 8.8 },
        { x: 266, y: -1.22, z: -1154, rotY: 1.4, sx: 7.6 },
        { x: 268, y: -1.22, z: -1236, rotY: -1.2, sx: 7.8 },
        { x: 312, y: -1.22, z: -1095, rotY: 0.7, sx: 9.2 }
      ];
      const sailMeshes = addInstancedBatch(townNearDetailGroup, sailboatGltf, sailTransforms, {
        castShadow: false,
        receiveShadow: true,
        name: 'Inst_HarborSailboats'
      });
      if (sailMeshes) {
        animatedBoatBatches.push({ meshes: sailMeshes, transforms: sailTransforms });
      }
    }

    // Wooden Rowboats / Skiffs moored alongside the timber marina piers + Dockside Cargo Crates
    const rowBoatGltf = assetManager?.getModel('q-boat-row');
    if (rowBoatGltf) {
      const skiffTransforms = [
        { x: 254, y: -1.20, z: -1139, rotY: 1.55, sx: 6.2 },
        { x: 268, y: -1.20, z: -1151, rotY: -1.52, sx: 5.9 },
        { x: 256, y: -1.20, z: -1239, rotY: 1.60, sx: 6.1 },
        { x: 270, y: -1.20, z: -1251, rotY: -1.58, sx: 6.4 }
      ];
      const skiffMeshes = addInstancedBatch(townNearDetailGroup, rowBoatGltf, skiffTransforms, {
        castShadow: false,
        receiveShadow: true,
        name: 'Inst_HarborSkiffs'
      });
      if (skiffMeshes) {
        animatedBoatBatches.push({ meshes: skiffMeshes, transforms: skiffTransforms });
      }
    }

    for (const pierZ of [-1145, -1245]) {
      buckets['q-crate'].push(
        { x: 246.5, y: 0.0, z: pierZ - 1.8, rotY: 0.2, sx: 5.8 },
        { x: 247.6, y: 0.0, z: pierZ - 1.5, rotY: 0.9, sx: 5.0 },
        { x: 264.0, y: 0.0, z: pierZ + 1.9, rotY: -0.4, sx: 5.5 }
      );
      buckets.barrel.push({ x: 248.5, y: 0.0, z: pierZ + 1.8, rotY: 0.5, sx: 1.35 });
    }

    // Coastal Headland Lighthouse (`tower.gltf`) + Rotating Warm Beacon
    const towerGltf = assetManager?.getModel('tower');
    if (towerGltf) {
      const rockPlinth = new THREE.Mesh(
        new THREE.CylinderGeometry(11, 16, 4.5, 12),
        new THREE.MeshStandardMaterial({
          color: 0x7c8594,
          map: assetManager?.getTexture('rock-diff') || null,
          roughness: 0.9
        })
      );
      rockPlinth.position.set(276, 0.6, -1385);
      marinaGroup.add(rockPlinth);

      addInstancedBatch(
        marinaGroup,
        towerGltf,
        [{ x: 276, y: 2.6, z: -1385, rotY: -0.6, sx: 5.6 }],
        { castShadow: true, receiveShadow: true, name: 'Inst_CoastalLighthouse', tintHex: 0xf0e8da, tintStrength: 0.25 }
      );

      lighthouseBeam = new THREE.Group();
      lighthouseBeam.position.set(276, 22.6, -1385);
      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      const coneGeo = new THREE.ConeGeometry(3.8, 26, 12, 1, true);
      coneGeo.rotateX(Math.PI * 0.5);
      coneGeo.translate(0, 0, 13);
      const beamCone = new THREE.Mesh(
        coneGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      lighthouseBeam.add(lantern, beamCone);
      marinaGroup.add(lighthouseBeam);
    }

    const ferrisGltf = assetManager?.getModel('ferris-wheel');
    if (ferrisGltf) {
      addInstancedBatch(
        marinaGroup,
        ferrisGltf,
        [{ x: 245, y: 0.95, z: -1015, rotY: -0.75, sx: 11.0 }],
        { castShadow: true, receiveShadow: true, name: 'Inst_HarborFerrisWheel' }
      );
    }

    group.add(marinaGroup);
  }

  // 3C. REDROCK CANYON GP: Faceted Stratified Sandstone Canyon Arches
  if (theme === 'desert') {
    const rock1Gltf = assetManager?.getModel('q-rock-1');
    const rock4Gltf = assetManager?.getModel('q-rock-4');
    const archIndices = [Math.floor(N * 0.30), Math.floor(N * 0.68)];

    // Procedural sculpted faceted sandstone arch with horizontal geological strata bands
    const archRings = 19;
    const archSides = 7;
    const spanHalf = 17.5;
    const ringVerts = [];
    const strataPalette = [
      new THREE.Color(0xb84c2b),
      new THREE.Color(0xd86e42),
      new THREE.Color(0xe6a36b),
      new THREE.Color(0xc95e35),
      new THREE.Color(0xdf8f58)
    ];

    for (let i = 0; i <= archRings; i++) {
      const t = (i / archRings) * 2 - 1; // -1 .. +1
      const cx = t * spanHalf;
      const cy = 14.6 * (1 - Math.pow(Math.abs(t), 1.9)) - 2.6;
      const dYdT = -14.6 * 1.9 * Math.pow(Math.max(0.02, Math.abs(t)), 0.9) * Math.sign(t || 0.001);
      const tang = new THREE.Vector3(spanHalf, dYdT, 0).normalize();
      const perpXY = new THREE.Vector3(-tang.y, tang.x, 0).normalize();

      // Thicker grounded sandstone piers -> leaner carved natural bridge crown
      const baseFlare = 1 + Math.pow(Math.abs(t), 2.4) * 1.35;
      const rx = 2.15 * baseFlare;
      const rz = 2.95 * baseFlare;
      const ring = [];
      for (let sIdx = 0; sIdx < archSides; sIdx++) {
        const ang = (sIdx / archSides) * Math.PI * 2 + (i % 2) * 0.14;
        const facetNoise = 0.84 + Math.sin(i * 2.17 + sIdx * 1.73) * 0.16;
        const rPerp = Math.cos(ang) * rx * facetNoise;
        const rZ = Math.sin(ang) * rz * facetNoise;
        const vx = cx + perpXY.x * rPerp;
        const vy = cy + perpXY.y * rPerp;
        const vz = rZ;
        ring.push(new THREE.Vector3(vx, vy, vz));
      }
      ringVerts.push(ring);
    }

    const archPos = [];
    const archCol = [];
    const bandColor = new THREE.Color();
    const getStrataColor = (yVal, xVal) => {
      const hNorm = THREE.MathUtils.clamp((yVal + 1.5 + Math.sin(xVal * 0.22) * 0.85) / 16.0, 0, 0.999);
      const fIdx = hNorm * strataPalette.length;
      const idxA = Math.floor(fIdx);
      const idxB = Math.min(strataPalette.length - 1, idxA + 1);
      bandColor.copy(strataPalette[idxA]).lerp(strataPalette[idxB], fIdx - idxA);
      return bandColor;
    };

    const pushTriCol = (a, b, c) => {
      archPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (const p of [a, b, c]) {
        const col = getStrataColor(p.y, p.x);
        archCol.push(col.r, col.g, col.b);
      }
    };

    for (let i = 0; i < archRings; i++) {
      const rA = ringVerts[i];
      const rB = ringVerts[i + 1];
      for (let sIdx = 0; sIdx < archSides; sIdx++) {
        const sNext = (sIdx + 1) % archSides;
        pushTriCol(rA[sIdx], rB[sNext], rB[sIdx]);
        pushTriCol(rA[sIdx], rA[sNext], rB[sNext]);
      }
    }

    const archGeo = new THREE.BufferGeometry();
    archGeo.setAttribute('position', new THREE.Float32BufferAttribute(archPos, 3));
    archGeo.setAttribute('color', new THREE.Float32BufferAttribute(archCol, 3));
    archGeo.computeVertexNormals();
    const archMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.02
    });
    const archInst = new THREE.InstancedMesh(archGeo, archMat, archIndices.length);
    archInst.name = 'Inst_DesertStratifiedArch';
    archInst.castShadow = true;
    archInst.receiveShadow = true;

    const screeTransforms = [];
    for (let ai = 0; ai < archIndices.length; ai++) {
      const s = samples[archIndices[ai] % N];
      if (!s) continue;
      const yaw = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);
      _dummy.position.set(s.position.x, s.position.y, s.position.z);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      archInst.setMatrixAt(ai, _dummy.matrix);

      for (const side of [-1, 1]) {
        const px = s.position.x + s.flatRight.x * side * (spanHalf - 0.6);
        const pz = s.position.z + s.flatRight.z * side * (spanHalf - 0.6);
        const py = terrain.getHeightAt(px, pz) - 0.6;
        screeTransforms.push({ x: px, y: py, z: pz, rotY: yaw + side * 0.5, sx: 6.4, sy: 6.2, sz: 5.8 });
        screeTransforms.push({
          x: px + s.flatTangent.x * 3.8 * side,
          y: terrain.getHeightAt(px + s.flatTangent.x * 3.8 * side, pz + s.flatTangent.z * 3.8 * side) - 0.4,
          z: pz + s.flatTangent.z * 3.8 * side,
          rotY: yaw - side * 0.8,
          sx: 4.5,
          sy: 3.4,
          sz: 4.4
        });
      }
    }
    archInst.instanceMatrix.needsUpdate = true;
    group.add(archInst);

    const screeGltf = rock4Gltf || rock1Gltf;
    if (screeGltf) {
      addInstancedBatch(group, screeGltf, screeTransforms, {
        castShadow: true,
        receiveShadow: true,
        name: 'Inst_DesertArchScree',
        tintHex: 0xd87044
      });
    }

    // Architectural Sunset lantern Totems flanking each Canyon Arch entrance
    const brazierGroup = new THREE.Group();
    const brazierIronMat = new THREE.MeshStandardMaterial({ color: 0x182232, metalness: 0.68, roughness: 0.36 });
    const brazierFlameMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff6b1a,
      emissiveIntensity: 2.1,
      roughness: 0.18
    });
    for (const aIdx of archIndices) {
      const s = samples[Math.max(0, aIdx - 6) % N];
      const lat = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 1.55;
      const yawB = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);
      for (const side of [-1, 1]) {
        const bx = s.position.x + s.flatRight.x * side * lat;
        const bz = s.position.z + s.flatRight.z * side * lat;
        const by = s.position.y;
        const totem = new THREE.Group();
        totem.position.set(bx, by, bz);
        totem.rotation.y = yawB;
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.55, 0.72), brazierIronMat);
        plinth.position.y = 0.27;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.35, 0.42), brazierIronMat);
        pillar.position.y = 1.65;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.66), brazierIronMat);
        cap.position.y = 2.88;
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.46), brazierFlameMat);
        lantern.position.y = 1.85;
        totem.add(plinth, pillar, cap, lantern);
        brazierGroup.add(totem);
      }
    }
    mergeStaticGroupMeshes(brazierGroup);
    group.add(brazierGroup);
  }

  // =========================================================================
  // 4. MULTI-TIERED MOTORSPORT GRANDSTANDS (Biome-themed per track & Grounded on Flattened Terraces)
  // =========================================================================
  {
    const standMat = new THREE.MeshStandardMaterial({
      color: theme === 'desert' ? 0x7c4a32 : theme === 'town' ? 0x1e3a5f : 0x243044,
      roughness: theme === 'desert' ? 0.82 : 0.62,
      metalness: theme === 'desert' ? 0.08 : 0.22
    });
    const tierStepMat = new THREE.MeshStandardMaterial({
      color: theme === 'desert' ? 0xa88264 : 0x475569,
      roughness: 0.76
    });
    const seatOrangeMat = new THREE.MeshStandardMaterial({
      color: theme === 'desert' ? 0xd97706 : theme === 'town' ? 0x0284c7 : 0xe04812,
      roughness: 0.58
    });
    const seatCyanMat = new THREE.MeshStandardMaterial({
      color: theme === 'desert' ? 0x9a3412 : theme === 'town' ? 0x38bdf8 : 0x15803d,
      roughness: 0.58
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: theme === 'desert' ? 0xefe2cc : theme === 'town' ? 0xf1f5f9 : 0xdbe3ec,
      roughness: theme === 'desert' ? 0.72 : 0.42,
      metalness: theme === 'desert' ? 0.08 : 0.24
    });
    const steelPillarMat = new THREE.MeshStandardMaterial({
      color: theme === 'desert' ? 0x4a2e1d : theme === 'town' ? 0x64748b : 0x0f172a,
      metalness: 0.58,
      roughness: 0.38
    });

    const finDist = sampledTrack.checkpoints[sampledTrack.checkpoints.length - 1].distanceMeters;
    const standOffsets =
      theme === 'countryside' || theme === 'desert' ? [-44, -14, 16] : [finDist - 44, finDist - 14];

    const allGrandstandsGroup = new THREE.Group();
    allGrandstandsGroup.name = 'MergedGrandstandsGroup';
    const spectatorTransforms = [];
    const spectatorColors = [];
    const fanPalette = [0xff5a1f, 0x00b4d8, 0xfacc15, 0xef4444, 0x10b981, 0xf8fafc, 0xa855f7, 0x3b82f6];

    standOffsets.forEach((dOff, idx) => {
      const dist = ((dOff % sampledTrack.totalLengthMeters) + sampledTrack.totalLengthMeters) % sampledTrack.totalLengthMeters;
      const s = sampledTrack.getSampleAtDistance(dist);
      const lat = s.widthMeters * 0.5 + 14.8;
      const gx = s.position.x - s.flatRight.x * lat;
      const gz = s.position.z - s.flatRight.z * lat;
      if (!isClearOfRoad(gx, gz, 5.8)) return;

      const stand = new THREE.Group();
      const gy = theme === 'town' ? s.position.y + 0.17 : groundMinY(gx, gz, 3.8) - 0.10;
      const standYaw = Math.atan2(-s.flatTangent.x, -s.flatTangent.z);
      stand.position.set(gx, gy, gz);
      stand.rotation.y = standYaw;

      // Solid concrete foundation plinth so grandstands never float on uneven slopes
      const foundation = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.8, 22.8), tierStepMat);
      foundation.position.set(-1.6, -0.35, 0);
      stand.add(foundation);

      const rearWall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 6.2, 22.4), standMat);
      rearWall.position.set(-3.8, 3.1, 0);
      rearWall.castShadow = true;
      stand.add(rearWall);

      const cosS = Math.cos(standYaw);
      const sinS = Math.sin(standYaw);

      for (let t = 0; t < 4; t++) {
        const tierTopY = 0.82 + t * 0.82;
        const localX = 0.55 - t * 1.12;
        const tier = new THREE.Mesh(
          new THREE.BoxGeometry(1.3, tierTopY, 21.6),
          t % 2 === 0 ? seatOrangeMat : idx % 2 === 0 ? seatCyanMat : tierStepMat
        );
        tier.position.set(localX, tierTopY * 0.5, 0);
        tier.receiveShadow = true;
        stand.add(tier);

        // Populate grandstand tier with cheering spectators (human seated scale)
        for (let zSeat = -9.4; zSeat <= 9.4; zSeat += 1.05) {
          if (rng() < 0.18) continue;
          const wx = gx + localX * cosS + zSeat * sinS;
          const wz = gz - localX * sinS + zSeat * cosS;
          spectatorTransforms.push({
            x: wx,
            y: gy + tierTopY + 0.24,
            z: wz,
            rotY: standYaw + Math.PI * 0.5 + (rng() - 0.5) * 0.35
          });
          spectatorColors.push(fanPalette[Math.floor(rng() * fanPalette.length)]);
        }
      }

      for (const zCol of [-9.8, 0, 9.8]) {
        const rearCol = new THREE.Mesh(new THREE.BoxGeometry(0.36, 6.6, 0.36), steelPillarMat);
        rearCol.position.set(-4.2, 3.3, zCol);
        const angleStrut = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.26, 0.30), steelPillarMat);
        angleStrut.position.set(-1.6, 6.3, zCol);
        angleStrut.rotation.z = 0.08;
        stand.add(rearCol, angleStrut);
      }

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.32, 23.0), roofMat);
      canopy.position.set(-1.1, 6.55, 0);
      canopy.rotation.z = 0.06;
      canopy.castShadow = true;
      stand.add(canopy);

      allGrandstandsGroup.add(stand);
    });
    mergeStaticGroupMeshes(allGrandstandsGroup);
    (theme === 'town' ? townNearDetailGroup : group).add(allGrandstandsGroup);

    // 1-Draw-Call Vertex-Animated Cheering Grandstand Crowd
    if (spectatorTransforms.length > 0) {
      const fanGeo = new THREE.CapsuleGeometry(0.135, 0.26, 4, 6);
      const fanMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72
      });
      fanMat.customProgramCacheKey = () => 'horizon_cheering_crowd_v1';
      fanMat.onBeforeCompile = (shader) => {
        shader.uniforms.uCrowdTime = crowdUniform;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uCrowdTime;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            #ifdef USE_INSTANCING
              float fanPhase = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 2.3;
              float cheerJump = max(0.0, sin(uCrowdTime * 5.8 + fanPhase)) * 0.16;
              transformed.y += cheerJump;
            #endif`
          );
      };
      const fanInst = new THREE.InstancedMesh(fanGeo, fanMat, spectatorTransforms.length);
      fanInst.name = 'GrandstandSpectatorCrowd';
      for (let i = 0; i < spectatorTransforms.length; i++) {
        const st = spectatorTransforms[i];
        _dummy.position.set(st.x, st.y, st.z);
        _dummy.rotation.set(0, st.rotY, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        fanInst.setMatrixAt(i, _dummy.matrix);
        _col.setHex(spectatorColors[i]);
        fanInst.setColorAt(i, _col);
      }
      fanInst.instanceMatrix.needsUpdate = true;
      if (fanInst.instanceColor) fanInst.instanceColor.needsUpdate = true;
      (theme === 'town' ? townNearDetailGroup : group).add(fanInst);
    }
  }

  // =========================================================================
  // 5. HAY BALES, PLANTERS, POST-AND-RAIL FENCES & TIRE BARRIERS
  // =========================================================================
  if (hayBaleTransforms.length > 0) {
    const hayGeo = new THREE.CylinderGeometry(0.80, 0.80, 1.42, 12);
    hayGeo.rotateZ(Math.PI * 0.5);
    const hayMat = new THREE.MeshStandardMaterial({
      color: 0xd49b38,
      normalMap: assetManager?.getTexture('grass-nor') || null,
      roughness: 0.92
    });
    const hayInst = new THREE.InstancedMesh(hayGeo, hayMat, hayBaleTransforms.length);
    hayInst.castShadow = true;
    hayBaleTransforms.forEach((ht, idx) => {
      _dummy.position.set(ht.x, ht.y, ht.z);
      _dummy.rotation.set(0, ht.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      hayInst.setMatrixAt(idx, _dummy.matrix);
    });
    hayInst.instanceMatrix.needsUpdate = true;
    group.add(hayInst);
  }

  if (planterTransforms.length > 0) {
    const planterGeo = new THREE.BoxGeometry(1.55, 0.44, 1.55);
    const planterMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: assetManager?.getTexture('concrete-diff') || null,
      roughness: 0.80
    });
    const planterInst = new THREE.InstancedMesh(planterGeo, planterMat, planterTransforms.length);
    planterTransforms.forEach((pt, idx) => {
      _dummy.position.set(pt.x, pt.y + 0.20, pt.z);
      _dummy.rotation.set(0, pt.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      planterInst.setMatrixAt(idx, _dummy.matrix);
    });
    planterInst.instanceMatrix.needsUpdate = true;
    (theme === 'town' ? townNearDetailGroup : group).add(planterInst);
  }

  if (fenceTransforms.length > 0) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e472d, roughness: 0.88 });
    const fPostGeo = new THREE.BoxGeometry(0.15, 1.35, 0.15);
    const fRailGeo = new THREE.BoxGeometry(0.07, 0.11, 6.2);
    const fPostInst = new THREE.InstancedMesh(fPostGeo, woodMat, fenceTransforms.length);
    const fRailInst = new THREE.InstancedMesh(fRailGeo, woodMat, fenceTransforms.length * 2);
    fenceTransforms.forEach((ft, idx) => {
      _dummy.position.set(ft.x, ft.y + 0.45, ft.z);
      _dummy.rotation.set(0, ft.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      fPostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(ft.x, ft.y + 0.88, ft.z);
      _dummy.updateMatrix();
      fRailInst.setMatrixAt(idx * 2, _dummy.matrix);

      _dummy.position.set(ft.x, ft.y + 0.50, ft.z);
      _dummy.updateMatrix();
      fRailInst.setMatrixAt(idx * 2 + 1, _dummy.matrix);
    });
    fPostInst.instanceMatrix.needsUpdate = true;
    fRailInst.instanceMatrix.needsUpdate = true;
    group.add(fPostInst, fRailInst);
  }

  if (tireStackTransforms.length > 0) {
    const redTires = tireStackTransforms.filter((t) => t.isRed);
    const whiteTires = tireStackTransforms.filter((t) => !t.isRed);
    const tireGeo = new THREE.CylinderGeometry(0.44, 0.46, 0.90, 12);
    const addTires = (list, hex) => {
      if (list.length === 0) return;
      const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 });
      const inst = new THREE.InstancedMesh(tireGeo, mat, list.length);
      inst.castShadow = true;
      list.forEach((t, idx) => {
        _dummy.position.set(t.x, t.y + 0.45, t.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        inst.setMatrixAt(idx, _dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    };
    addTires(redTires, 0xc81e32);
    addTires(whiteTires, 0xdbe3ec);
  }

  // =========================================================================
  // 6. ANIMATED RIDGE WIND TURBINES
  // =========================================================================
  const turbineGltf = assetManager?.getModel('wind-turbine');
  if (turbineGltf && (theme === 'countryside' || theme === 'mountain')) {
    const turbineIndices = [Math.floor(N * 0.22), Math.floor(N * 0.54), Math.floor(N * 0.78)];
    turbineIndices.forEach((sIdx, tNum) => {
      const s = samples[sIdx % N];
      const side = tNum % 2 === 0 ? 1 : -1;
      const lat = 52 + tNum * 12;
      const x = s.position.x + s.flatRight.x * side * lat;
      const z = s.position.z + s.flatRight.z * side * lat;
      if (!isClearOfRoad(x, z, 16)) return;

      const clone = turbineGltf.scene.clone(true);
      clone.position.set(x, terrain.getHeightAt(x, z) + 10.2, z);
      clone.scale.setScalar(5.5);
      clone.rotation.y = tNum * 1.1;
      let bladesNode = null;
      clone.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = false;
          c.receiveShadow = true;
        }
        if (c.name && c.name.toLowerCase().includes('blade')) {
          bladesNode = c;
        }
      });
      group.add(clone);
      if (bladesNode) {
        animatedTurbines.push({ node: bladesNode, speed: 1.2 + tNum * 0.22 });
      }
    });
  }

  // =========================================================================
  // 7. INSTANCED TOWN STREETLAMPS
  // =========================================================================
  if (lampTransforms.length > 0) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.34 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 1.35,
      roughness: 0.22
    });
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, 5.5, 8);
    const armGeo = new THREE.BoxGeometry(1.25, 0.09, 0.09);
    const headGeo = new THREE.SphereGeometry(0.22, 8, 6);

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampTransforms.length);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, lampTransforms.length);
    const headInst = new THREE.InstancedMesh(headGeo, glowMat, lampTransforms.length);
    poleInst.castShadow = true;

    lampTransforms.forEach((lt, idx) => {
      _dummy.position.set(lt.x, lt.y + 2.75, lt.z);
      _dummy.rotation.set(0, lt.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      poleInst.setMatrixAt(idx, _dummy.matrix);

      const cosY = Math.cos(lt.rotY);
      const sinY = Math.sin(lt.rotY);
      _dummy.position.set(lt.x + cosY * 0.52, lt.y + 5.45, lt.z - sinY * 0.52);
      _dummy.updateMatrix();
      armInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(lt.x + cosY * 1.04, lt.y + 5.30, lt.z - sinY * 1.04);
      _dummy.updateMatrix();
      headInst.setMatrixAt(idx, _dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    (theme === 'town' ? townNearDetailGroup : group).add(poleInst, armInst, headInst);
  }

  // =========================================================================
  // 8. FLUSH ALL INSTANCED GLB/GLTF BATCHES (Vertex-Color Merged)
  // =========================================================================
  const modelKeyRemap = {
    'q-rock-1-ochre': 'q-rock-1',
    'q-grass-desert': 'q-grass-2'
  };

  const windSwayStrengthByKey = {
    'q-grass-1': 0.085,
    'q-grass-2': 0.075,
    'q-grass-desert': 0.065,
    'q-wheat': 0.070,
    'q-flowers': 0.055,
    'q-bush-1': 0.028,
    'q-bush-berries': 0.028
  };

  // Warm Mediterranean & European coastal stucco tints applied ONLY to `Main` building wall material
  const buildingWallTints = {
    'q-bldg-balcony2': 0xd8bc9b,
    'q-bldg-columns2': 0xc6d0dc,
    'q-bldg-gable2': 0xd18f6b,
    'q-bldg-shop2': 0xd6c496,
    'q-bldg-wide2': 0xb5c6d4,
    'q-bldg-balcony3': 0xd4a689,
    'q-bldg-slim3': 0xd9cebc,
    'q-bldg-center4': 0xc2ccd8,
    'q-cottage-gable1': 0xddd2c2,
    'q-cottage-round1': 0xd6c6ad
  };

  const desertRockDiff = theme === 'desert' ? assetManager?.getTexture('rock-diff') : null;
  const desertRockNor = theme === 'desert' ? assetManager?.getTexture('rock-nor') : null;

  for (const [bucketKey, list] of Object.entries(buckets)) {
    if (list.length === 0) continue;
    const modelKey = modelKeyRemap[bucketKey] || bucketKey;
    const gltf = assetManager?.getModel(modelKey);
    if (!gltf) continue;

    // Tall scenery (trees, palms, buildings, cacti) casts shadows so it sits on the ground.
    // Thin poles, small stalls, and low ground clutter stay out of the shadow pass to cut draw calls & tris.
    // Casting batches use shadowCells, so the shadow pass only draws the cells near the player.
    const cast =
      !modelKey.startsWith('q-rock-') &&
      !modelKey.startsWith('car-') &&
      !modelKey.startsWith('q-bush') &&
      !modelKey.startsWith('q-grass') &&
      !modelKey.startsWith('q-streetlight') &&
      !modelKey.startsWith('q-market') &&
      modelKey !== 'q-gazebo' &&
      modelKey !== 'q-wheat' &&
      modelKey !== 'q-rock-moss' &&
      modelKey !== 'q-wood-log' &&
      modelKey !== 'q-crate' &&
      modelKey !== 'q-flowers' &&
      modelKey !== 'q-agave' &&
      modelKey !== 'bench' &&
      modelKey !== 'flag' &&
      modelKey !== 'barrel';

    const stripBelowY = 0;

    const isDesertRock = theme === 'desert' && modelKey.startsWith('q-rock-') && modelKey !== 'q-rock-moss';
    let tintHex = null;
    let tintStrength = 1.0;
    if (bucketKey === 'q-rock-1-ochre') {
      tintHex = 0xf2b578;
    } else if (bucketKey === 'q-grass-desert') {
      tintHex = 0xc9a368;
      tintStrength = 0.85;
    } else if (isDesertRock) {
      tintHex = modelKey === 'q-rock-4' ? 0xe68856 : modelKey === 'q-rock-6' ? 0xe2925e : 0xd96e40;
    }

    const wallTintHex = buildingWallTints[bucketKey] ?? null;
    const wallTintStrength = wallTintHex !== null ? 0.58 : 0.0;
    const swayStrength = windSwayStrengthByKey[bucketKey] || 0.0;
    const unifyStreetlightMetal = modelKey === 'q-streetlight-double' || modelKey === 'q-streetlight-single';
    const smoothNormals = /^q-(oak|birch|pine|willow|palm|bush|rock)/.test(modelKey);

    const isTownStreetDetail =
      theme === 'town' &&
      (modelKey.startsWith('car-') ||
        modelKey.startsWith('q-market') ||
        modelKey.startsWith('q-cottage') ||
        modelKey === 'q-bldg-shop2' ||
        modelKey === 'q-bldg-gable2' ||
        modelKey === 'q-palm-1' ||
        modelKey === 'q-palm-2' ||
        modelKey === 'q-gazebo' ||
        modelKey === 'q-crate' ||
        modelKey === 'q-streetlight-double' ||
        modelKey === 'q-streetlight-single' ||
        modelKey === 'bench' ||
        modelKey === 'barrel' ||
        modelKey === 'flag');

    const isTownMidDetail =
      theme === 'town' &&
      (modelKey === 'q-bldg-balcony2' ||
        modelKey === 'q-bldg-columns2' ||
        modelKey === 'q-bldg-slim3' ||
        modelKey === 'q-bldg-balcony3');

    const isNorthernRuralAsset =
      theme === 'town' &&
      !isTownStreetDetail &&
      !isTownMidDetail &&
      (modelKey.startsWith('q-oak') ||
        modelKey.startsWith('q-pine') ||
        modelKey.startsWith('q-bush') ||
        modelKey.startsWith('q-grass') ||
        modelKey === 'q-birch-1' ||
        modelKey === 'q-willow' ||
        modelKey === 'q-flowers' ||
        modelKey === 'q-wheat' ||
        modelKey === 'q-rock-moss' ||
        modelKey === 'q-wood-log' ||
        modelKey === 'tractor' ||
        modelKey === 'q-barn' ||
        modelKey === 'q-silo');

    if (isNorthernRuralAsset) {
      const northList = list.filter((t) => t.z > -720);
      const southList = list.filter((t) => t.z <= -720);
      if (northList.length > 0) {
        addInstancedBatch(townNorthRuralGroup, gltf, northList, {
          castShadow: cast,
          shadowCells: true,
          receiveShadow: true,
          name: `Inst_${bucketKey}_North`,
          stripBelowY,
          tintHex,
          tintStrength,
          wallTintHex,
          wallTintStrength,
          unifyStreetlightMetal,
          windSwayUniform: swayStrength > 0 ? windUniform : null,
          windSwayStrength: swayStrength,
          smoothNormals
        });
      }
      if (southList.length > 0) {
        addInstancedBatch(group, gltf, southList, {
          castShadow: cast,
          shadowCells: true,
          receiveShadow: true,
          name: `Inst_${bucketKey}`,
          stripBelowY,
          tintHex,
          tintStrength,
          wallTintHex,
          wallTintStrength,
          unifyStreetlightMetal,
          windSwayUniform: swayStrength > 0 ? windUniform : null,
          windSwayStrength: swayStrength,
          smoothNormals
        });
      }
      continue;
    }

    // Spatial Z-zone splitting for Harbor Town buildings & street props so distant halves of town cull cleanly
    const isTownZoneSplittable =
      theme === 'town' &&
      (modelKey.startsWith('q-bldg-') ||
        modelKey.startsWith('q-streetlight') ||
        modelKey.startsWith('q-palm-') ||
        modelKey.startsWith('car-') ||
        modelKey === 'bench' ||
        modelKey === 'q-crate');

    if (isTownZoneSplittable) {
      const northTown = list.filter((t) => t.z > -1080);
      const southTown = list.filter((t) => t.z <= -1080);
      const batchOpts = {
        castShadow: cast,
        shadowCells: true,
        receiveShadow: true,
        stripBelowY,
        tintHex,
        tintStrength,
        wallTintHex,
        wallTintStrength,
        unifyStreetlightMetal,
        overrideMap: null,
        overrideNormalMap: null,
        windSwayUniform: swayStrength > 0 ? windUniform : null,
        windSwayStrength: swayStrength,
        smoothNormals
      };
      if (northTown.length > 0) {
        addInstancedBatch(townNorthZoneGroup, gltf, northTown, { ...batchOpts, name: `Inst_${bucketKey}_TN` });
      }
      if (southTown.length > 0) {
        addInstancedBatch(townSouthZoneGroup, gltf, southTown, { ...batchOpts, name: `Inst_${bucketKey}_TS` });
      }
      continue;
    }

    const targetBatchParent = isTownStreetDetail
      ? townNearDetailGroup
      : isTownMidDetail
        ? townMidDetailGroup
        : group;

    addInstancedBatch(targetBatchParent, gltf, list, {
      castShadow: cast,
      shadowCells: true,
      receiveShadow: true,
      name: `Inst_${bucketKey}`,
      stripBelowY,
      tintHex,
      tintStrength,
      wallTintHex,
      wallTintStrength,
      unifyStreetlightMetal,
      overrideMap: null,
      overrideNormalMap: null,
      windSwayUniform: swayStrength > 0 ? windUniform : null,
      windSwayStrength: swayStrength,
      smoothNormals
    });
  }

  let animClock = 0;
  function update(dt, camera = null) {
    animClock += dt;
    windUniform.value = animClock;
    crowdUniform.value = animClock;

    if (theme === 'town' && camera) {
      // Distance LOD & spatial zone culling (`AGENT_RULES.md` §9.2.3):
      // hide downtown/marina behind the northern highland ridge, and cull behind-camera town districts
      const cz = camera.position.z;
      townNearDetailGroup.visible = cz < -400;
      townMidDetailGroup.visible = cz < -260;
      townNorthZoneGroup.visible = cz < -340 && cz > -1340;
      townSouthZoneGroup.visible = cz < -760;
      townNorthRuralGroup.visible = cz > -780;
      if (marinaGroup) marinaGroup.visible = cz < -420;
    }

    for (let i = 0; i < animatedTurbines.length; i++) {
      animatedTurbines[i].node.rotation.z += animatedTurbines[i].speed * dt;
    }
    for (let i = 0; i < animatedWindmillBlades.length; i++) {
      animatedWindmillBlades[i].node.rotateY(animatedWindmillBlades[i].speed * dt);
    }
    if (ferrisLightWheel) {
      ferrisLightWheel.rotation.z += dt * 0.42;
    }
    for (let i = 0; i < animatedBoats.length; i++) {
      const bt = animatedBoats[i];
      bt.node.position.y = bt.baseY + Math.sin(animClock * 1.45 + bt.phase) * 0.08;
      bt.node.rotation.z = Math.sin(animClock * 1.1 + bt.phase) * 0.022;
    }
    for (let b = 0; b < animatedBoatBatches.length; b++) {
      const batch = animatedBoatBatches[b];
      for (let i = 0; i < batch.transforms.length; i++) {
        const t = batch.transforms[i];
        const phase = i * 1.3 + b * 0.7;
        const bobY = Math.sin(animClock * 1.6 + phase) * 0.065;
        const rollZ = Math.sin(animClock * 1.25 + phase) * 0.028;
        _dummy.position.set(t.x, t.y + bobY, t.z);
        _dummy.rotation.set(0, t.rotY, rollZ);
        _dummy.scale.set(t.sx, t.sy ?? t.sx, t.sz ?? t.sx);
        _dummy.updateMatrix();
        for (let m = 0; m < batch.meshes.length; m++) {
          batch.meshes[m].setMatrixAt(i, _dummy.matrix);
        }
      }
      for (let m = 0; m < batch.meshes.length; m++) {
        batch.meshes[m].instanceMatrix.needsUpdate = true;
      }
    }
    for (let i = 0; i < animatedFountainJets.length; i++) {
      const fj = animatedFountainJets[i];
      const pulse = 0.88 + Math.sin(animClock * 5.2 + fj.phase) * 0.14;
      _dummy.position.set(fj.x, fj.baseY + (pulse - 1.0) * 0.45, fj.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(fj.sx, fj.syBase * pulse, fj.sx);
      _dummy.updateMatrix();
      fj.inst.setMatrixAt(fj.idx, _dummy.matrix);
      if (i === animatedFountainJets.length - 1) {
        fj.inst.instanceMatrix.needsUpdate = true;
      }
    }
    if (lighthouseBeam) {
      lighthouseBeam.rotation.y += dt * 0.85;
    }
  }

  return { group, update };
}
