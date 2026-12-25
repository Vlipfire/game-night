import { Building2, Dices, Flag, Home, KeyRound, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  applyTycoonRoll,
  buildTycoonHouse,
  buyTycoonProperty,
  canBuildHouseOn,
  createTycoonState,
  endTycoonTurn,
  finishByNetWorth,
  getNetWorth,
  passTycoonProperty,
  payTycoonBail,
  tileIndexToRingCoords,
  TYCOON_BAIL,
  TYCOON_BOARD_SIZE,
  TYCOON_TILES,
  type TycoonState,
} from '@shared/games/propertyTycoon';
import type { ArcadeGameResult } from './Connect4Board3D';
import {
  attachOrbitController,
  create3DDieMesh,
  createTabletopScene,
  createTycoonTileTexture,
  getDieEulerForValue,
  type CameraPreset,
  type OrbitController,
} from './sceneUtils';
import { sfx } from './soundFx';

interface TycoonBoard3DProps {
  playerNames: [string, string];
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

const CELL = 1.36;
const RING_SPAN = 7 * CELL;

function tileWorldPos(index: number, playerOffset = 0, y = 0.2): THREE.Vector3 {
  const { row, col } = tileIndexToRingCoords(index);
  const x = (col - 3) * CELL + playerOffset;
  const z = (row - 3) * CELL + (playerOffset !== 0 ? -playerOffset * 0.6 : 0);
  return new THREE.Vector3(x, y, z);
}

function createToken(player: 0 | 1): THREE.Group {
  const g = new THREE.Group();
  const color = player === 0 ? '#f59e0b' : '#fb7185';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.45 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 18), mat);
  base.position.y = 0.07;
  base.castShadow = true;
  if (player === 0) {
    // Crown-like top hat token
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 16), mat);
    mid.position.y = 0.3;
    mid.castShadow = true;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 16), mat);
    brim.position.y = 0.46;
    brim.castShadow = true;
    g.add(base, mid, brim);
  } else {
    // Faceted gem trophy token
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat);
    gem.position.y = 0.38;
    gem.castShadow = true;
    g.add(base, gem);
  }
  return g;
}

