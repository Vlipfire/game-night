export type TycoonPlayer = 0 | 1;
export type TycoonTileKind = 'go' | 'property' | 'railroad' | 'tax' | 'chance' | 'chest' | 'jail' | 'parking' | 'gotojail';
export type TycoonColorGroup = 'brown' | 'sky' | 'pink' | 'orange' | 'red' | 'blue';

export interface TycoonTileDef {
  index: number;
  name: string;
  shortName: string;
  kind: TycoonTileKind;
  colorGroup?: TycoonColorGroup;
  colorHex?: string;
  price?: number;
  baseRent?: number;
  houseCost?: number;
  taxAmount?: number;
}

export interface TycoonCard {
  id: string;
  deck: 'chance' | 'chest';
  text: string;
  cashDelta?: number;
  moveTo?: number;
  goToJail?: boolean;
  payJackpot?: number;
}

export interface TycoonPropertyState {
  owner: TycoonPlayer | null;
  houses: number; // 0..4 houses, 5 = hotel
}

export interface TycoonState {
  positions: [number, number];
  cash: [number, number];
  inJail: [boolean, boolean];
  jailTurns: [number, number];
  properties: Record<number, TycoonPropertyState>;
  currentPlayer: TycoonPlayer;
  phase: 'roll' | 'decision' | 'end_turn' | 'finished';
  lastDice: [number, number] | null;
  doublesStreak: number;
  freeParkingPot: number;
  pendingPurchaseTile: number | null;
  activeCard: TycoonCard | null;
  winner: TycoonPlayer | 'draw' | null;
  winReason: string | null;
  lastPassedGo: boolean;
  turns: number;
  log: string[];
  startedAt: number;
}

export const TYCOON_BOARD_SIZE = 24;
export const TYCOON_START_CASH = 1500;
export const TYCOON_GO_SALARY = 200;
export const TYCOON_BAIL = 50;

export const TYCOON_GROUP_HEX: Record<TycoonColorGroup, string> = {
  brown: '#92400E',
  sky: '#0EA5E9',
  pink: '#EC4899',
  orange: '#F97316',
  red: '#DC2626',
  blue: '#2563EB',
};

export const TYCOON_TILES: TycoonTileDef[] = [
  { index: 0, name: 'GO', shortName: 'GO', kind: 'go' },
  { index: 1, name: 'Pine Lane', shortName: 'Pine Ln', kind: 'property', colorGroup: 'brown', colorHex: '#92400E', price: 60, baseRent: 10, houseCost: 50 },
  { index: 2, name: 'Cedar Ave', shortName: 'Cedar', kind: 'property', colorGroup: 'brown', colorHex: '#92400E', price: 80, baseRent: 14, houseCost: 50 },
  { index: 3, name: 'Community Chest', shortName: 'Chest', kind: 'chest' },
  { index: 4, name: 'North Station', shortName: 'North RR', kind: 'railroad', price: 200, baseRent: 50 },
  { index: 5, name: 'City Tax', shortName: 'Tax $100', kind: 'tax', taxAmount: 100 },
  { index: 6, name: 'Jail / Visiting', shortName: 'Jail', kind: 'jail' },
  { index: 7, name: 'Breeze Street', shortName: 'Breeze', kind: 'property', colorGroup: 'sky', colorHex: '#0EA5E9', price: 100, baseRent: 18, houseCost: 75 },
  { index: 8, name: 'Harbor Road', shortName: 'Harbor', kind: 'property', colorGroup: 'sky', colorHex: '#0EA5E9', price: 120, baseRent: 22, houseCost: 75 },
  { index: 9, name: 'Chance', shortName: 'Chance', kind: 'chance' },
  { index: 10, name: 'Rose Terrace', shortName: 'Rose Ter', kind: 'property', colorGroup: 'pink', colorHex: '#EC4899', price: 140, baseRent: 26, houseCost: 100 },
  { index: 11, name: 'Maple Plaza', shortName: 'Maple', kind: 'property', colorGroup: 'pink', colorHex: '#EC4899', price: 160, baseRent: 30, houseCost: 100 },
  { index: 12, name: 'Free Parking', shortName: 'Parking', kind: 'parking' },
  { index: 13, name: 'Sunset Blvd', shortName: 'Sunset', kind: 'property', colorGroup: 'orange', colorHex: '#F97316', price: 180, baseRent: 36, houseCost: 100 },
  { index: 14, name: 'Amber Heights', shortName: 'Amber', kind: 'property', colorGroup: 'orange', colorHex: '#F97316', price: 200, baseRent: 40, houseCost: 100 },
  { index: 15, name: 'East Station', shortName: 'East RR', kind: 'railroad', price: 200, baseRent: 50 },
  { index: 16, name: 'Community Chest', shortName: 'Chest', kind: 'chest' },
  { index: 17, name: 'Crimson Row', shortName: 'Crimson', kind: 'property', colorGroup: 'red', colorHex: '#DC2626', price: 240, baseRent: 48, houseCost: 150 },
  { index: 18, name: 'Go To Jail', shortName: 'Go Jail', kind: 'gotojail' },
  { index: 19, name: 'Ruby Promenade', shortName: 'Ruby', kind: 'property', colorGroup: 'red', colorHex: '#DC2626', price: 260, baseRent: 54, houseCost: 150 },
  { index: 20, name: 'Chance', shortName: 'Chance', kind: 'chance' },
  { index: 21, name: 'Luxury Tax', shortName: 'Tax $120', kind: 'tax', taxAmount: 120 },
  { index: 22, name: 'Sapphire Bay', shortName: 'Sapphire', kind: 'property', colorGroup: 'blue', colorHex: '#2563EB', price: 320, baseRent: 68, houseCost: 200 },
  { index: 23, name: 'Royal Boardwalk', shortName: 'Boardwalk', kind: 'property', colorGroup: 'blue', colorHex: '#2563EB', price: 400, baseRent: 88, houseCost: 200 },
];

