import { ArrowLeftRight, Castle, Dices, Home, RotateCcw, Route } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  SETTLERS_WIN_VP,
  tradeWithBank,
  upgradeToCity,
  type HexTerrain,
  type ResourceType,
  type SettlerState,
} from '@shared/games/islandSettlers';
import type { ArcadeGameResult } from './Connect4Board3D';
import {
  attachOrbitController,
  create3DDieMesh,
  createChitTexture,
  createTabletopScene,
  getDieEulerForValue,
  type CameraPreset,
  type OrbitController,
} from './sceneUtils';
import { sfx } from './soundFx';

import type { ArcadePlayer } from '@shared/games/players';

interface SettlersBoard3DProps {
  players: ArcadePlayer[];
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

type BuildMode = 'road' | 'settlement' | 'city' | null;

const TERRAIN_COLOR: Record<HexTerrain, string> = {
  wood: '#2f6d3a',
  brick: '#b45339',
  sheep: '#86c25b',
  wheat: '#e4b73e',
  ore: '#6b7280',
  desert: '#d6be8f',
};

const RESOURCE_META: Record<ResourceType, { label: string; emoji: string; pill: string }> = {
  wood: { label: 'Wood', emoji: '🌲', pill: 'bg-green-900/50 border-green-500/40 text-green-200' },
  brick: { label: 'Brick', emoji: '🧱', pill: 'bg-orange-900/50 border-orange-500/40 text-orange-200' },
  sheep: { label: 'Sheep', emoji: '🐑', pill: 'bg-lime-900/50 border-lime-500/40 text-lime-200' },
  wheat: { label: 'Wheat', emoji: '🌾', pill: 'bg-amber-900/50 border-amber-500/40 text-amber-200' },
  ore: { label: 'Ore', emoji: '⛰️', pill: 'bg-slate-700/60 border-slate-400/40 text-slate-200' },
};

function createSettlementMesh(colorHex: string, isCity: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.2 });
  if (!isCity) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.22), mat);
    body.position.y = 0.1;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 4), mat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.29;
    roof.castShadow = true;
    g.add(body, roof);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.26), mat);
    base.position.y = 0.12;
    base.castShadow = true;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.44, 0.24), mat);
    tower.position.set(0.08, 0.22, 0);
    tower.castShadow = true;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 4), mat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0.08, 0.54, 0);
    spire.castShadow = true;
    g.add(base, tower, spire);
  }
  return g;
}

