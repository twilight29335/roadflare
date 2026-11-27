# Kestrel Run — Game Development Document

**Course:** IT2012 Game Development, finals project paper
**Status:** draft, November 2026. Fill in the `[DRAFT]` fields before submitting.

---

## 1. Game Information

| | |
| --- | --- |
| Game title | Kestrel Run |
| Genre | Action: 3D arcade racing |
| Platform | PC web browser (tested at 1366×768 and 1920×1080) |
| Engine | Playable prototype built in Three.js (JavaScript, WebGL). The final version is planned as a Unity 6 port (Section 7). |
| Player mode and pacing | Single-player against 5 computer-controlled rivals, real time |
| Target audience | Ages 13+, casual to mid-level players |
| Developers / group members | [DRAFT — names] |
| Section and term | [DRAFT — section and term] |
| Instructor | [DRAFT — instructor] |
| Version | Draft 1.0, November 2026 |

---

## 2. Game Overview

### 2.1 Premise and story

Kestrel Run follows one season of the Kestrel County racing series. The player is a newcomer racing five regulars on three tracks: farmland, a harbor town and a desert canyon. There are no cutscenes. The tracks act as a three-act structure:

- **Act 1, Greenvale Circuit:** a wide countryside track for learning the car.
- **Act 2, Harbor Town Sprint:** a run downhill into narrow town streets, where mistakes cost more.
- **Act 3, Redrock Canyon GP:** the fastest and hardest track, and the last round of the Kestrel Cup.

The five rivals are the antagonists. Each drives a different car and has a driving style:

| Rival | Car | Style |
| --- | --- | --- |
| Elena Rossi | Veloce Strada | Takes tight inside lines |
| Marcus Vance | Spectre Vanta | Drafts behind cars and attacks |
| Sofia Lind | Apex V12 | Consistent and clean |
| Kenji Sato | Kuro RX | Strongest in town corners |
| Viktor Novak | Titan V8 | Defends the inside line |

### 2.2 Objectives

- Finish each race as high as possible. Cars must pass every checkpoint in order.
- Finish in the top 3 to unlock the next track. A new session starts with only Greenvale open.
- Once all three tracks are open, win the Kestrel Cup: three races in a row, scored 25-18-15-12-10-8.
- Optional: beat each track's gold, silver and bronze target times, and raise your driver rank with Cup Points (CP).

### 2.3 Win and lose conditions

| Result | Condition | What happens |
| --- | --- | --- |
| Win | Finish 1st | Gold medal, most Cup Points, next track unlocked |
| Podium | Finish 2nd or 3rd | Silver or bronze medal, next track unlocked |
| Loss | Finish 4th to 6th | No unlock. "Race Again" restarts instantly. |
| Abandoned | Quit or restart from the pause menu | The run is not counted |

A medal can also be earned by beating the track's target time, even without finishing on the podium. Driving the wrong way for more than a second shows a warning and suggests pressing `R`.

---

## 3. Gameplay Mechanics

### 3.1 Driving and resources

- **Steering** gets less sensitive as speed rises (about 30° of wheel angle when slow, about 11° at top speed), so the car is easy to turn in town and stable on straights.
- **Gears** shift automatically through six gears. Holding the revs in the green zone during the countdown gives a launch boost.
- **Drifting:** holding the handbrake through a corner makes the rear slide. Holding it long enough charges a boost (two levels) that fires when you let go.
- **Nitro** is a limited resource (0–100%). It drains while used and refills slowly on its own, faster while drifting or following close behind a rival, and in small bonuses for clean overtakes and close passes.
- **Walls** slide the car along instead of stopping it dead, so one mistake does not ruin a race.

### 3.2 Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake, then reverse when stopped |
| `A` `D` / `←` `→` | Steer |
| `Space` | Handbrake / drift (revs the engine in the garage) |
| `Shift` | Nitro |
| `C` | Change camera (near, far, hood) |
| `B` or `Q` | Look back |
| `R` | Put the car back on the track |
| `Esc` or `P` | Pause, or go back in menus |
| `M` | Mute |

Keys can be changed in Settings. Gamepads and touch screens also work.

### 3.3 Cars

All eight cars are available from the start. Top speeds are without nitro / with nitro.

