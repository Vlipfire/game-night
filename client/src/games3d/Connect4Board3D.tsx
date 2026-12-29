import { RotateCcw, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  createConnect4State,
  dropConnect4Disc,
  getAvailableRow,
  undoConnect4Move,
  type Connect4State,
} from '@shared/games/connect4';
import {
  attachOrbitController,
  createSparkleSystem,
  createTabletopScene,
  type CameraPreset,
  type OrbitController,
  type StudioTheme,
} from './sceneUtils';
import type { Connect4Theme } from './gameThemes';
import { sfx } from './soundFx';

export interface ArcadeGameResult {
  gameTitle: string;
  outcome: 'player1' | 'player2' | 'tie';
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  durationMinutes: number;
  note: string;
}

import type { ArcadePlayer } from '@shared/games/players';

const LOOKS: Record<Connect4Theme, { studio: StudioTheme; frame: string; trim: string; wood: string }> = {
  classic: { studio: 'walnut', frame: '#17378a', trim: '#d4a351', wood: '#452c1e' },
  walnut: { studio: 'walnut', frame: '#5a3620', trim: '#e0b25c', wood: '#2c1a10' },
  cyber: { studio: 'cyber', frame: '#141c30', trim: '#22d3ee', wood: '#0d1222' },
  marble: { studio: 'marble', frame: '#e7e1d8', trim: '#c9937e', wood: '#8d8378' },
};

