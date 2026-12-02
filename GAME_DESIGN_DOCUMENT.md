# Roadflare — Game Design Document

**Course:** STI IT2012 Game Development, finals project
**Build described:** the Three.js prototype on branch `master` (December 2026)
**Status:** describes the game as it is built today. The original planning version, written before development, is kept at [docs/process/GAME_DESIGN_DOCUMENT_v1_plan.md](docs/process/GAME_DESIGN_DOCUMENT_v1_plan.md). The final submission is planned as a Unity port of this design.

The sections follow the course handouts (01–06) and the six items of the Game Concept Activity.

---

## 1. Concept

### 1.1 Platform, pacing and player mode (Handout 01)

| | Roadflare |
|---|---|
| Platform | Computer: a desktop web browser with WebGL2. Touch screens and gamepads also work. |
| Pacing | Real-time. Races run continuously with a race clock. |
| Player mode | Single-player against five game-controlled rivals. |

### 1.2 Purpose, genre and objective (Handout 02)

- **Purpose:** to entertain, with short, readable races that reward skill without punishing mistakes.
- **Genre:** action, arcade racing, seen from a third-person chase camera.
- **Objective:** finish each race as high as possible, unlock all three tracks, then win the three-round Roadflare Cup.

### 1.3 Players (Handout 03)

- **Motivations:** competition (beating named rivals), mastery (drift and nitro timing, medal target times) and escapism (bright, scenic daytime settings). Races last 1–3 minutes, and progress resets each session, which avoids compulsive grinding.
- **Audience:** ages 13+, casual to mid-level players on ordinary laptops and desktops. The interface is in English.

### 1.4 Story and characters (Handout 04)

Racing games can work with little story, so Roadflare uses a light frame rather than a plot.

- **Premise:** a county racing series where an unknown driver (the player) takes on five regulars across the countryside, a harbor town and a desert canyon, ending in the Roadflare Cup.
- **Three-act structure:** the three tracks act as the opening (Greenvale, learning the car), the middle (Harbor Town, tighter streets and higher stakes) and the ending (Redrock Canyon, the hardest track and the Cup finale).
- **Player character:** the player's car, chosen and painted in the garage.
- **NPC antagonists:** five named AI rivals, each with a driving personality, a one-line intro, and in-race tactical cues:

| Rival | Personality | Behavior |
|---|---|---|
| Bea Santos | Apex Hunter | Takes tight inside lines |
| Miguel Valdez | Draft Tactician | Seeks slipstreams and attacks from behind (triggers drafting callouts) |
| Carmela Reyes | Precision Pro | Consistent and clean |
| Paolo Lim | Drift Specialist | Fastest in town corners |
| Rommel Bautista | Muscle Defender | Defends the inside line (triggers defending callouts) |

Before each race, the countdown banner highlights a **rival to watch** (Cup nemesis, session head-to-head leader, or strongest driver on the terrain) alongside the event goal, and the results table tracks your session **Head-to-head** record against each rival.

---

## 2. Game Concept Activity items

### 2.1 Gameplay and player choices (item 1, Handout 05)

Before a race the player chooses a **track**, a **mode** (single race, Time Attack or the Cup), a **difficulty** (Rookie, Pro, Ace), a **car** (8 cars with distinct top speed, acceleration, braking, steering response, lateral grip and nitro) and a **paint**.

During a race the player chooses constantly:
- **Braking point and line** for each corner.
- **Drift or grip:** holding the handbrake through a corner charges a two-tier drift boost; releasing a charged drift triggers a spark burst, a quick field-of-view snap, a `DRIFT BOOST` callout, and bonus nitro.
- **When to spend nitro:** it is limited, refills slowly, and refills faster through drifting, drafting and close passes.
- **Overtaking:** draft behind a rival to build speed and a "slingshot," then pull out to pass.

### 2.2 Rules and limits (item 2, Handout 05)

- Cars must pass every checkpoint in order. Skipping one does not count, and a wrong-way warning appears if the player turns around.
- Nitro is a resource that drains while used and cannot go below empty.
- Walls slide the car along instead of stopping it, with speed lost in proportion to the impact angle.
- `R` resets the car onto the track at the last safe point. On the Harbor Town sprint, resetting near the start line cannot be used to skip ahead.
- Heavier cars push lighter cars more in collisions (contact is resolved by mass, 890–2,120 kg).
- Time Attack has no rivals: only the player and a ghost hologram (a gold-pace marker on the first run, replaced by a recorded session personal-best ghost once you finish a run).

