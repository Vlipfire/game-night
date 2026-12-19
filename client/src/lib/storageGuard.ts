export const SAFARI_STORAGE_LIMIT_BYTES = 5_000_000;
const SOFT_CACHE_PRUNE_BYTES = 1_500_000;

export const STATE_CACHE_KEY = 'game_night_state_v1';
export const AUX_CACHE_KEY = 'game_night_aux_cache_v1';
export const IOS_BANNER_DISMISSED_KEY = 'game_night_ios_banner_dismissed_v1';
export const LAN_URL_KEY = 'game_night_lan_url_v1';

export function getLocalStorageBytes(): number {
  try {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const val = localStorage.getItem(key) ?? '';
      total += (key.length + val.length) * 2;
    }
    return total;
  } catch {
    return 0;
  }
}

export function safeSetLocalJson(key: string, value: unknown): boolean {
  try {
    const serialized = JSON.stringify(value);
    if (getLocalStorageBytes() + serialized.length * 2 > SOFT_CACHE_PRUNE_BYTES && key !== STATE_CACHE_KEY) {
      localStorage.removeItem(AUX_CACHE_KEY);
    }
    localStorage.setItem(key, serialized);
    return true;
  } catch {
    try {
      // Prune secondary cache and retry once for Safari quota safety
      localStorage.removeItem(AUX_CACHE_KEY);
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
}

export function safeGetLocalJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function safeGetFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function safeSetFlag(key: string, val: boolean): void {
  try {
    if (val) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