export const CHANCE_CARDS: TycoonCard[] = [
  { id: 'ch-go', deck: 'chance', text: 'Advance to GO! Collect $200.', moveTo: 0 },
  { id: 'ch-div', deck: 'chance', text: 'Property dividend pays you $100.', cashDelta: 100 },
  { id: 'ch-repair', deck: 'chance', text: 'Street repairs fee: pay $75 to Free Parking.', payJackpot: 75 },
  { id: 'ch-boardwalk', deck: 'chance', text: 'Take a stroll to Royal Boardwalk!', moveTo: 23 },
  { id: 'ch-jail', deck: 'chance', text: 'Go directly to Jail! Do not pass GO.', goToJail: true },
  { id: 'ch-station', deck: 'chance', text: 'Express ticket to North Station!', moveTo: 4 },
];

export const CHEST_CARDS: TycoonCard[] = [
  { id: 'cc-bank', deck: 'chest', text: 'Bank error in your favor! Collect $150.', cashDelta: 150 },
  { id: 'cc-date', deck: 'chest', text: 'Cozy dinner night out: pay $50 to Free Parking.', payJackpot: 50 },
  { id: 'cc-refund', deck: 'chest', text: 'Tax refund arrives! Collect $80.', cashDelta: 80 },
  { id: 'cc-contest', deck: 'chest', text: 'Board game night champion! Collect $120.', cashDelta: 120 },
  { id: 'cc-parking', deck: 'chest', text: 'Parking fine: pay $60 to Free Parking.', payJackpot: 60 },
  { id: 'cc-birthday', deck: 'chest', text: 'Gift voucher redeemed! Collect $100.', cashDelta: 100 },
];

/**
 * Maps tile index 0..23 around a 7x7 square ring (grid coords 0..6).
 * 0 (GO) at bottom-right (row 6, col 6) going clockwise to:
 * 6 (Jail) bottom-left (row 6, col 0),
 * 12 (Free Parking) top-left (row 0, col 0),
 * 18 (Go To Jail) top-right (row 0, col 6).
 */
export function tileIndexToRingCoords(index: number): { row: number; col: number; side: 'bottom' | 'left' | 'top' | 'right' } {
  const i = ((index % TYCOON_BOARD_SIZE) + TYCOON_BOARD_SIZE) % TYCOON_BOARD_SIZE;
  if (i <= 6) return { row: 6, col: 6 - i, side: 'bottom' };
  if (i <= 12) return { row: 12 - i, col: 0, side: 'left' };
  if (i <= 18) return { row: 0, col: i - 12, side: 'top' };
  return { row: i - 18, col: 6, side: 'right' };
}

