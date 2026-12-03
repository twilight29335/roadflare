# Roadflare — Repeatable Test & Performance Verification Report

**Latest Verification Date:** `2026-12-04` (6-Phase Polish & Unity 6 URP Prep Complete)  
**Historical Baselines Preserved:** `2026-11-27` (Unified Art Style Pass) & `2026-11-28` / `2026-12-02` (Sections 1–5)  
**Project Version:** `1.1.0` (Single Unified Graphics Profile)  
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

---

## 5. Gameplay, Feel & Performance Improvement Pass — Before / After (`2026-11-28`, paused)

Status: improvements 1–4 done; 5–9 not done (see `docs/process/IMPROVEMENT_PASS_HANDOFF.md`). Raw data: `docs/process/improvement-pass-data/`.

### 5.1 Browser (headless Chrome over CDP on `TEST-PC-01`'s RX 6600, fresh profile per run, reference bot driving, frame rate uncapped)

Baseline = `master` at `5be04ef`; After = branch `game-improvements` at the end of improvement 2. Tool: `tools/browser-qa/matrix.mjs`.

| Track & viewport | Shader programs compiled mid-race | Worst render call in race | Frames with the car not moving |
|---|---:|---:|---:|
| Greenvale 1366×768 | `70 → 0` | `3,315 → 176 ms` | `70.7% → 0%` |
| Harbor 1366×768 | `72 → 0` | `3,208 → 170 ms` | `66.3% → 0%` |
| Redrock 1366×768 | `57 → 0` | `2,585 → 251 ms` | `77.1% → 0.2%` |
| Greenvale 1920×1080 | `70 → 0` | `4,020 → 243 ms` | `81.3% → 0%` |
| Harbor 1920×1080 | `72 → 0` | `3,639 → 180 ms` | `75.2% → 0%` |
| Redrock 1920×1080 | `57 → 0` | `2,691 → 142 ms` | `76.8% → 0%` |

- Draw calls unchanged (Harbor `188–189 → 162–165` avg, `249 → 214` max; others within ±10). Uncapped FPS is within run-to-run noise (±30% between identical runs), so no FPS change is claimed. 0 console errors in all 12 runs.
- Live on-screen FPS at the user's ~100 Hz display was not re-measured: the in-app Browser pane was hidden for most of the session. The 100 Hz / 144 Hz behaviour of improvement 1 is covered by `tests/renderInterpolation.test.js`.

### 5.2 Headless race simulation (`npm run sim`, 9 races, reference bot in an Apex V12)

| Track | Difficulty | Fastest AI time (s) | Bot finishing place | Distinct car contacts | AI barrier hits |
|---|---|---|---|---|---|
| Greenvale | rookie | 106.22 → 105.03 | 1 → 1 | 1 → 3 | 4 → 2 |
| Greenvale | pro | 100.27 → 97.93 | 2 → 2 | 3 → 7 | 10 → 1 |
| Greenvale | ace | 99.25 → 95.22 | 2 → 4 | 3 → 5 | 19 → 3 |
| Harbor | rookie | 46.03 → 45.17 | 1 → 1 | 7 → 7 | 4 → 6 |
| Harbor | pro | 44.23 → 42.27 | 2 → 1 | 11 → 9 | 14 → 5 |
| Harbor | ace | 41.88 → 39.95 | 2 → 2 | 10 → 12 | 17 → 13 |
| Redrock | rookie | 79.03 → 78.57 | 1 → 1 | 8 → 6 | 10 → 4 |
| Redrock | pro | 73.67 → 71.90 | 1 → 1 | 10 → 7 | 9 → 3 |
| Redrock | ace | 73.30 → 68.73 | 3 → 3 | 7 → 11 | 20 → 4 |

- AI barrier hits `107 → 41` (−62%); distinct contacts `60 → 67` (nose-to-tail touches that used to clip through now register); every difficulty step ≥ `2.3 s` on every track (Pro vs Ace was ~`1 s`, Ace slower than Pro on Greenvale).
- Handling stats (after improvement 7, `2026-12-02`): 100→0 km/h braking now spans `8.6 m` (Dune Raid) / `8.7 m` (Veloce Strada) to `11.1 m` (Atlas 4x4), and 90% steering response spans `167 ms` (Kuro RX, Dune Raid) to `217 ms` (Atlas 4x4). Total AI barrier hits across the 9 races: `39` (down from `107` baseline; `<= 53` guard passes).

### 5.3 Automated suite (`2026-12-02`)

| Check | Result |
|---|---|
| `npx vitest run` | `12` files: `74` passed, `0` skipped |
| `npm run build` | clean (`0` errors) |

---

## 6. 6-Phase Polish & Unity 6 URP Prep Final QA (`2026-12-04`)

### 6.1 Browser GPU & Frame-Time Comparison (`1366×768`, Headless Chrome on `RX 6600` via `tools/browser-qa/run.mjs`)

| Track | Phase 5 Before FPS / Avg / p95 | Phase 5 After FPS / Avg / p95 | Max GPU Render Call | Max Draw Calls | Avg Triangles | Console Errors |
|---|---|---|---|---:|---:|---:|
| **Greenvale Circuit** | `99.9 FPS` / `10.01 ms` / `10.1 ms` | **`99.7 FPS` / `10.03 ms` / `10.1 ms`** | `24.2 → 19.7 ms` | `196 → 195` | `1183K → 1180K` | `0` |
| **Harbor Town Sprint** | `69.3 FPS` / `14.42 ms` / `20.1 ms` | **`99.9 FPS` / `10.01 ms` / `10.1 ms`** | `19 → 5 ms` | `200 → 173` | `1167K → 1041K` | `0` |
| **Redrock Canyon GP** | `99.4 FPS` / `10.06 ms` / `10.1 ms` | **`100.0 FPS` / `10.00 ms` / `10.1 ms`** | `20.8 → 4.3 ms` | `147 → 145` | `867K → 865K` | `0` |

### 6.2 Stability, 10× Restart Memory & Automated Gate (`TEST-PC-01`)

- **10× Consecutive Race Restarts + Rapid Double-Launch + Blur/Resize (`1366×768`):** `renderer.info.memory` remained flat at `geometries: 220, textures: 74` across all `10/10` `Greenvale Circuit` runs, blur auto-paused cleanly (`PAUSED`), overlapping double-launch completed cleanly (`RACE`), and `consoleErrors: 0`.
- **`npm run lint`:** `72` JS/MJS files checked (`src/`, `tools/`, `tests/`), `0` violations.
- **`npx vitest run`:** **`17` test files, `100` passed, `0` skipped**.
- **`npm run sim`:** All `8` cars preserve exact handling telemetry (`apex-v12` `246 km/h`, `1.02s` 0–100, `9.1 m` braking) and all `9` AI races (`Rookie`/`Pro`/`Ace` across 3 tracks) pass cleanly.
- **`npm run build` + Prod Leak Scan:** Built cleanly (`53` modules); `PROD_DEBUG_LEAKS: 0` (`__ROADFLARE__`, `export-synth-audio`, `export-unity-assets`, `export-unity-data` absent from `dist/assets/*.js`).

| New tests | `tests/renderInterpolation.test.js` (4), `tests/aiBalance.test.js` (3), `tests/cameraShake.test.js` (4, re-enabled), `tests/researchFeatures.test.js` (6), 3 box-collision tests in `tests/coreSystems.test.js` |
