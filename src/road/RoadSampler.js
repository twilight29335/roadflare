import * as THREE from 'three';

/**
 * Canonical Shared Road & Route Sampler Service (`ROAD_DATA_SPEC.md` §3, §4, §5).
 *
 * Responsibilities:
 * - Samples `RoadDefinition` splines by uniform arc-length (`getPointAt(u)`), outputting
 *   `{ index, u, position, tangent, right, up, distanceMeters, curvature, widthMeters, shoulderWidthMeters, boundaryOffsetMeters, districtId, roadId }`
 * - Caches sample arrays by `(road.id, road.version, spacingMeters)` and invalidates automatically when `version` increments
 * - Composes multi-road `RouteDefinition` sequences with junction connection (`<= 0.05 m`) and tangent alignment (`dot(t1, t2) >= 0.98`) validation
 * - Derives AI waypoints (`3.0 m` spacing, lateral lane offsets bounded within `±(widthMeters * 0.3)`) and perpendicular checkpoint gates from the shared route samples
 */

const WORLD_UP = new THREE.Vector3(0, 1, 0);

function computeSignedCurvature(samples) {
  const n = samples.length;
  if (n < 3) return;

  for (let i = 1; i < n - 1; i++) {
    const prev = samples[i - 1];
    const next = samples[i + 1];
    const ds = Math.max(0.05, next.distanceMeters - prev.distanceMeters);
    const crossY = prev.tangent.z * next.tangent.x - prev.tangent.x * next.tangent.z;
    const dotXZ = THREE.MathUtils.clamp(
      prev.tangent.x * next.tangent.x + prev.tangent.z * next.tangent.z,
      -1.0,
      1.0
    );
    const deltaAngle = Math.atan2(crossY, dotXZ);
    samples[i].curvature = deltaAngle / ds;
  }

  samples[0].curvature = samples[1].curvature;
  samples[n - 1].curvature = samples[n - 2].curvature;
}

class RoadSamplerService {
  constructor() {
    this._cache = new Map();
  }

  /**
   * Clears cached samples (all roads or a specific `roadId`).
   */
  invalidate(roadId = null) {
    if (!roadId) {
      this._cache.clear();
      return;
    }
    for (const key of this._cache.keys()) {
      if (key.startsWith(`${roadId}:`)) {
        this._cache.delete(key);
      }
    }
  }

  /**
   * Samples a single `RoadDefinition` at uniform arc-length intervals (`spacingMeters`).
   */
  sample(roadDefinition, options = {}) {
    if (!roadDefinition || !Array.isArray(roadDefinition.centerline) || roadDefinition.centerline.length < 2) {
      throw new Error('Invalid RoadDefinition: requires centerline with at least 2 points.');
    }

    const spacingMeters = options.spacingMeters || 1.5;
    const version = roadDefinition.version ?? 1;
    const cacheKey = `${roadDefinition.id}:v${version}:s${spacingMeters}`;

    if (this._cache.has(cacheKey)) {
      return this._cache.get(cacheKey);
    }

    // Purge any stale versions of this roadId
    this.invalidate(roadDefinition.id);

    const controlPoints = roadDefinition.centerline.map(
      (pt) => new THREE.Vector3(pt[0], pt[1], pt[2])
    );
    const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', 0.5);
    const totalArcLength = curve.getLength();
    const numSegments = Math.max(2, Math.round(totalArcLength / spacingMeters));

    const widthMeters = roadDefinition.widthMeters ?? 10.0;
    const shoulderWidthMeters = roadDefinition.shoulderWidthMeters ?? 1.25;
    const boundaryOffsetMeters = roadDefinition.boundaryOffsetMeters ?? 0.75;
    const baseDistrictId = roadDefinition.districtId || 'countryside';
    const transitionAtU =
      typeof roadDefinition.districtTransitionAtU === 'number'
        ? roadDefinition.districtTransitionAtU
        : null;

    const samples = [];

    for (let i = 0; i <= numSegments; i++) {
      const u = i / numSegments;
      const position = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u).normalize();

      // Right-handed local frame (`ROAD_DATA_SPEC.md` §3):
      // right = normalize(cross(tangent, worldUp))
      // up    = normalize(cross(right, tangent))
      const right = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

      const districtId =
        transitionAtU !== null && u >= transitionAtU ? 'small-town' : baseDistrictId;

      samples.push({
        index: i,
        u,
        position,
        tangent,
        right,
        up,
        distanceMeters: u * totalArcLength,
        curvature: 0.0,
        widthMeters,
        shoulderWidthMeters,
        boundaryOffsetMeters,
        districtId,
        roadId: roadDefinition.id
      });
    }

    computeSignedCurvature(samples);

