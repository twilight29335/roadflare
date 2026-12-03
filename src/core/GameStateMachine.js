import { GAME_EVENTS } from './EventBus.js';

/**
 * Game State Machine controlling screen & simulation lifecycle.
 * States: BOOT -> LOADING -> MAIN_MENU <-> GARAGE / TRACK_SELECT / SETTINGS / CREDITS
 * TRACK_SELECT -> RACE <-> PAUSED -> RESULTS -> TRACK_SELECT / MAIN_MENU / RACE
 */
export const GAME_STATES = Object.freeze({
  BOOT: 'BOOT',
  LOADING: 'LOADING',
  MAIN_MENU: 'MAIN_MENU',
  HOW_TO_PLAY: 'HOW_TO_PLAY',
  GARAGE: 'GARAGE',
  TRACK_SELECT: 'TRACK_SELECT',
  SETTINGS: 'SETTINGS',
  CREDITS: 'CREDITS',
  RACE: 'RACE',
  PAUSED: 'PAUSED',
  RESULTS: 'RESULTS'
});

export function createGameStateMachine(eventBus = null) {
  let current = GAME_STATES.BOOT;
  let previous = null;
  const handlers = new Map();

  function register(state, { onEnter, onExit } = {}) {
    handlers.set(state, { onEnter, onExit });
  }

  function transition(nextState, payload = null) {
    if (!GAME_STATES[nextState]) {
      throw new Error(`Unknown game state: ${nextState}`);
    }
    if (nextState === current && !payload?.force) {
      return current;
    }

    const prevState = current;
    const prevHandler = handlers.get(prevState);
    if (prevHandler?.onExit) {
      prevHandler.onExit(nextState, payload);
    }

    previous = prevState;
    current = nextState;

    const nextHandler = handlers.get(current);
    if (nextHandler?.onEnter) {
      nextHandler.onEnter(prevState, payload);
    }

    if (eventBus) {
      eventBus.emit(GAME_EVENTS.STATE_CHANGED, { from: prevState, to: current, payload });
    }
    return current;
  }

  return {
    register,
    transition,
    getState: () => current,
    getPreviousState: () => previous,
    is: (state) => current === state
  };
}
