export type Connect4Theme = 'classic' | 'walnut' | 'cyber' | 'marble';
export type TycoonTheme = 'classic' | 'gatsby' | 'coastal' | 'cyber' | 'beach' | 'ski' | 'dogs' | 'space';
export type SettlersTheme = 'classic' | 'golden_hour' | 'volcanic';
export type ChutesTheme = 'storybook' | 'forest' | 'candy';
export type CodenamesTheme = 'dossier' | 'noir' | 'baize';
export type TtrTheme = 'atlas' | 'midnight';

export interface ThemeOption<T extends string> {
  id: T;
  label: string;
  swatches: [string, string, string];
}

export const CONNECT4_THEMES: ThemeOption<Connect4Theme>[] = [
  { id: 'classic', label: 'Royal Cobalt', swatches: ['#1d4ed8', '#ef4444', '#facc15'] },
  { id: 'walnut', label: 'Walnut & Brass', swatches: ['#4a2e1d', '#d4a351', '#f3ead8'] },
  { id: 'cyber', label: 'Neon Cyber', swatches: ['#121826', '#06b6d4', '#ec4899'] },
  { id: 'marble', label: 'Carrara Marble', swatches: ['#e7e3dc', '#c9937e', '#10b981'] },
];

export const TYCOON_THEMES: ThemeOption<TycoonTheme>[] = [
  { id: 'classic', label: 'Atlantic Walnut', swatches: ['#3b251b', '#d9ead3', '#d4a351'] },
  { id: 'gatsby', label: 'Art-Deco Noir', swatches: ['#141418', '#eab308', '#334155'] },
  { id: 'coastal', label: 'Mediterranean', swatches: ['#e6eef5', '#0284c7', '#c2a775'] },
  { id: 'cyber', label: 'Cyber Metro', swatches: ['#0d1324', '#22d3ee', '#a855f7'] },
  { id: 'beach', label: 'Beach Town', swatches: ['#f4d9a0', '#22b8cf', '#ff7a59'] },
  { id: 'ski', label: 'Ski Resort', swatches: ['#eef6ff', '#3b82c4', '#c0392b'] },
  { id: 'dogs', label: 'Dog Park', swatches: ['#7cb342', '#a1663b', '#ffd166'] },
  { id: 'space', label: 'Space Race', swatches: ['#0b1030', '#7c5cff', '#ffb347'] },
];

export const SETTLERS_THEMES: ThemeOption<SettlersTheme>[] = [
  { id: 'classic', label: 'Sunlit Isle', swatches: ['#1ca3b8', '#70a846', '#d8a63c'] },
  { id: 'golden_hour', label: 'Golden Coast', swatches: ['#0e4b6b', '#f59e0b', '#b45333'] },
  { id: 'volcanic', label: 'Obsidian Forge', swatches: ['#272326', '#f97316', '#38bdf8'] },
];

export const CHUTES_THEMES: ThemeOption<ChutesTheme>[] = [
  { id: 'storybook', label: 'Storybook Oak', swatches: ['#6b4226', '#fef3c7', '#3b82f6'] },
  { id: 'forest', label: 'Emerald Grove', swatches: ['#1b3b2b', '#bbf7d0', '#d97706'] },
  { id: 'candy', label: 'Candy Kingdom', swatches: ['#fbcfe8', '#e0f2fe', '#f472b6'] },
];

export const CODENAMES_THEMES: ThemeOption<CodenamesTheme>[] = [
  { id: 'dossier', label: 'Spy Dossier', swatches: ['#4a2e1d', '#d4a351', '#f3ead8'] },
  { id: 'noir', label: 'Midnight Noir', swatches: ['#11131a', '#cbd5e1', '#d97706'] },
  { id: 'baize', label: 'Casino Baize', swatches: ['#124a34', '#d4a351', '#fef9ef'] },
];

export const TTR_THEMES: ThemeOption<TtrTheme>[] = [
  { id: 'atlas', label: 'Vintage Atlas', swatches: ['#3b251b', '#c2a775', '#1ca3b8'] },
  { id: 'midnight', label: 'Midnight Express', swatches: ['#0f172a', '#d4a351', '#0ea5e9'] },
];
