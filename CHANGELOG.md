# Changelog

All notable changes across the 6-phase Roadflare polish & Unity 6 URP preparation pass.

## [1.1.0] - 2026-12-04 (6-Phase Polish & Unity 6 URP Prep)

### Phase 1 — Quick Wins
- **Stability:** Guarded `launchRace()` promise rejections (`curtain` cleanup + error fallback) and added hidden-tab auto-pause during shader warm-up; fixed showroom turntable and paused-overlay `PoseInterpolator` stutter; disposed `warmupTarget` on `webglcontextlost`.
- **GPU Memory Leaks:** Tagged cloned per-scene textures (`userData.ownedByScene = true`) for deterministic disposal in `WorldDisposal`, disposed detached pre-merge geometries across all 4 static merge helpers, and verified flat `geometries`/`textures` across 10 consecutive restarts.
- **Determinism & State Safety:** Derived `SaveSystem` track stats dynamically from `TRACK_DEFINITIONS`; replaced `performance.now()` in `updateCountdownRev` with fixed-timestep `countdownClockSec`; capped Time Attack `recordedGhostSamples` at `6000`.
- **UI & Tooling:** Removed leftover Cup Points UI copy; gated redline shift-LED flashing and pop animations behind `settings.reducedMotion`; added explicit `WEBGL2_UNSUPPORTED` error handling and GPU memory stats in DEV `?debug`.

### Phase 2 — Stability & Architecture Refactor
- Centralized gameplay tuning, camera/audio/VFX constants, `INPUT_ACTIONS`, and `RACE_RULES_CONFIG` in `src/config/GameConfig.js`.
- Extracted zero-dependency `src/core/MathUtils.js`, `src/core/Logger.js`, `src/race/CupSessionManager.js`, `src/render/ShaderWarmup.js`, and DEV-only `src/debug/DebugOverlay.js`.
- Removed `three` imports from `Gearbox.js`, `RacingLine.js`, `ArcadeVehicleController.js`, `AiRivalController.js`, and `AudioEngine.js`.
- Added typed `GAME_EVENTS` on `EventBus`, frame-rate-independent `expDampFactor` smoothing, `codeToAction` O(1) input lookup `Map`, NaN/zero-`dt` vehicle physics guards, shared `findClearestResetLane()` reset logic, and normalized `AI_STATES`.

### Phase 3 — Game Feel & Audio Pass
- Added Harbor Town corridor camera clamping, bidirectional impact FOV kick compression, gamepad Dual-Rumble haptics, and `gamepaddisconnected` auto-pause + `contextmenu` suppression during `RACE`.
- Enlarged drift-tier release sparks and triggered exhaust backfires on boost release; aligned track banking grip and camber gravity assist between `ArcadeVehicleController` and `RacingLine`.
- Added 12-voice `playOneShot` cap, `0.25s` music crossfades, countdown/fanfare ducking, subtle SFX pitch jitter, dual-oscillator Safari `.ogg` engine fallback, and `tools/export-synth-audio.html` OfflineAudioContext WAV baker.

### Phase 4 — Visual & UI Polish Pass
- Linear-lifted `public/assets/textures/asphalt_diff.jpg` and switched `TrackMeshBuilder` asphalt materials to Unity URP-compliant `[0, 1]` tints (`0xdce2ea` / `0xf7ece0`), verified identical via before/after screenshots.
- Generated cylindrical UVs and bound `sand-diff` + `rock-nor` on Redrock sandstone arches (`Inst_DesertStratifiedArch`) with warm strata calibration.
- Added `disposeProceduralCaches()` hooks on `TrackMeshBuilder` and `CarBuilder`.
- Replaced forced synchronous `offsetWidth` HUD reflows with `requestAnimationFrame` class restarts, moved Results shortcuts cleanly into `MenuController`, routed `#btn-pause-menu` through `onAbortRaceToMenu()`, and added directional `◄ RIVAL` / `RIVAL ►` badges.

### Phase 5 — Performance Pass
- Pooled `CollisionSystem` impact events (`_events` / `_eventPool` 15 slots) and added per-car collider half-extents.
- Added zero-allocation `projectWorldPositionInto` and `worldToMapInto` in `TrackSampler`, pre-allocated `RaceSessionController` ranking/standings pools, and updated hot 60 Hz vehicle/camera/minimap callers.
- Skipped 0-count balloon `InstancedMesh` allocation on Harbor/Redrock in `Backdrop`, removed roadside hay/tire shadows, guarded hidden animated boat/fountain/lighthouse updates, and tightened Harbor Town Z-zone culling (Harbor Town `69.3 FPS -> 99.9 FPS`, peak GPU render `19 ms -> 5 ms`).

### Phase 6 — Unity-Prep, Verification & Docs
- Added deterministic `src/core/SeededRng.js`, `PHYSICS_LAYERS` matrix in `GameConfig.js`, zero-dep `tools/lint-check.mjs` (`npm run lint`), `// UNITY:` coordinate & shader comments (`L-01`, `L-02`), `tools/export-unity-data.mjs` JSON exporter (`npm run export:unity`), and `tools/export-unity-assets.html` PNG texture baker.
- Authored `UNITY_PORTING_GUIDE.md` (with 4 starter C# scripts + Editor JSON importer), `docs/ARCHITECTURE.md`, `CHANGELOG.md`, and refreshed `README.md`, `GAME_DESIGN_DOCUMENT.md`, `ASSET_CREDITS.md`, and `docs/process/TEST_REPORT.md`.
