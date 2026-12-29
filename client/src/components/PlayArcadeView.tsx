import { SETTLER_EDITIONS, type SettlerEdition } from '@shared/games/islandSettlers';
import {
  CHUTES_THEMES,
  CODENAMES_THEMES,
  CONNECT4_THEMES,
  SETTLERS_THEMES,
  type ChutesTheme,
  type CodenamesTheme,
  type Connect4Theme,
  TTR_THEMES,
  TYCOON_THEMES,
  type SettlersTheme,
  type ThemeOption,
  type TtrTheme,
  type TycoonTheme,
} from '../games3d/gameThemes';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Camera,
  Check,
  NotebookPen,
  Play,
  QrCode,
  RotateCcw,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import type { CodenamesMode } from '@shared/games/codenames';
import { createDefaultPlayers, PLAYER_PALETTE, type ArcadePlayer } from '@shared/games/players';
import { TTR_MAPS, type TtrEdition } from '@shared/games/ticketToRide';
import type { PlayerSettings } from '@shared/types';
import type { ArcadeGameResult } from '../games3d/Connect4Board3D';
import { getDynamicRulebook } from '../games3d/rulebook';
import type { CameraPreset } from '../games3d/sceneUtils';
import type { TokenId } from '../games3d/tycoonTokens';
import { isSoundMuted, setSoundMuted } from '../games3d/soundFx';
import { ArcadeCardArt } from './TabletopCards';

const BOARDS = {
  Chutes: () => import('../games3d/ChutesBoard3D'),
  Codenames: () => import('../games3d/CodenamesBoard3D'),
  Connect4: () => import('../games3d/Connect4Board3D'),
  Settlers: () => import('../games3d/SettlersBoard3D'),
  TicketToRide: () => import('../games3d/TicketToRideBoard3D'),
  Tycoon: () => import('../games3d/TycoonBoard3D'),
};
const ChutesBoard3D = lazy(() => BOARDS.Chutes().then((m) => ({ default: m.ChutesBoard3D })));
const CodenamesBoard3D = lazy(() => BOARDS.Codenames().then((m) => ({ default: m.CodenamesBoard3D })));
const Connect4Board3D = lazy(() => BOARDS.Connect4().then((m) => ({ default: m.Connect4Board3D })));
const SettlersBoard3D = lazy(() => BOARDS.Settlers().then((m) => ({ default: m.SettlersBoard3D })));
const TicketToRideBoard3D = lazy(() => BOARDS.TicketToRide().then((m) => ({ default: m.TicketToRideBoard3D })));
const TycoonBoard3D = lazy(() => BOARDS.Tycoon().then((m) => ({ default: m.TycoonBoard3D })));

const TokenPicker = lazy(() => import('./TokenPicker'));

/** Lets the loading screen paint before a board starts its heavy setup. */
function Arena({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setOpen(true), 50);
    return () => window.clearTimeout(t);
  }, []);
  const cover = <div className="gn-cover">Setting the table…</div>;
  return open ? <Suspense fallback={cover}>{children}</Suspense> : cover;
}

export type ArcadeGameId =
  | 'connect4'
  | 'chutes'
  | 'tycoon'
  | 'settlers'
  | 'codenames'
  | 'ttr';

interface ArcadeMeta {
  id: ArcadeGameId;
  title: string;
  subtitle: string;
  time: string;
  playersLabel: string;
  minPlayers: number;
  maxPlayers: number;
  gradient: string;
  badge: string;
  hasQr?: boolean;
  rules: string[];
}

function ModeToggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#4a3520] bg-[#2a1d14] px-3 py-2.5 text-xs">
      <div>
        <div className="font-semibold text-[#F5EBD6]">{label}</div>
        <div className="text-[10.5px] text-[#b8a386]">{hint}</div>
      </div>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#e2a53e]" />
    </label>
  );
}

