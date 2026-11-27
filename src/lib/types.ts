export type PlatformId =
  | 'steam'
  | 'epic'
  | 'xbox'
  | 'roblox'
  | 'ubisoft'
  | 'ea'
  | 'battlenet'
  | 'rockstar'
  | 'gog'
  | 'riot'
  | 'wargaming'
  | 'manual';

export type GameTag = 'single' | 'multi' | 'coop' | 'free';

export interface Game {
  id: string;
  name: string;
  platform: PlatformId;
  sourceId: string;
  installDir?: string | null;
  exePath?: string | null;
  workingDir?: string | null;
  launchArgs?: string | null;
  launchUri?: string | null;
  installed: boolean;
  steamAppid?: number | null;
  description?: string | null;
  genres: string[];
  tags: GameTag[];
  releaseYear?: number | null;
  developer?: string | null;
  coverUrl?: string | null;
  heroUrl?: string | null;
  logoUrl?: string | null;
  coverPath?: string | null;
  heroPath?: string | null;
  logoPath?: string | null;
  favorite: boolean;
  rouletteExcluded: boolean;
  addedAt: number;
  lastPlayed?: number | null;
  platformPlaytime: number;
  metaStatus: 'none' | 'ok' | 'notfound' | 'manual';
  userEdited: boolean;
  storeUrl?: string | null;
  platformPlaytimeAt?: number | null;
  status?: GameStatus | null;
  rating?: number | null;
  notes?: string | null;
  hidden?: boolean;
  rawgId?: number | null;
  processName?: string | null;
}

export type GameStatus = 'want' | 'playing' | 'completed' | 'dropped' | 'paused' | 'loved';

export interface Detected {
  id: string;
  name: string;
  platform: PlatformId;
  sourceId: string;
  installDir?: string | null;
  exePath?: string | null;
  workingDir?: string | null;
  launchArgs?: string | null;
  launchUri?: string | null;
  installed: boolean;
  steamAppid?: number | null;
  platformPlaytime: number;
  lastPlayed?: number | null;
  needsReview: boolean;
  ownedOnly?: boolean;
}

export interface PlatformInfo {
  id: PlatformId;
  launcherFound: boolean;
  launcherPath?: string | null;
}

export interface ScanProgress {
  platform: string;
  stage: 'start' | 'done' | 'error';
  found: number;
  message?: string | null;
}

export interface ScanReport {
  games: Detected[];
  errors: [string, string][];
}

export interface Session {
  id: number;
  gameId: string;
  start: number;
  end: number;
  duration: number;
}

export interface ActiveSession {
  gameId: string;
  start: number;
}

export type HistoryKind =
  | 'launch'
  | 'session'
  | 'roulette'
  | 'game_added'
  | 'game_removed'
  | 'achievement'
  | 'challenge_done'
  | 'challenge_created';

export interface HistoryItem {
  id: number;
  ts: number;
  kind: HistoryKind;
  gameId?: string | null;
  data?: Record<string, unknown> | null;
}

export interface Metadata {
  steamAppid?: number | null;
  name?: string | null;
  description?: string | null;
  genres: string[];
  tags: GameTag[];
  releaseYear?: number | null;
  developer?: string | null;
  coverUrls: string[];
  heroUrls: string[];
  logoUrls: string[];
  storeUrl?: string | null;
}

export interface Collection {
  id: string;
  name: string;
  gameIds: string[];
  createdAt: number;
}

export interface StartupInfo {
  minimized: boolean;
  portable: boolean;
  dataDir: string;
  version: string;
}
