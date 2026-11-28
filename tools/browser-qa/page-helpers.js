// In-page measurement helpers for Roadflare (evaluated into the page by run.mjs).
(() => {
  const K = () => window.__ROADFLARE__;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  window.__waitMenu = async () => {
    const t0 = performance.now();
    while (!K() || K().stateMachine.getState() !== 'MAIN_MENU') {
      if (performance.now() - t0 > 60000) throw new Error('menu timeout');
      await sleep(100);
    }
  };

  window.__gpu = () => {
    const gl = K().renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), parallelCompile: !!gl.getExtension('KHR_parallel_shader_compile') };
  };

  // Reference bot (the game's own AI logic at pace 1.0) drives the player car.
  window.__attachBot = async (rs) => {
    const k = K();
    const { createAiRivalController } = await import('/src/race/AiRivalController.js');
    const { buildRacingLine } = await import('/src/race/RacingLine.js');
    const track = k.raceScene.getSampledTrack();
    const line = buildRacingLine(track);
    const pc = rs.playerRacer.controller;
    let cap = {};
    const proxy = {
      state: pc.state,
      updateFixed: (_d, i) => { cap = { ...i }; },
      placeAtTrackDistance: (...a) => pc.placeAtTrackDistance(...a),
      getBaseMaxSpeedMps: () => pc.getBaseMaxSpeedMps(),
      getMaxYawRateRadPerSec: (v) => pc.getMaxYawRateRadPerSec?.(v)
    };
    const bot = createAiRivalController({ profile: { id: 'ref', name: 'Ref', skill: 1 / 0.975, aggression: 0.7, preferredOffset: 0, lineBias: 1 }, carWrapper: rs.playerRacer.carWrapper, vehicleController: proxy });
    bot.reset('ace');
    const im = k.inputManager;
    im.__origRecompute = im.__origRecompute || im.recomputeState;
    im.recomputeState = () => {
      const s = im.state;
      if (rs.sessionState.raceState === 'COUNTDOWN') { Object.assign(s, { throttle: 0.7, brake: 0, steer: 0, handbrake: false, nitro: false, lookBack: false }); return; }
      bot.updateFixed(1 / 60, { sampledTrack: track, racingLine: line, allRacers: rs.racers, selfRacer: rs.playerRacer, playerRacer: null, difficultyId: 'ace' });
      Object.assign(s, { throttle: cap.throttle || 0, brake: cap.brake || 0, steer: cap.steer || 0, handbrake: !!cap.handbrake, nitro: !!cap.nitro, lookBack: false });
    };
    return () => { im.recomputeState = im.__origRecompute; };
  };

  // Which programs compile after the countdown starts, and how their keys differ from warmed ones.
  window.__lateDiag = async (trackId, secs = 8) => {
    const k = K();
    const renderer = k.renderer;
    k.launchRace(trackId);
    const t0 = performance.now();
    while (k.stateMachine.getState() !== 'RACE' && performance.now() - t0 < 15000) await sleep(5);
    const atRace = new Set(renderer.info.programs);
    const rs = k.raceScene.getRaceSession();
    const detach = await window.__attachBot(rs);
    await sleep(secs * 1000);
    detach();
    const late = renderer.info.programs.filter((p) => !atRace.has(p));
    const warmed = [...atRace];
    return {
      envAtEnd: !!k.raceScene.root.parent?.environment,
      late: late.map((p) => {
        const a = p.cacheKey.split(',');
        let best = null, bestD = 1e9;
        for (const q of warmed) {
          if (q.name !== p.name) continue;
          const b = q.cacheKey.split(',');
          let d = 0; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) d++;
          if (d < bestD) { bestD = d; best = b; }
        }
        const diff = [];
        if (best) for (let i = 0; i < Math.max(a.length, best.length); i++) if (a[i] !== best[i]) diff.push(`${i}:${best[i]}→${a[i]}`);
        return `${p.name || '(none)'} | ${best ? diff.slice(0, 6).join(' ') : 'NO TWIN: ' + p.cacheKey.slice(0, 90)}`;
      })
    };
  };

  // Launch a track and measure: warm-up time, render-call stalls, late shader compiles, frame times,
  // draw calls / triangles, and frames where the drawn player car did not move while at speed.
  window.__raceMeasure = async (trackId, secs = 20, settleSecs = 2) => {
    const k = K();
    const renderer = k.renderer;
    const origRender = renderer.render;
    const renderTimes = [];
    let frameId = 0;
    let lastFrameSeen = -1;
    let drawnPos = null;
    let root = null;
    renderer.render = function (s, c) {
      if (root && frameId !== lastFrameSeen && s.isScene) { lastFrameSeen = frameId; drawnPos = [root.position.x, root.position.z]; }
      const t = performance.now();
      const r = origRender.call(this, s, c);
      renderTimes.push([t, performance.now() - t]);
      return r;
    };
    const progs0 = renderer.info.programs.length;
    const tLaunch = performance.now();
    k.launchRace(trackId);
    while (k.stateMachine.getState() !== 'RACE' && performance.now() - tLaunch < 15000) await sleep(5);
    const tRace = performance.now();
    const atRace = new Set(renderer.info.programs);
    const texAtRace = renderer.info.memory.textures;
    const rs = k.raceScene.getRaceSession();
    root = rs.playerRacer.carWrapper.carPhysicsRoot;
    const detach = await window.__attachBot(rs);
    while ((rs.sessionState.raceState !== 'RACING' || rs.sessionState.elapsedRaceSeconds < settleSecs) && performance.now() - tRace < 20000) await sleep(20);
    const ft = [], calls = [], tris = [];
    let frozen = 0, movingFrames = 0, prev = null, last = performance.now();
    const tStart = performance.now();
    await new Promise((res) => {
      const f = (now) => {
        frameId++;
        ft.push(now - last); last = now;
        calls.push(renderer.info.render.calls); tris.push(renderer.info.render.triangles);
        if (drawnPos && prev && rs.playerRacer.controller.state.speedMps > 20) {
          movingFrames++;
          if (Math.hypot(drawnPos[0] - prev[0], drawnPos[1] - prev[1]) < 1e-6) frozen++;
        }
        prev = drawnPos;
        if (now - tStart < secs * 1000 && rs.sessionState.raceState === 'RACING') requestAnimationFrame(f); else res();
      };
      requestAnimationFrame(f);
    });
    renderer.render = origRender;
    detach();
    const late = renderer.info.programs.filter((p) => !atRace.has(p));
    const sorted = ft.slice(5).sort((a, b) => a - b);
    const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const after = renderTimes.filter(([t]) => t >= tRace), before = renderTimes.filter(([t]) => t < tRace);
    const maxOf = (a) => +a.reduce((m, [, d]) => Math.max(m, d), 0).toFixed(1);
    const avgOf = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
    return {
      trackId, w: innerWidth, h: innerHeight,
      warmupMs: Math.round(tRace - tLaunch), progsBefore: progs0, progsAtRace: atRace.size, lateCompiles: late.length,
      maxRenderDuringWarmupMs: maxOf(before), maxRenderInRaceMs: maxOf(after), slowInRace: after.filter(([, d]) => d > 30).map(([t, d]) => `${((t - tRace) / 1000).toFixed(2)}s:${Math.round(d)}ms`).slice(0, 8), texturesAtRace: texAtRace, texturesEnd: renderer.info.memory.textures, renderCallsOver30ms: after.filter(([, d]) => d > 30).length,
      frames: sorted.length, fps: +(1000 / avg).toFixed(1), avgMs: +avg.toFixed(2),
      p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2), p99Ms: +sorted[Math.floor(sorted.length * 0.99)].toFixed(2), maxMs: +sorted[sorted.length - 1].toFixed(1),
      callsAvg: avgOf(calls), callsMax: Math.max(...calls), trisAvgK: Math.round(avgOf(tris) / 1000), trisMaxK: Math.round(Math.max(...tris) / 1000),
      frozenFramesAtSpeedPct: +(100 * frozen / Math.max(1, movingFrames)).toFixed(1),
      raceSecs: +rs.sessionState.elapsedRaceSeconds.toFixed(1)
    };
  };
})();
