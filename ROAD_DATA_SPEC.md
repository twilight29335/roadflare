# HORIZON — Canonical Road and Route Data Specification

## Purpose

Use one canonical road representation to prevent the visible road mesh, shoulder skirts, lane markings, collision boundaries, roadside props, AI path, checkpoints, race progress, and debug display from ever drifting out of sync.

## 1. Canonical coordinate conventions

- `1 world unit = 1 meter`.
- World up: `+Y` (`(0, 1, 0)`).
- Gameplay vehicle forward: local `-Z` (`(0, 0, -1)`).
- Road centerline points are ordered in the intended forward travel direction.
- Road width is measured perpendicular to the centerline in the horizontal/local road plane.
- Road data is authored once and sampled by a shared service. Downstream systems must not keep separate hand-authored copies of the road path.

## 2. Canonical `RoadDefinition`

A road is a spline centerline plus width, district styling, and minimal connectivity metadata. Example:

```js
const road = {
  id: "countryside-main-01",
  version: 1,
  centerline: [
    [0, 0, 0],
    [0, 0, -40],
    [12, 0.5, -85],
    [35, 1.0, -130]
  ],
  widthMeters: 10.0,
  shoulderWidthMeters: 1.25,
  boundaryOffsetMeters: 0.75,
  surfaceType: "asphalt",
  districtId: "countryside", // "countryside" | "small-town"
  isDrivable: true,
  connections: ["town-approach-01"]
};
```

The spline implementation may use `THREE.CatmullRomCurve3` (recommended: `'centripetal'` curve type to prevent self-intersecting loops on tight bends) or cubic Bezier segments. The curve definition remains the single source of truth. If width variation is needed later, introduce an explicit width profile into the schema rather than authoring separate geometry data.

## 3. Shared sampling API

Create one shared road sampler service:

```js
const samples = roadSampler.sample(roadDefinition, {
  spacingMeters: 1.5
});
```

Every sample must provide at least:

```js
{
  index,                 // integer sample index along the road/route
  u,                     // normalized arc-length parameter [0..1]
  position,              // THREE.Vector3 at the centerline
  tangent,               // normalized forward travel direction (Vector3)
  right,                 // normalized lateral right vector: normalize(cross(tangent, worldUp))
  up,                    // orthogonal local up vector: normalize(cross(right, tangent))
  distanceMeters,        // cumulative arc-length distance from road/route start
  curvature,             // signed horizontal curvature estimate (1/radius) for AI corner speed & prop spacing
  widthMeters,           // drivable asphalt width at this sample
  shoulderWidthMeters,   // shoulder/curb width per side
  districtId             // inherited district identifier ("countryside" | "small-town")
}
```

### Implementation requirements

- **Right-handed frame:** With world up `+Y` and travel forward along `tangent`, compute `right = normalize(cross(tangent, worldUp))` and `up = normalize(cross(right, tangent))`. Verify that `position + right * (widthMeters * 0.5)` lies on the right-hand side of the forward travel direction and `position - right * (widthMeters * 0.5)` lies on the left-hand side.
- **Arc-length spacing:** Measure sample spacing by actual arc length (`getPointAt(u)`), not raw spline parameter `t`, so sample density remains uniform on both long straights and tight bends.
- **Curvature estimation:** Compute approximate signed horizontal curvature at each sample from adjacent tangents (`deltaAngle / deltaDistance`) so AI rivals can anticipate braking zones and roadside props can adapt around sharp turns.
- **Caching & invalidation:** Cache sampled arrays by `road.id`, `road.version`, and `spacingMeters`. Incrementing `version` invalidates all cached samples and triggers regeneration of dependent geometry/data.

## 4. All derived systems use the same samples

### 4.1 Road surface mesh & anti-Z-fighting shoulders

- At each sample, compute left and right asphalt edges from `position ± right * (widthMeters / 2)`.
- Raise the road surface slightly above base ground terrain (e.g., `+0.03 m` vertical offset plus downward-sloped shoulder/curb skirts on both sides that tuck below ground level) so the road never Z-fights or shows floating gaps on gentle slopes.
- In `"countryside"` districts, generate gravel/grass shoulder skirts; in `"small-town"` districts, generate raised curb/sidewalk edge geometry from `shoulderWidthMeters`.
- Generate a continuous indexed `THREE.BufferGeometry` with arc-length UV coordinates (`v = distanceMeters / textureRepeatMeters`) and smooth normals.

### 4.2 Markings

- Generate dashed or solid centerlines, edge lines, and start/finish crosswalk bands from the same samples and `right` vectors.
- Offset markings slightly above the asphalt (`+0.008 m`) or use `polygonOffset` so markings remain crisp at all camera distances without flicker.

### 4.3 Forgiving boundary collision (slide response)

- Generate left and right collision boundary polylines at `± (widthMeters / 2 + boundaryOffsetMeters)`.
- Collision detection projects the vehicle position onto the nearest route/road segment and compares signed lateral distance against the allowed half-width (`widthMeters / 2 + boundaryOffsetMeters - carHalfWidth`).
- **Forgiving arcade slide response:** When a vehicle contacts the left or right boundary, clamp its lateral position back inside the boundary and **project its velocity vector onto the boundary tangent** (applying light friction proportional to impact angle) plus a gentle inward normal nudge. Scraping a barrier must never cause a dead stop, snagging, or violent spin-out.

### 4.4 Roadside placement (`InstancedMesh` friendly)

