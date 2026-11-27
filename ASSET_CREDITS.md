# Kestrel Run — Asset Credits & License Register

**Last updated:** `2026-11-27` (Unified Art Style Pass: *Sunlit Graphic Motorsport*)
**Policy:** Every external asset integrated into Kestrel Run is 100% free and open-licensed (**CC0 1.0 Universal Public Domain**, **CC-BY 3.0**, **MIT**, **Apache-2.0**, **Zlib**, or **SIL Open Font License 1.1** for fonts). No commercial, pirated, or franchise-ripped assets are used.

---

## 1. 3D Vehicle Models (Kenney CC0)

All playable and AI cars come from the **Kenney Car Kit 3.1** and are generic designs, not replicas of real branded cars. Each GLB is normalized inside `CarVisualRoot` (`scaleFactor` to ~4.5–4.9 m, `yawCorrectionRad`, centered X/Z, `minY = 0`), and its `wheel-*` nodes are rigged by `src/vehicle/WheelRig.js`. Body paint is recolored at runtime by `src/vehicle/CarBuilder.js`, which rewrites the model's palette cells in the shared `colormap.png`; the geometry is unmodified. Each car is about 2,000–2,500 triangles.

| Asset Key | Title & Creator | Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `kenney-race-future`, `kenney-race`, `kenney-sedan-sports`, `kenney-hatchback-sports`, `kenney-truck`, `kenney-suv` | **Car Kit 3.1** by **Kenney** | `https://kenney.nl/assets/car-kit` | CC0 1.0 | `public/assets/models/vehicles/{race-future,race,sedan-sports,hatchback-sports,truck,suv}.glb` + `Textures/colormap.png` (pack `License.txt` copied alongside) | Playable cars and AI rivals: **Vantor X**, **Pinwheel F**, **Grenadine RS**, **Kiwi Turbo**, **Bramble 4x4**, **Moraine Sport** |
| `car-sedan`, `car-suv`, `car-taxi`, `car-hatchback`, `car-sports-sedan`, `car-van` | **Kenney Car Kit** | `https://kenney.nl` / `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/cars/{sedan,suv-luxury,taxi,hatchback,sports-sedan,van}.gltf` | Parked Town Vehicles *(harmonized coastal paints, `#182B45` smoked glass, `#15181F` tires)* |

---

## 2. 3D Architecture, Foliage, Crops, Marine & Racing Props (CC0 1.0 Public Domain)

All newly sourced Quaternius assets in the Unified Art Style Pass were downloaded directly from official `quaternius.com` / `quaternius.itch.io` distributions and verified via pack `License.txt` (**CC0 1.0 Universal Public Domain**).

