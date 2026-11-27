# HORIZON — Game Design Document (GDD)

**Document Version:** 1.0 (Phase 1 Course-Aligned Baseline)  
**Date:** `2026-11-22`  
**Course:** STI `IT2012 Game Development`  
**Working Title:** **HORIZON** *(Provisional internal codename; public release branding not cleared — see Section 8.3)*  
**Target Platform:** Computer / Online Web Browser (`Chrome Stable` at `1366×768` and `1920×1080`)  
**Tech Stack:** Three.js + Vanilla JavaScript (ES Modules) + HTML5/CSS3 + Vite  
**Graphics Profile:** Single Unified Low-End-Compatible Daytime Visual Profile (`<=150` draw calls target / `200` cap; `>=55 FPS` standard / `>=30 FPS` low-end baseline floor)  
**Submission Deadline Gate:** `CONFIRMED BY OWNER (2026-11-22)` — No fixed deadline / self-paced workflow  
**Engine & Platform Gate:** `OWNER-APPROVED WITH ACCEPTED RISK (2026-11-22)` — Three.js browser stack + playable build + source code + GDD

---

## Provenance & Academic Traceability Legend

Per `AGENT_RULES.md` §1 and `PROJECT_BRIEF.md` §1, every design decision in this Game Design Document carries an explicit provenance tag distinguishing confirmed lesson-handout concepts, the earlier 60-point concept activity, and owner-approved finals design choices:

- **`[CONFIRMED HANDOUT 01–06]`** — Terminology and game-design principles verified directly in `references/COURSE_NOTES_EXTRACTED.txt` (`[PDF PAGE 1]`–`[PDF PAGE 3]`).
- **`[EARLIER 60-PT CONCEPT ACTIVITY — 06 Task Performance 1 - ARG]`** — The 6-part, 60-point rubric (`6 × 10 pts`) verified on `[PDF PAGE 4]`. *Note: `[PDF PAGE 4]` explicitly states that this 60-point activity documents the pre-finals concept stage and that official Module 07 Finals grading details remain open. HORIZON preserves and satisfies all 6 items so the playable build is fully compliant if Module 07 evaluates against them.*
- **`[OWNER-APPROVED DESIGN / ACCEPTED RISK]`** — Technical, scope, and architectural specifications approved by the project owner for the playable finals implementation.

---

## 1. High-Concept Foundation & Course Terminology (Handouts 01–04)

### 1.1 Platform, Pacing, and Player Mode (`Handout 01, pp. 1-2`, `[PDF PAGE 1]`)

| Handout 01 Dimension | Course Concept (`[PDF PAGE 1]`) | HORIZON Design Specification | Provenance |
|---|---|---|---|
| **Platform** | Lists *arcade, console, computer, online, handheld, mobile, and tabletop*; notes that *"online play [is] a category that can overlap with computer or console"* and *"the choice of platform affects controls, hardware or device constraints, and how players connect."* | **Computer / Online (Desktop Web Browser):** Runs locally via Vite or from a static web bundle in Chrome Stable at `1366×768` and `1920×1080`. Controls are tailored to desktop keyboards, and rendering is engineered around hardware/device constraints via a **Single Unified Low-End-Compatible Graphics Profile** for integrated GPUs. | `[CONFIRMED HANDOUT 01]` + `[OWNER-APPROVED DESIGN]` |
| **Pacing** | Distinguishes *turn-based play*, *real-time play* (runs continuously), and *time-limited play* (puts a clock on a turn or on the session). | **Real-Time Continuous Play with Session Timer:** Vehicle physics, AI rivals, and camera motion update continuously in real time (`dt`-bounded update loop), while a live race stopwatch tracks session completion time from `GO!` to the finish gate. | `[CONFIRMED HANDOUT 01]` |
| **Player Mode** | Distinguishes *single-player, two-player, same-machine local multiplayer, LAN-based multiplayer, and online multiplayer*; explicitly notes: *"Two players may cooperate or compete. In single-player games, the game can control the other characters."* | **Competitive Single-Player with Game-Controlled Rivals:** One human player competes against **two game-controlled AI rival cars** on the same route. *(No human-to-human multiplayer is claimed or required in this baseline.)* | `[CONFIRMED HANDOUT 01]` + `[OWNER-APPROVED DESIGN]` |

### 1.2 Purpose, Genre, and Objective (`Handout 02, pp. 1-3`, `[PDF PAGE 1]`)

- **Purpose (`[CONFIRMED HANDOUT 02]`, `[PDF PAGE 1]`):**
  - *Course definition:* *"Purpose describes why the game exists"* (e.g., to *entertain*, encourage social play, teach, recruit or train, support health and fitness, raise awareness, enable creative expression, or market a product/service).
  - *HORIZON response:* **To entertain** players with an immediately accessible, high-speed daytime 3D arcade racing experience that delivers a strong sense of speed, forgiving corner recovery, and a scenic journey from open countryside into a lively small town.
- **Genre (`[CONFIRMED HANDOUT 02]`, `[PDF PAGE 1]`):**
  - *Course definition:* Handout 02 explicitly categorizes **racing** under **action** (*"action (platformer, shooter, racing, and fighting)"*) and also notes *vehicle simulations*. *"Genre sets expectations about the play experience through its subject, setting, presentation, perspective, and strategies."*
  - *HORIZON response:* **Action — Arcade Racing** (with lightweight arcade vehicle simulation).
    - *Subject & Setting:* Fictional high-performance sports cars racing in bright daylight across a connected rural-to-town highway network.
    - *Presentation & Perspective:* Stylized, vibrant 3D WebGL graphics viewed from a **dynamic third-person chase camera** behind the player vehicle.
    - *Strategies:* Balancing top speed with corner entry braking, using handbrake slip to rotate through tighter town turns, choosing clean overtaking lanes around AI rivals, and deploying limited nitro boost on straights and corner exits.
- **Objective (`[CONFIRMED HANDOUT 02]`, `[PDF PAGE 1]`):**
  - *Course definition:* *"The objective is what a player tries to achieve inside the game."*
  - *HORIZON response:* Launch from the starting grid, drive along the designated point-to-point route from the **Countryside** into the **Small Town**, pass through every ordered checkpoint arch in sequence without skipping gates, and cross the Town Square finish banner in **`1st` place** ahead of both AI rivals.

### 1.3 Player Elements: Motivation & Target Audience (`Handout 03, pp. 1-2`, `[PDF PAGE 2]`)

- **Player Motivation (`[CONFIRMED HANDOUT 03]`, `[PDF PAGE 2]`):**
  - Handout 03 identifies *social interaction, physical seclusion, competition, knowledge, mastery, escapism, and the risk of compulsive play*.
  - HORIZON targets three primary motivations:
    1. **Competition:** Racing wheel-to-wheel against two autonomous AI rivals for `1st` place.
    2. **Mastery:** Learning optimal braking points, apex lines, drift angles, and nitro timing to shave seconds off stage times and beat the `Challenger` AI preset.
    3. **Escapism:** Enjoying a bright, scenic daytime drive from open rolling green hills into a colorful small town from the comfort of a personal computer, with short `45–75 second` race sessions that avoid compulsive grind.
