import { describe, expect, it } from 'vitest';
import { buildStrip, filterPool, pickWinner, wheelSegments } from './features/roulette/engine';
import { perDay, perGame, totalIn, overlap } from './lib/stats';
import { findKB, generate, profileFor, fillTask } from './features/challenges/generator';
import { KB } from './features/challenges/kb';
import { reconcilePlaytime } from './lib/stats';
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
  const opts = { mode: null, diff: 'normal' as const, count: 3, maxMinutes: null, play: 'any' as const, cats: [], kind: 'series' as const, recent: [], gameKey: 'x' };

  it('matches games to the knowledge base, exact rules respected', () => {
    expect(findKB('Fortnite')?.id).toBe('fortnite');
    expect(findKB('Minecraft: Java Edition')?.id).toBe('minecraft');
    expect(findKB('Counter-Strike 2')?.id).toBe('cs2');
    expect(findKB('Rust')?.id).toBe('rust');
    expect(findKB('Rusty Lake Hotel')).toBeNull(); // '=rust' is an exact match only
    expect(findKB('Some Indie Game')).toBeNull();
  });

  it('every task template only references placeholders its game defines', () => {
    for (const k of KB) {
      for (const tk of k.tasks) {
        for (const s of [tk.title.ru, tk.title.en, tk.desc.ru, tk.desc.en]) {
          for (const m of s.matchAll(/\{([^}]+)\}/g)) {
            const key = m[1];
            expect(/^n:\d+-\d+$/.test(key) || key in k.lists, `${k.id}/${tk.id}: {${key}}`).toBe(true);
          }
        }
        if (tk.modes) for (const md of tk.modes) expect(k.modes.some((x) => x.id === md), `${k.id}/${tk.id}: mode ${md}`).toBe(true);
      }
    }
  });

  it('fills placeholders identically in both languages', () => {
    const cs = findKB('Counter-Strike 2')!;
    const tk = cs.tasks.find((x) => x.id === 'cs_pistol')!;
    const r = fillTask(tk, cs.lists, mulberry32(7));
    const w = r.title.ru.replace('Только ', '');
    expect(r.title.en).toBe(`${w} only`);
    expect(r.title.ru).not.toContain('{');
  });

  it('respects the selected game mode (no competitive-only tasks in Deathmatch)', () => {
    const p = profileFor({ name: 'Counter-Strike 2' });
    const list = generate(p, { ...opts, mode: 'dm', count: 5 });
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) expect(c.mode).toBe('dm');
  });

  it('never offers building tasks for games without building', () => {
    const p = profileFor({ name: 'Counter-Strike 2' });
    expect(p.cats).not.toContain('building');
    expect(generate(p, { ...opts, cats: ['building'] })).toHaveLength(0);
  });

  it('unknown games get clearly marked generic tasks by genre', () => {
    const p = profileFor({ name: 'Tiny Unknown Game', genres: ['Shooter'] });
    expect(p.generic).toBe(true);
    const list = generate(p, opts);
    expect(list.length).toBe(3);
    expect(list.every((c) => c.generic)).toBe(true);
  });

  it('escalating series goes from easier to harder', () => {
    const list = generate(profileFor({ name: 'Minecraft' }), { ...opts, kind: 'escalating', count: 4 });
    const order = ['easy', 'normal', 'hard', 'extreme'];
    for (let i = 1; i < list.length; i++) expect(order.indexOf(list[i].diff)).toBeGreaterThanOrEqual(order.indexOf(list[i - 1].diff));
  });

  it('daily challenge is stable within a day', () => {
    const p = profileFor({ name: 'Terraria' });
    const now = new Date(2026, 10, 27, 10);
    const a = generate(p, { ...opts, kind: 'daily', now });
    const b = generate(p, { ...opts, kind: 'daily', now: new Date(2026, 10, 27, 22) });
    expect(a[0].title.en).toBe(b[0].title.en);
  });

  it('avoids recently used tasks', () => {
    const p = profileFor({ name: 'Fortnite' });
    const all = p.kb!.tasks.map((x) => x.id);
    const recent = all.slice(0, all.length - 2);
    const list = generate(p, { ...opts, count: 2, recent });
    for (const c of list) expect(recent).not.toContain(c.taskId);
  });
});

describe('playtime reconciliation', () => {
  it('does not double count sessions already included in the platform total', () => {
    const syncAt = 1_000_000;
    const game = g('steam:1', { platformPlaytime: 500 * 60 + 120, platformPlaytimeAt: syncAt });
    // 2 h tracked before the sync (already in Steam's 502 h) + 1 h after it
    const sessions = [
      { gameId: 'steam:1', start: syncAt - 7200, duration: 7200 },
      { gameId: 'steam:1', start: syncAt + 100, duration: 3600 },
    ];
    expect(reconcilePlaytime(game, sessions)).toBe((502 + 1) * 3600);
  });
  it('uses local time only for games without platform data', () => {
    expect(reconcilePlaytime(g('manual:1'), [{ gameId: 'manual:1', start: 1, duration: 600 }])).toBe(600);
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
