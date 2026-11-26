import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, Search } from 'lucide-react';
import { useUi } from '@/store/ui';
import { useLibrary } from '@/store/library';
import { openGame } from '@/store/router';
import { useT } from '@/i18n';
import { Cover } from '@/ui/GameArt';
import { PlatformIcon } from '@/ui/icons';
import { Kbd } from '@/ui/Feedback';
import { cls, normalizeTitle } from '@/lib/format';
import type { Game } from '@/lib/types';

export function searchGames(games: Game[], q: string, limit = 50) {
  const n = normalizeTitle(q);
  if (!n) return [];
  const ql = q.toLowerCase();
  return games
    .map((g) => {
      const name = normalizeTitle(g.name);
      let score = -1;
      if (name.startsWith(n)) score = 3;
      else if (name.includes(n)) score = 2;
      else if (g.genres.some((x) => x.toLowerCase().includes(ql)) || g.developer?.toLowerCase().includes(ql)) score = 1;
      return { g, score };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score || a.g.name.localeCompare(b.g.name))
    .slice(0, limit)
    .map((x) => x.g);
}

export function SearchPalette() {
  const open = useUi((s) => s.searchOpen);
  const setOpen = useUi((s) => s.setSearchOpen);
  const games = useLibrary((s) => s.games);
  const { t } = useT();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const res = useMemo(() => searchGames(games, q, 8), [games, q]);

  useEffect(() => {
    if (open) {
      setQ('');
      setI(0);
    }
  }, [open]);

  const pick = (g?: Game) => {
    if (!g) return;
    setOpen(false);
    openGame(g.id);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[85] flex justify-center pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <div className="absolute inset-0 bg-[var(--overlay)]" onMouseDown={() => setOpen(false)} />
          <motion.div
            role="dialog"
            initial={{ y: -8, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            className="relative h-fit w-full max-w-[600px] overflow-hidden rounded-[14px] border border-line bg-panel shadow-[var(--shadow)]"
          >
            <div className="flex h-14 items-center gap-3 border-b border-line px-4">
              <Search size={18} className="text-fg-3" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setI(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setI((x) => Math.min(x + 1, res.length - 1));
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setI((x) => Math.max(x - 1, 0));
                  }
                  if (e.key === 'Enter') pick(res[i]);
                }}
                placeholder={t('home.searchPlaceholder')}
                className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-fg-3"
              />
              <Kbd>Esc</Kbd>
            </div>
            {q && (
              <div className="max-h-[420px] overflow-auto p-2">
                {res.length === 0 && <div className="px-3 py-8 text-center text-fg-3">{t('home.noResults')}</div>}
                {res.map((g, idx) => (
                  <button
                    key={g.id}
                    onMouseEnter={() => setI(idx)}
                    onClick={() => pick(g)}
                    className={cls('flex w-full items-center gap-3 rounded-[8px] p-2 text-left', idx === i && 'bg-hover')}
                  >
                    <div className="w-8 shrink-0">
                      <Cover game={g} rounded />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{g.name}</div>
                      <div className="t-small flex items-center gap-1.5 text-fg-3">
                        <PlatformIcon id={g.platform} size={11} />
                        {t(`platform.${g.platform}`)}
                      </div>
                    </div>
                    {idx === i && <CornerDownLeft size={15} className="text-fg-3" />}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
