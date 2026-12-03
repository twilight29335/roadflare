import { DEFAULT_KEY_BINDINGS } from './SaveSystem.js';
import { INPUT_ACTIONS } from '../config/GameConfig.js';
import { clamp } from './MathUtils.js';

const KEY_LABELS = Object.freeze({
  Space: 'SPACE',
  ShiftLeft: 'SHIFT',
  ShiftRight: 'R-SHIFT',
  ControlLeft: 'CTRL',
  ControlRight: 'R-CTRL',
  AltLeft: 'ALT',
  AltRight: 'R-ALT',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backspace: 'BACKSPACE',
  CapsLock: 'CAPS',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '-',
  Equal: '='
});

export function formatKeyCode(code) {
  if (!code || typeof code !== 'string') return '?';
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6).toUpperCase()}`;
  return code.toUpperCase();
}

/**
 * Keyboard + Multi-Touch + Gamepad Input Manager supporting remappable driving controls,
 * active input-device detection ('keyboard' | 'gamepad' | 'touch'), focus-loss callbacks,
 * and nitro press edge detection for empty-tank feedback.
 */
export function createInputManager({ initialBindings = null, onFocusLost = null } = {}) {
  const keys = new Set();
  let bindings = { ...DEFAULT_KEY_BINDINGS, ...(initialBindings || {}) };
  const codeToAction = new Map();
  function rebuildBindingLookup() {
    codeToAction.clear();
    for (const action in bindings) {
      const code = bindings[action];
      if (code) codeToAction.set(code, action);
    }
  }
  rebuildBindingLookup();

  let activeDevice = 'keyboard';
  let hapticsEnabled = true;
  let rebindCaptureActive = false;
  let touchAutoGasEnabled = false;
  let touchDriftLatched = false;
  let raceContext = { raceState: 'RACING', speedMps: 0 };

  const touchState = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    handbrake: false,
    driftBrake: false,
    nitro: false,
    lookBack: false
  };
  let blocked = false;
  let resetQueued = false;
  let pauseQueued = false;
  let muteQueued = false;
  let cameraCycleQueued = false;
  let nitroAttemptQueued = false;

  const state = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false,
    lookBack: false
  };

  function clearTouchState() {
    touchState.left = false;
    touchState.right = false;
    touchState.throttle = false;
    touchState.brake = false;
    touchState.handbrake = false;
    touchState.driftBrake = false;
    touchState.nitro = false;
    touchState.lookBack = false;
    touchDriftLatched = false;
  }

  let prevPadPause = false;
  let prevPadCam = false;
  let prevPadReset = false;
  let prevNitroInput = false;

  function pollGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (gp && gp.connected) return gp;
    }
    return null;
  }

  function isActionKeyPressed(action, fallbackCode = null) {
    const primary = bindings[action];
    if (primary && keys.has(primary)) return true;
    const fb = fallbackCode ?? INPUT_ACTIONS[action]?.fallbackKey ?? null;
    if (fb && keys.has(fb)) {
      // Only honor secondary arrow/shift fallback if not explicitly bound to another action (O(1) zero-alloc lookup)
      const boundOwner = codeToAction.get(fb);
      return !boundOwner || boundOwner === action;
    }
    return false;
  }

  function recomputeState() {
    if (blocked) {
      state.throttle = 0;
      state.brake = 0;
      state.steer = 0;
      state.handbrake = false;
      state.nitro = false;
      state.lookBack = false;
      prevPadPause = false;
      prevPadCam = false;
      prevPadReset = false;
      prevNitroInput = false;
      return;
    }

    const touchAutoGas = touchAutoGasEnabled && activeDevice === 'touch';
    const isCountdown = raceContext.raceState === 'COUNTDOWN';
    const steerDirTouch = (touchState.right ? 1 : 0) - (touchState.left ? 1 : 0);
    if (!touchState.driftBrake || raceContext.speedMps <= 6.0) {
      touchDriftLatched = false;
    } else if (steerDirTouch !== 0 && raceContext.speedMps > 8.5) {
      touchDriftLatched = true;
    }
    const touchWantsDrift =
      touchState.driftBrake &&
      (touchDriftLatched || (steerDirTouch !== 0 && raceContext.speedMps > 8.5));
    const touchWantsBrake =
      touchState.brake || (touchState.driftBrake && !touchWantsDrift);

    const up =
      isActionKeyPressed('throttle', 'ArrowUp') ||
      touchState.throttle ||
      (touchAutoGas && (isCountdown ? touchState.nitro : !touchWantsBrake));
    const down = isActionKeyPressed('brake', 'ArrowDown') || touchWantsBrake;
    const left = isActionKeyPressed('steerLeft', 'ArrowLeft') || touchState.left;
    const right = isActionKeyPressed('steerRight', 'ArrowRight') || touchState.right;

    let throttle = up ? (touchAutoGas && touchWantsDrift && !isCountdown ? 0.65 : 1) : 0;
    let brake = down ? 1 : 0;
    let steer = (right ? 1 : 0) - (left ? 1 : 0);
    let handbrake = isActionKeyPressed('handbrake') || touchState.handbrake || touchWantsDrift;
    let nitro =
      isActionKeyPressed('nitro', bindings.nitro === 'ShiftLeft' ? 'ShiftRight' : null) ||
      (touchState.nitro && !(touchAutoGas && isCountdown));
    let lookBack = isActionKeyPressed('lookBack', 'KeyQ') || touchState.lookBack;

    const gp = pollGamepad();
    if (gp) {
      const btns = gp.buttons || [];
      const axes = gp.axes || [];
      const rt = btns[7]?.value || 0;
      const lt = btns[6]?.value || 0;
      const gpThrottle = Math.max(rt, btns[0]?.pressed ? 1 : 0);
      const gpBrake = Math.max(lt, btns[2]?.pressed ? 1 : 0);

      const rawStick = axes[0] || 0;
      const deadzone = 0.14;
      let gpSteer = 0;
      if (Math.abs(rawStick) > deadzone) {
        const norm = (Math.abs(rawStick) - deadzone) / (1 - deadzone);
        gpSteer = Math.sign(rawStick) * Math.min(1, norm);
      }
      if (btns[14]?.pressed) gpSteer = -1;
      if (btns[15]?.pressed) gpSteer = 1;

      const gpHandbrake = Boolean(btns[1]?.pressed || btns[5]?.pressed);
      const gpNitro = Boolean(btns[3]?.pressed || btns[4]?.pressed);
      const gpLookBack = Boolean(btns[11]?.pressed || btns[13]?.pressed);

      if (
        gpThrottle > 0.15 ||
        gpBrake > 0.15 ||
        Math.abs(gpSteer) > 0.15 ||
        gpHandbrake ||
        gpNitro ||
        gpLookBack
      ) {
        activeDevice = 'gamepad';
      }

      if (gpThrottle > throttle) throttle = gpThrottle;
      if (gpBrake > brake) brake = gpBrake;
      if (Math.abs(gpSteer) > Math.abs(steer)) steer = gpSteer;
      if (gpHandbrake) handbrake = true;
      if (gpNitro) nitro = true;
      if (gpLookBack) lookBack = true;

      const padPause = Boolean(btns[9]?.pressed);
      if (padPause && !prevPadPause) {
        activeDevice = 'gamepad';
        pauseQueued = true;
      }
      prevPadPause = padPause;

      const padCam = Boolean(btns[8]?.pressed);
      if (padCam && !prevPadCam) {
        activeDevice = 'gamepad';
        cameraCycleQueued = true;
      }
      prevPadCam = padCam;

      const padReset = Boolean(btns[12]?.pressed);
      if (padReset && !prevPadReset) {
        activeDevice = 'gamepad';
        resetQueued = true;
      }
      prevPadReset = padReset;
    }

    if (nitro && !prevNitroInput) {
      nitroAttemptQueued = true;
    }
    prevNitroInput = nitro;

    state.throttle = throttle;
    state.brake = brake;
    state.steer = steer;
    state.handbrake = handbrake;
    state.nitro = nitro;
    state.lookBack = lookBack;
  }

  function onKeyDown(e) {
    if (rebindCaptureActive) return;
    const code = e.code;
    if (
      !blocked &&
      (code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space')
    ) {
      e.preventDefault();
    }

    activeDevice = 'keyboard';

    if (!e.repeat) {
      if (code === 'KeyP' || code === 'Escape') pauseQueued = true;
      if (code === 'KeyM') muteQueued = true;
      if (!blocked && code === bindings.reset) resetQueued = true;
      if (!blocked && code === bindings.camera) cameraCycleQueued = true;
    }

    keys.add(code);
    recomputeState();
  }

  function onKeyUp(e) {
    keys.delete(e.code);
    recomputeState();
  }

  function onBlur() {
    keys.clear();
    clearTouchState();
    recomputeState();
    if (typeof onFocusLost === 'function') {
      onFocusLost();
    }
  }

  function triggerHaptic(weakMagnitude = 0.3, strongMagnitude = 0.6, durationMs = 90) {
    if (!hapticsEnabled || blocked || activeDevice !== 'gamepad') return;
    const gp = pollGamepad();
    const act = gp?.vibrationActuator;
    if (!act || typeof act.playEffect !== 'function') return;
    try {
      const promise = act.playEffect('dual-rumble', {
        startDelay: 0,
        duration: clamp(durationMs, 15, 450),
        weakMagnitude: clamp(weakMagnitude, 0, 1),
        strongMagnitude: clamp(strongMagnitude, 0, 1)
      });
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {});
      }
    } catch {
      // Ignore unsupported actuator options
    }
  }

  function onGamepadDisconnected() {
    if (activeDevice === 'gamepad' && !pollGamepad()) {
      keys.clear();
      clearTouchState();
      recomputeState();
      if (!blocked && typeof onFocusLost === 'function') {
        onFocusLost();
      }
    }
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('gamepaddisconnected', onGamepadDisconnected);

  return {
    state,
    recomputeState,
    getActiveDevice: () => activeDevice,
    setActiveDevice(dev) {
      if ((dev === 'keyboard' || dev === 'gamepad' || dev === 'touch') && activeDevice !== dev) {
        activeDevice = dev;
        recomputeState();
      }
    },
    setTouchAutoAccelerate(enabled) {
      touchAutoGasEnabled = Boolean(enabled);
      recomputeState();
    },
    setHapticsEnabled(enabled) {
      hapticsEnabled = Boolean(enabled);
    },
    triggerHaptic,
    setRaceContext({ raceState = 'RACING', speedMps = 0 } = {}) {
      raceContext.raceState = raceState || 'RACING';
      raceContext.speedMps = typeof speedMps === 'number' && Number.isFinite(speedMps) ? speedMps : 0;
    },
    getBindings: () => ({ ...bindings }),
    setKeyBindings(nextBindings) {
      if (nextBindings && typeof nextBindings === 'object') {
        bindings = { ...DEFAULT_KEY_BINDINGS, ...nextBindings };
        rebuildBindingLookup();
        recomputeState();
      }
    },
    setRebindCaptureActive(active) {
      rebindCaptureActive = Boolean(active);
      if (rebindCaptureActive) {
        keys.clear();
        recomputeState();
      }
    },
    setTouchControl(controlName, active) {
      if (controlName in touchState) {
        if (active) activeDevice = 'touch';
        touchState[controlName] = Boolean(active);
        recomputeState();
      }
    },
    clearTouchControls() {
      clearTouchState();
      recomputeState();
    },
    triggerCameraCycle() {
      if (!blocked) cameraCycleQueued = true;
    },
    triggerReset() {
      if (!blocked) resetQueued = true;
    },
    setBlocked(flag) {
      blocked = Boolean(flag);
      if (blocked) {
        keys.clear();
        clearTouchState();
        resetQueued = false;
        cameraCycleQueued = false;
        nitroAttemptQueued = false;
      }
      recomputeState();
    },
    consumePause() {
      const v = pauseQueued;
      pauseQueued = false;
      return v;
    },
    consumeReset() {
      const v = resetQueued;
      resetQueued = false;
      return v;
    },
    consumeMute() {
      const v = muteQueued;
      muteQueued = false;
      return v;
    },
    consumeCameraCycle() {
      const v = cameraCycleQueued;
      cameraCycleQueued = false;
      return v;
    },
    consumeNitroAttempt() {
      const v = nitroAttemptQueued;
      nitroAttemptQueued = false;
      return v;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
    }
  };
}
