import * as THREE from 'three';
import { CAR_CATALOG, PAINT_BY_ID } from './CarCatalog.js';
import { rigCarWheels } from './WheelRig.js';
import { createProceduralCar, getContactShadowTexture } from './ProceduralCar.js';
import { createSeededRng, resolveSeedOverride } from '../core/SeededRng.js';

const _box = new THREE.Box3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _paintCol = new THREE.Color();
const _triV = new THREE.Vector3();

let _cachedSoftGlowTex = null;
function getSoftRadialGlowTexture() {
  if (_cachedSoftGlowTex) return _cachedSoftGlowTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.48)');
  g.addColorStop(0.68, 'rgba(255,255,255,0.12)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedSoftGlowTex = tex;
  return tex;
}

let _cachedPlumeTex = null;
function getExhaustPlumeTexture() {
  if (_cachedPlumeTex) return _cachedPlumeTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 128);
  // Axial + radial feathered jet plume (nozzle at top y=8 -> feathered tip at bottom y=126)
  for (let y = 0; y < 128; y++) {
    const v = y / 127;
    const axial = v < 0.14 ? v / 0.14 : Math.pow(1.0 - (v - 0.14) / 0.86, 1.85);
    const halfW = 28 * (1.0 - v * 0.58);
    const rowGrad = ctx.createLinearGradient(32 - halfW, y, 32 + halfW, y);
    rowGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    rowGrad.addColorStop(0.5, `rgba(255,255,255,${(axial * 0.95).toFixed(3)})`);
    rowGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = rowGrad;
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedPlumeTex = tex;
  return tex;
}

function createCrossedPlumeGeometry(width, length) {
  // PlaneGeometry UVs have v=1 at +Y and v=0 at -Y; flipY=true puts canvas y=0 (nozzle) at +Y.
  // Translate -length/2 so +Y nozzle sits at y=0 and tip at y=-length, then rotateX(-PI/2) -> nozzle at z=0, tip at +Z
  const pA = new THREE.PlaneGeometry(width, length);
  pA.translate(0, -length * 0.5, 0);
  pA.rotateX(-Math.PI * 0.5);

  const pB = new THREE.PlaneGeometry(width, length);
  pB.rotateY(Math.PI * 0.5);
  pB.translate(0, -length * 0.5, 0);
  pB.rotateX(-Math.PI * 0.5);

  const merged = new THREE.BufferGeometry();
  const posA = pA.getAttribute('position');
  const posB = pB.getAttribute('position');
  const uvA = pA.getAttribute('uv');
  const uvB = pB.getAttribute('uv');
  const positions = new Float32Array(24);
  const uvs = new Float32Array(16);
  positions.set(posA.array, 0);
  positions.set(posB.array, 12);
  uvs.set(uvA.array, 0);
  uvs.set(uvB.array, 8);
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
  pA.dispose();
  pB.dispose();
  return merged;
}

// Pre-extracted raw source pixels & masks per (origMap.uuid + mode)
const _atlasSourceCache = new Map();

/**
 * Disposes module-scoped car paint & emissive CanvasTexture caches on context loss/teardown (`D-04`).
 */
export function disposeProceduralCaches() {
  for (const entry of _atlasSourceCache.values()) {
    entry.emissiveTex?.dispose();
    if (entry.bakedByHex instanceof Map) {
      for (const tex of entry.bakedByHex.values()) tex?.dispose();
      entry.bakedByHex.clear();
    }
  }
  _atlasSourceCache.clear();
}

/**
 * Extracts raw RGBA pixels once and precomputes:
 * - `paintMask` (Float32Array 0..1) for painted body panels
 * - `lum` (Float32Array 0..1) neutral shading/AO luminance for painted panels
 * - `emissiveTex` (optional CanvasTexture) isolating ruby-red taillights & white LED headlights
 * so textured-atlas supercars (`Apex V12`) have real glowing headlights & dynamic brake lights
 */
function getOrBuildAtlasSource(origMap, mode = 'orange-hue') {
  if (!origMap?.image || typeof document === 'undefined') return null;
  const key = `${origMap.uuid}_${mode}`;
  if (_atlasSourceCache.has(key)) return _atlasSourceCache.get(key);

  const img = origMap.image;
  const w = Math.min(512, img.width || 512);
  const h = Math.min(512, img.height || 512);
  if (!w || !h) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const srcBytes = new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data);
  const pixelCount = w * h;
  const paintMask = new Float32Array(pixelCount);
  const lumArr = new Float32Array(pixelCount);

  let emissiveTex = null;
  const brakeEmissiveBytes = new Uint8ClampedArray(pixelCount * 4);

  for (let p = 0; p < pixelCount; p++) {
    const i = p * 4;
    const py = Math.floor(p / w);
    const r = srcBytes[i] / 255;
    const g = srcBytes[i + 1] / 255;
    const b = srcBytes[i + 2] / 255;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const delta = maxC - minC;
    const sat = maxC > 1e-4 ? delta / maxC : 0;

    let hue = 0;
    if (delta > 1e-4) {
      if (maxC === r) hue = ((g - b) / delta) % 6;
      else if (maxC === g) hue = (b - r) / delta + 2;
      else hue = (r - g) / delta + 4;
      hue *= 60;
      if (hue < 0) hue += 360;
    }

    let mask = 0;
    let overrideLum = null;
    if (mode === 'orange-hue') {
      const nu = (p % w) / w;
      const nv = py / h;
      // Blend over third-party nose emblem so Apex V12 displays clean body clearcoat
      if (nu >= 0.226 && nu <= 0.254 && nv >= 0.036 && nv <= 0.068) {
        mask = 1.0;
        overrideLum = 0.96;
      } else if (sat > 0.28 && maxC > 0.22 && hue >= 18 && hue <= 70) {
        // Matches golden-yellow Aventador body panels while sparing ruby Y-taillights, white headlights & carbon vents
        mask = THREE.MathUtils.clamp((sat - 0.26) * 4.2, 0, 1);
      }
      if (brakeEmissiveBytes) {
        const isRubyTail = (hue < 13 || hue > 345) && sat > 0.45 && maxC > 0.22;
        const isFrontLed = sat < 0.22 && minC > 0.52;
        if (isRubyTail) {
          brakeEmissiveBytes[i] = 255;
          brakeEmissiveBytes[i + 1] = 20;
          brakeEmissiveBytes[i + 2] = 28;
          brakeEmissiveBytes[i + 3] = 255;
        } else if (isFrontLed) {
          brakeEmissiveBytes[i] = 225;
          brakeEmissiveBytes[i + 1] = 236;
          brakeEmissiveBytes[i + 2] = 255;
          brakeEmissiveBytes[i + 3] = 255;
        } else {
          brakeEmissiveBytes[i + 3] = 255;
        }
      }
    } else {
      // SUV 8x8 palette atlas: Row 0 (`py < h / 8`) & low-saturation cells are grayscale grilles/bumpers/chrome
      const inGrayRow = py < h * 0.13;
      const isTaillightRed = sat > 0.50 && (hue < 14 || hue > 342);
      if (!inGrayRow && !isTaillightRed && sat > 0.14 && maxC > 0.22) {
        mask = 1.0;
      }
      if (isTaillightRed) {
        brakeEmissiveBytes[i] = 240;
        brakeEmissiveBytes[i + 1] = 18;
        brakeEmissiveBytes[i + 2] = 24;
        brakeEmissiveBytes[i + 3] = 255;
      } else {
        brakeEmissiveBytes[i + 3] = 255;
      }
    }

    paintMask[p] = mask;
    lumArr[p] =
      overrideLum !== null
        ? overrideLum
        : Math.min(1.0, (maxC * 0.68 + (r * 0.299 + g * 0.587 + b * 0.114) * 0.40) * 1.05);
  }

  if (brakeEmissiveBytes) {
    const emCanvas = document.createElement('canvas');
    emCanvas.width = w;
    emCanvas.height = h;
    const emCtx = emCanvas.getContext('2d');
    emCtx.putImageData(new ImageData(brakeEmissiveBytes, w, h), 0, 0);
    emissiveTex = new THREE.CanvasTexture(emCanvas);
    emissiveTex.colorSpace = THREE.SRGBColorSpace;
    emissiveTex.flipY = origMap.flipY;
    emissiveTex.wrapS = origMap.wrapS;
    emissiveTex.wrapT = origMap.wrapT;
    emissiveTex.needsUpdate = true;
  }

  const entry = { w, h, srcBytes, paintMask, lumArr, origMap, emissiveTex, bakedByHex: new Map() };
  _atlasSourceCache.set(key, entry);
  return entry;
}

