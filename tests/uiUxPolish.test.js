import { describe, it, expect, vi } from 'vitest';
import { createSaveSystem, DEFAULT_KEY_BINDINGS } from '../src/core/SaveSystem.js';
import { createInputManager, formatKeyCode } from '../src/core/InputManager.js';
import { formatSpeedValue, getSpeedUnitLabel, createHudController } from '../src/ui/HudController.js';

describe('UI/UX Accessibility, Remappable Controls & Cup Progression Polish', () => {
  it('persists accessibility, UI scale, speed unit, UI volume & custom key bindings while rejecting reserved keys', () => {
    const mem = new Map();
    const store = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v)
    };

    const save = createSaveSystem(store);
    expect(save.data.settings.uiScale).toBe(1.0);
    expect(save.data.settings.speedUnit).toBe('kmh');
    expect(save.data.settings.uiVolume).toBe(0.85);
    expect(save.data.settings.drivingHints).toBe(true);
    expect(save.data.settings.keyBindings).toEqual(DEFAULT_KEY_BINDINGS);

    save.updateSettings({
      uiScale: 1.15,
      speedUnit: 'mph',
      uiVolume: 0.5,
      drivingHints: false,
      reducedMotion: true,
      keyBindings: {
        throttle: 'KeyI',
        handbrake: 'KeyJ',
        reset: 'Escape' // Reserved key must be rejected and fall back safely
      }
    });

    const reloaded = createSaveSystem(store);
    expect(reloaded.data.settings.uiScale).toBeCloseTo(1.15, 2);
    expect(reloaded.data.settings.speedUnit).toBe('mph');
    expect(reloaded.data.settings.uiVolume).toBeCloseTo(0.5, 2);
    expect(reloaded.data.settings.drivingHints).toBe(false);
    expect(reloaded.data.settings.reducedMotion).toBe(true);
    expect(reloaded.data.settings.keyBindings.throttle).toBe('KeyI');
    expect(reloaded.data.settings.keyBindings.handbrake).toBe('KeyJ');
    expect(reloaded.data.settings.keyBindings.reset).toBe('KeyR');

    // Resetting settings to defaults preserves in-session race records
    reloaded.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 105.0
    });
    const bestBefore = reloaded.data.tracks['greenvale-circuit'].bestTimeSec;
    expect(bestBefore).toBeCloseTo(105.0, 2);

    reloaded.resetSettingsToDefaults();
    expect(reloaded.data.settings.speedUnit).toBe('kmh');
    expect(reloaded.data.settings.keyBindings).toEqual(DEFAULT_KEY_BINDINGS);
    expect(reloaded.data.tracks['greenvale-circuit'].bestTimeSec).toBeCloseTo(bestBefore, 2);
  });

  it('records Cup completion without awarding CP or level progression', () => {
    const save = createSaveSystem({ getItem: () => null, setItem: () => {} });
    const raceOut = save.recordRaceResult({
      trackId: 'redrock-canyon-gp',
      rank: 4,
      totalTimeSec: 96.0,
      difficultyId: 'rookie'
    });
    expect(raceOut.pointsGained).toBe(0);
    expect(raceOut.leveledUp).toBe(false);

    const cupOut = save.recordCupCompletion(1);
    expect(cupOut.cupBonusFp).toBe(0);
    expect(cupOut.leveledUp).toBe(false);
    expect(save.data.career.cupWins).toBe(1);
  });

  it('formats key codes and KM/H vs MPH speed values accurately', () => {
    expect(formatKeyCode('KeyW')).toBe('W');
    expect(formatKeyCode('Space')).toBe('SPACE');
    expect(formatKeyCode('ShiftLeft')).toBe('SHIFT');
    expect(formatKeyCode('ArrowUp')).toBe('↑');
    expect(formatKeyCode('Digit4')).toBe('4');

    expect(formatSpeedValue(200, 'kmh')).toBe(200);
    expect(formatSpeedValue(200, 'mph')).toBe(124);
    expect(getSpeedUnitLabel('kmh')).toBe('KM/H');
    expect(getSpeedUnitLabel('mph')).toBe('MPH');
  });

  it('supports remappable keys, touch device detection, nitro attempt edge, and focus-loss callback in InputManager', () => {
    // Provide minimal window stub for Node Vitest environment
    const listeners = new Map();
    const origWindow = globalThis.window;
    globalThis.window = {
      addEventListener: (type, fn) => listeners.set(type, fn),
      removeEventListener: (type) => listeners.delete(type)
    };

    try {
      const onFocusLost = vi.fn();
      const im = createInputManager({
        initialBindings: { ...DEFAULT_KEY_BINDINGS, throttle: 'KeyI', nitro: 'KeyK' },
        onFocusLost
      });

      const keydown = listeners.get('keydown');
      const keyup = listeners.get('keyup');
      const blur = listeners.get('blur');

      keydown({ code: 'KeyI', repeat: false, preventDefault: () => {} });
      expect(im.state.throttle).toBe(1);
      expect(im.getActiveDevice()).toBe('keyboard');

      // ArrowUp fallback still works alongside custom primary throttle key
      keyup({ code: 'KeyI' });
      expect(im.state.throttle).toBe(0);
      keydown({ code: 'ArrowUp', repeat: false, preventDefault: () => {} });
      expect(im.state.throttle).toBe(1);

      // Nitro edge attempt fires once per press
      expect(im.consumeNitroAttempt()).toBe(false);
      keydown({ code: 'KeyK', repeat: false, preventDefault: () => {} });
      expect(im.state.nitro).toBe(1 ? true : false);
      expect(im.consumeNitroAttempt()).toBe(true);
      expect(im.consumeNitroAttempt()).toBe(false);

      // Touch control switches active device to 'touch'
      im.setTouchControl('handbrake', true);
      expect(im.getActiveDevice()).toBe('touch');
      expect(im.state.handbrake).toBe(true);

      // Focus loss clears active inputs and triggers auto-pause callback
      blur();
      expect(im.state.throttle).toBe(0);
      expect(im.state.handbrake).toBe(false);
      expect(onFocusLost).toHaveBeenCalledTimes(1);

      im.dispose();
    } finally {
      globalThis.window = origWindow;
    }
  });

  it('supports mobile auto-accelerate, countdown N2O rev, combined drift/brake, and keyboard override in InputManager', () => {
    const listeners = new Map();
    const origWindow = globalThis.window;
    globalThis.window = {
      addEventListener: (type, fn) => listeners.set(type, fn),
      removeEventListener: (type) => listeners.delete(type)
    };

    try {
      const im = createInputManager();
      im.setTouchAutoAccelerate(true);
      im.setActiveDevice('touch');

      // During countdown: idle by default, N2O revs throttle for launch without consuming nitro
      im.setRaceContext({ raceState: 'COUNTDOWN', speedMps: 0 });
      im.recomputeState();
      expect(im.state.throttle).toBe(0);
      expect(im.state.nitro).toBe(false);

      im.setTouchControl('nitro', true);
      expect(im.state.throttle).toBe(1);
      expect(im.state.nitro).toBe(false);
      im.setTouchControl('nitro', false);

      // During racing: auto-accelerates without touching Gas; N2O activates alongside auto-gas
      im.setRaceContext({ raceState: 'RACING', speedMps: 25 });
      im.recomputeState();
      expect(im.state.throttle).toBe(1);
      expect(im.state.brake).toBe(0);

      im.setTouchControl('nitro', true);
      expect(im.state.throttle).toBe(1);
      expect(im.state.nitro).toBe(true);
      im.setTouchControl('nitro', false);

      // Combined drift/brake: straight -> brake (throttle 0); steering at speed -> handbrake drift
      im.setTouchControl('driftBrake', true);
      expect(im.state.brake).toBe(1);
      expect(im.state.handbrake).toBe(false);
      expect(im.state.throttle).toBe(0);

      im.setTouchControl('left', true);
      expect(im.state.steer).toBe(-1);
      expect(im.state.handbrake).toBe(true);
      expect(im.state.brake).toBe(0);
      expect(im.state.throttle).toBeCloseTo(0.65, 2);

      // Releasing steer momentarily mid-drift stays latched in drift instead of slamming brakes
      im.setTouchControl('left', false);
      expect(im.state.steer).toBe(0);
      expect(im.state.handbrake).toBe(true);
      expect(im.state.brake).toBe(0);

      // Slowing below threshold switches back to brake/reverse
      im.setRaceContext({ raceState: 'RACING', speedMps: 4 });
      im.recomputeState();
      expect(im.state.brake).toBe(1);
      expect(im.state.handbrake).toBe(false);
      expect(im.state.throttle).toBe(0);

      im.clearTouchControls();

      // Keyboard input immediately disables touch auto-gas
      const keydown = listeners.get('keydown');
      const keyup = listeners.get('keyup');
      keydown({ code: 'KeyA', repeat: false, preventDefault: () => {} });
      expect(im.getActiveDevice()).toBe('keyboard');
      expect(im.state.throttle).toBe(0);
      keyup({ code: 'KeyA' });

      im.dispose();
    } finally {
      globalThis.window = origWindow;
    }
  });

  it('keeps redline shift LEDs steady without strobing when reducedMotion is enabled', () => {
    const makeEl = () => {
      const classes = new Set();
      return {
        className: '',
        textContent: '',
        innerHTML: '',
        style: {},
        classList: {
          toggle: (c, force) => {
            if (force === undefined) {
              if (classes.has(c)) classes.delete(c);
              else classes.add(c);
            } else if (force) {
              classes.add(c);
            } else {
              classes.delete(c);
            }
          },
          add: (c) => classes.add(c),
          remove: (c) => classes.delete(c),
          contains: (c) => classes.has(c)
        },
        setAttribute: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {}
      };
    };

    const leds = Array.from({ length: 6 }, () => makeEl());
    const shiftWrap = { ...makeEl(), querySelectorAll: () => leds };
    const countdownEl = makeEl();
    const posPlateEl = makeEl();
    const origDoc = globalThis.document;
    const origNow = performance.now;

    globalThis.document = {
      getElementById: (id) => {
        if (id === 'hud-shift-leds') return shiftWrap;
        if (id === 'hud-countdown') return countdownEl;
        if (id === 'hud-pos-plate') return posPlateEl;
        return null;
      }
    };

    try {
      const hud = createHudController();
      hud.setHudPreferences({ reducedMotion: true });

      const session = {
        sessionState: {
          raceState: 'RACING',
          mode: 'race',
          playerRank: 2,
          totalRacers: 6,
          isLoop: false,
          elapsedRaceSeconds: 10,
          goBannerTimer: 0,
          countdownSeconds: 0,
          lastSplitTimer: 0,
          calloutTimer: 0,
          toastTimer: 0,
          rivalProxLeft: 0,
          rivalProxRight: 0
        },
        playerRacer: { lap: 1, lapStartTimeSec: 0, bestLapSec: null, nextCheckpointIndex: 0 },
        racers: [],
        getLiveStandings: () => []
      };
      const pc = {
        state: {
          rpmNorm: 0.95,
          speedKmh: 210,
          gear: '5',
          nitroAmount: 50,
          normalizedProgress: 0.3,
          upcomingTurnDir: 0
        }
      };

      // Alternate between odd & even parity of Math.floor(now * 0.018): with reducedMotion, LED 0 must remain steady.
      performance.now = () => 0;
      hud.update({ raceSession: session, playerController: pc, dt: 0.02 });
      expect(leds[0].className).toBe('shift-led green');

      performance.now = () => 60;
      hud.update({ raceSession: session, playerController: pc, dt: 0.02 });
      expect(leds[0].className).toBe('shift-led green');
      expect(leds[5].className).toBe('shift-led red');

      // With reducedMotion off, parity=1 turns off LED 0 when rpmNorm is just below 100% or blinks redline
      hud.setHudPreferences({ reducedMotion: false });
      pc.state.rpmNorm = 0.91;
      performance.now = () => 60; // Math.floor(60 * 0.018) = 1 (odd -> blink off)
      hud.update({ raceSession: session, playerController: pc, dt: 0.02 });
      expect(leds[5].className).toBe('shift-led');
    } finally {
      performance.now = origNow;
      globalThis.document = origDoc;
    }
  });
});
