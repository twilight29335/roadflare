import * as THREE from 'three';
import { CAR_CATALOG, PAINT_BY_ID, DEFAULT_CAR_ID } from './CarCatalog.js';
import { rigCarWheels } from './WheelRig.js';
import { createProceduralCar, getContactShadowTexture } from './ProceduralCar.js';

const _box = new THREE.Box3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _paintCol = new THREE.Color();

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
  // Translate -length/2 so +Y nozzle sits at y=0 and tip at y=-length, then rotateX(-PI/2) -> nozzle at z=0, tip at +Z!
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

/// Kenney colormap palette grid: 16 columns x 4 rows of cells on the source texture.
const PALETTE_COLS = 16;
const PALETTE_ROWS = 4;

// Pre-extracted source pixels, paint mask and taillight glow map per (texture + cell layout)
const _paletteSourceCache = new Map();

function cellMaskOf(w, h, cells) {
  const mask = new Uint8Array(w * h);
  const cw = w / PALETTE_COLS;
  const ch = h / PALETTE_ROWS;
  for (const [col, row] of cells) {
    const x0 = Math.round(col * cw);
    const x1 = Math.round((col + 1) * cw);
    const y0 = Math.round(row * ch);
    const y1 = Math.round((row + 1) * ch);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) mask[y * w + x] = 1;
    }
  }
  return mask;
}

/**
 * Reads the shared colormap once per cell layout and precomputes:
 * - `paintMask` for the body-paint palette cells, with `lum` (pixel brightness relative to the
 *   brightest pixel in those cells) so recolored paint keeps the original gradient shading
 * - `emissiveTex`, a black map with only the taillight cells lit, used for brake-light glow
 */
function getOrBuildPaletteSource(origMap, paintCells, tailCells) {
  if (!origMap?.image || typeof document === 'undefined' || !paintCells?.length) return null;
  const key = `${origMap.uuid}_${JSON.stringify(paintCells)}_${JSON.stringify(tailCells || [])}`;
  if (_paletteSourceCache.has(key)) return _paletteSourceCache.get(key);

  const img = origMap.image;
  const w = img.width || 512;
  const h = img.height || 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const srcBytes = new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data);

  const paintMask = cellMaskOf(w, h, paintCells);
  const lum = new Float32Array(w * h);
  let maxLum = 1e-4;
  for (let p = 0; p < paintMask.length; p++) {
    if (!paintMask[p]) continue;
    const i = p * 4;
    lum[p] = Math.max(srcBytes[i], srcBytes[i + 1], srcBytes[i + 2]) / 255;
    maxLum = Math.max(maxLum, lum[p]);
  }
  for (let p = 0; p < lum.length; p++) lum[p] /= maxLum;

  let emissiveTex = null;
  if (tailCells?.length) {
    const tailMask = cellMaskOf(w, h, tailCells);
    const emBytes = new Uint8ClampedArray(w * h * 4);
    for (let p = 0; p < tailMask.length; p++) {
      const i = p * 4;
      if (tailMask[p]) {
        emBytes[i] = 255;
        emBytes[i + 1] = 24;
        emBytes[i + 2] = 32;
      }
      emBytes[i + 3] = 255;
    }
    const emCanvas = document.createElement('canvas');
    emCanvas.width = w;
    emCanvas.height = h;
    emCanvas.getContext('2d').putImageData(new ImageData(emBytes, w, h), 0, 0);
    emissiveTex = new THREE.CanvasTexture(emCanvas);
    emissiveTex.colorSpace = THREE.SRGBColorSpace;
    emissiveTex.flipY = origMap.flipY;
  }

  const entry = { w, h, srcBytes, paintMask, lum, origMap, emissiveTex, bakedByHex: new Map() };
  _paletteSourceCache.set(key, entry);
  return entry;
}

/**
 * Bakes the paint color into the palette cells of a copy of the colormap.
 * Alpha stays 255 so canvas premultiplied alpha never darkens the RGB values.
 */
