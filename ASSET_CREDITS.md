# HORIZON — Asset Credits & License Register

**Last updated:** `2026-11-23` (Full Overhaul Release)
**Policy:** Every external asset integrated into HORIZON is 100% free and open-licensed (**CC0 1.0 Universal Public Domain** or **SIL Open Font License 1.1** for fonts). No commercial, pirated, or franchise-ripped assets are used.

---

## 1. 3D Vehicle Models (Poly Pizza CC-BY / CC0 & Kenney CC0)

All playable and AI supercar/coupe GLB models are normalized strictly inside `CarVisualRoot` (`yawCorrectionRad: Math.PI`, metric scale, centered X/Z, `minY = 0.00 m`, dynamically rigged wheels via `src/vehicle/WheelRig.js`).

| Asset Key | Title & Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `supercar-v12` | **CAR Model** by **Ignition Labs** | `https://poly.pizza/m/5zUWP5UsLg-` | CC-BY 3.0 | `public/assets/models/supercars/supercar-v12.glb` | Playable **Apex V12** Supercar + AI Rival |
| `supercar-rx` | **Mazda RX-7** by **IvOfficial** | `https://poly.pizza/m/SnIoWlh7S2` | CC-BY 3.0 | `public/assets/models/supercars/supercar-rx.glb` | Playable **Kuro RX** Street Coupe + AI Rival |
| `supercar-muscle` | **2015 Dodge Challenger** by **Grzybek** | `https://poly.pizza/m/1jB8I4t5w4` | CC-BY 3.0 | `public/assets/models/supercars/supercar-muscle.glb` | Playable **Titan V8** Muscle GT + AI Rival |
| `supercar-wedge` | **Ferrari F40** by **PuKkBuMXDD** | `https://poly.pizza/m/RTwim9bhNd` | CC-BY 3.0 | `public/assets/models/supercars/supercar-wedge.glb` | Playable **Veloce F40** Supercar + AI Rival |
| `supercar-gtr` | **Nissan GTR** by **David Sirera** | `https://poly.pizza/m/a_HKCtYAv2W` | CC-BY 3.0 | `public/assets/models/supercars/supercar-gtr.glb` | Playable **Spectre GT-R** Hyper + AI Rival |
| `supercar-quaternius` | **Sports Car** by **Quaternius** | `https://poly.pizza/m/1mkmFkAz5v` | CC0 1.0 | `public/assets/models/supercars/supercar-quaternius.glb` | Stylized Sports Car Reserve |
| `vehicle-pickup` | **Mitsubishi L200** by **Muhammad Reyhan** | `https://poly.pizza/m/4qjS9tFhsJg` | CC-BY 3.0 | `public/assets/models/supercars/vehicle-pickup.glb` | Playable **Atlas 4x4** Pickup Truck |
| `vehicle-suv` | **Range Rover** by **IvOfficial** | `https://poly.pizza/m/8zk4o6nALW` | CC-BY 3.0 | `public/assets/models/supercars/vehicle-suv.glb` | Playable **Nomad V8 SUV** |
| `vehicle-buggy` | **Buggy** by **Nick Slough** | `https://poly.pizza/m/eZ_13w7qZh7` | CC-BY 3.0 | `public/assets/models/supercars/vehicle-buggy.glb` | Playable **Dune Raid** Off-Road Buggy |
| `car-sedan`, `car-suv`, `car-taxi` | Kenney Car Kit | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/cars/{sedan,suv-luxury,taxi}.gltf` | Parked Town Vehicles |

---

## 2. 3D Environment, Town & Racing Props (CC0 1.0 Public Domain)

| Asset Keys | Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `track-finish`, `racing-tents`, `track-tents`, `forest-cluster` | Kenney | `https://github.com/KenneyNL/Starter-Kit-Racing` | CC0 1.0 | `public/assets/models/kit-racing/*.glb` | Start/Finish Gantry, Paddock Tents, Forests |
| `building-a..d`, `building-garage`, `fountain`, `trees-cluster`, `trees-tall`, `lightposts` | Kenney | `https://github.com/KenneyNL/Starter-Kit-City-Builder` | CC0 1.0 | `public/assets/models/kit-city/*.glb` | Small-Town Buildings, Plaza Fountain, Trees |
| `flag`, `cloud` | Kenney | `https://github.com/KenneyNL/Starter-Kit-3D-Platformer` | CC0 1.0 | `public/assets/models/kit-platformer/*.glb` | Track Flags, Sky Clouds |
| `house-3`, `house-4`, `house-5`, `house-6`, `house-7`, `house-18` | Kenney | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/town/house-*.gltf` | Suburban & Alpine Houses |
| `tree-big`, `tree-small`, `rock-large`, `rock-small`, `stone-large`, `barrel` | Kenney | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/{nature,racing}/*.gltf` | Countryside Trees, Alpine Cliffs, Track Props |
| `tree-pine`, `bench` | Sara Vieira (via pmndrs) | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/{nature/low-poly-tree,town/bench}.gltf` | Stylized Pines & Town Benches |
| `wind-turbine` | CreativeTrio (via pmndrs) | `https://github.com/pmndrs/market-assets/tree/main/files/models/wind-turbine` | CC0 1.0 | `public/assets/models/nature/wind-turbine.gltf` | Animated Ridge Landmarks |

