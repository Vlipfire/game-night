import {
  BarChart3,
  BookOpen,
  Dices,
  Gamepad2,
  NotebookPen,
  Plus,
  Settings,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTodayDateString } from '@shared/picker';
import type { AppState, Game, PlayerSettings, PlayLog } from '@shared/types';
import {
  importBackupJson,
  initDataStore,
  reconnectServer,
  removeGame,
  removePlay,
  resetSeedData,
  saveGame,
  savePlay,
  savePlayerSettings,
  type DataMode,
  type StoreSession,
} from './lib/dataStore';
import {
  IOS_BANNER_DISMISSED_KEY,
  safeGetFlag,
  safeSetFlag,
} from './lib/storageGuard';
import {
  IosInstallBanner,
  isIosSafariNonStandalone,
} from './components/IosInstallBanner';
import type { ArcadeGameResult } from './games3d/Connect4Board3D';
import { LogView } from './components/LogView';
import { PickView } from './components/PickView';
import { PlayArcadeView, type ArcadeGameId } from './components/PlayArcadeView';
import { QrSecretView } from './components/QrSecretView';
import { SettingsModal } from './components/SettingsModal';
import { ShelfView } from './components/ShelfView';
import { StatsView } from './components/StatsView';

type Tab = 'play' | 'pick' | 'log' | 'stats' | 'shelf';

const NAV_ITEMS: Array<{ id: Tab; label: string; icon: typeof Dices }> = [
  { id: 'play', label: 'Play 3D', icon: Gamepad2 },
  { id: 'pick', label: 'Pick', icon: Dices },
  { id: 'log', label: 'Log', icon: NotebookPen },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'shelf', label: 'Shelf', icon: BookOpen },
];

