export type TtrEdition = 'usa' | 'europe' | 'nordic';
export type TtrColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'white' | 'black' | 'wild';
export type TtrRouteColor = TtrColor | 'gray';

export const TTR_BASE_COLORS: Array<Exclude<TtrColor, 'wild'>> = [
  'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white', 'black',
];
export const TTR_ALL_COLORS: TtrColor[] = [...TTR_BASE_COLORS, 'wild'];

export const TTR_ROUTE_POINTS: Record<number, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 10,
  6: 15,
};

export const TTR_COLOR_HEX: Record<TtrRouteColor, string> = {
  red: '#ef4444',
  orange: '#f97316',
  yellow: '#eab308',
  green: '#22c55e',
  blue: '#3b82f6',
  purple: '#a855f7',
  white: '#f8fafc',
  black: '#27272a',
  wild: '#f59e0b',
  gray: '#94a3b8',
};

export interface TtrCityDef {
  id: string;
  name: string;
  x: number; // tabletop coords roughly [-5.5..5.5]
  z: number; // tabletop coords roughly [-3.6..3.6]
  isStar?: boolean; // Nordic Express star bonus hub
}

export interface TtrRouteDef {
  id: string;
  from: string;
  to: string;
  length: number;
  color: TtrRouteColor;
  parallelGroup?: string;
  isTunnel?: boolean;
  ferryWilds?: number;
}

export interface TtrTicketDef {
  id: string;
  from: string;
  to: string;
  points: number;
}

export interface TtrMapDef {
  id: TtrEdition;
  title: string;
  subtitle: string;
  trainsPerPlayer: number;
  hasStations: boolean;
  hasStarCities: boolean;
  boardColor: string;
  oceanColor: string;
  cities: TtrCityDef[];
  routes: TtrRouteDef[];
  tickets: TtrTicketDef[];
}

export interface TtrPlayerState {
  index: number;
  name: string;
  hand: Record<TtrColor, number>;
  tickets: TtrTicketDef[];
  trainsLeft: number;
  stationsLeft: number;
  routePoints: number;
}

export interface TtrScoreBreakdown {
  player: number;
  name: string;
  routePoints: number;
  ticketBonus: number;
  ticketPenalty: number;
  longestRouteBonus: number;
  longestRouteLen: number;
  stationBonus: number;
  starBonus: number;
  total: number;
  completedTickets: string[];
  failedTickets: string[];
}

export interface TtrPendingTunnel {
  routeId: string;
  chosenColor: TtrColor;
  revealed: TtrColor[];
  extraNeeded: number;
}

export type TtrPhase =
  | 'setup_tickets'
  | 'turn'
  | 'draw_second'
  | 'choose_tickets'
  | 'tunnel_confirm'
  | 'finished';

export interface TtrState {
  edition: TtrEdition;
  playerCount: number;
  players: TtrPlayerState[];
  claimedRoutes: Record<string, number>; // routeId -> playerIndex
  stations: Record<string, number>; // cityId -> playerIndex (Europe)
  deck: TtrColor[];
  discard: TtrColor[];
  market: TtrColor[];
  ticketDeck: TtrTicketDef[];
  pendingTickets: TtrTicketDef[];
  pendingTunnel: TtrPendingTunnel | null;
  currentPlayer: number;
  phase: TtrPhase;
  finalRoundTriggeredBy: number | null;
  finalTurnsLeft: number | null;
  winner: number | null;
  scores: TtrScoreBreakdown[] | null;
  turns: number;
  log: string[];
  startedAt: number;
}

