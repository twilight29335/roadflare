import * as THREE from 'three';

/**
 * Deterministic 2D value-noise FBM for sculpting rolling hills, farmland meadows,
 * coastal bays, and terraced sandstone canyon mesas strictly OUTSIDE the track corridor
 * so terrain NEVER clips through the road or shoulders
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
 * Builds a spline-carved heightfield terrain mesh with rich natural biome vertex coloring
 * and PBR grass/sandstone/rock textures, plus exact O(1) bilinear `getHeightAt(x, z)`.
 */
export function buildCarvedTerrain(sampledTrack, trackDef, assetManager) {
  const tCfg = trackDef.terrainConfig || {};
  const margin = tCfg.marginMeters ?? 175;
  const cell = Math.max(6.8, (tCfg.cellSizeMeters ?? 6.0) * 1.15);
  const hillAmp = tCfg.hillAmplitude ?? 18;
  const noiseScale = tCfg.noiseScale ?? 0.0062;
  const isDesert = trackDef.theme === 'desert';
  const isMountain = trackDef.theme === 'mountain';
  const totalLen = sampledTrack.totalLengthMeters;

  const minX = Math.floor((sampledTrack.bounds.minX - margin) / cell) * cell;
  const maxX = Math.ceil((sampledTrack.bounds.maxX + margin) / cell) * cell;
  const minZ = Math.floor((sampledTrack.bounds.minZ - margin) / cell) * cell;
  const maxZ = Math.ceil((sampledTrack.bounds.maxZ + margin) / cell) * cell;

  const cols = Math.min(200, Math.max(24, Math.round((maxX - minX) / cell)));
  const rows = Math.min(200, Math.max(24, Math.round((maxZ - minZ) / cell)));
  const stepX = (maxX - minX) / cols;
  const stepZ = (maxZ - minZ) / rows;

  const vCols = cols + 1;
  const vRows = rows + 1;
  const vertCount = vCols * vRows;

  const heights = new Float32Array(vertCount);
  const roadProximity = new Float32Array(vertCount);
  const townMask = new Float32Array(vertCount);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const avgTrackY = (sampledTrack.bounds.minY + sampledTrack.bounds.maxY) * 0.5;

  // Pass 1: Compute heightfield carved strictly below the road & 2-stage shoulder shelf
  for (let r = 0; r < vRows; r++) {
    const z = minZ + r * stepZ;
    for (let c = 0; c < vCols; c++) {
      const x = minX + c * stepX;
      const idx = r * vCols + c;

      const n1 = fbm2D(x * noiseScale, z * noiseScale, 4);
      const n2 = fbm2D(x * noiseScale * 2.3 + 41.7, z * noiseScale * 2.3 - 19.2, 2);
      let hillHeight = (n1 - 0.40) * hillAmp * 2.0 + (n2 - 0.5) * hillAmp * 0.34;

      // In desert canyon biome, sculpt smooth stratified sandstone mesas outside the corridor (gentle transitions so zero grid sawteeth)
      if (isDesert && hillHeight > 5.0) {
        const terraceStep = 10.5;
        const stepped =
          Math.floor(hillHeight / terraceStep) * terraceStep +
          smoothstep(0.08, 0.74, (hillHeight % terraceStep) / terraceStep) * terraceStep;
        hillHeight = THREE.MathUtils.lerp(hillHeight, stepped, 0.48);
      }

      const nearest = sampledTrack.queryNearestForTerrain(x, z, 148);
      let y;
      let prox = 0;
      let isTownPad = 0;

      if (nearest) {
        // Refine with exact continuous segment projection up to 64m so zero discrete step sawteeth occur
        let dist = nearest.distance;
        let roadY = nearest.roadY;
        let halfW = nearest.halfWidth;
        let shW = nearest.shoulderWidth;
        let zone = nearest.sample.zone;
        let sDist = nearest.sample.distanceMeters;

        if (dist < 64) {
          const proj = sampledTrack.projectWorldPosition(x, z, nearest.sample.index);
          if (proj.distanceToCenter <= dist + 3.5) {
            dist = proj.distanceToCenter;
            roadY = proj.roadSurfaceY;
            halfW = proj.widthMeters * 0.5;
            shW = proj.shoulderWidthMeters;
            zone = proj.zone;
            sDist = proj.routeDistanceMeters;
          }
        }

        const inTown = zone === 'town';
        // Flatten wide paddock & grandstand terraces near start/finish so tents & grandstands NEVER sink into cliffs
        const nearPaddock = sampledTrack.isLoop
          ? sDist < 85 || sDist > totalLen - 85 || Math.abs(sDist - 55) < 50
          : sDist < 105 || sDist > totalLen - 110;

        const flatRadius = inTown
          ? halfW + 24.5
          : nearPaddock
            ? halfW + 26.5
            : halfW + shW + 4.4;
        const blendSpan = inTown ? 42.0 : nearPaddock ? 38.0 : 34.0;

        // Keep carved corridor 0.34m BELOW roadSurfaceY so the 2-stage shoulder shelf (+0.04m..-0.02m)
        // and outer tuck skirt (-0.68m) meet flat ground cleanly with ZERO sawtooth intersections
        const targetFlatY = inTown ? nearest.sample.position.y - 0.30 : roadY - 0.34;

        // Smoothly transition outer hill reference from local roadY to global avgTrackY BEFORE the 148m search cutoff
        // so there is ZERO cliff/sawtooth jump at the query boundary
        const farRefBlend = smoothstep(flatRadius + 16.0, 138.0, dist);
        const outerBaseY = THREE.MathUtils.lerp(roadY, avgTrackY, farRefBlend);

        if (dist <= flatRadius) {
          y = targetFlatY;
          prox = inTown ? 0.0 : smoothstep(halfW + shW + 6.5, halfW + shW - 0.5, dist);
          isTownPad = inTown ? 1.0 : 0.0;
        } else {
          const blend = smoothstep(flatRadius, flatRadius + blendSpan, dist);
          prox = 0.0;
          const padDamp = inTown || nearPaddock ? smoothstep(flatRadius + 10, flatRadius + 58, dist) : 1.0;
          const sculptedHill = outerBaseY + hillHeight * padDamp;
          y = THREE.MathUtils.lerp(targetFlatY, sculptedHill, blend);
        }
      } else {
        y = avgTrackY + hillHeight;
      }

      // Carve coastal harbor basin east of Harbor Town Waterfront Promenade
      if (trackDef.hasHarborWater && x > 238 && z < -560) {
        const roadSafe = !nearest || nearest.distance > nearest.halfWidth + 7.5;
        if (roadSafe) {
          const bayFactor = smoothstep(238, 260, x) * smoothstep(-550, -630, z);
          const seabedY = -3.8 + (n2 - 0.5) * 0.8;
          y = THREE.MathUtils.lerp(y, seabedY, bayFactor);
        }
      }

      // Flatten wide civic hall plaza & vista corridor beyond Harbor Town Finish Gate (x < -260, z ~ -1480)
      if (trackDef.theme === 'town' && x < -260 && x > -465 && Math.abs(z + 1480) < 76) {
        const civicPad = smoothstep(-260, -285, x) * (1 - smoothstep(46, 76, Math.abs(z + 1480)));
        y = THREE.MathUtils.lerp(y, 0.50, civicPad);
        isTownPad = Math.max(isTownPad, civicPad);
      }

      // Smoothly taper outer 32m perimeter toward horizon valley base so zero exposed cliff edges occur
      const edgeDistX = Math.min(x - minX, maxX - x);
      const edgeDistZ = Math.min(z - minZ, maxZ - z);
      const minEdgeDist = Math.min(edgeDistX, edgeDistZ);
      if (minEdgeDist < 32 && (!nearest || nearest.distance > nearest.halfWidth + 24)) {
        const edgeFade = smoothstep(0, 32, minEdgeDist);
        const skirtTargetY = trackDef.hasHarborWater && x > 200 ? -3.8 : avgTrackY - 6.0;
        y = THREE.MathUtils.lerp(skirtTargetY, y, edgeFade);
      }

      heights[idx] = y;
      roadProximity[idx] = prox;
      townMask[idx] = isTownPad;
      positions[idx * 3 + 0] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2 + 0] = x / (isDesert ? 15.0 : 11.5);
      uvs[idx * 2 + 1] = z / (isDesert ? 15.0 : 11.5);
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

  // Pass 2: Natural, cohesive sunlit biome vertex colors (multiplies cleanly with Grass004 & sandstone_cracks)
  const normAttr = geo.getAttribute('normal');
  const colGrassA = new THREE.Color(isDesert ? 0xd98752 : 0x64a145);
  const colGrassB = isDesert ? new THREE.Color(0xebb27e) : new THREE.Color(0x88c25b);
  const colMeadowWarm = new THREE.Color(0xb0c65e);
  const colRock = new THREE.Color(isDesert ? 0xb54b28 : 0x868a80);
  const colShoulder = new THREE.Color(isDesert ? 0xe0a26c : 0x7ea856);
  const colTownSlate = new THREE.Color(0x88919e);
  const colDesertStrata = new THREE.Color(0x99381b);
  const colDesertCap = new THREE.Color(0xf4d4b0);
  const colSand = new THREE.Color(0xe2cd9f);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < vertCount; i++) {
    const x = positions[i * 3 + 0];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    const ny = normAttr.getY(i);
    const patch = fbm2D(x * 0.013 + 11, z * 0.013 - 7, 2);
    const macroPatch = fbm2D(x * 0.0036 - 17, z * 0.0036 + 23, 2);

    tmpCol.copy(colGrassA).lerp(colGrassB, patch * 0.58 + macroPatch * 0.42);

    // Sunlit pasture variation on distant countryside hills
    if (!isDesert && !isMountain && roadProximity[i] < 0.15 && townMask[i] < 0.1) {
      const fieldMask = smoothstep(0.56, 0.78, macroPatch) * smoothstep(0.84, 0.96, ny);
      tmpCol.lerp(colMeadowWarm, fieldMask * 0.35);
    }

    const elevShade = THREE.MathUtils.clamp((y - avgTrackY) * 0.0032, -0.05, 0.09) + (macroPatch - 0.5) * 0.05;
    if (elevShade !== 0) tmpCol.offsetHSL(0, 0, elevShade);

    // Steep slopes blend cleanly to cliff rock / red sandstone strata (keep grassy hills lush green)
    const rockMask = isDesert ? smoothstep(0.88, 0.66, ny) : smoothstep(0.79, 0.56, ny);
    tmpCol.lerp(colRock, rockMask);

    if (isDesert) {
      const band = Math.sin(y * 0.72 + macroPatch * 2.2) * 0.5 + 0.5;
      tmpCol.lerp(colDesertStrata, rockMask * band * 0.62);
      if (y > 18 && ny > 0.84) {
        tmpCol.lerp(colDesertCap, smoothstep(18, 38, y) * 0.45);
      }
    }

    if (trackDef.hasHarborWater && y < 0.35) {
      const sandMask = smoothstep(0.35, -1.6, y);
      tmpCol.lerp(colSand, sandMask * 0.92);
    }

    if (townMask[i] > 0.01) {
      tmpCol.lerp(colTownSlate, townMask[i] * 0.92);
    }

    tmpCol.lerp(colShoulder, roadProximity[i] * 0.36);

    colors[i * 3 + 0] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const texPrefix = isDesert ? 'sand' : isMountain ? 'rock' : 'grass';
  const terrainDiff = assetManager?.getTexture(`${texPrefix}-diff`);
  const terrainNor = assetManager?.getTexture(`${texPrefix}-nor`);
  const cliffRockDiff = assetManager?.getTexture('rock-diff');

  const cloudUniforms = {
    uCloudTime: { value: 0 },
    uRockMap: { value: cliffRockDiff || terrainDiff || null },
    uHasRockMap: { value: cliffRockDiff ? 1.0 : 0.0 }
  };

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: isDesert ? 0xf5dfcb : 0xedf6e4,
    map: terrainDiff || null,
    normalMap: terrainNor || null,
    normalScale: new THREE.Vector2(isDesert ? 0.24 : 0.18, isDesert ? 0.24 : 0.18),
    roughness: isDesert ? 0.93 : 0.95,
    metalness: 0.0,
    envMapIntensity: 0.12
  });

  // Single-draw-call multi-scale UV anti-tiling + tri-planar cliff rock blend + drifting sunlit cloud dapple
  // UNITY: Rebuild in URP Shader Graph (World-Space UV Triplanar + Dual-Scale Detail + Cloud Shadow Multiply; see UNITY_PORTING_GUIDE.md).
  if (terrainDiff) {
    mat.customProgramCacheKey = () => `horizon_terrain_v3_${texPrefix}_${cliffRockDiff ? 1 : 0}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCloudTime = cloudUniforms.uCloudTime;
      shader.uniforms.uRockMap = cloudUniforms.uRockMap;
      shader.uniforms.uHasRockMap = cloudUniforms.uHasRockMap;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vTerrainWorldPos;
          varying vec3 vTerrainObjNormal;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vTerrainObjNormal = normalize(objectNormal);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uCloudTime;
          uniform sampler2D uRockMap;
          uniform float uHasRockMap;
          varying vec3 vTerrainWorldPos;
          varying vec3 vTerrainObjNormal;`
        )
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
            // Dual-scale rotated anti-tiling sample eliminates checkerboard repetition on hills & plains
            vec2 uvPrimary = vMapUv;
            mat2 rotMat = mat2(0.7986, -0.6018, 0.6018, 0.7986);
            vec2 uvMacro = rotMat * (vMapUv * 0.27) + vec2(0.37, 0.71);
            vec4 texA = texture2D(map, uvPrimary);
            vec4 texB = texture2D(map, uvMacro);
            float macroMix = smoothstep(-0.35, 0.45, sin(vTerrainWorldPos.x * 0.031) * cos(vTerrainWorldPos.z * 0.029));
            vec4 sampledDiffuseColor = mix(texA, texB, 0.38 + macroMix * 0.24);

            // World-space tri-planar cliff rock blend on steep canyon & hillside slopes (zero vertical UV stretch)
            if (uHasRockMap > 0.5) {
              float slopeSteep = smoothstep(0.86, 0.58, abs(vTerrainObjNormal.y));
              if (slopeSteep > 0.01) {
                vec3 triW = abs(vTerrainObjNormal);
                triW = pow(triW, vec3(4.0));
                triW /= max(0.001, triW.x + triW.y + triW.z);
                vec4 rX = texture2D(uRockMap, vTerrainWorldPos.zy * 0.075);
                vec4 rY = texture2D(uRockMap, vTerrainWorldPos.xz * 0.075);
                vec4 rZ = texture2D(uRockMap, vTerrainWorldPos.xy * 0.075);
                vec4 rockCol = rX * triW.x + rY * triW.y + rZ * triW.z;
                sampledDiffuseColor = mix(sampledDiffuseColor, rockCol, slopeSteep * 0.82);
              }
            }

            // Subtle drifting summer cloud shadows across the landscape
            vec2 cUv = vTerrainWorldPos.xz * 0.0038 + vec2(uCloudTime * 0.014, uCloudTime * 0.009);
            float cWave = sin(cUv.x * 2.1 + sin(cUv.y * 1.7)) * cos(cUv.y * 2.3 - sin(cUv.x * 1.5));
            float cloudShadow = mix(1.0, 0.87, smoothstep(0.22, 0.76, cWave));
            sampledDiffuseColor.rgb *= cloudShadow;

            diffuseColor *= sampledDiffuseColor;
          #endif`
        );
    };
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'CarvedTerrainMesh';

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

  function update(dt) {
    cloudUniforms.uCloudTime.value += dt;
  }

  return {
    mesh,
    getHeightAt,
    update,
    bounds: { minX, maxX, minZ, maxZ }
  };
}
