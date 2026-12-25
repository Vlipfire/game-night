import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  NotebookPen,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { PlayerSettings } from '@shared/types';
import { ChutesBoard3D } from '../games3d/ChutesBoard3D';
import { Connect4Board3D, type ArcadeGameResult } from '../games3d/Connect4Board3D';
import type { CameraPreset } from '../games3d/sceneUtils';
import { SettlersBoard3D } from '../games3d/SettlersBoard3D';
import { isSoundMuted, setSoundMuted } from '../games3d/soundFx';
import { TycoonBoard3D } from '../games3d/TycoonBoard3D';

export type ArcadeGameId = 'connect4' | 'chutes' | 'tycoon' | 'settlers';

interface ArcadeMeta {
  id: ArcadeGameId;
  title: string;
  subtitle: string;
  time: string;
  gradient: string;
  badge: string;
  rules: string[];
}

const ARCADE_GAMES: ArcadeMeta[] = [
  {
    id: 'connect4',
    title: 'Connect 4',
    subtitle: '3D vertical sapphire frame with physics-drop discs',
    time: '3–8 min',
    gradient: 'from-blue-900/70 via-indigo-900/50 to-[#1C1924]',
    badge: 'Classic Strategy',
    rules: [
      'Tap any column on the 3D frame (or buttons 1–7) to drop a disc.',
      'First player to connect 4 discs horizontally, vertically, or diagonally wins.',
      'Drag the board to orbit around both sides of the frame.',
    ],
  },
  {
    id: 'chutes',
    title: 'Chutes & Ladders',
    subtitle: '10×10 wooden board with 3D ladders, curved chutes & die',
    time: '8–15 min',
    gradient: 'from-emerald-900/60 via-teal-900/40 to-[#1C1924]',
    badge: 'Family Classic',
    rules: [
      'Roll the 3D die and race to square 100.',
      'Landing on a ladder base climbs straight up; landing on a chute top slides down.',
      'Rolling a 6 earns an extra turn! Exact or overshoot reaches 100 to win.',
    ],
  },
  {
    id: 'tycoon',
    title: 'Property Tycoon',
    subtitle: 'Fast 2-player Monopoly-style board with 3D houses & hotels',
    time: '15–30 min',
    gradient: 'from-amber-900/60 via-orange-900/40 to-[#1C1924]',
    badge: 'Monopoly-Style',
    rules: [
      'Start with $1,500 and collect $200 passing GO.',
      'Own both tiles of a color set to double rent and build 3D houses & hotels.',
      'Bankrupt your opponent — or tap "Count NW" anytime to crown the richest player.',
    ],
  },
  {
    id: 'settlers',
    title: 'Island Settlers',
    subtitle: '19-hex Catan-style 3D island with robber, roads & cities',
    time: '20–35 min',
    gradient: 'from-cyan-900/60 via-sky-900/40 to-[#1C1924]',
    badge: 'Catan-Style',
    rules: [
      'Snake setup: each player places 2 settlements + 2 roads (2nd grants starting resources).',
      'Roll dice to harvest Wood, Brick, Sheep, Wheat, and Ore. Rolling 7 moves the Robber!',
      'Build Roads, Settlements (+1 VP), Cities (+2 VP), or trade 3:1. First to 8 VP wins!',
    ],
  },
];

interface PlayArcadeViewProps {
  settings: PlayerSettings;
  activeGameId: ArcadeGameId | null;
  onSelectGame: (id: ArcadeGameId | null) => void;
  onSaveResult: (result: ArcadeGameResult) => Promise<void>;
}

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'classic', label: '3D' },
  { id: 'top', label: 'Top' },
  { id: 'p1', label: 'P1' },
  { id: 'p2', label: 'P2' },
];

