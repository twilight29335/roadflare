# HORIZON — Project Brief

**Document status:** Phase 1 GDD & MVP Scope APPROVED & LOCKED by Owner (`2026-11-22`) — Phase 2 Active  
**Working title:** HORIZON (provisional internal codename; public branding not cleared)  
**Genre:** 3D arcade racing (`Action -> Racing` per Handout 02 `[PDF PAGE 1]`)  
**Target experience:** Daytime, semi-open-world-style driving transitioning from open countryside into a vibrant small town  
**Proposed technology:** Three.js + vanilla JavaScript ES modules + HTML/CSS + Vite  
**Graphics configuration:** Single unified, low-end-friendly visual profile (no multi-tier graphics preset menu)  
**Asset policy:** Free assets only, with verified individual licenses and attribution  
**Submission deadline:** `CONFIRMED BY OWNER (2026-11-22) — No fixed deadline / self-paced workflow (Phase 1 entry gate cleared per AGENT_RULES.md §3.4)`  
**Course engine/platform approval:** `OWNER-APPROVED WITH ACCEPTED RISK (2026-11-22) — Proceed with Three.js + vanilla JS ES modules + HTML/CSS + Vite targeting Desktop Chrome Stable (1366×768 & 1920×1080), delivering playable build + source code + GAME_DESIGN_DOCUMENT.md`

> **Phase 0 Verified Evidence Status (`2026-11-22`):** `references/COURSE_NOTES_EXTRACTED.txt` has been generated from `references/Game_Development_Course_and_Finals_Project_Notes.pdf` (`4` pages total, `124,992` bytes, STI course `IT2012 Game Development`) using PyMuPDF (`fitz` / MuPDF `1.28.6`) with explicit `[PDF PAGE 1]`–`[PDF PAGE 4]` markers and verified page-by-page (including visual inspection of the embedded image `Finals.png` and both tables on `[PDF PAGE 4]`). The verification confirms that the PDF is a compiled summary of **Handouts 01–06** (`[PDF PAGE 1]`–`[PDF PAGE 3]`), the earlier pre-finals **06 Task Performance 1 - ARG** 6-part / 60-point Game Concept Activity (`[PDF PAGE 4]`), and a screenshot of the LMS heading **`07 Project Development (Final)`** (`Finals.png`, `[PDF PAGE 4]`). The PDF explicitly leaves the exact Module 07 finals deliverables, deadline, grading rubric, required engine/version, target platform, team size, game scope, and submission format unverified (`[PDF PAGE 4]`).

---

## 1. Course evidence: confirmed, separated, and unknown (Phase 0 Verified)

### 1.1 Confirmed course handouts (Handouts 01–06) — design vocabulary & conceptual baseline

Page-by-page verification of `references/COURSE_NOTES_EXTRACTED.txt` against `references/Game_Development_Course_and_Finals_Project_Notes.pdf` confirms the following course concepts for **STI IT2012 Game Development**:

- **Course structure (`[PDF PAGE 1]`, `[PDF PAGE 4]`):** Six lesson handouts (`01` to `06`) cover platforms, genres, players, story, gameplay, and levels (`16` handout pages total across `Game Dev 01_Handout_1(35).pdf` through `Game Dev 06_Handout_1(35).pdf`), followed by the finals module heading `07 Project Development (Final)` (`Finals.png`).
- **01 Platforms and Player Modes (`Handout 01, pp. 1-2`, `[PDF PAGE 1]`):**
  - *Platforms:* Arcade, console, computer, online, handheld, mobile, and tabletop (online play can overlap with computer or console; platform choice affects controls, hardware/device constraints, and connectivity).
  - *Pacing:* Turn-based, real-time (continuous), and time-limited (clock on a turn or session).
  - *Player modes:* Single-player (where the game can control other characters), two-player, same-machine local multiplayer, LAN-based multiplayer, and online multiplayer (cooperative or competitive).
- **02 Goals and Genres (`Handout 02, pp. 1-3`, `[PDF PAGE 1]`):**
  - *Purpose:* Why the game exists (entertain, encourage social play, teach, recruit/train, support health/fitness, raise awareness/encourage change, enable creative expression, or market a product/service).
  - *Genre:* Lists **action (platformer, shooter, racing, and fighting)**, adventure, action-adventure, casino, puzzle, role-playing, simulation (vehicle, participatory, process), strategy (turn-based vs. real-time), and MMO.
  - *Objective:* What a player tries to achieve inside the game.
- **03 Player Elements (`Handout 03, pp. 1-2`, `[PDF PAGE 2]`):**
  - *Player motivation:* Social interaction, physical seclusion, competition, knowledge, mastery, escapism, and risk of compulsive play.
  - *Target audience:* Geographics, demographics, psychographics, and audience profiling (including a Myers-Briggs 4-pair diagram on page 2 of Handout 03).