- **Target Audience (`[CONFIRMED HANDOUT 03]`, `[PDF PAGE 2]`):**
  - *Geographics:* English-language interface suitable for local (Philippines / STI academic cohort) and international desktop web players.
  - *Demographics:* College students, instructors, and casual-to-midcore PC players (ages `13+`) using standard laptops or desktop computers—including budget/integrated-GPU laptops (`1366×768` and `1920×1080`).
  - *Psychographics:* Players who enjoy immediate arcade action, visual clarity, and fair challenge without punishing simulation complexity or heavy hardware downloads.

### 1.4 Story and Character Development (`Handout 04, pp. 1-3`, `[PDF PAGE 2]`, `[PDF PAGE 4]`)

- **Conditional Role of Story (`[CONFIRMED HANDOUT 04]`, `[PDF PAGE 2]`, `[PDF PAGE 4]`):**
  - Handout 04 explicitly establishes that narrative depth depends on genre: *"Puzzle games can work with minimal story, while many role-playing games rely on it"* (`[PDF PAGE 2]`), and *"Handout 04 supports the story and characters when the concept uses them"* (`[PDF PAGE 4]`).
  - In accordance with `AGENT_RULES.md` §3.6, HORIZON does **not** include cutscenes, dialogue trees, or an elaborate multi-act plot.
- **Concise Premise, Setting, and Three-Act Race Flow (`[CONFIRMED HANDOUT 04]` + `[OWNER-APPROVED DESIGN]`):**
  - *Premise (High Concept):* During the daytime **Horizon Road Sprint**, three drivers face off on a closed countryside-to-town highway course to claim the Stage Trophy at Town Square Plaza.
  - *Setting:* A sunlit regional road network connecting open rural farmland and wooded hills (**Countryside District**) to a paved civic center (**Small-Town District**).
  - *Implicit Three-Act Gameplay Arc within the Full Sprint:*
    - **Act I (Opening — Countryside Launch):** Wide, high-speed rural straights and sweeping curves introduce vehicle handling, nitro speed, and initial pack jockeying.
    - **Act II (Middle — Town Approach & Technical Streets):** The road narrows into curbed town streets with `90-degree` corners and S-bends, developing tension through tighter braking zones and close overtaking.
    - **Act III (Ending — Town Square Climax):** A final technical chicane opens into the landmark Town Square finish straight where final nitro deployment decides `1st` place.
- **Characters in Play (`[CONFIRMED HANDOUT 04]`, `[PDF PAGE 2]`):**
  - *Player Character / Avatar:* The player is represented in the game world by their stylized sports car (**Apex GT** procedural sports coupe, crimson/white livery).
  - *NPC Antagonists (Game-Controlled Rivals):* As defined in Handout 04 (*"An antagonist opposes the protagonist, sometimes by pursuing the same goal. ... an NPC is controlled by the game"*, `[PDF PAGE 2]`), **two game-controlled AI rival drivers** (**Rival 01 — Azure Pulse** and **Rival 02 — Solar Vanguard**) oppose the player by pursuing the exact same `1st`-place finish goal along distinct lateral racing lines.

---

## 2. The 6-Part, 60-Point Game Concept Checklist (`06 Task Performance 1 - ARG`, `[PDF PAGE 3]`–`[PDF PAGE 4]`)

> **Provenance Notice (`[EARLIER 60-PT CONCEPT ACTIVITY]`):** `[PDF PAGE 4]` documents that **`06 Task Performance 1 - ARG`** graded the game concept across six items worth **10 points each (`60 points total`)**, mapped to **Handout 05** (Items 1–5) and **Handout 06** (Item 6). The six subsections below directly address every criterion of that 60-point rubric and bind each to testable gameplay systems in HORIZON.

---

### 2.1 Item 1 (10 Points): Gameplay and the Choices the Player Makes
**Source:** `[PDF PAGE 4]` (Table 1, Item 1); `Handout 05, pp. 1-3` (`[PDF PAGE 3]`: *"Gameplay is the set of choices, challenges, and consequences a player experiences."*)

In HORIZON, gameplay revolves around continuous, high-speed spatial decision-making where every driver input produces an immediate physical and tactical consequence:

| Player Choice | Tactical Options Available | Consequence of Choice |
|---|---|---|
| **1. Racing Line Selection** | Hug the inside curb early vs. set up wide on the outside and cut across the apex (outside-inside-outside). | An apex line maintains higher corner exit speed; turning in too early forces wider exit drift toward the outer guardrail. |
| **2. Corner Entry Speed & Braking vs. Handbrake Drift** | Standard brake (`S` / `Down`) before turn-in for maximum grip vs. tap handbrake (`Space`) to initiate controlled rear-wheel slip and rotate the nose quickly through tight town bends. | Standard braking is safer and predictable on medium bends; handbrake slip rotates the car faster in `90°` town corners but bleeds slightly more forward speed if over-held. |
| **3. Nitro Boost Resource Management** | Spend nitro (`Shift`) early to pass an AI rival on a countryside straight vs. conserve nitro in the meter to accelerate rapidly out of slow small-town corners. | Deploying nitro increases engine acceleration and top speed with a dynamic camera FOV pull-back, but drains the finite nitro tank (`0–100%`). Entering a sharp bend while boosting increases braking distance. |
| **4. Overtaking Lane & Pack Positioning** | Pass an AI rival on the left or right lane offset, or draft behind until the road widens. | Clean lane selection avoids bumper contact and preserves momentum; forcing a narrow gap on a sharp bend risks scraping the curb boundary. |
| **5. Mistake Recovery (`R` Reset vs. Drive Out)** | Ride out a boundary slide along the guardrail/curb vs. press `R` for an immediate safe checkpoint/centerline reset if badly misaligned. | Boundary sliding preserves most forward momentum for minor wall scrapes; pressing `R` safely realigns the car to the track tangent at zero velocity cost of a brief stop. |

---

### 2.2 Item 2 (10 Points): Rules and Limits on Player Actions
**Source:** `[PDF PAGE 4]` (Table 1, Item 2); `Handout 05, pp. 1-3` (`[PDF PAGE 3]`: *"Rules define allowed actions."*)

HORIZON enforces explicit, deterministic rules derived from the single canonical road and route data (`ROAD_DATA_SPEC.md`):

1. **Pre-Race Countdown Lock (`3-2-1-GO!`):**
   - At race start, all vehicles (player and 2 AI rivals) are positioned on the starting grid behind the start line (`distanceMeters = 0`).
   - Vehicle movement is locked during the `3 — 2 — 1` countdown ticks and released simultaneously on `GO!`.
