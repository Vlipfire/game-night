export type TycoonTileKind =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'chest'
  | 'jail'
  | 'parking'
  | 'gotojail';

export type TycoonColorGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export interface TycoonTileDef {
  index: number;
  name: string;
  shortName: string;
  kind: TycoonTileKind;
  colorGroup?: TycoonColorGroup;
  colorHex?: string;
  price?: number;
  /** Official rent ladder: [base, 1H, 2H, 3H, 4H, Hotel] */
  rents?: [number, number, number, number, number, number];
  houseCost?: number;
  mortgageValue?: number;
  taxAmount?: number;
}

export interface TycoonCard {
  id: string;
  deck: 'chance' | 'chest';
  text: string;
  cashDelta?: number;
  moveTo?: number;
  moveRelative?: number;
  nearestKind?: 'railroad' | 'utility';
  doubleRailroadRent?: boolean;
  goToJail?: boolean;
  jailFree?: boolean;
  fromEachPlayer?: number;
  toEachPlayer?: number;
  perHouse?: number;
  perHotel?: number;
}

export interface TycoonPropertyState {
  owner: number | null;
  houses: number; // 0..4 houses, 5 = hotel
  mortgaged: boolean;
}

export interface TycoonPlayerState {
  index: number;
  name: string;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
}

export interface TycoonAuctionState {
  tileIndex: number;
  highBid: number;
  highBidder: number | null;
  activeBidders: number[];
  currentBidderPos: number; // index into activeBidders
}

export interface TycoonDebtState {
  debtor: number;
  creditor: number | 'bank';
  amount: number;
  reason: string;
}

export interface TycoonOptions {
  freeParkingJackpot: boolean; // default false (official Monopoly rules)
  /** Speed Deal: everyone starts with three random properties. */
  speedDeal?: boolean;
}

export type TycoonPhase =
  | 'roll'
  | 'decision'
  | 'auction'
  | 'debt'
  | 'end_turn'
  | 'finished';

export interface TycoonState {
  playerCount: number;
  players: TycoonPlayerState[];
  properties: Record<number, TycoonPropertyState>;
  currentPlayer: number;
  phase: TycoonPhase;
  options: TycoonOptions;
  bankHouses: number;
  bankHotels: number;
  chanceDeck: string[];
  chestDeck: string[];
  lastDice: [number, number] | null;
  doublesStreak: number;
  freeParkingPot: number;
  pendingPurchaseTile: number | null;
  auction: TycoonAuctionState | null;
  pendingDebt: TycoonDebtState | null;
  activeCard: TycoonCard | null;
  winner: number | 'draw' | null;
  winReason: string | null;
  turns: number;
  log: string[];
  startedAt: number;
}

export const TYCOON_BOARD_SIZE = 40;
export const TYCOON_START_CASH = 1500;
export const TYCOON_GO_SALARY = 200;
export const TYCOON_BAIL = 50;
export const BANK_MAX_HOUSES = 32;
export const BANK_MAX_HOTELS = 12;

export const TYCOON_GROUP_HEX: Record<TycoonColorGroup, string> = {
  brown: '#78350f',
  lightblue: '#38bdf8',
  pink: '#ec4899',
  orange: '#f97316',
  red: '#dc2626',
  yellow: '#eab308',
  green: '#16a34a',
  darkblue: '#1d4ed8',
};

