import { create } from 'zustand';
import { api, errText } from './api';
import { getAchievements, getOwnedGames, getProfiles, SteamError, type GameAchievements } from './steam';
import { useSettings } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { toast } from '@/store/ui';
import { currentLang, tt } from '@/i18n';
import { queueMetadata } from './media';
import { notifyWindows, useProgress } from '@/store/progress';
import { sound } from './sound';
import type { Detected, PlatformId } from './types';

export interface SteamAccount {
  steamId: string;
  name: string;
  avatar: string;
  profileUrl: string;
  public: boolean;
  owned: number;
  playtimeMin: number;
  syncedAt: number;
}

export interface AchIndexEntry {
  total: number;
  unlocked: number;
  lastUnlock: number | null;
  fetchedAt: number;
}

export type PlatformSyncState = 'idle' | 'running' | 'ok' | 'error';

export interface SyncLogEntry {
  ts: number;
  platform: string;
  ok: boolean;
  games: number;
  message: string | null;
}

interface SyncStore {
  running: boolean;
  status: Record<string, { state: PlatformSyncState; message?: string | null; games?: number }>;
  steam: SteamAccount | null;
  achIndex: Record<string, AchIndexEntry>;
  log: SyncLogEntry[];
  lastSync: number;
  hydrate: () => Promise<void>;
  setStatus: (p: string, s: { state: PlatformSyncState; message?: string | null; games?: number }) => void;
  addLog: (e: SyncLogEntry) => void;
}

export const useSync = create<SyncStore>((set, get) => ({
  running: false,
  status: {},
  steam: null,
  achIndex: {},
  log: [],
  lastSync: 0,
  hydrate: async () => {
    const [steam, achIndex, log, lastSync] = await Promise.all([
      api.kvGet<SteamAccount | null>('steamAccount', null),
      api.kvGet<Record<string, AchIndexEntry>>('steamAchIndex', {}),
      api.kvGet<SyncLogEntry[]>('syncLog', []),
      api.kvGet<number>('lastSync', 0),
    ]);
    set({ steam, achIndex, log, lastSync });
  },
  setStatus: (p, s) => set({ status: { ...get().status, [p]: s } }),
  addLog: (e) => {
    const log = [e, ...get().log].slice(0, 100);
    set({ log });
    void api.kvSet('syncLog', log);
  },
}));

export function steamErrorText(e: unknown): string {
  if (e instanceof SteamError) {
    const map = { NO_KEY: 'steam.errNoKey', NO_ID: 'steam.errNoId', PRIVATE: 'steam.errPrivate', BAD_KEY: 'steam.errBadKey', NETWORK: 'steam.errNetwork', NO_STATS: 'steam.errNetwork' } as const;
    return tt(map[e.code]);
  }
  return errText(e);
}

