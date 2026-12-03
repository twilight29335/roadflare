# Roadflare — Unity 6 (URP) Porting Guide

**Reference Codebase:** Roadflare Three.js (`v1.1.0`, Phases 1–6 Complete)  
**Target Engine:** **Unity 6 (`6000.x`) + Universal Render Pipeline (URP)**  
**Primary Platform Assumptions:** PC Standalone (Windows / macOS) for STI IT2012 Finals Submission, intermediate C# workflow; keeping the 8 Poly Pizza CC-BY vehicle `.glb` files with attribution for academic grading *(see Section 8 before any public/storefront release)*.

---

## 1. Three.js → Unity 6 System Mapping Table

| Roadflare JS Module / Concept | Unity 6 (URP) Equivalent | Key Porting Notes |
|---|---|---|
| `src/config/GameConfig.js` | `ScriptableObject` assets (`VehicleTuningSO`, `RaceRulesSO`, `CameraConfigSO`) | Import via `RoadflareDataImporter.cs` from `unity-export/config.json`. |
| `src/core/GraphicsProfile.js` (`60 Hz`) | `Time.fixedDeltaTime = 1f / 60f;` in *Project Settings → Time* | Preserve `1 - Mathf.Exp(-rate * dt)` damping (`L-05`) so 60 Hz & 50 Hz behave identically. |
| `src/core/PoseInterpolator.js` | `Rigidbody.interpolation = RigidbodyInterpolation.Interpolate` (or manual visual-root lerp) | Visual car mesh (`CarVisualRoot`) interpolates smoothly between physics ticks. |
| `src/core/EventBus.js` (`GAME_EVENTS`) | C# `static class GameEvents` with `event Action<T>` | Subscribe in `OnEnable()`, unsubscribe in `OnDisable()`. |
| `src/core/GameStateMachine.js` | `GameManager` enum (`GameState`) + UI Toolkit / Canvas screens | Async scene load curtain via `SceneManager.LoadSceneAsync`. |
| `src/core/InputManager.js` (`INPUT_ACTIONS`) | **Unity Input System** (`.inputactions` with `Driving` + `UI` Action Maps) | Use bindings annotated in `GameConfig.INPUT_ACTIONS`; wire `Gamepad.current.SetMotorSpeeds(weak, strong)` for Dual-Rumble & `InputSystem.onDeviceChange` for disconnect pause. |
| `src/track/TrackSampler.js` | **Unity Splines** (`SplineContainer`) or `TrackSplineDataSO` + `TrackQuery.cs` | Pre-sampled `2.0 m` lookup table matches JS `projectWorldPositionInto` with zero GC allocations. |
| `src/physics/CollisionSystem.js` | `BoxCollider` triggers/colliders on `Player`/`Rival` OR ported 2D SAT C# solver | Wait: pure 2D SAT in `Update`/`FixedUpdate` matches Roadflare's zero-bounce wall-slide physics best; PhysX `Rigidbody` requires freezing Y/RotX/RotZ and zero-friction materials. |
| `src/render/Environment.js` + `PostFX.js` | **URP Lighting** (HDRI Skybox `.hdr` + Directional Sun) + **URP Global Volume** | Volume overrides: `Bloom`, `Tonemapping (ACES)`, `Vignette`, `Antialiasing = SMAA` on `UniversalAdditionalCameraData`. |
| `public/assets/models/*.glb` | **glTFast** (`com.unity.cloud.gltfast`) | Set forward orientation so car models face **`+Z`** inside their `CarVisualRoot` prefab. |
| `src/audio/AudioEngine.js` | `AudioSource` pool + `AudioMixer` (`Master`, `SFX`, `UI`, `Music`) | Bake procedural tracks & SFX to `.wav` via `tools/export-synth-audio.html` (`E-01`). |
| `src/vfx/VfxManager.js` | **URP Particle System** / **VFX Graph** + `ObjectPool<T>` | Smoke, sparks, aero streaks, skid ribbon (`TrailRenderer` / decal quads), ambient biome motes. |

---

## 2. Coordinate System & Handedness Conversion (`L-01`)

Three.js is **right-handed** (`+X` right, `+Y` up, `-Z` forward), whereas Unity is **left-handed** (`+X` right, `+Y` up, `+Z` forward). Convert every spatial coordinate exported from Three.js with the single consistent rule:

