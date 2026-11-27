import { api } from './api';
import type { Game } from './types';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { rawgKey } from './rawg';
import { currentLang } from '@/i18n';
import { create } from 'zustand';

export type ImgKind = 'cover' | 'hero' | 'logo';
const PATH_KEY = { cover: 'coverPath', hero: 'heroPath', logo: 'logoPath' } as const;
const URL_KEY = { cover: 'coverUrl', hero: 'heroUrl', logo: 'logoUrl' } as const;

export const isCustomPath = (p?: string | null) => !!p && /[\\/]user[\\/]images[\\/]/i.test(p);

// ---------- image cache queue ----------
const pending = new Set<string>();
const queue: (() => Promise<void>)[] = [];
let running = 0;
const MAX = 8;

function pump() {
  while (running < MAX && queue.length) {
    const job = queue.shift()!;
    running++;
    job().finally(() => {
      running--;
      pump();
    });
  }
}

/** Downloads (once) and caches the image of a game, then stores its local path. */
export function ensureImage(g: Game, kind: ImgKind) {
  const path = g[PATH_KEY[kind]];
  const urls = g[URL_KEY[kind]];
  if (path || !urls) return;
  const key = `${g.id}:${kind}`;
  if (pending.has(key)) return;
  pending.add(key);
  queue.push(async () => {
    try {
      const local = await api.cacheImage(urls.split('\n').filter(Boolean));
      if (!local && !navigator.onLine) return; // retry later when online
      await useLibrary.getState().patch(g.id, { [PATH_KEY[kind]]: local ?? 'none' } as Partial<Game>);
    } catch {
      /* network errors are retried on next view */
    } finally {
      pending.delete(key);
    }
  });
  pump();
}

/** A cached file vanished (cache cleared outside the app): forget it so it re-downloads. */
export function forgetImage(g: Game, kind: ImgKind) {
  if (isCustomPath(g[PATH_KEY[kind]])) return;
  void useLibrary.getState().patch(g.id, { [PATH_KEY[kind]]: null } as Partial<Game>);
}

// ---------- metadata queue ----------
interface MetaState {
  total: number;
  done: number;
  running: boolean;
}
export const useMetaProgress = create<MetaState>(() => ({ total: 0, done: 0, running: false }));

let metaQueue: string[] = [];
let metaRunning = false;

/**
 * Источники по порядку: Steam Store / CDN → SteamGridDB (ключ) → RAWG (ключ).
 * Соответствие проверяется по SteamAppID, точному названию и году выхода.
 */
export async function fetchMetaFor(g: Game, force = false): Promise<boolean> {
  const s = useSettings.getState().library;
  let meta = await api.fetchMetadata(g.name, g.steamAppid ?? null, currentLang(), s.sgdbKey || null);
  const cur = useLibrary.getState().games.find((x) => x.id === g.id) ?? g;
  if (rawgKey() && (!meta || !meta.heroUrls.length || !meta.description || !meta.genres.length)) {
    try {
      const { matchGame, gameDetails } = await import('./rawg');
      const r = await matchGame(g.name, cur.releaseYear ?? meta?.releaseYear ?? null);
      if (r) {
        const d = !meta?.description ? await gameDetails(r.id).catch(() => null) : null;
        meta = {
          steamAppid: meta?.steamAppid ?? null,
          name: meta?.name ?? r.name,
          description: meta?.description ?? d?.description_raw?.split('\n')[0]?.slice(0, 600) ?? null,
          genres: meta?.genres.length ? meta.genres : r.genres.map((x) => x.name),
          tags: meta?.tags ?? [],
          releaseYear: meta?.releaseYear ?? (r.released ? Number(r.released.slice(0, 4)) : null),
          developer: meta?.developer ?? d?.developers?.[0]?.name ?? null,
          coverUrls: meta?.coverUrls ?? [],
          heroUrls: [...(meta?.heroUrls ?? []), ...(r.background_image ? [r.background_image] : [])],
          logoUrls: meta?.logoUrls ?? [],
          storeUrl: meta?.storeUrl ?? null,
        };
        await useLibrary.getState().patch(g.id, { rawgId: r.id });
      }
    } catch {
      /* RAWG is optional */
    }
  }
  if (!meta) {
    if (navigator.onLine) await useLibrary.getState().patch(g.id, { metaStatus: 'notfound' });
    return false;
  }
  const patch: Partial<Game> = { metaStatus: 'ok' };
  const keepText = cur.userEdited && !force;
  if (!keepText || !cur.description) patch.description = meta.description ?? cur.description;
  if (!keepText || !cur.genres.length) patch.genres = meta.genres.length ? meta.genres : cur.genres;
  if (!keepText || !cur.tags.length) patch.tags = meta.tags.length ? meta.tags : cur.tags;
  patch.releaseYear = cur.releaseYear ?? meta.releaseYear ?? null;
  patch.developer = cur.developer ?? meta.developer ?? null;
  patch.steamAppid = cur.steamAppid ?? meta.steamAppid ?? null;
  patch.storeUrl = meta.storeUrl ?? cur.storeUrl ?? null;
  const setImg = (kind: ImgKind, urls: string[]) => {
    if (!urls.length) return;
    (patch as Record<string, unknown>)[URL_KEY[kind]] = urls.join('\n');
    const p = cur[PATH_KEY[kind]];
    if (!isCustomPath(p) && (force || !p || p === 'none')) (patch as Record<string, unknown>)[PATH_KEY[kind]] = null;
  };
  setImg('cover', meta.coverUrls);
  setImg('hero', meta.heroUrls);
  setImg('logo', meta.logoUrls);
  await useLibrary.getState().patch(g.id, patch);
  return true;
}

const META_WORKERS = 3;

async function metaWorker() {
  while (metaQueue.length) {
    if (!navigator.onLine) break;
    const id = metaQueue.shift()!;
    const g = useLibrary.getState().games.find((x) => x.id === id);
    if (g) {
      try {
        await fetchMetaFor(g);
      } catch {
        /* keep going */
      }
      await new Promise((r) => setTimeout(r, 450)); // бережно к открытым API (лимиты магазина Steam)
    }
    useMetaProgress.setState((s) => ({ done: s.done + 1 }));
  }
}

async function runMeta() {
  if (metaRunning) return;
  metaRunning = true;
  useMetaProgress.setState({ running: true });
  await Promise.all(Array.from({ length: META_WORKERS }, metaWorker));
  metaRunning = false;
  useMetaProgress.setState({ running: false, total: 0, done: 0 });
}

/** Сначала установленные и любимые игры, затем по времени в игре. */
function priority(g: Game) {
  return (g.installed ? 1e9 : 0) + (g.favorite ? 5e8 : 0) + (g.platformPlaytime ?? 0);
}

/** Queues metadata lookups. Without `force` only games that never got metadata. */
export function queueMetadata(games: Game[], force = false) {
  const ids = games
    .filter((g) => force || g.metaStatus === 'none')
    .sort((a, b) => priority(b) - priority(a))
    .map((g) => g.id)
    .filter((id) => !metaQueue.includes(id));
  if (!ids.length) return;
  metaQueue.push(...ids);
  useMetaProgress.setState((s) => ({ total: s.total + ids.length }));
  void runMeta();
}

window.addEventListener('online', () => {
  const games = useLibrary.getState().games;
  queueMetadata(games);
});
