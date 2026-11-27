import type { Game, HistoryItem, Session } from './types';
import { DAY, dayStart } from './format';

export interface Range {
  from: number;
  to: number;
}

/** Clips a session to a time range; returns seconds inside it. */
export function overlap(s: Session, r: Range): number {
  return Math.max(0, Math.min(s.end, r.to) - Math.max(s.start, r.from));
}

export function inRange(sessions: Session[], r: Range) {
  return sessions.filter((s) => s.end > r.from && s.start < r.to);
}

export function totalIn(sessions: Session[], r: Range) {
  return sessions.reduce((a, s) => a + overlap(s, r), 0);
}

export function perGame(sessions: Session[], r?: Range) {
  const m = new Map<string, { time: number; count: number; longest: number }>();
  for (const s of sessions) {
    const t = r ? overlap(s, r) : s.duration;
    if (t <= 0) continue;
    const e = m.get(s.gameId) ?? { time: 0, count: 0, longest: 0 };
    e.time += t;
    e.count += 1;
    e.longest = Math.max(e.longest, s.duration);
    m.set(s.gameId, e);
  }
  return [...m.entries()].map(([gameId, v]) => ({ gameId, ...v })).sort((a, b) => b.time - a.time);
}

/** Seconds played per local day over [from, to). Sessions crossing midnight are split. */
export function perDay(sessions: Session[], r: Range) {
  const days: { day: number; time: number }[] = [];
  for (let d = dayStart(r.from); d < r.to; d = dayStart(d + DAY + 3600)) days.push({ day: d, time: 0 });
  const idx = new Map(days.map((d, i) => [d.day, i]));
  for (const s of inRange(sessions, r)) {
    let cur = Math.max(s.start, r.from);
    const end = Math.min(s.end, r.to);
    while (cur < end) {
      const ds = dayStart(cur);
      const next = dayStart(ds + DAY + 3600);
      const chunk = Math.min(end, next) - cur;
      const i = idx.get(ds);
      if (i !== undefined) days[i].time += chunk;
      cur += chunk;
    }
  }
  return days;
}

/** Seconds per hour of day (0..23). */
export function perHour(sessions: Session[], r: Range) {
  const h = new Array(24).fill(0);
  for (const s of inRange(sessions, r)) {
    let cur = Math.max(s.start, r.from);
    const end = Math.min(s.end, r.to);
    while (cur < end) {
      const d = new Date(cur * 1000);
      const nextHour = Math.floor(cur / 3600) * 3600 + 3600;
      const chunk = Math.min(end, nextHour) - cur;
      h[d.getHours()] += chunk;
      cur += chunk;
    }
  }
  return h as number[];
}

/** Seconds per weekday, Monday first. */
export function perWeekday(sessions: Session[], r: Range) {
  const w = new Array(7).fill(0);
  for (const d of perDay(sessions, r)) {
    const wd = (new Date(d.day * 1000).getDay() + 6) % 7;
    w[wd] += d.time;
  }
  return w as number[];
}

export function longestStreak(sessions: Session[], r: Range) {
  const days = perDay(sessions, r);
  let best = 0;
  let cur = 0;
  for (const d of days) {
    cur = d.time > 0 ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

export function periodRange(kind: 'week' | 'month' | 'year' | 'all', now = Date.now()): Range {
  const to = Math.floor(now / 1000) + 1;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  if (kind === 'week') {
    const wd = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - wd);
  } else if (kind === 'month') d.setDate(1);
  else if (kind === 'year') {
    d.setMonth(0, 1);
  } else return { from: 0, to };
  return { from: Math.floor(d.getTime() / 1000), to };
}

/** Last N days including today (for charts). */
export function lastDays(n: number, now = Date.now()): Range {
  const to = Math.floor(now / 1000) + 1;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (n - 1));
  return { from: Math.floor(d.getTime() / 1000), to };
}

export function gameTrackedTime(sessions: Session[], gameId: string) {
  return sessions.reduce((a, s) => (s.gameId === gameId ? a + s.duration : a), 0);
}

/**
 * Итоговое время игры без двойного подсчёта:
 * время платформы (на момент синхронизации) + локальные сессии, начавшиеся после неё.
 * Сессии до синхронизации уже учтены платформой. Пример: Steam 500 ч, затем
 * отслежено 2 ч, Steam после синхронизации показывает 502 ч → итог 502, а не 504.
 */
export function reconcilePlaytime(g: Game, sessions: { gameId: string; start: number; duration: number }[]) {
  const platformSec = (g.platformPlaytime ?? 0) * 60;
  const mine = sessions.filter((s) => s.gameId === g.id);
  if (!platformSec) return mine.reduce((a, s) => a + s.duration, 0);
  if (!g.platformPlaytimeAt) return Math.max(platformSec, mine.reduce((a, s) => a + s.duration, 0));
  return platformSec + mine.filter((s) => s.start >= g.platformPlaytimeAt!).reduce((a, s) => a + s.duration, 0);
}

export function countKind(history: HistoryItem[], kind: HistoryItem['kind'], r?: Range) {
  return history.filter((h) => h.kind === kind && (!r || (h.ts >= r.from && h.ts < r.to))).length;
}
