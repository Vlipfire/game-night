import {
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  Share,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PlayerSettings } from '@shared/types';
import {
  exportBackupJson,
  getSavedLanUrl,
  type DataMode,
} from '../lib/dataStore';
import {
  getLocalStorageBytes,
  SAFARI_STORAGE_LIMIT_BYTES,
} from '../lib/storageGuard';
import type { AppState } from '@shared/types';

interface SettingsModalProps {
  open: boolean;
  mode: DataMode;
  apiBase: string;
  state: AppState;
  onClose: () => void;
  onSaveSettings: (settings: PlayerSettings) => Promise<void>;
  onImportJson: (raw: string) => Promise<void>;
  onResetSeed: () => Promise<void>;
  onReconnectServer: (lanUrl: string) => Promise<DataMode>;
  onShowInstallBanner: () => void;
}

export function SettingsModal({
  open,
  mode,
  apiBase,
  state,
  onClose,
  onSaveSettings,
  onImportJson,
  onResetSeed,
  onReconnectServer,
  onShowInstallBanner,
}: SettingsModalProps) {
  const [p1, setP1] = useState(state.settings.player1Name);
  const [p2, setP2] = useState(state.settings.player2Name);
  const [lanUrl, setLanUrl] = useState(getSavedLanUrl());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [storageKb, setStorageKb] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setP1(state.settings.player1Name);
    setP2(state.settings.player2Name);
    setLanUrl(getSavedLanUrl());
    setStorageKb(Math.round((getLocalStorageBytes() / 1024) * 10) / 10);
    setStatusMsg(null);
    setErrorMsg(null);
  }, [open, state]);

  if (!open) return null;

  const limitKb = Math.round(SAFARI_STORAGE_LIMIT_BYTES / 1024);
  const storagePct = Math.min(100, Math.round((storageKb / limitKb) * 100));

  async function handleSaveNames(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await onSaveSettings({
        player1Name: p1.trim() || 'Me',
        player2Name: p2.trim() || 'Wife',
      });
      setStatusMsg('Player names updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save names.');
    }
  }

  async function handleReconnect() {
    setErrorMsg(null);
    setStatusMsg('Checking server…');
    try {
      const nextMode = await onReconnectServer(lanUrl);
      setStatusMsg(
        nextMode === 'server'
          ? 'Connected to local SQLite server!'
          : 'No server reachable — staying in on-device Safari storage.',
      );
    } catch {
      setErrorMsg('Connection failed.');
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      await onImportJson(text);
      setStatusMsg('Backup imported successfully.');
      setStorageKb(Math.round((getLocalStorageBytes() / 1024) * 10) / 10);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid backup JSON file.');
    } finally {
      e.target.value = '';
    }
  }

  async function handleReset() {
    if (!window.confirm('Reset library and plays back to the 10-game seed list?')) return;
    setErrorMsg(null);
    try {
      await onResetSeed();
      setStatusMsg('Reset to seed library.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#332E42] bg-[#1C1924] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl animate-pop-in">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#FAF6F0]">Settings & Backup</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A69EB5] hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {statusMsg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Storage Mode */}
          <div className="rounded-2xl border border-[#332E42] bg-[#262232]/70 p-3.5">
            <div className="flex items-center gap-2">
              {mode === 'server' ? (
                <Database className="h-4 w-4 text-emerald-400" />
              ) : (
                <Smartphone className="h-4 w-4 text-amber-400" />
              )}
              <span className="text-xs font-semibold text-[#FAF6F0]">
                {mode === 'server'
                  ? `Local SQLite Server${apiBase ? ` (${apiBase})` : ''}`
                  : 'On-Device Safari Storage'}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#A69EB5]">
              <span>localStorage cache</span>
              <span>
                {storageKb} KB / {limitKb} KB ({storagePct}%)
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#1C1924]">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.max(2, storagePct)}%` }}
              />
            </div>
          </div>

          {/* Player Names */}
          <form onSubmit={handleSaveNames} className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A69EB5]">
              Players
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={40}
                value={p1}
                onChange={(e) => setP1(e.target.value)}
                placeholder="Player 1"
                className="rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
              <input
                type="text"
                maxLength={40}
                value={p2}
                onChange={(e) => setP2(e.target.value)}
                placeholder="Player 2"
                className="rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl border border-[#3E3850] bg-[#262232] px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-[#312C40]"
            >
              Save Player Names
            </button>
          </form>

          {/* Optional LAN Sync */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A69EB5]">
              Optional Local Server URL
            </h3>
            <div className="flex gap-2">
              <input
                type="url"
                value={lanUrl}
                onChange={(e) => setLanUrl(e.target.value)}
                placeholder="http://192.168.1.229:3003"
                className="flex-1 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleReconnect}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#3E3850] bg-[#262232] px-3 py-2 text-xs font-semibold text-[#FAF6F0]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Test
              </button>
            </div>
          </div>

          {/* JSON Backup */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A69EB5]">
              Backup & Data
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => exportBackupJson(state)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/20 px-3 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#3E3850] bg-[#262232] px-3 py-2.5 text-xs font-semibold text-[#FAF6F0] hover:bg-[#312C40]"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to 10-Game Seed List
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onShowInstallBanner();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#332E42] px-3 py-2 text-xs font-medium text-[#A69EB5] hover:text-[#FAF6F0]"
          >
            <Share className="h-3.5 w-3.5" />
            Show iPhone Home Screen Install Guide
          </button>
        </div>
      </div>
    </div>
  );
}
