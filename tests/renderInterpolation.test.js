import { describe, it, expect, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import { createBoundedLoop } from '../src/core/GraphicsProfile.js';
import { createPoseInterpolator } from '../src/core/PoseInterpolator.js';

// Drives the real bounded loop with a fake requestAnimationFrame at a given display refresh rate,
// moves one body at constant speed in the 60 Hz fixed step, and records where it is drawn.
function runAtRefresh(hz, { interpolate, seconds = 2, speedMps = 60 } = {}) {
  let pending = null;
  vi.stubGlobal('requestAnimationFrame', (fn) => {
    pending = fn;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} });
  vi.spyOn(performance, 'now').mockReturnValue(0);

  const root = new THREE.Object3D();
  const state = { headingYawRad: 0 };
  const interp = createPoseInterpolator();
  interp.track(root, state);

  const drawnX = [];
  const loop = createBoundedLoop({
    onFixedStep(dt) {
      interp.snapshot();
      root.position.x += speedMps * dt;
      state.headingYawRad += 0.5 * dt;
    },
    onFrameRender(_c, _r, alpha) {
      if (interpolate) interp.apply(alpha);
      drawnX.push(root.position.x);
      if (interpolate) interp.restore();
    }
  });
  loop.start();
  const frames = Math.round(seconds * hz);
  for (let i = 1; i <= frames; i++) pending(i * (1000 / hz));
  loop.stop();

  const deltas = [];
  for (let i = 1; i < drawnX.length; i++) deltas.push(drawnX[i] - drawnX[i - 1]);
  // Ignore the first frames, before the loop has taken its first fixed step.
  const steady = deltas.slice(4);
  const frozen = steady.filter((d) => d < 1e-9).length / steady.length;
  return { deltas: steady, frozen, finalPhysicsX: root.position.x };
}

describe('Render interpolation between fixed steps', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('without interpolation a 100 Hz display shows the car frozen on ~40% of frames (the baseline bug)', () => {
    const { frozen } = runAtRefresh(100, { interpolate: false });
    expect(frozen).toBeGreaterThan(0.3);
  });

  it('with interpolation every frame moves by an even amount at 100 Hz and 144 Hz', () => {
    for (const hz of [100, 144]) {
      const { deltas, frozen } = runAtRefresh(hz, { interpolate: true });
      const expected = 60 / hz;
      expect(frozen).toBe(0);
      // Every steady-state frame is within 1% of the ideal per-frame distance.
      for (const d of deltas) expect(Math.abs(d - expected)).toBeLessThan(expected * 0.01);
    }
  });

  it('never changes the physics pose itself', () => {
    const a = runAtRefresh(100, { interpolate: false });
    const b = runAtRefresh(100, { interpolate: true });
    expect(b.finalPhysicsX).toBe(a.finalPhysicsX);
  });

  it('shows teleports instantly instead of smearing them', () => {
    const root = new THREE.Object3D();
    const state = { headingYawRad: 0 };
    const interp = createPoseInterpolator();
    interp.track(root, state);
    interp.snapshot();
    root.position.set(250, 0, 0);
    interp.apply(0.5);
    expect(root.position.x).toBe(250);
    interp.restore();
    expect(root.position.x).toBe(250);
  });
});
