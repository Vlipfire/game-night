export type ResourceType = 'wood' | 'brick' | 'sheep' | 'wheat' | 'ore';
export type HexTerrain = ResourceType | 'desert';
export type SettlerPlayer = number;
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
  owner: number | null;
  building: 'settlement' | 'city' | null;
}

export interface SettlerEdge {
  id: number;
  v1: number;
  v2: number;
  x: number;
  z: number;
  angleY: number;
  owner: number | null;
}

export type SettlerPhase =
  | 'setup_settlement'
  | 'setup_road'
  | 'roll'
  | 'move_robber'
  | 'build'
  | 'finished';

export interface SettlerState {
  playerCount: number;
  hexes: SettlerHex[];
  vertices: SettlerVertex[];
  edges: SettlerEdge[];
  robberHexId: number;
  resources: ResourceHand[];
  currentPlayer: number;
  phase: SettlerPhase;
  setupStep: number;
  setupOrder: number[];
  setupLastVertexId: number | null;
  lastDice: [number, number] | null;
  lastHarvest: ResourceHand[] | null;
  longestRoadOwner: number | null;
  longestRoadLengths: number[];
  winner: number | null;
  turns: number;
  log: string[];
  startedAt: number;
}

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
  const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
  const z = HEX_SIZE * (3 / 2) * r;
  return { x, z };
}

function buildSnakeOrder(count: number): number[] {
  const forward = Array.from({ length: count }, (_, i) => i);
  const backward = [...forward].reverse();
  return [...forward, ...backward];
}

function nameOf(names: string[] | undefined, idx: number): string {
  return names?.[idx] || `Player ${idx + 1}`;
}

