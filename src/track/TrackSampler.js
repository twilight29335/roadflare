import * as THREE from 'three';

const _upWorld = new THREE.Vector3(0, 1, 0);
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _quat = new THREE.Quaternion();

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

    // Apply banking rotation around the tangent axis
    _quat.setFromAxisAngle(tangent, bankRad);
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

  // Build 2D Spatial Hash Grid for ultra-fast nearest-sample lookup (O(1) per query!)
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

  function getSampleAtDistance(distanceMeters) {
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

    const pos = _tmpA.copy(s0.position).lerp(s1.position, frac).clone();
    const tan = _tmpB.copy(s0.tangent).lerp(s1.tangent, frac).normalize().clone();
    const flatTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();
    const right = s0.right.clone().lerp(s1.right, frac).normalize();
    const flatRight = s0.flatRight.clone().lerp(s1.flatRight, frac).normalize();
    const up = s0.up.clone().lerp(s1.up, frac).normalize();

    return {
      flatRight,
      index: i0,
      distanceMeters: d,
      u,
      position: pos,
      tangent: tan,
      flatTangent: flatTan,
      right,
      up,
      bankRad: THREE.MathUtils.lerp(s0.bankRad, s1.bankRad, frac),
      slopeRad: THREE.MathUtils.lerp(s0.slopeRad, s1.slopeRad, frac),
      widthMeters: THREE.MathUtils.lerp(s0.widthMeters, s1.widthMeters, frac),
      shoulderWidthMeters: s0.shoulderWidthMeters,
      boundaryOffsetMeters: s0.boundaryOffsetMeters,
      curvature: THREE.MathUtils.lerp(s0.curvature, s1.curvature, frac),
      zone: frac < 0.5 ? s0.zone : s1.zone
    };
  }

  /**
   * Projects a 2D/3D world position onto the track centerline.
   * If `hintIndex` is provided, searches a local window first (handles overlapping/nearby track sections accurately!).
   */
  function projectWorldPosition(x, z, hintIndex = -1) {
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

    // Refine along the adjacent segment [bestIdx -> nextIdx]
    const s0 = rawSamples[bestIdx];
    const nextIdx = isLoop ? (bestIdx + 1) % N : Math.min(N - 1, bestIdx + 1);
    const prevIdx = isLoop ? (bestIdx - 1 + N) % N : Math.max(0, bestIdx - 1);

    // Pick which neighbor segment (forward or backward) gives closer projection
    let segA = s0;
    let segB = rawSamples[nextIdx];
    let t = 0;

    function projectOnSeg(a, b) {
      const sx = b.position.x - a.position.x;
      const sz = b.position.z - a.position.z;
      const lenSq = sx * sx + sz * sz;
      if (lenSq < 1e-6) return { t: 0, px: a.position.x, pz: a.position.z, dSq: Infinity };
      const rawT = ((x - a.position.x) * sx + (z - a.position.z) * sz) / lenSq;
      const ct = THREE.MathUtils.clamp(rawT, 0, 1);
      const px = a.position.x + sx * ct;
      const pz = a.position.z + sz * ct;
      const dx = x - px;
      const dz = z - pz;
      return { t: ct, px, pz, dSq: dx * dx + dz * dz };
    }

    const fwdProj = projectOnSeg(s0, rawSamples[nextIdx]);
    const bwdProj = projectOnSeg(rawSamples[prevIdx], s0);

    let proj;
    if (bwdProj.dSq < fwdProj.dSq && prevIdx !== bestIdx) {
      segA = rawSamples[prevIdx];
      segB = s0;
      proj = bwdProj;
    } else {
      proj = fwdProj;
    }
    t = proj.t;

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

    return {
      sampleIndex: segA.index,
      sample: segA,
      nextSample: segB,
      t,
      closestPointX: proj.px,
      closestPointY: py,
      closestPointZ: proj.pz,
      roadSurfaceY,
      lateralOffsetMeters,
      distanceToCenter: Math.sqrt(proj.dSq),
      routeDistanceMeters: distMeters,
      normalizedU: distMeters / totalLengthMeters,
      widthMeters: THREE.MathUtils.lerp(segA.widthMeters, segB.widthMeters, t),
      shoulderWidthMeters: segA.shoulderWidthMeters,
      boundaryOffsetMeters: segA.boundaryOffsetMeters,
      bankRad,
      slopeRad: THREE.MathUtils.lerp(segA.slopeRad, segB.slopeRad, t),
      curvature: THREE.MathUtils.lerp(segA.curvature, segB.curvature, t),
      zone: segA.zone
    };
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
    // Point-to-point sprint: start at 28m, finish at totalLength - 45m
    const startDist = 28;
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

  return {
    id: trackDef.id,
    name: trackDef.name,
    subtitle: trackDef.subtitle,
    theme: trackDef.theme,
    isLoop,
    laps: isLoop ? trackDef.laps || 3 : 1,
    spacingMeters,
    totalLengthMeters,
    samples: rawSamples,
    checkpoints,
    bounds: { minX, maxX, minY, maxY, minZ, maxZ },
    getSampleAtDistance,
    projectWorldPosition,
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

  function worldToMap(x, z) {
    return {
      x: offsetX + ((x - minX) / span) * drawSize,
      y: offsetZ + ((z - minZ) / span) * drawSize
    };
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
    worldToMap
  };
}
