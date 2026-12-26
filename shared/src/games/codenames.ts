export type CodenamesMode = 'classic' | 'duet';
export type ClassicCell = 'R' | 'B' | 'N' | 'X'; // Red, Blue, Neutral, Assassin
export type DuetCell = 'G' | 'N' | 'X'; // Green agent, Neutral, Assassin
export type AnyKeyCell = ClassicCell | DuetCell;
export type CodenamesTeam = 'red' | 'blue';
export type CodenamesWinner = 'red' | 'blue' | 'coop_win' | 'coop_loss' | null;

export interface CodenamesClue {
  word: string;
  count: number;
  guessesLeft: number;
}

export interface CodenamesState {
  mode: CodenamesMode;
  seed: number;
  words: string[]; // 25 uppercase words
  startingTeam: CodenamesTeam;
  classicKey: ClassicCell[] | null; // 25 entries
  duetKeys: [DuetCell[], DuetCell[]] | null; // P1 & P2 secret cards
  revealed: boolean[]; // 25 entries
  revealedKind: Array<'red' | 'blue' | 'green' | 'neutral' | 'assassin' | null>;
  currentTeam: CodenamesTeam; // in duet: red=Side A, blue=Side B
  clue: CodenamesClue | null;
  timerTokens: number; // duet countdown (starts at 9)
  /** Guesses made this turn: a team must guess at least once before stopping. */
  guessesThisTurn: number;
  /** Duet: bystanders found against each side's key. The card stays open for the other side. */
  neutralMarks: [boolean[], boolean[]];
  /** Duet: out of tokens. No more clues, and any miss loses. */
  suddenDeath: boolean;
  winner: CodenamesWinner;
  winReason: string | null;
  log: string[];
  startedAt: number;
}

export interface DecodedCodenamesQr {
  mode: CodenamesMode;
  view: 'classic' | 'duet1' | 'duet2';
  startingTeam: CodenamesTeam;
  seed: number;
  words: string[];
  cells: AnyKeyCell[];
}

