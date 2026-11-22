# HORIZON — Stylized 3D Arcade Racing Game

**Version:** `1.0.0` (Full Visual, Track, Vehicle, Audio & UI Overhaul)  
**Tech Stack:** Three.js (`^0.170`) + Vanilla JavaScript (ES Modules) + `postprocessing` (SMAA, Selective Bloom, Vignette, ACES Filmic) + Vite (`^6.0`) + Sample-Based Web Audio API  
**Working Title Notice:** `HORIZON` remains a provisional working title; rename before public commercial distribution to avoid trademark overlap.

---

## Quick Start

```powershell
npm install
npm run dev
```

- **Playable Game:** `http://localhost:5173/` (or active Vite port)
- **Dev Telemetry & Track Switcher:** append `?debug` during `npm run dev` (automatically stripped from production builds via `import.meta.env.DEV`)

```powershell
npm test       # Run Vitest unit & CC0 asset integrity suite
npm run build  # Emit optimized production bundle to dist/
npm run preview
```

---

## What's Inside

### 3 Full-Scale Spline Tracks (Zero Terrain Clipping)
Every track uses a single canonical 3D spline (`src/track/TrackSampler.js`) that drives PBR asphalt, red/white apex curbs, continuous Armco guardrails, bold chevron signs, motorsport start/finish gantries, a spline-carved heightfield terrain (`src/world/TerrainBuilder.js`), and the live SVG minimap:
1. **Greenvale Circuit** — 3-Lap rolling countryside circuit (~2.2 km/lap) with elevation crests, sweeping bends, paddock tents, and spinning wind turbines.
2. **Harbor Town Sprint** — Point-to-point run (~2.6 km) from rural overlook hills into bustling curbed small-town streets lined with buildings, lampposts, parked cars, and a Town Square fountain finish.
3. **Pine Ridge Pass** — Dramatic alpine mountain climb (~2.9 km, +56 m elevation gain) with switchback hairpins, towering pine forests, cliff outcrops, and a high-speed summit descent.

### Garage & 4 Playable Vehicles (CC0 Kenney Car Kit)
- **Apex GT** (GT Coupe) & **Strada RS** (Rally Hatch) unlocked from start
- **Veloce F1** (Track Special) unlocks on finishing Top 3 at Greenvale Circuit
- **Hyperion X** (Hypercar) unlocks on finishing Top 3 at Harbor Town Sprint
- Interactive 3D showroom turntable, 8 metallic clearcoat paint finishes, rigged steering/spinning wheels, dynamic glowing brake lights, and 6-speed automatic gearbox (`185–284 km/h` with Nitro & Slipstream drafting).

### 6-Car Grid, VFX, Audio & Racing UI
- **5 Named AI Rivals** following precomputed apex-clipping racing lines with overtaking, car-to-car collision physics, and Rookie / Pro / Ace difficulty tiers.
- **Pooled Zero-Allocation VFX:** tire smoke, asphalt drift skid marks, twin nitro exhaust flames, collision sparks, high-speed screen lines, and impact camera shake.
- **Sample-Based Web Audio:** RPM-crossfaded engine loops, drift tire squeal, collision impacts, ambience, UI sounds, and toggleable music.
- **Motorsport UI:** self-hosted *Russo One* & *Barlow Condensed* typography, radial SVG arc tachometer, live spline minimap, persistent `localStorage` progression (`SaveSystem`), and Settings (volume sliders, resolution scale, post-FX toggle).

---

## Controls

| Key | Action |
|---|---|
| `W / S` or `↑ / ↓` | Throttle / Brake & Reverse |
| `A / D` or `← / →` | Speed-Sensitive Steering |
| `Spacebar` | Handbrake Drift (builds Nitro) |
| `Left / Right Shift` | Nitro Boost |
| `C` | Cycle Camera (`Chase Near` / `Chase Far` / `Hood`) |
| `B` or `Q` | Look Back |
| `R` | Safe Track Reset |
| `P` or `Escape` | Pause / Resume |
| `M` | Toggle Mute |

See [ASSET_CREDITS.md](file:///d:/Game%20Development/Horizon%20-%20Racing%20Game/ASSET_CREDITS.md) for full CC0 & OFL provenance for every integrated model, HDRI, texture, sound, and font.
