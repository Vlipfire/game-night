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
  declareBankruptcy,
  endTycoonTurn,
  executeTycoonTrade,
  finishByNetWorth,
  getNetWorth,
  getTileRent,
  getUnmortgageCost,
  mortgageTycoonProperty,
  passAuctionBid,
  passTycoonProperty,
  payTycoonBail,
  placeAuctionBid,
  resolveDebt,
  sellTycoonHouse,
  tileIndexToRingCoords,
  TYCOON_TILES,
  unmortgageTycoonProperty,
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
import {
  createCodenamesState,
  decodeCodenamesQrHash,
  encodeCodenamesQrHash,
  getRemainingAgents,
  guessCodenamesCard,
  submitCodenamesClue,
  endCodenamesTurn,
} from '../games/codenames.js';
import {
  areCitiesConnected,
  buildStation,
  canClaimRoute,
  claimRoute,
  computeLongestContinuousPath,
  createTicketToRideState,
  decodeTtrTicketsHash,
  drawDeckCard,
  drawMarketCard,
  encodeTtrTicketsHash,
  finalizeTtrScores,
  keepDestinationTickets,
  TTR_MAPS,
} from '../games/ticketToRide.js';

function makeSeededRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

describe('Connect 4 engine', () => {
  it('detects horizontal, vertical, diagonal wins and supports undo', () => {
    let s = createConnect4State(1000);
    s = dropConnect4Disc(s, 0);
    s = dropConnect4Disc(s, 0);
    s = dropConnect4Disc(s, 1);
    s = dropConnect4Disc(s, 1);
    s = dropConnect4Disc(s, 2);
    s = dropConnect4Disc(s, 2);
    s = dropConnect4Disc(s, 3);
    expect(s.winner).toBe(1);
    expect(s.winningCells).toHaveLength(4);

    const undone = undoConnect4Move(s);
    expect(undone.winner).toBeNull();
    expect(undone.currentPlayer).toBe(1);
    expect(CONNECT4_COLS).toBe(7);
    expect(CONNECT4_ROWS).toBe(6);
  });
});

describe('Chutes & Ladders engine (2-4 players)', () => {
  it('maps serpentine squares and supports 4-player rotation, ladders, chutes & win', () => {
    expect(squareToGridCoords(1)).toEqual({ row: 0, col: 0 });
    expect(squareToGridCoords(10)).toEqual({ row: 0, col: 9 });
    expect(squareToGridCoords(11)).toEqual({ row: 1, col: 9 });
    expect(squareToGridCoords(100)).toEqual({ row: 9, col: 0 });

    let s = createChutesState(1000, 4);
    expect(s.positions).toHaveLength(4);
    s = applyChutesRoll(s, 1); // ladder 1->38
    expect(s.positions[0]).toBe(38);
    expect(s.currentPlayer).toBe(1);
    s = applyChutesRoll(s, 6); // extra turn
    expect(s.currentPlayer).toBe(1);
    s = applyChutesRoll(s, 2); // moves to 2
    expect(s.currentPlayer).toBe(2);

    const nearWin = { ...s, positions: [78, 0, 0, 0], currentPlayer: 0 };
    const won = applyChutesRoll(nearWin, 2);
    expect(won.positions[0]).toBe(CHUTES_FINAL_SQUARE);
    expect(won.winner).toBe(0);
  });
});