2. **Road Corridor Containment & Forgiving Boundary Limits:**
   - The drivable corridor is bounded at `±(widthMeters / 2 + boundaryOffsetMeters)` from the road spline centerline (`ROAD_DATA_SPEC.md` §4.3).
   - **Limit Rule:** Vehicles cannot leave the road corridor or drive across open terrain to bypass turns.
   - **Forgiving Arcade Slide Enforcement:** Contacting a left or right road boundary clamps the car's lateral position inside the corridor, projects its velocity vector onto the boundary tangent with light angle-proportional friction, and applies a gentle inward normal nudge. The car cannot leave the road, nor does it suffer a frustrating dead-stop.
3. **Sequential Ordered Checkpoints (`0 .. N-1`):**
   - Checkpoints are placed perpendicular to the route tangent at fixed arc-length distances (`checkpointDistancesMeters`).
   - Each racer tracks `nextRequiredCheckpointIndex`. A checkpoint triggers **only** when the racer's route projection crosses that gate's distance within the gate width **and** `checkpoint.orderIndex === nextRequiredCheckpointIndex`.
   - Skipping a checkpoint is impossible; out-of-order gates will not trigger.
4. **Anti-Shortcut Finish Validation:**
   - The final finish gate (`isFinish === true`) completes the race **only** when all preceding checkpoints (`0 .. N-1`) have been passed in exact sequential order (`ROAD_DATA_SPEC.md` §4.7).
5. **Wrong-Way Detection & Safe Reset Limit:**
   - If the dot product between the player car's forward vector and the local road tangent (`headingAlignment = dot(carForward, sample.tangent)`) drops below `-0.35` for more than `1.0 s`, a high-contrast **`WRONG WAY`** HUD warning appears.
   - Pressing `R` resets the car to the center of the last passed checkpoint (or current safe road sample), zeroes angular/lateral slip, and aligns heading with the forward road tangent.
6. **Nitro Energy Pool Limits:**
   - Nitro capacity is clamped to `[0, 100]`.
   - Holding `Shift` while accelerating (`speed > 5 m/s` and `nitro > 10%`) consumes nitro at a fixed rate (`~28% / second`) and boosts acceleration and top speed.
   - When not boosting, nitro regenerates passively (`~10% / second`) with bonus regeneration during clean high-speed driving or handbrake cornering.

---

### 2.3 Item 3 (10 Points): Victory and Loss Conditions
**Source:** `[PDF PAGE 4]` (Table 1, Item 3); `Handout 05, pp. 1-3` (`[PDF PAGE 3]`: *"Victory and loss conditions define how an attempt ends. A loss can follow from another competitor outperforming the player or from an explicit trigger such as running out of a vital resource."*)

HORIZON defines clear, unambiguous end-of-attempt outcomes directly modeled on Handout 05's competitive loss definition (*"another competitor outperforming the player"*):

| Outcome | Trigger Condition | Game & UI Response |
|---|---|---|
| **VICTORY (`1st Place — Stage Cleared`)** | The player passes all ordered checkpoints (`0 .. N-1`) in sequence and crosses the finish gate (`orderIndex === finalIndex`) with live rank **`1st / 3`** (ahead of both AI Rival 01 and AI Rival 02). | - Freeze race timer for the player and trigger finish banner + celebratory audio chime.<br>- Display **`VICTORY — 1ST PLACE`** on the Results Overlay with final time, average/top speed, and full 3-driver standings (`1st`, `2nd`, `3rd`).<br>- In Progressive Stage Mode (Phase 7), unlock the next linked stage (`Stage 1 → Stage 2 → Stage 3`). |
| **LOSS (`2nd or 3rd Place — Outperformed by Competitor`)** | The player passes all ordered checkpoints and crosses the finish gate, but one or both AI rivals crossed the finish gate first (player finishes **`2nd / 3`** or **`3rd / 3`**). | - Directly implements Handout 05's rule: *"A loss can follow from another competitor outperforming the player"* (`[PDF PAGE 3]`).<br>- Display **`DEFEAT — FINISHED 2ND / 3RD`** on the Results Overlay while still showing the player's complete elapsed race time, time gap behind the winning AI rival, full 3-car leaderboard, and an instant **`Retry Stage`** button. |
| **INCOMPLETE / FORFEIT (`Race Aborted`)** | The player pauses the race (`Esc` / `P`) and selects **`Restart Race`** or **`Return to Title`** before crossing the finish line. | - Current attempt ends without recording a stage victory; player is immediately reset to the starting grid or title screen. |

---

### 2.4 Item 4 (10 Points): Interactivity Modes
**Source:** `[PDF PAGE 4]` (Table 1, Item 4); `Handout 05, pp. 1-3` (`[PDF PAGE 3]`: *"Player-to-game covers interaction with the game itself. Player-to-player covers communication, cooperation, or competition. Player-to-developer covers feedback channels"*); `Handout 01, pp. 1-2` (`[PDF PAGE 1]`: *"In single-player games, the game can control the other characters."*)

1. **Primary Mode — `Player-to-Game` Real-Time Interaction (`[CONFIRMED HANDOUT 05]`, `[PDF PAGE 3]`):**
   - The player interacts continuously with the simulation through low-latency keyboard controls and receives multi-sensory visual, HUD, and Web Audio feedback:
     - **Throttle / Accelerate:** `W` or `Up Arrow` (pitch squat on `CarVisualRoot`, rising engine RPM pitch, speedometer climb).
     - **Brake / Reverse:** `S` or `Down Arrow` (forward nose dive on `CarVisualRoot`, bright red taillight emissive glow, speed reduction; transitions to reverse gear once stopped).
     - **Steer Left / Right:** `A / D` or `Left / Right Arrow` (speed-sensitive front wheel steering yaw up to `±28°` at low speed tapering at top speed, visual chassis roll into the turn, camera look-ahead offset).
     - **Handbrake / Drift Initiation:** `Space` (reduces rear lateral grip threshold to initiate controlled corner slip with tire-scrub audio cue).
     - **Nitro Boost:** `Left Shift` / `Right Shift` (rear exhaust speed flare, chase camera FOV expansion, nitrowhoosh audio, HUD nitro bar drain).
     - **Safe Track Reset:** `R` (repositions car cleanly to the road centerline aligned with forward tangent).
     - **Pause / Menu Toggle:** `Esc` or `P` (pauses simulation clock and opens Pause/Controls menu; menu focus blocks driving inputs).
