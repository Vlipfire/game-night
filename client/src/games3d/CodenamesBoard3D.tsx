import { QrCode, RotateCcw, Send, Shield, SkipForward } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createCodenamesState,
  encodeCodenamesQrHash,
  endCodenamesTurn,
  getRemainingAgents,
  guessCodenamesCard,
  submitCodenamesClue,
  type AnyKeyCell,
  type CodenamesMode,
  type CodenamesState,
} from '@shared/games/codenames';
import { getQrBaseUrl } from '@shared/games/players';
import { QrCodeModal } from '../components/QrCodeModal';
import type { ArcadeGameResult } from './Connect4Board3D';
import {
  attachOrbitController,
  createTabletopScene,
  type CameraPreset,
  type OrbitController,
} from './sceneUtils';
import { sfx } from './soundFx';

interface CodenamesBoard3DProps {
  mode: CodenamesMode;
  playerNames: string[];
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

const CARD_W = 1.9;
const CARD_H = 1.24;
const GAP_X = 0.22;
const GAP_Z = 0.22;

function createWordCardTexture(word: string, bg = '#efe7d6', text = '#1e1915', border = '#c6b89c'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 160);

  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 150);

  // Subtle top nameplate bar
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(16, 18, 224, 18);

  // Inner word frame
  ctx.fillStyle = '#faf6f0';
  ctx.fillRect(18, 62, 220, 74);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 62, 220, 74);

  ctx.fillStyle = text;
  const fontSize = word.length >= 11 ? 24 : word.length >= 8 ? 30 : 36;
  ctx.font = `900 ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(word, 128, 100);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRevealedTexture(
  word: string,
  kind: 'red' | 'blue' | 'green' | 'neutral' | 'assassin',
): THREE.CanvasTexture {
  const palette: Record<typeof kind, { bg: string; border: string; label: string; text: string }> = {
    red: { bg: '#dc2626', border: '#fca5a5', label: 'RED AGENT', text: '#fff' },
    blue: { bg: '#2563eb', border: '#93c5fd', label: 'BLUE AGENT', text: '#fff' },
    green: { bg: '#059669', border: '#6ee7b7', label: 'AGENT FOUND', text: '#fff' },
    neutral: { bg: '#c9bea6', border: '#9b8e75', label: 'BYSTANDER', text: '#2a221a' },
    assassin: { bg: '#18181b', border: '#f59e0b', label: 'ASSASSIN ☠', text: '#fbbf24' },
  };
  const p = palette[kind];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 150);

  ctx.fillStyle = p.text;
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.label, 128, 62);

  ctx.font = '700 22px sans-serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(word, 128, 114);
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
  mode,
  playerNames,
  cameraPreset,
  onFinish,
  resetToken,
}: CodenamesBoard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<CodenamesState>(() => createCodenamesState(mode));
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState(2);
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
        gameTitle: mode === 'duet' ? 'Codenames: Duet (3D)' : 'Codenames (3D)',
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
    finishedReportedRef.current = false;
    setState(fresh);
    setClueWord('');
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
      orbitRef.current.setPreset({ theta: 0.12, phi: 0.65, radius: 12.6, target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset]);

  function handleGuess(index: number) {
    const cur = stateRef.current;
    if (cur.winner !== null || cur.revealed[index]) return;
    const next = guessCodenamesCard(cur, index);
    const kind = next.revealedKind[index];
    if (kind) {
      if (kind === 'assassin') sfx.chute();
      else if (kind === 'neutral') sfx.discDrop();
      else sfx.cash();
      sceneApiRef.current?.flipCard(index, kind, next.words[index]);
    }
    setState(next);
    if (next.winner) reportFinish(next);
  }

  function handleSubmitClue(e: React.FormEvent) {
    e.preventDefault();
    if (!clueWord.trim()) return;
    sfx.build();
    setState((s) => submitCodenamesClue(s, clueWord, clueCount));
    setClueWord('');
  }

  function handleEndTurn() {
    setState((s) => {
      const next = endCodenamesTurn(s);
      if (next.winner) reportFinish(next);
      return next;
    });
  }

  function handleNewBoard() {
    const fresh = createCodenamesState(mode);
    finishedReportedRef.current = false;
    setState(fresh);
    setClueWord('');
    setQrView(null);
    sceneApiRef.current?.rebuildCards(fresh);
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ctx = createTabletopScene(container);
    const { scene, camera, renderer } = ctx;

    // Felt mat underneath 5x5 cards
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(5 * (CARD_W + GAP_X) + 0.8, 0.12, 5 * (CARD_H + GAP_Z) + 0.8),
      new THREE.MeshStandardMaterial({ color: '#1b262c', roughness: 0.88 }),
    );
    mat.position.y = -0.05;
    mat.receiveShadow = true;
    scene.add(mat);

    const cardsGroup = new THREE.Group();
    scene.add(cardsGroup);
    const cardMeshes: THREE.Mesh[] = [];
    const flipAnims = new Map<number, { progress: number; targetKind: 'red' | 'blue' | 'green' | 'neutral' | 'assassin'; word: string; swapped: boolean }>();

    const cardGeo = new THREE.BoxGeometry(CARD_W, 0.12, CARD_H);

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
        const topTex =
          next.revealed[i] && kind
            ? createRevealedTexture(next.words[i], kind)
            : createWordCardTexture(next.words[i]);

        const sideMat = new THREE.MeshStandardMaterial({ color: '#b5a68c', roughness: 0.65 });
        const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.5 });
        // BoxGeometry faces: +X, -X, +Y (top), -Y (bottom), +Z, -Z
        const mesh = new THREE.Mesh(cardGeo, [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
        mesh.position.set(x, 0.08, z);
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
    };

    sceneApiRef.current = { rebuildCards, flipCard };
    rebuildCards(stateRef.current);

    const raycaster = new THREE.Raycaster();
    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0.12, phi: 0.65, radius: 12.6, target: new THREE.Vector3(0, 0, 0) },
      {
        minRadius: 6,
        maxRadius: 19,
        onTap: (x, y) => {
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

      for (const [idx, anim] of flipAnims.entries()) {
        const mesh = cardMeshes[idx];
        if (!mesh) {
          flipAnims.delete(idx);
          continue;
        }
        anim.progress = Math.min(1, anim.progress + dt * 3.4);
        const angle = anim.progress * Math.PI;
        mesh.position.y = 0.08 + Math.sin(angle) * 0.85;
        mesh.rotation.x = anim.progress < 0.5 ? angle : angle - Math.PI;

        if (!anim.swapped && anim.progress >= 0.5) {
          anim.swapped = true;
          const mats = mesh.material as THREE.MeshStandardMaterial[];
          const tex = createRevealedTexture(anim.word, anim.targetKind);
          mats[2].map?.dispose();
          mats[2].map = tex;
          mats[2].needsUpdate = true;
          mats[3].map = tex;
          mats[3].needsUpdate = true;
        }
        if (anim.progress >= 1) {
          mesh.position.y = 0.08;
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
            : state.clue
              ? `Clue: "${state.clue.word}" ${state.clue.count} (${state.clue.guessesLeft} guesses left)`
              : state.mode === 'duet'
                ? `${state.currentTeam === 'red' ? playerNames[0] : playerNames[1]} gives a clue — Tap cards to guess!`
                : `${state.currentTeam === 'red' ? 'RED' : 'BLUE'} team's turn — Tap a card to guess!`}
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
              <div className="text-[11px] font-bold text-red-300">Red Team</div>
              <div className="text-2xl font-bold text-[#FAF6F0]">{rem.red} left</div>
            </div>
            <div
              className={`rounded-2xl border p-2.5 ${
                state.currentTeam === 'blue' && !state.winner
                  ? 'border-blue-400 bg-blue-600/20'
                  : 'border-[#332E42] bg-[#1C1924]'
              }`}
            >
              <div className="text-[11px] font-bold text-blue-300">Blue Team</div>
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
        {!state.winner && (
          <form onSubmit={handleSubmitClue} className="space-y-2 rounded-2xl border border-[#332E42] bg-[#1C1924] p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
              Post Clue (Optional)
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
                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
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

        <button
          type="button"
          disabled={Boolean(state.winner)}
          onClick={handleEndTurn}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs font-semibold text-[#FAF6F0] disabled:opacity-40"
        >
          <SkipForward className="h-3.5 w-3.5" />
          End Turn / Switch Team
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
