import * as THREE from 'three';

/**
 * Deterministic 2D value-noise FBM for sculpting rolling hills and mountain ridges
 * strictly OUTSIDE the track corridor so terrain NEVER clips through the road!
 */
function hash2(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x, z, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return val / norm;
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Builds a spline-carved heightfield terrain mesh with slope/shoulder vertex coloring
 * and PBR grass textures, plus exact O(1) bilinear `getHeightAt(x, z)` for prop grounding.
 */
export function buildCarvedTerrain(sampledTrack, trackDef, assetManager) {
  const tCfg = trackDef.terrainConfig || {};
  const margin = tCfg.marginMeters ?? 160;
  const cell = tCfg.cellSizeMeters ?? 6;
  const hillAmp = tCfg.hillAmplitude ?? 18;
  const noiseScale = tCfg.noiseScale ?? 0.0065;

  const minX = Math.floor((sampledTrack.bounds.minX - margin) / cell) * cell;
  const maxX = Math.ceil((sampledTrack.bounds.maxX + margin) / cell) * cell;
  const minZ = Math.floor((sampledTrack.bounds.minZ - margin) / cell) * cell;
  const maxZ = Math.ceil((sampledTrack.bounds.maxZ + margin) / cell) * cell;

  const cols = Math.min(240, Math.max(20, Math.round((maxX - minX) / cell)));
  const rows = Math.min(240, Math.max(20, Math.round((maxZ - minZ) / cell)));
  const stepX = (maxX - minX) / cols;
  const stepZ = (maxZ - minZ) / rows;

  const vCols = cols + 1;
  const vRows = rows + 1;
  const vertCount = vCols * vRows;

  const heights = new Float32Array(vertCount);
  const roadProximity = new Float32Array(vertCount); // 1 near road shoulder, 0 far
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const avgTrackY = (sampledTrack.bounds.minY + sampledTrack.bounds.maxY) * 0.5;

  // Pass 1: Compute heightfield carved strictly around the spline
  for (let r = 0; r < vRows; r++) {
    const z = minZ + r * stepZ;
    for (let c = 0; c < vCols; c++) {
      const x = minX + c * stepX;
      const idx = r * vCols + c;

      const n1 = fbm2D(x * noiseScale, z * noiseScale, 4);
      const n2 = fbm2D(x * noiseScale * 2.3 + 41.7, z * noiseScale * 2.3 - 19.2, 2);
      const hillHeight = (n1 - 0.42) * hillAmp * 2.0 + (n2 - 0.5) * hillAmp * 0.35;

      const nearest = sampledTrack.queryNearestForTerrain(x, z, 72);
      let y;
      let prox = 0;

      if (nearest) {
        const flatRadius = nearest.halfWidth + nearest.shoulderWidth + 2.6;
        const blendSpan = nearest.sample.zone === 'town' ? 38.0 : 28.0;
        const dist = nearest.distance;
        const targetFlatY = nearest.roadY - 0.16;

        if (dist <= flatRadius) {
          y = targetFlatY;
          prox = 1.0;
        } else {
          const blend = smoothstep(flatRadius, flatRadius + blendSpan, dist);
          prox = 1.0 - smoothstep(flatRadius, flatRadius + 9.0, dist);
          // In town zones, keep a generous flat urban pad before distant hills rise
          const townPadFactor =
            nearest.sample.zone === 'town' ? smoothstep(flatRadius + 24, flatRadius + 65, dist) : 1.0;
          const sculptedHill = nearest.roadY + hillHeight * townPadFactor;
          y = THREE.MathUtils.lerp(targetFlatY, sculptedHill, blend);
        }
      } else {
        // Far from track: gentle elevation relative to average track elevation
        y = avgTrackY + hillHeight;
      }

      heights[idx] = y;
      roadProximity[idx] = prox;
      positions[idx * 3 + 0] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2 + 0] = x / 18.0;
      uvs[idx * 2 + 1] = z / 18.0;
    }
  }

  // Build triangle indices
  const indices = new Uint32Array(cols * rows * 6);
  let ptr = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * vCols + c;
      const b = a + 1;
      const d = (r + 1) * vCols + c;
      const e = d + 1;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = e;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();

  // Pass 2: Slope & biome vertex colors (rich sunlit grass, warm dirt shoulders, exposed cliff rock)
  const normAttr = geo.getAttribute('normal');
  const colGrassA = new THREE.Color(tCfg.baseColor ?? 0x4f7d38);
  const colGrassB = colGrassA.clone().offsetHSL(0.03, 0.05, 0.08);
  const colRock = new THREE.Color(tCfg.slopeRockColor ?? 0x746f67);
  const colShoulder = new THREE.Color(tCfg.shoulderColor ?? 0x9b8b69);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < vertCount; i++) {
    const x = positions[i * 3 + 0];
    const z = positions[i * 3 + 2];
    const ny = normAttr.getY(i);
    const patch = fbm2D(x * 0.015 + 11, z * 0.015 - 7, 2);

    tmpCol.copy(colGrassA).lerp(colGrassB, patch);

    // Steep slopes blend cleanly to cliff rock
    const rockMask = smoothstep(0.88, 0.72, ny);
    tmpCol.lerp(colRock, rockMask);

    // Road shoulder edge blends slightly to warm earth/gravel
    tmpCol.lerp(colShoulder, roadProximity[i] * 0.45);

    colors[i * 3 + 0] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const grassDiff = assetManager?.getTexture('grass-diff');
  const grassNor = assetManager?.getTexture('grass-nor');
  const grassRough = assetManager?.getTexture('grass-rough');

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: 0xdce6d5,
    map: grassDiff || null,
    normalMap: grassNor || null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: grassRough || null,
    roughness: 0.92,
    metalness: 0.02
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'CarvedTerrainMesh';

  /**
   * Exact bilinear height query matching the rendered terrain mesh.
   */
  function getHeightAt(x, z) {
    const fc = (x - minX) / stepX;
    const fr = (z - minZ) / stepZ;
    if (fc < 0 || fc >= cols || fr < 0 || fr >= rows) {
      return avgTrackY;
    }
    const c0 = Math.floor(fc);
    const r0 = Math.floor(fr);
    const tx = fc - c0;
    const tz = fr - r0;

    const h00 = heights[r0 * vCols + c0];
    const h10 = heights[r0 * vCols + c0 + 1];
    const h01 = heights[(r0 + 1) * vCols + c0];
    const h11 = heights[(r0 + 1) * vCols + c0 + 1];

    const h0 = h00 + (h10 - h00) * tx;
    const h1 = h01 + (h11 - h01) * tx;
    return h0 + (h1 - h0) * tz;
  }

  return {
    mesh,
    getHeightAt,
    bounds: { minX, maxX, minZ, maxZ }
  };
}
