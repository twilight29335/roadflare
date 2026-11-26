import { describe, it, expect, vi } from 'vitest';
import { createSaveSystem, DEFAULT_KEY_BINDINGS } from '../src/core/SaveSystem.js';
import { createInputManager, formatKeyCode } from '../src/core/InputManager.js';
import { formatSpeedValue, getSpeedUnitLabel } from '../src/ui/HudController.js';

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

    // Resetting settings to defaults preserves in-session race records & festival points
    reloaded.recordRaceResult({
      trackId: 'greenvale-circuit',
      rank: 1,
      totalTimeSec: 105.0
    });
    const fpBefore = reloaded.data.career.festivalPoints;
    expect(fpBefore).toBeGreaterThan(200);

    reloaded.resetSettingsToDefaults();
    expect(reloaded.data.settings.speedUnit).toBe('kmh');
    expect(reloaded.data.settings.keyBindings).toEqual(DEFAULT_KEY_BINDINGS);
    expect(reloaded.data.career.festivalPoints).toBe(fpBefore);
  });

  it('returns accurate Cup Finale bonus FP and rank-up flag from recordCupCompletion', () => {
    const save = createSaveSystem({ getItem: () => null, setItem: () => {} });
    const raceOut = save.recordRaceResult({
      trackId: 'redrock-canyon-gp',
      rank: 4,
      totalTimeSec: 96.0,
      difficultyId: 'rookie'
    });
    expect(raceOut.driverProfile.level).toBe(1);

    // Winning the Cup (+300 FP) pushes total above 300 FP (LV.2 Club Racer)
    const cupOut = save.recordCupCompletion(1);
    expect(cupOut.cupBonusFp).toBe(300);
    expect(cupOut.level).toBeGreaterThanOrEqual(2);
    expect(cupOut.leveledUp).toBe(true);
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
});
