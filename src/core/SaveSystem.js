/**
 * Versioned localStorage save system for HORIZON progression, garage choices, and settings.
 */
const STORAGE_KEY = 'HORIZON_SAVE_V2';
const SAVE_VERSION = 2;

export const DEFAULT_TRACK_ORDER = Object.freeze([
  'greenvale-circuit',
  'harbor-town-sprint',
  'pine-ridge-pass'
]);

export function createDefaultSaveData() {
  return {
    version: SAVE_VERSION,
    selectedCarId: 'apex-v12',
    selectedPaintId: 'crimson',
    selectedTrackId: 'greenvale-circuit',
    selectedDifficulty: 'pro',
    unlockedCars: ['apex-v12', 'kuro-rx', 'titan-v8'],
    unlockedTracks: ['greenvale-circuit'],
    tracks: {
      'greenvale-circuit': { bestTimeSec: null, bestLapSec: null, bestRank: null, wins: 0 },
      'harbor-town-sprint': { bestTimeSec: null, bestLapSec: null, bestRank: null, wins: 0 },
      'pine-ridge-pass': { bestTimeSec: null, bestLapSec: null, bestRank: null, wins: 0 }
    },
    settings: {
      masterVolume: 0.85,
      sfxVolume: 0.9,
      musicVolume: 0.45,
      muted: false,
      cameraMode: 'chase-near',
      resolutionScale: 1.0,
      postFxEnabled: true
    }
  };
}