2. **Competitive Structure — Single-Player vs. Game-Controlled AI Rivals (`[CONFIRMED HANDOUT 01 & 05]`, `[PDF PAGE 1]`, `[PDF PAGE 3]`):**
   - Per Handout 01 (`[PDF PAGE 1]`), HORIZON is a **single-player game in which the game controls the other characters** (two autonomous AI rival racers).
   - **Game Theory Alignment (`Handout 05`, `[PDF PAGE 3]`):**
     - *Zero-Sum Podium Outcome:* First place (`1st / 3`) is mutually exclusive—for the player to win `1st` place, both AI rivals must be beaten.
     - *Non-Zero-Sum Personal Mastery:* Across repeated runs, the player also improves their personal best elapsed time and stage mastery without an opponent penalty.
   - *Honesty Disclosure (`AGENT_RULES.md` §3, `PROJECT_BRIEF.md` §3):* HORIZON does not claim human-to-human (`Player-to-player`) network or split-screen multiplayer.

---

### 2.5 Item 5 (10 Points): Challenges the Player Faces & Balance
**Source:** `[PDF PAGE 4]` (Table 1, Item 5); `Handout 05, pp. 1-3` (`[PDF PAGE 3]`: *"Challenges can be explicit or emerge from play. Players may make decisions with complete or partial information, use knowledge gained inside or outside the game, navigate space, manage resources, or react quickly. Example goals include advancement, race, analysis, exploration, conflict, capture, chase, organization, escape, taboo, construction, solution, and outwitting an opponent. Balance. The handout calls for a gradual increase in difficulty, fairness, ways to recover from mistakes or avoid getting stuck, meaningful choices, and difficulty options or adjustment."*)

#### A. Explicit and Emergent Challenges (`Handout 05`, `[PDF PAGE 3]`)
1. **Race, Advancement & Chase Goals:** Overtaking two AI rivals from a staggered starting grid and defending `1st` place all the way to the finish banner.
2. **Navigating Space Across Contrasting Districts:**
   - *Countryside High-Speed Curves:* Long sightlines and sweeping bends challenge the player to carry maximum speed and commit to wide apex lines.
   - *Small-Town Technical Corners:* Curbed streets, tighter `90-degree` turns, and an S-bend chicane require timely braking, handbrake rotation, and precise throttle exit control.
3. **Managing Resources (Nitro Energy):** Balancing when to spend nitro for an overtake vs. saving boost for the final Town Square straight.
4. **Reacting Quickly & Partial Forward Information:** Reading upcoming curve warning chevrons, next-checkpoint HUD indicators, and AI rival lane movements at `100–180 km/h` scaled arcade speed.
5. **Outwitting an Opponent:** Anticipating when an AI rival will brake for a high-curvature town turn (`ROAD_DATA_SPEC.md` §4.5) and diving down the inside lane.

#### B. Game Balance Implementation (`Handout 05`, `[PDF PAGE 3]`)
| Handout 05 Balance Principle (`[PDF PAGE 3]`) | HORIZON Balance Implementation |
|---|---|
| **Gradual Increase in Difficulty** | The route begins on wide (`10.0 m`), gently curving **Countryside** roads (`curvature` low, generous gravel/grass shoulders) and progressively transitions into narrower (`9.0–10.0 m`), higher-curvature **Small-Town** streets with raised curbs and tighter corners. |
| **Fairness** | AI rivals use the exact same canonical route samples, obey curvature-based corner braking, maintain distinct lateral lane offsets (`±2.2 m`) so they do not form an impassable wall, and use deterministic seeded behavior (`424242` default seed) without unfair rubber-band teleportation. |
| **Ways to Recover from Mistakes or Avoid Getting Stuck** | 1. **Forgiving Boundary Slide Physics (`ROAD_DATA_SPEC.md` §4.3):** Scraping a guardrail or curb slides the car smoothly along the road tangent instead of dead-stopping or snagging.<br>2. **Instant Safe Reset (`R`):** At any moment, pressing `R` returns a spun or misaligned car to the centerline facing forward.<br>3. **AI Stuck Recovery:** If an AI rival's speed falls below threshold for `>2.5 s`, it automatically resets cleanly to its route sample offset. |
| **Meaningful Choices** | Brake vs. handbrake drift, inside vs. outside overtake lane, and immediate vs. saved nitro boost all noticeably impact lap/stage times. |
| **Difficulty Options or Adjustment** | **3 Pre-Race AI Difficulty Presets (Phase 7):**<br>- **`Casual`:** AI target cruise/corner speed scaled to `0.88×` baseline (forgiving for newcomers).<br>- **`Standard` (Default / Acceptance Test Baseline):** AI speed scaled to `1.00×` baseline (balanced competitive race, used for the seed `424242` 3-race verification).<br>- **`Challenger`:** AI speed scaled to `1.08×` baseline with later corner braking (rewards skilled nitro and apex mastery). |

---

### 2.6 Item 6 (10 Points): Level Structure — Objectives, Flow, Duration, Availability, Relationship, and Progression (Plus Time & Space)
**Source:** `[PDF PAGE 4]` (Table 1, Item 6); `Handout 06, pp. 1-3` (`[PDF PAGE 3]`: *"Objectives, flow, duration, availability, relationship, and progression. A level can teach a mechanic, present an objective, advance a story, or create a mood. Its structure gives players a clear goal, guides movement between tasks, sets an appropriate session length, determines when levels open, links levels through story or difficulty, and builds progression. Time. ... Space. Camera and point of view shape what a player can see or interact with. ... Terrain, materials, lighting, effects, scale, realism, and visual style influence how the space reads and feels."*)

#### A. Connected Two-District World Architecture (`Countryside → Small Town`)
HORIZON features one continuous, at-grade 3D world composed of connected road splines (`ROAD_DATA_SPEC.md` §5):

1. **Leg 1 (`countryside-main-01`) — District: `"countryside"` (`~260 m`):**
   - *Mood & Visual Style:* Open, breezy daytime rural highway. Rolling green hills, open fields, batched `THREE.InstancedMesh` pine/deciduous tree clusters, wooden post-and-rail fences, metallic guardrails on outer curves, and gravel/grass shoulder skirts (`1.25 m` per side).
   - *Flow & Teaching Role:* Starts with a straight launch grid, followed by a gentle sweeping right bend and a medium S-curve that teach acceleration, speed-sensitive steering, and nitro boost usage in a low-risk environment.
2. **Leg 2 (`town-approach-01`) — District Transition: `"countryside"` → `"small-town"` (`~150 m`):**
   - *Mood & Visual Style:* Transitional semi-rural gateway where open fields give way to welcome signage, roadside streetlights, perimeter cottages, and the start of raised concrete curbs/sidewalks.
   - *Flow & Escalation:* Introduces a tightening medium-hard corner guarded by high-visibility yellow/black chevron signs (`ROAD_DATA_SPEC.md` §4.4), teaching braking judgment before entering town.