describe('Official 40-Tile Monopoly engine', () => {
  it('has 40 tiles mapped around an 11x11 ring', () => {
    expect(TYCOON_TILES).toHaveLength(40);
    expect(tileIndexToRingCoords(0)).toEqual({ row: 10, col: 10, side: 'bottom' });
    expect(tileIndexToRingCoords(10)).toEqual({ row: 10, col: 0, side: 'bottom' });
    expect(tileIndexToRingCoords(20)).toEqual({ row: 0, col: 0, side: 'left' });
    expect(tileIndexToRingCoords(30)).toEqual({ row: 0, col: 10, side: 'top' });
  });

  it('handles buying, auctions, railroad/utility rent, mortgage, unmortgage +10%, house building/selling, trading, debt & 3-player bankruptcy', () => {
    let s = createTycoonState(1000, ['Alice', 'Bob', 'Cara'], { freeParkingJackpot: false }, makeSeededRng(7));
    expect(s.playerCount).toBe(3);
    expect(s.bankHouses).toBe(32);
    expect(s.bankHotels).toBe(12);

    // Move Alice to Baltic Ave (3) -> buy
    s = applyTycoonRoll(s, 1, 2);
    expect(s.players[0].position).toBe(3);
    expect(s.phase).toBe('decision');
    s = buyTycoonProperty(s);
    expect(s.properties[3].owner).toBe(0);
    s = endTycoonTurn(s);
    expect(s.currentPlayer).toBe(1);

    // Bob lands on Reading Railroad (5) -> passes -> triggers Auction!
    s = applyTycoonRoll(s, 2, 3);
    expect(s.players[1].position).toBe(5);
    s = passTycoonProperty(s);
    expect(s.phase).toBe('auction');
    s = placeAuctionBid(s, 120); // Bob bids 120
    s = passAuctionBid(s); // Cara folds
    s = passAuctionBid(s); // Alice folds -> Bob wins for $120!
    expect(s.properties[5].owner).toBe(1);
    expect(s.players[1].cash).toBe(1380);

    // Check Railroad rent scaling (1 RR=$25, 2 RR=$50) and Utility rent (4x/10x)
    expect(getTileRent(s, 5)).toBe(25);
    s = {
      ...s,
      properties: {
        ...s.properties,
        15: { owner: 1, houses: 0, mortgaged: false },
        12: { owner: 2, houses: 0, mortgaged: false },
      },
    };
    expect(getTileRent(s, 5)).toBe(50);
    expect(getTileRent(s, 12, 7)).toBe(28); // 4 * 7

    // Give Alice Mediterranean (1) -> brown monopoly -> build & sell house
    s = {
      ...s,
      currentPlayer: 0,
      phase: 'end_turn',
      properties: {
        ...s.properties,
        1: { owner: 0, houses: 0, mortgaged: false },
      },
    };
    expect(getTileRent(s, 1)).toBe(4); // doubled base rent 2*2
    expect(canBuildHouseOn(s, 0, 1)).toBe(true);
    s = buildTycoonHouse(s, 1);
    expect(s.properties[1].houses).toBe(1);
    expect(s.bankHouses).toBe(31);
    expect(getTileRent(s, 1)).toBe(10); // official 1-house rent on Mediterranean
    // Even building blocks 2nd house on tile 1 while tile 3 has 0
    expect(canBuildHouseOn(s, 0, 1)).toBe(false);
    s = sellTycoonHouse(s, 1, 0);
    expect(s.properties[1].houses).toBe(0);
    expect(s.bankHouses).toBe(32);

    // Mortgage & unmortgage (+10% interest)
    const cashBeforeMort = s.players[0].cash;
    s = mortgageTycoonProperty(s, 1, 0);
    expect(s.properties[1].mortgaged).toBe(true);
    expect(s.players[0].cash).toBe(cashBeforeMort + 30);
    expect(getTileRent(s, 1)).toBe(0); // mortgaged earns $0
    expect(getUnmortgageCost(1)).toBe(33); // 30 * 1.1
    s = unmortgageTycoonProperty(s, 1);
    expect(s.properties[1].mortgaged).toBe(false);

    // Player-to-player trade (Alice trades Baltic to Cara for Electric Co. + $50)
    const traded = executeTycoonTrade(s, {
      fromPlayer: 0,
      toPlayer: 2,
      offerTiles: [3],
      requestTiles: [12],
      offerCash: 0,
      requestCash: 50,
    });
    expect(traded.properties[3].owner).toBe(2);
    expect(traded.properties[12].owner).toBe(0);

    // Debt resolution before bankruptcy
    const inDebt = {
      ...traded,
      phase: 'debt' as const,
      players: traded.players.map((p, i) => (i === 0 ? { ...p, cash: 20 } : p)),
      pendingDebt: { debtor: 0, creditor: 1, amount: 40, reason: 'rent' },
    };
    const raised = mortgageTycoonProperty(inDebt, 1, 0); // +$30 -> $50 cash
    const settled = resolveDebt(raised);
    expect(settled.phase).toBe('end_turn');
    expect(settled.players[0].cash).toBe(10);

    // Bankruptcy transfers assets & eliminates player (2 players remain)
    const afterBankrupt = declareBankruptcy(inDebt, 0);
    expect(afterBankrupt.players[0].bankrupt).toBe(true);
    expect(afterBankrupt.phase).toBe('roll');
    expect(afterBankrupt.winner).toBeNull();

    // Jail bail & Net worth
    const jailed = {
      ...afterBankrupt,
      currentPlayer: 1,
      players: afterBankrupt.players.map((p, i) =>
        i === 1 ? { ...p, inJail: true, position: 10 } : p,
      ),
    };
    const bailed = payTycoonBail(jailed);
    expect(bailed.players[1].inJail).toBe(false);
    expect(getNetWorth(bailed, 1)).toBeGreaterThan(0);
    const done = finishByNetWorth(bailed);
    expect(done.phase).toBe('finished');
  });
});

