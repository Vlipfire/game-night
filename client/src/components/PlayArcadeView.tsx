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
import { useState } from 'react';
import type { CodenamesMode } from '@shared/games/codenames';
import { createDefaultPlayers, PLAYER_PALETTE, type ArcadePlayer } from '@shared/games/players';
import { TTR_MAPS, type TtrEdition } from '@shared/games/ticketToRide';
import type { PlayerSettings } from '@shared/types';
import { ChutesBoard3D } from '../games3d/ChutesBoard3D';
import { CodenamesBoard3D } from '../games3d/CodenamesBoard3D';
import { Connect4Board3D, type ArcadeGameResult } from '../games3d/Connect4Board3D';
import type { CameraPreset } from '../games3d/sceneUtils';
import { SettlersBoard3D } from '../games3d/SettlersBoard3D';
import { isSoundMuted, setSoundMuted } from '../games3d/soundFx';
import { TicketToRideBoard3D } from '../games3d/TicketToRideBoard3D';
import { TycoonBoard3D } from '../games3d/TycoonBoard3D';
import { ArcadeCardArt } from './TabletopCards';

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
    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-xs">
      <div>
        <div className="font-semibold text-[#FAF6F0]">{label}</div>
        <div className="text-[10.5px] text-[#A69EB5]">{hint}</div>
      </div>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-amber-500" />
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
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">Theme</div>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-bold text-[#FAF6F0] ${
              value === o.id ? 'border-amber-400 bg-amber-500/20' : 'border-[#332E42] bg-[#262232]'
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
    subtitle: 'Full official 40-tile Monopoly rules, auctions, mortgages, trading & CPU bots',
    time: '25–60 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-amber-900/65 via-orange-900/45 to-[#1C1924]',
    badge: 'Official Monopoly Rules',
    rules: [
      '40-tile classic board: 8 color sets, 4 Railroads ($25/$50/$100/$200), 2 Utilities (4×/10× dice).',
      'Passing on an unowned property starts an open Auction! Mortgaged deeds earn $0 rent.',
      'Debt lets you sell houses (50%) and mortgage deeds before declaring bankruptcy.',
      'Official Free Parking pays $0 (optional Jackpot toggle in Setup). Tap any 3D tile for its Title Deed.',
    ],
  },
  {
    id: 'codenames',
    title: 'Codenames',
    subtitle: '3D flipping 5×5 word grid + QR Code secret Spymaster & Duet keys for phones',
    time: '10–20 min',
    playersLabel: '2+ Players',
    minPlayers: 2,
    maxPlayers: 2,
    gradient: 'from-rose-900/60 via-indigo-900/45 to-[#1C1924]',
    badge: 'QR Secret Keys',
    hasQr: true,
    rules: [
      'Clue: one word and a number. It cannot be, contain, or be part of a word still on the table. Enter it before anyone taps.',
      'Classic: the starting team has 9 agents, the other 8. You must guess at least once, and may guess up to the number plus one. A 0 or unlimited clue has no cap.',
      'Classic: your own agent lets you keep going. A bystander or the other team’s agent ends your turn. The assassin loses the game at once.',
      'Duet: find 15 agents together. Each player scans their own QR key; guesses are checked against the clue giver’s key.',
      'Duet: guess as many as you like while you hit green. Every turn costs 1 of 9 timer tokens, and you guess at least once before stopping.',
      'Duet: a bystander only counts against that giver’s side. The other player can still guess the card.',
      'Duet: when the last token is spent, sudden death begins: no more clues, and any card that is not green loses.',
    ],
  },
  {
    id: 'ttr',
    title: 'Ticket to Ride',
    subtitle: '3 playable 3D editions: Classic USA, Europe (Stations/Tunnels) & fast Nordic Express',
    time: '15–45 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-sky-900/65 via-blue-900/45 to-[#1C1924]',
    badge: '3 Editions · 3D Map',
    hasQr: true,
    rules: [
      'USA: 22 cities, 45 trains, 2P double-route lock, Longest Route +10.',
      'Europe: Adds Ferries (require wild locos), mountain Tunnels (3-card check), and 3D Train Stations (+4 unused).',
      'Nordic Express: Fast 14-city, 20-train map with Star Hub city bonuses (+2 each).',
      'Includes pass-and-play privacy curtain + optional QR code to view secret Destination Tickets on your phone.',
    ],
  },
  {
    id: 'settlers',
    title: 'Island Settlers',
    subtitle: 'Catan-style 3D islands: seven modes with ships, knights, raids & more',
    time: '20–40 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-emerald-900/60 via-teal-900/45 to-[#1C1924]',
    badge: 'Catan-Style',
    rules: [
      'Snake setup: each player places 2 settlements + 2 roads (2nd grants starting resources).',
      'Roll dice to harvest Wood, Brick, Sheep, Wheat, and Ore. Rolling 7 moves the Robber!',
      'Build Roads, Settlements (+1 VP), Cities (+2 VP), or trade 3:1. First to the target score of your mode wins.',
      'Open Seas: ships (wood + sheep) cross open water. First settlement on each outer isle is +1 VP.',
      'Knights & Raiders: train knights (sheep + ore). If knights are fewer than all cities when raiders land, the weakest defender loses a city.',
      'Great Continent is a bigger map; Quick Match starts you with 2 of each resource.',
    ],
  },
  {
    id: 'connect4',
    title: 'Connect 4',
    subtitle: '3D vertical sapphire frame with physics-drop discs & smart CPU bot',
    time: '3–8 min',
    playersLabel: '2 Players / Bot',
    minPlayers: 2,
    maxPlayers: 2,
    gradient: 'from-blue-900/70 via-indigo-900/50 to-[#1C1924]',
    badge: 'Classic Strategy',
    rules: [
      'Tap any column on the 3D frame (or buttons 1–7) to drop a disc.',
      'First player to connect 4 discs horizontally, vertically, or diagonally wins.',
    ],
  },
  {
    id: 'chutes',
    title: 'Chutes & Ladders',
    subtitle: '10×10 wooden board with 3D ladders, curved chutes, 2–4 pawns & CPU bots',
    time: '8–15 min',
    playersLabel: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    gradient: 'from-lime-900/55 via-emerald-900/40 to-[#1C1924]',
    badge: 'Family Classic',
    rules: [
      'Roll the 3D die and race to square 100.',
      'Ladders climb straight up; chutes slide down; rolling a 6 earns an extra turn!',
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

  // Arcade Gallery View
  if (!activeGameId || !activeMeta) {
    return (
      <div className="space-y-4 px-4 pb-28 pt-4 md:pb-8">
        <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-[#231E2E] via-[#1C1924] to-[#1D222B] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Users className="h-3.5 w-3.5" />
            3D Tabletop Arcade · 2–4 Players + CPU Bots
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#FAF6F0]">
            Play Together on Your Tablet
          </h2>
          <p className="mt-1.5 text-sm text-[#C8C0D6]">
            Six 3D table games, each with its own themes: beach, ski, dog park and space boards, three island modes, Codenames with phone QR keys, and more.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {ARCADE_GAMES.map((game, idx) => (
            <button
              key={game.id}
              type="button"
              onClick={() => openSetup(game)}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`gn-card min-h-[13.5rem] group relative overflow-hidden shadow-lg shadow-black/40 flex flex-col justify-between rounded-3xl border border-[#332E42] bg-gradient-to-br ${game.gradient} p-5 text-left transition hover:border-amber-400/70 active:scale-[0.99]`}
            >
              <span
                aria-hidden
                className="gn-card-art pointer-events-none absolute -bottom-1 right-3 select-none"
              >
                <ArcadeCardArt gameId={game.id} />
              </span>
              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-200">
                    {game.hasQr && <QrCode className="h-3 w-3" />}
                    {game.badge}
                  </span>
                  <span className="text-[11px] font-medium text-[#C8C0D6]">{game.playersLabel}</span>
                </div>
                <h3 className="mt-3 text-xl font-bold text-[#FAF6F0]">{game.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#D7CFE3]">{game.subtitle}</p>
              </div>
              <div className="relative mt-4 flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#14111A] transition group-hover:bg-amber-400">
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Setup &amp; Play
                </div>
                <span className="text-[11px] text-[#A69EB5]">{game.time}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Pre-Game Setup Modal */}
        {setupGame && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4">
            <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-amber-400/40 bg-[#1C1924] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl animate-pop-in">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-[#FAF6F0]">{setupGame.title} Setup</h3>
                  <p className="text-xs text-[#A69EB5]">{setupGame.playersLabel} · {setupGame.time}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSetupGame(null)}
                  className="rounded-lg p-1.5 text-[#A69EB5] hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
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
                  <ThemePicker options={TYCOON_THEMES} value={tycoonTheme} onChange={setTycoonTheme} />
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

                {/* Player Names & Human / Bot toggles */}
                {setupGame.id !== 'codenames' && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
                      Seats (Human or CPU Bot)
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
                          className="min-w-0 flex-1 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs text-[#FAF6F0]"
                        />
                        {setupGame.id !== 'settlers' && (
                          <button
                            type="button"
                            onClick={() =>
                              setSetupBots((arr) => arr.map((b, idx) => (idx === i ? !b : b)))
                            }
                            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                              setupBots[i]
                                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                                : 'border-[#332E42] bg-[#262232] text-[#C8C0D6]'
                            }`}
                          >
                            {setupBots[i] ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                            {setupBots[i] ? 'Bot' : 'Human'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={launchGame}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 py-3 text-sm font-bold text-[#14111A]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start {setupGame.title}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full-Bleed Active 3D Arena
  return (
    <div className="flex h-[calc(100dvh-60px)] w-full flex-col overflow-hidden bg-[#121016]">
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
          <span className="text-sm font-bold text-[#FAF6F0]">
            {activeMeta.title}
            {activeGameId === 'ttr' ? ` · ${TTR_MAPS[ttrEdition].title}` : ''}
            {activeGameId === 'codenames' ? ` · ${codenamesMode === 'duet' ? 'Duet' : 'Classic'}` : ''}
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
            playerNames={[settings.player1Name, settings.player2Name]}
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
      </div>

      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[#332E42] bg-[#1C1924] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#FAF6F0]">{activeMeta.title} — Rules</h3>
              <button type="button" onClick={() => setShowRules(false)} className="rounded-lg p-1 text-[#A69EB5]">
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
