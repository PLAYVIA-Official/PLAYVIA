import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { useT } from '@/i18n';
import { useRawgKey } from '@/lib/rawg';
import { useSettings, DEFAULT_SETTINGS, ALL_PLATFORMS, type RouletteSource } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { Chip, Select } from '@/ui/Controls';
import { Button } from '@/ui/Button';
import { PlatformIcon } from '@/ui/icons';
import type { GameTag } from '@/lib/types';

const SOURCES: RouletteSource[] = ['installed', 'uninstalled', 'library', 'catalog', 'favorites', 'free', 'indie', 'dusty', 'never', 'achievements'];

export function RouletteFilters({ count, temp, onClearTemp }: { count: number; temp: number; onClearTemp: () => void }) {
  const { t } = useT();
  const rawgKey = useRawgKey();
  const f = useSettings((s) => s.roulette.filters);
  const set = useSettings((s) => s.set);
  const games = useLibrary((s) => s.games);
  const collections = useLibrary((s) => s.collections);
  const genres = useMemo(() => [...new Set(games.flatMap((g) => g.genres))].sort((a, b) => a.localeCompare(b)), [games]);
  const platforms = useMemo(() => [...ALL_PLATFORMS, 'manual' as const].filter((p) => games.some((g) => g.platform === p)), [games]);
  const up = (p: Partial<typeof f>) => set({ roulette: { filters: { ...f, ...p } } });
  const toggleTag = (tg: GameTag) => up({ tags: f.tags.includes(tg) ? f.tags.filter((x) => x !== tg) : [...f.tags, tg] });

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between">
        <div className="t-h">{t('roulette.filters')}</div>
        <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={() => up(DEFAULT_SETTINGS.roulette.filters)}>
          {t('roulette.resetFilters')}
        </Button>
      </div>
      <div>
        <div className="t-label mb-2">{t('roul2.source')}</div>
        <Select
          className="w-full"
          value={f.source ?? 'installed'}
          onChange={(v) => up({ source: v, installedOnly: false, favoritesOnly: false })}
          options={SOURCES.map((s) => ({ value: s, label: t(`roul2.src.${s}`) }))}
        />
        {f.source === 'catalog' && <p className="t-small mt-1.5 text-fg-3">{rawgKey ? t('roul2.catalogHint') : t('catalog.needKey')}</p>}
      </div>
      <div>
        <div className="t-label mb-2">{t('roulette.fModes')}</div>
        <div className="flex flex-wrap gap-2">
          {(['single', 'multi', 'coop', 'free'] as GameTag[]).map((tg) => (
            <Chip key={tg} active={f.tags.includes(tg)} onClick={() => toggleTag(tg)}>
              {t(`tags.${tg}`)}
            </Chip>
          ))}
        </div>
      </div>
      <div className="grid gap-3">
        <div>
          <div className="t-label mb-2">{t('roulette.fGenres')}</div>
          <Select className="w-full" multiple values={f.genres} onMulti={(v) => up({ genres: v })} placeholder={t('common.any')} options={genres.map((g) => ({ value: g, label: g }))} />
        </div>
        <div>
          <div className="t-label mb-2">{t('roulette.fPlatforms')}</div>
          <Select
            className="w-full"
            multiple
            values={f.platforms}
            onMulti={(v) => up({ platforms: v })}
            placeholder={t('common.any')}
            options={platforms.map((p) => ({ value: p, label: t(`platform.${p}`), icon: <PlatformIcon id={p} size={14} /> }))}
          />
        </div>
        <div>
          <div className="t-label mb-2">{t('roulette.fDusty')}</div>
          <Select
            className="w-full"
            value={String(f.dustyDays)}
            onChange={(v) => up({ dustyDays: Number(v) })}
            options={[
              { value: '0', label: t('common.any') },
              ...[14, 30, 90, 180, 365].map((n) => ({ value: String(n), label: t('roulette.fDustyDays', { n }) })),
            ]}
          />
        </div>
        {collections.length > 0 && (
          <div>
            <div className="t-label mb-2">{t('roulette.fCollections')}</div>
            <Select className="w-full" multiple values={f.collections} onMulti={(v) => up({ collections: v })} placeholder={t('common.any')} options={collections.map((c) => ({ value: c.id, label: c.name }))} />
          </div>
        )}
      </div>
      <div className="rounded-[10px] border border-line bg-bg p-3">
        <div className="flex items-center justify-between">
          <span className="text-fg-2">{t('roulette.pool', { n: '' }).replace(/\s+$/, '')}</span>
          <span className="tabular text-[20px] font-semibold">{count}</span>
        </div>
        {temp > 0 && (
          <div className="t-small mt-2 flex items-center justify-between text-fg-3">
            {t('roulette.tempExcluded', { n: temp })}
            <button className="font-medium text-accent-2 hover:underline" onClick={onClearTemp}>
              {t('roulette.clearTemp')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
