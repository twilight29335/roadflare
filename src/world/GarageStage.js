import * as THREE from 'three';

function createBackWallSignTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#090f1d');
  grad.addColorStop(0.5, '#111c33');
  grad.addColorStop(1, '#090f1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Architectural vertical louver slats
  ctx.fillStyle = 'rgba(255,255,255,0.038)';
  for (let x = 0; x < 1024; x += 20) {
    ctx.fillRect(x, 0, 8, 256);
  }

  // Dual accent bars
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(110, 38, 804, 6);
  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(220, 212, 584, 4);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 92px "Russo One", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROADFLARE', 512, 110);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 25px "Barlow Condensed", sans-serif';
  ctx.fillText('COUNTY ROAD RACING  ·  GARAGE & SHOWROOM', 512, 176);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTurntableCompassTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1624';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle diagonal carbon weave hatch
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  for (let i = -512; i < 1024; i += 12) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
  }

  // Precision radial degree ticks near outer bevel
  ctx.save();
  ctx.translate(256, 256);
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const r1 = isMajor ? 216 : 228;
    const r2 = 242;
    ctx.strokeStyle = isMajor ? 'rgba(0, 229, 255, 0.65)' : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * r1, Math.sin(rad) * r1);
    ctx.lineTo(Math.cos(rad) * r2, Math.sin(rad) * r2);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTelemetryBoardTexture(sideLabel) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#070d19';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#00e5ff';
  ctx.font = '700 21px "Barlow Condensed", sans-serif';
  ctx.fillText(sideLabel, 28, 40);

  // Subtle grid + torque curve
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let y = 64; y <= 216; y += 38) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(484, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, 206);
  ctx.bezierCurveTo(140, 180, 250, 74, 484, 88);
  ctx.stroke();

  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, 212);
  ctx.bezierCurveTo(160, 130, 310, 96, 484, 68);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Architectural Showroom Pavilion for Main Menu & Garage:
 * - High-gloss wet-epoxy dark architectural floor blended into studio fog
 * - Carbon-weave precision degree compass turntable collar with dual amber/cyan LED underglow
 * - Sweeping steel portal ribs, overhead studio light arches & subtle volumetric spotlight cones
 * - Backlit slatted pavilion feature wall + pit telemetry monitors, tire stacks & tool cabinets
 */
