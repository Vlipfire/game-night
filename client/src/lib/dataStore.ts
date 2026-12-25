import { getTodayDateString, validateImportPayload } from '@shared/picker';
import { createSeedState } from '@shared/seed';
import type { AppState, Game, PlayerSettings, PlayLog } from '@shared/types';
import { safeFetch } from './safeFetch';
import {
  LAN_URL_KEY,
  safeGetLocalJson,
  safeSetLocalJson,
  STATE_CACHE_KEY,
} from './storageGuard';

export type DataMode = 'server' | 'browser';

export interface StoreSession {
  mode: DataMode;
  apiBase: string;
  state: AppState;
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

export function getSavedLanUrl(): string {
  try {
    return localStorage.getItem(LAN_URL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLanUrl(url: string): void {
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (!clean) localStorage.removeItem(LAN_URL_KEY);
    else localStorage.setItem(LAN_URL_KEY, clean);
  } catch {
    // ignore
  }
}

export function loadLocalState(): AppState {
  const saved = safeGetLocalJson<AppState>(STATE_CACHE_KEY);
  if (saved && Array.isArray(saved.games) && Array.isArray(saved.plays)) {
    return {
      version: 1,
      settings: saved.settings ?? { player1Name: 'Me', player2Name: 'Wife' },
      games: saved.games,
      plays: saved.plays,
      updatedAt: saved.updatedAt ?? new Date().toISOString(),
    };
  }
  const seed = createSeedState();
  safeSetLocalJson(STATE_CACHE_KEY, seed);
  return seed;
}

function persistLocal(state: AppState): AppState {
  const next: AppState = { ...state, updatedAt: new Date().toISOString() };
  safeSetLocalJson(STATE_CACHE_KEY, next);
  return next;
}

export function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.(),
  );
}

function getApiBaseCandidates(): string[] {
  const list: string[] = [];
  const custom = getSavedLanUrl();
  if (custom) list.push(custom);
  if (
    typeof window !== 'undefined' &&
    !isNativeCapacitor() &&
    window.location.protocol.startsWith('http') &&
    !window.location.hostname.endsWith('github.io')
  ) {
    list.push('');
  }
  return list;
}

export async function probeServer(baseUrl: string): Promise<boolean> {
  try {
    const res = await safeFetch(`${baseUrl}/api/health`, {}, 1800);
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.ok && data?.mode === 'server');
  } catch {
    return false;
  }
}

export async function initDataStore(): Promise<StoreSession> {
  const isStandalone = import.meta.env.VITE_STANDALONE === 'true';
  if (!isStandalone) {
    for (const base of getApiBaseCandidates()) {
      const ok = await probeServer(base);
      if (ok) {
        try {
          const res = await safeFetch(`${base}/api/state`, {}, 4000);
          if (res.ok) {
            const state = (await res.json()) as AppState;
            safeSetLocalJson(STATE_CACHE_KEY, state);
            return { mode: 'server', apiBase: base, state };
          }
        } catch {
          // Graceful fallback to on-device storage
        }
      }
    }
  }
  return { mode: 'browser', apiBase: '', state: loadLocalState() };
}

export async function reconnectServer(lanUrl: string): Promise<StoreSession> {
  const clean = lanUrl.trim().replace(/\/+$/, '');
  saveLanUrl(clean);
  if (clean && (await probeServer(clean))) {
    const res = await safeFetch(`${clean}/api/state`, {}, 4000);
    if (res.ok) {
      const state = (await res.json()) as AppState;
      safeSetLocalJson(STATE_CACHE_KEY, state);
      return { mode: 'server', apiBase: clean, state };
    }
  }
  return initDataStore();
}