- **04 Story and Character Development (`Handout 04, pp. 1-3`, `[PDF PAGE 2]`, `[PDF PAGE 4]`):**
  - *Three-act structure & story conditional nature:* Opening, middle, ending (diagram on page 1 of Handout 04). Explicitly notes that some genres (e.g., puzzle games) work with minimal story while others (e.g., RPGs) rely heavily on it (`[PDF PAGE 2]`), and that *"Handout 04 supports the story and characters when the concept uses them"* (`[PDF PAGE 4]`).
  - *Story elements & characters:* Premise, backstory, synopsis, theme, setting, plot; character roles (protagonist, antagonist, supporting, hero, shadow, mentor, ally, guardian, trickster, herald); player character, avatar, and game-controlled NPCs (`[PDF PAGE 2]`).
- **05 Gameplay (`Handout 05, pp. 1-3`, `[PDF PAGE 3]`):**
  - *Rules and outcomes:* Gameplay is the set of choices, challenges, and consequences. Rules define allowed actions; victory and loss conditions define how an attempt ends (e.g., another competitor outperforming the player or running out of a vital resource).
  - *Interactivity and game theory:* Player-to-game, player-to-player (communication, cooperation, competition), and player-to-developer; zero-sum vs. non-zero-sum situations and Prisoner's Dilemma.
  - *Challenges and goals:* Explicit or emergent challenges (navigating space, managing resources, reacting quickly, partial/complete information). Example goals explicitly include **race**, **advancement**, **chase**, exploration, conflict, capture, organization, escape, taboo, construction, solution, and outwitting an opponent.
  - *Balance:* Gradual increase in difficulty, fairness, ways to recover from mistakes or avoid getting stuck, meaningful choices, and difficulty options/adjustment.
- **06 Levels (`Handout 06, pp. 1-3`, `[PDF PAGE 3]`):**
  - *Level structure:* **Objectives, flow, duration, availability, relationship, and progression** (teaching mechanics, presenting clear goals, guiding movement between tasks, appropriate session length, when levels open, linking levels through story or difficulty, and building progression).
  - *Time:* Game-world time (real time, time limit, player-adjustable, or effects like slow motion).
  - *Space:* Camera/point of view, terrain, materials, lighting, effects, scale, realism, and visual style influencing how space reads and feels.

### 1.2 Confirmed earlier course activity — NOT the Module 07 finals rubric

On `[PDF PAGE 4]` under **Earlier Game Concept Activity**, the PDF documents an earlier pre-finals assignment titled **`06 Task Performance 1 - ARG`**, which asked for a video game concept with original ideas across **six items worth 10 points each (`60 points total`)**:

| Item | What the concept describes (`[PDF PAGE 4]`) | Source Handout | Points |
|---:|---|---:|---:|
| 1 | Gameplay and the choices the player makes | Handout 05 (`[PDF PAGE 3]`) | 10 pts |
| 2 | Rules and limits on player actions | Handout 05 (`[PDF PAGE 3]`) | 10 pts |
| 3 | Victory and loss conditions | Handout 05 (`[PDF PAGE 3]`) | 10 pts |
| 4 | Interactivity modes | Handout 05 (`[PDF PAGE 3]`) | 10 pts |
| 5 | Challenges the player faces | Handout 05 (`[PDF PAGE 3]`) | 10 pts |
| 6 | Structure covering objectives, flow, duration, availability, relationship, and progression | Handout 06 (`[PDF PAGE 3]`) | 10 pts |

**Verified separation from Finals (`[PDF PAGE 4]`):** Page 4 explicitly states: *"The 60-point activity documents the concept stage. The grading and submission details for Module 07 remain open."* Therefore, this 6-part, 60-point table is **confirmed as the earlier Module 06 concept activity**, **not** the official Module 07 Finals grading rubric. It will be used to structure `GAME_DESIGN_DOCUMENT.md` in Phase 1, and every design element supporting it is preserved unless superseded by official Module 07 instructions.

### 1.3 Module 07 Finals details — verified `NEEDS CLARIFICATION` in PDF; Owner Phase 1 Decisions Recorded (`2026-11-22`)

Visual inspection of `Finals.png` and the text under **Finals Project Development** on `[PDF PAGE 4]` confirms that the course notes show only the module header **`07 Project Development (Final)`** and explicitly state:
> *"The folder leaves the exact deliverables, deadline, rubric, required engine or version, platform, team size, game scope, and submission format unverified."* (`[PDF PAGE 4]`)

To unblock Phase 1 per `AGENT_RULES.md` §3.4 and `docs/process/PHASE_PROMPTS.md`, the owner recorded the following explicit Phase 1 gate decisions on `2026-11-22`:

