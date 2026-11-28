import { describe, it, expect } from 'vitest';
import { AI_RIVAL_ROSTER, pickRivalToWatch } from '../src/race/AiPersonalities.js';
import { createSaveSystem } from '../src/core/SaveSystem.js';

const memoryStore = () => {
  const mem = new Map();
  return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
};

describe('Rival identity', () => {
  it('gives every rival a one-line intro', () => {
    for (const r of AI_RIVAL_ROSTER) {
      expect(typeof r.intro).toBe('string');
      expect(r.intro.length).toBeGreaterThan(10);
    }
  });

  it('picks the strongest rival for the terrain when there is no history', () => {
    const pick = pickRivalToWatch({ trackTheme: 'town' });
    expect(pick.rival.id).toBe('rival-4'); // the Drift Specialist, strongest in town
    expect(pick.reason).toBe('Strongest on this track');
  });

  it('picks the rival who leads you most this session', () => {
    const pick = pickRivalToWatch({
      trackTheme: 'town',
      headToHead: { 'rival-3': { theirWins: 2, yourWins: 1 }, 'rival-5': { theirWins: 3, yourWins: 0 } }
    });
    expect(pick.rival.id).toBe('rival-5');
    expect(pick.reason).toBe('Leads you 3–0 this session');
  });

  it('ignores rivals you lead and falls back to the track specialist', () => {
    const pick = pickRivalToWatch({ trackTheme: 'town', headToHead: { 'rival-1': { theirWins: 0, yourWins: 2 } } });
    expect(pick.reason).toBe('Strongest on this track');
  });

  it('picks the closest rival on Cup points as the nemesis', () => {
    const pick = pickRivalToWatch({
      trackTheme: 'desert',
      cupTotals: { player: 18, 'rival-1': 25, 'rival-2': 15, 'rival-3': 12 },
      headToHead: { 'rival-5': { theirWins: 3, yourWins: 0 } }
    });
    expect(pick.rival.id).toBe('rival-2');
    expect(pick.reason).toBe('Cup nemesis, 3 pts behind you');
  });

  it('skips the Cup rule in round one when nobody has points', () => {
    const pick = pickRivalToWatch({ trackTheme: 'countryside', cupTotals: {} });
    expect(pick.reason).toBe('Strongest on this track');
  });

  it('records head-to-head results for the session only', () => {
    const store = memoryStore();
    const save = createSaveSystem(store);
    const standings = [
      { id: 'rival-1', rank: 1 },
      { id: 'player', rank: 2, isPlayer: true },
      { id: 'rival-2', rank: 3 }
    ];
    save.recordHeadToHead(standings);
    save.recordHeadToHead(standings);
    expect(save.data.headToHead['rival-1']).toEqual({ theirWins: 2, yourWins: 0 });
    expect(save.data.headToHead['rival-2']).toEqual({ theirWins: 0, yourWins: 2 });

    save.save();
    expect(createSaveSystem(store).data.headToHead).toEqual({});
    save.resetSession();
    expect(save.data.headToHead).toEqual({});
  });
});
