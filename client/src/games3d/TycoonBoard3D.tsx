import {
  ArrowLeftRight,
  Building2,
  Dices,
  Flag,
  Gavel,
  Home,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ArcadePlayer } from '@shared/games/players';
import {
  applyTycoonRoll,
  buildTycoonHouse,
  buyTycoonProperty,
  canBuildHouseOn,
  canMortgageTile,
  canSellHouseOn,
  canUnmortgageTile,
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
  stepTycoonBot,
  tileIndexToRingCoords,
  TYCOON_BAIL,
  TYCOON_BOARD_SIZE,
  TYCOON_TILES,
  unmortgageTycoonProperty,
  useJailFreeCard,
  type TycoonOptions,
  type TycoonState,
} from '@shared/games/propertyTycoon';
import { ChanceChestBanner, TitleDeedCard } from '../components/TabletopCards';
import type { ArcadeGameResult } from './Connect4Board3D';
import {
  applyCrispTexture,
  attachOrbitController,
  create3DDieMesh,
  createSparkleSystem,
  createTabletopScene,
  createTycoonTileTexture,
  type StudioTheme,
  getDieEulerForValue,
  type CameraPreset,
  type OrbitController,
} from './sceneUtils';
import { sfx } from './soundFx';
import { addDioramas } from './tycoonDiorama';
import { cottageGeometry, paintedMaterial } from './miniatures';
import { addThemeScenery, paintCenterScene } from './tycoonScenery';
import { TYCOON_SKINS, isTycoonSkin, skinText, skinTiles } from '@shared/games/tycoonSkins';
import type { TycoonTheme } from './gameThemes';

interface TycoonBoard3DProps {
  players: ArcadePlayer[];
  options: TycoonOptions;
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
  theme?: TycoonTheme;
}

const CELL = 1.02;
const RING_SPAN = 11 * CELL;

function tileWorldPos(index: number, playerIndex = -1, y = 0.2): THREE.Vector3 {
  const { row, col } = tileIndexToRingCoords(index);
  let ox = 0;
  let oz = 0;
  if (playerIndex >= 0) {
    const offsets: Array<[number, number]> = [
      [-0.2, -0.2],
      [0.2, -0.2],
      [-0.2, 0.2],
      [0.2, 0.2],
    ];
    [ox, oz] = offsets[playerIndex % 4];
  }
  const x = (col - 5) * CELL + ox;
  const z = (row - 5) * CELL + oz;
  return new THREE.Vector3(x, y, z);
}

const BOARD_LOOKS: Record<TycoonTheme, {
  studio: StudioTheme;
  frame: string;
  felt: [string, string];
  edge: string;
  gold: string;
  banner: string;
  paper: [string, string];
}> = {
  classic: { studio: 'walnut', frame: '#3b2114', felt: ['#c8e0c7', '#9ab99a'], edge: '#1f3d28', gold: '#b48731', banner: '#b91c1c', paper: ['#fdf9ef', '#efe4cd'] },
  gatsby: { studio: 'noir', frame: '#141418', felt: ['#3a3a46', '#17171d'], edge: '#08080a', gold: '#eab308', banner: '#111114', paper: ['#fbf3d5', '#e8d9a8'] },
  coastal: { studio: 'coastal', frame: '#d8c3a0', felt: ['#bfe6f5', '#5fb0d6'], edge: '#0c4a6e', gold: '#f8fafc', banner: '#0369a1', paper: ['#ffffff', '#e2f0f8'] },
  cyber: { studio: 'cyber', frame: '#0d1324', felt: ['#1e2a55', '#0b1026'], edge: '#22d3ee', gold: '#a855f7', banner: '#7c3aed', paper: ['#e6fbff', '#bfe3f5'] },
  beach: { studio: 'coastal', frame: '#c99a5b', felt: ['#ffe9b8', '#e9c37a'], edge: '#0e7490', gold: '#ffffff', banner: '#f2673c', paper: ['#fffaf0', '#fbe9c6'] },
  ski: { studio: 'walnut', frame: '#6b4a32', felt: ['#ffffff', '#c6ddf2'], edge: '#1e4e79', gold: '#7fb2dd', banner: '#b03a2e', paper: ['#ffffff', '#e4eff9'] },
  dogs: { studio: 'walnut', frame: '#8a5a33', felt: ['#a9d65c', '#5d9a32'], edge: '#4a2f1b', gold: '#ffd166', banner: '#a1522d', paper: ['#fffdf4', '#f6e9c9'] },
  space: { studio: 'cyber', frame: '#1a1d33', felt: ['#2a2560', '#07081a'], edge: '#7c5cff', gold: '#ffb347', banner: '#3b2a8c', paper: ['#eef0ff', '#c9cdf0'] },
};