| Car | Class | Power / weight | Top speed (km/h) | Character |
| --- | --- | --- | --- | --- |
| Apex V12 | Supercar | 770 hp / 1,420 kg | 247 / 290 | Balanced, fast on straights |
| Veloce Strada | Classic super | 685 hp / 1,190 kg | 236 / 279 | Light, best grip in corners |
| Spectre Vanta | AWD hyper | 820 hp / 1,540 kg | 242 / 284 | Strongest acceleration |
| Kuro RX | Street tuner | 540 hp / 1,240 kg | 216 / 263 | Drifts easily, refills nitro fast |
| Titan V8 | Muscle | 715 hp / 1,760 kg | 225 / 266 | Heavy, hard to push around |
| Atlas 4x4 | Pickup | 560 hp / 2,120 kg | 211 / 256 | Heaviest car, good off the road |
| Nomad V8 SUV | Sport SUV | 635 hp / 2,040 kg | 214 / 259 | Stable, good off the road |
| Dune Raid | Buggy | 490 hp / 890 kg | 207 / 252 | Lightest car, very quick steering |

### 3.4 Challenges and balance

- **Track variety:** fast countryside bends, a steep downhill into 90° town corners, and canyon hairpins at the end of a 500 m straight.
- **Traffic:** six cars share the road. Collisions depend on weight, so heavy cars push light ones aside.
- **Difficulty:** Rookie, Pro and Ace change how fast and how aggressive the rivals are. Rivals also speed up slightly when far behind and ease off when far ahead, which keeps races close.
- **Recovering from mistakes:** wall sliding, the `R` reset and slowly refilling nitro.

---

## 4. Game Flow

![Kestrel Run game flow](paper_assets/fig_01_game_flow.png)

*Figure 1. Screens and how the player moves between them.*

1. **Loading:** the game loads models, textures, skies and sounds, plus any saved settings. Race progress is not saved, so each launch starts fresh with only Greenvale open.
2. **Main menu:** shows the player's car on a turntable, their driver rank and Cup Points, and buttons for Quick Race, Events, Garage, How to Play, Settings and Credits.
3. **Garage:** choose a car and paint and compare car stats.
4. **Event select:** choose a track, difficulty and mode (single race, Time Attack, or the Kestrel Cup once all tracks are open). Locked tracks say what is needed to open them. **Settings → Unlock All Events** opens everything for a quick demo.
5. **Race:** countdown, then racing. Pause at any time.
6. **Results:** finishing order, medal, Cup Points, any new unlock, and buttons for Race Again, Next Event, Events or Main Menu.

---

## 5. Level Design

All three tracks are built from one 3D curve each. The road, curbs, barriers, terrain, checkpoints, AI driving lines and minimap all come from that curve, so they always line up.

| Track | Setting | Format | Height change | Medal times (gold / silver / bronze) | When it opens |
| --- | --- | --- | --- | --- | --- |
| Greenvale Circuit | Countryside | 3 laps, about 1.9 km per lap | 26 m | 1:48 / 1:58 / 2:12 | From the start |
| Harbor Town Sprint | Hills to harbor town | Point to point, about 2.5 km | 25 m downhill | 46.5 s / 52 s / 60 s | Top 3 at Greenvale |
| Redrock Canyon GP | Desert canyon at sunset | 2 laps, about 2.1 km per lap | 25 m | 1:22 / 1:30 / 1:40 | Top 3 at Harbor Town |

- **Greenvale Circuit** teaches the basics: wide road, gentle crests, one S-bend in a dip and one uphill hairpin.
- **Harbor Town Sprint** starts fast on a hilltop, then narrows to 12.8 m wide with right-angle street corners, and ends with a straight along the harbor where nitro decides the finish.
- **Redrock Canyon GP** opens with a 500 m straight into a hard hairpin that rewards drifting, then climbs through rock arches and S-bends.

**Time:** each track has a fixed time of day (midday, afternoon, sunset), and races use a real-time clock.
**Space:** a third-person chase camera, with near, far and hood views and a look-back button.

---

## 6. Storyboard

### Panel 1 — Main menu

![Panel 1 — Main menu](paper_assets/panel_01_main_menu.png)

- **Shows:** the menu on the left and the player's car on a turntable on the right.
- **Player actions:** drag to rotate the view, press `Space` to rev the engine, choose a menu button.
- **Animation and sound:** the turntable rotates; menu music plays.
- **Transition:** a menu button opens Garage, Events or Settings.

### Panel 2 — Garage

![Panel 2 — Garage](paper_assets/panel_02_garage_customize.png)

- **Shows:** the eight cars, the selected car's stats, and the paint colors.
- **Player actions:** pick a car and paint, compare stat bars, try the camera angles.
- **Animation and sound:** the car changes on the turntable and the stat bars animate.
- **Transition:** "Continue to Events" keeps the choice for this session and opens Event Select.

### Panel 3 — Event select

![Panel 3 — Event select](paper_assets/panel_03_event_track_select.png)