1. **Exact Module 07 Finals deliverables (`[PDF PAGE 4]`):** Absent from PDF (`NEEDS CLARIFICATION`); **Owner Decision (`2026-11-22`):** Deliver a playable web build, complete source code, `GAME_DESIGN_DOCUMENT.md`, `README.md`, `ASSET_CREDITS.md`, `REQUIREMENT_TRACEABILITY.md`, and `docs/process/TEST_REPORT.md`.
2. **Official Module 07 Finals grading rubric (`[PDF PAGE 4]`):** Absent from PDF (`NEEDS CLARIFICATION`); **Owner Decision (`2026-11-22`):** Protect and satisfy all 6 criteria of the earlier 60-point **`06 Task Performance 1 - ARG`** Game Concept Activity (`[PDF PAGE 4]`) plus Handout 05 Balance (`difficulty options`) and Handout 06 Level Structure (`availability, relationship, and progression`) so the project is covered if those criteria are used for Finals grading.
3. **Submission deadline (`[PDF PAGE 4]`):** Absent from PDF; **Owner Confirmation (`2026-11-22`):** Confirmed **no fixed deadline / self-paced workflow** (`AGENT_RULES.md` §3.4 entry gate cleared).
4. **Permitted game engine, framework, and version (`[PDF PAGE 4]`):** Absent from PDF; **Owner Decision (`2026-11-22`):** Proceed with **Three.js + vanilla JavaScript ES modules + HTML/CSS + Vite** (owner explicitly accepts the unverified Module 07 engine risk).
5. **Target platform and submission format (`[PDF PAGE 1]`, `[PDF PAGE 4]`):** Absent from PDF; **Owner Decision (`2026-11-22`):** Target **Computer / Online Web Browser (Desktop Chrome Stable at `1366×768` and `1920×1080`)** per Handout 01 (`[PDF PAGE 1]`), with a clean Vite production bundle (`dist/`).
6. **Course Rubric Watch Items (`Handout 05` & `Handout 06`, `[PDF PAGE 3]`, `[PDF PAGE 4]`):** **Owner Decision (`2026-11-22`):** Implement the primary Countryside-to-Town point-to-point sprint in **Phase 6**, and add **3 linked progressive point-to-point stages** (`Stage 1: Countryside Sprint` → `Stage 2: Town Approach` → `Stage 3: Full Horizon Run`) plus **3 pre-race AI difficulty presets** (`Casual / Standard / Challenger`) in **Phase 7** to comprehensively satisfy `Handout 05` Balance and `Handout 06` Level Progression.

### 1.4 Course requirements are uncuttable

Any item explicitly required by the official finals instructions, rubric, or instructor is protected from the schedule cut order. Every confirmed course concept and every `NEEDS CLARIFICATION` finals gate is mapped in `REQUIREMENT_TRACEABILITY.md` and must be re-checked before Phase 1 approves the MVP. If the official rubric or instructor requires traffic, suburb, city, lap racing, multiple unlocked levels, difficulty options, multiplayer, or any other feature, that feature becomes **uncuttable** and the rest of the project will be rebalanced with owner approval.

---

## 2. Product vision and game-outcome quality

HORIZON is a daytime, browser-based 3D arcade racing game. The player drives a fictional/generic sports car through one connected environment that transitions seamlessly from sweeping open countryside roads into a lively small town. The driving experience prioritizes **immediate fun, sense of speed, forgiving recovery, and crisp visual readability** rather than frustrating simulation punishment.

Broad inspiration: the sense of speed and accessible arcade handling found in games such as Need for Speed and Asphalt, combined with the pleasure of driving through contrasting connected districts. These are references for genre-level direction only. Do not copy their names, logos, UI, maps, music, car brands, models, or distinctive protected expression.

### 2.1 Visual direction and district progression

- **Bright daytime atmosphere:** Warm directional sunlight, cool sky-blue hemisphere ambient fill, readable high-contrast asphalt road surfaces, and distance horizon fog matched to the lower sky gradient so draw-distance cutoffs disappear naturally.
- **Distinct two-district journey (no scene-load interruption):**
  1. **Countryside (Start & high-speed opening):** Rolling green hills, open fields, clusters of instanced trees, wooden fencing, guardrails on sweeping bends, and long sightlines that encourage top speed and nitro usage.
  2. **Small Town (Technical middle & climax finish):** Transition marked by paved curbs/sidewalks, houses, low-rise shops, streetlights, road signage, tighter 90-degree and S-bend town corners, and a prominent finish plaza banner.
- **Semi-open-world structure:** Free roaming in the connected region plus a designated point-to-point sprint race event.
- **Dynamic third-person chase camera:** Smooth spring-damped follow camera with subtle speed-based FOV expansion, nitro pull-back, and look-ahead steering offset into corners.

### 2.2 Long-term world vision

The full vision can eventually contain four connected areas:

