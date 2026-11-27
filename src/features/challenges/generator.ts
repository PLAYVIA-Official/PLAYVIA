import type { Localized } from '@/i18n';
import { hashStr, mulberry32, normalizeTitle } from '@/lib/format';
import { GENRE_PACKS, KB, type Cat, type Diff, type GameKB, type GenrePack, type Play, type Task } from './kb';

export type GenKind = 'single' | 'series' | 'daily' | 'weekly' | 'friends' | 'timed' | 'escalating' | 'endless';
export const DIFFS: Diff[] = ['easy', 'normal', 'hard', 'extreme'];
export const XP: Record<Diff, number> = { easy: 10, normal: 25, hard: 50, extreme: 100 };

export interface GameInfo {
  name: string;
  genres?: string[];
  tags?: string[];
}

/** Что известно об игре перед генерацией. */
export interface GameProfile {
  kb: GameKB | null;
  packs: GenrePack[];
  generic: boolean;
  genre: Localized | null;
  modes: { id: string; name: Localized }[];
  cats: Cat[];
  features: GameKB['features'];
}

export function findKB(name: string): GameKB | null {
  const n = normalizeTitle(name);
  if (!n) return null;
  return (
    KB.find((k) =>
      k.match.some((m) => (m.startsWith('=') ? n === m.slice(1) : n.includes(m))),
    ) ?? null
  );
}

export function profileFor(game: GameInfo | null): GameProfile {
  const kb = game ? findKB(game.name) : null;
  if (kb) {
    return {
      kb,
      packs: [],
      generic: false,
      genre: kb.genre,
      modes: kb.modes,
      cats: [...new Set(kb.tasks.map((t) => t.cat))],
      features: kb.features,
    };
  }
  const hay = [...(game?.genres ?? []), ...(game?.tags ?? [])].join(' ').toLowerCase();
  const packs = GENRE_PACKS.filter((p) => p.id !== 'any' && p.keys.some((k) => hay.includes(k)));
  const all = [...packs, GENRE_PACKS.find((p) => p.id === 'any')!];
  return {
    kb: null,
    packs: all,
    generic: true,
    genre: packs[0]?.name ?? null,
    modes: [],
    cats: [...new Set(all.flatMap((p) => p.tasks.map((t) => t.cat)))],
    features: {},
  };
}

export interface GenOptions {
  mode: string | null;
  diff: Diff | 'random';
  count: number;
  maxMinutes: number | null;
  play: Play;
  cats: Cat[];
  kind: GenKind;
  /** Recently used task ids (anti-repeat). */
  recent: string[];
  gameKey: string;
  now?: Date;
}

export interface Generated {
  taskId: string;
  generic: boolean;
  title: Localized;
  desc: Localized;
  cond: Localized[];
  cat: Cat;
  diff: Diff;
  minutes: number;
  mode: string | null;
  modeName: Localized | null;
  play: Play;
  icon: string;
}

/** ISO-like week number for weekly seeds. */
function weekKey(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return `${y}-W${w}`;
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

const asL = (v: string | Localized): Localized => (typeof v === 'string' ? { ru: v, en: v } : v);

/** Fills {list} and {n:a-b} placeholders consistently in both languages. */
export function fillTask(task: Task, lists: Record<string, (string | Localized)[]>, rng: () => number) {
  const chosen = new Map<string, Localized>();
  const resolve = (key: string): Localized => {
    if (chosen.has(key)) return chosen.get(key)!;
    let v: Localized;
    const m = /^n:(\d+)-(\d+)$/.exec(key);
    if (m) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      const n = String(a + Math.floor(rng() * (b - a + 1)));
      v = { ru: n, en: n };
    } else if (lists[key]?.length) {
      v = asL(pick(lists[key], rng));
    } else v = { ru: key, en: key };
    chosen.set(key, v);
    return v;
  };
  const sub = (s: Localized): Localized => ({
    ru: s.ru.replace(/\{([^}]+)\}/g, (_, k) => resolve(k).ru),
    en: s.en.replace(/\{([^}]+)\}/g, (_, k) => resolve(k).en),
  });
  return { title: sub(task.title), desc: sub(task.desc), cond: (task.cond ?? []).map(sub) };
}

export function generate(profile: GameProfile, o: GenOptions): Generated[] {
  const now = o.now ?? new Date();
  const seed =
    o.kind === 'daily'
      ? hashStr(`${o.gameKey}|${now.toDateString()}`)
      : o.kind === 'weekly'
        ? hashStr(`${o.gameKey}|${weekKey(now)}`)
        : (Math.random() * 2 ** 31) >>> 0;
  const rng = mulberry32(seed);

  const source: { task: Task; generic: boolean; lists: Record<string, (string | Localized)[]> }[] = profile.kb
    ? profile.kb.tasks.map((t) => ({ task: t, generic: false, lists: profile.kb!.lists }))
    : profile.packs.flatMap((p) => p.tasks.map((t) => ({ task: t, generic: true, lists: {} })));

  const play = o.kind === 'friends' ? 'coop' : o.play;
  let pool = source.filter(({ task }) => {
    if (o.mode && task.modes && !task.modes.includes(o.mode)) return false;
    if (play === 'solo' && task.play === 'coop') return false;
    if (o.cats.length && !o.cats.includes(task.cat)) return false;
    if (o.maxMinutes && task.minutes > o.maxMinutes) return false;
    return true;
  });
  if (play === 'coop') {
    const coop = pool.filter(({ task }) => task.play === 'coop' || task.cat === 'team');
    if (coop.length) pool = [...coop, ...pool.filter((x) => !coop.includes(x))];
  }
  if (!pool.length) return [];

  // Anti-repeat (daily/weekly are fixed per period on purpose)
  if (o.kind !== 'daily' && o.kind !== 'weekly') {
    const fresh = pool.filter(({ task }) => !o.recent.includes(task.id));
    if (fresh.length >= Math.min(o.count, pool.length)) pool = fresh;
  }

  const count = o.kind === 'daily' || o.kind === 'weekly' || o.kind === 'timed' || o.kind === 'endless' ? 1 : Math.max(1, o.count);
  const wantDiff = (i: number): Diff | 'random' => {
    if (o.kind === 'escalating') return DIFFS[Math.min(DIFFS.length - 1, Math.floor((i / Math.max(1, count - 1)) * (DIFFS.length - 1)))];
    if (o.kind === 'weekly') return 'hard';
    if (o.kind === 'daily') return 'normal';
    return o.diff;
  };

  const out: Generated[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    const want = wantDiff(i);
    const candidates = pool.filter((x) => !used.has(x.task.id));
    if (!candidates.length) break;
    const scored = candidates
      .map((x) => ({ x, d: want === 'random' ? rng() : Math.abs(DIFFS.indexOf(x.task.diff) - DIFFS.indexOf(want)) + rng() * 0.9 }))
      .sort((a, b) => a.d - b.d);
    const { task, generic, lists } = scored[0].x;
    used.add(task.id);
    const filled = fillTask(task, lists, rng);
    const mode = o.mode ?? (task.modes?.length === 1 ? task.modes[0] : null);
    out.push({
      taskId: task.id,
      generic,
      ...filled,
      cat: task.cat,
      diff: task.diff,
      minutes: task.minutes,
      mode,
      modeName: profile.modes.find((m) => m.id === mode)?.name ?? null,
      play: task.play ?? 'any',
      icon: task.icon,
    });
  }
  if (o.kind === 'escalating') out.sort((a, b) => DIFFS.indexOf(a.diff) - DIFFS.indexOf(b.diff));
  return out;
}
