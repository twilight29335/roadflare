# HORIZON — Repeatable Test & Performance Verification Report

**Date:** `2026-11-25`  
**Phase:** Complete Game Improvement, Refinement, and Optimization  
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
| **Target Viewports Tested** | `1366×768` (`16:9` laptop baseline) and `1920×1080` (`16:9` Full HD) |
| **Pixel Ratio Cap** | `Math.min(window.devicePixelRatio || 1, 1.5)` (`GRAPHICS_PROFILE.maxPixelRatio = 1.5`) |

---

## 2. Live Hardware WebGL Render & Performance Benchmark (`AGENT_RULES.md` §9)

Measured via `renderer.info.render` and rolling `120`-frame timing ring buffer inside live hardware-accelerated Chrome WebGL across the Showroom Pavilion and all 3 full-scale spline tracks (6-car active grid + PostFX SMAA/Bloom/Vignette enabled):

| Scene & Viewport | Draw Calls (`renderer.info.render.calls`) | Hard Cap (`300`) / Target (`250`) | Active Triangles | Measured Frame Rate & Timing | Console / Shader Errors | Status |
|---|---:|---|---:|---:|---:|---|
| **Showroom Pavilion (`1366×768`)** | **`52–61`** | `<= 250` Target | `14.7k – 48.6k` | `100 FPS` (`10.0 ms` avg / `10.1 ms` p95) | `0` | **PASS** |
| **Greenvale Circuit — Active Racing (`1366×768`)** | **`212`** | `<= 250` Target | `1,957.1k` | `60–100 FPS` (`11.0–14.8 ms` avg / `17.3 ms` p95) | `0` | **PASS** |
| **Greenvale Circuit — Start Grid (`1920×1080`)** | **`224`** | `<= 250` Target | `2,006.4k` | `65–100 FPS` (`20.6 ms` p95 during load settle, `10.1 ms` steady) | `0` | **PASS** |
| **Harbor Town — Ridge Overlook (`1366×768` / `1920×1080`)** | **`269–279`** | `< 300` Hard Cap (down from `406`) | `2,293.7k` | `60–90 FPS` (`10.3–16.7 ms` avg / `13.8–17.9 ms` p95) | `0` | **PASS** |
| **Harbor Town — Waterfront Promenade (`1366×768`)** | **`144`** | `<= 250` Target | `3,325.7k` | `60–100 FPS` (`10.0–17.6 ms` avg / `18.5 ms` p95) | `0` | **PASS** |
| **Harbor Town — Civic Hall Finish Plaza (`1366×768`)** | **`147`** | `<= 250` Target | `3,168.4k` | `60–100 FPS` (`10.0–17.6 ms` avg / `18.5 ms` p95) | `0` | **PASS** |
| **Redrock Canyon GP — Main Straight (`1366×768`)** | **`210`** | `<= 250` Target | `1,829.5k` | `67–100 FPS` (`10.0–15.7 ms` avg / `17.3 ms` p95) | `0` | **PASS** |
| **Redrock Canyon GP — Natural Stone Arch (`1366×768` / `1920×1080`)** | **`100–109`** | `<= 250` Target | `1,732.3k` | `61–100 FPS` (`10.0–14.9 ms` avg) | `0` | **PASS** |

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
| **Vitest Automated Suite (`6` files, `34` tests)** | `npx vitest run` | **`34 / 34` PASSED** (`assetIntegrity`, `roadSampler`, `coreSystems`, `uiUxPolish`, `trackSampler`, `polishVerification`) |
| **Production Bundle (`vite build`)** | `npm run build` | **`45` modules transformed in `2.41 s`**, `0` errors, `0` warnings |
| **Compile-Time `?debug` Production Exclusion (`AGENT_RULES.md` §6.2)** | Scan `dist/assets/*.js` for `HORIZON DEV ?debug` & `__HORIZON__` | **`PROD_DEBUG_STRIPPED_OK: true`** (`0` occurrences in production bundle) |
| **Multi-Viewport Live Chrome UI/UX Verification (`1920×1080`, `1366×768`, `844×390`)** | Chrome Stable (`D3D11` WebGL) | **PASS** — Auto-focus & keyboard/gamepad navigation, live key rebinding, return-state stack (`Track Select ↔ Garage`, `Pause ↔ Settings`), `0` clipping on `1366×768` Cup Results & `844×390` touch HUD, `0` console/page errors |
| **Playable Vehicle Mesh & Rig Audit (`8` cars)** | `inspect_game.mjs` | All `8` cars grounded (`minY = 0.000 m`, `-Z` forward), `4` spin + `4` steer wheel pivots, consolidated to **`10–18` meshes/car** (down from `18–30`) |
