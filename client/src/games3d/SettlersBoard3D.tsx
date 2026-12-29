import { ArrowLeftRight, Castle, Dices, Home, RotateCcw, Route } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ALL_RESOURCES,
  BUILD_COSTS,
  canAfford,
  createSettlersState,
  endSettlersTurn,
  getPlayerVP,
  getValidCityVertices,
  getValidRoadEdges,
  getValidSettlementVertices,
  HEX_SIZE,
  moveRobber,
  placeRoad,
  placeSettlement,
  rollSettlersDice,
  SETTLER_EDITIONS,
  stepSettlersBot,
  tradeWithBank,
  trainKnight,
  isShipEdge,
  KNIGHT_COST,
  upgradeToCity,
  type ResourceType,
  type SettlerEdition,
  type SettlerState,
} from '@shared/games/islandSettlers';
import type { ArcadePlayer } from '@shared/games/players';
import { SettlersResourceCard } from '../components/TabletopCards';
import type { ArcadeGameResult } from './Connect4Board3D';
import type { SettlersTheme } from './gameThemes';
import { bakeShore, createSeaMaterial } from './miniatures';
import { createWoodPbr } from './pbrTextures';
import { GROUND_Y, ROBBER_SPOT, buildIsland } from './settlersTerrain';
import {
  applyCrispTexture,
  attachOrbitController,
  create3DDieMesh,
  createChitTexture,
  createContactShadowMesh,
  createSparkleSystem,
  createTabletopScene,
  getDieEulerForValue,
  type CameraPreset,
  type OrbitController,
  type StudioTheme,
} from './sceneUtils';
import { sfx } from './soundFx';

interface SettlersBoard3DProps {
  players: ArcadePlayer[];
  cameraPreset: CameraPreset;
  edition?: SettlerEdition;
  theme?: SettlersTheme;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

type BuildMode = 'road' | 'settlement' | 'city' | null;

const RESOURCE_META: Record<ResourceType, { label: string; emoji: string }> = {
  wood: { label: 'Wood', emoji: '🌲' },
  brick: { label: 'Brick', emoji: '🧱' },
  sheep: { label: 'Sheep', emoji: '🐑' },
  wheat: { label: 'Wheat', emoji: '🌾' },
  ore: { label: 'Ore', emoji: '⛰️' },
};

function createShipMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.3, clearcoat: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.8 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.08, 0.56, 14, 1, false, 0, Math.PI), paint);
  hull.rotation.z = Math.PI / 2;
  hull.rotation.x = Math.PI / 2;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.22), wood);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.46, 8), wood);
  mast.position.y = 0.23;
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0.02, 0.06);
  sailShape.quadraticCurveTo(0.3, 0.16, 0.02, 0.44);
  const sail = new THREE.Mesh(
    new THREE.ShapeGeometry(sailShape),
    new THREE.MeshStandardMaterial({ color: '#f4ead6', roughness: 0.9, side: THREE.DoubleSide }),
  );
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.012), paint);
  flag.position.set(-0.06, 0.45, 0);
  g.add(hull, deck, mast, sail, flag);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