export const TTR_MAPS: Record<TtrEdition, TtrMapDef> = {
  usa: {
    id: 'usa',
    title: 'Classic USA',
    subtitle: '22 iconic cities · 45 trains · Longest Route +10',
    trainsPerPlayer: 45,
    hasStations: false,
    hasStarCities: false,
    boardColor: '#d9c49d',
    oceanColor: '#1a4f7a',
    cities: [
      { id: 'SEA', name: 'Seattle', x: -4.8, z: -2.6 },
      { id: 'PDX', name: 'Portland', x: -5.0, z: -1.6 },
      { id: 'SFO', name: 'San Fran', x: -5.1, z: 0.4 },
      { id: 'LAX', name: 'Los Angeles', x: -4.1, z: 2.0 },
      { id: 'PHX', name: 'Phoenix', x: -2.6, z: 2.2 },
      { id: 'SLC', name: 'Salt Lake', x: -2.7, z: -0.2 },
      { id: 'DEN', name: 'Denver', x: -1.2, z: 0.2 },
      { id: 'HLN', name: 'Helena', x: -2.2, z: -2.1 },
      { id: 'ELP', name: 'El Paso', x: -1.4, z: 2.7 },
      { id: 'DAL', name: 'Dallas', x: 0.2, z: 2.3 },
      { id: 'HOU', name: 'Houston', x: 0.8, z: 3.1 },
      { id: 'KCY', name: 'Kansas City', x: 0.4, z: 0.3 },
      { id: 'OMA', name: 'Omaha', x: 0.1, z: -0.8 },
      { id: 'MSP', name: 'Duluth', x: 0.9, z: -2.3 },
      { id: 'CHI', name: 'Chicago', x: 2.0, z: -0.8 },
      { id: 'STL', name: 'St. Louis', x: 1.7, z: 0.5 },
      { id: 'MSY', name: 'New Orleans', x: 2.1, z: 2.9 },
      { id: 'ATL', name: 'Atlanta', x: 3.1, z: 1.6 },
      { id: 'MIA', name: 'Miami', x: 4.3, z: 3.3 },
      { id: 'DC', name: 'Washington', x: 4.4, z: -0.1 },
      { id: 'NYC', name: 'New York', x: 4.9, z: -1.1 },
      { id: 'BOS', name: 'Boston', x: 5.5, z: -2.2 },
    ],
    routes: [
      { id: 'u1', from: 'SEA', to: 'PDX', length: 1, color: 'gray' },
      { id: 'u2', from: 'PDX', to: 'SFO', length: 4, color: 'green' },
      { id: 'u3', from: 'SFO', to: 'LAX', length: 3, color: 'yellow', parallelGroup: 'sfo-lax' },
      { id: 'u4', from: 'SFO', to: 'LAX', length: 3, color: 'purple', parallelGroup: 'sfo-lax' },
      { id: 'u5', from: 'SEA', to: 'HLN', length: 4, color: 'yellow' },
      { id: 'u6', from: 'PDX', to: 'SLC', length: 4, color: 'blue' },
      { id: 'u7', from: 'SFO', to: 'SLC', length: 4, color: 'orange' },
      { id: 'u8', from: 'LAX', to: 'PHX', length: 3, color: 'gray' },
      { id: 'u9', from: 'LAX', to: 'SLC', length: 4, color: 'red' },
      { id: 'u10', from: 'PHX', to: 'DEN', length: 3, color: 'white' },
      { id: 'u11', from: 'PHX', to: 'ELP', length: 3, color: 'gray' },
      { id: 'u12', from: 'SLC', to: 'HLN', length: 3, color: 'purple' },
      { id: 'u13', from: 'SLC', to: 'DEN', length: 3, color: 'red', parallelGroup: 'slc-den' },
      { id: 'u14', from: 'SLC', to: 'DEN', length: 3, color: 'yellow', parallelGroup: 'slc-den' },
      { id: 'u15', from: 'HLN', to: 'MSP', length: 5, color: 'orange' },
      { id: 'u16', from: 'HLN', to: 'OMA', length: 4, color: 'red' },
      { id: 'u17', from: 'DEN', to: 'OMA', length: 3, color: 'purple' },
      { id: 'u18', from: 'DEN', to: 'KCY', length: 3, color: 'black' },
      { id: 'u19', from: 'DEN', to: 'ELP', length: 4, color: 'green' },
      { id: 'u20', from: 'ELP', to: 'DAL', length: 4, color: 'red' },
      { id: 'u21', from: 'ELP', to: 'HOU', length: 5, color: 'green' },
      { id: 'u22', from: 'DAL', to: 'HOU', length: 1, color: 'gray' },
      { id: 'u23', from: 'DAL', to: 'KCY', length: 3, color: 'blue' },
      { id: 'u24', from: 'HOU', to: 'MSY', length: 2, color: 'gray' },
      { id: 'u25', from: 'OMA', to: 'KCY', length: 1, color: 'gray' },
      { id: 'u26', from: 'OMA', to: 'MSP', length: 2, color: 'gray' },
      { id: 'u27', from: 'OMA', to: 'CHI', length: 4, color: 'blue' },
      { id: 'u28', from: 'KCY', to: 'STL', length: 2, color: 'blue' },
      { id: 'u29', from: 'MSP', to: 'CHI', length: 3, color: 'red' },
      { id: 'u30', from: 'CHI', to: 'STL', length: 2, color: 'green' },
      { id: 'u31', from: 'CHI', to: 'NYC', length: 5, color: 'orange' },
      { id: 'u32', from: 'CHI', to: 'DC', length: 4, color: 'black' },
      { id: 'u33', from: 'STL', to: 'ATL', length: 3, color: 'gray' },
      { id: 'u34', from: 'MSY', to: 'ATL', length: 3, color: 'yellow' },
      { id: 'u35', from: 'MSY', to: 'MIA', length: 5, color: 'red' },
      { id: 'u36', from: 'ATL', to: 'MIA', length: 4, color: 'blue' },
      { id: 'u37', from: 'ATL', to: 'DC', length: 3, color: 'white' },
      { id: 'u38', from: 'DC', to: 'NYC', length: 2, color: 'orange', parallelGroup: 'dc-nyc' },
      { id: 'u39', from: 'DC', to: 'NYC', length: 2, color: 'black', parallelGroup: 'dc-nyc' },
      { id: 'u40', from: 'NYC', to: 'BOS', length: 2, color: 'yellow', parallelGroup: 'nyc-bos' },
      { id: 'u41', from: 'NYC', to: 'BOS', length: 2, color: 'red', parallelGroup: 'nyc-bos' },
    ],
    tickets: [
      { id: 'ut1', from: 'SEA', to: 'NYC', points: 20 },
      { id: 'ut2', from: 'LAX', to: 'NYC', points: 19 },
      { id: 'ut3', from: 'LAX', to: 'MIA', points: 18 },
      { id: 'ut4', from: 'SEA', to: 'LAX', points: 9 },
      { id: 'ut5', from: 'SFO', to: 'ATL', points: 15 },
      { id: 'ut6', from: 'PDX', to: 'PHX', points: 10 },
      { id: 'ut7', from: 'DEN', to: 'NYC', points: 12 },
      { id: 'ut8', from: 'DEN', to: 'MSY', points: 10 },
      { id: 'ut9', from: 'CHI', to: 'MSY', points: 7 },
      { id: 'ut10', from: 'CHI', to: 'MIA', points: 11 },
      { id: 'ut11', from: 'DAL', to: 'NYC', points: 11 },
      { id: 'ut12', from: 'SLC', to: 'CHI', points: 11 },
      { id: 'ut13', from: 'HLN', to: 'LAX', points: 9 },
      { id: 'ut14', from: 'KCY', to: 'HOU', points: 5 },
      { id: 'ut15', from: 'MSP', to: 'ELP', points: 12 },
      { id: 'ut16', from: 'BOS', to: 'MIA', points: 12 },
      { id: 'ut17', from: 'ATL', to: 'NYC', points: 6 },
      { id: 'ut18', from: 'OMA', to: 'DC', points: 10 },
    ],
  },
  europe: {
    id: 'europe',
    title: 'Europe',
    subtitle: '20 cities · Ferries, Tunnels & 3D Train Stations',
    trainsPerPlayer: 45,
    hasStations: true,
    hasStarCities: false,
    boardColor: '#c5d6b8',
    oceanColor: '#164d6e',
    cities: [
      { id: 'EDI', name: 'Edinburgh', x: -4.2, z: -2.9 },
      { id: 'LON', name: 'London', x: -3.8, z: -1.4 },
      { id: 'AMS', name: 'Amsterdam', x: -2.1, z: -1.5 },
      { id: 'PAR', name: 'Paris', x: -2.6, z: 0.1 },
      { id: 'MAD', name: 'Madrid', x: -4.3, z: 2.3 },
      { id: 'BCN', name: 'Barcelona', x: -2.6, z: 2.4 },
      { id: 'MAR', name: 'Marseille', x: -1.3, z: 1.7 },
      { id: 'ZRH', name: 'Zurich', x: -0.7, z: 0.3 },
      { id: 'ROM', name: 'Roma', x: 0.2, z: 2.2 },
      { id: 'VEN', name: 'Venezia', x: 0.5, z: 0.9 },
      { id: 'MUN', name: 'Munich', x: 0.4, z: -0.4 },
      { id: 'BER', name: 'Berlin', x: 0.8, z: -1.6 },
      { id: 'CPH', name: 'Copenhagen', x: 0.5, z: -3.0 },
      { id: 'STO', name: 'Stockholm', x: 2.2, z: -3.3 },
      { id: 'WAR', name: 'Warsaw', x: 2.7, z: -1.6 },
      { id: 'VIE', name: 'Wien', x: 1.9, z: -0.1 },
      { id: 'BUD', name: 'Budapest', x: 2.6, z: 0.7 },
      { id: 'ATH', name: 'Athens', x: 3.1, z: 2.8 },
      { id: 'IST', name: 'Istanbul', x: 4.9, z: 1.9 },
      { id: 'MOS', name: 'Moskva', x: 4.8, z: -2.0 },
    ],
    routes: [
      { id: 'e1', from: 'EDI', to: 'LON', length: 3, color: 'black', parallelGroup: 'edi-lon' },
      { id: 'e2', from: 'EDI', to: 'LON', length: 3, color: 'orange', parallelGroup: 'edi-lon' },
      { id: 'e3', from: 'LON', to: 'AMS', length: 2, color: 'gray', ferryWilds: 2 },
      { id: 'e4', from: 'LON', to: 'PAR', length: 2, color: 'gray', ferryWilds: 1 },
      { id: 'e5', from: 'AMS', to: 'PAR', length: 2, color: 'yellow' },
      { id: 'e6', from: 'AMS', to: 'BER', length: 3, color: 'blue' },
      { id: 'e7', from: 'AMS', to: 'CPH', length: 3, color: 'white', ferryWilds: 1 },
      { id: 'e8', from: 'PAR', to: 'MAD', length: 4, color: 'red' },
      { id: 'e9', from: 'PAR', to: 'MAR', length: 3, color: 'orange' },
      { id: 'e10', from: 'PAR', to: 'ZRH', length: 2, color: 'green' },
      { id: 'e11', from: 'PAR', to: 'MUN', length: 3, color: 'purple' },
      { id: 'e12', from: 'MAD', to: 'BCN', length: 2, color: 'yellow' },
      { id: 'e13', from: 'BCN', to: 'MAR', length: 2, color: 'gray' },
      { id: 'e14', from: 'MAR', to: 'ZRH', length: 2, color: 'purple', isTunnel: true },
      { id: 'e15', from: 'MAR', to: 'ROM', length: 3, color: 'gray', ferryWilds: 1 },
      { id: 'e16', from: 'ZRH', to: 'VEN', length: 2, color: 'green', isTunnel: true },
      { id: 'e17', from: 'ZRH', to: 'MUN', length: 2, color: 'yellow' },
      { id: 'e18', from: 'VEN', to: 'ROM', length: 2, color: 'black' },
      { id: 'e19', from: 'VEN', to: 'MUN', length: 2, color: 'blue', isTunnel: true },
      { id: 'e20', from: 'VEN', to: 'VIE', length: 3, color: 'red' },
      { id: 'e21', from: 'ROM', to: 'ATH', length: 4, color: 'gray', ferryWilds: 2 },
      { id: 'e22', from: 'MUN', to: 'BER', length: 2, color: 'red' },
      { id: 'e23', from: 'MUN', to: 'VIE', length: 2, color: 'orange' },
      { id: 'e24', from: 'BER', to: 'CPH', length: 2, color: 'green', ferryWilds: 1 },
      { id: 'e25', from: 'BER', to: 'WAR', length: 3, color: 'yellow' },
      { id: 'e26', from: 'BER', to: 'VIE', length: 2, color: 'white' },
      { id: 'e27', from: 'CPH', to: 'STO', length: 3, color: 'yellow' },
      { id: 'e28', from: 'STO', to: 'MOS', length: 4, color: 'red', ferryWilds: 1 },
      { id: 'e29', from: 'WAR', to: 'MOS', length: 4, color: 'black' },
      { id: 'e30', from: 'WAR', to: 'VIE', length: 2, color: 'blue' },
      { id: 'e31', from: 'VIE', to: 'BUD', length: 1, color: 'red' },
      { id: 'e32', from: 'BUD', to: 'MOS', length: 5, color: 'white' },
      { id: 'e33', from: 'BUD', to: 'ATH', length: 4, color: 'green', isTunnel: true },
      { id: 'e34', from: 'BUD', to: 'IST', length: 4, color: 'orange' },
      { id: 'e35', from: 'ATH', to: 'IST', length: 2, color: 'gray', ferryWilds: 1 },
      { id: 'e36', from: 'IST', to: 'MOS', length: 5, color: 'blue', ferryWilds: 2 },
    ],
    tickets: [
      { id: 'et1', from: 'EDI', to: 'ATH', points: 18 },
      { id: 'et2', from: 'LON', to: 'IST', points: 17 },
      { id: 'et3', from: 'MAD', to: 'MOS', points: 19 },
      { id: 'et4', from: 'PAR', to: 'VIE', points: 8 },
      { id: 'et5', from: 'AMS', to: 'VEN', points: 8 },
      { id: 'et6', from: 'LON', to: 'ROM', points: 10 },
      { id: 'et7', from: 'BCN', to: 'MUN', points: 8 },
      { id: 'et8', from: 'BER', to: 'ATH', points: 11 },
      { id: 'et9', from: 'STO', to: 'VIE', points: 9 },
      { id: 'et10', from: 'ZRH', to: 'BUD', points: 6 },
      { id: 'et11', from: 'WAR', to: 'ROM', points: 9 },
      { id: 'et12', from: 'CPH', to: 'IST', points: 12 },
      { id: 'et13', from: 'MAD', to: 'ZRH', points: 8 },
      { id: 'et14', from: 'MAR', to: 'BER', points: 8 },
      { id: 'et15', from: 'EDI', to: 'PAR', points: 6 },
      { id: 'et16', from: 'ROM', to: 'MOS', points: 13 },
    ],
  },
  nordic: {
    id: 'nordic',
    title: 'Nordic Express',
    subtitle: 'Fast 14-city map · 20 trains · Star Hub bonuses (+2)',
    trainsPerPlayer: 20,
    hasStations: false,
    hasStarCities: true,
    boardColor: '#cbd5e1',
    oceanColor: '#0c3b5e',
    cities: [
      { id: 'REK', name: 'Reykjavik', x: -4.8, z: -2.0, isStar: true },
      { id: 'BER', name: 'Bergen', x: -2.6, z: 0.4 },
      { id: 'TRD', name: 'Trondheim', x: -1.8, z: -1.8 },
      { id: 'OSL', name: 'Oslo', x: -1.0, z: 0.9, isStar: true },
      { id: 'GOT', name: 'Gothenburg', x: -0.7, z: 2.3 },
      { id: 'CPH', name: 'Copenhagen', x: -0.4, z: 3.3 },
      { id: 'NAR', name: 'Narvik', x: 0.2, z: -3.2 },
      { id: 'KIR', name: 'Kiruna', x: 1.5, z: -2.6 },
      { id: 'STO', name: 'Stockholm', x: 1.4, z: 1.1, isStar: true },
      { id: 'MAL', name: 'Malmo', x: 0.9, z: 3.0 },
      { id: 'OUL', name: 'Oulu', x: 3.0, z: -1.3 },
      { id: 'TAM', name: 'Tampere', x: 3.2, z: 0.3 },
      { id: 'HEL', name: 'Helsinki', x: 3.5, z: 1.6, isStar: true },
      { id: 'TAL', name: 'Tallinn', x: 3.7, z: 2.9 },
    ],
    routes: [
      { id: 'n1', from: 'REK', to: 'TRD', length: 3, color: 'gray', ferryWilds: 2 },
      { id: 'n2', from: 'REK', to: 'BER', length: 3, color: 'gray', ferryWilds: 2 },
      { id: 'n3', from: 'TRD', to: 'NAR', length: 3, color: 'blue', isTunnel: true },
      { id: 'n4', from: 'TRD', to: 'BER', length: 2, color: 'green' },
      { id: 'n5', from: 'TRD', to: 'OSL', length: 2, color: 'yellow' },
      { id: 'n6', from: 'BER', to: 'OSL', length: 2, color: 'red', isTunnel: true },
      { id: 'n7', from: 'OSL', to: 'GOT', length: 1, color: 'gray' },
      { id: 'n8', from: 'OSL', to: 'STO', length: 3, color: 'orange' },
      { id: 'n9', from: 'GOT', to: 'CPH', length: 1, color: 'green' },
      { id: 'n10', from: 'GOT', to: 'STO', length: 2, color: 'purple' },
      { id: 'n11', from: 'CPH', to: 'MAL', length: 1, color: 'gray' },
      { id: 'n12', from: 'MAL', to: 'STO', length: 3, color: 'white' },
      { id: 'n13', from: 'NAR', to: 'KIR', length: 1, color: 'black', isTunnel: true },
      { id: 'n14', from: 'KIR', to: 'OUL', length: 2, color: 'red' },
      { id: 'n15', from: 'KIR', to: 'STO', length: 4, color: 'blue' },
      { id: 'n16', from: 'OUL', to: 'TAM', length: 2, color: 'yellow' },
      { id: 'n17', from: 'OUL', to: 'STO', length: 3, color: 'gray', ferryWilds: 1 },
      { id: 'n18', from: 'TAM', to: 'HEL', length: 1, color: 'green' },
      { id: 'n19', from: 'STO', to: 'HEL', length: 2, color: 'gray', ferryWilds: 1 },
      { id: 'n20', from: 'HEL', to: 'TAL', length: 1, color: 'gray', ferryWilds: 1 },
      { id: 'n21', from: 'MAL', to: 'TAL', length: 4, color: 'orange', ferryWilds: 2 },
    ],
    tickets: [
      { id: 'nt1', from: 'REK', to: 'HEL', points: 11 },
      { id: 'nt2', from: 'BER', to: 'TAL', points: 10 },
      { id: 'nt3', from: 'CPH', to: 'NAR', points: 10 },
      { id: 'nt4', from: 'OSL', to: 'OUL', points: 7 },
      { id: 'nt5', from: 'GOT', to: 'HEL', points: 6 },
      { id: 'nt6', from: 'TRD', to: 'MAL', points: 6 },
      { id: 'nt7', from: 'REK', to: 'STO', points: 7 },
      { id: 'nt8', from: 'KIR', to: 'CPH', points: 9 },
      { id: 'nt9', from: 'BER', to: 'TAM', points: 8 },
      { id: 'nt10', from: 'OSL', to: 'TAL', points: 6 },
      { id: 'nt11', from: 'NAR', to: 'HEL', points: 7 },
      { id: 'nt12', from: 'STO', to: 'TAL', points: 4 },
      { id: 'nt13', from: 'TRD', to: 'KIR', points: 5 },
      { id: 'nt14', from: 'MAL', to: 'OUL', points: 7 },
    ],
  },
};