1. Countryside.
2. Small town.
3. Suburban district.
4. Modern city.

Only the first two are proposed for the initial MVP. Suburb and city remain stretch goals unless the verified course requirement makes either mandatory.

### 2.3 Core player experience & arcade driving feel ("Juice")

The player explores the connected map or launches directly into the point-to-point sprint race. Core driving actions are acceleration, braking, reverse, speed-sensitive steering, nitro boost, handbrake/drift initiation, and manual/automatic track reset.

To ensure the game feels rewarding and polished:
- **Forgiving arcade handling:** High baseline grip with predictable lateral slip on hard cornering or handbrake input, automatic counter-steer stabilization, and speed-sensitive max steer angle so the car is agile at low speed and stable at top speed.
- **Visual vehicle feedback on `CarVisualRoot`:** Dynamic body roll when cornering, nose dive/squat under braking/acceleration, front-wheel steering rotation, continuous wheel spin, under-car contact shadow, taillight glow on braking, and nitro exhaust/speed flare.
- **Slide-along-boundary recovery:** Scraping a roadside guardrail or town curb smoothly slides the vehicle along the boundary tangent with minor speed loss rather than dead-stopping or snagging the car.
- **Clear route readability:** High-visibility checkpoint arches/pillars, curve warning chevrons on sharp bends, and a HUD progress bar + live rank indicator (`1st / 3`).

A story is not part of the baseline. Add a short premise/objective line only if the rubric calls for it or it helps explain the approved concept without expanding scope.

---

## 3. Game Design Document structure

Use course terminology where supported by the handouts. The GDD should include the following, with each item labelled as a course requirement, owner design choice, or proposed design detail:

| GDD area | HORIZON design response |
|---|---|
| Purpose | Entertainment; confirm whether the course requires a different purpose statement. |
| Genre | Action / racing, subject to the course's exact terminology. |
| Objective | Complete point-to-point races by following the route from Countryside to Small Town, passing ordered checkpoints, and beating AI rivals to the finish banner. |
| Gameplay and choices | Choose racing line, corner entry speed, braking vs. handbrake drift, overtaking lane, and when to deploy nitro boost on straights or corner exits. |
| Rules | Stay within the road corridor, pass all ordered checkpoints sequentially, obey countdown start/finish validation, and avoid skipping checkpoints. |
| Victory/loss | Candidate rule: win by finishing 1st; a loss occurs when the player finishes behind the target position or fails to finish. Non-winning completions still display full race time and rank. Confirm against the approved GDD/rubric. |
| Player-to-game interaction | Keyboard input (`WASD` / Arrow keys, `Shift`/`Space` for nitro/handbrake, `R` for safe checkpoint reset, `Esc`/`P` for pause). |
| Other interactivity | Two AI rivals provide competitive on-track opposition with distinct lateral racing lines. Do not claim this is human multiplayer interaction. If the rubric explicitly requires player-to-player interaction, ask for clarification before proceeding. |
| Challenges | High-speed countryside bends, tighter small-town corners, opponent overtaking, braking judgment, and nitro resource management. |
| Level structure | One connected countryside-to-town environment supporting an initial point-to-point sprint (`~500–750 m`, `~45–75 seconds`), extendable to 2–3 linked point-to-point stages (e.g., Countryside Sprint → Town Approach → Full Horizon Run) if course progression criteria require them. |
| Balance | Gradual curve difficulty progression (gentle rural bends into tighter town streets), forgiving boundary slide physics, instant `R` reset recovery, and fair AI corner braking. |
| Story | No elaborate story by default. A concise one-line festival/sprint premise is optional. |

Do not claim that this table is a confirmed official final rubric. Phase 0 must produce a separate source-backed traceability matrix.

---

## 4. Scope: Phase 1 MVP baseline and stretch goals

**MVP status: APPROVED & LOCKED BY OWNER (`2026-11-22`) — Phase 1 GDD & MVP scope signed off.**

### 4.1 Phase 1 MVP content (Course-Aligned Baseline)

