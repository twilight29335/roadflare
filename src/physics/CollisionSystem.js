/**
 * Fast, zero-allocation Car-to-Car Collision Resolver for 6-car grids.
 * Uses oriented capsule-like radius push-apart and momentum transfer, returning
 * impact events for VFX sparks, collision audio, and camera shake.
 */
export function resolveCarCollisions(controllers, { carRadiusMeters = 1.45, restitution = 0.35 } = {}) {
  const minDist = carRadiusMeters * 2.0;
  const minDistSq = minDist * minDist;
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

      if (dSq >= minDistSq || dSq < 1e-6) continue;
      // Ignore vertical separation > 2.5m (safety guard for mountain switchbacks)
      if (Math.abs(posB.y - posA.y) > 2.5) continue;

      const dist = Math.sqrt(dSq);
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;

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
            involvesPlayer: i === 0 || j === 0
          });
        }
      }
    }
  }

  return events;
}
