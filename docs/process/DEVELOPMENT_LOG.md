# HORIZON — Development Log

## Phase 0 — Course Evidence, Extraction, and Workspace Audit (`2026-11-22`)

### 1. Objective
Execute Phase 0 only per `PHASE_PROMPTS.md`, `AGENT_RULES.md`, `PROJECT_BRIEF.md`, `ROAD_DATA_SPEC.md`, and `COURSE_PDF_IMPORT.md`:
- Audit existing workspace files and preserve all current files untouched.
- Ensure `references/Game_Development_Course_and_Finals_Project_Notes.pdf` and `references/COURSE_NOTES_EXTRACTED.txt` exist and are page-marked (`[PDF PAGE 1]`–`[PDF PAGE 4]`).
- Verify `references/COURSE_NOTES_EXTRACTED.txt` page-by-page against the original PDF, including visual inspection of images, diagrams, and tables.
- Separate earlier lesson handouts (`Handouts 01–06`) and the pre-finals 6-part, 60-point Game Concept Activity (`06 Task Performance 1 - ARG`) from the actual **Module 07 Finals** (`07 Project Development (Final)`).
- Extract exact finals deliverables, grading rubric, submission deadline, permitted engine/version, target platform, team size, and AI/tool restrictions with page citations — or mark absent items `NEEDS CLARIFICATION` and draft instructor questions.
- Create `REQUIREMENT_TRACEABILITY.md` and `DEVELOPMENT_LOG.md`, and update Section 1 of `PROJECT_BRIEF.md`.
- Cross-check every proposed MVP feature and non-required scope-cut item against confirmed course requirements without writing game code, approving scope cuts, or locking the MVP.

---

### 2. Workspace Audit & Preservation

#### Initial Workspace Files Found (All Preserved)
| Path | Size (Bytes) | Status |
|---|---:|---|
| `AGENT_RULES.md` | `11,298` | Read completely; preserved unchanged |
| `COURSE_PDF_IMPORT.md` | `3,300` | Read completely; preserved unchanged |
| `Game_Development_Course_and_Finals_Project_Notes.pdf` | `124,992` | Inspected visually (all 4 pages); preserved at root and copied unchanged to `references/Game_Development_Course_and_Finals_Project_Notes.pdf` |
| `PHASE_PROMPTS.md` | `11,518` | Read completely; preserved unchanged |
| `PROJECT_BRIEF.md` | `28,812` | Read completely; updated verified course-evidence section (`§1` and header status notes) |
| `README.md` | `5,470` | Read completely; preserved unchanged |
| `ROAD_DATA_SPEC.md` | `11,717` | Read completely; preserved unchanged |
| `START_HERE_PROMPT.md` | `1,816` | Read completely; preserved unchanged |

> **Code & Scaffolding Check:** No `src/`, `package.json`, `vite.config.js`, or game code exists in the workspace yet. Per Phase 0 rules, zero game code or scaffolding was created.

#### Files Created or Updated in Phase 0
1. `references/Game_Development_Course_and_Finals_Project_Notes.pdf` — Exact binary copy (`124,992` bytes) of the root course PDF placed in the canonical `references/` directory per `COURSE_PDF_IMPORT.md` §1 (while also keeping the root PDF intact).
2. `references/COURSE_NOTES_EXTRACTED.txt` — Complete page-marked (`[PDF PAGE 1]` to `[PDF PAGE 4]`) text extraction generated via Python `3.12.10` + PyMuPDF (`fitz` / MuPDF `1.28.6`) per `COURSE_PDF_IMPORT.md` §2 Option B (`167` lines).
3. `PROJECT_BRIEF.md` — Updated header gate status and Section 1 (`## 1. Course evidence: confirmed, separated, and unknown (Phase 0 Verified)`) with exact `[PDF PAGE N]` citations.
4. `REQUIREMENT_TRACEABILITY.md` — Created full source-backed requirement traceability matrix separating Module 07 Finals gates (`FIN-01`–`FIN-07`), the earlier 60-point Game Concept Activity (`GCA-01`–`GCA-06`), Handouts 01–06 terminology (`H01`–`H06`), proposed MVP features (`MVP-01`–`MVP-11`), and proposed scope-cut/watch items (`CUT-01`–`CUT-06`, `CHK-01`–`CHK-06`).
5. `DEVELOPMENT_LOG.md` — Created this development log.

---

### 3. Page-by-Page PDF Verification Summary

- **PDF Filename:** `references/Game_Development_Course_and_Finals_Project_Notes.pdf` (`4` pages total).
- **Course Identified in PDF Header/Footer:** `STI IT2012 Game Development` (`STI IT2012 | Handouts 01 to 06 and the finals module`).
- **Page 1 (`[PDF PAGE 1]`):** Text-only page. Contains document title, overview of the folder (`six lesson handouts` through `06 Levels` plus screenshot of `07 Project Development (Final)`), `01 Platforms and Player Modes` (`Handout 01, pp. 1-2`), and `02 Goals and Genres` (`Handout 02, pp. 1-3`). Verified 100% match with `COURSE_NOTES_EXTRACTED.txt` lines `1–33`.
- **Page 2 (`[PDF PAGE 2]`):** Text-only page in the compiled notes PDF. Contains `Players Story and Characters`, `03 Player Elements` (`Handout 03, pp. 1-2`, including a prose description of the Myers-Briggs 4-preference-pair diagram from page 2 of Handout 03), and `04 Story and Character Development` (`Handout 04, pp. 1-3`, including a prose reference to the Three-Act Structure diagram on page 1 of Handout 04). Verified 100% match with `COURSE_NOTES_EXTRACTED.txt` lines `35–67`.
- **Page 3 (`[PDF PAGE 3]`):** Text-only page. Contains `Gameplay and Level Design`, `05 Gameplay` (`Handout 05, pp. 1-3`: Rules and outcomes, Interactivity and game theory, Challenges and goals, Balance), and `06 Levels` (`Handout 06, pp. 1-3`: Objectives, flow, duration, availability, relationship, and progression; Time; Space). Verified 100% match with `COURSE_NOTES_EXTRACTED.txt` lines `69–101`.
- **Page 4 (`[PDF PAGE 4]`):** Mixed text, embedded image, and two tables. Visually inspected in full:
  - *Section 1 (`Finals Project Development`):* Explains that `Finals.png` shows only `"07 Project Development (Final)"` and explicitly notes that exact deliverables, deadline, rubric, required engine or version, platform, team size, game scope, and submission format remain unverified.
  - *Visual Element 1 (`Finals.png | Course module heading`):* Dark UI screenshot showing only the text `"07 Project Development (Final)"` with a dropdown arrow (`v`). No body content or instructions appear inside the image.
  - *Section 2 & Table 1 (`Earlier Game Concept Activity`):* Explains `06 Task Performance 1 - ARG` (video game concept across 6 items worth 10 points each = 60 points total) and lists all 6 items mapped to Handouts `05` and `06`.
  - *Section 3 (`How the Lessons Fit the Project`):* Explains how Handouts `01–06` and the 60-point concept activity connect, and states: *"The 60-point activity documents the concept stage. The grading and submission details for Module 07 remain open."*
  - *Section 4 & Table 2 (`Files Reviewed`):* Lists the 7 source files reviewed (`Game Dev 01_Handout_1(35).pdf` through `Game Dev 06_Handout_1(35).pdf` plus `Finals.png`). Verified 100% match with `COURSE_NOTES_EXTRACTED.txt` lines `103–167`.

---

### 4. Key Decisions, Protections, and Watch Items

1. **Separation of Earlier Activity vs. Finals Rubric:** Confirmed on `[PDF PAGE 4]` that the 6-part, 60-point rubric belongs to `06 Task Performance 1 - ARG` (concept stage), not the unverified Module 07 Finals rubric. However, all 6 items (`GCA-01`–`GCA-06`) are preserved in our baseline design and GDD template.
2. **Three Watch Items Protected from Premature Cutting:**
   - **Level availability, relationship, and progression (`GCA-06` / `CUT-06`, `[PDF PAGE 3]`, `[PDF PAGE 4]`):** If the Finals rubric grades multi-level progression strictly, HORIZON will configure 2–3 linked point-to-point stages across the connected Countryside-to-Town road network unlocking sequentially (`PROJECT_BRIEF.md` §4.4).
   - **Difficulty options or adjustment (`H05-BAL` / `CHK-01`, `[PDF PAGE 3]`):** Handout 05 mentions difficulty options/adjustment under Balance. If required by the instructor, a lightweight pre-race AI difficulty selector (`Casual / Standard / Challenger`) can be included without impacting performance.
   - **Interactivity modes (`GCA-04` / `CHK-03`, `[PDF PAGE 1]`, `[PDF PAGE 3]`, `[PDF PAGE 4]`):** Handout 01 explicitly notes that in single-player games, the game can control the other characters (`[PDF PAGE 1]`). We need instructor confirmation that single-player `Player-to-game` interaction against 2 AI rivals satisfies the Finals interactivity requirement (no human multiplayer required).

