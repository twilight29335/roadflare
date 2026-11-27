# Roadflare — Permanent Agent Rules

These rules apply to every task in this workspace. Read `PROJECT_BRIEF.md`, `ROAD_DATA_SPEC.md`, and the relevant section of `docs/process/PHASE_PROMPTS.md` before editing.

## 1. Course requirements are protected

1. The original course PDF, its independently extracted text (`references/COURSE_NOTES_EXTRACTED.txt`), the official Module 07 instructions, and instructor clarifications are the authoritative evidence sources for academic requirements.
2. A requirement explicitly stated by the course or instructor is **uncuttable**. Never remove, defer, weaken, or replace it using the project schedule cut order.
3. Phase 0 must check every proposed cut item against the actual course instructions before Phase 1 can approve the MVP.
4. Earlier handouts or activities (Handouts 01–06 and the 6-part, 60-point Game Concept Activity) must not be silently treated as the finals rubric. Record their source and status separately.
5. Never claim course compliance without exact source-page evidence and a working implementation or deliverable test.

## 2. Non-negotiable technical constraints

1. Use **Three.js** as the only 3D rendering/game framework, **vanilla JavaScript ES modules**, **HTML/CSS**, and **Vite**. Do not add Unity, Unreal, Godot, another renderer, React/Vue, or a separate physics engine without explicit owner approval.
2. Use **free assets only**. Verify the license and attribution for each specific asset. Record title, creator, source URL, license, attribution, local path, and use in `ASSET_CREDITS.md`.
3. Build a clean, stylized **procedural Three.js sports car fallback** (distinct body, cabin/windshield, wheel arches, spoiler/taillights, and rotating wheels) immediately in Phase 2 so asset hunting never blocks gameplay development. If an imported GLB car is used, it must pass license and isolated wrapper verification first.
4. Never use ripped, extracted, pirated, paid, or unlicensed assets. Do not copy the logos, brand identities, maps, UI, music, cars, or distinctive protected expression of existing racing franchises.
5. The game is called **Roadflare** (owner's choice, 2026-11-28). It was first renamed from the working title `HORIZON` to Kestrel Run (2026-11-27) because HORIZON, "Festival" and "Horizon Cup" echoed an existing racing franchise. Do not reintroduce those names. Car and paint names must not reference real makes or models (the playable car meshes are fan models of real cars, credited in `ASSET_CREDITS.md`; the owner chose to keep them).

## 3. Scope and game-outcome quality rules

1. **Proposed MVP:** One connected countryside + small-town environment, one point-to-point race event, a responsive controllable car, ordered checkpoints, two competitive AI rivals (subject to final scope approval), and a complete HUD/menu/results loop as specified in `PROJECT_BRIEF.md`.
2. Suburb, modern city, civilian traffic, additional events, and advanced drift polish are stretch/scope candidates unless the verified rubric requires them.
3. **Rubric protection overrides every scope-cut rule.** Before cutting or deferring any feature, check `REQUIREMENT_TRACEABILITY.md`. If a feature is course-required, preserve it and rebalance other scope instead.
4. Phase 1 cannot approve or lock the MVP until the actual submission deadline is entered in `PROJECT_BRIEF.md` and the owner approves the scope. If the instructor has confirmed there is no fixed deadline, record that confirmation and its source.
5. First implement a **point-to-point event**. Add laps only if the verified course requirement or owner explicitly asks for them.
6. Do not add a story unless the verified rubric asks for one or the owner approves it.
7. **Arcade feel and visual readability are core requirements:**
   - Driving must feel smooth, responsive, and forgiving: speed-sensitive steering, controlled lateral grip/slip, visual chassis pitch/roll and wheel spin/steer on `CarVisualRoot`, dynamic chase-camera FOV/follow response, and **smooth sliding along road boundary barriers** (scraping an edge must not dead-stop or snag the car).
   - The transition from open **Countryside** (fields, rolling hills, tree clusters, sweeping bends, rural fences/guardrails) into **Small Town** (curbs/sidewalks, houses, shops, streetlights, tighter corners, landmark finish gate) must be visually distinct and readable at racing speed.

## 4. One road definition for all road systems

Every road is defined by one spline centerline plus its width. Road mesh, shoulder/curb skirts, markings, road edges/collision, roadside prop offsets, route samples, AI waypoints, checkpoints, race progress, and debug visualizations must be generated from that shared definition and shared samples. Do not hand-author parallel copies of road geometry or paths. Follow `ROAD_DATA_SPEC.md`.

MVP roads must be at-grade and flat or gently sloped, with explicit vertical offset/skirt geometry or depth bias so road surfaces never Z-fight with underlying terrain. Overpasses, underpasses, bridges crossing another drivable road, stacked crossings, and complex grade-separated geometry are stretch goals only unless the rubric explicitly requires them.

## 5. Coordinate and imported-car conventions

- `1 Three.js world unit = 1 meter`.
- World up: `+Y`.
- Vehicle simulation/root forward: local `-Z`.
- The physics/gameplay root (`CarPhysicsRoot`) is centered on the vehicle centerline, halfway between axles, at ground level.
- Keep a separate visual wrapper (`CarVisualRoot`) beneath `CarPhysicsRoot`. Correct each imported model's measured scale, pivot, and forward orientation **inside `CarVisualRoot` only**, and apply visual suspension pitch/roll tilt there so physics transforms stay clean.
- Do not assume every GLB has the same forward axis. Inspect each asset in an isolated scene. Store its yaw/scale/pivot correction in asset-specific metadata. Never compensate by changing steering, camera, waypoint, or world-axis logic.
- The procedural fallback must follow the canonical `-Z` simulation forward axis directly.

## 6. Debug and production rules

1. Implement `?debug` tools during Phase 3: FPS, frame time, draw calls, triangle count, speed, route progress, road centerline and edges, route samples, checkpoints, AI waypoints/state, and safe teleport/reset to the start or selected checkpoint as systems become available.
2. Debug modules and query-string activation must be development-only using Vite's compile-time `import.meta.env.DEV` gate. The production build must not show, activate, or expose the debug UI/tools. Verify this in the built app.
3. Keep debug tools accurate. Show actual values and state; do not invent speed, progress, AI state, or frame-time values.

## 7. Mandatory task workflow

For every phase/task:

1. **Inspect** the current workspace, source files, dependencies, and assets before editing.
2. **Plan** the smallest scoped change and list the files expected to change.
3. **Implement** only the approved phase/task. Preserve existing working behavior.
4. **Run** the dev server, checks, and production build as applicable.
5. **Verify** in the real browser/game. Code inspection alone is not acceptance evidence.
6. **Fix** regressions introduced by the task.
7. **Report** exact files changed, tests run, observed results, failures, limitations, and next action.
8. Update `docs/process/DEVELOPMENT_LOG.md`, `REQUIREMENT_TRACEABILITY.md`, and `docs/process/TEST_REPORT.md` when relevant.
9. Do not start the next phase until the current phase's measurable pass criteria are met, or the owner approves a documented exception.

## 8. Repeatable testing and honesty

- Use test-machine label `TEST-PC-01`, and record its actual manufacturer/model, CPU, GPU, RAM, OS, Chrome version, hardware-acceleration status, and viewport in `docs/process/TEST_REPORT.md`. Never invent specifications.
- Test Chrome Stable at both `1366×768` and `1920×1080`.
- For the three-race AI acceptance test, reset to the same start state and use a fixed route, fixed AI setup, traffic disabled (unless course-required), and a fixed random seed (`424242` unless the project config explicitly records another seed). Record these settings in `docs/process/TEST_REPORT.md`.
- If a target fails, record actual measurements and optimize or request approval to change the target. Never mark a failed target as passed.
- Never fake features, AI, position, speed, checkpoints, results, asset licenses, performance numbers, build outcomes, or test results.

## 9. Single Unified Graphics Profile & Low-End Device Compatibility (Non-Negotiable)

Roadflare uses **one unified graphics configuration** (no multi-tier `LOW / MEDIUM / HIGH / AUTO` settings menu). The single visual profile must be engineered from the start to look vibrant and cohesive in daytime while remaining smooth and playable on low-end computers and integrated graphics.

### 9.1 Performance & Render Budget (Amended 2026-11-22 by Owner Approval)
- **Standard target:** Average `>=55 FPS` over a repeatable 60-second gameplay run, with 95th-percentile frame time `<=20 ms`.
- **Low-end baseline floor:** Must maintain a stable, playable `>=30 FPS` on a low-end baseline (4-core CPU, 8 GB RAM, integrated graphics, Chrome Stable at `1366×768`).
- **Draw calls:** Target `<=250` draw calls; hard cap `300` in normal gameplay view.
- **Pixel ratio:** Cap renderer pixel ratio at `Math.min(window.devicePixelRatio, 1.5)` (or `1.0` via resolution scale slider for low-end devices) to prevent fill-rate bottlenecks on high-DPI integrated displays.
- **Lighting, shadows & post-FX:** Daytime HDRI IBL + hemisphere fill + directional sun lighting plus an under-car contact shadow mesh so vehicles always look grounded; at most **one** directional shadow map (`<=2048×2048` max) focused around the player camera frustum; lightweight single-pass merged post-processing (`postprocessing`: SMAA, selective bloom, vignette, tone mapping) is permitted within the FPS budget.
- **Textures & geometry:** World textures maximum `2048×2048` (prefer `1024×1024` or compressed textures where supported); no more than `3,500` visible repeated-prop instances in the active view.
- **Player-facing UI hygiene:** Never leak academic/development jargon (e.g., "Handout 05", "Phase 7", "0.88x AI", "procedural") into player-facing menus or HUD copy.

### 9.2 Required Optimizations for the Unified Profile
1. **`InstancedMesh` for repeated props:** Batch repeated trees, fences, rocks, road posts, streetlights, and modular buildings using `THREE.InstancedMesh` to keep draw calls low.
2. **Horizon fog + sensible draw distance:** Match scene distance fog (`THREE.Fog` / `THREE.FogExp2`) to the daytime horizon sky color so far-plane culling is visually seamless without rendering the entire map at full detail.
3. **Frustum culling & spatial chunking:** Group static roadside/district geometry into spatial chunks so off-screen chunks are automatically frustum-culled by Three.js.
4. **Zero per-frame allocations:** Reuse module-scoped scratch `Vector3`, `Quaternion`, `Matrix4`, and `Box3` objects inside the update loop to prevent garbage-collection stutters.
5. **Object pooling:** Pool transient visual effects (nitro particles, tire dust/skid marks, checkpoint burst cues) rather than creating and destroying meshes during races.
6. **Pre-import asset hygiene:** Inspect and optimize GLB/GLTF models before integrating; reject bloated high-poly free assets that break the draw-call or triangle budget.

### 9.3 Restrictions
- Do not build multiple graphics presets (`LOW/MEDIUM/HIGH/AUTO`); invest that engineering budget into making the single unified profile both visually appealing and fast.
- Do not sacrifice essential gameplay mechanics or road readability to save performance.
- Do not expand world size at the expense of frame rate.
- Every new visual feature must be evaluated against the draw-call (`<=150` target / `200` cap) and frame-time budgets.
