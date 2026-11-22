import * as THREE from 'three';

const _quat = new THREE.Quaternion();
const _upY = new THREE.Vector3(0, 1, 0);
const _dummy = new THREE.Object3D();

function setYawQuatFromTangent(quat, flatTangent) {
  const yaw = Math.atan2(-flatTangent.x, -flatTangent.z);
  return quat.setFromAxisAngle(_upY, yaw);
}

let cachedCurbTex = null;
let cachedChevronTex = null;
let cachedCheckerTex = null;
let cachedStartBannerTex = null;
let cachedFinishBannerTex = null;

function getGantryBannerTexture(isFinish) {
  if (isFinish && cachedFinishBannerTex) return cachedFinishBannerTex;
  if (!isFinish && cachedStartBannerTex) return cachedStartBannerTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  // Deep carbon backdrop with checkered ends
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  const sq = 16;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 64; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#f8fafc' : '#111827';
      ctx.fillRect(x, y, sq, sq);
      ctx.fillRect(512 - 64 + x, y, sq, sq);
    }
  }
  // Accent horizontal trim bars
  ctx.fillStyle = isFinish ? '#facc15' : '#ff5a1f';
  ctx.fillRect(64, 0, 384, 14);
  ctx.fillRect(64, 114, 384, 14);
  // Crisp motorsport typography
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isFinish ? 'FINISH' : 'HORIZON', 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (isFinish) cachedFinishBannerTex = tex;
  else cachedStartBannerTex = tex;
  return tex;
}

function getCurbTexture() {
  if (cachedCurbTex) return cachedCurbTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 64, 64, 64);
  // Subtle wear/edge shadow
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 6, 128);
  ctx.fillRect(58, 0, 6, 128);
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
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#111827';
  // Bold chevron arrow pointing right (flip X for left turns)
  ctx.beginPath();
  ctx.moveTo(48, 0);
  ctx.lineTo(132, 0);
  ctx.lineTo(212, 64);
  ctx.lineTo(132, 128);
  ctx.lineTo(48, 128);
  ctx.lineTo(128, 64);
  ctx.closePath();
  ctx.fill();
  // Crisp dark border
  ctx.strokeStyle = '#111827';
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
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#f8fafc' : '#111827';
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
 * Builds the complete textured PBR road ribbon, shoulders/sidewalks, red/white apex curbs,
 * continuous Armco guardrails, bold chevron signs, and checkered start/finish lines
 * strictly from a single `sampledTrack`.
 */
