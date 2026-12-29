export type ResourceType = 'wood' | 'brick' | 'sheep' | 'wheat' | 'ore';
export type HexTerrain = ResourceType | 'desert' | 'gold' | 'volcano' | 'sea';
export type SettlerEdition = 'classic' | 'seafarers' | 'volcano' | 'voyage' | 'knights' | 'grand' | 'blitz';
export type SettlerPlayer = number;
export type ResourceHand = Record<ResourceType, number>;

export interface SettlerEditionMeta {
  id: SettlerEdition;
  name: string;
  subtitle: string;
  winVp: number;
  badge: string;
}

export const SETTLER_EDITIONS: Record<SettlerEdition, SettlerEditionMeta> = {
  classic: {
    id: 'classic',
    name: 'Classic Island',
    subtitle: '19-hex island with desert robber & longest road',
    winVp: 8,
    badge: '8 VP',
  },
  seafarers: {
    id: 'seafarers',
    name: 'Gold Archipelago',
    subtitle: '2 Gold River hexes grant your scarcest resource on roll',
    winVp: 9,
    badge: '9 VP · Gold',
  },
  volcano: {
    id: 'volcano',
    name: 'Volcano & Gold Rush',
    subtitle: 'Central Volcano forges +1 Ore & +1 Brick + 2 Gold veins',
    winVp: 10,
    badge: '10 VP · Forge',
  },
  voyage: {
    id: 'voyage',
    name: 'Open Seas',
    subtitle: 'Sail ships to outer gold isles; first landing on each is +1 VP',
    winVp: 10,
    badge: '10 VP · Ships',
  },
  knights: {
    id: 'knights',
    name: 'Knights & Raiders',
    subtitle: 'Train knights before the raiders land, or lose a city',
    winVp: 10,
    badge: '10 VP · Raids',
  },
  grand: {
    id: 'grand',
    name: 'Great Continent',
    subtitle: '37-hex land mass with two deserts, a long game',
    winVp: 12,
    badge: '12 VP · Big',
  },
  blitz: {
    id: 'blitz',
    name: 'Quick Match',
    subtitle: 'Start with 2 of every resource, race to 6',
    winVp: 6,
    badge: '6 VP · Fast',
  },
};

export const KNIGHT_COST: Partial<Record<ResourceType, number>> = { sheep: 1, ore: 1 };
/** Dice rolls per player between raids. */
export const RAID_ROUNDS = 3;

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
  edition: SettlerEdition;
  winVp: number;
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
  /** Extra points: new islands (Open Seas) and repelled raids (Knights). */
  bonusVp: number[];
  knights: number[];
  /** Dice rolls left before raiders land; null when the mode has no raids. */
  raidIn: number | null;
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

function pickScarcestResource(hand: ResourceHand): ResourceType {
  let best: ResourceType = ALL_RESOURCES[0];
  let bestCount = hand[best];
  for (const res of ALL_RESOURCES) {
    if (hand[res] < bestCount) {
      best = res;
      bestCount = hand[res];
    }
  }
  return best;
}