export const TYCOON_TILES: TycoonTileDef[] = [
  { index: 0, name: 'GO', shortName: 'GO', kind: 'go' },
  { index: 1, name: 'Mediterranean Ave', shortName: 'Medit.', kind: 'property', colorGroup: 'brown', colorHex: '#78350f', price: 60, rents: [2, 10, 30, 90, 160, 250], houseCost: 50, mortgageValue: 30 },
  { index: 2, name: 'Community Chest', shortName: 'Chest', kind: 'chest' },
  { index: 3, name: 'Baltic Ave', shortName: 'Baltic', kind: 'property', colorGroup: 'brown', colorHex: '#78350f', price: 60, rents: [4, 20, 60, 180, 320, 450], houseCost: 50, mortgageValue: 30 },
  { index: 4, name: 'Income Tax', shortName: 'Tax $200', kind: 'tax', taxAmount: 200 },
  { index: 5, name: 'Reading Railroad', shortName: 'Reading RR', kind: 'railroad', price: 200, mortgageValue: 100 },
  { index: 6, name: 'Oriental Ave', shortName: 'Oriental', kind: 'property', colorGroup: 'lightblue', colorHex: '#38bdf8', price: 100, rents: [6, 30, 90, 270, 400, 550], houseCost: 50, mortgageValue: 50 },
  { index: 7, name: 'Chance', shortName: 'Chance', kind: 'chance' },
  { index: 8, name: 'Vermont Ave', shortName: 'Vermont', kind: 'property', colorGroup: 'lightblue', colorHex: '#38bdf8', price: 100, rents: [6, 30, 90, 270, 400, 550], houseCost: 50, mortgageValue: 50 },
  { index: 9, name: 'Connecticut Ave', shortName: 'Conn.', kind: 'property', colorGroup: 'lightblue', colorHex: '#38bdf8', price: 120, rents: [8, 40, 100, 300, 450, 600], houseCost: 50, mortgageValue: 60 },
  { index: 10, name: 'Jail / Just Visiting', shortName: 'Jail', kind: 'jail' },
  { index: 11, name: 'St. Charles Place', shortName: 'St. Charles', kind: 'property', colorGroup: 'pink', colorHex: '#ec4899', price: 140, rents: [10, 50, 150, 450, 625, 750], houseCost: 100, mortgageValue: 70 },
  { index: 12, name: 'Electric Company', shortName: 'Electric', kind: 'utility', price: 150, mortgageValue: 75 },
  { index: 13, name: 'States Ave', shortName: 'States', kind: 'property', colorGroup: 'pink', colorHex: '#ec4899', price: 140, rents: [10, 50, 150, 450, 625, 750], houseCost: 100, mortgageValue: 70 },
  { index: 14, name: 'Virginia Ave', shortName: 'Virginia', kind: 'property', colorGroup: 'pink', colorHex: '#ec4899', price: 160, rents: [12, 60, 180, 500, 700, 900], houseCost: 100, mortgageValue: 80 },
  { index: 15, name: 'Pennsylvania Railroad', shortName: 'Penn RR', kind: 'railroad', price: 200, mortgageValue: 100 },
  { index: 16, name: 'St. James Place', shortName: 'St. James', kind: 'property', colorGroup: 'orange', colorHex: '#f97316', price: 180, rents: [14, 70, 200, 550, 750, 950], houseCost: 100, mortgageValue: 90 },
  { index: 17, name: 'Community Chest', shortName: 'Chest', kind: 'chest' },
  { index: 18, name: 'Tennessee Ave', shortName: 'Tenn.', kind: 'property', colorGroup: 'orange', colorHex: '#f97316', price: 180, rents: [14, 70, 200, 550, 750, 950], houseCost: 100, mortgageValue: 90 },
  { index: 19, name: 'New York Ave', shortName: 'New York', kind: 'property', colorGroup: 'orange', colorHex: '#f97316', price: 200, rents: [16, 80, 220, 600, 800, 1000], houseCost: 100, mortgageValue: 100 },
  { index: 20, name: 'Free Parking', shortName: 'Parking', kind: 'parking' },
  { index: 21, name: 'Kentucky Ave', shortName: 'Kentucky', kind: 'property', colorGroup: 'red', colorHex: '#dc2626', price: 220, rents: [18, 90, 250, 700, 875, 1050], houseCost: 150, mortgageValue: 110 },
  { index: 22, name: 'Chance', shortName: 'Chance', kind: 'chance' },
  { index: 23, name: 'Indiana Ave', shortName: 'Indiana', kind: 'property', colorGroup: 'red', colorHex: '#dc2626', price: 220, rents: [18, 90, 250, 700, 875, 1050], houseCost: 150, mortgageValue: 110 },
  { index: 24, name: 'Illinois Ave', shortName: 'Illinois', kind: 'property', colorGroup: 'red', colorHex: '#dc2626', price: 240, rents: [20, 100, 300, 750, 925, 1100], houseCost: 150, mortgageValue: 120 },
  { index: 25, name: 'B. & O. Railroad', shortName: 'B&O RR', kind: 'railroad', price: 200, mortgageValue: 100 },
  { index: 26, name: 'Atlantic Ave', shortName: 'Atlantic', kind: 'property', colorGroup: 'yellow', colorHex: '#eab308', price: 260, rents: [22, 110, 330, 800, 975, 1150], houseCost: 150, mortgageValue: 130 },
  { index: 27, name: 'Ventnor Ave', shortName: 'Ventnor', kind: 'property', colorGroup: 'yellow', colorHex: '#eab308', price: 260, rents: [22, 110, 330, 800, 975, 1150], houseCost: 150, mortgageValue: 130 },
  { index: 28, name: 'Water Works', shortName: 'Water', kind: 'utility', price: 150, mortgageValue: 75 },
  { index: 29, name: 'Marvin Gardens', shortName: 'Marvin', kind: 'property', colorGroup: 'yellow', colorHex: '#eab308', price: 280, rents: [24, 120, 360, 850, 1025, 1200], houseCost: 150, mortgageValue: 140 },
  { index: 30, name: 'Go To Jail', shortName: 'Go Jail', kind: 'gotojail' },
  { index: 31, name: 'Pacific Ave', shortName: 'Pacific', kind: 'property', colorGroup: 'green', colorHex: '#16a34a', price: 300, rents: [26, 130, 390, 900, 1100, 1275], houseCost: 200, mortgageValue: 150 },
  { index: 32, name: 'North Carolina Ave', shortName: 'N. Car.', kind: 'property', colorGroup: 'green', colorHex: '#16a34a', price: 300, rents: [26, 130, 390, 900, 1100, 1275], houseCost: 200, mortgageValue: 150 },
  { index: 33, name: 'Community Chest', shortName: 'Chest', kind: 'chest' },
  { index: 34, name: 'Pennsylvania Ave', shortName: 'Penn Ave', kind: 'property', colorGroup: 'green', colorHex: '#16a34a', price: 320, rents: [28, 150, 450, 1000, 1200, 1400], houseCost: 200, mortgageValue: 160 },
  { index: 35, name: 'Short Line', shortName: 'Short RR', kind: 'railroad', price: 200, mortgageValue: 100 },
  { index: 36, name: 'Chance', shortName: 'Chance', kind: 'chance' },
  { index: 37, name: 'Park Place', shortName: 'Park Pl', kind: 'property', colorGroup: 'darkblue', colorHex: '#1d4ed8', price: 350, rents: [35, 175, 500, 1100, 1300, 1500], houseCost: 200, mortgageValue: 175 },
  { index: 38, name: 'Luxury Tax', shortName: 'Tax $100', kind: 'tax', taxAmount: 100 },
  { index: 39, name: 'Boardwalk', shortName: 'Boardwalk', kind: 'property', colorGroup: 'darkblue', colorHex: '#1d4ed8', price: 400, rents: [50, 200, 600, 1400, 1700, 2000], houseCost: 200, mortgageValue: 200 },
];

export const CHANCE_CARDS: TycoonCard[] = [
  { id: 'ch-go', deck: 'chance', text: 'Advance to GO. Collect $200.', moveTo: 0 },
  { id: 'ch-illinois', deck: 'chance', text: 'Advance to Illinois Ave.', moveTo: 24 },
  { id: 'ch-stcharles', deck: 'chance', text: 'Advance to St. Charles Place.', moveTo: 11 },
  { id: 'ch-util', deck: 'chance', text: 'Advance to nearest Utility. Pay 10× dice roll if owned.', nearestKind: 'utility' },
  { id: 'ch-rr1', deck: 'chance', text: 'Advance to nearest Railroad. Pay double rent if owned.', nearestKind: 'railroad', doubleRailroadRent: true },
  { id: 'ch-rr2', deck: 'chance', text: 'Advance to nearest Railroad. Pay double rent if owned.', nearestKind: 'railroad', doubleRailroadRent: true },
  { id: 'ch-div', deck: 'chance', text: 'Bank pays you dividend of $50.', cashDelta: 50 },
  { id: 'ch-jailfree', deck: 'chance', text: 'Get Out of Jail Free card! Keep until needed.', jailFree: true },
  { id: 'ch-back3', deck: 'chance', text: 'Go back 3 spaces.', moveRelative: -3 },
  { id: 'ch-jail', deck: 'chance', text: 'Go directly to Jail. Do not pass GO.', goToJail: true },
  { id: 'ch-repairs', deck: 'chance', text: 'General repairs: $25 per house, $100 per hotel.', perHouse: 25, perHotel: 100 },
  { id: 'ch-speed', deck: 'chance', text: 'Speeding fine: pay $15.', cashDelta: -15 },
  { id: 'ch-reading', deck: 'chance', text: 'Take a trip to Reading Railroad.', moveTo: 5 },
  { id: 'ch-boardwalk', deck: 'chance', text: 'Take a walk on the Boardwalk.', moveTo: 39 },
  { id: 'ch-chair', deck: 'chance', text: 'Elected Chairman: pay each player $50.', toEachPlayer: 50 },
  { id: 'ch-loan', deck: 'chance', text: 'Building loan matures. Collect $150.', cashDelta: 150 },
];