export function buildTrackMeshes(sampledTrack, assetManager) {
  const group = new THREE.Group();
  group.name = 'TrackMeshGroup';

  const samples = sampledTrack.samples;
  const isLoop = sampledTrack.isLoop;
  const N = samples.length;
  const segCount = isLoop ? N : N - 1;

  // Prepare repeated cloned textures with appropriate UV repeat
  function getTex(key, repeatX = 1, repeatY = 1) {
    const src = assetManager?.getTexture(key);
    if (!src) return null;
    const t = src.clone();
    t.needsUpdate = true;
    t.repeat.set(repeatX, repeatY);
    return t;
  }

  // 1. ASPHALT RIBBON + EDGE LINES + SHOULDERS/CURBS + CONTINUOUS GUARDRAILS
  const asphaltPos = [];
  const asphaltNorm = [];
  const asphaltUv = [];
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

  const curbPos = [];
  const curbNorm = [];
  const curbUv = [];
  const curbIdx = [];

  // Continuous guardrail extruded ribbon (left & right)
  const railPos = [];
  const railNorm = [];
  const railIdx = [];

  const roadLift = 0.04;
  const edgeLift = 0.055;
  const skirtDrop = -0.35;
  const sidewalkHeight = 0.19;
  const sidewalkWidth = 3.2;

  // Build N+1 rings for closed loop so UVs wrap seamlessly without a backwards jump!
  const ringCount = isLoop ? N + 1 : N;

  for (let i = 0; i < ringCount; i++) {
    const s = samples[i % N];
    const dist = i === N ? sampledTrack.totalLengthMeters : s.distanceMeters;
    const halfW = s.widthMeters * 0.5;
    const shW = s.shoulderWidthMeters;
    const r = s.right;
    const u = s.up;
    const p = s.position;

    // Left/Right road edge points (3D banked!)
    const lx = p.x - r.x * halfW + u.x * roadLift;
    const ly = p.y - r.y * halfW + u.y * roadLift;
    const lz = p.z - r.z * halfW + u.z * roadLift;

    const rx = p.x + r.x * halfW + u.x * roadLift;
    const ry = p.y + r.y * halfW + u.y * roadLift;
    const rz = p.z + r.z * halfW + u.z * roadLift;

    // Asphalt (1 tile = 10 m longitudinal, 2 tiles across)
    asphaltPos.push(lx, ly, lz, rx, ry, rz);
    asphaltNorm.push(u.x, u.y, u.z, u.x, u.y, u.z);
    asphaltUv.push(0, dist / 9.0, 1.4, dist / 9.0);

    // Edge Lines (left & right crisp white stripes)
    const eOff1 = halfW - 0.14;
    const eOff2 = halfW - 0.34;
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

    // Countryside/Mountain Gravel Shoulders (tucked deep into terrain)
    const shOut = halfW + shW;
    shoulderPos.push(
      p.x - r.x * shOut + u.x * skirtDrop,
      p.y - r.y * shOut + u.y * skirtDrop,
      p.z - r.z * shOut + u.z * skirtDrop,
      lx - u.x * 0.005,
      ly - u.y * 0.005,
      lz - u.z * 0.005,
      rx - u.x * 0.005,
      ry - u.y * 0.005,
      rz - u.z * 0.005,
      p.x + r.x * shOut + u.x * skirtDrop,
      p.y + r.y * shOut + u.y * skirtDrop,
      p.z + r.z * shOut + u.z * skirtDrop
    );
    shoulderNorm.push(u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z);
    shoulderUv.push(0, dist / 6, 1, dist / 6, 0, dist / 6, 1, dist / 6);

    // Town Raised Concrete Sidewalks (6 verts per ring: left outer skirt, left top outer, left top inner, right top inner, right top outer, right outer skirt)
    const swOut = halfW + sidewalkWidth;
    sidewalkPos.push(
      p.x - r.x * swOut + u.x * skirtDrop,
      p.y - r.y * swOut + u.y * skirtDrop,
      p.z - r.z * swOut + u.z * skirtDrop,
      p.x - r.x * swOut + u.x * sidewalkHeight,
      p.y - r.y * swOut + u.y * sidewalkHeight,
      p.z - r.z * swOut + u.z * sidewalkHeight,
      p.x - r.x * halfW + u.x * sidewalkHeight,
      p.y - r.y * halfW + u.y * sidewalkHeight,
      p.z - r.z * halfW + u.z * sidewalkHeight,
      p.x + r.x * halfW + u.x * sidewalkHeight,
      p.y + r.y * halfW + u.y * sidewalkHeight,
      p.z + r.z * halfW + u.z * sidewalkHeight,
      p.x + r.x * swOut + u.x * sidewalkHeight,
      p.y + r.y * swOut + u.y * sidewalkHeight,
      p.z + r.z * swOut + u.z * sidewalkHeight,
      p.x + r.x * swOut + u.x * skirtDrop,
      p.y + r.y * swOut + u.y * skirtDrop,
      p.z + r.z * swOut + u.z * skirtDrop
    );
    sidewalkNorm.push(
      -r.x, -r.y, -r.z,
      u.x, u.y, u.z,
      u.x, u.y, u.z,
      u.x, u.y, u.z,
      u.x, u.y, u.z,
      r.x, r.y, r.z
    );
    sidewalkUv.push(
      0, dist / 4,
      0.2, dist / 4,
      1.0, dist / 4,
      0.0, dist / 4,
      0.8, dist / 4,
      1.0, dist / 4
    );

    // Red/White Apex Curbs (1.1 m wide sloped rumble strips on both edges, selectively indexed on turns)
    const curbW = 1.05;
    const curbLift = 0.11;
    curbPos.push(
      p.x - r.x * (halfW + curbW) + u.x * (roadLift - 0.02),
      p.y - r.y * (halfW + curbW) + u.y * (roadLift - 0.02),
      p.z - r.z * (halfW + curbW) + u.z * (roadLift - 0.02),
      p.x - r.x * (halfW - 0.15) + u.x * curbLift,
      p.y - r.y * (halfW - 0.15) + u.y * curbLift,
      p.z - r.z * (halfW - 0.15) + u.z * curbLift,
      p.x + r.x * (halfW - 0.15) + u.x * curbLift,
      p.y + r.y * (halfW - 0.15) + u.y * curbLift,
      p.z + r.z * (halfW - 0.15) + u.z * curbLift,
      p.x + r.x * (halfW + curbW) + u.x * (roadLift - 0.02),
      p.y + r.y * (halfW + curbW) + u.y * (roadLift - 0.02),
      p.z + r.z * (halfW + curbW) + u.z * (roadLift - 0.02)
    );
    curbNorm.push(u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z, u.x, u.y, u.z);
    curbUv.push(0, dist / 2.6, 1, dist / 2.6, 0, dist / 2.6, 1, dist / 2.6);

    // Continuous Armco Guardrail (4 verts per side: bottom-inner, top-inner, top-outer, bottom-outer)
    const railLat = halfW + s.boundaryOffsetMeters + 0.15;
    const railBot = 0.32;
    const railTop = 0.72;
    const railThick = 0.16;

    // Left rail (indices 0..3) and Right rail (indices 4..7) -> 8 verts per ring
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
      railNorm.push(
        inNx, inNy, inNz,
        u.x, u.y, u.z,
        -inNx, -inNy, -inNz,
        -inNx, -inNy, -inNz
      );
    }

    if (i < segCount) {
      const a = i * 2;
      asphaltIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);

      const e = i * 4;
      edgeIdx.push(e, e + 1, e + 4, e + 1, e + 5, e + 4);
      edgeIdx.push(e + 2, e + 3, e + 6, e + 3, e + 7, e + 6);

      if (s.zone === 'town') {
        const sw = i * 6;
        sidewalkIdx.push(sw, sw + 1, sw + 6, sw + 1, sw + 7, sw + 6);
        sidewalkIdx.push(sw + 1, sw + 2, sw + 7, sw + 2, sw + 8, sw + 7);
        sidewalkIdx.push(sw + 3, sw + 4, sw + 9, sw + 4, sw + 10, sw + 9);
        sidewalkIdx.push(sw + 4, sw + 5, sw + 10, sw + 5, sw + 11, sw + 10);
      } else {
        const sh = i * 4;
        shoulderIdx.push(sh, sh + 1, sh + 4, sh + 1, sh + 5, sh + 4);
        shoulderIdx.push(sh + 2, sh + 3, sh + 6, sh + 3, sh + 7, sh + 6);
      }

      // Red/white racing curbs on turns (both inside apex AND outside exit if curvature is strong)
      if (s.curbSide !== 0) {
        const cb = i * 4;
        if (s.curbSide === -1 || Math.abs(s.curvature) > 0.011) {
          curbIdx.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
        }
        if (s.curbSide === 1 || Math.abs(s.curvature) > 0.011) {
          curbIdx.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
        }
      }

      // Continuous Armco guardrail on mountain/countryside bends (and town barriers)
      const rb = i * 8;
      // Left rail (inner face, top face, outer face)
      railIdx.push(rb + 0, rb + 8, rb + 1, rb + 1, rb + 8, rb + 9);
      railIdx.push(rb + 1, rb + 9, rb + 2, rb + 2, rb + 9, rb + 10);
      railIdx.push(rb + 2, rb + 10, rb + 3, rb + 3, rb + 10, rb + 11);
      // Right rail (inner face, top face, outer face)
      railIdx.push(rb + 4, rb + 5, rb + 12, rb + 5, rb + 13, rb + 12);
      railIdx.push(rb + 5, rb + 6, rb + 13, rb + 6, rb + 14, rb + 13);
      railIdx.push(rb + 6, rb + 7, rb + 14, rb + 7, rb + 15, rb + 14);
    }
  }

  // Create Asphalt Mesh
  const asphaltGeo = new THREE.BufferGeometry();
  asphaltGeo.setAttribute('position', new THREE.Float32BufferAttribute(asphaltPos, 3));
  asphaltGeo.setAttribute('normal', new THREE.Float32BufferAttribute(asphaltNorm, 3));
  asphaltGeo.setAttribute('uv', new THREE.Float32BufferAttribute(asphaltUv, 2));
  asphaltGeo.setIndex(asphaltIdx);
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x9aa3b2,
    map: getTex('asphalt-diff'),
    normalMap: getTex('asphalt-nor'),
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: getTex('asphalt-rough'),
    roughness: 0.88,
    metalness: 0.05
  });
  const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphaltMesh.receiveShadow = true;
  asphaltMesh.name = 'TrackAsphaltMesh';
  group.add(asphaltMesh);

  // Edge Lines Mesh
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePos, 3));
  edgeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(edgeNorm, 3));
  edgeGeo.setIndex(edgeIdx);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
  edgeMesh.receiveShadow = true;
  group.add(edgeMesh);

  // Countryside/Mountain Gravel Shoulders
  if (shoulderIdx.length > 0) {
    const shGeo = new THREE.BufferGeometry();
    shGeo.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPos, 3));
    shGeo.setAttribute('normal', new THREE.Float32BufferAttribute(shoulderNorm, 3));
    shGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shoulderUv, 2));
    shGeo.setIndex(shoulderIdx);
    const shMat = new THREE.MeshStandardMaterial({
      color: 0xb5a689,
      map: getTex('concrete-diff'),
      normalMap: getTex('concrete-nor'),
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.94,
      metalness: 0.02
    });
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.receiveShadow = true;
    group.add(shMesh);
  }

  // Town Concrete Sidewalks
  if (sidewalkIdx.length > 0) {
    const swGeo = new THREE.BufferGeometry();
    swGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidewalkPos, 3));
    swGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sidewalkNorm, 3));
    swGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sidewalkUv, 2));
    swGeo.setIndex(sidewalkIdx);
    const swMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6de,
      map: getTex('concrete-diff'),
      normalMap: getTex('concrete-nor'),
      roughnessMap: getTex('concrete-rough'),
      roughness: 0.85,
      metalness: 0.04
    });
    const swMesh = new THREE.Mesh(swGeo, swMat);
    swMesh.receiveShadow = true;
    group.add(swMesh);
  }

  // Red & White Apex Racing Curbs
  if (curbIdx.length > 0) {
    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNorm, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
    curbGeo.setIndex(curbIdx);
    const curbMat = new THREE.MeshStandardMaterial({
      map: getCurbTexture(),
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  // Continuous Metallic Armco Guardrail Ribbon + Instanced Posts
  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
  railGeo.setAttribute('normal', new THREE.Float32BufferAttribute(railNorm, 3));
  railGeo.setIndex(railIdx);
  railGeo.computeVertexNormals();
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ed,
    metalness: 0.58,
    roughness: 0.34
  });
  const railMesh = new THREE.Mesh(railGeo, railMat);
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  group.add(railMesh);

  // Guardrail vertical support posts (InstancedMesh)
  const postStep = 3;
  const postCount = Math.ceil(N / postStep) * 2;
  const postGeo = new THREE.BoxGeometry(0.14, 0.95, 0.14);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.45,
    roughness: 0.55
  });
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postCount);
  let pIdx = 0;
  for (let i = 0; i < N; i += postStep) {
    const s = samples[i];
    const railLat = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 0.25;
    setYawQuatFromTangent(_quat, s.flatTangent);
    for (const side of [-1, 1]) {
      _dummy.position.copy(s.position).addScaledVector(s.right, side * railLat);
      _dummy.position.y += 0.28;
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      postInst.setMatrixAt(pIdx++, _dummy.matrix);
    }
  }
  postInst.count = pIdx;
  postInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);

  // 2. INSTANCED CENTERLINE DASHES
  const dashStep = 4;
  const dashCount = Math.ceil(N / dashStep);
  const dashGeo = new THREE.PlaneGeometry(0.2, 2.8);
  dashGeo.rotateX(-Math.PI * 0.5);
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  let dIdx = 0;
  for (let i = 0; i < N; i += dashStep) {
    const s = samples[i];
    _dummy.position.copy(s.position).addScaledVector(s.up, 0.06);
    _dummy.lookAt(
      _dummy.position.x + s.tangent.x,
      _dummy.position.y + s.tangent.y,
      _dummy.position.z + s.tangent.z
    );
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    dashInst.setMatrixAt(dIdx++, _dummy.matrix);
  }
  dashInst.count = dIdx;
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(dashInst);

  // 3. BOLD TEXTURED CHEVRON WARNING SIGNS ON SHARP CORNERS (Left & Right variants)
  const chevSamples = samples.filter((s, idx) => idx % 6 === 0 && Math.abs(s.curvature) > 0.0085);
  if (chevSamples.length > 0) {
    const chevTex = getChevronTexture();
    const chevGeo = new THREE.BoxGeometry(1.5, 0.85, 0.08);
    const chevMat = new THREE.MeshStandardMaterial({
      map: chevTex,
      roughness: 0.35,
      metalness: 0.1
    });
    const chevInst = new THREE.InstancedMesh(chevGeo, chevMat, chevSamples.length);

    const signPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6);
    const signPostInst = new THREE.InstancedMesh(signPostGeo, postMat, chevSamples.length);

    chevSamples.forEach((s, idx) => {
      // Outside of the turn: curv > 0 (left turn) => outside is +right; curv < 0 (right turn) => outside is -right
      const outSign = s.curvature > 0 ? 1 : -1;
      const lat = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 0.85;
      _dummy.position.copy(s.position).addScaledVector(s.right, outSign * lat);
      _dummy.position.y += 1.45;
      // Face oncoming driver (-tangent) with slight inward angle
      setYawQuatFromTangent(_quat, s.flatTangent);
      _dummy.quaternion.copy(_quat);
      // Flip board horizontally if turning left so chevron points left!
      _dummy.scale.set(s.curvature > 0 ? -1 : 1, 1, 1);
      _dummy.updateMatrix();
      chevInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.y -= 0.72;
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      signPostInst.setMatrixAt(idx, _dummy.matrix);
    });
    chevInst.instanceMatrix.needsUpdate = true;
    signPostInst.instanceMatrix.needsUpdate = true;
    group.add(chevInst);
    group.add(signPostInst);
  }

  // 4. CHECKERED START & FINISH STRIPES + MOTORSPORT TRUSS GANTRY
  const checkpointGates = [];
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.32
  });
  const trussAccentMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.5,
    roughness: 0.35
  });

  sampledTrack.checkpoints.forEach((cp) => {
    const s = sampledTrack.getSampleAtDistance(cp.distanceMeters);

    if (cp.isStart || cp.isFinish) {
      // Checkered line painted onto asphalt
      const stripeGeo = new THREE.PlaneGeometry(s.widthMeters - 0.6, 2.6);
      stripeGeo.rotateX(-Math.PI * 0.5);
      const stripeMat = new THREE.MeshStandardMaterial({
        map: getCheckerTexture(),
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3
      });
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.copy(s.position).addScaledVector(s.up, 0.068);
      stripe.lookAt(
        stripe.position.x + s.tangent.x,
        stripe.position.y + s.tangent.y,
        stripe.position.z + s.tangent.z
      );
      group.add(stripe);

      // Detailed Motorsport Steel Truss Gantry with Banner & Overhead Race Lights
      const archHolder = new THREE.Group();
      archHolder.position.copy(s.position);
      setYawQuatFromTangent(_quat, s.flatTangent);
      archHolder.quaternion.copy(_quat);

      const hw = s.widthMeters * 0.5 + 2.3;
      const gantryH = 6.8;

      // Twin steel columns + concrete footings on each side
      for (const side of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.4), trussAccentMat);
        foot.position.set(side * hw, 0.4, 0);
        foot.castShadow = true;
        foot.receiveShadow = true;

        const colA = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, gantryH, 8), trussMat);
        colA.position.set(side * hw, gantryH * 0.5, -0.35);
        colA.castShadow = true;

        const colB = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, gantryH, 8), trussMat);
        colB.position.set(side * hw, gantryH * 0.5, 0.35);
        colB.castShadow = true;

        archHolder.add(foot, colA, colB);
      }

      // Main overhead bridge box with crisp HORIZON / FINISH banner texture
      const spanW = hw * 2 + 1.0;
      const bannerTex = getGantryBannerTexture(cp.isFinish && !cp.isStart);
      const bannerFaceMat = new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.4,
        metalness: 0.1
      });
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(spanW, 1.55, 0.9),
        [trussMat, trussMat, trussMat, trussMat, bannerFaceMat, bannerFaceMat]
      );
      beam.position.set(0, gantryH - 0.5, 0);
      beam.castShadow = true;
      archHolder.add(beam);

      // 5 glowing overhead motorsport gantry signal lights (bloom subtly in PostFX!)
      const podMat = new THREE.MeshStandardMaterial({
        color: cp.isFinish && !cp.isStart ? 0xfacc15 : 0xff5a1f,
        emissive: cp.isFinish && !cp.isStart ? 0xf59e0b : 0xff4500,
        emissiveIntensity: 1.8,
        roughness: 0.2
      });
      for (let k = -2; k <= 2; k++) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.2), podMat);
        pod.position.set(k * 1.45, gantryH - 1.52, 0.45);
        archHolder.add(pod);
      }

      group.add(archHolder);
    } else {
      // Sleek subtle roadside sector pylons (NO ugly cyan floating debug blocks!)
      const pylonGroup = new THREE.Group();
      pylonGroup.position.copy(s.position);
      setYawQuatFromTangent(_quat, s.flatTangent);
      pylonGroup.quaternion.copy(_quat);

      const hw = s.widthMeters * 0.5 + s.boundaryOffsetMeters + 0.6;
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 });
      const lightMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.4,
        roughness: 0.2
      });

      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.4, 8), baseMat);
        post.position.set(side * hw, 1.7, 0);
        post.castShadow = true;
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.9, 0.26), lightMat);
        beacon.position.set(side * hw, 3.6, 0);
        pylonGroup.add(post, beacon);
      }
      checkpointGates.push({ orderIndex: cp.orderIndex, lightMat });
      group.add(pylonGroup);
    }
  });

  function updateCheckpointVisuals(nextRequiredIdx) {
    for (const g of checkpointGates) {
      if (g.orderIndex === nextRequiredIdx) {
        g.lightMat.color.setHex(0x38bdf8);
        g.lightMat.emissive.setHex(0x00e5ff);
        g.lightMat.emissiveIntensity = 2.2; // Blooms nicely in PostFX!
      } else if (g.orderIndex < nextRequiredIdx) {
        g.lightMat.color.setHex(0x475569);
        g.lightMat.emissive.setHex(0x1e293b);
        g.lightMat.emissiveIntensity = 0.2;
      } else {
        g.lightMat.color.setHex(0x34d399);
        g.lightMat.emissive.setHex(0x059669);
        g.lightMat.emissiveIntensity = 0.85;
      }
    }
  }

  return {
    group,
    updateCheckpointVisuals
  };
}