---

## 3. HDRI Skies & PBR Surface Textures (CC0 1.0 Public Domain)

| Asset Key | Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `countryside_sky.hdr` | Poly Haven (`citrus_orchard_road_puresky`, 2K) | `https://polyhaven.com/a/citrus_orchard_road_puresky` | CC0 1.0 | `public/assets/hdri/countryside_sky.hdr` | Greenvale Circuit Sky & PMREM IBL |
| `town_sky.hdr` | Poly Haven (`kloofendal_48d_partly_cloudy_puresky`, 2K) | `https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky` | CC0 1.0 | `public/assets/hdri/town_sky.hdr` | Harbor Town Sprint & Garage IBL |
| `mountain_sky.hdr` | Poly Haven (`drakensberg_solitary_mountain_puresky`, 2K) | `https://polyhaven.com/a/drakensberg_solitary_mountain_puresky` | CC0 1.0 | `public/assets/hdri/mountain_sky.hdr` | Pine Ridge Pass Sky & PMREM IBL |
| `asphalt_{diff,nor,rough}` | Poly Haven (`asphalt_02`, 1K) | `https://polyhaven.com/a/asphalt_02` | CC0 1.0 | `public/assets/textures/asphalt_*.jpg` | PBR Track Asphalt Surface |
| `grass_{diff,nor,rough}` | Poly Haven (`aerial_grass_rock`, 1K) | `https://polyhaven.com/a/aerial_grass_rock` | CC0 1.0 | `public/assets/textures/grass_*.jpg` | Carved Heightfield Terrain Detail |
| `rock_{diff,nor,rough}` | Poly Haven (`rock_face`, 1K) | `https://polyhaven.com/a/rock_face` | CC0 1.0 | `public/assets/textures/rock_*.jpg` | Mountain & Slope Rock Texture |
| `concrete_{diff,nor,rough}` | Poly Haven (`concrete_floor_02`, 1K) | `https://polyhaven.com/a/concrete_floor_02` | CC0 1.0 | `public/assets/textures/concrete_*.jpg` | Town Sidewalks, Shoulders & Garage Floor |

---

## 4. Audio Samples & Sprites (CC0 1.0 Public Domain)

| Asset Key | Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `engine.ogg`, `engine-high.ogg`, `skid.ogg`, `impact.ogg` | Kenney | `https://github.com/KenneyNL/Starter-Kit-Racing` | CC0 1.0 | `public/assets/audio/*.ogg` | RPM-Crossfaded Engine, Drift Skid, Collision SFX |
| `ambience.ogg`, `ui-click.ogg`, `ui-confirm.ogg`, `ui-hover.ogg` | Kenney | `https://github.com/KenneyNL/Starter-Kit-City-Builder` | CC0 1.0 | `public/assets/audio/*.ogg` | Wind Bed & UI Feedback Sounds |
| `checkpoint.ogg` | Kenney | `https://github.com/KenneyNL/Starter-Kit-3D-Platformer` | CC0 1.0 | `public/assets/audio/checkpoint.ogg` | Sector & Lap Chime |
| `smoke.png`, `blob_shadow.png`, `particle.png` | Kenney | `https://github.com/KenneyNL/Starter-Kit-Racing` & `Starter-Kit-3D-Platformer` | CC0 1.0 | `public/assets/sprites/*.png` | Tire Smoke, Car Contact Shadow, Particles |

---

## 5. Typography & Libraries

| Asset | Creator / License | Local Path / Package |
|---|---|---|
| **Russo One** & **Barlow Condensed** | Google Fonts — SIL Open Font License 1.1 | `public/assets/fonts/*.woff2` |
| **Three.js** + local **DRACO WASM Decoder** | MIT / Apache-2.0 | `three`, `public/draco/*` |
| **pmndrs/postprocessing** | Zlib License | `postprocessing` |