3. **Leg 3 (`town-main-01`) — District: `"small-town"` (`~210 m`):**
   - *Mood & Visual Style:* Vibrant small-town main street and civic plaza. Raised concrete curbs and sidewalks (`1.25 m` per side), modular low-rise houses and colorful shopfronts (`THREE.InstancedMesh`), overhead streetlights, crosswalk markings, and a grand **Town Square Finish Plaza Arch**.
   - *Flow & Climax:* Features two technical town bends (`~90°` intersection turn with unambiguous barrier guidance + town-square chicane) leading into a final nitro sprint straight to the finish banner.

#### B. All Six Level-Structure Dimensions Across the 3 Linked Stages (`Handout 06`, `[PDF PAGE 3]`)

To satisfy every part of Item 6 (*objectives, flow, duration, availability, relationship, and progression*), HORIZON implements the complete connected route (`Full Horizon Run`) in **Phase 6** and exposes **three linked progressive point-to-point stages** over that canonical road network in **Phase 7**:

| Stage ID & Name | Composed Road Legs (`RouteDefinition`) | 1. Objective (`Handout 06`) | 2. Flow & Checkpoints | 3. Duration & Distance | 4. Availability (When It Opens) | 5. Relationship & 6. Progression |
|---|---|---|---|---|---|---|
| **Stage 1: Countryside Sprint** *(Introductory Rural Leg)* | `countryside-main-01` + early segment of `town-approach-01` | Teach core throttle, speed-sensitive steering, and nitro usage on high-speed rural sweeps; finish `1st` at the Town Gateway arch. | Start Grid → 4 ordered rural checkpoint arches → Town Gateway Finish. High-speed flow with wide sightlines. | `~300 m` (`~22–32 seconds`) | **Unlocked by default** at game launch (plus **Free Roam / Quick Full Race** toggle so evaluators can inspect any stage immediately). | **Foundation Stage:** Gentle curvature introduces vehicle physics before town hazards appear. |
| **Stage 2: Town Approach & Streets** *(Technical Mid-Course)* | `town-approach-01` + `town-main-01` | Master braking zones, handbrake corner rotation, and tight overtaking through curbed town corners to the Town Square finish. | Town Gateway Start → 4 ordered town checkpoint arches → Town Square Finish Plaza. Technical brake-turn-accelerate flow. | `~320 m` (`~25–38 seconds`) | **Unlocks upon finishing Stage 1 in `1st` place** (also selectable via evaluator Quick-Select / `?debug`). | **Escalation Stage:** Directly continues from Stage 1's finish gateway into higher-curvature town streets. |
| **Stage 3: Full Horizon Run** *(Primary Complete Countryside-to-Town Sprint)* | `countryside-main-01` → `town-approach-01` → `town-main-01` (Full stitched route) | Complete the entire seamlessly connected journey from the Countryside start grid to the Small Town Square finish banner in `1st` place. | Countryside Start Grid → 7 ordered checkpoints (`0..6`) spanning rural highway, approach, and town streets → Town Square Finish Plaza. | `~620 m` (`~48–70 seconds`) | **Primary Phase 6 Showcase Event** (always accessible from Main Title as *Primary Sprint*, and serves as the final Championship Stage in Phase 7 progression). | **Culmination Stage:** Combines high-speed countryside top-speed management with technical small-town cornering in one continuous run. |

#### C. Level Time and Space (`Handout 06, pp. 1-3`, `[PDF PAGE 3]`)
- **Time (`[CONFIRMED HANDOUT 06]`, `[PDF PAGE 3]`):**
  - *Real-Time World Simulation:* Physics and AI run on a continuous real-time clock (`1:1` real seconds) after the `3-2-1-GO` countdown.
  - *Session Length:* Individual stages run `~25–38 seconds` and the Full Horizon Run runs `~48–70 seconds`, providing an ideal arcade session duration that supports rapid replay and our 60-second performance benchmark.
- **Space (`[CONFIRMED HANDOUT 06]`, `[PDF PAGE 3]`):**
  - *Camera & Point of View:* Third-person spring-damped chase camera positioned behind and slightly above the player vehicle (`~6.2 m` back, `~2.4 m` up), featuring subtle speed-based FOV expansion (`60°` base → `72°` at top speed/nitro) and corner look-ahead yaw.
  - *Scale:* Canonical metric scale (`1 Three.js world unit = 1 meter`; road width `10.0 m`; sports car `~4.5 m × 1.9 m × 1.4 m`).
  - *Terrain, Materials, Lighting, Effects & Visual Style:* Stylized, crisp daytime aesthetic with warm directional sun lighting, cool sky-blue hemisphere ambient fill, high-contrast dark-gray asphalt with bright white/amber lane markings, under-car contact shadows, taillight emissive brake glow, nitro exhaust flare, and distance horizon fog seamlessly blending the far plane into the lower sky gradient.

---

## 3. Core Gameplay, Road, Vehicle, and AI Architecture

### 3.1 Coordinate System & Vehicle Hierarchy (`AGENT_RULES.md` §5, `PROJECT_BRIEF.md` §7)
- **World Axes:** `1 unit = 1 meter`, World Up = `+Y` (`0, 1, 0`), Simulation Forward = local `-Z` (`0, 0, -1`), Right = `+X` (`1, 0, 0`).
- **Mandatory Scene Graph Wrapper:**
  ```text
  CarPhysicsRoot (world position, heading yaw, velocity, collision bounds; centered at ground level between axles)
  └── CarVisualRoot (asset normalization scale/pivot/yaw + dynamic suspension pitch & cornering roll)
      ├── ProceduralCar (or license-verified GLB sports car model)
      │   ├── Body / Cabin / Spoiler / Taillight meshes
      │   ├── FrontLeftWheelPivot (steers ±yaw, spins on local X)
      │   ├── FrontRightWheelPivot (steers ±yaw, spins on local X)
      │   ├── RearLeftWheelPivot (spins on local X)
      │   └── RearRightWheelPivot (spins on local X)
      └── ContactShadowQuad (soft dark grounding quad slightly above road surface)
  ```
- **Stylized Multi-Part Procedural Sports Car Fallback (Phase 2 Mandatory):**
  - Built immediately in Phase 2 (`~4.5 m` length × `1.9 m` width × `1.4 m` height) with sleek wedge bodywork, dark cockpit glass, sculpted wheel arches, rear wing, emissive taillights, and 4 independent rotating/steering wheel assemblies so gameplay is never blocked by external GLB asset hunting.

