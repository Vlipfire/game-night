import { Bot, QrCode, RotateCcw, Send, Shield, SkipForward, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  canEndCodenamesTurn,
  canGuessCodenamesCard,
  chooseCodenamesBotGuess,
  codenamesClueProblem,
  createCodenamesState,
  generateCodenamesBotClue,
  UNLIMITED_CLUE,
  encodeCodenamesQrHash,
  endCodenamesTurn,
  getRemainingAgents,
  guessCodenamesCard,
  submitCodenamesClue,
  type AnyKeyCell,
  type CodenamesMode,
  type CodenamesState,
} from '@shared/games/codenames';
import { getQrBaseUrl, type ArcadePlayer } from '@shared/games/players';
import { QrCodeModal } from '../components/QrCodeModal';
import type { ArcadeGameResult } from './Connect4Board3D';
import {
  applyCrispTexture,
  attachOrbitController,
  createSparkleSystem,
  createTabletopScene,
  type CameraPreset,
  type OrbitController,
  type StudioTheme,
} from './sceneUtils';
import type { CodenamesTheme } from './gameThemes';
import { sfx } from './soundFx';

const LOOKS: Record<CodenamesTheme, { studio: StudioTheme; mat: string; stitch: string; rivet: string }> = {
  dossier: { studio: 'walnut', mat: '#172126', stitch: '#b08d57', rivet: '#d4a351' },
  noir: { studio: 'noir', mat: '#101118', stitch: '#64748b', rivet: '#cbd5e1' },
  baize: { studio: 'walnut', mat: '#10533a', stitch: '#e6c77f', rivet: '#d4a351' },
};

interface CodenamesBoard3DProps {
  theme?: CodenamesTheme;
  mode: CodenamesMode;
  players?: ArcadePlayer[];
  playerNames: string[];
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

const CARD_W = 1.9;
const CARD_H = 1.24;
const GAP_X = 0.22;
const GAP_Z = 0.22;

function createWordCardTexture(word: string, bg = '#f3ebdb', text = '#1c1612', border = '#b9a889', marks: string[] = []): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  // Tactile linen espionage dossier gradient
  const g = ctx.createLinearGradient(0, 0, 512, 320);
  g.addColorStop(0, '#faf4e8');
  g.addColorStop(1, bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 320);

  // Subtle paper grain specks
  ctx.fillStyle = 'rgba(110,88,60,0.04)';
  for (let i = 0; i < 120; i++) {
    ctx.fillRect((i * 73) % 512, (i * 137) % 320, 4, 2);
  }

