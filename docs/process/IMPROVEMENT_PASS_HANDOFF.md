# Improvement Pass — Handoff (paused `2026-11-28`)

The Three.js prototype's gameplay/feel/performance pass is **paused**: the course project moved to a different game. Everything below is committed so it can be picked up later. History and numbers: `DEVELOPMENT_LOG.md` (section *Gameplay, Feel & Performance Improvement Pass*) and `TEST_REPORT.md` §5.

## Where the code is

| Ref | Contains |
|---|---|
| `master` (`f9cbe6c`) | Improvements 1–4 (merged from `game-improvements` by another session), the unwired rival-audio code, and `tests/cameraShake.test.js` **failing** (4 tests; parked as skipped only on the branch). |
| `game-improvements` (this branch) | Everything on `master` from this pass, plus: the final shader warm-up (texture/geometry upload, warm frame), the parked camera-shake tests, measurement scripts, data and these docs. **Merge it into `master` to bring `master` up to date** (`git merge game-improvements` from the main checkout). |
| Worktree | `.claude/worktrees/game-improvements` (git-ignored locally via `.git/info/exclude`). Remove with `git worktree remove .claude/worktrees/game-improvements` once merged. |

## Status of the ranked list

| # | Improvement | Status | Where |
|---|---|---|---|
| 1 | Render interpolation between 60 Hz physics steps | **Done** | `src/core/PoseInterpolator.js`, `RaceScene.js`, `main.js`, `ChaseCameraController.js`; `tests/renderInterpolation.test.js` |
| 2 | Shader/texture/geometry warm-up behind the curtain | **Done** (residual 0.1–0.25 s launch stalls, see below) | `main.js` (`warmUpRaceShaders`, `uploadSceneTextures`, `uploadSceneGeometry`), `Environment.whenThemeReady`, `AssetManager.loadHdri`, `.screen-transition-curtain.hold` |
| 3 | Oriented-box car collisions | **Done** | `src/physics/CollisionSystem.js`, follow distance in `AiRivalController.js`, per-pair event throttle in `RaceSessionController.js`; tests in `coreSystems.test.js` |
| 4 | AI steering, per-car corner speeds, difficulty spread | **Done** | `AiRivalController.js`, `ArcadeVehicleController.getMaxYawRateRadPerSec`, `RacingLine.js` (`gripMps2`), `AiPersonalities.js`; `tests/aiBalance.test.js` |
| 5 | Positional rival engine audio | **Half done** — audio side written, **not wired** | `AudioEngine.updateRivalEngines()` exists; nothing calls it |
| 6 | Smooth trauma-based camera shake | **Tests only** (parked, skipped) | `tests/cameraShake.test.js`; plan below |
| 7 | Per-car braking and steering response | Not started | `src/vehicle/CarCatalog.js` |
| 8 | Cheaper Harbor rendering | Not started | `src/world/WorldPopulator.js` |
| 9 | HUD writes only on change | Not started | `src/ui/HudController.js` |

## How to measure (all deterministic or GPU-real, none need the app window)