### 3.2 Arcade Vehicle Dynamics & Forgiving Boundary Slide (`AGENT_RULES.md` §3.7, `ROAD_DATA_SPEC.md` §4.3)
- **Speed-Sensitive Steering:** Maximum steering yaw rate tapers smoothly as forward speed increases, giving nimble low-speed town turn-in without twitchy high-speed oscillation on countryside straights.
- **Controlled Lateral Grip & Handbrake Slip:** Decomposes horizontal velocity into forward (`-Z`) and lateral (`+X`) components; applies strong lateral tire cornering damping under normal grip and relaxed lateral damping when `Space` (handbrake) is held, allowing smooth arcade drift rotation with automatic counter-steer stabilization.
- **Visual "Juice" on `CarVisualRoot`:**
  - *Body Roll:* Tilts proportionally to lateral acceleration (`±3.5°` max).
  - *Body Pitch:* Dives forward under braking and squats rearward under throttle/nitro (`±2.2°` max).
  - *Brake & Nitro Cues:* Emissive red taillights brighten on brake input; cyan/amber exhaust flare and camera FOV pull-back activate during nitro boost.
- **Forgiving Boundary Slide Recovery:**
  - Projects `CarPhysicsRoot` onto the nearest road segment. If `abs(lateralOffsetMeters) > allowedHalfWidth`, clamps lateral position to the boundary edge, projects velocity onto the boundary tangent (`v_new = dot(v, tangent) * tangent * slideRetention`), and applies a gentle inward normal nudge (`0.5 m/s`). Scraping a barrier never snags or dead-stops the vehicle.
- **Input Safety & Tab-Switch Resilience:**
  - All driving inputs are ignored while paused or when any UI button/overlay holds focus.
  - Frame delta time `dt` is clamped (`Math.min(dt, 0.05)`) so switching browser tabs never causes a physics teleport jump.

### 3.3 Canonical Single-Source Road & Route System (`ROAD_DATA_SPEC.md`)
- Every road leg is authored once as a `RoadDefinition` (`id`, `version`, `centerline` control points, `widthMeters`, `shoulderWidthMeters`, `boundaryOffsetMeters`, `districtId`).
- A single `roadSampler.sample(roadDefinition, { spacingMeters: 1.5 })` service generates uniform arc-length samples containing `{ index, u, position, tangent, right, up, distanceMeters, curvature, widthMeters, shoulderWidthMeters, districtId }`.
- **All 8 downstream systems derive strictly from these shared samples (zero duplicate path copies):**
  1. **Road Surface Mesh & Anti-Z-Fighting Skirts:** Raised `+0.03 m` above base terrain with sloped gravel/grass shoulders (`countryside`) or raised concrete curbs/sidewalks (`small-town`) that tuck below ground level to eliminate Z-fighting.
  2. **Road Markings:** Dashed centerlines, edge lines, and start/finish crosswalk bands elevated `+0.008 m` with `polygonOffset`.
  3. **Sliding Collision Boundaries:** Left/right boundary polylines at `±(widthMeters / 2 + boundaryOffsetMeters)`.
  4. **Roadside `InstancedMesh` Props:** Matrices for trees, wooden fences, guardrails, curve warning chevrons, streetlights, houses, and shops placed outside the collision clearance.
  5. **AI Navigation Waypoints:** Every 2nd shared sample (`3.0 m` spacing) with precomputed `curvature`.
  6. **Perpendicular Checkpoint Gates:** Interpolated at explicit `checkpointDistancesMeters` along the stitched `RouteDefinition`.
  7. **Continuous Race Progress & Live Ranking:** Local segment projection yielding `routeDistanceMeters`, `lateralOffsetMeters`, `headingAlignment`, and live rank sorting `(hasFinished, lastPassedCheckpointIndex, routeDistanceMeters)`.
  8. **Development `?debug` Overlays:** Centerline, sample markers, asphalt edges, collision boundaries, AI targets, and checkpoint gates rendered directly from the cached arrays.

### 3.4 Competitive AI Rivals (`PROJECT_BRIEF.md` §9.4, `ROAD_DATA_SPEC.md` §4.5)
- **Two Autonomous Rivals:**
  - **Rival 01 (`Azure Pulse`):** Lateral lane offset `-2.1 m` (left lane preference), smooth balanced cornering.
  - **Rival 02 (`Solar Vanguard`):** Lateral lane offset `+2.1 m` (right lane preference), slightly faster straight-line pace with earlier corner braking.
- **Curvature Look-Ahead Braking:** Each AI scans a look-ahead window (`15–35 m` ahead) of shared route samples and reduces target speed proportionally to `max(abs(sample.curvature))` so rivals slow realistically for tight small-town corners.
- **Dynamic Overtaking & Car-to-Car Avoidance:** If an AI approaches within `8 m` behind another car in the same lateral corridor, it smoothly shifts its target `lateralOffsetMeters` toward the open side of the road (`bounded within ±(widthMeters * 0.3)`).
- **Deterministic Seed & Stuck Recovery:** Uses a seeded PRNG (`seed = 424242` by default) for repeatable 3-race acceptance testing. If an AI's forward progress stalls for `>2.5 s`, it resets cleanly to its current route sample and lateral lane offset.

---

## 4. Single Unified Low-End-Compatible Graphics Profile (`AGENT_RULES.md` §9)

HORIZON uses **one unified graphics configuration** (no `LOW / MEDIUM / HIGH / AUTO` quality selector menu). The visual profile is engineered from day one to look bright and crisp while running smoothly on both standard PCs and low-end integrated-graphics laptops.

| Graphics Parameter | Unified Profile Specification | Purpose / Budget Impact |
|---|---|---|
| **Renderer Pixel Ratio** | `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))` | Prevents fill-rate collapse on high-DPI integrated GPU screens. |
| **Lighting & Shadows** | 1 `HemisphereLight` (sky blue / warm ground bounce) + 1 `DirectionalLight` (warm sun, single shadow map `<=1024×1024` or `2048×2048` max following camera frustum) + under-car contact shadow quad per vehicle. No expensive post-processing passes. | Grounds all vehicles and buildings clearly in daytime with minimal GPU shadow cost. |
| **Sky & Horizon Fog** | Daytime sky dome/gradient paired with `THREE.Fog` matched to the lower horizon color (`far` plane matched to fog cutoff). | Masks far-plane frustum culling naturally so distant chunks need not be rendered. |
| **Geometry Batching (`InstancedMesh`)** | All repeated trees, fences, guardrails, chevron signs, streetlights, and modular town buildings batched via `THREE.InstancedMesh` (`<=2,500` active instances in view). | Keeps total scene draw calls `<=150` target (`200` hard cap). |
| **Spatial Chunking & Culling** | Static environment geometry grouped into district/segment bounding chunks with `frustumCulled = true`. | Off-screen countryside or town chunks cost zero draw calls when out of view. |
| **Materials & Textures** | Shared palette materials and procedural/compact textures (`<=1024×1024` preferred, `2048×2048` max). | Minimizes VRAM footprint and shader state switches. |
| **Zero-Allocation Loop & Pooling** | Module-scoped scratch `Vector3`, `Quaternion`, `Matrix4`, and `Box3` objects in all per-frame update paths; object pools for nitro particles and checkpoint burst cues. | Eliminates garbage-collection frame-time spikes (`95th-percentile <=20 ms` standard / `<=33.3 ms` low-end). |

