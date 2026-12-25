export const CHUTES_BOARD_SIZE = 10;
export const CHUTES_FINAL_SQUARE = 100;

export const LADDERS: Record<number, number> = {
  1: 38,
  4: 14,
  9: 31,
  21: 42,
  28: 84,
  36: 44,
  51: 67,
  71: 91,
  80: 100,
};

export const CHUTES: Record<number, number> = {
  16: 6,
  47: 26,
  49: 11,
  56: 53,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  98: 78,
};

export type ChutesPlayer = 0 | 1;

export interface ChutesLastMove {
  player: ChutesPlayer;
  roll: number;
  from: number;
  landed: number;
  to: number;
  jumpType: 'ladder' | 'chute' | null;
  extraTurn: boolean;
}

export interface ChutesState {
  positions: [number, number]; // 0 = off-board start, 1..100 on board
  currentPlayer: ChutesPlayer;
  winner: ChutesPlayer | null;
  lastRoll: number | null;
  lastMove: ChutesLastMove | null;
  turns: number;
  log: string[];
  startedAt: number;
}

/**
 * Maps square 1..100 to serpentine 10x10 grid coords.
 * row 0 = bottom (1..10 left-to-right), row 1 = 11..20 right-to-left, etc.
 */
export function squareToGridCoords(sq: number): { row: number; col: number } {
  const clamped = Math.max(1, Math.min(CHUTES_FINAL_SQUARE, Math.round(sq)));
  const zero = clamped - 1;
  const row = Math.floor(zero / CHUTES_BOARD_SIZE);
  const offset = zero % CHUTES_BOARD_SIZE;
  const col = row % 2 === 0 ? offset : CHUTES_BOARD_SIZE - 1 - offset;
  return { row, col };
}

export function createChutesState(now = Date.now()): ChutesState {
  return {
    positions: [0, 0],
    currentPlayer: 0,
    winner: null,
    lastRoll: null,
    lastMove: null,
    turns: 0,
    log: ['Roll the die to begin the race to 100!'],
    startedAt: now,
  };
}

export function applyChutesRoll(
  state: ChutesState,
  roll: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): ChutesState {
  if (state.winner !== null) return state;
  const safeRoll = Math.max(1, Math.min(6, Math.round(roll)));
  const player = state.currentPlayer;
  const from = state.positions[player];
  const landed = Math.min(CHUTES_FINAL_SQUARE, from + safeRoll);

  let to = landed;
  let jumpType: 'ladder' | 'chute' | null = null;
  if (LADDERS[landed] !== undefined) {
    to = LADDERS[landed];
    jumpType = 'ladder';
  } else if (CHUTES[landed] !== undefined) {
    to = CHUTES[landed];
    jumpType = 'chute';
  }

  const positions: [number, number] = [...state.positions] as [number, number];
  positions[player] = to;

  const won = to >= CHUTES_FINAL_SQUARE;
  const extraTurn = !won && safeRoll === 6;
  const nextPlayer: ChutesPlayer = won ? player : extraTurn ? player : player === 0 ? 1 : 0;

  let msg = `${playerNames[player]} rolled ${safeRoll}: ${from === 0 ? 'Start' : from} → ${landed}`;
  if (jumpType === 'ladder') {
    msg += ` · Climbed ladder to ${to}!`;
  } else if (jumpType === 'chute') {
    msg += ` · Slid down chute to ${to}!`;
  }
  if (won) {
    msg += ` · Winner!`;
  } else if (extraTurn) {
    msg += ` · Rolled 6, go again!`;
  }

  return {
    ...state,
    positions,
    currentPlayer: nextPlayer,
    winner: won ? player : null,
    lastRoll: safeRoll,
    lastMove: {
      player,
      roll: safeRoll,
      from,
      landed,
      to,
      jumpType,
      extraTurn,
    },
    turns: state.turns + 1,
    log: [msg, ...state.log].slice(0, 12),
  };
}