export function createGarageStage({ assetManager } = {}) {
  const group = new THREE.Group();
  group.name = 'GarageShowroomStage';

  const concreteDiffSrc = assetManager?.getTexture('concrete-diff');
  const concreteNorSrc = assetManager?.getTexture('concrete-nor');
  const concreteRoughSrc = assetManager?.getTexture('concrete-rough');

  const cloneRepeat = (src, rx, ry) => {
    if (!src) return null;
    const t = src.clone();
    t.userData.ownedByScene = true;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  };

  // 1. Satin-Epoxy Architectural Studio Floor (74m radius -> subtle reflections without harsh glare)
  const floorGeo = new THREE.CircleGeometry(74, 64);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b111d,
    map: cloneRepeat(concreteDiffSrc, 20, 20),
    normalMap: cloneRepeat(concreteNorSrc, 20, 20),
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: cloneRepeat(concreteRoughSrc, 20, 20),
    roughness: 0.44,
    metalness: 0.22
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.14;
  floor.receiveShadow = true;
  group.add(floor);

  // Outer Concentric Brushed-Steel Floor Inlays
  const ringDeckMat = new THREE.MeshStandardMaterial({
    color: 0x2a3954,
    roughness: 0.20,
    metalness: 0.78
  });
  for (const r of [5.4, 8.6, 12.8]) {
    const rGeo = new THREE.RingGeometry(r - 0.045, r + 0.045, 72);
    rGeo.rotateX(-Math.PI * 0.5);
    const rMesh = new THREE.Mesh(rGeo, ringDeckMat);
    rMesh.position.y = -0.132;
    group.add(rMesh);
  }

  // 2. Multi-Tiered Carbon & Steel Turntable Plinth with Animated Degree Compass Ring
  const collarGeo = new THREE.CylinderGeometry(4.22, 4.56, 0.12, 72);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x253249,
    roughness: 0.22,
    metalness: 0.82
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.y = -0.08;
  collar.receiveShadow = true;
  group.add(collar);

  const compassTex = createTurntableCompassTexture();
  const plinthGeo = new THREE.CylinderGeometry(3.92, 4.04, 0.14, 72);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: compassTex ? 0xffffff : 0x151d2c,
    map: compassTex || null,
    roughness: 0.30,
    metalness: 0.52
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -0.065;
  plinth.receiveShadow = true;
  group.add(plinth);

  const innerRingGeo = new THREE.TorusGeometry(3.94, 0.036, 10, 72);
  innerRingGeo.rotateX(Math.PI * 0.5);
  const innerRingMat = new THREE.MeshStandardMaterial({
    color: 0xff6a2b,
    emissive: 0xff5a1f,
    emissiveIntensity: 2.25,
    roughness: 0.16
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = 0.008;
  group.add(innerRing);

  const outerRingGeo = new THREE.TorusGeometry(4.54, 0.024, 8, 72);
  outerRingGeo.rotateX(Math.PI * 0.5);
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.55,
    roughness: 0.2
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.position.y = -0.11;
  group.add(outerRing);

  // 3. Architectural Pavilion Ribs & Vertical LED Light Coves
  const ribSteelMat = new THREE.MeshStandardMaterial({
    color: 0x172133,
    metalness: 0.76,
    roughness: 0.28
  });
  const warmLedMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xff7b38,
    emissiveIntensity: 1.85,
    roughness: 0.15
  });
  const coolLedMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.65,
    roughness: 0.15
  });

  const ribCount = 12;
  const pavilionRadius = 17.8;
  for (let i = 0; i < ribCount; i++) {
    const ang = (i / ribCount) * Math.PI * 2;
    const ribHolder = new THREE.Group();
    ribHolder.rotation.y = ang;

    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.4, 0.95), ribSteelMat);
    col.position.set(0, 4.06, -pavilionRadius);

    const cant = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 6.4), ribSteelMat);
    cant.position.set(0, 8.05, -(pavilionRadius - 3.0));
    cant.rotation.x = 0.12;

    const ledMat = i % 2 === 0 ? warmLedMat : coolLedMat;
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.6, 0.14), ledMat);
    led.position.set(0, 3.6, -(pavilionRadius - 0.5));

    ribHolder.add(col, cant, led);
    group.add(ribHolder);
  }

  // Overhead Circular Mezzanine Halo & Softbox Light Bank + Subtle Studio Light Cones
  const haloRingGeo = new THREE.TorusGeometry(10.6, 0.22, 10, 64);
  haloRingGeo.rotateX(Math.PI * 0.5);
  const haloRing = new THREE.Mesh(haloRingGeo, ribSteelMat);
  haloRing.position.y = 8.45;
  group.add(haloRing);

  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.5,
    roughness: 0.1
  });
  for (const offsetX of [-2.8, 0, 2.8]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 8.4), stripMat);
    strip.position.set(offsetX, 7.35, 0);
    group.add(strip);
  }

  // Subtle translucent studio light cones framing the turntable
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.036,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const mainSpotCone = new THREE.Mesh(new THREE.ConeGeometry(4.8, 7.4, 28, 1, true), coneMat);
  mainSpotCone.position.set(0, 3.65, 0);
  group.add(mainSpotCone);

  // 4. Curved Slatted Feature Backdrop Wall + Pit Telemetry Displays & Props
  const wallSignTex = createBackWallSignTexture();
  if (wallSignTex) {
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallSignTex,
      roughness: 0.36,
      metalness: 0.28
    });
    const wallGroup = new THREE.Group();
    wallGroup.position.set(-4.2, 2.45, 14.5);
    wallGroup.rotation.y = Math.PI - 0.36;
    const wallBacking = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.3, 0.35), ribSteelMat);
    const wallBoard = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 2.7), wallMat);
    wallBoard.position.z = 0.20;
    wallGroup.add(wallBacking, wallBoard);
    group.add(wallGroup);
  }

  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.52, roughness: 0.32 });
  const drawerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.68, roughness: 0.32 });
  const chromeTrimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
  const slickTireMat = new THREE.MeshStandardMaterial({ color: 0x171c26, roughness: 0.78, metalness: 0.08 });

  for (const side of [-1, 1]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 0.9), cabinetMat);
    cab.position.set(side * 7.6, 0.54, -11.8);
    cab.rotation.y = side * -0.35;
    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.08, 0.95), drawerMat);
    topPlate.position.set(side * 7.6, 1.24, -11.8);
    topPlate.rotation.y = side * -0.35;
    group.add(cab, topPlate);

    // Recessed drawer faces & brushed aluminum drawer pulls
    for (let d = 0; d < 4; d++) {
      const pull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.045, 0.06), chromeTrimMat);
      const dy = 0.22 + d * 0.27;
      const rot = side * -0.35;
      pull.position.set(side * 7.6 + Math.sin(rot) * 0.47, dy, -11.8 + Math.cos(rot) * 0.47);
      pull.rotation.y = rot;
      group.add(pull);
    }

    // Dyno / Aero Telemetry Monitor above pit cabinet
    const monTex = createTelemetryBoardTexture(side < 0 ? 'DYNO TORQUE & POWER CURVE' : 'AERO DOWNFORCE BALANCE');
    if (monTex) {
      const monMat = new THREE.MeshStandardMaterial({
        map: monTex,
        emissive: 0x1e3a5f,
        emissiveMap: monTex,
        emissiveIntensity: 0.55,
        roughness: 0.25
      });
      const monFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.22, 0.10), ribSteelMat);
      monFrame.position.set(side * 7.6, 2.35, -12.05);
      monFrame.rotation.y = side * -0.35;
      const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.08), monMat);
      monScreen.position.set(0, 0, 0.06);
      monFrame.add(monScreen);
      group.add(monFrame);
    }

    for (let s = 0; s < 4; s++) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.30, 18), slickTireMat);
      tire.position.set(side * 9.5, 0.02 + s * 0.31, -10.6);
      const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.31, 12), chromeTrimMat);
      wheelHub.position.set(side * 9.5, 0.02 + s * 0.31, -10.6);
      group.add(tire, wheelHub);
    }
  }

  // 5. Balanced Three-Point Studio Accent Lights
  const rimLight = new THREE.PointLight(0x7dd3fc, 6.8, 28, 1.8);
  rimLight.position.set(-7.5, 6.2, -7.5);
  group.add(rimLight);

  const warmKey = new THREE.PointLight(0xffcfa8, 8.8, 28, 1.8);
  warmKey.position.set(7.0, 5.8, 6.5);
  group.add(warmKey);

  const backWash = new THREE.PointLight(0xff6b2b, 5.8, 22, 1.9);
  backWash.position.set(0, 4.2, -12.0);
  group.add(backWash);

  const turntableMount = new THREE.Group();
  turntableMount.name = 'GarageTurntableMount';

  // Consolidate static showroom architecture (12 portal ribs, rings, cabinets & tire stacks) by material
  // while preserving dynamic animated `plinth`, `innerRing`, and `turntableMount`.
  {
    group.updateMatrixWorld(true);
    const keepSeparate = new Set([floor, plinth, innerRing, outerRing, mainSpotCone]);
    const invRoot = group.matrixWorld.clone().invert();
    const m4 = new THREE.Matrix4();
    const buckets = new Map();

    group.traverse((ch) => {
      if (!ch.isMesh || keepSeparate.has(ch) || !ch.geometry || Array.isArray(ch.material)) return;
      let list = buckets.get(ch.material);
      if (!list) {
        list = [];
        buckets.set(ch.material, list);
      }
      m4.multiplyMatrices(invRoot, ch.matrixWorld);
      list.push({ mesh: ch, matrix: m4.clone(), recv: ch.receiveShadow });
    });

    const removedGeos = new Set();
    for (const [mat, items] of buckets.entries()) {
      if (items.length < 2) continue;
      const positions = [];
      const normals = [];
      const uvs = [];
      const indices = [];
      let vOff = 0;
      let recv = false;
      for (const it of items) {
        recv = recv || it.recv;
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
          for (let i = 0; i < g.index.count; i++) indices.push(g.index.getX(i) + vOff);
        } else {
          for (let i = 0; i < pos.count; i++) indices.push(vOff + i);
        }
        vOff += pos.count;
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
      const merged = new THREE.Mesh(mg, mat);
      merged.receiveShadow = recv;
      group.add(merged);
    }
    if (removedGeos.size > 0) {
      const keptGeos = new Set();
      group.traverse((ch) => {
        if (ch.isMesh && ch.geometry) keptGeos.add(ch.geometry);
      });
      for (const geo of removedGeos) {
        if (!keptGeos.has(geo)) geo.dispose();
      }
    }
  }

  group.add(turntableMount);

  // Keep the tire pad stationary so wheels never slide over a spinning floor;
  // gently animate the outer neon compass ring & glowing accents instead
  let stageClock = 0;
  function update(dt) {
    stageClock += dt;
    outerRing.rotation.y = stageClock * 0.14;
    innerRingMat.emissiveIntensity = 2.05 + Math.sin(stageClock * 2.2) * 0.32;
    outerRingMat.emissiveIntensity = 1.45 + Math.cos(stageClock * 1.8) * 0.25;
  }

  return {
    group,
    turntableMount,
    update
  };
}
