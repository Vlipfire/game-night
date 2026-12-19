import type {
  AppState,
  Game,
  GameMode,
  GameStatRow,
  GameWeight,
  PickFilters,
  PlayLog,
  PlayOutcome,
  StatsSummary,
  WeightedCandidate,
} from './types.js';

const MS_PER_DAY = 86_400_000;

const VALID_WEIGHTS: GameWeight[] = ['Light', 'Medium', 'Heavy'];
const VALID_MODES: GameMode[] = ['competitive', 'coop'];
const VALID_OUTCOMES: PlayOutcome[] = ['player1', 'player2', 'tie', 'coop_win', 'coop_loss'];

export function getGameTotalTime(game: Pick<Game, 'minPlaytime' | 'maxPlaytime' | 'setupTime'>): {
  totalMin: number;
  totalMax: number;
} {
  const setup = Math.max(0, Number(game.setupTime) || 0);
  const minP = Math.max(0, Number(game.minPlaytime) || 0);
  const maxP = Math.max(minP, Number(game.maxPlaytime) || minP);
  return {
    totalMin: setup + minP,
    totalMax: setup + maxP,
  };
}

function toDayStartUtc(dateStr: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) {
    const parsed = Date.parse(dateStr);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function getTodayDateString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getAllMoodTags(games: Game[]): string[] {
  const counts = new Map<string, number>();
  for (const game of games) {
    for (const tag of game.moodTags) {
      const clean = tag.trim().toLowerCase();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag);
}

export function filterAndScoreGames(
  games: Game[],
  plays: PlayLog[],
  filters: PickFilters,
  referenceDate: Date = new Date(),
): WeightedCandidate[] {
  const refUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  const playsByGame = new Map<string, PlayLog[]>();
  for (const play of plays) {
    const list = playsByGame.get(play.gameId);
    if (list) list.push(play);
    else playsByGame.set(play.gameId, [play]);
  }

  const moodFilter = filters.moodTag ? filters.moodTag.trim().toLowerCase() : null;
  const candidates: WeightedCandidate[] = [];

  for (const game of games) {
    const { totalMin, totalMax } = getGameTotalTime(game);

    if (filters.maxTotalMinutes !== null && totalMax > filters.maxTotalMinutes) {
      continue;
    }
    if (filters.weight !== 'Any' && game.weight !== filters.weight) {
      continue;
    }
    if (filters.mode !== 'Any' && game.mode !== filters.mode) {
      continue;
    }
    if (moodFilter && !game.moodTags.some((t) => t.trim().toLowerCase() === moodFilter)) {
      continue;
    }

    const gamePlays = playsByGame.get(game.id) ?? [];
    const playCount = gamePlays.length;
    let lastPlayedDate: string | null = null;
    let daysSinceLastPlay: number | null = null;

    if (playCount > 0) {
      let latestUtc = -Infinity;
      for (const p of gamePlays) {
        const utc = toDayStartUtc(p.date);
        if (utc > latestUtc) {
          latestUtc = utc;
          lastPlayedDate = p.date;
        }
      }
      daysSinceLastPlay = Math.max(0, Math.round((refUtc - latestUtc) / MS_PER_DAY));
    }

    let weight: number;
    let reason: string;
    if (playCount === 0 || daysSinceLastPlay === null) {
      weight = 60;
      reason = 'Never played yet — high priority';
    } else {
      weight = Math.max(1, Math.min(45, daysSinceLastPlay)) * (1 + 1 / (playCount + 1));
      if (daysSinceLastPlay === 0) reason = 'Played today';
      else if (daysSinceLastPlay === 1) reason = 'Played yesterday';
      else reason = `Last played ${daysSinceLastPlay} days ago`;
    }

    candidates.push({
      game,
      totalMin,
      totalMax,
      playCount,
      lastPlayedDate,
      daysSinceLastPlay,
      weight,
      reason,
    });
  }

  candidates.sort((a, b) => {
    if (a.daysSinceLastPlay === null && b.daysSinceLastPlay !== null) return -1;
    if (a.daysSinceLastPlay !== null && b.daysSinceLastPlay === null) return 1;
    if (a.daysSinceLastPlay !== null && b.daysSinceLastPlay !== null && a.daysSinceLastPlay !== b.daysSinceLastPlay) {
      return b.daysSinceLastPlay - a.daysSinceLastPlay;
    }
    return a.game.title.localeCompare(b.game.title);
  });

  return candidates;
}

export function pickWeightedGame(
  candidates: WeightedCandidate[],
  excludeGameId?: string | null,
  rng: () => number = Math.random,
): WeightedCandidate | null {
  if (candidates.length === 0) return null;
  const pool =
    excludeGameId && candidates.length > 1
      ? candidates.filter((c) => c.game.id !== excludeGameId)
      : candidates;

  if (pool.length === 0) return candidates[0];
  if (pool.length === 1) return pool[0];

  const totalWeight = pool.reduce((sum, c) => sum + Math.max(0.01, c.weight), 0);
  let roll = rng() * totalWeight;
  for (const candidate of pool) {
    roll -= Math.max(0.01, candidate.weight);
    if (roll <= 0) return candidate;
  }
  return pool[pool.length - 1];
}

export function computeStats(games: Game[], plays: PlayLog[]): StatsSummary {
  const byGameMap = new Map<string, GameStatRow>();
  for (const game of games) {
    byGameMap.set(game.id, {
      game,
      playCount: 0,
      lastPlayedDate: null,
      avgDuration: null,
      player1Wins: 0,
      player2Wins: 0,
      ties: 0,
      coopWins: 0,
      coopLosses: 0,
    });
  }

  const durationTotals = new Map<string, { sum: number; count: number }>();
  let totalMinutes = 0;
  let player1Wins = 0;
  let player2Wins = 0;
  let ties = 0;
  let coopWins = 0;
  let coopLosses = 0;

  for (const play of plays) {
    if (play.durationMinutes && play.durationMinutes > 0) {
      totalMinutes += play.durationMinutes;
      const cur = durationTotals.get(play.gameId) ?? { sum: 0, count: 0 };
      cur.sum += play.durationMinutes;
      cur.count += 1;
      durationTotals.set(play.gameId, cur);
    }

    const row = byGameMap.get(play.gameId);
    if (row) {
      row.playCount += 1;
      if (!row.lastPlayedDate || play.date > row.lastPlayedDate) {
        row.lastPlayedDate = play.date;
      }
    }

    switch (play.outcome) {
      case 'player1':
        player1Wins += 1;
        if (row) row.player1Wins += 1;
        break;
      case 'player2':
        player2Wins += 1;
        if (row) row.player2Wins += 1;
        break;
      case 'tie':
        ties += 1;
        if (row) row.ties += 1;
        break;
      case 'coop_win':
        coopWins += 1;
        if (row) row.coopWins += 1;
        break;
      case 'coop_loss':
        coopLosses += 1;
        if (row) row.coopLosses += 1;
        break;
    }
  }

  for (const [gameId, dur] of durationTotals.entries()) {
    const row = byGameMap.get(gameId);
    if (row && dur.count > 0) {
      row.avgDuration = Math.round(dur.sum / dur.count);
    }
  }

  const rows = [...byGameMap.values()];
  const playedRows = rows
    .filter((r) => r.playCount > 0)
    .sort((a, b) => {
      if (b.playCount !== a.playCount) return b.playCount - a.playCount;
      const dateCmp = (b.lastPlayedDate ?? '').localeCompare(a.lastPlayedDate ?? '');
      if (dateCmp !== 0) return dateCmp;
      return a.game.title.localeCompare(b.game.title);
    });

  const unplayedGames = rows
    .filter((r) => r.playCount === 0)
    .map((r) => r.game)
    .sort((a, b) => a.title.localeCompare(b.title));

  const totalCompetitive = player1Wins + player2Wins + ties;
  const totalCoop = coopWins + coopLosses;

  return {
    totalPlays: plays.length,
    totalMinutes,
    uniqueGamesPlayed: playedRows.length,
    totalGames: games.length,
    competitive: {
      player1Wins,
      player2Wins,
      ties,
      total: totalCompetitive,
      player1Pct: totalCompetitive > 0 ? Math.round((player1Wins / totalCompetitive) * 100) : 0,
      player2Pct: totalCompetitive > 0 ? Math.round((player2Wins / totalCompetitive) * 100) : 0,
    },
    coop: {
      wins: coopWins,
      losses: coopLosses,
      total: totalCoop,
      winPct: totalCoop > 0 ? Math.round((coopWins / totalCoop) * 100) : 0,
    },
    byGame: playedRows,
    unplayedGames,
  };
}

function asNullableNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function validateImportPayload(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup file must be a JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.games)) {
    throw new Error('Backup JSON is missing a valid "games" array.');
  }
  if (!Array.isArray(obj.plays)) {
    throw new Error('Backup JSON is missing a valid "plays" array.');
  }

  const nowIso = new Date().toISOString();
  const settingsRaw = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Record<
    string,
    unknown
  >;
  const player1Name =
    typeof settingsRaw.player1Name === 'string' && settingsRaw.player1Name.trim()
      ? settingsRaw.player1Name.trim().slice(0, 40)
      : 'Me';
  const player2Name =
    typeof settingsRaw.player2Name === 'string' && settingsRaw.player2Name.trim()
      ? settingsRaw.player2Name.trim().slice(0, 40)
      : 'Wife';

  const gameIds = new Set<string>();
  const games: Game[] = obj.games.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid game entry at index ${idx}.`);
    }
    const g = item as Record<string, unknown>;
    const id = typeof g.id === 'string' && g.id.trim() ? g.id.trim() : `game-${idx + 1}`;
    const title = typeof g.title === 'string' ? g.title.trim() : '';
    if (!title) {
      throw new Error(`Game at index ${idx} is missing a title.`);
    }
    const minPlaytime = Math.max(1, Math.round(Number(g.minPlaytime) || 20));
    const maxPlaytime = Math.max(minPlaytime, Math.round(Number(g.maxPlaytime) || minPlaytime));
    const setupTime = Math.max(0, Math.round(Number(g.setupTime) || 0));
    const weight = VALID_WEIGHTS.includes(g.weight as GameWeight) ? (g.weight as GameWeight) : 'Light';
    const mode = VALID_MODES.includes(g.mode as GameMode) ? (g.mode as GameMode) : 'competitive';
    const moodTags = Array.isArray(g.moodTags)
      ? [...new Set(g.moodTags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))]
      : [];
    const bggUrl = typeof g.bggUrl === 'string' ? g.bggUrl.trim() : '';
    const notes = typeof g.notes === 'string' ? g.notes.trim() : '';
    const createdAt = typeof g.createdAt === 'string' && g.createdAt ? g.createdAt : nowIso;
    const updatedAt = typeof g.updatedAt === 'string' && g.updatedAt ? g.updatedAt : nowIso;

    gameIds.add(id);
    return {
      id,
      title,
      minPlaytime,
      maxPlaytime,
      setupTime,
      weight,
      mode,
      moodTags,
      bggUrl,
      notes,
      createdAt,
      updatedAt,
    };
  });

  const plays: PlayLog[] = obj.plays
    .map((item, idx) => {
      if (!item || typeof item !== 'object') {
        throw new Error(`Invalid play entry at index ${idx}.`);
      }
      const p = item as Record<string, unknown>;
      const gameId = typeof p.gameId === 'string' ? p.gameId.trim() : '';
      if (!gameId || !gameIds.has(gameId)) {
        return null;
      }
      const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `play-${idx + 1}`;
      const date =
        typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(p.date)
          ? p.date.slice(0, 10)
          : getTodayDateString();
      const outcome = VALID_OUTCOMES.includes(p.outcome as PlayOutcome)
        ? (p.outcome as PlayOutcome)
        : 'player1';
      return {
        id,
        gameId,
        date,
        outcome,
        scorePlayer1: asNullableNumber(p.scorePlayer1),
        scorePlayer2: asNullableNumber(p.scorePlayer2),
        coopScore: asNullableNumber(p.coopScore),
        durationMinutes: asNullableNumber(p.durationMinutes),
        note: typeof p.note === 'string' ? p.note.trim() : '',
        createdAt: typeof p.createdAt === 'string' && p.createdAt ? p.createdAt : nowIso,
      };
    })
    .filter((p): p is PlayLog => p !== null);

  return {
    version: 1,
    settings: { player1Name, player2Name },
    games,
    plays,
    updatedAt: nowIso,
  };
}
