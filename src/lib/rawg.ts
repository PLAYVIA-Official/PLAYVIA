import { api } from './api';
import { useSettings } from '@/store/settings';
import { normalizeTitle } from './format';

/**
 * RAWG Video Games Database (https://rawg.io/apidocs) — каталог с сотнями тысяч
 * игр, включая инди и проекты вне Steam. Нужен бесплатный ключ пользователя.
 * Атрибуция по условиям RAWG: «Данные предоставлены RAWG».
 */
const BASE = 'https://api.rawg.io/api';

/** Ключ приложения подставляется при сборке (секрет GitHub RAWG_API_KEY), в репозитории его нет. */
export const BUILTIN_RAWG = ((import.meta.env.VITE_RAWG_KEY as string | undefined) ?? '').trim();

/** Свой ключ пользователя (если указан в настройках) или встроенный. */
export function rawgKey(): string {
  return useSettings.getState().accounts.rawgKey.trim() || BUILTIN_RAWG;
}

export function useRawgKey(): string {
  return useSettings((s) => s.accounts.rawgKey.trim()) || BUILTIN_RAWG;
}

export interface RawgGame {
  id: number;
  slug: string;
  name: string;
  released: string | null;
  tba?: boolean;
  background_image: string | null;
  rating: number;
  ratings_count?: number;
  metacritic: number | null;
  playtime?: number;
  genres: { id: number; name: string; slug: string }[];
  tags?: { id: number; name: string; slug: string; language?: string }[];
  platforms?: { platform: { id: number; name: string; slug: string } }[] | null;
  stores?: { store: { id: number; name: string; slug: string; domain?: string } }[] | null;
  short_screenshots?: { id: number; image: string }[];
  added?: number;
}

export interface RawgDetails extends RawgGame {
  description_raw: string;
  website: string;
  developers: { id: number; name: string }[];
  publishers: { id: number; name: string }[];
  esrb_rating: { name: string } | null;
  background_image_additional: string | null;
  metacritic_url?: string;
  reddit_url?: string;
}

export interface RawgPage {
  count: number;
  next: string | null;
  results: RawgGame[];
}

export class RawgError extends Error {
  constructor(public code: 'NO_KEY' | 'BAD_KEY' | 'NETWORK') {
    super(code);
  }
}

const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 15 * 60 * 1000;

async function get<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const key = rawgKey();
  if (!key) throw new RawgError('NO_KEY');
  const qs = Object.entries({ ...params, key })
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  const url = `${BASE}${path}?${qs}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  try {
    const data = await api.httpJson<T>(url);
    cache.set(url, { at: Date.now(), data });
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    return data;
  } catch (e) {
    const s = String(e);
    if (s.includes('HTTP 401') || s.includes('HTTP 403')) throw new RawgError('BAD_KEY');
    throw new RawgError('NETWORK');
  }
}

export type CatalogCategory =
  | 'popular'
  | 'new'
  | 'upcoming'
  | 'free'
  | 'indie'
  | 'aaa'
  | 'hidden'
  | 'classic'
  | 'single'
  | 'multi'
  | 'coop'
  | 'horror'
  | 'shooter'
  | 'survival'
  | 'sandbox'
  | 'strategy'
  | 'simulation'
  | 'rpg';

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function categoryParams(c: CatalogCategory): Record<string, string | number> {
  const now = new Date();
  const ago = new Date(now.getTime() - 90 * 86400000);
  const ahead = new Date(now.getTime() + 365 * 86400000);
  const pc = { platforms: 4 }; // RAWG platform id 4 = PC
  switch (c) {
    case 'popular':
      return { ...pc, ordering: '-added' };
    case 'new':
      return { ...pc, dates: `${iso(ago)},${iso(now)}`, ordering: '-added' };
    case 'upcoming':
      return { ...pc, dates: `${iso(new Date(now.getTime() + 86400000))},${iso(ahead)}`, ordering: '-added' };
    case 'free':
      return { ...pc, tags: 'free-to-play', ordering: '-added' };
    case 'indie':
      return { ...pc, genres: 'indie', ordering: '-added' };
    case 'aaa':
      return { ...pc, metacritic: '80,100', ordering: '-metacritic' };
    case 'hidden':
      return { ...pc, genres: 'indie', ordering: '-rating', page: 2 + Math.floor(Math.random() * 30) };
    case 'classic':
      return { ...pc, dates: '1985-01-01,2007-12-31', ordering: '-rating' };
    case 'single':
      return { ...pc, tags: 'singleplayer', ordering: '-added' };
    case 'multi':
      return { ...pc, tags: 'multiplayer', ordering: '-added' };
    case 'coop':
      return { ...pc, tags: 'co-op', ordering: '-added' };
    case 'horror':
      return { ...pc, tags: 'horror', ordering: '-added' };
    case 'shooter':
      return { ...pc, genres: 'shooter', ordering: '-added' };
    case 'survival':
      return { ...pc, tags: 'survival', ordering: '-added' };
    case 'sandbox':
      return { ...pc, tags: 'sandbox', ordering: '-added' };
    case 'strategy':
      return { ...pc, genres: 'strategy', ordering: '-added' };
    case 'simulation':
      return { ...pc, genres: 'simulation', ordering: '-added' };
    case 'rpg':
      return { ...pc, genres: 'role-playing-games-rpg', ordering: '-added' };
  }
}

export function listGames(params: Record<string, string | number | undefined>, page = 1, pageSize = 40) {
  return get<RawgPage>('/games', { page_size: pageSize, page, ...params });
}

export function searchGames(query: string, pageSize = 20, precise = false) {
  return get<RawgPage>('/games', { search: query, page_size: pageSize, search_precise: precise ? 'true' : undefined });
}

export function gameDetails(id: number | string) {
  return get<RawgDetails>(`/games/${id}`);
}

export function gameScreenshots(id: number | string) {
  return get<{ results: { id: number; image: string }[] }>(`/games/${id}/screenshots`);
}

export function gameStores(id: number | string) {
  return get<{ results: { store_id: number; url: string }[] }>(`/games/${id}/stores`);
}

export function gameMovies(id: number | string) {
  return get<{ results: { id: number; name: string; preview: string; data: { max: string; '480': string } }[] }>(`/games/${id}/movies`);
}

export function similarGames(genreSlugs: string[]) {
  return get<RawgPage>('/games', { genres: genreSlugs.slice(0, 2).join(','), ordering: '-rating', page_size: 12, platforms: 4 });
}

/** Находит запись RAWG для игры из библиотеки, проверяя название и год. */
export async function matchGame(name: string, year?: number | null): Promise<RawgGame | null> {
  const res = await searchGames(name, 8, true);
  const n = normalizeTitle(name);
  const exact = res.results.filter((g) => normalizeTitle(g.name) === n);
  const pool = exact.length ? exact : [];
  if (!pool.length) return null;
  if (year) {
    const byYear = pool.find((g) => g.released && Math.abs(Number(g.released.slice(0, 4)) - year) <= 1);
    if (byYear) return byYear;
  }
  return pool[0];
}

export const STORE_NAMES: Record<number, string> = {
  1: 'Steam',
  2: 'Xbox Store',
  3: 'PlayStation Store',
  4: 'App Store',
  5: 'GOG',
  6: 'Nintendo Store',
  7: 'Xbox 360 Store',
  8: 'Google Play',
  9: 'itch.io',
  11: 'Epic Games',
};
