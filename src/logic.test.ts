import { describe, expect, it } from 'vitest';
import { buildStrip, filterPool, pickWinner, wheelSegments } from './features/roulette/engine';
import { perDay, perGame, totalIn, overlap } from './lib/stats';
import { generate, packForGame } from './features/challenges/packs';
import { mulberry32, fmtDuration } from './lib/format';
import { ru } from './i18n/ru';
import { en } from './i18n/en';
import type { Game, Session } from './lib/types';
import { DEFAULT_SETTINGS } from './store/settings';

const g = (id: string, p: Partial<Game> = {}): Game => ({
  id,
  name: id,
  platform: 'steam',
  sourceId: id,
  installed: true,
  genres: [],
  tags: [],
  favorite: false,
  rouletteExcluded: false,
  addedAt: 0,
  platformPlaytime: 0,
  metaStatus: 'none',
  userEdited: false,
  ...p,
});

describe('roulette engine', () => {
  const games = [g('a'), g('b', { installed: false }), g('c', { favorite: true, tags: ['coop'] }), g('d', { rouletteExcluded: true })];
  const ctx = { collections: [], tempExcluded: new Set<string>(), now: 1_000_000 };

  it('filters by install state and exclusions', () => {
    const pool = filterPool(games, DEFAULT_SETTINGS.roulette.filters, ctx);
    expect(pool.map((x) => x.id)).toEqual(['a', 'c']);
  });

  it('respects favorites, tags and temporary exclusion', () => {
    const f = { ...DEFAULT_SETTINGS.roulette.filters, installedOnly: false, favoritesOnly: true };
    expect(filterPool(games, f, ctx).map((x) => x.id)).toEqual(['c']);
    const f2 = { ...DEFAULT_SETTINGS.roulette.filters, tags: ['coop' as const] };
    expect(filterPool(games, f2, ctx).map((x) => x.id)).toEqual(['c']);
    expect(filterPool(games, DEFAULT_SETTINGS.roulette.filters, { ...ctx, tempExcluded: new Set(['a']) }).map((x) => x.id)).toEqual(['c']);
  });

  it('avoids recent winners when possible', () => {
    const pool = [g('x'), g('y')];
    for (let i = 0; i < 20; i++) expect(pickWinner(pool, ['x'])?.id).toBe('y');
    expect(pickWinner(pool, ['x', 'y'])).not.toBeNull();
    expect(pickWinner([], [])).toBeNull();
  });

  it('places the winner at the stop index and is deterministic for a seed', () => {
    const pool = [g('1'), g('2'), g('3'), g('4')];
    const a = buildStrip(pool, pool[2], mulberry32(42), 70, 62);
    const b = buildStrip(pool, pool[2], mulberry32(42), 70, 62);
    expect(a).toHaveLength(70);
    expect(a[62].id).toBe('3');
    expect(a.map((x) => x.id)).toEqual(b.map((x) => x.id));
    for (let i = 1; i < a.length; i++) expect(a[i].id).not.toBe(a[i - 1].id);
  });

  it('wheel always contains the winner', () => {
    const pool = Array.from({ length: 40 }, (_, i) => g(String(i)));
    const segs = wheelSegments(pool, pool[33], Math.random, 12);
    expect(segs).toHaveLength(12);
    expect(segs.some((x) => x.id === '33')).toBe(true);
  });
});

describe('stats', () => {
  const s: Session[] = [
    { id: 1, gameId: 'a', start: 100, end: 400, duration: 300 },
    { id: 2, gameId: 'b', start: 500, end: 600, duration: 100 },
    { id: 3, gameId: 'a', start: 1000, end: 1100, duration: 100 },
  ];
  it('clips sessions to ranges', () => {
    expect(overlap(s[0], { from: 200, to: 300 })).toBe(100);
    expect(totalIn(s, { from: 0, to: 2000 })).toBe(500);
    expect(totalIn(s, { from: 350, to: 550 })).toBe(100);
  });
  it('aggregates per game, sorted by time', () => {
    const pg = perGame(s);
    expect(pg[0]).toMatchObject({ gameId: 'a', time: 400, count: 2, longest: 300 });
  });
  it('splits sessions across midnight', () => {
    const mid = new Date(2026, 0, 2).getTime() / 1000;
    const days = perDay([{ id: 1, gameId: 'a', start: mid - 600, end: mid + 900, duration: 1500 }], { from: mid - 86400, to: mid + 86400 });
    expect(days).toHaveLength(2);
    expect(days[0].time).toBe(600);
    expect(days[1].time).toBe(900);
  });
});

describe('challenges', () => {
  it('finds game packs by title', () => {
    expect(packForGame(g('Fortnite'))?.id).toBe('fortnite');
    expect(packForGame(g('Minecraft: Java Edition'))?.id).toBe('minecraft');
    expect(packForGame(g('Some Indie Game'))).toBeNull();
  });
  it('generates distinct challenges', () => {
    const list = generate(g('Fortnite'), 'hard', 3);
    expect(list).toHaveLength(3);
    expect(new Set(list.map((c) => c.text.ru)).size).toBe(3);
    expect(generate(undefined, 'easy', 2)).toHaveLength(2);
  });
});

describe('i18n', () => {
  const keys = (o: object, p = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  it('english has exactly the same keys as russian', () => {
    expect(keys(en).sort()).toEqual(keys(ru).sort());
  });
  it('formats durations', () => {
    expect(fmtDuration(3720, 'ru')).toBe('1 ч 2 мин');
    expect(fmtDuration(45 * 60, 'en')).toBe('45 min');
  });
});
