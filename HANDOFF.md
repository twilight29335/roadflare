# Roadflare: project handoff

**Status: paused on 28 November 2026.** The professor approved a different game for the STI IT2012 finals, so Roadflare is no longer the course project. Everything you need to pick it up again is in this file. Start here, then read the files it points to.

---

## 1. What the game is

Roadflare is a single-player 3D arcade racer that runs in the browser. You race five named AI rivals on three daytime tracks. The tracks unlock in order, and then the three-round **Roadflare Cup** opens.

| | |
|---|---|
| Tracks | Greenvale Circuit (countryside, 3 laps), Harbor Town Sprint (point to point), Redrock Canyon GP (desert, 2 laps) |
| Cars | 8, all available from the start, 12 paints plus 4 earned ones |
| Rivals | 5 named drivers, each with a driving style and a one-line intro |
| Modes | Single race, Time Attack against a gold-pace ghost, Roadflare Cup |
| Difficulty | Rookie, Pro, Ace, plus a Fair Rivals setting |
| Driving | Drift to charge a boost, nitro from drifting, drafting and close passes, wall slides, `R` reset |
| Progress | Lasts only until the tab closes, **by design** (pick up and play). Only settings are saved |
| Controls | Keyboard (rebindable), gamepad, touch |

Earlier names: HORIZON, then Kestrel Run, then Roadflare. You'll still find the old names in older docs, the finals paper and the settings migration code.

---

## 2. Running it

Needs Node.js (built with v24) and Chrome with WebGL2.

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:5173/. Other commands:

| Command | What it does |
|---|---|
| `npm test` | Vitest unit and simulation tests (`tests/`) |
| `npm run build` | Production build into `dist/` (static site) |
| `npm run preview` | Serves the build locally |
| `npm run sim` | Headless race simulation: handling numbers and 9 AI races (`tools/race-sim.mjs`) |

In development, the game exposes `window.__ROADFLARE__` (state machine, save system, race scene, `launchRace(trackId)`) for debugging and automated screenshots.

Stack: Three.js 0.170, `postprocessing` 6, Vite 6, Vitest 5. No other runtime dependencies.

---

## 3. Where things are

| Path | Contents |
|---|---|
| `src/main.js` | Startup, game state machine wiring, race launch, results, Cup flow |
| `src/core/` | Input, settings and session data (`SaveSystem.js`), assets, render interpolation |
| `src/track/` | Track definitions (`TrackDefinitions.js`), spline sampling, road meshes |
| `src/vehicle/` | Car catalog, car models, driving physics, gearbox, chase camera |
| `src/race/` | Race rules, AI rivals and their personalities, racing line |
| `src/world/`, `src/render/`, `src/vfx/`, `src/audio/` | Scenery, lighting and post effects, particles, sound |
| `src/ui/` | Menus, HUD, styles (`styles/horizon.css`) |
| `tests/` | 11 test files |
| `tools/race-sim.mjs` | Headless simulation (`npm run sim`): per-car handling and 9 bot-driven races |
| `tools/browser-qa/`, `tools/diag/` | Headless-Chrome performance runs on the real GPU (stalls, late shader compiles, frozen frames) and AI barrier/contact diagnostics; usage in `docs/process/IMPROVEMENT_PASS_HANDOFF.md` |
| `tools/screenshots/` | Headless-Chrome screenshots of the dev build (autopilot race shots, phone check, before/after builder); usage in `docs/process/UI_REDESIGN_AND_EXPERIMENTS.md` |
| `public/assets/` | Models, textures, HDRI skies, sounds, fonts (all credited) |
| `GAME_DESIGN_DOCUMENT.md` | Design document (matches the built game, with two stale lines, see §6) |
| `ASSET_CREDITS.md` | Source and license of every third-party asset |
| `docs/market-research-2026-11.md` | Research on 14 comparable racers, with recommendations and sources |
| `docs/process/DEVELOPMENT_LOG.md` | Detailed log of every development phase |
| `docs/process/TEST_REPORT.md` | Test and performance evidence |
| `docs/process/NEXT_SESSION_PROMPT.md` | Briefing for an AI coding session (rules and history) |
| `docs/research/` | Three.js showcase scan and track graphics audit (open the `.html` files in a browser) |
| `docs/process/IMPROVEMENT_PASS_HANDOFF.md` | The gameplay/feel/performance pass: improvements 1–4 done (render interpolation, shader warm-up, box collisions, AI steering and difficulty), 5 half-done, 6–9 not started, with step-by-step notes and before/after data in `docs/process/improvement-pass-data/` |
| `docs/process/RESEARCH_AND_GRAPHICS_HANDOFF.md` | The other AI session's handoff: its research, the graphics audit findings and the saved patch |
| `docs/process/UI_REDESIGN_AND_EXPERIMENTS.md` | The UI style rules from the approved redesign, the rejected experiments (Kenney car swap, flat-color world), names that were checked, and how to run the screenshot tools |
| `Kestrel_Run_Game_Development_Paper.*`, `paper_assets/` | The finals paper (out of date; written for the old name) |

---

## 4. State of the code when it was paused

- **Branch:** `master` holds everything, including all of `game-improvements` (merged, with the cold-start freeze fix `86268a3`). Nothing is pushed to any remote; the only copy is this folder.
- **Other branches:** `game-improvements`, `screens-cleanup` and `ui-cleanup` are fully merged and can be deleted. `game-improvements` still has a git worktree at `.claude/worktrees/game-improvements`. To clean up:

  ```powershell
  git worktree remove .claude/worktrees/game-improvements
  ```

  ```powershell
  git branch -d game-improvements screens-cleanup ui-cleanup
  ```