export function SettlersBoard3D({
  players,
  cameraPreset,
  onFinish,
  resetToken,
}: SettlersBoard3DProps) {
  const playerNames = players.map((p) => p.name);
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<SettlerState>(() =>
    createSettlersState(Math.random, Date.now(), players.length),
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
      gameTitle: 'Island Settlers (3D)',
      outcome: next.winner === 0 ? 'player1' : 'player2',
      scorePlayer1: getPlayerVP(next, 0),
      scorePlayer2: getPlayerVP(next, 1),
      durationMinutes: mins,
      note: `Reached ${getPlayerVP(next, next.winner)} VP on the island!`,
    });
  }

  useEffect(() => {
    const fresh = createSettlersState(Math.random, Date.now(), players.length);
    finishedReportedRef.current = false;
    setState(fresh);
    setBuildMode(null);
    setTradeOpen(false);
    sceneApiRef.current?.rebuildIsland(fresh);
    sceneApiRef.current?.rebuildPieces(fresh, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken, players.length]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.16, radius: 13.5, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.85, radius: 11.8, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI, phi: 0.85, radius: 11.8, target: new THREE.Vector3(0, 0, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0.35, phi: 0.78, radius: 12.8, target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset]);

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
  }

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
    const fresh = createSettlersState();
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

    const ctx = createTabletopScene(container);
    const { scene, camera, renderer } = ctx;

    // Shimmering ocean disc surrounding the island
    const ocean = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 0.22, 48),
      new THREE.MeshStandardMaterial({ color: '#0e4f78', roughness: 0.25, metalness: 0.18 }),
    );
    ocean.position.y = -0.1;
    ocean.receiveShadow = true;
    scene.add(ocean);

    const islandGroup = new THREE.Group();
    const piecesGroup = new THREE.Group();
    const interactGroup = new THREE.Group();
    scene.add(islandGroup, piecesGroup, interactGroup);

    const hexHitTargets: THREE.Mesh[] = [];
    const vertexHitTargets: THREE.Mesh[] = [];
    const edgeHitTargets: THREE.Mesh[] = [];

    // Twin 3D dice resting off the coast
    const die1 = create3DDieMesh(0.56);
    const die2 = create3DDieMesh(0.56);
    const d1Rest = new THREE.Vector3(5.6, 0.3, -1.0);
    const d2Rest = new THREE.Vector3(5.6, 0.3, 0.2);
    die1.position.copy(d1Rest);
    die2.position.copy(d2Rest);
    scene.add(die1, die2);

    let robberMesh: THREE.Mesh | null = null;
    let diceAnim: { elapsed: number; dur: number; e1: THREE.Euler; e2: THREE.Euler } | null = null;

    // Build Hex Island geometry
    const hexGeo = new THREE.CylinderGeometry(HEX_SIZE * 0.96, HEX_SIZE * 0.99, 0.36, 6);
    const chitGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.06, 24);

    const rebuildIsland = (next: SettlerState) => {
      while (islandGroup.children.length > 0) islandGroup.remove(islandGroup.children[0]);
      hexHitTargets.length = 0;

      for (const hex of next.hexes) {
        const mat = new THREE.MeshStandardMaterial({
          color: TERRAIN_COLOR[hex.terrain],
          roughness: 0.72,
        });
        const tile = new THREE.Mesh(hexGeo, mat);
        tile.position.set(hex.x, 0.16, hex.z);
        tile.castShadow = true;
        tile.receiveShadow = true;
        tile.userData = { kind: 'hex', hexId: hex.id };
        islandGroup.add(tile);
        hexHitTargets.push(tile);

        // Minimal 3D terrain props for rich tabletop feel
        if (hex.terrain === 'wood') {
          const treeMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.8 });
          for (const [ox, oz] of [[-0.45, -0.3], [0.42, -0.25], [0.1, 0.45]]) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), treeMat);
            cone.position.set(hex.x + ox, 0.54, hex.z + oz);
            cone.castShadow = true;
            islandGroup.add(cone);
          }
        } else if (hex.terrain === 'ore') {
          const rockMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 });
          const peak = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 5), rockMat);
          peak.position.set(hex.x - 0.38, 0.58, hex.z - 0.32);
          peak.castShadow = true;
          islandGroup.add(peak);
        } else if (hex.terrain === 'brick') {
          const hillMat = new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.8 });
          const hill = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.18, 6), hillMat);
          hill.position.set(hex.x + 0.38, 0.4, hex.z + 0.32);
          islandGroup.add(hill);
        }

        if (hex.number !== null) {
          const chit = new THREE.Mesh(
            chitGeo,
            new THREE.MeshStandardMaterial({ map: createChitTexture(hex.number), roughness: 0.45 }),
          );
          chit.position.set(hex.x, 0.36, hex.z);
          chit.userData = { kind: 'hex', hexId: hex.id };
          islandGroup.add(chit);
          hexHitTargets.push(chit);
        }
      }

      // Robber pawn
      robberMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.24, 0.56, 16),
        new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.35, metalness: 0.2 }),
      );
      robberMesh.castShadow = true;
      const rHex = next.hexes[next.robberHexId];
      robberMesh.position.set(rHex.x, 0.62, rHex.z);
      islandGroup.add(robberMesh);
    };

    const padGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16);
    const roadSlotGeo = new THREE.BoxGeometry(0.76, 0.09, 0.16);
    const roadMeshGeo = new THREE.BoxGeometry(0.74, 0.12, 0.16);
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.85,
    });
    const roadGlowMat = new THREE.MeshStandardMaterial({
      color: '#a7f3d0',
      emissive: '#10b981',
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.85,
    });

    const rebuildPieces = (next: SettlerState, mode: BuildMode) => {
      while (piecesGroup.children.length > 0) piecesGroup.remove(piecesGroup.children[0]);
      while (interactGroup.children.length > 0) interactGroup.remove(interactGroup.children[0]);
      vertexHitTargets.length = 0;
      edgeHitTargets.length = 0;

      if (robberMesh) {
        const rh = next.hexes[next.robberHexId];
        robberMesh.position.set(rh.x, 0.62, rh.z);
      }

      // Placed Roads
      for (const e of next.edges) {
        if (e.owner === null) continue;
        const rMesh = new THREE.Mesh(
          roadMeshGeo,
          new THREE.MeshStandardMaterial({
            color: players[e.owner]?.colorHex ?? '#f59e0b',
            roughness: 0.35,
          }),
        );
        rMesh.position.set(e.x, 0.4, e.z);
        rMesh.rotation.y = e.angleY;
        rMesh.castShadow = true;
        piecesGroup.add(rMesh);
      }

      // Placed Settlements & Cities
      for (const v of next.vertices) {
        if (v.owner === null || !v.building) continue;
        const color = players[v.owner]?.colorHex ?? '#f59e0b';
        const mesh = createSettlementMesh(color, v.building === 'city');
        mesh.position.set(v.x, 0.34, v.z);
        piecesGroup.add(mesh);
      }

      // Interactive glowing markers for valid placements
      const showSettlements =
        next.phase === 'setup_settlement' || (next.phase === 'build' && mode === 'settlement');
      const showCities = next.phase === 'build' && mode === 'city';
      const showRoads = next.phase === 'setup_road' || (next.phase === 'build' && mode === 'road');

      if (showSettlements) {
        for (const vid of getValidSettlementVertices(next, next.currentPlayer)) {
          const v = next.vertices[vid];
          const pad = new THREE.Mesh(padGeo, glowMat);
          pad.position.set(v.x, 0.4, v.z);
          pad.userData = { kind: 'vertex', id: vid };
          interactGroup.add(pad);
          vertexHitTargets.push(pad);
        }
      }

      if (showCities) {
        for (const vid of getValidCityVertices(next, next.currentPlayer)) {
          const v = next.vertices[vid];
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 10, 20), glowMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(v.x, 0.44, v.z);
          ring.userData = { kind: 'vertex', id: vid };
          interactGroup.add(ring);
          vertexHitTargets.push(ring);
        }
      }

      if (showRoads) {
        for (const eid of getValidRoadEdges(next, next.currentPlayer)) {
          const e = next.edges[eid];
          const slot = new THREE.Mesh(roadSlotGeo, roadGlowMat);
          slot.position.set(e.x, 0.4, e.z);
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
      { theta: 0.35, phi: 0.78, radius: 12.8, target: new THREE.Vector3(0, 0, 0) },
      {
        minRadius: 6.5,
        maxRadius: 21,
        onTap: (x, y) => {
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

  const hand = state.resources[state.currentPlayer];

  const canRoad = canAfford(hand, BUILD_COSTS.road);
  const canSettlement = canAfford(hand, BUILD_COSTS.settlement);
  const canCity = canAfford(hand, BUILD_COSTS.city) && getValidCityVertices(state, state.currentPlayer).length > 0;
  const canTrade = hand[tradeGive] >= 3 && tradeGive !== tradeGet;

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
        {/* Contextual Banner */}
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-amber-500/35 bg-[#121016]/85 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
          {state.phase === 'setup_settlement' && `${playerNames[state.currentPlayer]}: Tap a glowing corner for settlement`}
          {state.phase === 'setup_road' && `${playerNames[state.currentPlayer]}: Tap a glowing edge for road`}
          {state.phase === 'move_robber' && 'Rolled 7! Tap any hex tile to move the Robber'}
          {state.phase === 'roll' && `${playerNames[state.currentPlayer]}'s turn — Roll the dice!`}
          {state.phase === 'build' &&
            (buildMode
              ? `Tap a glowing ${buildMode} spot on the island`
              : `${playerNames[state.currentPlayer]}: Build, trade 3:1, or End Turn`)}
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
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-bold text-[#FAF6F0]">{vp}</span>
                  <span className="text-[10px] text-[#A69EB5]">/ {SETTLERS_WIN_VP} VP</span>
                </div>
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
          <div className="grid grid-cols-5 gap-1">
            {ALL_RESOURCES.map((res) => (
              <div
                key={res}
                className={`flex flex-col items-center rounded-lg border py-1 text-center ${RESOURCE_META[res].pill}`}
              >
                <span className="text-xs leading-none">{RESOURCE_META[res].emoji}</span>
                <span className="mt-0.5 text-sm font-bold leading-none">{hand[res]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Turn Actions */}
        {state.phase === 'roll' && (
          <button
            type="button"
            onClick={handleRoll}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#14111A] active:scale-[0.98]"
          >
            <Dices className="h-4 w-4" />
            Roll Dice ({playerNames[state.currentPlayer]})
          </button>
        )}

        {state.phase === 'build' && (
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
                <span>Road</span>
                <span className="text-[9px] text-[#A69EB5]">🌲+🧱</span>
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