export function TycoonBoard3D({
  playerNames,
  cameraPreset,
  onFinish,
  resetToken,
}: TycoonBoard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<TycoonState>(() => createTycoonState());
  const [showBuildDrawer, setShowBuildDrawer] = useState(false);
  const [animating, setAnimating] = useState(false);
  const stateRef = useRef(state);
  const orbitRef = useRef<OrbitController | null>(null);
  const finishedReportedRef = useRef(false);
  const sceneApiRef = useRef<{
    syncBuildings: (next: TycoonState) => void;
    animateMove: (next: TycoonState, player: 0 | 1, from: number, dice: [number, number]) => void;
    resetVisuals: (next: TycoonState) => void;
  } | null>(null);

  stateRef.current = state;

  function reportIfFinished(next: TycoonState) {
    if (next.phase !== 'finished' || next.winner === null || finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    sfx.victory();
    const mins = Math.max(1, Math.round((Date.now() - next.startedAt) / 60000));
    onFinish({
      gameTitle: 'Property Tycoon (3D)',
      outcome: next.winner === 'draw' ? 'tie' : next.winner === 0 ? 'player1' : 'player2',
      scorePlayer1: getNetWorth(next, 0),
      scorePlayer2: getNetWorth(next, 1),
      durationMinutes: mins,
      note: next.winReason ?? 'Fast 2-player tycoon match!',
    });
  }

  useEffect(() => {
    const fresh = createTycoonState();
    finishedReportedRef.current = false;
    setState(fresh);
    setShowBuildDrawer(false);
    setAnimating(false);
    sceneApiRef.current?.resetVisuals(fresh);
  }, [resetToken]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.16, radius: 13.8, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.85, radius: 11.8, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI, phi: 0.85, radius: 11.8, target: new THREE.Vector3(0, 0, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0.48, phi: 0.78, radius: 13.2, target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset]);

  function handleRoll() {
    const cur = stateRef.current;
    if (cur.phase !== 'roll' || animating) return;
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    const from = cur.positions[cur.currentPlayer];
    const next = applyTycoonRoll(cur, d1, d2, playerNames);
    setAnimating(true);
    sfx.dice();
    setState(next);
    sceneApiRef.current?.animateMove(next, cur.currentPlayer, from, [d1, d2]);
    sceneApiRef.current?.syncBuildings(next);

    window.setTimeout(() => {
      setAnimating(false);
      if (next.phase === 'finished') reportIfFinished(next);
    }, 900);
  }

  function handleBuy() {
    const next = buyTycoonProperty(stateRef.current, playerNames);
    sfx.cash();
    setState(next);
    sceneApiRef.current?.syncBuildings(next);
  }

  function handlePass() {
    const next = passTycoonProperty(stateRef.current, playerNames);
    setState(next);
  }

  function handleBail() {
    const next = payTycoonBail(stateRef.current, playerNames);
    sfx.cash();
    setState(next);
  }

  function handleBuild(tileIndex: number) {
    const next = buildTycoonHouse(stateRef.current, tileIndex, playerNames);
    sfx.build();
    setState(next);
    sceneApiRef.current?.syncBuildings(next);
  }

  function handleEndTurn() {
    const next = endTycoonTurn(stateRef.current, playerNames);
    setShowBuildDrawer(false);
    setState(next);
  }

  function handleFinishNetWorth() {
    if (!window.confirm('End match and determine winner by total net worth?')) return;
    const next = finishByNetWorth(stateRef.current, playerNames);
    setState(next);
    reportIfFinished(next);
  }

  function handleRestart() {
    const fresh = createTycoonState();
    finishedReportedRef.current = false;
    setState(fresh);
    setShowBuildDrawer(false);
    setAnimating(false);
    sceneApiRef.current?.resetVisuals(fresh);
  }

  const buildableTiles = useMemo(
    () =>
      TYCOON_TILES.filter((t) => canBuildHouseOn(state, state.currentPlayer, t.index)),
    [state],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ctx = createTabletopScene(container);
    const { scene, camera, renderer } = ctx;

    // Outer walnut board rim
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(RING_SPAN + 0.55, 0.28, RING_SPAN + 0.55),
      new THREE.MeshStandardMaterial({ color: '#3b2419', roughness: 0.6 }),
    );
    base.position.y = -0.02;
    base.castShadow = true;
    base.receiveShadow = true;
    scene.add(base);

    // Emerald baize center felt
    const center = new THREE.Mesh(
      new THREE.BoxGeometry(5 * CELL - 0.1, 0.12, 5 * CELL - 0.1),
      new THREE.MeshStandardMaterial({ color: '#134e3b', roughness: 0.85 }),
    );
    center.position.y = 0.08;
    center.receiveShadow = true;
    scene.add(center);

    // Chance & Community Chest 3D Card Stacks in the center
    const chestStack = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.24, 1.1),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 }),
    );
    chestStack.position.set(-1.35, 0.24, -1.25);
    chestStack.rotation.y = Math.PI / 4;
    chestStack.castShadow = true;
    scene.add(chestStack);

    const chanceStack = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.24, 1.1),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.4 }),
    );
    chanceStack.position.set(1.35, 0.24, 1.25);
    chanceStack.rotation.y = Math.PI / 4;
    chanceStack.castShadow = true;
    scene.add(chanceStack);

    // 24 Perimeter Textured Tiles
    const tileGeo = new THREE.BoxGeometry(CELL - 0.05, 0.1, CELL - 0.05);
    for (const def of TYCOON_TILES) {
      const { side } = tileIndexToRingCoords(def.index);
      const isCorner =
        def.kind === 'go' || def.kind === 'jail' || def.kind === 'parking' || def.kind === 'gotojail';
      const subText = def.price
        ? `$${def.price}`
        : def.taxAmount
          ? `-$${def.taxAmount}`
          : undefined;
      const tex = createTycoonTileTexture(def.shortName, def.colorHex, subText, isCorner);
      const mesh = new THREE.Mesh(
        tileGeo,
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }),
      );
      mesh.position.copy(tileWorldPos(def.index, 0, 0.12));
      if (side === 'left') mesh.rotation.y = -Math.PI / 2;
      else if (side === 'top') mesh.rotation.y = Math.PI;
      else if (side === 'right') mesh.rotation.y = Math.PI / 2;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }

    // Group for ownership markers, houses & hotels
    const buildGroup = new THREE.Group();
    scene.add(buildGroup);

    const markerGeo = new THREE.BoxGeometry(CELL - 0.28, 0.045, 0.14);
    const houseGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const hotelGeo = new THREE.BoxGeometry(0.32, 0.34, 0.24);
    const p1Mat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3 });
    const p2Mat = new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.3 });
    const houseMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.35 });
    const hotelMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 });

    const syncBuildings = (next: TycoonState) => {
      while (buildGroup.children.length > 0) buildGroup.remove(buildGroup.children[0]);
      for (const def of TYCOON_TILES) {
        const prop = next.properties[def.index];
        if (!prop || prop.owner === null) continue;
        const pos = tileWorldPos(def.index, 0, 0.19);
        const { side } = tileIndexToRingCoords(def.index);

        // Ownership ribbon strip
        const strip = new THREE.Mesh(markerGeo, prop.owner === 0 ? p1Mat : p2Mat);
        strip.position.copy(pos);
        if (side === 'bottom') strip.position.z += 0.52;
        else if (side === 'top') strip.position.z -= 0.52;
        else if (side === 'left') {
          strip.position.x -= 0.52;
          strip.rotation.y = Math.PI / 2;
        } else {
          strip.position.x += 0.52;
          strip.rotation.y = Math.PI / 2;
        }
        buildGroup.add(strip);

        // 3D Houses or Hotel
        if (prop.houses === 5) {
          const hotel = new THREE.Mesh(hotelGeo, hotelMat);
          hotel.position.set(pos.x, 0.34, pos.z);
          hotel.castShadow = true;
          buildGroup.add(hotel);
        } else if (prop.houses > 0) {
          for (let h = 0; h < prop.houses; h++) {
            const house = new THREE.Mesh(houseGeo, houseMat);
            const offset = (h - (prop.houses - 1) / 2) * 0.24;
            house.position.set(
              pos.x + (side === 'bottom' || side === 'top' ? offset : 0),
              0.27,
              pos.z + (side === 'left' || side === 'right' ? offset : 0),
            );
            house.castShadow = true;
            buildGroup.add(house);
          }
        }
      }
    };

    // Tokens
    const tokens = [createToken(0), createToken(1)];
    tokens[0].position.copy(tileWorldPos(0, -0.22, 0.17));
    tokens[1].position.copy(tileWorldPos(0, 0.22, 0.17));
    scene.add(tokens[0], tokens[1]);

    // Twin 3D Dice
    const die1 = create3DDieMesh(0.58);
    const die2 = create3DDieMesh(0.58);
    const d1Rest = new THREE.Vector3(-0.55, 0.44, 0.0);
    const d2Rest = new THREE.Vector3(0.55, 0.44, 0.0);
    die1.position.copy(d1Rest);
    die2.position.copy(d2Rest);
    scene.add(die1, die2);

    let diceAnim: { elapsed: number; dur: number; e1: THREE.Euler; e2: THREE.Euler } | null = null;
    let tokenAnim: {
      player: 0 | 1;
      steps: Array<{ from: THREE.Vector3; to: THREE.Vector3 }>;
      elapsed: number;
    } | null = null;

    const resetVisuals = (next: TycoonState) => {
      diceAnim = null;
      tokenAnim = null;
      tokens[0].position.copy(tileWorldPos(next.positions[0], -0.22, 0.17));
      tokens[1].position.copy(tileWorldPos(next.positions[1], 0.22, 0.17));
      die1.position.copy(d1Rest);
      die2.position.copy(d2Rest);
      syncBuildings(next);
    };

    const animateMove = (next: TycoonState, player: 0 | 1, from: number, dice: [number, number]) => {
      diceAnim = {
        elapsed: 0,
        dur: 0.48,
        e1: getDieEulerForValue(dice[0]),
        e2: getDieEulerForValue(dice[1]),
      };
      const target = next.positions[player];
      const off = player === 0 ? -0.22 : 0.22;
      const steps: Array<{ from: THREE.Vector3; to: THREE.Vector3 }> = [];
      let cur = from;
      let guard = 0;
      while (cur !== target && guard < TYCOON_BOARD_SIZE) {
        const nxt = (cur + 1) % TYCOON_BOARD_SIZE;
        steps.push({ from: tileWorldPos(cur, off, 0.17), to: tileWorldPos(nxt, off, 0.17) });
        cur = nxt;
        guard++;
      }
      if (steps.length > 0 && steps.length <= 12) {
        tokenAnim = { player, steps, elapsed: -0.35 };
      } else {
        // Direct jump (e.g., Go to Jail or card teleport)
        tokens[player].position.copy(tileWorldPos(target, off, 0.17));
      }
    };

    sceneApiRef.current = { syncBuildings, animateMove, resetVisuals };
    syncBuildings(stateRef.current);

    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0.48, phi: 0.78, radius: 13.2, target: new THREE.Vector3(0, 0, 0) },
      { minRadius: 7, maxRadius: 21 },
    );
    orbitRef.current = orbit;

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      orbit.update();

      if (diceAnim) {
        diceAnim.elapsed += dt;
        const p = Math.min(1, diceAnim.elapsed / diceAnim.dur);
        if (p < 1) {
          die1.rotation.x += dt * 15;
          die1.rotation.z += dt * 11;
          die2.rotation.y += dt * 14;
          die2.rotation.x += dt * 12;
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
            const dur = 0.085;
            const t = Math.min(1, tokenAnim.elapsed / dur);
            tokens[tokenAnim.player].position.lerpVectors(seg.from, seg.to, t);
            tokens[tokenAnim.player].position.y += Math.sin(t * Math.PI) * 0.32;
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

  const pendingDef =
    state.pendingPurchaseTile !== null ? TYCOON_TILES[state.pendingPurchaseTile] : null;
  const nw0 = getNetWorth(state, 0);
  const nw1 = getNetWorth(state, 1);

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
        {/* Floating Free Parking Pot badge */}
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-emerald-500/40 bg-[#121016]/85 px-2.5 py-1 text-xs font-semibold text-emerald-300 backdrop-blur">
          Free Parking Pot: ${state.freeParkingPot}
        </div>
      </div>

      <aside className="flex shrink-0 flex-col gap-2.5 overflow-y-auto border-t border-[#2B2638] bg-[#16131C]/95 p-3.5 lg:w-80 lg:border-l lg:border-t-0">
        {/* Player Cash / Net Worth Strip */}
        <div className="grid grid-cols-2 gap-2">
          {[0, 1].map((idx) => {
            const pIdx = idx as 0 | 1;
            const nw = idx === 0 ? nw0 : nw1;
            const propCount = Object.values(state.properties).filter((p) => p.owner === pIdx).length;
            const active = state.currentPlayer === pIdx && state.phase !== 'finished';
            return (
              <div
                key={idx}
                className={`rounded-2xl border p-2.5 ${
                  active
                    ? idx === 0
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-rose-400 bg-rose-500/15'
                    : 'border-[#332E42] bg-[#1C1924]'
                }`}
              >
                <div className={`flex items-center justify-between text-[11px] font-semibold ${idx === 0 ? 'text-amber-300' : 'text-rose-300'}`}>
                  <span className="truncate">{playerNames[idx]}</span>
                  {state.inJail[pIdx] && <span className="rounded bg-red-500/20 px-1 text-[9px] text-red-300">JAIL</span>}
                </div>
                <div className="text-xl font-bold text-[#FAF6F0]">${state.cash[pIdx]}</div>
                <div className="text-[10px] text-[#A69EB5]">
                  {propCount} deeds · NW ${nw}
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Card Toast */}
        {state.activeCard && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-2.5 text-xs text-amber-100">
            <div className="font-bold uppercase tracking-wider text-amber-300">
              {state.activeCard.deck === 'chance' ? 'Chance' : 'Community Chest'}
            </div>
            <div className="mt-0.5">{state.activeCard.text}</div>
          </div>
        )}

        {/* Turn Controls */}
        {state.phase === 'roll' && (
          <div className="space-y-2">
            {state.inJail[state.currentPlayer] && state.cash[state.currentPlayer] >= TYCOON_BAIL && (
              <button
                type="button"
                onClick={handleBail}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Pay ${TYCOON_BAIL} Bail to Leave Jail
              </button>
            )}
            <button
              type="button"
              disabled={animating}
              onClick={handleRoll}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#14111A] active:scale-[0.98] disabled:opacity-40"
            >
              <Dices className="h-4 w-4" />
              {animating ? 'Rolling…' : `Roll Dice (${playerNames[state.currentPlayer]})`}
            </button>
          </div>
        )}

        {state.phase === 'decision' && pendingDef && (
          <div className="rounded-2xl border border-amber-400/40 bg-[#1C1924] p-3">
            <div className="flex items-center gap-2">
              {pendingDef.colorHex && (
                <span
                  className="h-3.5 w-3.5 rounded"
                  style={{ backgroundColor: pendingDef.colorHex }}
                />
              )}
              <span className="text-sm font-bold text-[#FAF6F0]">{pendingDef.name}</span>
            </div>
            <div className="mt-1 text-xs text-[#C8C0D6]">
              Price: <strong className="text-amber-300">${pendingDef.price}</strong> · Base rent ${pendingDef.baseRent}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleBuy}
                className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-[#0F1B15]"
              >
                Buy (${pendingDef.price})
              </button>
              <button
                type="button"
                onClick={handlePass}
                className="rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs font-semibold text-[#E8E0F2]"
              >
                Pass
              </button>
            </div>
          </div>
        )}

        {state.phase === 'end_turn' && (
          <button
            type="button"
            onClick={handleEndTurn}
            className="w-full rounded-2xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#14111A] active:scale-[0.98]"
          >
            {state.lastDice && state.lastDice[0] === state.lastDice[1] && !state.inJail[state.currentPlayer] && state.doublesStreak > 0
              ? 'Doubles! Roll Again'
              : 'End Turn'}
          </button>
        )}

        {/* Build Houses/Hotels Toggle */}
        {state.phase !== 'finished' && buildableTiles.length > 0 && (
          <button
            type="button"
            onClick={() => setShowBuildDrawer((v) => !v)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200"
          >
            <Building2 className="h-3.5 w-3.5" />
            Build Houses / Hotels ({buildableTiles.length})
          </button>
        )}

        {showBuildDrawer && buildableTiles.length > 0 && (
          <div className="space-y-1.5 rounded-2xl border border-[#332E42] bg-[#1C1924] p-2.5">
            {buildableTiles.map((t) => {
              const houses = state.properties[t.index]?.houses ?? 0;
              return (
                <button
                  key={t.index}
                  type="button"
                  onClick={() => handleBuild(t.index)}
                  className="flex w-full items-center justify-between rounded-xl bg-[#262232] px-2.5 py-2 text-xs hover:bg-[#322C42]"
                >
                  <span className="flex items-center gap-1.5 font-medium text-[#FAF6F0]">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: t.colorHex }} />
                    {t.shortName}
                    <span className="text-[10px] text-[#A69EB5]">
                      ({houses === 4 ? '→ Hotel' : `${houses}H`})
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                    <Home className="h-3 w-3" /> ${t.houseCost}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Log Feed */}
        <div className="max-h-36 flex-1 overflow-y-auto rounded-2xl border border-[#332E42] bg-[#1C1924] p-2.5">
          <ul className="space-y-1 text-[11px] text-[#D7CFE3]">
            {state.log.map((line, i) => (
              <li key={i} className={i === 0 ? 'font-semibold text-[#FAF6F0]' : 'opacity-75'}>
                {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={state.phase === 'finished'}
            onClick={handleFinishNetWorth}
            className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] px-2 py-2 text-[11px] font-semibold text-[#E8E0F2] disabled:opacity-40"
          >
            <Flag className="h-3.5 w-3.5" />
            Count NW
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="flex items-center justify-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] px-2 py-2 text-[11px] font-semibold text-amber-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </aside>
    </div>
  );
}
