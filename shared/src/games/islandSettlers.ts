export type ResourceType = 'wood' | 'brick' | 'sheep' | 'wheat' | 'ore';
export type HexTerrain = ResourceType | 'desert';
export type SettlerPlayer = 0 | 1;
export type ResourceHand = Record<ResourceType, number>;

export const ALL_RESOURCES: ResourceType[] = ['wood', 'brick', 'sheep', 'wheat', 'ore'];

export const SETTLERS_WIN_VP = 8;
export const LONGEST_ROAD_MIN = 4;
export const HEX_SIZE = 1.05;

export const BUILD_COSTS = {
  road: { wood: 1, brick: 1 } as Partial<ResourceHand>,
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 } as Partial<ResourceHand>,
  city: { wheat: 2, ore: 3 } as Partial<ResourceHand>,
};

export interface SettlerHex {
  id: number;
  q: number;
  r: number;
  x: number;
  z: number;
  terrain: HexTerrain;
  number: number | null;
}

export interface SettlerVertex {
  id: number;
  x: number;
  z: number;
  adjacentHexIds: number[];
  adjacentVertexIds: number[];
  adjacentEdgeIds: number[];
  owner: SettlerPlayer | null;
  building: 'settlement' | 'city' | null;
}

export interface SettlerEdge {
  id: number;
  v1: number;
  v2: number;
  x: number;
  z: number;
  angleY: number;
  owner: SettlerPlayer | null;
}

export type SettlerPhase =
  | 'setup_settlement'
  | 'setup_road'
  | 'roll'
  | 'move_robber'
  | 'build'
  | 'finished';

export interface SettlerState {
  hexes: SettlerHex[];
  vertices: SettlerVertex[];
  edges: SettlerEdge[];
  robberHexId: number;
  resources: [ResourceHand, ResourceHand];
  currentPlayer: SettlerPlayer;
  phase: SettlerPhase;
  setupStep: number; // 0..3 for snake draft [0,1,1,0]
  setupLastVertexId: number | null;
  lastDice: [number, number] | null;
  lastHarvest: [ResourceHand, ResourceHand] | null;
  longestRoadOwner: SettlerPlayer | null;
  longestRoadLengths: [number, number];
  winner: SettlerPlayer | null;
  turns: number;
  log: string[];
  startedAt: number;
}

const SETUP_ORDER: SettlerPlayer[] = [0, 1, 1, 0];

