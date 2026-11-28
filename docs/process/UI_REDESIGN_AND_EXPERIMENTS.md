# Roadflare: UI style rules, rejected experiments and screenshot tools

Notes from the code-review and UI session (27–28 November 2026). The overall state and next steps are in [HANDOFF.md](../../HANDOFF.md). This file covers what that session learned that the code alone doesn't show.

## UI style rules (approved by the owner, screen by screen)

These came from comparing the game with well-regarded racers (Gran Turismo's sparse menus, Mario Kart 8's minimal HUD, Split/Second's three-element HUD) and from the usual tells of AI-generated interfaces. Keep new UI consistent with them.

1. **One accent color.** Orange (`--accent`) is the only interface accent. Nitro keeps its blue; medals keep gold, silver and bronze; green and red are used only for faster/slower time differences.
2. **One obvious main action per screen.** Main menu: one large Quick race button, then plain text links. The Pause menu follows the same pattern.
3. **No decoration that means nothing.** No colored side stripes on panels, glows, frosted-glass blur, status dots, arrows on buttons, or small letter-spaced labels above titles. Colored stripes stay only where they mean something: your row in the standings, split times, the proximity warning, the launch zone and errors.
4. **Sentence case** for titles, buttons and labels ("Race again", "Settings"). The race HUD keeps short uppercase labels, which is normal for the genre.
5. **Upright, not slanted.** Buttons and panels no longer use the skewed motorsport style.
6. **Plain wording.** "Start race", not "Start Single Event →". "Difficulty", not "Rival AI Pace & Event Rewards".
7. **The HUD shows one center message at a time**, in priority order: lap/sector toast, then action callout, then first-time coaching hint, then corner cue. Messages stay short ("SECTOR 4 / 6 · CLEAN +4% N2O"); the time delta has its own small pill.
8. **Numbers keep their width** (fixed-width speed and timers), so the HUD doesn't twitch as values change.
9. **Settings → HUD Layout → Minimal** hides the standings board, current-lap timer, key hints and shift lights. The default is Full.
10. **Check phone landscape (844×390)** after any layout change. An older short-screen CSS rule once broke the redesigned main menu.

The styles for these rules are the labeled blocks at the end of `src/ui/styles/horizon.css` ("Main menu", "Secondary screens", "Race HUD").

## Experiments that were tried and rejected

Don't repeat these without a new reason.

| Experiment | Result |
|---|---|
| Replace the 8 real-car lookalikes with **Kenney Car Kit** low-poly cars (CC0), 6-car roster | Rejected: "the old cars are much better and more fun to play". Reverted in commit `309b840`. The Kenney pack is still in `assets-src/kenney-car-kit/` (gitignored). |
| **Flat-color world**: no photo textures, gradient sky instead of HDRI, flat-shaded cars | Rejected: "graphics got worse". Never committed, and the patch was not saved in the repo. |
| Cutting the bonus systems (speed trap, close passes, clean sectors, prestige paints) | Not done: the owner finds the game fun as it is. Only how they are shown was simplified. |

## Names considered

The owner picked **Roadflare**. Other names that were checked and found unused (a web search, not a trademark check): Throttle County, Tailwind GP, Gearwake, Backroad Bandits, Draftline, Torque Tour, Turbo Picnic, Pitlane Summer, Heatwave Cup, Sunlap, Nitro Meadows, Coast to Canyon, Revhaven, Chequer Bay.

Taken by existing games: Kickdown, Sunday Drivers, Golden Lap, Overdrift, Dustline, Slipline (too close to *Slipstream*), Wheelspin Weekend (*Wheelspin*), Sundown Circuit (crowded by *Sunset Racer* and others). Avoid "Apex" (Apex Legends).

## Screenshot tools (`tools/screenshots/`)

Used for every before/after comparison the owner approved. They drive the real dev build in headless Chrome through the dev-only `window.__ROADFLARE__` handle.

```powershell
npm i --no-save puppeteer-core@23.11.1
```

```powershell
npm run dev
```

```powershell
node tools/screenshots/capture.mjs shots/after menus screens results
```

```powershell
node tools/screenshots/phone.mjs shots/after
```

```powershell
python tools/screenshots/compare.py compare_menu.png BEFORE=shots/before/panel_01_main_menu.png AFTER=shots/after/panel_01_main_menu.png
```

- `capture.mjs` groups: `menus`, `screens`, `greenvale`, `harbor`, `redrock`, `results`. The racing groups use a keyboard autopilot, so race shots and the results screen come from a real drive. Set `HUD=minimal` to capture the Minimal HUD.
- The Chrome path is hard-coded to `C:/Program Files/Google/Chrome/Application/chrome.exe`; change it on another machine.
- One capture run once ended on the main menu instead of the results screen and never happened again in later runs. It was most likely the autopilot, not the game.