function emptyHand(): Record<TtrColor, number> {
  return { red: 0, orange: 0, yellow: 0, green: 0, blue: 0, purple: 0, white: 0, black: 0, wild: 0 };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function buildTrainDeck(rng: () => number): TtrColor[] {
  const cards: TtrColor[] = [];
  for (const c of TTR_BASE_COLORS) {
    for (let i = 0; i < 12; i++) cards.push(c);
  }
  for (let i = 0; i < 14; i++) cards.push('wild');
  return shuffle(cards, rng);
}

function drawOneCard(
  deck: TtrColor[],
  discard: TtrColor[],
  rng: () => number,
): { card: TtrColor | null; deck: TtrColor[]; discard: TtrColor[] } {
  let d = [...deck];
  let disc = [...discard];
  if (d.length === 0 && disc.length > 0) {
    d = shuffle(disc, rng);
    disc = [];
  }
  const card = d.shift() ?? null;
  return { card, deck: d, discard: disc };
}

function refillMarket(
  market: TtrColor[],
  deck: TtrColor[],
  discard: TtrColor[],
  rng: () => number,
): { market: TtrColor[]; deck: TtrColor[]; discard: TtrColor[] } {
  let m = [...market];
  let d = [...deck];
  let disc = [...discard];
  let resets = 0;

  while (m.length < 5) {
    const res = drawOneCard(d, disc, rng);
    if (!res.card) break;
    m.push(res.card);
    d = res.deck;
    disc = res.discard;
  }

  while (m.filter((c) => c === 'wild').length >= 3 && resets < 4) {
    disc.push(...m);
    m = [];
    for (let i = 0; i < 5; i++) {
      const res = drawOneCard(d, disc, rng);
      if (!res.card) break;
      m.push(res.card);
      d = res.deck;
      disc = res.discard;
    }
    resets++;
  }

  return { market: m, deck: d, discard: disc };
}

function pushLog(log: string[], msg: string): string[] {
  return [msg, ...log].slice(0, 16);
}

export function createTicketToRideState(
  edition: TtrEdition = 'usa',
  playerNames: string[] = ['Player 1', 'Player 2'],
  rng: () => number = Math.random,
  now = Date.now(),
): TtrState {
  const map = TTR_MAPS[edition];
  const count = Math.max(2, Math.min(4, playerNames.length));
  let deck = buildTrainDeck(rng);
  const discard: TtrColor[] = [];
  const ticketDeck = shuffle(map.tickets, rng);

  const players: TtrPlayerState[] = Array.from({ length: count }, (_, index) => {
    const hand = emptyHand();
    for (let i = 0; i < 4; i++) {
      const c = deck.shift()!;
      hand[c] += 1;
    }
    return {
      index,
      name: playerNames[index]?.trim() || `Player ${index + 1}`,
      hand,
      tickets: [],
      trainsLeft: map.trainsPerPlayer,
      stationsLeft: map.hasStations ? 3 : 0,
      routePoints: 0,
    };
  });

  const marketRef = refillMarket([], deck, discard, rng);
  const firstPending = ticketDeck.splice(0, 3);

  return {
    edition,
    playerCount: count,
    players,
    claimedRoutes: {},
    stations: {},
    deck: marketRef.deck,
    discard: marketRef.discard,
    market: marketRef.market,
    ticketDeck,
    pendingTickets: firstPending,
    pendingTunnel: null,
    currentPlayer: 0,
    phase: 'setup_tickets',
    finalRoundTriggeredBy: null,
    finalTurnsLeft: null,
    winner: null,
    scores: null,
    turns: 0,
    log: [`${map.title}: ${players[0].name}, choose at least 2 starting Destination Tickets.`],
    startedAt: now,
  };
}

export function getRoutePaymentOptions(
  state: TtrState,
  player: number,
  route: TtrRouteDef,
): Array<{ color: TtrColor; colorUsed: number; wildsUsed: number }> {
  const p = state.players[player];
  if (!p || p.trainsLeft < route.length) return [];
  if (state.claimedRoutes[route.id] !== undefined) return [];

  // Double-route lock for 2-player games (official rule!)
  if (route.parallelGroup) {
    const siblings = TTR_MAPS[state.edition].routes.filter(
      (r) => r.parallelGroup === route.parallelGroup && r.id !== route.id,
    );
    const siblingClaimed = siblings.some((r) => state.claimedRoutes[r.id] !== undefined);
    if (siblingClaimed) {
      if (state.playerCount === 2) return [];
      if (siblings.some((r) => state.claimedRoutes[r.id] === player)) return [];
    }
  }

  const ferryWilds = route.ferryWilds ?? 0;
  const nonWildNeeded = route.length - ferryWilds;
  const candidateColors: TtrColor[] =
    route.color === 'gray' ? [...TTR_BASE_COLORS, 'wild'] : [route.color];

  const options: Array<{ color: TtrColor; colorUsed: number; wildsUsed: number }> = [];
  for (const c of candidateColors) {
    if (c === 'wild') {
      if (p.hand.wild >= route.length) {
        options.push({ color: 'wild', colorUsed: 0, wildsUsed: route.length });
      }
      continue;
    }
    const haveColor = p.hand[c];
    const colorUsed = Math.min(haveColor, nonWildNeeded);
    const wildsUsed = ferryWilds + (nonWildNeeded - colorUsed);
    if (wildsUsed <= p.hand.wild && colorUsed + wildsUsed === route.length) {
      options.push({ color: c, colorUsed, wildsUsed });
    }
  }
  return options;
}

export function canClaimRoute(state: TtrState, player: number, routeId: string): boolean {
  const route = TTR_MAPS[state.edition].routes.find((r) => r.id === routeId);
  if (!route) return false;
  return getRoutePaymentOptions(state, player, route).length > 0;
}

function advanceTurn(state: TtrState): TtrState {
  if (state.finalTurnsLeft !== null) {
    const nextLeft = state.finalTurnsLeft - 1;
    if (nextLeft <= 0) {
      return finalizeTtrScores({ ...state, finalTurnsLeft: 0 });
    }
    return {
      ...state,
      finalTurnsLeft: nextLeft,
      currentPlayer: (state.currentPlayer + 1) % state.playerCount,
      phase: 'turn',
      turns: state.turns + 1,
    };
  }
  return {
    ...state,
    currentPlayer: (state.currentPlayer + 1) % state.playerCount,
    phase: 'turn',
    turns: state.turns + 1,
  };
}

export function keepDestinationTickets(
  state: TtrState,
  keepIds: string[],
  rng: () => number = Math.random,
): TtrState {
  if (state.phase !== 'setup_tickets' && state.phase !== 'choose_tickets') return state;
  const minKeep = state.phase === 'setup_tickets' ? 2 : 1;
  const chosen = state.pendingTickets.filter((t) => keepIds.includes(t.id));
  if (chosen.length < minKeep) return state;

  const returned = state.pendingTickets.filter((t) => !keepIds.includes(t.id));
  const players = state.players.map((p, i) =>
    i === state.currentPlayer ? { ...p, tickets: [...p.tickets, ...chosen] } : p,
  );
  const ticketDeck = [...state.ticketDeck, ...returned];

  if (state.phase === 'setup_tickets') {
    const nextPlayer = state.currentPlayer + 1;
    if (nextPlayer < state.playerCount) {
      const nextPending = ticketDeck.splice(0, Math.min(3, ticketDeck.length));
      return {
        ...state,
        players,
        ticketDeck,
        pendingTickets: nextPending,
        currentPlayer: nextPlayer,
        log: pushLog(
          state.log,
          `${players[state.currentPlayer].name} kept ${chosen.length} tickets. ${players[nextPlayer].name}'s turn to pick tickets.`,
        ),
      };
    }
    return {
      ...state,
      players,
      ticketDeck,
      pendingTickets: [],
      currentPlayer: 0,
      phase: 'turn',
      log: pushLog(state.log, `All tickets dealt! ${players[0].name} begins the game.`),
    };
  }

  void rng;
  return advanceTurn({
    ...state,
    players,
    ticketDeck,
    pendingTickets: [],
    log: pushLog(state.log, `${players[state.currentPlayer].name} kept ${chosen.length} new ticket(s).`),
  });
}

export function drawMarketCard(
  state: TtrState,
  marketIdx: number,
  rng: () => number = Math.random,
): TtrState {
  if (state.phase !== 'turn' && state.phase !== 'draw_second') return state;
  const card = state.market[marketIdx];
  if (!card) return state;
  // Cannot take a face-up wild as your 2nd card
  if (state.phase === 'draw_second' && card === 'wild') return state;

  const players = state.players.map((p, i) =>
    i === state.currentPlayer
      ? { ...p, hand: { ...p.hand, [card]: p.hand[card] + 1 } }
      : p,
  );
  const remaining = state.market.filter((_, i) => i !== marketIdx);
  const refilled = refillMarket(remaining, state.deck, state.discard, rng);
  const nextBase: TtrState = {
    ...state,
    players,
    market: refilled.market,
    deck: refilled.deck,
    discard: refilled.discard,
    log: pushLog(state.log, `${players[state.currentPlayer].name} drew ${card.toUpperCase()} from market.`),
  };

  if (card === 'wild' || state.phase === 'draw_second') {
    return advanceTurn(nextBase);
  }
  return { ...nextBase, phase: 'draw_second' };
}

export function drawDeckCard(
  state: TtrState,
  rng: () => number = Math.random,
): TtrState {
  if (state.phase !== 'turn' && state.phase !== 'draw_second') return state;
  const drawn = drawOneCard(state.deck, state.discard, rng);
  if (!drawn.card) return advanceTurn(state);

  const card = drawn.card;
  const players = state.players.map((p, i) =>
    i === state.currentPlayer
      ? { ...p, hand: { ...p.hand, [card]: p.hand[card] + 1 } }
      : p,
  );
  const nextBase: TtrState = {
    ...state,
    players,
    deck: drawn.deck,
    discard: drawn.discard,
    log: pushLog(state.log, `${players[state.currentPlayer].name} drew a card from deck.`),
  };

  if (state.phase === 'draw_second') return advanceTurn(nextBase);
  return { ...nextBase, phase: 'draw_second' };
}

export function drawDestinationTickets(state: TtrState): TtrState {
  if (state.phase !== 'turn' || state.ticketDeck.length === 0) return state;
  const ticketDeck = [...state.ticketDeck];
  const pendingTickets = ticketDeck.splice(0, Math.min(3, ticketDeck.length));
  return {
    ...state,
    ticketDeck,
    pendingTickets,
    phase: 'choose_tickets',
    log: pushLog(state.log, `${state.players[state.currentPlayer].name} drew ${pendingTickets.length} Destination Tickets.`),
  };
}

function finalizeClaim(
  state: TtrState,
  route: TtrRouteDef,
  chosenColor: TtrColor,
  extraMatching: number,
  extraDiscard: TtrColor[],
): TtrState {
  const options = getRoutePaymentOptions(state, state.currentPlayer, route);
  const opt = options.find((o) => o.color === chosenColor) ?? options[0];
  if (!opt) return state;

  const p = state.players[state.currentPlayer];
  const hand = { ...p.hand };
  const discard = [...state.discard, ...extraDiscard];

  if (chosenColor === 'wild') {
    hand.wild -= opt.wildsUsed + extraMatching;
    for (let i = 0; i < opt.wildsUsed + extraMatching; i++) discard.push('wild');
  } else {
    hand[chosenColor] -= opt.colorUsed;
    hand.wild -= opt.wildsUsed;
    for (let i = 0; i < opt.colorUsed; i++) discard.push(chosenColor);
    for (let i = 0; i < opt.wildsUsed; i++) discard.push('wild');
    // Pay tunnel surcharge using matching color first, then wilds
    let remExtra = extraMatching;
    const fromColor = Math.min(hand[chosenColor], remExtra);
    hand[chosenColor] -= fromColor;
    remExtra -= fromColor;
    for (let i = 0; i < fromColor; i++) discard.push(chosenColor);
    hand.wild -= remExtra;
    for (let i = 0; i < remExtra; i++) discard.push('wild');
  }

  const trainsLeft = p.trainsLeft - route.length;
  const pts = TTR_ROUTE_POINTS[route.length] ?? route.length;
  const players = state.players.map((pl, i) =>
    i === state.currentPlayer
      ? { ...pl, hand, trainsLeft, routePoints: pl.routePoints + pts }
      : pl,
  );
  const claimedRoutes = { ...state.claimedRoutes, [route.id]: state.currentPlayer };
  const map = TTR_MAPS[state.edition];
  const c1 = map.cities.find((c) => c.id === route.from)?.name ?? route.from;
  const c2 = map.cities.find((c) => c.id === route.to)?.name ?? route.to;

  let finalRoundTriggeredBy = state.finalRoundTriggeredBy;
  let finalTurnsLeft = state.finalTurnsLeft;
  let log = pushLog(state.log, `${p.name} claimed ${c1}–${c2} (+${pts} pts).`);

  if (finalRoundTriggeredBy === null && trainsLeft <= 2) {
    finalRoundTriggeredBy = state.currentPlayer;
    finalTurnsLeft = state.playerCount + 1; // everyone incl. trigger gets 1 more turn
    log = pushLog(log, `FINAL ROUND! ${p.name} has ${trainsLeft} trains left.`);
  }

  return advanceTurn({
    ...state,
    players,
    claimedRoutes,
    discard,
    pendingTunnel: null,
    finalRoundTriggeredBy,
    finalTurnsLeft,
    log,
  });
}

export function claimRoute(
  state: TtrState,
  routeId: string,
  chosenColor?: TtrColor,
  rng: () => number = Math.random,
): TtrState {
  if (state.phase !== 'turn') return state;
  const route = TTR_MAPS[state.edition].routes.find((r) => r.id === routeId);
  if (!route) return state;
  const options = getRoutePaymentOptions(state, state.currentPlayer, route);
  if (options.length === 0) return state;
  const picked = chosenColor
    ? options.find((o) => o.color === chosenColor) ?? options[0]
    : options[0];

  // Tunnel check for Europe / Nordic
  if (route.isTunnel) {
    let deck = [...state.deck];
    let discard = [...state.discard];
    const revealed: TtrColor[] = [];
    for (let i = 0; i < 3; i++) {
      const d = drawOneCard(deck, discard, rng);
      if (!d.card) break;
      revealed.push(d.card);
      deck = d.deck;
      discard = d.discard;
    }
    const extraNeeded = revealed.filter((c) => c === 'wild' || c === picked.color).length;
    if (extraNeeded === 0) {
      return finalizeClaim({ ...state, deck, discard }, route, picked.color, 0, revealed);
    }
    return {
      ...state,
      deck,
      discard: [...discard, ...revealed],
      phase: 'tunnel_confirm',
      pendingTunnel: { routeId, chosenColor: picked.color, revealed, extraNeeded },
      log: pushLog(
        state.log,
        `Tunnel revealed ${revealed.map((c) => c.toUpperCase()).join(', ')} — ${extraNeeded} extra card(s) needed!`,
      ),
    };
  }

  return finalizeClaim(state, route, picked.color, 0, []);
}

export function resolveTunnelAttempt(state: TtrState, acceptExtra: boolean): TtrState {
  if (state.phase !== 'tunnel_confirm' || !state.pendingTunnel) return state;
  const pt = state.pendingTunnel;
  if (!acceptExtra) {
    return advanceTurn({
      ...state,
      pendingTunnel: null,
      log: pushLog(state.log, `${state.players[state.currentPlayer].name} backed out of tunnel (turn spent).`),
    });
  }
  const route = TTR_MAPS[state.edition].routes.find((r) => r.id === pt.routeId);
  if (!route) return advanceTurn({ ...state, pendingTunnel: null });

  const opt = getRoutePaymentOptions(state, state.currentPlayer, route).find((o) => o.color === pt.chosenColor);
  if (!opt) return advanceTurn({ ...state, pendingTunnel: null });
  const p = state.players[state.currentPlayer];
  const spareColor = pt.chosenColor === 'wild' ? 0 : p.hand[pt.chosenColor] - opt.colorUsed;
  const spareWild = p.hand.wild - opt.wildsUsed;
  if (spareColor + spareWild < pt.extraNeeded) {
    return advanceTurn({
      ...state,
      pendingTunnel: null,
      log: pushLog(state.log, `${p.name} couldn't cover the ${pt.extraNeeded} extra tunnel cards.`),
    });
  }
  return finalizeClaim(state, route, pt.chosenColor, pt.extraNeeded, []);
}

export function buildStation(state: TtrState, cityId: string, chosenColor: TtrColor): TtrState {
  const map = TTR_MAPS[state.edition];
  if (!map.hasStations || state.phase !== 'turn') return state;
  if (state.stations[cityId] !== undefined) return state;
  const p = state.players[state.currentPlayer];
  if (p.stationsLeft <= 0) return state;
  const cost = 4 - p.stationsLeft; // 1st=1, 2nd=2, 3rd=3
  const availColor = chosenColor === 'wild' ? 0 : p.hand[chosenColor];
  if (availColor + p.hand.wild < cost) return state;

  const hand = { ...p.hand };
  const discard = [...state.discard];
  let rem = cost;
  if (chosenColor !== 'wild') {
    const use = Math.min(hand[chosenColor], rem);
    hand[chosenColor] -= use;
    rem -= use;
    for (let i = 0; i < use; i++) discard.push(chosenColor);
  }
  hand.wild -= rem;
  for (let i = 0; i < rem; i++) discard.push('wild');

  const players = state.players.map((pl, i) =>
    i === state.currentPlayer ? { ...pl, hand, stationsLeft: pl.stationsLeft - 1 } : pl,
  );
  const cityName = map.cities.find((c) => c.id === cityId)?.name ?? cityId;
  return advanceTurn({
    ...state,
    players,
    discard,
    stations: { ...state.stations, [cityId]: state.currentPlayer },
    log: pushLog(state.log, `${p.name} built a Train Station in ${cityName} (cost ${cost}).`),
  });
}

export function areCitiesConnected(state: TtrState, player: number, from: string, to: string): boolean {
  const map = TTR_MAPS[state.edition];
  const adj = new Map<string, string[]>();
  const addEdge = (a: string, b: string) => {
    const l1 = adj.get(a) ?? [];
    l1.push(b);
    adj.set(a, l1);
    const l2 = adj.get(b) ?? [];
    l2.push(a);
    adj.set(b, l2);
  };

  for (const r of map.routes) {
    if (state.claimedRoutes[r.id] === player) {
      addEdge(r.from, r.to);
    }
  }
  // Europe Stations allow connecting to any route touching a city where this player owns a station
  if (map.hasStations) {
    for (const [cityId, owner] of Object.entries(state.stations)) {
      if (owner !== player) continue;
      for (const r of map.routes) {
        if ((r.from === cityId || r.to === cityId) && state.claimedRoutes[r.id] !== undefined) {
          addEdge(r.from, r.to);
        }
      }
    }
  }

  const visited = new Set<string>([from]);
  const queue = [from];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === to) return true;
    for (const nxt of adj.get(cur) ?? []) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push(nxt);
      }
    }
  }
  return false;
}

