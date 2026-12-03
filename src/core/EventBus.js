/**
 * Typed Gameplay & State Event Channels (`B-05`).
 * Maps 1:1 to C# `event Action<T>` declarations in Unity.
 */
export const GAME_EVENTS = Object.freeze({
  STATE_CHANGED: 'state:changed',
  COUNTDOWN_TICK: 'race:countdownTick',
  CHECKPOINT_PASSED: 'race:checkpointPassed',
  LAP_COMPLETED: 'race:lapCompleted',
  OVERTAKE: 'race:overtake',
  NEAR_MISS: 'race:nearMiss',
  RIVAL_TACTIC: 'race:rivalTactic',
  SPEED_TRAP: 'race:speedTrap',
  PERFECT_LAUNCH: 'race:perfectLaunch',
  OVER_REV_LAUNCH: 'race:overRevLaunch',
  COLLISION: 'race:collision',
  RACE_FINISHED: 'race:finished'
});

/**
 * Lightweight zero-dependency EventBus for decoupled game subsystems.
 */
export function createEventBus() {
  const listeners = new Map();

  function on(event, handler) {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    listeners.get(event).add(handler);
    return () => off(event, handler);
  }

  function off(event, handler) {
    const set = listeners.get(event);
    if (set) {
      set.delete(handler);
    }
  }

  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set) return;
    for (const handler of set) {
      handler(payload);
    }
  }

  function clear() {
    listeners.clear();
  }

  return { on, off, emit, clear };
}
