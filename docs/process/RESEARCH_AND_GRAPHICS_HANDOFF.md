# Research and graphics work: handoff

**Paused on 28 Nov 2026.** The professor approved a different game project for the finals, so Roadflare is on hold. This file records what was done in the research and graphics session, where everything is, and how to pick it up again.

## Where things are

| What | Where |
|---|---|
| Competitor research (28 Three.js games reviewed, 12 ranked) | [docs/research/roadflare-showcase-scan.html](../research/roadflare-showcase-scan.html) · private page: https://claude.ai/artifact/NBbZUkATh2RnHeYMG3SgV5 |
| Track graphics audit (7 findings, 13 screenshots) | [docs/research/roadflare-graphics-audit.html](../research/roadflare-graphics-audit.html) · private page: https://claude.ai/artifact/2bif819idtY5DpNRteJ95q |
| Audit screenshots ("before", taken before commit `eda65fc`) | [docs/research/graphics-audit/](../research/graphics-audit/) |
| Untested Round 1 lighting and road changes | [docs/process/graphics-round1-lighting-road.patch](graphics-round1-lighting-road.patch) |
| Other sessions' notes for the game | [docs/process/NEXT_SESSION_PROMPT.md](NEXT_SESSION_PROMPT.md) |

Open the `.html` files in a browser. The private page links work only for the owner's claude.ai account.

## State of the build (28 Nov 2026)

- `npm run build` compiles.
- `npm test`: 64 pass and 4 are skipped. The skipped ones are in `tests/cameraShake.test.js`. They test a camera shake feature that isn't built yet (`computeShakeOffset` in `ChaseCameraController`), so another session marked them `describe.skip` in commit `f950ba6`. Remove the `.skip` once that feature exists.
- Several Claude sessions worked in this folder at once, and some of them commit with everything staged. Commit `29de4eb` contains this session's scenery-shadow work and the research pages, even though another session made the commit.

## Research: what was found

The full detail is in the showcase scan. In short:

- **Closest matches:** Afterglow 86 and M / DRIVE (both from the Three.js forum), then VECTOR, Road Thruster, Project Endurance, Ride Tales and PolyTrack.
- **What they do well:** they state the goal before the race. They get many events out of few assets (reverse layouts, stars, challenges). They let you race your own earlier runs (ghosts). They show short tips at the moment you need them.
- **What they do badly:** 14–30 s loads, sign-in or terms screens before play, rivals that are only names, and nearly everything is night, neon or rain.
- **Where Roadflare stands out:** bright daytime tracks, instant play with no account, in-race coaching it already has, and gamepad/touch support.
- **Where it lags:** few events (3 tracks), no personal ghost, and before a recent commit the rival personalities never reached the screen.
- **First-load size:** about 21.7 MB downloads before the main menu (car models 6.1 MB, Harbor Town scenery 4.2 MB, other models 2.3 MB, textures 3.9 MB, audio 1.5 MB, showroom sky 1.6 MB, JS about 1.1 MB). That's roughly 7 s at 25 Mbps and 17 s at 10 Mbps, estimated from file sizes, not timed.

## Feature plan from the research

| # | Change | Status |
|---|---|---|
| 1 | Goal line on the countdown banner ("Top 3 unlocks Harbor Town · Gold 1:48.0") | Not done. The banner text is set in `src/ui/HudController.js` (search `activeTrackMeta`); unlock rule in `src/core/SaveSystem.js` (`DEFAULT_TRACK_ORDER`, `PODIUM_RANK`); gold times in `src/track/TrackDefinitions.js` (`targetTimesSec`). |
| 2 | Rival to watch, and callouts that show rival behaviour | The "rival to watch" banner and the head-to-head record were done by another session (commit `1f75338`). Behaviour callouts are not done. The hooks are in `src/race/AiRivalController.js`: the `defendInside` and `draftSeek` branches near the `tacticalOffset` code. |
| 3 | Faster first load: load Harbor Town scenery (4.2 MB) after the menu | Not done. Track skies are already deferred like this in `src/core/AssetManager.js` (`preloadAll`, `preloadDeferredHdris`). `getModel` is synchronous, so `launchRace` in `src/main.js` would need to wait for the track's models. |
| 4 | Personal-best ghost in Time Attack, kept for the session only | Not done. The current gold ghost is a constant-pace marker along the track (`goldGhostDistanceMeters`), not a recording. Its 3D hologram code in `src/race/RaceScene.js` can be reused. |
| 5 | Reverse Greenvale as a trial | Not done. Everything is generated from `controlPoints` in `TrackDefinitions.js`. Reversing means keeping point 0, reversing the rest, negating `bank`, and mirroring `speedTrap.u`. Set medal times with `npm run sim`. |

## Graphics: audit findings and rounds

Findings, ranked:
1. Most scenery cast no shadows.
2. The road reads as a flat near-black band: `asphalt_diff.jpg` averages sRGB 31/255.
3. Bare grey hills.
4. Flat midday lighting on Greenvale and Harbor Town.
5. The same start area on every track.
6. A weak backdrop at the Harbor Town finish.
7. Car paint washes out in Redrock's low sun.