export function createSettlersState(
  rng: () => number = Math.random,
  now = Date.now(),
  playerCount = 2,
): SettlerState {
  const count = Math.max(2, Math.min(4, Math.round(playerCount)));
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

  const setupOrder = buildSnakeOrder(count);

  return {
    playerCount: count,
    hexes,
    vertices,
    edges,
    robberHexId,
    resources: Array.from({ length: count }, () => emptyHand()),
    currentPlayer: setupOrder[0],
    phase: 'setup_settlement',
    setupStep: 0,
    setupOrder,
    setupLastVertexId: null,
    lastDice: null,
    lastHarvest: null,
    longestRoadOwner: null,
    longestRoadLengths: Array.from({ length: count }, () => 0),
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

export function getPlayerVP(state: SettlerState, player: number): number {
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

export function computeLongestRoad(state: SettlerState, player: number): number {
  const ownedEdges = state.edges.filter((e) => e.owner === player);
  if (ownedEdges.length === 0) return 0;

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
      const owner = state.vertices[nextVertex].owner;
      const blocked = owner !== null && owner !== player;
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

function updateVictoryAndRoad(state: SettlerState, playerNames?: string[]): SettlerState {
  const lengths = Array.from({ length: state.playerCount }, (_, p) => computeLongestRoad(state, p));
  let longestRoadOwner = state.longestRoadOwner;
  const maxLen = Math.max(...lengths);

  if (maxLen < LONGEST_ROAD_MIN) {
    longestRoadOwner = null;
  } else {
    const leaders = lengths.map((l, i) => (l === maxLen ? i : -1)).filter((i) => i >= 0);
    if (leaders.length === 1) {
      longestRoadOwner = leaders[0];
    }
  }

  const next: SettlerState = {
    ...state,
    longestRoadOwner,
    longestRoadLengths: lengths,
  };

  for (let p = 0; p < state.playerCount; p++) {
    const vp = getPlayerVP(next, p);
    if (vp >= SETTLERS_WIN_VP) {
      return {
        ...next,
        phase: 'finished',
        winner: p,
        log: [`${nameOf(playerNames, p)} reached ${vp} VP and wins the island!`, ...next.log].slice(0, 14),
      };
    }
  }
  return next;
}

export function getValidSettlementVertices(state: SettlerState, player: number): number[] {
  const isSetup = state.phase === 'setup_settlement';
  if (!isSetup && (state.phase !== 'build' || !canAfford(state.resources[player], BUILD_COSTS.settlement))) {
    return [];
  }

  return state.vertices
    .filter((v) => {
      if (v.owner !== null) return false;
      if (v.adjacentVertexIds.some((nid) => state.vertices[nid].owner !== null)) return false;
      if (isSetup) return true;
      return v.adjacentEdgeIds.some((eid) => state.edges[eid].owner === player);
    })
    .map((v) => v.id);
}

export function getValidRoadEdges(state: SettlerState, player: number): number[] {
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

export function getValidCityVertices(state: SettlerState, player: number): number[] {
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
  playerNames?: string[],
): SettlerState {
  const player = state.currentPlayer;
  if (!getValidSettlementVertices(state, player).includes(vertexId)) return state;

  const vertices = state.vertices.map((v) =>
    v.id === vertexId ? { ...v, owner: player, building: 'settlement' as const } : v,
  );
  const resources = state.resources.map((h) => ({ ...h }));

  let log = state.log;
  if (state.phase === 'setup_settlement') {
    if (state.setupStep >= state.playerCount) {
      const gained: string[] = [];
      for (const hid of vertices[vertexId].adjacentHexIds) {
        const terrain = state.hexes[hid].terrain;
        if (terrain !== 'desert') {
          resources[player][terrain] += 1;
          gained.push(terrain);
        }
      }
      log = [
        `${nameOf(playerNames, player)} placed 2nd settlement (${gained.join(', ') || 'desert'}). Now place a road.`,
        ...log,
      ].slice(0, 14);
    } else {
      log = [`${nameOf(playerNames, player)} placed settlement. Now tap an adjacent edge for a road.`, ...log].slice(0, 14);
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
      log: [`${nameOf(playerNames, player)} built a settlement! (+1 VP)`, ...log].slice(0, 14),
    },
    playerNames,
  );
}

export function placeRoad(
  state: SettlerState,
  edgeId: number,
  playerNames?: string[],
): SettlerState {
  const player = state.currentPlayer;
  if (!getValidRoadEdges(state, player).includes(edgeId)) return state;

  const edges = state.edges.map((e) => (e.id === edgeId ? { ...e, owner: player } : e));
  const resources = state.resources.map((h) => ({ ...h }));

  if (state.phase === 'setup_road') {
    const nextStep = state.setupStep + 1;
    if (nextStep >= state.setupOrder.length) {
      return updateVictoryAndRoad(
        {
          ...state,
          edges,
          currentPlayer: 0,
          phase: 'roll',
          setupStep: nextStep,
          setupLastVertexId: null,
          log: [`Setup complete! ${nameOf(playerNames, 0)}, roll the dice!`, ...state.log].slice(0, 14),
        },
        playerNames,
      );
    }
    const nextPlayer = state.setupOrder[nextStep];
    return updateVictoryAndRoad(
      {
        ...state,
        edges,
        currentPlayer: nextPlayer,
        phase: 'setup_settlement',
        setupStep: nextStep,
        setupLastVertexId: null,
        log: [`${nameOf(playerNames, nextPlayer)}, place your next settlement.`, ...state.log].slice(0, 14),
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
      log: [`${nameOf(playerNames, player)} built a road.`, ...state.log].slice(0, 14),
    },
    playerNames,
  );
}

export function upgradeToCity(
  state: SettlerState,
  vertexId: number,
  playerNames?: string[],
): SettlerState {
  const player = state.currentPlayer;
  if (!getValidCityVertices(state, player).includes(vertexId)) return state;

  const vertices = state.vertices.map((v) =>
    v.id === vertexId ? { ...v, building: 'city' as const } : v,
  );
  const resources = state.resources.map((h) => ({ ...h }));
  resources[player] = spend(resources[player], BUILD_COSTS.city);

  return updateVictoryAndRoad(
    {
      ...state,
      vertices,
      resources,
      log: [`${nameOf(playerNames, player)} upgraded a settlement to a City! (+1 VP)`, ...state.log].slice(0, 14),
    },
    playerNames,
  );
}

export function rollSettlersDice(
  state: SettlerState,
  die1: number,
  die2: number,
  playerNames?: string[],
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
      log: [`${nameOf(playerNames, state.currentPlayer)} rolled 7! Tap any hex tile to move the Robber.`, ...state.log].slice(0, 14),
    };
  }

  const harvest = Array.from({ length: state.playerCount }, () => emptyHand());
  const resources = state.resources.map((h) => ({ ...h }));

  for (const hex of state.hexes) {
    if (hex.number !== total || hex.id === state.robberHexId || hex.terrain === 'desert') continue;
    for (const v of state.vertices) {
      if (v.owner === null || !v.adjacentHexIds.includes(hex.id)) continue;
      const amount = v.building === 'city' ? 2 : 1;
      resources[v.owner][hex.terrain] += amount;
      harvest[v.owner][hex.terrain] += amount;
    }
  }

  const totalGained = harvest.map((h) => Object.values(h).reduce((a, b) => a + b, 0));
  const msg = totalGained.every((n) => n === 0)
    ? `Rolled ${d1}+${d2}=${total} — no harvest this turn.`
    : `Rolled ${d1}+${d2}=${total} — ${totalGained
        .map((n, i) => (n > 0 ? `${nameOf(playerNames, i)} +${n}` : null))
        .filter(Boolean)
        .join(', ')}.`;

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
  playerNames?: string[],
  rng: () => number = Math.random,
): SettlerState {
  if (state.phase !== 'move_robber') return state;
  if (hexId < 0 || hexId >= state.hexes.length || hexId === state.robberHexId) return state;

  const player = state.currentPlayer;
  const resources = state.resources.map((h) => ({ ...h }));

  let stealMsg = '';
  const victims = [
    ...new Set(
      state.vertices
        .filter((v) => v.owner !== null && v.owner !== player && v.adjacentHexIds.includes(hexId))
        .map((v) => v.owner as number),
    ),
  ].filter((p) => ALL_RESOURCES.some((r) => resources[p][r] > 0));

  if (victims.length > 0) {
    const opp = victims[Math.floor(rng() * victims.length) % victims.length];
    const oppPool: ResourceType[] = [];
    for (const r of ALL_RESOURCES) {
      for (let i = 0; i < resources[opp][r]; i++) oppPool.push(r);
    }
    if (oppPool.length > 0) {
      const stolen = oppPool[Math.floor(rng() * oppPool.length) % oppPool.length];
      resources[opp][stolen] -= 1;
      resources[player][stolen] += 1;
      stealMsg = ` Stole 1 ${stolen} from ${nameOf(playerNames, opp)}!`;
    }
  }

  return {
    ...state,
    robberHexId: hexId,
    resources,
    phase: 'build',
    log: [`${nameOf(playerNames, player)} moved the Robber.${stealMsg}`, ...state.log].slice(0, 14),
  };
}

export function tradeWithBank(
  state: SettlerState,
  give: ResourceType,
  receive: ResourceType,
  playerNames?: string[],
): SettlerState {
  if (state.phase !== 'build' || give === receive) return state;
  const player = state.currentPlayer;
  if (state.resources[player][give] < 3) return state;

  const resources = state.resources.map((h) => ({ ...h }));
  resources[player][give] -= 3;
  resources[player][receive] += 1;

  return {
    ...state,
    resources,
    log: [`${nameOf(playerNames, player)} traded 3 ${give} for 1 ${receive}.`, ...state.log].slice(0, 14),
  };
}

export function endSettlersTurn(state: SettlerState): SettlerState {
  if (state.phase !== 'build' || state.winner !== null) return state;
  return {
    ...state,
    currentPlayer: (state.currentPlayer + 1) % state.playerCount,
    phase: 'roll',
    lastHarvest: null,
    turns: state.turns + 1,
  };
}
