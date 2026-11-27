# Kestrel Run — Game Development Document

> **Course:** `IT2012 — Game Development` (Finals Project Paper)  
> **Final Target Engine:** Unity 6 (URP / C#), port planned · **Current Playable Build:** Three.js WebGL prototype  
> **Status:** Draft v1.0 (`2026-11-25`) — *Fill in `[DRAFT]` developer/section placeholders before final turn-in.*

---

## 1. Game Information

| Attribute | Project Specification |
| --- | --- |
| Game Title | Kestrel Run |
| Genre | Action — 3D Arcade Racing & Motorsport Simulation |
| Target Platform | PC (Microsoft Windows 10/11, 1366×768 & 1920×1080 Desktop Display) with Interactive WebGL / Three.js Playable Prototype Demo |
| Game Engine | Playable prototype: Three.js (WebGL, JavaScript). Final submission: Unity 6 (URP, C#) port, planned (see Section 7) |
| Player Mode & Pacing | Competitive Single-Player vs. 5 Autonomous AI Rivals (6-Car Grid) · Continuous Real-Time Play with Session & Lap Timers |
| Target Audience | Teen & Young Adult PC Players (Ages 13+, Casual-to-Midcore Arcade Racing Fans) |
| Course / Subject | IT2012 — Game Development (Finals Project Document) |
| Developers / Group Members | [DRAFT — Insert Developer / Group Member Names Here] |
| Section & Academic Term | [DRAFT — Insert Program / Section & Term Here] |
| Course Instructor | [DRAFT — Insert Instructor Name Here] |
| Document Version & Date | Draft v1.0 — November 25, 2026 |

---

## 2. Game Overview

### 2.1 Story & High-Concept Premise

**Kestrel Run** takes place over a season of the **Kestrel County racing series**, a sunlit road-racing invitational spanning three contrasting regional biomes: the rolling farmlands of **Greenvale Valley**, the coastal boulevards of **Harbor Town**, and the towering sandstone mesas of **Redrock Canyon**. Keeping arcade momentum front and center, the experience unfolds across an implicit **Three-Act Championship Arc**:
- **Act I — Opening Qualification (`Greenvale Circuit`):** Wide, sweeping countryside asphalt surrounded by grandstands, windmills, a county fair and hot-air balloons introduces core handling, slipstream drafting, and apex curbing.
- **Act II — Technical Escalation (`Harbor Town Sprint`):** Racers plunge from a `+26 m` highland cliff overlook into tight `90°` cobblestone town streets and waterfront promenades toward the Grand Civic Hall finish plaza.
- **Act III — Championship Finale (`Redrock Canyon GP`):** Under golden-hour desert skies, competitors hit `280+ km/h` down a `500 m` straight before battling through heavy-braking sunset hairpins and `+28 m` sandstone arches.

**Characters in Play:** The player competes against five named AI rival antagonists—**Elena Rossi** (*Veloce Strada*), **Marcus Vance** (*Spectre Vanta*), **Sofia Lind** (*Apex V12*), **Kenji Sato** (*Kuro RX*), and **Viktor Novak** (*Titan V8*)—each with distinct vehicle physics and cornering aggression.

### 2.2 Core Objectives

- **Primary Race Objective:** Launch from `P4` on a staggered 6-car starting grid, pass every sequential sector checkpoint without skipping gates, and cross the Finish Gantry in **1st Place**.
- **Medal & Time Mastery:** Beat track-specific **Gold, Silver, and Bronze** target times while chaining clean overtakes and high-speed close passes.
- **Track Unlocks:** Each session starts with only Greenvale open. Finishing in the top 3 unlocks the next track (Greenvale → Harbor Town → Redrock Canyon).
- **Kestrel Cup & Driver Rank Progression:** Once all three tracks are open, compete in a 3-Round Championship scored with championship points (`25–18–15–12–10–8`) and earn **Cup Points (CP)** across six Driver Ranks (`Lv.1 Rookie Contender` → `Lv.6 Kestrel Legend`).

### 2.3 Win and Lose Conditions

| Outcome State | Trigger Condition | In-Game Consequence & UI Feedback |
| --- | --- | --- |
| Victory — 1st Place & Gold Medal | Pass every sequential sector checkpoint across all required laps (or point-to-point route) and cross the Finish Gantry in 1st Place (/6), or beat the track's Gold Target Time. | Triggers podium confetti VFX, celebratory audio fanfare, Gold Medal badge, the most Cup Points (+240 base CP × difficulty multiplier + bonuses), 25 championship points in the Cup, and unlocks the next track. |
| Podium Finish — 2nd or 3rd Place (Silver / Bronze) | Complete all required checkpoints/laps cleanly and finish 2nd (/6) or 3rd (/6), or within the Silver / Bronze target time thresholds. | Awards Silver (2nd) or Bronze (3rd) Event Medal, 18 or 15 championship points in Kestrel Cup mode, scaled Cup Points toward Driver Rank progression, and unlocks the next track. |
| Loss — Outperformed by AI Rivals (4th–6th Place) | Complete the event after three or more AI rivals have already crossed the finish line (finishing 4th, 5th, or 6th out of 6). | Displays 'FINISHED 4TH–6TH' classification with interval time gaps behind the winner, records completion telemetry, and offers instant 'Race Again' retry. The next track stays locked. |
| Incomplete / Forfeit — Event Aborted or Off-Course | Player opens the Pause Menu (Esc / P) and selects 'Restart Event' or 'Quit to Menu' prior to finishing, or drives against track direction. | Wrong-way travel (>1.0 s) triggers a high-contrast 'WRONG WAY' HUD alert and prompts safe track reset (R); quitting aborts the current run without awarding a win. |

---

## 3. Gameplay Mechanics

### 3.1 Movement, Vehicle Physics & Resource Systems

- **6-Speed Automatic Gearbox & Launch Sweet-Spot:** Simulates 6 forward ratios + Reverse (`1,150–8,000 RPM`) across class-balanced vehicles (`490–820 HP`, `890–2,120 kg`). Holding throttle inside the green RPM zone during countdown triggers a Launch Boost on `GO!`.
- **Speed-Sensitive Steering & 3D Elevation/Banking:** Front-wheel steering tapers smoothly from `~28°` at low speed to `~11°` at top speed for agile cornering without high-speed twitchiness, while aligning pitch and roll to 3D spline slopes and banking.
- **Two-Tier Handbrake Drift Boost:** Holding `Space` while turning initiates controlled rear slip, charging **Tier 1 (`Drift Boost`)** and **Tier 2 (`Super Drift +10% N2O`)** with an exit speed surge and shockwave.
- **Nitro Boost Pool (`0–100%`):** Holding `Shift` surges acceleration and top speed (`up to 288 km/h`). Nitro recharges passively (`+6.5%/s`), during drifts (`+14–19%/s`), over FIA apex curbs, inside rival slipstreams, on Clean Overtakes (`+8% N2O`), and on High-Speed Close Passes (`+5% N2O`).
- **Forgiving Barrier Slide Physics:** Scraping guardrails or town curbs projects velocity along the barrier tangent (`>= 72%` speed retention) with spark cues and an inward nose nudge rather than dead-stopping.

### 3.2 Player Interactions & Controls

| Input Key | Action | Gameplay & Sensory Feedback |
| --- | --- | --- |
| W / Up Arrow | Throttle / Accelerate | Applies forward drive force through the 6-speed automatic gearbox; induces rear chassis squat and rising engine RPM pitch. |
| S / Down Arrow | Service Brake & Reverse | Decelerates at 40 m/s² with forward nose dive and bright ruby brake lights; engages Reverse gear once stationary. |
| A / D or Left / Right | Speed-Sensitive Steering | Steers front wheel pivots up to ±28° at low speed and tapers at high speed (~11°) for high-speed straight-line stability. |
| Spacebar | Handbrake Drift / Showroom Rev | Reduces rear lateral grip to initiate controlled drift angles, charging Tier 1 Drift Boost & Tier 2 Super Drift (+10% N2O). Revs engine in Showroom. |
| Left / Right Shift | Engage Nitro Boost | Consumes N2O pool to surge acceleration and top speed (up to 288 km/h) with twin plasma exhaust flames and FOV expansion. |
| C | Cycle Camera View | Switches dynamically between Chase Near, Chase Far, and Hood/Bonnet perspectives. |
| B or Q | Look Back Mirror View | Instantly flips camera view rearward to monitor pursuing AI rivals and block overtaking lanes. |
| R | Safe Track Reset | Repositions a spun or misaligned vehicle cleanly onto the last valid spline centerline aligned with forward track tangent. |
| Escape or P | Pause / Resume / Back | Suspends physics simulation, ducks background music, and opens the Pause overlay (or navigates back in menus). |
| M | Global Audio Mute | Toggles master audio output immediately across both Showroom menus and active race sessions. |


### 3.3 Playable Vehicle Roster (8 Vehicles)

| Vehicle | Class | Powertrain | Power / Mass | Max / Nitro | Handling Profile |
| --- | --- | --- | --- | --- | --- |
| Apex V12 | Supercar | 6.5L V12 · RWD | 770 HP / 1,420 kg | 238 / 279 km/h | Balanced flagship supercar with crisp turn-in and strong straight-line pace. |
| Veloce Strada | Classic Super | 2.9L TT V8 · RWD | 685 HP / 1,190 kg | 236 / 277 km/h | Featherweight twin-turbo icon with razor-sharp handling (95) and cornering grip. |
| Spectre Vanta | AWD Hyper | 3.8L TT V6 · AWD | 820 HP / 1,540 kg | 247 / 288 km/h | Highest top speed and traction; dominates hairpins and long canyon straights. |
| Kuro RX | Street Tuner | 1.3L TT Rotary · RWD | 540 HP / 1,240 kg | 214 / 259 km/h | Agile drift specialist with rapid +19%/s drift nitro regeneration for tight streets. |
| Titan V8 | Muscle GT | 6.2L SC V8 · RWD | 715 HP / 1,760 kg | 225 / 266 km/h | Heavy muscle coupe delivering ferocious launch torque and physical collision stability. |
| Atlas 4x4 | Pickup Truck | 5.0L V8 · 4WD | 560 HP / 2,120 kg | 203 / 247 km/h | Heavyweight crew-cab 4x4 (2,120 kg) with commanding road presence and momentum. |
| Nomad V8 SUV | Sport SUV | 4.4L TT V8 · AWD | 635 HP / 2,040 kg | 209 / 252 km/h | Twin-turbo performance SUV combining AWD poise with heavy mass stability. |
| Dune Raid | Off-Road Buggy | 2.4L Turbo · RWD | 490 HP / 890 kg | 207 / 252 km/h | Ultra-light 890 kg tubular rail buggy with instant steering and wild drift angles. |


### 3.4 Gameplay Challenges & Difficulty Balance

- **Contrasting Track Geometry:** Sweeping banked rural hills, steep coastal descents, tight `90°` urban blocks, and high-speed canyon hairpins.
- **6-Car Pack Traffic & Mass Collisions:** Mass-weighted (`890–2,120 kg`) car-to-car physics reward clean slipstream drafting and decisive lane selection.
- **Three AI Difficulty Tiers:** **Rookie** (`0.85×` pace), **Pro** (`0.925×` default), and **Ace** (`0.975×` pace, `0.12 s` launch reaction).

---

## 4. Game Flow

Screen navigation and session lifecycle are controlled by a 10-state Finite State Machine: `BOOT -> LOADING -> MAIN_MENU <-> { GARAGE, TRACK_SELECT, SETTINGS, CREDITS } -> RACE <-> PAUSED -> RESULTS`.

![Kestrel Run Game Flow Diagram](paper_assets/fig_01_game_flow.png)

1. **Boot & Asset Preload (`LOADING`):** Compiles shaders, preloads 3D vehicles/tracks/HDRIs/audio, and loads saved settings. Race progress is kept only for the current session, so every launch starts fresh with Greenvale open.
2. **Showroom Hub (`MAIN_MENU`):** Displays the player's active car on a rotating 3D studio turntable alongside Driver Rank, CP bar, and navigation to **Enter Events**, **Garage & Paint**, **Settings & Controls**, and **Credits**.
3. **Event & Cup Selection (`TRACK_SELECT`):** Previews SVG track layouts and elevation sparklines, sets AI difficulty (`Rookie / Pro / Ace`), and launches either a **Single Event** or the **3-Event Kestrel Cup** (`Greenvale -> Harbor Town -> Redrock Canyon`). Locked tracks show what is needed to open them, and the Cup opens once all three tracks are unlocked. **Settings → Unlock All Events** opens everything for quick play.
4. **Active Race, Pause & Results (`RACE <-> PAUSED -> RESULTS`):** Runs the 5-lamp gantry countdown into real-time racing with Pause (`Esc`/`P`) support and concludes at the **Official Event Classification** screen (`Race Again`, `Next Event`, `Events`, or `Main Menu`).

---

## 5. Level Design

| Level | Biome & Theme | Format & Length | Elevation | Medal Targets | Primary Objective & Challenge Focus |
| --- | --- | --- | --- | --- | --- |
| Level 1: Greenvale Circuit | Sunlit Countryside Valley | 3-Lap Closed Circuit (~1.91 km/lap · 5.73 km total · 6 Sectors) | -2 m to +24 m (26 m span) | Gold <= 108s · Silver <= 118s · Bronze <= 132s | Master core throttle, apex curbing, high-speed banked sweepers, valley S-chicanes, and uphill hairpin braking. |
| Level 2: Harbor Town Sprint | Highland Overlook to Coastal Town | Point-to-Point Sprint (~2.46 km · 7 Ordered Sectors) | +0.8 m to +26 m (25 m descent) | Gold <= 46.5s · Silver <= 52s · Bronze <= 60s | Transition from fast rural descent into narrow 90° cobblestone town streets, harbor promenade straights, and plaza sprint. |
| Level 3: Redrock Canyon GP | Golden-Hour Desert Canyon | 2-Lap Grand Prix Circuit (~2.06 km/lap · 4.13 km total · 7 Sectors) | +2.5 m to +28 m (25.5 m span) | Gold <= 82s · Silver <= 90s · Bronze <= 100s | Manage slipstream & nitro on the 500 m straight, survive heavy sunset hairpin braking, and thread elevated mesa chicanes & stone arches. |


- **Level 1 — Greenvale Circuit:** 3-lap sunlit countryside circuit (`5.73 km` total, 6 sectors/lap, Gold `<= 108s`; open from the start). Climbs from `+2 m` main straight to `+24 m` ridge crest, dips into a `-2 m` valley S-chicane, and tests uphill hairpin traction.
- **Level 2 — Harbor Town Sprint:** Point-to-point coastal sprint (`2.46 km`, 7 ordered sectors, Gold `<= 46.5s`; unlocked by a top-3 finish at Greenvale). Plunges from `+26 m` rural cliffs into `12.8 m`-wide `90°` cobblestone town streets and waterfront harbour boulevards into the Civic Hall & Fountain finish plaza.
- **Level 3 — Redrock Canyon GP:** 2-lap golden-hour canyon Grand Prix (`4.13 km` total, 7 sectors/lap, Gold `<= 82s`; unlocked by a top-3 finish at Harbor Town). Combines a `500 m` top-speed nitro straight with heavy sunset-hairpin braking, `+28 m` sandstone mesa chicanes, natural stone arches, and gorge S-bends.

---

## 6. Storyboard Panels

### PANEL 01 — Main Menu & Interactive 3D Studio Showroom

![PANEL 01 — Main Menu & Interactive 3D Studio Showroom](paper_assets/panel_01_main_menu.png)

- **Visual / Sketch Composition:** *Left-aligned glassmorphic motorsport navigation rail framing the sunlit/softbox 3D Showroom Pavilion turntable at 60/40 composition.*

- **Player Actions:** Player orbits the camera around the equipped Apex V12 by dragging the mouse, presses [Space] to rev the V12 engine, toggles audio with [M], or clicks 'Enter Events', 'Garage & Paint', 'Settings & Controls', or 'Credits & Licenses'.

- **Animations, VFX & Audio:** Continuous 360° epoxy turntable rotation with illuminated compass bezel, physical chassis torque twist & exhaust backfire flash on engine rev, studio HDRI clearcoat reflections, and 94 BPM Showroom Chill synth soundtrack.

- **Scene Transitions:** Follows 100% completion of the Boot/Loading bar; clicking any primary navigation button triggers a 600 ms angled motorsport wipe curtain into Garage, Event Select, or Settings.

### PANEL 02 — Showroom Garage & Clearcoat Vehicle Customization

![PANEL 02 — Showroom Garage & Clearcoat Vehicle Customization](paper_assets/panel_02_garage_customize.png)

- **Visual / Sketch Composition:** *8-car roster grid and live stat comparison panel on the left; 3D vehicle mounted center-right above the 5-angle camera & engine-rev bar.*

- **Player Actions:** Player previews all 8 unlocked vehicles (Supercars, Street Tuner, Muscle GT, Pickup, SUV, Buggy), compares green/red stat deltas against their equipped car, selects from 12 metallic clearcoat finishes, tests 5 camera presets (Auto Orbit, Front ¾, Profile, Rear ¾, Aero), and clicks 'Continue to Tracks'.

- **Animations, VFX & Audio:** Instant 3D vehicle swap on the turntable socket, real-time PBR clearcoat shader tinting, animated stat fill bars with (+/-) delta badges, smooth damped camera preset interpolation, and engine rev audio sample playback.

- **Scene Transitions:** '← Menu' returns smoothly to Main Menu; 'Continue to Tracks →' keeps the selected car and paint for the session and transitions directly to Event & Track Select.

### PANEL 03 — Event, Difficulty & Kestrel Cup Selection

![PANEL 03 — Event, Difficulty & Kestrel Cup Selection](paper_assets/panel_03_event_track_select.png)

- **Visual / Sketch Composition:** *Three side-by-side track cards displaying procedurally generated SVG circuit outlines and 3D elevation profile sparklines above the AI Difficulty bar.*

- **Player Actions:** Player chooses a track card (Greenvale Circuit, Harbor Town Sprint, or Redrock Canyon GP), selects Rival AI Pace (Rookie, Pro, or Ace), optionally clicks '⇄ Change Car', and launches either 'Start Single Event →' or '3-Event Kestrel Cup'. In a fresh session Harbor Town and Redrock Canyon show a lock and the top-3 finish needed to open them, and the Cup button stays locked until all three are open.

- **Animations, VFX & Audio:** Card hover elevation lift and active neon border glow, dynamic SVG track polyline & elevation sparkline rendering, and crisp UI confirmation audio cues.

- **Scene Transitions:** Clicking 'Start Single Event' or '3-Event Kestrel Cup' closes the Showroom scene, applies the target biome skybox/HDRI, builds the 3D spline track & 6-car grid, and wipes into the Race Scene.

### PANEL 04 — Pre-Race Staggered Grid & 5-Lamp Start Gantry

![PANEL 04 — Pre-Race Staggered Grid & 5-Lamp Start Gantry](paper_assets/panel_04_countdown_grid.png)

- **Visual / Sketch Composition:** *Third-person grid view from P4 slot looking forward through the 6-car pack toward the overhead start gantry and 5-lamp countdown pod.*

- **Player Actions:** Vehicle propulsion is locked during the 3-second countdown while the player modulates throttle [W] to hold the tachometer needle inside the green Launch Sweet-Spot zone for a getaway boost on 'GO!'.

- **Animations, VFX & Audio:** Cinematic pre-race chase camera settle, sequential illumination of the 5 red gantry start lamps (3 — 2 — 1 — GO! green release), synchronized countdown synth beeps, and idling exhaust heat shimmer across all 6 cars.

- **Scene Transitions:** When countdown reaches 0.0 s ('GO!'), start lamps flash green, intro banners fade out, physics locks release simultaneously for all 6 racers, and the 126 BPM race soundtrack engages.

### PANEL 05 — Level 1 Gameplay — Greenvale Circuit (Leading the Field)

![PANEL 05 — Level 1 Gameplay — Greenvale Circuit (Leading the Field)](paper_assets/panel_05_greenvale_racing.png)

- **Visual / Sketch Composition:** *Full racing HUD: top-left Rank & Lap Timer, top-right Live Standings & SVG Minimap, bottom-right Radial Tachometer, 6 Shift LEDs, Gear & Nitro gauge.*

- **Player Actions:** Player accelerates [W] uphill into Turn 1 against 5 named AI rivals, clips red/white FIA apex curbs for bonus nitro trickle, drafts in rival slipstreams, and steers [A/D] across +24 m countryside crests and valley S-bends.

- **Animations, VFX & Audio:** Speed-sensitive front wheel steering & 4-wheel spin, chassis cornering roll & pitch, wind-swaying 3D grass tufts, rotating stone windmills & Ferris wheel, soaring birds, and live 6-LED redline shift indicator.

- **Scene Transitions:** Passing each sector gantry updates live split delta pills (+/- sec); completing 3 laps transitions to the Finish Celebration orbit camera, or pressing [Esc/P] opens the Pause overlay.

### PANEL 06 — Level 2 Gameplay — Harbor Town Sprint (Nitro Boost & Streets)

![PANEL 06 — Level 2 Gameplay — Harbor Town Sprint (Nitro Boost & Streets)](paper_assets/panel_06_harbor_town_nitro.png)

- **Visual / Sketch Composition:** *High-speed urban coastal corridor framed by modular Harbor Town buildings on the left, turquoise harbor bay on the right, and radial speed lines.*

- **Player Actions:** Player dives from the +26 m rural overlook into tight 90° cobblestone town corners, engages Nitro Boost [Shift] down the Harbor Pier boulevard, and threads clean overtakes (+8% N2O) and high-speed close passes (+5% N2O).

- **Animations, VFX & Audio:** Twin feathered cyan/amber plasma exhaust plumes, dynamic chase camera FOV pull-back (60° -> 74°), screen-edge radial speed lines, wingtip aero vapor trails, dual-rippling harbor water normals, and buoyant ships.

- **Scene Transitions:** Seamless biome transition along one continuous spline from rural ridge to coastal town; crossing Sector 7 at the Civic Hall & Fountain Plaza triggers race completion.

### PANEL 07 — Level 3 Gameplay — Redrock Canyon GP (Golden-Hour Drift)

![PANEL 07 — Level 3 Gameplay — Redrock Canyon GP (Golden-Hour Drift)](paper_assets/panel_07_redrock_canyon_drift.png)

- **Visual / Sketch Composition:** *Golden-hour canyon vista featuring tri-planar stratified sandstone mesas, lantern-lit natural stone arches, tire smoke, and drift charge telemetry.*

- **Player Actions:** After hitting top speed on the 500 m canyon straight, the player brakes hard and taps [Space] + steering [A/D] to initiate a controlled handbrake drift around the Sunset Hairpin and +28 m elevated mesa chicane.

- **Animations, VFX & Audio:** Pooled billowing tire smoke sprites, persistent dark asphalt skid-mark ribbons, Tier 1 ('DRIFT BOOST') & Tier 2 ('SUPER DRIFT +10% N2O') charge chimes, sonic shockwave ring on drift release, and soaring canyon hawks.

- **Scene Transitions:** Completing Lap 1 triggers best-lap split comparison and final-lap callout; completing Lap 2 across the canyon start/finish gantry transitions into Official Event Classification.

### PANEL 08 — Official Event Classification, Medals & Cup Progression

![PANEL 08 — Official Event Classification, Medals & Cup Progression](paper_assets/panel_08_results_standings.png)

- **Visual / Sketch Composition:** *Centered motorsport classification modal over a live 360° podium orbit camera with confetti bursts, KPI reward badges, and 6-driver standings table.*

- **Player Actions:** Player reviews final finish position (1st–6th), total time, interval gaps, earned Gold/Silver/Bronze medal, Cup Points (+CP, grouped into race finish, driving bonuses and records) & Driver Rank XP bar, any new track unlock, and selects '↻ Race Again', 'Next Event →' (in Cup mode), 'Events', or 'Main Menu'.

- **Animations, VFX & Audio:** 3D celebration confetti burst around the player's car, smooth orbital showcase camera around the finishing plaza, victory fanfare audio, and animated KPI / Driver Rank level-up banners.

- **Scene Transitions:** 'Next Event →' loads the next unlocked track, or the next Kestrel Cup round while accumulating championship points; 'Race Again' resets the grid instantly; 'Main Menu' returns to the Showroom.

---

## 7. Planned Unity Implementation

> **Status:** not built yet. The playable game today is the Three.js prototype; this section is the plan for porting it to Unity for the final submission. Every planned script below lists the prototype module it will be ported from.

Kestrel Run will be ported to **Unity 6 (Universal Render Pipeline / URP)** using **Unity Splines** (`com.unity.splines`), **Cinemachine 3** (`com.unity.cinemachine`), **Unity Input System** (`com.unity.inputsystem`), and **uGUI + TextMeshPro**, reusing the gameplay rules, tuning values and spline architecture already working in the **Three.js** prototype.

![Kestrel Run Planned Unity Architecture Diagram](paper_assets/fig_02_unity_architecture.png)

### 7.1 Planned Unity Scenes (`Build Settings` Index `0–4`)

| Scene Asset & Build Index | Role | Key Contents & Scene Responsibilities |
| --- | --- | --- |
| 0 — BootstrapScene.unity | Persistent Core (DontDestroyOnLoad) | Initializes GameStateManager, SaveDataManager (in-memory session progress, PlayerPrefs settings), AudioDirector (AudioMixer groups), and AsyncSceneLoader before loading the Showroom. |
| 1 — ShowroomMenuScene.unity | Interactive Menu & Garage Hub | Houses the 3D Studio Showroom Pavilion, rotating TurntablePlatform, 5-angle Cinemachine orbit rig, and uGUI/TMP canvases for Main Menu, Garage, Event Select, Settings, and Credits. |
| 2 — GreenvaleCircuit.unity | Level 1 Race Scene (3 Laps) | Sunlit countryside spline circuit with carved Terrain, instanced woodlands/farms/Ferris wheel, 6 sector trigger gates, 6-car grid spawner, and RaceHUDCanvas. |
| 3 — HarborTownSprint.unity | Level 2 Race Scene (Point-to-Point) | Highland-to-harbor coastal spline route featuring modular town blocks, cobblestone streets, animated ocean shader bay with buoyant vessels, and Civic Hall Finish Plaza. |
| 4 — RedrockCanyonGP.unity | Level 3 Race Scene (2 Laps) | Golden-hour desert canyon Grand Prix scene with tri-planar sandstone mesas, natural stone arches, 500 m straight, URP sunset skybox/Volume, and canyon foliage. |


### 7.2 Planned GameObjects, Prefabs & Components

| GameObject / Prefab Hierarchy | Attached Unity & Custom Components | Architectural Purpose |
| --- | --- | --- |
| GameBootstrap | GameStateManager, SaveDataManager, EventBusService | Persistent singleton root managing finite game states (BOOT -> MAIN_MENU -> GARAGE -> TRACK_SELECT -> RACE -> PAUSED -> RESULTS) and session progress. |
| PlayerVehiclePrefab -> CarPhysicsRoot | Rigidbody, BoxCollider, ArcadeVehicleController, SixSpeedGearbox, PlayerInput, AudioSource | Canonical physics root (1 unit = 1 m, +Z/-Z aligned, centered between axles at ground level) governing velocity, lateral grip/drift, nitro, and barrier sliding. |
| PlayerVehiclePrefab -> CarVisualRoot | Transform, MeshFilter, MeshRenderer (URP Lit Clearcoat), WheelRigController, ParticleSystem (×3) | Child visual wrapper isolating model scale/pivot normalization plus dynamic suspension pitch (±2.2°), cornering body roll (±3.5°), 4-wheel spin/steer, brake glow, and nitro plumes. |
| AIRivalPrefab (×5 Instances) | Rigidbody, BoxCollider, ArcadeVehicleController, AiRivalDriver | Autonomous rival vehicles (Elena Rossi, Marcus Vance, Sofia Lind, Kenji Sato, Viktor Novak) following camber-aware racing lines with look-ahead braking and overtaking. |
| CanonicalTrackSpline | SplineContainer (Unity Splines), SplineTrackSampler, RoadRibbonMeshBuilder, GuardrailColliderBuilder | Single-source 3D spline centerline generating the crowned PBR asphalt mesh, red/white apex curbs, continuous sliding barrier colliders, AI waypoints, and minimap path. |
| CheckpointsRoot -> SectorGate_0..N | BoxCollider (isTrigger = true), CheckpointGateTrigger, MeshRenderer | Perpendicular gantry arches along the spline enforcing sequential checkpoint validation (anti-shortcut lock) and recording live sector/lap split deltas. |
| TerrainAndSceneryRoot | Terrain, TerrainCollider, GpuInstancedPropSpawner, WindZone | Spline-carved heightfield terrain (zero road Z-fighting) populated with GPU-instanced trees, buildings, streetlights, windmills, and distance-culled spatial chunks. |
| RaceCameraRig & PostFXVolume | Camera, CinemachineCamera, ChaseCameraRig, Volume (URP Global) | Spring-damped chase/hood/look-back camera with speed-coupled FOV (60°–74°), impact shake, and single-pass URP SMAA, Selective Bloom, Vignette, and ACES Filmic tonemapping. |
| RaceHUDCanvas | Canvas, CanvasScaler, GraphicRaycaster, HudTelemetryUI, MinimapRendererUI, PauseMenuUI, RaceResultsUI | Responsive 16:9 uGUI + TextMeshPro overlay rendering the radial RPM tachometer, 6 shift LEDs, rank badge, lap timer, nitro bar, spline minimap, pause menu, and results table. |


### 7.3 Planned C# Scripts and the Prototype Modules They Port

| C# Script Name | Project Folder | Host GameObject | Core Logic & Runtime Responsibilities | Ported From (Three.js prototype) |
| --- | --- | --- | --- | --- |
| GameStateManager.cs | Scripts/Core/ | GameBootstrap | Finite state machine orchestrating transitions between Showroom menus, active racing, pause suspension, and post-race classification. | `src/core/GameStateMachine.js` |
| SaveDataManager.cs | Scripts/Core/ | GameBootstrap | Keeps track unlocks, best times, medals, Cup Points (CP) and Driver Rank for the current session, and saves only audio/display/control settings (PlayerPrefs). | `src/core/SaveSystem.js` |
| SplineTrackSampler.cs | Scripts/Track/ | CanonicalTrackSpline | Samples uniform arc-length frames (position, tangent, normal, banking, curvature, width) from Unity's SplineContainer; projects world positions for progress & bounds. | `src/track/TrackSampler.js` |
| RoadRibbonMeshBuilder.cs | Scripts/Track/ | CanonicalTrackSpline | Procedurally extrudes crowned PBR asphalt, shoulder skirts, lane markings, FIA curbs, and Armco guardrails from shared spline samples. | `src/track/TrackMeshBuilder.js` |
| ArcadeVehicleController.cs | Scripts/Vehicle/ | CarPhysicsRoot | FixedUpdate (60 Hz) arcade vehicle physics: speed-sensitive steering, lateral tire grip vs. handbrake drift slip, 2-tier drift boost, nitro pool, slipstream, and tangent barrier slide. | `src/vehicle/ArcadeVehicleController.js` |
| SixSpeedGearbox.cs | Scripts/Vehicle/ | CarPhysicsRoot | Simulates 6 forward ratios + Reverse, normalized engine RPM (1,150–8,000 RPM), automatic upshift/downshift hysteresis, and launch sweet-spot detection. | `src/vehicle/Gearbox.js` |
| WheelRigController.cs | Scripts/Vehicle/ | CarVisualRoot | Rotates all 4 wheel pivots proportionally to forward speed and yaws front wheel pivots according to steering angle without distorting brake calipers. | `src/vehicle/WheelRig.js` |
| AiRivalDriver.cs | Scripts/AI/ | AIRivalPrefab (×5) | Scans upcoming spline curvature (15–35 m look-ahead) for corner braking, maintains preferred lateral racing offsets, drafts/overtakes slower cars, and auto-recovers if stalled. | `src/race/AiRivalController.js` |
| CarCollisionResolver.cs | Scripts/Physics/ | RaceDirector | Resolves mass-weighted (890–2,120 kg) car-to-car oriented bounding-box / Rigidbody contacts with spark VFX, audio thuds, and clean-overtake tracking. | `src/physics/CollisionSystem.js` |
| RaceSessionController.cs | Scripts/Race/ | RaceDirector | Manages 2×3 staggered grid placement, 3-2-1-GO gantry countdown, sequential sector/lap counting, live 1st–6th sorting, near-miss bonuses, and FIA Cup scoring. | `src/race/RaceSessionController.js` |
| ChaseCameraRig.cs | Scripts/Camera/ | RaceCameraRig | Controls spring-damped Chase Near, Chase Far, Hood, Rear-Look, and Showroom Orbit camera modes with dynamic speed/nitro FOV expansion. | `src/vehicle/ChaseCameraController.js` |
| VfxPoolManager.cs | Scripts/VFX/ | RaceDirector | Pre-allocates reusable object pools for tire smoke, asphalt skid marks, nitro exhaust plumes, barrier sparks, and podium confetti (zero GC spikes). | `src/vfx/VfxManager.js` |
| AudioEngineController.cs | Scripts/Audio/ | AudioDirector | Routes RPM-crossfaded engine loops, drift tire scrub, nitro burst, Doppler pass whooshes, UI clicks, and music stems through Master/SFX/Music AudioMixer groups. | `src/audio/AudioEngine.js` |
| HudTelemetryUI.cs & MenuControllerUI.cs | Scripts/UI/ | RaceHUDCanvas / MenuUICanvas | Updates radial tachometer needle, shift LEDs, split delta pills, directional minimap, Garage stat bars, Track Select sparklines, Pause modal, and Results table. | `src/ui/HudController.js, src/ui/MenuController.js` |
| VehicleSpecSO.cs & TrackDefinitionSO.cs | Scripts/Data/ | ScriptableObject Assets | Inspector-editable data containers defining all 8 vehicle physics profiles, 12 clearcoat swatches, 5 AI personalities, and 3 track configurations. | `src/vehicle/CarCatalog.js, src/track/TrackDefinitions.js` |

---

## 8. Assets and References

### 8.1 Game Resources & Open-License Sources

| Resource Category | Included Game Assets | Creator / Source Repository | License |
| --- | --- | --- | --- |
| 3D Playable Vehicles (8 GLB Models) | Apex V12 (Ignition Labs), Veloce Strada (PuKkBuMXDD), Spectre Vanta (David Sirera), Kuro RX & Nomad SUV (IvOfficial), Titan V8 (Grzybek), Atlas 4x4 (Muhammad Reyhan), Dune Raid (Nick Slough) | Poly Pizza (https://poly.pizza) | CC-BY 3.0 (Attributed in Credits & ASSET_CREDITS.md) |
| 3D Modular Town, Crops, Ships & Nature | Modular Coastal Buildings, Cottages, Windmills, Gazebos, Market Stalls, Double-Arm Streetlights, Oaks, Pines, Willows, Wheat, Cacti, Sailboats & Tall Ship | Quaternius (https://quaternius.com) | CC0 1.0 Public Domain |
| 3D Racing Props, Landmarks & Parked Cars | Paddock Tents, Civic Hall, Lighthouse Tower, Animated Ferris Wheel, Plaza Fountain, Farm Tractors, Track Flags, Sky Clouds & Parked Town Cars | Kenney (https://kenney.nl) & Poimandres Market | CC0 1.0 Public Domain |
| HDRI Skies & Studio Environment Lighting | studio_small_09 (1K Showroom), kloofendal_48d_partly_cloudy (Greenvale), rustig_koppie (Harbor Town), kloppenheim_06 (Redrock Golden Hour) | Poly Haven (https://polyhaven.com) | CC0 1.0 Public Domain |
| PBR Surface Textures & Water Normals | Asphalt Track, Grass004, Sandstone Cracks, Rock Face, Concrete Pavement, Brick Cobblestone (1K Diff/Nor/Rough) + Water Normals | Poly Haven, ambientCG (https://ambientcg.com) & Three.js | CC0 1.0 Public Domain / MIT |
| Audio Samples & VFX Sprites | RPM Engine Loops, Drift Skid, Collision Impact, Gear Shift, Curb Rumble, Checkpoint/Nitro SFX, UI Clicks, Smoke & Contact Shadow Sprites | Kenney Starter Kits (Racing, City Builder, 3D Platformer) | CC0 1.0 Public Domain |
| Typography & Core Runtime Packages | Russo One & Barlow Condensed Fonts; Three.js (^0.170), postprocessing & Vite (^6.0) for the prototype; Unity 6 URP / Splines / Cinemachine / Input System planned for the port | Google Fonts, Unity Technologies, mrdoob & pmndrs | SIL OFL 1.1 / Unity Companion / MIT / Zlib |


### 8.2 Academic & Technical References

- **STI College (`IT2012`).** *Game Development Handouts 01–06: Platforms and Player Modes; Goals and Genres; Player Elements; Story and Character Development; Gameplay; Levels.*
- **Unity Technologies (2026).** *Unity 6 User Manual: Universal Render Pipeline (URP), Rigidbody Physics, Unity Splines (`com.unity.splines`), Cinemachine 3, and AudioMixer Documentation.* https://docs.unity3d.com/
- **Three.js & Poimandres Contributors (2026).** *Three.js WebGL Engine & Postprocessing Documentation (Interactive Demo Stack).* https://threejs.org/docs/
- **Poly Haven, ambientCG, Kenney & Quaternius (2026).** *CC0 3D Models, PBR Surface Textures & HDRI Skies.* https://polyhaven.com/ · https://kenney.nl/ · https://quaternius.com/
- **Poly Pizza Contributors (2026).** *CC-BY 3.0 Stylized Vehicles (Ignition Labs, IvOfficial, Grzybek, PuKkBuMXDD, David Sirera, Muhammad Reyhan, Nick Slough).* https://poly.pizza/

---

## 9. Testing and Revisions

### 9.1 Expected Behavior & Verification Matrix (`TEST-PC-01`)

| System Under Test | Expected Behavior & Target Threshold | Observed Verification Result |
| --- | --- | --- |
| 60 Hz Vehicle Physics & 6-Speed Gearbox | All 8 vehicles accelerate smoothly to class top speeds (203–288 km/h with Nitro), shift cleanly across 6 gears + Reverse, and maintain stable high-speed steering. | PASS — Verified across all 8 cars; zero physics NaN or tab-switch delta-time teleport jumps (dt clamped <= 0.05 s). |
| Forgiving Barrier Slide & Safe Reset (R) | Scraping an Armco guardrail or town curb retains >= 72% forward tangent momentum and nudges the nose inward without snagging or dead-stopping. | PASS — Lateral offset clamped cleanly to road corridor; pressing [R] realigns car to spline tangent at zero slip. |
| Sequential Checkpoints, Laps & Anti-Shortcut | Checkpoints trigger strictly in sequential order (0..N-1); lap counter and finish banner only validate when all intermediate sectors are cleared. | PASS — Verified via 38/38 automated Vitest tests (including track-unlock progression) and live gameplay runs. |
| 6-Car AI Grid Pace & Difficulty Balance | 5 AI rivals complete multi-lap and point-to-point tracks cleanly without stalling, scaling fairly across Rookie (0.85x), Pro (0.925x), and Ace (0.975x). | PASS — Full 6-car races verified on all 3 tracks (e.g., Greenvale Pro win 97.50 s vs AI 100.4 s; Harbor Town Ace 40.75 s vs AI 41.1 s). |
| Real-Time Frame Rate & Draw-Call Budget | Maintain >= 55 FPS standard (>= 30 FPS low-end floor) and < 300 draw calls at both 1366×768 and 1920×1080 with SMAA + Bloom active. | PASS — Measured 60–100 FPS (10.0–17.6 ms avg) on TEST-PC-01 (Ryzen 5 5600X / RX 6600): Showroom 52–61 draws, Greenvale 212, Harbor Town 144–279, Redrock 100–210. |


### 9.2 Issues Encountered, Revisions & Planned Improvements

| Issue / Bottleneck Encountered | Root Cause Observed During Testing | Revision / Engineering Improvement Applied |
| --- | --- | --- |
| Road-Terrain Z-Fighting & Prop Base Clipping | Terrain heightfields occasionally poked through banked road edges, and imported CC0 tree models included flat rectangular base slabs floating on hillsides. | Implemented spline-carved terrain heightfield depression with smooth shoulder blending (+0.032 m asphalt crown & tucked curb skirts) and automatically stripped base-slab submeshes on import. |
| Harbor Town Overlook Draw-Call Spike (406 Calls) | Dense coastal town buildings, streetlights, and harbor vessels pushed draw calls to 406 on the ridge overlook, exceeding the 300 hard cap. | Consolidated multi-material vehicle/wheel meshes via vertex colors (reducing car rigs from 18–30 to 10–18 meshes) and added hemisphere + distance-LOD spatial chunk culling, cutting Harbor Town draw calls to 269 (< 300 cap) at 60–90 FPS. |
| Imported 3D Car Scale, Pivot & Forward-Axis Mismatches | External Poly Pizza GLB vehicles arrived with inconsistent authoring scales (0.0094x to 2.28x), unsmoothed facet normals, and rotated forward axes (+Z or +X instead of -Z). | Created the CarPhysicsRoot -> CarVisualRoot wrapper contract: normalized exact metric bounds (~4.5 m length, minY = 0.00 m), applied per-asset yawCorrectionRad inside CarVisualRoot, computed crease-smoothed normals, and rigged 4 independent wheel pivots. |
| Harsh Wall Collisions & Early AI Corner Overshoots | Initial rigid boundary stops frustrated players on narrow 90° Harbor Town turns, while fast AI cars occasionally braked too late entering Redrock's Sunset Hairpin. | Replaced hard stops with angle-proportional tangent velocity projection + spark feedback, and upgraded AI look-ahead curvature scanning (15–35 m) with controlled hairpin handbrake rotation and 2.5 s stuck auto-recovery. |
| Locked Content Friction & Start Button Hitbox Jitter | Playtesters wanted immediate access to all vehicles/tracks during demos, and hover animations on the Start Race button shifted its clickable hit-area. | First unlocked everything from boot and stabilized the button hitboxes. Later restored ordered track unlocks (a top-3 finish opens the next track, all three open the Kestrel Cup) to keep level availability and progression, and added a session-only **Unlock All Events** setting for quick demos. All 8 cars stay available. |
| Originality of Name and Branding | The working title "HORIZON", with "Festival", "Festival Points" and "Horizon Cup", closely echoed an existing racing franchise, and some car and paint names referenced real models. | Renamed the game to **Kestrel Run** (Kestrel Cup, Cup Points), renamed the cars "Veloce F40" and "Spectre GT-R" to Veloce Strada and Spectre Vanta, and renamed paints that echoed real brands. |
| Cluttered HUD and Results Screen | Up to five text messages could stack in the center of the race HUD, and the results screen listed up to ten separate point lines. | The HUD now shows one center message at a time (lap/sector toast, then action callout, then coaching hint, then corner cue), and results group points into race finish, driving bonuses and records/medals/cup. |


**Planned Future Improvements:** Native gamepad rumble & analog trigger curves via Unity Input System, ghost-car lap replay telemetry, dynamic dusk/wet-weather transitions, and local 2-player split-screen racing.