- **Unit tests:** `npx vitest run` → expect `49 passed, 4 skipped`.
- **Race simulation (headless, ~1 s):** `npm run sim` or `node tools/race-sim.mjs --json out.json`. Handling per car + 9 races (3 tracks × Rookie/Pro/Ace) with a reference bot. Compare against `docs/process/improvement-pass-data/sim-current.json` (current) and `sim-baseline.json` (before the pass).
- **AI diagnostics:** `node tools/diag/diag-walls.mjs "$(pwd)"` (every AI barrier hit with the AI's state), `node tools/diag/diag-collisions.mjs "$(pwd)" redrock-canyon-gp ace` (contact classification).
- **Browser (headless Chrome on the real GPU, no window needed):** start the dev server, then
  `BOOP_CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/browser-qa/run.mjs .claude/skills/game-qa/scripts/cdp.mjs http://localhost:5173/ 1366 768 race harbor-town-sprint 15 uncapped`
  Tasks: `gpu`, `race` (fps, p95/p99, stalls, late shader compiles, draw calls, frozen frames), `late` (which programs compile after the countdown and why), `shot` (screenshot). `tools/browser-qa/matrix.mjs` runs builds × tracks × viewports; serve an old build on another port for before/after (e.g. `git archive <ref> index.html package.json vite.config.js src public` into a temp folder, copy `node_modules`, `npx vite <folder> --port 5181`).
- The page helpers need the DEV handle `window.__ROADFLARE__` (dev server only, not `vite preview`).

## Remaining work, step by step

**5. Wire rival engine audio** (`audio-design`)
1. In `main.js` `onFixedStep`, after `audioEngine.updateEngine(...)`, build a reused array of `{ x, y, z, vx, vz, rpmNorm, throttle, isBoosting, engineProfile }` from `rs.racers.slice(1)` (`controller.state` + `carWrapper.carPhysicsRoot.position` + `carWrapper.spec.engineProfile`) and call `audioEngine.updateRivalEngines({ active, listener, rivals })` with the camera position/forward (`camera.getWorldDirection`) and the player's velocity as the listener.
2. Pass `active: false` on pause, results and menus (same conditions as `updateEngine`).
3. Expose `audioEngine` on `window.__ROADFLARE__` in DEV and check in a browser run: nearest-3 assignment, panner positions, gain falls with distance, pitch rises on approach (Doppler clamp 0.85–1.18). Then listen on headphones.

**6. Camera shake** (`game-feel`) — make `tests/cameraShake.test.js` pass, then remove its `.skip`:
- In `ChaseCameraController.js` replace `shakeIntensity` + `Math.random()` with `trauma` (hits add, clamp 1, linear decay `SHAKE_TRAUMA_DECAY_PER_SEC = 1.6`/s) and export a pure `computeShakeOffset(trauma, timeSec, out)`: `s = trauma²`; `x = 0.45·s·(sin(2π·11t) + 0.5·sin(2π·17.3t + 1.3))/1.5`, `y = 0.34·s·(sin(2π·13.1t + 0.7) + 0.5·sin(2π·19.7t + 2.1))/1.5`, `roll = 0.022·s·sin(2π·7.3t + 0.4)`. Apply x along the camera's right vector, y world-up, roll after `lookAt`. Add `getShakeTrauma()`. `setShakeEnabled(false)` zeroes trauma.
- Existing callers' amounts were tuned for the linear random shake; at `I = 0.6` the new peak (~0.16 m) matches the old one, small hits get quieter and big hits stronger, which is the intent.

**7. Per-car braking and steering** (`physics-tuning`) — data only: `serviceBrakeDecelMps2` and `steerResponseRate` already exist in `DEFAULT_VEHICLE_CONFIG`; set them per car in `CarCatalog.js` from `displayStats` (e.g. heavy pickup/SUV slower to brake and turn in, buggy/tuner quicker). Check with `npm run sim` (handling table should spread) and `tests/aiBalance.test.js` (AI must still pass).

**8. Harbor render cost** (`threejs-performance`) — baseline Harbor: `162–189` avg / `214–249` max draw calls, `~1.9M` tris. Profile first (`run.mjs race harbor-town-sprint`), then cull distant town props and stop small props casting shadows in `WorldPopulator.js`. Keep the look; compare screenshots with `run.mjs shot`.

**9. HUD writes** (`game-ui-ux`) — `HudController.update` rewrites text, `innerHTML` (position badge) and styles 50×/s whether or not they changed. Add tiny `setText/setStyle/setAttr` helpers that skip identical values; count DOM mutations per second with a `MutationObserver` before/after.

Finally: refresh `TEST_REPORT.md` §5 with a full before/after run and add each item to `DEVELOPMENT_LOG.md`.

## Known open issues and gotchas

- **Residual launch stalls (0.1–0.25 s)** during the countdown/"GO" with no shader compile or texture upload: most likely ANGLE's per-vertex-layout D3D11 shader work, which WebGL cannot pre-warm. Acceptable for now.
- **Warm-up lengthens the launch** curtain from ~0.6 s to 1.8–3.1 s on a cold start (faster once shaders are cached by the browser).
- **AI field spread** grew with the weaker rubber band (avg first-to-last `117–432 m → 153–619 m`). If races feel lonely on Rookie, raise Rookie `rubberBandDown` rather than the catch-up.
- **The in-app Browser pane stops rendering when hidden** (0 fps), so live FPS checks need the window visible; the headless runner above avoids this.
- **The preview tool always serves the main checkout**, not a worktree; run Vite yourself for a worktree (`npx vite --port 5180 --strictPort` in the worktree folder).
- **Other sessions worked in the main checkout at the same time** (rename to Roadflare, HUD/CSS, scenery shadows, AI names, an unrequested commit + merge of this branch). Check `git log` before resuming.
- The racing line's banked-corner speed bonus is fictional (the physics gives banking no grip). Removing it alone made no measurable difference; left as is.