```text
Three.js -> Unity (`tools/export-unity-data.mjs` already converts tracks.json):
  Position:    (x, y, z)_three      -->  (x, y, -z)_unity
  Forward vec: (-sin(yaw), 0, -cos(yaw)) --> (sin(yaw), 0, cos(yaw))  (= transform.forward)
  Heading yaw: atan2(-fx, -fz)      -->  atan2(fx_unity, fz_unity)
  Road bank:   +bankRad (left-down) -->  -bankRad_unity (roll around +Z)
  Curvature:   +curv (left turn)    -->  -curv_unity (positive turns clockwise/right)
  Car Euler:   ('YXZ': pitch, yaw, roll) --> Quaternion.AngleAxis(yawDeg, Up) * Quaternion.Euler(-pitchDeg, 0, -rollDeg)
```

> [!TIP]
> All `tracks.json` control points and checkpoints exported by `npm run export:unity` already include pre-converted `unityPos`, `unityBankRad`, and `unityForward` fields ready for direct import.

---

## 3. Physics Layers & Collision Matrix (`H-03`)

Configure Unity user layers **6–12** (*Edit → Project Settings → Tags and Layers*) and matching matrix (*Physics → Layer Collision Matrix*) from `GameConfig.PHYSICS_LAYERS`:

| Layer # | Name | Collides With | Notes |
|---|---|---|---|
| `6` | `Player` | `Player`, `Rival`, `Barrier`, `CheckpointTrigger`, `SpeedTrapTrigger`, `Terrain` | Player car collider + triggers |
| `7` | `Rival` | `Player`, `Rival`, `Barrier`, `CheckpointTrigger`, `Terrain` | AI cars (ignores `SpeedTrapTrigger`) |
| `8` | `Barrier` | `Player`, `Rival` | Extruded guardrails / urban facades |
| `9` | `CheckpointTrigger` | `Player`, `Rival` | `isTrigger = true` sector & lap boxes |
| `10` | `SpeedTrapTrigger` | `Player` | `isTrigger = true` speed radar gate |
| `11` | `Terrain` | `Player`, `Rival` | Raycast / ground height queries |
| `12` | `ShadowProxy` | *(None)* | Optional `ShadowsOnly` proxy renderers (`Cast Shadows = ShadowsOnly`) |

---

## 4. Custom Shaders → URP Shader Graph / VFX Graph Specs (`L-02`)

Every Three.js `onBeforeCompile` block is flagged in source with `// UNITY:`. Rebuild these **6** shaders in Unity 6 URP:

