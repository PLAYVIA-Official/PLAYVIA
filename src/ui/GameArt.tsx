import { useEffect, useState } from 'react';
import type { Game } from '@/lib/types';
import { fileSrc } from '@/lib/api';
import { ensureImage, forgetImage, type ImgKind } from '@/lib/media';
import { cls, hashStr } from '@/lib/format';
import { PlatformIcon } from './icons';

/**
 * Game artwork with local caching, graceful fallbacks and no stretching:
 * - tall covers fill a 2:3 frame;
 * - wide images (e.g. a store header) are letterboxed over a blurred copy;
 * - without artwork a neutral title tile is shown.
 */
export function Cover({ game, className = '', rounded = true }: { game: Game; className?: string; rounded?: boolean }) {
  const remote = isCatalogGame(game);
  const coverSrc = remote ? null : fileSrc(game.coverPath);
  const src = remote ? game.heroUrl ?? null : coverSrc ?? fileSrc(game.heroPath);
  const [wide, setWide] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (remote) return;
    if (!game.coverPath && game.coverUrl) ensureImage(game, 'cover');
    else if ((!game.coverUrl || game.coverPath === 'none') && !game.heroPath && game.heroUrl) ensureImage(game, 'hero');
  }, [game.id, game.coverPath, game.coverUrl, game.heroPath, game.heroUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = cls('relative aspect-[2/3] w-full overflow-hidden bg-[var(--cover-fallback)]', rounded && 'rounded-[10px]', className);

  if (!src || failed) return <div className={frame}><FallbackTile game={game} /></div>;

  return (
    <div className={frame}>
      {wide && <img src={src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />}
      <img
        src={src}
        alt={game.name}
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight)}
        onError={() => {
          setFailed(true);
          if (!remote) forgetImage(game, coverSrc ? 'cover' : 'hero');
        }}
        className={cls('absolute inset-0 h-full w-full', wide ? 'object-contain' : 'object-cover')}
      />
    </div>
  );
}

export function FallbackTile({ game, compact }: { game: Game; compact?: boolean }) {
  const h = hashStr(game.name) % 360;
  return (
    <div
      className="absolute inset-0 flex flex-col justify-between p-3"
      style={{ background: `linear-gradient(160deg, hsl(${h} 22% 22%), hsl(${(h + 40) % 360} 18% 12%))` }}
    >
      <PlatformIcon id={game.platform} size={compact ? 12 : 16} className="text-white/50" />
      {!compact && <div className="line-clamp-3 text-[15px] leading-tight font-semibold text-white/90">{game.name}</div>}
    </div>
  );
}

/** Игры из каталога (не из библиотеки) показывают изображения напрямую с RAWG. */
export const isCatalogGame = (g: Game) => g.id.startsWith('rawg:');

/** Background banner. Returns null when unavailable so callers can fall back. */
export function useArt(game: Game | undefined, kind: Exclude<ImgKind, 'cover'>) {
  const path = kind === 'hero' ? game?.heroPath : game?.logoPath;
  const url = kind === 'hero' ? game?.heroUrl : game?.logoUrl;
  const remote = !!game && isCatalogGame(game);
  useEffect(() => {
    if (game && !remote && !path && url) ensureImage(game, kind);
  }, [game?.id, path, url]); // eslint-disable-line react-hooks/exhaustive-deps
  if (remote) return kind === 'hero' ? (url ?? null) : null;
  return fileSrc(path);
}

export function Hero({ game, className = '' }: { game: Game; className?: string }) {
  const hero = useArt(game, 'hero');
  const cover = fileSrc(game.coverPath);
  const [err, setErr] = useState(false);
  const src = !err ? hero ?? cover : cover;
  const h = hashStr(game.name) % 360;
  return (
    <div className={cls('absolute inset-0 overflow-hidden', className)}>
      {src ? (
        <img
          src={src}
          alt=""
          aria-hidden
          draggable={false}
          onError={() => {
            setErr(true);
            if (hero) forgetImage(game, 'hero');
          }}
          className={cls('h-full w-full object-cover', !hero && 'scale-110 blur-2xl opacity-70')}
        />
      ) : (
        <div className="h-full w-full" style={{ background: `linear-gradient(120deg, hsl(${h} 25% 18%), hsl(${(h + 50) % 360} 20% 9%))` }} />
      )}
    </div>
  );
}

/** Official game logo if available, otherwise the title as text. Never cropped. */
export function GameLogo({ game, className = '', textClass = 't-display' }: { game: Game; className?: string; textClass?: string }) {
  const logo = useArt(game, 'logo');
  const [err, setErr] = useState(false);
  if (logo && !err)
    return (
      <img
        src={logo}
        alt={game.name}
        draggable={false}
        onError={() => {
          setErr(true);
          forgetImage(game, 'logo');
        }}
        className={cls('object-contain object-left-bottom drop-shadow-[0_4px_24px_rgb(0_0_0/0.5)]', className)}
      />
    );
  return <h1 className={cls(textClass, 'text-white drop-shadow-[0_2px_16px_rgb(0_0_0/0.6)]')}>{game.name}</h1>;
}
