import {
  BarChart3,
  BookOpen,
  Dices,
  NotebookPen,
  Plus,
  Settings,
} from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { LogView } from './components/LogView';
import { PickView } from './components/PickView';
import { SettingsModal } from './components/SettingsModal';
import { ShelfView } from './components/ShelfView';
import { StatsView } from './components/StatsView';

type Tab = 'pick' | 'log' | 'stats' | 'shelf';

const NAV_ITEMS: Array<{ id: Tab; label: string; icon: typeof Dices }> = [
  { id: 'pick', label: 'Pick', icon: Dices },
  { id: 'log', label: 'Log', icon: NotebookPen },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'shelf', label: 'Shelf', icon: BookOpen },
];

export function App() {
  const [session, setSession] = useState<StoreSession | null>(null);
  const [tab, setTab] = useState<Tab>('pick');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preselectLogGameId, setPreselectLogGameId] = useState<string | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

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

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#121016] text-sm text-[#A69EB5]">
        Loading Game Night…
      </div>
    );
  }

  const { state, mode, apiBase } = session;

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-[#121016] text-[#FAF6F0]">
      {/* Sticky Safe-Area Top Header */}
      <header className="safe-top sticky top-0 z-30 border-b border-[#2B2638]/80 bg-[#121016]/90 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img
              src="./icons/icon-192.png"
              alt=""
              className="h-8 w-8 rounded-xl border border-amber-500/30"
            />
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight text-[#FAF6F0]">
                Game Night
              </h1>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#A69EB5]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    mode === 'server' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {mode === 'server' ? 'SQLite Sync' : 'Local Device'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (state.games[0]) handleLogGame(state.games[0].id);
                else setTab('log');
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Log
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="rounded-xl border border-[#332E42] bg-[#1C1924] p-2 text-[#D7CFE3] hover:bg-[#262232]"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <IosInstallBanner visible={showInstallBanner} onDismiss={handleDismissBanner} />

      {/* Main Content */}
      <main className="flex-1">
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

      {/* Native-Style Fixed Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-[#2B2638] bg-[#16131C]/95 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition ${
                  active ? 'text-amber-400' : 'text-[#8E869E] hover:text-[#D7CFE3]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-semibold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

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
