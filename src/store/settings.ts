import { create } from 'zustand';
import type { PlatformId, GameTag } from '@/lib/types';

export type ThemeSetting = 'dark' | 'light' | 'amoled' | 'system';
export type RouletteMode = 'classic' | 'wheel' | 'quick' | 'battle' | 'time' | 'surprise' | 'gamechallenge';
export type RouteName =
  | 'home'
  | 'library'
  | 'installed'
  | 'uninstalled'
  | 'catalog'
  | 'catalogGame'
  | 'wishlist'
  | 'collections'
  | 'roulette'
  | 'friends'
  | 'together'
  | 'favorites'
  | 'challenges'
  | 'stats'
  | 'sessions'
  | 'wrapped'
  | 'history'
  | 'achievements'
  | 'gameAchievements'
  | 'settings'
  | 'profile'
  | 'platforms'
  | 'about'
  | 'game';

export type RouletteSource =
  | 'installed'
  | 'uninstalled'
  | 'library'
  | 'catalog'
  | 'favorites'
  | 'free'
  | 'indie'
  | 'dusty'
  | 'never'
  | 'achievements';

export type HotkeyAction = 'search' | 'roulette' | 'spin' | 'library' | 'home' | 'settings' | 'sidebar' | 'fullscreen';

export interface RouletteFilters {
  source: RouletteSource;
  installedOnly: boolean;
  favoritesOnly: boolean;
  tags: GameTag[];
  genres: string[];
  platforms: PlatformId[];
  dustyDays: number; // 0 = off
  collections: string[];
}

export interface Settings {
  onboarded: boolean;
  language: 'auto' | 'ru' | 'en';
  theme: ThemeSetting;
  accent: string;
  scale: number;
  motion: 'full' | 'reduced' | 'off';
  blur: boolean;
  cardSize: 'small' | 'medium' | 'large';
  closeBehavior: 'tray' | 'exit';
  startMinimized: boolean;
  rememberWindow: boolean;
  startPage: RouteName;
  notifications: boolean;
  sidebarCollapsed: boolean;
  sound: { muted: boolean; volume: number; ui: boolean; roulette: boolean; notify: boolean; achievement: boolean };
  roulette: {
    mode: RouletteMode;
    duration: number;
    speed: number;
    excludeRecent: number;
    tickSound: string | null;
    winSound: string | null;
    filters: RouletteFilters;
  };
  library: {
    folders: string[];
    autoScan: boolean;
    platforms: PlatformId[];
    sgdbKey: string;
    view: 'grid' | 'list';
    sort: 'name' | 'lastPlayed' | 'playtime' | 'added' | 'release';
    status: 'all' | 'installed' | 'notInstalled';
  };
  hotkeys: Record<HotkeyAction, string>;
  gamepad: boolean;
  updateUrl: string;
  roomServer: string;
  background: {
    trackSessions: boolean;
    autoSync: boolean;
    syncMinutes: number;
    autoDetect: boolean;
    pauseHeavyWhilePlaying: boolean;
    closeHintShown: boolean;
  };
  notify: { achievements: boolean; sessions: boolean; sync: boolean; newGames: boolean };
  accounts: { steamId: string; steamKey: string; rawgKey: string };
  challenges: { difficulty: 'easy' | 'normal' | 'hard' | 'extreme' | 'random'; avoidRepeats: boolean };
  searchHistory: string[];
}

export const ALL_PLATFORMS: PlatformId[] = [
  'steam',
  'epic',
  'xbox',
  'roblox',
  'ubisoft',
  'ea',
  'battlenet',
  'rockstar',
  'gog',
  'riot',
  'wargaming',
];

export const DEFAULT_HOTKEYS: Record<HotkeyAction, string> = {
  search: 'Ctrl+K',
  roulette: 'Ctrl+R',
  spin: 'Space',
  library: 'Ctrl+L',
  home: 'Ctrl+H',
  settings: 'Ctrl+,',
  sidebar: 'Ctrl+B',
  fullscreen: 'F11',
};