---

## 5. User Interface, Audio Feedback, and `?debug` Tooling

### 5.1 Complete UI / HUD State Flow
1. **Main Title & Stage Select Overlay:**
   - Displays **HORIZON** title banner, concise 1-line sprint premise, **Stage Selector** (`Stage 1: Countryside Sprint`, `Stage 2: Town Approach`, `Stage 3: Full Horizon Run`), **AI Difficulty Selector** (`Casual`, `Standard`, `Challenger`), **Controls Guide**, and **`START RACE`** button.
2. **Pre-Race Countdown Banner:**
   - High-contrast **`3 — 2 — 1 — GO!`** overlay with synchronized audio beeps.
3. **Live Race HUD (`1366×768` and `1920×1080` responsive CSS):**
   - **Top-Left:** Live Position Rank (`1st / 3`), Stage Name, and Elapsed Race Timer (`00:00.00`).
   - **Top-Center:** Route Progress Bar (`0% → 100%`) with player/AI markers, Checkpoint Counter (`Checkpoint 3 / 7`), and dynamic **`WRONG WAY`** alert banner when misaligned.
   - **Bottom-Right:** Digital Speedometer (`km/h`), Gear indicator (`D / R`), and horizontal **Nitro Boost Meter** (`0–100%`).
4. **Pause & Controls Overlay (`Esc` / `P`):**
   - Pauses physics/timer and provides **`Resume`**, **`Restart Stage`**, **`Controls Help`**, and **`Return to Title`**.
5. **Finish / Results Overlay:**
   - Displays **`VICTORY (1ST PLACE)`** or **`DEFEAT (2ND / 3RD PLACE)`**, player finish time, best stage time, full 3-racer standings table, **`Next Stage`** button (when unlocked), **`Retry Stage`**, and **`Main Menu`**.

### 5.2 Lightweight Web Audio Feedback
- Synthesized via native **Web Audio API** (zero external audio license risk, instant load):
  - Continuous speed/RPM-modulated engine hum.
  - Tire slip / handbrake scrub noise on high lateral slip.
  - Nitro boost turbine whoosh.
  - Countdown ticks (`3, 2, 1, GO!`), checkpoint pass chime, and finish fanfare.
  - Mute toggle (`M` or UI button) respected across sessions.

### 5.3 Development-Only `?debug` Tools (`AGENT_RULES.md` §6)
- Activated **only** when `import.meta.env.DEV === true` **and** `window.location.search` includes `?debug`.
- **Telemetry Panel:** Live FPS, rolling frame time (ms) & 95th-percentile frame time, `renderer.info.render.calls` (draw calls), `renderer.info.render.triangles`, player speed (`km/h` and `m/s`), current road ID/sample index, lateral offset (m), route progress (`%`), and AI rival states/stuck timers.
- **3D Scene Overlays:** Road centerline spline, sample points, asphalt edges, left/right sliding collision boundaries, AI waypoint targets & lateral lane vectors, and perpendicular checkpoint gate boxes with sequence indices.
- **Safe Teleport Controls:** One-click buttons to teleport the player car to `Start Grid` or any `Checkpoint 0..N-1` (zeroing velocity and aligning heading to the checkpoint tangent).
- **Production Exclusion Guarantee:** Gated via `if (import.meta.env.DEV)` so Vite dead-code-eliminates the debug module in `vite build`. Verified inactive in production even when `?debug` is appended to the URL.

---

## 6. Cross-Checked MVP Scope vs. Non-Required Cut Order

Every item below has been verified against `REQUIREMENT_TRACEABILITY.md` (`[PDF PAGE 1]`–`[PDF PAGE 4]`). **Zero course-required items appear in the cut order.**

### 6.1 Approved Phase 1 MVP Scope (Uncuttable & Course-Aligned)
- **`MVP-01`:** Connected **Countryside + Small-Town** 3D environment with distinct visual and curvature progression (`Handout 06` `[PDF PAGE 3]`).
- **`MVP-02`:** **Single Unified Low-End-Compatible Graphics Profile** meeting `<=150` draw calls target (`200` cap) and `>=55 FPS` standard / `>=30 FPS` low-end floor (`Handout 01` `[PDF PAGE 1]`, `AGENT_RULES.md` §9).
- **`MVP-03`:** Canonical single-source spline road & route system (`ROAD_DATA_SPEC.md`) with anti-Z-fighting shoulder/curb skirts.
- **`MVP-04`:** Stylized multi-part procedural Three.js sports car fallback inside `CarPhysicsRoot -> CarVisualRoot` wrapper (`AGENT_RULES.md` §2.3, §5).
- **`MVP-05`:** Responsive arcade vehicle handling (speed-sensitive steering, handbrake slip, chassis roll/pitch, wheel spin/steer, taillight brake glow, speed-FOV chase camera) (`Handout 05` `[PDF PAGE 3]`, `GCA-01`).
- **`MVP-06`:** Forgiving boundary slide collision + instant `R` safe checkpoint reset (`Handout 05` Balance mistake recovery, `[PDF PAGE 3]`).
- **`MVP-07`:** Nitro boost resource system with consumption/regeneration rules, visual flare, and HUD gauge (`Handout 05` resource management, `[PDF PAGE 3]`).
- **`MVP-08`:** Primary point-to-point race (`Full Horizon Run`) in Phase 6 + **3 sequentially unlocked linked stages** (`Countryside Sprint` → `Town Approach` → `Full Horizon Run`) in Phase 7 (`Handout 06` `[PDF PAGE 3]`, `GCA-02`, `GCA-03`, `GCA-06`).
- **`MVP-09`:** Two competitive AI rivals with curvature look-ahead braking, lateral lane offsets, car-to-car avoidance, stuck recovery, deterministic seed `424242`, and **3 AI difficulty presets (`Casual / Standard / Challenger`)** in Phase 7 (`Handout 01` `[PDF PAGE 1]`, `Handout 05` `[PDF PAGE 3]`).
- **`MVP-10`:** Complete UI/HUD flow (title, stage/difficulty select, `3-2-1-GO`, live HUD, pause/controls, finish results with restart/next stage) and Web Audio cues.
- **`MVP-11`:** `import.meta.env.DEV`-gated `?debug` tools stripped in production, verified in Chrome Stable at `1366×768` and `1920×1080`.

### 6.2 Non-Required Scope Cut Order (`STRETCH` Only — Verified Not Required by Course PDF)
If frame-time or schedule pressure arises during implementation, only the following confirmed non-required `STRETCH` items may be deferred or trimmed, in order:
1. **`CUT-01`:** Civilian traffic and advanced traffic behavior *(not in course PDF)*.
2. **`CUT-02`:** Suburban district (3rd environment zone) *(not in course PDF)*.
3. **`CUT-03`:** Modern city district (4th environment zone) *(not in course PDF)*.
4. **`CUT-04`:** Heavy drift smoke / persistent skid-mark decals *(keep core handbrake slip, chassis roll, and nitro flare intact)*.
5. **`CUT-05`:** Secondary decorative background props that do not contribute to district readability or road guidance.
6. **`CUT-06`:** Extra bonus events beyond the 3 linked progressive stages.

