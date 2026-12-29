import { Dices, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  applyChutesRoll,
  CHUTES,
  CHUTES_BOARD_SIZE,
  createChutesState,
  LADDERS,
  squareToGridCoords,
  type ChutesState,
} from '@shared/games/chutesLadders';
import type { ArcadeGameResult } from './Connect4Board3D';
import {
  applyCrispTexture,
  attachOrbitController,
  create3DDieMesh,
  createNumberTileTexture,
  createSparkleSystem,
  createTabletopScene,
  getDieEulerForValue,
  type CameraPreset,
  type OrbitController,
  type StudioTheme,
} from './sceneUtils';
import type { ChutesTheme } from './gameThemes';
import { sfx } from './soundFx';

import type { ArcadePlayer } from '@shared/games/players';

const LOOKS: Record<ChutesTheme, { studio: StudioTheme; frame: string; cells: string[]; rail: string; rung: string }> = {
  storybook: { studio: 'walnut', frame: '#422416', cells: ['#ffe8a3', '#bfe3ff', '#ffd0c2', '#d3f0b8'], rail: '#c47a27', rung: '#eab308' },
  forest: { studio: 'walnut', frame: '#1b3b2b', cells: ['#cfe8a9', '#a9d8b8', '#eadfae', '#bcd98a'], rail: '#7a4a22', rung: '#b9813f' },
  candy: { studio: 'coastal', frame: '#c65b8c', cells: ['#ffd1e8', '#d6f0ff', '#fff0b8', '#e3d4ff'], rail: '#ff7ab6', rung: '#ffffff' },
};

interface ChutesBoard3DProps {
  theme?: ChutesTheme;
  players: ArcadePlayer[];
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

const TILE_SIZE = 0.92;
const BOARD_SPAN = CHUTES_BOARD_SIZE * TILE_SIZE;

function squareToWorld(sq: number, playerIndex: number): THREE.Vector3 {
  if (sq <= 0) {
    return new THREE.Vector3(-BOARD_SPAN / 2 - 0.85, 0.25, BOARD_SPAN / 2 - 1.2 + playerIndex * 0.65);
  }
  const { row, col } = squareToGridCoords(sq);
  const offsets: Array<[number, number]> = [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ];
  const [ox, oz] = offsets[playerIndex % 4];
  const x = (col - (CHUTES_BOARD_SIZE - 1) / 2) * TILE_SIZE + ox;
  const z = ((CHUTES_BOARD_SIZE - 1) / 2 - row) * TILE_SIZE + oz;
  return new THREE.Vector3(x, 0.16, z);
}

function squareCenterWorld(sq: number, y = 0.18): THREE.Vector3 {
  const { row, col } = squareToGridCoords(sq);
  return new THREE.Vector3(
    (col - (CHUTES_BOARD_SIZE - 1) / 2) * TILE_SIZE,
    y,
    ((CHUTES_BOARD_SIZE - 1) / 2 - row) * TILE_SIZE,
  );
}

function buildPawn(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.2,
    metalness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4a351',
    metalness: 0.85,
    roughness: 0.22,
  });
  // Lathe-turned classic wooden pawn profile
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.22, 0.07),
    new THREE.Vector2(0.18, 0.13),
    new THREE.Vector2(0.15, 0.2),
    new THREE.Vector2(0.11, 0.36),
    new THREE.Vector2(0.085, 0.48),
    new THREE.Vector2(0.12, 0.52),
    new THREE.Vector2(0.0, 0.52),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat);
  body.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 10, 20), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.51;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 18), mat);
  head.position.y = 0.65;
  head.castShadow = true;
  g.add(body, collar, head);
  return g;
}

