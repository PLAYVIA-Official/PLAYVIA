import { useMemo } from 'react';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import type { Game } from './types';
import { filterPool } from '@/features/roulette/engine';
import { nowSec, DAY } from './format';
import { useSync } from './sync';
import { reconcilePlaytime } from './stats';

/** gameId → tracked seconds (real sessions only). */
export function usePlaytimeMap() {
  const sessions = useLibrary((s) => s.sessions);
  return useMemo(() => {
    const m = new Map<string, number>();
    for (const s of sessions) m.set(s.gameId, (m.get(s.gameId) ?? 0) + s.duration);
    return m;
  }, [sessions]);
}

export { reconcilePlaytime };

export function usePlaytime() {
  const sessions = useLibrary((s) => s.sessions);
  const byGame = useMemo(() => {
    const m = new Map<string, typeof sessions>();
    for (const s of sessions) m.set(s.gameId, [...(m.get(s.gameId) ?? []), s]);
    return m;
  }, [sessions]);
  return (g: Game) => reconcilePlaytime(g, byGame.get(g.id) ?? []);
}

export function useActiveIds() {
  const active = useLibrary((s) => s.active);
  return useMemo(() => new Set(active.map((a) => a.gameId)), [active]);
}

export function useRoulettePool(temp: Set<string> = new Set()) {
  const games = useLibrary((s) => s.games);
  const collections = useLibrary((s) => s.collections);
  const sessions = useLibrary((s) => s.sessions);
  const filters = useSettings((s) => s.roulette.filters);
  const achIndex = useSync((s) => s.achIndex);
  return useMemo(() => {
    const played = new Set(sessions.map((s) => s.gameId));
    const incomplete = new Set(
      Object.entries(achIndex)
        .filter(([, e]) => e.total > 0 && e.unlocked < e.total)
        .map(([appid]) => appid),
    );
    return filterPool(games, filters, {
      collections,
      tempExcluded: temp,
      now: nowSec(),
      neverPlayed: (g) => !played.has(g.id) && !g.lastPlayed && !g.platformPlaytime,
      incompleteAchievements: (g) => !!g.steamAppid && incomplete.has(String(g.steamAppid)),
    });
  }, [games, collections, filters, temp, sessions, achIndex]);
}

export function useRecommended(limit = 12) {
  const games = useLibrary((s) => s.games);
  const pt = usePlaytimeMap();
  return useMemo(() => {
    const weight = new Map<string, number>();
    for (const g of games) {
      const w = (g.favorite ? 3 : 0) + Math.min(5, (pt.get(g.id) ?? g.platformPlaytime * 60) / 36000);
      if (w <= 0) continue;
      for (const genre of g.genres) weight.set(genre, (weight.get(genre) ?? 0) + w);
    }
    const now = nowSec();
    return games
      .filter((g) => g.installed && !g.rouletteExcluded && (!g.lastPlayed || now - g.lastPlayed > 7 * DAY))
      .map((g) => ({ g, score: g.genres.reduce((a, x) => a + (weight.get(x) ?? 0), 0) + (g.lastPlayed ? 0 : 0.5) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.g);
  }, [games, pt, limit]);
}

export function useDusty(limit = 12) {
  const games = useLibrary((s) => s.games);
  return useMemo(() => {
    const now = nowSec();
    return games
      .filter((g) => g.installed && g.lastPlayed && now - g.lastPlayed > 60 * DAY)
      .sort((a, b) => (a.lastPlayed ?? 0) - (b.lastPlayed ?? 0))
      .slice(0, limit);
  }, [games, limit]);
}
