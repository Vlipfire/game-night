import { describe, expect, it } from 'vitest';
import {
  computeStats,
  filterAndScoreGames,
  getGameTotalTime,
  pickWeightedGame,
  validateImportPayload,
} from '../picker.js';
import { createSeedState } from '../seed.js';

describe('Game Night picker & stats engine', () => {
  const fixedNow = new Date('2026-12-18T12:00:00Z');
  const seed = createSeedState(fixedNow);

  it('seeds 10 games and 5 sample plays', () => {
    expect(seed.games).toHaveLength(10);
    expect(seed.plays).toHaveLength(5);
  });

  it('includes setup time in total time filter (45 min bedtime filter)', () => {
    const azul = seed.games.find((g) => g.id === 'azul')!;
    expect(getGameTotalTime(azul)).toEqual({ totalMin: 34, totalMax: 49 });

    const bedtime = filterAndScoreGames(
      seed.games,
      seed.plays,
      { maxTotalMinutes: 45, weight: 'Any', mode: 'Any', moodTag: null },
      fixedNow,
    );
    const ids = bedtime.map((c) => c.game.id);
    // 7 Wonders Duel max total is 35 + 5 = 40 (fits)
    expect(ids).toContain('7-wonders-duel');
    // Azul max total is 45 + 4 = 49 (does NOT fit in 45 min total)
    expect(ids).not.toContain('azul');
    expect(ids).not.toContain('cascadia');
    expect(ids).not.toContain('wingspan');
    expect(ids).not.toContain('spirit-island');
  });

  it('filters by complexity, mode, and mood tag', () => {
    const coopLight = filterAndScoreGames(
      seed.games,
      seed.plays,
      { maxTotalMinutes: null, weight: 'Light', mode: 'coop', moodTag: 'word' },
      fixedNow,
    );
    expect(coopLight.map((c) => c.game.id)).toEqual(['codenames-duet']);
  });

  it('weights never-played games higher than recently played games', () => {
    const candidates = filterAndScoreGames(
      seed.games,
      seed.plays,
      { maxTotalMinutes: null, weight: 'Any', mode: 'Any', moodTag: null },
      fixedNow,
    );
    const unplayed = candidates.find((c) => c.game.id === 'azul')!;
    const recent = candidates.find((c) => c.game.id === 'patchwork')!;
    expect(unplayed.daysSinceLastPlay).toBeNull();
    expect(recent.daysSinceLastPlay).toBe(2);
    expect(unplayed.weight).toBeGreaterThan(recent.weight);
  });

  it('excludes current game when rerolling if multiple candidates exist', () => {
    const candidates = filterAndScoreGames(
      seed.games,
      seed.plays,
      { maxTotalMinutes: 35, weight: 'Any', mode: 'Any', moodTag: null },
      fixedNow,
    );
    const first = candidates[0].game.id;
    const second = pickWeightedGame(candidates, first, () => 0.01);
    expect(second).not.toBeNull();
    expect(second!.game.id).not.toBe(first);
  });

  it('computes head-to-head and co-op stats accurately', () => {
    const stats = computeStats(seed.games, seed.plays);
    expect(stats.totalPlays).toBe(5);
    expect(stats.uniqueGamesPlayed).toBe(5);
    expect(stats.unplayedGames).toHaveLength(5);
    expect(stats.competitive.player1Wins).toBe(2);
    expect(stats.competitive.player2Wins).toBe(2);
    expect(stats.competitive.total).toBe(4);
    expect(stats.competitive.player1Pct).toBe(50);
    expect(stats.coop.wins).toBe(1);
    expect(stats.coop.losses).toBe(0);
    expect(stats.coop.winPct).toBe(100);
  });

  it('validates JSON import payloads and rejects invalid shapes', () => {
    const roundtrip = validateImportPayload(seed);
    expect(roundtrip.games).toHaveLength(10);
    expect(roundtrip.plays).toHaveLength(5);
    expect(() => validateImportPayload({})).toThrow();
    expect(() => validateImportPayload({ games: [{ title: '' }], plays: [] })).toThrow();
  });
});