export const CHEST_CARDS: TycoonCard[] = [
  { id: 'cc-go', deck: 'chest', text: 'Advance to GO. Collect $200.', moveTo: 0 },
  { id: 'cc-bank', deck: 'chest', text: 'Bank error in your favor. Collect $200.', cashDelta: 200 },
  { id: 'cc-doc', deck: 'chest', text: "Doctor's fee. Pay $50.", cashDelta: -50 },
  { id: 'cc-stock', deck: 'chest', text: 'From sale of stock you get $50.', cashDelta: 50 },
  { id: 'cc-jailfree', deck: 'chest', text: 'Get Out of Jail Free card! Keep until needed.', jailFree: true },
  { id: 'cc-jail', deck: 'chest', text: 'Go directly to Jail. Do not pass GO.', goToJail: true },
  { id: 'cc-holiday', deck: 'chest', text: 'Holiday fund matures. Receive $100.', cashDelta: 100 },
  { id: 'cc-taxref', deck: 'chest', text: 'Income tax refund. Collect $20.', cashDelta: 20 },
  { id: 'cc-bday', deck: 'chest', text: 'Happy birthday! Collect $10 from every player.', fromEachPlayer: 10 },
  { id: 'cc-life', deck: 'chest', text: 'Life insurance matures. Collect $100.', cashDelta: 100 },
  { id: 'cc-hosp', deck: 'chest', text: 'Hospital fees. Pay $100.', cashDelta: -100 },
  { id: 'cc-school', deck: 'chest', text: 'School fees. Pay $50.', cashDelta: -50 },
  { id: 'cc-consult', deck: 'chest', text: 'Receive $25 consultancy fee.', cashDelta: 25 },
  { id: 'cc-street', deck: 'chest', text: 'Street repairs: $40 per house, $115 per hotel.', perHouse: 40, perHotel: 115 },
  { id: 'cc-beauty', deck: 'chest', text: 'Won second prize in a contest. Collect $10.', cashDelta: 10 },
  { id: 'cc-inherit', deck: 'chest', text: 'You inherit $100.', cashDelta: 100 },
];

const CHANCE_MAP = new Map(CHANCE_CARDS.map((c) => [c.id, c]));
const CHEST_MAP = new Map(CHEST_CARDS.map((c) => [c.id, c]));