export function getGroupTiles(group: TycoonColorGroup): TycoonTileDef[] {
  return TYCOON_TILES.filter((t) => t.kind === 'property' && t.colorGroup === group);
}

export function ownsFullGroup(state: TycoonState, player: TycoonPlayer, group: TycoonColorGroup): boolean {
  const groupTiles = getGroupTiles(group);
  return groupTiles.length > 0 && groupTiles.every((t) => state.properties[t.index]?.owner === player);
}

export function getTileRent(state: TycoonState, tileIndex: number): number {
  const def = TYCOON_TILES[tileIndex];
  const prop = state.properties[tileIndex];
  if (!def || !prop || prop.owner === null) return 0;

  if (def.kind === 'railroad') {
    const ownedCount = TYCOON_TILES.filter(
      (t) => t.kind === 'railroad' && state.properties[t.index]?.owner === prop.owner,
    ).length;
    return ownedCount >= 2 ? 120 : 50;
  }

  if (def.kind === 'property' && def.baseRent && def.colorGroup) {
    if (prop.houses === 0) {
      return ownsFullGroup(state, prop.owner, def.colorGroup) ? def.baseRent * 2 : def.baseRent;
    }
    const multipliers = [1, 3, 6, 10, 14, 20]; // 1..4 houses, 5=hotel
    return Math.round(def.baseRent * multipliers[Math.min(5, prop.houses)]);
  }
  return 0;
}

export function canBuildHouseOn(state: TycoonState, player: TycoonPlayer, tileIndex: number): boolean {
  if (state.phase === 'finished') return false;
  const def = TYCOON_TILES[tileIndex];
  if (!def || def.kind !== 'property' || !def.colorGroup || !def.houseCost) return false;
  const prop = state.properties[tileIndex];
  if (!prop || prop.owner !== player) return false;
  if (!ownsFullGroup(state, player, def.colorGroup)) return false;
  if (prop.houses >= 5) return false;
  if (state.cash[player] < def.houseCost) return false;
  // Even-building rule
  const siblingMin = Math.min(
    ...getGroupTiles(def.colorGroup).map((t) => state.properties[t.index]?.houses ?? 0),
  );
  return prop.houses <= siblingMin;
}

export function getNetWorth(state: TycoonState, player: TycoonPlayer): number {
  let total = state.cash[player];
  for (const def of TYCOON_TILES) {
    const prop = state.properties[def.index];
    if (!prop || prop.owner !== player) continue;
    total += def.price ?? 0;
    if (def.houseCost && prop.houses > 0) {
      total += prop.houses * def.houseCost;
    }
  }
  return total;
}

export function createTycoonState(now = Date.now()): TycoonState {
  const properties: Record<number, TycoonPropertyState> = {};
  for (const tile of TYCOON_TILES) {
    if (tile.kind === 'property' || tile.kind === 'railroad') {
      properties[tile.index] = { owner: null, houses: 0 };
    }
  }
  return {
    positions: [0, 0],
    cash: [TYCOON_START_CASH, TYCOON_START_CASH],
    inJail: [false, false],
    jailTurns: [0, 0],
    properties,
    currentPlayer: 0,
    phase: 'roll',
    lastDice: null,
    doublesStreak: 0,
    freeParkingPot: 100,
    pendingPurchaseTile: null,
    activeCard: null,
    winner: null,
    winReason: null,
    lastPassedGo: false,
    turns: 0,
    log: ['Each player starts with $1,500. Roll the dice!'],
    startedAt: now,
  };
}

function checkBankruptcy(
  cash: [number, number],
  playerNames: [string, string],
): { winner: TycoonPlayer | null; winReason: string | null } {
  if (cash[0] < 0) {
    return { winner: 1, winReason: `${playerNames[0]} went bankrupt!` };
  }
  if (cash[1] < 0) {
    return { winner: 0, winReason: `${playerNames[1]} went bankrupt!` };
  }
  return { winner: null, winReason: null };
}

function pushLog(log: string[], msg: string): string[] {
  return [msg, ...log].slice(0, 14);
}

