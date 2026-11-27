import { api } from './api';

/**
 * Steam Web API (https://partner.steamgames.com/doc/webapi).
 * Ключ пользователя (steamcommunity.com/dev/apikey) хранится локально и
 * передаётся только на api.steampowered.com через системную часть приложения.
 */
const API = 'https://api.steampowered.com';

export interface SteamProfile {
  steamid: string;
  personaname: string;
  avatarfull: string;
  profileurl: string;
  communityvisibilitystate: number; // 3 = public
  personastate?: number;
  gameextrainfo?: string;
  gameid?: string;
}

export interface OwnedGame {
  appid: number;
  name: string;
  playtime_forever: number;
  playtime_2weeks?: number;
  rtime_last_played?: number;
}

export interface SteamAchievement {
  api: string;
  name: string;
  desc: string;
  icon: string;
  iconGray: string;
  hidden: boolean;
  achieved: boolean;
  unlockTime: number | null;
  percent: number | null;
}

export interface GameAchievements {
  appid: number;
  fetchedAt: number;
  hasStats: boolean;
  items: SteamAchievement[];
}

const q = (o: Record<string, string | number>) =>
  Object.entries(o)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');

export class SteamError extends Error {
  constructor(public code: 'NO_KEY' | 'NO_ID' | 'PRIVATE' | 'BAD_KEY' | 'NETWORK' | 'NO_STATS', msg?: string) {
    super(msg ?? code);
  }
}

async function get<T>(path: string, params: Record<string, string | number>): Promise<T> {
  try {
    return await api.httpJson<T>(`${API}${path}?${q({ ...params, format: 'json' })}`);
  } catch (e) {
    const s = String(e);
    if (s.includes('HTTP 401') || s.includes('HTTP 403')) throw new SteamError('BAD_KEY', s);
    if (s.includes('HTTP 400')) throw new SteamError('NO_STATS', s);
    throw new SteamError('NETWORK', s);
  }
}

/** Accepts SteamID64, a profile URL (/profiles/… or /id/…) or a vanity name. */
export async function resolveSteamId(key: string, input: string): Promise<string> {
  const s = input.trim();
  if (/^\d{17}$/.test(s)) return s;
  const prof = /steamcommunity\.com\/profiles\/(\d{17})/.exec(s);
  if (prof) return prof[1];
  const vanity = /steamcommunity\.com\/id\/([^/?#]+)/.exec(s)?.[1] ?? s;
  const r = await get<{ response: { success: number; steamid?: string } }>('/ISteamUser/ResolveVanityURL/v1/', { key, vanityurl: vanity });
  if (r.response.success === 1 && r.response.steamid) return r.response.steamid;
  throw new SteamError('NO_ID');
}

export async function getProfiles(key: string, ids: string[]): Promise<SteamProfile[]> {
  const out: SteamProfile[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const r = await get<{ response: { players: SteamProfile[] } }>('/ISteamUser/GetPlayerSummaries/v2/', { key, steamids: ids.slice(i, i + 100).join(',') });
    out.push(...r.response.players);
  }
  return out;
}

export async function getOwnedGames(key: string, steamid: string): Promise<OwnedGame[]> {
  const r = await get<{ response: { game_count?: number; games?: OwnedGame[] } }>('/IPlayerService/GetOwnedGames/v1/', {
    key,
    steamid,
    include_appinfo: 1,
    include_played_free_games: 1,
  });
  if (r.response.game_count === undefined) throw new SteamError('PRIVATE');
  return r.response.games ?? [];
}

export async function getRecentGames(key: string, steamid: string): Promise<OwnedGame[]> {
  const r = await get<{ response: { games?: OwnedGame[] } }>('/IPlayerService/GetRecentlyPlayedGames/v1/', { key, steamid, count: 20 });
  return r.response.games ?? [];
}

export async function getFriends(key: string, steamid: string): Promise<{ steamid: string; friend_since: number }[]> {
  const r = await get<{ friendslist?: { friends: { steamid: string; friend_since: number }[] } }>('/ISteamUser/GetFriendList/v1/', { key, steamid, relationship: 'friend' });
  if (!r.friendslist) throw new SteamError('PRIVATE');
  return r.friendslist.friends;
}

/** Schema + player progress + global rarity for one game. */
export async function getAchievements(key: string, steamid: string, appid: number, lang: 'ru' | 'en'): Promise<GameAchievements> {
  const l = lang === 'ru' ? 'russian' : 'english';
  const schema = await get<{ game?: { availableGameStats?: { achievements?: { name: string; displayName: string; description?: string; icon: string; icongray: string; hidden: number }[] } } }>(
    '/ISteamUserStats/GetSchemaForGame/v2/',
    { key, appid, l },
  ).catch(() => ({ game: undefined }));
  const defs = schema.game?.availableGameStats?.achievements ?? [];
  if (!defs.length) return { appid, fetchedAt: Date.now(), hasStats: false, items: [] };
  let player: { apiname: string; achieved: number; unlocktime: number }[] = [];
  try {
    const p = await get<{ playerstats: { success: boolean; achievements?: { apiname: string; achieved: number; unlocktime: number }[] } }>(
      '/ISteamUserStats/GetPlayerAchievements/v1/',
      { key, steamid, appid },
    );
    player = p.playerstats.achievements ?? [];
  } catch (e) {
    if (e instanceof SteamError && e.code === 'BAD_KEY') throw e;
  }
  const pct = new Map<string, number>();
  try {
    const g = await get<{ achievementpercentages: { achievements: { name: string; percent: number | string }[] } }>('/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/', { gameid: appid });
    for (const a of g.achievementpercentages.achievements) pct.set(a.name, Number(a.percent));
  } catch {
    /* rarity is optional */
  }
  const byApi = new Map(player.map((p) => [p.apiname, p]));
  return {
    appid,
    fetchedAt: Date.now(),
    hasStats: true,
    items: defs.map((d) => {
      const p = byApi.get(d.name);
      return {
        api: d.name,
        name: d.displayName,
        desc: d.description ?? '',
        icon: d.icon,
        iconGray: d.icongray,
        hidden: d.hidden === 1,
        achieved: p?.achieved === 1,
        unlockTime: p?.achieved === 1 && p.unlocktime ? p.unlocktime : null,
        percent: pct.has(d.name) ? pct.get(d.name)! : null,
      };
    }),
  };
}
