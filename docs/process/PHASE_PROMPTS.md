# HORIZON — Phase-by-Phase Antigravity Prompts

Run one prompt at a time. Do not ask Gemini to generate the entire game in one pass. Permanent rules are in `AGENT_RULES.md`; project decisions are in `PROJECT_BRIEF.md`; road architecture is in `ROAD_DATA_SPEC.md`.

## Phase 0 — Verify course evidence, deadline, and workspace

> Read `AGENT_RULES.md`, `PROJECT_BRIEF.md`, `ROAD_DATA_SPEC.md`, and `COURSE_PDF_IMPORT.md`. Inspect the original course PDF and the owner-created `references/COURSE_NOTES_EXTRACTED.txt`. Compare the extraction page by page with the original; identify missing, image-only, or garbled pages and inspect them visually. Separate actual Module 07/finals requirements from earlier handouts and the earlier 6-part, 60-point Game Concept Activity. Extract exact deliverables, grading criteria, deadline, permitted engine/version, platform, team size, and AI/tool restrictions with page references. If any are absent, mark them `NEEDS CLARIFICATION` and prepare concise questions for the owner/instructor. Audit the current workspace and preserve working code. Create `REQUIREMENT_TRACEABILITY.md`, `DEVELOPMENT_LOG.md`, and a verified course-evidence section in `PROJECT_BRIEF.md`. Check every proposed MVP feature and stretch/cut item against confirmed requirements. Course-required items are uncuttable. Do not implement game features and do not lock the MVP. Report the real deadline or mark it blocked, then wait for owner direction.

**Phase 0 pass gate:** every PDF page accounted for; extraction checked; finals vs earlier handouts separated; exact confirmed requirements cited to pages; unknown items clearly marked; workspace audited; no feature cuts approved.

## Phase 1 — GDD and MVP scope lock (blocked until deadline is filled)

> Do not begin this phase unless `PROJECT_BRIEF.md` contains the actual submission deadline from an authoritative source, or the owner has recorded instructor confirmation that no fixed deadline exists. Also confirm deliverables and allowed engine/platform, or show the owner the unresolved risk and ask for an explicit decision. Using the verified course evidence and approved constraints, create `GAME_DESIGN_DOCUMENT.md`. Use the course's own terms where supported. Cover gameplay/player choices, rules, victory/loss, interaction modes, challenges, and level structure as a GDD checklist; clearly label earlier-handout concepts that are not confirmed finals requirements. Propose the one-map Countryside + Small-Town MVP, one point-to-point sprint event, responsive arcade handling with nitro, two AI rivals, and a single unified low-end-friendly graphics profile. Cross-check every scope/cut item against `REQUIREMENT_TRACEABILITY.md`; never cut a course-required item. Present schedule, risk, and proposed scope to the owner. Do not proceed to implementation until written scope approval.

**Phase 1 pass gate:** deadline recorded; engine/platform risk resolved or explicitly accepted; every confirmed course requirement represented; cut order checked against rubric; owner approves GDD/MVP.

## Phase 2 — Stylized procedural fallback car, free asset research, and model wrapper

> Inspect the project first. Create `ASSET_CREDITS.md`. Build a clean, stylized multi-part procedural Three.js sports car fallback (`CarPhysicsRoot -> CarVisualRoot -> ProceduralCar`) with distinct wedge bodywork, cabin glass, wheel arches, spoiler, taillights, 4 rotating/steering wheel groups, and an under-car contact shadow quad. Ensure it follows the canonical `-Z` simulation forward axis and `~4.5 m × 1.9 m × 1.4 m` dimensions. If sourcing optional free GLB assets, verify each asset's specific license, record full metadata in `ASSET_CREDITS.md`, inspect the GLB in an isolated test view, and apply any scale, pivot, and yaw corrections strictly inside `CarVisualRoot`. Never block development on asset hunting.

**Phase 2 pass gate:** every integrated asset has a complete license/credit record in `ASSET_CREDITS.md`; stylized procedural fallback car looks crisp, sits on the ground plane, and faces `-Z` through `CarVisualRoot`.

## Phase 3 — Three.js foundation, single unified graphics profile, and `?debug` tools

> Inspect the existing workspace and preserve its conventions. Implement the Vite + vanilla JS ES modules + Three.js foundation using a single unified, low-end-compatible graphics profile (no multi-tier graphics preset menu): cap pixel ratio at `Math.min(window.devicePixelRatio, 1.5)`, configure daytime hemisphere + directional sunlight, horizon-matched distance fog (`THREE.Fog`), at most one directional shadow map (`<=2048×2048`), resize handling, a zero-allocation fixed/bounded update loop, input manager, and a basic test floor. Add `?debug` tooling for live FPS, frame time, draw calls, triangle count, speed/progress hooks, road/route visualization hooks, waypoint/checkpoint hooks, AI-state hooks, and safe teleport/reset controls. Gate all debug loading and activation with `import.meta.env.DEV` so the production build never shows or exposes debug tools even with `?debug` in the URL. Test Chrome Stable at `1366×768` and `1920×1080`, and verify `vite build`.

**Phase 3 pass gate:** clean build; zero uncaught app errors; both viewports work; debug overlay reports live FPS/frame-time/draw-call values in development; debug is completely inactive and unexposed in production.

## Phase 4 — Arcade vehicle prototype, "juice", and forgiving boundary physics