function ThemePicker<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ThemeOption<T>[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#b8a386]">Theme</div>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-bold text-[#F5EBD6] transition ${
              value === o.id ? 'border-[#e2a53e] bg-amber-500/20' : 'border-[#4a3520] bg-[#2a1d14] hover:border-[#6e4f2f]'
            }`}
          >
            <span className="flex shrink-0">
              {o.swatches.map((c) => (
                <span key={c} className="-ml-1 h-3.5 w-3.5 rounded-full border border-black/40 first:ml-0" style={{ background: c }} />
              ))}
            </span>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const ARCADE_GAMES: ArcadeMeta[] = [
  {
    id: 'tycoon',
    title: 'Property Tycoon',
    subtitle: 'Full official 40-tile Monopoly rules, themed editions, auctions, trading & automatons',
    time: '25–60 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-[#5a2f16] via-[#341c11] to-[#1a110b]',
    badge: 'Vol. I · Official Rules',
    rules: [
      '40-tile classic board: 8 color sets, 4 Railroads ($25/$50/$100/$200), 2 Utilities (4×/10× dice).',
    ],
  },
  {
    id: 'codenames',
    title: 'Codenames',
    subtitle: '3D flipping 5×5 cipher grid, QR phone keys, plus solo AI Spymaster & Partner bots',
    time: '10–20 min',
    playersLabel: '2+ / Bot',
    minPlayers: 2,
    maxPlayers: 2,
    gradient: 'from-[#5a1c28] via-[#33131b] to-[#190e11]',
    badge: 'Vol. II · QR Secret Keys',
    hasQr: true,
    rules: [
      'Dynamic rulebook loads Classic or Duet rules automatically.',
    ],
  },
  {
    id: 'ttr',
    title: 'Ticket to Ride',
    subtitle: '3 sculpted 3D relief maps: USA, Europe (Stations/Tunnels) & fast Nordic Express',
    time: '15–45 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-[#1a334e] via-[#132234] to-[#0f161f]',
    badge: 'Vol. III · 3D Atlas',
    hasQr: true,
    rules: [
      'Dynamic rulebook loads USA, Europe, or Nordic Express rules automatically.',
    ],
  },
  {
    id: 'settlers',
    title: 'Island Settlers',
    subtitle: '7 playable Catan-style islands with ships, knights, raids, gold rivers & CPU bots',
    time: '20–40 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-[#1b4634] via-[#132c22] to-[#0d1914]',
    badge: 'Vol. IV · 7 Editions',
    rules: [
      'Dynamic rulebook adapts to all 7 Island Settlers editions automatically.',
    ],
  },
  {
    id: 'connect4',
    title: 'Connect 4',
    subtitle: 'Sculpted vertical frame with physics-bounce discs, 4 finishes & smart CPU bot',
    time: '3–8 min',
    playersLabel: '2 Players / Bot',
    minPlayers: 2,
    maxPlayers: 2,
    gradient: 'from-[#1d3557] via-[#14233b] to-[#0f1622]',
    badge: 'Vol. V · Classic Strategy',
    rules: [
      'Drop discs and connect 4 in a row.',
    ],
  },
  {
    id: 'chutes',
    title: 'Chutes & Ladders',
    subtitle: '10×10 carved board with 3D ladders, curved chutes, 2–4 pawns & CPU bots',
    time: '8–15 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-[#3f4a1c] via-[#272f14] to-[#16190d]',
    badge: 'Vol. VI · Family Classic',
    rules: [
      'Roll the 3D die and race to square 100.',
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

  // Pre-game setup modal state
  const [setupGame, setSetupGame] = useState<ArcadeMeta | null>(null);
  const [setupCount, setSetupCount] = useState(2);
  const [setupNames, setSetupNames] = useState<string[]>([
    settings.player1Name,
    settings.player2Name,
    'Player 3',
    'Player 4',
  ]);
  const [setupBots, setSetupBots] = useState<boolean[]>([false, false, true, true]);
  const [freeParkingJackpot, setFreeParkingJackpot] = useState(false);
  const [codenamesMode, setCodenamesMode] = useState<CodenamesMode>('duet');
  const [ttrEdition, setTtrEdition] = useState<TtrEdition>('usa');
  const [connect4Theme, setConnect4Theme] = useState<Connect4Theme>('classic');
  const [chutesTheme, setChutesTheme] = useState<ChutesTheme>('storybook');
  const [codenamesTheme, setCodenamesTheme] = useState<CodenamesTheme>('dossier');
  // null until someone picks, so each theme starts with its own pieces
  const [tokens, setTokens] = useState<TokenId[] | null>(null);
  const [speedDeal, setSpeedDeal] = useState(false);
  const [shortHaul, setShortHaul] = useState(false);
  const [ttrTheme, setTtrTheme] = useState<TtrTheme>('atlas');
  const [tycoonTheme, setTycoonTheme] = useState<TycoonTheme>('classic');
  const [settlersTheme, setSettlersTheme] = useState<SettlersTheme>('classic');
  const [settlersEdition, setSettlersEdition] = useState<SettlerEdition>('classic');

  const [activePlayers, setActivePlayers] = useState<ArcadePlayer[]>(() =>
    createDefaultPlayers(2, [settings.player1Name, settings.player2Name]),
  );

  const activeMeta = activeGameId ? ARCADE_GAMES.find((g) => g.id === activeGameId) ?? null : null;
  const rulebookGameId = activeGameId ?? setupGame?.id ?? null;
  const rulebookHasBots = setupGame
    ? setupBots.slice(0, setupCount).some(Boolean)
    : activePlayers.some((p) => p.isBot);
  const currentRulebook = rulebookGameId
    ? getDynamicRulebook({
        gameId: rulebookGameId,
        playerCount: setupGame ? setupCount : activePlayers.length,
        hasBots: rulebookHasBots,
        tycoonTheme,
        freeParkingJackpot,
        speedDeal,
        codenamesMode,
        ttrEdition,
        shortHaul,
        settlersEdition,
      })
    : null;

  // Fetch the boards quietly while the menu is on screen.
  useEffect(() => {
    const t = window.setTimeout(() => Object.values(BOARDS).forEach((load) => void load()), 1200);
    return () => window.clearTimeout(t);
  }, []);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  }

  function openSetup(game: ArcadeMeta) {
    setSetupGame(game);
    setSetupCount((c) => Math.max(game.minPlayers, Math.min(game.maxPlayers, c)));
    setSetupNames((prev) => [
      settings.player1Name || prev[0],
      settings.player2Name || prev[1],
      prev[2] || 'Player 3',
      prev[3] || 'Player 4',
    ]);
  }

  function launchGame() {
    if (!setupGame) return;
    const players = createDefaultPlayers(setupCount, setupNames, setupBots);
    setActivePlayers(players);
    setCameraPreset('classic');
    setPendingResult(null);
    setSavedResult(false);
    setShowRules(false);
    setResetToken((n) => n + 1);
    onSelectGame(setupGame.id);
    setSetupGame(null);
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

  // Arcade Gallery View (Grand Tabletop Library)
  if (!activeGameId || !activeMeta) {
    return (
      <div className="space-y-4 px-4 pb-28 pt-4 md:pb-8">
        <div className="ml-shelf-hero rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#e2b862]">
            <Users className="h-3.5 w-3.5" />
            The Arcane Tabletop Library · 2–4 Seats &amp; Automatons
          </div>
          <h2 className="ml-serif mt-2 text-2xl font-bold tracking-wide text-[#F5EBD6] sm:text-[1.75rem]">
            Choose a Volume to Open
          </h2>
          <div className="my-2.5 flex items-center gap-2 text-[#d4a351]/60" aria-hidden>
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#d4a351]/50 to-transparent" />
            <span className="text-[10px]">◆</span>
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#d4a351]/50 to-transparent" />
          </div>
          <p className="ml-body text-[15px] leading-relaxed text-[#d9cab0]">
            Six gilt-bound 3D tabletop classics resting by candlelight — complete with seven island expeditions, themed editions, phone QR keys, dynamic rulebooks, and human or bot seats for every volume.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ARCADE_GAMES.map((game, idx) => (
            <button
              key={game.id}
              type="button"
              onClick={() => openSetup(game)}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`ml-tome-card group min-h-[14rem] flex flex-col justify-between rounded-2xl bg-gradient-to-br ${game.gradient} py-5 pl-8 pr-5 text-left active:scale-[0.99]`}
            >
              <span
                aria-hidden
                className="gn-card-art pointer-events-none absolute -bottom-1 right-3 select-none opacity-95"
              >
                <ArcadeCardArt gameId={game.id} />
              </span>
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className="ml-wax-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide">
                    {game.hasQr && <QrCode className="h-3 w-3" />}
                    {game.badge}
                  </span>
                  <span className="text-[11px] font-medium text-[#d8c8ab]">{game.playersLabel}</span>
                </div>
                <h3 className="ml-serif mt-3.5 text-xl font-bold tracking-wide text-[#F5EBD6]">
                  {game.title}
                </h3>
                <p className="ml-body mt-1.5 text-[14px] leading-snug text-[#dfd0b6]">
                  {game.subtitle}
                </p>
              </div>
              <div className="relative z-10 mt-4 flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#f5d58c]/40 bg-[#e2a53e] px-3.5 py-2 text-xs font-bold text-[#1a1008] shadow-md shadow-black/40 transition group-hover:bg-[#f0b752]">
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Open Volume
                </div>
                <span className="text-[11px] text-[#c8b391]">{game.time}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Pre-Game Setup Modal */}
        {setupGame && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4">
            <div className="ml-parchment-panel max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl animate-pop-in">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h3 className="ml-serif text-lg font-bold text-[#F5EBD6]">{setupGame.title}</h3>
                  <p className="text-xs text-[#b8a386]">{setupGame.playersLabel} · {setupGame.time}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowRules(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#5a4126] bg-[#2a1d14] px-2.5 py-1.5 text-[11px] font-semibold text-[#f3cf85] hover:bg-[#38271b]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Rules
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupGame(null)}
                    className="rounded-lg p-1.5 text-[#b8a386] hover:bg-white/10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {/* Edition / Mode options */}
                {setupGame.id === 'codenames' && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
                      Mode
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCodenamesMode('duet')}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          codenamesMode === 'duet'
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-[#332E42] bg-[#262232] text-[#D7CFE3]'
                        }`}
                      >
                        Duet (2P Co-op)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCodenamesMode('classic')}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          codenamesMode === 'classic'
                            ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                            : 'border-[#332E42] bg-[#262232] text-[#D7CFE3]'
                        }`}
                      >
                        Classic (Red vs Blue)
                      </button>
                    </div>
                  </div>
                )}

                {setupGame.id === 'settlers' && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
                      Game Mode
                    </div>
                    <div className="space-y-1.5">
                      {Object.values(SETTLER_EDITIONS).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSettlersEdition(m.id)}
                          className={`flex w-full flex-col rounded-xl border px-3 py-2 text-left ${
                            settlersEdition === m.id ? 'border-amber-400 bg-amber-500/20' : 'border-[#332E42] bg-[#262232]'
                          }`}
                        >
                          <span className="text-xs font-bold text-[#FAF6F0]">{m.name} · {m.winVp} VP</span>
                          <span className="text-[10.5px] text-[#C8C0D6]">{m.subtitle}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {setupGame.id === 'connect4' && (
                  <ThemePicker options={CONNECT4_THEMES} value={connect4Theme} onChange={setConnect4Theme} />
                )}
                {setupGame.id === 'chutes' && (
                  <ThemePicker options={CHUTES_THEMES} value={chutesTheme} onChange={setChutesTheme} />
                )}
                {setupGame.id === 'codenames' && (
                  <ThemePicker options={CODENAMES_THEMES} value={codenamesTheme} onChange={setCodenamesTheme} />
                )}
                {setupGame.id === 'tycoon' && (
                  <ModeToggle
                    label="Speed Deal"
                    hint="Everyone starts with 3 random properties"
                    checked={speedDeal}
                    onChange={setSpeedDeal}
                  />
                )}
                {setupGame.id === 'ttr' && (
                  <ModeToggle
                    label="Short Haul"
                    hint="Fewer trains each, for a quicker game"
                    checked={shortHaul}
                    onChange={setShortHaul}
                  />
                )}
                {setupGame.id === 'settlers' && (
                  <ThemePicker options={SETTLERS_THEMES} value={settlersTheme} onChange={setSettlersTheme} />
                )}
                {setupGame.id === 'tycoon' && (
                  <>
                    <ThemePicker
                      options={TYCOON_THEMES}
                      value={tycoonTheme}
                      onChange={(id) => {
                        setTycoonTheme(id);
                        setTokens(null);
                      }}
                    />
                    <Suspense fallback={<div className="h-32" />}>
                      <TokenPicker
                        theme={tycoonTheme}
                        names={createDefaultPlayers(setupCount, setupNames, setupBots).map((p) => p.name)}
                        value={tokens}
                        onChange={setTokens}
                      />
                    </Suspense>
                  </>
                )}
                {setupGame.id === 'ttr' && (
                  <ThemePicker options={TTR_THEMES} value={ttrTheme} onChange={setTtrTheme} />
                )}

                {setupGame.id === 'ttr' && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
                      Map Edition
                    </div>
                    <div className="space-y-1.5">
                      {(['usa', 'europe', 'nordic'] as TtrEdition[]).map((ed) => {
                        const m = TTR_MAPS[ed];
                        return (
                          <button
                            key={ed}
                            type="button"
                            onClick={() => setTtrEdition(ed)}
                            className={`flex w-full flex-col rounded-xl border px-3 py-2 text-left transition ${
                              ttrEdition === ed
                                ? 'border-amber-400 bg-amber-500/20'
                                : 'border-[#332E42] bg-[#262232]'
                            }`}
                          >
                            <span className="text-xs font-bold text-[#FAF6F0]">{m.title}</span>
                            <span className="text-[10.5px] text-[#C8C0D6]">{m.subtitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {setupGame.id === 'tycoon' && (
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs">
                    <div>
                      <div className="font-semibold text-[#FAF6F0]">Free Parking Jackpot House Rule</div>
                      <div className="text-[10.5px] text-[#A69EB5]">
                        OFF = official Monopoly rules ($0 on Free Parking)
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={freeParkingJackpot}
                      onChange={(e) => setFreeParkingJackpot(e.target.checked)}
                      className="h-4 w-4 accent-amber-500"
                    />
                  </label>
                )}

                {/* Player Count Selector */}
                {setupGame.maxPlayers > setupGame.minPlayers && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
                      Players
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[2, 3, 4].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setSetupCount(count)}
                          className={`rounded-xl border py-2 text-xs font-bold ${
                            setupCount === count
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-[#332E42] bg-[#262232] text-[#D7CFE3]'
                          }`}
                        >
                          {count} Players
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Player Names & Human / Bot toggles (enabled for ALL 6 games!) */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b8a386]">
                    {setupGame.id === 'codenames'
                      ? codenamesMode === 'duet'
                        ? 'Partners (Human or Bot)'
                        : 'Teams (Human or Bot)'
                      : 'Seats (Human or CPU Bot)'}
                  </div>
                  {Array.from({ length: setupCount }, (_, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: PLAYER_PALETTE[i].colorHex }}
                      />
                      <input
                        type="text"
                        maxLength={24}
                        value={setupNames[i]}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSetupNames((arr) => arr.map((n, idx) => (idx === i ? val : n)));
                        }}
                        className="min-w-0 flex-1 rounded-xl border border-[#4a3520] bg-[#2a1d14] px-3 py-2 text-xs text-[#F5EBD6]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSetupBots((arr) => arr.map((b, idx) => (idx === i ? !b : b)))
                        }
                        className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                          setupBots[i]
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-[#4a3520] bg-[#2a1d14] text-[#d8c8ab]'
                        }`}
                      >
                        {setupBots[i] ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                        {setupBots[i] ? 'Bot' : 'Human'}
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={launchGame}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#e2a53e] py-3 text-sm font-bold text-[#1a1008] shadow-md shadow-black/40 hover:bg-[#f0b752]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start {setupGame.title}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Rulebook preview from Setup Modal */}
        {showRules && currentRulebook && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
            <div className="ml-parchment-panel max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 animate-pop-in">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e2a53e]">
                    {currentRulebook.modeLabel}
                  </div>
                  <h3 className="ml-serif text-lg font-bold text-[#F5EBD6]">
                    {currentRulebook.title} — Rulebook
                  </h3>
                  <p className="text-xs text-[#b8a386]">{currentRulebook.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="rounded-lg p-1 text-[#b8a386] hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3">
                {currentRulebook.sections.map((section, si) => (
                  <div
                    key={si}
                    className="rounded-2xl border border-[#4a3520] bg-[#241811]/90 p-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h4 className="ml-serif text-xs font-bold tracking-wide text-[#f3cf85]">
                        {section.heading}
                      </h4>
                      {section.badge && (
                        <span className="ml-wax-badge rounded-full px-2 py-0.5 text-[9.5px] font-semibold">
                          {section.badge}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-[#e6d7bd]">
                      {section.rules.map((r, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="font-bold text-[#e2a53e]">◆</span>
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="mt-4 w-full rounded-xl bg-[#e2a53e] py-2.5 text-xs font-bold text-[#1a1008]"
              >
                Close Rulebook
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full-Bleed Active 3D Arena
  return (
    <div className="flex h-[calc(100dvh-60px)] w-full flex-col overflow-hidden bg-[#140d09]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#4a3520] bg-[#1a110c] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectGame(null)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#4a3520] bg-[#2a1d14] px-2.5 py-1.5 text-xs font-semibold text-[#F5EBD6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Library
          </button>
          <span className="ml-serif text-sm font-bold text-[#F5EBD6]">
            {activeMeta.title}
            {activeGameId === 'ttr' ? ` · ${TTR_MAPS[ttrEdition].title}` : ''}
            {activeGameId === 'codenames' ? ` · ${codenamesMode === 'duet' ? 'Duet' : 'Classic'}` : ''}
            {activeGameId === 'settlers' ? ` · ${SETTLER_EDITIONS[settlersEdition].name}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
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

      <div className="relative min-h-0 flex-1">
        <Arena key={activeGameId}>
        {activeGameId === 'connect4' && (
          <Connect4Board3D
            theme={connect4Theme}
            players={activePlayers}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'chutes' && (
          <ChutesBoard3D
            theme={chutesTheme}
            players={activePlayers}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'tycoon' && (
          <TycoonBoard3D
            theme={tycoonTheme}
            tokens={tokens ?? undefined}
            players={activePlayers}
            options={{ freeParkingJackpot, speedDeal }}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'settlers' && (
          <SettlersBoard3D
            edition={settlersEdition}
            theme={settlersTheme}
            players={activePlayers}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'codenames' && (
          <CodenamesBoard3D
            theme={codenamesTheme}
            mode={codenamesMode}
            players={activePlayers}
            playerNames={activePlayers.map((p) => p.name)}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        {activeGameId === 'ttr' && (
          <TicketToRideBoard3D
            edition={ttrEdition}
            night={ttrTheme === 'midnight'}
            shortHaul={shortHaul}
            players={activePlayers}
            cameraPreset={cameraPreset}
            onFinish={setPendingResult}
            resetToken={resetToken}
          />
        )}
        </Arena>
      </div>

      {showRules && currentRulebook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="ml-parchment-panel max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 animate-pop-in">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e2a53e]">
                  {currentRulebook.modeLabel}
                </div>
                <h3 className="ml-serif text-lg font-bold text-[#F5EBD6]">
                  {currentRulebook.title} — Rulebook
                </h3>
                <p className="text-xs text-[#b8a386]">{currentRulebook.subtitle}</p>
              </div>
              <button type="button" onClick={() => setShowRules(false)} className="rounded-lg p-1 text-[#b8a386] hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              {currentRulebook.sections.map((section, si) => (
                <div key={si} className="rounded-2xl border border-[#4a3520] bg-[#241811]/90 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h4 className="ml-serif text-xs font-bold tracking-wide text-[#f3cf85]">
                      {section.heading}
                    </h4>
                    {section.badge && (
                      <span className="ml-wax-badge rounded-full px-2 py-0.5 text-[9.5px] font-semibold">
                        {section.badge}
                      </span>
                    )}
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#e6d7bd]">
                    {section.rules.map((r, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-bold text-[#e2a53e]">◆</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-4 w-full rounded-xl bg-[#e2a53e] py-2.5 text-xs font-bold text-[#1a1008]"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {pendingResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/50 bg-[#1C1924] p-6 text-center shadow-2xl animate-pop-in">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
              <Trophy className="h-7 w-7" />
            </div>
            <h3 className="text-2xl font-bold text-[#FAF6F0]">
              {pendingResult.outcome === 'tie'
                ? 'Game Complete!'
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
                    <Check className="h-4 w-4" /> Saved to Game Night Log!
                  </>
                ) : (
                  <>
                    <NotebookPen className="h-4 w-4" /> Save to Game Night Log
                  </>
                )}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRematch}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs font-semibold text-[#FAF6F0]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Rematch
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
