import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Ban, Download, EyeOff, Info, Play, RotateCcw, Share2, Star, Swords, X } from 'lucide-react';
import type { Game } from '@/lib/types';
import { useT } from '@/i18n';
import { useLibrary, useGame } from '@/store/library';
import { openGame } from '@/store/router';
import { toast, useUi } from '@/store/ui';
import { useProgress } from '@/store/progress';
import { Button, IconButton } from '@/ui/Button';
import { Cover, GameLogo, Hero } from '@/ui/GameArt';
import { PlatformIcon } from '@/ui/icons';
import { Badge } from '@/ui/Feedback';
import { usePlaytime } from '@/lib/hooks';
import { fmtAgo, fmtDuration } from '@/lib/format';
import type { Generated } from '@/features/challenges/generator';
import { go } from '@/store/router';
import { isCatalogGame } from '@/ui/GameArt';

export interface RouletteResult {
  game: Game;
  challenge?: Generated | null;
  title?: string;
}

export function ResultModal({
  result,
  onClose,
  onAgain,
  onSkipOnce,
}: {
  result: RouletteResult | null;
  onClose: () => void;
  onAgain: () => void;
  onSkipOnce: (id: string) => void;
}) {
  const { t, d, lang, l } = useT();
  const live = useGame(result?.game.id);
  const game = live ?? result?.game;
  const catalog = !!game && isCatalogGame(game);
  const lib = useLibrary.getState();
  const pt = usePlaytime();
  const title = useMemo(() => result?.title ?? d.roulette.resultTitles[Math.floor(Math.random() * d.roulette.resultTitles.length)], [result]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    if (!game) return;
    await navigator.clipboard.writeText(t('roulette.shareText', { name: game.name }));
    useProgress.getState().bump('shares');
    toast({ kind: 'success', title: t('roulette.shared') });
  };

  return createPortal(
    <AnimatePresence>
      {result && game && (
        <motion.div className="fixed inset-0 z-[80] flex items-center justify-center p-6" style={{ top: 'var(--titlebar-h)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[var(--overlay)]" onMouseDown={onClose} />
          <motion.div
            role="dialog"
            aria-modal
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="relative w-full max-w-[760px] overflow-hidden rounded-[16px] border border-line bg-panel shadow-[var(--shadow)]"
          >
            <div className="relative h-[230px]">
              <Hero game={game} />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--panel)] via-[color-mix(in_oklab,var(--panel)_40%,transparent)] to-black/30" />
              <IconButton label={t('common.close')} size="sm" className="absolute top-3 right-3 !bg-black/40 !text-white" onClick={onClose}>
                <X size={18} />
              </IconButton>
              <div className="absolute top-5 left-6 inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-fg">{title}</div>
            </div>
            <div className="relative -mt-[120px] flex gap-6 px-6 pb-6">
              <motion.div className="w-[150px] shrink-0 shadow-[0_24px_48px_-12px_rgb(0_0_0/0.7)]" initial={{ rotate: -4, y: 10 }} animate={{ rotate: 0, y: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }}>
                <Cover game={game} className="shadow-[0_0_0_2px_var(--accent)]" />
              </motion.div>
              <div className="min-w-0 flex-1 pt-[60px]">
                <GameLogo game={game} className="mb-2 max-h-[64px] max-w-[320px]" textClass="t-title" />
                <div className="mb-4 flex flex-wrap items-center gap-2 text-fg-2">
                  <Badge>
                    <PlatformIcon id={game.platform} size={12} />
                    {t(`platform.${game.platform}`)}
                  </Badge>
                  {pt(game) >= 60 && <Badge>{fmtDuration(pt(game), lang, { short: true })}</Badge>}
                  <Badge>{fmtAgo(game.lastPlayed, lang)}</Badge>
                  {game.genres.slice(0, 2).map((g) => (
                    <Badge key={g}>{g}</Badge>
                  ))}
                </div>
                {result.challenge && (
                  <div className="mb-4 rounded-[10px] border border-[var(--accent-line)] bg-accent-soft p-3">
                    <div className="t-label mb-1 flex items-center gap-1.5 !text-accent-2">
                      <Swords size={13} />
                      {t('roulette.surpriseChallenge')} · {t(`ch.diff.${result.challenge.diff}`)} · {t('ch.minutes', { n: result.challenge.minutes })}
                      {result.challenge.generic && ` · ${t('ch.generic')}`}
                    </div>
                    <div className="font-semibold">{l(result.challenge.title)}</div>
                    <div className="text-[13px] text-fg-2">{l(result.challenge.desc)}</div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {catalog ? (
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={() => {
                        onClose();
                        go('catalogGame', { id: game.sourceId });
                      }}
                    >
                      {t('roulette.openCatalog')}
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="lg"
                      icon={game.installed ? <Play size={18} fill="currentColor" /> : <Download size={18} />}
                      onClick={async () => {
                        if (result.challenge) useProgress.getState().addGenerated([result.challenge], { kind: 'single', gameId: game.id, gameName: game.name });
                        const ok = await lib.launch(game.id);
                        if (ok) onClose();
                      }}
                    >
                      {game.installed ? t('roulette.start') : t('game.install')}
                    </Button>
                  )}
                  <Button size="lg" icon={<RotateCcw size={18} />} onClick={onAgain}>
                    {t('roulette.again')}
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {!catalog && (
                    <Button variant="ghost" size="sm" icon={<Star size={15} className={game.favorite ? 'text-warning' : ''} fill={game.favorite ? 'currentColor' : 'none'} />} onClick={() => void lib.toggleFavorite(game.id)}>
                      {game.favorite ? t('roulette.inFav') : t('roulette.toFav')}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<EyeOff size={15} />}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      useUi.getState().openCtx(r.left, r.bottom + 4, [
                        { label: t('roulette.skipOnce'), icon: <EyeOff size={15} />, run: () => { onSkipOnce(game.id); onClose(); } },
                        ...(catalog ? [] : [{ label: t('roulette.skipForever'), icon: <Ban size={15} />, danger: true, run: () => { void lib.patch(game.id, { rouletteExcluded: true }); onClose(); } }]),
                      ]);
                    }}
                  >
                    {catalog ? t('roulette.skipOnce') : t('roulette.skipForever')}
                  </Button>
                  {!catalog && (
                    <Button variant="ghost" size="sm" icon={<Info size={15} />} onClick={() => { onClose(); openGame(game.id); }}>
                      {t('roulette.details')}
                    </Button>
                  )}
                  {result.challenge && !catalog && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Swords size={15} />}
                      onClick={() => {
                        useProgress.getState().addGenerated([result.challenge!], { kind: 'single', gameId: game.id, gameName: game.name });
                        toast({ kind: 'success', title: t('roulette.challengeSaved') });
                      }}
                    >
                      {t('roulette.acceptChallenge')}
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" icon={<Share2 size={15} />} onClick={share}>
                    {t('roulette.share')}
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
