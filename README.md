# HORIZON — Stylized 3D Arcade Racing Game

**Version:** `1.0.0` (Public Session-Based Release)  
**Tech Stack:** Three.js (`^0.170`) + Vanilla JavaScript (ES Modules) + `postprocessing` (SMAA, Selective Bloom, Vignette, ACES Filmic) + Vite (`^6.0`) + Sample-Based Web Audio API  
**Working Title Notice:** `HORIZON` remains a provisional working title; rename before public commercial distribution to avoid trademark overlap.

---

## Playing the Public Build (No Dev Environment Required)

HORIZON builds to a self-contained static web bundle in `dist/`. Players only need any modern WebGL2-capable desktop or mobile browser (Chrome, Edge, Firefox, Safari) with hardware acceleration enabled.

To build and serve the production distribution locally:

```powershell
npm install
npm run build
npm run preview
```

Or host the generated `dist/` directory on any standard static HTTPS web server (ensuring `.wasm`, `.glb`, `.gltf`, `.hdr`, `.ogg`, and `.woff2` files are served cleanly from `dist/`).

For local development:

```powershell
npm run dev      # Start Vite dev server at http://localhost:5173/
npm test         # Run Vitest unit, session & CC0 asset integrity suite
```

---

## Session-Based Single-Player Design

- **Pure Single-Player Experience:** No multiplayer, lobbies, accounts, tracking, or external servers. Everything runs locally in the browser.
- **Fresh Session Every Launch:** Gameplay records, medals, Festival Points, and cup progress live in memory only for the current play session and reset cleanly on relaunch or via **Settings → Reset Session**.
- **Preferences Only:** Only audio, display, camera, steering sensitivity, and touch-control preferences are saved locally in browser storage (`HORIZON_SETTINGS_V1`).

---

## What's Inside

### 3 Full-Scale Spline Tracks (Zero Terrain Clipping)
Every track uses a single canonical 3D spline (`src/track/TrackSampler.js`) that drives crowned rubberized PBR asphalt, red/white apex curbs, continuous Armco guardrails with glowing reflectors, motorsport sector truss portals, start/finish gantries, a smooth spline-carved heightfield terrain (`src/world/TerrainBuilder.js`), and the live directional SVG minimap:
1. **Greenvale Circuit** — 3-Lap sunlit countryside circuit (~1.9 km/lap) with wind-swaying 3D grass verges, golden wheat fields, Quaternius red timber barns & grain silos, animated stone windmills, farm tractors, hay bales, illuminated Festival Ferris Wheel, cheering grandstand crowds, soaring birds, and festival hot-air balloons.
2. **Harbor Town Sprint** — Point-to-point coastal sprint (~2.6 km) diving from highland overlooks through cobblestone boulevards, Quaternius single- & double-arm streetlights, waterfront market stalls, a turquoise-to-cobalt dual-wave harbor marina with buoyant ships/skiffs & rotating headland lighthouse, into an unobstructed Grand Civic Hall & animated Fountain Finish Plaza.
3. **Redrock Canyon GP** — Golden-hour desert canyon Grand Prix (2 Laps, ~2.1 km/lap) under a softened 2K Poly Haven sunset sky with tri-planar stratified Utah sandstone mesas, faceted stratified canyon arches, Quaternius desert boulders, sun-bleached canyon deadwood, saguaro cacti, soaring hawks, and festival hot-air balloons.

### Garage & 8 Playable Vehicles
- **8 Distinct Vehicles** unlocked from the start: **Apex V12** (Supercar), **Veloce F40** (Classic Super), **Spectre GT-R** (AWD Hyper), **Kuro RX** (Street Tuner), **Titan V8** (Muscle GT), **Atlas 4x4** (Pickup Truck), **Nomad V8 SUV** (Sport SUV), and **Dune Raid** (Off-Road Buggy).
- Dedicated **1K Poly Haven Studio Showroom HDRI**, high-gloss epoxy turntable pavilion with rotating compass bezel & dyno monitors, **12 metallic clearcoat finishes** (+ 4 in-session prestige finishes), live stat comparison deltas, dynamic wheel rigs, feathered dual-core plasma exhaust plumes, and 6-speed automatic gearbox (`203–288 km/h` with Nitro & Slipstream drafting).

### 6-Car Grid, Horizon Cup, VFX, Audio & Onboarding
- **3-Event Horizon Festival Cup & Single Events:** Race standalone events or enter the 3-Round **Horizon Festival Cup** (`Greenvale` → `Harbor Town` → `Redrock Canyon`) with FIA championship points (`25–18–15–12–10–8`), **Gold / Silver / Bronze Event Medals**, and in-session **Driver Rank** progression (`Rookie Contender` → `Festival Legend`).
- **5 Class-Balanced Named AI Rivals:** Camber-aware racing lines with staggered launch reactions, slipstream drafting, dynamic multi-lane overtaking, mass-weighted car-to-car collision physics (`890–2,120 kg`), and Rookie / Pro / Ace difficulty tiers.
- **First-Time Player Onboarding:** Built-in **How to Play** briefing (highlighted for first-time drivers and accessible from both Main Menu and Pause Menu), live countdown launch & control hints, and non-intrusive contextual coaching prompts for drifting and Nitro (toggleable in Settings).
- **Desktop, Touch, Gamepad & Accessibility Support:** Full keyboard & gamepad spatial navigation across all menus, **interactive click-to-rebind keyboard controls** with automatic conflict swapping, dynamic input-device-matched HUD prompts, responsive multi-touch driving pedals & top utility bar (`Auto` / `On` / `Off`), **HUD & Text Scale** (`90%–115%`), **Speedometer Units** (`KM/H` / `MPH`), separate **Master / Engine SFX / UI Sounds / Music** volume sliders, **Steering Sensitivity** (`70%–140%`), **Camera Shake**, **High-Speed Radial Lines**, **Reduced UI Motion**, and automatic pause on tab/window focus loss.

---

## Controls

| Input | Action |
|---|---|
| `W / S` or `↑ / ↓` | Throttle / Brake & Reverse |
| `A / D` or `← / →` | Speed-Sensitive Steering |
| `Spacebar` | Handbrake Drift (2-Tier Boost & Nitro) · **Rev Engine in Showroom/Garage** |
| `Left / Right Shift` | Nitro Boost |
| `C` | Cycle Camera (`Chase Near` / `Chase Far` / `Hood`) |
| `B` or `Q` | Look Back |
| `R` | Safe Track Reset (or Quick Retry on Results) |
| `P` or `Escape` | Pause / Resume / Back in Menus |
| `M` | Toggle Mute |
| Touch / Gamepad | On-screen GAS / BRAKE / L-R / DRIFT / N2O graphic plates · Standard Gamepad Triggers, Stick & Face Buttons |

See [ASSET_CREDITS.md](ASSET_CREDITS.md) for full CC0, CC-BY 3.0, MIT, Zlib, and OFL provenance for every integrated model, HDRI, texture, sound, and font.