---

## 7. Risk Register & Mitigations

| Risk ID | Risk Description | Severity | Mitigation Accepted for Phase 1 |
|---|---|---|---|
| `RSK-01` | **Unverified Module 07 Engine / Platform Rule (`[PDF PAGE 4]`):** The compiled PDF shows only `Finals.png` (`07 Project Development (Final)`) without specifying whether Three.js/Web is allowed. | Medium | Owner explicitly accepted the Three.js + vanilla JS + Vite desktop browser stack on `2026-11-22`. Keep codebase modular, well-documented, and paired with this GDD so all STI `IT2012` academic concepts are transparently demonstrated. |
| `RSK-02` | **Unverified Module 07 Finals Rubric (`[PDF PAGE 4]`):** Official finals point breakdown is not in the PDF. | Medium | Protect all 6 items (`60 pts`) of the earlier `06 Task Performance 1 - ARG` rubric plus Handout 05 difficulty options (`Casual/Standard/Challenger`) and Handout 06 3-stage progression (`Stage 1 → 2 → 3`) inside the playable game. |
| `RSK-03` | **Low-End Integrated GPU Frame Rate / Draw Calls:** Rich roadside scenery can exceed draw-call or fill-rate limits on budget laptops. | High (Technical) | Enforce the Single Unified Graphics Profile from Phase 3: pixel ratio cap `<=1.5`, `THREE.InstancedMesh` for all repeated props, single directional shadow map, horizon fog culling, and zero per-frame allocations (`<=150` draw calls target). |
| `RSK-04` | **External Free GLB Asset Inconsistencies:** Downloaded free car/building GLBs can have wrong forward axes, off-center pivots, or bloated polygon counts. | Medium | Build the stylized multi-part procedural Three.js sports car fallback first in Phase 2 (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`) and normalize any optional imported GLB strictly inside `CarVisualRoot`. |
| `RSK-05` | **Working Title Similarity (`HORIZON`):** `HORIZON` is associated with an existing commercial racing franchise. | Low (Academic) / High (Public Release) | Retained strictly as an internal academic working title per `AGENT_RULES.md` §2.5 & `PROJECT_BRIEF.md` §12. Zero copied logos, UI, cars, or assets. Perform a final title review before any public release. |

---

## 8. Implementation Schedule & Phase Gates (Phases 2–8)

With the submission deadline confirmed by the owner as **self-paced / no fixed deadline**, development proceeds sequentially through the measurable gates defined in `PROJECT_BRIEF.md` §10:

| Phase | Deliverables & Scope | Measurable Pass Gate |
|---|---|---|
| **Phase 0** *(Completed)* | PDF extraction (`references/COURSE_NOTES_EXTRACTED.txt`), page-by-page audit, `REQUIREMENT_TRACEABILITY.md`, `docs/process/DEVELOPMENT_LOG.md`, updated `PROJECT_BRIEF.md`. | All 4 PDF pages verified; handouts separated from finals; unknowns logged. (**PASSED**) |
| **Phase 1** *(Current)* | Record deadline & engine/platform decisions in `PROJECT_BRIEF.md`; author `GAME_DESIGN_DOCUMENT.md`; align MVP scope and cut list against `REQUIREMENT_TRACEABILITY.md`. | Deadline & engine gates recorded; zero course-required items in cut list; owner approves GDD & MVP scope. |
| **Phase 2** | `ASSET_CREDITS.md`; stylized multi-part procedural Three.js sports car fallback (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`, `-Z` forward, `~4.5 m × 1.9 m × 1.4 m`, rotating/steering wheels, contact shadow); isolated wrapper test for any optional free GLB. | Procedural car faces `-Z`, sits cleanly on ground plane, and all assets have verified licenses in `ASSET_CREDITS.md`. |
| **Phase 3** | Vite + vanilla JS ES modules + Three.js foundation; Single Unified Low-End-Compatible Graphics Profile (pixel ratio `<=1.5`, daytime sun + hemisphere light + horizon fog, zero-allocation update loop); input manager; `import.meta.env.DEV`-gated `?debug` overlay. | `vite build` passes; zero console errors; `1366×768` and `1920×1080` resize cleanly; `?debug` active in dev and completely absent in production build. |
| **Phase 4** | Arcade vehicle dynamics (throttle, brake, reverse, speed-sensitive steering, handbrake drift slip, safe reset `R`), visual pitch/roll/wheel spin/taillights on `CarVisualRoot`, forgiving boundary slide collision on test track, dynamic speed-FOV chase camera. | Smooth handling at low/high speeds; car slides forgivingly along barriers without snagging; 3 consecutive test drives pass; tab-switch delta clamp verified. |
| **Phase 5** | Canonical road architecture (`ROAD_DATA_SPEC.md`: `roadSampler`, `RoadDefinition`, `RouteDefinition`); road mesh with anti-Z-fighting skirts, markings, sliding boundaries, checkpoints, `?debug` overlays; batched `InstancedMesh` **Countryside** and **Small-Town** districts. | All road systems align in `?debug`; zero Z-fighting or seam walls across 3 full drives; draw calls `<=150` (`200` cap) at `1366×768` and `1920×1080`. |
| **Phase 6** | Primary point-to-point race (`Full Horizon Run`), `3-2-1-GO` countdown, ordered checkpoint arches, wrong-way warning, route progress & live rank (`1st/3`), anti-shortcut finish validation, nitro boost system, and 2 AI rivals (curvature braking, lateral lane offsets, avoidance, stuck recovery, seed `424242`). | Finish cannot trigger out of order; 3 consecutive full races with seed `424242` complete cleanly with both AI rivals finishing and zero stuck cars. |
| **Phase 7** | Complete title screen, **3 linked progressive stages** (`Stage 1 → Stage 2 → Stage 3`), **3 AI difficulty presets** (`Casual / Standard / Challenger`), polished HUD, pause/controls overlay, results screen, and Web Audio cues. | All UI buttons work; menu focus blocks driving; stage unlocking and difficulty presets work end-to-end; all FPS and draw-call targets remain green. |
| **Phase 8** | Final clean install, `vite build`, browser verification at `1366×768` and `1920×1080`, 60-second performance benchmark on `TEST-PC-01`, 3-race repeatable AI test (`424242`), production `?debug` exclusion check, and final `docs/process/TEST_REPORT.md` / `README.md` / `REQUIREMENT_TRACEABILITY.md` handoff. | All acceptance tests and performance targets evidenced honestly on `TEST-PC-01`. |
