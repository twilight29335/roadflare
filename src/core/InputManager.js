/**
 * Keyboard Input Manager (`PROJECT_BRIEF.md` §3, `GAME_DESIGN_DOCUMENT.md` §2.4).
 *
 * Key Bindings:
 * - Throttle / Accelerate: `KeyW` or `ArrowUp`
 * - Brake / Reverse:       `KeyS` or `ArrowDown`
 * - Steer Left:            `KeyA` or `ArrowLeft`
 * - Steer Right:           `KeyD` or `ArrowRight`
 * - Handbrake / Drift:     `Space`
 * - Nitro Boost:           `ShiftLeft` or `ShiftRight`
 * - Safe Track Reset:      `KeyR`
 * - Pause / Menu Toggle:   `Escape` or `KeyP`
 * - Audio Mute Toggle:     `KeyM`
 *
 * Automatically ignores driving input while paused, when a UI control holds focus,
 * or when the window loses focus.
 */

const UI_FOCUS_TAGS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);

export function createInputManager() {
  const heldCodes = new Set();

  const state = {
    throttle: 0,
    brake: 0,
    steerLeft: 0,
    steerRight: 0,
    steerAxis: 0, // +1 = left, -1 = right (matches +Y right-hand yaw rotation)
    handbrake: false,
    nitro: false,
    blockedByPauseOrMenu: false
  };

  let pendingReset = false;
  let pendingPause = false;
  let pendingMute = false;

  function isUiElementFocused() {
    if (typeof document === 'undefined' || !document.activeElement) {
      return false;
    }
    const tag = document.activeElement.tagName;
    return UI_FOCUS_TAGS.has(tag);
  }

  function isDrivingInputBlocked() {
    return state.blockedByPauseOrMenu || isUiElementFocused();
  }

  function clearDrivingState() {
    state.throttle = 0;
    state.brake = 0;
    state.steerLeft = 0;
    state.steerRight = 0;
    state.steerAxis = 0;
    state.handbrake = false;
    state.nitro = false;
  }

  function recomputeState() {
    if (isDrivingInputBlocked()) {
      clearDrivingState();
      return;
    }

    const up = heldCodes.has('KeyW') || heldCodes.has('ArrowUp');
    const down = heldCodes.has('KeyS') || heldCodes.has('ArrowDown');
    const left = heldCodes.has('KeyA') || heldCodes.has('ArrowLeft');
    const right = heldCodes.has('KeyD') || heldCodes.has('ArrowRight');

    state.throttle = up ? 1 : 0;
    state.brake = down ? 1 : 0;
    state.steerLeft = left ? 1 : 0;
    state.steerRight = right ? 1 : 0;
    state.steerAxis = (left ? 1 : 0) - (right ? 1 : 0);
    state.handbrake = heldCodes.has('Space');
    state.nitro = heldCodes.has('ShiftLeft') || heldCodes.has('ShiftRight');
  }

  function onKeyDown(event) {
    const code = event.code;

    // Pause toggle works regardless of driving block
    if ((code === 'Escape' || code === 'KeyP') && !event.repeat) {
      pendingPause = true;
    }

    if (code === 'KeyM' && !event.repeat && !isUiElementFocused()) {
      pendingMute = true;
    }

    if (isDrivingInputBlocked()) {
      return;
    }

    // Prevent browser page scroll on Arrow keys or Space while driving
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      event.preventDefault();
    }

    if (code === 'KeyR' && !event.repeat) {
      pendingReset = true;
    }

    heldCodes.add(code);
    recomputeState();
  }

  function onKeyUp(event) {
    heldCodes.delete(event.code);
    recomputeState();
  }

  function releaseAllKeys() {
    heldCodes.clear();
    pendingReset = false;
    clearDrivingState();
  }

  function onVisibilityChange() {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      releaseAllKeys();
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAllKeys);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
  }

  return {
    state,
    recomputeState,
    releaseAllKeys,
    setBlocked(blocked) {
      state.blockedByPauseOrMenu = Boolean(blocked);
      if (state.blockedByPauseOrMenu) {
        clearDrivingState();
      } else {
        recomputeState();
      }
    },
    isDrivingInputBlocked,
    consumeReset() {
      const val = pendingReset;
      pendingReset = false;
      return val;
    },
    consumePause() {
      const val = pendingPause;
      pendingPause = false;
      return val;
    },
    consumeMute() {
      const val = pendingMute;
      pendingMute = false;
      return val;
    },
    dispose() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', releaseAllKeys);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
      }
    }
  };
}