---

### 5. Blockers & Next Action (Phase 1 Entry Gate)

Phase 1 (`GAME_DESIGN_DOCUMENT.md` and MVP scope lock) is currently **BLOCKED** pending:
1. **Actual submission deadline** (or written confirmation from the instructor/owner that no fixed deadline exists) recorded in `PROJECT_BRIEF.md`.
2. **Permitted engine/framework and target platform confirmation** (confirming Three.js + vanilla JS + HTML/CSS + Vite running in a desktop web browser is acceptable for STI `IT2012` Module 07 Finals, or explicit owner decision to proceed at risk).
3. **Clarification of Module 07 Finals deliverables and grading rubric** (and whether single-sprint vs. multi-stage unlocking or difficulty options are required).
4. **Written owner approval of the MVP scope.**


---

## Phase 1 — Game Design Document (GDD) and MVP Scope Alignment (`2026-11-22`)

### 1. Entry Gate Resolution (Owner Confirmed `2026-11-22`)
1. **Submission Deadline Gate (`FIN-03`):** Owner confirmed **no fixed deadline / self-paced workflow** (`AGENT_RULES.md` §3.4 entry gate satisfied and recorded in `PROJECT_BRIEF.md`).
2. **Engine, Platform, and Deliverable Risk Gate (`FIN-01`, `FIN-04`, `FIN-05`):** Owner approved proceeding with **Three.js + vanilla JavaScript ES modules + HTML/CSS + Vite** targeting Desktop Chrome Stable (`1366×768` and `1920×1080`), delivering a playable build, source code, `GAME_DESIGN_DOCUMENT.md`, and verification documentation while explicitly accepting the unverified Module 07 engine/platform risk.
3. **Course Rubric Watch Items (`GCA-06` Level Progression & `H05-BAL` Difficulty Options):** Owner approved implementing the primary Countryside-to-Town point-to-point race in **Phase 6** and adding **3 linked progressive stages** (`Stage 1: Countryside Sprint` → `Stage 2: Town Approach` → `Stage 3: Full Horizon Run`) plus **3 pre-race AI difficulty presets** (`Casual / Standard / Challenger`) in **Phase 7** to comprehensively protect `Handout 05` Balance and `Handout 06` Level Structure criteria.

