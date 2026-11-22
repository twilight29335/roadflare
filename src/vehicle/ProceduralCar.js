import * as THREE from 'three';

/**
 * Canonical Livery Presets for the Player and 2 AI Rivals.
 */
export const CAR_LIVERIES = {
  player: {
    id: 'player',
    name: 'Apex GT (Player)',
    bodyColor: 0xe62e3d,       // Vibrant Crimson Red
    stripeColor: 0xffffff,     // Crisp White center stripe
    accentColor: 0x151922,     // Carbon Dark Graphite
    caliperColor: 0xffcc00,    // Racing Gold calipers
    rimColor: 0xd8dee9         // Brushed Silver rims
  },
  rival01: {
    id: 'rival01',
    name: 'Azure Pulse (AI Rival 01)',
    bodyColor: 0x1e66f5,       // Electric Cobalt Blue
    stripeColor: 0x00e5ff,     // Cyan racing stripe
    accentColor: 0x12161f,     // Deep Carbon
    caliperColor: 0x00e5ff,    // Cyan calipers
    rimColor: 0xe5e9f0
  },
  rival02: {
    id: 'rival02',
    name: 'Solar Vanguard (AI Rival 02)',
    bodyColor: 0xff8c1a,       // Sunburst Amber Orange
    stripeColor: 0x1a1e29,     // Matte Graphite stripe
    accentColor: 0x141720,
    caliperColor: 0xff3b30,
    rimColor: 0xcfd6e6
  }
};

let cachedContactShadowTexture = null;

/**
 * Generates and caches a soft 128x256 elliptical radial-gradient contact shadow texture.
 */
export function getContactShadowTexture() {
  if (cachedContactShadowTexture) {
    return cachedContactShadowTexture;
  }

  const width = 128;
  const height = 256;
  let canvas;
  if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.scale(1.0, 2.0);
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, width * 0.48);
    grad.addColorStop(0.0, 'rgba(8, 10, 16, 0.78)');
    grad.addColorStop(0.55, 'rgba(8, 10, 16, 0.52)');
    grad.addColorStop(0.82, 'rgba(8, 10, 16, 0.18)');
    grad.addColorStop(1.0, 'rgba(8, 10, 16, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, width * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  cachedContactShadowTexture = canvas
    ? new THREE.CanvasTexture(canvas)
    : new THREE.DataTexture(new Uint8Array([0, 0, 0, 180]), 1, 1);
  cachedContactShadowTexture.needsUpdate = true;
  return cachedContactShadowTexture;
}

/**
 * Merges an array of BufferGeometries sharing the same material into a single BufferGeometry
 * so complex multi-part vehicle bodywork and 5-spoke wheels cost minimal draw calls.
 */
function mergeSameMaterialGeometries(geometries) {
  const nonIndexedList = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVertices = 0;
  for (let i = 0; i < nonIndexedList.length; i++) {
    totalVertices += nonIndexedList[i].attributes.position.count;
  }

  const mergedPositions = new Float32Array(totalVertices * 3);
  const mergedNormals = new Float32Array(totalVertices * 3);

  let offset = 0;
  for (let i = 0; i < nonIndexedList.length; i++) {
    const g = nonIndexedList[i];
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    mergedPositions.set(pos, offset);
    mergedNormals.set(norm, offset);
    offset += pos.length;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(mergedPositions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(mergedNormals, 3));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Helper to transform a BufferGeometry in-place by rotation and translation before merging.
 */
function transformGeo(geo, { rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0 }) {
  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  if (x !== 0 || y !== 0 || z !== 0) geo.translate(x, y, z);
  return geo;
}

/**
 * Builds an extruded 2D side-profile wedge geometry centered on X with exact width and Z bounds.
 */
function createProfileExtrudeGeometry(points2D, widthMeters) {
  const shape = new THREE.Shape();
  shape.moveTo(points2D[0][0], points2D[0][1]);
  for (let i = 1; i < points2D.length; i++) {
    shape.lineTo(points2D[i][0], points2D[i][1]);
  }
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: widthMeters,
    bevelEnabled: false,
    steps: 1
  });

  const pos = extrudeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const zWorld = pos.getX(i);
    const yWorld = pos.getY(i);
    const xWorld = pos.getZ(i) - widthMeters * 0.5;
    pos.setXYZ(i, xWorld, yWorld, zWorld);
  }
  extrudeGeo.computeVertexNormals();
  extrudeGeo.computeBoundingBox();
  return extrudeGeo;
}

