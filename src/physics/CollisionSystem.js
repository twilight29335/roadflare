/**
 * Fast, zero-allocation Car-to-Car Collision Resolver for 6-car grids.
 * Each car is an oriented box on the ground plane (separating axis test on the two cars'
 * forward/right axes), pushed apart along the axis of least overlap with momentum transfer.
 * Returns impact events for VFX sparks, collision audio, and camera shake.
 *
 * Boxes replace the earlier 1.45 m circles, which let cars overlap ~1.6 m nose-to-tail
 * and bounce off each other ~0.8 m apart side by side.
 * Unity equivalent: a BoxCollider of the same half-extents on each car.
 */
export const CAR_COLLISION_HALF_WIDTH_METERS = 1.05;
export const CAR_COLLISION_HALF_LENGTH_METERS = 2.25;

// Scratch axes, reused every call: [ax, az] for A forward, A right, B forward, B right
const _axes = new Float64Array(8);

export function resolveCarCollisions(
  controllers,
  {
    halfWidthMeters = CAR_COLLISION_HALF_WIDTH_METERS,
    halfLengthMeters = CAR_COLLISION_HALF_LENGTH_METERS,
    restitution = 0.35
  } = {}
) {
  // Broad phase: two boxes can only touch inside the sum of their half-diagonals
  const reach = 2 * Math.hypot(halfWidthMeters, halfLengthMeters);
  const reachSq = reach * reach;
  const events = [];

  for (let i = 0; i < controllers.length; i++) {
    const a = controllers[i];
    const posA = a.carWrapper.carPhysicsRoot.position;

    for (let j = i + 1; j < controllers.length; j++) {
      const b = controllers[j];
      const posB = b.carWrapper.carPhysicsRoot.position;

      const dx = posB.x - posA.x;
      const dz = posB.z - posA.z;
      const dSq = dx * dx + dz * dz;

      if (dSq >= reachSq) continue;
      // Ignore vertical separation > 2.5m (safety guard for mountain switchbacks)
      if (Math.abs(posB.y - posA.y) > 2.5) continue;

      // Forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
      const yawA = a.state.headingYawRad || 0;
      const yawB = b.state.headingYawRad || 0;
      const sA = Math.sin(yawA);
      const cA = Math.cos(yawA);
      const sB = Math.sin(yawB);
      const cB = Math.cos(yawB);
      _axes[0] = -sA; _axes[1] = -cA;
      _axes[2] = cA; _axes[3] = -sA;
      _axes[4] = -sB; _axes[5] = -cB;
      _axes[6] = cB; _axes[7] = -sB;

      let overlap = Infinity;
      let nx = 0;
      let nz = 0;
      let separated = false;
      for (let k = 0; k < 8; k += 2) {
        const ax = _axes[k];
        const az = _axes[k + 1];
        const radiusA =
          halfLengthMeters * Math.abs(_axes[0] * ax + _axes[1] * az) +
          halfWidthMeters * Math.abs(_axes[2] * ax + _axes[3] * az);
        const radiusB =
          halfLengthMeters * Math.abs(_axes[4] * ax + _axes[5] * az) +
          halfWidthMeters * Math.abs(_axes[6] * ax + _axes[7] * az);
        const dist = dx * ax + dz * az;
        const o = radiusA + radiusB - Math.abs(dist);
        if (o <= 0) {
          separated = true;
          break;
        }
        if (o < overlap) {
          overlap = o;
          // Normal points from A towards B
          const sign = dist >= 0 ? 1 : -1;
          nx = ax * sign;
          nz = az * sign;
        }
      }
      if (separated) continue;

      // Inverse-mass weighting so heavy pickups/muscle cars hold their line against lightweight buggies/tuners
      const massA = a.carWrapper?.spec?.weightKg || 1450;
      const massB = b.carWrapper?.spec?.weightKg || 1450;
      const invA = 1 / Math.max(600, massA);
      const invB = 1 / Math.max(600, massB);
      const invSum = invA + invB;
      const shareA = invA / invSum;
      const shareB = invB / invSum;

      // 1. Positional push-apart weighted by inverse mass (50/50 for equal-mass cars)
      const totalPush = overlap * 1.04;
      posA.x -= nx * totalPush * shareA;
      posA.z -= nz * totalPush * shareA;
      posB.x += nx * totalPush * shareB;
      posB.z += nz * totalPush * shareB;

      // 2. Relative velocity along collision normal
      const rvx = b.state.velocityX - a.state.velocityX;
      const rvz = b.state.velocityZ - a.state.velocityZ;
      const relNormal = rvx * nx + rvz * nz;

      if (relNormal < 0) {
        const jImpulse = -(1 + restitution) * relNormal;
        a.state.velocityX -= nx * jImpulse * shareA;
        a.state.velocityZ -= nz * jImpulse * shareA;
        b.state.velocityX += nx * jImpulse * shareB;
        b.state.velocityZ += nz * jImpulse * shareB;

        const impactSpeed = Math.abs(relNormal);
        if (impactSpeed > 1.8) {
          events.push({
            x: (posA.x + posB.x) * 0.5,
            y: (posA.y + posB.y) * 0.5 + 0.65,
            z: (posA.z + posB.z) * 0.5,
            intensity: Math.min(1, impactSpeed / 18),
            involvesPlayer: i === 0 || j === 0,
            indexA: i,
            indexB: j
          });
        }
      }
    }
  }

  return events;
}
