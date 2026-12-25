export const CONNECT4_ROWS = 6;
export const CONNECT4_COLS = 7;

export type Connect4Cell = 0 | 1 | 2;
export type Connect4Player = 1 | 2;

export interface Connect4Move {
  row: number;
  col: number;
  player: Connect4Player;
}

export interface Connect4State {
  board: Connect4Cell[][]; // [row][col], row 0 = bottom
  currentPlayer: Connect4Player;
  winner: Connect4Player | 'draw' | null;
  winningCells: Array<[number, number]>;
  moves: Connect4Move[];
  lastMove: Connect4Move | null;
  startedAt: number;
}

export function createConnect4State(now = Date.now()): Connect4State {
  return {
    board: Array.from({ length: CONNECT4_ROWS }, () =>
      Array.from({ length: CONNECT4_COLS }, () => 0 as Connect4Cell),
    ),
    currentPlayer: 1,
    winner: null,
    winningCells: [],
    moves: [],
    lastMove: null,
    startedAt: now,
  };
}

export function getAvailableRow(board: Connect4Cell[][], col: number): number {
  if (col < 0 || col >= CONNECT4_COLS) return -1;
  for (let r = 0; r < CONNECT4_ROWS; r++) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

const DIRECTIONS: Array<[number, number]> = [
  [0, 1],  // horizontal
  [1, 0],  // vertical
  [1, 1],  // diag up-right
  [1, -1], // diag up-left
];

function findWinningCells(
  board: Connect4Cell[][],
  row: number,
  col: number,
  player: Connect4Player,
): Array<[number, number]> {
  for (const [dr, dc] of DIRECTIONS) {
    const line: Array<[number, number]> = [[row, col]];

    // Forward
    for (let step = 1; step < 4; step++) {
      const nr = row + dr * step;
      const nc = col + dc * step;
      if (nr < 0 || nr >= CONNECT4_ROWS || nc < 0 || nc >= CONNECT4_COLS) break;
      if (board[nr][nc] !== player) break;
      line.push([nr, nc]);
    }

    // Backward
    for (let step = 1; step < 4; step++) {
      const nr = row - dr * step;
      const nc = col - dc * step;
      if (nr < 0 || nr >= CONNECT4_ROWS || nc < 0 || nc >= CONNECT4_COLS) break;
      if (board[nr][nc] !== player) break;
      line.unshift([nr, nc]);
    }

    if (line.length >= 4) {
      return line;
    }
  }
  return [];
}

export function dropConnect4Disc(state: Connect4State, col: number): Connect4State {
  if (state.winner !== null) return state;
  const row = getAvailableRow(state.board, col);
  if (row === -1) return state;

  const board = state.board.map((r) => [...r]);
  const player = state.currentPlayer;
  board[row][col] = player;

  const move: Connect4Move = { row, col, player };
  const moves = [...state.moves, move];
  const winningCells = findWinningCells(board, row, col, player);

  let winner: Connect4Player | 'draw' | null = null;
  if (winningCells.length >= 4) {
    winner = player;
  } else if (moves.length >= CONNECT4_ROWS * CONNECT4_COLS) {
    winner = 'draw';
  }

  return {
    ...state,
    board,
    currentPlayer: winner === null ? (player === 1 ? 2 : 1) : player,
    winner,
    winningCells,
    moves,
    lastMove: move,
  };
}

export function undoConnect4Move(state: Connect4State): Connect4State {
  if (state.moves.length === 0) return state;
  const moves = state.moves.slice(0, -1);
  const removed = state.moves[state.moves.length - 1];
  const board = state.board.map((r) => [...r]);
  board[removed.row][removed.col] = 0;

  return {
    ...state,
    board,
    currentPlayer: removed.player,
    winner: null,
    winningCells: [],
    moves,
    lastMove: moves.length > 0 ? moves[moves.length - 1] : null,
  };
}
