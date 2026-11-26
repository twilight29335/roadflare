# HORIZON — Repeatable Test & Performance Verification Report

**Date:** `2026-11-27`  
**Phase:** Unified Art Style Pass (*Sunlit Graphic Motorsport*, Phases 1–6)  
**Project Version:** `1.0.0` (Single Unified Graphics Profile)  
**Test Machine Label:** `TEST-PC-01`

---

## 1. Test Machine & Environment Specifications (`TEST-PC-01`)

All hardware, browser, and runtime metrics below were measured directly on `TEST-PC-01` (`AGENT_RULES.md` §8):

| Specification | Measured Value on `TEST-PC-01` |
|---|---|
| **Test Machine ID** | `TEST-PC-01` |
| **CPU** | `AMD Ryzen 5 5600X 6-Core Processor` (`6` physical cores / `12` logical processors) |
| **GPU / WebGL Renderer** | `ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)` |
| **System RAM** | `15.89 GB` (`16 GB` physical RAM) |
| **Operating System** | `Microsoft Windows 11 Enterprise` (`10.0.26200`, Build `26200`) |
| **Node.js / Vite / Vitest** | Node.js `v24.15.0` / Vite `v6.4.6` / Vitest `v5.1.1` / Three.js `^0.170.0` |
| **Browser Binary** | `Google Chrome` (`C:\Program Files\Google\Chrome\Application\chrome.exe`, hardware WebGL enabled via CDP) |
| **Target Viewports Tested** | `1920×1080` (`16:9` Full HD), `1366×768` (`16:9` laptop baseline), and `844×390` (`mobile: true, dpr 1.5` Chrome emulation) |
| **Pixel Ratio Cap** | `Math.min(window.devicePixelRatio || 1, 1.5)` (`GRAPHICS_PROFILE.maxPixelRatio = 1.5`) |

---

## 2. Live Hardware WebGL Render & Performance Benchmark (`AGENT_RULES.md` §9 & Unified Art Pass Budgets)

Measured via `renderer.info` (`render.calls`, `render.triangles`, `memory.geometries`, `memory.textures`) and a `90`-frame `requestAnimationFrame` ring sampler inside live hardware-accelerated Chrome WebGL (`TEST-PC-01`, `RX 6600` D3D11) across the Showroom Pavilion, all 3 spline tracks, and emulated `844×390` touch mobile (PostFX SMAA/Bloom/Vignette active; real mobile hardware FPS unmeasured locally):

| Scene & Viewport | Draw Calls (`renderer.info.render.calls`) | Budget / Cap | Active Triangles | GPU Memory (`geos` / `texs`) | Measured Frame Rate & Timing | Console / Shader Errors | Status |
|---|---:|---|---:|---|---|---:|---|
| **Showroom Pavilion (`1920×1080`)** | **`49`** | `<= 250` Target | `28,023` | `38` / `40` | **`96 FPS`** (`10.47 ms` avg / `11.10 ms` p95) | `0` | **PASS** |
| **Greenvale Circuit — Start Grid (`1920×1080`)** | **`166`** *(down from `220`)* | `<= 250` Target | `1,284,770` *(down from `1.54M`)* | `182` / `67` | **`96 FPS`** (`10.43 ms` avg / `11.10 ms` p95) | `0` | **PASS** |
| **Greenvale Circuit — Active Race (`1366×768`)** | **`110`** | `<= 250` Target | `1,155,553` | `206` / `74` | **`96 FPS`** (`10.39 ms` avg / `11.00 ms` p95) | `0` | **PASS** |
| **Harbor Town Sprint — Boulevard (`1920×1080`)** | **`107`** | `<= 250` Target | `1,650,474` | `221` / `92` | **`95 FPS`** (`10.48 ms` avg / `11.10 ms` p95) | `0` | **PASS** |
| **Harbor Town — Results Orbit (`1920×1080`)** | **`207`** *(down from `306`)* | **`<= 220` Mandatory Cap** | `1,754,107` | `247` / `92` | **`95 FPS`** (`10.51 ms` avg / `11.00 ms` p95) | `0` | **PASS** |
| **Redrock Canyon GP — Canyon / Arches (`1920×1080`)** | **`84`** | `<= 250` Target | `734,055` | `163` / `102` | **`95 FPS`** (`10.50 ms` avg / `11.10 ms` p95) | `0` | **PASS** |
| **Mobile Landscape Emulated (`844×390`, `dpr 1.5`)** | **`209`** *(down from `271`)* | `<= 250` Target | `1,299,334` *(down from `1.48M`)* | `194` / `102` | **`95 FPS`** (`10.51 ms` avg / `11.10 ms` p95 on `TEST-PC-01`) | `0` | **PASS** |

- **Surface PBR Texture Storage (`public/assets/textures/*.jpg`):** Downsampled & softly de-noised to `<= 1K` cap (`19` JPEG files totaling **`3,796.2 KB`**, down `77.5%` from `16,909.6 KB` baseline).
- **Playable Vehicle Triangle Cap (`<= 16,000` tris):** All `8` playable `.glb` models comply with zero exceptions (`4,323` to `14,772` tris; `Nomad V8 SUV` reduced `31,418 -> 13,416` tris, `Kuro RX` reduced `19,720 -> 9,184` tris).
- **Bundle Footprint (`vite build`):** Total `dist/` static release size is **`33.96 MB`** (including assets, HDRIs, audio, fonts, DRACO WASM); core JS+CSS payload is `54.83 kB` HTML + `55.58 kB` CSS + `159.48 kB` PostFX + `387.89 kB` app JS + `557.14 kB` Three.js (`~294 kB` total JS+CSS+HTML gzip).