- **An unfinished graphics experiment** (lighting and road tweaks in `src/render/Environment.js` and `src/track/TrackMeshBuilder.js`) was taken out of the code and saved as `docs/process/graphics-round1-lighting-road.patch`. It was never approved. To try it, apply it on a branch, take before/after screenshots, and keep it only if it looks better:

  ```powershell
  git apply docs/process/graphics-round1-lighting-road.patch
  ```
- **Tests:** 64 pass and 4 are skipped. The skipped ones are in `tests/cameraShake.test.js`, which was written before the code it tests. It expects `computeShakeOffset` and `getShakeTrauma` in `src/vehicle/ChaseCameraController.js`, and neither exists yet. Either write that camera-shake rework and remove the `.skip`, or delete the test.
- **Build:** `npm run build` succeeds.

---

## 5. What was done

### Overall history (48 commits)
1. **Foundation:** HORIZON prototype with spline tracks, arcade physics, AI rivals, a 6-car grid, VFX, audio, HDRI skies and post effects.
2. **Art pass, phases 1–6:** lighting, car model clean-up, signage, Quaternius rocks, buildings and streetlights, particles, SVG icons, and a draw-call budget (≤ 220).
3. **Kestrel Run rebrand:** original car and paint names, session-only track unlocks, a plain README, and a GDD rewritten to match the game.
4. **UI redesign:** one accent colour, a main menu built around one Quick race button, matching screens, a decluttered HUD with an optional Minimal layout, and a phone landscape fix.
5. **Roadflare rename** and a headless race simulation.
6. **Feel and performance:** car and camera interpolation between physics steps, rival engine audio, shader warm-up, oriented car collisions, AI line tuning, and Filipino rival names.

### Last session (28 Nov 2026), driven by the market research
| Commit | Change |
|---|---|
| `90cc867` | Market research report on comparable racers (`docs/market-research-2026-11.md`) |
| `3709046` | **Fair Rivals** setting (on by default). Rivals behind you no longer speed up past their normal pace, but rivals far ahead still ease off |
| `eda65fc` | **Visual coherence pass:** smooth-shaded trees, bushes and rocks; balloons only at Greenvale (3); one shared colour grade (saturation −0.12, contrast +0.07) |
| `1f75338` | **Rival identity:** each rival has a one-line intro, the start banner shows a "rival to watch" and why, and the results table has a Head-to-head column (session only) |
| `29de4eb` | **Drift-boost payoff** (committed by the other session): a spark burst, a quick field-of-view snap and a "DRIFT BOOST" callout on release |

---

## 6. Rules and decisions to keep

These came from playtesting and feedback. Keep them unless you deliberately change your mind.

1. **Keep the current look.** HDRI photo skies, textured roads and terrain, and the glossy car models stay. A low-poly car swap and a flat-colour restyle were both tried and rejected. What worked was bringing the props up to the cars' level: smoother shading and a consistent grade.
2. **Show before/after screenshots** of any visual change before keeping it.
3. **No save system.** The game is about jumping in and playing. Progress resets each session on purpose. Settings are the only thing saved.
4. **Car and paint names must not reference real makes or models.**
5. **One person (or AI session) per set of files.** Two AI sessions once worked here at the same time and swept each other's work into their own commits. Work on a branch when more than one thing is happening.
6. Run `npm test` and `npm run build` before every commit.

---

## 7. Known issues and risks

- **Real-car lookalikes (biggest risk for any public release).** The car models are CC-BY fan models of real cars: the Apex V12 is clearly a Lamborghini Aventador, and the others are an F40, RX-7, GT-R, Challenger, Range Rover, L200 and a buggy. CC-BY covers the modeller's copyright, not the carmakers' trademark or design rights. Fine for a class project, but replace them before any public or paid release.
- **"Roadflare" hasn't had a trademark check.**
- **GDD is slightly stale:** §2.5 still says rivals adjust pace "when far ahead or behind". With Fair Rivals on (the default), they only ease off when ahead. It doesn't mention the rival-to-watch banner or Head-to-head yet.
- **Finals paper is out of date** (old name, old screenshots, Unity architecture that was never built). It no longer matters for the course.
- **`paper_assets/source/capture.mjs`** still uses the old debug handle `__KESTREL__`. It needs `__ROADFLARE__` to work.
- **Drift-boost sparks** are small. Check in play whether they read well in motion.
- **Handling hasn't been tested with outside players.** The research says handling decides reviews in this genre more than anything else.

---

## 8. What to do next, in order

1. **Tidy the repo:** delete the merged branches and worktree (§4), and either build the camera shake or remove `tests/cameraShake.test.js`. Optionally try the saved graphics patch (§4).
2. **Update the GDD** for Fair Rivals, rival identity and the drift-boost payoff.
3. **Blind handling playtest:** 5 people who haven't played race once each. Ask them for 3 words describing the handling, where they crashed or got confused, and whether they noticed the drift boost.
4. **Cheap replay content:** reverse or mirrored versions of each track, and per-track medal challenges (no-wall run, drift score).
5. **Free web release:** itch.io first, then a web portal (CrazyGames or Poki). The research recommends this over Steam for a solo racer. Replace the real-car lookalikes first.
6. **Later, only if players want more:** a 4th track, a weekly time-attack seed with a shareable result, and a simple track editor (the spline road system in `ROAD_DATA_SPEC.md` is a good base).

If you ever port it to Unity, the design, rules, track data and tuning numbers carry over directly. Use URP with one post-processing stack, and `Rigidbody.interpolation = Interpolate` in place of `PoseInterpolator.js`.
