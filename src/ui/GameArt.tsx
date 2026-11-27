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
const urlsOf = (v?: string | null) => (v ? v.split('\n').filter(Boolean) : []);

/** Local cached file first, then the remote addresses one by one (shown at once, cached in the background). */
function chain(path: string | null | undefined, urls: string | null | undefined): { src: string; local: boolean }[] {
  const local = fileSrc(path);
  const out = local ? [{ src: local, local: true }] : [];
  if (path === 'none' || !local) for (const u of urlsOf(urls)) out.push({ src: u, local: false });
  return out;
}

export function Cover({ game, className = '', rounded = true }: { game: Game; className?: string; rounded?: boolean }) {
  const remote = isCatalogGame(game);
  const list = remote
    ? urlsOf(game.heroUrl).map((src) => ({ src, local: false, kind: 'hero' as ImgKind }))
    : [
        ...chain(game.coverPath, game.coverUrl).map((x) => ({ ...x, kind: 'cover' as ImgKind })),
        ...chain(game.heroPath, game.heroUrl).map((x) => ({ ...x, kind: 'hero' as ImgKind })),
      ];
  const key = list.map((x) => x.src).join('|');
  const [idx, setIdx] = useState(0);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    setIdx(0);
    if (remote) return;
    if (!game.coverPath && game.coverUrl) ensureImage(game, 'cover');
    else if ((!game.coverUrl || game.coverPath === 'none') && !game.heroPath && game.heroUrl) ensureImage(game, 'hero');
  }, [game.id, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = cls('relative aspect-[2/3] w-full overflow-hidden bg-[var(--cover-fallback)]', rounded && 'rounded-[10px]', className);
  const cur = list[idx];

  if (!cur) return <div className={frame}><FallbackTile game={game} /></div>;

  return (
    <div className={frame}>
      {wide && <img src={cur.src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />}
      <img
        key={cur.src}
        src={cur.src}
        alt={game.name}
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 1.05)}
        onError={() => {
          if (cur.local && !remote) forgetImage(game, cur.kind);
          setIdx((i) => i + 1);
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
  if (remote) return kind === 'hero' ? (urlsOf(url)[0] ?? null) : null;
  return fileSrc(path) ?? (path === 'none' ? null : (urlsOf(url)[0] ?? null));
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
