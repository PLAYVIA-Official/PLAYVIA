import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, CornerDownLeft, FolderHeart, Globe, Plug, Search, Settings, Swords, Trophy, X } from 'lucide-react';
import { useUi } from '@/store/ui';
import { useLibrary } from '@/store/library';
import { useSettings, ALL_PLATFORMS } from '@/store/settings';
import { useProgress } from '@/store/progress';
import { go, openGame } from '@/store/router';
import { useT, dict, type TKey } from '@/i18n';
import { Cover } from '@/ui/GameArt';
import { PlatformIcon } from '@/ui/icons';
import { Kbd, Spinner } from '@/ui/Feedback';
import { cls, normalizeTitle } from '@/lib/format';
import { ACHIEVEMENTS } from '@/features/achievements/defs';
import { searchGames as rawgSearch, type RawgGame } from '@/lib/rawg';
import type { Game } from '@/lib/types';

/** Расстояние Левенштейна с ранним выходом — для исправления опечаток. */
function lev(a: string, b: string, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev.splice(0, prev.length, ...cur);
    cur = [];
  }
  return prev[b.length];
}

export function searchGames(games: Game[], q: string, limit = 50) {
  const n = normalizeTitle(q);
  if (!n) return [];
  const ql = q.toLowerCase();
  return games
    .filter((g) => !g.hidden)
    .map((g) => {
      const name = normalizeTitle(g.name);
      let score = -1;
      if (name.startsWith(n)) score = 4;
      else if (name.includes(n)) score = 3;
      else if (g.genres.some((x) => x.toLowerCase().includes(ql)) || g.developer?.toLowerCase().includes(ql)) score = 2;
      else if (n.length >= 4) {
        // опечатки: сравниваем с началом названия и отдельными словами
        const words = g.name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
        if (lev(n, name.slice(0, n.length)) <= (n.length > 6 ? 2 : 1) || words.some((w) => lev(n, w) <= 1)) score = 1;
      }
      return { g, score };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score || a.g.name.localeCompare(b.g.name))
    .slice(0, limit)
    .map((x) => x.g);
}

type Item = { key: string; icon: ReactNode; title: string; sub?: string; run: () => void };

const SETTINGS_SECTIONS = ['general', 'appearance', 'platforms', 'library', 'background', 'sync', 'stats', 'challenges', 'roulette', 'notifications', 'sound', 'language', 'controls', 'data', 'updates', 'support', 'about'] as const;

export function SearchPalette() {
  const open = useUi((s) => s.searchOpen);
  const setOpen = useUi((s) => s.setSearchOpen);
  const games = useLibrary((s) => s.games);
  const collections = useLibrary((s) => s.collections);
  const challenges = useProgress((s) => s.challenges);
  const history = useSettings((s) => s.searchHistory);
  const rawgKey = useSettings((s) => s.accounts.rawgKey);
  const setSettings = useSettings((s) => s.set);
  const { t, l } = useT();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const [remote, setRemote] = useState<RawgGame[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    if (open) {
      setQ('');
      setI(0);
      setRemote([]);
    }
  }, [open]);

  // Каталог: запрос только после паузы ввода
  useEffect(() => {
    const query = q.trim();
    if (!rawgKey || query.length < 3) {
      setRemote([]);
      return;
    }
    const my = ++reqId.current;
    const id = setTimeout(async () => {
      setLoadingRemote(true);
      try {
        const res = await rawgSearch(query, 6);
        if (my === reqId.current) setRemote(res.results);
      } catch {
        if (my === reqId.current) setRemote([]);
      } finally {
        if (my === reqId.current) setLoadingRemote(false);
      }
    }, 450);
    return () => clearTimeout(id);
  }, [q, rawgKey]);

  const remember = (text: string) => {
    const v = text.trim();
    if (v.length < 2) return;
    setSettings({ searchHistory: [v, ...history.filter((h) => h !== v)].slice(0, 8) });
  };

  const sections = useMemo(() => {
    const query = q.trim();
    const out: { title: string; items: Item[] }[] = [];
    const close = (fn: () => void) => () => {
      remember(query);
      setOpen(false);
      fn();
    };
    if (!query) {
      if (history.length)
        out.push({
          title: t('search2.recent'),
          items: history.map((h) => ({ key: `h:${h}`, icon: <Clock size={15} />, title: h, run: () => setQ(h) })),
        });
      return out;
    }
    const ql = query.toLowerCase();
    const lib = searchGames(games, query, 6);
    if (lib.length)
      out.push({
        title: t('search2.library'),
        items: lib.map((g) => ({
          key: g.id,
          icon: (
            <div className="w-7">
              <Cover game={g} />
            </div>
          ),
          title: g.name,
          sub: t(`platform.${g.platform}`),
          run: close(() => openGame(g.id)),
        })),
      });
    const libNames = new Set(games.map((g) => normalizeTitle(g.name)));
    const cat = remote.filter((r) => !libNames.has(normalizeTitle(r.name)));
    if (cat.length)
      out.push({
        title: t('search2.catalog'),
        items: cat.map((r) => ({ key: `r:${r.id}`, icon: <Globe size={15} />, title: r.name, sub: r.released?.slice(0, 4) ?? '', run: close(() => go('catalogGame', { id: String(r.id) })) })),
      });
    const cols = collections.filter((c) => c.name.toLowerCase().includes(ql));
    if (cols.length) out.push({ title: t('nav2.collections'), items: cols.map((c) => ({ key: c.id, icon: <FolderHeart size={15} />, title: c.name, run: close(() => go('library', { collection: c.id })) })) });
    const ach = ACHIEVEMENTS.filter((a) => a.name.ru.toLowerCase().includes(ql) || a.name.en.toLowerCase().includes(ql)).slice(0, 4);
    if (ach.length) out.push({ title: t('nav.achievements'), items: ach.map((a) => ({ key: a.id, icon: <Trophy size={15} />, title: l(a.name), sub: l(a.desc), run: close(() => go('achievements')) })) });
    const ch = challenges.filter((c) => c.title.ru.toLowerCase().includes(ql) || c.title.en.toLowerCase().includes(ql)).slice(0, 4);
    if (ch.length) out.push({ title: t('nav.challenges'), items: ch.map((c) => ({ key: c.id, icon: <Swords size={15} />, title: l(c.title), sub: c.gameName ?? '', run: close(() => go('challenges')) })) });
    // Настройки: ищем по русским и английским названиям
    const ru = dict('ru').settings.sections as Record<string, string>;
    const en = dict('en').settings.sections as Record<string, string>;
    const sets = SETTINGS_SECTIONS.filter((k) => ru[k]?.toLowerCase().includes(ql) || en[k]?.toLowerCase().includes(ql));
    if (sets.length) out.push({ title: t('nav.settings'), items: sets.map((k) => ({ key: `s:${k}`, icon: <Settings size={15} />, title: t(`settings.sections.${k}` as TKey), run: close(() => go('settings', { section: k })) })) });
    const plats = ALL_PLATFORMS.filter((p) => t(`platform.${p}`).toLowerCase().includes(ql));
    if (plats.length) out.push({ title: t('settings.sections.platforms'), items: plats.map((p) => ({ key: `p:${p}`, icon: <PlatformIcon id={p} size={15} />, title: t(`platform.${p}`), run: close(() => go('settings', { section: 'platforms' })) })) });
    return out;
  }, [q, games, remote, collections, challenges, history, t, l]); // eslint-disable-line react-hooks/exhaustive-deps

  const flat = sections.flatMap((s) => s.items);
  useEffect(() => setI(0), [q]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[85] flex justify-center pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <div className="absolute inset-0 bg-[var(--overlay)]" onMouseDown={() => setOpen(false)} />
          <motion.div role="dialog" initial={{ y: -8, scale: 0.98 }} animate={{ y: 0, scale: 1 }} className="relative h-fit w-full max-w-[640px] overflow-hidden rounded-[14px] border border-line bg-panel shadow-[var(--shadow)]">
            <div className="flex h-14 items-center gap-3 border-b border-line px-4">
              <Search size={18} className="text-fg-3" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setI((x) => Math.min(x + 1, flat.length - 1));
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setI((x) => Math.max(x - 1, 0));
                  }
                  if (e.key === 'Enter') flat[i]?.run();
                }}
                placeholder={t('search2.placeholder')}
                className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-fg-3"
              />
              {loadingRemote && <Spinner size={15} className="text-fg-3" />}
              <Kbd>Esc</Kbd>
            </div>
            <div className="max-h-[460px] overflow-auto p-2">
              {q.trim() && flat.length === 0 && !loadingRemote && <div className="px-3 py-8 text-center text-fg-3">{t('home.noResults')}</div>}
              {sections.map((s) => (
                <div key={s.title} className="mb-1">
                  <div className="t-label flex items-center justify-between px-2 py-1.5">
                    {s.title}
                    {s.title === t('search2.recent') && (
                      <button className="flex items-center gap-1 normal-case hover:text-fg" onClick={() => setSettings({ searchHistory: [] })}>
                        <X size={12} />
                        {t('common.clear')}
                      </button>
                    )}
                  </div>
                  {s.items.map((it) => {
                    const idx = flat.indexOf(it);
                    return (
                      <button key={it.key} onMouseEnter={() => setI(idx)} onClick={it.run} className={cls('flex w-full items-center gap-3 rounded-[8px] px-2 py-1.5 text-left', idx === i && 'bg-hover')}>
                        <span className="flex w-7 shrink-0 justify-center text-fg-2">{it.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{it.title}</span>
                          {it.sub && <span className="t-small block truncate text-fg-3">{it.sub}</span>}
                        </span>
                        {idx === i && <CornerDownLeft size={15} className="text-fg-3" />}
                      </button>
                    );
                  })}
                </div>
              ))}
              {!rawgKey && q.trim().length >= 3 && (
                <button onClick={() => (setOpen(false), go('catalog'))} className="t-small flex w-full items-center gap-2 px-3 py-2 text-left text-fg-3 hover:text-fg">
                  <Plug size={13} />
                  {t('search2.connectCatalog')}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