export function createSettlersState(
  rng: () => number = Math.random,
  now = Date.now(),
  playerCount = 2,
  edition: SettlerEdition = 'classic',
): SettlerState {
  const count = Math.max(2, Math.min(4, Math.round(playerCount)));
  const editionMeta = SETTLER_EDITIONS[edition] ?? SETTLER_EDITIONS.classic;
  const radius = edition === 'voyage' || edition === 'grand' ? 3 : 2;
  const coords: Array<[number, number]> = [];
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      coords.push([q, r]);
    }
  }

  // Open Seas: a main island in the west and centre, two outer isles in the east.
  const ringOf = ([q, r]: [number, number]) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  const zone = (c: [number, number]): 'main' | 'isle' | 'sea' => {
    const east = c[0] + c[1] / 2;
    if (ringOf(c) <= 1 || (ringOf(c) === 2 && east <= 0)) return 'main';
    if (ringOf(c) === 3 && east >= 1.5 && c[1] !== 0) return 'isle';
    return 'sea';
  };

  let terrains: HexTerrain[];
  if (edition === 'voyage') {
    const main = shuffleWithRng<HexTerrain>(
      ['wood', 'wood', 'wood', 'brick', 'brick', 'brick', 'sheep', 'sheep', 'sheep', 'wheat', 'wheat', 'ore', 'ore', 'desert'],
      rng,
    );
    const isleCount = coords.filter((c) => zone(c) === 'isle').length;
    const isle = shuffleWithRng<HexTerrain>(
      (['gold', 'gold', 'ore', 'wheat', 'sheep', 'brick', 'wood', 'ore'] as HexTerrain[]).slice(0, isleCount),
      rng,
    );
    terrains = coords.map((c) => (zone(c) === 'main' ? main.pop()! : zone(c) === 'isle' ? isle.pop()! : 'sea'));
  } else if (edition === 'grand') {
    const each = (t: HexTerrain, n: number) => Array<HexTerrain>(n).fill(t);
    terrains = shuffleWithRng<HexTerrain>(
      [...each('wood', 7), ...each('brick', 7), ...each('sheep', 7), ...each('wheat', 7), ...each('ore', 7), ...each('desert', 2)],
      rng,
    );
  } else if (edition === 'seafarers') {
    terrains = shuffleWithRng(
      [
        'wood', 'wood', 'wood',
        'brick', 'brick', 'brick',
        'sheep', 'sheep', 'sheep', 'sheep',
        'wheat', 'wheat', 'wheat', 'wheat',
        'ore', 'ore', 'ore',
        'gold', 'gold',
      ],
      rng,
    );
  } else if (edition === 'volcano') {
    const ringPool = shuffleWithRng<HexTerrain>(
      [
        'wood', 'wood', 'wood',
        'brick', 'brick',
        'sheep', 'sheep', 'sheep',
        'wheat', 'wheat', 'wheat', 'wheat',
        'ore', 'ore', 'ore',
        'gold', 'gold',
        'desert',
      ],
      rng,
    );
    const centerIdx = coords.findIndex(([q, r]) => q === 0 && r === 0);
    let poolIdx = 0;
    terrains = coords.map((_, i) => (i === centerIdx ? 'volcano' : ringPool[poolIdx++]));
  } else {
    terrains = shuffleWithRng(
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
  }

  const standard = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  const numbers = shuffleWithRng(radius === 3 ? [...standard, ...standard] : standard, rng);

  // For volcano edition, ensure the central volcano always receives a hot 6 or 8
  let volcanoForcedNum: number | null = null;
  if (edition === 'volcano') {
    const hotIdx = numbers.findIndex((n) => n === 6 || n === 8);
    if (hotIdx >= 0) {
      volcanoForcedNum = numbers.splice(hotIdx, 1)[0];
    } else {
      volcanoForcedNum = 6;
    }
  }

  let numIdx = 0;
  let robberHexId = 0;
  const hexes: SettlerHex[] = coords.map(([q, r], id) => {
    const { x, z } = axialToPixel(q, r);
    const terrain = terrains[id];
    let number: number | null;
    if (terrain === 'sea') {
      number = null;
    } else if (terrain === 'desert') {
      number = null;
      robberHexId = id;
    } else if (terrain === 'volcano' && volcanoForcedNum !== null) {
      number = volcanoForcedNum;
    } else {
      number = numbers[numIdx++] ?? 8;
    }
    return { id, q, r, x, z, terrain, number };
  });
  if (edition === 'seafarers') {
    robberHexId = Math.max(0, hexes.findIndex((h) => h.number === 2 || h.number === 12));
  }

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
    edition,
    winVp: editionMeta.winVp,
    playerCount: count,
    hexes,
    vertices,
    edges,
    robberHexId,
    resources: Array.from({ length: count }, () =>
      edition === 'blitz' ? { wood: 2, brick: 2, sheep: 2, wheat: 2, ore: 2 } : emptyHand(),
    ),
    bonusVp: Array.from({ length: count }, () => 0),
    knights: Array.from({ length: count }, () => 0),
    raidIn: edition === 'knights' ? count * RAID_ROUNDS : null,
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
  vp += state.bonusVp[player] ?? 0;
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
    if (vp >= state.winVp) {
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
      if (v.adjacentHexIds.every((h) => state.hexes[h].terrain === 'sea')) return false;
      if (isSetup && state.edition === 'voyage' && isOuterIsle(state, v)) return false;
      if (v.adjacentVertexIds.some((nid) => state.vertices[nid].owner !== null)) return false;
      if (isSetup) return true;
      return v.adjacentEdgeIds.some((eid) => state.edges[eid].owner === player);
    })
    .map((v) => v.id);
}

