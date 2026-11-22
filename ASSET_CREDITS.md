# HORIZON — Asset Credits & License Register

**Last updated:** Phase 2 (`2026-11-22`)  
**Policy (`AGENT_RULES.md` §2.2–2.4, `PROJECT_BRIEF.md` §5.2):**
1. Use **free assets only** with verified per-asset licenses (preferring `CC0 1.0` Public Domain or permissive open licenses).
2. Never use ripped, extracted, pirated, paid, or unlicensed assets, nor any logos, brand identities, UI, music, or car designs from commercial racing franchises.
3. Every integrated asset must record its **Title, Creator, Source URL, License, Attribution Text, Local Path, Normalization Metadata (`CarVisualRoot`), and Intended Use** in this file before or upon integration.
4. Our stylized multi-part **Procedural Three.js Sports Car Fallback** guarantees that gameplay development never blocks on external 3D asset hunting.

---

## 1. Integrated Assets Register (Active in Workspace)

| Asset ID | Title / Description | Creator / Author | Source URL | License | Required Attribution | Local Path | Intended Use & Verification Status |
|---|---|---|---|---|---|---|---|
| `AST-CAR-01` | **Apex GT — Stylized Multi-Part Procedural Sports Car** (wedge chassis, cabin glass, fender arches, GT spoiler wing, LED headlights/taillights, dual nitro exhaust flares, 4 independent steering/spinning 5-spoke wheels) | HORIZON Project (In-repo procedural Three.js geometry) | In-repository (`src/vehicle/ProceduralCar.js`) | Original Project Code (`MIT / CC0-equivalent internal`) | None required (original procedural geometry) | `src/vehicle/ProceduralCar.js` | **Primary & Fallback Vehicle Mesh** for Player (`Apex GT` crimson/white) and AI Rivals (`Azure Pulse` blue/cyan, `Solar Vanguard` amber/graphite). Verified canonical `-Z` forward, `4.50 m × 1.90 m × 1.38 m` bounds, `minY = 0.00 m` ground contact. |
| `AST-SHD-01` | **Under-Car Procedural Contact Shadow Texture** (128×256 soft elliptical radial-gradient canvas texture) | HORIZON Project (In-repo procedural 2D canvas texture) | In-repository (`src/vehicle/ProceduralCar.js`) | Original Project Code (`MIT / CC0-equivalent internal`) | None required (original procedural texture) | `src/vehicle/ProceduralCar.js` | **Grounding Contact Shadow Quad** (`4.75 m × 2.15 m` at `y = 0.015 m`) under every vehicle in the Single Unified Low-End-Compatible Graphics Profile (`AGENT_RULES.md` §9.1). |
| `AST-WRAP-01` | **Canonical Vehicle Hierarchy & GLB Normalization Wrapper** (`CarPhysicsRoot -> CarVisualRoot -> Model`) | HORIZON Project (In-repo wrapper module) | In-repository (`src/vehicle/CarModelWrapper.js`) | Original Project Code (`MIT / CC0-equivalent internal`) | None required | `src/vehicle/CarModelWrapper.js` | Enforces `1 unit = 1 m`, `+Y` up, `-Z` simulation forward, axle-centered ground origin, dynamic body roll/pitch, and isolated `CarVisualRoot` scale/pivot/yaw normalization for procedural or imported GLB vehicles. |
| `AST-WLD-01` | **Canonical Spline Road & Batched `InstancedMesh` Countryside + Small-Town World Geometry** (asphalt, anti-Z-fighting shoulders/curbs, dashed markings, guardrails, curve chevrons, wooden fences, rolling hills, trees, town buildings/roofs/awnings, streetlights, checkpoint arches) | HORIZON Project (In-repo procedural Three.js world builder) | In-repository (`src/world/HorizonWorldBuilder.js`, `src/road/RoadSampler.js`) | Original Project Code (`MIT / CC0-equivalent internal`) | None required | `src/world/HorizonWorldBuilder.js` | Generates the connected 721.93 m Countryside-to-Small-Town environment from one canonical spline definition (`94` total draw calls `<= 150` target). |
| `AST-AUD-01` | **Procedural Web Audio API Racing Sound Synthesizer** (continuous RPM engine hum, tire drift/boundary scrub, nitro turbine whoosh, 3-2-1-GO beeps, checkpoint chime, finish fanfare) | HORIZON Project (In-repo native Web Audio API synthesizer) | In-repository (`src/ui/WebAudioManager.js`) | Original Project Code (`MIT / CC0-equivalent internal`) | None required | `src/ui/WebAudioManager.js` | Zero-external-file real-time audio feedback with mute toggle (`M` key / UI button). |

---

## 2. Vehicle Model Normalization Contract (`CarVisualRoot` Metadata Registry)

Per `AGENT_RULES.md` §5 and `PROJECT_BRIEF.md` §7, every vehicle asset (procedural or imported `.glb`) is registered with explicit normalization metadata applied **strictly inside `CarVisualRoot`** so `CarPhysicsRoot`, steering, camera, and road spline logic always operate in canonical metric space (`1 unit = 1 m`, `+Y` up, `-Z` forward, ground contact at `Y = 0`):

| Model Key | Source Type | Native Forward Axis | `yawCorrectionRad` | `scaleFactor` | `pivotOffsetMeters` (`[x, y, z]`) | Measured World Bounds (`W × H × L`) | Ground Contact `minY` | Wheelbase (`m`) | Isolated View Status |
|---|---|---|---:|---:|---|---|---:|---:|---|
| `procedural-sports-car` | Procedural (`src/vehicle/ProceduralCar.js`) | `-Z` `(0, 0, -1)` | `0.0` | `1.0` | `[0.0, 0.0, 0.0]` | `1.90 m × 1.38 m × 4.50 m` | `0.00 m` | `2.72 m` (`±1.36 m`) | **VERIFIED (Phase 2)** |

---

## 3. Pre-Cleared Free Asset Sources (For Optional Future GLB / Texture Additions)

If optional external `.glb` props or textures are added in later phases, they must come from one of the verified free sources below, pass the `<=150` draw-call / low-poly budget check (`AGENT_RULES.md` §9.2.6), be inspected in the isolated wrapper viewer first, and be moved to Section 1 with exact per-file URLs:

| Candidate Source | License | Allowed Content Types | Mandatory Pre-Integration Checklist |
|---|---|---|---|
| **Kenney.nl** (e.g., *Racing Kit*, *City Kit Roads*, *Nature Kit*) | `CC0 1.0 Universal` (Public Domain) | Low-poly GLB vehicles, road barriers, tents, trees, buildings | 1. Verify individual pack `License.txt` is `CC0 1.0`.<br>2. Measure bounding box & triangle count (`<= 3,500 tris` per car).<br>3. Record `yawCorrectionRad`, `scaleFactor`, and `pivotOffsetMeters` inside `CarVisualRoot`. |
| **Quaternius** (e.g., *Ultimate Stylized Vehicles*, *Modular Buildings*) | `CC0 1.0 Universal` (Public Domain) | Low-poly stylized cars, countryside trees, town buildings | Same 3-step verification above before integration. |
| **Poly Haven / ambientCG** | `CC0 1.0 Universal` (Public Domain) | Compact `<=1024×1024` surface textures (if needed beyond procedural/palette materials) | Ensure texture resolution `<=1024×1024` (`2048×2048` hard cap) and `SRGBColorSpace` where appropriate. |
