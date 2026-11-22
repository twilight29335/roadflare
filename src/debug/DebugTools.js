import * as THREE from 'three';
import { UNIFIED_GRAPHICS_PROFILE } from '../core/GraphicsProfile.js';

/**
 * Development-Only `?debug` Tooling (`AGENT_RULES.md` §6, `PROJECT_BRIEF.md` §8).
 *
 * IMPORTANT: This module must ONLY be loaded inside `if (import.meta.env.DEV)` when
 * `?debug` is present in `window.location.search`. In `vite build`, Vite strips the
 * `import.meta.env.DEV` branch completely so this module is never bundled or exposed
 * in production builds.
 */
export function createDebugTools({
  scene,
  renderer,
  roadData = null,
  onTeleport = null,
  onSingleSourceRebuildTest = null
}) {
  if (!import.meta.env.DEV) {
    return null;
  }

  // Pre-allocated ring buffer for zero-allocation rolling FPS & p95 frame-time calculation
  const FRAME_BUFFER_SIZE = 240;
  const frameTimesMs = new Float32Array(FRAME_BUFFER_SIZE);
  const sortedScratch = new Float32Array(FRAME_BUFFER_SIZE);
  let frameWriteIndex = 0;
  let frameSampleCount = 0;
  let uiRefreshTimer = 0;

  // 3D Overlay Root Group
  const overlayGroup = new THREE.Group();
  overlayGroup.name = 'HorizonDebug3DOverlayGroup';
  scene.add(overlayGroup);

  const layerGroups = {
    centerline: new THREE.Group(),
    edgesAndBounds: new THREE.Group(),
    checkpoints: new THREE.Group(),
    aiWaypoints: new THREE.Group()
  };
  layerGroups.centerline.name = 'DebugLayer_CenterlineAndSamples';
  layerGroups.edgesAndBounds.name = 'DebugLayer_EdgesAndCollisionBounds';
  layerGroups.checkpoints.name = 'DebugLayer_CheckpointGates';
  layerGroups.aiWaypoints.name = 'DebugLayer_AIWaypoints';

  Object.values(layerGroups).forEach((g) => overlayGroup.add(g));

  const layerVisibility = {
    centerline: true,
    edgesAndBounds: true,
    checkpoints: true,
    aiWaypoints: true
  };

  let currentRoadData = roadData;

  // Build DOM Debug Panel
  const panel = document.createElement('aside');
  panel.id = 'horizon-debug-overlay';
  panel.setAttribute('data-dev-only', 'true');
  panel.style.cssText = [
    'position:fixed',
    'top:14px',
    'right:14px',
    'width:360px',
    'max-width:calc(100vw - 28px)',
    'max-height:calc(100vh - 28px)',
    'overflow-y:auto',
    'background:rgba(10, 14, 23, 0.90)',
    'border:1px solid rgba(56, 189, 248, 0.42)',
    'border-radius:10px',
    'padding:12px 14px',
    'font-family:Consolas, "Courier New", monospace',
    'font-size:11.5px',
    'color:#e2e8f0',
    'z-index:9999',
    'box-shadow:0 10px 28px rgba(0,0,0,0.45)',
    'backdrop-filter:blur(6px)'
  ].join(';');

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,0.22);padding-bottom:6px;margin-bottom:8px;">
      <strong style="color:#38bdf8;font-size:12.5px;letter-spacing:0.04em;">?DEBUG TELEMETRY [DEV ONLY]</strong>
      <span id="dbg-fps-badge" style="background:#166534;color:#4ade80;padding:2px 6px;border-radius:4px;font-weight:700;">-- FPS</span>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px 8px;background:rgba(255,255,255,0.04);padding:7px 8px;border-radius:6px;margin-bottom:8px;">
      <div><span style="color:#94a3b8;">Frame / p95:</span> <strong id="dbg-frametime">-- / -- ms</strong></div>
      <div><span style="color:#94a3b8;">Draw Calls:</span> <strong id="dbg-drawcalls">-- / 150</strong></div>
      <div><span style="color:#94a3b8;">Triangles:</span> <strong id="dbg-triangles">--</strong></div>
      <div><span style="color:#94a3b8;">Viewport:</span> <strong id="dbg-viewport">--</strong></div>
    </div>

    <div style="font-weight:700;color:#94a3b8;font-size:10.5px;text-transform:uppercase;margin-bottom:4px;">Vehicle &amp; Route Telemetry Hooks</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;background:rgba(255,255,255,0.04);padding:7px 8px;border-radius:6px;margin-bottom:8px;">
      <div><span style="color:#94a3b8;">Speed:</span> <strong id="dbg-speed">0.0 km/h (0.0 m/s)</strong></div>
      <div><span style="color:#94a3b8;">Road Seg:</span> <strong id="dbg-segment">--</strong></div>
      <div><span style="color:#94a3b8;">Lat Offset:</span> <strong id="dbg-lateral">0.00 m</strong></div>
      <div><span style="color:#94a3b8;">Progress:</span> <strong id="dbg-progress">0.0% (0.0 m)</strong></div>
      <div><span style="color:#94a3b8;">Next CP:</span> <strong id="dbg-next-cp">CP 0</strong></div>
      <div><span style="color:#94a3b8;">Live Rank:</span> <strong id="dbg-rank">1st / 3</strong></div>
    </div>

    <div style="font-weight:700;color:#94a3b8;font-size:10.5px;text-transform:uppercase;margin-bottom:4px;">AI Rivals State Hooks</div>
    <div id="dbg-ai-list" style="background:rgba(255,255,255,0.04);padding:6px 8px;border-radius:6px;margin-bottom:8px;line-height:1.45;">
      <div>Rival 01 (Azure): <strong id="dbg-ai-1">STANDBY | lane -2.1m | stuck 0.0s</strong></div>
      <div>Rival 02 (Solar): <strong id="dbg-ai-2">STANDBY | lane +2.1m | stuck 0.0s</strong></div>
    </div>

    <div style="font-weight:700;color:#94a3b8;font-size:10.5px;text-transform:uppercase;margin-bottom:4px;">3D Overlay Layers</div>
    <div id="dbg-layer-toggles" style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
      <button type="button" data-layer="centerline" style="background:#0284c7;color:#fff;border:1px solid #38bdf8;border-radius:4px;padding:3px 7px;font-size:11px;cursor:pointer;">Centerline &amp; Samples</button>
      <button type="button" data-layer="edgesAndBounds" style="background:#0284c7;color:#fff;border:1px solid #38bdf8;border-radius:4px;padding:3px 7px;font-size:11px;cursor:pointer;">Edges &amp; Collision</button>
      <button type="button" data-layer="checkpoints" style="background:#0284c7;color:#fff;border:1px solid #38bdf8;border-radius:4px;padding:3px 7px;font-size:11px;cursor:pointer;">Checkpoints</button>
      <button type="button" data-layer="aiWaypoints" style="background:#0284c7;color:#fff;border:1px solid #38bdf8;border-radius:4px;padding:3px 7px;font-size:11px;cursor:pointer;">AI Waypoints</button>
    </div>

    <div style="font-weight:700;color:#94a3b8;font-size:10.5px;text-transform:uppercase;margin-bottom:4px;">Safe Teleport &amp; Reset Controls</div>
    <div id="dbg-teleport-buttons" style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;"></div>

    <div style="font-weight:700;color:#94a3b8;font-size:10.5px;text-transform:uppercase;margin-bottom:4px;">Single-Source Road Verification</div>
    <button type="button" id="dbg-btn-rebuild" style="background:rgba(250,204,21,0.16);color:#facc15;border:1px solid rgba(250,204,21,0.45);border-radius:4px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;width:100%;">Test Single-Source Rebuild (Version++)</button>
  `;

  document.body.appendChild(panel);

  const btnRebuild = panel.querySelector('#dbg-btn-rebuild');
  if (btnRebuild) {
    btnRebuild.addEventListener('click', () => {
      if (typeof onSingleSourceRebuildTest === 'function') {
        onSingleSourceRebuildTest();
      }
      btnRebuild.blur();
    });
  }

  // Wire up 3D layer toggle buttons
  panel.querySelectorAll('#dbg-layer-toggles button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-layer');
      layerVisibility[key] = !layerVisibility[key];
      if (layerGroups[key]) {
        layerGroups[key].visible = layerVisibility[key];
      }
      btn.style.background = layerVisibility[key] ? '#0284c7' : 'rgba(255,255,255,0.08)';
      btn.style.color = layerVisibility[key] ? '#ffffff' : '#94a3b8';
      btn.blur(); // Return focus so driving keys are not blocked
    });
  });

  function clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
      group.remove(child);
    }
  }

  /**
   * Builds 3D debug lines, sample markers, collision boundaries, AI waypoint vectors,
   * checkpoint gate arches, and safe teleport buttons directly from shared road/route samples.
   */
  function setRoadAndRouteData(newRoadData) {
    currentRoadData = newRoadData;
    Object.values(layerGroups).forEach((g) => clearGroup(g));

    const teleportContainer = panel.querySelector('#dbg-teleport-buttons');
    teleportContainer.innerHTML = '';

    if (!currentRoadData || !Array.isArray(currentRoadData.samples)) {
      return;
    }

    const samples = currentRoadData.samples;
    const yLift = 0.08;

    // 1. Centerline polyline + sample markers
    const centerPoints = [];
    const sampleDotGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const sampleDotMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const sampleInstanced = new THREE.InstancedMesh(sampleDotGeo, sampleDotMat, samples.length);
    const dummy = new THREE.Object3D();

    samples.forEach((s, idx) => {
      const pt = new THREE.Vector3(s.position.x, s.position.y + yLift, s.position.z);
      centerPoints.push(pt);
      dummy.position.copy(pt);
      dummy.updateMatrix();
      sampleInstanced.setMatrixAt(idx, dummy.matrix);
    });
    sampleInstanced.instanceMatrix.needsUpdate = true;

    const centerLineGeo = new THREE.BufferGeometry().setFromPoints(centerPoints);
    const centerLineMat = new THREE.LineBasicMaterial({ color: 0x00f0ff });
    layerGroups.centerline.add(new THREE.Line(centerLineGeo, centerLineMat));
    layerGroups.centerline.add(sampleInstanced);

    // 2. Left/Right Asphalt Edges (white) & Left/Right Sliding Collision Boundaries (red/orange)
    const leftAsphaltPts = [];
    const rightAsphaltPts = [];
    const leftBoundPts = [];
    const rightBoundPts = [];

    samples.forEach((s) => {
      const halfW = (s.widthMeters || 10.0) * 0.5;
      const boundW = halfW + (s.boundaryOffsetMeters ?? 0.75);

      leftAsphaltPts.push(
        new THREE.Vector3()
          .copy(s.position)
          .addScaledVector(s.right, -halfW)
          .add({ x: 0, y: yLift, z: 0 })
      );
      rightAsphaltPts.push(
        new THREE.Vector3()
          .copy(s.position)
          .addScaledVector(s.right, halfW)
          .add({ x: 0, y: yLift, z: 0 })
      );
      leftBoundPts.push(
        new THREE.Vector3()
          .copy(s.position)
          .addScaledVector(s.right, -boundW)
          .add({ x: 0, y: yLift + 0.04, z: 0 })
      );
      rightBoundPts.push(
        new THREE.Vector3()
          .copy(s.position)
          .addScaledVector(s.right, boundW)
          .add({ x: 0, y: yLift + 0.04, z: 0 })
      );
    });

    const asphaltEdgeMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0 });
    const boundEdgeMat = new THREE.LineBasicMaterial({ color: 0xff4d4f });

    layerGroups.edgesAndBounds.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftAsphaltPts), asphaltEdgeMat)
    );
    layerGroups.edgesAndBounds.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(rightAsphaltPts), asphaltEdgeMat)
    );
    layerGroups.edgesAndBounds.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftBoundPts), boundEdgeMat)
    );
    layerGroups.edgesAndBounds.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(rightBoundPts), boundEdgeMat)
    );

    // 3. AI Waypoints & Lateral Racing Lines
    if (Array.isArray(currentRoadData.aiWaypoints)) {
      const leftLanePts = [];
      const rightLanePts = [];
      currentRoadData.aiWaypoints.forEach((wp) => {
        leftLanePts.push(
          new THREE.Vector3(wp.leftLaneTarget.x, wp.leftLaneTarget.y + yLift + 0.02, wp.leftLaneTarget.z)
        );
        rightLanePts.push(
          new THREE.Vector3(wp.rightLaneTarget.x, wp.rightLaneTarget.y + yLift + 0.02, wp.rightLaneTarget.z)
        );
      });
      layerGroups.aiWaypoints.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(leftLanePts),
          new THREE.LineBasicMaterial({ color: 0x3b82f6 })
        )
      );
      layerGroups.aiWaypoints.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(rightLanePts),
          new THREE.LineBasicMaterial({ color: 0xf59e0b })
        )
      );
    }

    // 4. Perpendicular Checkpoint Gate Wireframes & Safe Teleport Buttons
    const addTeleportButton = (label, targetSampleOrCp) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText =
        'background:rgba(74, 222, 128, 0.16);color:#4ade80;border:1px solid rgba(74,222,128,0.45);border-radius:4px;padding:3px 7px;font-size:11px;font-weight:700;cursor:pointer;';
      btn.addEventListener('click', () => {
        if (typeof onTeleport === 'function') {
          onTeleport({
            label,
            position: targetSampleOrCp.position,
            tangent: targetSampleOrCp.tangent,
            distanceMeters: targetSampleOrCp.distanceMeters || 0,
            orderIndex: targetSampleOrCp.orderIndex ?? 0
          });
        }
        btn.blur();
      });
      teleportContainer.appendChild(btn);
    };

    // Start Grid Teleport (sample index 1 or 0)
    const startSample = samples[Math.min(2, samples.length - 1)];
    addTeleportButton('Teleport: Start', startSample);

    if (Array.isArray(currentRoadData.checkpoints)) {
      const forwardNegZ = new THREE.Vector3(0, 0, -1);
      const gateQuat = new THREE.Quaternion();

      currentRoadData.checkpoints.forEach((cp) => {
        const gateW = cp.gateWidthMeters || 12.5;
        const gateH = 4.2;
        const boxGeo = new THREE.BoxGeometry(gateW, gateH, 0.35);
        const edgesGeo = new THREE.EdgesGeometry(boxGeo);
        const color = cp.isStart ? 0x38bdf8 : cp.isFinish ? 0xfacc15 : 0x4ade80;
        const gateLines = new THREE.LineSegments(
          edgesGeo,
          new THREE.LineBasicMaterial({ color })
        );
        gateLines.position.copy(cp.position);
        gateLines.position.y += gateH * 0.5;
        gateQuat.setFromUnitVectors(forwardNegZ, cp.tangent);
        gateLines.quaternion.copy(gateQuat);
        layerGroups.checkpoints.add(gateLines);
        boxGeo.dispose();

        const btnLabel = cp.isFinish
          ? `CP ${cp.orderIndex} (Finish)`
          : `CP ${cp.orderIndex} (${Math.round(cp.distanceMeters)}m)`;
        addTeleportButton(btnLabel, cp);
      });
    }
  }

  if (currentRoadData) {
    setRoadAndRouteData(currentRoadData);
  }

  // Cache DOM references for fast zero-thrash text updates
  const elFpsBadge = panel.querySelector('#dbg-fps-badge');
  const elFrameTime = panel.querySelector('#dbg-frametime');
  const elDrawCalls = panel.querySelector('#dbg-drawcalls');
  const elTriangles = panel.querySelector('#dbg-triangles');
  const elViewport = panel.querySelector('#dbg-viewport');
  const elSpeed = panel.querySelector('#dbg-speed');
  const elSegment = panel.querySelector('#dbg-segment');
  const elLateral = panel.querySelector('#dbg-lateral');
  const elProgress = panel.querySelector('#dbg-progress');
  const elNextCp = panel.querySelector('#dbg-next-cp');
  const elRank = panel.querySelector('#dbg-rank');
  const elAi1 = panel.querySelector('#dbg-ai-1');
  const elAi2 = panel.querySelector('#dbg-ai-2');

  /**
   * Called once per rendered frame to record frame time and refresh telemetry readouts.
   */
  function update(rawDeltaSeconds, telemetry = {}) {
    const dtMs = Math.max(0.1, rawDeltaSeconds * 1000);
    frameTimesMs[frameWriteIndex] = dtMs;
    frameWriteIndex = (frameWriteIndex + 1) % FRAME_BUFFER_SIZE;
    if (frameSampleCount < FRAME_BUFFER_SIZE) {
      frameSampleCount++;
    }

    uiRefreshTimer += rawDeltaSeconds;
    if (uiRefreshTimer < 0.2) {
      return;
    }
    uiRefreshTimer = 0;

    // Compute rolling average frame time and 95th-percentile frame time
    let sumMs = 0;
    for (let i = 0; i < frameSampleCount; i++) {
      const val = frameTimesMs[i];
      sumMs += val;
      sortedScratch[i] = val;
    }
    const avgMs = sumMs / Math.max(1, frameSampleCount);
    const avgFps = 1000 / Math.max(0.1, avgMs);

    // Sort active slice for p95
    const activeSlice = sortedScratch.subarray(0, frameSampleCount);
    activeSlice.sort();
    const p95Index = Math.min(
      frameSampleCount - 1,
      Math.floor(frameSampleCount * 0.95)
    );
    const p95Ms = activeSlice[p95Index] || avgMs;

    const drawCalls = renderer.info.render.calls;
    const triangles = renderer.info.render.triangles;
    const dpr = renderer.getPixelRatio();

    elFpsBadge.textContent = `${avgFps.toFixed(1)} FPS`;
    if (avgFps >= UNIFIED_GRAPHICS_PROFILE.targetStandardFps) {
      elFpsBadge.style.background = '#166534';
      elFpsBadge.style.color = '#4ade80';
    } else if (avgFps >= UNIFIED_GRAPHICS_PROFILE.floorLowEndFps) {
      elFpsBadge.style.background = '#854d0e';
      elFpsBadge.style.color = '#fde047';
    } else {
      elFpsBadge.style.background = '#991b1b';
      elFpsBadge.style.color = '#fca5a5';
    }

    elFrameTime.textContent = `${avgMs.toFixed(1)} / ${p95Ms.toFixed(1)} ms`;
    elDrawCalls.textContent = `${drawCalls} / ${UNIFIED_GRAPHICS_PROFILE.targetDrawCalls}`;
    elDrawCalls.style.color =
      drawCalls <= UNIFIED_GRAPHICS_PROFILE.targetDrawCalls
        ? '#4ade80'
        : drawCalls <= UNIFIED_GRAPHICS_PROFILE.hardCapDrawCalls
          ? '#fde047'
          : '#f87171';

    elTriangles.textContent = triangles.toLocaleString();
    elViewport.textContent = `${window.innerWidth}×${window.innerHeight} @${dpr.toFixed(2)}x`;

    const speedMps = telemetry.speedMetersPerSecond ?? 0;
    const speedKmh = speedMps * 3.6;
    elSpeed.textContent = `${speedKmh.toFixed(1)} km/h (${speedMps.toFixed(1)} m/s)`;
    elSegment.textContent = `${telemetry.roadId || 'test-corridor-01'} #${telemetry.sampleIndex ?? 0}`;
    elLateral.textContent = `${(telemetry.lateralOffsetMeters ?? 0).toFixed(2)} m`;

    const progPct = (telemetry.normalizedProgress ?? 0) * 100;
    const distM = telemetry.routeDistanceMeters ?? 0;
    elProgress.textContent = `${progPct.toFixed(1)}% (${distM.toFixed(1)} m)`;
    elNextCp.textContent = `CP ${telemetry.nextRequiredCheckpointIndex ?? 0}`;
    elRank.textContent = telemetry.rankText || '1st / 3';

    if (Array.isArray(telemetry.aiStates)) {
      if (telemetry.aiStates[0]) {
        const a1 = telemetry.aiStates[0];
        elAi1.textContent = `${a1.state} | ${(a1.speedMps * 3.6).toFixed(0)}km/h | lane ${a1.lateralOffset.toFixed(1)}m | stuck ${a1.stuckTimer.toFixed(1)}s`;
      }
      if (telemetry.aiStates[1]) {
        const a2 = telemetry.aiStates[1];
        elAi2.textContent = `${a2.state} | ${(a2.speedMps * 3.6).toFixed(0)}km/h | lane ${a2.lateralOffset.toFixed(1)}m | stuck ${a2.stuckTimer.toFixed(1)}s`;
      }
    }

    // Expose live metrics snapshot on window in dev mode only for automated testing
    window.__HORIZON_DEBUG_TELEMETRY__ = {
      avgFps: Number(avgFps.toFixed(1)),
      avgFrameTimeMs: Number(avgMs.toFixed(2)),
      p95FrameTimeMs: Number(p95Ms.toFixed(2)),
      drawCalls,
      triangles,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      pixelRatio: dpr,
      speedKmh: Number(speedKmh.toFixed(1)),
      roadId: telemetry.roadId || 'test-corridor-01',
      sampleIndex: telemetry.sampleIndex ?? 0,
      lateralOffsetMeters: Number((telemetry.lateralOffsetMeters ?? 0).toFixed(2)),
      routeDistanceMeters: Number(distM.toFixed(1))
    };
  }

  return {
    panel,
    overlayGroup,
    setRoadAndRouteData,
    update,
    dispose() {
      Object.values(layerGroups).forEach((g) => clearGroup(g));
      scene.remove(overlayGroup);
      if (panel.parentNode) {
        panel.parentNode.removeChild(panel);
      }
    }
  };
}