interface Connect4Board3DProps {
  theme?: Connect4Theme;
  players: ArcadePlayer[];
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

const CELL_SPACING = 1.12;
const BOARD_WIDTH = CONNECT4_COLS * CELL_SPACING + 0.55;
const BOARD_HEIGHT = CONNECT4_ROWS * CELL_SPACING + 0.55;
const FRAME_BOTTOM_Y = 0.65;

function colToX(col: number): number {
  return (col - (CONNECT4_COLS - 1) / 2) * CELL_SPACING;
}

function rowToY(row: number): number {
  return FRAME_BOTTOM_Y + 0.55 + row * CELL_SPACING;
}

export function Connect4Board3D({
  theme = 'classic',
  players,
  cameraPreset,
  onFinish,
  resetToken,
}: Connect4Board3DProps) {
  const playerNames: [string, string] = [players[0]?.name ?? 'Player 1', players[1]?.name ?? 'Player 2'];
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<Connect4State>(() => createConnect4State());
  const [hoverCol, setHoverCol] = useState<number>(3);
  const stateRef = useRef(state);
  const hoverColRef = useRef(hoverCol);
  const orbitRef = useRef<OrbitController | null>(null);
  const finishedReportedRef = useRef(false);

  stateRef.current = state;
  hoverColRef.current = hoverCol;

  const sceneApiRef = useRef<{
    syncBoard: (next: Connect4State, animateLast?: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const fresh = createConnect4State();
    finishedReportedRef.current = false;
    setState(fresh);
    sceneApiRef.current?.syncBoard(fresh, false);
  }, [resetToken]);

  // CPU Bot heuristic for Connect 4
  useEffect(() => {
    if (state.winner !== null) return;
    const isBot = Boolean(players[state.currentPlayer - 1]?.isBot);
    if (!isBot) return;
    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      const validCols = Array.from({ length: CONNECT4_COLS }, (_, c) => c).filter(
        (c) => getAvailableRow(cur.board, c) !== -1,
      );
      if (validCols.length === 0) return;
      // Prefer winning move, then blocking opponent win, then center columns
      const me = cur.currentPlayer;
      const opp = me === 1 ? 2 : 1;
      let chosen = validCols[0];
      const winCol = validCols.find((c) => dropConnect4Disc(cur, c).winner === me);
      const blockCol = validCols.find(
        (c) => dropConnect4Disc({ ...cur, currentPlayer: opp }, c).winner === opp,
      );
      if (winCol !== undefined) chosen = winCol;
      else if (blockCol !== undefined) chosen = blockCol;
      else {
        const order = [3, 2, 4, 1, 5, 0, 6];
        chosen = order.find((c) => validCols.includes(c)) ?? validCols[0];
      }
      handleDrop(chosen);
    }, 620);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.currentPlayer, state.winner, state.moves.length, players]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.25, radius: 13.5, target: new THREE.Vector3(0, 3.8, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: -0.25, phi: 1.28, radius: 11.5, target: new THREE.Vector3(0, 3.6, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI + 0.25, phi: 1.28, radius: 11.5, target: new THREE.Vector3(0, 3.6, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0.34, phi: 1.2, radius: 12.2, target: new THREE.Vector3(0, 3.6, 0) });
    }
  }, [cameraPreset]);

  function handleDrop(col: number) {
    const cur = stateRef.current;
    if (cur.winner !== null) return;
    const row = getAvailableRow(cur.board, col);
    if (row === -1) return;

    const next = dropConnect4Disc(cur, col);
    sfx.discDrop();
    setState(next);
    sceneApiRef.current?.syncBoard(next, true);

    if (next.winner !== null && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      sfx.victory();
      const mins = Math.max(1, Math.round((Date.now() - next.startedAt) / 60000));
      const outcome = next.winner === 'draw' ? 'tie' : next.winner === 1 ? 'player1' : 'player2';
      window.setTimeout(() => {
        onFinish({
          gameTitle: 'Connect 4 (3D)',
          outcome,
          scorePlayer1: next.winner === 1 ? 1 : 0,
          scorePlayer2: next.winner === 2 ? 1 : 0,
          durationMinutes: mins,
          note:
            next.winner === 'draw'
              ? `Draw in ${next.moves.length} moves.`
              : `4-in-a-row win in ${next.moves.length} moves!`,
        });
      }, 850);
    }
  }

  function handleUndo() {
    const next = undoConnect4Move(stateRef.current);
    finishedReportedRef.current = false;
    setState(next);
    sceneApiRef.current?.syncBoard(next, false);
  }

  function handleRestart() {
    const fresh = createConnect4State();
    finishedReportedRef.current = false;
    setState(fresh);
    sceneApiRef.current?.syncBoard(fresh, false);
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const look = LOOKS[theme];
    const ctx = createTabletopScene(container, look.studio, true, 8.4, 'connect4');
    const { scene, camera, renderer } = ctx;
    camera.zoom = 0.82; // keep the whole rack in view
    camera.updateProjectionMatrix();

    // The rack stands upright, so it needs its own light from the front.
    const front = new THREE.DirectionalLight('#ffe3bd', 2.6);
    front.position.set(-6, 8, 11);
    scene.add(front);

    // Build vertical Connect 4 frame with sculpted holes using THREE.Shape + holes
    const frameShape = new THREE.Shape();
    const hw = BOARD_WIDTH / 2;
    const hh = BOARD_HEIGHT / 2;
    const r = 0.25;
    frameShape.moveTo(-hw + r, -hh);
    frameShape.lineTo(hw - r, -hh);
    frameShape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    frameShape.lineTo(hw, hh - r);
    frameShape.quadraticCurveTo(hw, hh, hw - r, hh);
    frameShape.lineTo(-hw + r, hh);
    frameShape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    frameShape.lineTo(-hw, -hh + r);
    frameShape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

    const holeRadius = 0.43;
    for (let row = 0; row < CONNECT4_ROWS; row++) {
      for (let col = 0; col < CONNECT4_COLS; col++) {
        const hole = new THREE.Path();
        const hx = colToX(col);
        const hy = (row - (CONNECT4_ROWS - 1) / 2) * CELL_SPACING;
        hole.absarc(hx, hy, holeRadius, 0, Math.PI * 2, true);
        frameShape.holes.push(hole);
      }
    }

    const frameDepth = 0.46;
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: frameDepth,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 20,
    });
    frameGeo.translate(0, 0, -frameDepth / 2);

    const frameMat = new THREE.MeshPhysicalMaterial({
      color: look.frame,
      roughness: 0.24,
      metalness: 0.35,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    const frameCenterY = FRAME_BOTTOM_Y + BOARD_HEIGHT / 2 - 0.15;
    frameMesh.position.y = frameCenterY;
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    scene.add(frameMesh);

    const brassMat = new THREE.MeshStandardMaterial({
      color: look.trim,
      metalness: 0.85,
      roughness: 0.24,
    });
    // Walnut + brushed brass side pillars & sculpted feet
    const legGeo = new THREE.BoxGeometry(0.46, 1.35, 2.5);
    const legMat = new THREE.MeshStandardMaterial({ color: look.wood, roughness: 0.52 });
    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.14, BOARD_HEIGHT + 0.5, 16);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(side * (hw + 0.2), 0.54, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      scene.add(leg);

      const pillar = new THREE.Mesh(pillarGeo, brassMat);
      pillar.position.set(side * (hw + 0.12), frameCenterY, 0);
      pillar.castShadow = true;
      scene.add(pillar);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), brassMat);
      finial.position.set(side * (hw + 0.12), frameCenterY + BOARD_HEIGHT / 2 + 0.3, 0);
      scene.add(finial);
    }

    // Bottom tray bar + brass accent trim
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_WIDTH + 0.85, 0.36, 1.2),
      legMat,
    );
    tray.position.set(0, 0.1, 0);
    tray.receiveShadow = true;
    tray.castShadow = true;
    scene.add(tray);
    const trayTrim = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_WIDTH + 0.4, 0.06, 1.26),
      brassMat,
    );
    trayTrim.position.set(0, 0.29, 0);
    scene.add(trayTrim);

    // Soft glowing vertical column beam for active column
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    });
    const colBeam = new THREE.Mesh(
      new THREE.BoxGeometry(CELL_SPACING * 0.9, BOARD_HEIGHT + 0.9, 0.9),
      beamMat,
    );
    colBeam.position.set(colToX(3), frameCenterY + 0.2, 0);
    scene.add(colBeam);

    const sparkles = createSparkleSystem(scene);

    // Invisible column hit targets for crisp touch/tap raycasting
    const hitTargets: THREE.Mesh[] = [];
    const hitGeo = new THREE.BoxGeometry(CELL_SPACING, BOARD_HEIGHT + 1.4, 1.2);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let col = 0; col < CONNECT4_COLS; col++) {
      const box = new THREE.Mesh(hitGeo, hitMat);
      box.position.set(colToX(col), frameCenterY + 0.4, 0);
      box.userData = { col };
      scene.add(box);
      hitTargets.push(box);
    }

    // Sculpted medallion disc geometry & glossy metallic materials
    const discGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.36, 36);
    discGeo.rotateX(Math.PI / 2);
    const medallionRimGeo = new THREE.TorusGeometry(0.28, 0.04, 12, 28);
    const p1Mat = new THREE.MeshPhysicalMaterial({
      color: '#f59e0b',
      roughness: 0.16,
      metalness: 0.38,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const p2Mat = new THREE.MeshPhysicalMaterial({
      color: '#e11d48',
      roughness: 0.16,
      metalness: 0.35,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const p1InnerMat = new THREE.MeshStandardMaterial({ color: '#fde68a', metalness: 0.65, roughness: 0.25 });
    const p2InnerMat = new THREE.MeshStandardMaterial({ color: '#fecdd3', metalness: 0.55, roughness: 0.28 });
    const ghostP1Mat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.58,
      roughness: 0.18,
    });
    const ghostP2Mat = new THREE.MeshStandardMaterial({
      color: '#fda4af',
      transparent: true,
      opacity: 0.58,
      roughness: 0.18,
    });

    const ghostDisc = new THREE.Mesh(discGeo, ghostP1Mat);
    ghostDisc.position.set(colToX(3), FRAME_BOTTOM_Y + BOARD_HEIGHT + 0.7, 0);
    scene.add(ghostDisc);

    // Discs group + animations
    const discsGroup = new THREE.Group();
    scene.add(discsGroup);
    const ringGeo = new THREE.TorusGeometry(0.48, 0.06, 16, 36);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.25,
      roughness: 0.15,
    });
    const winRings: THREE.Mesh[] = [];

    interface DropAnim {
      mesh: THREE.Object3D;
      targetY: number;
      vy: number;
    }
    const dropAnims: DropAnim[] = [];

    const makeDiscGroup = (player: 1 | 2): THREE.Group => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(discGeo, player === 1 ? p1Mat : p2Mat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      const innerMat = player === 1 ? p1InnerMat : p2InnerMat;
      const frontRing = new THREE.Mesh(medallionRimGeo, innerMat);
      frontRing.position.z = 0.185;
      const backRing = frontRing.clone();
      backRing.position.z = -0.185;
      g.add(frontRing, backRing);
      return g;
    };

    const syncBoard = (next: Connect4State, animateLast = false) => {
      while (discsGroup.children.length > 0) {
        discsGroup.remove(discsGroup.children[0]);
      }
      winRings.length = 0;
      dropAnims.length = 0;

      for (let r = 0; r < CONNECT4_ROWS; r++) {
        for (let c = 0; c < CONNECT4_COLS; c++) {
          const val = next.board[r][c];
          if (val === 0) continue;
          const mesh = makeDiscGroup(val);
          const targetY = rowToY(r);
          const isLast =
            animateLast &&
            next.lastMove !== null &&
            next.lastMove.row === r &&
            next.lastMove.col === c;
          mesh.position.set(colToX(c), isLast ? FRAME_BOTTOM_Y + BOARD_HEIGHT + 0.85 : targetY, 0);
          discsGroup.add(mesh);
          if (isLast) {
            dropAnims.push({ mesh, targetY, vy: 0 });
          }
        }
      }

      if (next.winningCells.length >= 4) {
        for (const [r, c] of next.winningCells) {
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.position.set(colToX(c), rowToY(r), 0.25);
          discsGroup.add(ring);
          const backRing = ring.clone();
          backRing.position.z = -0.25;
          discsGroup.add(backRing);
          winRings.push(ring, backRing);
          if (animateLast) {
            sparkles.burst(new THREE.Vector3(colToX(c), rowToY(r), 0.35), '#fde047', 12);
          }
        }
      }
    };

    sceneApiRef.current = { syncBoard };
    syncBoard(stateRef.current, false);

    const raycaster = new THREE.Raycaster();
    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0.34, phi: 1.2, radius: 12.2, target: new THREE.Vector3(0, 3.6, 0) },
      {
        minRadius: 6.5,
        maxRadius: 19,
        onHover: (x, y) => {
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          const hits = raycaster.intersectObjects(hitTargets);
          if (hits.length > 0) {
            const col = hits[0].object.userData.col as number;
            setHoverCol(col);
          }
        },
        onTap: (x, y) => {
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          const hits = raycaster.intersectObjects(hitTargets);
          if (hits.length > 0) {
            const col = hits[0].object.userData.col as number;
            setHoverCol(col);
            handleDrop(col);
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

      // Update drop physics with bounce
      for (let i = dropAnims.length - 1; i >= 0; i--) {
        const a = dropAnims[i];
        a.vy -= 36 * dt;
        a.mesh.position.y += a.vy * dt;
        if (a.mesh.position.y <= a.targetY) {
          a.mesh.position.y = a.targetY;
          if (Math.abs(a.vy) > 3.2) {
            a.vy = -a.vy * 0.32;
          } else {
            sparkles.burst(new THREE.Vector3(a.mesh.position.x, a.targetY, 0.25), stateRef.current.currentPlayer === 1 ? '#fb7185' : '#fbbf24', 6);
            dropAnims.splice(i, 1);
          }
        }
      }

      // Floating preview disc + column glow beam
      const cur = stateRef.current;
      const showGhost = cur.winner === null && getAvailableRow(cur.board, hoverColRef.current) !== -1;
      ghostDisc.visible = showGhost;
      colBeam.visible = showGhost;
      if (showGhost) {
        ghostDisc.material = cur.currentPlayer === 1 ? ghostP1Mat : ghostP2Mat;
        beamMat.color.set(cur.currentPlayer === 1 ? '#fbbf24' : '#fb7185');
        ghostDisc.position.x += (colToX(hoverColRef.current) - ghostDisc.position.x) * 0.22;
        colBeam.position.x = ghostDisc.position.x;
        ghostDisc.position.y = FRAME_BOTTOM_Y + BOARD_HEIGHT + 0.65 + Math.sin(t * 4) * 0.1;
      }

      // Pulse winning highlight rings
      const pulse = 1 + Math.sin(t * 6) * 0.08;
      for (const ring of winRings) {
        ring.scale.set(pulse, pulse, 1);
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

  const currentName = state.currentPlayer === 1 ? playerNames[0] : playerNames[1];

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {/* Tablet Side HUD / Mobile Bottom Bar */}
      <aside className="flex shrink-0 flex-col gap-3 border-t border-[#2B2638] bg-[#16131C]/95 p-4 lg:w-72 lg:border-l lg:border-t-0">
        <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
            {state.winner ? 'Match Complete' : 'Turn'}
          </div>
          {state.winner === 'draw' ? (
            <div className="mt-1 text-lg font-bold text-[#FAF6F0]">Draw Game!</div>
          ) : state.winner ? (
            <div className="mt-1 text-lg font-bold text-amber-300">
              {state.winner === 1 ? playerNames[0] : playerNames[1]} wins!
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`h-4 w-4 rounded-full ${
                  state.currentPlayer === 1 ? 'bg-amber-400' : 'bg-rose-400'
                }`}
              />
              <span className="text-lg font-bold text-[#FAF6F0]">{currentName}</span>
            </div>
          )}
          <div className="mt-1 text-xs text-[#A69EB5]">
            Moves played: {state.moves.length} / {CONNECT4_ROWS * CONNECT4_COLS}
          </div>
        </div>

        {/* Fast Column Tap Buttons */}
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
            Tap board or drop column
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: CONNECT4_COLS }, (_, col) => {
              const full = getAvailableRow(state.board, col) === -1;
              return (
                <button
                  key={col}
                  type="button"
                  disabled={full || state.winner !== null}
                  onMouseEnter={() => setHoverCol(col)}
                  onClick={() => handleDrop(col)}
                  className={`rounded-xl border py-2.5 text-sm font-bold transition active:scale-95 disabled:opacity-30 ${
                    hoverCol === col
                      ? state.currentPlayer === 1
                        ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                        : 'border-rose-400 bg-rose-500/25 text-rose-200'
                      : 'border-[#332E42] bg-[#262232] text-[#FAF6F0]'
                  }`}
                >
                  {col + 1}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            disabled={state.moves.length === 0}
            onClick={handleUndo}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs font-semibold text-[#E8E0F2] disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs font-semibold text-amber-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </aside>
    </div>
  );
}