The agreed plan was three rounds, with before/after screenshots and approval after each:

| Round | Findings | Status |
|---|---|---|
| 1 | 1, 2, 4, 7 | **Shadows done and committed** (`29de4eb`). **Road tone, lighting and paint: in the patch, not yet compared visually.** |
| 2 | 3, 6 | Not started |
| 3 | 5 | Not started |

### Round 1 details

**Scenery shadows (committed):**
- What casts: trees, palms, buildings, lamps, cacti, cottages and tractors now cast shadows. Grass, flowers, wheat, bushes, small rocks, crates, benches, flags and barrels don't.
- How it works: each casting batch gets shadow-only copies grouped into 64 m grid cells on layer `SHADOW_PROXY_LAYER` (1). Only the sun's shadow camera draws that layer. See `addShadowCells` in `src/world/WorldPopulator.js`, `src/render/Renderer.js` and `src/render/Environment.js`.
- Cost: the shadow pass draws about 65–160k triangles near the player, up from about 50–70k. Turning shadows on for the full batches would have cost 0.7–1.6M, so that wasn't used. The scene itself draws 1.1–2.2M triangles.
- Not yet checked: frame rate on a low-end laptop.

**In the patch (untested):**
- Road: the asphalt tint becomes a linear multiplier above 1, `[3.4, 3.5, 3.7]` on most tracks and `[4.3, 3.85, 3.4]` on Redrock, replacing `0xaeb7c4` / `0xb5bcc8`.
- Greenvale and Harbor Town: sun 2.15/2.08 → 2.6/2.5, sun height 86/82 → 72/70, sky fill 0.80 → 0.55, reflections 0.82 → 0.70.
- Redrock: sky fill 0.84 → 0.62 and reflections 0.82 → 0.72. That's the paint wash-out fix; the paint material itself is untouched.
- The values were picked from measurements, not from looking at the result. They may need tuning once you see them.

## How to resume Round 1

1. Run `npm test` and check that 64 pass and only the 4 camera shake tests are skipped.
2. Apply the patch:
   ```powershell
   git apply docs/process/graphics-round1-lighting-road.patch
   ```
3. Run `npm run dev`. If port 5173 is busy, Vite moves to 5174. Open `http://localhost:5174/?debug` and set the window to 1280×720. The browser tab must be visible: a hidden tab stops drawing frames and the game freezes.
4. The debug bar has Unlock All, a button per track, and CP buttons that jump the car to each checkpoint. The audit used Greenvale CP1, CP2 and CP5, Harbor CP2, CP4 and CP6, and Redrock's grid, CP3 and CP5.
5. To take before/after shots at the same moment, paste this into the console after a race loads. Then call `__mode('countryside', false)` for the old look and `true` for the new one; use `town` or `desert` for the other tracks.
   ```js
   const Env = await import('/src/render/Environment.js');
   const OLD = { countryside:{sun:2.15,y:86,hemi:0.80,env:0.82,road:0xaeb7c4}, town:{sun:2.08,y:82,hemi:0.80,env:0.82,road:0xaeb7c4}, desert:{sun:2.12,y:50,hemi:0.84,env:0.82,road:0xb5bcc8} };
   const NEW = {}; for (const k of Object.keys(OLD)) { const t = Env.ENVIRONMENT_THEMES[k]; NEW[k] = {sun:t.sunIntensity,y:t.sunOffset.y,hemi:t.hemiIntensity,env:t.envIntensity}; }
   window.__mode = (theme, after) => {
     let s = window.__ROADFLARE__.raceScene.root; while (s.parent) s = s.parent;
     const v = after ? NEW[theme] : OLD[theme]; let road = null;
     s.traverse(c => {
       if (c.isHemisphereLight) c.intensity = v.hemi;
       if (c.isDirectionalLight) c.intensity = v.sun;
       if (c.isInstancedMesh && c.name.includes('_Shadow_')) c.layers.mask = after ? 2 : 0;
       if (c.isMesh && c.name === 'TrackAsphaltMesh') road = c;
     });
     Env.ENVIRONMENT_THEMES[theme].sunOffset.y = v.y; s.environmentIntensity = v.env;
     if (road) { road.userData.newColor ??= road.material.color.clone(); after ? road.material.color.copy(road.userData.newColor) : road.material.color.setHex(OLD[theme].road); }
   };
   ```
   The old look with `false` also turns the new scenery shadows off, so you can compare the whole round.
6. Keep only what looks better, then run `npm test` and `npm run build` before committing.

## Known issues seen

- The console showed `Renderer.js does not provide an export named 'SHADOW_PROXY_LAYER'` after a hot reload. The export exists and the shadows load, so it looked like a leftover from the reload, but it wasn't confirmed.
- The debug checkpoint jump counts as overtaking, so callouts like "Clean pass on …" appear during screenshot runs. It's debug-only.