function hexRing(h: SettlerHex): number {
  return Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r));
}

/** A corner on one of the Open Seas outer isles. */
function isOuterIsle(state: SettlerState, v: SettlerVertex): boolean {
  return v.adjacentHexIds.some((id) => {
    const h = state.hexes[id];
    return h.terrain !== 'sea' && hexRing(h) === 3;
  });
}

/** Edges with water on every side carry ships; all others carry roads. */
export function isShipEdge(state: SettlerState, edgeId: number): boolean {
  const e = state.edges[edgeId];
  const shared = state.vertices[e.v1].adjacentHexIds.filter((h) => state.vertices[e.v2].adjacentHexIds.includes(h));
  return shared.length > 0 && shared.every((h) => state.hexes[h].terrain === 'sea');
}

export function getRouteCost(state: SettlerState, edgeId: number): Partial<ResourceHand> {
  return isShipEdge(state, edgeId) ? { wood: 1, sheep: 1 } : BUILD_COSTS.road;
}

export function getValidRoadEdges(state: SettlerState, player: number): number[] {
  const isSetup = state.phase === 'setup_road';
  if (!isSetup && state.phase !== 'build') {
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
      if (!canAfford(state.resources[player], getRouteCost(state, e.id))) return false;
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
        if (terrain === 'desert' || terrain === 'sea') continue;
        if (terrain === 'gold') {
          const picked = pickScarcestResource(resources[player]);
          resources[player][picked] += 1;
          gained.push(`gold→${picked}`);
        } else if (terrain === 'volcano') {
          resources[player].ore += 1;
          resources[player].brick += 1;
          gained.push('volcano→ore+brick');
        } else {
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
  // First landing on an outer isle is worth a bonus point.
  const bonusVp = [...state.bonusVp];
  const placed = state.vertices[vertexId];
  let discoveredIsle = false;
  if (state.edition === 'voyage' && isOuterIsle(state, placed)) {
    const isle = Math.sign(placed.z);
    const already = state.vertices.some((v) => v.owner === player && isOuterIsle(state, v) && Math.sign(v.z) === isle);
    if (!already) {
      bonusVp[player] += 1;
      discoveredIsle = true;
    }
  }
  const buildMsg = discoveredIsle
    ? `${nameOf(playerNames, player)} discovered an outer isle! (+2 VP)`
    : `${nameOf(playerNames, player)} built a settlement! (+1 VP)`;
  return updateVictoryAndRoad(
    {
      ...state,
      bonusVp,
      vertices,
      resources,
      log: [buildMsg, ...log].slice(0, 14),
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

  resources[player] = spend(resources[player], getRouteCost(state, edgeId));
  const routeAction = isShipEdge(state, edgeId) ? 'launched a ship.' : 'built a road.';
  return updateVictoryAndRoad(
    {
      ...state,
      edges,
      resources,
      log: [`${nameOf(playerNames, player)} ${routeAction}`, ...state.log].slice(0, 14),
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

  if (state.raidIn !== null) {
    if (state.raidIn <= 1) {
      const after = resolveRaid(state, playerNames);
      if (after.winner !== null || after.phase === 'finished') {
        return { ...after, raidIn: 0 };
      }
      // Roll the same dice again on the post-raid board.
      return rollSettlersDice({ ...after, raidIn: state.playerCount * RAID_ROUNDS + 1 }, die1, die2, playerNames);
    }
    state = { ...state, raidIn: state.raidIn - 1 };
  }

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
    if (hex.number !== total || hex.id === state.robberHexId || hex.terrain === 'desert' || hex.terrain === 'sea') continue;
    for (const v of state.vertices) {
      if (v.owner === null || !v.adjacentHexIds.includes(hex.id)) continue;
      const amount = v.building === 'city' ? 2 : 1;
      if (hex.terrain === 'gold') {
        for (let k = 0; k < amount; k++) {
          const picked = pickScarcestResource(resources[v.owner]);
          resources[v.owner][picked] += 1;
          harvest[v.owner][picked] += 1;
        }
      } else if (hex.terrain === 'volcano') {
        resources[v.owner].ore += amount;
        resources[v.owner].brick += amount;
        harvest[v.owner].ore += amount;
        harvest[v.owner].brick += amount;
      } else {
        resources[v.owner][hex.terrain] += amount;
        harvest[v.owner][hex.terrain] += amount;
      }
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

export function trainKnight(state: SettlerState, playerNames?: string[]): SettlerState {
  const player = state.currentPlayer;
  if (state.edition !== 'knights' || state.phase !== 'build') return state;
  if (!canAfford(state.resources[player], KNIGHT_COST)) return state;
  const resources = state.resources.map((h, i) => (i === player ? spend(h, KNIGHT_COST) : h));
  const knights = state.knights.map((k, i) => (i === player ? k + 1 : k));
  return {
    ...state,
    resources,
    knights,
    log: [`${nameOf(playerNames, player)} trained a knight (${knights[player]}).`, ...state.log].slice(0, 14),
  };
}

/** Raiders attack with one strength per city; knights defend and are then halved. */
export function resolveRaid(state: SettlerState, playerNames?: string[]): SettlerState {
  const attack = state.vertices.filter((v) => v.building === 'city').length;
  const defence = state.knights.reduce((a, b) => a + b, 0);
  const bonusVp = [...state.bonusVp];
  let vertices = state.vertices;
  let msg = 'Raiders sailed past: there are no cities to plunder.';
  if (attack > 0 && defence >= attack) {
    const best = Math.max(...state.knights);
    const heroes = state.knights.map((k, i) => (k === best ? i : -1)).filter((i) => i >= 0);
    if (heroes.length === 1) {
      bonusVp[heroes[0]] += 1;
      msg = `Raid repelled! ${nameOf(playerNames, heroes[0])} is the Defender (+1 VP).`;
    } else {
      msg = 'Raid repelled! The defenders share the glory.';
    }
  } else if (attack > 0) {
    const exposed = state.knights
      .map((k, i) => ({ k, i }))
      .filter(({ i }) => vertices.some((v) => v.owner === i && v.building === 'city'));
    const weakest = Math.min(...exposed.map((p) => p.k));
    const losers = exposed.filter((p) => p.k === weakest).map((p) => p.i);
    for (const loser of losers) {
      const city = vertices.find((v) => v.owner === loser && v.building === 'city')!;
      vertices = vertices.map((v) => (v.id === city.id ? { ...v, building: 'settlement' as const } : v));
    }
    msg = `Raiders won! ${losers.map((p) => nameOf(playerNames, p)).join(' and ')} lost a city.`;
  }
  return updateVictoryAndRoad(
    {
      ...state,
      vertices,
      bonusVp,
      knights: state.knights.map((k) => Math.floor(k / 2)),
      log: [msg, ...state.log].slice(0, 14),
    },
    playerNames,
  );
}

export function moveRobber(
  state: SettlerState,
  hexId: number,
  playerNames?: string[],
  rng: () => number = Math.random,
): SettlerState {
  if (state.phase !== 'move_robber') return state;
  if (hexId < 0 || hexId >= state.hexes.length || hexId === state.robberHexId) return state;
  if (state.hexes[hexId].terrain === 'sea') return state;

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

function pipWeight(num: number | null): number {
  if (num === null) return 0;
  return Math.max(0, 6 - Math.abs(7 - num));
}

function scoreVertex(state: SettlerState, player: number, vertexId: number): number {
  const v = state.vertices[vertexId];
  let score = 0;
  const seen = new Set<string>();
  for (const hid of v.adjacentHexIds) {
    const h = state.hexes[hid];
    if (h.terrain === 'desert' || h.terrain === 'sea') continue;
    score += pipWeight(h.number);
    if (h.terrain === 'gold') score += 4;
    if (h.terrain === 'volcano') score += 5;
    if (!seen.has(h.terrain)) {
      seen.add(h.terrain);
      score += 2;
    }
  }
  // Reward discovering an untouched outer isle in Open Seas
  if (state.edition === 'voyage' && isOuterIsle(state, v)) {
    const isle = Math.sign(v.z);
    const already = state.vertices.some((ov) => ov.owner === player && isOuterIsle(state, ov) && Math.sign(ov.z) === isle);
    if (!already) score += 12;
  }
  return score;
}

export interface SettlersBotStep {
  next: SettlerState;
  rolledDice?: [number, number];
}

export function stepSettlersBot(
  state: SettlerState,
  playerNames?: string[],
  rng: () => number = Math.random,
): SettlersBotStep {
  if (state.phase === 'finished' || state.winner !== null) return { next: state };
  const p = state.currentPlayer;
  const hand = state.resources[p];

  if (state.phase === 'setup_settlement') {
    const valid = getValidSettlementVertices(state, p);
    if (valid.length === 0) return { next: state };
    const best = valid.reduce((b, vid) => (scoreVertex(state, p, vid) > scoreVertex(state, p, b) ? vid : b), valid[0]);
    return { next: placeSettlement(state, best, playerNames) };
  }

  if (state.phase === 'setup_road') {
    const valid = getValidRoadEdges(state, p);
    if (valid.length === 0) return { next: state };
    const scoreEdge = (eid: number) => {
      const e = state.edges[eid];
      const other = state.vertices[e.v1].owner === p ? e.v2 : e.v1;
      const v = state.vertices[other];
      const seaBonus = state.edition === 'voyage' && isShipEdge(state, eid) ? 3 : 0;
      return scoreVertex(state, p, other) + (v.owner === null ? 2 : 0) + seaBonus;
    };
    const best = valid.reduce((b, eid) => (scoreEdge(eid) > scoreEdge(b) ? eid : b), valid[0]);
    return { next: placeRoad(state, best, playerNames) };
  }

  if (state.phase === 'roll') {
    const d1 = 1 + Math.floor(rng() * 6);
    const d2 = 1 + Math.floor(rng() * 6);
    return { next: rollSettlersDice(state, d1, d2, playerNames), rolledDice: [d1, d2] };
  }

  if (state.phase === 'move_robber') {
    let bestHex = state.hexes.find((h) => h.id !== state.robberHexId && h.terrain !== 'sea')?.id ?? 0;
    let bestScore = -999;
    for (const h of state.hexes) {
      if (h.id === state.robberHexId || h.terrain === 'sea') continue;
      let s = pipWeight(h.number) * 0.5;
      if (h.terrain === 'gold' || h.terrain === 'volcano') s += 2;
      for (const v of state.vertices) {
        if (!v.adjacentHexIds.includes(h.id) || v.owner === null) continue;
        const w = v.building === 'city' ? 6 : 3;
        s += v.owner === p ? -w * 2 : w;
      }
      if (s > bestScore) {
        bestScore = s;
        bestHex = h.id;
      }
    }
    return { next: moveRobber(state, bestHex, playerNames, rng) };
  }

  // Build phase: take one meaningful action per step
  if (state.edition === 'knights' && canAfford(hand, KNIGHT_COST)) {
    const totalCities = state.vertices.filter((v) => v.building === 'city').length;
    const totalKnights = state.knights.reduce((a, b) => a + b, 0);
    const raidSoon = state.raidIn !== null && state.raidIn <= state.playerCount;
    if (totalCities > totalKnights || (raidSoon && state.knights[p] === 0)) {
      return { next: trainKnight(state, playerNames) };
    }
  }

  const cityVerts = getValidCityVertices(state, p);
  if (cityVerts.length > 0) {
    const best = cityVerts.reduce((b, vid) => (scoreVertex(state, p, vid) > scoreVertex(state, p, b) ? vid : b), cityVerts[0]);
    return { next: upgradeToCity(state, best, playerNames) };
  }

  const settleVerts = getValidSettlementVertices(state, p);
  if (settleVerts.length > 0) {
    const best = settleVerts.reduce((b, vid) => (scoreVertex(state, p, vid) > scoreVertex(state, p, b) ? vid : b), settleVerts[0]);
    return { next: placeSettlement(state, best, playerNames) };
  }

  const roadEdges = getValidRoadEdges(state, p);
  const ownedEdges = state.edges.filter((e) => e.owner === p).length;
  const openSettleSpots = state.vertices.filter(
    (v) =>
      v.owner === null &&
      v.adjacentHexIds.some((hid) => state.hexes[hid].terrain !== 'sea') &&
      !v.adjacentVertexIds.some((nid) => state.vertices[nid].owner !== null) &&
      v.adjacentEdgeIds.some((eid) => state.edges[eid].owner === p),
  ).length;
  const maxOtherRoad = Math.max(0, ...state.longestRoadLengths.filter((_, i) => i !== p));
  const wantLongestRoad =
    state.longestRoadOwner !== p && (state.longestRoadLengths[p] ?? 0) >= Math.max(2, maxOtherRoad - 1);

  if (roadEdges.length > 0 && ownedEdges < 12 && (openSettleSpots < 2 || wantLongestRoad || state.edition === 'voyage')) {
    const scoreEdge = (eid: number) => {
      const e = state.edges[eid];
      const v1 = state.vertices[e.v1];
      const v2 = state.vertices[e.v2];
      const target = v1.adjacentEdgeIds.some((id) => state.edges[id].owner === p) ? v2 : v1;
      const canSettleThere =
        target.owner === null &&
        target.adjacentHexIds.some((hid) => state.hexes[hid].terrain !== 'sea') &&
        !target.adjacentVertexIds.some((nid) => state.vertices[nid].owner !== null);
      const seaBonus = state.edition === 'voyage' && isShipEdge(state, eid) ? 5 : 0;
      const isleBonus = state.edition === 'voyage' && isOuterIsle(state, target) ? 10 : 0;
      return (canSettleThere ? 12 : 0) + seaBonus + isleBonus + scoreVertex(state, p, target.id);
    };
    const best = roadEdges.reduce((b, eid) => (scoreEdge(eid) > scoreEdge(b) ? eid : b), roadEdges[0]);
    return { next: placeRoad(state, best, playerNames) };
  }

  // Bank trade 3:1 when holding a surplus (>= 4) and lacking a key resource (< 2)
  const surplus = ALL_RESOURCES.filter((r) => hand[r] >= 4).sort((a, b) => hand[b] - hand[a])[0];
  if (surplus) {
    const need = ALL_RESOURCES.filter((r) => r !== surplus && hand[r] < 2).sort((a, b) => hand[a] - hand[b])[0];
    if (need) {
      return { next: tradeWithBank(state, surplus, need, playerNames) };
    }
  }

  return { next: endSettlersTurn(state) };
}
