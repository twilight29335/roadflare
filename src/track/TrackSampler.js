import * as THREE from 'three';

const _upWorld = new THREE.Vector3(0, 1, 0);
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _quat = new THREE.Quaternion();

function lerpVec3Into(outV, a, b, t, normalize = false) {
  let x = a.x + (b.x - a.x) * t;
  let y = a.y + (b.y - a.y) * t;
  let z = a.z + (b.z - a.z) * t;
  if (normalize) {
    const len = Math.hypot(x, y, z);
    if (len > 1e-8) {
      x /= len;
      y /= len;
      z /= len;
    }
  }
  outV.x = x;
  outV.y = y;
  outV.z = z;
}

/**
 * Spatial-hashed 3D Spline Track Sampler (supports closed circuit loops AND open sprints,
 * 3D elevation, banking, curvature, curbs, checkpoints, and O(1) terrain/prop distance queries).
 */
export function buildSampledTrack(trackDef, { spacingMeters = 2.0 } = {}) {
  const isLoop = Boolean(trackDef.isLoop);
  const cps = trackDef.controlPoints;
  if (!Array.isArray(cps) || cps.length < 4) {
    throw new Error(`Track "${trackDef.id}" must have at least 4 controlPoints`);
  }

  const pts = cps.map((c) => new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]));
  const curve = new THREE.CatmullRomCurve3(pts, isLoop, 'centripetal', 0.5);

  // High-resolution arc-length table
  const lutDivisions = Math.max(400, cps.length * 40);
  curve.arcLengthDivisions = lutDivisions;
  const totalLengthMeters = curve.getLength();
  const sampleCount = Math.max(40, Math.round(totalLengthMeters / spacingMeters));

  // Interpolate per-control-point scalar attributes (width, bank, zone) along u
  function sampleCpAttribute(u, getter, fallback) {
    const n = cps.length;
    const fIdx = isLoop ? ((u % 1 + 1) % 1) * n : THREE.MathUtils.clamp(u, 0, 1) * (n - 1);
    const i0 = Math.floor(fIdx) % n;
    const i1 = isLoop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1);
    const t = fIdx - Math.floor(fIdx);
    const v0 = getter(cps[i0]);
    const v1 = getter(cps[i1]);
    if (typeof v0 === 'number' && typeof v1 === 'number') {
      return v0 + (v1 - v0) * (t * t * (3 - 2 * t));
    }
    return t < 0.5 ? (v0 ?? fallback) : (v1 ?? fallback);
  }

  const rawSamples = [];
  const stepCount = isLoop ? sampleCount : sampleCount + 1;

  for (let i = 0; i < stepCount; i++) {
    const u = isLoop ? i / sampleCount : i / sampleCount;
    const dist = u * totalLengthMeters;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();

    const flatTangent = new THREE.Vector3(tangent.x, 0, tangent.z);
    if (flatTangent.lengthSq() < 1e-6) {
      flatTangent.set(0, 0, -1);
    } else {
      flatTangent.normalize();
    }

    // Flat right vector: cross(tangent, +Y) -> points to the driver's right when facing tangent
    const flatRight = new THREE.Vector3().crossVectors(flatTangent, _upWorld).normalize();
    const bankRad = sampleCpAttribute(u, (c) => c.bank ?? 0, 0);

    // Apply banking rotation around -tangent (driver's +Z roll axis) so bank < 0 banks right-side-down
    // into right turns and bank > 0 banks left-side-down into left turns, matching roadSurfaceY & car roll
    _quat.setFromAxisAngle(tangent, -bankRad);
    const right = flatRight.clone().applyQuaternion(_quat).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

    const slopeRad = Math.asin(THREE.MathUtils.clamp(tangent.y, -0.8, 0.8));
    const widthMeters = sampleCpAttribute(
      u,
      (c) => c.width ?? trackDef.defaultWidthMeters ?? 13.0,
      trackDef.defaultWidthMeters ?? 13.0
    );
    const zone = sampleCpAttribute(u, (c) => c.zone ?? trackDef.theme, trackDef.theme);

    rawSamples.push({
      index: i,
      u,
      distanceMeters: dist,
      position: pos,
      tangent,
      flatTangent,
      right,
      flatRight,
      up,
      bankRad,
      slopeRad,
      widthMeters,
      shoulderWidthMeters: trackDef.shoulderWidthMeters ?? 2.2,
      boundaryOffsetMeters: trackDef.boundaryOffsetMeters ?? 1.4,
      zone,
      curvature: 0,
      curbSide: 0 // -1 = left inside apex, +1 = right inside apex, 0 = none
    });
  }

  // Compute signed horizontal curvature (rad/m): positive = turning left, negative = turning right
  const N = rawSamples.length;
  for (let i = 0; i < N; i++) {
    const prevIdx = isLoop ? (i - 1 + N) % N : Math.max(0, i - 1);
    const nextIdx = isLoop ? (i + 1) % N : Math.min(N - 1, i + 1);
    const tPrev = rawSamples[prevIdx].flatTangent;
    const tNext = rawSamples[nextIdx].flatTangent;
    const ds = Math.max(0.5, (nextIdx === prevIdx ? 1 : 2) * spacingMeters);

    const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z; // >0 = turning right? Check:
    // Let's verify: tPrev = (0,0,-1), turning right => tNext = (0.1, 0, -0.995)
    // tPrev.x*tNext.z - tPrev.z*tNext.x = 0 - (-1)*(0.1) = +0.1 (right turn -> negative curvature, left -> positive)
    // UNITY: Right-handed Three.js uses -Z forward, +X right, +Y up (`curvature > 0` = left turn).
    // In Unity left-handed (+Z forward, +X right), negate X on export or compute `yaw = Math.atan2(fwd.x, fwd.z)`.
    const rightSign = tPrev.x * tNext.z - tPrev.z * tNext.x;
    const dot = THREE.MathUtils.clamp(tPrev.x * tNext.x + tPrev.z * tNext.z, -1, 1);
    const angle = Math.acos(dot);
    // Convention: curvature > 0 => turning LEFT, curvature < 0 => turning RIGHT
    const signedCurv = (rightSign >= 0 ? -angle : angle) / ds;
    rawSamples[i].curvature = signedCurv;
  }

  // Smooth curvature slightly (3-tap moving average) and mark apex curbs
  const smoothedCurv = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const iM = isLoop ? (i - 1 + N) % N : Math.max(0, i - 1);
    const iP = isLoop ? (i + 1) % N : Math.min(N - 1, i + 1);
    smoothedCurv[i] =
      (rawSamples[iM].curvature + rawSamples[i].curvature * 2 + rawSamples[iP].curvature) * 0.25;
  }
  for (let i = 0; i < N; i++) {
    rawSamples[i].curvature = smoothedCurv[i];
    if (Math.abs(smoothedCurv[i]) > 0.0065) {
      // Turning left (curv > 0) => inside apex is LEFT (-1); turning right (curv < 0) => inside is RIGHT (+1)
      rawSamples[i].curbSide = smoothedCurv[i] > 0 ? -1 : 1;
    }
  }

  // Derive smooth, zero-off-camber motorsport banking from wide-window curvature outside town & start grid
  const camberCurv = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let sum = 0;
    let wSum = 0;
    for (let k = -8; k <= 8; k++) {
      const idx = isLoop ? (i + k + N) % N : THREE.MathUtils.clamp(i + k, 0, N - 1);
      const w = 9 - Math.abs(k);
      sum += smoothedCurv[idx] * w;
      wSum += w;
    }
    camberCurv[i] = sum / wSum;
  }

  for (let i = 0; i < N; i++) {
    const s = rawSamples[i];
    let bank = 0;
    if (s.zone !== 'town') {
      // Fade banking to 0 near start/finish grid & town transitions for flat grid staging & urban plazas
      const distFromStart = isLoop
        ? Math.min(s.distanceMeters, totalLengthMeters - s.distanceMeters)
        : Math.min(s.distanceMeters, totalLengthMeters - s.distanceMeters);
      const gridFlatFade = THREE.MathUtils.clamp((distFromStart - 28) / 38, 0, 1);

      let townFade = 1.0;
      for (let k = -14; k <= 14; k++) {
        const idx = isLoop ? (i + k + N) % N : THREE.MathUtils.clamp(i + k, 0, N - 1);
        if (rawSamples[idx].zone === 'town') {
          townFade = Math.min(townFade, Math.abs(k) / 14);
        }
      }

      const naturalBank = THREE.MathUtils.clamp(camberCurv[i] * 4.8, -0.082, 0.082);
      bank = naturalBank * gridFlatFade * townFade;
      // Strictly prevent off-camber tilt if local curvature opposes wide-window tail
      if (bank * s.curvature < 0) {
        bank = 0;
      }
    }
    s.bankRad = bank;
    _quat.setFromAxisAngle(s.tangent, -bank);
    s.right.copy(s.flatRight).applyQuaternion(_quat).normalize();
    s.up.crossVectors(s.right, s.tangent).normalize();
  }

  // Compute world AABB
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of rawSamples) {
    if (s.position.x < minX) minX = s.position.x;
    if (s.position.x > maxX) maxX = s.position.x;
    if (s.position.y < minY) minY = s.position.y;
    if (s.position.y > maxY) maxY = s.position.y;
    if (s.position.z < minZ) minZ = s.position.z;
    if (s.position.z > maxZ) maxZ = s.position.z;
  }

  // Build 2D Spatial Hash Grid for fast nearest-sample lookup (O(1) per query)
  const cellSize = 18;
  const grid = new Map();
  function cellKey(cx, cz) {
    return `${cx},${cz}`;
  }
  for (let i = 0; i < N; i++) {
    const p = rawSamples[i].position;
    const cx = Math.floor(p.x / cellSize);
    const cz = Math.floor(p.z / cellSize);
    const k = cellKey(cx, cz);
    let bucket = grid.get(k);
    if (!bucket) {
      bucket = [];
      grid.set(k, bucket);
    }
    bucket.push(i);
  }

  function getSampleAtDistanceInto(distanceMeters, out) {
    let d = distanceMeters;
    if (isLoop) {
      d = ((d % totalLengthMeters) + totalLengthMeters) % totalLengthMeters;
    } else {
      d = THREE.MathUtils.clamp(d, 0, totalLengthMeters);
    }
    const u = d / totalLengthMeters;
    const fIdx = isLoop ? u * N : u * (N - 1);
    const i0 = Math.floor(fIdx) % N;
    const i1 = isLoop ? (i0 + 1) % N : Math.min(N - 1, i0 + 1);
    const frac = fIdx - Math.floor(fIdx);
    const s0 = rawSamples[i0];
    const s1 = rawSamples[i1];

    lerpVec3Into(out.position, s0.position, s1.position, frac);
    lerpVec3Into(out.tangent, s0.tangent, s1.tangent, frac, true);
    const ftLen = Math.hypot(out.tangent.x, out.tangent.z);
    if (ftLen < 1e-3) {
      out.flatTangent.x = 0;
      out.flatTangent.y = 0;
      out.flatTangent.z = -1;
    } else {
      out.flatTangent.x = out.tangent.x / ftLen;
      out.flatTangent.y = 0;
      out.flatTangent.z = out.tangent.z / ftLen;
    }
    lerpVec3Into(out.right, s0.right, s1.right, frac, true);
    lerpVec3Into(out.flatRight, s0.flatRight, s1.flatRight, frac, true);
    lerpVec3Into(out.up, s0.up, s1.up, frac, true);

    out.index = i0;
    out.distanceMeters = d;
    out.u = u;
    out.bankRad = THREE.MathUtils.lerp(s0.bankRad, s1.bankRad, frac);
    out.slopeRad = THREE.MathUtils.lerp(s0.slopeRad, s1.slopeRad, frac);
    out.widthMeters = THREE.MathUtils.lerp(s0.widthMeters, s1.widthMeters, frac);
    out.shoulderWidthMeters = s0.shoulderWidthMeters;
    out.boundaryOffsetMeters = s0.boundaryOffsetMeters;
    out.curvature = THREE.MathUtils.lerp(s0.curvature, s1.curvature, frac);
    out.zone = frac < 0.5 ? s0.zone : s1.zone;
    return out;
  }

  function getSampleAtDistance(distanceMeters) {
    return getSampleAtDistanceInto(distanceMeters, {
      position: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      flatTangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      flatRight: new THREE.Vector3(),
      up: new THREE.Vector3()
    });
  }

  const _fwdProj = { t: 0, px: 0, pz: 0, dSq: Infinity };
  const _bwdProj = { t: 0, px: 0, pz: 0, dSq: Infinity };

  function projectOnSegInto(x, z, a, b, outProj) {
    const sx = b.position.x - a.position.x;
    const sz = b.position.z - a.position.z;
    const lenSq = sx * sx + sz * sz;
    if (lenSq < 1e-6) {
      outProj.t = 0;
      outProj.px = a.position.x;
      outProj.pz = a.position.z;
      outProj.dSq = Infinity;
      return;
    }
    const rawT = ((x - a.position.x) * sx + (z - a.position.z) * sz) / lenSq;
    const ct = THREE.MathUtils.clamp(rawT, 0, 1);
    const px = a.position.x + sx * ct;
    const pz = a.position.z + sz * ct;
    const dx = x - px;
    const dz = z - pz;
    outProj.t = ct;
    outProj.px = px;
    outProj.pz = pz;
    outProj.dSq = dx * dx + dz * dz;
  }

  /**
   * Zero-allocation track projection into caller-provided `out` struct (`J-01`).
   */
  function projectWorldPositionInto(x, z, hintIndex = -1, out = {}) {
    let bestIdx = -1;
    let bestDistSq = Infinity;

    if (hintIndex >= 0 && hintIndex < N) {
      const windowRadius = 35;
      for (let off = -windowRadius; off <= windowRadius; off++) {
        const idx = isLoop
          ? (hintIndex + off + N) % N
          : THREE.MathUtils.clamp(hintIndex + off, 0, N - 1);
        const p = rawSamples[idx].position;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    // Fallback to spatial hash search (3x3 cells, then expanding)
    if (bestIdx < 0 || bestDistSq > 900) {
      const cx = Math.floor(x / cellSize);
      const cz = Math.floor(z / cellSize);
      for (let r = 1; r <= 3; r++) {
        for (let ox = -r; ox <= r; ox++) {
          for (let oz = -r; oz <= r; oz++) {
            const bucket = grid.get(cellKey(cx + ox, cz + oz));
            if (!bucket) continue;
            for (let b = 0; b < bucket.length; b++) {
              const idx = bucket[b];
              const p = rawSamples[idx].position;
              const dx = x - p.x;
              const dz = z - p.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                bestIdx = idx;
              }
            }
          }
        }
        if (bestIdx >= 0) break;
      }

      // Ultimate linear scan fallback if far outside track
      if (bestIdx < 0) {
        for (let i = 0; i < N; i += 2) {
          const p = rawSamples[i].position;
          const dx = x - p.x;
          const dz = z - p.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    }

    const s0 = rawSamples[bestIdx];
    const nextIdx = isLoop ? (bestIdx + 1) % N : Math.min(N - 1, bestIdx + 1);
    const prevIdx = isLoop ? (bestIdx - 1 + N) % N : Math.max(0, bestIdx - 1);

    let segA = s0;
    let segB = rawSamples[nextIdx];
    projectOnSegInto(x, z, s0, rawSamples[nextIdx], _fwdProj);
    projectOnSegInto(x, z, rawSamples[prevIdx], s0, _bwdProj);

    let proj;
    if (_bwdProj.dSq < _fwdProj.dSq && prevIdx !== bestIdx) {
      segA = rawSamples[prevIdx];
      segB = s0;
      proj = _bwdProj;
    } else {
      proj = _fwdProj;
    }
    const t = proj.t;

    const py = THREE.MathUtils.lerp(segA.position.y, segB.position.y, t);
    const rx = THREE.MathUtils.lerp(segA.flatRight.x, segB.flatRight.x, t);
    const rz = THREE.MathUtils.lerp(segA.flatRight.z, segB.flatRight.z, t);
    const rLen = Math.hypot(rx, rz) || 1;
    const nrX = rx / rLen;
    const nrZ = rz / rLen;

    const lateralOffsetMeters = (x - proj.px) * nrX + (z - proj.pz) * nrZ;
    const bankRad = THREE.MathUtils.lerp(segA.bankRad, segB.bankRad, t);
    const roadSurfaceY = py + Math.sin(bankRad) * lateralOffsetMeters;

    let distMeters = segA.distanceMeters + t * spacingMeters;
    if (isLoop) {
      distMeters = ((distMeters % totalLengthMeters) + totalLengthMeters) % totalLengthMeters;
    } else {
      distMeters = THREE.MathUtils.clamp(distMeters, 0, totalLengthMeters);
    }

    out.sampleIndex = segA.index;
    out.sample = segA;
    out.nextSample = segB;
    out.t = t;
    out.closestPointX = proj.px;
    out.closestPointY = py;
    out.closestPointZ = proj.pz;
    out.roadSurfaceY = roadSurfaceY;
    out.lateralOffsetMeters = lateralOffsetMeters;
    out.distanceToCenter = Math.sqrt(proj.dSq);
    out.routeDistanceMeters = distMeters;
    out.normalizedU = distMeters / totalLengthMeters;
    out.widthMeters = THREE.MathUtils.lerp(segA.widthMeters, segB.widthMeters, t);
    out.shoulderWidthMeters = segA.shoulderWidthMeters;
    out.boundaryOffsetMeters = segA.boundaryOffsetMeters;
    out.bankRad = bankRad;
    out.slopeRad = THREE.MathUtils.lerp(segA.slopeRad, segB.slopeRad, t);
    out.curvature = THREE.MathUtils.lerp(segA.curvature, segB.curvature, t);
    out.zone = segA.zone;
    return out;
  }

  /**
   * Projects a 2D/3D world position onto the track centerline.
   * If `hintIndex` is provided, searches a local window first (handles overlapping/nearby track sections accurately).
   */
  function projectWorldPosition(x, z, hintIndex = -1) {
    return projectWorldPositionInto(x, z, hintIndex, {});
  }

  /**
   * Fast query for TerrainBuilder & WorldPopulator: finds the true global nearest point on the spline
   * (checking spatial hash cells up to radius needed) so road intersections/loops never leak terrain.
   */
  function queryNearestForTerrain(x, z, maxSearchMeters = 55) {
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    const cellRadius = Math.ceil(maxSearchMeters / cellSize);

    let bestDistSq = maxSearchMeters * maxSearchMeters;
    let bestSample = null;

    for (let ox = -cellRadius; ox <= cellRadius; ox++) {
      for (let oz = -cellRadius; oz <= cellRadius; oz++) {
        const bucket = grid.get(cellKey(cx + ox, cz + oz));
        if (!bucket) continue;
        for (let b = 0; b < bucket.length; b++) {
          const s = rawSamples[bucket[b]];
          const dx = x - s.position.x;
          const dz = z - s.position.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestSample = s;
          }
        }
      }
    }

    if (!bestSample) return null;

    const dx = x - bestSample.position.x;
    const dz = z - bestSample.position.z;
    const lat = dx * bestSample.flatRight.x + dz * bestSample.flatRight.z;
    const roadY = bestSample.position.y + Math.sin(bestSample.bankRad) * lat;

    return {
      distance: Math.sqrt(bestDistSq),
      roadY,
      halfWidth: bestSample.widthMeters * 0.5,
      shoulderWidth: bestSample.shoulderWidthMeters,
      sample: bestSample
    };
  }

  // Generate sequential checkpoints / sectors along the track
  const sectorCount = trackDef.sectorCount || 6;
  const checkpoints = [];
  if (isLoop) {
    // Checkpoint 0 is Start/Finish Line at distance 0 (s=0); remaining sectors evenly spaced
    for (let i = 0; i < sectorCount; i++) {
      const dist = (i / sectorCount) * totalLengthMeters;
      const s = getSampleAtDistance(dist);
      checkpoints.push({
        orderIndex: i,
        distanceMeters: dist,
        position: s.position,
        tangent: s.tangent,
        flatTangent: s.flatTangent,
        right: s.right,
        gateWidthMeters: s.widthMeters + 3.0,
        isStart: i === 0,
        isFinish: i === 0 // Loop start/finish gate
      });
    }
  } else {
    // Point-to-point sprint: start at 56m (leaving ample paved staging run-up behind the 6-car grid), finish at totalLength - 45m
    const startDist = 56;
    const endDist = Math.max(startDist + 100, totalLengthMeters - 45);
    for (let i = 0; i < sectorCount; i++) {
      const frac = i / (sectorCount - 1);
      const dist = startDist + frac * (endDist - startDist);
      const s = getSampleAtDistance(dist);
      checkpoints.push({
        orderIndex: i,
        distanceMeters: dist,
        position: s.position,
        tangent: s.tangent,
        flatTangent: s.flatTangent,
        right: s.right,
        gateWidthMeters: s.widthMeters + 3.0,
        isStart: i === 0,
        isFinish: i === sectorCount - 1
      });
    }
  }

  let speedTrap = null;
  if (trackDef.speedTrap) {
    const trapDist = THREE.MathUtils.clamp(trackDef.speedTrap.u ?? 0.5, 0.05, 0.92) * totalLengthMeters;
    const ts = getSampleAtDistance(trapDist);
    speedTrap = {
      distanceMeters: trapDist,
      targetKmh: trackDef.speedTrap.targetKmh || 225,
      label: trackDef.speedTrap.label || 'SPEED TRAP',
      position: ts.position.clone(),
      flatTangent: ts.flatTangent.clone(),
      flatRight: ts.flatRight.clone(),
      up: ts.up.clone(),
      widthMeters: ts.widthMeters
    };
  }

  return {
    id: trackDef.id,
    name: trackDef.name,
    subtitle: trackDef.subtitle,
    theme: trackDef.theme,
    isLoop,
    laps: isLoop ? trackDef.laps || 3 : 1,
    targetTimesSec: trackDef.targetTimesSec || null,
    speedTrap,
    spacingMeters,
    totalLengthMeters,
    samples: rawSamples,
    checkpoints,
    bounds: { minX, maxX, minY, maxY, minZ, maxZ },
    getSampleAtDistance,
    getSampleAtDistanceInto,
    projectWorldPosition,
    projectWorldPositionInto,
    queryNearestForTerrain
  };
}

/**
 * Normalizes track coordinates into a 0..100 SVG viewBox for Track Select cards & live Minimap.
 */
export function getMinimapLayout(sampledTrack, padding = 10) {
  const { minX, maxX, minZ, maxZ } = sampledTrack.bounds;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const span = Math.max(spanX, spanZ);
  const drawSize = 100 - padding * 2;
  const offsetX = padding + (drawSize - (spanX / span) * drawSize) * 0.5;
  const offsetZ = padding + (drawSize - (spanZ / span) * drawSize) * 0.5;

  function worldToMapInto(x, z, out = { x: 0, y: 0 }) {
    out.x = offsetX + ((x - minX) / span) * drawSize;
    out.y = offsetZ + ((z - minZ) / span) * drawSize;
    return out;
  }

  function worldToMap(x, z) {
    return worldToMapInto(x, z, { x: 0, y: 0 });
  }

  const step = Math.max(1, Math.floor(sampledTrack.samples.length / 160));
  const points = [];
  for (let i = 0; i < sampledTrack.samples.length; i += step) {
    const p = sampledTrack.samples[i].position;
    points.push(worldToMap(p.x, p.z));
  }
  if (!sampledTrack.isLoop) {
    const last = sampledTrack.samples[sampledTrack.samples.length - 1].position;
    points.push(worldToMap(last.x, last.z));
  }

  return {
    points,
    isLoop: sampledTrack.isLoop,
    worldToMap,
    worldToMapInto
  };
}