function createCenterBoardTexture(look: (typeof BOARD_LOOKS)[TycoonTheme], theme: TycoonTheme): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Classic mint-baize parchment gradient
  const g = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.68);
  g.addColorStop(0, look.felt[0]);
  g.addColorStop(1, look.felt[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Ornate double gold filigree border
  ctx.strokeStyle = look.edge;
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, size - 48, size - 48);
  ctx.strokeStyle = look.gold;
  ctx.lineWidth = 5;
  ctx.strokeRect(42, 42, size - 84, size - 84);

  paintCenterScene(ctx, size, theme);

  // Card slot outlines aligned with 3D Chance & Chest deck stacks
  ctx.save();
  ctx.translate(296, 296);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 6;
  ctx.strokeRect(-126, -80, 252, 160);
  ctx.fillStyle = 'rgba(2,132,199,0.12)';
  ctx.fillRect(-126, -80, 252, 160);
  ctx.restore();

  ctx.save();
  ctx.translate(728, 728);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = '#c2410c';
  ctx.lineWidth = 6;
  ctx.strokeRect(-126, -80, 252, 160);
  ctx.fillStyle = 'rgba(234,88,12,0.12)';
  ctx.fillRect(-126, -80, 252, 160);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(title: string, bg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 200;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 200);
  ctx.strokeStyle = '#e9c987';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 976, 152);
  ctx.fillStyle = '#f6e7c4';
  ctx.font = '900 100px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 106, 900);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDeckTopTexture(title: string, bg: string, accent: string, symbol: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = accent;
  ctx.font = '900 66px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 128, 66, 220);
  ctx.font = '800 22px sans-serif';
  ctx.fillText(title, 128, 124, 220);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHouseModel(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function createToken(player: ArcadePlayer): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: player.colorHex,
    roughness: 0.3,
    metalness: 0.1,
    clearcoat: 0.85,
  });
  const pewter = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c9c4ba').lerp(new THREE.Color(player.colorHex), 0.12),
    metalness: 1,
    roughness: 0.3,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.09, 20), mat);
  base.position.y = 0.045;
  base.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.022, 8, 24),
    new THREE.MeshStandardMaterial({ color: player.colorHex, emissive: player.colorHex, emissiveIntensity: 0.6 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  g.add(base, ring);

  if (player.index % 4 === 0) {
    // Classic Top Hat
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.3, 18), pewter);
    mid.position.y = 0.22;
    mid.castShadow = true;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.045, 18), pewter);
    brim.position.y = 0.11;
    g.add(mid, brim);
  } else if (player.index % 4 === 1) {
    // Faceted Royal Gem
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), pewter);
    gem.position.y = 0.3;
    gem.castShadow = true;
    g.add(gem);
  } else if (player.index % 4 === 2) {
    // Miniature Yacht
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.32), pewter);
    hull.position.y = 0.14;
    hull.castShadow = true;
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 3), pewter);
    sail.position.y = 0.32;
    sail.castShadow = true;
    g.add(hull, sail);
  } else {
    // Vintage Racer
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.32), pewter);
    body.position.y = 0.15;
    body.castShadow = true;
    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), pewter);
    cab.position.set(0, 0.22, -0.02);
    g.add(body, cab);
  }
  return g;
}