/**
 * Bakes `(origMap, mode, paintHex)` into a 100% opaque (`alpha = 255`) CanvasTexture.
 * Keeping `alpha === 255` avoids HTML5 Canvas premultiplied-alpha RGB zeroing completely
 */
function getBakedPaintTexture(atlasSrc, paintHex) {
  if (!atlasSrc) return null;
  if (atlasSrc.bakedByHex.has(paintHex)) return atlasSrc.bakedByHex.get(paintHex);

  _paintCol.setHex(paintHex);
  // Convert linear Three.js Color to sRGB 0..255 so texture colorSpace=SRGBColorSpace matches solid paint
  const pr = Math.round(Math.pow(_paintCol.r, 1 / 2.2) * 255);
  const pg = Math.round(Math.pow(_paintCol.g, 1 / 2.2) * 255);
  const pb = Math.round(Math.pow(_paintCol.b, 1 / 2.2) * 255);

  const { w, h, srcBytes, paintMask, lumArr, origMap } = atlasSrc;
  const out = new Uint8ClampedArray(srcBytes.length);

  for (let p = 0; p < paintMask.length; p++) {
    const i = p * 4;
    const m = paintMask[p];
    if (m > 0.005) {
      const l = lumArr[p];
      const tr = pr * l;
      const tg = pg * l;
      const tb = pb * l;
      out[i] = Math.round(srcBytes[i] + (tr - srcBytes[i]) * m);
      out[i + 1] = Math.round(srcBytes[i + 1] + (tg - srcBytes[i + 1]) * m);
      out[i + 2] = Math.round(srcBytes[i + 2] + (tb - srcBytes[i + 2]) * m);
    } else {
      out[i] = srcBytes[i];
      out[i + 1] = srcBytes[i + 1];
      out[i + 2] = srcBytes[i + 2];
    }
    out[i + 3] = 255;
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = origMap.flipY;
  tex.wrapS = origMap.wrapS;
  tex.wrapT = origMap.wrapT;
  tex.needsUpdate = true;
  atlasSrc.bakedByHex.set(paintHex, tex);
  return tex;
}

/**
 * Computes smooth creased normals (`creaseDeg = 34°`) so split-vertex low/mid-poly car bodies
 * (`Veloce Strada`, `Spectre Vanta`, `Titan V8`, `Atlas 4x4`) get sleek curved hoods & roofs
 * while preserving feature lines
 */
function computeCreasedNormals(geo, creaseDeg = 34) {
  const pos = geo.getAttribute('position');
  if (!pos || pos.count > 45000) {
    if (pos && !geo.attributes.normal) geo.computeVertexNormals();
    return;
  }
  const cosThresh = Math.cos(THREE.MathUtils.degToRad(creaseDeg));
  const idx = geo.index ? geo.index.array : null;
  const triCount = idx ? idx.length / 3 : pos.count / 3;

  const faceNormals = new Float32Array(triCount * 3);
  const vertFaces = new Map();

  const keyOf = (vi) =>
    `${Math.round(pos.getX(vi) * 1000)},${Math.round(pos.getY(vi) * 1000)},${Math.round(pos.getZ(vi) * 1000)}`;

  const vKeys = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    vKeys[i] = keyOf(i);
  }

  for (let t = 0; t < triCount; t++) {
    const a = idx ? idx[t * 3] : t * 3;
    const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
    const c = idx ? idx[t * 3 + 2] : t * 3 + 2;

    const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
    const e1x = pos.getX(b) - ax, e1y = pos.getY(b) - ay, e1z = pos.getZ(b) - az;
    const e2x = pos.getX(c) - ax, e2y = pos.getY(c) - ay, e2z = pos.getZ(c) - az;

    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    faceNormals[t * 3] = nx;
    faceNormals[t * 3 + 1] = ny;
    faceNormals[t * 3 + 2] = nz;

    for (const vi of [a, b, c]) {
      const k = vKeys[vi];
      let list = vertFaces.get(k);
      if (!list) {
        list = [];
        vertFaces.set(k, list);
      }
      list.push(t);
    }
  }

  // Only smooth non-indexed or hard-faceted meshes efficiently
  const outNormals = new Float32Array(pos.count * 3);
  const vertOwnFace = new Int32Array(pos.count).fill(-1);
  for (let t = 0; t < triCount; t++) {
    const a = idx ? idx[t * 3] : t * 3;
    const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
    const c = idx ? idx[t * 3 + 2] : t * 3 + 2;
    vertOwnFace[a] = t;
    vertOwnFace[b] = t;
    vertOwnFace[c] = t;
  }

  for (let vi = 0; vi < pos.count; vi++) {
    const ownT = vertOwnFace[vi];
    if (ownT < 0) continue;
    const onx = faceNormals[ownT * 3];
    const ony = faceNormals[ownT * 3 + 1];
    const onz = faceNormals[ownT * 3 + 2];

    let sx = 0, sy = 0, sz = 0;
    const neighbors = vertFaces.get(vKeys[vi]);
    for (let j = 0; j < neighbors.length; j++) {
      const nt = neighbors[j];
      const nnx = faceNormals[nt * 3];
      const nny = faceNormals[nt * 3 + 1];
      const nnz = faceNormals[nt * 3 + 2];
      if (onx * nnx + ony * nny + onz * nnz >= cosThresh) {
        sx += nnx;
        sy += nny;
        sz += nnz;
      }
    }
    const sl = Math.hypot(sx, sy, sz) || 1;
    outNormals[vi * 3] = sx / sl;
    outNormals[vi * 3 + 1] = sy / sl;
    outNormals[vi * 3 + 2] = sz / sl;
  }

  geo.setAttribute('normal', new THREE.BufferAttribute(outNormals, 3));
}

