import { useMemo, useState } from 'react';
import { ExternalLink, Heart, KeyRound, Star } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { useWishlist } from '@/store/wishlist';
import { go } from '@/store/router';
import { api } from '@/lib/api';
import { normalizeTitle, cls } from '@/lib/format';
import type { RawgGame } from '@/lib/rawg';
import type { Game } from '@/lib/types';
import { Badge, Card } from '@/ui/Feedback';
import { Button } from '@/ui/Button';
import { Field, Input } from '@/ui/Controls';

/** Сопоставление игр каталога с библиотекой пользователя по названию. */
export function useLibraryIndex() {
  const games = useLibrary((s) => s.games);
  return useMemo(() => {
    const m = new Map<string, Game>();
    for (const g of games) {
      if (g.rawgId) m.set(`id:${g.rawgId}`, g);
      m.set(normalizeTitle(g.name), g);
    }
    return (r: { id: number; name: string }) => m.get(`id:${r.id}`) ?? m.get(normalizeTitle(r.name));
  }, [games]);
}

export function StatusBadge({ game, rawgId }: { game?: Game; rawgId: number }) {
  const { t } = useT();
  const wished = useWishlist((s) => s.items.some((i) => i.rawgId === rawgId));
  if (game?.installed) return <Badge tone="success">{t('catalog.status.installed')}</Badge>;
  if (game) return <Badge tone="accent">{t('catalog.status.inLibrary')}</Badge>;
  if (wished) return <Badge tone="warning">{t('catalog.status.wishlist')}</Badge>;
  return <Badge>{t('catalog.status.notInLibrary')}</Badge>;
}

export function CatalogCard({ g, game }: { g: RawgGame; game?: Game }) {
  const { t } = useT();
  const wish = useWishlist();
  const wished = wish.items.some((i) => i.rawgId === g.id);
  const [err, setErr] = useState(false);
  return (
    <div className="group relative min-w-0">
      <button onClick={() => go('catalogGame', { id: String(g.id) })} className="block w-full text-left">
        <div className="relative aspect-[16/9] overflow-hidden rounded-[10px] bg-[var(--cover-fallback)]">
          {g.background_image && !err ? (
            <img src={g.background_image} alt={g.name} loading="lazy" onError={() => setErr(true)} className="ease h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
          ) : (
            <div className="flex h-full items-end p-3 text-sm font-semibold text-fg-2">{g.name}</div>
          )}
          <div className="ease pointer-events-none absolute inset-0 rounded-[10px] opacity-0 shadow-[inset_0_0_0_2px_var(--accent)] transition-opacity group-hover:opacity-100" />
          {g.metacritic ? (
            <span className={cls('absolute top-2 left-2 rounded-[6px] px-1.5 py-0.5 text-[11px] font-bold', g.metacritic >= 75 ? 'bg-success text-black' : g.metacritic >= 50 ? 'bg-warning text-black' : 'bg-danger text-white')}>{g.metacritic}</span>
          ) : null}
        </div>
        <div className="mt-2 truncate text-sm font-medium">{g.name}</div>
        <div className="t-small mt-0.5 flex items-center gap-2 text-fg-3">
          <span>{g.released?.slice(0, 4) ?? (g.tba ? 'TBA' : '—')}</span>
          {g.rating > 0 && (
            <span className="flex items-center gap-0.5">
              <Star size={11} fill="currentColor" className="text-warning" />
              {g.rating.toFixed(1)}
            </span>
          )}
          <span className="truncate">{g.genres.slice(0, 2).map((x) => x.name).join(', ')}</span>
        </div>
      </button>
      <div className="mt-1.5 flex items-center justify-between">
        <StatusBadge game={game} rawgId={g.id} />
        {!game && (
          <button
            aria-label={wished ? t('catalog.unwish') : t('catalog.wish')}
            title={wished ? t('catalog.unwish') : t('catalog.wish')}
            onClick={() => wish.toggle({ rawgId: g.id, name: g.name, image: g.background_image, released: g.released })}
            className={cls('rounded-[6px] p-1 hover:bg-hover', wished ? 'text-danger' : 'text-fg-3')}
          >
            <Heart size={15} fill={wished ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
    </div>
  );
}

/** Карточка настройки ключа RAWG, если он не указан. */
export function RawgKeySetup() {
  const { t } = useT();
  const set = useSettings((s) => s.set);
  const [key, setKey] = useState('');
  return (
    <Card className="mx-auto max-w-[640px] p-6">
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-accent-soft text-accent-2">
          <KeyRound size={20} />
        </div>
        <div className="t-h">{t('catalog.needKey')}</div>
      </div>
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-fg-2">
        <li>{t('catalog.keyStep1')}</li>
        <li>{t('catalog.keyStep2')}</li>
        <li>{t('catalog.keyStep3')}</li>
      </ol>
      <Button variant="outline" size="sm" icon={<ExternalLink size={14} />} onClick={() => void api.openExternal('https://rawg.io/apidocs')} className="mb-4">
        rawg.io/apidocs
      </Button>
      <Field label={t('catalog.keyLabel')}>
        <div className="flex gap-2">
          <Input className="flex-1" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="••••••••••••" autoComplete="off" />
          <Button variant="primary" disabled={key.trim().length < 16} onClick={() => set({ accounts: { rawgKey: key.trim() } })}>
            {t('common.save')}
          </Button>
        </div>
      </Field>
      <p className="t-small mt-3 text-fg-3">{t('catalog.keyPrivacy')}</p>
    </Card>
  );
}