export function TycoonBoard3D({
  players,
  options,
  cameraPreset,
  onFinish,
  resetToken,
  theme = 'classic',
}: TycoonBoard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tiles = useMemo(() => skinTiles(theme), [theme]);
  const playerNames = useMemo(() => players.map((p) => p.name), [players]);

  const [state, setState] = useState<TycoonState>(() =>
    createTycoonState(Date.now(), playerNames, options),
  );
  const [manageOpen, setManageOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [inspectedTile, setInspectedTile] = useState<number | null>(null);
  const [bidAmount, setBidAmount] = useState(20);
  const [tradeTarget, setTradeTarget] = useState<number>(1);
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);
  const [offerCash, setOfferCash] = useState('0');
  const [requestCash, setRequestCash] = useState('0');
  const [animating, setAnimating] = useState(false);

  const stateRef = useRef(state);
  const orbitRef = useRef<OrbitController | null>(null);
  const finishedReportedRef = useRef(false);
  const sceneApiRef = useRef<{
    syncBuildings: (next: TycoonState) => void;
    animateMove: (next: TycoonState, player: number, from: number, dice: [number, number]) => void;
    resetVisuals: (next: TycoonState) => void;
  } | null>(null);

  stateRef.current = state;

  useEffect(() => {
    const fresh = createTycoonState(Date.now(), playerNames, options);
    finishedReportedRef.current = false;
    setState(fresh);
    setManageOpen(false);
    setTradeOpen(false);
    setInspectedTile(null);
    setAnimating(false);
    sceneApiRef.current?.resetVisuals(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken, options.freeParkingJackpot, options.speedDeal]);

  useEffect(() => {
    if (state.phase !== 'finished' || state.winner === null || finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    sfx.victory();
    const mins = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));
    onFinish({
      gameTitle: 'Property Tycoon (Monopoly)',
      outcome: state.winner === 'draw' ? 'tie' : state.winner === 0 ? 'player1' : 'player2',
      scorePlayer1: getNetWorth(state, 0),
      scorePlayer2: getNetWorth(state, 1),
      durationMinutes: mins,
      note: state.winReason ?? 'Official 40-tile Monopoly match!',
    });
  }, [state, onFinish]);

  // Keep bid input ahead of current high bid
  useEffect(() => {
    if (state.auction) {
      setBidAmount(Math.max(10, state.auction.highBid + 20));
    }
  }, [state.auction]);

  // CPU Bot automation
  const botActorIndex =
    state.phase === 'auction' && state.auction
      ? state.auction.activeBidders[state.auction.currentBidderPos]
      : state.phase === 'debt' && state.pendingDebt
        ? state.pendingDebt.debtor
        : state.currentPlayer;
  const isBotActor = state.phase !== 'finished' && Boolean(players[botActorIndex]?.isBot);

  useEffect(() => {
    if (!isBotActor || animating) return;
    const timer = window.setTimeout(() => {
      setState((cur) => {
        const prevPos = cur.players[cur.currentPlayer]?.position ?? 0;
        const next = stepTycoonBot(cur);
        if (next.phase !== cur.phase && cur.phase === 'roll' && next.lastDice) {
          sceneApiRef.current?.animateMove(next, cur.currentPlayer, prevPos, next.lastDice);
        }
        sceneApiRef.current?.syncBuildings(next);
        return next;
      });
    }, 620);
    return () => window.clearTimeout(timer);
  }, [state, isBotActor, animating]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.14, radius: 16.6, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.8, radius: 15, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI, phi: 0.8, radius: 15, target: new THREE.Vector3(0, 0, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0.45, phi: 0.76, radius: 17.8, target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset]);

  useEffect(() => {
    sceneApiRef.current?.syncBuildings(state);
  }, [state]);

  function handleRoll() {
    const cur = stateRef.current;
    if (cur.phase !== 'roll' || animating) return;
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    const from = cur.players[cur.currentPlayer].position;
    const next = applyTycoonRoll(cur, d1, d2);
    setAnimating(true);
    sfx.dice();
    setState(next);
    sceneApiRef.current?.animateMove(next, cur.currentPlayer, from, [d1, d2]);
    window.setTimeout(() => setAnimating(false), 780);
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const look = BOARD_LOOKS[theme];
    const ctx = createTabletopScene(container, look.studio, true, 9.4);
    const { scene, camera, renderer } = ctx;

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(RING_SPAN + 0.68, 0.3, RING_SPAN + 0.68),
      new THREE.MeshPhysicalMaterial({ color: look.frame, roughness: 0.42, clearcoat: 0.35 }),
    );
    base.position.y = -0.02;
    base.castShadow = true;
    base.receiveShadow = true;
    scene.add(base);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a351', metalness: 0.85, roughness: 0.22 });
    const ch = RING_SPAN / 2 + 0.16;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.55), brassMat);
        corner.position.set(sx * ch, -0.01, sz * ch);
        scene.add(corner);
      }
    }

    const centerTex = applyCrispTexture(createCenterBoardTexture(look, theme), renderer);
    const center = new THREE.Mesh(
      new THREE.BoxGeometry(9 * CELL - 0.08, 0.12, 9 * CELL - 0.08),
      new THREE.MeshStandardMaterial({ map: centerTex, color: '#cfc9bf', roughness: 0.85 }),
    );
    center.position.y = 0.08;
    center.receiveShadow = true;
    scene.add(center);

    // Printed 3D Chance & Community Chest Decks
    const chestSideMat = new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.45 });
    const chestTopMat = new THREE.MeshStandardMaterial({
      map: applyCrispTexture(createDeckTopTexture(isTycoonSkin(theme) ? TYCOON_SKINS[theme].chest.toUpperCase() : 'COMMUNITY CHEST', '#38bdf8', '#0c4a6e', '★'), renderer),
      roughness: 0.42,
    });
    const chestStack = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.26, 1.2),
      [chestSideMat, chestSideMat, chestTopMat, chestSideMat, chestSideMat, chestSideMat],
    );
    chestStack.position.set(-1.93, 0.26, -1.93);
    chestStack.rotation.y = Math.PI / 4;
    chestStack.castShadow = true;
    scene.add(chestStack);

    const chanceSideMat = new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.45 });
    const chanceTopMat = new THREE.MeshStandardMaterial({
      map: applyCrispTexture(createDeckTopTexture(isTycoonSkin(theme) ? TYCOON_SKINS[theme].chance.toUpperCase() : 'CHANCE', '#fb923c', '#7c2d12', '?'), renderer),
      roughness: 0.42,
    });
    const chanceStack = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.26, 1.2),
      [chanceSideMat, chanceSideMat, chanceTopMat, chanceSideMat, chanceSideMat, chanceSideMat],
    );
    chanceStack.position.set(1.93, 0.26, 1.93);
    chanceStack.rotation.y = Math.PI / 4;
    chanceStack.castShadow = true;
    scene.add(chanceStack);

    addDioramas(scene, theme, look.gold);
    addThemeScenery(scene, theme);

    // Raised enamel title sign in a brass frame
    const signFrame = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.12, 1.2), brassMat);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(5.15, 0.1, 1.0),
      new THREE.MeshPhysicalMaterial({
        map: applyCrispTexture(createSignTexture(isTycoonSkin(theme) ? TYCOON_SKINS[theme].title : 'PROPERTY TYCOON', look.banner), renderer),
        roughness: 0.6,
        clearcoat: 0.3,
        clearcoatRoughness: 0.4,
      }),
    );
    signFrame.position.y = 0.17;
    sign.position.y = 0.215;
    for (const part of [signFrame, sign]) {
      part.rotation.y = Math.PI / 4;
      part.castShadow = part.receiveShadow = true;
      scene.add(part);
    }

    const sparkles = createSparkleSystem(scene);

    const tileHitTargets: THREE.Mesh[] = [];
    const tileGeo = new THREE.BoxGeometry(CELL - 0.035, 0.1, CELL - 0.035);
    for (const def of tiles) {
      const { side } = tileIndexToRingCoords(def.index);
      const isCorner =
        def.kind === 'go' || def.kind === 'jail' || def.kind === 'parking' || def.kind === 'gotojail';
      const subText = def.price
        ? `$${def.price}`
        : def.taxAmount
          ? `-$${def.taxAmount}`
          : undefined;
      const tex = applyCrispTexture(
        createTycoonTileTexture(def.shortName, def.colorHex, subText, isCorner, def.kind, look.paper),
        renderer,
      );
      const mesh = new THREE.Mesh(
        tileGeo,
        new THREE.MeshStandardMaterial({ map: tex, color: '#dcd7ce', roughness: 0.65 }),
      );
      mesh.position.copy(tileWorldPos(def.index, -1, 0.12));
      if (side === 'left') mesh.rotation.y = -Math.PI / 2;
      else if (side === 'top') mesh.rotation.y = Math.PI;
      else if (side === 'right') mesh.rotation.y = Math.PI / 2;
      mesh.receiveShadow = true;
      mesh.userData = { tileIndex: def.index };
      scene.add(mesh);
      tileHitTargets.push(mesh);
    }

    const buildGroup = new THREE.Group();
    scene.add(buildGroup);

    const markerGeo = new THREE.BoxGeometry(CELL - 0.16, 0.045, 0.11);
    const mortgagedOverlayGeo = new THREE.BoxGeometry(CELL - 0.08, 0.022, CELL - 0.08);
    const mortgagedMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.62,
    });
    const ownerMats = players.map(
      (pl) => new THREE.MeshStandardMaterial({ color: pl.colorHex, roughness: 0.25, metalness: 0.35 }),
    );
    const buildingMat = paintedMaterial(0.55);
    const houseGeo = cottageGeometry(0.17, 0.11, 0.15, '#2f8f4a', '#17502b');
    const hotelGeo = cottageGeometry(0.4, 0.26, 0.26, '#b8322a', '#5c1613');

    const syncBuildings = (next: TycoonState) => {
      while (buildGroup.children.length > 0) buildGroup.remove(buildGroup.children[0]);
      for (const def of TYCOON_TILES) {
        const prop = next.properties[def.index];
        if (!prop || prop.owner === null) continue;
        const pos = tileWorldPos(def.index, -1, 0.19);
        const { side } = tileIndexToRingCoords(def.index);

        const strip = new THREE.Mesh(markerGeo, ownerMats[prop.owner]);
        strip.position.copy(pos);
        if (side === 'bottom') strip.position.z += 0.42;
        else if (side === 'top') strip.position.z -= 0.42;
        else if (side === 'left') {
          strip.position.x -= 0.42;
          strip.rotation.y = Math.PI / 2;
        } else {
          strip.position.x += 0.42;
          strip.rotation.y = Math.PI / 2;
        }
        buildGroup.add(strip);

        if (prop.mortgaged) {
          const ov = new THREE.Mesh(mortgagedOverlayGeo, mortgagedMat);
          ov.position.set(pos.x, 0.185, pos.z);
          buildGroup.add(ov);
        }

        if (prop.houses === 5) {
          const hotel = createHouseModel(hotelGeo, buildingMat);
          hotel.position.set(pos.x, 0.175, pos.z);
          if (side === 'left') hotel.rotation.y = Math.PI / 2;
          else if (side === 'right') hotel.rotation.y = -Math.PI / 2;
          buildGroup.add(hotel);
        } else if (prop.houses > 0) {
          for (let h = 0; h < prop.houses; h++) {
            const house = createHouseModel(houseGeo, buildingMat);
            const off = (h - (prop.houses - 1) / 2) * 0.2;
            house.position.set(
              pos.x + (side === 'bottom' || side === 'top' ? off : 0),
              0.175,
              pos.z + (side === 'left' || side === 'right' ? off : 0),
            );
            buildGroup.add(house);
          }
        }
      }
    };

    const tokens = players.map((pl) => createToken(pl));
    tokens.forEach((tk, i) => {
      tk.position.copy(tileWorldPos(0, i, 0.17));
      scene.add(tk);
    });

    const die1 = create3DDieMesh(0.56);
    const die2 = create3DDieMesh(0.56);
    const d1Rest = new THREE.Vector3(-1.5, 0.43, 0.1);
    const d2Rest = new THREE.Vector3(-0.75, 0.43, -0.75);
    die1.position.copy(d1Rest);
    die2.position.copy(d2Rest);
    scene.add(die1, die2);

    let diceAnim: { elapsed: number; dur: number; e1: THREE.Euler; e2: THREE.Euler } | null = null;
    let tokenAnim: {
      player: number;
      steps: Array<{ from: THREE.Vector3; to: THREE.Vector3 }>;
      elapsed: number;
    } | null = null;

    const resetVisuals = (next: TycoonState) => {
      diceAnim = null;
      tokenAnim = null;
      tokens.forEach((tk, i) => {
        tk.visible = !next.players[i]?.bankrupt;
        tk.position.copy(tileWorldPos(next.players[i]?.position ?? 0, i, 0.17));
      });
      die1.position.copy(d1Rest);
      die2.position.copy(d2Rest);
      syncBuildings(next);
    };

    const animateMove = (next: TycoonState, player: number, from: number, dice: [number, number]) => {
      diceAnim = {
        elapsed: 0,
        dur: 0.46,
        e1: getDieEulerForValue(dice[0]),
        e2: getDieEulerForValue(dice[1]),
      };
      tokens.forEach((tk, i) => {
        tk.visible = !next.players[i]?.bankrupt;
      });
      const target = next.players[player].position;
      const steps: Array<{ from: THREE.Vector3; to: THREE.Vector3 }> = [];
      let cur = from;
      let guard = 0;
      while (cur !== target && guard < TYCOON_BOARD_SIZE) {
        const nxt = (cur + 1) % TYCOON_BOARD_SIZE;
        steps.push({ from: tileWorldPos(cur, player, 0.17), to: tileWorldPos(nxt, player, 0.17) });
        cur = nxt;
        guard++;
      }
      if (steps.length > 0 && steps.length <= 12) {
        tokenAnim = { player, steps, elapsed: -0.3 };
      } else {
        tokens[player].position.copy(tileWorldPos(target, player, 0.17));
      }
    };

    sceneApiRef.current = { syncBuildings, animateMove, resetVisuals };
    syncBuildings(stateRef.current);

    // Subtle glowing gold selection ring around the last tapped / inspected tile
    const selectFrame = new THREE.Mesh(
      new THREE.BoxGeometry(CELL + 0.04, 0.04, CELL + 0.04),
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.45, depthWrite: false }),
    );
    selectFrame.visible = false;
    scene.add(selectFrame);

    const raycaster = new THREE.Raycaster();
    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0.45, phi: 0.76, radius: 17.8, target: new THREE.Vector3(0, 0, 0) },
      {
        minRadius: 7,
        maxRadius: 23,
        onTap: (x, y) => {
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          const hits = raycaster.intersectObjects(tileHitTargets);
          if (hits.length > 0) {
            const tIdx = hits[0].object.userData.tileIndex as number;
            const pos = tileWorldPos(tIdx, -1, 0.14);
            selectFrame.position.copy(pos);
            selectFrame.visible = true;
            setInspectedTile(tIdx);
          } else {
            selectFrame.visible = false;
          }
        },
      },
    );
    orbitRef.current = orbit;

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      orbit.update();
      sparkles.update(dt);

      if (diceAnim) {
        diceAnim.elapsed += dt;
        const p = Math.min(1, diceAnim.elapsed / diceAnim.dur);
        if (p < 1) {
          die1.rotation.x += dt * 15;
          die2.rotation.y += dt * 14;
          const jump = Math.sin(p * Math.PI) * 1.4;
          die1.position.y = d1Rest.y + jump;
          die2.position.y = d2Rest.y + jump * 0.9;
        } else {
          die1.rotation.copy(diceAnim.e1);
          die2.rotation.copy(diceAnim.e2);
          die1.position.y = d1Rest.y;
          die2.position.y = d2Rest.y;
          diceAnim = null;
        }
      }

      if (tokenAnim) {
        tokenAnim.elapsed += dt;
        if (tokenAnim.elapsed >= 0) {
          const seg = tokenAnim.steps[0];
          if (!seg) {
            tokenAnim = null;
          } else {
            const t = Math.min(1, tokenAnim.elapsed / 0.07);
            tokens[tokenAnim.player].position.lerpVectors(seg.from, seg.to, t);
            tokens[tokenAnim.player].position.y += Math.sin(t * Math.PI) * 0.28;
            if (t >= 1) {
              tokenAnim.steps.shift();
              tokenAnim.elapsed = 0;
            }
          }
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      orbit.dispose();
      orbitRef.current = null;
      sceneApiRef.current = null;
      ctx.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const curP = state.players[state.currentPlayer];
  const pendingDef =
    state.pendingPurchaseTile !== null ? tiles[state.pendingPurchaseTile] : null;
  const auctionDef = state.auction ? tiles[state.auction.tileIndex] : null;
  const auctionBidderIdx = state.auction
    ? state.auction.activeBidders[state.auction.currentBidderPos]
    : -1;
  const ownedTiles = tiles.filter((t) => state.properties[t.index]?.owner === curP.index);
  const inspectedDef = inspectedTile !== null ? tiles[inspectedTile] : null;
  const otherPlayers = state.players.filter((p) => !p.bankrupt && p.index !== curP.index);
  const activeTradeTarget = otherPlayers.find((p) => p.index === tradeTarget) ?? otherPlayers[0];

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span className="rounded-xl border border-[#332E42] bg-[#121016]/85 px-2.5 py-1 text-[#E8E0F2] backdrop-blur">
            🏠 {state.bankHouses} · 🏨 {state.bankHotels}
          </span>
          {options.freeParkingJackpot && (
            <span className="rounded-xl border border-emerald-500/40 bg-[#121016]/85 px-2.5 py-1 text-emerald-300 backdrop-blur">
              Jackpot: ${state.freeParkingPot}
            </span>
          )}
          <span className="rounded-xl border border-[#332E42] bg-[#121016]/85 px-2.5 py-1 text-[#A69EB5] backdrop-blur">
            Tap any tile for Deed
          </span>
        </div>
      </div>

      {/* Right Tablet HUD */}
      <aside className="flex shrink-0 flex-col gap-2 overflow-y-auto border-t border-[#2B2638] bg-[#16131C]/95 p-3 lg:w-84 lg:border-l lg:border-t-0">
        {/* Players Strip */}
        <div className="grid grid-cols-2 gap-1.5">
          {state.players.map((pl) => {
            const active = pl.index === state.currentPlayer && state.phase !== 'finished';
            const nw = getNetWorth(state, pl.index);
            return (
              <div
                key={pl.index}
                className={`rounded-xl border p-2 ${
                  pl.bankrupt
                    ? 'border-[#2B2638] bg-[#16131C] opacity-40'
                    : active
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-[#332E42] bg-[#1C1924]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                  <span className="flex items-center gap-1 truncate text-[#FAF6F0]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: players[pl.index].colorHex }}
                    />
                    {pl.name}
                  </span>
                  {pl.inJail && <span className="rounded bg-red-500/25 px-1 text-[9px] text-red-300">JAIL</span>}
                  {pl.bankrupt && <span className="text-[9px] text-red-400">OUT</span>}
                </div>
                <div className="mt-0.5 flex items-baseline justify-between">
                  <span className="text-lg font-bold text-[#FAF6F0]">${pl.cash}</span>
                  <span className="text-[10px] text-[#A69EB5]">NW ${nw}</span>
                </div>
                {pl.jailFreeCards > 0 && (
                  <div className="text-[9px] text-sky-300">🎫 {pl.jailFreeCards} Jail Free</div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active Card Toast */}
        {state.activeCard && <ChanceChestBanner card={{ ...state.activeCard, text: skinText(theme, state.activeCard.text) }} />}

        {/* Roll Phase */}
        {state.phase === 'roll' && !isBotActor && (
          <div className="space-y-1.5">
            {curP.inJail && (
              <div className="grid grid-cols-2 gap-1.5">
                {curP.jailFreeCards > 0 && (
                  <button
                    type="button"
                    onClick={() => setState((s) => useJailFreeCard(s))}
                    className="rounded-xl border border-sky-400/40 bg-sky-500/15 py-2 text-[11px] font-semibold text-sky-200"
                  >
                    Use Jail Free Card
                  </button>
                )}
                {curP.cash >= TYCOON_BAIL && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.cash();
                      setState((s) => payTycoonBail(s));
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/15 py-2 text-[11px] font-semibold text-sky-200"
                  >
                    <KeyRound className="h-3 w-3" /> Pay ${TYCOON_BAIL}
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              disabled={animating}
              onClick={handleRoll}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#14111A] active:scale-[0.98] disabled:opacity-40"
            >
              <Dices className="h-4 w-4" />
              {animating ? 'Rolling…' : `Roll Dice (${curP.name})`}
            </button>
          </div>
        )}

        {/* Decision: Buy or Auction */}
        {state.phase === 'decision' && pendingDef && !isBotActor && (
          <div className="rounded-2xl border border-amber-400/40 bg-[#1C1924] p-3">
            <div className="flex items-center gap-2">
              {pendingDef.colorHex && (
                <span className="h-3.5 w-3.5 rounded" style={{ backgroundColor: pendingDef.colorHex }} />
              )}
              <span className="text-sm font-bold text-[#FAF6F0]">{pendingDef.name}</span>
            </div>
            <div className="mt-0.5 text-xs text-[#C8C0D6]">
              Price <strong className="text-amber-300">${pendingDef.price}</strong> · Mortgage ${pendingDef.mortgageValue}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sfx.cash();
                  setState((s) => buyTycoonProperty(s));
                }}
                className="rounded-xl bg-emerald-500 py-2 text-xs font-bold text-[#0F1B15]"
              >
                Buy ${pendingDef.price}
              </button>
              <button
                type="button"
                onClick={() => setState((s) => passTycoonProperty(s))}
                className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] py-2 text-xs font-semibold text-amber-200"
              >
                <Gavel className="h-3.5 w-3.5" /> Auction
              </button>
            </div>
          </div>
        )}

        {/* Official Auction Phase */}
        {state.phase === 'auction' && state.auction && auctionDef && (
          <div className="space-y-2 rounded-2xl border border-amber-400/60 bg-amber-500/10 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <Gavel className="h-4 w-4" />
              Auction: {auctionDef.name}
            </div>
            <div className="text-[#FAF6F0]">
              High bid: <strong>${state.auction.highBid}</strong>
              {state.auction.highBidder !== null
                ? ` (${state.players[state.auction.highBidder].name})`
                : ' (none)'}
            </div>
            {!isBotActor && auctionBidderIdx >= 0 && (
              <>
                <div className="font-semibold text-amber-200">
                  {state.players[auctionBidderIdx].name}&apos;s turn to bid:
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={state.auction.highBid + 1}
                    max={state.players[auctionBidderIdx].cash}
                    value={bidAmount}
                    onChange={(e) => setBidAmount(Number(e.target.value))}
                    className="w-24 rounded-lg border border-[#332E42] bg-[#262232] px-2 py-1.5 text-xs font-bold text-[#FAF6F0]"
                  />
                  <button
                    type="button"
                    disabled={
                      bidAmount <= state.auction.highBid ||
                      bidAmount > state.players[auctionBidderIdx].cash
                    }
                    onClick={() => setState((s) => placeAuctionBid(s, bidAmount))}
                    className="flex-1 rounded-lg bg-emerald-500 py-1.5 font-bold text-[#0F1B15] disabled:opacity-35"
                  >
                    Bid ${bidAmount}
                  </button>
                  <button
                    type="button"
                    onClick={() => setState((s) => passAuctionBid(s))}
                    className="rounded-lg border border-[#332E42] bg-[#262232] px-2.5 py-1.5 font-semibold"
                  >
                    Fold
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Official Debt Resolution Phase */}
        {state.phase === 'debt' && state.pendingDebt && (
          <div className="space-y-2 rounded-2xl border border-red-400/60 bg-red-500/10 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-red-300">
              <ShieldAlert className="h-4 w-4" />
              Debt: {state.players[state.pendingDebt.debtor].name} owes ${state.pendingDebt.amount}
            </div>
            <div className="text-[#E8E0F2]">
              Cash: ${state.players[state.pendingDebt.debtor].cash}. Sell houses or mortgage properties to pay!
            </div>
            {!isBotActor && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={state.players[state.pendingDebt.debtor].cash < state.pendingDebt.amount}
                  onClick={() => {
                    sfx.cash();
                    setState((s) => resolveDebt(s));
                  }}
                  className="rounded-xl bg-emerald-500 py-2 font-bold text-[#0F1B15] disabled:opacity-35"
                >
                  Pay Debt
                </button>
                <button
                  type="button"
                  onClick={() => setManageOpen(true)}
                  className="rounded-xl border border-amber-400/40 bg-amber-500/15 py-2 font-semibold text-amber-200"
                >
                  Raise Cash
                </button>
                <button
                  type="button"
                  onClick={() => setState((s) => declareBankruptcy(s))}
                  className="col-span-2 rounded-xl border border-red-500/40 bg-red-600/20 py-1.5 font-bold text-red-200"
                >
                  Declare Bankruptcy
                </button>
              </div>
            )}
          </div>
        )}

        {/* End Turn */}
        {state.phase === 'end_turn' && !isBotActor && (
          <button
            type="button"
            onClick={() => setState((s) => endTycoonTurn(s))}
            className="w-full rounded-2xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#14111A]"
          >
            {state.lastDice &&
            state.lastDice[0] === state.lastDice[1] &&
            !curP.inJail &&
            state.doublesStreak > 0
              ? 'Doubles! Roll Again'
              : 'End Turn'}
          </button>
        )}

        {/* Quick Management & Trade Buttons */}
        {state.phase !== 'finished' && !isBotActor && (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] py-2 text-xs font-semibold text-emerald-300"
            >
              <Building2 className="h-3.5 w-3.5" />
              Manage ({ownedTiles.length})
            </button>
            <button
              type="button"
              disabled={otherPlayers.length === 0}
              onClick={() => {
                setTradeTarget(otherPlayers[0]?.index ?? 0);
                setOfferTiles([]);
                setRequestTiles([]);
                setOfferCash('0');
                setRequestCash('0');
                setTradeOpen(true);
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] py-2 text-xs font-semibold text-sky-300 disabled:opacity-35"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Trade
            </button>
          </div>
        )}

        {/* Log */}
        <div className="max-h-28 flex-1 overflow-y-auto rounded-2xl border border-[#332E42] bg-[#1C1924] p-2">
          <ul className="space-y-0.5 text-[10.5px] text-[#D7CFE3]">
            {state.log.map((line) => skinText(theme, line)).map((line, i) => (
              <li key={i} className={i === 0 ? 'font-semibold text-[#FAF6F0]' : 'opacity-75'}>
                {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={state.phase === 'finished'}
            onClick={() => {
              if (window.confirm('End match and crown winner by Net Worth?')) {
                setState((s) => finishByNetWorth(s));
              }
            }}
            className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] py-2 text-[11px] font-semibold text-[#E8E0F2] disabled:opacity-40"
          >
            <Flag className="h-3 w-3" /> Count NW
          </button>
          <button
            type="button"
            onClick={() => {
              const fresh = createTycoonState(Date.now(), playerNames, options);
              finishedReportedRef.current = false;
              setState(fresh);
              sceneApiRef.current?.resetVisuals(fresh);
            }}
            className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] py-2 text-[11px] font-semibold text-amber-300"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>
      </aside>

      {/* Title Deed Inspector Modal */}
      {inspectedDef && (
        <div
          onClick={() => setInspectedTile(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative animate-pop-in">
            <button
              type="button"
              onClick={() => setInspectedTile(null)}
              aria-label="Close deed"
              className="absolute -right-2 -top-2 z-10 rounded-full border border-[#332E42] bg-[#1C1924] p-1.5 text-[#FAF6F0] shadow-lg"
            >
              <X className="h-4 w-4" />
            </button>
            <TitleDeedCard
              def={inspectedDef}
              ownerName={
                state.properties[inspectedDef.index]?.owner !== null &&
                state.properties[inspectedDef.index]?.owner !== undefined
                  ? state.players[state.properties[inspectedDef.index].owner!].name
                  : null
              }
              mortgaged={state.properties[inspectedDef.index]?.mortgaged}
              houses={state.properties[inspectedDef.index]?.houses}
            />
          </div>
        </div>
      )}

      {/* Property Manager Modal (Build / Sell / Mortgage / Unmortgage) */}
      {manageOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4">
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#332E42] bg-[#1C1924] p-4 sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#FAF6F0]">
                {curP.name}&apos;s Properties (${curP.cash})
              </h3>
              <button type="button" onClick={() => setManageOpen(false)} className="rounded p-1 text-[#A69EB5]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2">
              {ownedTiles.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#A69EB5]">No properties owned yet.</p>
              ) : (
                ownedTiles.map((t) => {
                  const prop = state.properties[t.index];
                  return (
                    <div key={t.index} className="rounded-xl border border-[#332E42] bg-[#262232] p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 font-bold text-[#FAF6F0]">
                          {t.colorHex && <span className="h-3 w-3 rounded" style={{ backgroundColor: t.colorHex }} />}
                          {t.name}
                          {prop.mortgaged && <span className="rounded bg-red-500/25 px-1 text-[9px] text-red-300">MORT</span>}
                        </span>
                        <span className="text-[11px] text-[#A69EB5]">
                          {prop.houses === 5 ? 'HOTEL' : `${prop.houses}H`} · Rent ${getTileRent(state, t.index)}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {canBuildHouseOn(state, curP.index, t.index) && (
                          <button
                            type="button"
                            onClick={() => {
                              sfx.build();
                              setState((s) => buildTycoonHouse(s, t.index));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/25 px-2 py-1 font-semibold text-emerald-200"
                          >
                            <Home className="h-3 w-3" /> +{prop.houses === 4 ? 'Hotel' : 'House'} (${t.houseCost})
                          </button>
                        )}
                        {canSellHouseOn(state, curP.index, t.index) && (
                          <button
                            type="button"
                            onClick={() => setState((s) => sellTycoonHouse(s, t.index))}
                            className="rounded-lg bg-amber-500/20 px-2 py-1 font-semibold text-amber-200"
                          >
                            Sell {prop.houses === 5 ? 'Hotel' : 'House'} (+${Math.floor((t.houseCost ?? 0) / 2)})
                          </button>
                        )}
                        {canMortgageTile(state, curP.index, t.index) && (
                          <button
                            type="button"
                            onClick={() => setState((s) => mortgageTycoonProperty(s, t.index))}
                            className="rounded-lg bg-rose-500/20 px-2 py-1 font-semibold text-rose-200"
                          >
                            Mortgage (+${t.mortgageValue})
                          </button>
                        )}
                        {canUnmortgageTile(state, curP.index, t.index) && (
                          <button
                            type="button"
                            onClick={() => setState((s) => unmortgageTycoonProperty(s, t.index))}
                            className="rounded-lg bg-sky-500/20 px-2 py-1 font-semibold text-sky-200"
                          >
                            Unmortgage (-${getUnmortgageCost(t.index)})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Player-to-Player Trade Modal */}
      {tradeOpen && activeTradeTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4">
          <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#332E42] bg-[#1C1924] p-4 sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#FAF6F0]">Player Trade</h3>
              <button type="button" onClick={() => setTradeOpen(false)} className="rounded p-1 text-[#A69EB5]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#A69EB5]">Trade with:</span>
                <select
                  value={activeTradeTarget.index}
                  onChange={(e) => {
                    setTradeTarget(Number(e.target.value));
                    setRequestTiles([]);
                  }}
                  className="flex-1 rounded-xl border border-[#332E42] bg-[#262232] px-2.5 py-1.5"
                >
                  {otherPlayers.map((p) => (
                    <option key={p.index} value={p.index}>
                      {p.name} (${p.cash})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 font-bold text-amber-300">You Offer ({curP.name})</div>
                  <input
                    type="number"
                    min="0"
                    value={offerCash}
                    onChange={(e) => setOfferCash(e.target.value)}
                    placeholder="$ Cash"
                    className="mb-1.5 w-full rounded-lg border border-[#332E42] bg-[#262232] px-2 py-1"
                  />
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {ownedTiles.map((t) => {
                      const picked = offerTiles.includes(t.index);
                      return (
                        <button
                          key={t.index}
                          type="button"
                          onClick={() =>
                            setOfferTiles((arr) =>
                              picked ? arr.filter((i) => i !== t.index) : [...arr, t.index],
                            )
                          }
                          className={`block w-full rounded-lg border px-2 py-1 text-left ${
                            picked ? 'border-amber-400 bg-amber-500/20' : 'border-[#332E42] bg-[#262232]'
                          }`}
                        >
                          {t.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="mb-1 font-bold text-sky-300">You Want ({activeTradeTarget.name})</div>
                  <input
                    type="number"
                    min="0"
                    value={requestCash}
                    onChange={(e) => setRequestCash(e.target.value)}
                    placeholder="$ Cash"
                    className="mb-1.5 w-full rounded-lg border border-[#332E42] bg-[#262232] px-2 py-1"
                  />
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {tiles.filter((t) => state.properties[t.index]?.owner === activeTradeTarget.index).map((t) => {
                      const picked = requestTiles.includes(t.index);
                      return (
                        <button
                          key={t.index}
                          type="button"
                          onClick={() =>
                            setRequestTiles((arr) =>
                              picked ? arr.filter((i) => i !== t.index) : [...arr, t.index],
                            )
                          }
                          className={`block w-full rounded-lg border px-2 py-1 text-left ${
                            picked ? 'border-sky-400 bg-sky-500/20' : 'border-[#332E42] bg-[#262232]'
                          }`}
                        >
                          {t.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = executeTycoonTrade(stateRef.current, {
                    fromPlayer: curP.index,
                    toPlayer: activeTradeTarget.index,
                    offerTiles,
                    requestTiles,
                    offerCash: Math.max(0, Math.round(Number(offerCash) || 0)),
                    requestCash: Math.max(0, Math.round(Number(requestCash) || 0)),
                  });
                  if (next !== stateRef.current) {
                    sfx.cash();
                    setState(next);
                    setTradeOpen(false);
                  }
                }}
                className="w-full rounded-xl bg-amber-500 py-2 font-bold text-[#14111A]"
              >
                Complete Trade (Both Agree)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