- One compact, connected **Countryside + Small-Town** environment with clear district visual progression.
- Flat or gently sloped, at-grade roads with anti-Z-fighting shoulder/curb skirts (`ROAD_DATA_SPEC.md`).
- **One unified, low-end-compatible graphics configuration** (no graphics preset menu required; `<=150` draw calls target / `200` cap, `>=55 FPS` standard / `>=30 FPS` low-end floor).
- One player-controlled generic/fictitious sports car, backed by a stylized multi-part procedural Three.js sports car fallback (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`).
- Dynamic third-person chase camera with speed FOV and smooth damping.
- Polished arcade handling: acceleration, braking, reverse, speed-sensitive steering, basic handbrake/drift slip, chassis roll/pitch visual feedback, forgiving boundary sliding, and safe reset/recovery (`Handout 05` Balance).
- Basic nitro system with regen/consumption rules, visual boost cue, and HUD meter (`Handout 05` resource management).
- **Phase 6 primary point-to-point race** (`Full Horizon Run: Countryside to Town Square`, `~520–650 m`) with ordered checkpoint arches, wrong-way warning, and finish validation.
- **Phase 7 linked 3-stage progression & difficulty options (Rubric Protection for Handouts 05 & 06):**
  - **3 linked point-to-point stages** across the connected road network (`Stage 1: Countryside Sprint` → `Stage 2: Town Approach` → `Stage 3: Full Horizon Run`) with sequential stage unlocking (`Handout 06` / `GCA-06`: *objectives, flow, duration, availability, relationship, and progression*).
  - **3 pre-race AI difficulty presets** (`Casual / Standard / Challenger`) adjusting AI target speed and cornering aggression while keeping `Standard` as the deterministic default for the `424242` seed 3-race acceptance test (`Handout 05`: *difficulty options or adjustment*).
- Two competitive AI rivals using the shared route samples, curvature-based corner braking, lateral lane offsets, and stuck recovery (`Handout 01` single-player with game-controlled characters).
- Functional main title overlay (with stage & difficulty selection in Phase 7), 3-2-1-GO countdown, live HUD (speed, rank, checkpoint progress, timer, nitro), pause menu, controls help, and finish results screen with instant restart / next-stage progression.
- Development-only `?debug` tools gated behind `import.meta.env.DEV`.
- A working production build verified in Chrome Stable at `1366×768` and `1920×1080`.

### 4.2 Course-protected feature check (Phase 1 Verified)

Every feature in the Phase 0 protection list has been cross-checked against `REQUIREMENT_TRACEABILITY.md`:

- **Protected in MVP (`REQUIRED / COURSE-ALIGNED BASELINE`):** Drifting/handbrake slip & nitro (`MVP-05`, `MVP-07`), two AI racers (`MVP-09`), point-to-point racing (`MVP-08`), 3 linked progressive stages (`GCA-06` / `CUT-06` promoted to Phase 7 MVP), 3 AI difficulty presets (`H05-BAL` / `CHK-01` promoted to Phase 7 MVP), single-player `Player-to-game` interaction vs. game-controlled AI (`GCA-04`), concise 1-line setting/premise (`H04-STRY`), and full GDD + traceability documentation (`FIN-01`).
- **Confirmed Non-Required (`STRETCH` — eligible for cut order below):** Civilian traffic (`CUT-01`), Suburban area (`CUT-02`), Modern city area (`CUT-03`), advanced drift smoke/skid-mark particle polish beyond core slip/nitro cues (`CUT-04`), secondary decorative props (`CUT-05`), circuit lap racing (`CHK-02`), human multiplayer (`CHK-03`), elaborate multi-act narrative (`CHK-04`), and grade-separated overpasses/bridges (`CHK-05`).

### 4.3 Non-required scope cut order (Verified Zero Course-Required Items)

This cut order contains **zero course-required items** (both multi-stage level progression and difficulty presets have been removed from the cut list and promoted into Phase 7 MVP):

1. Civilian traffic and advanced traffic behavior (`CUT-01` — `STRETCH`).
2. Suburban district (`CUT-02` — `STRETCH`).
3. Modern city district (`CUT-03` — `STRETCH`).
4. Advanced drift smoke/skid-mark polish (`CUT-04` — `STRETCH`; preserve responsive core turning/handbrake feel and nitro cue).
5. Secondary decorative props that do not aid district identity, road readability, or course requirements (`CUT-05` — `STRETCH`).
6. Additional bonus events beyond the 3 linked progressive stages (`CUT-06` — `STRETCH`).

### 4.4 Event type and progression

Implement the primary full-route point-to-point event first in Phase 6 (`start grid → ordered road legs → ordered checkpoints → finish plaza`) and verify deterministic AI completion (3 consecutive races with seed `424242`). In Phase 7, expose the 3 linked point-to-point stages (`Stage 1: Countryside Sprint`, `Stage 2: Town Approach`, `Stage 3: Full Horizon Run`) across the same canonical road network with sequential availability/unlocking and the 3 AI difficulty presets (`Casual / Standard / Challenger`).

---

## 5. Technology and asset constraints

### 5.1 Allowed project stack

- **Three.js:** Only 3D rendering/game framework.
- **Vanilla JavaScript ES modules:** Clean modular architecture (`src/core/`, `src/road/`, `src/vehicle/`, `src/race/`, `src/world/`, `src/ui/`, `src/debug/`).
- **HTML/CSS:** Responsive HUD, title/pause/results overlays.
- **Vite:** Local development server and production bundler.
- **GLB/GLTF & Web Audio API:** Imported 3D models and lightweight procedural/licensed sound effects.

No second game engine, renderer, UI framework, or external physics engine without owner approval.

**Academic approval gate:** Three.js is the owner's intended tool choice, but the course notes reportedly do not confirm the allowed engine. Do not assume it meets the course submission rules until Module 07 or the instructor confirms it.

### 5.2 Free assets only + stylized procedural fallback

Candidate sources may include Kenney, Poly Haven, ambientCG, Quaternius, and Sketchfab. Check the actual license of each specific asset. For each asset, record title, creator, URL, license, attribution text, local path, and intended use in `ASSET_CREDITS.md`. Prefer CC0 or permissive licenses. Do not integrate assets with unclear rights.

Build the **procedural Three.js sports car** (sleek wedge chassis, cockpit glass, wheel wells, rear wing, taillights, and 4 independent wheel groups) in Phase 2 so the game already looks good and drives properly even before or without external GLB imports.

---

## 6. Shared road architecture

Every road is defined by one spline centerline plus a width (`ROAD_DATA_SPEC.md`). The same road definition and shared samples must generate the road mesh, anti-Z-fighting shoulder/curb skirts, lane markings, sliding collision boundaries, roadside `InstancedMesh` placements, AI waypoints, perpendicular checkpoint gates, route progress projection, and debug visualizations. No separate hand-authored path copies are allowed.

MVP restrictions:
- Roads remain at-grade and flat or gently sloped.
- No overpasses, underpasses, bridges crossing another drivable road, or stacked crossings.
- Any town intersections remain at-grade with clear barrier/chevron guidance along the active race route.

---

## 7. Coordinate, scale, and vehicle import contract

- `1 world unit = 1 meter`.
- World up is `+Y`.
- Vehicle gameplay/physics root forward is local `-Z`.
- Vehicle gameplay root (`CarPhysicsRoot`) is centered on the centerline, halfway between axles, at ground level.
- Use `CarPhysicsRoot -> CarVisualRoot -> ImportedModel (or ProceduralCar)`.
- `CarPhysicsRoot` owns world position, heading yaw, velocity, and collision bounds.
- `CarVisualRoot` owns asset-specific scale/pivot/yaw normalization **plus** dynamic visual body roll and pitch during cornering, braking, and acceleration.
- Front and rear wheels pivot at their axle centers for rolling rotation and front-wheel steering yaw.

---

## 8. Development-only debug tools

Implement debug tooling during Phase 3. In development (`import.meta.env.DEV` with `?debug`), show:

- Live FPS, rolling frame time (ms), draw calls, and active triangle count.
- Player speed (km/h & m/s), current road segment, lateral offset, and route progress %.
- 3D overlay for road centerline, sample points, asphalt edges, and collision boundaries.
- 3D overlay for AI waypoints, lateral lane targets, and AI state/stuck timers.
- 3D overlay for checkpoint gates and sequence numbers.
- Safe teleport buttons to Start or any Checkpoint (resetting velocity and aligning heading to the checkpoint tangent).

Gate all debug loading and activation with `import.meta.env.DEV` and verify that the production build strips/disables the debug UI completely even when `?debug` is present in the URL.

---

## 9. Single Unified Graphics Profile & Repeatable Performance Budget

### 9.1 Single unified graphics configuration

HORIZON uses **one unified graphics setting** engineered to balance daytime visual appeal with low-end device compatibility:

- **Pixel ratio cap:** `Math.min(window.devicePixelRatio, 1.5)` (automatic protection against 4K/Retina integrated-GPU slowdown).
- **Daytime lighting & fog:** Hemisphere sky/ground light + one directional sunlight + horizon-matched distance fog (`THREE.Fog`) + under-car contact shadow quad.
- **Instancing & culling:** `THREE.InstancedMesh` for repeated countryside and town props (trees, fences, poles, buildings) grouped for effective frustum culling.
- **Memory & loop discipline:** Zero per-frame heap allocations in the update loop and object pooling for transient effects.

### 9.2 Test environment

- Browser: Chrome Stable.
- Viewports: `1366×768` and `1920×1080`.
- Test machine ID: `TEST-PC-01` (record real manufacturer/model, CPU, GPU, RAM, OS, Chrome version, hardware acceleration, and viewport in `docs/process/TEST_REPORT.md`).
- Use a consistent 60-second test run along the race route after a brief warm-up.

### 9.3 Numeric targets

| Metric | Target / limit |
|---|---:|
| Standard average FPS | `>=55 FPS` over a 60-second repeatable run |
| Low-end baseline minimum FPS | `>=30 FPS` stable floor (4-core CPU, 8 GB RAM, integrated GPU, `1366×768`) |
| 95th-percentile frame time | `<=20 ms` on standard target (`<=33.3 ms` on low-end baseline) |
| Draw calls | Target `<=150`; hard cap `200` in normal gameplay view |
| Main directional shadow map | At most one map, maximum `2048×2048` (plus under-car contact shadow) |
| World texture dimensions | Maximum `2048×2048`; prefer `1024×1024` or procedural/palette materials |
| Visible repeated-prop instances | `<=2,500` in active view |
| App console errors | Zero uncaught errors in acceptance run |
| Unexpected failed asset requests | Zero after the scene is loaded |

### 9.4 Repeatable AI race test

Run three consecutive full point-to-point races using the same:

- Route and checkpoint order.
- Player and AI starting grid positions.
- AI parameters and lateral lane offsets.
- Vehicle and handling configuration.
- Fixed random seed (`424242` by default).
- Traffic disabled unless required by the course rubric.

Pass only if all three races complete cleanly, both AI rivals follow the route without getting permanently stuck, all required checkpoints trigger in order, and finish rankings/times are accurate.

---

## 10. Phase workflow and measurable gates

Run one phase at a time. Each phase follows: **inspect → plan → implement → run → browser-test → fix → report**.

### Phase 0 — Course evidence, extraction, and workspace audit
- **Tasks:** Verify `references/COURSE_NOTES_EXTRACTED.txt` against `references/Game_Development_Course_and_Finals_Project_Notes.pdf` page-by-page; separate Handouts 01–06 / 60-point Game Concept Activity from Module 07 Finals; extract deliverables, rubric, deadline, engine/platform rules, team size, and AI rules (or mark `NEEDS CLARIFICATION` and draft instructor questions); create `REQUIREMENT_TRACEABILITY.md` and `docs/process/DEVELOPMENT_LOG.md`.
- **Pass criteria:** Every PDF page accounted for; earlier handouts separated from finals; confirmed requirements cited to exact pages; deadline filled or visibly blocked; no game code or scope cuts yet.

### Phase 1 — GDD and MVP scope approval
- **Entry gate:** Actual submission deadline recorded in `PROJECT_BRIEF.md` (or instructor confirmation of no fixed deadline); engine/platform rules confirmed or explicitly accepted as risk by owner.
- **Tasks:** Author `GAME_DESIGN_DOCUMENT.md` using course terminology; align the Countryside-to-Town sprint MVP, single unified graphics profile, and cut order against `REQUIREMENT_TRACEABILITY.md`.
- **Pass criteria:** Deadline and engine gate recorded; zero course-required items in the cut list; owner approves GDD and MVP scope in writing.

### Phase 2 — Free assets, procedural fallback car, and model wrapper
- **Tasks:** Create `ASSET_CREDITS.md`; build the stylized multi-part procedural Three.js sports car fallback (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`) with spinning/steering wheels and contact shadow; source and license-verify any optional free GLB assets in an isolated test view.
- **Pass criteria:** All assets logged with verified licenses in `ASSET_CREDITS.md`; procedural fallback car looks crisp and faces `-Z` with accurate dimensions (`~4.5 m × 1.9 m × 1.4 m`) and ground contact.