function getBakedPaintTexture(paletteSrc, paintHex) {
  if (!paletteSrc) return null;
  if (paletteSrc.bakedByHex.has(paintHex)) return paletteSrc.bakedByHex.get(paintHex);

  _paintCol.setHex(paintHex);
  // Linear Three.js color -> sRGB bytes so the texture matches the swatch shown in the UI
  const pr = Math.round(Math.pow(_paintCol.r, 1 / 2.2) * 255);
  const pg = Math.round(Math.pow(_paintCol.g, 1 / 2.2) * 255);
  const pb = Math.round(Math.pow(_paintCol.b, 1 / 2.2) * 255);

  const { w, h, srcBytes, paintMask, lum, origMap } = paletteSrc;
  const out = new Uint8ClampedArray(srcBytes);
  for (let p = 0; p < paintMask.length; p++) {
    if (!paintMask[p]) continue;
    const i = p * 4;
    out[i] = pr * lum[p];
    out[i + 1] = pg * lum[p];
    out[i + 2] = pb * lum[p];
    out[i + 3] = 255;
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = origMap.flipY;
  tex.magFilter = origMap.magFilter;
  tex.minFilter = origMap.minFilter;
  paletteSrc.bakedByHex.set(paintHex, tex);
  return tex;
}

/**
 * Merges static (non-wheel) sibling meshes inside `normHolder` that share the exact same material
 * into a single BufferGeometry per material to keep per-car draw calls super low.
 */
function mergeStaticMeshesByMaterial(normHolder) {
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
}

/**
 * Builds a normalized vehicle hierarchy (`CarPhysicsRoot -> CarVisualRoot -> GLB`) with:
 * - Clearcoat body paint baked into the model's palette cells, plus brake-light glow
 * - Nitro flames and gear-shift backfire pops
 * - Rigged front-steering & spinning wheels + proportionally fitted contact shadow
 */
export function buildCarEntity({
  carId = DEFAULT_CAR_ID,
  paintId = 'crimson',
  overrideColorHex = null,
  overrideModelKey = null,
  assetManager = null
} = {}) {
  const spec = CAR_CATALOG[carId] || CAR_CATALOG[DEFAULT_CAR_ID];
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

  // Soft Radial Asphalt Ground Light Pools (zero hard star edges!)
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

  const paintEntries = []; // { mat, paletteSrc }
  const brakeMaterials = []; // { mat, baseIntensity, boostAdd }
  let wheelRig = { frontSteerPivots: [], allSpinPivots: [], rearWheelLocalPositions: [], wheelRadiusMeters: 0.34 };
  let proceduralFallback = null;
  let wheelSpinAccum = 0;
  let backfireTimer = 0;

  const gltf = assetManager?.getModel(modelKey);

  if (gltf?.scene) {
    const model = gltf.scene.clone(true);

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

    const exhaustX = Math.max(0.28, Math.min(0.46, carHalfW * 0.34));
    const exhaustY = Math.max(0.28, (wheelRig.wheelRadiusMeters || 0.34) * 0.88);
    const exhaustZ = carMaxZ - 0.04;
    nitroLeft.position.set(-exhaustX, exhaustY, exhaustZ);
    nitroRight.position.set(exhaustX, exhaustY, exhaustZ);
    popLeft.position.set(-exhaustX, exhaustY, exhaustZ - 0.02);
    popRight.position.set(exhaustX, exhaustY, exhaustZ - 0.02);

    // Kenney cars use one colormap material for every part. The body gets a glossy copy with the
    // paint baked into its palette cells and a taillight glow map; wheels keep the original material.
    let bodyMat = null;
    const excludeNodes = new Set([nitroLeft, nitroRight, popLeft, popRight]);
    carVisualRoot.traverse((child) => {
      if (!child.isMesh || excludeNodes.has(child) || excludeNodes.has(child.parent)) return;
      child.receiveShadow = true;
      if (wheelMeshSet.has(child)) {
        child.castShadow = false;
        return;
      }
      child.castShadow = true;

      if (!bodyMat) {
        const origMat = Array.isArray(child.material) ? child.material[0] : child.material;
        const paletteSrc = getOrBuildPaletteSource(origMat?.map, spec.paintCells, spec.tailCells);
        bodyMat = new THREE.MeshPhysicalMaterial({
          name: 'CarBodyPaint',
          map: getBakedPaintTexture(paletteSrc, paintHex) || origMat?.map || null,
          emissive: new THREE.Color(paletteSrc?.emissiveTex ? 0xffffff : 0x000000),
          emissiveMap: paletteSrc?.emissiveTex || null,
          emissiveIntensity: 0.6,
          metalness: 0.1,
          roughness: 0.42,
          clearcoat: 0.4,
          clearcoatRoughness: 0.25,
          envMapIntensity: 0.75
        });
        paintEntries.push({ mat: bodyMat, paletteSrc });
        if (paletteSrc?.emissiveTex) {
          brakeMaterials.push({ mat: bodyMat, baseIntensity: 0.6, boostAdd: 2.6 });
        }
      }
      child.material = bodyMat;
    });

    mergeStaticMeshesByMaterial(normHolder);
    for (const spinPivot of wheelRig.allSpinPivots) {
      mergeStaticMeshesByMaterial(spinPivot);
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
      if (entry.paletteSrc) {
        const baked = getBakedPaintTexture(entry.paletteSrc, hex);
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
      const flicker = 0.84 + Math.random() * 0.36;
      const len = (0.78 + nitroIntensity * 0.92) * flicker;
      nitroLeft.scale.set(1, 1, len);
      nitroRight.scale.set(1, 1, len);
      nitroGroundMat.opacity = 0.28 * flicker;
    }

    const showPop = !proceduralFallback && !showNitro && backfireTimer > 0;
    popLeft.visible = showPop;
    popRight.visible = showPop;
    if (showPop) {
      const s = 0.68 + Math.random() * 0.45;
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