function createSettlementMesh(colorHex: string, isCity: boolean): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
  });
  const roofMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex).multiplyScalar(0.72),
    roughness: 0.35,
    metalness: 0.15,
    clearcoat: 0.4,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.88, metalness: 0.06 });
  const timberMat = new THREE.MeshStandardMaterial({ color: '#4a2e1d', roughness: 0.82 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  if (!isCity) {
    // Stone plinth
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.31), stoneMat);
    pad.position.y = 0.03;
    pad.receiveShadow = true;
    // Timber-framed house body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.21, 0.23), wallMat);
    body.position.y = 0.16;
    body.castShadow = true;
    // Corner beam accents
    const beamL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.245), timberMat);
    beamL.position.set(-0.135, 0.16, 0);
    const beamR = beamL.clone();
    beamR.position.x = 0.135;
    // Pitched overhanging gable roof (prism via extruded triangle)
    const rShape = new THREE.Shape();
    rShape.moveTo(-0.19, 0);
    rShape.lineTo(0.19, 0);
    rShape.lineTo(0, 0.17);
    rShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rShape, {
      depth: 0.29,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    rGeo.center();
    const roof = new THREE.Mesh(rGeo, roofMat);
    roof.position.y = 0.33;
    roof.castShadow = true;
    // Miniature chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.055), stoneMat);
    chimney.position.set(0.08, 0.4, -0.06);
    chimney.castShadow = true;
    // Warm glowing door/window
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.015), windowMat);
    win.position.set(-0.05, 0.18, 0.118);
    g.add(pad, body, beamL, beamR, roof, chimney, win);
  } else {
    // Stone fortress plinth
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.36), stoneMat);
    pad.position.y = 0.035;
    pad.receiveShadow = true;
    // Main hall keep
    const hall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.28), wallMat);
    hall.position.y = 0.19;
    hall.castShadow = true;
    // Tall main tower
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.14, 0.52, 16), wallMat);
    tower.position.set(0.1, 0.33, 0);
    tower.castShadow = true;
    // Secondary flanking turret
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.38, 12), wallMat);
    turret.position.set(-0.13, 0.26, -0.04);
    turret.castShadow = true;
    // Crenellations on main tower
    const battlementGeo = new THREE.BoxGeometry(0.05, 0.06, 0.05);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(battlementGeo, stoneMat);
      b.position.set(0.1 + Math.cos(a) * 0.11, 0.61, Math.sin(a) * 0.11);
      g.add(b);
    }
    // Conical spires
    const spireMain = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 16), roofMat);
    spireMain.position.set(0.1, 0.75, 0);
    spireMain.castShadow = true;
    const spireSub = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 12), roofMat);
    spireSub.position.set(-0.13, 0.55, -0.04);
    spireSub.castShadow = true;
    // Warm arched windows
    const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.02), windowMat);
    win1.position.set(0.1, 0.44, 0.128);
    const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.02), windowMat);
    win2.position.set(-0.08, 0.2, 0.145);
    g.add(pad, hall, tower, turret, spireMain, spireSub, win1, win2);
  }
  return g;
}