export async function saveGame(
  session: StoreSession,
  input: Omit<Game, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<AppState> {
  if (session.mode === 'server') {
    const method = input.id ? 'PUT' : 'POST';
    const url = input.id
      ? `${session.apiBase}/api/games/${encodeURIComponent(input.id)}`
      : `${session.apiBase}/api/games`;
    const res = await safeFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error('Could not save game to server.');
    const data = (await res.json()) as { state: AppState };
    safeSetLocalJson(STATE_CACHE_KEY, data.state);
    return data.state;
  }

  const now = new Date().toISOString();
  const id = input.id || makeId('game');
  const existing = session.state.games.find((g) => g.id === id);
  const game: Game = {
    ...input,
    id,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  const nextGames = existing
    ? session.state.games.map((g) => (g.id === id ? game : g))
    : [...session.state.games, game];
  nextGames.sort((a, b) => a.title.localeCompare(b.title));
  return persistLocal({ ...session.state, games: nextGames });
}

export async function removeGame(session: StoreSession, id: string): Promise<AppState> {
  if (session.mode === 'server') {
    const res = await safeFetch(`${session.apiBase}/api/games/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Could not delete game from server.');
    const state = (await res.json()) as AppState;
    safeSetLocalJson(STATE_CACHE_KEY, state);
    return state;
  }
  return persistLocal({
    ...session.state,
    games: session.state.games.filter((g) => g.id !== id),
    plays: session.state.plays.filter((p) => p.gameId !== id),
  });
}

export async function savePlay(
  session: StoreSession,
  input: Omit<PlayLog, 'id' | 'createdAt'> & { id?: string },
): Promise<AppState> {
  if (session.mode === 'server') {
    const method = input.id ? 'PUT' : 'POST';
    const url = input.id
      ? `${session.apiBase}/api/plays/${encodeURIComponent(input.id)}`
      : `${session.apiBase}/api/plays`;
    const res = await safeFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error('Could not save play to server.');
    const data = (await res.json()) as { state: AppState };
    safeSetLocalJson(STATE_CACHE_KEY, data.state);
    return data.state;
  }

  const now = new Date().toISOString();
  const id = input.id || makeId('play');
  const existing = session.state.plays.find((p) => p.id === id);
  const play: PlayLog = {
    ...input,
    id,
    createdAt: existing?.createdAt ?? now,
  };
  const nextPlays = existing
    ? session.state.plays.map((p) => (p.id === id ? play : p))
    : [play, ...session.state.plays];
  nextPlays.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return persistLocal({ ...session.state, plays: nextPlays });
}

export async function removePlay(session: StoreSession, id: string): Promise<AppState> {
  if (session.mode === 'server') {
    const res = await safeFetch(`${session.apiBase}/api/plays/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Could not delete play from server.');
    const state = (await res.json()) as AppState;
    safeSetLocalJson(STATE_CACHE_KEY, state);
    return state;
  }
  return persistLocal({
    ...session.state,
    plays: session.state.plays.filter((p) => p.id !== id),
  });
}

export async function savePlayerSettings(
  session: StoreSession,
  settings: PlayerSettings,
): Promise<AppState> {
  if (session.mode === 'server') {
    const res = await safeFetch(`${session.apiBase}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!res.ok) throw new Error('Could not save settings.');
    const state = (await res.json()) as AppState;
    safeSetLocalJson(STATE_CACHE_KEY, state);
    return state;
  }
  return persistLocal({ ...session.state, settings });
}

export function exportBackupJson(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `game-night-backup-${getTodayDateString()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importBackupJson(session: StoreSession, rawJson: string): Promise<AppState> {
  const parsed = JSON.parse(rawJson);
  const validated = validateImportPayload(parsed);
  if (session.mode === 'server') {
    const res = await safeFetch(`${session.apiBase}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validated),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || 'Server rejected backup JSON.');
    }
    const state = (await res.json()) as AppState;
    safeSetLocalJson(STATE_CACHE_KEY, state);
    return state;
  }
  return persistLocal(validated);
}

export async function resetSeedData(session: StoreSession): Promise<AppState> {
  if (session.mode === 'server') {
    const res = await safeFetch(`${session.apiBase}/api/reset-seed`, { method: 'POST' });
    if (!res.ok) throw new Error('Could not reset seed data.');
    const state = (await res.json()) as AppState;
    safeSetLocalJson(STATE_CACHE_KEY, state);
    return state;
  }
  return persistLocal(createSeedState());
}
