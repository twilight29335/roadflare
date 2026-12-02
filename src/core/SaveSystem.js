import { TRACK_DEFINITIONS } from '../track/TrackDefinitions.js';
import { PAINT_BY_ID } from '../vehicle/CarCatalog.js';

/**
 * Session-based in-memory gameplay state + lightweight localStorage preferences.
 *
 * Design rules:
 * - Gameplay progress (driver rank, CP, medals, lap/race records, selections, unlocks)
 * lives strictly in memory for the active play session and resets on every fresh launch.
 * - Only basic user configuration preferences (audio, graphics, camera, sensitivity, touch UI)
 * are persisted locally under `ROADFLARE_SETTINGS_V1`.
 */
const SETTINGS_STORAGE_KEY = 'ROADFLARE_SETTINGS_V1';
// Earlier names of the game; their saved settings are still read once.
const LEGACY_SETTINGS_STORAGE_KEYS = ['KESTREL_SETTINGS_V1', 'HORIZON_SETTINGS_V1'];
const SETTINGS_VERSION = 1;

export const DEFAULT_TRACK_ORDER = Object.freeze([
  'greenvale-circuit',
  'harbor-town-sprint',
  'redrock-canyon-gp'
]);

// Finishing in the top 3 of a race unlocks the next track in DEFAULT_TRACK_ORDER.
export const PODIUM_RANK = 3;

export const ALL_CAR_IDS = Object.freeze([
  'apex-v12',
  'veloce-strada',
  'spectre-vanta',
  'kuro-rx',
  'titan-v8',
  'atlas-4x4',
  'nomad-suv',
  'dune-buggy'
]);

export const DRIVER_RANK_TIERS = Object.freeze([
  { level: 1, minPoints: 0, title: 'Rookie Contender' },
  { level: 2, minPoints: 300, title: 'Club Racer' },
  { level: 3, minPoints: 750, title: 'Street Apex' },
  { level: 4, minPoints: 1400, title: 'Pro Grand Prix' },
  { level: 5, minPoints: 2300, title: 'Roadflare Champion' },
  { level: 6, minPoints: 3500, title: 'Roadflare Legend' }
]);

const MEDAL_ORDER = { none: 0, bronze: 1, silver: 2, gold: 3 };

export function evaluateEventMedal(trackId, rank, totalTimeSec) {
  const targets = TRACK_DEFINITIONS[trackId]?.targetTimesSec;
  let byRank = 'none';
  if (rank === 1) byRank = 'gold';
  else if (rank === 2) byRank = 'silver';
  else if (rank === 3) byRank = 'bronze';

  let byTime = 'none';
  if (targets && typeof totalTimeSec === 'number') {
    if (totalTimeSec <= targets.gold) byTime = 'gold';
    else if (totalTimeSec <= targets.silver) byTime = 'silver';
    else if (totalTimeSec <= targets.bronze) byTime = 'bronze';
  }

  return MEDAL_ORDER[byRank] >= MEDAL_ORDER[byTime] ? byRank : byTime;
}

export function getDriverProfile(cupPoints = 0) {
  const pts = Math.max(0, Math.round(cupPoints || 0));
  let cur = DRIVER_RANK_TIERS[0];
  let next = null;
  for (let i = 0; i < DRIVER_RANK_TIERS.length; i++) {
    if (pts >= DRIVER_RANK_TIERS[i].minPoints) {
      cur = DRIVER_RANK_TIERS[i];
      next = DRIVER_RANK_TIERS[i + 1] || null;
    }
  }
  const progressPct = next
    ? Math.min(100, Math.round(((pts - cur.minPoints) / Math.max(1, next.minPoints - cur.minPoints)) * 100))
    : 100;
  return {
    level: cur.level,
    title: cur.title,
    cupPoints: pts,
    nextTitle: next?.title || null,
    nextMinPoints: next?.minPoints || cur.minPoints,
    progressPct
  };
}

export const DEFAULT_KEY_BINDINGS = Object.freeze({
  throttle: 'KeyW',
  brake: 'KeyS',
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  handbrake: 'Space',
  nitro: 'ShiftLeft',
  camera: 'KeyC',
  lookBack: 'KeyB',
  reset: 'KeyR'
});

const RESERVED_BINDING_CODES = new Set(['Escape', 'KeyP', 'KeyM', 'Tab', 'Enter']);

