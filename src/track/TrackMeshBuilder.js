import * as THREE from 'three';
import { RACE_RULES_CONFIG } from '../config/GameConfig.js';

const _quat = new THREE.Quaternion();
const _upY = new THREE.Vector3(0, 1, 0);
const _dummy = new THREE.Object3D();
const _m4 = new THREE.Matrix4();

function mergeGroupByMaterial(container) {
  container.updateMatrixWorld(true);
  const invRoot = container.matrixWorld.clone().invert();
  const buckets = new Map();
  container.traverse((ch) => {
    if (!ch.isMesh || ch.isInstancedMesh || !ch.geometry || Array.isArray(ch.material)) return;
    let list = buckets.get(ch.material);
    if (!list) {
      list = [];
      buckets.set(ch.material, list);
    }
    _m4.multiplyMatrices(invRoot, ch.matrixWorld);
    list.push({ mesh: ch, mat: _m4.clone(), cast: ch.castShadow, recv: ch.receiveShadow });
  });
  const removedGeos = new Set();
  for (const [mat, items] of buckets.entries()) {
    if (items.length < 2) continue;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    let vOff = 0;
    let cast = false;
    let recv = false;
    for (const it of items) {
      cast = cast || it.cast;
      recv = recv || it.recv;
      const g = it.mesh.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(it.mat);
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      const u = g.getAttribute('uv');
      for (let i = 0; i < p.count; i++) {
        positions.push(p.getX(i), p.getY(i), p.getZ(i));
        if (n) normals.push(n.getX(i), n.getY(i), n.getZ(i));
        else normals.push(0, 1, 0);
        if (u) uvs.push(u.getX(i), u.getY(i));
        else uvs.push(0, 0);
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) indices.push(g.index.getX(i) + vOff);
      } else {
        for (let i = 0; i < p.count; i++) indices.push(vOff + i);
      }
      vOff += p.count;
      g.dispose();
      if (it.mesh.parent) {
        removedGeos.add(it.mesh.geometry);
        it.mesh.parent.remove(it.mesh);
      }
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mg.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    mg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    mg.setIndex(indices);
    const m = new THREE.Mesh(mg, mat);
    m.castShadow = cast;
    m.receiveShadow = recv;
    container.add(m);
  }
  if (removedGeos.size > 0) {
    const keptGeos = new Set();
    container.traverse((ch) => {
      if (ch.isMesh && ch.geometry) keptGeos.add(ch.geometry);
    });
    for (const geo of removedGeos) {
      if (!keptGeos.has(geo)) geo.dispose();
    }
  }
}

function setYawQuatFromTangent(quat, flatTangent) {
  const yaw = Math.atan2(-flatTangent.x, -flatTangent.z);
  return quat.setFromAxisAngle(_upY, yaw);
}

let cachedCurbTex = null;
let cachedChevronTex = null;
let cachedCheckerTex = null;
let cachedStartBannerTex = null;
let cachedFinishBannerTex = null;
let cachedSidePennantTex = null;
let cachedGridBoxTex = null;
let cachedTownGateTex = null;
let cachedCrosswalkTex = null;
const cachedBrakeBoardTex = new Map();
const cachedSectorBannerTex = new Map();