- **Shows:** three track cards with map outlines and height profiles. In a new session, Harbor Town and Redrock show a lock with the top-3 finish needed to open them, and the Cup button is locked.
- **Player actions:** pick an open track and a difficulty, then start a race, Time Attack or the Cup.
- **Transition:** starting loads the track and the six-car grid.

### Panel 4 — Starting grid

![Panel 4 — Starting grid](paper_assets/panel_04_countdown_grid.png)

- **Shows:** the player in 4th on the grid behind the start gantry, with five start lights.
- **Player actions:** hold the revs in the green zone for a launch boost.
- **Animation and sound:** the lights come on one by one with beeps, then go green.
- **Transition:** on "GO" all six cars are released.

### Panel 5 — Greenvale Circuit

![Panel 5 — Greenvale Circuit](paper_assets/panel_05_greenvale_racing.png)

- **Shows:** the full race HUD: position and lap times (top left), standings (top right), minimap (bottom left), speed, gear and nitro (bottom right). Here the player has taken the lead.
- **Player actions:** steer through the countryside bends and use the curbs and slipstream to build nitro.
- **Transition:** each sector gate shows a split time; after 3 laps the results appear.

### Panel 6 — Harbor Town Sprint

![Panel 6 — Harbor Town Sprint](paper_assets/panel_06_harbor_town_nitro.png)

- **Shows:** the harbor promenade with town buildings on one side and the sea on the other, with nitro active.
- **Player actions:** use nitro on the straight after the town corners.
- **Animation and sound:** exhaust flames, a wider camera view at high speed, boats in the harbor.
- **Transition:** crossing the finish in the town plaza ends the race.

### Panel 7 — Redrock Canyon GP

![Panel 7 — Redrock Canyon GP](paper_assets/panel_07_redrock_canyon_drift.png)

- **Shows:** a drift through a canyon corner, with the drift-boost meter charging at the bottom.
- **Player actions:** hold the handbrake while steering, then release for the boost.
- **Animation and sound:** tire smoke and skid marks; a sound when each boost level is reached.
- **Transition:** after 2 laps the results appear.

### Panel 8 — Results

![Panel 8 — Results](paper_assets/panel_08_results_standings.png)

- **Shows:** a real Harbor Town win on Rookie: 39.71 s, gold medal, Cup Points in three lines, and the banner "New event unlocked: Redrock Canyon GP".
- **Player actions:** check the finishing order and times, then choose Race Again, Next Event, Events or Main Menu.
- **Transition:** "Next Event" loads the next unlocked track, or the next Cup round.

---

## 7. Planned Unity Implementation

**Status: planned, not built yet.** The playable game today is the Three.js prototype. This section is the plan for porting it to Unity 6 (URP) for the final submission, using Unity Splines, Cinemachine, the Input System, and uGUI with TextMeshPro. The rules, tuning values and track data from the prototype carry over unchanged.

![Planned Unity architecture](paper_assets/fig_02_unity_architecture.png)

*Figure 2. Planned Unity scenes and components. Green labels name the prototype file each part comes from.*

### 7.1 Scenes

| Scene | Purpose |
| --- | --- |
| 0 — Bootstrap | Managers that live for the whole session: game state, session progress and saved settings, audio, scene loading |
| 1 — Showroom menu | Turntable, menu camera, and the menu, garage, event select, settings and credits screens |
| 2 — Greenvale Circuit | Race scene: track, terrain, scenery, checkpoints, six-car grid, HUD |
| 3 — Harbor Town Sprint | Race scene, as above |
| 4 — Redrock Canyon GP | Race scene, as above |

### 7.2 Scripts and where they come from

| Planned C# script | Job | Ported from (prototype) |
| --- | --- | --- |
| GameStateManager | Switches between menus, racing, pause and results | `src/core/GameStateMachine.js` |
| SaveDataManager | Session progress (unlocks, medals, CP, rank) and saved settings | `src/core/SaveSystem.js` |
| SplineTrackSampler | Samples the track curve for position, direction, banking and width | `src/track/TrackSampler.js` |
| RoadMeshBuilder | Builds road, curbs and barriers from the curve | `src/track/TrackMeshBuilder.js` |
| ArcadeVehicleController | Steering, grip, drifting, nitro, wall sliding | `src/vehicle/ArcadeVehicleController.js` |
| Gearbox | Six gears, RPM, launch zone | `src/vehicle/Gearbox.js` |
| WheelRig | Spins and steers the wheels | `src/vehicle/WheelRig.js` |
| AiRivalDriver | Rival driving: braking for corners, lanes, drafting, recovery | `src/race/AiRivalController.js` |
| CarCollisionResolver | Weight-based car-to-car contact | `src/physics/CollisionSystem.js` |
| RaceSessionController | Grid, countdown, checkpoints, laps, standings, Cup points | `src/race/RaceSessionController.js` |
| ChaseCameraRig | Chase, hood and look-back cameras | `src/vehicle/ChaseCameraController.js` |
| VfxPool | Smoke, skid marks, sparks, confetti | `src/vfx/VfxManager.js` |
| AudioEngine | Engine sound, effects and music | `src/audio/AudioEngine.js` |
| HudUI, MenuUI | Race HUD and all menu screens | `src/ui/HudController.js`, `src/ui/MenuController.js` |
| VehicleSpec, TrackDefinition (ScriptableObjects) | Car stats and track data | `src/vehicle/CarCatalog.js`, `src/track/TrackDefinitions.js` |

