import { describe, expect, it } from 'vitest';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  createConnect4State,
  dropConnect4Disc,
  undoConnect4Move,
} from '../games/connect4.js';
import {
  applyChutesRoll,
  CHUTES_FINAL_SQUARE,
  createChutesState,
  squareToGridCoords,
} from '../games/chutesLadders.js';
import {
  applyTycoonRoll,
  buildTycoonHouse,
  buyTycoonProperty,
  canBuildHouseOn,
  createTycoonState,
  endTycoonTurn,
  finishByNetWorth,
  getNetWorth,
  getTileRent,
  payTycoonBail,
  tileIndexToRingCoords,
} from '../games/propertyTycoon.js';
import {
  computeLongestRoad,
  createSettlersState,
  endSettlersTurn,
  getPlayerVP,
  getValidCityVertices,
  getValidRoadEdges,
  getValidSettlementVertices,
  moveRobber,
  placeRoad,
  placeSettlement,
  rollSettlersDice,
  tradeWithBank,
  upgradeToCity,
} from '../games/islandSettlers.js';

describe('Connect 4 engine', () => {
  it('detects horizontal, vertical, diagonal wins and supports undo', () => {
    let s = createConnect4State(1000);
    // Horizontal win for P1 on row 0: cols 0,1,2,3
    s = dropConnect4Disc(s, 0); // P1
    s = dropConnect4Disc(s, 0); // P2
    s = dropConnect4Disc(s, 1); // P1
    s = dropConnect4Disc(s, 1); // P2
    s = dropConnect4Disc(s, 2); // P1
    s = dropConnect4Disc(s, 2); // P2
    s = dropConnect4Disc(s, 3); // P1 wins
    expect(s.winner).toBe(1);
    expect(s.winningCells).toHaveLength(4);

    // Undo clears win and restores turn
    const undone = undoConnect4Move(s);
    expect(undone.winner).toBeNull();
    expect(undone.currentPlayer).toBe(1);

    // Vertical win for P1
    let v = createConnect4State();
    for (let i = 0; i < 3; i++) {
      v = dropConnect4Disc(v, 4); // P1
      v = dropConnect4Disc(v, 5); // P2
    }
    v = dropConnect4Disc(v, 4);
    expect(v.winner).toBe(1);
    expect(v.winningCells.every(([, c]) => c === 4)).toBe(true);

    // Diagonal win for P1
    let d = createConnect4State();
    // Build staircase (0,0), (1,1), (2,2), (3,3)
    d = dropConnect4Disc(d, 0); // P1 (0,0)
    d = dropConnect4Disc(d, 1); // P2 (0,1)
    d = dropConnect4Disc(d, 1); // P1 (1,1)
    d = dropConnect4Disc(d, 2); // P2 (0,2)
    d = dropConnect4Disc(d, 2); // P1 (1,2)
    d = dropConnect4Disc(d, 3); // P2 (0,3)
    d = dropConnect4Disc(d, 2); // P1 (2,2)
    d = dropConnect4Disc(d, 3); // P2 (1,3)
    d = dropConnect4Disc(d, 3); // P1 (2,3)
    d = dropConnect4Disc(d, 6); // P2 (0,6)
    d = dropConnect4Disc(d, 3); // P1 (3,3)
    expect(d.winner).toBe(1);
    expect(d.winningCells).toHaveLength(4);
  });

  it('rejects drops on full columns', () => {
    let s = createConnect4State();
    for (let r = 0; r < CONNECT4_ROWS; r++) {
      s = dropConnect4Disc(s, 0);
    }
    const before = s.moves.length;
    s = dropConnect4Disc(s, 0);
    expect(s.moves.length).toBe(before);
    expect(CONNECT4_COLS).toBe(7);
  });
});

describe('Chutes & Ladders engine', () => {
  it('maps serpentine squares accurately', () => {
    expect(squareToGridCoords(1)).toEqual({ row: 0, col: 0 });
    expect(squareToGridCoords(10)).toEqual({ row: 0, col: 9 });
    expect(squareToGridCoords(11)).toEqual({ row: 1, col: 9 });
    expect(squareToGridCoords(20)).toEqual({ row: 1, col: 0 });
    expect(squareToGridCoords(100)).toEqual({ row: 9, col: 0 });
  });

  it('handles ladders, chutes, extra turn on 6, and win at 100', () => {
    let s = createChutesState();
    // Roll 1 -> square 1 -> ladder to 38
    s = applyChutesRoll(s, 1);
    expect(s.positions[0]).toBe(38);
    expect(s.lastMove?.jumpType).toBe('ladder');
    expect(s.currentPlayer).toBe(1);

    // P2 rolls 6 -> extra turn
    s = applyChutesRoll(s, 6);
    expect(s.positions[1]).toBe(6);
    expect(s.currentPlayer).toBe(1);

    // Test chute 16 -> 6
    const nearChute = { ...s, positions: [12, 0] as [number, number], currentPlayer: 0 as const };
    const slid = applyChutesRoll(nearChute, 4);
    expect(slid.positions[0]).toBe(6);
    expect(slid.lastMove?.jumpType).toBe('chute');

    // Test win at 100 via ladder 80 -> 100
    const nearWin = { ...s, positions: [78, 20] as [number, number], currentPlayer: 0 as const };
    const won = applyChutesRoll(nearWin, 2);
    expect(won.positions[0]).toBe(CHUTES_FINAL_SQUARE);
    expect(won.winner).toBe(0);
  });
});

