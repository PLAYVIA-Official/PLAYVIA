import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import type {
  ActiveSession,
  Detected,
  Game,
  HistoryItem,
  HistoryKind,
  Metadata,
  PlatformInfo,
  ScanReport,
  Session,
  StartupInfo,
} from './types';

/** Typed wrappers over the Rust commands (src-tauri/src/commands.rs). */
export const api = {
  startupInfo: () => invoke<StartupInfo>('startup_info'),

  gamesList: () => invoke<Game[]>('games_list'),
  gamesImport: (detected: Detected[], scannedPlatforms: string[], force = false) =>
    invoke<{ added: string[]; updated: number }>('games_import', { detected, scannedPlatforms, force }),
  gameSave: (game: Partial<Game>) => invoke<Game>('game_save', { game }),
  gamePatch: (id: string, patch: Partial<Game>) => invoke<Game>('game_patch', { id, patch }),
  gameRemove: (id: string) => invoke<void>('game_remove', { id }),

  sessionsSince: (since: number) => invoke<Session[]>('sessions_since', { since }),
  activeSessions: () => invoke<ActiveSession[]>('active_sessions'),

  historyAdd: (kind: HistoryKind, gameId?: string | null, data?: Record<string, unknown>) =>
    invoke<number>('history_add', { kind, gameId: gameId ?? null, data: data ?? null }),
  historyList: (limit = 2000) => invoke<HistoryItem[]>('history_list', { limit }),
  historyClear: (kinds?: HistoryKind[]) => invoke<void>('history_clear', { kinds: kinds ?? null }),

  kvGet: async <T>(key: string, fallback: T): Promise<T> => {
    const raw = await invoke<string | null>('kv_get', { key });
    if (raw == null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },
  kvSet: (key: string, value: unknown) => invoke<void>('kv_set', { key, value: JSON.stringify(value) }),

  platformsInfo: () => invoke<PlatformInfo[]>('platforms_info'),
  scanPlatforms: async (platforms: string[], folders: string[]) => {
    const rep = await invoke<ScanReport>('scan_platforms', { platformsList: platforms, folders });
    // Названия купленных неустановленных Steam-игр (локально их нет)
    const { resolveOwnedNames } = await import('./steamNames');
    return { ...rep, games: await resolveOwnedNames(rep.games) };
  },

  launchGame: (id: string) => invoke<void>('launch_game', { id }),
  installGame: (id: string) => invoke<void>('install_game', { id }),
  openLauncher: (platform: string) => invoke<void>('open_launcher', { platform }),
  openFolder: (path: string) => invoke<void>('open_folder', { path }),
  openExternal: (url: string) => invoke<void>('open_external', { url }),
  createShortcut: (id: string) => invoke<string>('create_shortcut', { id }),

  cacheImage: (urls: string[]) => invoke<string | null>('cache_image', { urls }),
  importFile: (src: string, kind: 'image' | 'sound') => invoke<string>('import_file', { src, kind }),
  cacheInfo: () => invoke<number>('cache_info'),
  cacheClear: () => invoke<void>('cache_clear'),
  fetchMetadata: (name: string, appid: number | null, lang: string, sgdbKey: string | null) =>
    invoke<Metadata | null>('fetch_metadata', { name, appid, lang, sgdbKey }),

  writeText: (path: string, text: string) => invoke<void>('write_text', { path, text }),
  readText: (path: string) => invoke<string>('read_text', { path }),
  writeBase64: (path: string, data: string) => invoke<void>('write_base64', { path, data }),
  backupDb: (path: string) => invoke<void>('backup_db', { path }),
  restoreDb: (path: string) => invoke<void>('restore_db', { path }),
  wipeData: () => invoke<void>('wipe_data'),
  setTrayLabels: (labels: string[]) => invoke<void>('set_tray_labels', { labels }),
  setTracking: (enabled: boolean) => invoke<boolean>('set_tracking', { enabled }),
  trackingPaused: () => invoke<boolean>('tracking_paused'),
  /** GET JSON from an allow-listed API host (Steam, RAWG, SteamGridDB) through the Rust side (no CORS issues). */
  httpJson: <T = unknown>(url: string, bearer?: string) => invoke<T>('http_json', { url, bearer: bearer ?? null }),
  /** Official Steam OpenID sign-in in the user's browser; resolves with SteamID64. */
  steamLogin: () => invoke<string>('steam_login'),
};

export const fileSrc = (path?: string | null) => (path && path !== 'none' ? convertFileSrc(path) : null);

export function errText(e: unknown): string {
  if (typeof e === 'string') return e;
  if (e instanceof Error) return e.message;
  return JSON.stringify(e);
}