function sanitizeKeyBindings(raw) {
  const clean = { ...DEFAULT_KEY_BINDINGS };
  if (!raw || typeof raw !== 'object') return clean;
  const used = new Set();
  for (const action of Object.keys(DEFAULT_KEY_BINDINGS)) {
    const candidate = typeof raw[action] === 'string' && raw[action].length <= 24 ? raw[action] : clean[action];
    if (!RESERVED_BINDING_CODES.has(candidate) && !used.has(candidate)) {
      clean[action] = candidate;
      used.add(candidate);
    } else {
      used.add(clean[action]);
    }
  }
  return clean;
}

function prefersReducedMotionDefault() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

export function createDefaultSettings() {
  return {
    masterVolume: 0.85,
    sfxVolume: 0.9,
    uiVolume: 0.85,
    musicVolume: 0.45,
    muted: false,
    cameraMode: 'chase-near',
    cameraShake: true,
    speedLinesEnabled: true,
    drivingHints: true,
    fairRivals: true,
    reducedMotion: prefersReducedMotionDefault(),
    uiScale: 1.0,
    speedUnit: 'kmh',
    hudLayout: 'full',
    steeringSensitivity: 1.0,
    touchControls: 'auto',
    resolutionScale: 1.0,
    postFxEnabled: true,
    keyBindings: { ...DEFAULT_KEY_BINDINGS }
  };
}

export function createDefaultSaveData() {
  return {
    version: SETTINGS_VERSION,
    selectedCarId: 'apex-v12',
    selectedPaintId: 'crimson',
    selectedTrackId: 'greenvale-circuit',
    selectedDifficulty: 'pro',
    unlockedCars: [...ALL_CAR_IDS],
    // Tracks open in order: a podium finish on one unlocks the next (session only).
    unlockedTracks: [DEFAULT_TRACK_ORDER[0]],
    quickPlayUnlockAll: false,
    // Rival id -> { theirWins, yourWins } for races this session (not saved).
    headToHead: {},
    // Track id -> { totalTimeSec, carId, samples: [...] } for Time Attack PB ghosts (session only).
    timeAttackGhosts: {},
    career: {
      cupPoints: 0,
      totalRaces: 0,
      cleanOvertakes: 0,
      nearMisses: 0,
      cleanSectors: 0,
      topSpeedKmh: 0,
      cupWins: 0,
      bestCupRank: null
    },
    tracks: {
      'greenvale-circuit': { bestTimeSec: null, bestLapSec: null, bestRank: null, bestTrapKmh: 0, wins: 0, medal: 'none' },
      'harbor-town-sprint': { bestTimeSec: null, bestLapSec: null, bestRank: null, bestTrapKmh: 0, wins: 0, medal: 'none' },
      'redrock-canyon-gp': { bestTimeSec: null, bestLapSec: null, bestRank: null, bestTrapKmh: 0, wins: 0, medal: 'none' },
      'greenvale-circuit-rev': { bestTimeSec: null, bestLapSec: null, bestRank: null, bestTrapKmh: 0, wins: 0, medal: 'none' }
    },
    settings: createDefaultSettings()
  };
}

function clampFinite(val, min, max, fallback) {
  return typeof val === 'number' && Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : fallback;
}

function sanitizeSettings(raw) {
  const def = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return def;
  return {
    masterVolume: clampFinite(raw.masterVolume, 0, 1, def.masterVolume),
    sfxVolume: clampFinite(raw.sfxVolume, 0, 1, def.sfxVolume),
    uiVolume: clampFinite(raw.uiVolume, 0, 1, def.uiVolume),
    musicVolume: clampFinite(raw.musicVolume, 0, 1, def.musicVolume),
    muted: typeof raw.muted === 'boolean' ? raw.muted : def.muted,
    cameraMode: ['chase-near', 'chase-far', 'hood'].includes(raw.cameraMode) ? raw.cameraMode : def.cameraMode,
    cameraShake: typeof raw.cameraShake === 'boolean' ? raw.cameraShake : def.cameraShake,
    speedLinesEnabled:
      typeof raw.speedLinesEnabled === 'boolean' ? raw.speedLinesEnabled : def.speedLinesEnabled,
    drivingHints: typeof raw.drivingHints === 'boolean' ? raw.drivingHints : def.drivingHints,
    fairRivals: typeof raw.fairRivals === 'boolean' ? raw.fairRivals : def.fairRivals,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : def.reducedMotion,
    uiScale: clampFinite(raw.uiScale, 0.9, 1.15, def.uiScale),
    speedUnit: ['kmh', 'mph'].includes(raw.speedUnit) ? raw.speedUnit : def.speedUnit,
    hudLayout: ['full', 'minimal'].includes(raw.hudLayout) ? raw.hudLayout : def.hudLayout,
    steeringSensitivity: clampFinite(raw.steeringSensitivity, 0.7, 1.4, def.steeringSensitivity),
    touchControls: ['auto', 'on', 'off'].includes(raw.touchControls) ? raw.touchControls : def.touchControls,
    resolutionScale: clampFinite(raw.resolutionScale, 0.5, 1.0, def.resolutionScale),
    postFxEnabled: typeof raw.postFxEnabled === 'boolean' ? raw.postFxEnabled : def.postFxEnabled,
    keyBindings: sanitizeKeyBindings(raw.keyBindings)
  };
}