### 2.3 Victory and loss (item 3, Handout 05)

| Result | Condition | What the game shows |
|---|---|---|
| Victory | Finish 1st | "1st Place — Victory!", gold medal, next track unlocked |
| Podium | Finish 2nd or 3rd | Podium result, silver/bronze medal, next track unlocked |
| Loss | Finish 4th–6th | Finishing place, no unlock; the player can retry instantly |
| Cup win / loss | Highest / not highest championship total after 3 rounds | Cup champion or final Cup position, bonus Cup Points for a Cup podium |

A medal can also be earned by beating a track's target time, so a player who finishes lower but drives fast is still rewarded.

### 2.4 Interactivity modes (item 4, Handout 05)

- **Player to game:** driving, menus, garage and settings with keyboard, gamepad or touch. Every key can be rebound.
- **Player to player:** none. The game is single-player; the rivals stand in for opponents.
- **Player to developer:** the in-game Credits screen and project repository. There is no online feedback channel.

### 2.5 Challenges and balance (item 5, Handout 05)

**Challenges:** reacting quickly at speed, choosing lines through corners, managing nitro, using partial information (the minimap and live standings show what is ahead), and beating rivals and target times.

**Balance, following Handout 05:**
- *Gradual difficulty:* tracks unlock in order of difficulty, and three difficulty levels change rival pace and aggression.
- *Fairness:* **Fair Rivals** is on by default — rivals behind you never exceed their normal pace to catch up, while rivals far ahead still ease off slightly so races stay engaging without feeling unfair. Players who want classic catch-up can toggle Fair Rivals off in Settings.
- *Recovering from mistakes:* wall slides, instant reset with `R`, and passive nitro refill.
- *Meaningful choices:* drift versus grip, when to spend nitro, which car to pick.
- *Difficulty options:* Rookie, Pro and Ace, plus the Unlock All Events quick-play option.

### 2.6 Level structure (item 6, Handout 06)

| | Greenvale Circuit | Harbor Town Sprint | Redrock Canyon GP |
|---|---|---|---|
| **Objective** | Learn the car; top 3 to unlock Harbor Town | Handle tight streets; top 3 to unlock Redrock | Master high speed and drifting; opens the Cup |
| **Flow** | 3 laps, wide sweeping bends | One run from a hilltop down to the harbor | 2 laps, a 500 m straight into canyon corners |
| **Duration** | about 1:50 (gold 1:48) | about 50 s (gold 46.5 s) | about 1:25 (gold 1:22) |
| **Availability** | Open from the start | After a top-3 finish at Greenvale (also opens Greenvale Reverse) | After a top-3 finish at Harbor Town |
| **Relationship** | Countryside opening act (+ Reverse trial layout) | Coastal middle act | Desert finale; all three core tracks form the Roadflare Cup |
| **Progression** | Medals, Cup Points and driver rank build across tracks; four paints unlock with rank, gold medals and a Cup win |

**Time (Handout 06):** each track has a fixed time of day (midday countryside, coastal afternoon, golden-hour canyon). Race time is real time with a clock.

**Space (Handout 06):** a third-person chase camera, with near, far and hood views and a look-back option. Each setting has its own terrain, materials and lighting so the three tracks read differently at speed.

---

## 3. Game flow

1. Title and showroom main menu.
2. Garage: choose car and paint.
3. Events: choose track, difficulty and mode. Locked tracks say how to unlock them.
4. Countdown with an event goal line, rival-to-watch highlight, and a launch-timing bonus.
5. Race, with the HUD showing position, laps, time, speed, nitro and a minimap. Pause at any time.
6. Results: finishing order with Head-to-head record, medal, Cup Points earned, any new unlock, and buttons to retry or go to the next event.

---

## 4. Scope

**In:** 3 core tracks + 1 reverse trial layout (Greenvale Reverse), 8 cars, 5 AI rivals, single races, Time Attack with session PB ghost, the 3-round Cup, session progression, keyboard/gamepad/touch controls, accessibility settings (text size, reduced motion, units, volume).

**Out:** multiplayer, accounts, saved progress between sessions (by design, for quick play), story cutscenes.

All third-party assets are free and openly licensed; see [ASSET_CREDITS.md](ASSET_CREDITS.md).
