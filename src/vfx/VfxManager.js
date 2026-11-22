import * as THREE from 'three';

const _dummy = new THREE.Object3D();

/**
 * 100% Pooled, Zero-Allocation VFX System:
 * - Tire smoke puffs (Kenney smoke.png billboards)
 * - Collision & barrier-scrape sparks (emissive orange streaks that bloom!)
 * - Asphalt drift skid marks (pooled ring-buffer quads)
 */
export function createVfxManager({ scene, assetManager }) {
  const vfxGroup = new THREE.Group();
  vfxGroup.name = 'VfxPoolGroup';
  scene.add(vfxGroup);

  // 1. TIRE SMOKE POOL (Instanced soft billboard planes)
  const SMOKE_MAX = 80;
  const smokeTex = assetManager?.getTexture('sprite-smoke');
  const smokeGeo = new THREE.PlaneGeometry(1.1, 1.1);
  const smokeMat = new THREE.MeshBasicMaterial({
    map: smokeTex || null,
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide
  });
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
    scale: 0.5
  }));
  let smokeCursor = 0;

  // 2. COLLISION SPARKS POOL (Bright glowing orange streaks)
  const SPARK_MAX = 96;
  const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.55);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffb703,
    transparent: true,
    opacity: 0.95,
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
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0
  }));
  let sparkCursor = 0;

  // 3. SKID MARK RING BUFFER (Flat asphalt tire streaks)
  const SKID_MAX = 240;
  const skidGeo = new THREE.PlaneGeometry(0.36, 1.35);
  skidGeo.rotateX(-Math.PI * 0.5);
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x0f1218,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, SKID_MAX);
  skidInst.frustumCulled = false;
  vfxGroup.add(skidInst);
  let skidCursor = 0;

  // Initialize hidden transforms offscreen
  _dummy.position.set(0, -500, 0);
  _dummy.scale.set(0, 0, 0);
  _dummy.updateMatrix();
  for (let i = 0; i < SMOKE_MAX; i++) smokeInst.setMatrixAt(i, _dummy.matrix);
  for (let i = 0; i < SPARK_MAX; i++) sparkInst.setMatrixAt(i, _dummy.matrix);
  for (let i = 0; i < SKID_MAX; i++) skidInst.setMatrixAt(i, _dummy.matrix);
  smokeInst.instanceMatrix.needsUpdate = true;
  sparkInst.instanceMatrix.needsUpdate = true;
  skidInst.instanceMatrix.needsUpdate = true;

  function spawnSmoke(x, y, z, vx = 0, vz = 0) {
    const p = smokePool[smokeCursor];
    smokeCursor = (smokeCursor + 1) % SMOKE_MAX;
    p.alive = true;
    p.age = 0;
    p.life = 0.48 + Math.random() * 0.32;
    p.x = x + (Math.random() - 0.5) * 0.35;
    p.y = y + 0.2;
    p.z = z + (Math.random() - 0.5) * 0.35;
    p.vx = vx * 0.15 + (Math.random() - 0.5) * 1.4;
    p.vy = 1.4 + Math.random() * 1.1;
    p.vz = vz * 0.15 + (Math.random() - 0.5) * 1.4;
    p.scale = 0.6 + Math.random() * 0.35;
  }

  function spawnSparks(x, y, z, intensity = 0.8) {
    const count = Math.max(6, Math.round(8 + intensity * 14));
    for (let k = 0; k < count; k++) {
      const p = sparkPool[sparkCursor];
      sparkCursor = (sparkCursor + 1) % SPARK_MAX;
      p.alive = true;
      p.age = 0;
      p.life = 0.22 + Math.random() * 0.25;
      p.x = x;
      p.y = y;
      p.z = z;
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * (9 + intensity * 8);
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.5 + Math.random() * 5.5;
      p.vz = Math.sin(ang) * spd;
    }
  }

  function spawnSkidPair(carPos, yawRad, pitchRad, rollRad) {
    const sinY = Math.sin(yawRad);
    const cosY = Math.cos(yawRad);
    const rightX = cosY;
    const rightZ = -sinY;
    const backX = sinY * 1.35;
    const backZ = cosY * 1.35;

    for (const side of [-0.72, 0.72]) {
      _dummy.position.set(
        carPos.x + backX + rightX * side,
        carPos.y + 0.04,
        carPos.z + backZ + rightZ * side
      );
      _dummy.rotation.set(pitchRad, yawRad, rollRad, 'YXZ');
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      skidInst.setMatrixAt(skidCursor, _dummy.matrix);
      skidCursor = (skidCursor + 1) % SKID_MAX;
    }
    skidInst.instanceMatrix.needsUpdate = true;
  }

  let driftEmitAccum = 0;

  function emitForVehicle(controller, dt) {
    const st = controller.state;
    if (!st.isDrifting && !(st.brakeLightIntensity > 0.5 && st.speedMps > 22)) return;

    driftEmitAccum += dt;
    if (driftEmitAccum < 0.032) return;
    driftEmitAccum = 0;

    const pos = controller.carWrapper.carPhysicsRoot.position;
    const sinY = Math.sin(st.headingYawRad);
    const cosY = Math.cos(st.headingYawRad);
    const backX = sinY * 1.45;
    const backZ = cosY * 1.45;

    spawnSmoke(pos.x + backX - cosY * 0.72, pos.y, pos.z + backZ + sinY * 0.72, st.velocityX, st.velocityZ);
    spawnSmoke(pos.x + backX + cosY * 0.72, pos.y, pos.z + backZ - sinY * 0.72, st.velocityX, st.velocityZ);
    spawnSkidPair(pos, st.headingYawRad, st.roadPitchRad, st.roadRollRad);
  }

  function update(dt, camera) {
    let smokeDirty = false;
    for (let i = 0; i < SMOKE_MAX; i++) {
      const p = smokePool[i];
      if (!p.alive) continue;
      smokeDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        _dummy.position.set(0, -500, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        smokeInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.age / p.life;
      const sc = p.scale * (0.7 + t * 2.2) * (1 - t * 0.45);
      _dummy.position.set(p.x, p.y, p.z);
      if (camera) _dummy.quaternion.copy(camera.quaternion);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      smokeInst.setMatrixAt(i, _dummy.matrix);
    }
    if (smokeDirty) smokeInst.instanceMatrix.needsUpdate = true;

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
      p.vy -= 18.0 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = 1 - p.age / p.life;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      _dummy.scale.set(t, t, 0.5 + t * 1.1);
      _dummy.updateMatrix();
      sparkInst.setMatrixAt(i, _dummy.matrix);
    }
    if (sparkDirty) sparkInst.instanceMatrix.needsUpdate = true;
  }

  function clearAll() {
    _dummy.position.set(0, -500, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < SMOKE_MAX; i++) {
      smokePool[i].alive = false;
      smokeInst.setMatrixAt(i, _dummy.matrix);
    }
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

  return {
    spawnSmoke,
    spawnSparks,
    emitForVehicle,
    update,
    clearAll
  };
}
