import { ru, type Dict } from './ru';
import { en } from './en';
import { useSettings } from '@/store/settings';

export type Lang = 'ru' | 'en';
export type Localized = { ru: string; en: string };

const dicts: Record<Lang, Dict> = { ru, en };

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends string[]
      ? never
      : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TKey = Leaves<Dict>;

export function systemLang(): Lang {
  return (navigator.language || 'ru').toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export function resolveLang(setting: string): Lang {
  return setting === 'auto' ? systemLang() : (setting as Lang);
}

function lookup(d: Dict, key: string): unknown {
  return key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], d);
}

export function format(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function translate(lang: Lang, key: TKey, vars?: Record<string, string | number>): string {
  const v = lookup(dicts[lang], key) ?? lookup(ru, key);
  return typeof v === 'string' ? format(v, vars) : key;
}

export function dict(lang: Lang): Dict {
  return dicts[lang];
}

/** Hook: returns `t`, the active language, the dictionary and a localizer for content packs. */
export function useT() {
  const setting = useSettings((s) => s.language);
  const lang = resolveLang(setting);
  const t = (key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const l = (x: Localized) => x[lang];
  return { t, lang, d: dicts[lang], l };
}

/** Non-hook access for stores and utilities. */
export function currentLang(): Lang {
  return resolveLang(useSettings.getState().language);
}
export function tt(key: TKey, vars?: Record<string, string | number>) {
  return translate(currentLang(), key, vars);
}