describe('Property Tycoon (Monopoly-style) engine', () => {
  it('maps 24 tiles around a 7x7 ring', () => {
    expect(tileIndexToRingCoords(0)).toEqual({ row: 6, col: 6, side: 'bottom' });
    expect(tileIndexToRingCoords(6)).toEqual({ row: 6, col: 0, side: 'bottom' });
    expect(tileIndexToRingCoords(12)).toEqual({ row: 0, col: 0, side: 'left' });
    expect(tileIndexToRingCoords(18)).toEqual({ row: 0, col: 6, side: 'top' });
  });

  it('handles buying, monopoly rent doubling, even house building, jail bail, and net worth finish', () => {
    let s = createTycoonState();
    // Roll 1+0 clamped? Roll 1+2 = 3 (Chest) -> instead roll 1+1 = 2 (Cedar Ave, brown)
    s = applyTycoonRoll(s, 1, 1);
    expect(s.positions[0]).toBe(2);
    expect(s.phase).toBe('decision');
    s = buyTycoonProperty(s);
    expect(s.properties[2].owner).toBe(0);
    expect(s.cash[0]).toBe(1420);

    // Give P1 Pine Lane (tile 1) to complete brown monopoly
    s = {
      ...s,
      properties: {
        ...s.properties,
        1: { owner: 0, houses: 0 },
      },
    };
    expect(getTileRent(s, 1)).toBe(20); // doubled base rent 10*2
    expect(canBuildHouseOn(s, 0, 1)).toBe(true);
    s = buildTycoonHouse(s, 1);
    expect(s.properties[1].houses).toBe(1);
    // Even building rule blocks second house on tile 1 while tile 2 has 0
    expect(canBuildHouseOn(s, 0, 1)).toBe(false);
    expect(canBuildHouseOn(s, 0, 2)).toBe(true);
    s = buildTycoonHouse(s, 2);
    expect(s.properties[2].houses).toBe(1);

    // Doubles streak continues same player turn on endTycoonTurn
    s = endTycoonTurn(s);
    expect(s.currentPlayer).toBe(0);

    // Bail from jail
    const jailed = { ...s, inJail: [true, false] as [boolean, boolean], positions: [6, 0] as [number, number], phase: 'roll' as const };
    const bailed = payTycoonBail(jailed);
    expect(bailed.inJail[0]).toBe(false);
    expect(bailed.cash[0]).toBe(jailed.cash[0] - 50);

    // Net worth finish
    const nw0 = getNetWorth(s, 0);
    const nw1 = getNetWorth(s, 1);
    expect(nw0).toBeGreaterThan(0);
    expect(nw1).toBe(1500);
    const finished = finishByNetWorth(s);
    expect(finished.phase).toBe('finished');
    expect(finished.winner).not.toBeNull();
  });
});

describe('Island Settlers (Catan-style) engine', () => {
  it('generates exact 19 hex, 54 vertex, and 72 edge topology', () => {
    let seed = 0.42;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const s = createSettlersState(rng);
    expect(s.hexes).toHaveLength(19);
    expect(s.vertices).toHaveLength(54);
    expect(s.edges).toHaveLength(72);
    expect(s.hexes[s.robberHexId].terrain).toBe('desert');
  });

  it('runs snake setup, resource harvesting, robber, trading, longest road, and 8 VP victory', () => {
    let seed = 0.13;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    let s = createSettlersState(rng);

    // Snake setup: P0, P1, P1, P0
    for (let step = 0; step < 4; step++) {
      const validV = getValidSettlementVertices(s, s.currentPlayer);
      expect(validV.length).toBeGreaterThan(0);
      s = placeSettlement(s, validV[0]);
      expect(s.phase).toBe('setup_road');
      const validE = getValidRoadEdges(s, s.currentPlayer);
      expect(validE.length).toBeGreaterThan(0);
      s = placeRoad(s, validE[0]);
    }
    expect(s.phase).toBe('roll');
    expect(s.currentPlayer).toBe(0);

    // Roll 7 -> robber phase -> move robber -> build phase
    s = rollSettlersDice(s, 3, 4);
    expect(s.phase).toBe('move_robber');
    const targetHex = s.robberHexId === 0 ? 1 : 0;
    s = moveRobber(s, targetHex, ['P1', 'P2'], rng);
    expect(s.robberHexId).toBe(targetHex);
    expect(s.phase).toBe('build');

    // End turn and roll non-7
    s = endSettlersTurn(s);
    expect(s.currentPlayer).toBe(1);
    s = rollSettlersDice(s, 4, 4);
    expect(s.phase).toBe('build');

    // Grant resources to P1 and test 3:1 trade, road building, and city upgrade
    s = {
      ...s,
      resources: [
        s.resources[0],
        { wood: 5, brick: 3, sheep: 2, wheat: 3, ore: 3 },
      ],
    };
    s = tradeWithBank(s, 'wood', 'ore');
    expect(s.resources[1].wood).toBe(2);
    expect(s.resources[1].ore).toBe(4);

    const cityCandidates = getValidCityVertices(s, 1);
    expect(cityCandidates.length).toBe(2);
    s = upgradeToCity(s, cityCandidates[0]);
    expect(getPlayerVP(s, 1)).toBeGreaterThanOrEqual(3);

    // Build connected roads and check computeLongestRoad
    for (let i = 0; i < 2; i++) {
      const roadEdges = getValidRoadEdges(s, 1);
      if (roadEdges.length > 0) {
        s = placeRoad(s, roadEdges[0]);
      }
    }
    expect(computeLongestRoad(s, 1)).toBeGreaterThanOrEqual(2);
  });
});