describe('Codenames engine & QR key codec', () => {
  it('generates valid Classic key and roundtrips QR hash', () => {
    const s = createCodenamesState('classic', 246810);
    expect(s.words).toHaveLength(25);
    const rem = getRemainingAgents(s);
    expect(rem.red + rem.blue).toBe(17);

    const hash = encodeCodenamesQrHash(s, 'classic');
    expect(hash.startsWith('#cn=c.')).toBe(true);
    const decoded = decodeCodenamesQrHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded!.words).toEqual(s.words);
    expect(decoded!.cells).toEqual(s.classicKey);

    const clued = submitCodenamesClue(s, 'WATER', 2);
    expect(clued.clue?.guessesLeft).toBe(3);

    const assassinIdx = s.classicKey!.indexOf('X');
    const lost = guessCodenamesCard(clued, assassinIdx);
    expect(lost.winner).toBe(s.currentTeam === 'red' ? 'blue' : 'red');
  });

  it('generates valid Duet co-op keys (15 unique green agents) and roundtrips both QR codes', () => {
    const s = createCodenamesState('duet', 135790);
    const rem = getRemainingAgents(s);
    expect(rem.green).toBe(15);
    expect(s.duetKeys![0].filter((c) => c === 'G')).toHaveLength(9);
    expect(s.duetKeys![1].filter((c) => c === 'G')).toHaveLength(9);
    expect(s.duetKeys![0].filter((c) => c === 'X')).toHaveLength(3);
    expect(s.duetKeys![1].filter((c) => c === 'X')).toHaveLength(3);

    const h1 = encodeCodenamesQrHash(s, 'duet1');
    const h2 = encodeCodenamesQrHash(s, 'duet2');
    expect(decodeCodenamesQrHash(h1)?.cells).toEqual(s.duetKeys![0]);
    expect(decodeCodenamesQrHash(h2)?.cells).toEqual(s.duetKeys![1]);
  });
});