export function createSaveSystem(storage = null) {
  const store =
    storage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);

  let data = load();

  function mergeDefaults(raw) {
    const def = createDefaultSaveData();
    if (!raw || typeof raw !== 'object') return def;

    const validCars = new Set(['apex-v12', 'kuro-rx', 'titan-v8', 'veloce-f40', 'spectre-gtr']);
    const merged = {
      ...def,
      selectedCarId:
        typeof raw.selectedCarId === 'string' && validCars.has(raw.selectedCarId)
          ? raw.selectedCarId
          : def.selectedCarId,
      selectedPaintId:
        typeof raw.selectedPaintId === 'string' ? raw.selectedPaintId : def.selectedPaintId,
      selectedTrackId:
        typeof raw.selectedTrackId === 'string' && def.tracks[raw.selectedTrackId]
          ? raw.selectedTrackId
          : def.selectedTrackId,
      selectedDifficulty: ['rookie', 'pro', 'ace'].includes(raw.selectedDifficulty)
        ? raw.selectedDifficulty
        : def.selectedDifficulty,
      unlockedCars: Array.from(
        new Set([
          ...def.unlockedCars,
          ...(Array.isArray(raw.unlockedCars) ? raw.unlockedCars.filter((c) => validCars.has(c)) : [])
        ])
      ),
      unlockedTracks: Array.from(
        new Set([
          ...def.unlockedTracks,
          ...(Array.isArray(raw.unlockedTracks) ? raw.unlockedTracks : [])
        ])
      ),
      tracks: { ...def.tracks },
      settings: { ...def.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) }
    };

    if (raw.tracks && typeof raw.tracks === 'object') {
      for (const id of DEFAULT_TRACK_ORDER) {
        if (raw.tracks[id] && typeof raw.tracks[id] === 'object') {
          merged.tracks[id] = {
            bestTimeSec:
              typeof raw.tracks[id].bestTimeSec === 'number' ? raw.tracks[id].bestTimeSec : null,
            bestLapSec:
              typeof raw.tracks[id].bestLapSec === 'number' ? raw.tracks[id].bestLapSec : null,
            bestRank: typeof raw.tracks[id].bestRank === 'number' ? raw.tracks[id].bestRank : null,
            wins: typeof raw.tracks[id].wins === 'number' ? raw.tracks[id].wins : 0
          };
        }
      }
    }

    // Ensure selected track is always unlocked
    if (!merged.unlockedTracks.includes(merged.selectedTrackId)) {
      merged.selectedTrackId = 'greenvale-circuit';
    }
    if (!merged.unlockedCars.includes(merged.selectedCarId)) {
      merged.selectedCarId = 'apex-v12';
    }

    return merged;
  }

  function load() {
    if (!store) return createDefaultSaveData();
    try {
      const text = store.getItem(STORAGE_KEY);
      if (!text) return createDefaultSaveData();
      return mergeDefaults(JSON.parse(text));
    } catch {
      return createDefaultSaveData();
    }
  }

  function save() {
    if (!store) return;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  function recordRaceResult({ trackId, rank, totalTimeSec, bestLapSec = null }) {
    const rec = data.tracks[trackId];
    if (!rec) {
      return { isNewBest: false, newlyUnlockedTrackId: null, newlyUnlockedCarId: null };
    }

    let isNewBest = false;
    if (rec.bestRank === null || rank < rec.bestRank) {
      rec.bestRank = rank;
    }
    if (typeof totalTimeSec === 'number' && (rec.bestTimeSec === null || totalTimeSec < rec.bestTimeSec)) {
      rec.bestTimeSec = totalTimeSec;
      isNewBest = true;
    }
    if (typeof bestLapSec === 'number' && (rec.bestLapSec === null || bestLapSec < rec.bestLapSec)) {
      rec.bestLapSec = bestLapSec;
    }

    let newlyUnlockedTrackId = null;
    let newlyUnlockedCarId = null;

    // Finishing podium (top 3) on Rookie/Pro/Ace unlocks next track; 1st place unlocks cars!
    if (rank === 1) {
      rec.wins += 1;
    }
    if (rank <= 3) {
      const idx = DEFAULT_TRACK_ORDER.indexOf(trackId);
      if (idx >= 0 && idx + 1 < DEFAULT_TRACK_ORDER.length) {
        const nextTrack = DEFAULT_TRACK_ORDER[idx + 1];
        if (!data.unlockedTracks.includes(nextTrack)) {
          data.unlockedTracks.push(nextTrack);
          newlyUnlockedTrackId = nextTrack;
        }
      }
      if (trackId === 'greenvale-circuit' && !data.unlockedCars.includes('veloce-f40')) {
        data.unlockedCars.push('veloce-f40');
        newlyUnlockedCarId = 'veloce-f40';
      } else if (trackId === 'harbor-town-sprint' && !data.unlockedCars.includes('spectre-gtr')) {
        data.unlockedCars.push('spectre-gtr');
        newlyUnlockedCarId = 'spectre-gtr';
      }
    }

    save();
    return { isNewBest, newlyUnlockedTrackId, newlyUnlockedCarId };
  }

  function unlockAllForDebug() {
    data.unlockedTracks = [...DEFAULT_TRACK_ORDER];
    data.unlockedCars = ['apex-v12', 'kuro-rx', 'titan-v8', 'veloce-f40', 'spectre-gtr'];
    save();
  }

  function updateSettings(partial) {
    data.settings = { ...data.settings, ...partial };
    save();
  }

  function resetAll() {
    data = createDefaultSaveData();
    save();
  }

  return {
    get data() {
      return data;
    },
    isTrackUnlocked: (id) => data.unlockedTracks.includes(id),
    isCarUnlocked: (id) => data.unlockedCars.includes(id),
    selectCar(carId) {
      if (!data.unlockedCars.includes(carId)) return false;
      data.selectedCarId = carId;
      save();
      return true;
    },
    selectPaint(paintId) {
      data.selectedPaintId = paintId;
      save();
    },
    selectTrack(trackId) {
      if (!data.unlockedTracks.includes(trackId)) return false;
      data.selectedTrackId = trackId;
      save();
      return true;
    },
    selectDifficulty(diff) {
      if (!['rookie', 'pro', 'ace'].includes(diff)) return false;
      data.selectedDifficulty = diff;
      save();
      return true;
    },
    recordRaceResult,
    updateSettings,
    unlockAllForDebug,
    resetAll,
    save
  };
}
