import { RACE_RULES_CONFIG } from '../config/GameConfig.js';

const GRID_RACER_IDS = Object.freeze(['player', 'rival-1', 'rival-2', 'rival-3', 'rival-4', 'rival-5']);

/**
 * Manages the 3-Round Roadflare Cup Championship Session (`B-01`).
 * Maps 1:1 to a Unity `CupSessionManager` component.
 */
export function createCupSessionManager({ saveSystem = null } = {}) {
  let session = null; // { roundIndex, trackIds, totalsById, snapshotBeforeRound, finaleRecorded }

  function start(trackIds) {
    session = {
      roundIndex: 0,
      trackIds: [...trackIds],
      totalsById: {},
      snapshotBeforeRound: {},
      finaleRecorded: false
    };
    return session;
  }

  function clear() {
    session = null;
  }

  function isActive() {
    return session !== null;
  }

  function getCurrentTrackId() {
    return session ? session.trackIds[session.roundIndex] : null;
  }

  function getMeta() {
    if (!session) return null;
    return {
      round: session.roundIndex + 1,
      totalRounds: session.trackIds.length
    };
  }

  function getSnapshotTotals() {
    return session?.snapshotBeforeRound || null;
  }

  /**
   * In Rounds 2 & 3, derive starting grid from reverse championship order so overtakes stay exciting.
   */
  function getGridSlots() {
    if (!session || session.roundIndex <= 0) return null;
    const totals = session.totalsById || {};
    const sortedAsc = [...GRID_RACER_IDS].sort((a, b) => (totals[a] || 0) - (totals[b] || 0));
    return GRID_RACER_IDS.map((id) => sortedAsc.indexOf(id));
  }

  function prepareRestartRound() {
    if (!session) return;
    if (session.snapshotBeforeRound) {
      session.totalsById = { ...session.snapshotBeforeRound };
    }
    session.finaleRecorded = false;
  }

  function advanceRound() {
    if (!session || session.roundIndex + 1 >= session.trackIds.length) return null;
    session.roundIndex += 1;
    session.snapshotBeforeRound = { ...session.totalsById };
    return session.trackIds[session.roundIndex];
  }

  function recordRoundResult(standings) {
    if (!session) return null;
    const baseTotals = session.snapshotBeforeRound || { ...session.totalsById };
    session.snapshotBeforeRound = { ...baseTotals };
    const nextTotals = { ...baseTotals };
    const cupPointsById = {};
    const pointsTable = RACE_RULES_CONFIG.cupPointsTable;

    for (const row of standings) {
      const gained = pointsTable[row.rank - 1] ?? 6;
      nextTotals[row.id] = (nextTotals[row.id] || 0) + gained;
      cupPointsById[row.id] = {
        gained,
        total: nextTotals[row.id],
        name: row.isPlayer ? 'You' : row.name,
        dotColor: row.dotColor
      };
    }
    session.totalsById = nextTotals;

    const isFinalRound = session.roundIndex >= session.trackIds.length - 1;
    const cupStandings = Object.entries(nextTotals)
      .sort((a, b) => b[1] - a[1])
      .map(([id, total], idx) => ({
        id,
        name: cupPointsById[id]?.name || id,
        dotColor: cupPointsById[id]?.dotColor || '#ff5a1f',
        total,
        gained: cupPointsById[id]?.gained || 0,
        rank: idx + 1,
        isPlayer: id === 'player'
      }));
    const playerCupRank = Math.max(1, cupStandings.findIndex((r) => r.id === 'player') + 1);

    if (isFinalRound && !session.finaleRecorded) {
      session.finaleRecorded = true;
      saveSystem?.recordCupCompletion?.(playerCupRank);
    }

    return {
      round: session.roundIndex + 1,
      totalRounds: session.trackIds.length,
      isFinalRound,
      playerCupRank,
      cupPointsById,
      cupStandings
    };
  }

  return {
    start,
    clear,
    reset: clear,
    isActive,
    getSession: () => session,
    getCurrentTrackId,
    getMeta,
    getSnapshotTotals,
    getGridSlots,
    prepareRestartRound,
    advanceRound,
    recordRoundResult
  };
}