    this._cache.set(cacheKey, samples);
    return samples;
  }

  /**
   *Interpolates a route sample at an exact arc-length `targetDistanceMeters`.
   */
  interpolateSampleAtDistance(samples, targetDistanceMeters) {
    if (!samples || samples.length === 0) return null;
    const clampedDist = THREE.MathUtils.clamp(
      targetDistanceMeters,
      0,
      samples[samples.length - 1].distanceMeters
    );

    let segIdx = 0;
    for (let i = 0; i < samples.length - 1; i++) {
      if (samples[i + 1].distanceMeters >= clampedDist) {
        segIdx = i;
        break;
      }
      segIdx = i;
    }

    const s0 = samples[segIdx];
    const s1 = samples[Math.min(samples.length - 1, segIdx + 1)];
    const segLen = Math.max(1e-5, s1.distanceMeters - s0.distanceMeters);
    const t = THREE.MathUtils.clamp((clampedDist - s0.distanceMeters) / segLen, 0, 1);

    const position = new THREE.Vector3().lerpVectors(s0.position, s1.position, t);
    const tangent = new THREE.Vector3().lerpVectors(s0.tangent, s1.tangent, t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

    return {
      index: segIdx,
      u: clampedDist / Math.max(1, samples[samples.length - 1].distanceMeters),
      position,
      tangent,
      right,
      up,
      distanceMeters: clampedDist,
      curvature: THREE.MathUtils.lerp(s0.curvature, s1.curvature, t),
      widthMeters: THREE.MathUtils.lerp(s0.widthMeters, s1.widthMeters, t),
      shoulderWidthMeters: THREE.MathUtils.lerp(s0.shoulderWidthMeters, s1.shoulderWidthMeters, t),
      boundaryOffsetMeters: THREE.MathUtils.lerp(
        s0.boundaryOffsetMeters,
        s1.boundaryOffsetMeters,
        t
      ),
      districtId: t < 0.5 ? s0.districtId : s1.districtId,
      roadId: t < 0.5 ? s0.roadId : s1.roadId
    };
  }

  /**
   * Composes a multi-road `RouteDefinition` from ordered road legs (`ROAD_DATA_SPEC.md` §5):
   * 1. Validates connection tolerance (<= 0.05 m) and tangent alignment (dot(t1, t2) >= 0.98)
   * 2. Drops duplicate seam endpoints so distanceMeters increases monotonically
   * 3. Handles direction === -1 by reversing sample order and negating tangent & right
   * 4. Recomputes cumulative distanceMeters, AI waypoints, and perpendicular checkpoints
   */
  composeRoute(routeDefinition, roadsById, options = {}) {
    const spacingMeters = options.spacingMeters || 1.5;
    const connectionToleranceMeters = options.connectionToleranceMeters ?? 0.05;
    const tangentAlignmentMinDot = options.tangentAlignmentMinDot ?? 0.98;

    if (!routeDefinition || !Array.isArray(routeDefinition.legs) || routeDefinition.legs.length === 0) {
      throw new Error('Invalid RouteDefinition: requires non-empty legs array.');
    }

    const stitchedSamples = [];
    const seamValidationReports = [];

    routeDefinition.legs.forEach((leg, legIndex) => {
      const roadDef = roadsById[leg.roadId];
      if (!roadDef) {
        throw new Error(`RouteDefinition leg references unknown roadId "${leg.roadId}".`);
      }

      const rawSamples = this.sample(roadDef, { spacingMeters });
      const direction = leg.direction === -1 ? -1 : 1;

      const orientedLegSamples = (direction === -1 ? [...rawSamples].reverse() : rawSamples).map(
        (s) => ({
          ...s,
          position: s.position.clone(),
          tangent: direction === -1 ? s.tangent.clone().negate() : s.tangent.clone(),
          right: direction === -1 ? s.right.clone().negate() : s.right.clone(),
          up: s.up.clone(),
          curvature: direction === -1 ? -s.curvature : s.curvature
        })
      );

      if (legIndex > 0) {
        const prevEnd = stitchedSamples[stitchedSamples.length - 1];
        const currStart = orientedLegSamples[0];

        const gapMeters = prevEnd.position.distanceTo(currStart.position);
        const tangentDot = prevEnd.tangent.dot(currStart.tangent);

        seamValidationReports.push({
          fromRoadId: prevEnd.roadId,
          toRoadId: currStart.roadId,
          gapMeters: Number(gapMeters.toFixed(5)),
          tangentDot: Number(tangentDot.toFixed(5)),
          passedGap: gapMeters <= connectionToleranceMeters,
          passedTangent: tangentDot >= tangentAlignmentMinDot
        });

        if (gapMeters > connectionToleranceMeters) {
          throw new Error(
            `Junction gap between "${prevEnd.roadId}" and "${currStart.roadId}" is ${gapMeters.toFixed(4)}m (exceeds ${connectionToleranceMeters}m tolerance).`
          );
        }
        if (tangentDot < tangentAlignmentMinDot) {
          throw new Error(
            `Junction tangent dot between "${prevEnd.roadId}" and "${currStart.roadId}" is ${tangentDot.toFixed(4)} (below ${tangentAlignmentMinDot} tolerance).`
          );
        }

        // Drop duplicate junction start endpoint (`ROAD_DATA_SPEC.md` §5.2)
        orientedLegSamples.shift();
      }

      stitchedSamples.push(...orientedLegSamples);
    });

    // Recompute cumulative arc-length distanceMeters, normalized u, index, and seamless curvature
    let cumulativeDist = 0.0;
    for (let i = 0; i < stitchedSamples.length; i++) {
      if (i > 0) {
        const stepDist = stitchedSamples[i].position.distanceTo(stitchedSamples[i - 1].position);
        cumulativeDist += stepDist;
      }
      stitchedSamples[i].index = i;
      stitchedSamples[i].distanceMeters = cumulativeDist;
    }

    const totalLengthMeters = Math.max(0.01, cumulativeDist);
    for (let i = 0; i < stitchedSamples.length; i++) {
      stitchedSamples[i].u = stitchedSamples[i].distanceMeters / totalLengthMeters;
    }

    computeSignedCurvature(stitchedSamples);

    // Derive AI guidance waypoints every 2nd sample (~3.0 m spacing, `ROAD_DATA_SPEC.md` §4.5 & §7)
    const aiWaypoints = [];
    for (let i = 0; i < stitchedSamples.length; i += 2) {
      const s = stitchedSamples[i];
      const maxLateralBound = s.widthMeters * 0.3; // ±3.0 m on a 10.0 m road
      const laneOffset = Math.min(2.1, maxLateralBound);

      aiWaypoints.push({
        waypointIndex: aiWaypoints.length,
        sampleIndex: s.index,
        distanceMeters: s.distanceMeters,
        position: s.position.clone(),
        tangent: s.tangent.clone(),
        right: s.right.clone(),
        curvature: s.curvature,
        widthMeters: s.widthMeters,
        districtId: s.districtId,
        roadId: s.roadId,
        leftLaneOffsetMeters: -laneOffset,
        rightLaneOffsetMeters: laneOffset,
        leftLaneTarget: s.position.clone().addScaledVector(s.right, -laneOffset),
        rightLaneTarget: s.position.clone().addScaledVector(s.right, laneOffset)
      });
    }

    // Derive perpendicular checkpoint gates along the route (`ROAD_DATA_SPEC.md` §4.6)
    const rawCpDistances =
      Array.isArray(routeDefinition.checkpointDistancesMeters) &&
      routeDefinition.checkpointDistancesMeters.length >= 2
        ? routeDefinition.checkpointDistancesMeters
        : [20, totalLengthMeters * 0.25, totalLengthMeters * 0.5, totalLengthMeters * 0.75, totalLengthMeters - 20];

    const checkpoints = rawCpDistances.map((rawDist, orderIndex) => {
      const clampedDist = THREE.MathUtils.clamp(rawDist, 10, totalLengthMeters - 12);
      const interp = this.interpolateSampleAtDistance(stitchedSamples, clampedDist);
      const gateWidthMeters = interp.widthMeters + interp.shoulderWidthMeters * 2;

      return {
        id: `${routeDefinition.id}-cp-${orderIndex}`,
        orderIndex,
        distanceMeters: Number(clampedDist.toFixed(2)),
        position: interp.position.clone(),
        gateWidthMeters,
        right: interp.right.clone(),
        tangent: interp.tangent.clone(),
        districtId: interp.districtId,
        roadId: interp.roadId,
        isStart: orderIndex === 0,
        isFinish: orderIndex === rawCpDistances.length - 1
      };
    });

    return {
      routeId: routeDefinition.id,
      routeName: routeDefinition.name,
      shortTitle: routeDefinition.shortTitle || routeDefinition.name,
      stageNumber: routeDefinition.stageNumber || 3,
      roadId: routeDefinition.id,
      totalLengthMeters,
      widthMeters: stitchedSamples[0]?.widthMeters ?? 10.0,
      shoulderWidthMeters: stitchedSamples[0]?.shoulderWidthMeters ?? 1.35,
      boundaryOffsetMeters: stitchedSamples[0]?.boundaryOffsetMeters ?? 0.75,
      samples: stitchedSamples,
      aiWaypoints,
      checkpoints,
      seamValidationReports
    };
  }
}

export const roadSampler = new RoadSamplerService();