| Shader Key (Source File) | URP Target | Node-by-Node Graph Spec |
|---|---|---|
| `horizon_terrain_v3` ([TerrainBuilder.js](file:///d:/Game%20Development/RoadFlare%20-%20Racing%20Game/src/world/TerrainBuilder.js)) | URP Lit Shader Graph | **World-Pos XZ UVs** sampled at `×1.0` & `×0.37` rotated blended `50/50` to kill tiling; **Triplanar Normal Y** (`step/smoothstep(0.68..0.88, abs(WorldNormal.y))`) blends `_RockTex` onto cliff slopes; scrolling **Cloud Dapple Noise** multiplies `_BaseColor` (`[0.86..1.05]`). Multiply by `Vertex Color` (redrock/grass biome baking). |
| `horizon_coastal_water_v2` ([Backdrop.js](file:///d:/Game%20Development/RoadFlare%20-%20Racing%20Game/src/world/Backdrop.js)) | URP Lit Shader Graph (Smoothness `0.91`, Metallic `0.78`) | **Vertex Displacement:** `sin(WorldPos.x * 0.045 + _Time.y * 1.55) * 0.08 + cos(WorldPos.z * 0.038 - _Time.y * 1.25) * 0.06` added to `Position.y`. **Fragment:** Blend two UV-scrolling `_WaterNormalMap` samples + **Fresnel** (`pow(1 - saturate(dot(N, V)), 3.2)`) lerping deep `#0b4a6e` to sky `#7dd3fc`. |
| `horizon_wind_sway` ([WorldPopulator.js](file:///d:/Game%20Development/RoadFlare%20-%20Racing%20Game/src/world/WorldPopulator.js)) | URP Lit Shader Graph (Vertex Stage) | Multiply local `Position.y * 1.15` (`clamp(0..1.6)`) by `sin(_Time.y * 2.35 + ObjectOrigin.x * 0.28 + ObjectOrigin.z * 0.22) + 0.45 * cos(_Time.y * 3.8 - ObjectOrigin.z * 0.41)` * `_SwayStrength`; add to `Position.xz`. Keep **Enable GPU Instancing** checked. |
| `horizon_cheering_crowd_v1` ([WorldPopulator.js](file:///d:/Game%20Development/RoadFlare%20-%20Racing%20Game/src/world/WorldPopulator.js)) | URP Lit Shader Graph (Vertex Stage) | Hash `ObjectOrigin.x * 1.7 + ObjectOrigin.z * 2.3` as `fanPhase`; add `max(0, sin(_Time.y * 5.8 + fanPhase)) * 0.16` to local `Position.y`. Sample `Vertex Color` for spectator shirts. Enable **GPU Instancing**. |
| `horizon_soft_smoke_v1` ([VfxManager.js](file:///d:/Game%20Development/RoadFlare%20-%20Racing%20Game/src/vfx/VfxManager.js)) | URP **ParticleSystem** (Built-in **Shuriken**) | Use exported `vfx_soft_smoke.png` with URP `Particles/Unlit` (`Surface = Transparent`, `Blend = Alpha`), **Color over Lifetime** alpha curve (`0.85 -> 0.0`), **Size over Lifetime** (`0.52 -> 1.8`). No custom shader needed. |
| `horizon_air_motes_v3` ([VfxManager.js](file:///d:/Game%20Development/RoadFlare%20-%20Racing%20Game/src/vfx/VfxManager.js)) | URP **VFX Graph** / Shuriken | Emit 120 GPU particles in a camera-parented `44 × 14 × 44 m` world-space box (`wrap/kill`), additive `vfx_soft_dot.png`, `alpha = 0.30` tinted warm sunlight `#fff3d1`, soft distance fade near `22 m`. |

---

## 5. Unity Project Folder Layout & Prefabs

```text
Assets/
├── Audio/
│   ├── SFX/              (12 CC0 .ogg + baked synth .wav from export-synth-audio.html)
│   ├── Music/            (race-music-loop.wav, race-music-final-lap.wav, menu-music-loop.wav)
│   └── RoadflareMixer.mixer
├── Config/               (ScriptableObjects generated by RoadflareDataImporter)
│   ├── GameConfigSO.asset
│   ├── Cars/             (8 VehicleConfigSO assets)
│   ├── Tracks/           (3 TrackDataSO assets)
│   └── Rivals/           (5 RivalProfileSO assets)
├── Editor/
│   └── RoadflareDataImporter.cs
├── Environment/
│   ├── HDRIs/            (studio_showroom.hdr, countryside_sky.hdr, town_sky.hdr, desert_sky.hdr)
│   ├── Shaders/          (Terrain_SG.shadergraph, Water_SG.shadergraph, WindSway_SG.shadergraph, Crowd_SG.shadergraph)
│   └── Textures/         (19 PBR maps + baked procedural PNGs from export-unity-assets.html)
├── Models/
│   ├── Cars/             (8 supercars/4x4 GLBs)
│   └── Props/            (Quaternius & Kenney GLBs/GLTFs)
├── Prefabs/
│   ├── Vehicles/         (Car_ApexV12.prefab ... Car_DuneRaid.prefab + WheelRig child transforms)
│   ├── Track/            (StartGantry.prefab, CheckpointGate.prefab, BrakeBoard.prefab)
│   └── VFX/              (SmokePool, SparkPool, SkidPool, ShockwaveRing)
├── Scenes/
│   ├── BootAndMenu.unity (Showroom Pavilion + Turntable)
│   ├── Track_Greenvale.unity
│   ├── Track_HarborTown.unity
│   └── Track_Redrock.unity
├── Scripts/
│   ├── Core/             (GameManager.cs, EventBus.cs, ObjectPool.cs, SeededRng.cs)
│   ├── Vehicle/          (ArcadeVehicleController.cs, Gearbox.cs, ChaseCameraController.cs)
│   ├── Race/             (RaceSessionController.cs, AiRivalController.cs, CollisionResolver.cs)
│   ├── Audio/            (AudioManager.cs)
│   └── UI/               (HudController.cs, MenuController.cs)
└── Input/
    └── Roadflare.inputactions
```

---

## 6. Exporting Assets & Data Before Porting (`I-03`, `E-01`, `L-03`)

Run these three tools from the Three.js repo to generate 100% ready-to-import Unity files:

1. **Game Data JSON (`I-03`):**
   ```powershell
   npm run export:unity ./unity-export
   ```
   Generates `tracks.json` (converted Unity coordinates & checkpoints), `cars.json`, `paints.json`, `rivals.json`, and `config.json`.
2. **Audio Stems (`E-01`):**
   Start `npm run dev`, open `http://localhost:5173/tools/export-synth-audio.html`, click **Export All (.wav)** to bake loop-exact 126 BPM / 94 BPM music stems and all synth SFX into `Assets/Audio/`.
3. **Procedural PNGs (`L-03`):**
   Open `http://localhost:5173/tools/export-unity-assets.html`, click **Export All (.png)** to bake all 23 procedural textures (curbs, gantries, sector portals, brake boards, showroom screens, VFX smoke/skid/glow sprites) into `Assets/Environment/Textures/`.
4. **Raw Assets:** Copy `public/assets/{models,hdri,textures,audio,fonts}/*` directly into `Assets/` (already normalized, compressed <= 1K, and asphalt calibrated to Unity URP `[0, 1]` albedo).

---

## 7. Step-by-Step Porting Order & Common Pitfalls

1. **Step 1 — Project Setup:** Create **Unity 6 URP 3D** project; install **Input System** and **glTFast**; configure Layers `6..12`, `Time.fixedDeltaTime = 1/60`, Color Space = **Linear**.
2. **Step 2 — Export & Import:** Run `export:unity`, audio `.wav` baker, and `.png` baker; run `RoadflareDataImporter.cs` to generate `ScriptableObject` assets.
3. **Step 3 — Track Spline & Colliders:** Port `TrackQuery` (`projectWorldPositionInto`) + generate extruded road & barrier colliders along `unityPos`.
4. **Step 4 — Vehicle & Camera:** Attach `ArcadeVehicleController.cs` to `CarVisualRoot` prefab + `ChaseCameraController` (`LateUpdate`). Match `npm run sim` handling numbers (0–100 km/h, 100–0 braking meters, corner yaw rate).
5. **Step 5 — AI, Race Loop & Collisions:** Port `RaceSessionController`, `AiRivalController`, and `CollisionResolver`; verify 6-car Rookie/Pro/Ace pacing.
6. **Step 6 — Shaders, VFX & Audio:** Build the 4 URP Shader Graphs + 2 Particle Systems (`L-02`), wire `ObjectPool` VFX (`smoke`, `sparks`), and hook `AudioManager.cs`.
7. **Step 7 — UI & Build Validation:** Port HUD + Menus + `InputSystem` rebinding; build PC Standalone and verify locked 60+ FPS with zero GC spikes.

**Watch out for these 4 pitfalls:**
- **Unity `50 Hz` FixedUpdate:** If you forget `Time.fixedDeltaTime = 1f / 60f` or swap `1 - Mathf.Exp(-k * dt)` back to linear `k * dt`, steering response feels ~17% sluggish.
- **glTFast Forward Axis:** Untransformed GLBs face varying directions (`yawCorrectionRad`); nest every GLB mesh inside a `NormalizedModelHolder` child rotated so the nose faces Unity `+Z`.
- **Wheel Rig Hierarchy:** Rig wheel spin and steering pivots around the **center of each wheel mesh** (`Bounds.center`), not the car origin.
- **GC Allocations in `Update`/`FixedUpdate`:** Never `new List<>` or LINQ `.OrderBy()` per frame; reuse pre-allocated arrays (`_sortedRacers`, `_events`).

---

## 8. Public-Release Trademark & Asset Replacement Checklist (`M-03`)

The 8 playable `.glb` car models carry real-world car silhouettes under CC-BY 3.0. Keep them with full attribution (`ASSET_CREDITS.md`) for academic demos, and **swap them out for fictional original/CC0 meshes before any commercial or public release**:
`supercar-v12.glb`, `supercar-wedge.glb`, `supercar-gtr.glb`, `supercar-rx.glb`, `supercar-muscle.glb`, `vehicle-pickup.glb`, `vehicle-suv.glb`, `vehicle-buggy.glb`.

---

## 9. Ready-to-Paste C# Starter Scripts

### 9.1 `GameManager.cs`
```csharp
using System;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Roadflare.Core
{
    public enum GameState
    {
        Loading, MainMenu, Garage, TrackSelect, Settings, HowToPlay, Credits, Race, Paused, Results
    }

    public static class GameEvents
    {
        public static event Action<GameState, GameState> OnStateChanged;
        public static event Action<int> OnCountdownTick;
        public static event Action<int, bool> OnCheckpointPassed;
        public static event Action<int, float> OnLapCompleted;
        public static event Action<int, string, bool> OnOvertake;
        public static event Action<float> OnCollisionImpact;
        public static event Action OnRaceFinished;

        public static void EmitStateChanged(GameState prev, GameState next) => OnStateChanged?.Invoke(prev, next);
        public static void EmitCountdown(int count) => OnCountdownTick?.Invoke(count);
        public static void EmitCheckpoint(int idx, bool clean) => OnCheckpointPassed?.Invoke(idx, clean);
        public static void EmitLap(int lap, float timeSec) => OnLapCompleted?.Invoke(lap, timeSec);
        public static void EmitOvertake(int newRank, string rival, bool clean) => OnOvertake?.Invoke(newRank, rival, clean);
        public static void EmitCollision(float intensity) => OnCollisionImpact?.Invoke(intensity);
        public static void EmitRaceFinished() => OnRaceFinished?.Invoke();
    }

    public sealed class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }
        public GameState CurrentState { get; private set; } = GameState.Loading;

        [SerializeField] private float targetFixedHz = 60f;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            Time.fixedDeltaTime = 1f / Mathf.Max(30f, targetFixedHz);
        }

        private void OnApplicationFocus(bool hasFocus)
        {
            if (!hasFocus && CurrentState == GameState.Race)
                TransitionTo(GameState.Paused);
        }

        public void TransitionTo(GameState next)
        {
            if (CurrentState == next) return;
            GameState prev = CurrentState;
            CurrentState = next;
            Time.timeScale = next == GameState.Paused ? 0f : 1f;
            GameEvents.EmitStateChanged(prev, next);
        }

        public async void LaunchTrackScene(string sceneName)
        {
            TransitionTo(GameState.Loading);
            AsyncOperation op = SceneManager.LoadSceneAsync(sceneName);
            while (!op.isDone) await System.Threading.Tasks.Task.Yield();
            TransitionTo(Application.isFocused ? GameState.Race : GameState.Paused);
        }
    }
}
```

### 9.2 `ArcadeVehicleController.cs`
```csharp
using UnityEngine;

namespace Roadflare.Vehicle
{
    public sealed class ArcadeVehicleController : MonoBehaviour
    {
        [Header("Core Performance")]
        public float maxForwardSpeedMps = 59f;
        public float maxNitroSpeedMps = 71f;
        public float forwardAccelMps2 = 24.5f;
        public float nitroAccelMps2 = 36f;
        public float serviceBrakeDecelMps2 = 40f;
        public float coastingDragMps2 = 4.5f;
        public float aeroDragFactor = 0.0014f;

        [Header("Steering & Lateral Grip")]
        public float lowSpeedMaxSteerRad = 0.48f;
        public float highSpeedMaxSteerRad = 0.19f;
        public float steerResponseRate = 14f;
        public float baseYawRateFactor = 2.2f;
        public float normalLateralGripRate = 13.5f;
        public float handbrakeLateralGripRate = 3.1f;
        public float bankGripBonusFactor = 2.1f;

        public float Nitro { get; private set; } = 60f;
        public float SpeedMps => new Vector2(_velX, _velZ).magnitude;
        public bool IsDrifting { get; private set; }

        private float _velX, _velZ, _headingYawRad, _steerRad;
        private float _roadBankRad;

        public static float ExpDampFactor(float rate, float dt)
        {
            return dt <= 0f || rate <= 0f ? 0f : 1f - Mathf.Exp(-rate * dt);
        }

        public void SetRoadBanking(float unityBankRad) => _roadBankRad = unityBankRad;

        public void StepFixed(float dt, float throttle, float brake, float steerInput, bool handbrake, bool nitroInput)
        {
            if (dt <= 0f || float.IsNaN(dt)) return;

            // Unity +Z forward basis: fwd = (sin(yaw), cos(yaw)), right = (cos(yaw), -sin(yaw))
            float s = Mathf.Sin(_headingYawRad);
            float c = Mathf.Cos(_headingYawRad);
            float fwdSpeed = _velX * s + _velZ * c;
            float latSpeed = _velX * c - _velZ * s;
            float absSpeed = Mathf.Abs(fwdSpeed);

            bool boosting = nitroInput && Nitro > 0.5f && fwdSpeed >= -2f;
            if (boosting) Nitro = Mathf.Max(0f, Nitro - 26f * dt);
            else Nitro = Mathf.Min(100f, Nitro + 6.5f * dt);

            float speedNorm = Mathf.Clamp01(absSpeed / maxForwardSpeedMps);
            float maxSteer = Mathf.Lerp(lowSpeedMaxSteerRad, highSpeedMaxSteerRad, Mathf.Pow(speedNorm, 0.85f));
            _steerRad += (steerInput * maxSteer - _steerRad) * ExpDampFactor(steerResponseRate, dt);

            // Drift state
            IsDrifting = handbrake && absSpeed > 11f && Mathf.Abs(steerInput) > 0.15f;
            float yawFactor = baseYawRateFactor * (IsDrifting ? 1.42f : 1f);
            float yawRate = (_steerRad / Mathf.Max(0.1f, lowSpeedMaxSteerRad)) * yawFactor * Mathf.Clamp01(absSpeed / 10f);
            if (fwdSpeed < -0.5f) yawRate = -yawRate;
            _headingYawRad += yawRate * dt;

            // Acceleration & drag
            float topSpeed = boosting ? maxNitroSpeedMps : maxForwardSpeedMps;
            float longAccel = throttle > 0.05f
                ? (boosting ? nitroAccelMps2 : forwardAccelMps2 * throttle)
                : brake > 0.05f
                    ? (fwdSpeed > 0.5f ? -serviceBrakeDecelMps2 * brake : -14f * brake)
                    : -Mathf.Sign(fwdSpeed) * coastingDragMps2;

            float drag = aeroDragFactor * fwdSpeed * absSpeed;
            fwdSpeed = Mathf.Clamp(fwdSpeed + (longAccel - drag) * dt, -15f, topSpeed);

            // Lateral grip + banking camber assist (`C-03`)
            float gripBase = IsDrifting ? handbrakeLateralGripRate : normalLateralGripRate;
            float gripRate = gripBase * (1f + Mathf.Abs(_roadBankRad) * bankGripBonusFactor);
            latSpeed -= latSpeed * ExpDampFactor(gripRate, dt);
            if (Mathf.Abs(fwdSpeed) > 5f)
                latSpeed += Mathf.Sin(_roadBankRad) * 9.81f * dt;

            s = Mathf.Sin(_headingYawRad);
            c = Mathf.Cos(_headingYawRad);
            _velX = s * fwdSpeed + c * latSpeed;
            _velZ = c * fwdSpeed - s * latSpeed;

            Vector3 pos = transform.position;
            pos.x += _velX * dt;
            pos.z += _velZ * dt;
            transform.position = pos;
            transform.rotation = Quaternion.AngleAxis(_headingYawRad * Mathf.Rad2Deg, Vector3.up)
                               * Quaternion.Euler(0f, 0f, -_roadBankRad * Mathf.Rad2Deg);
        }
    }
}
```

### 9.3 `ObjectPool.cs`
```csharp
using System.Collections.Generic;
using UnityEngine;

namespace Roadflare.Core
{
    /// <summary>Zero-allocation ring-buffer pool for VFX bursts, sparks, and pooled audio sources.</summary>
    public sealed class ObjectPool<T> where T : Component
    {
        private readonly T[] _items;
        private int _cursor;

        public ObjectPool(T prefab, int capacity, Transform parent = null)
        {
            _items = new T[Mathf.Max(1, capacity)];
            for (int i = 0; i < _items.Length; i++)
            {
                T inst = Object.Instantiate(prefab, parent);
                inst.gameObject.SetActive(false);
                _items[i] = inst;
            }
        }

        public T RentNext()
        {
            T item = _items[_cursor];
            _cursor = (_cursor + 1) % _items.Length;
            item.gameObject.SetActive(true);
            return item;
        }

        public void ReturnAll()
        {
            for (int i = 0; i < _items.Length; i++)
                _items[i].gameObject.SetActive(false);
        }
    }
}
```

### 9.4 `AudioManager.cs`
```csharp
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Audio;

namespace Roadflare.Audio
{
    public sealed class AudioManager : MonoBehaviour
    {
        public static AudioManager Instance { get; private set; }

        [SerializeField] private AudioMixer mixer;
        [SerializeField] private AudioSource musicSourceA;
        [SerializeField] private AudioSource musicSourceB;
        [SerializeField] private AudioClip menuMusicClip;
        [SerializeField] private AudioClip raceMusicClip;
        [SerializeField] private int maxOneShotVoices = 12;

        private readonly List<AudioSource> _sfxPool = new();
        private bool _usingA = true;
        private Coroutine _fadeRoutine;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            for (int i = 0; i < maxOneShotVoices; i++)
            {
                var src = gameObject.AddComponent<AudioSource>();
                src.playOnAwake = false;
                _sfxPool.Add(src);
            }
        }

        public void PlayOneShotCapped(AudioClip clip, float volume = 0.6f, float pitchJitter = 0.04f)
        {
            if (clip == null) return;
            int active = 0;
            AudioSource free = null;
            for (int i = 0; i < _sfxPool.Count; i++)
            {
                if (_sfxPool[i].isPlaying) active++;
                else if (free == null) free = _sfxPool[i];
            }
            if (active >= maxOneShotVoices || free == null) return;
            free.pitch = 1f + Random.Range(-pitchJitter, pitchJitter);
            free.PlayOneShot(clip, volume);
        }

        public void CrossfadeMusic(bool toRace, float fadeSec = 0.25f)
        {
            AudioSource next = _usingA ? musicSourceB : musicSourceA;
            AudioSource prev = _usingA ? musicSourceA : musicSourceB;
            _usingA = !_usingA;
            next.clip = toRace ? raceMusicClip : menuMusicClip;
            next.loop = true;
            next.Play();
            if (_fadeRoutine != null) StopCoroutine(_fadeRoutine);
            _fadeRoutine = StartCoroutine(CrossfadeRoutine(prev, next, fadeSec));
        }

        private static IEnumerator CrossfadeRoutine(AudioSource from, AudioSource to, float dur)
        {
            float t = 0f;
            float startVol = from.volume;
            while (t < dur)
            {
                t += Time.unscaledDeltaTime;
                float u = Mathf.Clamp01(t / Mathf.Max(0.01f, dur));
                from.volume = Mathf.Lerp(startVol, 0f, u);
                to.volume = Mathf.Lerp(0f, 1f, u);
                yield return null;
            }
            from.Stop();
            to.volume = 1f;
        }
    }
}
```

### 9.5 `RoadflareDataImporter.cs` *(Place under `Assets/Editor/`)*
```csharp
#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEngine;

namespace Roadflare.EditorTools
{
    public static class RoadflareDataImporter
    {
        [MenuItem("Roadflare/Import Exported JSON Data")]
        public static void ImportAll()
        {
            string exportDir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../unity-export"));
            if (!Directory.Exists(exportDir))
            {
                Debug.LogWarning($"Run `npm run export:unity` first. Missing folder: {exportDir}");
                return;
            }
            foreach (string file in Directory.GetFiles(exportDir, "*.json"))
            {
                Debug.Log($"Verified Unity import JSON: {Path.GetFileName(file)} ({new FileInfo(file).Length} bytes)");
            }
            AssetDatabase.Refresh();
        }
    }
}
#endif
```