function emptyHand(): ResourceHand {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function axialToPixel(q: number, r: number): { x: number; z: number } {
  // Pointy-top hex axial coordinates
  const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
  const z = HEX_SIZE * (3 / 2) * r;
  return { x, z };
}

export function createSettlersState(
  rng: () => number = Math.random,
  now = Date.now(),
): SettlerState {
  const coords: Array<[number, number]> = [];
  for (let q = -2; q <= 2; q++) {
    const r1 = Math.max(-2, -q - 2);
    const r2 = Math.min(2, -q + 2);
    for (let r = r1; r <= r2; r++) {
      coords.push([q, r]);
    }
  }

  const terrains: HexTerrain[] = shuffleWithRng(
    [
      'wood', 'wood', 'wood', 'wood',
      'brick', 'brick', 'brick',
      'sheep', 'sheep', 'sheep', 'sheep',
      'wheat', 'wheat', 'wheat', 'wheat',
      'ore', 'ore', 'ore',
      'desert',
    ],
    rng,
  );

  const numbers = shuffleWithRng(
    [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
    rng,
  );

  let numIdx = 0;
  let robberHexId = 0;
  const hexes: SettlerHex[] = coords.map(([q, r], id) => {
    const { x, z } = axialToPixel(q, r);
    const terrain = terrains[id];
    const number = terrain === 'desert' ? null : numbers[numIdx++];
    if (terrain === 'desert') robberHexId = id;
    return { id, q, r, x, z, terrain, number };
  });

  // Deduplicate 54 vertices and 72 edges across the 19 pointy-top hexes using distance tolerance
  const edgeByKey = new Map<string, SettlerEdge>();
  const vertices: SettlerVertex[] = [];
  const edges: SettlerEdge[] = [];
  const VERTEX_EPS_SQ = 0.1 * 0.1;

  for (const hex of hexes) {
    const cornerIds: number[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = ((60 * i - 30) * Math.PI) / 180;
      const vx = hex.x + HEX_SIZE * Math.cos(angle);
      const vz = hex.z + HEX_SIZE * Math.sin(angle);
      let v = vertices.find((cand) => {
        const dx = cand.x - vx;
        const dz = cand.z - vz;
        return dx * dx + dz * dz < VERTEX_EPS_SQ;
      });
      if (!v) {
        v = {
          id: vertices.length,
          x: vx,
          z: vz,
          adjacentHexIds: [],
          adjacentVertexIds: [],
          adjacentEdgeIds: [],
          owner: null,
          building: null,
        };
        vertices.push(v);
      }
      if (!v.adjacentHexIds.includes(hex.id)) {
        v.adjacentHexIds.push(hex.id);
      }
      cornerIds.push(v.id);
    }

    for (let i = 0; i < 6; i++) {
      const a = cornerIds[i];
      const b = cornerIds[(i + 1) % 6];
      const minV = Math.min(a, b);
      const maxV = Math.max(a, b);
      const eKey = `${minV}-${maxV}`;
      let e = edgeByKey.get(eKey);
      if (!e) {
        const va = vertices[minV];
        const vb = vertices[maxV];
        e = {
          id: edges.length,
          v1: minV,
          v2: maxV,
          x: (va.x + vb.x) / 2,
          z: (va.z + vb.z) / 2,
          angleY: -Math.atan2(vb.z - va.z, vb.x - va.x),
          owner: null,
        };
        edgeByKey.set(eKey, e);
        edges.push(e);

        va.adjacentVertexIds.push(maxV);
        vb.adjacentVertexIds.push(minV);
        va.adjacentEdgeIds.push(e.id);
        vb.adjacentEdgeIds.push(e.id);
      }
    }
  }

  return {
    hexes,
    vertices,
    edges,
    robberHexId,
    resources: [emptyHand(), emptyHand()],
    currentPlayer: SETUP_ORDER[0],
    phase: 'setup_settlement',
    setupStep: 0,
    setupLastVertexId: null,
    lastDice: null,
    lastHarvest: null,
    longestRoadOwner: null,
    longestRoadLengths: [0, 0],
    winner: null,
    turns: 0,
    log: ['Setup: Player 1, tap a glowing spot to place your first settlement!'],
    startedAt: now,
  };
}

export function canAfford(hand: ResourceHand, cost: Partial<ResourceHand>): boolean {
  for (const res of ALL_RESOURCES) {
    if ((hand[res] ?? 0) < (cost[res] ?? 0)) return false;
  }
  return true;
}

function spend(hand: ResourceHand, cost: Partial<ResourceHand>): ResourceHand {
  const next = { ...hand };
  for (const res of ALL_RESOURCES) {
    next[res] = Math.max(0, next[res] - (cost[res] ?? 0));
  }
  return next;
}

export function getPlayerVP(state: SettlerState, player: SettlerPlayer): number {
  let vp = 0;
  for (const v of state.vertices) {
    if (v.owner !== player) continue;
    vp += v.building === 'city' ? 2 : 1;
  }
  if (state.longestRoadOwner === player) {
    vp += 2;
  }
  return vp;
}

export function computeLongestRoad(state: SettlerState, player: SettlerPlayer): number {
  const ownedEdges = state.edges.filter((e) => e.owner === player);
  if (ownedEdges.length === 0) return 0;

  const opp: SettlerPlayer = player === 0 ? 1 : 0;
  const adj = new Map<number, number[]>();
  for (const e of ownedEdges) {
    const a = adj.get(e.v1) ?? [];
    a.push(e.id);
    adj.set(e.v1, a);
    const b = adj.get(e.v2) ?? [];
    b.push(e.id);
    adj.set(e.v2, b);
  }

  let best = 0;
  const used = new Set<number>();

  function dfs(vertexId: number, length: number) {
    if (length > best) best = length;
    const edgeIds = adj.get(vertexId);
    if (!edgeIds) return;
    for (const eid of edgeIds) {
      if (used.has(eid)) continue;
      const edge = state.edges[eid];
      const nextVertex = edge.v1 === vertexId ? edge.v2 : edge.v1;
      // Opponent building breaks road continuity at intermediate vertex
      const blocked = state.vertices[nextVertex].owner === opp;
      used.add(eid);
      if (blocked) {
        if (length + 1 > best) best = length + 1;
      } else {
        dfs(nextVertex, length + 1);
      }
      used.delete(eid);
    }
  }

  for (const vId of adj.keys()) {
    dfs(vId, 0);
  }
  return best;
}

function updateVictoryAndRoad(state: SettlerState, playerNames: [string, string]): SettlerState {
  const len0 = computeLongestRoad(state, 0);
  const len1 = computeLongestRoad(state, 1);
  let longestRoadOwner = state.longestRoadOwner;

  if (len0 >= LONGEST_ROAD_MIN && len0 > len1) {
    longestRoadOwner = 0;
  } else if (len1 >= LONGEST_ROAD_MIN && len1 > len0) {
    longestRoadOwner = 1;
  } else if (len0 < LONGEST_ROAD_MIN && len1 < LONGEST_ROAD_MIN) {
    longestRoadOwner = null;
  }

  const next: SettlerState = {
    ...state,
    longestRoadOwner,
    longestRoadLengths: [len0, len1],
  };

  const vp0 = getPlayerVP(next, 0);
  const vp1 = getPlayerVP(next, 1);
  if (vp0 >= SETTLERS_WIN_VP) {
    return {
      ...next,
      phase: 'finished',
      winner: 0,
      log: [`${playerNames[0]} reached ${vp0} VP and wins the island!`, ...next.log].slice(0, 14),
    };
  }
  if (vp1 >= SETTLERS_WIN_VP) {
    return {
      ...next,
      phase: 'finished',
      winner: 1,
      log: [`${playerNames[1]} reached ${vp1} VP and wins the island!`, ...next.log].slice(0, 14),
    };
  }
  return next;
}

export function getValidSettlementVertices(state: SettlerState, player: SettlerPlayer): number[] {
  const isSetup = state.phase === 'setup_settlement';
  if (!isSetup && (state.phase !== 'build' || !canAfford(state.resources[player], BUILD_COSTS.settlement))) {
    return [];
  }

  return state.vertices
    .filter((v) => {
      if (v.owner !== null) return false;
      // Distance rule: no adjacent vertex may have a building
      if (v.adjacentVertexIds.some((nid) => state.vertices[nid].owner !== null)) return false;
      if (isSetup) return true;
      // Must connect to one of the player's roads
      return v.adjacentEdgeIds.some((eid) => state.edges[eid].owner === player);
    })
    .map((v) => v.id);
}

export function getValidRoadEdges(state: SettlerState, player: SettlerPlayer): number[] {
  const isSetup = state.phase === 'setup_road';
  if (!isSetup && (state.phase !== 'build' || !canAfford(state.resources[player], BUILD_COSTS.road))) {
    return [];
  }

  if (isSetup && state.setupLastVertexId !== null) {
    return state.edges
      .filter(
        (e) =>
          e.owner === null &&
          (e.v1 === state.setupLastVertexId || e.v2 === state.setupLastVertexId),
      )
      .map((e) => e.id);
  }

  return state.edges
    .filter((e) => {
      if (e.owner !== null) return false;
      const v1 = state.vertices[e.v1];
      const v2 = state.vertices[e.v2];
      if (v1.owner === player || v2.owner === player) return true;
      const v1Connects =
        v1.owner === null && v1.adjacentEdgeIds.some((eid) => state.edges[eid].owner === player);
      const v2Connects =
        v2.owner === null && v2.adjacentEdgeIds.some((eid) => state.edges[eid].owner === player);
      return v1Connects || v2Connects;
    })
    .map((e) => e.id);
}

export function getValidCityVertices(state: SettlerState, player: SettlerPlayer): number[] {
  if (state.phase !== 'build' || !canAfford(state.resources[player], BUILD_COSTS.city)) {
    return [];
  }
  return state.vertices
    .filter((v) => v.owner === player && v.building === 'settlement')
    .map((v) => v.id);
}

export function placeSettlement(
  state: SettlerState,
  vertexId: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): SettlerState {
  const player = state.currentPlayer;
  if (!getValidSettlementVertices(state, player).includes(vertexId)) return state;

  const vertices = state.vertices.map((v) =>
    v.id === vertexId ? { ...v, owner: player, building: 'settlement' as const } : v,
  );
  const resources: [ResourceHand, ResourceHand] = [
    { ...state.resources[0] },
    { ...state.resources[1] },
  ];

  let log = state.log;
  if (state.phase === 'setup_settlement') {
    // Second settlement in snake draft grants starting resources
    if (state.setupStep >= 2) {
      const gained: string[] = [];
      for (const hid of vertices[vertexId].adjacentHexIds) {
        const terrain = state.hexes[hid].terrain;
        if (terrain !== 'desert') {
          resources[player][terrain] += 1;
          gained.push(terrain);
        }
      }
      log = [
        `${playerNames[player]} placed 2nd settlement (${gained.join(', ') || 'desert'}). Now place a road.`,
        ...log,
      ].slice(0, 14);
    } else {
      log = [`${playerNames[player]} placed settlement. Now tap an adjacent edge for a road.`, ...log].slice(0, 14);
    }

    return {
      ...state,
      vertices,
      resources,
      phase: 'setup_road',
      setupLastVertexId: vertexId,
      log,
    };
  }

  resources[player] = spend(resources[player], BUILD_COSTS.settlement);
  return updateVictoryAndRoad(
    {
      ...state,
      vertices,
      resources,
      log: [`${playerNames[player]} built a settlement! (+1 VP)`, ...log].slice(0, 14),
    },
    playerNames,
  );
}

export function placeRoad(
  state: SettlerState,
  edgeId: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): SettlerState {
  const player = state.currentPlayer;
  if (!getValidRoadEdges(state, player).includes(edgeId)) return state;

  const edges = state.edges.map((e) => (e.id === edgeId ? { ...e, owner: player } : e));
  const resources: [ResourceHand, ResourceHand] = [
    { ...state.resources[0] },
    { ...state.resources[1] },
  ];

  if (state.phase === 'setup_road') {
    const nextStep = state.setupStep + 1;
    if (nextStep >= SETUP_ORDER.length) {
      return updateVictoryAndRoad(
        {
          ...state,
          edges,
          currentPlayer: 0,
          phase: 'roll',
          setupStep: nextStep,
          setupLastVertexId: null,
          log: [`Setup complete! ${playerNames[0]}, roll the dice!`, ...state.log].slice(0, 14),
        },
        playerNames,
      );
    }
    const nextPlayer = SETUP_ORDER[nextStep];
    return updateVictoryAndRoad(
      {
        ...state,
        edges,
        currentPlayer: nextPlayer,
        phase: 'setup_settlement',
        setupStep: nextStep,
        setupLastVertexId: null,
        log: [`${playerNames[nextPlayer]}, place your next settlement.`, ...state.log].slice(0, 14),
      },
      playerNames,
    );
  }

  resources[player] = spend(resources[player], BUILD_COSTS.road);
  return updateVictoryAndRoad(
    {
      ...state,
      edges,
      resources,
      log: [`${playerNames[player]} built a road.`, ...state.log].slice(0, 14),
    },
    playerNames,
  );
}

export function upgradeToCity(
  state: SettlerState,
  vertexId: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): SettlerState {
  const player = state.currentPlayer;
  if (!getValidCityVertices(state, player).includes(vertexId)) return state;

  const vertices = state.vertices.map((v) =>
    v.id === vertexId ? { ...v, building: 'city' as const } : v,
  );
  const resources: [ResourceHand, ResourceHand] = [
    { ...state.resources[0] },
    { ...state.resources[1] },
  ];
  resources[player] = spend(resources[player], BUILD_COSTS.city);

  return updateVictoryAndRoad(
    {
      ...state,
      vertices,
      resources,
      log: [`${playerNames[player]} upgraded a settlement to a City! (+1 VP)`, ...state.log].slice(0, 14),
    },
    playerNames,
  );
}

export function rollSettlersDice(
  state: SettlerState,
  die1: number,
  die2: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): SettlerState {
  if (state.phase !== 'roll' || state.winner !== null) return state;
  const d1 = Math.max(1, Math.min(6, Math.round(die1)));
  const d2 = Math.max(1, Math.min(6, Math.round(die2)));
  const total = d1 + d2;

  if (total === 7) {
    return {
      ...state,
      lastDice: [d1, d2],
      lastHarvest: null,
      phase: 'move_robber',
      log: [`${playerNames[state.currentPlayer]} rolled 7! Tap any hex tile to move the Robber.`, ...state.log].slice(0, 14),
    };
  }

  const harvest: [ResourceHand, ResourceHand] = [emptyHand(), emptyHand()];
  const resources: [ResourceHand, ResourceHand] = [
    { ...state.resources[0] },
    { ...state.resources[1] },
  ];

  for (const hex of state.hexes) {
    if (hex.number !== total || hex.id === state.robberHexId || hex.terrain === 'desert') continue;
    for (const v of state.vertices) {
      if (v.owner === null || !v.adjacentHexIds.includes(hex.id)) continue;
      const amount = v.building === 'city' ? 2 : 1;
      resources[v.owner][hex.terrain] += amount;
      harvest[v.owner][hex.terrain] += amount;
    }
  }

  const sum0 = Object.values(harvest[0]).reduce((a, b) => a + b, 0);
  const sum1 = Object.values(harvest[1]).reduce((a, b) => a + b, 0);
  const msg =
    sum0 === 0 && sum1 === 0
      ? `Rolled ${d1}+${d2}=${total} — no harvest this turn.`
      : `Rolled ${d1}+${d2}=${total} — ${playerNames[0]} +${sum0}, ${playerNames[1]} +${sum1}.`;

  return {
    ...state,
    resources,
    lastDice: [d1, d2],
    lastHarvest: harvest,
    phase: 'build',
    log: [msg, ...state.log].slice(0, 14),
  };
}

export function moveRobber(
  state: SettlerState,
  hexId: number,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
  rng: () => number = Math.random,
): SettlerState {
  if (state.phase !== 'move_robber') return state;
  if (hexId < 0 || hexId >= state.hexes.length || hexId === state.robberHexId) return state;

  const player = state.currentPlayer;
  const opp: SettlerPlayer = player === 0 ? 1 : 0;
  const resources: [ResourceHand, ResourceHand] = [
    { ...state.resources[0] },
    { ...state.resources[1] },
  ];

  let stealMsg = '';
  const oppAdjacent = state.vertices.some(
    (v) => v.owner === opp && v.adjacentHexIds.includes(hexId),
  );
  if (oppAdjacent) {
    const oppPool: ResourceType[] = [];
    for (const r of ALL_RESOURCES) {
      for (let i = 0; i < resources[opp][r]; i++) oppPool.push(r);
    }
    if (oppPool.length > 0) {
      const stolen = oppPool[Math.floor(rng() * oppPool.length) % oppPool.length];
      resources[opp][stolen] -= 1;
      resources[player][stolen] += 1;
      stealMsg = ` Stole 1 ${stolen} from ${playerNames[opp]}!`;
    }
  }

  return {
    ...state,
    robberHexId: hexId,
    resources,
    phase: 'build',
    log: [`${playerNames[player]} moved the Robber.${stealMsg}`, ...state.log].slice(0, 14),
  };
}

export function tradeWithBank(
  state: SettlerState,
  give: ResourceType,
  receive: ResourceType,
  playerNames: [string, string] = ['Player 1', 'Player 2'],
): SettlerState {
  if (state.phase !== 'build' || give === receive) return state;
  const player = state.currentPlayer;
  if (state.resources[player][give] < 3) return state;

  const resources: [ResourceHand, ResourceHand] = [
    { ...state.resources[0] },
    { ...state.resources[1] },
  ];
  resources[player][give] -= 3;
  resources[player][receive] += 1;

  return {
    ...state,
    resources,
    log: [`${playerNames[player]} traded 3 ${give} for 1 ${receive}.`, ...state.log].slice(0, 14),
  };
}

export function endSettlersTurn(state: SettlerState): SettlerState {
  if (state.phase !== 'build' || state.winner !== null) return state;
  return {
    ...state,
    currentPlayer: state.currentPlayer === 0 ? 1 : 0,
    phase: 'roll',
    lastHarvest: null,
    turns: state.turns + 1,
  };
}
