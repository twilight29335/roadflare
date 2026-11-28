You are continuing work on **Roadflare**, my 3D arcade racing game in this folder (`D:\Game Development\Horizon - Racing Game`). Read this before doing anything.

**The project was put on hold on 2026-11-28** (my professor approved a different game for the finals). Read [HANDOFF.md](../../HANDOFF.md) first: it has the current state, the recent work and the open items. Where this file and HANDOFF.md disagree, HANDOFF.md is newer. The "What's already done" and "Open items" sections below are from before the hold.

## The project
- Finals project for STI IT2012 Game Development. The course officially requires **Unity**, but I'm keeping the game in **Three.js + JavaScript + Vite** for now as the working prototype. Favor changes that would carry over to a Unity port.
- The game was renamed HORIZON → Kestrel Run → **Roadflare** (final). The championship is the **Roadflare Cup**, and points are **Cup Points (CP)**.
- Content: 3 tracks (Greenvale Circuit, Harbor Town Sprint, Redrock Canyon GP), 8 cars, 5 AI rivals, single races, Time Attack, and the 3-round Roadflare Cup.
- Tracks unlock in order (a top-3 finish opens the next; all three open the Cup). Progress resets every launch by design (quick play). Settings → Unlock All Events skips the locks.
- Everything is committed on `master`. Tests: `npm test` (64 passing, 4 camera shake tests skipped until that feature exists; Vitest only collects `tests/**/*.test.js`). Build: `npm run build`. Dev server: `npm run dev` (port 5173). Nothing is pushed to GitHub.

## My rules (follow these)
1. **Keep the current graphics.** HDRI photo skies, textured roads and terrain, and the existing glossy car models stay. I rejected a low-poly car swap and a flat-color art restyle. To make the game look less "AI-made", work on UI, HUD, wording and docs instead.
2. **Show before/after screenshots** of any visual change and wait for my OK before keeping it.
3. **Don't touch the finals paper** (`Kestrel_Run_Game_Development_Paper.md` / `.docx` and `paper_assets/`) unless I ask. Focus on the game.
4. The car models are fan models of real cars (CC-BY, credited). Car and paint names must not reference real makes or models.
5. Commit only your own changes. Someone else may be working in this folder; don't sweep their uncommitted files into your commits.

## What's already done
- Removed dead code; toned down code comments; plain-language README; the GDD matches the built game (the old plan is in `docs/process/`).
- UI redesign (approved in rounds):
  - One orange accent color; no decorative stripes, glows, blur, eyebrow labels or arrows.
  - Main menu = one big Quick race button plus plain text links.
  - Garage, Events, Settings, Pause, Results and How to play all match the main menu.
  - Phone landscape layout fixed.
- Race HUD:
  - One center message at a time; short sector and lap messages.
  - Cleaner speed dial (arc only, fixed-width speed number); neutral gear box that turns red only at the redline.
  - Upright panels; fixed-width timers.
  - Optional Settings → HUD Layout → Minimal.
- Results points are grouped into 3 lines: race finish, driving bonuses, records/medals/cup.
- Settings save under `ROADFLARE_SETTINGS_V1` and still read the older `KESTREL_` and `HORIZON_` keys.
- The dev-only debug handle is `window.__ROADFLARE__`.

## Open items
- **Another worker's uncommitted changes** for smoother car motion: `src/core/PoseInterpolator.js`, plus edits in `src/main.js`, `src/race/RaceScene.js` and `src/vehicle/ChaseCameraController.js`. They also committed `tools/race-sim.mjs` (a headless race simulation; its first comment still says "Kestrel Run"). Leave this work to them unless I say otherwise.
- `paper_assets/source/capture.mjs` (the screenshot script) still uses the old handle `__KESTREL__`. It needs `__ROADFLARE__` to work again. It's a paper asset, so ask me first.
- The paper is out of date (old name, old screenshots). Leave it until I ask.
- "Roadflare" passed a web search, but it hasn't had a trademark check.

## How to work with me
- Keep explanations short and plain.
- For visual work: change things on a branch, capture before/after screenshots at 1366×768 (and phone landscape 844×390 if layout changes), show me, then commit and merge only after I approve.
- Run `npm test` and `npm run build` before every commit.