### Phase 3 — Three.js foundation, unified graphics profile, and `?debug` tools
- **Tasks:** Set up Vite + vanilla JS ES modules + Three.js; configure the single unified graphics profile (pixel ratio cap `<=1.5`, daytime sunlight + hemisphere fill + horizon fog, single shadow budget, zero-allocation fixed/bounded update loop); implement input manager, basic test floor, and `import.meta.env.DEV`-gated `?debug` overlay (FPS, frame time, draw calls, telemetry hooks).
- **Pass criteria:** Clean install and `vite build` pass; zero console errors; `1366×768` and `1920×1080` resize cleanly; `?debug` works in dev and is completely absent/inactive in production build.

### Phase 4 — Arcade vehicle prototype and chase camera
- **Tasks:** Implement responsive arcade driving (acceleration, braking, reverse, speed-sensitive steering, controlled lateral grip/slip, handbrake turn, safe reset `R`), visual chassis roll/pitch and wheel animations on `CarVisualRoot`, forgiving boundary slide collision on a test track, and smooth dynamic chase camera with speed FOV.
- **Pass criteria:** Car accelerates, brakes, reverses, steers smoothly at low and high speed, slides forgivingly along test barriers without dead-stopping, ignores input when paused, survives tab-switching without delta jumps, and completes 3 consecutive test drives cleanly.

