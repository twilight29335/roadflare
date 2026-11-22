# HORIZON — Daytime 3D Arcade Racing Game

**Version:** `0.2.0` (Phase 8 Verified Release — Single Unified Low-End-Compatible Graphics Edition)  
**Course:** STI `IT2012 Game Development`  
**Working Title:** **HORIZON** *(Provisional internal codename; public branding review required before external distribution — see [PROJECT_BRIEF.md](file:///d:/Game%20Development/Horizon%20-%20Racing%20Game/PROJECT_BRIEF.md#L345-L348))*  
**Tech Stack:** Three.js (`^0.170.0`) + Vanilla JavaScript (ES Modules) + HTML5/CSS3 + Vite (`^6.0.0`) + Native Web Audio API

---

## 1. Quick Start: Setup, Run, and Production Build

### Prerequisites
- **Node.js** `v18+` (verified on `v24.15.0`) and **npm** (`11.12.1`)
- **Desktop Browser:** Google Chrome Stable (verified at `1366×768` and `1920×1080`)

### Install Dependencies
```powershell
npm install
```

### Start Local Development Server
```powershell
npm run dev
```
- **Standard Gameplay URL:** `http://localhost:5173/`
- **Development-Only `?debug` Telemetry & 3D Overlays URL:** `http://localhost:5173/?debug`

### Build & Preview Production Bundle
```powershell
npm run build
npm run preview
```
- Emits optimized production files to `dist/`.
- All `?debug` code ([src/debug/DebugTools.js](file:///d:/Game%20Development/Horizon%20-%20Racing%20Game/src/debug/DebugTools.js)) is gated behind Vite's compile-time `if (import.meta.env.DEV)` check and is **completely stripped and inactive in production builds** even if `?debug` is appended to the URL.

---

## 2. Controls Guide

| Key / Input | Action |
|---|---|
| **`W` / `Up Arrow`** | Throttle / Accelerate forward (`D` gear) |
| **`S` / `Down Arrow`** | Service Brake (engages Reverse Gear `R` after coming to a stop) |
| **`A / D` or `Left / Right Arrow`** | Speed-Sensitive Steering (agile at low speed, stable at top speed) |
| **`Spacebar`** | Handbrake Drift Initiation (relaxes rear lateral grip for tight town corners) |
| **`Left Shift` / `Right Shift`** | Nitro Boost (drains nitro tank while accelerating; increases top speed to `153 km/h` with FOV pull-back) |
| **`R`** | Safe Checkpoint Reset (repositions car on the centerline at the last passed checkpoint facing forward) |
| **`P` or `Escape`** | Pause / Resume Game (blocks driving input while menu is open) |
| **`M`** | Toggle Procedural Web Audio Synthesizer Mute (`ON / MUTED`) |

---

## 3. Gameplay Overview & Course Alignment (`STI IT2012`)

- **Connected Two-District World (`Countryside → Small Town`):**
  1. **Countryside Highway (`countryside-main-01`):** Rolling green hills, open fields, batched `THREE.InstancedMesh` tree clusters, wooden post-and-rail fences, metallic guardrails, and sweeping high-speed bends.
  2. **Town Gateway Approach (`town-approach-01`):** Transitional curve guarded by reflective yellow/black chevron warning signs leading into the town perimeter.
  3. **Small-Town Streets & Plaza (`town-main-01`):** Raised concrete curbs and sidewalks, modular houses with pitched roofs, colorful shopfronts with awnings, overhead streetlights, technical `90°` and S-bend corners, and the **Town Square Finish Plaza**.
- **3 Linked Point-to-Point Stages (`Handout 06` Level Availability, Relationship & Progression):**
  - **Stage 1: Countryside Sprint** (`450.54 m`, 5 checkpoints) — Unlocked by default; finishing `1st` unlocks Stage 2.
  - **Stage 2: Town Approach** (`439.46 m`, 5 checkpoints) — Unlocks after winning Stage 1; finishing `1st` unlocks Stage 3.
  - **Stage 3: Full Horizon Run** (`721.93 m`, 7 checkpoints) — Complete Countryside-to-Town Square showcase sprint (also accessible immediately from the Title Screen via **Quick Showcase: Full Horizon Run** or **Unlock All Stages**).
- **2 Competitive AI Rivals & 3 Difficulty Presets (`Handout 01` Single-Player & `Handout 05` Balance):**
  - **Azure Pulse (`AI 1`, left lane `-2.1 m`)** and **Solar Vanguard (`AI 2`, right lane `+2.1 m`)** use curvature look-ahead corner braking, car-to-car avoidance, stuck recovery, and deterministic seeded behavior (`seed = 424242`).
  - Selectable pre-race AI difficulty presets: **`Casual (0.88x)`**, **`Standard (1.00x Default)`**, and **`Challenger (1.07x)`**.
- **Single Unified Low-End-Compatible Graphics Profile:**
  - Capped pixel ratio (`<= 1.5`), daytime hemisphere + single `1024×1024` directional sun shadow map + under-car contact shadow quad, horizon-matched distance fog, `THREE.InstancedMesh` batching (`48` avg / `82` max active draw calls `<= 150` target; `1,904` prop instances `<= 2,500` limit), and a zero-allocation `60 Hz` fixed-step loop.

---

## 4. Workspace Architecture & Documentation Index

```text
Horizon - Racing Game/
├── AGENT_RULES.md                 # Permanent agent constraints & unified low-end graphics budget
├── PROJECT_BRIEF.md               # Verified course evidence, MVP scope, and phase gates
├── GAME_DESIGN_DOCUMENT.md        # STI IT2012 course-aligned Game Design Document (GDD)
├── REQUIREMENT_TRACEABILITY.md    # Source requirement -> design -> code -> test traceability matrix
├── ROAD_DATA_SPEC.md              # Canonical single-source spline road & route specification
├── ASSET_CREDITS.md               # Verified asset & procedural synthesis license register
├── DEVELOPMENT_LOG.md             # Phase-by-phase engineering log (Phases 0–8)
├── TEST_REPORT.md                 # TEST-PC-01 hardware specs, 60s benchmark, & 3-race seed 424242 results
├── COURSE_PDF_IMPORT.md           # Independent PDF text extraction guide
├── PHASE_PROMPTS.md               # Phase-by-phase workflow prompts
├── START_HERE_PROMPT.md           # Phase 0 kick-off prompt
├── references/
│   ├── Game_Development_Course_and_Finals_Project_Notes.pdf
│   └── COURSE_NOTES_EXTRACTED.txt # Page-marked ([PDF PAGE 1]..[PDF PAGE 4]) verified extraction
└── src/
    ├── main.js                    # Application entry point, UI wiring, and bounded game loop
    ├── core/
    │   ├── GraphicsProfile.js     # Unified daytime renderer, lighting, fog, resize, & 60Hz loop
    │   └── InputManager.js        # Keyboard input manager with pause/menu focus blocking
    ├── road/
    │   ├── RoadDefinitions.js     # Canonical RoadDefinition splines & 3 RouteDefinition stages
    │   └── RoadSampler.js         # Shared arc-length sampler, seam validator, AI waypoints, & CPs
    ├── vehicle/
    │   ├── ProceduralCar.js       # Stylized multi-part procedural sports car (3 liveries, 16 draw calls)
    │   ├── CarModelWrapper.js     # CarPhysicsRoot -> CarVisualRoot hierarchy & GLB normalizer
    │   ├── ArcadeVehicleController.js # 2D velocity physics, drift slip, nitro, & boundary sliding
    │   └── ChaseCameraController.js   # Spring-damped chase camera with speed/nitro FOV expansion
    ├── world/
    │   ├── HorizonWorldBuilder.js # Batched InstancedMesh Countryside + Small-Town world builder
    │   ├── BasicTestFloor.js      # Isolated test track floor
    │   └── WorldDisposal.js       # Recursive WebGL geometry/material/texture disposal
    ├── race/
    │   ├── SeededRandom.js        # Deterministic Mulberry32 PRNG (default seed 424242)
    │   ├── AiRivalController.js   # Curvature-braking AI rivals with lateral lane offsets & recovery
    │   ├── RaceSessionController.js   # 3-2-1-GO countdown, sequential CPs, anti-shortcut, & ranking
    │   └── StageProgressionManager.js # 3 linked progressive stages & difficulty preset manager
    ├── ui/
    │   └── WebAudioManager.js     # Native Web Audio API engine/drift/nitro/chime synthesizer
    └── debug/
        └── DebugTools.js          # Dev-only (`import.meta.env.DEV`) `?debug` overlay & 3D layers
```