### 2. Files Created or Updated in Phase 1
- Created `GAME_DESIGN_DOCUMENT.md` — Complete course-aligned Game Design Document using STI `IT2012` terminology (`Handouts 01–06`, `[PDF PAGE 1]`–`[PDF PAGE 3]`), covering all 6 items of the 60-point Game Concept Activity (`06 Task Performance 1 - ARG`, `[PDF PAGE 4]`) with explicit provenance tags, detailing the 3 linked stages across the Countryside + Small-Town world, the Single Unified Low-End-Compatible Graphics Profile, canonical road architecture (`ROAD_DATA_SPEC.md`), vehicle wrapper (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`), arcade handling & forgiving boundary slide, 2 AI rivals with 3 difficulty presets, non-required cut order, risk register, and phase schedule.
- Updated `PROJECT_BRIEF.md` — Recorded owner deadline confirmation, engine/platform risk decision, and Phase 1 MVP scope alignment (promoting 3-stage progression and 3 AI difficulty presets into Phase 7 MVP).
- Updated `REQUIREMENT_TRACEABILITY.md` — Updated `FIN-01`–`FIN-07`, `GCA-01`–`GCA-06`, `H05-BAL`, `CUT-06`, `CHK-01`, and `CHK-03` to reflect the resolved Phase 1 gates and verified zero course-required items in the cut order.
- Updated `DEVELOPMENT_LOG.md` — Appended this Phase 1 record.

### 3. Next Action (Phase 1 Pass Gate → Phase 2)
Per `PHASE_PROMPTS.md` Phase 1 (*"Present schedule, risk, and proposed scope to the owner. Do not proceed to implementation until written scope approval"*), `GAME_DESIGN_DOCUMENT.md` and the aligned MVP scope are now presented to the owner. Once the owner approves the GDD and locks the MVP scope, proceed to **Phase 2 (Stylized procedural fallback car, free asset research, and model wrapper)**.


---

## Phase 2 — Stylized Procedural Fallback Car, Free Asset Register, and Model Wrapper (`2026-11-22`)

### 1. Objective
Execute Phase 2 per `PHASE_PROMPTS.md`, `AGENT_RULES.md` §2 & §5, and `PROJECT_BRIEF.md` §5.2, §7 & §10:
- Record owner approval of Phase 1 GDD and MVP scope lock in `PROJECT_BRIEF.md`.
- Create `ASSET_CREDITS.md` with verified licenses, attribution records, and the `CarVisualRoot` normalization metadata registry.
- Build the canonical stylized multi-part procedural Three.js sports car fallback (`src/vehicle/ProceduralCar.js`) inside the mandatory `CarPhysicsRoot -> CarVisualRoot -> ProceduralCar` wrapper (`src/vehicle/CarModelWrapper.js`).
- Verify `-Z` forward orientation, `+Y` world up, `4.50 m × 1.90 m × 1.38 m` dimensions, `minY = 0.000 m` ground contact, 4 rotating/steering 5-spoke wheels, suspension pitch/roll tilt, brake taillight emissive glow, dual nitro exhaust flame cones, under-car contact shadow quad, and isolated `CarVisualRoot` normalization for imported GLBs.

### 2. Files Created or Updated
- Created `ASSET_CREDITS.md` — Active asset register (`AST-CAR-01`, `AST-SHD-01`, `AST-WRAP-01`), `CarVisualRoot` normalization metadata registry, and pre-cleared CC0 free-asset rules.
- Created `src/vehicle/ProceduralCar.js` — Multi-part stylized Three.js sports car fallback (`createProceduralCar`) with 3 livery presets (`Apex GT` player crimson/white, `Azure Pulse` AI 1 blue/cyan, `Solar Vanguard` AI 2 amber/graphite), extruded aerodynamic wedge lower body, wide front/rear fender arches, tinted cockpit canopy & roof scoop, carbon front splitter & rear diffuser, LED headlights, emissive brake taillight bar, elevated GT spoiler wing, twin exhaust pipes with pooled nitro flame cones, 4 independent 5-spoke wheel assemblies (`FrontLeftWheelSteer -> WheelSpinLeft`, etc.), and a `128×256` radial-gradient under-car contact shadow quad at `Y = 0.015 m`.
- Created `src/vehicle/CarModelWrapper.js` — Canonical `CarPhysicsRoot -> CarVisualRoot -> Model` wrapper (`createCarVehicleWrapper`, `normalizeModelInsideVisualRoot`, `setVisualDynamics`, `advanceWheelSpin`, `measureBounds`).
- Created `package.json`, `vite.config.js`, `index.html`, and `src/main.js` — Isolated Phase 2 vehicle & wrapper inspection scene running on Vite (`http://localhost:5173/`).
- Updated `PROJECT_BRIEF.md` and `REQUIREMENT_TRACEABILITY.md` (`MVP-04`).

### 3. Tests & Verification Executed
1. **Canonical Bounds & Hierarchy Verification (Node.js):**
   - `player`, `rival01`, and `rival02` wrappers measured at rest:
     - `hierarchyPath`: `"CarPhysicsRoot -> CarVisualRoot -> ProceduralCar"`
     - `forwardAxis`: `"-Z (0, 0, -1)"`, `upAxis`: `"+Y (0, 1, 0)"`
     - `lengthMeters`: `4.50` (`minZ = -2.25`, `maxZ = +2.25`)
     - `widthMeters`: `1.90` (`minX = -0.95`, `maxX = +0.95`)
     - `heightMeters`: `1.38` (`minY = 0.000`, `maxY = +1.380` — exact ground contact)
     - `centerX`: `0.000`, `centerZ`: `0.000` (centered laterally and halfway between front axle `Z = -1.36 m` and rear axle `Z = +1.36 m`).
2. **Dynamic Animation & Imported-Model Normalization Check:**
   - Verified `setVisualDynamics` and `advanceWheelSpin(10)` rotate all 4 wheel spin hubs (`wheelSpinRad = -28.571 rad`), steer front wheel pivots, tilt `chassisTiltGroup` in roll/pitch while keeping wheels and contact shadow grounded, boost taillight emissive intensity (`0.75 -> 3.20`), and toggle nitro flame cones.
   - Verified `normalizeModelInsideVisualRoot` with an off-center centimeter-scale mock GLB (`450 × 140 × 190` facing `+X` at offset `(120, 90, -40)`): normalized strictly inside `CarVisualRoot` to `1.90 m × 1.40 m × 4.50 m`, `minY = 0.000 m`, centered at `(0, 0)`, while `CarPhysicsRoot` remained at `[0, 0, 0]` position, `[0, 0, 0]` rotation, and `[1, 1, 1]` scale.
   - *Bug caught & fixed during Phase 2 test:* Fixed a double-scale bug in `CarModelWrapper.js` where `scaleFactor` was applied on both `carVisualRoot` and `normalizeModelInsideVisualRoot` when `importedModel` was passed.
3. **Production Build & Dev Server:**
   - `npm run build` (`vite build`) succeeded cleanly in `1.18 s` (`dist/index.html` + `dist/assets/index-*.js`) with zero errors.
   - Started Vite dev server at `http://localhost:5173/`.
   - *Browser Webview Note:* Attempted automated screenshot capture via the `browser` subagent, which reported `no active webview browser windows connected to Language Server`. The dev server remains running at `http://localhost:5173/` for interactive visual inspection (or once the Antigravity browser pane is opened via `/browser`).

### 4. Next Action (Phase 3)
Proceed to **Phase 3 — Three.js foundation, single unified graphics profile, and `?debug` tools** upon owner instruction (and re-run the `browser` subagent check once an active webview browser window is connected).


---

## Phase 3 — Three.js Foundation, Single Unified Graphics Profile, and `?debug` Tools (`2026-11-22`)

### 1. Objective
Execute Phase 3 per `PHASE_PROMPTS.md`, `AGENT_RULES.md` §6 & §9, and `PROJECT_BRIEF.md` §8, §9 & §10:
- Implement the Single Unified Low-End-Compatible Graphics Profile (`src/core/GraphicsProfile.js`): pixel ratio cap `Math.min(window.devicePixelRatio, 1.5)`, daytime hemisphere + single directional sunlight (`1024×1024` shadow map following the player vehicle), horizon-matched distance fog (`THREE.Fog`), responsive resize handling (`1366×768` and `1920×1080`), and a zero-allocation fixed/bounded update loop (`1/60 s` fixed step, `50 ms` max delta clamp on tab resume).
- Implement the keyboard input manager (`src/core/InputManager.js`) with pause/menu focus blocking and automatic key-release on blur/visibility change.
- Implement the basic daytime test floor and reference corridor (`src/world/BasicTestFloor.js`) with anti-Z-fighting raised asphalt (`+0.03 m`), sloped gravel shoulders (`-0.02 m` outer tuck), batched `InstancedMesh` centerline dashes (`+0.038 m`), and reference route/checkpoint/AI-waypoint hooks.
- Implement the development-only `?debug` overlay and 3D visualization tools (`src/debug/DebugTools.js`) gated behind Vite's compile-time `import.meta.env.DEV` check so the production build (`vite build`) strips all debug code completely even when `?debug` is present in the URL.

### 2. Files Created or Updated
- Created `src/core/GraphicsProfile.js` — `UNIFIED_GRAPHICS_PROFILE`, `createUnifiedRenderer`, `createDaytimeSceneAndLights`, `updateDirectionalShadowFollow`, `attachViewportResizeHandler`, and `createBoundedLoop`.
- Created `src/core/InputManager.js` — `createInputManager` (`WASD`/Arrow keys, `Space` handbrake, `Shift` nitro, `R` reset, `Esc`/`P` pause, `M` mute; blocks driving input when paused or when UI controls have focus).
- Created `src/world/BasicTestFloor.js` — `createBasicTestFloor` generating a `199.78 m` (`134` samples at `1.5 m` spacing) anti-Z-fighting test road corridor, 4 reference checkpoints, and 67 AI waypoint pairs.
- Created `src/debug/DebugTools.js` — `createDebugTools` providing live rolling FPS, average & 95th-percentile frame time (`p95 ms`), draw calls (`<=150` target / `200` cap), active triangles, speed (`km/h` and `m/s`), road segment/sample index, lateral offset, route progress `%`, AI rival state hooks, 4 toggleable 3D overlay layers (`Centerline & Samples`, `Edges & Collision`, `Checkpoints`, `AI Waypoints`), and one-click safe teleport controls (`Teleport: Start`, `CP 0..3`).
- Updated `index.html`, `src/main.js`, `vite.config.js`, and `REQUIREMENT_TRACEABILITY.md` (`MVP-02`, `MVP-11`).

### 3. Tests & Verification Executed
1. **Production Build & Compile-Time `?debug` Exclusion Audit:**
   - Ran `npm run build` (`vite build`): succeeded in `1.06 s` with zero errors and zero warnings (`dist/index.html` `3.61 kB`, `dist/assets/index-*.js` `25.00 kB`, `dist/assets/three-*.js` `500.52 kB`).
   - Audited `dist/assets/*.js` for debug symbols (`horizon-debug-overlay`, `?DEBUG TELEMETRY`, `__HORIZON_DEBUG_TELEMETRY__`, `HorizonDebug3DOverlayGroup`): **all returned `False` (0 occurrences)**. Vite's compile-time `if (import.meta.env.DEV)` guard completely dead-code-eliminated `src/debug/DebugTools.js` from the production bundle.
2. **Module & Contract Verification:**
   - Verified `UNIFIED_GRAPHICS_PROFILE` parameters (`maxPixelRatio: 1.5`, `targetDrawCalls: 150`, `hardCapDrawCalls: 200`, `maxDirectionalShadowMapSize: 1024`, `maxDeltaSeconds: 0.05`, `fixedStepSeconds: 1/60`).
   - Verified `createBasicTestFloor()` generates `134` uniform samples (`199.78 m`), `4` perpendicular checkpoints, and `67` AI waypoint pairs.
   - Verified `createInputManager()` properly blocks driving input when `setBlocked(true)` is active or when UI controls hold focus.

### 4. Next Action (Phase 4)
Proceed to **Phase 4 — Arcade vehicle prototype, "juice", and forgiving boundary physics** upon owner instruction.


---

## Phase 4 — Arcade Vehicle Prototype, "Juice", and Forgiving Boundary Physics (`2026-11-22`)

### 1. Objective
Execute Phase 4 per `PHASE_PROMPTS.md`, `AGENT_RULES.md` §3.7 & §5, `PROJECT_BRIEF.md` §2.3 & §10, and `ROAD_DATA_SPEC.md` §4.3:
- Implement responsive arcade vehicle dynamics (`src/vehicle/ArcadeVehicleController.js`) using `CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`: acceleration, service braking, complete stop, reverse gear (`D / R`), speed-sensitive steering, predictable lateral tire grip/slip, handbrake turn drift initiation (`Space`), nitro boost (`Shift`), and safe track reset (`R`).
- Implement visual driving feedback ("juice") on `CarVisualRoot`: dynamic chassis roll during cornering, pitch during braking/acceleration, continuous 4-wheel rolling spin, front-wheel steering yaw, taillight brake emissive glow, and nitro exhaust flame cones.
- Implement forgiving boundary slide collision on the test track (`ROAD_DATA_SPEC.md` §4.3): clamp lateral position inside `±(widthMeters / 2 + boundaryOffsetMeters - carHalfWidthMeters)`, project velocity onto the boundary tangent with light angle-proportional friction, apply a gentle inward normal nudge, and softly align heading toward the road tangent so scraping a barrier never dead-stops or snags the vehicle.
- Implement the spring-damped third-person chase camera (`src/vehicle/ChaseCameraController.js`) with dynamic speed and nitro FOV expansion (`60° -> 74°`), cornering apex look-ahead offset, drift velocity blending, and ground-clearance floor clamp.

### 2. Files Created or Updated
- Created `src/vehicle/ArcadeVehicleController.js` — `DEFAULT_VEHICLE_CONFIG` and `createArcadeVehicleController` (zero per-frame heap allocations).
- Created `src/vehicle/ChaseCameraController.js` — `createChaseCameraController` (zero per-frame heap allocations).
- Updated `src/world/BasicTestFloor.js` — Extended curved S-bend test track (`~265 m`, `178` samples) and added batched `THREE.InstancedMesh` roadside guardrails & posts aligned with the `±5.75 m` boundary offset (`±4.80 m` car center clamp).
- Updated `index.html` and `src/main.js` — Integrated `ArcadeVehicleController`, `ChaseCameraController`, live speed/gear/handling-state/nitro HUD, and pause overlay (`Esc` / `P`) that blocks driving input when paused or when UI buttons hold focus.
- Updated `REQUIREMENT_TRACEABILITY.md` (`MVP-05`, `MVP-06`).

### 3. Tests & Verification Executed
1. **Acceleration, Nitro Boost FOV, Service Brake to Stop, and Reverse Gear Test:**
   - Reached `153.0 km/h` (`42.5 m/s`) under nitro boost with chase camera FOV expanding from `60.0°` to `74.0°` and chassis squat pitch `+0.0200 rad`.
   - Service braking brought the car to a full stop (`reachedZero: true`, `0.00 m/s`), then engaged Reverse gear (`gear: "R"`) and accelerated backward to `-12.0 m/s` (`-43.2 km/h`).
2. **Speed-Sensitive Steering & Handbrake Drift Test:**
   - Verified low-speed steering angle (`0.416 rad`) tapers smoothly to `0.200 rad` at high speed.
   - Verified holding `handbrake: true` while cornering initiates controlled drift (`isDrifting: true`, `slipAngleRad: -0.103 rad`) and chassis cornering roll (`rollAngleRad: 0.0736 rad` / `~4.2°`).
3. **Forgiving Boundary Slide & Safe Reset (`R`) Test:**
   - Drove into both left and right guardrail barriers at moderate angles: lateral offset clamped strictly at `±4.80 m` while retaining forward slide speed (`58.5 km/h` on left wall entry, `120.6 km/h` along right wall) with zero snagging or dead-stop.
   - Verified `resetToCurrentSample()` (`R` key) immediately resets lateral offset to `0.000 m` and speed to `0.0 m/s` aligned with the forward tangent.
4. **Three Consecutive Full Test Drives:**
   - Executed 3 consecutive full drives along the curved S-bend test track: all 3 completed cleanly (`progressPct: 96.1%`, `durationSec: 8.33 s`, `maxSpeedKmh: 153.0 km/h`, minimum camera height `minCamY: 2.33 m` with zero clipping or oscillation).
5. **Production Build Check:**
   - `npm run build` (`vite build`) passed in `1.18 s` with zero errors and zero warnings.

### 4. Next Action (Phase 5)
Proceed to **Phase 5 — Canonical road system and Countryside + Small-Town MVP world** upon owner instruction.


---

## Phase 5 — Canonical Road System and Countryside + Small-Town MVP World (`2026-11-22`)

### 1. Objective
Execute Phase 5 per `PHASE_PROMPTS.md`, `ROAD_DATA_SPEC.md`, `AGENT_RULES.md` §3.7, §4 & §9, and `PROJECT_BRIEF.md` §2.1, §6 & §10:
- Implement `ROAD_DATA_SPEC.md` as the single source of truth: `RoadDefinition` splines + width (`src/road/RoadDefinitions.js`) and the shared `roadSampler` service (`src/road/RoadSampler.js`) outputting `{ index, u, position, tangent, right, up, distanceMeters, curvature, widthMeters, shoulderWidthMeters, boundaryOffsetMeters, districtId, roadId }` with version-keyed caching and multi-leg `RouteDefinition` composition.
- Generate the road mesh with anti-Z-fighting shoulder/curb skirts, lane markings, sliding collision boundaries, roadside `THREE.InstancedMesh` prop transforms, route samples, AI waypoints (`3.0 m` spacing, lateral lane targets `±2.1 m`), perpendicular checkpoint gates, race progress projection, and `?debug` overlays from the exact same shared samples (`src/world/HorizonWorldBuilder.js`).
- Build the connected **Countryside** (rolling hills, open fields, tree clusters, wooden fences, guardrails, curve warning chevrons, sweeping curves) transitioning seamlessly into the **Small Town** (raised concrete curbs/sidewalks, houses, colorful shops with awnings, streetlights, tighter corners, Town Square Finish Plaza) within the `<= 150` draw-call target (`200` hard cap).

### 2. Files Created or Updated
- Created `src/road/RoadDefinitions.js` — Defines `countryside-main-01` (`"countryside"`), `town-approach-01` (`"countryside"` → `"small-town"` transition), and `town-main-01` (`"small-town"`), plus `HORIZON_ROUTES` (`countryside-to-town-sprint` full `721.93 m` run, `stage-1-countryside-sprint` `450.54 m`, and `stage-2-town-approach` `439.46 m`).
- Created `src/road/RoadSampler.js` — `roadSampler.sample()`, `roadSampler.composeRoute()`, `roadSampler.interpolateSampleAtDistance()`, and `roadSampler.invalidate()`. Enforces right-handed frame, uniform arc-length spacing (`1.5 m`), signed horizontal curvature estimation, seam connection tolerance (`<= 0.05 m`), and seam tangent alignment (`dot(t1, t2) >= 0.98`).
- Created `src/world/HorizonWorldBuilder.js` — `createHorizonWorldBuilder` generating anti-Z-fighting asphalt (`+0.032 m`), sloped countryside gravel shoulders (`-0.035 m` outer tuck), raised small-town curbs/sidewalks (`+0.145 m` top, `-0.035 m` outer tuck), white edge lines, batched `InstancedMesh` centerline dashes, guardrails, curve chevrons, wooden fences, rolling hills, tree trunks/crowns, town houses/roofs/shop awnings, streetlights, and perpendicular checkpoint gate arches.
- Created `src/world/WorldDisposal.js` — Recursive GPU geometry/material/texture disposal helper (`disposeHierarchy`) for leak-free single-source world rebuilds.
- Updated `src/vehicle/ProceduralCar.js` — Merged same-material static sub-geometries (`mergeSameMaterialGeometries`) so each procedural sports car uses only `16` draw calls instead of `64` while keeping exact `4.50 m × 1.90 m × 1.38 m` bounds (`minY = 0.000 m`) and full wheel spin/steer, chassis tilt, brake glow, and nitro flare animations.
- Updated `src/vehicle/ArcadeVehicleController.js`, `src/debug/DebugTools.js`, `index.html`, `src/main.js`, and `REQUIREMENT_TRACEABILITY.md` (`MVP-01`, `MVP-02`, `MVP-03`).

### 3. Tests & Verification Executed
1. **Alignment, Right-Handed Frame & Seam Continuity Verification:**
   - Full route (`countryside-to-town-sprint`): `482` samples, `721.93 m` total length, `monotonicOk: true`, `minRightDot: 0.99571` (zero frame flips), `maxMeshEdgeErrorMeters: 0.00003 m` (`0.03 mm` agreement between `sample.position ± sample.right * (width/2)` and actual asphalt mesh vertices).
   - Junction 1 (`countryside-main-01` → `town-approach-01`): `gapMeters: 0.00000 m`, `tangentDot: 1.00000`.
   - Junction 2 (`town-approach-01` → `town-main-01`): `gapMeters: 0.00000 m`, `tangentDot: 1.00000`.
2. **Single-Source Live Regeneration Test (`ROAD_DATA_SPEC.md` §8.2):**
   - Modified control point `#3` of `countryside-main-01` (`x: 10 -> 18`), incremented `version`, and rebuilt: sample `#50` X shifted `2.024 m -> 4.194 m`, rebuilt asphalt mesh center X at sample `#50` matched `4.194 m` (`rebuiltAligned: true`), and Checkpoint `#1` X updated automatically (`20.645 m -> 25.280 m`).
3. **Draw-Call & Instance Budget Verification (`AGENT_RULES.md` §9.1):**
   - Total draw-call meshes across the entire world + all 7 checkpoint arches + Player car + 2 AI rival cars: **`94` draw calls** (well below the `<= 150` target and `200` hard cap).
   - Total repeated-prop instances across all `THREE.InstancedMesh` batches: **`1,904` instances** (well below the `<= 2,500` limit).
4. **Three Complete Drives from Countryside to Small Town Square:**
   - Executed 3 complete drives from the Countryside starting grid across all 3 road legs into Small Town Square: all 3 completed cleanly (`progressPct: 97.1%`, `distanceMeters: 700.6 m`, `durationSec: 25.68 s`, `visitedCountryside: true`, `visitedSmallTown: true`, `roadsTraversed: ["countryside-main-01", "town-approach-01", "town-main-01"]`) with zero gaps, seam walls, or Z-fighting.
5. **Production Build Check:**
   - `npm run build` (`vite build`) succeeded in `1.31 s` with zero errors and zero warnings.

### 4. Next Action (Phase 6)
Proceed to **Phase 6 — First point-to-point race, nitro, checkpoints, and competitive AI** upon owner instruction.


---

## Phase 6 — First Point-to-Point Race, Nitro, Checkpoints, and Competitive AI (`2026-11-22`)

### 1. Objective
Execute Phase 6 per `PHASE_PROMPTS.md`, `PROJECT_BRIEF.md` §9.4 & §10, `AGENT_RULES.md` §8, and `ROAD_DATA_SPEC.md` §4.5–4.7:
- Implement the Countryside-to-Town point-to-point sprint event (`countryside-to-town-sprint`, `721.93 m`, 7 perpendicular checkpoint gates `0..6`) with a `3-2-1-GO!` pre-race countdown, elapsed race timer, sequential ordered checkpoint validation, anti-shortcut finish lock, live race rankings (`1st / 3`, `2nd / 3`, `3rd / 3`), floating 3D next-checkpoint guidance beacon, wrong-way warning banner, and finish results screen (`src/race/RaceSessionController.js`).
- Implement deterministic seeded PRNG (`src/race/SeededRandom.js`, default seed `424242`) and two competitive AI rivals (`src/race/AiRivalController.js`: `Azure Pulse` left lane `-2.1 m`, `Solar Vanguard` right lane `+2.1 m`) with curvature look-ahead corner braking, lateral lane offsets, car-to-car avoidance/overtaking, soft car-to-car physical separation, and stuck detection/recovery.

### 2. Files Created or Updated
- Created `src/race/SeededRandom.js` — Mulberry32 deterministic PRNG (`DEFAULT_RACE_SEED = 424242`, `createSeededRandom`).
- Created `src/race/AiRivalController.js` — `AI_DIFFICULTY_PRESETS` (`casual`, `standard`, `challenger`) and `createAiRivalController`.
- Created `src/race/RaceSessionController.js` — `createRaceSessionController` managing countdown, ordered checkpoints, anti-shortcut validation, live rankings, soft car-to-car separation, next-gate beacon, and results snapshot.
- Updated `index.html`, `src/main.js`, and `REQUIREMENT_TRACEABILITY.md` (`GCA-01`–`GCA-05`, `MVP-07`–`MVP-09`).

### 3. Bugs Caught & Fixed During Phase 6 Verification
- **Countdown & Post-Finish Reverse-Gear Bug:** During initial test run #1, passing `brake: 1` while stationary during the `3-2-1` countdown (and after finishing) triggered `ArcadeVehicleController`'s `0.08 s` reverse-gear timer. Fixed by holding stationary vehicles with `{ throttle: 0, brake: 0, handbrake: true }` during `COUNTDOWN` and post-finish braking so vehicles remain strictly at `0.000 m/s` during countdown and coast to a clean stop in the finish plaza without reversing.

### 4. Tests & Verification Executed
1. **`3-2-1-GO!` Countdown Freeze & Release Verification:**
   - Verified `lockedDuringCountdown: true` (`speedMps === 0` for all 3 vehicles during `3..2..1`) and `releasedAfterGo: true` (`raceState === "RACING"`, vehicles launch at `0.0 s`).
2. **Sequential Checkpoint Order & Anti-Shortcut Finish Verification:**
   - Teleported player directly to `689.0 m` (6 m before the Finish Gate at `695.0 m`) without passing Checkpoints `0..5`, and drove across the Finish Gate to `697.8 m`:
   - Verified `passedCheckpointsCount: 0`, `hasFinished: false`, `shortcutRejected: true`.
3. **Three Consecutive Full Repeatable AI Races (Fixed Seed `424242`):**
   - Executed 3 consecutive full races (`Run 1`, `Run 2`, `Run 3`) from reset with seed `424242`:
     - All 3 races completed cleanly (`allThreeFinished: true` in all 3 runs).
     - Both AI rivals braked for high-curvature bends (`r1CornerBraked: true`, `r2CornerBraked: true`) and maintained distinct lateral lane offsets (`-2.1 m` and `+2.1 m`).
     - Zero AI vehicles got stuck (`r1Recoveries: 0`, `r2Recoveries: 0`, `maxStuckSec: 0.13 s` across all 3 runs).
     - Identical deterministic finish standings across all 3 runs:
       - `1st`: `Apex GT (You)` — `24.750 s` (`7 / 7` checkpoints)
       - `2nd`: `Azure Pulse (AI 1)` — `33.617 s` (`7 / 7` checkpoints)
       - `3rd`: `Solar Vanguard (AI 2)` — `33.817 s` (`7 / 7` checkpoints)
4. **Production Build Check:**
   - `npm run build` (`vite build`) passed in `851 ms` with zero errors and zero warnings.

### 5. Next Action (Phase 7)
Proceed to **Phase 7 — Polished UI/HUD, Web Audio cues, and permitted progression/stretch** upon owner instruction.


---

## Phase 7 — Polished UI/HUD, Web Audio Cues, and Permitted Progression (`2026-11-22`)

### 1. Objective
Execute Phase 7 per `PHASE_PROMPTS.md`, `PROJECT_BRIEF.md` §3, §4 & §10, and `GAME_DESIGN_DOCUMENT.md` §2.5, §2.6 & §5:
- Complete the Title & Stage/Difficulty Selection Screen, polished live Race HUD (speedometer, gear, live rank, 3-racer horizontal route progress track, checkpoint counter + next-gate distance, elapsed race timer, nitro gauge, district badge, `3-2-1-GO!` countdown banner, wrong-way warning, checkpoint toast), Pause menu, Controls Guide modal, and Finish/Results screen with `Next Stage` progression.
- Ensure every visible button works and menu focus / active modal overlays block driving input.
- Implement lightweight procedural Web Audio API sound effects (`src/ui/WebAudioManager.js`: continuous RPM engine hum, tire slip/wall-slide scrub, nitro turbine whoosh, countdown beeps, checkpoint chimes, and finish fanfare) with mute toggle (`M` key and UI buttons).
- Implement the 3 linked progressive point-to-point stages (`src/race/StageProgressionManager.js`: `Stage 1: Countryside Sprint` → `Stage 2: Town Approach` → `Stage 3: Full Horizon Run`) and 3 AI difficulty presets (`Casual / Standard / Challenger`).

### 2. Files Created or Updated
- Created `src/ui/WebAudioManager.js` — Procedural Web Audio API sound synthesizer (`createWebAudioManager`).
- Created `src/race/StageProgressionManager.js` — `STAGE_ORDER` and `createStageProgressionManager` managing sequential stage unlocking, personal best time/rank persistence, and AI difficulty preset selection.
- Updated `ASSET_CREDITS.md` — Logged `AST-WLD-01` (canonical spline world geometry) and `AST-AUD-01` (procedural Web Audio synthesizer).
- Updated `index.html`, `src/main.js`, and `REQUIREMENT_TRACEABILITY.md` (`GCA-04`, `GCA-06`, `MVP-10`).

### 3. Tests & Verification Executed
1. **Procedural Web Audio Synthesizer & Mute Toggle Verification:**
   - Verified `playCountdownBeep(3)`, `playCountdownBeep(0)`, `playCheckpointChime(1, false)`, `playFinishFanfare(true)`, `updateContinuousAudio(...)`, and `toggleMute()` (`mutedAfterToggle: true`, `unmutedAfterToggle: false`) execute with zero errors.
2. **End-to-End 3-Stage Progression & Sequential Unlocking Verification:**
   - Verified initial state: `Stage 1` unlocked (`true`), `Stage 2` locked (`false`), `Stage 3` locked (`false`); selecting locked `Stage 2` returns `false`.
   - Verified finishing `Stage 1` in `2nd` place (competitive loss per Handout 05) does NOT unlock `Stage 2` (`newlyUnlocked: null`, `stage2Unlocked: false`).
   - Executed full point-to-point race runs across all 3 linked stages in order (`seed = 424242`):
     - **Stage 1 (`stage-1-countryside-sprint`, `450.54 m`, 5 CPs):** Finished `1st` in `15.317 s` (`5 / 5` CPs) → unlocked **`stage-2-town-approach`**.
     - **Stage 2 (`stage-2-town-approach`, `439.46 m`, 5 CPs):** Finished `1st` in `15.017 s` (`5 / 5` CPs) → unlocked **`countryside-to-town-sprint`**.
     - **Stage 3 (`countryside-to-town-sprint`, `721.93 m`, 7 CPs):** Finished `1st` in `24.750 s` (`7 / 7` CPs) → `allStagesClearedAtEnd: true`.
3. **Production Build Check:**
   - `npm run build` (`vite build`) passed in `908 ms` with zero errors and zero warnings.

### 4. Next Action (Phase 8)
Proceed to **Phase 8 — Final verification and handoff** upon owner instruction.


---

## Phase 8 — Final Verification and Handoff (`2026-11-22`)

### 1. Objective
Execute Phase 8 per `PHASE_PROMPTS.md`, `PROJECT_BRIEF.md` §9, §10, §11 & §13, and `AGENT_RULES.md` §6, §7, §8 & §9:
- Query real hardware, OS, GPU, RAM, and installed Chrome version on `TEST-PC-01` without inventing specifications.
- Run clean production build (`npm run build`), production `?debug` exclusion audit on `dist/`, 60-second (`3,600` frames) simulation and frustum draw-call benchmark at both `1366×768` and `1920×1080`, 3-race repeatable AI acceptance test (`seed = 424242`), asset-license audit, and full course-compliance traceability verification.
- Create `TEST_REPORT.md` and finalize `README.md`, `ASSET_CREDITS.md`, `REQUIREMENT_TRACEABILITY.md`, and `DEVELOPMENT_LOG.md`.

### 2. Measured Hardware & Environment on `TEST-PC-01`
- **Manufacturer / Model:** `ASUS` / `System Product Name`
- **CPU:** `AMD Ryzen 5 5600X 6-Core Processor` (`6` cores / `12` logical processors)
- **GPU:** `AMD Radeon RX 6600` (Driver `32.0.21045.29003`)
- **RAM:** `15.89 GB` (`16 GB` physical)
- **OS:** `Microsoft Windows 11 Enterprise` (`10.0.26200`, Build `26200`)
- **Installed Chrome:** `Google Chrome 157.0.8103.80`

### 3. Final Verification & Benchmark Results
1. **Production Build & `?debug` Exclusion Audit (`TST-01`, `TST-02`):**
   - `npm run build` (`vite build`) succeeded in `1.00 s` with zero errors and zero warnings (`dist/index.html` `21.39 kB`, `dist/assets/index-*.js` `77.13 kB`, `dist/assets/three-*.js` `501.73 kB`).
   - Audited `dist/assets/index-*.js` for all debug symbols (`horizon-debug-overlay`, `?DEBUG TELEMETRY`, `__HORIZON_DEBUG_TELEMETRY__`, `HorizonDebug3DOverlayGroup`): **all returned `false` (`0` occurrences)**.
2. **60-Second Performance & Render Budget Benchmark (`1366×768` and `1920×1080`):**
   - **Active View Draw Calls:** `48` average / `82` maximum (`89` total scene objects; well within `<= 150` target / `200` hard cap).
   - **Total Scene Triangles:** `42,764` triangles.
   - **Total Repeated Prop Instances:** `1,904` instances (`<= 2,500` limit).
   - **60s Loop CPU Step Time (`1366×768`, 3,600 frames):** `0.0347 ms` avg / `0.0615 ms` p95 / `0.1038 ms` p99.
   - **60s Loop CPU Step Time (`1920×1080`, 3,600 frames):** `0.0293 ms` avg / `0.0441 ms` p95 / `0.0590 ms` p99.
3. **3-Race Repeatable AI Acceptance Test (`seed = 424242`):**
   - All 3 consecutive full races completed cleanly (`allThreeFinished: true`, `7 / 7` checkpoints in order, `0` stuck vehicles):
     - `1st`: `Apex GT (You)` — `24.750 s`
     - `2nd`: `Azure Pulse (AI 1)` — `33.617 s`
     - `3rd`: `Solar Vanguard (AI 2)` — `33.817 s`

### 4. Files Created or Finalized in Phase 8
- Created `TEST_REPORT.md` — Complete `TEST-PC-01` hardware specifications, 60-second benchmark at `1366×768` and `1920×1080`, 3-race repeatable AI test table, and 10-case functional verification matrix (`TST-01`–`TST-10`).
- Updated `README.md` — Full setup, run, build, controls, 3-stage progression overview, and architecture index.
- Updated `REQUIREMENT_TRACEABILITY.md` — Linked all verified items to `TEST_REPORT.md` with `PASS` status.
- Updated `DEVELOPMENT_LOG.md` — Appended this Phase 8 completion record.


---

## UI/UX Improvement, Refinement, and Multi-Viewport Polish (`2026-11-26`)

### 1. Summary of UI/UX Improvements Implemented
- **Spatial Keyboard & Gamepad Menu Navigation (`src/ui/MenuNavigator.js`):** Added automatic primary-action focus on screen entry, Arrow-key & Gamepad D-pad/Left-Stick directional navigation, `A`/`Enter` confirm, `B`/`Escape` back, `Tab` modal focus trapping, and Arrow/D-pad range-slider stepping across all menus and overlays.
- **Navigation Return-Stack & Destructive Confirmation Fixes (`src/ui/MenuController.js`, `src/main.js`):**
  - Preserved `Track Select → Garage (⇄ Change Car) → ← Events` return context on both button click and `Escape`.
  - Added header `✕ Close / ▶ Resume <kbd>Esc</kbd>` buttons, backdrop dismissal on informational/settings overlays, `<kbd>R</kbd>` / `<kbd>Enter</kbd>` / `<kbd>Esc</kbd>` Results shortcuts, and preserved `time-attack` mode when advancing via `Next Time Attack →`.
  - Added two-step inline confirmation on `Pause → Quit to Menu` (`Confirm Quit Race?` / `Confirm Abort Cup & Quit?`), added a live event telemetry strip on `Pause`, separated `↺ Default Settings` from `Reset Session`, and cleanly aborted active races when resetting session mid-race.
  - Fixed Cup Finale Results progression ordering so `+300 FP` / `+150 FP` Cup bonuses, updated Driver Level/XP bar, and `playRankUp()` audio chime are reflected immediately on the finale screen.
- **Onboarding, HUD Feedback & Accessibility (`src/ui/HudController.js`, `src/core/SaveSystem.js`, `src/core/InputManager.js`, `src/audio/AudioEngine.js`):**
  - Added interactive click-to-rebind keyboard controls in Settings with reserved-key protection and automatic conflict swapping, persisted in `HORIZON_SETTINGS_V1`.
  - Added dynamic input-device detection (`keyboard` / `gamepad` / `touch`) driving adaptive HUD prompts, launch hints, wrong-way prompts, and showroom hints, plus automatic race pause on tab/window focus loss.
  - Added lightweight contextual first-time Drift and Full-Nitro coaching prompts (toggleable via `Contextual Driving Hints`), empty-Nitro visual shake + audio warning (`playEmptyNitro()`), separate `Menu & UI Sounds` volume (`uiGain`), `playUiBack()` / `playUiError()` / `playRankUp()` cues, `HUD & Text Size` (`90%–115%`), `Speedometer Units` (`KM/H` / `MPH`), `Reduced UI Motion`, and non-color-only symbols (`▲` / `▼` splits, `✓` equipped paint swatch).
- **Responsive Viewport Layout Polish (`src/ui/styles/horizon.css`, `index.html`):**
  - Converted `.modal-frame` to a pinned-header / scrollable-`.modal-body` / pinned-`.action-bar` flex column and tuned `@media (max-height: 820px)` so 6-car Cup Results and Settings fit cleanly on `1366×768` with zero button clipping.
  - Kept `.hud-center-alerts` above the 3D start gantry at `1366×768`, eliminated `844×390` mobile landscape Main Menu overflow, added a touch-sized `#hud-touch-top-bar` (`📷 CHASE`, `↺ RESET`, `⏸ PAUSE`), and repositioned mobile launch cues clear of the countdown and car sightline.

### 2. Verification Evidence
- `npm test` (`vitest run`): **`6 / 6` test files (`34 / 34` tests) PASSED**.
- `npm run build` (`vite build`): **`45` modules built cleanly**, `0` errors, `0` warnings; `PROD_DEBUG_STRIPPED_OK: true`.
- Hardware-accelerated Chrome Stable (`TEST-PC-01`) verified across `1920×1080`, `1366×768`, and `844×390` touch viewports with `0` console/page errors and `0` clipped modal/HUD controls.


---

## Unified Art Style Pass: Sunlit Graphic Motorsport (`2026-11-27`)

### 1. Summary of Phased Visual Cohesiveness & Performance Upgrades
- **Phase 1 — Sky, Atmosphere & Surface Harmony (`src/render/Environment.js`, `src/render/PostFX.js`, `src/world/TerrainBuilder.js`, `src/track/TrackMeshBuilder.js`, `src/world/Backdrop.js`):**
  - Applied softened sky IBL (`scene.backgroundBlurriness = 0.042`), tuned unified biome sun/ambient/fog temperatures, selective bloom threshold (`1.12` / intensity `0.36` / vignette `0.24`), capped all `19` PBR textures to `<= 1K` (`16,909.6 KB -> 3,796.2 KB`, `-77.5%`) with gentler `normalScale` (`0.18–0.32`), and raised backdrop hot-air balloon minimum radius/elevation to keep sightlines clean.
- **Phase 2 — Playable Vehicle Consolidation & Traffic Harmony (`public/assets/models/supercars/*.glb`, `src/vehicle/CarBuilder.js`, `src/world/WorldPopulator.js`):**
  - Upgraded `supercar-rx.glb` (`19,720 -> 9,184 tris`), `vehicle-suv.glb` (`31,418 -> 13,416 tris`, stripped roof bag & rear spare tire), `vehicle-pickup.glb` (`2,899 -> 4,323 tris` w/ chunky 6-spoke wheels), and `vehicle-buggy.glb` (`6,563 -> 6,660 tris`, stripped bull skull/horns & pipe shard, unified 6-spoke wheels). All 8 playable vehicles comply strictly with `<= 16,000` tris (`4,323–14,772`). Masked `Apex V12`'s baked front emblem decal, toned pickup headlamps, set satin SUV trim, and harmonized parked Kenney town vehicles with muted coastal paints, `#182B45` glass, `#15181F` rubber, and round wheel scaling.
- **Phase 3a — Typography & Trackside Signage (`index.html`, `src/main.js`, `src/world/GarageStage.js`, `src/track/TrackMeshBuilder.js`):**
  - Awaited `document.fonts.ready` (900ms cap) before generating showroom banners and rebuilt `HORIZON` / `FINISH` / `SECTOR 01..07` / `HARBOR TOWN` canvases with `Russo One` + `Barlow Condensed` aspect-locked drawing (`drawAspectLockedCentered`) plus `256×256` brake distance boards.
- **Phase 3b — Official Quaternius Geology & Stratified Canyon Arches (`public/assets/models/nature/q-rock-{1,4,6}.glb`, `src/world/WorldPopulator.js`, `src/core/AssetManager.js`):**
  - Replaced Kenney boulders & removed UV-less `rock_diff` noise overrides with official Quaternius CC0 *Ultimate Nature Pack* rocks (`q-rock-1/4/6`), and replaced the 11-cube primitive Redrock Canyon arches with faceted stratified geological sandstone arches (`Inst_DesertStratifiedArch`) + scree clusters (`Redrock` tris reduced `706k -> 647k` before final tuning).
- **Phase 3c — Official Quaternius Architecture & Draw-Call Consolidation (`public/assets/models/{nature/q-barn,q-silo,town/q-streetlight-single}.glb`, `src/world/WorldPopulator.js`, `src/track/TrackMeshBuilder.js`, `src/vehicle/CarBuilder.js`):**
  - Replaced Kenney paddock tents, rural houses (`house-3/5`), cylinder streetlights, and Box+Cone farm primitives with unified Horizon Orange/Titanium paddock canopies, Quaternius CC0 *Farm Buildings* (`q-barn`, `q-silo`), *Modular Street Pack* single- & double-arm streetlights (`#1E293B`), windmills, merged Ferris lights, consolidated 4-key parked cars, and `TrackPortalStructures` instancing — bringing **Harbor Results-orbit draw calls down from `306` to `207`** (`<= 220` mandatory target) and **mobile race triangles from `1.48M` to `1.30M`**.
- **Phase 4 — Cohesive Graphic Particle VFX (`src/vfx/VfxManager.js`):**
  - Slimmed collision sparks into needle speed-streaks (`0.032×0.032×0.44`), boosted drift smoke readability (`0.42` opacity w/ biome dust tint), and added vertex-shader camera proximity fade on air motes (`smoothstep(4.2, 10.0, length(mvPosition.xyz))`) eliminating close-lens bokeh blobs.
- **Phase 5 — Unified Vector UI Iconography & `2px` Touch Plates (`src/ui/icons.js`, `index.html`, `src/ui/styles/horizon.css`, `src/ui/MenuController.js`, `src/ui/HudController.js`, `src/race/RaceScene.js`):**
  - Replaced all OS emojis (`🔊`, `⏱`, `★`, `🏁`, `⚡`, `🎮`, `📷`, `💡`, `🏆`, `🔒`, `📸`, `☀`, `🌊`, `🌅`) and inconsistent dingbats with crisp `24×24`, `2px`-stroke inline SVG icons across menus, badges, HUD callouts, corner cues, coaching pills, and touch top-utility pills; updated mobile `.touch-btn` and `.start-lights-pod` to `2px` bevels with color-coded bottom/top accent bars and identical hitboxes.
- **Phase 6 — Asset Cleanup, CC-BY/CC0 Credits, Tests & Final Verification:**
  - Deleted 7 replaced/unused model files (`rock-large.gltf`, `rock-small.gltf`, `stone-large.gltf`, `house-3.gltf`, `house-5.gltf`, `tents.glb`, `track-tents.glb`), added unused-asset & emoji-hygiene tests to `tests/assetIntegrity.test.js`, and finalized `ASSET_CREDITS.md` (with official `quaternius.itch.io` CC0 verification and modified Poly Pizza CC-BY 3.0 disclosures), `README.md`, and `TEST_REPORT.md`.

### 2. Final Verification Evidence
- `npx vitest run`: **`6 / 6` test files (`35 / 35` tests) PASSED**.
- `npm run build` (`vite build`): **`46` modules transformed in `1.72 s`**, `0` errors, `0` warnings; `PROD_DEBUG_LEAKS: 0` (`33.96 MB` `dist/`).
- Live hardware Chrome verification (`TEST-PC-01`): **`95–96 FPS` (`10.39–10.51 ms` avg)** across Showroom (`49` calls), Greenvale (`166` calls), Harbor Results orbit (`207` calls `<= 220`), Redrock (`84` calls), Laptop `1366×768` (`110` calls), and emulated Mobile `844×390` (`209` calls, `1.30M` tris), with **`0` console/shader errors**.


---

## Gameplay, Feel & Performance Improvement Pass (`2026-11-28`)

Baseline audit with `review-game`, `improve-game` (analysis only), `threejs-debug-profiler` and `threejs-performance`. Each improvement below is one commit, verified against the baseline before moving on. Before/after numbers are collected in `TEST_REPORT.md` §5.

### 0. Tooling — Headless Race Simulation (`tools/race-sim.mjs`, `npm run sim`)
- Runs the real `TrackSampler`, `ArcadeVehicleController`, `AiRivalController`, `CollisionSystem` and `RaceSessionController` code with stub car meshes, so the numbers are deterministic and do not depend on frame rate or window focus.
- Reports per-car handling (0–100 / 0–200 km/h, top speed, 100–0 km/h braking distance, yaw rate and lateral g at 120 km/h, steering response time) and 9 races (3 tracks × Rookie/Pro/Ace) driven by a reference bot that uses the game's own AI logic at pace 1.0 with no rubber band.
- Baseline: all 8 cars brake in `9.3–9.5 m` and reach 90% steering in `183 ms`; Pro and Ace AI finish within ~`1 s` of each other; AI barrier hits reach `17–20` per race on Ace.

### 1. Render Interpolation Between Physics Steps (`physics-tuning`)
- **Problem:** physics runs at a fixed 60 Hz and writes car poses straight into the rendered objects, and the render loop ignored the `alpha` it was already given. On the test PC's ~100 Hz display the player car and chase camera stood still on `40%` of frames (`47.5%` on Harbor) and jumped on the rest.
- **Change:** new `src/core/PoseInterpolator.js` snapshots each car's pose before every fixed step, blends previous → current by `alpha` just before the camera update and render, then restores the exact physics pose. `RaceScene` registers the player, the 5 rivals and the Time Attack ghost; `ChaseCameraController` follows the blended `renderYawRad`. Teleports over 10 m (resets, stuck recovery) are shown instantly. Unity equivalent: `Rigidbody.interpolation = Interpolate`.
- **Verification:** `tests/renderInterpolation.test.js` drives the real `createBoundedLoop` at 100 Hz and 144 Hz — frozen frames `>30% → 0%`, every frame within 1% of the ideal per-frame distance, final physics pose unchanged. `npm run sim` output is byte-identical to the baseline (simulation untouched). In-browser: 40/40 frames drawn between the two physics poses, never more than one step behind physics; 0 console errors.

### 2. Shader Warm-Up Before the Countdown (`threejs-performance`, `threejs-debug-profiler`)
- **Problem:** race materials compiled lazily on the first frames that drew them, and the track's sky HDRI (deferred until after boot) became every material's environment map whenever it finished loading. Measured in a fresh headless Chrome on the test PC's GPU (AMD Radeon RX 6600, D3D11), a single render call froze for `2.6–4.0 s` mid-race on every track while `57–72` shader programs compiled.
- **Change:** `launchRace` keeps the race hidden behind a held screen curtain (`.screen-transition-curtain.hold`, which also blocks clicks) while it (1) waits for the track theme's HDRI via the new `Environment.whenThemeReady()` and (2) runs `renderer.compileAsync()` over the whole scene against a half-float render target matching the PostFX input buffer (shader variants depend on the bound target). Because `compile()` only counts lights on visible objects (some models carry their own light), the race is made visible for that synchronous call. When the programs are ready, still behind the curtain, every texture the scene uses is uploaded (`renderer.initTexture`), one 1×1 frame is drawn with frustum culling off (uploads all vertex/instance buffers and builds the shadow-depth programs for every caster), and one real frame is drawn from the grid. The countdown starts only then, with 6 s / 4 s upper bounds on the waits. A launch token drops stale warm-ups (double clicks, leaving to a menu). `AssetManager.loadHdri()` now shares an in-flight load instead of fetching the same HDRI twice.
- **Verification:** headless Chrome over the DevTools protocol (`game-qa` skill's `cdp.mjs`) on the real GPU, a fresh browser profile per run (cold shader cache), the reference bot driving, 3 tracks × 1366×768 and 1920×1080, `master` (`5be04ef`) vs this branch. Shader programs compiled after the countdown starts: `57–72 → 0` in all 6 runs; worst single render call during the race: `2,585–4,020 ms → 142–251 ms`; no textures uploaded mid-race (count unchanged from countdown to finish). The curtain is held `1.8–3.1 s` instead of ~`0.6 s`. The remaining 0.1–0.25 s stalls during the countdown/launch carry no shader compile or texture upload and are most likely ANGLE's per-vertex-layout D3D shader work, which WebGL gives no way to warm. Uncapped frame rate is unchanged within run-to-run noise. 0 console errors.

> **Note on commits:** improvements 3 and 4 (and the unfinished audio part of 5 plus the parked camera-shake tests) were committed from this worktree by another session as `ebf7a28` and merged into `master` as `f9cbe6c`, so they do not have their own commits. Their entries follow.

### 3. Car-Shaped Collisions (`physics-tuning`)
- **Problem:** cars collided as 1.45 m circles. Nose-to-tail they overlapped by ~1.6 m before touching; side by side they bounced off each other with ~0.8 m of empty air between them.
- **Change:** `src/physics/CollisionSystem.js` now treats each car as an oriented 2.1 × 4.5 m box (separating-axis test on both cars' forward/right axes) and pushes apart along the axis of least overlap; mass weighting and restitution are unchanged. Unity equivalent: a `BoxCollider` with the same half-extents.
- **Knock-on fixes:** the AI followed the car ahead at up to +2.2 m/s right down to the old circle distance, so with real car lengths it kept bumping; it now settles ~1 m behind the bumper (`AiRivalController.js`). A sustained scrape re-collides every physics step, so `RaceSessionController.js` now forwards at most one event per car pair every 0.25 s to sparks, impact audio and camera shake (the clean-overtake timer still sees every contact).
- **Tooling:** collision events carry the pair's indices, and `npm run sim` now also reports distinct contacts (same pair < 0.6 s apart = one contact) so resolver changes can be compared fairly.
- **Verification:** 3 new unit tests in `tests/coreSystems.test.js` (contact at 4.5 m nose-to-tail and 2.1 m side by side, a car turned 90° presents its long side, a rear-end pushes the car ahead forward without a sideways kick). Over the 9 sim races distinct contacts stayed level (`60 → 61`) with lap times within ~2 s; the reference bot's contacts rose `18 → 26` because nose-to-tail touches that used to clip through silently now register.

### 4. AI Steering, Corner Speeds and Difficulty Spread (`game-ai`)
- **Diagnosis:** 91 of the 104 logged AI barrier hits were on the outside of corners, at or below racing-line speed, with the car ~6 m outside its own target lane. The AI turned the angle to a look-ahead point up to 38 m away straight into steering (`steer = −angle × 2.25`), which is far too little for long corners, so cars only steered enough once they had slid wide. The Titan V8 (lowest grip) caused 47 of them. Pro and Ace finished within ~1 s of each other because the catch-up rubber band (up to +6.5% pace on Pro) cancelled the pace gap.
- **Change:** pure-pursuit steering in `AiRivalController.js`: the yaw rate needed to arc onto the look-ahead point (`v · 2 sin(angle) / distance`) divided by what this car can yaw at full lock (new `getMaxYawRateRadPerSec()` on `ArcadeVehicleController`, the same model the physics uses). Cars whose cornering limit is below the shared racing line's plan get their own slower corner speeds (`buildRacingLine(track, { gripMps2 })`). Difficulty presets in `AiPersonalities.js`: pace Rookie `0.85` / Pro `0.93` / Ace `1.0`, weaker catch-up (`+3% / +3.5% / +4%`) and ease-off (`12% / 7% / 3%`).
- **Tried and reverted:** removing the racing line's banked-corner speed bonus (banking has no grip effect in the physics) made no measurable difference.
- **Verification (`npm run sim`, 9 races):** AI barrier hits `107 → 41` (−62%); reference-bot barrier hits `48 → 23`. Fastest-AI gaps Rookie→Pro / Pro→Ace: Greenvale `7.1 / 2.7 s`, Harbor `2.9 / 2.3 s`, Redrock `6.7 / 3.2 s` (was as little as `−1.0 s` — Ace slower than Pro on Greenvale). Reference-bot finishing place Rookie/Pro/Ace: Greenvale P1/P2/P4, Harbor P1/P1/P2, Redrock P1/P1/P3. Rookie AI times barely moved (Greenvale fastest `106.2 → 105.0 s`). Trade-off: with less catch-up the field spreads further (average first-to-last `117–432 m → 153–619 m`). New `tests/aiBalance.test.js` runs the 9 races and guards the ≥2 s difficulty steps, ≤53 total AI barrier hits and that every AI finishes.

### Improvement Pass Completion & Research Features (`2026-12-02`)
- **Improvement 5 (Positional rival engine audio):** Wired `audioEngine.updateRivalEngines` inside `src/main.js` `onFixedStep` with zero-allocation listener/rival buffers, muted on pause/results/menus, tracked `state.throttle` in `ArcadeVehicleController.js`, and exposed `audioEngine` on `window.__ROADFLARE__`.
- **Improvement 6 (Smooth trauma-based camera shake):** Replaced linear random jitter in `ChaseCameraController.js` with `SHAKE_TRAUMA_DECAY_PER_SEC = 1.6`, `computeShakeOffset(trauma, timeSec, out)` (squared trauma + deterministic multi-sine motion along camera right, world up, and roll), and `getShakeTrauma()`. Re-enabled all 4 tests in `tests/cameraShake.test.js`.
- **Improvement 7 (Per-car braking & steering response):** Added distinct `serviceBrakeDecelMps2` (34.0–44.0 m/s²) and `steerResponseRate` (11.2–16.5) per vehicle in `CarCatalog.js`. Verified handling spread (`brake100to0m`: `8.6–11.1 m`, `steerTo90pctMs`: `167–217 ms`) and 39 total AI barrier hits across 9 races via `npm run sim` and `tests/aiBalance.test.js`.
- **Improvement 9 (Dirty-checked HUD writes):** Added WeakMap-backed `setText`/`setHtml`/`setStyle`/`setAttr`/`setClassName`/`setClass` helpers in `HudController.js` so identical values skip DOM mutations in the 50 Hz HUD update loop.
- **Research Features 1–5:** Added countdown banner goal line (`#hud-intro-goal`, `buildCountdownGoalLine`), rival tactical behaviour callouts (`defendInside` & `draftSeek` with per-rival & global cooldowns), deferred loading for 25 Harbor Town GLB/GLTF models (`DEFERRED_TOWN_MODEL_KEYS` + `ensureTrackModels` + background preload), session-only Time Attack Personal-Best ghost recording & cyan hologram replay, and **Greenvale Reverse** (`greenvale-circuit-rev`, unlocked alongside Harbor Town on Greenvale podium).
- **Docs & Scripts:** Updated `GAME_DESIGN_DOCUMENT.md`, `paper_assets/source/capture.mjs` (`__ROADFLARE__`), `HANDOFF.md`, `TEST_REPORT.md`, and `docs/process/improvement-pass-data/sim-current.json`. Added `tests/researchFeatures.test.js` (6 tests); suite now passes `74 / 74` with `0` skipped.