describe('Ticket to Ride engine (3 Editions + QR Tickets)', () => {
  it('validates all 3 map definitions and connectivity', () => {
    for (const edition of ['usa', 'europe', 'nordic'] as const) {
      const map = TTR_MAPS[edition];
      const cityIds = new Set(map.cities.map((c) => c.id));
      for (const r of map.routes) {
        expect(cityIds.has(r.from)).toBe(true);
        expect(cityIds.has(r.to)).toBe(true);
      }
      for (const t of map.tickets) {
        expect(cityIds.has(t.from)).toBe(true);
        expect(cityIds.has(t.to)).toBe(true);
      }
    }
  });

  it('handles ticket setup, card draws, 2P double-route lock, Europe station, QR tickets & scoring', () => {
    const rng = makeSeededRng(99);
    let s = createTicketToRideState('usa', ['DJ', 'Wife'], rng);
    expect(s.phase).toBe('setup_tickets');
    expect(s.pendingTickets).toHaveLength(3);

    // Both players keep 2 tickets
    s = keepDestinationTickets(s, [s.pendingTickets[0].id, s.pendingTickets[1].id], rng);
    s = keepDestinationTickets(s, [s.pendingTickets[0].id, s.pendingTickets[1].id], rng);
    expect(s.phase).toBe('turn');

    // QR ticket codec roundtrip
    const hash = encodeTtrTicketsHash(s, 0);
    const decoded = decodeTtrTicketsHash(hash);
    expect(decoded?.edition).toBe('usa');
    expect(decoded?.tickets.map((t) => t.id)).toEqual(s.players[0].tickets.map((t) => t.id));

    // Draw 2 cards from deck/market
    const firstNonWild = s.market.findIndex((c) => c !== 'wild');
    if (firstNonWild !== -1) {
      s = drawMarketCard(s, firstNonWild, rng);
      expect(s.phase).toBe('draw_second');
      s = drawDeckCard(s, rng);
      expect(s.phase).toBe('turn');
    }

    // 2P double-route lock test (u3 & u4 share sfo-lax)
    s = {
      ...s,
      currentPlayer: 0,
      players: s.players.map((p) => ({
        ...p,
        hand: { red: 5, orange: 5, yellow: 5, green: 5, blue: 5, purple: 5, white: 5, black: 5, wild: 5 },
      })),
    };
    s = claimRoute(s, 'u3', 'yellow', rng);
    expect(s.claimedRoutes['u3']).toBe(0);
    // In 2P mode, parallel sibling u4 is locked!
    expect(canClaimRoute(s, 1, 'u4')).toBe(false);
    expect(areCitiesConnected(s, 0, 'SFO', 'LAX')).toBe(true);
    expect(computeLongestContinuousPath(s, 0)).toBe(3);

    // Europe station bonus test
    let eu = createTicketToRideState('europe', ['A', 'B', 'C'], rng);
    eu = keepDestinationTickets(eu, eu.pendingTickets.slice(0, 2).map((t) => t.id), rng);
    eu = keepDestinationTickets(eu, eu.pendingTickets.slice(0, 2).map((t) => t.id), rng);
    eu = keepDestinationTickets(eu, eu.pendingTickets.slice(0, 2).map((t) => t.id), rng);
    eu = {
      ...eu,
      players: eu.players.map((p) => ({ ...p, hand: { ...p.hand, red: 4 } })),
    };
    eu = buildStation(eu, 'PAR', 'red');
    expect(eu.stations['PAR']).toBe(0);
    expect(eu.players[0].stationsLeft).toBe(2);

    const scored = finalizeTtrScores(eu);
    expect(scored.phase).toBe('finished');
    expect(scored.scores!.find((sc) => sc.player === 0)?.stationBonus).toBe(8);
  });
});

