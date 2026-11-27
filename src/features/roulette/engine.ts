import type { Collection, Game } from '@/lib/types';
import type { RouletteFilters } from '@/store/settings';
import { DAY } from '@/lib/format';

export interface PoolContext {
  collections: Collection[];
  tempExcluded: Set<string>;
  now: number; // seconds
  neverPlayed?: (g: Game) => boolean;
  incompleteAchievements?: (g: Game) => boolean;
}

const INDIE = ['indie', 'инди'];

export function filterPool(games: Game[], f: RouletteFilters, ctx: PoolContext): Game[] {
  const colIds = f.collections.length
    ? new Set(ctx.collections.filter((c) => f.collections.includes(c.id)).flatMap((c) => c.gameIds))
    : null;
  const source = f.source ?? (f.installedOnly ? 'installed' : 'library');
  return games.filter((g) => {
    if (g.rouletteExcluded || g.hidden || ctx.tempExcluded.has(g.id)) return false;
    switch (source) {
      case 'installed':
        if (!g.installed) return false;
        break;
      case 'uninstalled':
        if (g.installed) return false;
        break;
      case 'favorites':
        if (!g.favorite) return false;
        break;
      case 'free':
        if (!g.tags.includes('free')) return false;
        break;
      case 'indie':
        if (!g.genres.some((x) => INDIE.some((k) => x.toLowerCase().includes(k)))) return false;
        break;
      case 'dusty':
        if (!g.lastPlayed || ctx.now - g.lastPlayed < 60 * DAY) return false;
        break;
      case 'never':
        if (ctx.neverPlayed && !ctx.neverPlayed(g)) return false;
        break;
      case 'achievements':
        if (ctx.incompleteAchievements && !ctx.incompleteAchievements(g)) return false;
        break;
      default:
        break;
    }
    if (f.favoritesOnly && !g.favorite) return false;
    if (f.tags.length && !f.tags.every((t) => g.tags.includes(t))) return false;
    if (f.genres.length && !g.genres.some((x) => f.genres.includes(x))) return false;
    if (f.platforms.length && !f.platforms.includes(g.platform)) return false;
    if (f.dustyDays > 0 && g.lastPlayed && ctx.now - g.lastPlayed < f.dustyDays * DAY) return false;
    if (colIds && !colIds.has(g.id)) return false;
    return true;
  });
}

/** Picks a winner, avoiding the most recent results when the pool allows it. */
export function pickWinner(pool: Game[], recent: string[], rng: () => number = Math.random): Game | null {
  if (!pool.length) return null;
  const fresh = pool.filter((g) => !recent.includes(g.id));
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(rng() * from.length)] ?? null;
}

/**
 * Builds the case-opening strip: random games with the winner placed at
 * `winIndex`. Neighbours never repeat the same game when the pool has ≥2 games.
 */
export function buildStrip(pool: Game[], winner: Game, rng: () => number, length = 70, winIndex = 60): Game[] {
  const strip: Game[] = [];
  for (let i = 0; i < length; i++) {
    if (i === winIndex) {
      strip.push(winner);
      continue;
    }
    let g = pool[Math.floor(rng() * pool.length)];
    let guard = 0;
    while (pool.length > 1 && guard++ < 8 && (g.id === strip[i - 1]?.id || (i === winIndex - 1 && g.id === winner.id) || (i === winIndex + 1 && g.id === winner.id))) {
      g = pool[Math.floor(rng() * pool.length)];
    }
    strip.push(g);
  }
  return strip;
}

/** Ease-out used by strip and wheel: fast start, long smooth deceleration. */
export function easeOut(t: number, power = 4) {
  return 1 - Math.pow(1 - t, power);
}

/** Wheel: sample up to `max` segments, always including the winner. */
export function wheelSegments(pool: Game[], winner: Game, rng: () => number, max = 12): Game[] {
  const others = pool.filter((g) => g.id !== winner.id);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const segs = [winner, ...others.slice(0, Math.max(0, max - 1))];
  for (let i = segs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [segs[i], segs[j]] = [segs[j], segs[i]];
  }
  return segs;
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