export function SettlersBoard3D({
  players,
  cameraPreset,
  edition = 'classic',
  theme = 'classic',
  onFinish,
  resetToken,
}: SettlersBoard3DProps) {
  const playerNames = players.map((p) => p.name);
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<SettlerState>(() =>
    createSettlersState(Math.random, Date.now(), players.length, edition),
  );
  const [buildMode, setBuildMode] = useState<BuildMode>(null);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [tradeGive, setTradeGive] = useState<ResourceType>('wood');
  const [tradeGet, setTradeGet] = useState<ResourceType>('ore');

  const stateRef = useRef(state);
  const buildModeRef = useRef(buildMode);
  const orbitRef = useRef<OrbitController | null>(null);
  const finishedReportedRef = useRef(false);
  const sceneApiRef = useRef<{
    rebuildPieces: (next: SettlerState, mode: BuildMode) => void;
    rollDiceVisual: (d1: number, d2: number) => void;
    rebuildIsland: (next: SettlerState) => void;
  } | null>(null);

  stateRef.current = state;
  buildModeRef.current = buildMode;

  function reportIfFinished(next: SettlerState) {
    if (next.phase !== 'finished' || next.winner === null || finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    sfx.victory();
    const mins = Math.max(1, Math.round((Date.now() - next.startedAt) / 60000));
    onFinish({
      gameTitle: `Island Settlers (${SETTLER_EDITIONS[next.edition].name})`,
      outcome: next.winner === 0 ? 'player1' : next.winner === 1 ? 'player2' : 'tie',
      scorePlayer1: getPlayerVP(next, 0),
      scorePlayer2: getPlayerVP(next, 1),
      durationMinutes: mins,
      note: `${playerNames[next.winner] ?? `Player ${next.winner + 1}`} reached ${getPlayerVP(next, next.winner)} VP on ${SETTLER_EDITIONS[next.edition].name}!`,
    });
  }

  useEffect(() => {
    const fresh = createSettlersState(Math.random, Date.now(), players.length, edition);
    finishedReportedRef.current = false;
    setState(fresh);
    setBuildMode(null);
    setTradeOpen(false);
    sceneApiRef.current?.rebuildIsland(fresh);
    sceneApiRef.current?.rebuildPieces(fresh, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken, players.length, edition]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.16, radius: 13.5 * (edition === 'voyage' || edition === 'grand' ? 1.3 : 1), target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.85, radius: 11.8 * (edition === 'voyage' || edition === 'grand' ? 1.3 : 1), target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI, phi: 0.85, radius: 11.8 * (edition === 'voyage' || edition === 'grand' ? 1.3 : 1), target: new THREE.Vector3(0, 0, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0.35, phi: 0.78, radius: 12.8 * (edition === 'voyage' || edition === 'grand' ? 1.3 : 1), target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset, edition]);

  useEffect(() => {
    sceneApiRef.current?.rebuildPieces(state, buildMode);
  }, [state, buildMode]);

  function handleRoll() {
    const cur = stateRef.current;
    if (cur.phase !== 'roll') return;
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    sfx.dice();
    sceneApiRef.current?.rollDiceVisual(d1, d2);
    const next = rollSettlersDice(cur, d1, d2, playerNames);
    setState(next);
    setBuildMode(null);
    reportIfFinished(next);
  }

  const isBotTurn = state.phase !== 'finished' && Boolean(players[state.currentPlayer]?.isBot);

  useEffect(() => {
    if (!isBotTurn) return;
    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      if (cur.phase === 'finished' || !players[cur.currentPlayer]?.isBot) return;
      const { next, rolledDice } = stepSettlersBot(cur, playerNames);
      if (rolledDice) {
        sfx.dice();
        sceneApiRef.current?.rollDiceVisual(rolledDice[0], rolledDice[1]);
      } else if (cur.phase === 'move_robber' && next.phase === 'build') {
        sfx.discDrop();
      } else if (next.log[0] !== cur.log[0] && next.log[0]?.includes('traded')) {
        sfx.cash();
      } else if (next.phase === cur.phase && next.currentPlayer === cur.currentPlayer) {
        sfx.build();
      }
      setBuildMode(null);
      setTradeOpen(false);
      setState(next);
      reportIfFinished(next);
    }, 640);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBotTurn, state.phase, state.currentPlayer, state.turns, state.setupStep, state.log.length]);

  function handleTapVertex(vertexId: number) {
    const cur = stateRef.current;
    if (cur.phase === 'setup_settlement') {
      const next = placeSettlement(cur, vertexId, playerNames);
      if (next !== cur) {
        sfx.build();
        setState(next);
      }
      return;
    }
    if (cur.phase === 'build' && buildModeRef.current === 'settlement') {
      const next = placeSettlement(cur, vertexId, playerNames);
      if (next !== cur) {
        sfx.build();
        setState(next);
        setBuildMode(null);
        reportIfFinished(next);
      }
      return;
    }
    if (cur.phase === 'build' && buildModeRef.current === 'city') {
      const next = upgradeToCity(cur, vertexId, playerNames);
      if (next !== cur) {
        sfx.build();
        setState(next);
        setBuildMode(null);
        reportIfFinished(next);
      }
    }
  }

  function handleTapEdge(edgeId: number) {
    const cur = stateRef.current;
    if (cur.phase === 'setup_road' || (cur.phase === 'build' && buildModeRef.current === 'road')) {
      const next = placeRoad(cur, edgeId, playerNames);
      if (next !== cur) {
        sfx.build();
        setState(next);
        if (cur.phase === 'build') setBuildMode(null);
        reportIfFinished(next);
      }
    }
  }

  function handleTapHex(hexId: number) {
    const cur = stateRef.current;
    if (cur.phase === 'move_robber' && hexId !== cur.robberHexId) {
      const next = moveRobber(cur, hexId, playerNames);
      sfx.discDrop();
      setState(next);
    }
  }

  function handleTrade() {
    const next = tradeWithBank(stateRef.current, tradeGive, tradeGet, playerNames);
    if (next !== stateRef.current) {
      sfx.cash();
      setState(next);
      setTradeOpen(false);
    }
  }

  function handleEndTurn() {
    setBuildMode(null);
    setTradeOpen(false);
    setState(endSettlersTurn(stateRef.current));
  }

  function handleRestart() {
    const fresh = createSettlersState(Math.random, Date.now(), players.length, edition);
    finishedReportedRef.current = false;
    setState(fresh);
    setBuildMode(null);
    setTradeOpen(false);
    sceneApiRef.current?.rebuildIsland(fresh);
    sceneApiRef.current?.rebuildPieces(fresh, null);
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const studioTheme: StudioTheme =
      theme === 'volcanic' || edition === 'volcano'
        ? 'volcanic'
        : edition === 'seafarers' || theme === 'golden_hour'
          ? 'coastal'
          : 'walnut';

    const k = edition === 'voyage' || edition === 'grand' ? 1.34 : 1; // larger maps
    const ctx = createTabletopScene(container, studioTheme, true, 7.9 * k, 'settlers');
    const { scene, camera, renderer } = ctx;

    // Ground contact shadow beneath the island basin
    scene.add(createContactShadowMesh(8.2 * k, 0.58));

    // Lit, reflective sea with ripples and shore foam
    const oceanPalette =
      theme === 'volcanic' || edition === 'volcano'
        ? { deepColor: '#0b2230', shallowColor: '#2a6472' }
        : theme === 'golden_hour'
          ? { deepColor: '#0a2a3a', shallowColor: '#2b8a86' }
          : { deepColor: '#062638', shallowColor: '#1f8791' };

    const seaExtent = 7.6 * k;
    const sea = createSeaMaterial({
      shore: bakeShore(() => 4, seaExtent, 4),
      extent: seaExtent,
      deep: oceanPalette.deepColor,
      shallow: oceanPalette.shallowColor,
    });
    const ocean = new THREE.Mesh(new THREE.CircleGeometry(7.5 * k, 96), sea.material);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = 0.13;
    ocean.receiveShadow = true;
    ocean.raycast = () => {};
    scene.add(ocean);

    // Carved wooden harbor bezel + brushed brass outer compass ring
    const frameWood = createWoodPbr('#593824', '#2b180e', 0.42, 256);
    const oceanBezel = new THREE.Mesh(
      new THREE.TorusGeometry(7.62 * k, 0.24, 20, 128),
      new THREE.MeshStandardMaterial({
        map: frameWood.map,
        bumpMap: frameWood.bumpMap,
        bumpScale: 0.02,
        roughnessMap: frameWood.roughnessMap,
        roughness: 0.72,
      }),
    );
    oceanBezel.rotation.x = Math.PI / 2;
    oceanBezel.position.y = 0.06;
    oceanBezel.castShadow = true;
    oceanBezel.receiveShadow = true;
    scene.add(oceanBezel);

    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(7.4 * k, 0.045, 14, 128),
      new THREE.MeshPhysicalMaterial({
        color: '#d4a351',
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.6,
      }),
    );
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.15;
    scene.add(brassTrim);

    const sparkles = createSparkleSystem(scene);

    const islandGroup = new THREE.Group();
    const piecesGroup = new THREE.Group();
    const interactGroup = new THREE.Group();
    scene.add(islandGroup, piecesGroup, interactGroup);

    const hexHitTargets: THREE.Mesh[] = [];
    const vertexHitTargets: THREE.Mesh[] = [];
    const edgeHitTargets: THREE.Mesh[] = [];
    const lavaGlowMeshes: THREE.Mesh[] = [];

    // High-poly beveled casino dice resting off the coast
    const die1 = create3DDieMesh(0.58);
    const die2 = create3DDieMesh(0.58);
    const d1Rest = new THREE.Vector3(5.65 * k * 1.08, 0.42, -0.95);
    const d2Rest = new THREE.Vector3(5.65 * k * 1.08, 0.42, 0.25);
    die1.position.copy(d1Rest);
    die2.position.copy(d2Rest);
    scene.add(die1, die2);

    let robberMesh: THREE.Object3D | null = null;
    let diceAnim: { elapsed: number; dur: number; e1: THREE.Euler; e2: THREE.Euler } | null = null;
    let volcanoLight: THREE.PointLight | null = null;

    const chitGeo = new THREE.CylinderGeometry(0.29, 0.315, 0.075, 40);
    const lavaMat = new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#f97316',
      emissiveIntensity: 1.6,
      roughness: 0.25,
    });

    const rebuildIsland = (next: SettlerState) => {
      while (islandGroup.children.length > 0) islandGroup.remove(islandGroup.children[0]);
      hexHitTargets.length = 0;
      lavaGlowMeshes.length = 0;
      if (volcanoLight) {
        scene.remove(volcanoLight);
        volcanoLight = null;
      }

      const island = buildIsland(next, seaExtent);
      islandGroup.add(island.group);
      hexHitTargets.push(...island.tiles);
      sea.setShore(island.shore);

      for (const hex of next.hexes) {
        const topY = GROUND_Y;
        if (hex.terrain === 'volcano') {
          const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 32), lavaMat);
          pool.position.set(hex.x, topY + 0.72, hex.z);
          islandGroup.add(pool);
          lavaGlowMeshes.push(pool);
          // Lava finds its way down the slopes in thin, wandering streams
          for (let i = 0; i < 5; i++) {
            const ang = (i * Math.PI * 2) / 5 + 0.5;
            const pts = Array.from({ length: 9 }, (_, j) => {
              const r = 0.27 + j * 0.068;
              const a = ang + Math.sin(j * 1.7 + i) * 0.13;
              return new THREE.Vector3(hex.x + Math.cos(a) * r, topY + 0.735 * (1 - Math.max(0, (r - 0.26) / 0.62)) + 0.03, hex.z + Math.sin(a) * r);
            });
            const stream = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.02, 6), lavaMat);
            islandGroup.add(stream);
            lavaGlowMeshes.push(stream);
          }
          volcanoLight = new THREE.PointLight('#fb7a2c', 5.5, 6.5, 1.4);
          volcanoLight.position.set(hex.x, topY + 1.35, hex.z);
          scene.add(volcanoLight);
        }

        if (hex.number !== null) {
          const chitTex = applyCrispTexture(createChitTexture(hex.number), renderer);
          const chitSide = new THREE.MeshStandardMaterial({ color: '#d6c6a8', roughness: 0.55 });
          const chit = new THREE.Mesh(
            chitGeo,
            [chitSide, new THREE.MeshStandardMaterial({ map: chitTex, roughness: 0.38 }), chitSide],
          );
          chit.position.set(hex.x, hex.terrain === 'volcano' ? topY + 0.8 : topY + 0.03, hex.z);
          chit.castShadow = true;
          chit.userData = { kind: 'hex', hexId: hex.id };
          islandGroup.add(chit);
          hexHitTargets.push(chit);
        }
      }

      // 32-segment lathe-turned hooded obsidian Robber + pulsing crimson warning ring
      const robberGroup = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.21, 0),
            new THREE.Vector2(0.19, 0.09),
            new THREE.Vector2(0.125, 0.34),
            new THREE.Vector2(0.155, 0.44),
            new THREE.Vector2(0.115, 0.6),
            new THREE.Vector2(0.04, 0.67),
            new THREE.Vector2(0, 0.69),
          ],
          32,
        ),
        new THREE.MeshPhysicalMaterial({
          color: '#18181b',
          roughness: 0.18,
          metalness: 0.42,
          clearcoat: 0.85,
        }),
      );
      body.castShadow = true;
      const dangerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.23, 0.032, 14, 32),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.0 }),
      );
      dangerRing.rotation.x = Math.PI / 2;
      dangerRing.position.y = 0.035;
      robberGroup.add(body, dangerRing);
      robberMesh = robberGroup;
      const rHex = next.hexes[next.robberHexId];
      const rx = rHex.x + (rHex.number !== null ? ROBBER_SPOT.x : 0);
      const rz = rHex.z + (rHex.number !== null ? ROBBER_SPOT.z : 0);
      robberMesh.position.set(rx, rHex.terrain === 'volcano' ? 0.72 : 0.39, rz);
      islandGroup.add(robberMesh);
    };

    const padGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.05, 28);
    const padRingGeo = new THREE.TorusGeometry(0.155, 0.02, 10, 36).rotateX(Math.PI / 2);
    const padMat = new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: 0.16, depthWrite: false });
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb040').multiplyScalar(2.6) });
    const roadSlotGeo = new THREE.BoxGeometry(0.76, 0.09, 0.16);
    const roadMeshGeo = new THREE.BoxGeometry(0.74, 0.12, 0.17);
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.88,
    });
    const roadGlowMat = new THREE.MeshStandardMaterial({
      color: '#a7f3d0',
      emissive: '#10b981',
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.88,
    });
    const shipGlowMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#0284c7',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.9,
    });

    const rebuildPieces = (next: SettlerState, mode: BuildMode) => {
      while (piecesGroup.children.length > 0) piecesGroup.remove(piecesGroup.children[0]);
      while (interactGroup.children.length > 0) interactGroup.remove(interactGroup.children[0]);
      vertexHitTargets.length = 0;
      edgeHitTargets.length = 0;

      if (robberMesh) {
        const rh = next.hexes[next.robberHexId];
        const rx = rh.x + (rh.number !== null ? ROBBER_SPOT.x : 0);
        const rz = rh.z + (rh.number !== null ? ROBBER_SPOT.z : 0);
        robberMesh.position.set(rx, rh.terrain === 'volcano' ? 0.72 : 0.39, rz);
      }

      // Placed beveled cobblestone roads
      for (const e of next.edges) {
        if (e.owner === null) continue;
        if (isShipEdge(next, e.id)) {
          const ship = createShipMesh(players[e.owner]?.colorHex ?? '#f59e0b');
          ship.position.set(e.x, 0.17, e.z);
          ship.rotation.y = e.angleY;
          piecesGroup.add(ship);
          continue;
        }
        const rMesh = new THREE.Mesh(
          roadMeshGeo,
          new THREE.MeshPhysicalMaterial({
            color: players[e.owner]?.colorHex ?? '#f59e0b',
            roughness: 0.28,
            metalness: 0.15,
            clearcoat: 0.6,
          }),
        );
        rMesh.position.set(e.x, 0.43, e.z);
        rMesh.rotation.y = e.angleY;
        rMesh.castShadow = true;
        piecesGroup.add(rMesh);
      }

      // Placed High-Poly Settlements & Castle Cities
      for (const v of next.vertices) {
        if (v.owner === null || !v.building) continue;
        const color = players[v.owner]?.colorHex ?? '#f59e0b';
        const mesh = createSettlementMesh(color, v.building === 'city');
        mesh.position.set(v.x, 0.38, v.z);
        piecesGroup.add(mesh);
      }

      const showSettlements =
        next.phase === 'setup_settlement' || (next.phase === 'build' && mode === 'settlement');
      const showCities = next.phase === 'build' && mode === 'city';
      const showRoads = next.phase === 'setup_road' || (next.phase === 'build' && mode === 'road');

      if (showSettlements) {
        for (const vid of getValidSettlementVertices(next, next.currentPlayer)) {
          const v = next.vertices[vid];
          const pad = new THREE.Mesh(padGeo, padMat);
          pad.add(new THREE.Mesh(padRingGeo, ringMat));
          pad.position.set(v.x, 0.42, v.z);
          pad.userData = { kind: 'vertex', id: vid };
          interactGroup.add(pad);
          vertexHitTargets.push(pad);
        }
      }

      if (showCities) {
        for (const vid of getValidCityVertices(next, next.currentPlayer)) {
          const v = next.vertices[vid];
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 14, 28), glowMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(v.x, 0.48, v.z);
          ring.userData = { kind: 'vertex', id: vid };
          interactGroup.add(ring);
          vertexHitTargets.push(ring);
        }
      }

      if (showRoads) {
        for (const eid of getValidRoadEdges(next, next.currentPlayer)) {
          const e = next.edges[eid];
          const isShip = isShipEdge(next, eid);
          const slot = new THREE.Mesh(roadSlotGeo, isShip ? shipGlowMat : roadGlowMat);
          slot.position.set(e.x, isShip ? 0.21 : 0.44, e.z);
          slot.rotation.y = e.angleY;
          slot.userData = { kind: 'edge', id: eid };
          interactGroup.add(slot);
          edgeHitTargets.push(slot);
        }
      }
    };

    const rollDiceVisual = (d1: number, d2: number) => {
      diceAnim = {
        elapsed: 0,
        dur: 0.48,
        e1: getDieEulerForValue(d1),
        e2: getDieEulerForValue(d2),
      };
    };

    sceneApiRef.current = { rebuildPieces, rollDiceVisual, rebuildIsland };
    rebuildIsland(stateRef.current);
    rebuildPieces(stateRef.current, buildModeRef.current);

    const raycaster = new THREE.Raycaster();
    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0.35, phi: 0.78, radius: 12.8 * (edition === 'voyage' || edition === 'grand' ? 1.3 : 1), target: new THREE.Vector3(0, 0, 0) },
      {
        minRadius: 6.5,
        maxRadius: 27,
        onTap: (x, y) => {
          if (players[stateRef.current.currentPlayer]?.isBot) return;
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          if (stateRef.current.phase === 'move_robber') {
            const hexHits = raycaster.intersectObjects(hexHitTargets);
            if (hexHits.length > 0) {
              handleTapHex(hexHits[0].object.userData.hexId as number);
            }
            return;
          }
          const vHits = raycaster.intersectObjects(vertexHitTargets);
          if (vHits.length > 0) {
            handleTapVertex(vHits[0].object.userData.id as number);
            return;
          }
          const eHits = raycaster.intersectObjects(edgeHitTargets);
          if (eHits.length > 0) {
            handleTapEdge(eHits[0].object.userData.id as number);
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
      const t = clock.elapsedTime;
      orbit.update();
      sparkles.update(dt);

      // Animate GLSL ocean waves & volcano lava glow
      sea.time.value = t;
      if (volcanoLight) {
        volcanoLight.intensity = 4.8 + Math.sin(t * 3.8) * 1.15;
      }
      if (lavaGlowMeshes.length > 0) {
        lavaMat.emissiveIntensity = 1.45 + Math.sin(t * 4.2) * 0.35;
      }

      const pulse = 1 + Math.sin(t * 5) * 0.1;
      for (const obj of interactGroup.children) {
        obj.scale.set(pulse, 1, pulse);
      }

      if (diceAnim) {
        diceAnim.elapsed += dt;
        const p = Math.min(1, diceAnim.elapsed / diceAnim.dur);
        if (p < 1) {
          die1.rotation.x += dt * 15;
          die1.rotation.y += dt * 12;
          die2.rotation.z += dt * 14;
          die2.rotation.x += dt * 11;
          const jump = Math.sin(p * Math.PI) * 1.45;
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

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      orbit.dispose();
      orbitRef.current = null;
      sceneApiRef.current = null;
      frameWood.dispose();
      ctx.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, edition]);

  const hand = state.resources[state.currentPlayer];
  const canRoad = getValidRoadEdges(state, state.currentPlayer).length > 0;
  const canSettlement = getValidSettlementVertices(state, state.currentPlayer).length > 0;
  const canCity = canAfford(hand, BUILD_COSTS.city) && getValidCityVertices(state, state.currentPlayer).length > 0;
  const canTrade = hand[tradeGive] >= 3 && tradeGive !== tradeGet;
  const editionMeta = SETTLER_EDITIONS[state.edition];

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
        {/* Contextual Banner */}
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-amber-500/35 bg-[#121016]/85 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
          <span className="mr-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-amber-300">
            {editionMeta.name}
          </span>
          {isBotTurn
            ? `🤖 ${playerNames[state.currentPlayer]} is planning…`
            : (
              <>
                {state.phase === 'setup_settlement' && `${playerNames[state.currentPlayer]}: Tap a glowing corner for settlement`}
                {state.phase === 'setup_road' && `${playerNames[state.currentPlayer]}: Tap a glowing edge for ${state.edition === 'voyage' ? 'road or ship' : 'road'}`}
                {state.phase === 'move_robber' && 'Rolled 7! Tap any hex tile to move the Robber'}
                {state.phase === 'roll' && `${playerNames[state.currentPlayer]}'s turn — Roll the dice!`}
                {state.phase === 'build' &&
                  (buildMode
                    ? `Tap a glowing ${buildMode} spot on the island`
                    : `${playerNames[state.currentPlayer]}: Build, trade 3:1, or End Turn`)}
              </>
            )}
          {state.raidIn !== null && state.phase !== 'finished' && (
            <span className="mx-2 text-rose-300">Raid in {state.raidIn} roll{state.raidIn === 1 ? '' : 's'} ·</span>
          )}
          {state.phase === 'finished' && `${playerNames[state.winner ?? 0]} wins the island!`}
        </div>
      </div>

      <aside className="flex shrink-0 flex-col gap-2.5 overflow-y-auto border-t border-[#2B2638] bg-[#16131C]/95 p-3.5 lg:w-80 lg:border-l lg:border-t-0">
        {/* VP Scoreboard */}
        <div className="grid grid-cols-2 gap-2">
          {players.map((pl) => {
            const vp = getPlayerVP(state, pl.index);
            const active = state.currentPlayer === pl.index && state.phase !== 'finished';
            return (
              <div
                key={pl.index}
                className={`rounded-2xl border p-2 ${
                  active
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-[#332E42] bg-[#1C1924]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FAF6F0]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pl.colorHex }} />
                  <span className="truncate">{pl.name}</span>
                  {pl.isBot && (
                    <span className="ml-auto rounded bg-sky-500/20 px-1 py-0.5 text-[8.5px] font-bold uppercase text-sky-300">
                      Bot
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-bold text-[#FAF6F0]">{vp}</span>
                  <span className="text-[10px] text-[#A69EB5]">/ {state.winVp} VP</span>
                </div>
                {state.edition === 'knights' && (
                  <div className="text-[9.5px] text-sky-300">Knights {state.knights[pl.index]}</div>
                )}
                <div className="text-[9.5px] text-[#A69EB5]">
                  Road {state.longestRoadLengths[pl.index] ?? 0}
                  {state.longestRoadOwner === pl.index ? ' · +2!' : ''}
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Player Resource Hand */}
        <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-2.5">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#A69EB5]">
            {playerNames[state.currentPlayer]}&apos;s Resources
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {ALL_RESOURCES.map((res) => (
              <SettlersResourceCard key={res} resource={res} count={hand[res]} />
            ))}
          </div>
        </div>

        {/* Turn Actions */}
        {isBotTurn && (
          <div className="rounded-2xl border border-sky-400/40 bg-sky-500/15 px-3 py-2.5 text-center text-xs font-semibold text-sky-200">
            🤖 {playerNames[state.currentPlayer]} is making a move…
          </div>
        )}

        {state.phase === 'roll' && !isBotTurn && (
          <button
            type="button"
            onClick={handleRoll}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#14111A] active:scale-[0.98]"
          >
            <Dices className="h-4 w-4" />
            Roll Dice ({playerNames[state.currentPlayer]})
          </button>
        )}

        {state.phase === 'build' && !isBotTurn && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={!canRoad}
                onClick={() => setBuildMode((m) => (m === 'road' ? null : 'road'))}
                className={`flex flex-col items-center rounded-xl border p-2 text-[11px] font-semibold disabled:opacity-35 ${
                  buildMode === 'road'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-[#332E42] bg-[#262232] text-[#E8E0F2]'
                }`}
              >
                <Route className="h-4 w-4" />
                <span>{state.edition === 'voyage' ? 'Road / Ship' : 'Road'}</span>
                <span className="text-[9px] text-[#A69EB5]">
                  {state.edition === 'voyage' ? '🌲🧱 / 🌲🐑' : '🌲+🧱'}
                </span>
              </button>
              <button
                type="button"
                disabled={!canSettlement}
                onClick={() => setBuildMode((m) => (m === 'settlement' ? null : 'settlement'))}
                className={`flex flex-col items-center rounded-xl border p-2 text-[11px] font-semibold disabled:opacity-35 ${
                  buildMode === 'settlement'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-[#332E42] bg-[#262232] text-[#E8E0F2]'
                }`}
              >
                <Home className="h-4 w-4" />
                <span>Settle</span>
                <span className="text-[9px] text-[#A69EB5]">🌲🧱🐑🌾</span>
              </button>
              <button
                type="button"
                disabled={!canCity}
                onClick={() => setBuildMode((m) => (m === 'city' ? null : 'city'))}
                className={`flex flex-col items-center rounded-xl border p-2 text-[11px] font-semibold disabled:opacity-35 ${
                  buildMode === 'city'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-[#332E42] bg-[#262232] text-[#E8E0F2]'
                }`}
              >
                <Castle className="h-4 w-4" />
                <span>City</span>
                <span className="text-[9px] text-[#A69EB5]">2🌾+3⛰️</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setTradeOpen((v) => !v)}
                className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] px-2.5 py-2 text-xs font-semibold text-[#E8E0F2]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                3:1 Trade
              </button>
              <button
                type="button"
                onClick={handleEndTurn}
                className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-[#14111A]"
              >
                End Turn
              </button>
            </div>

            {state.edition === 'knights' && (
              <button
                type="button"
                disabled={!canAfford(hand, KNIGHT_COST)}
                onClick={() => {
                  sfx.build();
                  setState(trainKnight(stateRef.current, playerNames));
                }}
                className="w-full rounded-xl border border-sky-400/50 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 disabled:opacity-35"
              >
                Train Knight 🐑⛰️ · you have {state.knights[state.currentPlayer]}
              </button>
            )}

            {tradeOpen && (
              <div className="space-y-2 rounded-xl border border-[#332E42] bg-[#1C1924] p-2.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#A69EB5]">Give 3:</span>
                  <select
                    value={tradeGive}
                    onChange={(e) => setTradeGive(e.target.value as ResourceType)}
                    className="flex-1 rounded-lg border border-[#332E42] bg-[#262232] px-2 py-1 text-xs"
                  >
                    {ALL_RESOURCES.map((r) => (
                      <option key={r} value={r}>
                        {RESOURCE_META[r].emoji} {RESOURCE_META[r].label} ({hand[r]})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[#A69EB5]">Get 1:</span>
                  <select
                    value={tradeGet}
                    onChange={(e) => setTradeGet(e.target.value as ResourceType)}
                    className="flex-1 rounded-lg border border-[#332E42] bg-[#262232] px-2 py-1 text-xs"
                  >
                    {ALL_RESOURCES.map((r) => (
                      <option key={r} value={r}>
                        {RESOURCE_META[r].emoji} {RESOURCE_META[r].label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!canTrade}
                  onClick={handleTrade}
                  className="w-full rounded-lg bg-emerald-500 py-1.5 font-bold text-[#0F1B15] disabled:opacity-35"
                >
                  Confirm Trade
                </button>
              </div>
            )}
          </div>
        )}

        {/* Log Feed */}
        <div className="max-h-28 flex-1 overflow-y-auto rounded-2xl border border-[#332E42] bg-[#1C1924] p-2.5">
          <ul className="space-y-1 text-[11px] text-[#D7CFE3]">
            {state.log.map((line, i) => (
              <li key={i} className={i === 0 ? 'font-semibold text-[#FAF6F0]' : 'opacity-75'}>
                {line}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={handleRestart}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs font-semibold text-amber-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Island
        </button>
      </aside>
    </div>
  );
}
