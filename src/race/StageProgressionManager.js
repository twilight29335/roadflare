import { HORIZON_ROUTES } from '../road/RoadDefinitions.js';
import { AI_DIFFICULTY_PRESETS } from './AiRivalController.js';

/**
 * Linked Multi-Stage Progression & Difficulty Manager
 * (`GAME_DESIGN_DOCUMENT.md` §2.5.B & §2.6.B, `Handout 05` & `Handout 06` `[PDF PAGE 3]`).
 *
 * Implements:
 * - 3 Linked Point-to-Point Stages across the connected Countryside + Small-Town network:
 *   1. `stage-1-countryside-sprint` (`Stage 1: Countryside Sprint`, ~451 m, 5 CPs) — Unlocked at start
 *   2. `stage-2-town-approach`      (`Stage 2: Town Approach`, ~439 m, 5 CPs)      — Unlocks on Stage 1 1st-place win
 *   3. `countryside-to-town-sprint` (`Stage 3: Full Horizon Run`, ~722 m, 7 CPs)   — Unlocks on Stage 2 1st-place win (or Quick Showcase)
 * - 3 AI Difficulty Presets (`Casual`, `Standard`, `Challenger`), with `Standard` as the deterministic default.
 */

export const STAGE_ORDER = Object.freeze([
  'stage-1-countryside-sprint',
  'stage-2-town-approach',
  'countryside-to-town-sprint'
]);

const STORAGE_KEY = 'HORIZON_STAGE_PROGRESSION_V1';

export function createStageProgressionManager() {
  const stageRecords = {
    'stage-1-countryside-sprint': {
      routeId: 'stage-1-countryside-sprint',
      stageNumber: 1,
      title: HORIZON_ROUTES['stage-1-countryside-sprint'].shortTitle,
      fullName: HORIZON_ROUTES['stage-1-countryside-sprint'].name,
      description: HORIZON_ROUTES['stage-1-countryside-sprint'].description,
      isUnlocked: true,
      isCleared: false,
      bestRank: null,
      bestTimeSeconds: null
    },
    'stage-2-town-approach': {
      routeId: 'stage-2-town-approach',
      stageNumber: 2,
      title: HORIZON_ROUTES['stage-2-town-approach'].shortTitle,
      fullName: HORIZON_ROUTES['stage-2-town-approach'].name,
      description: HORIZON_ROUTES['stage-2-town-approach'].description,
      isUnlocked: false,
      isCleared: false,
      bestRank: null,
      bestTimeSeconds: null
    },
    'countryside-to-town-sprint': {
      routeId: 'countryside-to-town-sprint',
      stageNumber: 3,
      title: HORIZON_ROUTES['countryside-to-town-sprint'].shortTitle,
      fullName: HORIZON_ROUTES['countryside-to-town-sprint'].name,
      description: HORIZON_ROUTES['countryside-to-town-sprint'].description,
      isUnlocked: false,
      isCleared: false,
      bestRank: null,
      bestTimeSeconds: null
    }
  };

  let selectedRouteId = 'stage-1-countryside-sprint';
  let selectedDifficultyKey = 'standard';

  function loadFromStorage() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const routeId of STAGE_ORDER) {
          const saved = parsed.stages?.[routeId];
          if (saved && stageRecords[routeId]) {
            stageRecords[routeId].isUnlocked =
              routeId === 'stage-1-countryside-sprint' ? true : Boolean(saved.isUnlocked);
            stageRecords[routeId].isCleared = Boolean(saved.isCleared);
            stageRecords[routeId].bestRank =
              typeof saved.bestRank === 'number' ? saved.bestRank : null;
            stageRecords[routeId].bestTimeSeconds =
              typeof saved.bestTimeSeconds === 'number' ? saved.bestTimeSeconds : null;
          }
        }
        if (
          typeof parsed.selectedDifficultyKey === 'string' &&
          AI_DIFFICULTY_PRESETS[parsed.selectedDifficultyKey]
        ) {
          selectedDifficultyKey = parsed.selectedDifficultyKey;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  function saveToStorage() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          selectedDifficultyKey,
          stages: stageRecords
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  loadFromStorage();

  function getStagesList() {
    return STAGE_ORDER.map((id) => ({
      ...stageRecords[id],
      routeDef: HORIZON_ROUTES[id]
    }));
  }

  function selectStage(routeId, { forceUnlock = false } = {}) {
    if (!stageRecords[routeId]) {
      return false;
    }
    if (forceUnlock) {
      stageRecords[routeId].isUnlocked = true;
    }
    if (!stageRecords[routeId].isUnlocked) {
      return false;
    }
    selectedRouteId = routeId;
    saveToStorage();
    return true;
  }

  function selectDifficulty(difficultyKey) {
    if (!AI_DIFFICULTY_PRESETS[difficultyKey]) {
      return false;
    }
    selectedDifficultyKey = difficultyKey;
    saveToStorage();
    return true;
  }

  /**
   * Records a completed race attempt and unlocks the next linked stage if the player finished 1st.
   */
  function recordStageResult(routeId, playerRank, playerTimeSeconds) {
    const rec = stageRecords[routeId];
    if (!rec) {
      return { isVictory: false, newlyUnlockedStage: null, nextStageRouteId: null };
    }

    const isVictory = playerRank === 1;
    if (rec.bestRank === null || playerRank < rec.bestRank) {
      rec.bestRank = playerRank;
    }
    if (
      typeof playerTimeSeconds === 'number' &&
      (rec.bestTimeSeconds === null || playerTimeSeconds < rec.bestTimeSeconds)
    ) {
      rec.bestTimeSeconds = playerTimeSeconds;
    }

    const currIdx = STAGE_ORDER.indexOf(routeId);
    const nextRouteId =
      currIdx >= 0 && currIdx + 1 < STAGE_ORDER.length ? STAGE_ORDER[currIdx + 1] : null;
    let newlyUnlockedStage = null;

    if (isVictory) {
      rec.isCleared = true;
      if (nextRouteId && !stageRecords[nextRouteId].isUnlocked) {
        stageRecords[nextRouteId].isUnlocked = true;
        newlyUnlockedStage = { ...stageRecords[nextRouteId] };
      }
    }

    saveToStorage();

    return {
      isVictory,
      newlyUnlockedStage,
      nextStageRouteId:
        nextRouteId && stageRecords[nextRouteId].isUnlocked ? nextRouteId : null
    };
  }

  function unlockAllStages() {
    for (const id of STAGE_ORDER) {
      stageRecords[id].isUnlocked = true;
    }
    saveToStorage();
  }

  function resetProgression() {
    for (let i = 0; i < STAGE_ORDER.length; i++) {
      const id = STAGE_ORDER[i];
      stageRecords[id].isUnlocked = i === 0;
      stageRecords[id].isCleared = false;
      stageRecords[id].bestRank = null;
      stageRecords[id].bestTimeSeconds = null;
    }
    selectedRouteId = 'stage-1-countryside-sprint';
    saveToStorage();
  }

  return {
    stageRecords,
    getStagesList,
    getSelectedRouteId: () => selectedRouteId,
    getSelectedRouteDef: () => HORIZON_ROUTES[selectedRouteId],
    getSelectedDifficultyKey: () => selectedDifficultyKey,
    getSelectedDifficultyPreset: () => AI_DIFFICULTY_PRESETS[selectedDifficultyKey],
    selectStage,
    selectDifficulty,
    recordStageResult,
    unlockAllStages,
    resetProgression
  };
}
