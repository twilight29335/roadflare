/**
 * Keyboard Input Manager supporting driving controls + camera switch (C) + look-back (B/Q).
 * Cleanly blocks driving inputs when a menu or pause overlay is active.
 */
export function createInputManager() {
  const keys = new Set();
  let blocked = false;
  let resetQueued = false;
  let pauseQueued = false;
  let muteQueued = false;
  let cameraCycleQueued = false;

  const state = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false,
    lookBack: false
  };

  function recomputeState() {
    if (blocked) {
      state.throttle = 0;
      state.brake = 0;
      state.steer = 0;
      state.handbrake = false;
      state.nitro = false;
      state.lookBack = false;
      return;
    }

    const up = keys.has('KeyW') || keys.has('ArrowUp');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');

    state.throttle = up ? 1 : 0;
    state.brake = down ? 1 : 0;
    state.steer = (right ? 1 : 0) - (left ? 1 : 0);
    state.handbrake = keys.has('Space');
    state.nitro = keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.lookBack = keys.has('KeyB') || keys.has('KeyQ');
  }

  function onKeyDown(e) {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (code === 'KeyP' || code === 'Escape') pauseQueued = true;
      if (code === 'KeyM') muteQueued = true;
      if (code === 'KeyR' && !blocked) resetQueued = true;
      if (code === 'KeyC' && !blocked) cameraCycleQueued = true;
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
    recomputeState();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    state,
    recomputeState,
    setBlocked(flag) {
      blocked = Boolean(flag);
      if (blocked) {
        keys.clear();
        resetQueued = false;
        cameraCycleQueued = false;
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
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    }
  };
}