export async function readAchievements(appid: number) {
  return api.kvGet<GameAchievements | null>(`steamach:${appid}`, null);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Steam: профиль, вся библиотека (в т. ч. неустановленные игры), время, достижения. */
export async function syncSteam(opts: { achievementsLimit?: number; silent?: boolean } = {}) {
  const s = useSettings.getState().accounts;
  const st = useSync.getState();
  if (!s.steamKey) throw new SteamError('NO_KEY');
  if (!s.steamId) throw new SteamError('NO_ID');
  st.setStatus('steam', { state: 'running' });
  try {
    const [profile] = await getProfiles(s.steamKey, [s.steamId]);
    if (!profile) throw new SteamError('NO_ID');
    const owned = await getOwnedGames(s.steamKey, s.steamId);
    const detected: Detected[] = owned.map((g) => ({
      id: `steam:${g.appid}`,
      name: g.name,
      platform: 'steam',
      sourceId: String(g.appid),
      launchUri: `steam://rungameid/${g.appid}`,
      installed: false,
      steamAppid: g.appid,
      platformPlaytime: g.playtime_forever,
      lastPlayed: g.rtime_last_played || null,
      needsReview: false,
      ownedOnly: true,
    }));
    const res = await api.gamesImport(detected, [], false);
    await useLibrary.getState().reloadGames();
    queueMetadata(useLibrary.getState().games);

    const account: SteamAccount = {
      steamId: s.steamId,
      name: profile.personaname,
      avatar: profile.avatarfull,
      profileUrl: profile.profileurl,
      public: profile.communityvisibilitystate === 3,
      owned: owned.length,
      playtimeMin: owned.reduce((a, g) => a + g.playtime_forever, 0),
      syncedAt: Date.now(),
    };
    useSync.setState({ steam: account });
    await api.kvSet('steamAccount', account);

    // Достижения: сначала недавно запущенные игры, лимит на один проход (лимиты API)
    const index = { ...useSync.getState().achIndex };
    const queue = owned
      .filter((g) => g.playtime_forever > 0)
      .filter((g) => {
        const e = index[g.appid];
        return !e || (g.rtime_last_played ?? 0) * 1000 > e.fetchedAt;
      })
      .sort((a, b) => (b.rtime_last_played ?? 0) - (a.rtime_last_played ?? 0))
      .slice(0, opts.achievementsLimit ?? 40);
    const lang = currentLang();
    const fresh: { game: string; name: string }[] = [];
    for (const g of queue) {
      try {
        const prev = await readAchievements(g.appid);
        const a = await getAchievements(s.steamKey, s.steamId, g.appid, lang);
        await api.kvSet(`steamach:${g.appid}`, a);
        const unlocked = a.items.filter((x) => x.achieved);
        index[g.appid] = {
          total: a.items.length,
          unlocked: unlocked.length,
          lastUnlock: unlocked.reduce<number | null>((m, x) => (x.unlockTime && (!m || x.unlockTime > m) ? x.unlockTime : m), null),
          fetchedAt: Date.now(),
        };
        if (prev?.hasStats) {
          const before = new Set(prev.items.filter((x) => x.achieved).map((x) => x.api));
          for (const x of unlocked) if (!before.has(x.api)) fresh.push({ game: g.name, name: x.name });
        }
      } catch (e) {
        if (e instanceof SteamError && e.code === 'BAD_KEY') throw e;
      }
      await sleep(350);
    }
    useSync.setState({ achIndex: index });
    await api.kvSet('steamAchIndex', index);
    if (fresh.length && useSettings.getState().notify.achievements) {
      sound.play('achievement');
      for (const f of fresh.slice(0, 3)) {
        toast({ kind: 'achievement', title: `${tt('steam.newAchievement')} · ${f.game}`, text: f.name, icon: 'Trophy' });
        void notifyWindows(f.game, f.name);
      }
    }
    st.setStatus('steam', { state: 'ok', games: owned.length });
    st.addLog({ ts: Date.now(), platform: 'steam', ok: true, games: owned.length, message: res.added.length ? tt('sync.added', { n: res.added.length }) : null });
    useProgress.getState().evaluate();
    return owned.length;
  } catch (e) {
    const msg = steamErrorText(e);
    st.setStatus('steam', { state: 'error', message: msg });
    st.addLog({ ts: Date.now(), platform: 'steam', ok: false, games: 0, message: msg });
    throw e;
  }
}

/** Локальное обнаружение игр одной платформы (без аккаунта). */
export async function syncLocal(platform: PlatformId) {
  const st = useSync.getState();
  st.setStatus(platform, { state: 'running' });
  try {
    const rep = await api.scanPlatforms([platform], []);
    const games = rep.games.filter((g) => !g.needsReview);
    if (rep.errors.length) throw new Error(rep.errors[0][1]);
    await api.gamesImport(games, [platform], false);
    await useLibrary.getState().reloadGames();
    st.setStatus(platform, { state: 'ok', games: games.length });
    st.addLog({ ts: Date.now(), platform, ok: true, games: games.length, message: null });
    return games.length;
  } catch (e) {
    const msg = errText(e);
    st.setStatus(platform, { state: 'error', message: msg });
    st.addLog({ ts: Date.now(), platform, ok: false, games: 0, message: msg });
    return 0;
  }
}

/** «Синхронизировать все платформы». */
export async function syncAll(opts: { silent?: boolean } = {}) {
  const st = useSync.getState();
  if (st.running) return;
  useSync.setState({ running: true });
  try {
    const s = useSettings.getState();
    if (s.accounts.steamKey && s.accounts.steamId) {
      try {
        await syncSteam({ silent: opts.silent });
      } catch {
        /* status already recorded */
      }
    }
    for (const p of s.library.platforms) await syncLocal(p);
    queueMetadata(useLibrary.getState().games);
    const t = Math.floor(Date.now() / 1000);
    useSync.setState({ lastSync: t });
    await api.kvSet('lastSync', t);
    if (!opts.silent && useSettings.getState().notify.sync) toast({ kind: 'success', title: tt('sync.doneAll') });
  } finally {
    useSync.setState({ running: false });
  }
}

/** Фоновая синхронизация по расписанию (вызывается раз в минуту). */
export function backgroundTick() {
  const s = useSettings.getState();
  if (!s.background.autoSync) return;
  if (s.background.pauseHeavyWhilePlaying && useLibrary.getState().active.length > 0) return;
  const last = useSync.getState().lastSync;
  if (Date.now() / 1000 - last < s.background.syncMinutes * 60) return;
  void syncAll({ silent: true });
}