/**
 * Merges static (non-wheel) sibling meshes inside `normHolder` that share the exact same material
 * into a single BufferGeometry per material to keep per-car draw calls super low.
 */
function mergeStaticMeshesByMaterial(normHolder, ownedGeometries = null) {
  normHolder.updateMatrixWorld(true);
  const invRoot = normHolder.matrixWorld.clone().invert();
  const buckets = new Map();

  normHolder.traverse((child) => {
    if (!child.isMesh || !child.geometry || Array.isArray(child.material)) return;
    const g = child.geometry;
    const pos = g.getAttribute('position');
    if (!pos) return;

    const mat = child.material;
    let bucket = buckets.get(mat);
    if (!bucket) {
      bucket = [];
      buckets.set(mat, bucket);
    }
    _mat4.multiplyMatrices(invRoot, child.matrixWorld);
    bucket.push({ mesh: child, matrix: _mat4.clone() });
  });

  const mergedGroup = new THREE.Group();
  mergedGroup.name = 'MergedStaticBodyGroup';
  const removedGeos = new Set();

  for (const [mat, items] of buckets.entries()) {
    if (items.length < 2) continue;

    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];
    const useVertColors = Boolean(mat.vertexColors);
    const indices = [];
    let vertexOffset = 0;

    for (const { mesh, matrix } of items) {
      const g = mesh.geometry.clone();
      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      g.applyMatrix4(matrix);

      const posAttr = g.getAttribute('position');
      const normAttr = g.getAttribute('normal');
      const uvAttr = g.getAttribute('uv');
      const colAttr = g.getAttribute('color');
      const vCount = posAttr.count;

      for (let i = 0; i < vCount; i++) {
        positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
        if (normAttr) normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
        else normals.push(0, 1, 0);
        if (uvAttr) uvs.push(uvAttr.getX(i), uvAttr.getY(i));
        else uvs.push(0, 0);
        if (useVertColors) {
          if (colAttr) colors.push(colAttr.getX(i), colAttr.getY(i), colAttr.getZ(i));
          else colors.push(1, 1, 1);
        }
      }

      if (g.index) {
        const idxArr = g.index.array;
        for (let i = 0; i < idxArr.length; i++) {
          indices.push(idxArr[i] + vertexOffset);
        }
      } else {
        for (let i = 0; i < vCount; i++) {
          indices.push(vertexOffset + i);
        }
      }
      vertexOffset += vCount;
      g.dispose();

      if (mesh.parent) {
        if (!ownedGeometries || ownedGeometries.has(mesh.geometry)) {
          removedGeos.add(mesh.geometry);
        }
        mesh.parent.remove(mesh);
      }
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mergedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    mergedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (useVertColors) {
      mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
    mergedGeo.setIndex(indices);

    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.name = `Merged_${mat.name || 'BodyPart'}`;
    mergedMesh.castShadow = items.some((it) => it.mesh.castShadow);
    mergedMesh.receiveShadow = true;
    mergedGroup.add(mergedMesh);
  }

  if (mergedGroup.children.length > 0) {
    normHolder.add(mergedGroup);
  }

  if (removedGeos.size > 0) {
    const keptGeos = new Set();
    normHolder.traverse((ch) => {
      if (ch.isMesh && ch.geometry) keptGeos.add(ch.geometry);
    });
    for (const geo of removedGeos) {
      if (!keptGeos.has(geo)) geo.dispose();
    }
  }
}

/**
 * Builds a normalized vehicle hierarchy (`CarPhysicsRoot -> CarVisualRoot -> GLTF/GLB`)
 * with:
 * - Rich saturated automotive clearcoat paint across ALL 8 vehicles (zero premultiplied-alpha corruption)
 * - Double-sided smoked reflective glass + glowing headlights & ruby dynamic brake lights
 * - Smooth creased body normals + twin dual-core nitro plasma flames + gear-shift backfire pop cones
 * - Rigged front-steering & spinning wheels + proportionally fitted contact shadow
 */
export function buildCarEntity({
  carId = 'apex-v12',
  paintId = 'crimson',
  overrideColorHex = null,
  overrideModelKey = null,
  assetManager = null,
  isPlayer = true
} = {}) {
  const spec = CAR_CATALOG[carId] || CAR_CATALOG['apex-v12'];
  const paintHex = overrideColorHex ?? (PAINT_BY_ID[paintId]?.hex ?? 0xd91424);
  const modelKey = overrideModelKey || spec.modelKey;

  const carPhysicsRoot = new THREE.Group();
  carPhysicsRoot.name = `CarPhysicsRoot_${carId}`;

  const carVisualRoot = new THREE.Group();
  carVisualRoot.name = `CarVisualRoot_${carId}`;
  carPhysicsRoot.add(carVisualRoot);

  // Under-car contact shadow quad (resized below to exact vehicle footprint)
  const blobTex = assetManager?.getTexture('sprite-shadow') || getContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.y = 0.028;
  contactShadowMesh.scale.set(2.25, 1, 4.75);
  contactShadowMesh.renderOrder = 1;
  carPhysicsRoot.add(contactShadowMesh);

  // Soft Radial Asphalt Ground Light Pools (zero hard star edges)
  const glowTex = getSoftRadialGlowTexture() || blobTex;
  const brakeGroundMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xff1126,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const brakeGroundMesh = new THREE.Mesh(shadowGeo, brakeGroundMat);
  brakeGroundMesh.position.set(0, 0.042, 2.38);
  brakeGroundMesh.scale.set(1.55, 1, 0.95);
  brakeGroundMesh.visible = false;
  carPhysicsRoot.add(brakeGroundMesh);

  const nitroGroundMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const nitroGroundMesh = new THREE.Mesh(shadowGeo, nitroGroundMat);
  nitroGroundMesh.position.set(0, 0.045, 2.85);
  nitroGroundMesh.scale.set(2.05, 1, 2.45);
  nitroGroundMesh.visible = false;
  carPhysicsRoot.add(nitroGroundMesh);

  // Twin Feathered Dual-Core Plasma Exhaust Plumes + Subtle High-RPM Upshift Crackle Flash
  const plumeTex = getExhaustPlumeTexture();
  const nitroOuterMat = new THREE.MeshBasicMaterial({
    map: plumeTex || null,
    color: 0x00d8ff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const nitroCoreMat = new THREE.MeshBasicMaterial({
    map: plumeTex || null,
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const backfireMat = new THREE.MeshBasicMaterial({
    map: plumeTex || null,
    color: 0xff9e2c,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const outerFlameGeo = createCrossedPlumeGeometry(0.28, 1.18);
  const coreFlameGeo = createCrossedPlumeGeometry(0.14, 0.72);
  const popFlameGeo = createCrossedPlumeGeometry(0.24, 0.52);

  function buildNitroPod() {
    const pod = new THREE.Group();
    const outer = new THREE.Mesh(outerFlameGeo, nitroOuterMat);
    const core = new THREE.Mesh(coreFlameGeo, nitroCoreMat);
    pod.add(outer, core);
    pod.visible = false;
    return pod;
  }

  const nitroLeft = buildNitroPod();
  const nitroRight = buildNitroPod();
  const popLeft = new THREE.Mesh(popFlameGeo, backfireMat);
  const popRight = new THREE.Mesh(popFlameGeo, backfireMat);
  popLeft.visible = false;
  popRight.visible = false;

  nitroLeft.position.set(-0.34, 0.32, 2.18);
  nitroRight.position.set(0.34, 0.32, 2.18);
  popLeft.position.set(-0.34, 0.32, 2.16);
  popRight.position.set(0.34, 0.32, 2.16);
  carVisualRoot.add(nitroLeft, nitroRight, popLeft, popRight);

  const paintEntries = []; // { mat, atlasSrc }
  const brakeMaterials = []; // { mat, baseIntensity, boostAdd }
  const reverseMaterials = []; // { mat }
  let wheelRig = { frontSteerPivots: [], allSpinPivots: [], rearWheelLocalPositions: [], wheelRadiusMeters: 0.34 };
  let proceduralFallback = null;
  let wheelSpinAccum = 0;
  let backfireTimer = 0;
  const flickerRng = createSeededRng(resolveSeedOverride(0x4f1c9a));

  const gltf = assetManager?.getModel(modelKey);

  if (gltf?.scene) {
    const model = gltf.scene.clone(true);
    const ownedGeometries = new Set();
    const replaceMeshGeometry = (mesh, nextGeo) => {
      const prevGeo = mesh.geometry;
      ownedGeometries.add(nextGeo);
      mesh.geometry = nextGeo;
      if (prevGeo && prevGeo !== nextGeo && ownedGeometries.has(prevGeo)) {
        prevGeo.dispose();
        ownedGeometries.delete(prevGeo);
      }
    };

    // UNITY: NormalizedModelHolder aligns mixed CC-BY GLB axes to Three.js -Z forward; in Unity glTFast, orient prefabs to +Z forward.
    const normHolder = new THREE.Group();
    normHolder.name = 'NormalizedModelHolder';
    normHolder.rotation.y = spec.yawCorrectionRad ?? Math.PI;
    normHolder.scale.setScalar(spec.scaleFactor ?? 1.0);
    normHolder.add(model);

    normHolder.updateMatrixWorld(true);
    _box.setFromObject(normHolder);
    let carHalfW = 0.98;
    let carMaxZ = 2.28;
    if (!_box.isEmpty()) {
      _box.getCenter(_center);
      _box.getSize(_size);
      normHolder.position.x -= _center.x;
      normHolder.position.z -= _center.z;
      normHolder.position.y -= _box.min.y;
      carHalfW = _size.x * 0.5;
      carMaxZ = _size.z * 0.5;
      contactShadowMesh.scale.set(_size.x * 1.15, 1, _size.z * 1.08);
    }

    carVisualRoot.add(normHolder);

    wheelRig = rigCarWheels(normHolder, carVisualRoot, {
      wheelNodeNames: spec.wheelNodeNames
    });

    const wheelMeshSet = new Set();
    for (const spinPivot of wheelRig.allSpinPivots) {
      spinPivot.traverse((c) => {
        if (c.isMesh) wheelMeshSet.add(c);
      });
    }

    const exhaustX = modelKey === 'vehicle-buggy' ? 0.30 : Math.max(0.28, Math.min(0.46, carHalfW * 0.34));
    const exhaustY = modelKey === 'vehicle-buggy' ? 0.48 : Math.max(0.28, (wheelRig.wheelRadiusMeters || 0.34) * 0.88);
    const exhaustZ = modelKey === 'vehicle-buggy' ? 1.54 : carMaxZ - 0.04;
    nitroLeft.position.set(-exhaustX, exhaustY, exhaustZ);
    nitroRight.position.set(exhaustX, exhaustY, exhaustZ);
    popLeft.position.set(-exhaustX, exhaustY, exhaustZ - 0.02);
    popRight.position.set(exhaustX, exhaustY, exhaustZ - 0.02);

    // Split Spectre Vanta (`supercar-gtr`) combined `light` mesh into Front Headlights (z < 0) vs Rear Reverse Lamps (z >= 0)
    if (modelKey === 'supercar-gtr') {
      carVisualRoot.updateMatrixWorld(true);
      const invVis = carVisualRoot.matrixWorld.clone().invert();
      const splitTargets = [];
      normHolder.traverse((ch) => {
        if (ch.isMesh && (ch.material?.name || '').toLowerCase() === 'light' && ch.geometry) {
          splitTargets.push(ch);
        }
      });
      for (const ch of splitTargets) {
        const g = ch.geometry.clone();
        const pos = g.getAttribute('position');
        const idx = g.index ? Array.from(g.index.array) : Array.from({ length: pos.count }, (_, k) => k);
        _mat4.multiplyMatrices(invVis, ch.matrixWorld);
        const frontIdx = [];
        const rearIdx = [];
        for (let t = 0; t < idx.length; t += 3) {
          const a = idx[t], b = idx[t + 1], c = idx[t + 2];
          _triV.set(
            (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3,
            (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3,
            (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3
          ).applyMatrix4(_mat4);
          if (_triV.z < 0) frontIdx.push(a, b, c);
          else rearIdx.push(a, b, c);
        }
        if (frontIdx.length > 0 && rearIdx.length > 0) {
          g.setIndex(frontIdx);
          replaceMeshGeometry(ch, g);
          const rearGeo = g.clone();
          ownedGeometries.add(rearGeo);
          rearGeo.setIndex(rearIdx);
          const revMat = new THREE.MeshStandardMaterial({
            name: 'reverse_lamp_gtr',
            color: 0x64748b,
            emissive: new THREE.Color(0xe2f1ff),
            emissiveIntensity: 0.0,
            roughness: 0.22,
            metalness: 0.25
          });
          const rearMesh = new THREE.Mesh(rearGeo, revMat);
          rearMesh.name = `${ch.name}_ReverseLamps`;
          rearMesh.position.copy(ch.position);
          rearMesh.quaternion.copy(ch.quaternion);
          rearMesh.scale.copy(ch.scale);
          ch.parent.add(rearMesh);
        } else {
          g.dispose();
        }
      }
    }

    const materialCache = new Map();
    // Shared vertex-colored materials for untextured trim & wheels so 15+ sub-materials per car
    // collapse into minimal draw calls across the 6-car grid
    const sharedSatinTrimMat = new THREE.MeshStandardMaterial({
      name: 'CarMergedSatinTrim',
      vertexColors: true,
      metalness: 0.14,
      roughness: 0.68
    });
    const sharedMetallicTrimMat = new THREE.MeshStandardMaterial({
      name: 'CarMergedMetallicTrim',
      vertexColors: true,
      metalness: 0.78,
      roughness: 0.25
    });
    const sharedWheelVertexMat = new THREE.MeshStandardMaterial({
      name: 'CarMergedWheelVertex',
      vertexColors: true,
      metalness: 0.26,
      roughness: 0.50
    });
    const sharedTireRubberMat = new THREE.MeshStandardMaterial({
      name: 'CarMergedTireRubber',
      vertexColors: true,
      metalness: 0.04,
      roughness: 0.86
    });
    const _bakeCol = new THREE.Color();

    function bakeGeometryVertexColor(mesh, hexOrColor) {
      if (!mesh.geometry) return;
      replaceMeshGeometry(mesh, mesh.geometry.clone());
      const posAttr = mesh.geometry.getAttribute('position');
      if (!posAttr) return;
      if (typeof hexOrColor === 'number') _bakeCol.setHex(hexOrColor);
      else if (hexOrColor?.isColor) _bakeCol.copy(hexOrColor);
      else _bakeCol.setHex(0x334155);
      const existing = mesh.geometry.getAttribute('color');
      const arr = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        arr[i * 3 + 0] = existing ? existing.getX(i) * _bakeCol.r : _bakeCol.r;
        arr[i * 3 + 1] = existing ? existing.getY(i) * _bakeCol.g : _bakeCol.g;
        arr[i * 3 + 2] = existing ? existing.getZ(i) * _bakeCol.b : _bakeCol.b;
      }
      mesh.geometry.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }

    const excludeNodes = new Set([nitroLeft, nitroRight, popLeft, popRight]);
    const needsCreaseSmooth =
      modelKey === 'supercar-wedge' ||
      modelKey === 'supercar-gtr' ||
      modelKey === 'supercar-rx' ||
      modelKey === 'supercar-muscle' ||
      modelKey === 'vehicle-pickup' ||
      modelKey === 'vehicle-suv';
    const creaseAngleDeg = modelKey === 'supercar-wedge' ? 26 : 34;

    carVisualRoot.updateMatrixWorld(true);

    carVisualRoot.traverse((child) => {
      if (!child.isMesh || excludeNodes.has(child) || excludeNodes.has(child.parent)) return;

      const meshName = (child.name || '').toLowerCase();
      const matName = (child.material?.name || '').toLowerCase();

      // Hide remaining cartoon bull skull & horns (`mesh2069554521*`) and strip rear pipe shards on Dune Raid buggy
      if (modelKey === 'vehicle-buggy') {
        if (meshName.startsWith('mesh2069554521')) {
          child.visible = false;
          return;
        }
        if (meshName === 'mesh1351783712_5') {
          child.visible = false;
          return;
        }
        if ((meshName === 'mesh1351783712_1' || meshName === 'mesh1351783712_2') && child.geometry) {
          // Strip floating rear-pipe attachment triangles extending past x > 1.42 while keeping main rear engine parts
          const g = child.geometry.clone();
          const pos = g.getAttribute('position');
          const idxArr = g.index ? Array.from(g.index.array) : Array.from({ length: pos.count }, (_, k) => k);
          const kept = [];
          for (let t = 0; t < idxArr.length; t += 3) {
            const a = idxArr[t], b = idxArr[t + 1], c = idxArr[t + 2];
            const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
            if (cx <= 1.42) kept.push(a, b, c);
          }
          if (kept.length === 0) {
            g.dispose();
            child.visible = false;
            return;
          }
          g.setIndex(kept);
          replaceMeshGeometry(child, g);
        }
      }

      const triCount = child.geometry?.index
        ? child.geometry.index.count / 3
        : (child.geometry?.attributes?.position?.count || 0) / 3;
      child.castShadow = isPlayer ? triCount >= 90 && !wheelMeshSet.has(child) : triCount >= 450 && !wheelMeshSet.has(child);
      child.receiveShadow = true;

      if (child.geometry) {
        if (needsCreaseSmooth && !wheelMeshSet.has(child)) {
          replaceMeshGeometry(child, child.geometry.clone());
          computeCreasedNormals(child.geometry, creaseAngleDeg);
        } else if (!child.geometry.attributes.normal) {
          child.geometry.computeVertexNormals();
        }
      }

      const origMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const isWheelOrAccessory =
        wheelMeshSet.has(child) ||
        meshName.includes('wheel') ||
        meshName.includes('tire') ||
        meshName.includes('spare') ||
        meshName === 'bag';

      const isSuvBodyPanel = matName === 'texture' && (meshName === 'car002_1' || meshName === 'car015_1');
      const isPickupBodyPanel =
        (matName === 'm_0136_charcoal' && meshName === 'mesh1_model_1') ||
        matName === 'm_0135_darkgray';
      const isDarkSatinTrim =
        !isWheelOrAccessory &&
        ((matName === 'm_0132_lightgray' && meshName !== 'mesh1_model_1_7') ||
          matName === 'color_m06' ||
          matName === 'frontcolor' ||
          matName === 'bumpers');

      const isPaint =
        !isWheelOrAccessory &&
        !isDarkSatinTrim &&
        (matName.includes('bodysg') ||
          matName === 'body' ||
          matName === 'bodywork' ||
          matName === 'body_paint' ||
          matName === 'chasis' ||
          matName === 'chasis_none' ||
          isPickupBodyPanel ||
          isSuvBodyPanel ||
          matName === 'mat14' ||
          matName === 'white' ||
          (matName.startsWith('paint') && !matName.includes('yellow')));

      const isGlass =
        !isWheelOrAccessory &&
        (matName.includes('glass') ||
          matName.includes('window') ||
          (matName === 'm_0132_lightgray' && meshName === 'mesh1_model_1_7'));

      const isAmberSignal =
        !isWheelOrAccessory &&
        (matName === 'back_lights' ||
          matName === 'sidelights' ||
          matName === 'extra_lights' ||
          matName === 'ambar' ||
          matName === 'color_d05');

      const isReverseLight =
        !isWheelOrAccessory &&
        (matName === 'reverse_lamp_gtr' || matName === 'm_0010_snow');

      const isBrakeLight =
        !isWheelOrAccessory &&
        !isAmberSignal &&
        !isReverseLight &&
        (matName.includes('lightback') ||
          matName.includes('taillight') ||
          matName.includes('tailight') ||
          matName.includes('brakelight') ||
          matName === 'back_lights_2' ||
          matName.includes('redlight') ||
          matName === 'color_a05');

      const isHeadLight =
        !isWheelOrAccessory &&
        !isReverseLight &&
        (matName.includes('lightfront') ||
          matName.includes('headlight') ||
          matName.includes('front_lights') ||
          matName === 'light' ||
          matName === 'm_0130_gainsboro' ||
          matName === 'color_m00' ||
          matName === 'mat12' ||
          matName.includes('emission'));

      const isBuggyMetal =
        modelKey === 'vehicle-buggy' &&
        (matName === 'mat21' ||
          matName === 'mat20' ||
          matName === 'mat19' ||
          (!isWheelOrAccessory && matName === 'mat15'));

      const roleKey = isPaint
        ? 'paint'
        : isGlass
          ? 'glass'
          : isReverseLight
            ? 'reverse'
            : isBrakeLight
              ? 'brake'
              : isAmberSignal
                ? 'amber'
                : isHeadLight
                  ? 'headlight'
                  : isDarkSatinTrim
                    ? 'darktrim'
                    : isBuggyMetal
                      ? 'buggymetal'
                      : isWheelOrAccessory
                        ? 'wheel'
                        : 'trim';
      const cacheKey = `${origMat?.uuid || matName}_${roleKey}`;

      if (materialCache.has(cacheKey)) {
        child.material = materialCache.get(cacheKey);
        return;
      }

      let assignedMat;
      if (isPaint) {
        const hasDiffuseTex = Boolean(origMat?.map);
        const atlasMode = matName.includes('bodysg') ? 'orange-hue' : 'suv-panel';
        const atlasSrc = hasDiffuseTex ? getOrBuildAtlasSource(origMat.map, atlasMode) : null;

        if (atlasSrc) {
          const bakedTex = getBakedPaintTexture(atlasSrc, paintHex);
          const glossy = new THREE.MeshPhysicalMaterial({
            name: origMat?.name || 'CarPaintAtlas',
            color: 0xffffff,
            map: bakedTex,
            emissive: atlasSrc.emissiveTex ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
            emissiveMap: atlasSrc.emissiveTex || null,
            emissiveIntensity: atlasSrc.emissiveTex ? 1.25 : 0.0,
            metalness: 0.14,
            roughness: 0.26,
            clearcoat: 0.48,
            clearcoatRoughness: 0.22,
            envMapIntensity: 0.72
          });
          paintEntries.push({ mat: glossy, atlasSrc });
          if (atlasSrc.emissiveTex) {
            brakeMaterials.push({ mat: glossy, baseIntensity: 1.15, boostAdd: 2.35 });
          }
          assignedMat = glossy;
        } else {
          // automotive basecoat + clearcoat: low metalness preserves deep, rich red saturation
          const glossy = new THREE.MeshPhysicalMaterial({
            name: origMat?.name || 'CarPaint',
            color: paintHex,
            map: origMat?.map || null,
            metalness: 0.14,
            roughness: 0.26,
            clearcoat: 0.48,
            clearcoatRoughness: 0.22,
            envMapIntensity: 0.72
          });
          paintEntries.push({ mat: glossy, atlasSrc: null });
          assignedMat = glossy;
        }
      } else if (isGlass) {
        assignedMat = new THREE.MeshPhysicalMaterial({
          name: 'CarGlass',
          color: 0x182b45,
          metalness: 0.24,
          roughness: 0.08,
          clearcoat: 0.9,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.35,
          side: THREE.DoubleSide // Fixes inward-facing window normals on Titan V8!
        });
      } else if (isDarkSatinTrim && !origMat?.map) {
        bakeGeometryVertexColor(child, 0x18202d);
        child.material = sharedSatinTrimMat;
        return;
      } else if (isDarkSatinTrim) {
        assignedMat = new THREE.MeshStandardMaterial({
          name: 'CarSatinCarbonTrim',
          color: 0x18202d,
          metalness: 0.32,
          roughness: 0.45
        });
      } else if (isBuggyMetal && !origMat?.map) {
        const bHex = matName === 'mat20' ? 0x1c212b : matName === 'mat15' ? 0x6f7d91 : 0x526075;
        bakeGeometryVertexColor(child, bHex);
        child.material = matName === 'mat20' ? sharedSatinTrimMat : sharedMetallicTrimMat;
        return;
      } else if (isBuggyMetal) {
        assignedMat = new THREE.MeshStandardMaterial({
          name: 'BuggyTitaniumTrim',
          color: matName === 'mat20' ? 0x1c212b : matName === 'mat15' ? 0x6f7d91 : 0x526075,
          metalness: matName === 'mat20' ? 0.15 : 0.78,
          roughness: matName === 'mat20' ? 0.78 : 0.30
        });
      } else if (isReverseLight) {
        assignedMat = new THREE.MeshStandardMaterial({
          name: 'CarReverseLamp',
          color: 0x64748b,
          emissive: new THREE.Color(0xe2f1ff),
          emissiveIntensity: 0.0,
          roughness: 0.22,
          metalness: 0.24
        });
        reverseMaterials.push({ mat: assignedMat });
      } else if (isAmberSignal) {
        assignedMat = new THREE.MeshStandardMaterial({
          name: 'CarAmberLamp',
          color: 0xb45309,
          emissive: new THREE.Color(0xd97706),
          emissiveIntensity: 0.32,
          roughness: 0.24
        });
      } else if (!isBrakeLight && !isHeadLight && !origMat?.map) {
        // Untextured wheel/rim/caliper/chassis/grille sub-mesh -> bake into shared vertex-color material
        const isMetallicPart =
          matName.includes('rim') ||
          matName.includes('metal') ||
          matName.includes('chrome') ||
          matName.includes('silver') ||
          matName === 'color_m02' ||
          matName === 'kidney' ||
          matName === 'details 2';
        const isTireRubber =
          matName.includes('tire') ||
          matName === 'wheels' ||
          matName === 'm_0137_black' ||
          matName === 'black_matte';
        let partColor = origMat?.color || 0x334155;
        if (isMetallicPart) {
          partColor = 0xcfd8e3;
        } else if (matName === 'breaks') {
          partColor = 0xb91c1c;
        } else if (isTireRubber) {
          partColor = 0x15181f;
        }
        bakeGeometryVertexColor(child, partColor);
        if (wheelMeshSet.has(child)) {
          if (!isPlayer) {
            // Merge tire + rim + caliper into 1 draw call per AI wheel while keeping full vertex-color contrast
            child.material = sharedWheelVertexMat;
          } else {
            child.material = isMetallicPart ? sharedMetallicTrimMat : isTireRubber ? sharedTireRubberMat : sharedWheelVertexMat;
          }
        } else {
          child.material = isMetallicPart ? sharedMetallicTrimMat : isTireRubber ? sharedTireRubberMat : sharedSatinTrimMat;
        }
        return;
      } else {
        const cloned = origMat ? origMat.clone() : new THREE.MeshStandardMaterial({ color: 0x334155 });
        if (isBrakeLight) {
          // Deep ruby red lens (zero green/blue shift so ACES Filmic never turns taillights peach/yellow)
          cloned.color.setHex(0x5c020a);
          cloned.emissive = new THREE.Color(0xd90416);
          cloned.emissiveIntensity = 0.85;
          cloned.roughness = 0.16;
          cloned.metalness = 0.08;
          brakeMaterials.push({ mat: cloned, baseIntensity: 0.85, boostAdd: 2.95 });
        } else if (isHeadLight) {
          if (modelKey === 'vehicle-pickup') {
            cloned.color.setHex(0xb4c2d4);
            cloned.emissive = new THREE.Color(0xc7dcff);
            cloned.emissiveIntensity = 0.42;
            cloned.roughness = 0.22;
            cloned.metalness = 0.34;
          } else {
            cloned.color.setHex(0xe2e8f0);
            cloned.emissive = new THREE.Color(0xdbeafe);
            cloned.emissiveIntensity = 0.84;
            cloned.roughness = 0.16;
            cloned.metalness = 0.22;
          }
        } else if (modelKey === 'vehicle-suv' && origMat?.map) {
          cloned.color.setHex(0xffffff);
          cloned.roughness = 0.74;
          cloned.metalness = 0.12;
          cloned.envMapIntensity = 0.28;
        } else if (matName.includes('rim') || matName.includes('metal') || matName === 'kidney' || matName === 'details 2') {
          cloned.color.setHex(0xc8d2df);
          cloned.metalness = 0.82;
          cloned.roughness = 0.24;
        } else if (
          isWheelOrAccessory ||
          matName.includes('tire') ||
          matName.includes('wheel') ||
          matName.includes('plastic') ||
          matName.includes('black')
        ) {
          if (cloned.map) {
            cloned.color.setHex(0xffffff);
            cloned.roughness = 0.56;
            cloned.metalness = 0.12;
          } else {
            if (matName.includes('tire') || matName === 'wheels' || matName === 'm_0137_black') {
              cloned.color.setHex(0x161920);
            }
            cloned.roughness = 0.80;
            cloned.metalness = 0.08;
          }
        }
        assignedMat = cloned;
      }

      materialCache.set(cacheKey, assignedMat);
      child.material = assignedMat;
    });

    // Add flush rear ruby LED taillight lenses on models whose taillights were baked into untinted trim atlases
    if (brakeMaterials.length === 0) {
      const podBrakeMat = new THREE.MeshStandardMaterial({
        name: 'AuxRubyBrakePod',
        color: 0x5c020a,
        emissive: new THREE.Color(0xd90416),
        emissiveIntensity: 0.85,
        roughness: 0.16
      });
      if (modelKey === 'vehicle-buggy') {
        const podHousingMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.5 });
        const axleTubeMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
        const rearCrossbar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.045, 0.05), axleTubeMat);
        rearCrossbar.position.set(0, 0.57, 1.38);
        carVisualRoot.add(rearCrossbar);
        for (const side of [-1, 1]) {
          const housing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), podHousingMat);
          housing.position.set(side * 0.34, 0.57, 1.39);
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.062, 0.04), podBrakeMat);
          lamp.position.set(side * 0.34, 0.57, 1.43);
          // Front upper & lower tubular A-arms connecting chassis cleanly to front wheel hubs
          const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.036, 0.045), axleTubeMat);
          upperArm.position.set(side * 0.44, 0.44, -1.46);
          upperArm.rotation.z = side * -0.14;
          const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.042, 0.055), axleTubeMat);
          lowerArm.position.set(side * 0.44, 0.30, -1.46);
          lowerArm.rotation.z = side * -0.06;
          carVisualRoot.add(housing, lamp, upperArm, lowerArm);
        }
      } else if (modelKey === 'supercar-rx') {
        for (const side of [-1, 1]) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.052, 0.04), podBrakeMat);
          lamp.position.set(side * 0.44, 0.685, 2.155);
          lamp.rotation.y = side * -0.09;
          carVisualRoot.add(lamp);
        }
      }
      brakeMaterials.push({ mat: podBrakeMat, baseIntensity: 0.85, boostAdd: 2.95 });
    }

    mergeStaticMeshesByMaterial(normHolder, ownedGeometries);
    for (const spinPivot of wheelRig.allSpinPivots) {
      mergeStaticMeshesByMaterial(spinPivot, ownedGeometries);
    }
  } else {
    proceduralFallback = createProceduralCar({ liveryKey: 'player' });
    carVisualRoot.add(proceduralFallback);
    const parts = proceduralFallback.userData?.parts;
    if (parts) {
      wheelRig.frontSteerPivots.push(parts.frontLeftWheelSteer, parts.frontRightWheelSteer);
      wheelRig.allSpinPivots.push(
        parts.frontLeftWheelSpin,
        parts.frontRightWheelSpin,
        parts.rearLeftWheelSpin,
        parts.rearRightWheelSpin
      );
      if (parts.taillightMaterial) {
        brakeMaterials.push({ mat: parts.taillightMaterial, baseIntensity: 0.9, boostAdd: 2.8 });
      }
    }
  }

  function setPaintColor(hex) {
    for (const entry of paintEntries) {
      if (entry.atlasSrc) {
        const baked = getBakedPaintTexture(entry.atlasSrc, hex);
        if (baked) {
          entry.mat.map = baked;
          entry.mat.needsUpdate = true;
        }
      } else {
        entry.mat.color.setHex(hex);
      }
    }
  }

  function setPose(x, y, z, yawRad, pitchRad = 0, rollRad = 0) {
    // UNITY: Three.js 'YXZ' right-handed Euler -> in Unity, build Quaternion.AngleAxis(yawDeg, Vector3.up) * Quaternion.Euler(-pitchDeg, 0, -rollDeg) for +Z forward.
    carPhysicsRoot.position.set(x, y, z);
    carPhysicsRoot.rotation.set(pitchRad, yawRad, rollRad, 'YXZ');
  }

  function triggerBackfire() {
    backfireTimer = 0.12;
  }

  function applyVisualFeedback({
    steerAngleRad = 0,
    forwardSpeedMps = 0,
    dt = 1 / 60,
    bodyRollRad = 0,
    bodyPitchRad = 0,
    brakeIntensity = 0,
    nitroIntensity = 0,
    isReversing = false,
    justShifted = 0
  }) {
    carVisualRoot.rotation.z = THREE.MathUtils.clamp(bodyRollRad, -0.14, 0.14);
    carVisualRoot.rotation.x = THREE.MathUtils.clamp(bodyPitchRad, -0.09, 0.09);

    const wheelR = wheelRig.wheelRadiusMeters || 0.34;
    wheelSpinAccum += (forwardSpeedMps * dt) / Math.max(0.22, wheelR);

    for (let i = 0; i < wheelRig.allSpinPivots.length; i++) {
      wheelRig.allSpinPivots[i].rotation.x = -wheelSpinAccum;
    }
    for (let i = 0; i < wheelRig.frontSteerPivots.length; i++) {
      wheelRig.frontSteerPivots[i].rotation.y = steerAngleRad;
    }

    const clampedBrake = THREE.MathUtils.clamp(brakeIntensity, 0, 1);
    for (let i = 0; i < brakeMaterials.length; i++) {
      const bm = brakeMaterials[i];
      bm.mat.emissiveIntensity = bm.baseIntensity + clampedBrake * bm.boostAdd;
    }

    const revIntensity = isReversing ? 1.85 : 0.0;
    for (let i = 0; i < reverseMaterials.length; i++) {
      reverseMaterials[i].mat.emissiveIntensity = revIntensity;
    }

    brakeGroundMesh.visible = clampedBrake > 0.35 && Math.abs(forwardSpeedMps) > 2.5;
    if (brakeGroundMesh.visible) {
      brakeGroundMat.opacity = clampedBrake * 0.13;
    }

    if (justShifted > 0 && forwardSpeedMps > 32) {
      backfireTimer = 0.075;
    } else {
      backfireTimer = Math.max(0, backfireTimer - dt);
    }

    const showNitro = !proceduralFallback && nitroIntensity > 0.05;
    nitroLeft.visible = showNitro;
    nitroRight.visible = showNitro;
    nitroGroundMesh.visible = showNitro;
    if (showNitro) {
      const flicker = 0.84 + flickerRng() * 0.36;
      const len = (0.78 + nitroIntensity * 0.92) * flicker;
      nitroLeft.scale.set(1, 1, len);
      nitroRight.scale.set(1, 1, len);
      nitroGroundMat.opacity = 0.28 * flicker;
    }

    const showPop = !proceduralFallback && !showNitro && backfireTimer > 0;
    popLeft.visible = showPop;
    popRight.visible = showPop;
    if (showPop) {
      const s = 0.68 + flickerRng() * 0.45;
      popLeft.scale.set(s, s, s * 1.15);
      popRight.scale.set(s, s, s * 1.15);
    }
  }

  return {
    carId,
    spec,
    carPhysicsRoot,
    carVisualRoot,
    setPaintColor,
    setPose,
    triggerBackfire,
    applyVisualFeedback
  };
}