function resolveTileLanding(
  draft: TycoonState,
  player: TycoonPlayer,
  tileIndex: number,
  playerNames: [string, string],
  rng: () => number,
): TycoonState {
  const def = TYCOON_TILES[tileIndex];
  const opp: TycoonPlayer = player === 0 ? 1 : 0;
  let cash: [number, number] = [...draft.cash] as [number, number];
  let positions: [number, number] = [...draft.positions] as [number, number];
  let inJail: [boolean, boolean] = [...draft.inJail] as [boolean, boolean];
  let jailTurns: [number, number] = [...draft.jailTurns] as [number, number];
  let freeParkingPot = draft.freeParkingPot;
  let pendingPurchaseTile: number | null = null;
  let activeCard: TycoonCard | null = null;
  let phase: TycoonState['phase'] = 'end_turn';
  let log = draft.log;
  let lastPassedGo = draft.lastPassedGo;

  if (def.kind === 'go') {
    log = pushLog(log, `${playerNames[player]} landed on GO!`);
  } else if (def.kind === 'jail') {
    log = pushLog(log, `${playerNames[player]} is just visiting Jail.`);
  } else if (def.kind === 'parking') {
    if (freeParkingPot > 0) {
      cash[player] += freeParkingPot;
      log = pushLog(log, `${playerNames[player]} won the Free Parking jackpot ($${freeParkingPot})!`);
      freeParkingPot = 0;
    } else {
      log = pushLog(log, `${playerNames[player]} rested at Free Parking.`);
    }
  } else if (def.kind === 'gotojail') {
    positions[player] = 6;
    inJail[player] = true;
    jailTurns[player] = 0;
    log = pushLog(log, `${playerNames[player]} was sent to Jail!`);
  } else if (def.kind === 'tax') {
    const amt = def.taxAmount ?? 100;
    cash[player] -= amt;
    freeParkingPot += amt;
    log = pushLog(log, `${playerNames[player]} paid $${amt} ${def.name} into Free Parking.`);
  } else if (def.kind === 'property' || def.kind === 'railroad') {
    const prop = draft.properties[tileIndex];
    if (prop.owner === null) {
      if (cash[player] >= (def.price ?? 0)) {
        pendingPurchaseTile = tileIndex;
        phase = 'decision';
        log = pushLog(log, `${playerNames[player]} can buy ${def.name} for $${def.price}.`);
      } else {
        log = pushLog(log, `${playerNames[player]} couldn't afford ${def.name} ($${def.price}).`);
      }
    } else if (prop.owner === opp) {
      const rent = getTileRent(draft, tileIndex);
      cash[player] -= rent;
      cash[opp] += rent;
      log = pushLog(log, `${playerNames[player]} paid $${rent} rent to ${playerNames[opp]} on ${def.name}.`);
    } else {
      log = pushLog(log, `${playerNames[player]} visited their own ${def.name}.`);
    }
  } else if (def.kind === 'chance' || def.kind === 'chest') {
    const deck = def.kind === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
    const card = deck[Math.floor(rng() * deck.length) % deck.length];
    activeCard = card;
    log = pushLog(log, `${def.kind === 'chance' ? 'Chance' : 'Chest'}: ${card.text}`);

    if (card.cashDelta) {
      cash[player] += card.cashDelta;
    }
    if (card.payJackpot) {
      cash[player] -= card.payJackpot;
      freeParkingPot += card.payJackpot;
    }
    if (card.goToJail) {
      positions[player] = 6;
      inJail[player] = true;
      jailTurns[player] = 0;
    } else if (card.moveTo !== undefined) {
      const passedGo = card.moveTo <= positions[player];
      positions[player] = card.moveTo;
      if (passedGo) {
        cash[player] += TYCOON_GO_SALARY;
        lastPassedGo = true;
      }
      const afterBankrupt = checkBankruptcy(cash, playerNames);
      if (afterBankrupt.winner !== null) {
        return {
          ...draft,
          cash,
          positions,
          inJail,
          jailTurns,
          freeParkingPot,
          activeCard,
          lastPassedGo,
          phase: 'finished',
          winner: afterBankrupt.winner,
          winReason: afterBankrupt.winReason,
          log,
        };
      }
      // Resolve the tile moved to (no infinite loops because target tiles are not chance/chest)
      return resolveTileLanding(
        { ...draft, cash, positions, inJail, jailTurns, freeParkingPot, activeCard, lastPassedGo, log },
        player,
        card.moveTo,
        playerNames,
        rng,
      );
    }
  }

  const bank = checkBankruptcy(cash, playerNames);
  return {
    ...draft,
    cash,
    positions,
    inJail,
    jailTurns,
    freeParkingPot,
    pendingPurchaseTile,
    activeCard,
    lastPassedGo,
    phase: bank.winner !== null ? 'finished' : phase,
    winner: bank.winner,
    winReason: bank.winReason,
    log,
  };
}