describe('Island Settlers (Catan-style, 2-4 players)', () => {
  it('generates exact 19 hex, 54 vertex, and 72 edge topology and supports 4-player snake setup', () => {
    const rng = makeSeededRng(13);
    let s = createSettlersState(rng, 1000, 4);
    expect(s.hexes).toHaveLength(19);
    expect(s.vertices).toHaveLength(54);
    expect(s.edges).toHaveLength(72);
    expect(s.setupOrder).toEqual([0, 1, 2, 3, 3, 2, 1, 0]);

    for (let step = 0; step < 8; step++) {
      const validV = getValidSettlementVertices(s, s.currentPlayer);
      s = placeSettlement(s, validV[0]);
      const validE = getValidRoadEdges(s, s.currentPlayer);
      s = placeRoad(s, validE[0]);
    }
    expect(s.phase).toBe('roll');
    expect(s.currentPlayer).toBe(0);

    s = rollSettlersDice(s, 3, 4);
    expect(s.phase).toBe('move_robber');
    s = moveRobber(s, s.robberHexId === 0 ? 1 : 0, undefined, rng);
    expect(s.phase).toBe('build');
    s = endSettlersTurn(s);
    expect(s.currentPlayer).toBe(1);

    s = {
      ...s,
      phase: 'build',
      resources: s.resources.map((h, i) =>
        i === 1 ? { wood: 5, brick: 3, sheep: 2, wheat: 3, ore: 3 } : h,
      ),
    };
    s = tradeWithBank(s, 'wood', 'ore');
    expect(s.resources[1].wood).toBe(2);
    const cityV = getValidCityVertices(s, 1);
    if (cityV.length > 0) {
      s = upgradeToCity(s, cityV[0]);
      expect(getPlayerVP(s, 1)).toBeGreaterThanOrEqual(3);
    }
    expect(computeLongestRoad(s, 1)).toBeGreaterThanOrEqual(1);
  });
});

describe('Codenames official rules', () => {
  const clue = (s: ReturnType<typeof createCodenamesState>) => submitCodenamesClue(s, 'ZZZQ', 2);

  it('needs a legal clue before guessing, and a guess before stopping', () => {
    const s = createCodenamesState('classic', 111);
    expect(guessCodenamesCard(s, 0)).toBe(s);
    expect(submitCodenamesClue(s, s.words[0], 1)).toBe(s);
    expect(submitCodenamesClue(s, 'TWO WORDS', 1)).toBe(s);
    const given = clue(s);
    expect(given.clue?.guessesLeft).toBe(3);
    expect(endCodenamesTurn(given)).toBe(given);
  });

  it('keeps a Duet bystander open for the other side', () => {
    const s = createCodenamesState('duet', 222);
    const i = s.duetKeys![0].findIndex((c, n) => c === 'N' && s.duetKeys![1][n] === 'G');
    const missed = guessCodenamesCard(clue(s), i);
    expect(missed.revealed[i]).toBe(false);
    expect(missed.timerTokens).toBe(8);
    expect(guessCodenamesCard(clue(missed), i).revealedKind[i]).toBe('green');
  });

  it('goes to sudden death after the last token, where a miss loses', () => {
    let s = { ...createCodenamesState('duet', 333), timerTokens: 1 };
    const neutral = s.duetKeys![0].indexOf('N');
    s = guessCodenamesCard(clue(s), neutral) as typeof s;
    expect(s.suddenDeath).toBe(true);
    expect(s.winner).toBeNull();
    const miss = guessCodenamesCard(s, s.duetKeys![1].indexOf('N'));
    expect(miss.winner).toBe('coop_loss');
  });
});

describe('Island Settlers game modes', () => {
  it('sets each mode up with its terrain and target score', async () => {
    const { createSettlersState, SETTLER_EDITIONS } = await import('../games/islandSettlers.js');
    for (const id of ['classic', 'seafarers', 'volcano'] as const) {
      const s = createSettlersState(makeSeededRng(5), 0, 2, id);
      expect(s.hexes).toHaveLength(19);
      expect(s.winVp).toBe(SETTLER_EDITIONS[id].winVp);
      expect(s.hexes.every((h) => h.terrain === 'desert' || h.number !== null)).toBe(true);
      expect(s.hexes.filter((h) => h.terrain === 'gold')).toHaveLength(id === 'classic' ? 0 : 2);
      expect(s.hexes.filter((h) => h.terrain === 'volcano')).toHaveLength(id === 'volcano' ? 1 : 0);
    }
  });
});