export function computeLongestContinuousPath(state: TtrState, player: number): number {
  const map = TTR_MAPS[state.edition];
  const owned = map.routes.filter((r) => state.claimedRoutes[r.id] === player);
  if (owned.length === 0) return 0;

  const adj = new Map<string, TtrRouteDef[]>();
  for (const r of owned) {
    const a = adj.get(r.from) ?? [];
    a.push(r);
    adj.set(r.from, a);
    const b = adj.get(r.to) ?? [];
    b.push(r);
    adj.set(r.to, b);
  }

  let best = 0;
  const used = new Set<string>();
  function dfs(city: string, len: number) {
    if (len > best) best = len;
    for (const r of adj.get(city) ?? []) {
      if (used.has(r.id)) continue;
      used.add(r.id);
      const nextCity = r.from === city ? r.to : r.from;
      dfs(nextCity, len + r.length);
      used.delete(r.id);
    }
  }
  for (const city of adj.keys()) dfs(city, 0);
  return best;
}

export function finalizeTtrScores(state: TtrState): TtrState {
  const map = TTR_MAPS[state.edition];
  const lengths = Array.from({ length: state.playerCount }, (_, p) =>
    computeLongestContinuousPath(state, p),
  );
  const maxLen = Math.max(...lengths);

  const scores: TtrScoreBreakdown[] = state.players.map((p, idx) => {
    let ticketBonus = 0;
    let ticketPenalty = 0;
    const completedTickets: string[] = [];
    const failedTickets: string[] = [];
    for (const t of p.tickets) {
      if (areCitiesConnected(state, idx, t.from, t.to)) {
        ticketBonus += t.points;
        completedTickets.push(`${t.from}–${t.to} (+${t.points})`);
      } else {
        ticketPenalty += t.points;
        failedTickets.push(`${t.from}–${t.to} (-${t.points})`);
      }
    }
    const longestRouteBonus = maxLen > 0 && lengths[idx] === maxLen ? 10 : 0;
    const stationBonus = map.hasStations ? p.stationsLeft * 4 : 0;

    let starBonus = 0;
    if (map.hasStarCities) {
      const touched = new Set<string>();
      for (const r of map.routes) {
        if (state.claimedRoutes[r.id] === idx) {
          touched.add(r.from);
          touched.add(r.to);
        }
      }
      for (const c of map.cities) {
        if (c.isStar && touched.has(c.id)) starBonus += 2;
      }
    }

    const total =
      p.routePoints + ticketBonus - ticketPenalty + longestRouteBonus + stationBonus + starBonus;
    return {
      player: idx,
      name: p.name,
      routePoints: p.routePoints,
      ticketBonus,
      ticketPenalty,
      longestRouteBonus,
      longestRouteLen: lengths[idx],
      stationBonus,
      starBonus,
      total,
      completedTickets,
      failedTickets,
    };
  });

  scores.sort((a, b) => b.total - a.total || b.ticketBonus - a.ticketBonus);
  const winner = scores[0].player;

  return {
    ...state,
    phase: 'finished',
    winner,
    scores,
    log: pushLog(state.log, `Game Over! ${scores[0].name} wins with ${scores[0].total} points!`),
  };
}

