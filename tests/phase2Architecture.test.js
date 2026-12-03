import { describe, it, expect, vi } from 'vitest';
import {
  SIMULATION_CONFIG,
  VEHICLE_TUNING_CONFIG,
  RACE_RULES_CONFIG,
  AI_TUNING_CONFIG,
  CAMERA_CONFIG,
  AUDIO_CONFIG,
  INPUT_ACTIONS
} from '../src/config/GameConfig.js';
import { clamp, lerp, smoothstep, wrapAngleRad, expDampFactor, vec3Create } from '../src/core/MathUtils.js';
import { createEventBus, GAME_EVENTS } from '../src/core/EventBus.js';
import { createCupSessionManager } from '../src/race/CupSessionManager.js';
import { createRaceSessionController } from '../src/race/RaceSessionController.js';
import { AI_STATES, createAiRivalController } from '../src/race/AiRivalController.js';
import { findClearestResetLane } from '../src/race/RacingLine.js';
import { createArcadeVehicleController } from '../src/vehicle/ArcadeVehicleController.js';
import { TRACK_DEFINITIONS, TRACK_LIST } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';

describe('Phase 2 Architecture: GameConfig, MathUtils, EventBus & CupSessionManager', () => {
  it('exposes frozen centralized GameConfig blocks and Unity Input System bindings', () => {
    expect(Object.isFrozen(SIMULATION_CONFIG)).toBe(true);
    expect(Object.isFrozen(VEHICLE_TUNING_CONFIG)).toBe(true);
    expect(Object.isFrozen(RACE_RULES_CONFIG)).toBe(true);
    expect(Object.isFrozen(AI_TUNING_CONFIG)).toBe(true);
    expect(Object.isFrozen(CAMERA_CONFIG)).toBe(true);
    expect(Object.isFrozen(AUDIO_CONFIG)).toBe(true);
    expect(Object.isFrozen(INPUT_ACTIONS)).toBe(true);

    expect(VEHICLE_TUNING_CONFIG.launchSweetSpotMinRpmNorm).toBe(0.54);
    expect(VEHICLE_TUNING_CONFIG.launchSweetSpotMaxRpmNorm).toBe(0.88);
    expect(INPUT_ACTIONS.throttle.map).toBe('Driving');
    expect(INPUT_ACTIONS.throttle.unityBindings).toContain('<Gamepad>/rightTrigger');
    expect(INPUT_ACTIONS.pause.map).toBe('UI');
  });

  it('computes pure MathUtils helpers accurately including frame-rate-independent expDampFactor', () => {
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(smoothstep(0, 10, 5)).toBe(0.5);
    expect(wrapAngleRad(Math.PI * 1.5)).toBeCloseTo(-Math.PI * 0.5, 6);
    expect(vec3Create(1, 2, 3)).toEqual({ x: 1, y: 2, z: 3 });

    // Running 1 second at 50 Hz vs 60 Hz vs 120 Hz must converge to the exact same value
    const stepFor = (hz, rate = 8) => {
      let val = 0;
      const dt = 1 / hz;
      for (let i = 0; i < hz; i++) {
        val += (1 - val) * expDampFactor(rate, dt);
      }
      return val;
    };
    expect(stepFor(50)).toBeCloseTo(stepFor(60), 6);
    expect(stepFor(120)).toBeCloseTo(stepFor(60), 6);
  });

  it('emits typed GAME_EVENTS on EventBus from RaceSessionController', () => {
    const bus = createEventBus();
    const ticks = [];
    const finishes = [];
    const unsubTick = bus.on(GAME_EVENTS.COUNTDOWN_TICK, (n) => ticks.push(n));
    const unsubFin = bus.on(GAME_EVENTS.RACE_FINISHED, (s) => finishes.push(s));

    const sampled = buildSampledTrack(TRACK_DEFINITIONS['harbor-town-sprint'], { spacingMeters: 8.0 });
    const makeStubCar = () => {
      const pos = vec3Create();
      return {
        carPhysicsRoot: {
          position: {
            get x() { return pos.x; },
            set x(v) { pos.x = v; },
            get y() { return pos.y; },
            set y(v) { pos.y = v; },
            get z() { return pos.z; },
            set z(v) { pos.z = v; },
            set(x, y, z) { pos.x = x; pos.y = y; pos.z = z; }
          }
        },
        setPose(x, y, z) { pos.x = x; pos.y = y; pos.z = z; },
        applyVisualFeedback() {}
      };
    };
    const pCar = makeStubCar();
    const pCtrl = createArcadeVehicleController({ carWrapper: pCar, sampledTrack: sampled });
    const session = createRaceSessionController({
      sampledTrack: sampled,
      playerCar: pCar,
      playerController: pCtrl,
      aiRivals: [],
      eventBus: bus
    });
    session.resetRace();
    for (let i = 0; i < 200; i++) session.updateFixed(1 / 60, { throttle: 0.7, brake: 0, steer: 0 });
    expect(ticks).toEqual([3, 2, 1, 0]);

    const finishCp = sampled.checkpoints[sampled.checkpoints.length - 1];
    session.playerRacer.passedCheckpointsInLap = sampled.checkpoints.length - 1;
    session.playerRacer.nextCheckpointIndex = sampled.checkpoints.length - 1;
    session.playerRacer.lastSampleDist = finishCp.distanceMeters - 5;
    pCtrl.placeAtTrackDistance(finishCp.distanceMeters + 2, 0);
    session.updateFixed(1 / 60, { throttle: 1, brake: 0, steer: 0 });
    for (let i = 0; i < 150 && finishes.length === 0; i++) {
      session.updateFixed(1 / 60, { throttle: 0, brake: 0, steer: 0 });
    }
    expect(finishes.length).toBe(1);
    expect(finishes[0].trackId).toBe('harbor-town-sprint');

    unsubTick();
    unsubFin();
  });

  it('manages Roadflare Cup standings, reverse-order grid slots, and completion cleanly', () => {
    const recordCupCompletion = vi.fn();
    const cup = createCupSessionManager({ saveSystem: { recordCupCompletion } });
    const ids = TRACK_LIST.map((t) => t.id);
    cup.start(ids);
    expect(cup.isActive()).toBe(true);
    expect(cup.getGridSlots()).toBeNull(); // Round 1 uses default grid

    const r1 = cup.recordRoundResult([
      { id: 'player', isPlayer: true, name: 'You', rank: 1, dotColor: '#ff5a1f' },
      { id: 'rival-1', isPlayer: false, name: 'Balong', rank: 2, dotColor: '#38bdf8' },
      { id: 'rival-2', isPlayer: false, name: 'Kyla', rank: 3, dotColor: '#38bdf8' },
      { id: 'rival-3', isPlayer: false, name: 'Niel', rank: 4, dotColor: '#38bdf8' },
      { id: 'rival-4', isPlayer: false, name: 'Lances', rank: 5, dotColor: '#38bdf8' },
      { id: 'rival-5', isPlayer: false, name: 'Miggs', rank: 6, dotColor: '#38bdf8' }
    ]);
    expect(r1.isFinalRound).toBe(false);
    expect(r1.playerCupRank).toBe(1);

    const nextTrack = cup.advanceRound();
    expect(nextTrack).toBe(ids[1]);
    // Reverse championship order: player (25 pts) starts last (slot 5), rival-5 (8 pts) starts pole (slot 0)
    const slots = cup.getGridSlots();
    expect(slots[0]).toBe(5);
    expect(slots[5]).toBe(0);

    cup.advanceRound();
    const r3 = cup.recordRoundResult([
      { id: 'player', isPlayer: true, name: 'You', rank: 1, dotColor: '#ff5a1f' },
      { id: 'rival-1', isPlayer: false, name: 'Balong', rank: 2, dotColor: '#38bdf8' },
      { id: 'rival-2', isPlayer: false, name: 'Kyla', rank: 3, dotColor: '#38bdf8' },
      { id: 'rival-3', isPlayer: false, name: 'Niel', rank: 4, dotColor: '#38bdf8' },
      { id: 'rival-4', isPlayer: false, name: 'Lances', rank: 5, dotColor: '#38bdf8' },
      { id: 'rival-5', isPlayer: false, name: 'Miggs', rank: 6, dotColor: '#38bdf8' }
    ]);
    expect(r3.isFinalRound).toBe(true);
    expect(recordCupCompletion).toHaveBeenCalledWith(1);
  });

  it('guards ArcadeVehicleController against invalid dt/NaN and exposes AI_STATES + findClearestResetLane', () => {
    const sampled = buildSampledTrack(TRACK_DEFINITIONS['greenvale-circuit'], { spacingMeters: 8.0 });
    const pos = vec3Create();
    const pCar = {
      carPhysicsRoot: { position: pos },
      setPose(x, y, z) { pos.x = x; pos.y = y; pos.z = z; },
      applyVisualFeedback() {}
    };
    const ctrl = createArcadeVehicleController({ carWrapper: pCar, sampledTrack: sampled });
    ctrl.placeAtTrackDistance(20, 0);
    const snapX = pos.x;

    // Invalid dt must no-op cleanly
    ctrl.fixedUpdate(0, { throttle: 1 });
    ctrl.fixedUpdate(Number.NaN, { throttle: 1 });
    expect(pos.x).toBe(snapX);

    // Corrupted non-finite velocity/position recovers back onto track safely
    ctrl.state.velocityX = Number.NaN;
    pos.z = Number.POSITIVE_INFINITY;
    ctrl.fixedUpdate(1 / 60, { throttle: 0 });
    expect(Number.isFinite(pos.x)).toBe(true);
    expect(Number.isFinite(pos.z)).toBe(true);
    expect(Number.isFinite(ctrl.state.velocityX)).toBe(true);

    // AI_STATES & findClearestResetLane pick an unoccupied lane away from centerline blocker
    expect(AI_STATES.LAUNCH).toBe('LAUNCH');
    expect(AI_STATES.RECOVERING).toBe('RECOVERING');
    const s100 = sampled.getSampleAtDistance(100);
    const selfStub = { carWrapper: pCar };
    const blocker = { carWrapper: { carPhysicsRoot: { position: { x: s100.position.x, y: s100.position.y, z: s100.position.z } } } };
    const lane = findClearestResetLane(sampled, 100, [selfStub, blocker], selfStub);
    expect(Math.abs(lane)).toBeGreaterThan(0);

    const ai = createAiRivalController({
      profile: { id: 'rival-1', name: 'Balong', skill: 1, aggression: 0.7 },
      carWrapper: pCar,
      vehicleController: ctrl
    });
    ai.reset('pro');
    expect(ai.aiState.behaviorState).toBe(AI_STATES.LAUNCH);
  });
});