---

## 8. Assets and References

### 8.1 Assets

Every asset is free and openly licensed. Full details, including source links, are in `ASSET_CREDITS.md` and on the in-game Credits screen.

| Assets | Creator / source | License |
| --- | --- | --- |
| The 8 playable cars: "CAR Model" (Ignition Labs), "Ferrari F40" (PuKkBuMXDD), "Nissan GTR" (David Sirera), "Mazda RX-7" and "Range Rover" (IvOfficial), "2015 Dodge Challenger" (Grzybek), "Mitsubishi L200" (Muhammad Reyhan), "Buggy" (Nick Slough) | Poly Pizza | CC-BY 3.0 |
| Town buildings, farm buildings, windmills, trees, crops, ships, street lights | Quaternius | CC0 |
| Parked cars, Ferris wheel, fountain, flags, clouds, props, sound effects | Kenney, Poimandres Market | CC0 |
| Skies (HDRIs) and road/grass/rock/sand textures | Poly Haven, ambientCG | CC0 |
| Fonts (Russo One, Barlow Condensed) | Google Fonts | SIL OFL 1.1 |
| Three.js, postprocessing, Vite | Open source | MIT / Zlib |

The car models are fan-made models of real cars. The game uses its own car names, and the original model titles are credited as their CC-BY license requires.

### 8.2 References

- STI College, IT2012 Game Development Handouts 01–06: Platforms and Player Modes; Goals and Genres; Player Elements; Story and Character Development; Gameplay; Levels.
- Three.js documentation, https://threejs.org/docs/
- Unity 6 manual (URP, Splines, Cinemachine, Input System), https://docs.unity3d.com/
- Asset sources: https://poly.pizza/, https://quaternius.com/, https://kenney.nl/, https://polyhaven.com/, https://ambientcg.com/

---

## 9. Testing and Revisions

### 9.1 Test results

| What was tested | Expected | Result |
| --- | --- | --- |
| Driving and gears | All 8 cars reach their top speeds and shift cleanly | Pass |
| Walls and reset | Hitting a wall slides the car instead of stopping it; `R` puts it back on the track | Pass |
| Checkpoints and laps | Laps only count when every checkpoint is passed in order | Pass (automated tests and play) |
| Track unlocks | Top 3 opens the next track; 4th or Time Attack does not; all three open the Cup; a new launch starts locked | Pass (5 automated tests, plus a real race that showed the unlock banner) |
| AI rivals | Rivals finish every track on all difficulties without getting stuck | Pass |
| Automated test suite | All tests pass | 38 of 38 pass |
| Frame rate | At least 55 FPS at 1366×768 and 1920×1080 | Measured 60–100 FPS on the test PC (Ryzen 5 5600X, RX 6600) |

### 9.2 Problems and fixes

| Problem | Cause | Fix |
| --- | --- | --- |
| Road flickering into the ground | Terrain poked through the road edges | The terrain is lowered under the road, and the road edges are tucked in |
| Too many draw calls in Harbor Town (406) | Many separate meshes for buildings and car parts | Merged meshes and hid far-away scenery; now about 270 |
| Imported cars at wrong sizes and angles | Models came from different authors | Every car is scaled and turned to the same size and direction inside a wrapper object |
| Cars stopping dead on walls; AI braking too late | Hard collision stops; AI looked too little ahead | Walls now slide the car; AI looks 15–35 m ahead |
| Locked tracks frustrated demo players | Everything had to be earned each session | Tracks unlock in order (top 3), and an Unlock All Events setting skips this for demos |
| Name too close to an existing game | "HORIZON", "Festival" and "Horizon Cup" echoed an existing racing series; two car names used real model names | Renamed to Kestrel Run, Kestrel Cup and Cup Points; cars renamed to Veloce Strada and Spectre Vanta |
| Cluttered screen | Up to five messages at once during races; ten point lines on the results screen | One message at a time; points grouped into three lines |

### 9.3 Future improvements

Port to Unity, controller vibration, replay ghosts, changing weather, and two-player split screen.