export const ACCENTS = ['#8B5CF6', '#6366F1', '#3B82F6', '#06B6D4', '#10B981', '#F59E0B', '#F43F5E', '#EC4899'];

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  language: 'auto',
  theme: 'dark',
  accent: '#8B5CF6',
  scale: 1,
  motion: 'full',
  blur: true,
  cardSize: 'medium',
  closeBehavior: 'tray',
  startMinimized: true,
  rememberWindow: true,
  startPage: 'home',
  notifications: true,
  sidebarCollapsed: false,
  sound: { muted: false, volume: 0.6, ui: true, roulette: true, notify: true, achievement: true },
  roulette: {
    mode: 'classic',
    duration: 7,
    speed: 2,
    excludeRecent: 3,
    tickSound: null,
    winSound: null,
    filters: {
      source: 'installed',
      installedOnly: true,
      favoritesOnly: false,
      tags: [],
      genres: [],
      platforms: [],
      dustyDays: 0,
      collections: [],
    },
  },
  library: {
    folders: [],
    autoScan: true,
    platforms: [...ALL_PLATFORMS],
    sgdbKey: '',
    view: 'grid',
    sort: 'lastPlayed',
    status: 'all',
  },
  hotkeys: { ...DEFAULT_HOTKEYS },
  gamepad: true,
  updateUrl: '',
  roomServer: 'ws://localhost:8787',
  background: {
    trackSessions: true,
    autoSync: true,
    syncMinutes: 60,
    autoDetect: true,
    pauseHeavyWhilePlaying: true,
    closeHintShown: false,
  },
  notify: { achievements: true, sessions: true, sync: false, newGames: true },
  accounts: { steamId: '', steamKey: '', rawgKey: '' },
  challenges: { difficulty: 'normal', avoidRepeats: true },
  searchHistory: [],
};

/** Ссылки проекта. Только реальные адреса. */
export const LINKS = {
  donate: 'https://www.donationalerts.com/r/mostiplay',
  github: 'https://github.com/mostiplay/vo-chto-igrat-windows-',
  issues: 'https://github.com/mostiplay/vo-chto-igrat-windows-/issues/new',
  releases: 'https://github.com/mostiplay/vo-chto-igrat-windows-/releases',
  latestJson: 'https://api.github.com/repos/mostiplay/vo-chto-igrat-windows-/releases/latest',
};

type Patch<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : Patch<T[K]>) : T[K] };

function deepMerge<T>(base: T, patch: Patch<T> | undefined): T {
  if (!patch) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch)) {
    const b = (base as Record<string, unknown>)[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && b && typeof b === 'object' && !Array.isArray(b)) {
      out[k] = deepMerge(b, v as Patch<typeof b>);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

interface SettingsStore extends Settings {
  loaded: boolean;
  set: (patch: Patch<Settings>) => void;
  hydrate: (s: Partial<Settings> | null) => void;
  reset: () => void;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
let persist: ((s: Settings) => void) | null = null;
export function setSettingsPersister(fn: (s: Settings) => void) {
  persist = fn;
}

export function pickSettings(s: SettingsStore): Settings {
  const { loaded: _l, set: _s, hydrate: _h, reset: _r, ...rest } = s;
  return rest;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...DEFAULT_SETTINGS,
  loaded: false,
  set: (patch) => {
    set(deepMerge(pickSettings(get()), patch));
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => persist?.(pickSettings(get())), 250);
  },
  hydrate: (s) => set({ ...deepMerge(DEFAULT_SETTINGS, (s ?? {}) as Patch<Settings>), loaded: true }),
  reset: () => {
    const keep = { onboarded: get().onboarded, library: get().library };
    set({ ...DEFAULT_SETTINGS, ...keep });
    persist?.(pickSettings(get()));
  },
}));