| Asset Keys | Creator & Pack | Official Source URL | License | Local Path | Use |
|---|---|---|---|---|---|
| `q-bldg-balcony2`, `q-bldg-columns2`, `q-bldg-gable2`, `q-bldg-shop2`, `q-bldg-wide2`, `q-bldg-balcony3`, `q-bldg-slim3`, `q-bldg-center4`, `q-cottage-gable1`, `q-cottage-round1` | **Quaternius** (*Modular Buildings Pack*) | `https://quaternius.com` | CC0 1.0 | `public/assets/models/town/q-{bldg-*,cottage-*}.glb` | Harbor Town Coastal Architecture & Greenvale Cottages |
| `q-barn`, `q-silo` | **Quaternius** (*Farm Buildings Pack*) | `https://quaternius.itch.io/lowpoly-farm-buildings` (`https://quaternius.com`) | CC0 1.0 | `public/assets/models/nature/q-{barn,silo}.glb` | Greenvale Countryside Timber Barns & Grain Silos |
| `q-windmill`, `q-gazebo`, `q-market-1`, `q-market-2`, `q-crate` | **Quaternius** (*Medieval Village MegaKit* / *Village & Market Props*) | `https://quaternius.itch.io/medieval-village-megakit` (`https://quaternius.com`) | CC0 1.0 | `public/assets/models/town/q-{windmill,gazebo,market-1,market-2,crate}.glb` | Animated Countryside Windmills, Park Gazebos, Waterfront Market Stalls & Dock Crates |
| `q-streetlight-single`, `q-streetlight-double` | **Quaternius** (*Modular Street Pack*) | `https://quaternius.itch.io/lowpoly-modular-street` (`https://quaternius.com`) | CC0 1.0 | `public/assets/models/town/q-streetlight-{single,double}.glb` | Harbor Town & Greenvale Single- & Double-Arm Streetlights (`#1E293B` dark iron) |
| `q-oak-1`, `q-oak-2`, `q-oak-autumn`, `q-birch-1`, `q-pine-1`, `q-pine-2`, `q-willow`, `q-dead-tree`, `q-palm-1`, `q-palm-2`, `q-bush-1`, `q-bush-berries`, `q-flowers`, `q-grass-1`, `q-grass-2`, `q-rock-1`, `q-rock-4`, `q-rock-6`, `q-rock-moss`, `q-wood-log`, `q-cactus-1`, `q-cactus-2`, `q-cactus-flower`, `q-agave` | **Quaternius** (*Ultimate Nature Pack*) | `https://quaternius.itch.io/150-lowpoly-nature-models` (`https://quaternius.com`) | CC0 1.0 | `public/assets/models/nature/q-*.glb` | Woodlands, Weeping Willows, Wind-Swaying 3D Grass, Stratified Redrock Boulders (`q-rock-1/4/6`), Mossy Rocks, Fallen Logs, Palms, Cacti & Canyon Deadwood |
| `q-wheat` | **Quaternius** (*Crops Pack*) | `https://quaternius.com` | CC0 1.0 | `public/assets/models/nature/q-wheat.glb` | Golden Countryside Farmstead Wheat Fields |
| `q-sailboat`, `q-cruiseship`, `q-tallship`, `q-boat-row` | **Quaternius** (*Ships Pack*) | `https://quaternius.com` | CC0 1.0 | `public/assets/models/town/q-{sailboat,cruiseship,tallship,boat-row}.glb` | Buoyant Harbor Marina Sailboats, Skiffs, Cruiser & Tall Ship |
| `fountain` | **Kenney** (*Starter Kit City Builder*) | `https://kenney.nl` / `https://github.com/KenneyNL/Starter-Kit-City-Builder` | CC0 1.0 | `public/assets/models/kit-city/fountain.glb` | Harbor Town Finish Plaza Animated Fountain |
| `flag`, `cloud` | **Kenney** (*Starter Kit 3D Platformer*) | `https://kenney.nl` / `https://github.com/KenneyNL/Starter-Kit-3D-Platformer` | CC0 1.0 | `public/assets/models/kit-platformer/*.glb` | Trackside Flags & Drifting 3D Sky Cumulus Clouds |
| `library-large`, `tower`, `ferris-wheel` | **Kenney** | `https://kenney.nl` / `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/town/{library-large,tower,ferris-wheel}.gltf` | Harbor Civic Hall, Coastal Lighthouse & Spinning Fair Ferris Wheel *(coastal limestone tint pass)* |
| `tractor`, `barrel` | **Kenney** | `https://kenney.nl` / `https://github.com/pmndrs/market-assets/tree/main/files/models/` | CC0 1.0 | `public/assets/models/{nature,racing}/{tractor,barrel}.gltf` | Farm Tractors & Trackside Pit Props |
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

## 5. Typography, UI Icons & Libraries

| Asset | Creator / License | Local Path / Package |
|---|---|---|
| **Russo One** & **Barlow Condensed** | Google Fonts — SIL Open Font License 1.1 | `public/assets/fonts/*.woff2` |
| **Unified Vector UI Iconography** | Project-original inline SVG (`24×24`, `2px` stroke) | `src/ui/icons.js`, `index.html` |
| **Three.js** + local **DRACO WASM Decoder** | MIT / Apache-2.0 | `three`, `public/draco/*` |
| **pmndrs/postprocessing** | Zlib License | `postprocessing` |
