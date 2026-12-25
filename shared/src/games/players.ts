export interface ArcadePlayer {
  index: number;
  name: string;
  colorHex: string;
  colorName: string;
  isBot: boolean;
}

export const PLAYER_PALETTE: Array<{ colorHex: string; colorName: string; badgeClass: string; textClass: string; bgSoft: string }> = [
  {
    colorHex: '#f59e0b',
    colorName: 'Amber',
    badgeClass: 'bg-amber-400',
    textClass: 'text-amber-300',
    bgSoft: 'border-amber-400 bg-amber-500/15',
  },
  {
    colorHex: '#fb7185',
    colorName: 'Rose',
    badgeClass: 'bg-rose-400',
    textClass: 'text-rose-300',
    bgSoft: 'border-rose-400 bg-rose-500/15',
  },
  {
    colorHex: '#10b981',
    colorName: 'Emerald',
    badgeClass: 'bg-emerald-400',
    textClass: 'text-emerald-300',
    bgSoft: 'border-emerald-400 bg-emerald-500/15',
  },
  {
    colorHex: '#38bdf8',
    colorName: 'Sky',
    badgeClass: 'bg-sky-400',
    textClass: 'text-sky-300',
    bgSoft: 'border-sky-400 bg-sky-500/15',
  },
];

export const PUBLIC_QR_BASE_URL = 'https://vlipfire.github.io/game-night/';

export function getQrBaseUrl(): string {
  const loc = (globalThis as unknown as { location?: { hostname: string; protocol: string; origin: string; pathname: string } }).location;
  if (!loc) return PUBLIC_QR_BASE_URL;
  const host = loc.hostname;
  const proto = loc.protocol;
  // Always point phones to live GitHub Pages when running inside Capacitor APK, localhost, file://, or private LAN
  if (
    proto !== 'https:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('192.168.') ||
    host.startsWith('10.')
  ) {
    return PUBLIC_QR_BASE_URL;
  }
  return `${loc.origin}${loc.pathname}`;
}

export function createDefaultPlayers(
  count: number,
  names: string[] = [],
  bots: boolean[] = [],
): ArcadePlayer[] {
  const safeCount = Math.max(2, Math.min(4, Math.round(count)));
  return Array.from({ length: safeCount }, (_, index) => {
    const palette = PLAYER_PALETTE[index % PLAYER_PALETTE.length];
    const isBot = Boolean(bots[index]);
    const defaultName = isBot ? `Bot ${index + 1}` : `Player ${index + 1}`;
    const name = (names[index] ?? '').trim() || defaultName;
    return {
      index,
      name,
      colorHex: palette.colorHex,
      colorName: palette.colorName,
      isBot,
    };
  });
}
