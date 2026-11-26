import { memo } from 'react';
import { Ban, Download, Play, Star } from 'lucide-react';
import type { Game } from '@/lib/types';
import { Cover } from './GameArt';
import { PlatformIcon } from './icons';
import { cls, fmtDuration } from '@/lib/format';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { openGame } from '@/store/router';
import { openGameMenu } from '@/features/library/gameMenu';
import { sound } from '@/lib/sound';

export const GameCard = memo(function GameCard({
  game,
  playtime,
  running,
  className = '',
}: {
  game: Game;
  playtime?: number;
  running?: boolean;
  className?: string;
}) {
  const { t, lang } = useT();
  const launch = useLibrary((s) => s.launch);
  return (
    <div
      className={cls('group relative flex min-w-0 flex-col', className)}
      onContextMenu={(e) => openGameMenu(e, game)}
    >
      <button
        className="ease relative block w-full overflow-hidden rounded-[10px] text-left transition-transform duration-200 outline-offset-4 group-hover:-translate-y-1"
        onClick={() => {
          sound.play('click');
          openGame(game.id);
        }}
        aria-label={game.name}
      >
        <Cover game={game} className={cls('ease transition-[filter,box-shadow]', !game.installed && 'grayscale-[0.55] brightness-[0.8]')} />
        <div className="pointer-events-none absolute inset-0 rounded-[10px] ring-1 ring-white/5 ring-inset" />
        <div className="ease pointer-events-none absolute inset-0 rounded-[10px] opacity-0 shadow-[0_0_0_2px_var(--accent),0_16px_40px_-8px_rgb(0_0_0/0.6)] transition-opacity group-hover:opacity-100" />
        <div className="absolute top-2 left-2 flex gap-1">
          {game.favorite && (
            <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-black/55 text-warning backdrop-blur-sm">
              <Star size={13} fill="currentColor" />
            </span>
          )}
          {game.rouletteExcluded && (
            <span title={t('library.excluded')} className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-black/55 text-white/80 backdrop-blur-sm">
              <Ban size={13} />
            </span>
          )}
        </div>
        {running && (
          <span className="absolute top-2 right-2 flex h-6 items-center gap-1.5 rounded-[6px] bg-success px-2 text-[11px] font-semibold text-black">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-black" />
            {t('game.running')}
          </span>
        )}
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          void launch(game.id);
        }}
        aria-label={game.installed ? t('common.play') : t('common.install')}
        className="ease absolute right-2 bottom-[58px] flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-accent text-accent-fg opacity-0 shadow-lg transition-[opacity,transform,filter] group-hover:translate-y-0 group-hover:opacity-100 hover:brightness-110 active:scale-95"
      >
        {game.installed ? <Play size={17} fill="currentColor" className="ml-0.5" /> : <Download size={17} />}
      </button>
      <div className="mt-2.5 min-w-0 px-0.5">
        <div className="truncate text-sm font-medium" title={game.name}>
          {game.name}
        </div>
        <div className="t-small mt-0.5 flex items-center gap-1.5 text-fg-3">
          <PlatformIcon id={game.platform} size={12} />
          <span className={cls('h-1.5 w-1.5 shrink-0 rounded-full', game.installed ? 'bg-success' : 'bg-fg-3')} title={game.installed ? t('library.installed') : t('library.notInstalled')} />
          <span className="truncate">
            {playtime && playtime >= 60 ? fmtDuration(playtime, lang, { short: true }) : game.installed ? t('library.installed') : t('library.notInstalled')}
          </span>
        </div>
      </div>
    </div>
  );
});
