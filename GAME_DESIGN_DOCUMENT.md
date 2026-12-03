# Roadflare — Game Design Document

**Course:** STI IT2012 Game Development, finals project
**Build described:** Polished Three.js prototype on `main` (December 2026)
**Status:** Reflects the live polished build ready for Unity 6 (URP) porting. The original planning version is archived at [docs/process/GAME_DESIGN_DOCUMENT_v1_plan.md](docs/process/GAME_DESIGN_DOCUMENT_v1_plan.md).

---

## 1. Concept

### 1.1 Platform, pacing and player mode (Handout 01)

| | Roadflare |
|---|---|
| Platform | Desktop WebGL2 browser (`1366×768` / `1920×1080`), gamepad (with Dual-Rumble haptics), and touch-capable mobile landscape; planned final target is **Unity 6 (URP)** PC Standalone. |
| Pacing | Real-time `60 Hz` fixed simulation step (`16.67 ms`) with frame interpolation (`PoseInterpolator`). |
| Player mode | Single-player against five AI rivals (or solo Time Attack vs Ghost). |

### 1.2 Purpose, genre and objective (Handout 02)

- **Purpose:** Instant-pickup daytime arcade racing with snappy drift-boost feel, clean readability, and zero grind gates.
- **Genre:** Third-person 3D arcade racing.
- **Objective:** Master cornering, drafting, and nitro management to win single races, set Gold target times in Time Attack, or claim the 3-round **Roadflare Cup** championship.

### 1.3 Players & Narrative Frame (Handouts 03 & 04)

- **Audience:** Ages 13+, casual to intermediate arcade racing players.
- **Play-Only Philosophy:** All tracks, cars, and paints are immediately playable with zero coins, XP bars, or artificial lockouts.
- **Five AI Rivals (`src/race/AiPersonalities.js`):**

| Rival | Car | Archetype | Signature Behavior |
|---|---|---|---|
| **Balong** | *Veloce Strada* | Apex Hunter | Aggressive late-apex lines (`skill: 1.01`, `aggression: 0.82`) |
| **Kyla** | *Spectre Vanta* | Draft Tactician | Hunts slipstreams and surges out (`draftSeek: true`) |
| **Niel** | *Apex V12* | Precision Pro | Smooth, consistent braking points and countryside pace |
| **Lances** | *Kuro RX* | Drift Specialist | Fastest through tight Harbor Town urban turns (`town: 1.035`) |
| **Miggs** | *Titan V8* | Muscle Defender | Protects the inside line when ahead (`defendInside: true`, strong on Redrock) |

Before each race, `pickRivalToWatch` highlights one featured rival in the countdown banner alongside the event goal, and the Results table displays session head-to-head records against each rival.

---

## 2. Mechanics, Rules & Progression

### 2.1 Core Gameplay Choices (Handout 05)

- **Pre-race:** Track (Greenvale Circuit / Greenvale Reverse / Harbor Town Sprint / Redrock Canyon GP), Mode (`Race`, `Time Attack`, or `Roadflare Cup`), Difficulty (`Rookie`, `Pro`, `Ace`), Vehicle (`8` balanced cars), and Paint (`16` swatches).
- **Launch Zone:** Holding RPM inside `[0.54, 0.88]` normalized RPM during `GO!` triggers a **Perfect Launch** burst.
- **Drifting & Tiered Boost:** Holding handbrake while steering builds Drift Charge across `Tier 1` (amber sparks, `0.42s`) and `Tier 2` (cyan sparks, `0.90s`). Releasing fires a forward boost, exhaust backfire pop, spark spray, and quick FOV kick.
- **Slipstream Slingshot:** Drafting close behind a rival fills `draftCharge` (`SLIPSTREAM TOW`) and unlocks `SLINGSHOT CHARGED` when pulling alongside to overtake.

### 2.2 Rules & Failure Recovery

- **Checkpoints:** Sequential sector gates prevent shortcutting; driving backwards past debounce triggers `WRONG WAY`.
- **Safe Boundary Resets (`R`):** Places the player onto the clearest lane (`[0, -2.4, 2.4]`) at the last cleared checkpoint without spawning directly inside another car (`findClearestResetLane`).
- **Forgiving Guardrails & Collisions:** Walls retain sliding momentum scaled by impact angle (`0.72` min retention); 2D SAT oriented-box car collisions transfer momentum via inverse vehicle mass (`890–2,120 kg`).
- **Fair Rivals (`Settings`):** Enabled by default so trailing rivals never rubber-band above their true pace ceiling.

### 2.3 Victory, Medal Targets & Track Flow (Handout 06)

- **Single Race & Cup:** Finishing 1st–3rd earns podium callouts (`25-18-15-12-10-8` Cup points across Greenvale → Harbor Town → Redrock Canyon). Time Attack awards Gold/Silver/Bronze medals against track target times and records a session Personal-Best ghost.
- **Tracks:**
  1. **Greenvale Circuit** (`3 laps`, `~1.9 km/lap`, Gold `1:48`) — Midday countryside with banked sweepers, farms, and fairground Ferris wheel *(plus **Greenvale Reverse** layout)*.
  2. **Harbor Town Sprint** (`Point-to-Point`, `~2.6 km`, Gold `46.5 s`) — Highland ridge diving into tight `12.8 m` town streets, marina seawall, and fountain finish plaza.
  3. **Redrock Canyon GP** (`2 laps`, `~2.1 km/lap`, Gold `1:22`) — Golden-hour desert canyon with `500 m` nitro straight, stratified sandstone arches, and technical mesas.

---

## 3. Game Flow

1. **Loading** (asset preload + shader pre-compile) → **Main Menu** (interactive 3D showroom turntable).
2. **Garage** (car selection, 16-color paint baker, spec bars) & **Events** (track + difficulty + Race / Time Attack / Cup).
3. **Race** (`COUNTDOWN` → `RACING` → `FINISHING`) with HUD telemetry, SVG minimap, directional proximity alerts (`◄ RIVAL` / `RIVAL ►`), pause menu, and `R` reset.
4. **Results** (final standings, medal badge, split times, head-to-head tallies, `R` quick retry, `Enter` next round).

All third-party assets and open licenses are documented in [ASSET_CREDITS.md](ASSET_CREDITS.md).