### Phase 5 — Canonical road system and Countryside + Small-Town world
- **Tasks:** Implement `ROAD_DATA_SPEC.md` (`roadSampler`, `RoadDefinition`, `RouteDefinition`); generate road mesh with anti-Z-fighting shoulder/curb skirts, lane markings, sliding collision boundaries, checkpoints, and `?debug` lines from the shared samples; populate the **Countryside** and **Small Town** districts using batched `THREE.InstancedMesh` props and horizon fog culling.
- **Pass criteria:** Centerline, mesh edges, collision boundaries, waypoints, and checkpoints align in `?debug`; editing a control point updates all dependent systems; 3 full drives from Countryside to Small Town show zero Z-fighting, seams, or invisible walls; draw calls remain `<=150` (hard cap `200`) at both viewports.

### Phase 6 — First point-to-point race, checkpoints, nitro, and AI rivals
- **Tasks:** Implement 3-2-1-GO start countdown, ordered checkpoint gates with visual arches and next-gate guidance, wrong-way warning, route progress & live rank calculation, finish validation, nitro boost system, and two AI rivals with curvature look-ahead braking, lateral lane offsets, car-to-car avoidance, and stuck recovery (fixed seed `424242`).
- **Pass criteria:** Finish cannot trigger without passing all checkpoints in order; HUD and results match real state; 3 consecutive full races with seed `424242` complete with both AI rivals finishing cleanly and zero stuck vehicles.