export function applyTycoonRoll(
  state: TycoonState,
  die1: number,
  die2: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
  rng: () => number = Math.random,
): TycoonState {
  if (state.phase !== 'roll' || state.winner !== null) return state;
  const d1 = Math.max(1, Math.min(6, Math.round(die1)));
  const d2 = Math.max(1, Math.min(6, Math.round(die2)));
  const total = d1 + d2;
  const isDoubles = d1 === d2;
  const player = state.currentPlayer;

  let cash: [number, number] = [...state.cash] as [number, number];
  let positions: [number, number] = [...state.positions] as [number, number];
  let inJail: [boolean, boolean] = [...state.inJail] as [boolean, boolean];
  let jailTurns: [number, number] = [...state.jailTurns] as [number, number];
  let log = state.log;
  let doublesStreak = isDoubles ? state.doublesStreak + 1 : 0;
  let lastPassedGo = false;

  // Handle Jail turn
  if (inJail[player]) {
    if (isDoubles || jailTurns[player] >= 2) {
      inJail[player] = false;
      jailTurns[player] = 0;
      doublesStreak = 0;
      log = pushLog(
        log,
        isDoubles
          ? `${playerNames[player]} rolled doubles (${d1}+${d2}) and escaped Jail!`
          : `${playerNames[player]} served 3 turns and left Jail.`,
      );
    } else {
      jailTurns[player] += 1;
      return {
        ...state,
        lastDice: [d1, d2],
        doublesStreak: 0,
        jailTurns,
        activeCard: null,
        lastPassedGo: false,
        phase: 'end_turn',
        log: pushLog(log, `${playerNames[player]} rolled ${d1}+${d2} — still in Jail (${jailTurns[player]}/3).`),
      };
    }
  } else if (doublesStreak >= 3) {
    positions[player] = 6;
    inJail[player] = true;
    jailTurns[player] = 0;
    return {
      ...state,
      positions,
      inJail,
      jailTurns,
      lastDice: [d1, d2],
      doublesStreak: 0,
      activeCard: null,
      lastPassedGo: false,
      phase: 'end_turn',
      log: pushLog(log, `${playerNames[player]} rolled 3 doubles in a row — straight to Jail!`),
    };
  }

  const prevPos = positions[player];
  const nextPos = (prevPos + total) % TYCOON_BOARD_SIZE;
  if (prevPos + total >= TYCOON_BOARD_SIZE) {
    cash[player] += TYCOON_GO_SALARY;
    lastPassedGo = true;
    log = pushLog(log, `${playerNames[player]} passed GO (+$${TYCOON_GO_SALARY}).`);
  }
  positions[player] = nextPos;
  log = pushLog(log, `${playerNames[player]} rolled ${d1}+${d2}=${total} to ${TYCOON_TILES[nextPos].name}.`);

  const draft: TycoonState = {
    ...state,
    positions,
    cash,
    inJail,
    jailTurns,
    lastDice: [d1, d2],
    doublesStreak,
    activeCard: null,
    pendingPurchaseTile: null,
    lastPassedGo,
    log,
  };

  return resolveTileLanding(draft, player, nextPos, playerNames, rng);
}

