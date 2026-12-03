import * as THREE from 'three';

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

function hash2(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function noise2(x, z) {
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

function ridgedFbm(x, z) {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < 4; i++) {
    const n = 1.0 - Math.abs(noise2(x * freq, z * freq) * 2.0 - 1.0);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.48;
    freq *= 2.15;
  }
  return sum / norm;
}

/**
 *Builds a sculpted teardrop Hot-Air Balloon envelope geometry with 8 vertical gore stripes
 * baked into vertex colors so 7 balloons render in ONE single InstancedMesh draw call
 */
function createBalloonEnvelopeGeometry() {
  const lathePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55, 0.15),
    new THREE.Vector2(1.45, 1.35),
    new THREE.Vector2(2.65, 3.30),
    new THREE.Vector2(3.35, 5.45),
    new THREE.Vector2(3.42, 7.25),
    new THREE.Vector2(2.85, 8.85),
    new THREE.Vector2(1.65, 9.85),
    new THREE.Vector2(0.0, 10.20)
  ];
  const segs = 20;
  const geo = new THREE.LatheGeometry(lathePts, segs);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x) + Math.PI;
    const stripe = Math.floor((ang / (Math.PI * 2)) * 10) % 2 === 0;
    const equatorBand = y > 5.0 && y < 6.4;

    if (equatorBand) {
      colors[i * 3 + 0] = 0.98;
      colors[i * 3 + 1] = 0.96;
      colors[i * 3 + 2] = 0.92;
    } else if (stripe) {
      colors[i * 3 + 0] = 1.0;
      colors[i * 3 + 1] = 1.0;
      colors[i * 3 + 2] = 1.0;
    } else {
      // Secondary dark navy/cream contrast stripe multiplied by per-instance balloon color
      colors[i * 3 + 0] = 0.24;
      colors[i * 3 + 1] = 0.28;
      colors[i * 3 + 2] = 0.38;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function createBirdWingGeometry() {
  // V-wing soaring bird silhouette (wingspan 2.1m)
  const positions = new Float32Array([
    0.0, 0.0, -0.35,   -1.05, 0.18, 0.22,   0.0, 0.02, 0.28,
    0.0, 0.0, -0.35,    0.0, 0.02, 0.28,    1.05, 0.18, 0.22
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Layered 3D PBR Horizon Backdrop & Living Skyscape:
 * - Aspect-fitted elliptical valley skirt + 2-tier 3D mountain massifs & desert mesas (ZERO terrain-to-backdrop gaps)
 * - Dual-wave animated Coastal Harbor Bay ocean shader (`water_nor.jpg`) with shallow turquoise shore gradient & surf foam
 * - Drifting 3D sky cumulus clouds (`cloud.glb`)
 * - 7 Striped Hot-Air Balloons gently bobbing & drifting across the horizon
 * - Soaring bird flocks banking in thermal circles over valley, harbor, and canyon landmarks
 */
export function buildHorizonBackdrop(sampledTrack, trackDef, assetManager) {
  const group = new THREE.Group();
  group.name = 'HorizonBackdropGroup';

  const cx = (sampledTrack.bounds.minX + sampledTrack.bounds.maxX) * 0.5;
  const cz = (sampledTrack.bounds.minZ + sampledTrack.bounds.maxZ) * 0.5;
  const margin = trackDef.terrainConfig?.marginMeters ?? 175;

  // Match actual X and Z terrain extents elliptically so oblong tracks (like Harbor Town Sprint) NEVER have side voids
  const halfTerrainX = (sampledTrack.bounds.maxX - sampledTrack.bounds.minX) * 0.5 + margin;
  const halfTerrainZ = (sampledTrack.bounds.maxZ - sampledTrack.bounds.minZ) * 0.5 + margin;
  const baseRx = Math.max(410, halfTerrainX);
  const baseRz = Math.max(410, halfTerrainZ);

  const isDesert = trackDef.theme === 'desert';
  const isTown = trackDef.theme === 'town';
  const avgTrackY = (sampledTrack.bounds.minY + sampledTrack.bounds.maxY) * 0.5;

  const cloneRepeat = (key, rx, ry) => {
    const src = assetManager?.getTexture(key);
    if (!src) return null;
    const t = src.clone();
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  };

  // 1. Extended Outer Horizon Valley Floor Apron (bridges smoothly from beneath CarvedTerrainMesh out to distant peaks)
  {
    const skirtSegU = 128;
    const skirtPos = [];
    const skirtUv = [];
    const skirtIdx = [];
    const rInX = baseRx - 55;
    const rInZ = baseRz - 55;
    const rOutX = baseRx + 1380;
    const rOutZ = baseRz + 1380;
    const skirtY = sampledTrack.bounds.minY - 7.5;

    for (let i = 0; i <= skirtSegU; i++) {
      const u = i / skirtSegU;
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ix = cx + ca * rInX;
      const iz = cz + sa * rInZ;
      const ox = cx + ca * rOutX;
      const oz = cz + sa * rOutZ;
      const seaDip = trackDef.hasHarborWater && ca > 0.08 ? -8.5 : 0.0;
      skirtPos.push(ix, skirtY + seaDip, iz, ox, skirtY - 6.0 + seaDip, oz);
      skirtUv.push(ix * 0.025, iz * 0.025, ox * 0.025, oz * 0.025);

      if (i < skirtSegU) {
        const b = i * 2;
        skirtIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
    skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUv, 2));
    skirtGeo.setIndex(skirtIdx);
    skirtGeo.computeVertexNormals();

    const skirtTexKey = isDesert ? 'sand-diff' : 'grass-diff';
    const skirtMat = new THREE.MeshStandardMaterial({
      color: isDesert ? 0xd99262 : isTown ? 0x678e54 : 0x6c9c4e,
      map: assetManager?.getTexture(skirtTexKey) || null,
      roughness: 0.95,
      metalness: 0.0,
      fog: true
    });
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.name = 'HorizonValleySkirt';
    group.add(skirtMesh);
  }

  const rockDiff = cloneRepeat('rock-diff', 42, 7);
  const rockNor = cloneRepeat('rock-nor', 42, 7);
  const rockRough = cloneRepeat('rock-rough', 42, 7);
  const hillGrassDiff = !isDesert ? cloneRepeat('grass-diff', 56, 10) : null;
  const hillGrassNor = !isDesert ? cloneRepeat('grass-nor', 56, 10) : null;

  /**
   * Builds a 9-row 3D elliptical radial heightfield massif ring with eroded ridges,
   * mid-slope spurs, biome PBR textures, and grounded natural colors.
   */
  function buildSculptedMassifRing({
    rxStart,
    rzStart,
    rxEnd,
    rzEnd,
    maxHeight,
    seedOffset,
    footHex,
    midHex,
    peakHex,
    strataHex,
    useGrassMap = false
  }) {
    const segU = 224;
    const segV = 8;
    const vCols = segU + 1;
    const vRows = segV + 1;
    const vertCount = vCols * vRows;

    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const colors = new Float32Array(vertCount * 3);
    const elevs = new Float32Array(vertCount);

    const baseY = sampledTrack.bounds.minY - 14;
    const footCol = new THREE.Color(footHex);
    const midCol = new THREE.Color(midHex);
    const peakCol = new THREE.Color(peakHex);
    const strCol = new THREE.Color(strataHex);
    const tmpCol = new THREE.Color();

    const profileWeights = [0.0, 0.18, 0.46, 0.78, 1.0, 0.84, 0.52, 0.22, 0.0];

    for (let rv = 0; rv < vRows; rv++) {
      const vFrac = rv / segV;
      const curRx = THREE.MathUtils.lerp(rxStart, rxEnd, vFrac);
      const curRz = THREE.MathUtils.lerp(rzStart, rzEnd, vFrac);
      const envW = profileWeights[rv];

      for (let cu = 0; cu < vCols; cu++) {
        const uFrac = cu / segU;
        const ang = uFrac * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);

        const nx = ca * (2.8 + vFrac * 1.4) + seedOffset;
        const nz = sa * (2.8 + vFrac * 1.4) - seedOffset * 0.7;
        const ridge = ridgedFbm(nx, nz);
        const detail = noise2(ca * 9.5 + vFrac * 5.0 + seedOffset, sa * 9.5 - vFrac * 5.0);

        const rJitter = (detail - 0.5) * 30 * Math.sin(vFrac * Math.PI);
        let h = (ridge * 0.82 + detail * 0.24) * maxHeight * envW;

        if (isDesert && h > 16) {
          const stepH = maxHeight * 0.28;
          const tier = Math.floor(h / stepH) * stepH;
          const rem = (h - tier) / stepH;
          const cliff = THREE.MathUtils.smoothstep(rem, 0.12, 0.45) * stepH;
          h = THREE.MathUtils.lerp(h, tier + cliff, 0.82);
          const capCeiling = maxHeight * 0.74;
          if (h > capCeiling) {
            h = capCeiling + (h - capCeiling) * 0.12;
          }
        }

        // Open eastern ocean horizon in Harbor Town so sea & sky meet cleanly
        if (trackDef.hasHarborWater && ca > 0.14) {
          const seaOpen = THREE.MathUtils.clamp((ca - 0.14) / 0.44, 0, 1);
          h *= THREE.MathUtils.lerp(1.0, 0.02, seaOpen);
        }
        // Keep a clean valley pass behind Harbor Town's Civic Hall finish vista (south-west corner)
        if (isTown && sa < -0.55 && ca < -0.25) {
          const civicPass = THREE.MathUtils.clamp((-sa - 0.55) / 0.35, 0, 1);
          h *= THREE.MathUtils.lerp(1.0, 0.22, civicPass);
        }

        const idx = rv * vCols + cu;
        const wy = baseY + h;
        elevs[idx] = h;
        positions[idx * 3 + 0] = cx + ca * (curRx + rJitter);
        positions[idx * 3 + 1] = wy;
        positions[idx * 3 + 2] = cz + sa * (curRz + rJitter);
        uvs[idx * 2 + 0] = uFrac;
        uvs[idx * 2 + 1] = vFrac;
      }
    }

    const indices = new Uint32Array(segU * segV * 6);
    let ptr = 0;
    for (let rv = 0; rv < segV; rv++) {
      for (let cu = 0; cu < segU; cu++) {
        const a = rv * vCols + cu;
        const b = a + 1;
        const d = (rv + 1) * vCols + cu;
        const e = d + 1;
        indices[ptr++] = a;
        indices[ptr++] = b;
        indices[ptr++] = d;
        indices[ptr++] = b;
        indices[ptr++] = e;
        indices[ptr++] = d;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeVertexNormals();

    const normAttr = geo.getAttribute('normal');
    for (let i = 0; i < vertCount; i++) {
      const h = elevs[i];
      const ny = Math.abs(normAttr.getY(i));
      const hNorm = THREE.MathUtils.clamp(h / Math.max(1, maxHeight * 0.78), 0, 1);

      if (hNorm < 0.45) {
        tmpCol.copy(footCol).lerp(midCol, hNorm / 0.45);
      } else {
        tmpCol.copy(midCol).lerp(peakCol, (hNorm - 0.45) / 0.55);
      }

      const cliffMask = THREE.MathUtils.smoothstep(useGrassMap ? 0.76 : 0.86, 0.42, ny);
      tmpCol.lerp(strCol, cliffMask * (useGrassMap ? 0.38 : 0.55));

      if (useGrassMap) {
        const px = positions[i * 3 + 0];
        const pz = positions[i * 3 + 2];
        const grove = noise2(px * 0.0085 + seedOffset, pz * 0.0085 - seedOffset);
        // Variegated sunlit pasture & deep pine-grove patches across the hillsides
        tmpCol.offsetHSL((grove - 0.5) * 0.04, (grove - 0.45) * 0.14, (grove - 0.5) * 0.09);
      } else if (isDesert) {
        const band = Math.sin(h * 0.28) * 0.5 + 0.5;
        tmpCol.lerp(strCol, band * 0.28);
      }

      colors[i * 3 + 0] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: isDesert ? 0xf0d2b6 : useGrassMap ? 0xeaf4e2 : 0xd9e3dc,
      map: useGrassMap && hillGrassDiff ? hillGrassDiff : rockDiff,
      normalMap: useGrassMap && hillGrassNor ? hillGrassNor : rockNor,
      normalScale: new THREE.Vector2(useGrassMap ? 0.22 : 0.26, useGrassMap ? 0.22 : 0.26),
      roughnessMap: useGrassMap ? null : rockRough,
      roughness: 0.94,
      metalness: 0.01,
      fog: true,
      side: THREE.DoubleSide
    });

    return new THREE.Mesh(geo, mat);
  }

  // Layer 1: Aspect-Fitted Sculpted Foothills / Inner Canyon Buttes (overlaps outer terrain edge cleanly)
  const foothillRing = buildSculptedMassifRing({
    rxStart: baseRx - 42,
    rzStart: baseRz - 42,
    rxEnd: baseRx + 215,
    rzEnd: baseRz + 215,
    maxHeight: isDesert ? 124 : 96,
    seedOffset: 3.7,
    footHex: isDesert ? 0xc2633c : isTown ? 0x5c8b48 : 0x5f9442,
    midHex: isDesert ? 0xde7d4e : isTown ? 0x507d4b : 0x4b7c3e,
    peakHex: isDesert ? 0xf2ac78 : isTown ? 0x6f9668 : 0x739c57,
    strataHex: isDesert ? 0x994225 : 0x66736c,
    useGrassMap: !isDesert
  });
  foothillRing.name = 'FoothillMountainRing';
  group.add(foothillRing);

  // Layer 2: Distant Towering Horizon Massifs / Monument Mesas
  const distantRing = buildSculptedMassifRing({
    rxStart: baseRx + 135,
    rzStart: baseRz + 135,
    rxEnd: baseRx + 540,
    rzEnd: baseRz + 540,
    maxHeight: isDesert ? 196 : 172,
    seedOffset: 11.4,
    footHex: isDesert ? 0xc46b46 : isTown ? 0x4f787d : 0x4d7956,
    midHex: isDesert ? 0xdf885d : isTown ? 0x618799 : 0x5e837a,
    peakHex: isDesert ? 0xf5bc8f : 0x8aa4b8,
    strataHex: isDesert ? 0xa34b2b : 0x566977,
    useGrassMap: false
  });
  distantRing.name = 'DistantMountainRing';
  group.add(distantRing);

  // =========================================================================
  // 2. COASTAL HARBOR BAY DUAL-WAVE ANIMATED OCEAN SHADER & SHORE SURF
  // =========================================================================
  let waterMesh = null;
  const waterUniforms = {
    uWaterTime: { value: 0 }
  };

  if (trackDef.hasHarborWater) {
    const srcWaterNor = assetManager?.getTexture('water-nor') || assetManager?.getTexture('rock-nor');
    let waterNormalMap = null;
    if (srcWaterNor) {
      waterNormalMap = srcWaterNor.clone();
      waterNormalMap.wrapS = THREE.RepeatWrapping;
      waterNormalMap.wrapT = THREE.RepeatWrapping;
      waterNormalMap.repeat.set(36, 54);
      waterNormalMap.needsUpdate = true;
    }

    const waterGeo = new THREE.PlaneGeometry(1420, 2040, 28, 40);
    waterGeo.rotateX(-Math.PI * 0.5);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0c668c,
      emissive: 0x05283d,
      emissiveIntensity: 0.24,
      normalMap: waterNormalMap,
      normalScale: new THREE.Vector2(0.58, 0.58),
      roughness: 0.09,
      metalness: 0.78
    });

    if (waterNormalMap) {
      waterMat.customProgramCacheKey = () => 'horizon_coastal_water_v2';
      waterMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWaterTime = waterUniforms.uWaterTime;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uWaterTime;
            varying vec3 vWaterWorldPos;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vec4 wPosTmp = modelMatrix * vec4(transformed, 1.0);
            float swell = sin(wPosTmp.x * 0.045 + uWaterTime * 1.55) * 0.08 + cos(wPosTmp.z * 0.038 - uWaterTime * 1.25) * 0.06;
            transformed.y += swell;`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
            vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uWaterTime;
            varying vec3 vWaterWorldPos;`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            // Shallow turquoise lagoon near seawall (x ~ 241) grading into deep Mediterranean cobalt offshore
            float shoreDist = clamp((vWaterWorldPos.x - 240.0) / 85.0, 0.0, 1.0);
            vec3 shallowTurquoise = vec3(0.08, 0.62, 0.70);
            vec3 deepCobalt = vec3(0.03, 0.27, 0.44);
            diffuseColor.rgb = mix(shallowTurquoise, deepCobalt, smoothstep(0.0, 1.0, shoreDist));

            // Animated dual-band breaking shoreline surf foam along the seawall & sandy cove
            if (vWaterWorldPos.x > 238.5 && vWaterWorldPos.x < 252.0 && vWaterWorldPos.z < -560.0) {
              float dShore = vWaterWorldPos.x - 240.2;
              float wave1 = sin(dShore * 1.65 - uWaterTime * 2.6 + sin(vWaterWorldPos.z * 0.09) * 1.5);
              float foam = smoothstep(0.55, 0.95, wave1) * (1.0 - smoothstep(1.5, 9.5, dShore));
              float edgeLip = 1.0 - smoothstep(0.0, 2.1, abs(dShore - 0.9));
              float foamAmt = clamp(foam * 0.65 + edgeLip * 0.55, 0.0, 0.88);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.0), foamAmt);
            }`
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#ifdef USE_NORMALMAP_TANGENTSPACE
              vec2 wUv1 = vNormalMapUv + vec2(uWaterTime * 0.022, uWaterTime * 0.016);
              vec2 wUv2 = vNormalMapUv * 1.43 - vec2(uWaterTime * 0.018, -uWaterTime * 0.024);
              vec3 mapN1 = texture2D(normalMap, wUv1).xyz * 2.0 - 1.0;
              vec3 mapN2 = texture2D(normalMap, wUv2).xyz * 2.0 - 1.0;
              vec3 mapN = normalize(vec3((mapN1.xy + mapN2.xy) * normalScale, mapN1.z));
              normal = normalize(tbn * mapN);
            #endif`
          );
      };
    }

    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    // Anchor west edge cleanly at x = 238.5 (tucked behind seawall) and north edge at z = -545 so ocean NEVER leaks beneath western highland hills
    waterMesh.position.set(948.5, -1.24, -1565);
    waterMesh.receiveShadow = true;
    waterMesh.name = 'HarborWaterPlane';
    group.add(waterMesh);
  }

  // Note: 2K Poly Haven Pure Sky HDRIs already provide photorealistic volumetric cumulus clouds;
  // omitting the blocky rectangular platformer cloud cubes prevents sky clutter & arch clipping
  const cloudInst = null;
  const cloudStates = [];

  // =========================================================================
  // 4. COUNTY FAIR HOT-AIR BALLOONS (Striped 3D Envelopes + Gondola Baskets)
  // =========================================================================
  // Only the countryside has the county fair, and a few balloons read as scenery rather than clutter.
  const balloonCount = isDesert || isTown ? 0 : 3;
  const envGeo = createBalloonEnvelopeGeometry();
  const envMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.04,
    emissive: 0x3b1806,
    emissiveIntensity: 0.14
  });
  const balloonEnvInst = new THREE.InstancedMesh(envGeo, envMat, balloonCount);
  balloonEnvInst.frustumCulled = false;
  balloonEnvInst.name = 'FairBalloonEnvelopes';

  const basketGeo = new THREE.BoxGeometry(1.35, 1.15, 1.35);
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88 });
  const balloonBasketInst = new THREE.InstancedMesh(basketGeo, basketMat, balloonCount);
  balloonBasketInst.frustumCulled = false;
  balloonBasketInst.name = 'FairBalloonBaskets';

  const balloonPalette = [0xff5a1f, 0x00b4d8, 0xf59e0b, 0xe11d48, 0x10b981, 0x8b5cf6, 0xf97316];
  const balloonStates = [];

  for (let i = 0; i < balloonCount; i++) {
    const ang = (i / balloonCount) * Math.PI * 2 + 0.85;
    const rScale = 0.55 + (i % 3) * 0.18;
    const st = {
      ang,
      rx: Math.max(340, baseRx * rScale),
      rz: Math.max(340, baseRz * rScale),
      baseY: avgTrackY + 82 + (i % 4) * 20,
      scale: 2.35 + (i % 3) * 0.45,
      phase: i * 1.37,
      driftSpeed: 0.008 + (i % 3) * 0.003
    };
    balloonStates.push(st);
    _col.setHex(balloonPalette[i % balloonPalette.length]);
    balloonEnvInst.setColorAt(i, _col);
  }
  if (balloonEnvInst.instanceColor) balloonEnvInst.instanceColor.needsUpdate = true;
  group.add(balloonEnvInst, balloonBasketInst);

  // =========================================================================
  // 5. SOARING BIRD FLOCKS (Seagulls on Coast / Hawks over Valley & Canyon)
  // =========================================================================
  const birdCount = 18;
  const birdGeo = createBirdWingGeometry();
  const birdMat = new THREE.MeshBasicMaterial({
    color: isTown ? 0xf1f5f9 : isDesert ? 0x3b2318 : 0x1e293b,
    side: THREE.DoubleSide
  });
  const birdInst = new THREE.InstancedMesh(birdGeo, birdMat, birdCount);
  birdInst.frustumCulled = false;
  birdInst.name = 'SoaringBirdFlock';

  const birdCenters = isTown
    ? [
        { x: 265, y: 34, z: -1185, r: 42 },
        { x: -160, y: 42, z: -1460, r: 36 },
        { x: -60, y: 54, z: -380, r: 46 }
      ]
    : [
        { x: cx + baseRx * 0.25, y: avgTrackY + 46, z: cz - baseRz * 0.22, r: 48 },
        { x: cx - baseRx * 0.28, y: avgTrackY + 52, z: cz + baseRz * 0.24, r: 52 },
        { x: cx, y: avgTrackY + 58, z: cz, r: 64 }
      ];

  const birdStates = [];
  for (let i = 0; i < birdCount; i++) {
    const flock = birdCenters[i % birdCenters.length];
    birdStates.push({
      cx: flock.x,
      cy: flock.y + (i % 5) * 3.2,
      cz: flock.z,
      radius: flock.r + (i % 4) * 8.5,
      ang: (i / birdCount) * Math.PI * 2,
      speed: 0.42 + (i % 4) * 0.08,
      phase: i * 0.9
    });
  }
  group.add(birdInst);

  let animTime = 0;

  function updateSkyObjects(dt) {
    animTime += dt;
    waterUniforms.uWaterTime.value = animTime;

    if (cloudInst) {
      for (let i = 0; i < cloudStates.length; i++) {
        const c = cloudStates[i];
        c.ang += c.angSpeed * dt;
        _dummy.position.set(cx + Math.cos(c.ang) * c.rx, c.y, cz + Math.sin(c.ang) * c.rz);
        _dummy.rotation.set(0, c.rotY + c.ang, 0);
        _dummy.scale.set(c.sx, c.sy, c.sz);
        _dummy.updateMatrix();
        cloudInst.setMatrixAt(i, _dummy.matrix);
      }
      cloudInst.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < balloonStates.length; i++) {
      const b = balloonStates[i];
      b.ang += b.driftSpeed * dt;
      const bx = cx + Math.cos(b.ang) * b.rx;
      const bz = cz + Math.sin(b.ang) * b.rz;
      const by = b.baseY + Math.sin(animTime * 0.85 + b.phase) * 2.6;
      const swayZ = Math.sin(animTime * 0.65 + b.phase) * 0.04;

      _dummy.position.set(bx, by, bz);
      _dummy.rotation.set(0, b.ang * 2.0, swayZ);
      _dummy.scale.setScalar(b.scale);
      _dummy.updateMatrix();
      balloonEnvInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(bx, by - 1.15 * b.scale, bz);
      _dummy.scale.setScalar(b.scale * 0.85);
      _dummy.updateMatrix();
      balloonBasketInst.setMatrixAt(i, _dummy.matrix);
    }
    balloonEnvInst.instanceMatrix.needsUpdate = true;
    balloonBasketInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < birdStates.length; i++) {
      const bd = birdStates[i];
      bd.ang += bd.speed * dt;
      const bx = bd.cx + Math.cos(bd.ang) * bd.radius;
      const bz = bd.cz + Math.sin(bd.ang) * bd.radius;
      const by = bd.cy + Math.sin(animTime * 1.8 + bd.phase) * 1.8;
      // Tangent heading along circle (-sin(ang), 0, cos(ang)) -> yaw
      const headingYaw = Math.atan2(Math.sin(bd.ang), -Math.cos(bd.ang));
      const flapRoll = 0.24 + Math.sin(animTime * 5.2 + bd.phase) * 0.14;
      _dummy.position.set(bx, by, bz);
      _dummy.rotation.set(0, headingYaw, flapRoll);
      _dummy.scale.setScalar(1.35);
      _dummy.updateMatrix();
      birdInst.setMatrixAt(i, _dummy.matrix);
    }
    birdInst.instanceMatrix.needsUpdate = true;
  }

  // Initialize first-frame transforms immediately so bounding spheres & initial frames are correct
  updateSkyObjects(0);

  return {
    group,
    update: updateSkyObjects
  };
}