export function PlayArcadeView({
  settings,
  activeGameId,
  onSelectGame,
  onSaveResult,
}: PlayArcadeViewProps) {
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('classic');
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [showRules, setShowRules] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [pendingResult, setPendingResult] = useState<ArcadeGameResult | null>(null);
  const [savedResult, setSavedResult] = useState(false);

  const playerNames: [string, string] = [settings.player1Name, settings.player2Name];
  const activeMeta = activeGameId ? ARCADE_GAMES.find((g) => g.id === activeGameId) ?? null : null;

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  }

  function handleStart(id: ArcadeGameId) {
    setCameraPreset('classic');
    setPendingResult(null);
    setSavedResult(false);
    setShowRules(false);
    onSelectGame(id);
  }

  async function handleSaveToLog() {
    if (!pendingResult || savedResult) return;
    await onSaveResult(pendingResult);
    setSavedResult(true);
  }

  function handleRematch() {
    setPendingResult(null);
    setSavedResult(false);
    setResetToken((n) => n + 1);
  }

  // Arcade Gallery View
  if (!activeGameId || !activeMeta) {
    return (
      <div className="space-y-4 px-4 pb-28 pt-4 md:pb-8">
        <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-[#231E2E] via-[#1C1924] to-[#1D222B] p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            3D Tabletop Arcade
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#FAF6F0]">
            Play Together on Your Tablet
          </h2>
          <p className="mt-1.5 text-sm text-[#C8C0D6]">
            Interactive 3D boards built for pass-and-play touchscreens. Drag to orbit, pinch to zoom, and save every match straight to your Game Night log.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {ARCADE_GAMES.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => handleStart(game.id)}
              className={`group flex flex-col justify-between rounded-3xl border border-[#332E42] bg-gradient-to-br ${game.gradient} p-5 text-left transition hover:border-amber-400/70 active:scale-[0.99]`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                    {game.badge}
                  </span>
                  <span className="text-xs font-medium text-[#C8C0D6]">2 Players · {game.time}</span>
                </div>
                <h3 className="mt-3 text-xl font-bold text-[#FAF6F0]">{game.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#D7CFE3]">{game.subtitle}</p>
              </div>
              <div className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#14111A] transition group-hover:bg-amber-400">
                <Play className="h-3.5 w-3.5 fill-current" />
                Play in 3D
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Full-Bleed Active 3D Arena
  return (
    <div className="flex h-[calc(100dvh-60px)] w-full flex-col overflow-hidden bg-[#121016]">
      {/* Arena Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#2B2638] bg-[#16131C] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectGame(null)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#332E42] bg-[#262232] px-2.5 py-1.5 text-xs font-semibold text-[#FAF6F0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Arcade
          </button>
          <span className="text-sm font-bold text-[#FAF6F0]">{activeMeta.title}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Camera Preset Pills */}
          <div className="flex items-center rounded-xl border border-[#332E42] bg-[#1C1924] p-0.5">
            <Camera className="mx-1.5 h-3.5 w-3.5 text-[#A69EB5]" />
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setCameraPreset(p.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                  cameraPreset === p.id
                    ? 'bg-amber-500 text-[#14111A]'
                    : 'text-[#C8C0D6] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowRules(true)}
            aria-label="Game rules"
            className="rounded-xl border border-[#332E42] bg-[#262232] p-1.5 text-[#D7CFE3]"
          >
            <BookOpen className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label="Toggle sound"
            className="rounded-xl border border-[#332E42] bg-[#262232] p-1.5 text-[#D7CFE3]"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
          </button>
        </div>
      </div>

      {/* 3D Board Viewport + Side HUD */}
      <div className="relative min-h-0 flex-1">
        {activeGameId === 'connect4' && (
          <Connect4Board3D
            playerNames={playerNames}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'chutes' && (
          <ChutesBoard3D
            playerNames={playerNames}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'tycoon' && (
          <TycoonBoard3D
            playerNames={playerNames}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'settlers' && (
          <SettlersBoard3D
            playerNames={playerNames}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
      </div>

      {/* Quick Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[#332E42] bg-[#1C1924] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#FAF6F0]">{activeMeta.title} — Rules</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg p-1 text-[#A69EB5] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-[#D7CFE3]">
              {activeMeta.rules.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-bold text-amber-400">{i + 1}.</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-4 w-full rounded-xl bg-amber-500 py-2 text-xs font-bold text-[#14111A]"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Victory Overlay */}
      {pendingResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/50 bg-[#1C1924] p-6 text-center shadow-2xl animate-pop-in">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
              <Trophy className="h-7 w-7" />
            </div>
            <h3 className="text-2xl font-bold text-[#FAF6F0]">
              {pendingResult.outcome === 'tie'
                ? 'Draw Game!'
                : `${pendingResult.outcome === 'player1' ? settings.player1Name : settings.player2Name} Wins!`}
            </h3>
            <p className="mt-1 text-xs text-[#C8C0D6]">{pendingResult.note}</p>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                disabled={savedResult}
                onClick={handleSaveToLog}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#14111A] disabled:bg-emerald-500 disabled:text-[#0F1B15]"
              >
                {savedResult ? (
                  <>
                    <Check className="h-4 w-4" />
                    Saved to Game Night Log!
                  </>
                ) : (
                  <>
                    <NotebookPen className="h-4 w-4" />
                    Save to Game Night Log
                  </>
                )}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRematch}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs font-semibold text-[#FAF6F0]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingResult(null);
                    onSelectGame(null);
                  }}
                  className="rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs font-semibold text-[#C8C0D6]"
                >
                  Back to Arcade
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