/**
 * Compact QR Hash Codec for Secret Destination Tickets:
 *   #ttr=<edition>.<playerIndex>.<ticketIds joined by ,>
 */
export function encodeTtrTicketsHash(state: TtrState, playerIndex: number): string {
  const p = state.players[playerIndex];
  if (!p) return '';
  return `#ttr=${state.edition}.${playerIndex}.${p.tickets.map((t) => t.id).join(',')}`;
}

export function decodeTtrTicketsHash(
  hash: string,
): { edition: TtrEdition; playerIndex: number; tickets: TtrTicketDef[] } | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!clean.startsWith('ttr=')) return null;
  const parts = clean.slice(4).split('.');
  if (parts.length !== 3) return null;
  const edition = parts[0] as TtrEdition;
  if (!TTR_MAPS[edition]) return null;
  const playerIndex = Number(parts[1]);
  const ids = parts[2].split(',').filter(Boolean);
  const ticketMap = new Map(TTR_MAPS[edition].tickets.map((t) => [t.id, t]));
  const tickets = ids.map((id) => ticketMap.get(id)).filter((t): t is TtrTicketDef => Boolean(t));
  return { edition, playerIndex, tickets };
}

export function stepTtrBot(state: TtrState): TtrState {
  if (state.phase === 'finished') return state;

  if (state.phase === 'setup_tickets' || state.phase === 'choose_tickets') {
    const sorted = [...state.pendingTickets].sort((a, b) => a.points - b.points);
    const keepCount = state.phase === 'setup_tickets' ? 2 : 1;
    return keepDestinationTickets(state, sorted.slice(0, keepCount).map((t) => t.id));
  }

  if (state.phase === 'tunnel_confirm' && state.pendingTunnel) {
    const pt = state.pendingTunnel;
    const route = TTR_MAPS[state.edition].routes.find((r) => r.id === pt.routeId);
    if (!route) return resolveTunnelAttempt(state, false);
    const opt = getRoutePaymentOptions(state, state.currentPlayer, route).find((o) => o.color === pt.chosenColor);
    if (!opt) return resolveTunnelAttempt(state, false);
    const p = state.players[state.currentPlayer];
    const spareColor = pt.chosenColor === 'wild' ? 0 : p.hand[pt.chosenColor] - opt.colorUsed;
    const spareWild = p.hand.wild - opt.wildsUsed;
    return resolveTunnelAttempt(state, spareColor + spareWild >= pt.extraNeeded);
  }

  if (state.phase === 'draw_second') {
    const nonWildIdx = state.market.findIndex((c) => c !== 'wild');
    if (nonWildIdx !== -1 && Math.random() < 0.65) {
      return drawMarketCard(state, nonWildIdx);
    }
    return drawDeckCard(state);
  }

  if (state.phase === 'turn') {
    // Prefer claiming the longest available route
    const map = TTR_MAPS[state.edition];
    const claimable = map.routes
      .filter((r) => canClaimRoute(state, state.currentPlayer, r.id))
      .sort((a, b) => b.length - a.length);
    if (claimable.length > 0 && Math.random() < 0.72) {
      return claimRoute(state, claimable[0].id);
    }
    const idx = Math.floor(Math.random() * state.market.length);
    if (state.market[idx] && Math.random() < 0.6) {
      return drawMarketCard(state, idx);
    }
    return drawDeckCard(state);
  }
  return state;
}