/**
 * Builds a single detailed 5-spoke wheel assembly centered at (0, 0, 0) using only 2 draw calls
 * (1 merged Tire+Barrel mesh + 1 merged Alloy Rim+5-Spokes+Hub mesh).
 */
function createWheelSpinGroup({
  radiusMeters,
  widthMeters,
  isLeft,
  tireMaterial,
  rimMaterial
}) {
  const wheelSpinGroup = new THREE.Group();
  wheelSpinGroup.name = isLeft ? 'WheelSpinLeft' : 'WheelSpinRight';

  // 1. Rubber tire tread cylinder
  const tireGeo = new THREE.CylinderGeometry(radiusMeters, radiusMeters, widthMeters, 24, 1);
  tireGeo.rotateZ(Math.PI * 0.5);
  const tireMesh = new THREE.Mesh(tireGeo, tireMaterial);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheelSpinGroup.add(tireMesh);

  // 2. Merged Alloy Hub + 5 Spokes (1 draw call per wheel)
  const outwardSign = isLeft ? -1 : 1;
  const faceX = outwardSign * (widthMeters * 0.5 + 0.005);
  const rimGeos = [];

  const hubGeo = new THREE.CylinderGeometry(radiusMeters * 0.22, radiusMeters * 0.22, 0.03, 12, 1);
  transformGeo(hubGeo, { rz: Math.PI * 0.5, x: faceX });
  rimGeos.push(hubGeo);

  const spokeLength = radiusMeters * 0.66;
  for (let s = 0; s < 5; s++) {
    const angle = (s / 5) * Math.PI;
    const spokeGeo = new THREE.BoxGeometry(0.022, spokeLength, 0.048);
    transformGeo(spokeGeo, { rx: angle, x: faceX });
    rimGeos.push(spokeGeo);
  }

  const mergedRimGeo = mergeSameMaterialGeometries(rimGeos);
  const rimMesh = new THREE.Mesh(mergedRimGeo, rimMaterial);
  wheelSpinGroup.add(rimMesh);

  return wheelSpinGroup;
}

/**
 * Creates the canonical stylized multi-part procedural Three.js sports car fallback.
 *
 * Canonical Metric Contract (`AGENT_RULES.md` §5, `PROJECT_BRIEF.md` §7):
 * - 1 world unit = 1 meter, World Up = +Y, Vehicle Forward = -Z
 * - Exact outer dimensions: 4.50 m Length × 1.90 m Width × 1.38 m Height, minY = 0.00 m
 * - Batched by material inside `ChassisBody` & `WheelSpin` so each vehicle uses only 16 draw calls!
 */