function shuffle(ids: string[], rng: () => number): string[] {
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pushLog(log: string[], msg: string): string[] {
  return [msg, ...log].slice(0, 18);
}

/**
 * Maps tile index 0..39 around an 11x11 square ring (row/col 0..10).
 * 0 GO (10,10) -> 10 Jail (10,0) -> 20 Free Parking (0,0) -> 30 Go To Jail (0,10).
 */
export function tileIndexToRingCoords(index: number): {
  row: number;
  col: number;
  side: 'bottom' | 'left' | 'top' | 'right';
} {
  const i = ((index % TYCOON_BOARD_SIZE) + TYCOON_BOARD_SIZE) % TYCOON_BOARD_SIZE;
  if (i <= 10) return { row: 10, col: 10 - i, side: 'bottom' };
  if (i <= 20) return { row: 20 - i, col: 0, side: 'left' };
  if (i <= 30) return { row: 0, col: i - 20, side: 'top' };
  return { row: i - 30, col: 10, side: 'right' };
}

export function getGroupTiles(group: TycoonColorGroup): TycoonTileDef[] {
  return TYCOON_TILES.filter((t) => t.kind === 'property' && t.colorGroup === group);
}

export function ownsFullGroup(state: TycoonState, player: number, group: TycoonColorGroup): boolean {
  const tiles = getGroupTiles(group);
  return tiles.length > 0 && tiles.every((t) => state.properties[t.index]?.owner === player);
}

function groupHasAnyMortgage(state: TycoonState, group: TycoonColorGroup): boolean {
  return getGroupTiles(group).some((t) => state.properties[t.index]?.mortgaged);
}

function groupHasAnyHouses(state: TycoonState, group: TycoonColorGroup): boolean {
  return getGroupTiles(group).some((t) => (state.properties[t.index]?.houses ?? 0) > 0);
}

export function getActivePlayerIndices(state: TycoonState): number[] {
  return state.players.filter((p) => !p.bankrupt).map((p) => p.index);
}

export function getNextActivePlayer(state: TycoonState, fromIndex: number): number {
  for (let step = 1; step <= state.playerCount; step++) {
    const idx = (fromIndex + step) % state.playerCount;
    if (!state.players[idx]?.bankrupt) return idx;
  }
  return fromIndex;
}

export function getTileRent(
  state: TycoonState,
  tileIndex: number,
  diceTotal = 7,
  opts?: { doubleRailroad?: boolean; forceUtility10x?: boolean },
): number {
  const def = TYCOON_TILES[tileIndex];
  const prop = state.properties[tileIndex];
  if (!def || !prop || prop.owner === null || prop.mortgaged) return 0;

  if (def.kind === 'railroad') {
    const ownedCount = TYCOON_TILES.filter(
      (t) => t.kind === 'railroad' && state.properties[t.index]?.owner === prop.owner,
    ).length;
    const base = [0, 25, 50, 100, 200][Math.min(4, ownedCount)];
    return opts?.doubleRailroad ? base * 2 : base;
  }

  if (def.kind === 'utility') {
    const ownedCount = TYCOON_TILES.filter(
      (t) => t.kind === 'utility' && state.properties[t.index]?.owner === prop.owner,
    ).length;
    const mult = opts?.forceUtility10x || ownedCount >= 2 ? 10 : 4;
    return mult * Math.max(2, diceTotal);
  }

  if (def.kind === 'property' && def.rents && def.colorGroup) {
    if (prop.houses > 0) {
      return def.rents[Math.min(5, prop.houses)];
    }
    const base = def.rents[0];
    // Official rule: doubled unimproved rent only if owner holds full set AND none in set are mortgaged
    if (ownsFullGroup(state, prop.owner, def.colorGroup) && !groupHasAnyMortgage(state, def.colorGroup)) {
      return base * 2;
    }
    return base;
  }
  return 0;
}

export function canBuildHouseOn(state: TycoonState, player: number, tileIndex: number): boolean {
  if (state.phase === 'finished' || state.players[player]?.bankrupt) return false;
  const def = TYCOON_TILES[tileIndex];
  if (!def || def.kind !== 'property' || !def.colorGroup || !def.houseCost) return false;
  const prop = state.properties[tileIndex];
  if (!prop || prop.owner !== player || prop.mortgaged) return false;
  if (!ownsFullGroup(state, player, def.colorGroup)) return false;
  if (groupHasAnyMortgage(state, def.colorGroup)) return false;
  if (prop.houses >= 5) return false;
  if (state.players[player].cash < def.houseCost) return false;
  // Bank inventory check
  if (prop.houses === 4) {
    if (state.bankHotels <= 0) return false;
  } else {
    if (state.bankHouses <= 0) return false;
  }
  // Even-building rule
  const siblingMin = Math.min(
    ...getGroupTiles(def.colorGroup).map((t) => state.properties[t.index]?.houses ?? 0),
  );
  return prop.houses <= siblingMin;
}

export function canSellHouseOn(state: TycoonState, player: number, tileIndex: number): boolean {
  const def = TYCOON_TILES[tileIndex];
  if (!def || def.kind !== 'property' || !def.colorGroup) return false;
  const prop = state.properties[tileIndex];
  if (!prop || prop.owner !== player || prop.houses <= 0) return false;
  // Selling a hotel returns 4 houses if bank has them; even-selling enforced
  if (prop.houses === 5 && state.bankHouses < 4) return false;
  const siblingMax = Math.max(
    ...getGroupTiles(def.colorGroup).map((t) => state.properties[t.index]?.houses ?? 0),
  );
  return prop.houses >= siblingMax;
}

export function canMortgageTile(state: TycoonState, player: number, tileIndex: number): boolean {
  const def = TYCOON_TILES[tileIndex];
  const prop = state.properties[tileIndex];
  if (!def || !prop || prop.owner !== player || prop.mortgaged) return false;
  if (def.kind === 'property' && def.colorGroup && groupHasAnyHouses(state, def.colorGroup)) {
    return false;
  }
  return true;
}

export function getUnmortgageCost(tileIndex: number): number {
  const def = TYCOON_TILES[tileIndex];
  const m = def?.mortgageValue ?? Math.floor((def?.price ?? 0) / 2);
  return Math.ceil(m * 1.1);
}

export function canUnmortgageTile(state: TycoonState, player: number, tileIndex: number): boolean {
  const prop = state.properties[tileIndex];
  if (!prop || prop.owner !== player || !prop.mortgaged) return false;
  return state.players[player].cash >= getUnmortgageCost(tileIndex);
}

export function getNetWorth(state: TycoonState, player: number): number {
  const p = state.players[player];
  if (!p || p.bankrupt) return 0;
  let total = p.cash;
  for (const def of TYCOON_TILES) {
    const prop = state.properties[def.index];
    if (!prop || prop.owner !== player) continue;
    total += prop.mortgaged ? (def.mortgageValue ?? 0) : (def.price ?? 0);
    if (def.houseCost && prop.houses > 0) {
      total += prop.houses * Math.floor(def.houseCost / 2);
    }
  }
  return total;
}

export function getLiquidationValue(state: TycoonState, player: number): number {
  let avail = state.players[player]?.cash ?? 0;
  for (const def of TYCOON_TILES) {
    const prop = state.properties[def.index];
    if (!prop || prop.owner !== player) continue;
    if (!prop.mortgaged) {
      avail += def.mortgageValue ?? Math.floor((def.price ?? 0) / 2);
    }
    if (def.houseCost && prop.houses > 0) {
      avail += prop.houses * Math.floor(def.houseCost / 2);
    }
  }
  return avail;
}

export function createTycoonState(
  now = Date.now(),
  playerNames: string[] = ['Player 1', 'Player 2'],
  options: Partial<TycoonOptions> = {},
  rng: () => number = Math.random,
): TycoonState {
  const count = Math.max(2, Math.min(4, playerNames.length));
  const players: TycoonPlayerState[] = Array.from({ length: count }, (_, index) => ({
    index,
    name: playerNames[index]?.trim() || `Player ${index + 1}`,
    cash: TYCOON_START_CASH,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    bankrupt: false,
  }));

  const properties: Record<number, TycoonPropertyState> = {};
  for (const tile of TYCOON_TILES) {
    if (tile.kind === 'property' || tile.kind === 'railroad' || tile.kind === 'utility') {
      properties[tile.index] = { owner: null, houses: 0, mortgaged: false };
    }
  }

  if (options.speedDeal) {
    const pool = shuffle(Object.keys(properties), rng).map(Number);
    for (let i = 0; i < count * 3; i++) properties[pool[i]] = { ...properties[pool[i]], owner: i % count };
  }

  return {
    playerCount: count,
    players,
    properties,
    currentPlayer: 0,
    phase: 'roll',
    options: { freeParkingJackpot: Boolean(options.freeParkingJackpot), speedDeal: Boolean(options.speedDeal) },
    bankHouses: BANK_MAX_HOUSES,
    bankHotels: BANK_MAX_HOTELS,
    chanceDeck: shuffle(CHANCE_CARDS.map((c) => c.id), rng),
    chestDeck: shuffle(CHEST_CARDS.map((c) => c.id), rng),
    lastDice: null,
    doublesStreak: 0,
    freeParkingPot: 0,
    pendingPurchaseTile: null,
    auction: null,
    pendingDebt: null,
    activeCard: null,
    winner: null,
    winReason: null,
    turns: 0,
    log: [
      `Official 40-tile rules · ${count} players start with $1,500${
        options.freeParkingJackpot ? ' · Free Parking Jackpot ON' : ''
      }.`,
    ],
    startedAt: now,
  };
}

function chargeOrDebt(
  state: TycoonState,
  debtor: number,
  amount: number,
  creditor: number | 'bank',
  reason: string,
): TycoonState {
  if (amount <= 0) return state;
  const players = state.players.map((p) => ({ ...p }));
  if (players[debtor].cash >= amount) {
    players[debtor].cash -= amount;
    let freeParkingPot = state.freeParkingPot;
    if (creditor === 'bank') {
      if (state.options.freeParkingJackpot) freeParkingPot += amount;
    } else if (!players[creditor].bankrupt) {
      players[creditor].cash += amount;
    }
    return {
      ...state,
      players,
      freeParkingPot,
      log: pushLog(
        state.log,
        `${players[debtor].name} paid $${amount}${
          creditor === 'bank' ? '' : ` to ${players[creditor].name}`
        } (${reason}).`,
      ),
    };
  }

  return {
    ...state,
    phase: 'debt',
    pendingDebt: { debtor, creditor, amount, reason },
    log: pushLog(
      state.log,
      `${players[debtor].name} owes $${amount} (${reason}) — sell houses, mortgage, or declare bankruptcy!`,
    ),
  };
}

function drawCard(
  state: TycoonState,
  deck: 'chance' | 'chest',
): { card: TycoonCard; state: TycoonState } {
  const list = deck === 'chance' ? [...state.chanceDeck] : [...state.chestDeck];
  const cardId = list.shift()!;
  list.push(cardId);
  const card = (deck === 'chance' ? CHANCE_MAP : CHEST_MAP).get(cardId)!;
  return {
    card,
    state: deck === 'chance' ? { ...state, chanceDeck: list } : { ...state, chestDeck: list },
  };
}

function sendToJail(state: TycoonState, player: number, reason: string): TycoonState {
  const players = state.players.map((p, i) =>
    i === player ? { ...p, position: 10, inJail: true, jailTurns: 0 } : { ...p },
  );
  return {
    ...state,
    players,
    doublesStreak: 0,
    pendingPurchaseTile: null,
    phase: 'end_turn',
    log: pushLog(state.log, `${players[player].name} sent to Jail (${reason}).`),
  };
}

function resolveTileLanding(
  input: TycoonState,
  player: number,
  tileIndex: number,
  diceTotal: number,
  cardOverrides?: { doubleRailroad?: boolean; forceUtility10x?: boolean },
): TycoonState {
  const def = TYCOON_TILES[tileIndex];
  const curName = input.players[player].name;
  let s: TycoonState = { ...input, pendingPurchaseTile: null };

  if (def.kind === 'go') {
    s.phase = 'end_turn';
    s.log = pushLog(s.log, `${curName} landed on GO.`);
    return s;
  }
  if (def.kind === 'jail') {
    s.phase = 'end_turn';
    s.log = pushLog(s.log, `${curName} is Just Visiting Jail.`);
    return s;
  }
  if (def.kind === 'parking') {
    s.phase = 'end_turn';
    if (s.options.freeParkingJackpot && s.freeParkingPot > 0) {
      const players = s.players.map((p, i) =>
        i === player ? { ...p, cash: p.cash + s.freeParkingPot } : { ...p },
      );
      s.log = pushLog(s.log, `${curName} collected $${s.freeParkingPot} Free Parking jackpot!`);
      s.players = players;
      s.freeParkingPot = 0;
    } else {
      s.log = pushLog(s.log, `${curName} rested at Free Parking.`);
    }
    return s;
  }
  if (def.kind === 'gotojail') {
    return sendToJail(s, player, 'landed on Go To Jail');
  }
  if (def.kind === 'tax') {
    const afterTax = chargeOrDebt(s, player, def.taxAmount ?? 100, 'bank', def.name);
    return afterTax.phase === 'debt' ? afterTax : { ...afterTax, phase: 'end_turn' };
  }
  if (def.kind === 'property' || def.kind === 'railroad' || def.kind === 'utility') {
    const prop = s.properties[tileIndex];
    if (prop.owner === null) {
      if (s.players[player].cash >= (def.price ?? 0)) {
        return {
          ...s,
          pendingPurchaseTile: tileIndex,
          phase: 'decision',
          log: pushLog(s.log, `${curName} can buy ${def.name} ($${def.price}) or send to auction.`),
        };
      }
      // Cannot afford -> goes straight to auction per official Monopoly rules!
      return startAuction(
        {
          ...s,
          log: pushLog(s.log, `${curName} couldn't afford ${def.name} ($${def.price}) — auction!`),
        },
        tileIndex,
      );
    }
    if (prop.owner === player) {
      return { ...s, phase: 'end_turn', log: pushLog(s.log, `${curName} owns ${def.name}.`) };
    }
    if (prop.mortgaged) {
      return { ...s, phase: 'end_turn', log: pushLog(s.log, `${def.name} is mortgaged — $0 rent.`) };
    }
    const rent = getTileRent(s, tileIndex, diceTotal, cardOverrides);
    const afterRent = chargeOrDebt(s, player, rent, prop.owner, `rent on ${def.name}`);
    return afterRent.phase === 'debt' ? afterRent : { ...afterRent, phase: 'end_turn' };
  }
  if (def.kind === 'chance' || def.kind === 'chest') {
    const drawn = drawCard(s, def.kind);
    const card = drawn.card;
    s = {
      ...drawn.state,
      activeCard: card,
      log: pushLog(drawn.state.log, `${def.kind === 'chance' ? 'Chance' : 'Chest'}: ${card.text}`),
    };

    if (card.jailFree) {
      const players = s.players.map((p, i) =>
        i === player ? { ...p, jailFreeCards: p.jailFreeCards + 1 } : { ...p },
      );
      return { ...s, players, phase: 'end_turn' };
    }
    if (card.goToJail) {
      return sendToJail(s, player, 'card');
    }
    if (card.cashDelta) {
      if (card.cashDelta > 0) {
        const players = s.players.map((p, i) =>
          i === player ? { ...p, cash: p.cash + card.cashDelta! } : { ...p },
        );
        return { ...s, players, phase: 'end_turn' };
      }
      const after = chargeOrDebt(s, player, Math.abs(card.cashDelta), 'bank', card.text);
      return after.phase === 'debt' ? after : { ...after, phase: 'end_turn' };
    }
    if (card.perHouse || card.perHotel) {
      let houses = 0;
      let hotels = 0;
      for (const prop of Object.values(s.properties)) {
        if (prop.owner !== player) continue;
        if (prop.houses === 5) hotels += 1;
        else houses += prop.houses;
      }
      const fee = houses * (card.perHouse ?? 0) + hotels * (card.perHotel ?? 0);
      if (fee === 0) return { ...s, phase: 'end_turn' };
      const after = chargeOrDebt(s, player, fee, 'bank', 'property repairs');
      return after.phase === 'debt' ? after : { ...after, phase: 'end_turn' };
    }
    if (card.fromEachPlayer) {
      const players = s.players.map((p) => ({ ...p }));
      let collected = 0;
      for (const other of players) {
        if (other.index === player || other.bankrupt) continue;
        const paid = Math.min(other.cash, card.fromEachPlayer);
        other.cash -= paid;
        collected += paid;
      }
      players[player].cash += collected;
      return { ...s, players, phase: 'end_turn' };
    }
    if (card.toEachPlayer) {
      const activeOthers = s.players.filter((p) => p.index !== player && !p.bankrupt);
      const total = activeOthers.length * card.toEachPlayer;
      if (s.players[player].cash >= total) {
        const players = s.players.map((p) => ({ ...p }));
        players[player].cash -= total;
        for (const other of activeOthers) players[other.index].cash += card.toEachPlayer;
        return { ...s, players, phase: 'end_turn' };
      }
      return chargeOrDebt(s, player, total, 'bank', 'pay each player');
    }
    if (card.moveRelative !== undefined) {
      const nextPos = (s.players[player].position + card.moveRelative + TYCOON_BOARD_SIZE) % TYCOON_BOARD_SIZE;
      const players = s.players.map((p, i) => (i === player ? { ...p, position: nextPos } : { ...p }));
      return resolveTileLanding({ ...s, players }, player, nextPos, diceTotal);
    }
    if (card.moveTo !== undefined) {
      const prev = s.players[player].position;
      const passedGo = card.moveTo <= prev && card.moveTo !== prev;
      const players = s.players.map((p, i) =>
        i === player
          ? { ...p, position: card.moveTo!, cash: p.cash + (passedGo ? TYCOON_GO_SALARY : 0) }
          : { ...p },
      );
      if (passedGo) s.log = pushLog(s.log, `${curName} passed GO (+$${TYCOON_GO_SALARY}).`);
      return resolveTileLanding({ ...s, players }, player, card.moveTo, diceTotal);
    }
    if (card.nearestKind) {
      const curPos = s.players[player].position;
      const targets = TYCOON_TILES.filter((t) => t.kind === card.nearestKind).map((t) => t.index);
      let nextPos = targets[0];
      for (const idx of targets) {
        if (idx > curPos) {
          nextPos = idx;
          break;
        }
      }
      const passedGo = nextPos <= curPos;
      const players = s.players.map((p, i) =>
        i === player
          ? { ...p, position: nextPos, cash: p.cash + (passedGo ? TYCOON_GO_SALARY : 0) }
          : { ...p },
      );
      if (passedGo) s.log = pushLog(s.log, `${curName} passed GO (+$${TYCOON_GO_SALARY}).`);
      return resolveTileLanding(
        { ...s, players },
        player,
        nextPos,
        diceTotal,
        {
          doubleRailroad: Boolean(card.doubleRailroadRent),
          forceUtility10x: card.nearestKind === 'utility',
        },
      );
    }
  }
  return { ...s, phase: 'end_turn' };
}

export function applyTycoonRoll(
  state: TycoonState,
  die1: number,
  die2: number,
): TycoonState {
  if (state.phase !== 'roll' || state.winner !== null) return state;
  const d1 = Math.max(1, Math.min(6, Math.round(die1)));
  const d2 = Math.max(1, Math.min(6, Math.round(die2)));
  const total = d1 + d2;
  const isDoubles = d1 === d2;
  const player = state.currentPlayer;
  const p = state.players[player];
  let players = state.players.map((pl) => ({ ...pl }));
  let log = state.log;
  let doublesStreak = isDoubles ? state.doublesStreak + 1 : 0;

  if (p.inJail) {
    if (isDoubles) {
      players[player].inJail = false;
      players[player].jailTurns = 0;
      // Official rule: rolling doubles gets you out and you move, but you do NOT roll again
      doublesStreak = 0;
      log = pushLog(log, `${p.name} rolled doubles (${d1}+${d2}) and left Jail!`);
    } else if (p.jailTurns >= 2) {
      players[player].inJail = false;
      players[player].jailTurns = 0;
      doublesStreak = 0;
      log = pushLog(log, `${p.name}'s 3rd turn in Jail — pays $${TYCOON_BAIL} bail and moves.`);
      const bailState = chargeOrDebt({ ...state, players, lastDice: [d1, d2], log }, player, TYCOON_BAIL, 'bank', 'Jail bail');
      if (bailState.phase === 'debt') return bailState;
      players = bailState.players.map((pl) => ({ ...pl }));
      log = bailState.log;
    } else {
      players[player].jailTurns += 1;
      return {
        ...state,
        players,
        lastDice: [d1, d2],
        doublesStreak: 0,
        activeCard: null,
        phase: 'end_turn',
        log: pushLog(log, `${p.name} rolled ${d1}+${d2} — still in Jail (try ${players[player].jailTurns}/3).`),
      };
    }
  } else if (doublesStreak >= 3) {
    return sendToJail({ ...state, lastDice: [d1, d2], activeCard: null }, player, '3 consecutive doubles');
  }

  const prevPos = players[player].position;
  const nextPos = (prevPos + total) % TYCOON_BOARD_SIZE;
  if (prevPos + total >= TYCOON_BOARD_SIZE) {
    players[player].cash += TYCOON_GO_SALARY;
    log = pushLog(log, `${p.name} passed GO (+$${TYCOON_GO_SALARY}).`);
  }
  players[player].position = nextPos;
  log = pushLog(log, `${p.name} rolled ${d1}+${d2}=${total} → ${TYCOON_TILES[nextPos].name}.`);

  return resolveTileLanding(
    {
      ...state,
      players,
      lastDice: [d1, d2],
      doublesStreak,
      activeCard: null,
      log,
    },
    player,
    nextPos,
    total,
  );
}

export function payTycoonBail(state: TycoonState): TycoonState {
  const player = state.currentPlayer;
  const p = state.players[player];
  if (state.phase !== 'roll' || !p.inJail || p.cash < TYCOON_BAIL) return state;
  const players = state.players.map((pl, i) =>
    i === player ? { ...pl, cash: pl.cash - TYCOON_BAIL, inJail: false, jailTurns: 0 } : { ...pl },
  );
  return {
    ...state,
    players,
    freeParkingPot: state.options.freeParkingJackpot ? state.freeParkingPot + TYCOON_BAIL : state.freeParkingPot,
    log: pushLog(state.log, `${p.name} paid $${TYCOON_BAIL} bail and is out of Jail.`),
  };
}

export function useJailFreeCard(state: TycoonState): TycoonState {
  const player = state.currentPlayer;
  const p = state.players[player];
  if (state.phase !== 'roll' || !p.inJail || p.jailFreeCards <= 0) return state;
  const players = state.players.map((pl, i) =>
    i === player ? { ...pl, jailFreeCards: pl.jailFreeCards - 1, inJail: false, jailTurns: 0 } : { ...pl },
  );
  return {
    ...state,
    players,
    log: pushLog(state.log, `${p.name} used a Get Out of Jail Free card!`),
  };
}

export function buyTycoonProperty(state: TycoonState): TycoonState {
  if (state.phase !== 'decision' || state.pendingPurchaseTile === null) return state;
  const tileIndex = state.pendingPurchaseTile;
  const def = TYCOON_TILES[tileIndex];
  const player = state.currentPlayer;
  const price = def.price ?? 0;
  if (state.players[player].cash < price) return startAuction(state, tileIndex);

  const players = state.players.map((pl, i) =>
    i === player ? { ...pl, cash: pl.cash - price } : { ...pl },
  );
  const properties = {
    ...state.properties,
    [tileIndex]: { owner: player, houses: 0, mortgaged: false },
  };
  return {
    ...state,
    players,
    properties,
    pendingPurchaseTile: null,
    phase: 'end_turn',
    log: pushLog(state.log, `${players[player].name} bought ${def.name} for $${price}.`),
  };
}

export function startAuction(state: TycoonState, tileIndex: number): TycoonState {
  const bidders = getActivePlayerIndices(state);
  const startPos = Math.max(0, bidders.indexOf(state.currentPlayer));
  return {
    ...state,
    pendingPurchaseTile: null,
    phase: 'auction',
    auction: {
      tileIndex,
      highBid: 0,
      highBidder: null,
      activeBidders: bidders,
      currentBidderPos: startPos,
    },
    log: pushLog(state.log, `Auction started for ${TYCOON_TILES[tileIndex].name}!`),
  };
}

export function passTycoonProperty(state: TycoonState): TycoonState {
  if (state.phase !== 'decision' || state.pendingPurchaseTile === null) return state;
  const tileIndex = state.pendingPurchaseTile;
  return startAuction(
    {
      ...state,
      log: pushLog(state.log, `${state.players[state.currentPlayer].name} passed — opening auction!`),
    },
    tileIndex,
  );
}

export function placeAuctionBid(state: TycoonState, amount: number): TycoonState {
  if (state.phase !== 'auction' || !state.auction) return state;
  const a = state.auction;
  const bidder = a.activeBidders[a.currentBidderPos];
  const bid = Math.round(amount);
  if (bid <= a.highBid || bid > state.players[bidder].cash) return state;

  const nextPos = (a.currentBidderPos + 1) % a.activeBidders.length;
  return {
    ...state,
    auction: { ...a, highBid: bid, highBidder: bidder, currentBidderPos: nextPos },
    log: pushLog(state.log, `${state.players[bidder].name} bid $${bid} on ${TYCOON_TILES[a.tileIndex].shortName}.`),
  };
}

export function passAuctionBid(state: TycoonState): TycoonState {
  if (state.phase !== 'auction' || !state.auction) return state;
  const a = state.auction;
  const passingPlayer = a.activeBidders[a.currentBidderPos];
  const remaining = a.activeBidders.filter((p) => p !== passingPlayer);

  // If 1 bidder left AND someone placed a bid -> that bidder wins
  if (remaining.length === 1 && a.highBidder !== null && remaining[0] === a.highBidder) {
    const winner = a.highBidder;
    const def = TYCOON_TILES[a.tileIndex];
    const players = state.players.map((pl, i) =>
      i === winner ? { ...pl, cash: pl.cash - a.highBid } : { ...pl },
    );
    const properties = {
      ...state.properties,
      [a.tileIndex]: { owner: winner, houses: 0, mortgaged: false },
    };
    return {
      ...state,
      players,
      properties,
      auction: null,
      phase: 'end_turn',
      log: pushLog(state.log, `${players[winner].name} won ${def.name} at auction for $${a.highBid}!`),
    };
  }

  // Everyone passed with zero bids -> remains unowned
  if (remaining.length === 0) {
    return {
      ...state,
      auction: null,
      phase: 'end_turn',
      log: pushLog(state.log, `No bids — ${TYCOON_TILES[a.tileIndex].name} remains unowned.`),
    };
  }

  const nextPos = a.currentBidderPos % remaining.length;
  return {
    ...state,
    auction: { ...a, activeBidders: remaining, currentBidderPos: nextPos },
  };
}

export function buildTycoonHouse(state: TycoonState, tileIndex: number): TycoonState {
  const player = state.currentPlayer;
  if (!canBuildHouseOn(state, player, tileIndex)) return state;
  const def = TYCOON_TILES[tileIndex];
  const cost = def.houseCost ?? 0;
  const curHouses = state.properties[tileIndex].houses;
  const isHotel = curHouses === 4;

  const players = state.players.map((pl, i) =>
    i === player ? { ...pl, cash: pl.cash - cost } : { ...pl },
  );
  const properties = {
    ...state.properties,
    [tileIndex]: { ...state.properties[tileIndex], houses: curHouses + 1 },
  };
  return {
    ...state,
    players,
    properties,
    bankHouses: isHotel ? state.bankHouses + 4 : state.bankHouses - 1,
    bankHotels: isHotel ? state.bankHotels - 1 : state.bankHotels,
    log: pushLog(
      state.log,
      `${players[player].name} built ${isHotel ? 'a HOTEL' : `house #${curHouses + 1}`} on ${def.name} ($${cost}).`,
    ),
  };
}

export function sellTycoonHouse(state: TycoonState, tileIndex: number, actorPlayer = state.currentPlayer): TycoonState {
  if (!canSellHouseOn(state, actorPlayer, tileIndex)) return state;
  const def = TYCOON_TILES[tileIndex];
  const refund = Math.floor((def.houseCost ?? 0) / 2);
  const curHouses = state.properties[tileIndex].houses;
  const wasHotel = curHouses === 5;

  const players = state.players.map((pl, i) =>
    i === actorPlayer ? { ...pl, cash: pl.cash + refund } : { ...pl },
  );
  const properties = {
    ...state.properties,
    [tileIndex]: { ...state.properties[tileIndex], houses: curHouses - 1 },
  };
  return {
    ...state,
    players,
    properties,
    bankHouses: wasHotel ? state.bankHouses - 4 : state.bankHouses + 1,
    bankHotels: wasHotel ? state.bankHotels + 1 : state.bankHotels,
    log: pushLog(state.log, `${players[actorPlayer].name} sold a ${wasHotel ? 'hotel' : 'house'} on ${def.shortName} (+$${refund}).`),
  };
}

export function mortgageTycoonProperty(state: TycoonState, tileIndex: number, actorPlayer = state.currentPlayer): TycoonState {
  if (!canMortgageTile(state, actorPlayer, tileIndex)) return state;
  const def = TYCOON_TILES[tileIndex];
  const val = def.mortgageValue ?? Math.floor((def.price ?? 0) / 2);
  const players = state.players.map((pl, i) =>
    i === actorPlayer ? { ...pl, cash: pl.cash + val } : { ...pl },
  );
  const properties = {
    ...state.properties,
    [tileIndex]: { ...state.properties[tileIndex], mortgaged: true },
  };
  return {
    ...state,
    players,
    properties,
    log: pushLog(state.log, `${players[actorPlayer].name} mortgaged ${def.shortName} (+$${val}).`),
  };
}

export function unmortgageTycoonProperty(state: TycoonState, tileIndex: number): TycoonState {
  const player = state.currentPlayer;
  if (!canUnmortgageTile(state, player, tileIndex)) return state;
  const def = TYCOON_TILES[tileIndex];
  const cost = getUnmortgageCost(tileIndex);
  const players = state.players.map((pl, i) =>
    i === player ? { ...pl, cash: pl.cash - cost } : { ...pl },
  );
  const properties = {
    ...state.properties,
    [tileIndex]: { ...state.properties[tileIndex], mortgaged: false },
  };
  return {
    ...state,
    players,
    properties,
    log: pushLog(state.log, `${players[player].name} unmortgaged ${def.shortName} (-$${cost}).`),
  };
}

export function resolveDebt(state: TycoonState): TycoonState {
  if (state.phase !== 'debt' || !state.pendingDebt) return state;
  const { debtor, creditor, amount, reason } = state.pendingDebt;
  if (state.players[debtor].cash < amount) return state;

  const players = state.players.map((pl) => ({ ...pl }));
  players[debtor].cash -= amount;
  let freeParkingPot = state.freeParkingPot;
  if (creditor === 'bank') {
    if (state.options.freeParkingJackpot) freeParkingPot += amount;
  } else {
    players[creditor].cash += amount;
  }
  return {
    ...state,
    players,
    freeParkingPot,
    pendingDebt: null,
    phase: 'end_turn',
    log: pushLog(state.log, `${players[debtor].name} settled $${amount} debt (${reason}).`),
  };
}

export function declareBankruptcy(state: TycoonState, debtorIndex = state.pendingDebt?.debtor ?? state.currentPlayer): TycoonState {
  const creditor = state.pendingDebt?.creditor ?? 'bank';
  const players = state.players.map((pl) => ({ ...pl }));
  const properties = { ...state.properties };
  let bankHouses = state.bankHouses;
  let bankHotels = state.bankHotels;

  const remainingCash = Math.max(0, players[debtorIndex].cash);
  players[debtorIndex].cash = 0;
  players[debtorIndex].bankrupt = true;

  if (creditor !== 'bank' && !players[creditor].bankrupt) {
    players[creditor].cash += remainingCash;
    players[creditor].jailFreeCards += players[debtorIndex].jailFreeCards;
  }
  players[debtorIndex].jailFreeCards = 0;

  for (const [k, prop] of Object.entries(properties)) {
    const idx = Number(k);
    if (prop.owner !== debtorIndex) continue;
    if (prop.houses === 5) bankHotels += 1;
    else bankHouses += prop.houses;
    if (creditor !== 'bank' && !players[creditor].bankrupt) {
      properties[idx] = { owner: creditor, houses: 0, mortgaged: prop.mortgaged };
    } else {
      properties[idx] = { owner: null, houses: 0, mortgaged: false };
    }
  }

  const nextState: TycoonState = {
    ...state,
    players,
    properties,
    bankHouses,
    bankHotels,
    pendingDebt: null,
    log: pushLog(state.log, `${players[debtorIndex].name} declared BANKRUPTCY!`),
  };

  const survivors = getActivePlayerIndices(nextState);
  if (survivors.length <= 1) {
    const w = survivors[0] ?? 0;
    return {
      ...nextState,
      phase: 'finished',
      winner: w,
      winReason: `${players[w].name} is the last player standing!`,
      log: pushLog(nextState.log, `${players[w].name} wins Monopoly!`),
    };
  }

  const nextPlayer =
    debtorIndex === state.currentPlayer
      ? getNextActivePlayer(nextState, debtorIndex)
      : state.currentPlayer;
  return {
    ...nextState,
    currentPlayer: nextPlayer,
    phase: 'roll',
    doublesStreak: 0,
  };
}

export interface TycoonTradeProposal {
  fromPlayer: number;
  toPlayer: number;
  offerTiles: number[];
  requestTiles: number[];
  offerCash: number;
  requestCash: number;
}

export function executeTycoonTrade(state: TycoonState, trade: TycoonTradeProposal): TycoonState {
  const { fromPlayer, toPlayer, offerTiles, requestTiles, offerCash, requestCash } = trade;
  if (fromPlayer === toPlayer) return state;
  const from = state.players[fromPlayer];
  const to = state.players[toPlayer];
  if (!from || !to || from.bankrupt || to.bankrupt) return state;
  if (offerCash < 0 || requestCash < 0) return state;
  if (from.cash < offerCash || to.cash < requestCash) return state;

  const canTransfer = (owner: number, tileIdx: number) => {
    const prop = state.properties[tileIdx];
    const def = TYCOON_TILES[tileIdx];
    if (!prop || !def || prop.owner !== owner) return false;
    if (def.kind === 'property' && def.colorGroup && groupHasAnyHouses(state, def.colorGroup)) return false;
    return true;
  };
  if (!offerTiles.every((idx) => canTransfer(fromPlayer, idx))) return state;
  if (!requestTiles.every((idx) => canTransfer(toPlayer, idx))) return state;

  const players = state.players.map((pl) => ({ ...pl }));
  players[fromPlayer].cash = players[fromPlayer].cash - offerCash + requestCash;
  players[toPlayer].cash = players[toPlayer].cash - requestCash + offerCash;

  const properties = { ...state.properties };
  for (const idx of offerTiles) properties[idx] = { ...properties[idx], owner: toPlayer };
  for (const idx of requestTiles) properties[idx] = { ...properties[idx], owner: fromPlayer };

  return {
    ...state,
    players,
    properties,
    log: pushLog(state.log, `${from.name} & ${to.name} completed a trade!`),
  };
}

export function endTycoonTurn(state: TycoonState): TycoonState {
  if (state.phase !== 'end_turn' || state.winner !== null) return state;
  const player = state.currentPlayer;
  const p = state.players[player];
  const rolledDoubles =
    state.lastDice !== null &&
    state.lastDice[0] === state.lastDice[1] &&
    !p.inJail &&
    state.doublesStreak > 0;

  if (rolledDoubles) {
    return {
      ...state,
      phase: 'roll',
      activeCard: null,
      log: pushLog(state.log, `${p.name} rolled doubles — roll again!`),
    };
  }

  return {
    ...state,
    currentPlayer: getNextActivePlayer(state, player),
    phase: 'roll',
    doublesStreak: 0,
    activeCard: null,
    turns: state.turns + 1,
  };
}

export function finishByNetWorth(state: TycoonState): TycoonState {
  const active = getActivePlayerIndices(state);
  const scored = active.map((i) => ({ index: i, nw: getNetWorth(state, i) }));
  scored.sort((a, b) => b.nw - a.nw);
  const top = scored[0];
  const tied = scored.filter((s) => s.nw === top.nw).length > 1;
  const winner = tied ? 'draw' : top.index;
  const winReason = tied
    ? `Tied net worth at $${top.nw}!`
    : `${state.players[top.index].name} wins by net worth ($${top.nw})!`;
  return {
    ...state,
    phase: 'finished',
    winner,
    winReason,
    log: pushLog(state.log, winReason),
  };
}

export function stepTycoonBot(state: TycoonState): TycoonState {
  if (state.phase === 'finished') return state;

  if (state.phase === 'auction' && state.auction) {
    const a = state.auction;
    const bidder = a.activeBidders[a.currentBidderPos];
    const def = TYCOON_TILES[a.tileIndex];
    const maxWilling = Math.min(state.players[bidder].cash, Math.round((def.price ?? 100) * 0.85));
    const nextBid = Math.max(10, a.highBid + 20);
    if (nextBid <= maxWilling) return placeAuctionBid(state, nextBid);
    return passAuctionBid(state);
  }

  if (state.phase === 'debt' && state.pendingDebt) {
    const debtor = state.pendingDebt.debtor;
    if (state.players[debtor].cash >= state.pendingDebt.amount) return resolveDebt(state);
    const sellable = TYCOON_TILES.find((t) => canSellHouseOn(state, debtor, t.index));
    if (sellable) return sellTycoonHouse(state, sellable.index, debtor);
    const mortgagable = TYCOON_TILES.find((t) => canMortgageTile(state, debtor, t.index));
    if (mortgagable) return mortgageTycoonProperty(state, mortgagable.index, debtor);
    return declareBankruptcy(state, debtor);
  }

  if (state.phase === 'decision' && state.pendingPurchaseTile !== null) {
    const def = TYCOON_TILES[state.pendingPurchaseTile];
    const p = state.players[state.currentPlayer];
    if (p.cash >= (def.price ?? 0) + 120 || p.cash >= (def.price ?? 0) * 1.15) {
      return buyTycoonProperty(state);
    }
    return passTycoonProperty(state);
  }

  if (state.phase === 'roll') {
    const p = state.players[state.currentPlayer];
    if (p.inJail) {
      if (p.jailFreeCards > 0) return useJailFreeCard(state);
      if (p.cash >= 250) return payTycoonBail(state);
    }
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    return applyTycoonRoll(state, d1, d2);
  }

  if (state.phase === 'end_turn') {
    // Build a house if comfortably above $300 reserve
    const buildable = TYCOON_TILES.find(
      (t) =>
        canBuildHouseOn(state, state.currentPlayer, t.index) &&
        state.players[state.currentPlayer].cash - (t.houseCost ?? 0) >= 260,
    );
    if (buildable) return buildTycoonHouse(state, buildable.index);
    return endTycoonTurn(state);
  }
  return state;
}