function getGridBoxTexture() {
  if (cachedGridBoxTex) return cachedGridBoxTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(14, 72);
  ctx.lineTo(14, 14);
  ctx.lineTo(114, 14);
  ctx.lineTo(114, 72);
  ctx.stroke();
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(42, 10, 44, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGridBoxTex = tex;
  return tex;
}

function getCrosswalkTexture() {
  if (cachedCrosswalkTex) return cachedCrosswalkTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  for (let x = 10; x < 246; x += 28) {
    ctx.fillRect(x, 6, 16, 52);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCrosswalkTex = tex;
  return tex;
}

function drawAspectLockedCentered(ctx, width, targetAspect, drawFn) {
  const height = ctx.canvas.height || 128;
  const canvasAspect = width / height;
  const scaleX = targetAspect > 0 ? canvasAspect / targetAspect : 1;
  ctx.save();
  ctx.translate(width * 0.5, 0);
  ctx.scale(scaleX, 1);
  drawFn(ctx);
  ctx.restore();
}

function getBrakeBoardTexture(label) {
  if (cachedBrakeBoardTex.has(label)) return cachedBrakeBoardTex.get(label);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(0, 0, 256, 54);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BRAKE', 128, 30);
  ctx.fillStyle = '#090d16';
  ctx.font = '900 88px "Russo One", sans-serif';
  ctx.fillText(`${label}m`, 128, 156);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBrakeBoardTex.set(label, tex);
  return tex;
}

function getTownGateTexture(targetAspect = 10.2) {
  if (cachedTownGateTex) return cachedTownGateTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1024, 0);
  g.addColorStop(0, '#090d16');
  g.addColorStop(0.5, '#173154');
  g.addColorStop(1, '#090d16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(0, 0, 1024, 10);
  ctx.fillRect(0, 118, 1024, 10);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(0, 14, 24, 100);
  ctx.fillRect(1000, 14, 24, 100);
  drawAspectLockedCentered(ctx, 1024, targetAspect, (c2) => {
    c2.fillStyle = '#f5b700';
    c2.font = '700 22px "Barlow Condensed", sans-serif';
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.fillText('OLD HARBOR & MARINA PROMENADE', 0, 34);
    c2.fillStyle = '#f8fafc';
    c2.font = '900 54px "Russo One", sans-serif';
    c2.fillText('HARBOR TOWN', 0, 82);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTownGateTex = tex;
  return tex;
}

function getSectorBannerTexture(sectorIndex, targetAspect = 17.5) {
  const key = `${sectorIndex}_${Math.round(targetAspect * 10)}`;
  if (cachedSectorBannerTex.has(key)) return cachedSectorBannerTex.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(0, 0, 1024, 10);
  ctx.fillRect(0, 118, 1024, 10);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(22, 22, 26, 84);
  ctx.fillRect(976, 22, 26, 84);
  drawAspectLockedCentered(ctx, 1024, targetAspect, (c2) => {
    c2.fillStyle = '#f8fafc';
    c2.font = '900 62px "Russo One", sans-serif';
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.fillText(`ROADFLARE  ·  SECTOR 0${sectorIndex}`, 0, 66);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSectorBannerTex.set(key, tex);
  return tex;
}

const GANTRY_THEME_PALETTES = Object.freeze({
  countryside: {
    bg: '#102218',
    accent: '#ff5a1f',
    kicker: '#86efac',
    kickerText: 'SUNLIT VALLEY CIRCUIT',
    pennantTop: '#15803d',
    pennantMid: '#14532d',
    pennantBot: '#090d16',
    trussHex: 0x162420,
    footHex: 0xd1dbd4
  },
  town: {
    bg: '#0c233a',
    accent: '#38bdf8',
    kicker: '#bae6fd',
    kickerText: 'COASTAL HARBOR SPRINT',
    pennantTop: '#0284c7',
    pennantMid: '#0c4a6e',
    pennantBot: '#081828',
    trussHex: 0xdbe7f3,
    footHex: 0x94a3b8
  },
  desert: {
    bg: '#2c150c',
    accent: '#f59e0b',
    kicker: '#fcd34d',
    kickerText: 'CANYON GRAND PRIX',
    pennantTop: '#c2410c',
    pennantMid: '#7c2d12',
    pennantBot: '#1c0f0a',
    trussHex: 0x3b2316,
    footHex: 0xd6b08c
  }
});

function getSidePennantTexture(theme = 'countryside') {
  if (!(cachedSidePennantTex instanceof Map)) cachedSidePennantTex = new Map();
  if (cachedSidePennantTex.has(theme)) return cachedSidePennantTex.get(theme);
  if (typeof document === 'undefined') return null;
  const pal = GANTRY_THEME_PALETTES[theme] || GANTRY_THEME_PALETTES.countryside;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, pal.pennantTop);
  g.addColorStop(0.62, pal.pennantMid);
  g.addColorStop(1, pal.pennantBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 512);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, 0, 128, 14);
  ctx.fillRect(0, 498, 128, 14);
  ctx.save();
  ctx.translate(64, 256);
  ctx.rotate(-Math.PI * 0.5);
  ctx.scale(4.0 / 3.587, 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Russo One", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROADFLARE', 0, 0);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSidePennantTex.set(theme, tex);
  return tex;
}

function getGantryBannerTexture(isFinish, targetAspect = 11.4, theme = 'countryside', trackName = 'ROADFLARE') {
  const cacheMap = isFinish
    ? (cachedFinishBannerTex instanceof Map ? cachedFinishBannerTex : (cachedFinishBannerTex = new Map()))
    : (cachedStartBannerTex instanceof Map ? cachedStartBannerTex : (cachedStartBannerTex = new Map()));
  const titleText = isFinish ? 'FINISH' : String(trackName || 'ROADFLARE').toUpperCase();
  const key = `${theme}_${titleText}_${Math.round(targetAspect * 10)}`;
  if (cacheMap.has(key)) return cacheMap.get(key);
  if (typeof document === 'undefined') return null;
  const pal = GANTRY_THEME_PALETTES[theme] || GANTRY_THEME_PALETTES.countryside;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 1024, 128);
  const sq = 16;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 96; x += sq) {
      ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#e2e8f0' : '#111827';
      ctx.fillRect(x, y, sq, sq);
      ctx.fillRect(1024 - 96 + x, y, sq, sq);
    }
  }
  ctx.fillStyle = isFinish ? '#f5b700' : pal.accent;
  ctx.fillRect(96, 0, 832, 12);
  ctx.fillRect(96, 116, 832, 12);
  drawAspectLockedCentered(ctx, 1024, targetAspect, (c2) => {
    c2.fillStyle = isFinish ? '#fde047' : pal.kicker;
    c2.font = '700 20px "Barlow Condensed", sans-serif';
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.fillText(isFinish ? 'CHECKERED LINE' : pal.kickerText, 0, 30);
    c2.fillStyle = '#f8fafc';
    c2.font = titleText.length > 14 ? '900 48px "Russo One", sans-serif' : '900 58px "Russo One", sans-serif';
    c2.fillText(titleText, 0, 82);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cacheMap.set(key, tex);
  return tex;
}

function getCurbTexture() {
  if (cachedCurbTex) return cachedCurbTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c81e32';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 64, 64, 64);
  // Subtle rumble-serration shadow grooves
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 0, 6, 128);
  ctx.fillRect(58, 0, 6, 128);
  ctx.fillRect(0, 61, 64, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(9, 0, 4, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedCurbTex = tex;
  return tex;
}

function getChevronTexture() {
  if (cachedChevronTex) return cachedChevronTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(44, 0);
  ctx.lineTo(130, 0);
  ctx.lineTo(212, 64);
  ctx.lineTo(130, 128);
  ctx.lineTo(44, 128);
  ctx.lineTo(126, 64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedChevronTex = tex;
  return tex;
}

function getCheckerTexture() {
  if (cachedCheckerTex) return cachedCheckerTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#e2e8f0' : '#0f172a';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cachedCheckerTex = tex;
  return tex;
}

/**
 * Builds the complete PBR road ribbon (`asphalt_track`), 2-stage shoulders (zero terrain sawteeth),
 * level European cobblestone town plazas, raised granite sidewalks, 3D beveled FIA apex curbs,
 * selective satin-steel W-beam guardrails on curves/embankments, and motorsport gantries.
 */
export function buildTrackMeshes(sampledTrack, assetManager) {
  const group = new THREE.Group();
  group.name = 'TrackMeshGroup';

  const samples = sampledTrack.samples;
  const isLoop = sampledTrack.isLoop;
  const N = samples.length;
  const segCount = isLoop ? N : N - 1;
  const isDesert = sampledTrack.theme === 'desert';

  function getTex(key, repeatX = 1, repeatY = 1) {
    const src = assetManager?.getTexture(key);
    if (!src) return null;
    const t = src.clone();
    t.userData.ownedByScene = true;
    t.needsUpdate = true;
    t.repeat.set(repeatX, repeatY);
    return t;
  }

  // Precompute per-side steel W-beam guardrails:
  // Placed on the OUTSIDE of bends (leaving inside FIA kerb apexes wide open) & on high desert canyon ledges
  const hasGuardrailLeft = new Uint8Array(N);
  const hasGuardrailRight = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const s = samples[i];
    if (s.zone === 'town') continue;
    let sumCurv = 0;
    let maxAbsCurv = 0;
    for (let k = -9; k <= 9; k++) {
      const idx = isLoop ? (i + k + N) % N : THREE.MathUtils.clamp(i + k, 0, N - 1);
      const c = samples[idx].curvature;
      sumCurv += c;
      if (Math.abs(c) > maxAbsCurv) maxAbsCurv = Math.abs(c);
    }
    const isSteepDrop = isDesert && s.position.y > 12.0;
    if (isSteepDrop) {
      hasGuardrailLeft[i] = 1;
      hasGuardrailRight[i] = 1;
    } else if (maxAbsCurv > 0.0046) {
      // Convention: curvature > 0 => turning LEFT => outside of bend is RIGHT (+1); curvature < 0 => turning RIGHT => outside is LEFT (-1)
      if (sumCurv >= 0) hasGuardrailRight[i] = 1;
      else hasGuardrailLeft[i] = 1;
    }
  }
  sampledTrack.hasGuardrailLeft = hasGuardrailLeft;
  sampledTrack.hasGuardrailRight = hasGuardrailRight;

  const asphaltPos = [];
  const asphaltNorm = [];
  const asphaltUv = [];
  const asphaltCol = [];
  const asphaltIdx = [];

  const edgePos = [];
  const edgeNorm = [];
  const edgeIdx = [];

  const shoulderPos = [];
  const shoulderNorm = [];
  const shoulderUv = [];
  const shoulderIdx = [];

  const sidewalkPos = [];
  const sidewalkNorm = [];
  const sidewalkUv = [];
  const sidewalkIdx = [];

  const apronPos = [];
  const apronNorm = [];
  const apronUv = [];
  const apronIdx = [];

  const curbPos = [];
  const curbNorm = [];
  const curbUv = [];
  const curbIdx = [];

  const railPos = [];
  const railNorm = [];
  const railIdx = [];

  const roadLift = 0.045;
  const edgeLift = 0.058;
  const shelfDrop = -0.015;
  const skirtDrop = -0.68;
  const sidewalkHeight = 0.21;
  const sidewalkWidth = 4.2;
  const apronWidth = 22.5;

  const ringCount = isLoop ? N + 1 : N;
  const laneFracs = [-1.0, -0.48, 0.0, 0.48, 1.0];
  const laneCrownLift = [0.0, 0.014, 0.022, 0.014, 0.0];

  // Precompute heavy braking zones before sharp corners so asphalt shows rubber tire braking streaks
  const brakeZoneStrength = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const absC = Math.abs(samples[i].curvature);
    if (absC < 0.0115) continue;
    for (let back = -2; back <= 36; back++) {
      const bIdx = isLoop ? (i - back + N) % N : THREE.MathUtils.clamp(i - back, 0, N - 1);
      const env = Math.sin(THREE.MathUtils.clamp((back + 4) / 40, 0, 1) * Math.PI);
      const w = env * THREE.MathUtils.clamp((absC - 0.010) * 55, 0, 1);
      if (w > brakeZoneStrength[bIdx]) brakeZoneStrength[bIdx] = w;
    }
  }

  for (let i = 0; i < ringCount; i++) {
    const s = samples[i % N];
    const dist = i === N ? sampledTrack.totalLengthMeters : s.distanceMeters;
    const halfW = s.widthMeters * 0.5;
    const shW = s.shoulderWidthMeters + 0.8; // Wide 3.2m–3.4m top shoulder shelf
    const r = s.right;
    const fr = s.flatRight;
    const u = s.up;
    const p = s.position;

    // 1. 5-across asphalt vertices with motorsport racing-line rubber groove & corner braking marks
    const apexBias = THREE.MathUtils.clamp(-s.curvature * 55, -0.6, 0.6);
    const brakeScuff = brakeZoneStrength[i % N];
    for (let k = 0; k < 5; k++) {
      const f = laneFracs[k];
      const lift = roadLift + laneCrownLift[k];
      const vx = p.x + r.x * (f * halfW) + u.x * lift;
      const vy = p.y + r.y * (f * halfW) + u.y * lift;
      const vz = p.z + r.z * (f * halfW) + u.z * lift;
      asphaltPos.push(vx, vy, vz);
      asphaltNorm.push(u.x, u.y, u.z);
      asphaltUv.push((f * 0.5 + 0.5) * 2.4, dist / 5.5);

      const isWheelTrack = k === 1 || k === 3;
      const apexWear = Math.max(0, 1.0 - Math.abs(f - apexBias) * 1.35) * Math.min(1, Math.abs(s.curvature) * 65);
      const brakeDarken = brakeScuff * (isWheelTrack ? 0.16 : k === 2 ? 0.08 : 0.02);
      const edgeDust = (k === 0 || k === 4) && isDesert ? 0.05 : 0.0;
      const shade = 0.99 - (isWheelTrack ? 0.08 : 0.0) - apexWear * 0.09 - brakeDarken + edgeDust;
      asphaltCol.push(shade, shade - edgeDust * 0.25, shade * 1.02 - edgeDust * 0.55);
    }

    const lx = p.x - r.x * halfW + u.x * roadLift;
    const ly = p.y - r.y * halfW + u.y * roadLift;
    const lz = p.z - r.z * halfW + u.z * roadLift;
    const rx = p.x + r.x * halfW + u.x * roadLift;
    const ry = p.y + r.y * halfW + u.y * roadLift;
    const rz = p.z + r.z * halfW + u.z * roadLift;

    // 2. Track-Limit White Edge Lines (non-blooming satin road paint)
    const eOff1 = halfW - 0.14;
    const eOff2 = halfW - 0.36;
    edgePos.push(
      p.x - r.x * eOff1 + u.x * edgeLift,
      p.y - r.y * eOff1 + u.y * edgeLift,
      p.z - r.z * eOff1 + u.z * edgeLift,
      p.x - r.x * eOff2 + u.x * edgeLift,
      p.y - r.y * eOff2 + u.y * edgeLift,
      p.z - r.z * eOff2 + u.z * edgeLift,
      p.x + r.x * eOff2 + u.x * edgeLift,
      p.y + r.y * eOff2 + u.y * edgeLift,
      p.z + r.z * eOff2 + u.z * edgeLift,
      p.x + r.x * eOff1 + u.x * edgeLift,
      p.y + r.y * eOff1 + u.y * edgeLift,
      p.z + r.z * eOff1 + u.z * edgeLift
    );
    edgeNorm.push(u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z);

    // 3. Two-Stage Countryside / Desert Shoulder (6 vertices per ring: outer tuck -> top shelf -> road edge)
    // Guarantees the entire visible shoulder sits +32cm ABOVE the carved terrain corridor
    const shShelf = halfW + shW;
    const shTuck = shShelf + 2.2;
    shoulderPos.push(
      p.x - r.x * shTuck + u.x * skirtDrop,
      p.y - r.y * shTuck + u.y * skirtDrop,
      p.z - r.z * shTuck + u.z * skirtDrop,
      p.x - r.x * shShelf + u.x * shelfDrop,
      p.y - r.y * shShelf + u.y * shelfDrop,
      p.z - r.z * shShelf + u.z * shelfDrop,
      lx - u.x * 0.005,
      ly - u.y * 0.005,
      lz - u.z * 0.005,
      rx - u.x * 0.005,
      ry - u.y * 0.005,
      rz - u.z * 0.005,
      p.x + r.x * shShelf + u.x * shelfDrop,
      p.y + r.y * shShelf + u.y * shelfDrop,
      p.z + r.z * shShelf + u.z * shelfDrop,
      p.x + r.x * shTuck + u.x * skirtDrop,
      p.y + r.y * shTuck + u.y * skirtDrop,
      p.z + r.z * shTuck + u.z * skirtDrop
    );
    shoulderNorm.push(
      -r.x * 0.35 + u.x * 0.94, -r.y * 0.35 + u.y * 0.94, -r.z * 0.35 + u.z * 0.94,
      u.x, u.y, u.z,
      u.x, u.y, u.z,
      u.x, u.y, u.z,
      u.x, u.y, u.z,
      r.x * 0.35 + u.x * 0.94, r.y * 0.35 + u.y * 0.94, r.z * 0.35 + u.z * 0.94
    );
    shoulderUv.push(
      0.0, dist / 5.0,
      0.35, dist / 5.0,
      1.0, dist / 5.0,
      0.0, dist / 5.0,
      0.65, dist / 5.0,
      1.0, dist / 5.0
    );

    // 4. Town Raised Granite Sidewalks (100% horizontal `flatRight` so sidewalks NEVER tilt underground)
    // 8 vertices per ring: left outer drop -> left outer top -> left inner top -> left road curb base -> right road curb base -> right inner top -> right outer top -> right outer drop
    const swOut = halfW + sidewalkWidth;
    sidewalkPos.push(
      p.x - fr.x * swOut, p.y + skirtDrop, p.z - fr.z * swOut,
      p.x - fr.x * swOut, p.y + sidewalkHeight, p.z - fr.z * swOut,
      p.x - fr.x * halfW, p.y + sidewalkHeight, p.z - fr.z * halfW,
      p.x - fr.x * halfW, p.y + roadLift - 0.02, p.z - fr.z * halfW,
      p.x + fr.x * halfW, p.y + roadLift - 0.02, p.z + fr.z * halfW,
      p.x + fr.x * halfW, p.y + sidewalkHeight, p.z + fr.z * halfW,
      p.x + fr.x * swOut, p.y + sidewalkHeight, p.z + fr.z * swOut,
      p.x + fr.x * swOut, p.y + skirtDrop, p.z + fr.z * swOut
    );
    sidewalkNorm.push(
      -fr.x, 0, -fr.z,
      0, 1, 0,
      0, 1, 0,
      fr.x, 0, fr.z,
      -fr.x, 0, -fr.z,
      0, 1, 0,
      0, 1, 0,
      fr.x, 0, fr.z
    );
    sidewalkUv.push(
      0.0, dist / 3.2,
      0.15, dist / 3.2,
      1.45, dist / 3.2,
      1.55, dist / 3.2,
      0.0, dist / 3.2,
      0.10, dist / 3.2,
      1.40, dist / 3.2,
      1.55, dist / 3.2
    );

    // 5. Town European Cobblestone Plaza Apron (level 22.5m stone plaza beneath buildings, benches & parked cars)
    const apIn = swOut - 0.12;
    const apOut = halfW + apronWidth;
    const apH = 0.17;
    apronPos.push(
      p.x - fr.x * apOut, p.y + skirtDrop, p.z - fr.z * apOut,
      p.x - fr.x * apOut, p.y + apH, p.z - fr.z * apOut,
      p.x - fr.x * apIn, p.y + apH, p.z - fr.z * apIn,
      p.x + fr.x * apIn, p.y + apH, p.z + fr.z * apIn,
      p.x + fr.x * apOut, p.y + apH, p.z + fr.z * apOut,
      p.x + fr.x * apOut, p.y + skirtDrop, p.z + fr.z * apOut
    );
    apronNorm.push(-fr.x, 0, -fr.z, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, fr.x, 0, fr.z);
    const apSpanUv = (apOut - apIn) / 3.2;
    apronUv.push(
      0, dist / 3.2,
      0.2, dist / 3.2,
      0.2 + apSpanUv, dist / 3.2,
      0, dist / 3.2,
      apSpanUv, dist / 3.2,
      apSpanUv + 0.2, dist / 3.2
    );

    // 6. 3D Beveled Red/White FIA Apex Racing Curbs (6 vertices per ring: 3 left, 3 right)
    const curbW = 1.25;
    const curbCrest = 0.105;
    curbPos.push(
      p.x - r.x * (halfW + curbW) + u.x * (roadLift - 0.025),
      p.y - r.y * (halfW + curbW) + u.y * (roadLift - 0.025),
      p.z - r.z * (halfW + curbW) + u.z * (roadLift - 0.025),
      p.x - r.x * (halfW + curbW * 0.42) + u.x * curbCrest,
      p.y - r.y * (halfW + curbW * 0.42) + u.y * curbCrest,
      p.z - r.z * (halfW + curbW * 0.42) + u.z * curbCrest,
      p.x - r.x * (halfW - 0.16) + u.x * (roadLift + 0.012),
      p.y - r.y * (halfW - 0.16) + u.y * (roadLift + 0.012),
      p.z - r.z * (halfW - 0.16) + u.z * (roadLift + 0.012),

      p.x + r.x * (halfW - 0.16) + u.x * (roadLift + 0.012),
      p.y + r.y * (halfW - 0.16) + u.y * (roadLift + 0.012),
      p.z + r.z * (halfW - 0.16) + u.z * (roadLift + 0.012),
      p.x + r.x * (halfW + curbW * 0.42) + u.x * curbCrest,
      p.y + r.y * (halfW + curbW * 0.42) + u.y * curbCrest,
      p.z + r.z * (halfW + curbW * 0.42) + u.z * curbCrest,
      p.x + r.x * (halfW + curbW) + u.x * (roadLift - 0.025),
      p.y + r.y * (halfW + curbW) + u.y * (roadLift - 0.025),
      p.z + r.z * (halfW + curbW) + u.z * (roadLift - 0.025)
    );
    curbNorm.push(
      u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z,
      u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z
    );
    curbUv.push(0, dist / 2.2, 0.55, dist / 2.2, 1, dist / 2.2, 0, dist / 2.2, 0.45, dist / 2.2, 1, dist / 2.2);

    // 7. Galvanized Satin-Steel W-Beam Guardrail (placed selectively on curves & canyon drops)
    const railLat = halfW + s.boundaryOffsetMeters + 0.15;
    const railBot = 0.34;
    const railTop = 0.72;
    const railThick = 0.16;

    for (const side of [-1, 1]) {
      const innerX = p.x + r.x * (side * railLat);
      const innerY = p.y + r.y * (side * railLat);
      const innerZ = p.z + r.z * (side * railLat);
      const outerX = p.x + r.x * (side * (railLat + railThick));
      const outerY = p.y + r.y * (side * (railLat + railThick));
      const outerZ = p.z + r.z * (side * (railLat + railThick));
      const inNx = -side * r.x;
      const inNy = -side * r.y;
      const inNz = -side * r.z;

      railPos.push(
        innerX + u.x * railBot, innerY + u.y * railBot, innerZ + u.z * railBot,
        innerX + u.x * railTop, innerY + u.y * railTop, innerZ + u.z * railTop,
        outerX + u.x * railTop, outerY + u.y * railTop, outerZ + u.z * railTop,
        outerX + u.x * railBot, outerY + u.y * railBot, outerZ + u.z * railBot
      );
      railNorm.push(inNx, inNy, inNz, u.x, u.y, u.z, -inNx, -inNy, -inNz, -inNx, -inNy, -inNz);
    }

    if (i < segCount) {
      const a = i * 5;
      for (let q = 0; q < 4; q++) {
        asphaltIdx.push(a + q, a + q + 1, a + 5 + q, a + q + 1, a + 6 + q, a + 5 + q);
      }

      const e = i * 4;
      edgeIdx.push(e, e + 1, e + 4, e + 1, e + 5, e + 4);
      edgeIdx.push(e + 2, e + 3, e + 6, e + 3, e + 7, e + 6);

      if (s.zone === 'town') {
        // 8 sidewalk vertices per ring
        const sw = i * 8;
        // Left outer drop + left top + left inner curb riser
        sidewalkIdx.push(sw + 0, sw + 1, sw + 8, sw + 1, sw + 9, sw + 8);
        sidewalkIdx.push(sw + 1, sw + 2, sw + 9, sw + 2, sw + 10, sw + 9);
        sidewalkIdx.push(sw + 2, sw + 3, sw + 10, sw + 3, sw + 11, sw + 10);
        // Right inner curb riser + right top + right outer drop
        sidewalkIdx.push(sw + 4, sw + 5, sw + 12, sw + 5, sw + 13, sw + 12);
        sidewalkIdx.push(sw + 5, sw + 6, sw + 13, sw + 6, sw + 14, sw + 13);
        sidewalkIdx.push(sw + 6, sw + 7, sw + 14, sw + 7, sw + 15, sw + 14);

        // 6 apron vertices per ring
        const ap = i * 6;
        apronIdx.push(ap + 0, ap + 1, ap + 6, ap + 1, ap + 7, ap + 6);
        apronIdx.push(ap + 1, ap + 2, ap + 7, ap + 2, ap + 8, ap + 7);
        apronIdx.push(ap + 3, ap + 4, ap + 9, ap + 4, ap + 10, ap + 9);
        apronIdx.push(ap + 4, ap + 5, ap + 10, ap + 5, ap + 11, ap + 10);
      } else {
        // 6 shoulder vertices per ring (2 quads left, 2 quads right)
        const sh = i * 6;
        shoulderIdx.push(sh + 0, sh + 1, sh + 6, sh + 1, sh + 7, sh + 6);
        shoulderIdx.push(sh + 1, sh + 2, sh + 7, sh + 2, sh + 8, sh + 7);
        shoulderIdx.push(sh + 3, sh + 4, sh + 9, sh + 4, sh + 10, sh + 9);
        shoulderIdx.push(sh + 4, sh + 5, sh + 10, sh + 5, sh + 11, sh + 10);
      }

      if (s.curbSide !== 0 && s.zone !== 'town') {
        const cb = i * 6;
        if (s.curbSide === -1 || Math.abs(s.curvature) > 0.0095) {
          curbIdx.push(cb + 0, cb + 1, cb + 6, cb + 1, cb + 7, cb + 6);
          curbIdx.push(cb + 1, cb + 2, cb + 7, cb + 2, cb + 8, cb + 7);
        }
        if (s.curbSide === 1 || Math.abs(s.curvature) > 0.0095) {
          curbIdx.push(cb + 3, cb + 4, cb + 9, cb + 4, cb + 10, cb + 9);
          curbIdx.push(cb + 4, cb + 5, cb + 10, cb + 5, cb + 11, cb + 10);
        }
      }

      const rb = i * 8;
      // Left guardrail (`rb + 0..3`)
      if (hasGuardrailLeft[i % N] && hasGuardrailLeft[(i + 1) % N]) {
        railIdx.push(rb + 0, rb + 8, rb + 1, rb + 1, rb + 8, rb + 9);
        railIdx.push(rb + 1, rb + 9, rb + 2, rb + 2, rb + 9, rb + 10);
        railIdx.push(rb + 2, rb + 10, rb + 3, rb + 3, rb + 10, rb + 11);
        if (!hasGuardrailLeft[(i - 1 + N) % N]) {
          railIdx.push(rb + 0, rb + 2, rb + 1, rb + 0, rb + 3, rb + 2);
        }
        if (!hasGuardrailLeft[(i + 2) % N]) {
          const re = (i + 1) * 8;
          railIdx.push(re + 0, re + 1, re + 2, re + 0, re + 2, re + 3);
        }
      }
      // Right guardrail (`rb + 4..7`)
      if (hasGuardrailRight[i % N] && hasGuardrailRight[(i + 1) % N]) {
        railIdx.push(rb + 4, rb + 5, rb + 12, rb + 5, rb + 13, rb + 12);
        railIdx.push(rb + 5, rb + 6, rb + 13, rb + 6, rb + 14, rb + 13);
        railIdx.push(rb + 6, rb + 7, rb + 14, rb + 7, rb + 15, rb + 14);
        if (!hasGuardrailRight[(i - 1 + N) % N]) {
          railIdx.push(rb + 4, rb + 5, rb + 6, rb + 4, rb + 6, rb + 7);
        }
        if (!hasGuardrailRight[(i + 2) % N]) {
          const re = (i + 1) * 8;
          railIdx.push(re + 4, re + 6, re + 5, re + 4, re + 7, re + 6);
        }
      }
    }
  }

  // Asphalt Mesh (`asphalt_track` fine-grain motorsport tarmac)
  const asphaltGeo = new THREE.BufferGeometry();
  asphaltGeo.setAttribute('position', new THREE.Float32BufferAttribute(asphaltPos, 3));
  asphaltGeo.setAttribute('normal', new THREE.Float32BufferAttribute(asphaltNorm, 3));
  asphaltGeo.setAttribute('uv', new THREE.Float32BufferAttribute(asphaltUv, 2));
  asphaltGeo.setAttribute('color', new THREE.Float32BufferAttribute(asphaltCol, 3));
  asphaltGeo.setIndex(asphaltIdx);
  // asphalt_diff.jpg was calibrated to mid-grey PBR albedo so Unity URP [0, 1] BaseColor matches directly
  const asphaltTintHex = isDesert ? 0xf7ece0 : 0xdce2ea;
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(asphaltTintHex),
    vertexColors: true,
    map: getTex('asphalt-diff'),
    normalMap: getTex('asphalt-nor'),
    normalScale: new THREE.Vector2(0.30, 0.30),
    roughnessMap: getTex('asphalt-rough'),
    roughness: 0.86,
    metalness: 0.05
  });
  const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphaltMesh.receiveShadow = true;
  asphaltMesh.name = 'TrackAsphaltMesh';
  group.add(asphaltMesh);

  // Edge Lines Mesh (non-blooming satin road paint)
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePos, 3));
  edgeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(edgeNorm, 3));
  edgeGeo.setIndex(edgeIdx);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.72,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
  edgeMesh.receiveShadow = true;
  group.add(edgeMesh);

  // Two-Stage Countryside / Desert Shoulders
  if (shoulderIdx.length > 0) {
    const shGeo = new THREE.BufferGeometry();
    shGeo.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPos, 3));
    shGeo.setAttribute('normal', new THREE.Float32BufferAttribute(shoulderNorm, 3));
    shGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shoulderUv, 2));
    shGeo.setIndex(shoulderIdx);
    const shTexKey = isDesert ? 'sand' : 'grass';
    const shMat = new THREE.MeshStandardMaterial({
      color: isDesert ? 0xdca474 : 0x7aa657,
      map: getTex(`${shTexKey}-diff`),
      normalMap: getTex(`${shTexKey}-nor`),
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.12
    });
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.receiveShadow = true;
    group.add(shMesh);
  }

  // Town Raised Concrete Paving Sidewalks (`concrete_pavement_02`)
  if (sidewalkIdx.length > 0) {
    const swGeo = new THREE.BufferGeometry();
    swGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidewalkPos, 3));
    swGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sidewalkNorm, 3));
    swGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sidewalkUv, 2));
    swGeo.setIndex(sidewalkIdx);
    const swMat = new THREE.MeshStandardMaterial({
      color: 0xd8dfe8,
      map: getTex('concrete-diff'),
      normalMap: getTex('concrete-nor'),
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughnessMap: getTex('concrete-rough'),
      roughness: 0.84,
      metalness: 0.03
    });
    const swMesh = new THREE.Mesh(swGeo, swMat);
    swMesh.receiveShadow = true;
    group.add(swMesh);
  }

  // Town European Cobblestone Plaza Apron (`brick_pavement_02` — dark granite cobbles)
  if (apronIdx.length > 0) {
    const apGeo = new THREE.BufferGeometry();
    apGeo.setAttribute('position', new THREE.Float32BufferAttribute(apronPos, 3));
    apGeo.setAttribute('normal', new THREE.Float32BufferAttribute(apronNorm, 3));
    apGeo.setAttribute('uv', new THREE.Float32BufferAttribute(apronUv, 2));
    apGeo.setIndex(apronIdx);
    const apMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6de,
      map: getTex('cobble-diff'),
      normalMap: getTex('cobble-nor'),
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: getTex('cobble-rough'),
      roughness: 0.84,
      metalness: 0.03
    });
    const apMesh = new THREE.Mesh(apGeo, apMat);
    apMesh.receiveShadow = true;
    group.add(apMesh);
  }

  // 3D Beveled Red & White FIA Apex Curbs
  if (curbIdx.length > 0) {
    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNorm, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
    curbGeo.setIndex(curbIdx);
    curbGeo.computeVertexNormals();
    const curbMat = new THREE.MeshStandardMaterial({
      map: getCurbTexture(),
      roughness: 0.70,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  // Satin Galvanized Steel Guardrails (non-blooming realistic steel + deep-grounded posts)
  if (railIdx.length > 0) {
    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
    railGeo.setAttribute('normal', new THREE.Float32BufferAttribute(railNorm, 3));
    railGeo.setIndex(railIdx);
    railGeo.computeVertexNormals();
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x8b95a5,
      metalness: 0.52,
      roughness: 0.44
    });
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    group.add(railMesh);
  }

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x3e4a5b,
    metalness: 0.48,
    roughness: 0.52
  });
  const postStep = 3;
  const postCount = Math.ceil(N / postStep) * 2;
  const postGeo = new THREE.BoxGeometry(0.14, 1.35, 0.14);
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postCount);

  const reflGeo = new THREE.BoxGeometry(0.05, 0.12, 0.22);
  const reflMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.95,
    roughness: 0.25
  });
  const reflInst = new THREE.InstancedMesh(reflGeo, reflMat, postCount);

  let pIdx = 0;
  let rIdx = 0;
  for (let i = 0; i < N; i += postStep) {
    const s = samples[i];
    const railLat = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 0.24;
    setYawQuatFromTangent(_quat, s.flatTangent);
    for (const side of [-1, 1]) {
      const sideActive = side < 0 ? hasGuardrailLeft[i] : hasGuardrailRight[i];
      if (!sideActive) continue;
      _dummy.position.copy(s.position).addScaledVector(s.right, side * railLat);
      _dummy.position.y += 0.08; // Sinks 0.60m deep into shoulder shelf so zero floating posts!
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      postInst.setMatrixAt(pIdx++, _dummy.matrix);

      if (i % (postStep * 2) === 0 && Math.abs(s.curvature) > 0.0055) {
        const reflLat = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 0.13;
        _dummy.position.copy(s.position).addScaledVector(s.right, side * reflLat);
        _dummy.position.y += 0.52;
        _dummy.updateMatrix();
        reflInst.setMatrixAt(rIdx++, _dummy.matrix);
      }
    }
  }
  postInst.count = pIdx;
  postInst.instanceMatrix.needsUpdate = true;
  if (pIdx > 0) {
    group.add(postInst);
  } else {
    postInst.dispose();
    postGeo.dispose();
    postMat.dispose();
  }

  reflInst.count = rIdx;
  reflInst.instanceMatrix.needsUpdate = true;
  if (rIdx > 0) {
    group.add(reflInst);
  } else {
    reflInst.dispose();
    reflGeo.dispose();
    reflMat.dispose();
  }

  // Urban Sidewalk Bollards & Zebra Crosswalks in Town Zones
  const townBollardSamples = [];
  const townCrosswalkSamples = [];
  for (let i = 0; i < N; i += 6) {
    if (samples[i].zone === 'town') {
      townBollardSamples.push(samples[i]);
      if (i % 54 === 12) {
        townCrosswalkSamples.push(samples[i]);
      }
    }
  }
  if (townBollardSamples.length > 0) {
    const bolGeo = new THREE.CylinderGeometry(0.10, 0.13, 0.82, 8);
    const bolMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
    const bolCapGeo = new THREE.CylinderGeometry(0.106, 0.106, 0.11, 8);
    const bolCapMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      roughness: 0.25
    });
    const bolInst = new THREE.InstancedMesh(bolGeo, bolMat, townBollardSamples.length * 2);
    const bolCapInst = new THREE.InstancedMesh(bolCapGeo, bolCapMat, townBollardSamples.length * 2);
    let bIdx = 0;
    for (const s of townBollardSamples) {
      const lat = s.widthMeters * 0.5 + 0.55;
      setYawQuatFromTangent(_quat, s.flatTangent);
      for (const side of [-1, 1]) {
        _dummy.position.copy(s.position).addScaledVector(s.flatRight, side * lat);
        _dummy.position.y = s.position.y + 0.56;
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        bolInst.setMatrixAt(bIdx, _dummy.matrix);

        _dummy.position.y = s.position.y + 0.91;
        _dummy.updateMatrix();
        bolCapInst.setMatrixAt(bIdx, _dummy.matrix);
        bIdx++;
      }
    }
    bolInst.count = bIdx;
    bolCapInst.count = bIdx;
    bolInst.instanceMatrix.needsUpdate = true;
    bolCapInst.instanceMatrix.needsUpdate = true;
    group.add(bolInst, bolCapInst);
  }

  if (townCrosswalkSamples.length > 0) {
    const cwGeo = new THREE.PlaneGeometry(12.2, 3.0);
    cwGeo.rotateX(-Math.PI * 0.5);
    const cwMat = new THREE.MeshStandardMaterial({
      map: getCrosswalkTexture(),
      transparent: true,
      roughness: 0.75,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const cwInst = new THREE.InstancedMesh(cwGeo, cwMat, townCrosswalkSamples.length);
    townCrosswalkSamples.forEach((s, idx) => {
      _dummy.position.copy(s.position).addScaledVector(s.up, 0.068);
      _dummy.lookAt(_dummy.position.x + s.tangent.x, _dummy.position.y + s.tangent.y, _dummy.position.z + s.tangent.z);
      _dummy.scale.set(s.widthMeters / 13.0, 1, 1);
      _dummy.updateMatrix();
      cwInst.setMatrixAt(idx, _dummy.matrix);
    });
    cwInst.instanceMatrix.needsUpdate = true;
    group.add(cwInst);
  }

  // Highway / Street Centerline Dashes ONLY on open point-to-point public roads (`!isLoop`),
  // keeping closed Grand Prix circuits (`Greenvale`, `Redrock`) motorsport tarmac
  if (!isLoop) {
    const dashStep = 5;
    const dashCount = Math.ceil(N / dashStep);
    const dashGeo = new THREE.PlaneGeometry(0.16, 2.3);
    dashGeo.rotateX(-Math.PI * 0.5);
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
    let dIdx = 0;
    for (let i = 4; i < N - 4; i += dashStep) {
      const s = samples[i];
      _dummy.position.copy(s.position).addScaledVector(s.up, 0.072);
      _dummy.lookAt(_dummy.position.x + s.tangent.x, _dummy.position.y + s.tangent.y, _dummy.position.z + s.tangent.z);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      dashInst.setMatrixAt(dIdx++, _dummy.matrix);
    }
    dashInst.count = dIdx;
    dashInst.instanceMatrix.needsUpdate = true;
    group.add(dashInst);
  }

  // Bold Textured Chevron Warning Signs on Sharp Corners
  const chevSamples = samples.filter(
    (s, idx) =>
      idx % 7 === 0 &&
      (s.zone === 'town' ? Math.abs(s.curvature) > 0.015 : Math.abs(s.curvature) > 0.009)
  );
  if (chevSamples.length > 0) {
    const chevTex = getChevronTexture();
    const chevGeo = new THREE.BoxGeometry(1.45, 0.82, 0.08);
    const chevMat = new THREE.MeshStandardMaterial({
      map: chevTex,
      roughness: 0.42,
      metalness: 0.10
    });
    const chevInst = new THREE.InstancedMesh(chevGeo, chevMat, chevSamples.length);

    const signPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6);
    const signPostInst = new THREE.InstancedMesh(signPostGeo, postMat, chevSamples.length);

    chevSamples.forEach((s, idx) => {
      const outSign = s.curvature > 0 ? 1 : -1;
      const lat = s.widthMeters * 0.5 + (s.zone === 'town' ? 1.05 : s.boundaryOffsetMeters + 0.85);
      _dummy.position.copy(s.position).addScaledVector(s.flatRight, outSign * lat);
      _dummy.position.y = s.position.y + 1.45;
      setYawQuatFromTangent(_quat, s.flatTangent);
      _dummy.quaternion.copy(_quat);
      // Flip vertically symmetric chevron 180 deg around Z for left turns (keeps +1 determinant so FrontSide never culls)
      if (s.curvature > 0) {
        _dummy.rotateZ(Math.PI);
      }
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      chevInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.y = s.position.y + 0.55;
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      signPostInst.setMatrixAt(idx, _dummy.matrix);
    });
    chevInst.instanceMatrix.needsUpdate = true;
    signPostInst.instanceMatrix.needsUpdate = true;
    group.add(chevInst, signPostInst);
  }

  // Braking Distance Marker Boards (150m / 100m / 50m)
  const brakePeaks = [];
  for (let i = 45; i < N - 15; i++) {
    const absC = Math.abs(samples[i].curvature);
    if (absC < 0.013) continue;
    let isPeak = true;
    for (let k = -8; k <= 8; k++) {
      const idx = isLoop ? (i + k + N) % N : THREE.MathUtils.clamp(i + k, 0, N - 1);
      if (Math.abs(samples[idx].curvature) > absC) {
        isPeak = false;
        break;
      }
    }
    if (isPeak && (brakePeaks.length === 0 || i - brakePeaks[brakePeaks.length - 1] > 58)) {
      brakePeaks.push(i);
    }
  }
  if (brakePeaks.length > 0) {
    const boardLabels = [
      { label: '150', offsetSamples: 45 },
      { label: '100', offsetSamples: 30 },
      { label: '50', offsetSamples: 15 }
    ];
    const boardGeo = new THREE.BoxGeometry(1.12, 1.12, 0.08);
    const bPostGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.75, 6);
    const bPostInst = new THREE.InstancedMesh(bPostGeo, postMat, brakePeaks.length * 3);
    let bpIdx = 0;

    for (const cfg of boardLabels) {
      const mat = new THREE.MeshStandardMaterial({
        map: getBrakeBoardTexture(cfg.label),
        roughness: 0.78,
        metalness: 0.02
      });
      const inst = new THREE.InstancedMesh(boardGeo, mat, brakePeaks.length);
      brakePeaks.forEach((peakIdx, idx) => {
        const sIdx = isLoop ? (peakIdx - cfg.offsetSamples + N) % N : Math.max(2, peakIdx - cfg.offsetSamples);
        const s = samples[sIdx];
        const peakSample = samples[peakIdx];
        const outSign = peakSample.curvature > 0 ? 1 : -1;
        const lat = s.widthMeters * 0.5 + (s.zone === 'town' ? 1.15 : s.boundaryOffsetMeters + 0.92);
        _dummy.position.copy(s.position).addScaledVector(s.flatRight, outSign * lat);
        _dummy.position.y = s.position.y + 1.42;
        setYawQuatFromTangent(_quat, s.flatTangent);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        inst.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.addScaledVector(s.flatTangent, 0.08);
        _dummy.position.y = s.position.y + 0.55;
        _dummy.updateMatrix();
        bPostInst.setMatrixAt(bpIdx++, _dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }
    bPostInst.count = bpIdx;
    bPostInst.instanceMatrix.needsUpdate = true;
    group.add(bPostInst);
  }

  // Painted 6-Car Starting Grid Boxes (matches RaceSessionController 10.5m × ±3.1m slots)
  {
    const startLineDist = isLoop ? 0 : sampledTrack.checkpoints[0].distanceMeters;
    const gridTex = getGridBoxTexture();
    const gridGeo = new THREE.PlaneGeometry(2.45, 4.35);
    gridGeo.rotateX(-Math.PI * 0.5);
    const gridMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      color: 0xcbd5e1,
      roughness: 0.84,
      metalness: 0.0,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    const gridInst = new THREE.InstancedMesh(gridGeo, gridMat, 6);
    for (let slotIndex = 0; slotIndex < 6; slotIndex++) {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2;
      const staggerBack =
        RACE_RULES_CONFIG.gridStartOffsetMeters +
        row * RACE_RULES_CONFIG.gridRowSpacingMeters +
        col * RACE_RULES_CONFIG.gridColStaggerMeters;
      const d = isLoop
        ? ((startLineDist - staggerBack) % sampledTrack.totalLengthMeters + sampledTrack.totalLengthMeters) %
          sampledTrack.totalLengthMeters
        : Math.max(4, startLineDist - staggerBack);
      const s = sampledTrack.getSampleAtDistance(d);
      const lat = col === 0 ? -RACE_RULES_CONFIG.gridHalfLateralMeters : RACE_RULES_CONFIG.gridHalfLateralMeters;
      _dummy.position.copy(s.position).addScaledVector(s.right, lat).addScaledVector(s.up, 0.072);
      _dummy.lookAt(_dummy.position.x + s.tangent.x, _dummy.position.y + s.tangent.y, _dummy.position.z + s.tangent.z);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      gridInst.setMatrixAt(slotIndex, _dummy.matrix);
    }
    gridInst.instanceMatrix.needsUpdate = true;
    group.add(gridInst);
  }

  const portalStructuresGroup = new THREE.Group();
  portalStructuresGroup.name = 'TrackPortalStructures';
  group.add(portalStructuresGroup);

  // Harbor Town Gateway Arch (offset +16 samples into Town so it stands clear of Sector 2 arch)
  for (let i = 1; i < N - 20; i++) {
    if (samples[i - 1].zone !== 'town' && samples[i].zone === 'town') {
      const s = samples[Math.min(N - 5, i + 16)];
      const gateGroup = new THREE.Group();
      gateGroup.position.copy(s.position);
      setYawQuatFromTangent(_quat, s.flatTangent);
      gateGroup.quaternion.copy(_quat);
      const hw = s.widthMeters * 0.5 + 2.15;
      const colMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.62, roughness: 0.34 });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
      const gateSpanW = hw * 2 + 1.0;
      const signMat = new THREE.MeshStandardMaterial({
        map: getTownGateTexture(gateSpanW / 1.6),
        roughness: 0.36
      });
      for (const side of [-1, 1]) {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.35, 1.25), stoneMat);
        plinth.position.set(side * hw, 0.68, 0);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.65), colMat);
        pillar.position.set(side * hw, 3.8, 0);
        pillar.castShadow = true;
        gateGroup.add(plinth, pillar);
      }
      const bannerCore = new THREE.Mesh(new THREE.BoxGeometry(gateSpanW, 1.6, 0.58), colMat);
      bannerCore.position.set(0, 6.5, 0);
      bannerCore.castShadow = true;
      gateGroup.add(bannerCore);
      for (const faceZ of [-0.295, 0.295]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(gateSpanW, 1.6), signMat);
        face.position.set(0, 6.5, faceZ);
        if (faceZ < 0) face.rotation.y = Math.PI;
        gateGroup.add(face);
      }
      portalStructuresGroup.add(gateGroup);
      break;
    }
  }

  // Checkered Start & Finish Gantries + Motorsport Sector Truss Portals (biome-themed per track)
  const checkpointGates = [];
  const startGantryLampMats = [];
  const gantryPal = GANTRY_THEME_PALETTES[sampledTrack.theme] || GANTRY_THEME_PALETTES.countryside;
  const trussMat = new THREE.MeshStandardMaterial({
    color: gantryPal.trussHex,
    metalness: sampledTrack.theme === 'town' ? 0.35 : 0.62,
    roughness: sampledTrack.theme === 'town' ? 0.34 : 0.32
  });
  const trussAccentMat = new THREE.MeshStandardMaterial({
    color: gantryPal.footHex,
    metalness: 0.32,
    roughness: 0.46
  });
  const sidePennantMat = new THREE.MeshStandardMaterial({
    map: getSidePennantTexture(sampledTrack.theme),
    roughness: 0.58,
    side: THREE.DoubleSide
  });
  const sharedStripeMat = new THREE.MeshStandardMaterial({
    map: getCheckerTexture(),
    roughness: 0.68,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  const startBannerCache = new Map();

  sampledTrack.checkpoints.forEach((cp) => {
    const s = sampledTrack.getSampleAtDistance(cp.distanceMeters);

    if (cp.isStart || cp.isFinish) {
      const stripeGeo = new THREE.PlaneGeometry(s.widthMeters - 0.5, 2.6);
      stripeGeo.rotateX(-Math.PI * 0.5);
      const stripe = new THREE.Mesh(stripeGeo, sharedStripeMat);
      stripe.position.copy(s.position).addScaledVector(s.up, 0.075);
      stripe.lookAt(stripe.position.x + s.tangent.x, stripe.position.y + s.tangent.y, stripe.position.z + s.tangent.z);
      portalStructuresGroup.add(stripe);

      const archHolder = new THREE.Group();
      archHolder.position.copy(s.position);
      setYawQuatFromTangent(_quat, s.flatTangent);
      archHolder.quaternion.copy(_quat);

      const hw = s.widthMeters * 0.5 + 2.35;
      const gantryH = 7.1;

      for (const side of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.5), trussAccentMat);
        foot.position.set(side * hw, 0.35, 0);
        foot.receiveShadow = true;

        const colA = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, gantryH, 8), trussMat);
        colA.position.set(side * hw, gantryH * 0.5, -0.4);
        colA.castShadow = true;

        const colB = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, gantryH, 8), trussMat);
        colB.position.set(side * hw, gantryH * 0.5, 0.4);

        const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 3.3), sidePennantMat);
        pennant.position.set(side * (hw + 0.66), 4.0, 0);
        archHolder.add(foot, colA, colB, pennant);
      }

      const spanW = hw * 2 + 1.2;
      const bannerTex = getGantryBannerTexture(
        cp.isFinish && !cp.isStart,
        spanW / 1.62,
        sampledTrack.theme,
        sampledTrack.name
      );
      const bCacheKey = `${cp.isFinish && !cp.isStart ? 'f' : 's'}_${bannerTex?.uuid || 0}`;
      let bannerFaceMat = startBannerCache.get(bCacheKey);
      if (!bannerFaceMat) {
        bannerFaceMat = new THREE.MeshStandardMaterial({
          map: bannerTex,
          roughness: 0.38,
          metalness: 0.10
        });
        startBannerCache.set(bCacheKey, bannerFaceMat);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 1.62, 0.92), trussMat);
      beam.position.set(0, gantryH - 0.45, 0);
      beam.castShadow = true;
      archHolder.add(beam);
      for (const faceZ of [-0.465, 0.465]) {
        const bFace = new THREE.Mesh(new THREE.PlaneGeometry(spanW, 1.62), bannerFaceMat);
        bFace.position.set(0, gantryH - 0.45, faceZ);
        if (faceZ < 0) bFace.rotation.y = Math.PI;
        archHolder.add(bFace);
      }

      const crownBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW + 0.4, 0.22, 1.1), trussAccentMat);
      crownBeam.position.set(0, gantryH + 0.46, 0);
      archHolder.add(crownBeam);

      if (cp.isStart) {
        // 5 Live Synchronized Start Gantry Signal Pods facing the starting grid (+Z in local gantry space)
        const podBox = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.62, 0.34), trussMat);
        podBox.position.set(0, gantryH - 1.56, 0.42);
        archHolder.add(podBox);
        portalStructuresGroup.add(archHolder);

        const lampHolder = new THREE.Group();
        lampHolder.position.copy(archHolder.position);
        lampHolder.quaternion.copy(archHolder.quaternion);
        for (let k = 0; k < 5; k++) {
          const lampMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            emissive: 0x000000,
            emissiveIntensity: 0.0,
            roughness: 0.20
          });
          const lampLens = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), lampMat);
          lampLens.scale.set(1.0, 1.0, 0.55);
          lampLens.position.set((k - 2) * 1.32, gantryH - 1.56, 0.58);
          lampHolder.add(lampLens);
          startGantryLampMats.push(lampMat);
        }
        group.add(lampHolder);
      } else {
        const podMat = new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xd97706,
          emissiveIntensity: 1.45,
          roughness: 0.22
        });
        for (let k = -2; k <= 2; k++) {
          const pod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.22), podMat);
          pod.position.set(k * 1.5, gantryH - 1.5, 0.46);
          archHolder.add(pod);
        }
        portalStructuresGroup.add(archHolder);
      }
    } else {
      const pylonGroup = new THREE.Group();
      pylonGroup.position.copy(s.position);
      setYawQuatFromTangent(_quat, s.flatTangent);
      pylonGroup.quaternion.copy(_quat);

      const hw = s.widthMeters * 0.5 + (s.zone === 'town' ? 1.35 : s.boundaryOffsetMeters + 0.95);
      const portalH = 6.1;
      const lightMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.15,
        roughness: 0.22
      });
      const spanW = hw * 2 + 0.8;
      const secBannerMat = new THREE.MeshStandardMaterial({
        map: getSectorBannerTexture(cp.orderIndex, spanW / 1.02),
        roughness: 0.38,
        metalness: 0.08
      });

      for (const side of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.1), trussAccentMat);
        foot.position.set(side * hw, 0.22, 0);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, portalH, 0.56), trussMat);
        post.position.set(side * hw, portalH * 0.5, 0);

        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.30, portalH * 0.72, 0.26), trussAccentMat);
        fin.position.set(side * (hw + 0.34), portalH * 0.38, 0);
        fin.rotation.z = side * 0.08;

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.1, 0.60), lightMat);
        strip.position.set(side * (hw - 0.20), portalH * 0.55, 0);
        pylonGroup.add(foot, post, fin, strip);
      }

      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 1.02, 0.58), trussMat);
      topBeam.position.set(0, portalH - 0.2, 0);
      pylonGroup.add(topBeam);
      for (const faceZ of [-0.295, 0.295]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(spanW, 1.02), secBannerMat);
        face.position.set(0, portalH - 0.2, faceZ);
        if (faceZ < 0) face.rotation.y = Math.PI;
        pylonGroup.add(face);
      }

      const topLight = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.6, 0.14, 0.62), lightMat);
      topLight.position.set(0, portalH - 0.76, 0);
      pylonGroup.add(topLight);

      checkpointGates.push({ orderIndex: cp.orderIndex, lightMat });
      portalStructuresGroup.add(pylonGroup);
    }
  });

  // Trackside Speed Trap Telemetry Pylons & Laser Timing Line
  if (sampledTrack.speedTrap) {
    const trap = sampledTrack.speedTrap;
    const trapS = sampledTrack.getSampleAtDistance(trap.distanceMeters);
    const trapGroup = new THREE.Group();
    trapGroup.position.copy(trapS.position);
    setYawQuatFromTangent(_quat, trapS.flatTangent);
    trapGroup.quaternion.copy(_quat);

    const trapStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(trapS.widthMeters - 0.6, 0.48),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.42, depthWrite: false })
    );
    trapStrip.rotation.x = -Math.PI * 0.5;
    trapStrip.position.y = 0.072;
    trapGroup.add(trapStrip);

    const hw = trapS.widthMeters * 0.5 + (trapS.zone === 'town' ? 1.15 : trapS.boundaryOffsetMeters + 0.72);
    const pylonBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.34 });
    const pylonGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.55,
      roughness: 0.2
    });
    const cameraLensMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.2
    });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.28), pylonBodyMat);
      post.position.set(side * hw, 1.55, 0);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.32), pylonGlowMat);
      beacon.position.set(side * hw, 2.85, 0);
      const camHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.36), cameraLensMat);
      camHead.position.set(side * hw, 2.25, 0);
      trapGroup.add(post, beacon, camHead);
    }
    portalStructuresGroup.add(trapGroup);
  }

  mergeGroupByMaterial(portalStructuresGroup);

  function updateCheckpointVisuals(nextRequiredIdx, timeSec = 0) {
    const pulse = 1.45 + Math.sin(timeSec * 5.2) * 0.45;
    for (const g of checkpointGates) {
      if (g.orderIndex === nextRequiredIdx) {
        g.lightMat.color.setHex(0x38bdf8);
        g.lightMat.emissive.setHex(0x0284c7);
        g.lightMat.emissiveIntensity = pulse;
      } else if (g.orderIndex < nextRequiredIdx) {
        g.lightMat.color.setHex(0x475569);
        g.lightMat.emissive.setHex(0x1e293b);
        g.lightMat.emissiveIntensity = 0.15;
      } else {
        g.lightMat.color.setHex(0x34d399);
        g.lightMat.emissive.setHex(0x059669);
        g.lightMat.emissiveIntensity = 0.65;
      }
    }
  }

  function updateStartGantryLights(raceState, countdownSeconds = 0, goBannerTimer = 0, nextRequiredIdx = 1) {
    if (startGantryLampMats.length === 0) return;
    if (raceState === 'COUNTDOWN') {
      const litCount = Math.min(5, Math.max(1, Math.ceil(((3.0 - countdownSeconds) / 2.75) * 5)));
      for (let i = 0; i < startGantryLampMats.length; i++) {
        const m = startGantryLampMats[i];
        if (i < litCount) {
          m.color.setHex(0xff3b3b);
          m.emissive.setHex(0xef4444);
          m.emissiveIntensity = 2.6;
        } else {
          m.color.setHex(0x1e293b);
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0.0;
        }
      }
    } else if (goBannerTimer > 0) {
      for (let i = 0; i < startGantryLampMats.length; i++) {
        const m = startGantryLampMats[i];
        m.color.setHex(0x86efac);
        m.emissive.setHex(0x22c55e);
        m.emissiveIntensity = 2.8;
      }
    } else if (nextRequiredIdx === 0) {
      for (let i = 0; i < startGantryLampMats.length; i++) {
        const m = startGantryLampMats[i];
        const isGold = i % 2 === 0;
        m.color.setHex(isGold ? 0xfde047 : 0x4ade80);
        m.emissive.setHex(isGold ? 0xeab308 : 0x22c55e);
        m.emissiveIntensity = 2.1;
      }
    } else {
      for (let i = 0; i < startGantryLampMats.length; i++) {
        const m = startGantryLampMats[i];
        m.color.setHex(0xff6b2b);
        m.emissive.setHex(0xd9480f);
        m.emissiveIntensity = 0.9;
      }
    }
  }

  return {
    group,
    updateCheckpointVisuals,
    updateStartGantryLights
  };
}

/**
 * Releases module-scoped procedural CanvasTextures on WebGL context loss or app teardown (`D-04`).
 */
export function disposeProceduralCaches() {
  const singles = [cachedCurbTex, cachedChevronTex, cachedCheckerTex, cachedGridBoxTex, cachedTownGateTex, cachedCrosswalkTex];
  for (const tex of singles) {
    tex?.dispose();
  }
  cachedCurbTex = null;
  cachedChevronTex = null;
  cachedCheckerTex = null;
  cachedGridBoxTex = null;
  cachedTownGateTex = null;
  cachedCrosswalkTex = null;

  for (const map of [cachedStartBannerTex, cachedFinishBannerTex, cachedSidePennantTex, cachedBrakeBoardTex, cachedSectorBannerTex]) {
    if (map instanceof Map) {
      for (const tex of map.values()) tex?.dispose();
      map.clear();
    }
  }
  cachedStartBannerTex = null;
  cachedFinishBannerTex = null;
  cachedSidePennantTex = null;
}