  // Outer card frame + inner hairline double border
  ctx.strokeStyle = border;
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 494, 302);
  ctx.strokeStyle = 'rgba(45,34,24,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, 448, 256);

  // Corner brass-ink registration ticks
  ctx.fillStyle = 'rgba(120,90,52,0.4)';
  for (const [cx, cy] of [[44, 44], [468, 44], [44, 276], [468, 276]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // The word fills the card so it reads from across the table.
  ctx.fillStyle = text;
  let fontSize = 104;
  ctx.font = `900 ${fontSize}px sans-serif`;
  while (fontSize > 48 && ctx.measureText(word).width > 420) {
    fontSize -= 4;
    ctx.font = `900 ${fontSize}px sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(word, 256, marks.length ? 208 : 164);

  // Duet: who already found a bystander here. The other player may still guess it.
  marks.forEach((mark, i) => {
    ctx.fillStyle = '#7c6d50';
    ctx.fillRect(36 + i * 228, 28, 212, 76);
    ctx.strokeStyle = '#efe7d6';
    ctx.lineWidth = 4;
    ctx.strokeRect(36 + i * 228, 28, 212, 76);
    ctx.fillStyle = '#fff';
    ctx.font = '900 46px sans-serif';
    ctx.fillText(mark, 142 + i * 228, 68);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRevealedTexture(
  word: string,
  kind: 'red' | 'blue' | 'green' | 'neutral' | 'assassin',
): THREE.CanvasTexture {
  const palette: Record<typeof kind, { bg1: string; bg2: string; border: string; label: string; text: string; emblem: string }> = {
    red: { bg1: '#ef4444', bg2: '#991b1b', border: '#fecaca', label: 'RED AGENT', text: '#fff', emblem: '★' },
    blue: { bg1: '#3b82f6', bg2: '#1e3a8a', border: '#bfdbfe', label: 'BLUE AGENT', text: '#fff', emblem: '◆' },
    green: { bg1: '#10b981', bg2: '#065f46', border: '#a7f3d0', label: 'AGENT FOUND', text: '#fff', emblem: '✓' },
    neutral: { bg1: '#d8ceb8', bg2: '#a89a7e', border: '#f5efe2', label: 'BYSTANDER', text: '#2a221a', emblem: '○' },
    assassin: { bg1: '#27272a', bg2: '#09090b', border: '#f59e0b', label: 'ASSASSIN', text: '#fbbf24', emblem: '☠' },
  };
  const p = palette[kind];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 320);
  g.addColorStop(0, p.bg1);
  g.addColorStop(1, p.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 320);

  // Subtle emblem watermark
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '900 190px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.emblem, 256, 160);

  ctx.strokeStyle = p.border;
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 496, 304);

  ctx.fillStyle = p.text;
  ctx.font = '900 52px sans-serif';
  ctx.fillText(p.label, 256, 126);

  ctx.font = '800 44px sans-serif';
  ctx.globalAlpha = 0.88;
  ctx.fillText(word, 256, 224);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function KeyGridPreview({ words, cells }: { words: string[]; cells: AnyKeyCell[] }) {
  return (
    <div className="grid grid-cols-5 gap-1">
      {words.map((w, i) => {
        const c = cells[i];
        const cls =
          c === 'R'
            ? 'bg-red-600 text-white'
            : c === 'B'
              ? 'bg-blue-600 text-white'
              : c === 'G'
                ? 'bg-emerald-600 text-white'
                : c === 'X'
                  ? 'bg-zinc-950 text-amber-300 border border-amber-400'
                  : 'bg-[#d9ceb8] text-[#2a231c]';
        return (
          <div key={i} className={`rounded px-0.5 py-2 text-center text-[7px] font-bold leading-tight ${cls}`}>
            {w}
          </div>
        );
      })}
    </div>
  );
}

export function CodenamesBoard3D({
  theme = 'dossier',
  mode,
  players,
  playerNames,
  cameraPreset,
  onFinish,
  resetToken,
}: CodenamesBoard3DProps) {
  const isSeatBot = (idx: number) => Boolean(players?.[idx]?.isBot);
  const giverSeatIdx = mode === 'duet' ? 0 : 0;
  void giverSeatIdx;
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<CodenamesState>(() => createCodenamesState(mode));
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState(2);
  const [notice, setNotice] = useState('');
  const [qrView, setQrView] = useState<'classic' | 'duet1' | 'duet2' | null>(null);

  const stateRef = useRef(state);
  const orbitRef = useRef<OrbitController | null>(null);
  const finishedReportedRef = useRef(false);
  const sceneApiRef = useRef<{
    rebuildCards: (next: CodenamesState) => void;
    flipCard: (index: number, kind: 'red' | 'blue' | 'green' | 'neutral' | 'assassin', word: string) => void;
  } | null>(null);

  stateRef.current = state;

  function reportFinish(next: CodenamesState) {
    if (!next.winner || finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    sfx.victory();
    const mins = Math.max(1, Math.round((Date.now() - next.startedAt) / 60000));
    const rem = getRemainingAgents(next);
    window.setTimeout(() => {
      onFinish({
        gameTitle: next.mode === 'duet' ? 'Codenames: Duet (3D)' : 'Codenames (3D)',
        outcome:
          next.winner === 'red' || next.winner === 'coop_win'
            ? 'player1'
            : next.winner === 'blue'
              ? 'player2'
              : 'tie',
        scorePlayer1: next.mode === 'classic' ? (next.winner === 'red' ? 1 : 0) : 15 - rem.green,
        scorePlayer2: next.mode === 'classic' ? (next.winner === 'blue' ? 1 : 0) : next.timerTokens,
        durationMinutes: mins,
        note: next.winReason ?? 'Codenames match finished.',
      });
    }, 850);
  }

  useEffect(() => {
    const fresh = createCodenamesState(mode);
    // The 3D scene is built after this on first mount, and must draw the same deal as the key.
    stateRef.current = fresh;
    finishedReportedRef.current = false;
    setState(fresh);
    setClueWord('');
    setNotice('');
    setQrView(null);
    sceneApiRef.current?.rebuildCards(fresh);
  }, [mode, resetToken]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.14, radius: 13.0, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.72, radius: 12.2, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI, phi: 0.72, radius: 12.2, target: new THREE.Vector3(0, 0, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0, phi: 0.4, radius: 12.4, target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset]);

  const teamIdx = state.currentTeam === 'red' ? 0 : 1;
  const activeGiverIdx = teamIdx;
  const activeGuesserIdx = state.mode === 'duet' ? 1 - teamIdx : teamIdx;
  const botGivingClue =
    !state.winner && !state.clue && !state.suddenDeath && isSeatBot(activeGiverIdx);
  const botGuessing =
    !state.winner && (Boolean(state.clue) || state.suddenDeath) && isSeatBot(activeGuesserIdx);

  // Automated AI Clue Giver
  useEffect(() => {
    if (!botGivingClue) return;
    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      if (cur.winner || cur.clue || cur.suddenDeath) return;
      const clue = generateCodenamesBotClue(cur);
      sfx.build();
      setNotice('');
      const next = submitCodenamesClue(cur, clue.word, clue.count);
      stateRef.current = next;
      setState(next);
    }, 750);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botGivingClue, state.currentTeam, state.winner, state.clue, state.suddenDeath]);

  // Automated AI Guesser
  useEffect(() => {
    if (!botGuessing) return;
    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      if (cur.winner || (!cur.clue && !cur.suddenDeath)) return;
      const pick = chooseCodenamesBotGuess(cur);
      if (pick === 'stop') {
        handleEndTurn();
      } else {
        handleGuess(pick);
      }
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botGuessing, state.currentTeam, state.clue, state.guessesThisTurn, state.suddenDeath, state.winner]);

  function handleAskAiClue() {
    const cur = stateRef.current;
    if (cur.winner || cur.clue || cur.suddenDeath) return;
    const clue = generateCodenamesBotClue(cur);
    sfx.build();
    setNotice('');
    setClueWord('');
    const next = submitCodenamesClue(cur, clue.word, clue.count);
    stateRef.current = next;
    setState(next);
  }

  function handleGuess(index: number) {
    const cur = stateRef.current;
    if (!canGuessCodenamesCard(cur, index)) {
      if (cur.winner === null && !cur.revealed[index]) {
        setNotice(cur.clue || cur.suddenDeath ? 'You already found a bystander there.' : 'Enter the clue first, then tap a card.');
      }
      return;
    }
    const next = guessCodenamesCard(cur, index);
    const kind = next.revealedKind[index];
    setNotice('');
    if (kind) {
      if (kind === 'assassin') sfx.chute();
      else if (kind === 'neutral') sfx.discDrop();
      else sfx.cash();
      sceneApiRef.current?.flipCard(index, kind, next.words[index]);
    } else {
      sfx.discDrop();
      sceneApiRef.current?.rebuildCards(next);
    }
    stateRef.current = next;
    setState(next);
    if (next.winner) reportFinish(next);
  }

  function handleSubmitClue(e: React.FormEvent) {
    e.preventDefault();
    const problem = codenamesClueProblem(stateRef.current, clueWord);
    if (problem) {
      setNotice(problem);
      return;
    }
    sfx.build();
    setNotice('');
    setState((s) => submitCodenamesClue(s, clueWord, clueCount));
    setClueWord('');
  }

  function handleEndTurn() {
    const next = endCodenamesTurn(stateRef.current);
    setNotice('');
    setState(next);
    if (next.winner) reportFinish(next);
  }

  function handleNewBoard() {
    const fresh = createCodenamesState(mode);
    finishedReportedRef.current = false;
    setState(fresh);
    setClueWord('');
    setNotice('');
    setQrView(null);
    sceneApiRef.current?.rebuildCards(fresh);
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const look = LOOKS[theme];
    const ctx = createTabletopScene(container, look.studio, true, 8.4, 'codenames');
    const { scene, camera, renderer } = ctx;

    // Dark espionage leather desk mat with brass corner rivets
    const matW = 5 * (CARD_W + GAP_X) + 1.0;
    const matD = 5 * (CARD_H + GAP_Z) + 1.0;
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(matW, 0.14, matD),
      new THREE.MeshStandardMaterial({ color: look.mat, roughness: 0.72, metalness: 0.12 }),
    );
    mat.position.y = -0.05;
    mat.receiveShadow = true;
    scene.add(mat);

    const brassMat = new THREE.MeshStandardMaterial({ color: look.rivet, metalness: 0.85, roughness: 0.24 });
    const rivetGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const rivet = new THREE.Mesh(rivetGeo, brassMat);
        rivet.position.set(sx * (matW / 2 - 0.28), 0.04, sz * (matD / 2 - 0.28));
        scene.add(rivet);
      }
    }

    // Stitched border around the desk mat
    const stitchMat = new THREE.MeshStandardMaterial({ color: look.stitch, roughness: 0.6 });
    for (const [n, span, fixed, alongX] of [
      [34, matW - 0.3, matD / 2 - 0.13, true],
      [28, matD - 0.3, matW / 2 - 0.13, false],
    ] as Array<[number, number, number, boolean]>) {
      const geo = new THREE.BoxGeometry(alongX ? (span / n) * 0.55 : 0.035, 0.012, alongX ? 0.035 : (span / n) * 0.55);
      for (let i = 0; i < n; i++) {
        for (const side of [-1, 1]) {
          const stitch = new THREE.Mesh(geo, stitchMat);
          const at = -span / 2 + ((i + 0.5) * span) / n;
          stitch.position.set(alongX ? at : side * fixed, 0.026, alongX ? side * fixed : at);
          scene.add(stitch);
        }
      }
    }

    const sparkles = createSparkleSystem(scene);
    let hoverIdx: number | null = null;

    const cardsGroup = new THREE.Group();
    scene.add(cardsGroup);
    const cardMeshes: THREE.Mesh[] = [];
    const flipAnims = new Map<number, { progress: number; targetKind: 'red' | 'blue' | 'green' | 'neutral' | 'assassin'; word: string; swapped: boolean }>();

    const cardGeo = new THREE.BoxGeometry(CARD_W, 0.075, CARD_H);

    const rebuildCards = (next: CodenamesState) => {
      while (cardsGroup.children.length > 0) cardsGroup.remove(cardsGroup.children[0]);
      cardMeshes.length = 0;
      flipAnims.clear();

      for (let i = 0; i < 25; i++) {
        const row = Math.floor(i / 5);
        const col = i % 5;
        const x = (col - 2) * (CARD_W + GAP_X);
        const z = (row - 2) * (CARD_H + GAP_Z);

        const kind = next.revealedKind[i];
        const rawTex =
          next.revealed[i] && kind
            ? createRevealedTexture(next.words[i], kind)
            : createWordCardTexture(next.words[i], undefined, undefined, undefined, [
                ...(next.neutralMarks[0][i] ? ['P1 ✕'] : []),
                ...(next.neutralMarks[1][i] ? ['P2 ✕'] : []),
              ]);
        const topTex = applyCrispTexture(rawTex, renderer);

        const sideMat = new THREE.MeshStandardMaterial({ color: '#a89678', roughness: 0.62 });
        const topMat = new THREE.MeshPhysicalMaterial({
          map: topTex,
          roughness: 0.92,
          specularIntensity: 0.35, // uncoated card: no glare across the words
          clearcoat: next.revealed[i] ? 0.15 : 0,
          clearcoatRoughness: 0.22,
        });
        const mesh = new THREE.Mesh(cardGeo, [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
        mesh.position.set(x, 0.09, z);
        mesh.rotation.y = Math.sin(i * 7.13) * 0.022; // laid out by hand
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { index: i };
        cardsGroup.add(mesh);
        cardMeshes.push(mesh);
      }
    };

    const flipCard = (
      index: number,
      kind: 'red' | 'blue' | 'green' | 'neutral' | 'assassin',
      word: string,
    ) => {
      flipAnims.set(index, { progress: 0, targetKind: kind, word, swapped: false });
      const cm = cardMeshes[index];
      if (cm && kind !== 'neutral') {
        const burstColor =
          kind === 'red' ? '#ef4444' : kind === 'blue' ? '#3b82f6' : kind === 'green' ? '#10b981' : '#f59e0b';
        sparkles.burst(cm.position.clone().add(new THREE.Vector3(0, 0.3, 0)), burstColor, 16);
      }
    };

    sceneApiRef.current = { rebuildCards, flipCard };
    rebuildCards(stateRef.current);

    const raycaster = new THREE.Raycaster();
    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0, phi: 0.4, radius: 12.4, target: new THREE.Vector3(0, 0, 0) },
      {
        minRadius: 6,
        maxRadius: 19,
        onHover: (x, y) => {
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          const hits = raycaster.intersectObjects(cardMeshes);
          hoverIdx = hits.length > 0 ? (hits[0].object.userData.index as number) : null;
        },
        onTap: (x, y) => {
          const cur = stateRef.current;
          const tIdx = cur.currentTeam === 'red' ? 0 : 1;
          const guesserIdx = cur.mode === 'duet' ? 1 - tIdx : tIdx;
          if ((cur.clue || cur.suddenDeath) && Boolean(players?.[guesserIdx]?.isBot)) return;
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          const hits = raycaster.intersectObjects(cardMeshes);
          if (hits.length > 0) {
            const idx = hits[0].object.userData.index as number;
            handleGuess(idx);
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

      // Subtle tactile hover lift on unrevealed cards
      for (let i = 0; i < cardMeshes.length; i++) {
        if (flipAnims.has(i)) continue;
        const m = cardMeshes[i];
        const targetY = hoverIdx === i && !stateRef.current.revealed[i] ? 0.16 : 0.09;
        m.position.y += (targetY - m.position.y) * 0.2;
      }

      for (const [idx, anim] of flipAnims.entries()) {
        const mesh = cardMeshes[idx];
        if (!mesh) {
          flipAnims.delete(idx);
          continue;
        }
        anim.progress = Math.min(1, anim.progress + dt * 3.4);
        const angle = anim.progress * Math.PI;
        mesh.position.y = 0.09 + Math.sin(angle) * 0.85;
        mesh.rotation.x = anim.progress < 0.5 ? angle : angle - Math.PI;

        if (!anim.swapped && anim.progress >= 0.5) {
          anim.swapped = true;
          const mats = mesh.material as THREE.MeshPhysicalMaterial[];
          const tex = applyCrispTexture(createRevealedTexture(anim.word, anim.targetKind), renderer);
          mats[2].map?.dispose();
          mats[2].map = tex;
          mats[2].clearcoat = 0.55;
          mats[2].needsUpdate = true;
          mats[3].map = tex;
          mats[3].needsUpdate = true;
        }
        if (anim.progress >= 1) {
          mesh.position.y = 0.09;
          mesh.rotation.x = 0;
          flipAnims.delete(idx);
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

  const rem = useMemo(() => getRemainingAgents(state), [state]);
  const qrUrl = qrView ? `${getQrBaseUrl()}${encodeCodenamesQrHash(state, qrView)}` : '';
  const qrCells =
    qrView === 'classic'
      ? state.classicKey
      : qrView === 'duet1'
        ? state.duetKeys?.[0] ?? null
        : qrView === 'duet2'
          ? state.duetKeys?.[1] ?? null
          : null;

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-amber-500/35 bg-[#121016]/85 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
          {state.winner
            ? state.winReason
            : state.suddenDeath
              ? 'Sudden death! No more clues. One wrong card loses.'
              : state.clue
                ? `Clue: ${state.clue.word} ${state.clue.count === UNLIMITED_CLUE ? '∞' : state.clue.count}${
                    state.mode === 'classic' && state.clue.guessesLeft < 25 ? ` · ${state.clue.guessesLeft} guesses left` : ''
                  }`
                : state.mode === 'duet'
                  ? `${state.currentTeam === 'red' ? playerNames[0] : playerNames[1]}: give a clue`
                  : `${state.currentTeam === 'red' ? 'RED' : 'BLUE'} spymaster: give a clue`}
        </div>
      </div>

      <aside className="flex shrink-0 flex-col gap-2.5 overflow-y-auto border-t border-[#2B2638] bg-[#16131C]/95 p-3.5 lg:w-80 lg:border-l lg:border-t-0">
        {/* Agent Counters */}
        {state.mode === 'classic' ? (
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`rounded-2xl border p-2.5 ${
                state.currentTeam === 'red' && !state.winner
                  ? 'border-red-400 bg-red-600/20'
                  : 'border-[#332E42] bg-[#1C1924]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-red-300">
                <span>Red Team</span>
                {isSeatBot(0) && (
                  <span className="rounded bg-sky-500/20 px-1 text-[9px] text-sky-300">BOT</span>
                )}
              </div>
              <div className="text-2xl font-bold text-[#FAF6F0]">{rem.red} left</div>
            </div>
            <div
              className={`rounded-2xl border p-2.5 ${
                state.currentTeam === 'blue' && !state.winner
                  ? 'border-blue-400 bg-blue-600/20'
                  : 'border-[#332E42] bg-[#1C1924]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-blue-300">
                <span>Blue Team</span>
                {isSeatBot(1) && (
                  <span className="rounded bg-sky-500/20 px-1 text-[9px] text-sky-300">BOT</span>
                )}
              </div>
              <div className="text-2xl font-bold text-[#FAF6F0]">{rem.blue} left</div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-600/15 p-2.5">
              <div className="text-[11px] font-bold text-emerald-300">Agents Left</div>
              <div className="text-2xl font-bold text-[#FAF6F0]">{rem.green} / 15</div>
            </div>
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/15 p-2.5">
              <div className="text-[11px] font-bold text-amber-300">Timer Tokens</div>
              <div className="text-2xl font-bold text-[#FAF6F0]">{state.timerTokens}</div>
            </div>
          </div>
        )}

        {(botGivingClue || botGuessing) && (
          <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200">
            <Bot className="h-3.5 w-3.5" />
            {botGivingClue
              ? `${playerNames[activeGiverIdx] ?? 'Bot'} is crafting a clue…`
              : `${playerNames[activeGuesserIdx] ?? 'Bot'} is scanning the grid…`}
          </div>
        )}

        {/* QR Secret Key Buttons */}
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Shield className="h-3.5 w-3.5" />
            Secret Key QR Codes
          </div>
          {state.mode === 'classic' ? (
            <button
              type="button"
              onClick={() => setQrView('classic')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-[#14111A]"
            >
              <QrCode className="h-4 w-4" />
              Show Spymaster Key QR
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQrView('duet1')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-2.5 py-2.5 text-xs font-bold text-[#14111A]"
              >
                <QrCode className="h-4 w-4" />
                {playerNames[0]} QR
              </button>
              <button
                type="button"
                onClick={() => setQrView('duet2')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-400 px-2.5 py-2.5 text-xs font-bold text-[#14111A]"
              >
                <QrCode className="h-4 w-4" />
                {playerNames[1]} QR
              </button>
            </div>
          )}
        </div>

        {/* Clue Entry Form */}
        {!state.winner && !state.clue && !state.suddenDeath && !botGivingClue && (
          <form onSubmit={handleSubmitClue} className="space-y-2 rounded-2xl border border-[#332E42] bg-[#1C1924] p-3">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
                Give the clue
              </div>
              <button
                type="button"
                onClick={handleAskAiClue}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
              >
                <Sparkles className="h-3 w-3" />
                AI Clue
              </button>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                maxLength={20}
                value={clueWord}
                onChange={(e) => setClueWord(e.target.value)}
                placeholder="1-word clue"
                className="min-w-0 flex-1 rounded-xl border border-[#332E42] bg-[#262232] px-2.5 py-2 text-xs uppercase text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
              <select
                value={clueCount}
                onChange={(e) => setClueCount(Number(e.target.value))}
                className="rounded-xl border border-[#332E42] bg-[#262232] px-2 py-2 text-xs font-bold text-[#FAF6F0]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, UNLIMITED_CLUE].map((n) => (
                  <option key={n} value={n}>
                    {n === UNLIMITED_CLUE ? '∞' : n}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                aria-label="Send clue"
                className="rounded-xl bg-amber-500 px-2.5 text-[#14111A]"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        )}

        {notice && (
          <div role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
            {notice}
          </div>
        )}

        <button
          type="button"
          disabled={!canEndCodenamesTurn(state)}
          onClick={handleEndTurn}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs font-semibold text-[#FAF6F0] disabled:opacity-40"
        >
          <SkipForward className="h-3.5 w-3.5" />
          {state.suddenDeath ? 'Switch who is guessing' : 'Stop guessing'}
        </button>

        {/* Log */}
        <div className="max-h-32 flex-1 overflow-y-auto rounded-2xl border border-[#332E42] bg-[#1C1924] p-2.5">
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
          onClick={handleNewBoard}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs font-semibold text-amber-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Word Grid
        </button>
      </aside>

      <QrCodeModal
        open={qrView !== null}
        title={
          qrView === 'classic'
            ? 'Spymaster Key Card'
            : qrView === 'duet1'
              ? `${playerNames[0]}'s Secret Key`
              : `${playerNames[1]}'s Secret Key`
        }
        subtitle="Scan with your phone camera to keep the secret key off the shared tablet!"
        url={qrUrl}
        previewNode={qrCells ? <KeyGridPreview words={state.words} cells={qrCells} /> : undefined}
        onClose={() => setQrView(null)}
      />
    </div>
  );
}
