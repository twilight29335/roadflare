import { GAME_STATES } from '../core/GameStateMachine.js';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]):not(.hidden), input:not([disabled]):not(.hidden), select:not([disabled]):not(.hidden), [tabindex]:not([tabindex="-1"]):not(.hidden)';

/**
 * Spatial & Linear Keyboard + Gamepad Menu Navigation Controller.
 * - Sets sensible initial focus on every non-race screen entry
 * - Supports Arrow keys, Home/End, Enter/Space, Tab focus-trapping, and USB/Bluetooth Gamepads
 *   (D-Pad / Left Stick navigation, A button confirm, B button back/close)
 * - Allows ArrowLeft / ArrowRight / D-Pad Left-Right to adjust range sliders smoothly
 */
export function createMenuNavigator({ stateMachine, audioEngine, inputManager, onBackRequest }) {
  let activeScreenEl = null;
  let activeScreenName = '';
  let usingDirectionalNav = false;

  // Gamepad edge / repeat state for menu navigation
  let padNavCooldown = 0;
  let prevPadConfirm = false;
  let prevPadBack = false;

  function setUsingDirectionalNav(enabled) {
    if (usingDirectionalNav === enabled) return;
    usingDirectionalNav = enabled;
    document.body?.classList.toggle('kb-gp-nav', enabled);
  }

  window.addEventListener(
    'pointermove',
    () => {
      if (usingDirectionalNav) setUsingDirectionalNav(false);
    },
    { passive: true }
  );

  function isElementVisible(el) {
    if (!el || el.disabled || el.classList.contains('hidden')) return false;
    if (el.closest('.hidden')) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  }

  function getFocusableInActiveScreen() {
    if (!activeScreenEl) return [];
    return Array.from(activeScreenEl.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isElementVisible);
  }

  function getInitialFocusTarget(screenName, rootEl) {
    if (!rootEl) return null;
    const preferredByScreen = {
      mainMenu: '#btn-menu-quick-race',
      howToPlay: '#btn-howto-race:not(.hidden), #btn-howto-close',
      garage: '.car-tab.active, #btn-garage-equip',
      trackSelect: '#btn-track-start',
      settings: '#btn-settings-close',
      pause: '#btn-pause-resume',
      results: '#btn-results-next:not(.hidden), #btn-results-retry',
      credits: '#btn-credits-close'
    };
    const sel = preferredByScreen[screenName];
    if (sel) {
      const candidate = rootEl.querySelector(sel);
      if (isElementVisible(candidate)) return candidate;
    }
    const all = getFocusableInActiveScreen();
    return all[0] || null;
  }

  function onScreenShown(screenName, rootEl) {
    activeScreenName = screenName;
    activeScreenEl = rootEl || null;
    if (!activeScreenEl || screenName === 'loading') return;
    const initial = getInitialFocusTarget(screenName, activeScreenEl);
    if (initial) {
      initial.focus({ preventScroll: true });
    }
  }

  function adjustRangeInput(inputEl, dir) {
    const min = Number(inputEl.min || 0);
    const max = Number(inputEl.max || 100);
    const step = Number(inputEl.step || 5);
    const cur = Number(inputEl.value || 0);
    const next = Math.min(max, Math.max(min, cur + dir * step));
    if (next !== cur) {
      inputEl.value = String(next);
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
      audioEngine?.playUiHover?.();
    }
  }

  function findSpatialNext(currentEl, items, dirX, dirY) {
    if (!currentEl || !items.includes(currentEl)) {
      return items[0] || null;
    }
    const curRect = currentEl.getBoundingClientRect();
    const cx = curRect.left + curRect.width * 0.5;
    const cy = curRect.top + curRect.height * 0.5;

    let best = null;
    let bestScore = Infinity;

    for (const item of items) {
      if (item === currentEl) continue;
      const r = item.getBoundingClientRect();
      const ix = r.left + r.width * 0.5;
      const iy = r.top + r.height * 0.5;
      const dx = ix - cx;
      const dy = iy - cy;

      if (dirY !== 0) {
        if (dirY > 0 && dy < 6) continue;
        if (dirY < 0 && dy > -6) continue;
        // Weight horizontal misalignment higher when moving vertically unless changing sections
        const score = Math.abs(dy) + Math.abs(dx) * 0.42;
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      } else if (dirX !== 0) {
        if (dirX > 0 && dx < 6) continue;
        if (dirX < 0 && dx > -6) continue;
        // Prefer same visual row when moving horizontally
        const rowPenalty = Math.abs(dy) > Math.max(curRect.height, r.height) * 0.85 ? Math.abs(dy) * 3.5 : Math.abs(dy) * 0.8;
        const score = Math.abs(dx) + rowPenalty;
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }

    if (best) return best;

    // Fallback wrap-around in reading order for Up/Down
    if (dirY !== 0) {
      const idx = items.indexOf(currentEl);
      const nextIdx = (idx + (dirY > 0 ? 1 : -1) + items.length) % items.length;
      return items[nextIdx];
    }
    return null;
  }

  function moveFocus(dirX, dirY) {
    const st = stateMachine.getState();
    if (st === GAME_STATES.RACE || st === GAME_STATES.LOADING || st === GAME_STATES.BOOT) return false;
    const items = getFocusableInActiveScreen();
    if (items.length === 0) return false;

    const current = document.activeElement;
    if (current && current.tagName === 'INPUT' && current.type === 'range' && dirX !== 0) {
      adjustRangeInput(current, dirX);
      return true;
    }

    const next = findSpatialNext(current, items, dirX, dirY);
    if (next && next !== current) {
      next.focus({ preventScroll: false });
      next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      audioEngine?.playUiHover?.();
      // When navigating track cards with keyboard/gamepad, select the focused track immediately!
      if (next.classList.contains('track-card') && !next.classList.contains('selected')) {
        next.click();
        // Re-acquire the newly rendered selected track card so focus stays anchored
        const tid = next.getAttribute('data-track-id');
        const refreshed = activeScreenEl?.querySelector(`.track-card[data-track-id="${tid}"]`);
        refreshed?.focus({ preventScroll: true });
      }
      return true;
    }
    return false;
  }

  function handleKeyDown(e) {
    const st = stateMachine.getState();
    if (st === GAME_STATES.RACE || st === GAME_STATES.LOADING || st === GAME_STATES.BOOT) return;
    if (activeScreenEl?.dataset?.rebinding === '1') return;

    if (e.key === 'Tab') {
      const items = getFocusableInActiveScreen();
      if (items.length === 0) return;
      setUsingDirectionalNav(true);
      const idx = items.indexOf(document.activeElement);
      if (e.shiftKey) {
        if (idx <= 0) {
          e.preventDefault();
          items[items.length - 1].focus();
        }
      } else if (idx === -1 || idx >= items.length - 1) {
        e.preventDefault();
        items[0].focus();
      }
      return;
    }

    let dirX = 0;
    let dirY = 0;
    if (e.code === 'ArrowUp') dirY = -1;
    else if (e.code === 'ArrowDown') dirY = 1;
    else if (e.code === 'ArrowLeft') dirX = -1;
    else if (e.code === 'ArrowRight') dirX = 1;

    if (dirX !== 0 || dirY !== 0) {
      // Let native <select> handle up/down when focused
      if (document.activeElement?.tagName === 'SELECT' && dirY !== 0) return;
      e.preventDefault();
      setUsingDirectionalNav(true);
      inputManager?.setActiveDevice?.('keyboard');
      moveFocus(dirX, dirY);
    } else if (e.code === 'Home' || e.code === 'End') {
      const items = getFocusableInActiveScreen();
      if (items.length > 0) {
        e.preventDefault();
        setUsingDirectionalNav(true);
        const target = e.code === 'Home' ? items[0] : items[items.length - 1];
        target.focus();
        audioEngine?.playUiHover?.();
      }
    }
  }

  window.addEventListener('keydown', handleKeyDown);

  function updateGamepadNav(dt) {
    const st = stateMachine.getState();
    if (st === GAME_STATES.RACE || st === GAME_STATES.LOADING || st === GAME_STATES.BOOT) {
      prevPadConfirm = true; // Avoid accidental confirm bleed-through on immediate state transition
      prevPadBack = true;
      return;
    }
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    if (!pads) return;
    let gp = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        gp = pads[i];
        break;
      }
    }
    if (!gp) return;

    padNavCooldown = Math.max(0, padNavCooldown - dt);
    const btns = gp.buttons || [];
    const axes = gp.axes || [];

    const up = Boolean(btns[12]?.pressed || (axes[1] || 0) < -0.55);
    const down = Boolean(btns[13]?.pressed || (axes[1] || 0) > 0.55);
    const left = Boolean(btns[14]?.pressed || (axes[0] || 0) < -0.55);
    const right = Boolean(btns[15]?.pressed || (axes[0] || 0) > 0.55);

    if (up || down || left || right) {
      if (padNavCooldown <= 0) {
        setUsingDirectionalNav(true);
        inputManager?.setActiveDevice?.('gamepad');
        const dx = (right ? 1 : 0) - (left ? 1 : 0);
        const dy = (down ? 1 : 0) - (up ? 1 : 0);
        moveFocus(dx, dy !== 0 ? dy : 0);
        padNavCooldown = 0.19;
      }
    } else {
      padNavCooldown = 0;
    }

    const confirmPressed = Boolean(btns[0]?.pressed); // Cross / A
    if (confirmPressed && !prevPadConfirm) {
      inputManager?.setActiveDevice?.('gamepad');
      setUsingDirectionalNav(true);
      const active = document.activeElement;
      if (active && isElementVisible(active) && active !== document.body) {
        if (active.type === 'checkbox') {
          active.checked = !active.checked;
          active.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
          active.click();
        }
      } else {
        const initial = getInitialFocusTarget(activeScreenName, activeScreenEl);
        initial?.focus();
      }
    }
    prevPadConfirm = confirmPressed;

    const backPressed = Boolean(btns[1]?.pressed); // Circle / B
    if (backPressed && !prevPadBack) {
      inputManager?.setActiveDevice?.('gamepad');
      setUsingDirectionalNav(true);
      if (typeof onBackRequest === 'function') {
        onBackRequest();
      }
    }
    prevPadBack = backPressed;
  }

  return {
    onScreenShown,
    updateGamepadNav,
    dispose() {
      window.removeEventListener('keydown', handleKeyDown);
    }
  };
}
