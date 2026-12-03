import * as THREE from 'three';
import { createSeededRng, resolveSeedOverride } from '../core/SeededRng.js';

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

let _cachedSoftDotTex = null;
function getSoftDotTexture() {
  if (_cachedSoftDotTex) return _cachedSoftDotTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedSoftDotTex = tex;
  return tex;
}

let _cachedSkidTex = null;
function getSkidTexture() {
  if (_cachedSkidTex) return _cachedSkidTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  // Feathered dual-grooved tire tread mark across X so skid ribbons blend naturally into asphalt
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0.0, 'rgba(10, 14, 20, 0.0)');
  g.addColorStop(0.18, 'rgba(10, 14, 20, 0.78)');
  g.addColorStop(0.42, 'rgba(10, 14, 20, 0.92)');
  g.addColorStop(0.50, 'rgba(10, 14, 20, 0.65)');
  g.addColorStop(0.58, 'rgba(10, 14, 20, 0.92)');
  g.addColorStop(0.82, 'rgba(10, 14, 20, 0.78)');
  g.addColorStop(1.0, 'rgba(10, 14, 20, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedSkidTex = tex;
  return tex;
}

let _cachedSoftSmokeTex = null;
function getSoftSmokeTexture() {
  if (_cachedSoftSmokeTex) return _cachedSoftSmokeTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  // Multi-lobe feathered cloud puff with smooth alpha falloff to zero at edges
  const lobes = [
    { x: 64, y: 64, r: 54, a: 0.54 },
    { x: 44, y: 56, r: 36, a: 0.34 },
    { x: 84, y: 60, r: 36, a: 0.34 },
    { x: 62, y: 44, r: 34, a: 0.30 },
    { x: 66, y: 80, r: 34, a: 0.28 }
  ];
  for (const l of lobes) {
    const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r);
    g.addColorStop(0.0, `rgba(255,255,255,${l.a})`);
    g.addColorStop(0.45, `rgba(255,255,255,${(l.a * 0.48).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedSoftSmokeTex = tex;
  return tex;
}

/**
 * 100% Pooled, Zero-Allocation Next-Gen VFX System:
 * - Biome-tinted billowing tire smoke & canyon dust puffs with smooth age-based opacity & alpha falloff
 * - Collision & barrier-scrape sparks + Nitro plasma exhaust embers
 * - High-speed / Slipstream rear wingtip aero vapor streaks
 * - Expanding Nitro / Perfect-Launch sonic shockwave ring
 * - Podium finish celebration confetti burst
 * - Camera-wrapped 3D ambient biome air motes (sunlit pollen / desert dust / coastal mist — 1 draw call)
 * - Asphalt drift skid marks (pooled ring-buffer quads)
 */
export function createVfxManager({ scene, assetManager }) {
  const rng = createSeededRng(resolveSeedOverride(0x3a91c5));
  const vfxGroup = new THREE.Group();
  vfxGroup.name = 'VfxPoolGroup';
  scene.add(vfxGroup);

  // 1. TIRE SMOKE & DUST POOL (soft feathered multi-lobe puff + per-instance age alpha)
  const SMOKE_MAX = 112;
  const smokeTex = getSoftSmokeTexture() || assetManager?.getTexture('sprite-smoke') || null;
  const smokeGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const smokeAlphaArr = new Float32Array(SMOKE_MAX);
  const smokeAlphaAttr = new THREE.InstancedBufferAttribute(smokeAlphaArr, 1);
  smokeAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  smokeGeo.setAttribute('aSmokeAlpha', smokeAlphaAttr);

  const smokeMat = new THREE.MeshBasicMaterial({
    map: smokeTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    alphaTest: 0.01,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  // UNITY: Rebuild in URP VFX Graph / ParticleSystem (Color-over-Lifetime alpha fade on SmokePool; see UNITY_PORTING_GUIDE.md).
  smokeMat.customProgramCacheKey = () => 'horizon_soft_smoke_v1';
  smokeMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aSmokeAlpha;
        varying float vSmokeAlpha;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSmokeAlpha = aSmokeAlpha;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vSmokeAlpha;`
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        gl_FragColor.a *= vSmokeAlpha;`
      );
  };
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_MAX);
  smokeInst.frustumCulled = false;
  vfxGroup.add(smokeInst);

  const smokePool = Array.from({ length: SMOKE_MAX }, () => ({
    alive: false,
    age: 0,
    life: 0.6,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 0.5,
    baseHex: 0xe2e8f0
  }));
  let smokeCursor = 0;

  // 2. COLLISION, NITRO SPARKS, AERO VAPOR & CONFETTI POOL
  const SPARK_MAX = 168;
  const sparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.44);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_MAX);
  sparkInst.frustumCulled = false;
  vfxGroup.add(sparkInst);

  const sparkPool = Array.from({ length: SPARK_MAX }, () => ({
    alive: false,
    age: 0,
    life: 0.35,
    gravity: 18.0,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    sx: 1,
    sz: 1
  }));
  let sparkCursor = 0;

  // 3. SKID MARK RING BUFFER (Continuous Feathered Tire-Tread Segments)
  const SKID_MAX = 640;
  const skidGeo = new THREE.PlaneGeometry(0.36, 1.0);
  skidGeo.rotateX(-Math.PI * 0.5);
  const skidMat = new THREE.MeshBasicMaterial({
    map: getSkidTexture() || null,
    color: 0x0b0e14,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, SKID_MAX);
  skidInst.frustumCulled = false;
  vfxGroup.add(skidInst);
  let skidCursor = 0;
  const prevTirePositions = new WeakMap();

  // 4. NITRO / LAUNCH SONIC SHOCKWAVE RING (1 pooled mesh)
  const shockGeo = new THREE.RingGeometry(0.55, 0.88, 28);
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const shockMesh = new THREE.Mesh(shockGeo, shockMat);
  shockMesh.visible = false;
  vfxGroup.add(shockMesh);
  let shockAge = 99;
  const shockLife = 0.32;

  // 5. CAMERA-WRAPPED AMBIENT BIOME AIR MOTES (1 GPU Points draw call, zero CPU per-particle updates)
  const MOTE_COUNT = 120;
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePositions[i * 3 + 0] = (rng() - 0.5) * 44;
    motePositions[i * 3 + 1] = rng() * 14;
    motePositions[i * 3 + 2] = (rng() - 0.5) * 44;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteUniforms = {
    uMoteTime: { value: 0 },
    uCamCenter: { value: new THREE.Vector3() }
  };
  const moteTex = getSoftDotTexture();
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff3d1,
    map: moteTex || null,
    size: 0.13,
    transparent: true,
    opacity: 0.30,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  // UNITY: Rebuild in URP VFX Graph / ParticleSystem (Camera-wrapped World-Space Box + Soft Distance Fade; see UNITY_PORTING_GUIDE.md).
  moteMat.customProgramCacheKey = () => 'horizon_air_motes_v3';
  moteMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMoteTime = moteUniforms.uMoteTime;
    shader.uniforms.uCamCenter = moteUniforms.uCamCenter;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMoteTime;
        uniform vec3 uCamCenter;
        varying float vMoteCamFade;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 rel = transformed;
        rel.x += sin(uMoteTime * 0.7 + transformed.y * 1.3) * 1.8 + uMoteTime * 0.9;
        rel.y += sin(uMoteTime * 1.1 + transformed.x * 0.5) * 0.6;
        rel.z += cos(uMoteTime * 0.6 + transformed.x * 0.9) * 1.8;
        vec3 boxSpan = vec3(44.0, 14.0, 44.0);
        vec3 wrapped = mod(rel - uCamCenter + boxSpan * 0.5, boxSpan) - boxSpan * 0.5;
        transformed = uCamCenter + wrapped;
        transformed.y = max(uCamCenter.y - 1.4, transformed.y);`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vMoteCamFade = smoothstep(4.2, 10.0, length(mvPosition.xyz));`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vMoteCamFade;`
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        gl_FragColor.a *= vMoteCamFade;`
      );
  };
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  motePoints.visible = false;
  vfxGroup.add(motePoints);

  // Initialize hidden transforms & default instance colors
  _dummy.position.set(0, -500, 0);
  _dummy.scale.set(0, 0, 0);
  _dummy.updateMatrix();
  _col.setHex(0xe2e8f0);
  for (let i = 0; i < SMOKE_MAX; i++) {
    smokeInst.setMatrixAt(i, _dummy.matrix);
    smokeInst.setColorAt(i, _col);
    smokeAlphaArr[i] = 0;
  }
  smokeAlphaAttr.needsUpdate = true;
  _col.setHex(0xffb703);
  for (let i = 0; i < SPARK_MAX; i++) {
    sparkInst.setMatrixAt(i, _dummy.matrix);
    sparkInst.setColorAt(i, _col);
  }
  for (let i = 0; i < SKID_MAX; i++) skidInst.setMatrixAt(i, _dummy.matrix);
  smokeInst.instanceMatrix.needsUpdate = true;
  if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
  sparkInst.instanceMatrix.needsUpdate = true;
  if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
  skidInst.instanceMatrix.needsUpdate = true;

  function spawnSmoke(x, y, z, vx = 0, vz = 0, colorHex = 0xe2e8f0) {
    const idx = smokeCursor;
    const p = smokePool[idx];
    smokeCursor = (smokeCursor + 1) % SMOKE_MAX;
    p.alive = true;
    p.age = 0;
    p.life = 0.52 + rng() * 0.34;
    p.x = x + (rng() - 0.5) * 0.35;
    p.y = y + 0.2;
    p.z = z + (rng() - 0.5) * 0.35;
    p.vx = vx * 0.14 + (rng() - 0.5) * 1.1;
    p.vy = 0.85 + rng() * 0.75;
    p.vz = vz * 0.14 + (rng() - 0.5) * 1.1;
    p.scale = 0.52 + rng() * 0.28;
    p.baseHex = colorHex;
    smokeAlphaArr[idx] = 0.85;
    smokeAlphaAttr.needsUpdate = true;
    _col.setHex(colorHex);
    smokeInst.setColorAt(idx, _col);
    if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
  }

  function spawnSparks(x, y, z, intensity = 0.8, colorHex = 0xffb703) {
    const count = Math.max(6, Math.round(8 + intensity * 14));
    _col.setHex(colorHex);
    for (let k = 0; k < count; k++) {
      const idx = sparkCursor;
      const p = sparkPool[idx];
      sparkCursor = (sparkCursor + 1) % SPARK_MAX;
      p.alive = true;
      p.age = 0;
      p.life = 0.22 + rng() * 0.25;
      p.gravity = 18.0;
      p.x = x;
      p.y = y;
      p.z = z;
      const ang = rng() * Math.PI * 2;
      const spd = 4 + rng() * (9 + intensity * 8);
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.5 + rng() * 5.5;
      p.vz = Math.sin(ang) * spd;
      p.sx = 1.0;
      p.sz = 1.0;
      sparkInst.setColorAt(idx, _col);
    }
    if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
  }

  function spawnCelebrationBurst(x, y, z) {
    const confettiPalette = [0xfacc15, 0xff5a1f, 0x00e5ff, 0x4ade80, 0xf43f5e, 0xffffff];
    for (let k = 0; k < 36; k++) {
      const idx = sparkCursor;
      const p = sparkPool[idx];
      sparkCursor = (sparkCursor + 1) % SPARK_MAX;
      p.alive = true;
      p.age = 0;
      p.life = 0.95 + rng() * 0.55;
      p.gravity = 7.5;
      p.x = x + (rng() - 0.5) * 6.0;
      p.y = y + 3.2 + rng() * 2.5;
      p.z = z + (rng() - 0.5) * 6.0;
      const ang = rng() * Math.PI * 2;
      const spd = 2.5 + rng() * 6.5;
      p.vx = Math.cos(ang) * spd;
      p.vy = 4.5 + rng() * 5.5;
      p.vz = Math.sin(ang) * spd;
      p.sx = 2.1;
      p.sz = 0.45;
      _col.setHex(confettiPalette[k % confettiPalette.length]);
      sparkInst.setColorAt(idx, _col);
    }
    if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
  }

  function spawnShockwave(x, y, z, yawRad) {
    shockAge = 0;
    shockMesh.visible = true;
    shockMesh.position.set(x, y + 0.52, z);
    shockMesh.rotation.set(0, yawRad, 0);
    shockMesh.scale.setScalar(0.5);
    shockMat.opacity = 0.78;
  }

  function spawnNitroEmber(x, y, z, backX, backZ) {
    const idx = sparkCursor;
    const p = sparkPool[idx];
    sparkCursor = (sparkCursor + 1) % SPARK_MAX;
    p.alive = true;
    p.age = 0;
    p.life = 0.11 + rng() * 0.07;
    p.gravity = 1.2;
    p.x = x + (rng() - 0.5) * 0.24;
    p.y = y + 0.34 + (rng() - 0.5) * 0.10;
    p.z = z + (rng() - 0.5) * 0.24;
    p.vx = backX * (7 + rng() * 5) + (rng() - 0.5) * 1.4;
    p.vy = 0.3 + rng() * 0.8;
    p.vz = backZ * (7 + rng() * 5) + (rng() - 0.5) * 1.4;
    p.sx = 0.70;
    p.sz = 0.30;
    _col.setHex(rng() > 0.35 ? 0x00e5ff : 0x38bdf8);
    sparkInst.setColorAt(idx, _col);
    if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
  }

  function spawnDriftTierSpark(x, y, z, backX, backZ, tier) {
    const idx = sparkCursor;
    const p = sparkPool[idx];
    sparkCursor = (sparkCursor + 1) % SPARK_MAX;
    p.alive = true;
    p.age = 0;
    p.life = 0.22 + rng() * 0.10;
    p.gravity = 5.8;
    const sideX = -backZ;
    const sideZ = backX;
    const spread = (rng() - 0.5) * 6.5;
    const backSpeed = 6.5 + rng() * 5.5;
    p.x = x + sideX * ((rng() - 0.5) * 0.6);
    p.y = y + 0.22;
    p.z = z + sideZ * ((rng() - 0.5) * 0.6);
    p.vx = backX * backSpeed + sideX * spread;
    p.vy = 1.5 + rng() * 2.2;
    p.vz = backZ * backSpeed + sideZ * spread;
    p.sx = 1.35;
    p.sz = 0.95;
    _col.setHex(tier >= 2 ? 0x00e5ff : 0xfacc15);
    sparkInst.setColorAt(idx, _col);
    if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
  }

  function spawnAeroStreak(x, y, z, vx, vz, isBoosting) {
    const idx = sparkCursor;
    const p = sparkPool[idx];
    sparkCursor = (sparkCursor + 1) % SPARK_MAX;
    p.alive = true;
    p.age = 0;
    p.life = 0.11;
    p.gravity = 0.0;
    p.x = x;
    p.y = y;
    p.z = z;
    // Carry 86% of vehicle velocity so wingtip vapor trails smoothly with the car instead of hanging in front of camera
    p.vx = vx * 0.86;
    p.vy = 0.12;
    p.vz = vz * 0.86;
    p.sx = 0.28;
    p.sz = 0.85;
    _col.setHex(isBoosting ? 0x38bdf8 : 0xcbd5e1);
    sparkInst.setColorAt(idx, _col);
    if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
  }

  function spawnSkidPair(controller, carPos, yawRad, pitchRad, rollRad) {
    const sinY = Math.sin(yawRad);
    const cosY = Math.cos(yawRad);
    const rightX = cosY;
    const rightZ = -sinY;
    const backX = sinY * 1.35;
    const backZ = cosY * 1.35;

    const lx = carPos.x + backX - rightX * 0.72;
    const ly = carPos.y + 0.045;
    const lz = carPos.z + backZ - rightZ * 0.72;
    const rx = carPos.x + backX + rightX * 0.72;
    const ry = carPos.y + 0.045;
    const rz = carPos.z + backZ + rightZ * 0.72;

    let prev = prevTirePositions.get(controller);
    if (!prev) {
      prev = { lx, ly, lz, rx, ry, rz, active: true };
      prevTirePositions.set(controller, prev);
      return;
    }

    const placeRibbon = (x0, y0, z0, x1, y1, z1) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dy, dz);
      if (segLen < 0.15 || segLen > 6.5) return;
      const segYaw = Math.atan2(-dx, -dz);
      _dummy.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      _dummy.rotation.set(pitchRad, segYaw, rollRad, 'YXZ');
      _dummy.scale.set(1, 1, segLen + 0.14);
      _dummy.updateMatrix();
      skidInst.setMatrixAt(skidCursor, _dummy.matrix);
      skidCursor = (skidCursor + 1) % SKID_MAX;
    };

    if (prev.active) {
      placeRibbon(prev.lx, prev.ly, prev.lz, lx, ly, lz);
      placeRibbon(prev.rx, prev.ry, prev.rz, rx, ry, rz);
      skidInst.instanceMatrix.needsUpdate = true;
    }

    prev.lx = lx;
    prev.ly = ly;
    prev.lz = lz;
    prev.rx = rx;
    prev.ry = ry;
    prev.rz = rz;
    prev.active = true;
  }

  const emitTimers = new WeakMap();
  const prevBoostState = new WeakMap();

  function emitForVehicle(controller, dt) {
    const st = controller.state;
    const pos = controller.carWrapper.carPhysicsRoot.position;
    const sinY = Math.sin(st.headingYawRad);
    const cosY = Math.cos(st.headingYawRad);
    const backX = sinY * 1.48;
    const backZ = cosY * 1.48;

    const wasBoosting = Boolean(prevBoostState.get(controller));
    if (
      ((st.isBoosting && !wasBoosting) || st.justTriggeredDriftPop >= 2) &&
      controller.isPlayerVehicle !== false
    ) {
      spawnShockwave(pos.x + backX * 1.25, pos.y, pos.z + backZ * 1.25, st.headingYawRad);
    }
    prevBoostState.set(controller, Boolean(st.isBoosting));

    const wantDriftSmoke = st.isDrifting || (st.brakeLightIntensity > 0.5 && st.speedMps > 24);
    const wantCurbDust = st.isOnCurb && st.speedMps > 20;
    const wantOffRoadDust = st.isOffRoad && st.speedMps > 12;
    const wantAeroVapor = (st.isDrafting || st.isBoosting || st.slingshotTimer > 0) && controller.isPlayerVehicle !== false;

    if (!wantDriftSmoke) {
      const prev = prevTirePositions.get(controller);
      if (prev) prev.active = false;
    }

    if (!wantDriftSmoke && !wantCurbDust && !wantOffRoadDust && !st.isBoosting && !wantAeroVapor) return;

    const accum = (emitTimers.get(controller) || 0) + dt;
    if (accum < 0.034) {
      emitTimers.set(controller, accum);
      return;
    }
    emitTimers.set(controller, 0);

    if (st.isBoosting) {
      spawnNitroEmber(pos.x + backX * 1.35, pos.y, pos.z + backZ * 1.35, sinY, cosY);
    }

    if (wantAeroVapor && st.speedMps > 32) {
      for (const side of [-0.76, 0.76]) {
        spawnAeroStreak(
          pos.x + backX * 1.18 + cosY * side,
          pos.y + 0.92,
          pos.z + backZ * 1.18 - sinY * side,
          st.velocityX,
          st.velocityZ,
          st.isBoosting
        );
      }
    }

    if (wantDriftSmoke || wantCurbDust || wantOffRoadDust) {
      const smokeHex =
        st.zone === 'desert'
          ? wantOffRoadDust ? 0xd47c4e : 0xe5b98e
          : wantOffRoadDust
            ? 0xa4966e
            : wantCurbDust && !wantDriftSmoke
              ? 0xd6ccb8
              : 0xf1f5f9;
      spawnSmoke(pos.x + backX - cosY * 0.72, pos.y, pos.z + backZ + sinY * 0.72, st.velocityX, st.velocityZ, smokeHex);
      spawnSmoke(pos.x + backX + cosY * 0.72, pos.y, pos.z + backZ - sinY * 0.72, st.velocityX, st.velocityZ, smokeHex);
      if (wantDriftSmoke) {
        spawnSkidPair(controller, pos, st.headingYawRad, st.roadPitchRad, st.roadRollRad);
        if (st.isDrifting && st.driftChargeTier >= 1 && controller.isPlayerVehicle !== false) {
          spawnDriftTierSpark(pos.x + backX - cosY * 0.72, pos.y, pos.z + backZ + sinY * 0.72, sinY, cosY, st.driftChargeTier);
          spawnDriftTierSpark(pos.x + backX + cosY * 0.72, pos.y, pos.z + backZ - sinY * 0.72, sinY, cosY, st.driftChargeTier);
        }
      }
    }
  }

  function update(dt, camera, activeZone = null) {
    moteUniforms.uMoteTime.value += dt;
    if (camera && activeZone) {
      motePoints.visible = true;
      moteUniforms.uCamCenter.value.copy(camera.position);
      if (activeZone === 'desert') {
        moteMat.color.setHex(0xffcba0);
        moteMat.opacity = 0.36;
      } else if (activeZone === 'town') {
        moteMat.color.setHex(0xe0f2fe);
        moteMat.opacity = 0.26;
      } else {
        moteMat.color.setHex(0xfff7d6);
        moteMat.opacity = 0.30;
      }
    } else {
      motePoints.visible = false;
    }

    if (shockAge < shockLife) {
      shockAge += dt;
      if (shockAge >= shockLife) {
        shockMesh.visible = false;
      } else {
        const u = shockAge / shockLife;
        shockMesh.scale.setScalar(0.55 + u * 2.8);
        shockMat.opacity = (1 - u) * (1 - u) * 0.75;
      }
    }

    let smokeDirty = false;
    for (let i = 0; i < SMOKE_MAX; i++) {
      const p = smokePool[i];
      if (!p.alive) continue;
      smokeDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        smokeAlphaArr[i] = 0;
        _dummy.position.set(0, -500, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        smokeInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - Math.min(0.9, dt * 1.8);
      p.vz *= 1 - Math.min(0.9, dt * 1.8);
      const t = p.age / p.life;
      const fadeIn = Math.min(1.0, t / 0.12);
      const fadeOut = Math.pow(1.0 - t, 1.35);
      smokeAlphaArr[i] = fadeIn * fadeOut;
      const sc = p.scale * (0.62 + t * 1.32);
      _dummy.position.set(p.x, p.y, p.z);
      if (camera) _dummy.quaternion.copy(camera.quaternion);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      smokeInst.setMatrixAt(i, _dummy.matrix);
    }
    if (smokeDirty) {
      smokeInst.instanceMatrix.needsUpdate = true;
      smokeAlphaAttr.needsUpdate = true;
    }

    let sparkDirty = false;
    for (let i = 0; i < SPARK_MAX; i++) {
      const p = sparkPool[i];
      if (!p.alive) continue;
      sparkDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        _dummy.position.set(0, -500, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        sparkInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = 1 - p.age / p.life;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      _dummy.scale.set(t * p.sx, t * p.sx, (0.55 + t * 1.15) * p.sz);
      _dummy.updateMatrix();
      sparkInst.setMatrixAt(i, _dummy.matrix);
    }
    if (sparkDirty) sparkInst.instanceMatrix.needsUpdate = true;
  }

  function clearAll() {
    shockAge = 99;
    shockMesh.visible = false;
    motePoints.visible = false;
    _dummy.position.set(0, -500, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < SMOKE_MAX; i++) {
      smokePool[i].alive = false;
      smokeAlphaArr[i] = 0;
      smokeInst.setMatrixAt(i, _dummy.matrix);
    }
    smokeAlphaAttr.needsUpdate = true;
    for (let i = 0; i < SPARK_MAX; i++) {
      sparkPool[i].alive = false;
      sparkInst.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < SKID_MAX; i++) {
      skidInst.setMatrixAt(i, _dummy.matrix);
    }
    smokeInst.instanceMatrix.needsUpdate = true;
    sparkInst.instanceMatrix.needsUpdate = true;
    skidInst.instanceMatrix.needsUpdate = true;
  }

  function refreshAssets() {
    if (!smokeMat.map) {
      smokeMat.map = getSoftSmokeTexture() || assetManager?.getTexture('sprite-smoke') || null;
      smokeMat.needsUpdate = true;
    }
  }

  return {
    refreshAssets,
    spawnSmoke,
    spawnSparks,
    spawnShockwave,
    spawnDriftTierSpark,
    spawnCelebrationBurst,
    emitForVehicle,
    update,
    clearAll
  };
}
