# HORIZON — Asset Credits & License Register

**Last updated:** `2026-11-25` (Complete Game Polish & Next-Gen Visual Overhaul)
**Policy:** Every external asset integrated into HORIZON is 100% free and open-licensed (**CC0 1.0 Universal Public Domain**, **CC-BY 3.0**, **MIT**, or **SIL Open Font License 1.1** for fonts). No commercial, pirated, or franchise-ripped assets are used.

---

## 1. 3D Vehicle Models (Poly Pizza CC-BY & Kenney CC0)

All playable and AI supercar/coupe/4x4 GLB models are normalized inside `CarVisualRoot` (`yawCorrectionRad`, true metric automotive proportions, centered X/Z, `minY = 0.00 m`, dynamically rigged wheels via `src/vehicle/WheelRig.js`, and opaque Clearcoat paint atlases via `src/vehicle/CarBuilder.js`).

| Asset Key | Title & Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `supercar-v12` | **CAR Model** by **Ignition Labs** | `https://poly.pizza/m/5zUWP5UsLg-` | CC-BY 3.0 | `public/assets/models/supercars/supercar-v12.glb` | Playable **Apex V12** Supercar + AI Rival |
| `supercar-rx` | **Mazda RX-7** by **IvOfficial** | `https://poly.pizza/m/SnIoWlh7S2` | CC-BY 3.0 | `public/assets/models/supercars/supercar-rx.glb` | Playable **Kuro RX** Street Coupe + AI Rival |
| `supercar-muscle` | **2015 Dodge Challenger** by **Grzybek** | `https://poly.pizza/m/1jB8I4t5w4` | CC-BY 3.0 | `public/assets/models/supercars/supercar-muscle.glb` | Playable **Titan V8** Muscle GT + AI Rival |
| `supercar-wedge` | **Ferrari F40** by **PuKkBuMXDD** | `https://poly.pizza/m/RTwim9bhNd` | CC-BY 3.0 | `public/assets/models/supercars/supercar-wedge.glb` | Playable **Veloce F40** Supercar + AI Rival |
| `supercar-gtr` | **Nissan GTR** by **David Sirera** | `https://poly.pizza/m/a_HKCtYAv2W` | CC-BY 3.0 | `public/assets/models/supercars/supercar-gtr.glb` | Playable **Spectre GT-R** Hyper + AI Rival |
| `vehicle-pickup` | **Mitsubishi L200** by **Muhammad Reyhan** | `https://poly.pizza/m/4qjS9tFhsJg` | CC-BY 3.0 | `public/assets/models/supercars/vehicle-pickup.glb` | Playable **Atlas 4x4** Pickup Truck |
| `vehicle-suv` | **Range Rover** by **IvOfficial** | `https://poly.pizza/m/8zk4o6nALW` | CC-BY 3.0 | `public/assets/models/supercars/vehicle-suv.glb` | Playable **Nomad V8 SUV** |
| `vehicle-buggy` | **Buggy** by **Nick Slough** | `https://poly.pizza/m/eZ_13w7qZh7` | CC-BY 3.0 | `public/assets/models/supercars/vehicle-buggy.glb` | Playable **Dune Raid** Off-Road Buggy |
| `car-sedan`, `car-suv`, `car-taxi`, `car-hatchback`, `car-sports-sedan`, `car-van` | **Kenney Car Kit** | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/cars/{sedan,suv-luxury,taxi,hatchback,sports-sedan,van}.gltf` | Parked Town Vehicles |

---

## 2. 3D Architecture, Foliage, Crops, Marine & Racing Props (CC0 1.0 Public Domain)

| Asset Keys | Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `q-bldg-balcony2`, `q-bldg-columns2`, `q-bldg-gable2`, `q-bldg-shop2`, `q-bldg-wide2`, `q-bldg-balcony3`, `q-bldg-slim3`, `q-bldg-center4`, `q-cottage-gable1`, `q-cottage-round1` | **Quaternius** (*Ultimate Modular Buildings Pack*) | `https://quaternius.com` / `https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/buildings_pack_3` | CC0 1.0 | `public/assets/models/town/q-*.glb` | Harbor Town Coastal Architecture & Countryside Cottages |
| `q-windmill`, `q-gazebo`, `q-market-1`, `q-market-2`, `q-crate` | **Quaternius** (*Village & Market Props Pack*) | `https://quaternius.com` / `https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/medieval_village_pack` | CC0 1.0 | `public/assets/models/town/q-{windmill,gazebo,market-1,market-2,crate}.glb` | Animated Countryside Windmills, Park Gazebos, Waterfront Market Stalls & Dock Crates |
| `q-streetlight-double` | **Quaternius** (*Ultimate Street Pack*) | `https://quaternius.com` / `https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/street_pack` | CC0 1.0 | `public/assets/models/town/q-streetlight-double.glb` | Harbor Town Boulevard Double-Arm Streetlights |
| `q-oak-1`, `q-oak-2`, `q-oak-autumn`, `q-birch-1`, `q-pine-1`, `q-pine-2`, `q-willow`, `q-dead-tree`, `q-palm-1`, `q-palm-2`, `q-bush-1`, `q-bush-berries`, `q-flowers`, `q-grass-1`, `q-grass-2`, `q-rock-moss`, `q-wood-log`, `q-cactus-1`, `q-cactus-2`, `q-cactus-flower`, `q-agave` | **Quaternius** (*Ultimate Nature Pack*) | `https://quaternius.com` / `https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/nature_pack` | CC0 1.0 | `public/assets/models/nature/q-*.glb` | Woodlands, Weeping Willows, Wind-Swaying 3D Grass Tufts, Mossy Boulders, Fallen Logs, Palms, Cacti & Canyon Deadwood |
| `q-wheat` | **Quaternius** (*Ultimate Crops Pack*) | `https://quaternius.com` / `https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/crops_pack` | CC0 1.0 | `public/assets/models/nature/q-wheat.glb` | Golden Countryside Farmstead Wheat Fields |
| `q-sailboat`, `q-cruiseship`, `q-tallship`, `q-boat-row` | **Quaternius** (*Ships Pack*) | `https://quaternius.com` / `https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/ships_pack` | CC0 1.0 | `public/assets/models/town/q-{sailboat,cruiseship,tallship,boat-row}.glb` | Buoyant Harbor Marina Sailboats, Skiffs, Cruiser & Tall Ship |
| `racing-tents`, `track-tents` | **Kenney** | `https://github.com/KenneyNL/Starter-Kit-Racing` | CC0 1.0 | `public/assets/models/kit-racing/*.glb` | Paddock Tents & Racing Props |
| `fountain` | **Kenney** | `https://github.com/KenneyNL/Starter-Kit-City-Builder` | CC0 1.0 | `public/assets/models/kit-city/fountain.glb` | Harbor Town Finish Plaza Animated Fountain |
| `flag`, `cloud` | **Kenney** | `https://github.com/KenneyNL/Starter-Kit-3D-Platformer` | CC0 1.0 | `public/assets/models/kit-platformer/*.glb` | Trackside Flags & Drifting 3D Sky Cumulus Clouds |
| `library-large`, `tower`, `ferris-wheel`, `house-3`, `house-5` | **Kenney** | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/town/*.gltf` | Town Civic Hall, Coastal Lighthouse, Spinning Festival Ferris Wheel & Rural Houses |
| `tractor`, `rock-large`, `rock-small`, `stone-large`, `barrel` | **Kenney** | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/{nature,racing}/*.gltf` | Farm Tractors, Canyon Boulders, Sandstone Arches & Pit Props |
| `bench` | **Sara Vieira** (via pmndrs) | `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/town/bench.gltf` | Promenade & Sidewalk Benches |
| `wind-turbine` | **CreativeTrio** (via pmndrs) | `https://github.com/pmndrs/market-assets/tree/main/files/models/wind-turbine` | CC0 1.0 | `public/assets/models/nature/wind-turbine.gltf` | Animated Ridge Wind Turbines |

---

## 3. HDRI Skies & PBR Surface Textures (CC0 1.0 Public Domain / MIT)

| Asset Key | Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `studio_showroom.hdr` | **Poly Haven** (`studio_small_09`, 1K) | `https://polyhaven.com/a/studio_small_09` | CC0 1.0 | `public/assets/hdri/studio_showroom.hdr` | Main Menu & Garage Automotive Studio Softbox IBL |
| `countryside_sky.hdr` | **Poly Haven** (`kloofendal_48d_partly_cloudy_puresky`, 2K) | `https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky` | CC0 1.0 | `public/assets/hdri/countryside_sky.hdr` | Greenvale Circuit Sunny Sky & PMREM IBL |
| `town_sky.hdr` | **Poly Haven** (`rustig_koppie_puresky`, 2K) | `https://polyhaven.com/a/rustig_koppie_puresky` | CC0 1.0 | `public/assets/hdri/town_sky.hdr` | Harbor Town Sprint Crisp Coastal Blue Sky & PMREM IBL |
| `desert_sky.hdr` | **Poly Haven** (`kloppenheim_06_puresky`, 2K) | `https://polyhaven.com/a/kloppenheim_06_puresky` | CC0 1.0 | `public/assets/hdri/desert_sky.hdr` | Redrock Canyon GP Golden-Hour Sky & PMREM IBL |
| `asphalt_{diff,nor,rough}` | **Poly Haven** (`asphalt_track`, 1K) | `https://polyhaven.com/a/asphalt_track` | CC0 1.0 | `public/assets/textures/asphalt_*.jpg` | Seamless Motorsport Track Asphalt Surface |
| `grass_{diff,nor,rough}` | **ambientCG** (`Grass004`, 1K) | `https://ambientcg.com/view?id=Grass004` | CC0 1.0 | `public/assets/textures/grass_*.jpg` | Lush Countryside Meadow Terrain & Shoulders |
| `sand_{diff,nor,rough}` | **Poly Haven** (`sandstone_cracks`, 1K) | `https://polyhaven.com/a/sandstone_cracks` | CC0 1.0 | `public/assets/textures/sand_*.jpg` | Redrock Canyon Desert Sandstone Terrain & Shoulders |
| `rock_{diff,nor,rough}` | **Poly Haven** (`rock_face`, 1K) | `https://polyhaven.com/a/rock_face` | CC0 1.0 | `public/assets/textures/rock_*.jpg` | 3D Mountain Massifs, Tri-Planar Cliff Slopes & Stone Arches |
| `concrete_{diff,nor,rough}` | **Poly Haven** (`concrete_pavement_02`, 1K) | `https://polyhaven.com/a/concrete_pavement_02` | CC0 1.0 | `public/assets/textures/concrete_*.jpg` | Town Granite Sidewalks, Planters & Showroom Studio Floor |
| `cobble_{diff,nor,rough}` | **Poly Haven** (`brick_pavement_02`, 1K) | `https://polyhaven.com/a/brick_pavement_02` | CC0 1.0 | `public/assets/textures/cobble_*.jpg` | Harbor Town Cobblestone Plazas & Waterfront Promenade |
| `water_nor.jpg` | **Three.js Examples** (`waternormals.jpg`) | `https://github.com/mrdoob/three.js/blob/dev/examples/textures/waternormals.jpg` | MIT | `public/assets/textures/water_nor.jpg` | Dual-Rippling Coastal Harbor Bay & Plaza Fountain Water |

---

## 4. Audio Samples & Sprites (CC0 1.0 Public Domain)

| Asset Key | Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `engine.ogg`, `engine-high.ogg`, `skid.ogg`, `impact.ogg` | **Kenney** | `https://github.com/KenneyNL/Starter-Kit-Racing` | CC0 1.0 | `public/assets/audio/*.ogg` | RPM-Crossfaded Engine, Drift Skid, Collision SFX |
| `ambience.ogg`, `ui-click.ogg`, `ui-confirm.ogg`, `ui-hover.ogg`, `gear-shift.ogg`, `curb-rumble.ogg` | **Kenney** | `https://github.com/KenneyNL/Starter-Kit-City-Builder` | CC0 1.0 | `public/assets/audio/*.ogg` | Wind Bed, UI Feedback, Gear Shift & Curb Rumble SFX |
| `checkpoint.ogg`, `nitro-burst.ogg` | **Kenney** | `https://github.com/KenneyNL/Starter-Kit-3D-Platformer` | CC0 1.0 | `public/assets/audio/{checkpoint,nitro-burst}.ogg` | Sector/Lap Chime & Nitro Ignition Punch |
| `smoke.png`, `blob_shadow.png`, `particle.png` | **Kenney** | `https://github.com/KenneyNL/Starter-Kit-Racing` & `Starter-Kit-3D-Platformer` | CC0 1.0 | `public/assets/sprites/*.png` | Tire Smoke, Car Contact Shadow, Particles |

---

## 5. Typography & Libraries

| Asset | Creator / License | Local Path / Package |
|---|---|---|
| **Russo One** & **Barlow Condensed** | Google Fonts — SIL Open Font License 1.1 | `public/assets/fonts/*.woff2` |
| **Three.js** + local **DRACO WASM Decoder** | MIT / Apache-2.0 | `three`, `public/draco/*` |
| **pmndrs/postprocessing** | Zlib License | `postprocessing` |