export function createProceduralCar(options = {}) {
  const livery = options.livery || CAR_LIVERIES.player;

  const proceduralCarRoot = new THREE.Group();
  proceduralCarRoot.name = 'ProceduralCar';

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: livery.bodyColor,
    metalness: 0.42,
    roughness: 0.28
  });

  const stripeMaterial = new THREE.MeshStandardMaterial({
    color: livery.stripeColor,
    metalness: 0.25,
    roughness: 0.35
  });

  const carbonMaterial = new THREE.MeshStandardMaterial({
    color: livery.accentColor,
    metalness: 0.2,
    roughness: 0.65
  });

  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x111a2b,
    metalness: 0.85,
    roughness: 0.12
  });

  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    metalness: 0.08,
    roughness: 0.85
  });

  const rimMaterial = new THREE.MeshStandardMaterial({
    color: livery.rimColor,
    metalness: 0.75,
    roughness: 0.22
  });

  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xf5fbff,
    emissive: 0xd8f0ff,
    emissiveIntensity: 0.85,
    roughness: 0.15
  });

  const taillightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff1e27,
    emissive: 0xff111e,
    emissiveIntensity: 0.75,
    roughness: 0.2
  });

  const nitroFlameMaterial = new THREE.MeshBasicMaterial({
    color: 0x29e3ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });

  // ============================================================================
  // 1. CHASSIS TILT GROUP (Pitches & Rolls around suspension roll center Y=0.38m)
  // ============================================================================
  const chassisTiltGroup = new THREE.Group();
  chassisTiltGroup.name = 'ChassisTiltGroup';
  const rollCenterY = 0.38;
  chassisTiltGroup.position.set(0, rollCenterY, 0);
  proceduralCarRoot.add(chassisTiltGroup);

  const chassisBody = new THREE.Group();
  chassisBody.name = 'ChassisBody';
  chassisBody.position.set(0, -rollCenterY, 0);
  chassisTiltGroup.add(chassisBody);

  // 1A. Merged Painted Bodywork (Main Wedge + Front/Rear Fenders + Roof Crown + Mirrors + Wing Endplates)
  const bodyGeos = [
    createProfileExtrudeGeometry(
      [
        [-2.22, 0.20],
        [-2.14, 0.44],
        [-1.40, 0.66],
        [-0.78, 0.78],
        [0.95, 0.84],
        [2.16, 0.80],
        [2.22, 0.46],
        [2.12, 0.24],
        [-2.12, 0.18]
      ],
      1.72
    ),
    createProfileExtrudeGeometry(
      [
        [-1.92, 0.22],
        [-1.82, 0.56],
        [-1.36, 0.72],
        [-0.86, 0.68],
        [-0.76, 0.22]
      ],
      1.90
    ),
    createProfileExtrudeGeometry(
      [
        [0.52, 0.22],
        [0.75, 0.74],
        [1.36, 0.84],
        [1.98, 0.76],
        [2.12, 0.26]
      ],
      1.90
    ),
    createProfileExtrudeGeometry(
      [
        [-0.22, 1.31],
        [-0.08, 1.38],
        [0.36, 1.38],
        [0.95, 1.12],
        [0.90, 1.06],
        [-0.18, 1.27]
      ],
      0.96
    ),
    transformGeo(new THREE.BoxGeometry(0.18, 0.08, 0.12), { x: -0.84, y: 0.90, z: -0.52 }),
    transformGeo(new THREE.BoxGeometry(0.18, 0.08, 0.12), { x: 0.84, y: 0.90, z: -0.52 }),
    transformGeo(new THREE.BoxGeometry(0.03, 0.18, 0.34), { x: -0.88, y: 1.24, z: 2.04 }),
    transformGeo(new THREE.BoxGeometry(0.03, 0.18, 0.34), { x: 0.88, y: 1.24, z: 2.04 })
  ];
  const mergedBodyMesh = new THREE.Mesh(mergeSameMaterialGeometries(bodyGeos), bodyMaterial);
  mergedBodyMesh.castShadow = true;
  mergedBodyMesh.receiveShadow = true;
  mergedBodyMesh.name = 'MergedBodyworkMesh';
  chassisBody.add(mergedBodyMesh);

  // 1B. Merged Carbon Trim (Splitter, Grille, Side Skirts, Side Intakes, Wing Struts, GT Wing Blade, Rear Diffuser)
  const carbonGeos = [
    transformGeo(new THREE.BoxGeometry(1.88, 0.14, 1.56), { x: 0, y: 0.23, z: -0.10 }),
    transformGeo(new THREE.BoxGeometry(1.84, 0.34, 0.55), { x: 0, y: 0.50, z: 0.42 }),
    transformGeo(new THREE.BoxGeometry(1.86, 0.06, 0.24), { x: 0, y: 0.17, z: -2.13 }),
    transformGeo(new THREE.BoxGeometry(1.16, 0.16, 0.10), { x: 0, y: 0.30, z: -2.17 }),
    transformGeo(new THREE.BoxGeometry(0.05, 0.42, 0.22), { rx: -0.18, x: -0.52, y: 1.02, z: 1.96 }),
    transformGeo(new THREE.BoxGeometry(0.05, 0.42, 0.22), { rx: -0.18, x: 0.52, y: 1.02, z: 1.96 }),
    transformGeo(new THREE.BoxGeometry(1.76, 0.045, 0.28), { rx: 0.12, x: 0, y: 1.24, z: 2.04 }),
    transformGeo(new THREE.BoxGeometry(1.78, 0.16, 0.16), { x: 0, y: 0.26, z: 2.17 })
  ];
  const mergedCarbonMesh = new THREE.Mesh(mergeSameMaterialGeometries(carbonGeos), carbonMaterial);
  mergedCarbonMesh.castShadow = true;
  mergedCarbonMesh.name = 'MergedCarbonAeroMesh';
  chassisBody.add(mergedCarbonMesh);

  // 1C. Teardrop Cockpit Cabin Glass
  const cabinGlassGeo = createProfileExtrudeGeometry(
    [
      [-0.92, 0.74],
      [-0.25, 1.32],
      [0.32, 1.35],
      [1.18, 1.02],
      [1.56, 0.82],
      [-0.86, 0.72]
    ],
    1.32
  );
  const cabinGlassMesh = new THREE.Mesh(cabinGlassGeo, glassMaterial);
  cabinGlassMesh.castShadow = true;
  chassisBody.add(cabinGlassMesh);

  // 1D. Centerline Racing Stripe & Twin Exhaust Pipes
  const hoodStripeGeo = transformGeo(new THREE.BoxGeometry(0.32, 0.02, 1.24), {
    rx: 0.20,
    x: 0,
    y: 0.62,
    z: -1.46
  });
  chassisBody.add(new THREE.Mesh(hoodStripeGeo, stripeMaterial));

  const exhaustGeos = [
    transformGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12), {
      rx: Math.PI * 0.5,
      x: -0.34,
      y: 0.34,
      z: 2.16
    }),
    transformGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12), {
      rx: Math.PI * 0.5,
      x: 0.34,
      y: 0.34,
      z: 2.16
    })
  ];
  chassisBody.add(new THREE.Mesh(mergeSameMaterialGeometries(exhaustGeos), rimMaterial));

  // 1E. Merged Twin LED Headlights facing -Z
  const headlightGeos = [
    transformGeo(new THREE.BoxGeometry(0.34, 0.065, 0.12), { ry: 0.14, x: -0.62, y: 0.46, z: -2.12 }),
    transformGeo(new THREE.BoxGeometry(0.34, 0.065, 0.12), { ry: -0.14, x: 0.62, y: 0.46, z: -2.12 })
  ];
  chassisBody.add(new THREE.Mesh(mergeSameMaterialGeometries(headlightGeos), headlightMaterial));

  // 1F. Merged Full-Width LED Taillight Bar & Brake Pods facing +Z
  const taillightGeos = [
    transformGeo(new THREE.BoxGeometry(1.64, 0.055, 0.06), { x: 0, y: 0.68, z: 2.21 }),
    transformGeo(new THREE.BoxGeometry(0.36, 0.09, 0.06), { x: -0.62, y: 0.64, z: 2.21 }),
    transformGeo(new THREE.BoxGeometry(0.36, 0.09, 0.06), { x: 0.62, y: 0.64, z: 2.21 })
  ];
  chassisBody.add(new THREE.Mesh(mergeSameMaterialGeometries(taillightGeos), taillightMaterial));

  // 1G. Pooled Nitro Flame Cones
  const nitroConeGeo = new THREE.ConeGeometry(0.08, 0.55, 10);
  nitroConeGeo.rotateX(Math.PI * 0.5);
  const leftNitroFlame = new THREE.Mesh(nitroConeGeo, nitroFlameMaterial);
  leftNitroFlame.position.set(-0.34, 0.34, 2.18);
  leftNitroFlame.scale.set(0.01, 0.01, 0.01);
  leftNitroFlame.visible = false;
  chassisBody.add(leftNitroFlame);

  const rightNitroFlame = new THREE.Mesh(nitroConeGeo, nitroFlameMaterial);
  rightNitroFlame.position.set(0.34, 0.34, 2.18);
  rightNitroFlame.scale.set(0.01, 0.01, 0.01);
  rightNitroFlame.visible = false;
  chassisBody.add(rightNitroFlame);

  // ============================================================================
  // 2. FOUR INDEPENDENT WHEEL & TIRE ASSEMBLIES (Planted on Y = 0.00 m ground)
  // ============================================================================
  const frontWheelRadius = 0.35;
  const rearWheelRadius = 0.36;
  const wheelWidth = 0.26;
  const trackHalfWidth = 0.79;
  const halfWheelbase = 1.36;

  const frontLeftWheelSteer = new THREE.Group();
  frontLeftWheelSteer.name = 'FrontLeftWheelSteer';
  frontLeftWheelSteer.position.set(-trackHalfWidth, frontWheelRadius, -halfWheelbase);
  const frontLeftWheelSpin = createWheelSpinGroup({
    radiusMeters: frontWheelRadius,
    widthMeters: wheelWidth,
    isLeft: true,
    tireMaterial,
    rimMaterial
  });
  frontLeftWheelSteer.add(frontLeftWheelSpin);
  proceduralCarRoot.add(frontLeftWheelSteer);

  const frontRightWheelSteer = new THREE.Group();
  frontRightWheelSteer.name = 'FrontRightWheelSteer';
  frontRightWheelSteer.position.set(trackHalfWidth, frontWheelRadius, -halfWheelbase);
  const frontRightWheelSpin = createWheelSpinGroup({
    radiusMeters: frontWheelRadius,
    widthMeters: wheelWidth,
    isLeft: false,
    tireMaterial,
    rimMaterial
  });
  frontRightWheelSteer.add(frontRightWheelSpin);
  proceduralCarRoot.add(frontRightWheelSteer);

  const rearLeftWheelPivot = new THREE.Group();
  rearLeftWheelPivot.name = 'RearLeftWheelPivot';
  rearLeftWheelPivot.position.set(-trackHalfWidth, rearWheelRadius, halfWheelbase);
  const rearLeftWheelSpin = createWheelSpinGroup({
    radiusMeters: rearWheelRadius,
    widthMeters: wheelWidth + 0.02,
    isLeft: true,
    tireMaterial,
    rimMaterial
  });
  rearLeftWheelPivot.add(rearLeftWheelSpin);
  proceduralCarRoot.add(rearLeftWheelPivot);

  const rearRightWheelPivot = new THREE.Group();
  rearRightWheelPivot.name = 'RearRightWheelPivot';
  rearRightWheelPivot.position.set(trackHalfWidth, rearWheelRadius, halfWheelbase);
  const rearRightWheelSpin = createWheelSpinGroup({
    radiusMeters: rearWheelRadius,
    widthMeters: wheelWidth + 0.02,
    isLeft: false,
    tireMaterial,
    rimMaterial
  });
  rearRightWheelPivot.add(rearRightWheelSpin);
  proceduralCarRoot.add(rearRightWheelPivot);

  // ============================================================================
  // 3. UNDER-CAR CONTACT SHADOW QUAD (Grounded at Y = 0.015 m)
  // ============================================================================
  const shadowGeo = new THREE.PlaneGeometry(1.88, 4.46);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const contactShadowQuad = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowQuad.name = 'ContactShadowQuad';
  contactShadowQuad.position.set(0, 0.015, 0);
  contactShadowQuad.renderOrder = 1;
  proceduralCarRoot.add(contactShadowQuad);

  proceduralCarRoot.userData = {
    modelKey: 'procedural-sports-car',
    liveryId: livery.id,
    liveryName: livery.name,
    canonicalDimensionsMeters: {
      width: 1.90,
      height: 1.38,
      length: 4.50,
      wheelbase: 2.72
    },
    parts: {
      chassisTiltGroup,
      frontLeftWheelSteer,
      frontRightWheelSteer,
      frontLeftWheelSpin,
      frontRightWheelSpin,
      rearLeftWheelSpin,
      rearRightWheelSpin,
      taillightMaterial,
      nitroFlameMaterial,
      leftNitroFlame,
      rightNitroFlame,
      contactShadowQuad
    }
  };

  return proceduralCarRoot;
}