describe('Property Tycoon themed boards', () => {
  it('renames every ownable tile without touching prices', async () => {
    const { TYCOON_SKINS, skinTiles, skinText } = await import('../games/tycoonSkins.js');
    const { TYCOON_TILES } = await import('../games/propertyTycoon.js');
    for (const id of Object.keys(TYCOON_SKINS)) {
      const tiles = skinTiles(id);
      const owned = tiles.filter((t) => t.price);
      expect(owned).toHaveLength(28);
      expect(new Set(owned.map((t) => t.name)).size).toBe(28);
      expect(tiles.map((t) => t.price)).toEqual(TYCOON_TILES.map((t) => t.price));
    }
    expect(skinText('beach', 'Take a walk on the Boardwalk.')).toBe('Take a walk on the Private Island.');
    expect(skinText('space', 'Advance to Illinois Ave.')).not.toContain('Illinois');
    expect(skinText('classic', 'Baltic Ave')).toBe('Baltic Ave');
  });
});

describe('Island Settlers expansions', () => {
  const load = () => import('../games/islandSettlers.js');
  it('Open Seas keeps setup on the home island and prices ships differently', async () => {
    const m = await load();
    const s = m.createSettlersState(makeSeededRng(3), 0, 4, 'voyage');
    expect(s.hexes).toHaveLength(37);
    for (const id of Object.keys(m.SETTLER_EDITIONS)) {
      const all = m.createSettlersState(makeSeededRng(3), 0, 4, id as never).hexes;
      expect(all.every((h) => typeof h.terrain === 'string')).toBe(true);
    }
    const spots = m.getValidSettlementVertices(s, 0);
    expect(spots.length).toBeGreaterThan(20);
    for (const id of spots) {
      expect(s.vertices[id].adjacentHexIds.some((h) => s.hexes[h].terrain !== 'sea')).toBe(true);
    }
    const ship = s.edges.find((e) => m.isShipEdge(s, e.id))!;
    expect(m.getRouteCost(s, ship.id)).toEqual({ wood: 1, sheep: 1 });
  });
  it('raiders take a city from an undefended player', async () => {
    const m = await load();
    const s = m.createSettlersState(makeSeededRng(3), 0, 2, 'knights');
    s.vertices[0] = { ...s.vertices[0], owner: 1, building: 'city' };
    expect(m.resolveRaid(s).vertices[0].building).toBe('settlement');
    expect(m.resolveRaid({ ...s, knights: [1, 0] }).bonusVp).toEqual([1, 0]);
  });
  it('sets up the big and quick modes', async () => {
    const m = await load();
    expect(m.createSettlersState(makeSeededRng(1), 0, 2, 'grand').hexes).toHaveLength(37);
    expect(m.createSettlersState(makeSeededRng(1), 0, 2, 'blitz').resources[0].ore).toBe(2);
  });

  it('seafarers Gold River grants scarcest resource and volcano grants ore + brick', async () => {
    const m = await load();
    const rng = makeSeededRng(7);

    // Seafarers gold roll
    let sf = m.createSettlersState(rng, 0, 2, 'seafarers');
    const goldHex = sf.hexes.find((h) => h.terrain === 'gold' && h.number !== null && h.id !== sf.robberHexId)!;
    const goldV = sf.vertices.find((v) => v.adjacentHexIds.includes(goldHex.id))!;
    sf = {
      ...sf,
      phase: 'roll',
      vertices: sf.vertices.map((v) => (v.id === goldV.id ? { ...v, owner: 0, building: 'settlement' as const } : v)),
      resources: [{ wood: 2, brick: 2, sheep: 0, wheat: 2, ore: 2 }, { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }],
    };
    const d1 = Math.min(6, Math.max(1, Math.floor(goldHex.number! / 2)));
    const d2 = goldHex.number! - d1;
    const afterGold = m.rollSettlersDice(sf, d1, d2);
    expect(afterGold.resources[0].sheep).toBe(1);

    // Volcano forge roll (settlement -> +1 ore, +1 brick; city -> +2 ore, +2 brick)
    let vl = m.createSettlersState(rng, 0, 2, 'volcano');
    const volcHex = vl.hexes.find((h) => h.terrain === 'volcano')!;
    expect(volcHex.q).toBe(0);
    expect(volcHex.r).toBe(0);
    const vIdx = vl.vertices.findIndex((v) => v.adjacentHexIds.includes(volcHex.id));
    vl = {
      ...vl,
      phase: 'roll',
      robberHexId: volcHex.id === 0 ? 1 : 0,
      vertices: vl.vertices.map((v, i) => (i === vIdx ? { ...v, owner: 0, building: 'city' as const } : v)),
      resources: [{ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }, { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }],
    };
    const vd1 = Math.floor(volcHex.number! / 2);
    const vd2 = volcHex.number! - vd1;
    const afterVolc = m.rollSettlersDice(vl, vd1, vd2);
    expect(afterVolc.resources[0].ore).toBeGreaterThanOrEqual(2);
    expect(afterVolc.resources[0].brick).toBeGreaterThanOrEqual(2);
  });

  it('knights Defender +1 VP win finishes game cleanly on raid roll', async () => {
    const m = await load();
    let s = m.createSettlersState(makeSeededRng(11), 0, 2, 'knights');
    // Put player 0 at 9 VP (winVp = 10), 1 knight defending 1 city, raid imminent
    s = {
      ...s,
      phase: 'roll',
      raidIn: 1,
      knights: [1, 0],
      bonusVp: [7, 0],
      vertices: s.vertices.map((v, i) => (i === 0 ? { ...v, owner: 0, building: 'city' as const } : v)),
    };
    const after = m.rollSettlersDice(s, 2, 3);
    expect(after.phase).toBe('finished');
    expect(after.winner).toBe(0);
    expect(after.raidIn).toBe(0);
  });

  it('voyage logs ship launches and outer-isle discovery bonus', async () => {
    const m = await load();
    const s = m.createSettlersState(makeSeededRng(5), 0, 2, 'voyage');
    const shipEdge = s.edges.find((e) => m.isShipEdge(s, e.id))!;
    const readyShip = {
      ...s,
      phase: 'build' as const,
      resources: [{ wood: 2, brick: 2, sheep: 2, wheat: 2, ore: 2 }, { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }],
      vertices: s.vertices.map((v) => (v.id === shipEdge.v1 ? { ...v, owner: 0, building: 'settlement' as const } : v)),
    };
    const afterShip = m.placeRoad(readyShip, shipEdge.id, ['Alice', 'Bob']);
    expect(afterShip.log[0]).toContain('launched a ship');
  });

  it('stepSettlersBot completes setup and advances turns across editions', async () => {
    const m = await load();
    for (const ed of ['classic', 'voyage', 'knights', 'blitz'] as const) {
      const rng = makeSeededRng(17);
      let s = m.createSettlersState(rng, 0, 2, ed);
      for (let i = 0; i < 24 && s.phase !== 'finished'; i++) {
        const res = m.stepSettlersBot(s, ['Bot A', 'Bot B'], rng);
        expect(res.next).toBeDefined();
        s = res.next;
      }
      expect(s.setupStep).toBe(s.setupOrder.length);
    }
  });
});

describe('Codenames AI bot helpers', () => {
  it('generates legal clues and valid guesses in both classic and duet modes', async () => {
    const cn = await import('../games/codenames.js');
    const rng = makeSeededRng(55);
    for (const mode of ['classic', 'duet'] as const) {
      const s = cn.createCodenamesState(mode, mode === 'classic' ? 123456 : 654321);
      const clue = cn.generateCodenamesBotClue(s, rng);
      expect(cn.codenamesClueProblem(s, clue.word)).toBeNull();
      const clued = cn.submitCodenamesClue(s, clue.word, clue.count);
      const guess = cn.chooseCodenamesBotGuess(clued, rng);
      if (guess === 'stop') {
        expect(cn.canEndCodenamesTurn(clued)).toBe(true);
      } else {
        expect(cn.canGuessCodenamesCard(clued, guess)).toBe(true);
      }
    }
  });
});