export function createSaveSystem(storage = null) {
  const store =
    storage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);

  let data = load();

  function load() {
    const def = createDefaultSaveData();
    if (!store) return def;
    try {
      const text = [SETTINGS_STORAGE_KEY, ...LEGACY_SETTINGS_STORAGE_KEYS].map((k) => store.getItem(k)).find((v) => v != null);
      if (!text) return def;
      const parsed = JSON.parse(text);
      def.settings = sanitizeSettings(parsed?.settings ?? parsed);
      return def;
    } catch {
      return def;
    }
  }

  function save() {
    if (!store) return;
    try {
      // Persist ONLY user configuration preferences — never gameplay progress.
      store.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({ version: SETTINGS_VERSION, settings: data.settings })
      );
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  function recordRaceResult({
    trackId,
    rank,
    totalTimeSec,
    bestLapSec = null,
    mode = 'race',
    difficultyId = data.selectedDifficulty,
    cleanOvertakes = 0,
    nearMisses = 0,
    cleanSectors = 0,
    wallHits = null,
    driftBoosts = 0,
    perfectLaunch = false,
    speedTrapBestKmh = 0,
    speedTrapBeaten = 0,
    topSpeedKmh = 0
  }) {
    const rec = data.tracks[trackId];
    const prevProfile = getDriverProfile(data.career.cupPoints);
    if (!rec) {
      return {
        isNewBest: false,
        prevBestTimeSec: null,
        medal: 'none',
        isNewMedal: false,
        pointsGained: 0,
        leveledUp: false,
        driverProfile: prevProfile,
        newlyUnlockedTrackId: null,
        newlyUnlockedCarId: null
      };
    }

    const prevBestTimeSec = rec.bestTimeSec;
    let isNewBest = false;
    if (mode !== 'time-attack' && (rec.bestRank === null || rank < rec.bestRank)) {
      rec.bestRank = rank;
    }
    if (typeof totalTimeSec === 'number' && (rec.bestTimeSec === null || totalTimeSec < rec.bestTimeSec)) {
      rec.bestTimeSec = totalTimeSec;
      isNewBest = true;
    }
    if (typeof bestLapSec === 'number' && (rec.bestLapSec === null || bestLapSec < rec.bestLapSec)) {
      rec.bestLapSec = bestLapSec;
    }
    if (typeof speedTrapBestKmh === 'number' && speedTrapBestKmh > (rec.bestTrapKmh || 0)) {
      rec.bestTrapKmh = Math.round(speedTrapBestKmh);
    }

    if (mode !== 'time-attack' && rank === 1) {
      rec.wins += 1;
    }

    const effectiveRank = mode === 'time-attack' ? 99 : rank;
    const earnedMedal = evaluateEventMedal(trackId, effectiveRank, totalTimeSec);
    const prevMedalVal = MEDAL_ORDER[rec.medal || 'none'] || 0;
    const isNewMedal = MEDAL_ORDER[earnedMedal] > prevMedalVal;
    if (isNewMedal) {
      rec.medal = earnedMedal;
    }

    const medalFpFallback = earnedMedal === 'gold' ? 220 : earnedMedal === 'silver' ? 165 : earnedMedal === 'bronze' ? 125 : 85;
    const baseByRank = mode === 'time-attack' ? medalFpFallback : [0, 240, 180, 145, 110, 85, 65][rank] || 65;
    const diffMult = mode === 'time-attack' ? 1.0 : difficultyId === 'ace' ? 1.45 : difficultyId === 'rookie' ? 1.0 : 1.2;
    const raceFinishFp = Math.round(baseByRank * diffMult);
    const recordFp = (isNewBest ? 45 : 0) + (isNewMedal ? 35 : 0);
    const overtakeFp = Math.min(8, cleanOvertakes) * 15;
    const nearMissFp = Math.min(6, nearMisses) * 10;
    const sectorFp = Math.min(12, cleanSectors) * 12;
    const cleanRaceBonus = wallHits === 0 ? 40 : 0;
    const driftMasterBonus = driftBoosts >= 2 ? 30 : 0;
    const launchBonus = perfectLaunch ? 25 : 0;
    const speedTrapBonus = speedTrapBeaten > 0 ? Math.min(3, speedTrapBeaten) * 20 : 0;
    const bonusFp = cleanRaceBonus + driftMasterBonus + launchBonus + speedTrapBonus;
    const pointsGained = raceFinishFp + recordFp + overtakeFp + nearMissFp + sectorFp + bonusFp;

    data.career.cupPoints = (data.career.cupPoints || 0) + pointsGained;
    data.career.totalRaces = (data.career.totalRaces || 0) + 1;
    data.career.cleanOvertakes = (data.career.cleanOvertakes || 0) + Math.max(0, cleanOvertakes);
    data.career.nearMisses = (data.career.nearMisses || 0) + Math.max(0, nearMisses);
    data.career.cleanSectors = (data.career.cleanSectors || 0) + Math.max(0, cleanSectors);
    if (typeof topSpeedKmh === 'number' && topSpeedKmh > (data.career.topSpeedKmh || 0)) {
      data.career.topSpeedKmh = Math.round(topSpeedKmh);
    }

    const driverProfile = getDriverProfile(data.career.cupPoints);
    const leveledUp = driverProfile.level > prevProfile.level;

    let newlyUnlockedTrackId = null;
    if (mode !== 'time-attack' && rank <= PODIUM_RANK) {
      const nextTrackId = DEFAULT_TRACK_ORDER[DEFAULT_TRACK_ORDER.indexOf(trackId) + 1];
      if (nextTrackId && !data.unlockedTracks.includes(nextTrackId)) {
        data.unlockedTracks.push(nextTrackId);
        newlyUnlockedTrackId = nextTrackId;
      }
      // Bonus reverse trial unlocks alongside Harbor Town after a Greenvale podium
      for (const def of Object.values(TRACK_DEFINITIONS)) {
        if (def.unlockAfterTrackId === trackId && !data.unlockedTracks.includes(def.id)) {
          data.unlockedTracks.push(def.id);
        }
      }
    }

    return {
      isNewBest,
      prevBestTimeSec,
      medal: earnedMedal,
      bestMedal: rec.medal,
      isNewMedal,
      pointsGained,
      fpBreakdown: {
        raceFinishFp,
        recordFp,
        overtakeFp,
        nearMissFp,
        sectorFp,
        bonusFp,
        cleanRaceBonus,
        driftMasterBonus,
        launchBonus,
        speedTrapBonus
      },
      leveledUp,
      driverProfile,
      newlyUnlockedTrackId,
      cupNewlyUnlocked: Boolean(newlyUnlockedTrackId) && isCupUnlocked(),
      newlyUnlockedCarId: null
    };
  }

  function isTrackUnlocked(trackId) {
    return data.quickPlayUnlockAll || data.unlockedTracks.includes(trackId);
  }

  function isCupUnlocked() {
    return DEFAULT_TRACK_ORDER.every(isTrackUnlocked);
  }

  function recordCupCompletion(finalCupRank) {
    const prevProfile = getDriverProfile(data.career.cupPoints || 0);
    let cupBonusFp = 0;
    if (finalCupRank === 1) {
      data.career.cupWins = (data.career.cupWins || 0) + 1;
      cupBonusFp = 300;
      data.career.cupPoints = (data.career.cupPoints || 0) + cupBonusFp;
    } else if (finalCupRank <= 3) {
      cupBonusFp = 150;
      data.career.cupPoints = (data.career.cupPoints || 0) + cupBonusFp;
    }
    if (data.career.bestCupRank === null || finalCupRank < data.career.bestCupRank) {
      data.career.bestCupRank = finalCupRank;
    }
    const nextProfile = getDriverProfile(data.career.cupPoints);
    return {
      ...nextProfile,
      cupBonusFp,
      leveledUp: nextProfile.level > prevProfile.level
    };
  }

  function unlockAllForDebug() {
    data.unlockedTracks = Object.keys(TRACK_DEFINITIONS);
    data.unlockedCars = [...ALL_CAR_IDS];
  }

  function getTimeAttackGhost(trackId) {
    return data.timeAttackGhosts?.[trackId] || null;
  }

  function setTimeAttackGhost(trackId, ghost) {
    if (!trackId || !ghost || !Array.isArray(ghost.samples) || ghost.samples.length < 2) return false;
    if (!data.timeAttackGhosts) data.timeAttackGhosts = {};
    const prev = data.timeAttackGhosts[trackId];
    if (!prev || ghost.totalTimeSec < prev.totalTimeSec) {
      data.timeAttackGhosts[trackId] = ghost;
      return true;
    }
    return false;
  }

  function updateSettings(partial) {
    const mergedBindings = partial?.keyBindings
      ? { ...data.settings.keyBindings, ...partial.keyBindings }
      : data.settings.keyBindings;
    data.settings = sanitizeSettings({ ...data.settings, ...partial, keyBindings: mergedBindings });
    save();
  }

  function resetSettingsToDefaults() {
    const preservedMuted = data.settings.muted;
    data.settings = { ...createDefaultSettings(), muted: preservedMuted };
    save();
    return data.settings;
  }

  function recordHeadToHead(standings = []) {
    const me = standings.find((r) => r.isPlayer);
    if (!me) return data.headToHead;
    if (!data.headToHead) data.headToHead = {};
    for (const r of standings) {
      if (r.isPlayer || !r.id) continue;
      const rec = data.headToHead[r.id] || { theirWins: 0, yourWins: 0 };
      if (r.rank < me.rank) rec.theirWins += 1;
      else rec.yourWins += 1;
      data.headToHead[r.id] = rec;
    }
    return data.headToHead;
  }

  function resetSession() {
    const currentSettings = { ...data.settings };
    const quickPlayUnlockAll = data.quickPlayUnlockAll;
    data = createDefaultSaveData();
    data.settings = currentSettings;
    data.quickPlayUnlockAll = quickPlayUnlockAll;
  }

  function resetAll() {
    data = createDefaultSaveData();
    save();
  }

  function isPaintUnlocked(paintId) {
    const paint = PAINT_BY_ID[paintId];
    if (!paint || !paint.unlockReq) return true;
    const req = paint.unlockReq;
    const profile = getDriverProfile(data.career?.cupPoints || 0);
    const goldCount = Object.values(data.tracks || {}).filter(
      (t) => t.medal === 'gold' || (t.wins || 0) > 0
    ).length;
    if (req.minLevel && profile.level < req.minLevel) return false;
    if (req.minGolds && goldCount < req.minGolds) return false;
    if (req.cupWin && (data.career?.cupWins || 0) < req.cupWin) return false;
    return true;
  }

  return {
    get data() {
      return data;
    },
    isTrackUnlocked,
    isCupUnlocked,
    setQuickPlayUnlockAll(enabled) {
      data.quickPlayUnlockAll = Boolean(enabled);
    },
    isCarUnlocked: (id) => data.unlockedCars.includes(id),
    isPaintUnlocked,
    selectCar(carId) {
      if (!data.unlockedCars.includes(carId)) return false;
      data.selectedCarId = carId;
      return true;
    },
    selectPaint(paintId) {
      if (!isPaintUnlocked(paintId)) return false;
      data.selectedPaintId = paintId;
      return true;
    },
    selectTrack(trackId) {
      if (!isTrackUnlocked(trackId)) return false;
      data.selectedTrackId = trackId;
      return true;
    },
    selectDifficulty(diff) {
      if (!['rookie', 'pro', 'ace'].includes(diff)) return false;
      data.selectedDifficulty = diff;
      return true;
    },
    recordRaceResult,
    recordCupCompletion,
    recordHeadToHead,
    getTimeAttackGhost,
    setTimeAttackGhost,
    getDriverProfile: () => getDriverProfile(data.career?.cupPoints || 0),
    updateSettings,
    resetSettingsToDefaults,
    unlockAllForDebug,
    resetSession,
    resetAll,
    save
  };
}
