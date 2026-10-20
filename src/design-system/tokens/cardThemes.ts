/**
 * Card surface presets. `colors` feed a linear gradient running top-left → bottom-right;
 * `foreground` is the text/logo color; `shine` scales the specular highlight;
 * `edge` (optional) draws a thin light border, for glass-style cards.
 */
export type CardThemeId =
  | 'frost'
  | 'midnight'
  | 'graphite'
  | 'aurora'
  | 'emerald'
  | 'sand'
  | 'rosegold'
  | 'obsidian'
  | 'glass';

export interface CardTheme {
  id: CardThemeId;
  name: string;
  colors: readonly [string, string, ...string[]];
  foreground: string;
  shine: number;
  edge?: string;
}

export const cardThemes: Record<CardThemeId, CardTheme> = {
  frost: {
    id: 'frost',
    name: 'Frost',
    colors: ['#3E5A8C', '#7E95BA', '#E6ECF4'],
    foreground: '#FFFFFF',
    shine: 0.5,
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    colors: ['#0E1A33', '#1F3563', '#3D5C94'],
    foreground: '#E8EEF7',
    shine: 0.35,
  },
  graphite: {
    id: 'graphite',
    name: 'Graphite',
    colors: ['#2B2D31', '#4A4D55', '#7B7F88'],
    foreground: '#F2F3F5',
    shine: 0.4,
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora',
    colors: ['#3C3489', '#6A5ACD', '#5DCAA5'],
    foreground: '#FFFFFF',
    shine: 0.55,
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    colors: ['#08463A', '#0F6E56', '#4FB38E'],
    foreground: '#EAF7F1',
    shine: 0.4,
  },
  sand: {
    id: 'sand',
    name: 'Sand',
    colors: ['#8C6A43', '#C7A477', '#EFE2CC'],
    foreground: '#FFFFFF',
    shine: 0.45,
  },
  rosegold: {
    id: 'rosegold',
    name: 'Rose Gold',
    colors: ['#7A3E48', '#C27C83', '#F2D3CF'],
    foreground: '#FFFFFF',
    shine: 0.55,
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    colors: ['#050608', '#1A1C22', '#34363D'],
    foreground: '#D9DCE2',
    shine: 0.3,
  },
  glass: {
    id: 'glass',
    name: 'Glass',
    colors: ['#2A2A2E', '#1C1C1F', '#26262A'],
    foreground: '#F5F5F7',
    shine: 0.25,
    edge: 'rgba(255,255,255,0.16)',
  },
};

export const cardThemeList = Object.values(cardThemes);
export const DEFAULT_CARD_THEME: CardThemeId = 'frost';