- Generate transform matrices (`position`, `rotation`, `scale`) for road-following props (guardrails, wooden countryside fences, reflective chevrons on high-curvature bends, town streetlights, trees, and buildings) directly from sample `position`, `right`, `tangent`, and `districtId`.
- Feed these transforms into shared `THREE.InstancedMesh` batches so rich roadside detail costs minimal draw calls.
- Enforce a minimum lateral clearance outside the collision boundary so no roadside prop can ever intrude into the drivable corridor.

### 4.5 AI waypoints and lateral racing lines

- Select AI guidance samples from the shared ordered route samples (e.g., every `3–5 m`).
- Each AI rival follows the shared route samples using a configurable **lateral lane offset** (`lateralOffsetMeters`, bounded within `±(widthMeters * 0.3)`) so multiple AI cars do not stack on the exact centerline and can overtake or run side-by-side cleanly.
- AI corner target speed derives directly from the look-ahead sample `curvature` window ahead of the AI vehicle.

### 4.6 Checkpoints

Place checkpoints at explicit distances along the composed `RouteDefinition`. Each checkpoint stores:

- `id` and 0-based `orderIndex`;
- `distanceMeters` along the route;
- `position` (center `Vector3`);
- `gateWidthMeters` (derived from `widthMeters + shoulderWidthMeters * 2`);
- `right` vector and `tangent` forward vector from the interpolated route sample;
- `isStart` / `isFinish` flags.

Checkpoint gates are always perpendicular to the route `tangent` and trigger when a vehicle's segment projection crosses `distanceMeters` within the gate width in the correct sequence (`orderIndex === nextRequiredIndex`).

### 4.7 Race progress, ranking, and validation

- Project each racer's world position onto the ordered route polyline (using a local segment search around the racer's last known segment index, with fallback full search on reset) to compute:
  - `routeDistanceMeters` (continuous arc-length along the route),
  - `lateralOffsetMeters` (signed distance from centerline),
  - `headingAlignment` (`dot(carForward, sample.tangent)` for wrong-way detection),
  - `normalizedProgress` (`clamp(routeDistanceMeters / totalRouteLengthMeters, 0, 1)`).
- Live race rankings (`1st`, `2nd`, `3rd`) are sorted by `(hasFinished, lastPassedCheckpointIndex, routeDistanceMeters)`.
- **No shortcut finish:** The finish gate only completes the race when all prior checkpoints (`0 .. N-1`) have been passed in order.

### 4.8 Debug visualization

Draw centerline, sample markers, asphalt edges, collision boundaries, AI target points/vectors, checkpoint gates, and route direction arrows directly from the cached sample and checkpoint arrays. Never create debug-only parallel curves that could disagree with gameplay data.

## 5. Multi-road `RouteDefinition`

A race route composes connected road IDs and travel directions in order:

```js
const route = {
  id: "countryside-to-town-sprint",
  name: "Horizon Sprint: Countryside to Town Square",
  legs: [
    { roadId: "countryside-main-01", direction: 1 },
    { roadId: "town-approach-01", direction: 1 },
    { roadId: "town-main-01", direction: 1 }
  ],
  checkpointDistancesMeters: [0, 80, 170, 260, 350, 440, 520]
};
```

When composing a route from ordered legs:

1. Validate that consecutive road endpoints meet within a configured connection tolerance (`<= 0.05 m`) and tangent alignment tolerance (`dot(t1, t2) >= 0.98`).
2. Drop duplicate junction endpoints at seam boundaries so `distanceMeters` increases monotonically without zero-length segments.
3. If `direction === -1`, reverse the leg's sample order and negate `tangent` and `right` so the local coordinate frame remains right-handed.
4. Recompute cumulative `distanceMeters` across the stitched sequence and use this unified sample array for player progress, AI navigation, checkpoints, and debug rendering.

## 6. Intersections and MVP geometry limits

MVP roads are at-grade and flat or gently sloped. Overpasses, underpasses, bridges crossing another drivable road, stacked crossings, and grade-separated junctions are excluded from the MVP. At-grade intersections or visual side-street T-junctions in the small town must keep the active race corridor barriers/chevrons unambiguous so neither the player nor AI can accidentally enter an unrouted dead end.

## 7. Recommended sampling defaults

- **Road mesh & collision boundaries:** every `1.5 m` along the curve.
- **AI navigation look-ahead samples:** every `3.0 m` (every 2nd sample from the shared array).
- **Checkpoints:** explicit route distances (`~60–100 m` apart on a `500–750 m` sprint route, visible ahead with clear gate pillars/banners and HUD next-gate markers).

## 8. Pass/fail verification tests

1. **Alignment:** In `?debug` mode, simultaneously display the road centerline, asphalt edges, collision boundaries, AI target path, and checkpoint gates. They must align with the visible road.
2. **Single-source update:** Modify one centerline control point or road width, increment `version`, and verify that road mesh, markings, collision boundaries, props, AI path, and checkpoints all rebuild automatically in alignment.
3. **Boundary slide match:** Drive into both left and right road edges at shallow and moderate angles at low and high speed. Collision must match the visible curb/barrier width and slide the car smoothly along the road edge without snagging.
4. **No Z-fighting:** Drive the entire route watching road shoulders and markings; zero terrain flicker or Z-fighting is permitted.
5. **AI route & spacing:** Run two AI rivals through all bends; both follow the route, brake for tight corners, maintain lateral spacing, and never get stuck on boundaries.
6. **Checkpoint order & anti-shortcut:** Verify gates trigger only in order and the finish gate cannot complete the race if any prior checkpoint was skipped.
7. **Connection integrity:** Drive across every leg transition (`countryside` → `town-approach` → `town-main`); verify zero gaps, invisible seam walls, or frame flips.