---

## 3. 6-Car Grid AI Pace & Difficulty Balance Verification

Full-length 6-car races simulated at `60 Hz` fixed timestep across all 3 tracks, vehicle classes (`Apex V12` Supercar, `Atlas 4x4` Heavy Pickup, `Dune Raid` Buggy), and difficulty tiers (`Rookie`, `Pro`, `Ace`):

| Track | Format & Gold Target | Player Vehicle & AI Tier | Player Finish Rank & Time | Closest AI Rival Time | Pack Spread (P1 → P6) | Result |
|---|---|---|---|---|---|---|
| **Greenvale Circuit** | `3 Laps` (`5,733 m`), Gold `<= 115s` | `Apex V12` vs `Pro` | `#1` — **`97.50 s`** (`32.18 s` best lap) | `Elena Rossi` — **`100.4 s`** (`+2.9 s`) | `11.9 s` | **PASS** |
| **Greenvale Circuit** | `3 Laps` (`5,733 m`), Gold `<= 115s` | `Apex V12` vs `Ace` | `#1` — **`97.28 s`** (`32.18 s` best lap) | `Elena Rossi` — **`98.5 s`** (`+1.2 s`) | `10.8 s` | **PASS** |
| **Greenvale Circuit** | `3 Laps` (`5,733 m`), Gold `<= 115s` | `Atlas 4x4` vs `Pro` | `#1` — **`108.42 s`** (`35.88 s` best lap) | `Marcus Vance` — **`109.6 s`** (`+1.2 s`) | `7.3 s` | **PASS** |
| **Harbor Town Sprint** | `Point-to-Point` (`2,456 m`), Gold `<= 48s` | `Apex V12` vs `Pro` | `#1` — **`41.10 s`** | `Elena Rossi` — **`42.4 s`** (`+1.3 s`) | `5.8 s` | **PASS** |
| **Harbor Town Sprint** | `Point-to-Point` (`2,456 m`), Gold `<= 48s` | `Apex V12` vs `Ace` | `#1` — **`40.75 s`** | `Elena Rossi` — **`41.1 s`** (`+0.4 s`) | `3.7 s` | **PASS** |
| **Harbor Town Sprint** | `Point-to-Point` (`2,456 m`), Gold `<= 48s` | `Atlas 4x4` vs `Pro` | `#1` — **`45.42 s`** | `Elena Rossi` — **`45.7 s`** (`+0.3 s`) | `4.0 s` | **PASS** |
| **Redrock Canyon GP** | `2 Laps` (`4,128 m`), Gold `<= 88s` | `Apex V12` vs `Pro` | `#1` — **`71.30 s`** (`35.30 s` best lap) | `Elena Rossi` — **`73.7 s`** (`+2.4 s`) | `10.4 s` | **PASS** |
| **Redrock Canyon GP** | `2 Laps` (`4,128 m`), Gold `<= 88s` | `Apex V12` vs `Ace` | `#1` — **`71.30 s`** (`35.30 s` best lap) | `Elena Rossi` — **`72.2 s`** (`+0.9 s`) | `5.1 s` | **PASS** |
| **Redrock Canyon GP** | `2 Laps` (`4,128 m`), Gold `<= 88s` | `Dune Raid` vs `Rookie` | `#1` — **`75.55 s`** (`36.40 s` best lap) | `Elena Rossi` — **`83.2 s`** (`+7.7 s`) | `14.7 s` | **PASS** |

---

## 4. Automated Unit, Regression & Production Bundle Matrix

| Suite / Check | Command | Result |
|---|---|---|
| **Vitest Automated Suite (`6` files, `35` tests)** | `npx vitest run` | **`35 / 35` PASSED** (`assetIntegrity` w/ unused-asset & emoji hygiene guards, `roadSampler`, `coreSystems`, `uiUxPolish`, `trackSampler`, `polishVerification`) |
| **Production Bundle (`vite build`)** | `npm run build` | **`46` modules transformed in `1.72 s`**, `0` errors, `0` warnings (`33.96 MB` `dist/`) |
| **Compile-Time `?debug` Production Exclusion (`AGENT_RULES.md` §6.2)** | Scan `dist/assets/*.js` for `HORIZON DEV ?debug`, `__HORIZON__`, `horizon-debug-overlay` | **`PROD_DEBUG_LEAKS: 0`** (`0` occurrences in production bundle) |
| **Multi-Viewport Live Chrome UI/UX & Style Verification (`1920×1080`, `1366×768`, `844×390`)** | Chrome Stable (`D3D11` WebGL) | **PASS** — `0` console errors across `23` captured views, consistent vector SVG icons (`2px` stroke), `2px` graphic mobile touch plates with color accent bars, unified car wheels & satin/painted materials |
| **Playable Vehicle Mesh & Rig Audit (`8` cars)** | Vertex-weld & GLB audit | All `8` cars grounded (`minY = 0.000 m`, `-Z` forward), `4` spin + `4` steer wheel pivots, **all `<= 14,772` tris (`<= 16,000` cap)** with zero exceptions |
