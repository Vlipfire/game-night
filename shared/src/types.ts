export type GameWeight = 'Light' | 'Medium' | 'Heavy';
export type GameMode = 'competitive' | 'coop';
export type PlayOutcome = 'player1' | 'player2' | 'tie' | 'coop_win' | 'coop_loss';

export interface Game {
  id: string;
  title: string;
  minPlaytime: number;
  maxPlaytime: number;
  setupTime: number;
  weight: GameWeight;
  mode: GameMode;
  moodTags: string[];
  bggUrl: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlayLog {
  id: string;
  gameId: string;
  date: string; // YYYY-MM-DD
  outcome: PlayOutcome;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  coopScore: number | null;
  durationMinutes: number | null;
  note: string;
  createdAt: string;
}

export interface PlayerSettings {
  player1Name: string;
  player2Name: string;
}

export interface AppState {
  version: 1;
  settings: PlayerSettings;
  games: Game[];
  plays: PlayLog[];
  updatedAt: string;
}

export interface PickFilters {
  maxTotalMinutes: number | null;
  weight: GameWeight | 'Any';
  mode: GameMode | 'Any';
  moodTag: string | null;
}

export interface WeightedCandidate {
  game: Game;
  totalMin: number;
  totalMax: number;
  playCount: number;
  lastPlayedDate: string | null;
  daysSinceLastPlay: number | null;
  weight: number;
  reason: string;
}

export interface GameStatRow {
  game: Game;
  playCount: number;
  lastPlayedDate: string | null;
  avgDuration: number | null;
  player1Wins: number;
  player2Wins: number;
  ties: number;
  coopWins: number;
  coopLosses: number;
}

export interface StatsSummary {
  totalPlays: number;
  totalMinutes: number;
  uniqueGamesPlayed: number;
  totalGames: number;
  competitive: {
    player1Wins: number;
    player2Wins: number;
    ties: number;
    total: number;
    player1Pct: number;
    player2Pct: number;
  };
  coop: {
    wins: number;
    losses: number;
    total: number;
    winPct: number;
  };
  byGame: GameStatRow[];
  unplayedGames: Game[];
}