export function ChutesBoard3D({
  theme = 'storybook',
  players,
  cameraPreset,
  onFinish,
  resetToken,
}: ChutesBoard3DProps) {
  const playerNames = players.map((p) => p.name);
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<ChutesState>(() => createChutesState(Date.now(), players.length));
  const [animating, setAnimating] = useState(false);
  const stateRef = useRef(state);
  const orbitRef = useRef<OrbitController | null>(null);
  const finishedReportedRef = useRef(false);
  const sceneApiRef = useRef<{
    animateRoll: (next: ChutesState, prevPos: number) => void;
    resetVisuals: (next: ChutesState) => void;
  } | null>(null);

  stateRef.current = state;

  useEffect(() => {
    const fresh = createChutesState(Date.now(), players.length);
    finishedReportedRef.current = false;
    setState(fresh);
    setAnimating(false);
    sceneApiRef.current?.resetVisuals(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken, players.length]);

  // CPU Bot auto-roll
  useEffect(() => {
    if (state.winner !== null || animating) return;
    if (!players[state.currentPlayer]?.isBot) return;
    const timer = window.setTimeout(() => handleRoll(), 650);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.currentPlayer, state.turns, state.winner, animating, players]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.18, radius: 13.8, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.92, radius: 12.2, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI, phi: 0.92, radius: 12.2, target: new THREE.Vector3(0, 0, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0.42, phi: 0.78, radius: 13.2, target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset]);

  function handleRoll() {
    const cur = stateRef.current;
    if (cur.winner !== null || animating) return;
    const roll = 1 + Math.floor(Math.random() * 6);
    const prevPos = cur.positions[cur.currentPlayer];
    const next = applyChutesRoll(cur, roll, playerNames);
    setAnimating(true);
    sfx.dice();
    setState(next);
    sceneApiRef.current?.animateRoll(next, prevPos);

    const stepCount = Math.max(1, (next.lastMove?.landed ?? 0) - prevPos);
    const jumpDelay = next.lastMove?.jumpType ? 620 : 0;
    const totalDelay = 480 + stepCount * 170 + jumpDelay;

    window.setTimeout(() => {
      setAnimating(false);
      if (next.winner !== null && !finishedReportedRef.current) {
        finishedReportedRef.current = true;
        sfx.victory();
        const mins = Math.max(1, Math.round((Date.now() - next.startedAt) / 60000));
        onFinish({
          gameTitle: 'Chutes & Ladders (3D)',
          outcome: next.winner === 0 ? 'player1' : 'player2',
          scorePlayer1: next.positions[0],
          scorePlayer2: next.positions[1],
          durationMinutes: mins,
          note: `Reached 100 in ${next.turns} rolls!`,
        });
      }
    }, totalDelay);
  }

  function handleRestart() {
    const fresh = createChutesState();
    finishedReportedRef.current = false;
    setState(fresh);
    setAnimating(false);
    sceneApiRef.current?.resetVisuals(fresh);
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const look = LOOKS[theme];
    const ctx = createTabletopScene(container, look.studio, false);
    const { scene, camera, renderer } = ctx;

    // Rich mitered mahogany board frame + brushed brass corner brackets
    const boardBase = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_SPAN + 0.72, 0.3, BOARD_SPAN + 0.72),
      new THREE.MeshStandardMaterial({ color: look.frame, roughness: 0.52, metalness: 0.08 }),
    );
    boardBase.position.y = -0.02;
    boardBase.castShadow = true;
    boardBase.receiveShadow = true;
    scene.add(boardBase);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a351', metalness: 0.85, roughness: 0.22 });
    const cornerGeo = new THREE.BoxGeometry(0.55, 0.34, 0.55);
    const ch = BOARD_SPAN / 2 + 0.16;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bracket = new THREE.Mesh(cornerGeo, brassMat);
        bracket.position.set(sx * ch, -0.01, sz * ch);
        scene.add(bracket);
      }
    }

    const sparkles = createSparkleSystem(scene);

    // 100 serpentine numbered tiles (256x256 anisotropic storybook tiles)
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE - 0.035, 0.06, TILE_SIZE - 0.035);
    for (let sq = 1; sq <= 100; sq++) {
      const { row, col } = squareToGridCoords(sq);
      const badge =
        sq === 100
          ? 'finish'
          : LADDERS[sq] !== undefined
            ? 'ladder'
            : CHUTES[sq] !== undefined
              ? 'chute'
              : undefined;
      const bg =
        badge === 'ladder'
          ? '#dcfce7'
          : badge === 'chute'
            ? '#ffe4e6'
            : look.cells[(col + (row % 2) * 2 + Math.floor(row / 2)) % look.cells.length];
      const tex = applyCrispTexture(createNumberTileTexture(sq, bg, '#272019', badge), renderer);
      const tile = new THREE.Mesh(
        tileGeo,
        new THREE.MeshStandardMaterial({ map: tex, color: '#d9d4cb', roughness: 0.6 }),
      );
      tile.position.copy(squareCenterWorld(sq, 0.13));
      tile.receiveShadow = true;
      scene.add(tile);
    }

    // 3D Varnished Oak Ladders with rounded end-caps
    const railMat = new THREE.MeshPhysicalMaterial({ color: look.rail, roughness: 0.32, clearcoat: 0.55 });
    const rungMat = new THREE.MeshStandardMaterial({ color: look.rung, roughness: 0.34, metalness: 0.12 });
    const capGeo = new THREE.SphereGeometry(0.055, 10, 8);
    for (const [startStr, endSq] of Object.entries(LADDERS)) {
      const startSq = Number(startStr);
      const a = squareCenterWorld(startSq, 0.28);
      const b = squareCenterWorld(endSq, 0.36);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.17);

      for (const side of [-1, 1]) {
        const ra = a.clone().addScaledVector(perp, side);
        const rb = b.clone().addScaledVector(perp, side);
        const curve = new THREE.LineCurve3(ra, rb);
        const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, 0.044, 10, false), railMat);
        rail.castShadow = true;
        scene.add(rail);
        const c1 = new THREE.Mesh(capGeo, brassMat);
        c1.position.copy(ra);
        const c2 = new THREE.Mesh(capGeo, brassMat);
        c2.position.copy(rb);
        scene.add(c1, c2);
      }

      const rungs = Math.max(3, Math.floor(len / 0.52));
      for (let i = 1; i < rungs; i++) {
        const t = i / rungs;
        const center = a.clone().lerp(b, t);
        const p1 = center.clone().addScaledVector(perp, -1);
        const p2 = center.clone().addScaledVector(perp, 1);
        const rung = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.LineCurve3(p1, p2), 1, 0.032, 8, false),
          rungMat,
        );
        rung.castShadow = true;
        scene.add(rung);
      }
    }

    // 3D Multi-Hue Glossy Enamel Chutes with collar rings
    const chutePalette = ['#e11d48', '#0ea5e9', '#9333ea', '#f97316'];
    let chuteIdx = 0;
    const collarGeo = new THREE.TorusGeometry(0.135, 0.032, 10, 18);
    for (const [topStr, botSq] of Object.entries(CHUTES)) {
      const topSq = Number(topStr);
      const color = chutePalette[chuteIdx++ % chutePalette.length];
      const chuteMat = new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.16,
        metalness: 0.12,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.92,
      });
      const start = squareCenterWorld(topSq, 0.38);
      const end = squareCenterWorld(botSq, 0.22);
      const mid1 = start.clone().lerp(end, 0.33);
      mid1.y += 0.36;
      mid1.x += Math.sin(topSq) * 0.48;
      const mid2 = start.clone().lerp(end, 0.66);
      mid2.y += 0.22;
      mid2.x -= Math.sin(topSq) * 0.38;
      const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.115, 14, false), chuteMat);
      tube.castShadow = true;
      scene.add(tube);

      const startCollar = new THREE.Mesh(collarGeo, brassMat);
      startCollar.position.copy(start);
      startCollar.rotation.x = Math.PI / 2;
      const endCollar = new THREE.Mesh(collarGeo, brassMat);
      endCollar.position.copy(end);
      endCollar.rotation.x = Math.PI / 2;
      scene.add(startCollar, endCollar);
    }

    // Player Pawns
    const pawns = players.map((pl) => buildPawn(pl.colorHex));
    pawns.forEach((p, i) => {
      p.position.copy(squareToWorld(0, i));
      scene.add(p);
    });

    // 3D Tumbling Die on the side of the board
    const die = create3DDieMesh(0.88);
    const dieRestPos = new THREE.Vector3(BOARD_SPAN / 2 + 1.25, 0.32, 0.6);
    die.position.copy(dieRestPos);
    scene.add(die);

    // Animation queue
    let diceAnim: { elapsed: number; dur: number; targetEuler: THREE.Euler } | null = null;
    interface PathSeg {
      from: THREE.Vector3;
      to: THREE.Vector3;
      dur: number;
      arc: number;
      sound?: 'hop' | 'ladder' | 'chute';
    }
    let pawnAnim: { player: number; segments: PathSeg[]; elapsed: number } | null = null;

    const resetVisuals = (next: ChutesState) => {
      pawnAnim = null;
      diceAnim = null;
      pawns.forEach((p, i) => {
        p.position.copy(squareToWorld(next.positions[i] ?? 0, i));
      });
      die.position.copy(dieRestPos);
    };

    const animateRoll = (next: ChutesState, prevPos: number) => {
      const m = next.lastMove;
      if (!m) return;
      diceAnim = {
        elapsed: 0,
        dur: 0.45,
        targetEuler: getDieEulerForValue(m.roll),
      };

      const segments: PathSeg[] = [];
      for (let sq = prevPos + 1; sq <= m.landed; sq++) {
        segments.push({
          from: squareToWorld(sq - 1, m.player),
          to: squareToWorld(sq, m.player),
          dur: 0.16,
          arc: 0.45,
          sound: 'hop',
        });
      }
      if (m.jumpType && m.to !== m.landed) {
        segments.push({
          from: squareToWorld(m.landed, m.player),
          to: squareToWorld(m.to, m.player),
          dur: 0.56,
          arc: m.jumpType === 'ladder' ? 0.55 : 0.75,
          sound: m.jumpType,
        });
      }
      pawnAnim = { player: m.player, segments, elapsed: -0.46 };
    };

    sceneApiRef.current = { animateRoll, resetVisuals };

    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0.42, phi: 0.78, radius: 13.2, target: new THREE.Vector3(0, 0, 0) },
      { minRadius: 7, maxRadius: 21 },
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
          die.rotation.x += dt * 16;
          die.rotation.y += dt * 13;
          die.position.y = dieRestPos.y + Math.sin(p * Math.PI) * 1.6;
        } else {
          die.rotation.copy(diceAnim.targetEuler);
          die.position.y = dieRestPos.y;
          diceAnim = null;
        }
      }

      if (pawnAnim) {
        pawnAnim.elapsed += dt;
        if (pawnAnim.elapsed >= 0) {
          const seg = pawnAnim.segments[0];
          if (!seg) {
            pawnAnim = null;
          } else {
            if (pawnAnim.elapsed - dt <= 0 && seg.sound) {
              if (seg.sound === 'hop') sfx.hop();
              else if (seg.sound === 'ladder') {
                sfx.ladder();
                sparkles.burst(seg.to.clone().add(new THREE.Vector3(0, 0.4, 0)), '#34d399', 18);
              } else if (seg.sound === 'chute') {
                sfx.chute();
                sparkles.burst(seg.to.clone().add(new THREE.Vector3(0, 0.3, 0)), '#fb7185', 14);
              }
            }
            const t = Math.min(1, pawnAnim.elapsed / seg.dur);
            pawns[pawnAnim.player].position.lerpVectors(seg.from, seg.to, t);
            pawns[pawnAnim.player].position.y += Math.sin(t * Math.PI) * seg.arc;
            if (t >= 1) {
              pawnAnim.segments.shift();
              pawnAnim.elapsed = 0;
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

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      <aside className="flex shrink-0 flex-col gap-3 border-t border-[#2B2638] bg-[#16131C]/95 p-4 lg:w-72 lg:border-l lg:border-t-0">
        <div className="grid grid-cols-2 gap-2">
          {players.map((pl) => (
            <div
              key={pl.index}
              className={`rounded-2xl border p-2.5 ${
                state.currentPlayer === pl.index && state.winner === null
                  ? 'border-amber-400 bg-amber-500/15'
                  : 'border-[#332E42] bg-[#1C1924]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FAF6F0]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pl.colorHex }} />
                <span className="truncate">{pl.name}</span>
              </div>
              <div className="text-2xl font-bold text-[#FAF6F0]">
                {(state.positions[pl.index] ?? 0) === 0 ? 'Start' : state.positions[pl.index]}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={animating || state.winner !== null}
          onClick={handleRoll}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3.5 text-base font-bold text-[#14111A] shadow-md transition active:scale-[0.98] disabled:opacity-40"
        >
          <Dices className="h-5 w-5" />
          {state.winner !== null
            ? `${playerNames[state.winner]} Won!`
            : animating
              ? 'Rolling…'
              : `Roll Die (${playerNames[state.currentPlayer]})`}
        </button>

        <div className="flex-1 overflow-y-auto rounded-2xl border border-[#332E42] bg-[#1C1924] p-3">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
            Roll Log
          </div>
          <ul className="space-y-1.5 text-xs text-[#D7CFE3]">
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
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs font-semibold text-amber-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Race
        </button>
      </aside>
    </div>
  );
}
