# Roadflare — Architecture Overview

Roadflare uses a **4-layer modular Vanilla JS + Three.js architecture** structured so gameplay simulation (`src/vehicle/`, `src/race/`, `src/physics/`) has **zero dependency on Three.js**, enabling 1:1 porting to Unity 6 C# `MonoBehaviour` and `ScriptableObject` components.

## System Layer Diagram

```mermaid
flowchart TD
    CFG["src/config/GameConfig.js\n(Tuning, Rules, AI, Camera, Audio, VFX, Input, PHYSICS_LAYERS)"]
    CORE["src/core/\nMathUtils, SeededRng, EventBus (GAME_EVENTS),\nGameStateMachine, GraphicsProfile, InputManager, SaveSystem, AssetManager"]

    MAIN["src/main.js\n(GameManager Composition Root, Loop, State Wiring)"]
    CUP["src/race/CupSessionManager.js"]
    WARM["src/render/ShaderWarmup.js"]
    DBG["src/debug/DebugOverlay.js (DEV-only)"]

    SIM["Pure Simulation Layer (Zero THREE)\nArcadeVehicleController, Gearbox, RacingLine,\nAiRivalController, CollisionSystem, RaceSessionController"]
    VIEW["Three.js World & Render Layer\nRenderer, Environment, PostFX, PoseInterpolator,\nTrackSampler, TrackMeshBuilder, TerrainBuilder,\nWorldPopulator, Backdrop, CarBuilder, VfxManager, ChaseCameraController"]
    IO["IO & Presentation Layer\nAudioEngine, HudController, MenuController, MenuNavigator"]

    CFG --> SIM
    CFG --> VIEW
    CFG --> IO
    CORE --> MAIN
    CORE --> SIM
    CORE --> IO
    MAIN --> CUP
    MAIN --> WARM
    MAIN --> DBG
    MAIN <--> SIM
    MAIN --> VIEW
    MAIN --> IO
```

## Runtime Execution Loop (`GraphicsProfile.createBoundedLoop`)

1. **Variable Frame Delta Clamping:** `rawDt` is clamped to `SIMULATION_CONFIG.maxFrameDeltaSec` (`0.05 s`) to avoid spiral-of-death steps after tab focus restores.
2. **Fixed `60 Hz` Simulation (`fixedDt = 1/60`, max `4` sub-steps/frame):**
   - `inputManager.recomputeState()` reads keyboard (`Map` O(1)), touch controls, or polled gamepad axes/buttons.
   - `raceSession.updateFixed(dt, playerInput)` steps `ArcadeVehicleController` (`player` + `5` `AiRivalController`s), resolves 2D SAT car-to-car `CollisionSystem` boxes (pooled `_events`), enforces track corridors, updates checkpoints/laps/ghosts/rankings (`_sortedRacers`, `_liveStandings` pooled), and emits `GAME_EVENTS` on `EventBus`.
   - `PoseInterpolator.snapshot()` stores `prevPose` before each physics step.
3. **Render Tick (`onFrameRender` at display refresh, e.g., 60/100/144 Hz):**
   - `PoseInterpolator.apply(alpha)` interpolates car visuals smoothly between `prevPose` and `currPose`.
   - `chaseCamera.updateRace(dt)` applies speed/boost/upshift/impact FOV kicks, wall-corridor lateral clamping, and `trauma²` shake.
   - `worldPopulator.update(dt, camera)` updates Harbor Town spatial zone culling (`HarborTownNorthZone`, `HarborTownSouthZone`, `HarborMarinaDistrict`, `HarborTownNearDetails`) and skips hidden animated batches.
   - `audioEngine.updateEngine(...)` + `updateRivalEngines(...)` + lookahead synth scheduler.
   - `hudController.update(...)` updates DOM telemetry through `WeakMap` value/style caches and zero-alloc `worldToMapInto` minimap markers (`requestAnimationFrame` CSS animations, zero synchronous layout reflows).
   - `postFx.render()` (PMREM IBL + SMAA + selective bloom + tone mapping), then `PoseInterpolator.restore()` restores authoritative physics positions.

## State Machine (`GameStateMachine`)

`LOADING` → `MAIN_MENU` ↔ (`GARAGE` | `TRACK_SELECT` | `SETTINGS` | `HOW_TO_PLAY` | `CREDITS`) → `RACE` (`COUNTDOWN` → `RACING` → `FINISHING`) ↔ (`PAUSED` → `SETTINGS`/`HOW_TO_PLAY`) → `RESULTS`.

## Memory & Resource Ownership Rules

- Shared static assets (`AssetManager`) persist across races.
- Cloned per-scene textures are tagged `tex.userData.ownedByScene = true` and freed in `WorldDisposal.disposeHierarchy()` on every track unload (`RaceScene.unload()`).
- Pre-merge detached geometries in `CarBuilder`, `TrackMeshBuilder`, `WorldPopulator`, and `GarageStage` are disposed immediately after merging.
- Module-scoped procedural `CanvasTexture` caches expose `disposeProceduralCaches()` called on `webglcontextlost`.
- All `?debug` overlays and `window.__ROADFLARE__` hooks live strictly behind `import.meta.env.DEV`.
