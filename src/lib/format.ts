import type { Lang } from '@/i18n';
import { translate } from '@/i18n';

export const nowSec = () => Math.floor(Date.now() / 1000);
export const DAY = 86400;

/** 0 → "0 мин", 3720 → "1 ч 2 мин", 90000 → "25 ч" */
export function fmtDuration(sec: number, lang: Lang, opts: { short?: boolean } = {}): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const H = translate(lang, 'time.h');
  const M = translate(lang, 'time.m');
  if (h >= 100 || (opts.short && h >= 10)) return `${h.toLocaleString(lang)} ${H}`;
  if (h > 0) return m > 0 ? `${h} ${H} ${m} ${M}` : `${h} ${H}`;
  if (m > 0 || sec === 0) return `${m} ${M}`;
  return `${sec} ${translate(lang, 'time.s')}`;
}

export function fmtHours(sec: number, lang: Lang): string {
  const h = sec / 3600;
  const v = h >= 10 ? Math.round(h).toLocaleString(lang) : h.toLocaleString(lang, { maximumFractionDigits: 1 });
  return `${v} ${translate(lang, 'time.h')}`;
}

export function fmtAgo(ts: number | null | undefined, lang: Lang): string {
  if (!ts) return translate(lang, 'common.never');
  const d = nowSec() - ts;
  if (d < 60) return translate(lang, 'time.justNow');
  if (d < 3600) return translate(lang, 'time.minutesAgo', { n: Math.floor(d / 60) });
  if (d < DAY) return translate(lang, 'time.hoursAgo', { n: Math.floor(d / 3600) });
  if (d < 2 * DAY) return translate(lang, 'time.yesterday');
  if (d < 31 * DAY) return translate(lang, 'time.daysAgo', { n: Math.floor(d / DAY) });
  if (d < 365 * DAY) return translate(lang, 'time.monthsAgo', { n: Math.floor(d / (30 * DAY)) });
  return translate(lang, 'time.yearsAgo', { n: Math.floor(d / (365 * DAY)) });
}

export function fmtDate(ts: number, lang: Lang, withTime = false): string {
  return new Date(ts * 1000).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function fmtTime(ts: number, lang: Lang): string {
  return new Date(ts * 1000).toLocaleTimeString(lang === 'ru' ? 'ru-RU' : 'en-US', { hour: '2-digit', minute: '2-digit' });
}

export function fmtBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 ** 2) return `${(b / 1024).toFixed(0)} KB`;
  if (b < 1024 ** 3) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  return `${(b / 1024 ** 3).toFixed(2)} GB`;
}

/** Local midnight (seconds) of the day containing ts. */
export function dayStart(ts: number): number {
  const d = new Date(ts * 1000);
  d.setHours(0, 0, 0, 0);
  return Math.floor(d.getTime() / 1000);
}

export function plural(n: number, lang: Lang, ru: [string, string, string], en: [string, string]) {
  if (lang === 'en') return n === 1 ? en[0] : en[1];
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return ru[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return ru[1];
  return ru[2];
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic PRNG (used for synced group roulette and tests). */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeTitle(s: string) {
  return s
    .toLowerCase()
    .replace(/[™®©]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

export function cls(...xs: (string | number | false | null | undefined)[]) {
  return xs.filter(Boolean).join(' ');
}