### Phase 7 — Complete UI/HUD, audio feedback, and approved progression/stretch
- **Tasks:** Complete title screen, HUD (speedometer, rank, progress bar, checkpoint counter, timer, nitro meter), pause/controls overlay, and finish/restart screen; add lightweight Web Audio / verified free sound effects (engine pitch, nitro boost, checkpoint chime, countdown beeps); add 2–3 linked point-to-point stages if needed for course progression; add stretch items only if MVP performance remains solid.
- **Pass criteria:** Every visible button works; menu focus blocks driving input; audio and visual cues enhance race feel without console errors; all performance targets pass.

### Phase 8 — Final verification and handoff
- **Tasks:** Execute clean install, dev server, production build, browser viewport tests (`1366×768` and `1920×1080`), 60-second performance benchmark, 3-race repeatable AI test (seed `424242`), production `?debug` exclusion check, and course-compliance audit; finalize `docs/process/TEST_REPORT.md`, `README.md`, `ASSET_CREDITS.md`, `docs/process/DEVELOPMENT_LOG.md`, and `REQUIREMENT_TRACEABILITY.md`.
- **Pass criteria:** Production build passes with zero uncaught errors; 3 repeatable AI races pass; performance meets budget (`<=150` target draw calls, `>=55 FPS` standard / `>=30 FPS` low-end floor); all confirmed course requirements evidenced.

---

## 11. Required workspace documentation

Maintain the following project files as needed:

- `AGENT_RULES.md` — permanent agent constraints.
- `PROJECT_BRIEF.md` — current approved project and scope baseline.
- `references/COURSE_NOTES_EXTRACTED.txt` — independently extracted PDF text, page-marked.
- `REQUIREMENT_TRACEABILITY.md` — source requirement to design, code, test, status.
- `GAME_DESIGN_DOCUMENT.md` — approved GDD.
- `ROAD_DATA_SPEC.md` — canonical road data contract.
- `ASSET_CREDITS.md` — verified asset/source/license register.
- `docs/process/DEVELOPMENT_LOG.md` — changes, decisions, bugs, next step.
- `docs/process/TEST_REPORT.md` — repeatable test cases/results, machine/browser/viewports/performance.
- `README.md` — setup, run, build, controls, and project overview.

Do not mark an academic requirement `PASS` until its course source, implementation/deliverable, and test/evidence are all recorded.

---

## 12. HORIZON title and originality

The owner prefers **HORIZON** as the working direction. However, that title is closely associated with an established racing-game franchise. Keep it as an internal codename while the project is being developed; do not use copied franchise logos, branding, UI, or assets. Before public release or final presentation branding, ask the owner to approve a distinct final title and perform an appropriate name/brand check. Do not silently rename the project.

---

## 13. Definition of done

HORIZON's approved MVP is complete only when:

1. The actual finals requirements and deadline are verified or unknown items are explicitly approved as risks by the owner.
2. No confirmed course requirement has been cut.
3. The connected Countryside + Small-Town environment is traversable and visually distinct.
4. The player car feels responsive and rewarding to drive, slides forgivingly along road boundaries, and follows the `CarPhysicsRoot -> CarVisualRoot` wrapper convention.
5. One point-to-point race event is playable start-to-finish with nitro, ordered checkpoints, and two competitive AI rivals.
6. Shared road data drives road visuals, shoulders/curbs, markings, collision, roadside props, AI waypoints, checkpoints, progress, and debug display.
7. The single unified graphics profile meets the draw-call (`<=150` target / `200` cap) and frame-rate (`>=55 FPS` standard / `>=30 FPS` low-end baseline) targets at `1366×768` and `1920×1080`.
8. Debug tools are development-only (`import.meta.env.DEV`) and inactive in production.
9. Every used free asset has documented license/attribution in `ASSET_CREDITS.md`.
10. Production build and setup instructions pass from a clean checkout.
11. Unfinished requirements and limitations are disclosed honestly.