export function App() {
  const [session, setSession] = useState<StoreSession | null>(null);
  const [tab, setTab] = useState<Tab>('play');
  const [activeArcadeGame, setActiveArcadeGame] = useState<ArcadeGameId | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preselectLogGameId, setPreselectLogGameId] = useState<string | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [secretHash, setSecretHash] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return /^#(cn|ttr)=/.test(window.location.hash) ? window.location.hash : '';
  });

  useEffect(() => {
    const onHash = () => {
      setSecretHash(/^#(cn|ttr)=/.test(window.location.hash) ? window.location.hash : '');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    void initDataStore().then((s) => setSession(s));
    if (isIosSafariNonStandalone() && !safeGetFlag(IOS_BANNER_DISMISSED_KEY)) {
      setShowInstallBanner(true);
    }
  }, []);

  function updateState(next: AppState, nextMode?: DataMode, nextApiBase?: string) {
    setSession((prev) => ({
      mode: nextMode ?? prev?.mode ?? 'browser',
      apiBase: nextApiBase ?? prev?.apiBase ?? '',
      state: next,
    }));
  }

  function handleLogGame(gameId: string) {
    setPreselectLogGameId(gameId);
    setTab('log');
  }

  async function handleSaveGame(
    input: Omit<Game, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  ) {
    if (!session) return;
    const next = await saveGame(session, input);
    updateState(next);
  }

  async function handleDeleteGame(id: string) {
    if (!session) return;
    const next = await removeGame(session, id);
    updateState(next);
  }

  async function handleSavePlay(input: Omit<PlayLog, 'id' | 'createdAt'> & { id?: string }) {
    if (!session) return;
    const next = await savePlay(session, input);
    updateState(next);
  }

  async function handleSaveArcadeResult(result: ArcadeGameResult) {
    if (!session) return;
    let currentState = session.state;
    let target = currentState.games.find(
      (g) => g.title.toLowerCase() === result.gameTitle.toLowerCase(),
    );
    if (!target) {
      currentState = await saveGame(session, {
        title: result.gameTitle,
        minPlaytime: Math.max(5, result.durationMinutes - 5),
        maxPlaytime: Math.max(10, result.durationMinutes + 10),
        setupTime: 0,
        weight: 'Light',
        mode: 'competitive',
        moodTags: ['3d-tablet', 'classic'],
        bggUrl: '',
        notes: 'Played inside the Game Night 3D Tabletop Arcade.',
      });
      target = currentState.games.find(
        (g) => g.title.toLowerCase() === result.gameTitle.toLowerCase(),
      );
    }
    if (!target) return;

    const updatedSession: StoreSession = { ...session, state: currentState };
    const finalState = await savePlay(updatedSession, {
      gameId: target.id,
      date: getTodayDateString(),
      outcome: result.outcome,
      scorePlayer1: result.scorePlayer1,
      scorePlayer2: result.scorePlayer2,
      coopScore: null,
      durationMinutes: result.durationMinutes,
      note: result.note,
    });
    updateState(finalState);
  }

  async function handleDeletePlay(id: string) {
    if (!session) return;
    const next = await removePlay(session, id);
    updateState(next);
  }

  async function handleSaveSettings(settings: PlayerSettings) {
    if (!session) return;
    const next = await savePlayerSettings(session, settings);
    updateState(next);
  }

  async function handleImportJson(raw: string) {
    if (!session) return;
    const next = await importBackupJson(session, raw);
    updateState(next);
  }

  async function handleResetSeed() {
    if (!session) return;
    const next = await resetSeedData(session);
    updateState(next);
  }

  async function handleReconnectServer(lanUrl: string): Promise<DataMode> {
    const nextSession = await reconnectServer(lanUrl);
    setSession(nextSession);
    return nextSession.mode;
  }

  function handleDismissBanner() {
    setShowInstallBanner(false);
    safeSetFlag(IOS_BANNER_DISMISSED_KEY, true);
  }

  if (secretHash) {
    return (
      <QrSecretView
        hash={secretHash}
        onExit={() => {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          setSecretHash('');
        }}
      />
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#140d09] text-sm text-[#b8a386]">
        Unlocking the Library…
      </div>
    );
  }

  const { state, mode, apiBase } = session;
  const inActive3DGame = tab === 'play' && activeArcadeGame !== null;

  return (
    <div
      className={`mx-auto flex min-h-screen flex-col text-[#F5EBD6] ${
        inActive3DGame ? 'w-full max-w-none bg-[#140d09]' : 'max-w-lg md:max-w-5xl'
      }`}
    >
      {/* Sticky Safe-Area Top Header */}
      <header className="safe-top sticky top-0 z-30 border-b border-[#4a3520]/80 bg-[#140d09]/95 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <img
              src="./icons/icon-192.png"
              alt=""
              className="h-8 w-8 rounded-xl border border-amber-500/45 shadow-md shadow-black/50"
            />
            <div>
              <h1 className="ml-serif text-base font-bold leading-tight tracking-wide text-[#F5EBD6]">
                Game Night HD
              </h1>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#b8a386]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    mode === 'server' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {mode === 'server' ? 'SQLite Archive' : 'Arcane Tabletop Library'}
              </div>
            </div>
          </div>

          {/* Tablet / Desktop Header Tabs */}
          <nav
            aria-label="Tablet navigation"
            className="hidden items-center gap-1 rounded-2xl border border-[#4a3520] bg-[#1f150f] p-1 md:flex"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#e2a53e] text-[#1a1008] shadow-sm shadow-amber-950/60'
                      : 'text-[#d8c8ab] hover:bg-amber-500/10 hover:text-[#F5EBD6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (state.games[0]) handleLogGame(state.games[0].id);
                else setTab('log');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Log
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="rounded-xl border border-[#4a3520] bg-[#1f150f] p-2 text-[#d8c8ab] hover:bg-[#2b1d14]"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {!inActive3DGame && (
        <IosInstallBanner visible={showInstallBanner} onDismiss={handleDismissBanner} />
      )}

      {/* Main Content */}
      <main className="flex-1">
        {tab === 'play' && (
          <PlayArcadeView
            settings={state.settings}
            activeGameId={activeArcadeGame}
            onSelectGame={setActiveArcadeGame}
            onSaveResult={handleSaveArcadeResult}
          />
        )}
        {tab === 'pick' && (
          <PickView
            games={state.games}
            plays={state.plays}
            onLogGame={handleLogGame}
          />
        )}
        {tab === 'log' && (
          <LogView
            games={state.games}
            plays={state.plays}
            settings={state.settings}
            preselectedGameId={preselectLogGameId}
            onClearPreselect={() => setPreselectLogGameId(null)}
            onSavePlay={handleSavePlay}
            onDeletePlay={handleDeletePlay}
          />
        )}
        {tab === 'stats' && (
          <StatsView
            games={state.games}
            plays={state.plays}
            settings={state.settings}
            onLogGame={handleLogGame}
          />
        )}
        {tab === 'shelf' && (
          <ShelfView
            games={state.games}
            plays={state.plays}
            onSaveGame={handleSaveGame}
            onDeleteGame={handleDeleteGame}
            onLogGame={handleLogGame}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (hidden on tablet md+ and during active 3D play) */}
      {!inActive3DGame && (
        <nav
          aria-label="Primary navigation"
          className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-[#4a3520]/80 bg-[#140d09]/95 backdrop-blur-md md:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1.5">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition ${
                    active ? 'text-[#e2a53e]' : 'text-[#9b866a] hover:text-[#f5ebd6]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[10px] font-semibold">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <SettingsModal
        open={settingsOpen}
        mode={mode}
        apiBase={apiBase}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onImportJson={handleImportJson}
        onResetSeed={handleResetSeed}
        onReconnectServer={handleReconnectServer}
        onShowInstallBanner={() => {
          safeSetFlag(IOS_BANNER_DISMISSED_KEY, false);
          setShowInstallBanner(true);
        }}
      />
    </div>
  );
}