export const CODENAMES_WORDS: string[] = [
  'APPLE', 'ANCHOR', 'ANGEL', 'ANTARCTICA', 'ARM', 'ATLANTIS', 'AUSTRALIA', 'AZTEC',
  'BACK', 'BALL', 'BAND', 'BANK', 'BAR', 'BARK', 'BAT', 'BATTERY',
  'BEACH', 'BEAR', 'BEAT', 'BED', 'BEIJING', 'BELL', 'BELT', 'BERLIN',
  'BERMUDA', 'BERRY', 'BILL', 'BLOCK', 'BOARD', 'BOLT', 'BOMB', 'BOND',
  'BOOM', 'BOOT', 'BOTTLE', 'BOW', 'BOX', 'BRIDGE', 'BRUSH', 'BUCK',
  'BUFFALO', 'BUG', 'BUGLE', 'BUTTON', 'CALF', 'CANADA', 'CAP', 'CAPITAL',
  'CAR', 'CARD', 'CARROT', 'CASINO', 'CAST', 'CAT', 'CELL', 'CENTAUR',
  'CENTER', 'CHAIR', 'CHANGE', 'CHARGE', 'CHECK', 'CHEST', 'CHICK', 'CHINA',
  'CHOCOLATE', 'CHURCH', 'CIRCLE', 'CLIFF', 'CLOAK', 'CLUB', 'CODE', 'COLD',
  'COMIC', 'COMPOUND', 'CONCERT', 'CONDUCTOR', 'CONTRACT', 'COOK', 'COPPER', 'COTTON',
  'COURT', 'COVER', 'CRANE', 'CRASH', 'CRICKET', 'CROSS', 'CROWN', 'CYCLE',
  'CZECH', 'DANCE', 'DATE', 'DAY', 'DEATH', 'DECK', 'DEGREE', 'DIAMOND',
  'DICE', 'DINOSAUR', 'DISEASE', 'DOCTOR', 'DOG', 'DRAFT', 'DRAGON', 'DRESS',
  'DRILL', 'DROP', 'DUCK', 'DWARF', 'EAGLE', 'EGYPT', 'EMBASSY', 'ENGINE',
  'ENGLAND', 'EUROPE', 'EYE', 'FACE', 'FAIR', 'FALL', 'FAN', 'FENCE',
  'FIELD', 'FIGHTER', 'FIGURE', 'FILE', 'FILM', 'FIRE', 'FISH', 'FLUTE',
  'FLY', 'FOOT', 'FORCE', 'FOREST', 'FORK', 'FRANCE', 'GAME', 'GAS',
  'GENIUS', 'GERMANY', 'GHOST', 'GIANT', 'GLASS', 'GLOVE', 'GOLD', 'GRACE',
  'GRASS', 'GREECE', 'GREEN', 'GROUND', 'HAM', 'HAND', 'HAWK', 'HEAD',
  'HEART', 'HELICOPTER', 'HIMALAYAS', 'HOLE', 'HOLLYWOOD', 'HONEY', 'HOOD', 'HOOK',
  'HORN', 'HORSE', 'HORSESHOE', 'HOSPITAL', 'HOTEL', 'ICE', 'INDIA', 'IRON',
  'IVORY', 'JACK', 'JAM', 'JET', 'JUPITER', 'KANGAROO', 'KETCHUP', 'KEY',
  'KID', 'KING', 'KIWI', 'KNIFE', 'KNIGHT', 'LAB', 'LAP', 'LASER',
  'LAWYER', 'LEAD', 'LEMON', 'LEPRECHAUN', 'LIFE', 'LIGHT', 'LIMOUSINE', 'LINE',
  'LINK', 'LION', 'LITTER', 'LOCH NESS', 'LOCK', 'LOG', 'LONDON', 'LUCK',
  'MAIL', 'MAMMOTH', 'MAPLE', 'MARBLE', 'MARCH', 'MASS', 'MATCH', 'MERCURY',
  'MEXICO', 'MICROSCOPE', 'MILLIONAIRE', 'MINE', 'MINT', 'MISSILE', 'MODEL', 'MOLE',
  'MOON', 'MOSCOW', 'MOUNT', 'MOUSE', 'MOUTH', 'MUG', 'NAIL', 'NEEDLE',
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function getWordsForSeed(seed: number): string[] {
  const rng = mulberry32(seed);
  return shuffle(CODENAMES_WORDS, rng).slice(0, 25);
}

function buildClassicKey(startingTeam: CodenamesTeam, rng: () => number): ClassicCell[] {
  const key: ClassicCell[] = [
    ...Array.from({ length: startingTeam === 'red' ? 9 : 8 }, () => 'R' as ClassicCell),
    ...Array.from({ length: startingTeam === 'blue' ? 9 : 8 }, () => 'B' as ClassicCell),
    ...Array.from({ length: 7 }, () => 'N' as ClassicCell),
    'X',
  ];
  return shuffle(key, rng);
}

/**
 * Generates official Codenames: Duet symmetric pair of key cards:
 * - Each player sees 9 Green agents, 3 Assassins, 13 Neutrals
 * - Exactly 3 Green agents overlap -> 15 unique Green agents total
 * - 1 shared Assassin + 2 unique Assassins per side
 */
function buildDuetKeys(rng: () => number): [DuetCell[], DuetCell[]] {
  const indices = shuffle(Array.from({ length: 25 }, (_, i) => i), rng);
  const k1: DuetCell[] = Array.from({ length: 25 }, () => 'N');
  const k2: DuetCell[] = Array.from({ length: 25 }, () => 'N');

  // 3 shared green agents
  for (let i = 0; i < 3; i++) {
    k1[indices[i]] = 'G';
    k2[indices[i]] = 'G';
  }
  // 5 green only on side 1 (+ 1 on side 2's assassin = 9 total on side 1)
  for (let i = 3; i < 8; i++) k1[indices[i]] = 'G';
  // 5 green only on side 2 (+ 1 on side 1's assassin = 9 total on side 2)
  for (let i = 8; i < 13; i++) k2[indices[i]] = 'G';
  // 1 shared assassin
  k1[indices[13]] = 'X';
  k2[indices[13]] = 'X';
  // 1 assassin for P1 paired with green for P2
  k1[indices[14]] = 'X';
  k2[indices[14]] = 'G';
  // 1 assassin for P2 paired with green for P1
  k1[indices[15]] = 'G';
  k2[indices[15]] = 'X';
  // 1 assassin for P1 paired with neutral for P2
  k1[indices[16]] = 'X';
  k2[indices[16]] = 'N';
  // 1 assassin for P2 paired with neutral for P1
  k1[indices[17]] = 'N';
  k2[indices[17]] = 'X';

  return [k1, k2];
}

export function createCodenamesState(
  mode: CodenamesMode = 'classic',
  seed = Math.floor(100000 + Math.random() * 899999),
  now = Date.now(),
): CodenamesState {
  const words = getWordsForSeed(seed);
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const startingTeam: CodenamesTeam = mode === 'duet' ? 'red' : rng() < 0.5 ? 'red' : 'blue';
  const classicKey = mode === 'classic' ? buildClassicKey(startingTeam, rng) : null;
  const duetKeys = mode === 'duet' ? buildDuetKeys(rng) : null;

  return {
    mode,
    seed,
    words,
    startingTeam,
    classicKey,
    duetKeys,
    revealed: Array.from({ length: 25 }, () => false),
    revealedKind: Array.from({ length: 25 }, () => null),
    currentTeam: startingTeam,
    clue: null,
    timerTokens: 9,
    guessesThisTurn: 0,
    neutralMarks: [Array<boolean>(25).fill(false), Array<boolean>(25).fill(false)],
    suddenDeath: false,
    winner: null,
    winReason: null,
    log: [
      mode === 'duet'
        ? 'Codenames Duet! Each player scans their own QR code to see their secret key.'
        : `${startingTeam === 'red' ? 'Red' : 'Blue'} team goes first (9 agents). Spymasters scan the QR code!`,
    ],
    startedAt: now,
  };
}

export function getRemainingAgents(state: CodenamesState): { red: number; blue: number; green: number } {
  if (state.mode === 'classic' && state.classicKey) {
    let red = 0;
    let blue = 0;
    for (let i = 0; i < 25; i++) {
      if (state.revealed[i]) continue;
      if (state.classicKey[i] === 'R') red += 1;
      else if (state.classicKey[i] === 'B') blue += 1;
    }
    return { red, blue, green: 0 };
  }
  if (state.mode === 'duet' && state.duetKeys) {
    let green = 0;
    for (let i = 0; i < 25; i++) {
      if (state.revealed[i]) continue;
      if (state.duetKeys[0][i] === 'G' || state.duetKeys[1][i] === 'G') green += 1;
    }
    return { red: 0, blue: 0, green };
  }
  return { red: 0, blue: 0, green: 0 };
}

export const UNLIMITED_CLUE = -1;

/** Why a clue is not allowed, or null when it is fine. */
export function codenamesClueProblem(state: CodenamesState, rawWord: string): string | null {
  const word = rawWord.trim().toUpperCase();
  if (!word) return 'Enter a clue word.';
  if (/\s/.test(word)) return 'A clue is a single word.';
  const clash = state.words.find(
    (w, i) => !state.revealed[i] && (w === word || w.includes(word) || word.includes(w)),
  );
  return clash ? `Too close to ${clash}, which is still on the table.` : null;
}

export function submitCodenamesClue(
  state: CodenamesState,
  rawWord: string,
  count: number,
): CodenamesState {
  if (state.winner !== null || state.clue || state.suddenDeath) return state;
  if (codenamesClueProblem(state, rawWord)) return state;
  const word = rawWord.trim().toUpperCase().slice(0, 24);
  const safeCount = count === UNLIMITED_CLUE ? UNLIMITED_CLUE : Math.max(0, Math.min(9, Math.round(count)));
  // Classic: number + 1 guesses; 0 or unlimited has no cap. Duet never caps guesses.
  const guessesLeft = state.mode === 'duet' || safeCount <= 0 ? 25 : safeCount + 1;
  const shown = safeCount === UNLIMITED_CLUE ? '∞' : String(safeCount);
  return {
    ...state,
    clue: { word, count: safeCount, guessesLeft },
    guessesThisTurn: 0,
    log: [`${sideLabel(state)} clue: ${word} (${shown})`, ...state.log].slice(0, 14),
  };
}

function sideLabel(state: CodenamesState): string {
  if (state.mode === 'duet') return state.currentTeam === 'red' ? 'Player 1' : 'Player 2';
  return state.currentTeam === 'red' ? 'Red' : 'Blue';
}

/** Duet: agents on one player's key that have not been contacted yet. */
export function duetAgentsLeft(state: CodenamesState, side: CodenamesTeam): number {
  const key = state.duetKeys?.[side === 'red' ? 0 : 1] ?? [];
  return key.filter((c, i) => c === 'G' && !state.revealed[i]).length;
}

/** A player whose agents are all found gives no more clues. */
function nextDuetGiver(state: CodenamesState): CodenamesTeam {
  const other: CodenamesTeam = state.currentTeam === 'red' ? 'blue' : 'red';
  return duetAgentsLeft(state, other) > 0 ? other : state.currentTeam;
}

/** Duet: every turn costs a token; spending the last one starts sudden death. */
function spendDuetTurn(state: CodenamesState, line: string): CodenamesState {
  const tokens = Math.max(0, state.timerTokens - 1);
  const suddenDeath = tokens === 0;
  return {
    ...state,
    currentTeam: nextDuetGiver(state),
    clue: null,
    guessesThisTurn: 0,
    timerTokens: tokens,
    suddenDeath,
    log: [suddenDeath ? `${line} Sudden death!` : `${line} ${tokens} timer tokens left.`, ...state.log].slice(0, 14),
  };
}

export function canGuessCodenamesCard(state: CodenamesState, index: number): boolean {
  if (state.winner !== null || index < 0 || index >= 25 || state.revealed[index]) return false;
  if (!state.clue && !state.suddenDeath) return false;
  if (state.mode === 'duet') {
    return !state.neutralMarks[state.currentTeam === 'red' ? 0 : 1][index];
  }
  return true;
}

export function guessCodenamesCard(state: CodenamesState, index: number): CodenamesState {
  if (!canGuessCodenamesCard(state, index)) return state;

  const revealed = [...state.revealed];
  const revealedKind = [...state.revealedKind];
  const word = state.words[index];
  const team = state.currentTeam;
  const opp: CodenamesTeam = team === 'red' ? 'blue' : 'red';
  const guessesThisTurn = state.guessesThisTurn + 1;

  if (state.mode === 'classic' && state.classicKey) {
    const cell = state.classicKey[index];
    revealed[index] = true;
    revealedKind[index] =
      cell === 'R' ? 'red' : cell === 'B' ? 'blue' : cell === 'X' ? 'assassin' : 'neutral';
    const next: CodenamesState = { ...state, revealed, revealedKind, guessesThisTurn };
    const finish = (winner: CodenamesTeam, winReason: string, line: string): CodenamesState => ({
      ...next,
      clue: null,
      winner,
      winReason,
      log: [line, ...state.log].slice(0, 14),
    });

    if (cell === 'X') {
      return finish(opp, `${sideLabel(state)} hit the ASSASSIN (${word})!`, `ASSASSIN! ${word} ended the game.`);
    }
    const rem = getRemainingAgents(next);
    if (rem.red === 0) return finish('red', 'Red team found all their agents!', `${word} was RED. Red Team wins!`);
    if (rem.blue === 0) return finish('blue', 'Blue team found all their agents!', `${word} was BLUE. Blue Team wins!`);

    const hitOwn = (team === 'red' && cell === 'R') || (team === 'blue' && cell === 'B');
    const guessesLeft = (state.clue?.guessesLeft ?? 1) - 1;
    const keep = hitOwn && guessesLeft > 0;
    const result = hitOwn
      ? `${word} → ${team.toUpperCase()} agent!${keep ? '' : ' Turn ends.'}`
      : `${word} → ${cell === 'N' ? 'Bystander' : `${opp.toUpperCase()} agent`}! Turn passes.`;
    return {
      ...next,
      currentTeam: keep ? team : opp,
      clue: keep && state.clue ? { ...state.clue, guessesLeft } : null,
      guessesThisTurn: keep ? guessesThisTurn : 0,
      log: [result, ...state.log].slice(0, 14),
    };
  }

  if (state.mode === 'duet' && state.duetKeys) {
    // The guess is checked against the clue giver's key.
    const side = team === 'red' ? 0 : 1;
    const cell = state.duetKeys[side][index];
    const lose = (next: CodenamesState, winReason: string): CodenamesState => ({
      ...next,
      clue: null,
      winner: 'coop_loss',
      winReason,
      log: [winReason, ...state.log].slice(0, 14),
    });

    if (cell === 'X') {
      revealed[index] = true;
      revealedKind[index] = 'assassin';
      return lose({ ...state, revealed, revealedKind }, `Hit an Assassin (${word})! Mission failed.`);
    }

    if (cell === 'G') {
      revealed[index] = true;
      revealedKind[index] = 'green';
      const next: CodenamesState = { ...state, revealed, revealedKind, guessesThisTurn };
      const left = getRemainingAgents(next).green;
      const line = `${word} → GREEN agent! (${left} left)`;
      if (left === 0) {
        return {
          ...next,
          clue: null,
          winner: 'coop_win',
          winReason: `Found all 15 agents with ${state.timerTokens} timer tokens left!`,
          log: [line, ...state.log].slice(0, 14),
        };
      }
      if (duetAgentsLeft(next, team) === 0) {
        return state.suddenDeath
          ? { ...next, currentTeam: nextDuetGiver(next), log: [line, ...state.log].slice(0, 14) }
          : spendDuetTurn(next, line);
      }
      return { ...next, log: [line, ...state.log].slice(0, 14) };
    }

    const neutralMarks: [boolean[], boolean[]] = [[...state.neutralMarks[0]], [...state.neutralMarks[1]]];
    neutralMarks[side][index] = true;
    const next: CodenamesState = { ...state, neutralMarks, guessesThisTurn };
    if (state.suddenDeath) return lose(next, `${word} was a bystander in sudden death. Mission failed.`);
    return spendDuetTurn(next, `${word} → Bystander.`);
  }

  return state;
}

export function canEndCodenamesTurn(state: CodenamesState): boolean {
  if (state.winner !== null) return false;
  if (state.suddenDeath) return true;
  return state.clue !== null && state.guessesThisTurn > 0;
}

/** Stop guessing. In sudden death this just swaps who is guessing. */
export function endCodenamesTurn(state: CodenamesState): CodenamesState {
  if (!canEndCodenamesTurn(state)) return state;
  const opp: CodenamesTeam = state.currentTeam === 'red' ? 'blue' : 'red';
  if (state.mode === 'duet') {
    if (state.suddenDeath) return { ...state, currentTeam: opp };
    return spendDuetTurn(state, 'Turn ended.');
  }
  return {
    ...state,
    currentTeam: opp,
    clue: null,
    guessesThisTurn: 0,
    log: [`Turn passed to ${opp === 'red' ? 'Red' : 'Blue'} team.`, ...state.log].slice(0, 14),
  };
}

/**
 * Compact URL hash codec:
 *   Classic: #cn=c.<R|B>.<seed>.<25 chars of R/B/N/X>
 *   Duet P1: #cn=d1.<seed>.<25 chars of G/N/X>
 *   Duet P2: #cn=d2.<seed>.<25 chars of G/N/X>
 */
export function encodeCodenamesQrHash(
  state: CodenamesState,
  view: 'classic' | 'duet1' | 'duet2',
): string {
  if (view === 'classic' && state.classicKey) {
    const startChar = state.startingTeam === 'red' ? 'R' : 'B';
    return `#cn=c.${startChar}.${state.seed}.${state.classicKey.join('')}`;
  }
  if (view === 'duet1' && state.duetKeys) {
    return `#cn=d1.${state.seed}.${state.duetKeys[0].join('')}`;
  }
  if (view === 'duet2' && state.duetKeys) {
    return `#cn=d2.${state.seed}.${state.duetKeys[1].join('')}`;
  }
  return '';
}

export function decodeCodenamesQrHash(hash: string): DecodedCodenamesQr | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!clean.startsWith('cn=')) return null;
  const parts = clean.slice(3).split('.');
  if (parts[0] === 'c' && parts.length === 4) {
    const startingTeam: CodenamesTeam = parts[1] === 'B' ? 'blue' : 'red';
    const seed = Number(parts[2]);
    const keyStr = parts[3];
    if (!Number.isFinite(seed) || keyStr.length !== 25) return null;
    if (!/^[RBNX]{25}$/.test(keyStr)) return null;
    return {
      mode: 'classic',
      view: 'classic',
      startingTeam,
      seed,
      words: getWordsForSeed(seed),
      cells: keyStr.split('') as ClassicCell[],
    };
  }
  if ((parts[0] === 'd1' || parts[0] === 'd2') && parts.length === 3) {
    const seed = Number(parts[1]);
    const keyStr = parts[2];
    if (!Number.isFinite(seed) || keyStr.length !== 25) return null;
    if (!/^[GNX]{25}$/.test(keyStr)) return null;
    return {
      mode: 'duet',
      view: parts[0] === 'd1' ? 'duet1' : 'duet2',
      startingTeam: 'red',
      seed,
      words: getWordsForSeed(seed),
      cells: keyStr.split('') as DuetCell[],
    };
  }
  return null;
}