export function payTycoonBail(
  state: TycoonState,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): TycoonState {
  const player = state.currentPlayer;
  if (state.phase !== 'roll' || !state.inJail[player] || state.cash[player] < TYCOON_BAIL) {
    return state;
  }
  const cash: [number, number] = [...state.cash] as [number, number];
  const inJail: [boolean, boolean] = [...state.inJail] as [boolean, boolean];
  const jailTurns: [number, number] = [...state.jailTurns] as [number, number];
  cash[player] -= TYCOON_BAIL;
  inJail[player] = false;
  jailTurns[player] = 0;

  return {
    ...state,
    cash,
    inJail,
    jailTurns,
    freeParkingPot: state.freeParkingPot + TYCOON_BAIL,
    log: pushLog(state.log, `${playerNames[player]} paid $${TYCOON_BAIL} bail to leave Jail.`),
  };
}

export function buyTycoonProperty(
  state: TycoonState,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): TycoonState {
  if (state.phase !== 'decision' || state.pendingPurchaseTile === null) return state;
  const tileIndex = state.pendingPurchaseTile;
  const def = TYCOON_TILES[tileIndex];
  const player = state.currentPlayer;
  const price = def.price ?? 0;
  if (state.cash[player] < price) return passTycoonProperty(state, playerNames);

  const cash: [number, number] = [...state.cash] as [number, number];
  cash[player] -= price;
  const properties = {
    ...state.properties,
    [tileIndex]: { owner: player, houses: 0 },
  };

  return {
    ...state,
    cash,
    properties,
    pendingPurchaseTile: null,
    phase: 'end_turn',
    log: pushLog(state.log, `${playerNames[player]} bought ${def.name} for $${price}!`),
  };
}

export function passTycoonProperty(
  state: TycoonState,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): TycoonState {
  if (state.phase !== 'decision' || state.pendingPurchaseTile === null) return state;
  const def = TYCOON_TILES[state.pendingPurchaseTile];
  return {
    ...state,
    pendingPurchaseTile: null,
    phase: 'end_turn',
    log: pushLog(state.log, `${playerNames[state.currentPlayer]} passed on ${def.name}.`),
  };
}

export function buildTycoonHouse(
  state: TycoonState,
  tileIndex: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): TycoonState {
  const player = state.currentPlayer;
  if (!canBuildHouseOn(state, player, tileIndex)) return state;
  const def = TYCOON_TILES[tileIndex];
  const cost = def.houseCost ?? 0;
  const cash: [number, number] = [...state.cash] as [number, number];
  cash[player] -= cost;
  const nextHouses = (state.properties[tileIndex]?.houses ?? 0) + 1;
  const properties = {
    ...state.properties,
    [tileIndex]: { owner: player, houses: nextHouses },
  };
  const label = nextHouses === 5 ? 'a HOTEL' : `house #${nextHouses}`;
  return {
    ...state,
    cash,
    properties,
    log: pushLog(state.log, `${playerNames[player]} built ${label} on ${def.name} ($${cost}).`),
  };
}

export function endTycoonTurn(
  state: TycoonState,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): TycoonState {
  if (state.phase !== 'end_turn' || state.winner !== null) return state;
  const player = state.currentPlayer;
  const rolledDoubles =
    state.lastDice !== null &&
    state.lastDice[0] === state.lastDice[1] &&
    !state.inJail[player] &&
    state.doublesStreak > 0;

  if (rolledDoubles) {
    return {
      ...state,
      phase: 'roll',
      activeCard: null,
      log: pushLog(state.log, `${playerNames[player]} rolled doubles — roll again!`),
    };
  }

  return {
    ...state,
    currentPlayer: player === 0 ? 1 : 0,
    phase: 'roll',
    doublesStreak: 0,
    activeCard: null,
    turns: state.turns + 1,
  };
}

export function finishByNetWorth(
  state: TycoonState,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): TycoonState {
  const nw0 = getNetWorth(state, 0);
  const nw1 = getNetWorth(state, 1);
  let winner: TycoonPlayer | 'draw' = 'draw';
  let winReason = `Tied net worth at $${nw0}!`;
  if (nw0 > nw1) {
    winner = 0;
    winReason = `${playerNames[0]} wins by net worth ($${nw0} vs $${nw1})!`;
  } else if (nw1 > nw0) {
    winner = 1;
    winReason = `${playerNames[1]} wins by net worth ($${nw1} vs $${nw0})!`;
  }
  return {
    ...state,
    phase: 'finished',
    winner,
    winReason,
    log: pushLog(state.log, winReason),
  };
}
