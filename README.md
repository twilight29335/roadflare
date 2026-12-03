# Roadflare

A single-player 3D arcade racing game built with Three.js, vanilla JS ES modules, and Vite. You race five named AI rivals across three daytime tracks, run solo Time Attack against a gold-pace / personal-best ghost, or enter the three-round Roadflare Cup.

This codebase serves as both the playable browser prototype and the **Unity 6 (URP) porting reference** for the STI IT2012 Game Development finals project. See [UNITY_PORTING_GUIDE.md](UNITY_PORTING_GUIDE.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Running it

```powershell
npm install
npm run dev
```

Open `http://localhost:5173/`. Additional scripts & developer utilities:

| Command / Tool | Purpose |
|---|---|
| `npm test` | Run all Vitest unit, physics, geometry, and UI regression tests |
| `npm run sim` | Headless 60 Hz physics & 9-race AI balance simulation across all 8 cars & 3 tracks |
| `npm run lint` | Zero-dependency ES module syntax, branding hygiene, and `.gitignore` check |
| `npm run build` | Production Vite build into `dist/` (strips DEV `?debug` overlay & `__ROADFLARE__`) |
| `npm run preview` | Serve `dist/` locally |
| `npm run export:unity` | Export live track splines, car physics, paints, rivals & config to JSON (`unity-export/`) |
| `tools/export-synth-audio.html` | Bake procedural 126/94 BPM music loops & 12 synth SFX cues to 16-bit PCM `.wav` stems |
| `tools/export-unity-assets.html` | Bake runtime procedural `CanvasTexture`s (curbs, gantries, VFX sprites) to `.png` |

Requires a WebGL2-capable browser with hardware acceleration.

> **Browser audio note:** Pre-recorded `.ogg` Vorbis SFX/engine loops work natively in Chromium/Edge/Firefox; older or iOS Safari WebKit builds that fail `.ogg` decode automatically fall back to Web Audio synthesized engine/SFX voices.

## How it plays

- **Play-Only Event Access:** All **3 core tracks** (plus **Greenvale Reverse**), the **3-round Roadflare Cup**, all **8 cars**, and all **16 paints** are unlocked immediately from launch—zero grind, coins, or XP gates.
- **Modes:** Single Race (6-car grid), **Time Attack** (solo vs Gold Target or session Personal-Best ghost), and **Roadflare Cup** (3 consecutive rounds with F1-style `25-18-15-12-10-8` standings).
- **Difficulty:** **Rookie**, **Pro**, or **Ace** (plus **Fair Rivals** toggle in Settings so rivals behind you never rubber-band past their true pace).
- **Persistence:** Settings (audio mixer, resolution/UI scale, reduced motion, camera shake, key bindings) persist in `localStorage`. Medals, track PBs, and rival head-to-head stats track per browser session.

### Driving Mechanics

Nitro refills passively, faster while drifting, drafting in a rival's slipstream, riding FIA apex curbs, executing close passes, or passing speed traps. Holding handbrake (`Space`) through a corner charges a two-tier drift boost (`Tier 1` amber / `Tier 2` cyan) that bursts forward on release with backfire embers. Guardrails slide cleanly rather than dead-stopping, and `R` resets safely to the clearest lane at the previous checkpoint.

### Tracks & Cars

| Track | Format | Theme |
|---|---|---|
| **Greenvale Circuit** | 3 laps (~1.9 km/lap) | Sunlit rolling countryside, farmsteads, county fair |
| **Harbor Town Sprint** | Point-to-point (~2.6 km) | Coastal highland descent into cobblestone plaza & marina |
| **Redrock Canyon GP** | 2 laps (~2.1 km/lap) | Golden-hour canyon with 500 m straight & sandstone arches |

All **8 vehicles** (*Apex V12*, *Veloce Strada*, *Spectre Vanta*, *Kuro RX*, *Titan V8*, *Atlas 4x4*, *Nomad V8 SUV*, *Dune Raid*) have distinct weight, top speed, braking, grip, and drivetrain audio profiles.

## Controls

| Input | Action |
|---|---|
| `W` / `S` or `↑` / `↓` | Throttle / brake & reverse |
| `A` / `D` or `←` / `→` | Steer |
| `Space` | Handbrake drift (`Space` / `V` revs engine in showroom) |
| `Shift` | Nitro |
| `C` | Cycle camera (`Chase Near` / `Chase Far` / `Hood`) |
| `B` or `Q` | Look back |
| `R` | Reset to last safe checkpoint (`R` retries on Results screen) |
| `P` or `Esc` | Pause / Back |
| `M` | Mute audio |

Keys are remappable in Settings. Gamepads (including Dual-Rumble haptics & disconnect auto-pause) and mobile touch controls are supported.

## Project Layout

| Path | Contents |
|---|---|
| `src/config/GameConfig.js` | Centralized tuning, rules, AI, camera, audio, VFX, Input System map, `PHYSICS_LAYERS` |
| `src/main.js` | Composition root, game state machine, loop wiring |
| `src/core/` | `EventBus`, `InputManager`, `SaveSystem`, `AssetManager`, `MathUtils`, `SeededRng`, `Logger`, `GraphicsProfile`, `PoseInterpolator` |
| `src/track/` | `TrackDefinitions`, `TrackSampler` (zero-alloc projection), `TrackMeshBuilder` |
| `src/vehicle/` | `CarCatalog`, `CarBuilder`, `WheelRig`, `ProceduralCar`, `ArcadeVehicleController`, `Gearbox`, `ChaseCameraController` |
| `src/race/` | `RaceSessionController`, `CupSessionManager`, `RacingLine`, `AiRivalController`, `AiPersonalities`, `RaceScene` |
| `src/physics/` | `CollisionSystem` (pooled zero-alloc 2D SAT oriented boxes) |
| `src/world/`, `src/render/`, `src/vfx/`, `src/audio/` | Scenery, terrain, backdrop, PostFX, shader warm-up, particle pools, Web Audio mixer/synth |
| `src/ui/` | `HudController`, `MenuController`, `MenuNavigator`, CSS theme |
| `src/debug/` | DEV-only `DebugOverlay` (dynamically imported only in `import.meta.env.DEV`) |
| `tools/` | `race-sim.mjs`, `lint-check.mjs`, `export-unity-data.mjs`, `export-synth-audio.html`, `export-unity-assets.html`, `browser-qa/`, `screenshots/` |
| `tests/` | Vitest regression suites |
| `UNITY_PORTING_GUIDE.md` | Full Unity 6 URP porting manual & starter C# scripts |
| `docs/ARCHITECTURE.md` | System architecture diagram & data flow |
| `ASSET_CREDITS.md` | Licenses, creators & public-release trademark checklist |