> Using `CarPhysicsRoot -> CarVisualRoot -> Model`, implement responsive arcade vehicle dynamics: acceleration, braking, reverse, speed-sensitive steering, predictable lateral grip/slip, basic handbrake turn response, and safe reset (`R`). Add visual driving feedback on `CarVisualRoot`: chassis roll during cornering, pitch during braking/acceleration, wheel spin and front-wheel steer angles, taillight brake glow, and a dynamic third-person chase camera with speed-based FOV pull-back. Implement forgiving boundary slide collision on a test track so scraping a barrier slides the car smoothly along the wall tangent rather than dead-stopping. Ignore driving input while paused or when UI controls have focus, and clamp large tab-resume delta times.

**Phase 4 pass gate:** accelerate, brake, stop, reverse, steer at low/high speeds, handbrake turn, and reset all feel responsive; car slides smoothly along test boundaries without snagging; camera follows smoothly without clipping or oscillation; three consecutive test drives pass; tab switching causes no physics jump.

## Phase 5 — Canonical road system and Countryside + Small-Town MVP world

> Implement `ROAD_DATA_SPEC.md` as the single source of truth. Build `RoadDefinition` splines + width and the shared `roadSampler` (outputting position, tangent, right, up, arc-length distance, curvature, width, and district ID). Generate the road mesh with anti-Z-fighting shoulder/curb skirts, lane markings, sliding collision boundaries, roadside prop transforms, route samples, AI waypoints, checkpoints, race progress projection, and `?debug` lines from the same samples. Build the connected **Countryside** (rolling hills, open fields, tree clusters, wooden fences, sweeping curves) transitioning into the **Small Town** (curbs/sidewalks, houses, shops, streetlights, tighter corners, finish plaza) using `THREE.InstancedMesh` batching and horizon fog culling to stay within `<=150` draw calls (`200` hard cap). Show centerline, samples, mesh edges, collision boundaries, and route waypoints simultaneously in `?debug` mode.

**Phase 5 pass gate:** mesh/shoulders/markings/collision/AI/checkpoints/progress/debug all align from one source; zero road-terrain Z-fighting; changing one road control point regenerates all dependants; three complete drives from Countryside to Small Town have no gap, seam wall, or width mismatch; draw calls and FPS meet budget at `1366×768` and `1920×1080`.

## Phase 6 — First point-to-point race, nitro, checkpoints, and competitive AI

> Implement the Countryside-to-Town point-to-point sprint event using a `RouteDefinition` of ordered road legs. Derive perpendicular checkpoint gates (with visible arches/pillars and next-gate direction cues), AI waypoints, continuous route progress, live race rankings (`1st/3`), wrong-way detection, and finish eligibility from the shared route samples. Add 3-2-1-GO start countdown, timer, nitro boost (with visual speed flare/exhaust cue and HUD meter), pause/restart, and two AI rivals. Give AI rivals curvature look-ahead corner braking, distinct lateral lane offsets (`lateralOffsetMeters`), simple car-to-car avoidance, and stuck detection/reset. Verify repeatable behavior using fixed seed `424242`.

**Phase 6 pass gate:** finish cannot trigger before passing all checkpoints in order; HUD rank/progress/timer/results reflect real state; three consecutive full races with fixed seed `424242` complete with both AI rivals following the route cleanly, maintaining spacing, and never remaining stuck.

## Phase 7 — Polished UI/HUD, Web Audio cues, and permitted progression/stretch

> Complete the title screen, race HUD (speed, rank, progress bar, checkpoint counter, timer, nitro gauge, wrong-way/countdown banners), pause menu, controls guide, and finish/results screen. Ensure every visible button works and menu focus blocks driving input. Add lightweight procedural Web Audio or verified-license free audio cues (engine RPM pitch, nitro whoosh, tire slip, countdown beeps, checkpoint/finish chimes). If course level-structure criteria or the approved GDD call for progression, configure 2–3 linked point-to-point stages across the connected route and verify stage unlocking. Add non-required stretch items only if the MVP and performance budgets remain solidly green.

**Phase 7 pass gate:** all UI buttons work; menu focus blocks driving; HUD and audio reflect live state with zero errors; event progression works end-to-end if included; unified graphics profile still meets all FPS and draw-call targets.

## Phase 8 — Final verification and handoff

> Run clean install, dev server, production build, browser checks, vehicle handling, road alignment, boundary sliding, race/checkpoint rules, 3-race repeatable AI test (fixed seed `424242`), production `?debug` exclusion check, viewport resize (`1366×768` and `1920×1080`), 60-second performance benchmark, asset-license check, and course-compliance audit on `TEST-PC-01`. Record real hardware/browser specs and measured FPS, frame-time percentiles, draw calls, and triangle counts in `TEST_REPORT.md`. Update `README.md`, `ASSET_CREDITS.md`, `DEVELOPMENT_LOG.md`, and `REQUIREMENT_TRACEABILITY.md`. Mark only evidence-backed items `PASS`; disclose any incomplete requirements or limitations honestly.

**Phase 8 pass gate:** production build passes; zero uncaught errors; three repeatable AI races pass; both viewports and actual performance metrics recorded on `TEST-PC-01`; `?debug` absent/inactive in production; every confirmed course requirement evidenced or honestly disclosed.

## Small follow-up prompt for any task

> Follow `AGENT_RULES.md`. Inspect before editing. Check `REQUIREMENT_TRACEABILITY.md` before changing scope. Course-required items are uncuttable. Keep the single unified graphics profile within the `<=150` draw-call target (`200` cap) and zero-allocation loop rules. Implement the smallest necessary change, run the app/build, verify in the browser, fix regressions, and report exact files changed and observed results.
