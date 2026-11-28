# Roadflare

A single-player 3D arcade racing game that runs in the browser. You race five AI drivers across three daytime tracks, unlock them in order, and then enter a three-round cup.

**On hold since 2026-11-28.** To pick it back up, read [HANDOFF.md](HANDOFF.md) first.

It is built with Three.js, plain JavaScript modules and Vite. This build is the working prototype for the STI IT2012 Game Development finals project; the final submission is planned as a Unity port.

## Running it

```powershell
npm install
npm run dev
```

Then open http://localhost:5173/. Other commands:

```powershell
npm test
```

```powershell
npm run build
```

`npm run build` writes a static site to `dist/` that any web server can host. `npm run preview` serves that build locally. The game needs a browser with WebGL2 and hardware acceleration.

## How it plays

- **Goal:** finish each race ahead of the five AI rivals. A top-3 finish unlocks the next track, so the tracks open in order: **Greenvale Circuit → Harbor Town Sprint → Redrock Canyon GP**.
- **Roadflare Cup:** once all three tracks are open, the cup runs them back to back with championship points (25-18-15-12-10-8).
- **Time Attack:** a solo run against a gold-pace ghost car.
- **Difficulty:** Rookie, Pro or Ace, which sets how fast and aggressive the rivals are.
- **Quick play:** Settings → *Unlock All Events* opens every track and the cup for the current session.
- **Sessions:** progress (unlocks, medals, Cup Points, driver rank) lasts until you close the tab. Only settings such as volume, controls and camera are saved in the browser.

### Driving

Nitro fills slowly on its own and faster when you drift, draft behind a rival or pass someone closely. Holding a drift through a corner charges a boost that fires when you release it. Hitting the walls slides you along them instead of stopping you dead, and `R` puts you back on the track.

### Tracks

| Track | Format | Setting |
|---|---|---|
| Greenvale Circuit | 3 laps, ~1.9 km per lap | Countryside: farms, fields and a county fair |
| Harbor Town Sprint | Point to point, ~2.6 km | Hillside run down into a harbor town |
| Redrock Canyon GP | 2 laps, ~2.1 km per lap | Desert canyon at golden hour |

### Cars

Eight cars, all available from the start, each with its own handling and 12 paint colors (plus 4 earned ones): Apex V12, Veloce Strada, Spectre Vanta, Kuro RX, Titan V8, Atlas 4x4, Nomad V8 SUV and Dune Raid.

## Controls

| Input | Action |
|---|---|
| `W` / `S` or `↑` / `↓` | Throttle / brake and reverse |
| `A` / `D` or `←` / `→` | Steer |
| `Space` | Handbrake drift (revs the engine in the garage) |
| `Shift` | Nitro |
| `C` | Change camera |
| `B` or `Q` | Look back |
| `R` | Reset to the track (quick retry on the results screen) |
| `P` or `Esc` | Pause, or go back in menus |
| `M` | Mute |

Keys can be rebound in Settings. Gamepads and touch screens are supported too.

## Project layout

| Path | What's there |
|---|---|
| `src/main.js` | Startup and the game state machine wiring |
| `src/core/` | Input, settings and session progress, assets, events |
| `src/track/` | Track definitions, spline sampling and road meshes |
| `src/vehicle/` | Car catalog, car models, driving physics, gearbox, camera |
| `src/race/` | Race rules, AI rivals, collisions |
| `src/world/`, `src/render/`, `src/vfx/`, `src/audio/` | Scenery, lighting and post effects, particles, sound |
| `src/ui/` | Menus, HUD and styles |
| `tests/` | Vitest tests |
| `GAME_DESIGN_DOCUMENT.md` | Design document for the course |
| `ASSET_CREDITS.md` | License and source for every third-party asset |
| `docs/process/` | Development log and the prompts used during development |

## Credits

Every model, texture, sky, sound and font is free and openly licensed (CC0, CC-BY 3.0, MIT, Zlib or OFL). Sources and authors are listed in [ASSET_CREDITS.md](ASSET_CREDITS.md) and on the in-game Credits screen.
