import { clamp, expDampFactor } from '../core/MathUtils.js';

/**
 * 6-Speed Arcade Automatic Gearbox simulating RPM, gear ratios, redline,
 * and gear-shift events for both the SVG Tachometer HUD and sample-based Engine Audio.
 * Zero Three.js dependency (`B-03`).
 */
const GEAR_RATIOS = [0, 3.45, 2.35, 1.72, 1.32, 1.05, 0.86]; // Index 1..6
const IDLE_RPM = 1150;
const REDLINE_RPM = 8200;
const SHIFT_UP_RPM = 7650;
const SHIFT_DOWN_RPM = 4550;

export function createGearbox({ maxForwardSpeedMps = 62.0 } = {}) {
  let maxSpeed = Math.max(20, maxForwardSpeedMps);
  let gear = 1; // 1..6 for forward, 0 = N, -1 = R
  let rpm = IDLE_RPM;
  let shiftCooldown = 0;

  function setMaxForwardSpeed(mps) {
    maxSpeed = Math.max(20, mps);
  }

  function reset() {
    gear = 1;
    rpm = IDLE_RPM;
    shiftCooldown = 0;
  }

  /**
   * Steps gearbox given current speed (m/s), signed forward speed, throttle [0..1], and dt.
   */
  function update({ forwardSpeedMps, speedMps, throttle = 0, isBoosting = false, dt = 1 / 60 }) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return {
        gearLabel: gear === -1 ? 'R' : String(gear),
        gearNumber: gear,
        rpm,
        rpmNorm: clamp((rpm - IDLE_RPM) / (REDLINE_RPM - IDLE_RPM), 0, 1),
        redline: rpm >= REDLINE_RPM - 500,
        justShifted: 0
      };
    }
    shiftCooldown = Math.max(0, shiftCooldown - dt);
    let justShifted = 0; // +1 upshift, -1 downshift, 0 none

    if (forwardSpeedMps < -0.5) {
      gear = -1;
      const revRatio = clamp(Math.abs(forwardSpeedMps) / 14.0, 0, 1);
      const targetRpm = IDLE_RPM + revRatio * 4800 + throttle * 500;
      rpm += (targetRpm - rpm) * expDampFactor(13.4, dt);
      return {
        gearLabel: 'R',
        gearNumber: -1,
        rpm,
        rpmNorm: clamp((rpm - IDLE_RPM) / (REDLINE_RPM - IDLE_RPM), 0, 1),
        redline: rpm > REDLINE_RPM - 400,
        justShifted: 0
      };
    }

    if (gear < 1) gear = 1;

    // Wheel-coupled target RPM in current gear
    const topGearSpeed = maxSpeed * (isBoosting ? 1.16 : 1.0);
    // Speed at redline in gear g: topGearSpeed * (GEAR_RATIOS[6] / GEAR_RATIOS[g])
    const gearMaxSpeed = topGearSpeed * (GEAR_RATIOS[6] / GEAR_RATIOS[gear]);
    const wheelNorm = clamp(Math.max(0, speedMps) / Math.max(1, gearMaxSpeed), 0, 1.05);
    let targetRpm = IDLE_RPM + wheelNorm * (REDLINE_RPM - IDLE_RPM);

    // Free-rev blip when stationary with throttle pressed
    if (speedMps < 1.0 && throttle > 0.1) {
      targetRpm = Math.max(targetRpm, IDLE_RPM + throttle * 3200);
    }

    // Automatic shift up / down with hysteresis
    if (shiftCooldown <= 0) {
      if (targetRpm >= SHIFT_UP_RPM && gear < 6 && speedMps > 4.0) {
        gear += 1;
        shiftCooldown = 0.24;
        justShifted = 1;
        rpm = Math.max(IDLE_RPM + 1200, rpm * 0.72);
      } else if (targetRpm <= SHIFT_DOWN_RPM && gear > 1) {
        gear -= 1;
        shiftCooldown = 0.22;
        justShifted = -1;
      }
    }

    const response = justShifted !== 0 ? 21.4 : 12.15;
    rpm += (clamp(targetRpm, IDLE_RPM, REDLINE_RPM + 200) - rpm) * expDampFactor(response, dt);

    return {
      gearLabel: String(gear),
      gearNumber: gear,
      rpm,
      rpmNorm: clamp((rpm - IDLE_RPM) / (REDLINE_RPM - IDLE_RPM), 0, 1),
      redline: rpm >= REDLINE_RPM - 500,
      justShifted
    };
  }

  return {
    update,
    fixedUpdate: update,
    reset,
    init: reset,
    setMaxForwardSpeed,
    getState: () => ({
      gear,
      gearLabel: gear === -1 ? 'R' : String(gear),
      rpm,
      rpmNorm: clamp((rpm - IDLE_RPM) / (REDLINE_RPM - IDLE_RPM), 0, 1)
    })
  };
}
