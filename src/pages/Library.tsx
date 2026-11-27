import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { FolderPlus, FolderSearch, Gamepad2, LayoutGrid, List, Pencil, Play, Plus, Trash2, Download, Star, Library as LibraryIcon } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useSettings, ALL_PLATFORMS } from '@/store/settings';
import { ask, askText, useUi } from '@/store/ui';
import { openGame, useRouter } from '@/store/router';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { SearchInput, Segmented, Select } from '@/ui/Controls';
import { EmptyState, Card, Progress } from '@/ui/Feedback';
import { GameCard } from '@/ui/GameCard';
import { Cover } from '@/ui/GameArt';
import { PlatformIcon } from '@/ui/icons';
import { usePlaytime, useActiveIds } from '@/lib/hooks';
import { useMetaProgress } from '@/lib/media';
import { cls, fmtAgo, fmtDuration, normalizeTitle } from '@/lib/format';
import type { Game, PlatformId } from '@/lib/types';
import { openGameMenu, promptNewCollection } from '@/features/library/gameMenu';

const GAP = 16;

function useWidth(ref: React.RefObject<HTMLElement>) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function GridView({ games }: { games: Game[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useWidth(ref);
  const size = useSettings((s) => s.cardSize);
  const cardMin = { small: 150, medium: 180, large: 220 }[size];
  const cols = Math.max(1, Math.floor((width + GAP) / (cardMin + GAP)));
  const cardW = width ? (width - GAP * (cols - 1)) / cols : cardMin;
  const rowH = cardW * 1.5 + 54 + GAP;
  const rows = Math.ceil(games.length / cols);
  const pt = usePlaytime();
  const active = useActiveIds();
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    const sc = document.getElementById('page-scroll');
    if (el && sc) setOffset(el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop);
  }, [width]);
  const v = useVirtualizer({
    count: rows,
    getScrollElement: () => document.getElementById('page-scroll'),
    estimateSize: () => rowH,
    overscan: 3,
    scrollMargin: offset,
  });
  useEffect(() => v.measure(), [rowH]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={ref} className="relative w-full" style={{ height: v.getTotalSize() }}>
      {v.getVirtualItems().map((r) => (
        <div
          key={r.key}
          className="absolute left-0 grid w-full"
          style={{ top: r.start - offset, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, columnGap: GAP, height: rowH - GAP }}
        >
          {games.slice(r.index * cols, r.index * cols + cols).map((g) => (
            <GameCard key={g.id} game={g} playtime={pt(g)} running={active.has(g.id)} />
          ))}
        </div>
      ))}
    </div>
  );
}

function ListView({ games }: { games: Game[] }) {
  const { t, lang } = useT();
  const pt = usePlaytime();
  const launch = useLibrary((s) => s.launch);
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    const sc = document.getElementById('page-scroll');
    if (el && sc) setOffset(el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop);
  }, []);
  const v = useVirtualizer({ count: games.length, getScrollElement: () => document.getElementById('page-scroll'), estimateSize: () => 56, overscan: 8, scrollMargin: offset });
  const cols = 'grid-cols-[minmax(0,1fr)_180px_120px_160px_130px_48px]';
  return (
    <Card className="overflow-hidden">
      <div className={cls('t-label grid h-10 items-center gap-4 border-b border-line px-4', cols)}>
        <span>{t('library.columns.name')}</span>
        <span>{t('library.columns.platform')}</span>
        <span>{t('library.columns.playtime')}</span>
        <span>{t('library.columns.last')}</span>
        <span>{t('library.columns.status')}</span>
        <span />
      </div>
      <div ref={ref} className="relative" style={{ height: v.getTotalSize() }}>
        {v.getVirtualItems().map((r) => {
          const g = games[r.index];
          const p = pt(g);
          return (
            <div
              key={g.id}
              onClick={() => openGame(g.id)}
              onContextMenu={(e) => openGameMenu(e, g)}
              className={cls('group absolute left-0 grid h-14 w-full cursor-pointer items-center gap-4 border-b border-line px-4 hover:bg-hover', cols)}
              style={{ top: r.start - offset }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="w-7 shrink-0">
                  <Cover game={g} rounded />
                </div>
                <span className="truncate font-medium">{g.name}</span>
                {g.favorite && <Star size={13} className="shrink-0 text-warning" fill="currentColor" />}
              </div>
              <span className="flex min-w-0 items-center gap-2 text-fg-2">
                <PlatformIcon id={g.platform} size={14} />
                <span className="truncate">{t(`platform.${g.platform}`)}</span>
              </span>
              <span className="tabular text-fg-2">{p >= 60 ? fmtDuration(p, lang, { short: true }) : '—'}</span>
              <span className="text-fg-2">{fmtAgo(g.lastPlayed, lang)}</span>
              <span className={cls('flex items-center gap-2 text-[13px]', g.installed ? 'text-fg-2' : 'text-fg-3')}>
                <span className={cls('h-1.5 w-1.5 rounded-full', g.installed ? 'bg-success' : 'bg-fg-3')} />
                {g.installed ? t('library.installed') : t('library.notInstalled')}
              </span>
              <button
                aria-label={t('common.play')}
                onClick={(e) => {
                  e.stopPropagation();
                  void launch(g.id);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-fg opacity-0 transition-opacity group-hover:opacity-100"
              >
                {g.installed ? <Play size={14} fill="currentColor" /> : <Download size={14} />}
              </button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export type LibraryPreset = 'all' | 'installed' | 'uninstalled' | 'favorites';

export function LibraryPage({ preset = 'all' }: { preset?: LibraryPreset }) {
  const { t } = useT();
  const favoritesOnly = preset === 'favorites';
  const routeCollection = useRouter((s) => s.route.params?.collection);
  const [showHidden, setShowHidden] = useState(false);
  const games = useLibrary((s) => s.games);
  const collections = useLibrary((s) => s.collections);
  const saveCollections = useLibrary((s) => s.saveCollections);
  const lib = useSettings((s) => s.library);
  const cardSize = useSettings((s) => s.cardSize);
  const set = useSettings((s) => s.set);
  const meta = useMetaProgress();
  const pt = usePlaytime();
  const [q, setQ] = useState('');
  const [platforms, setPlatforms] = useState<PlatformId[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [col, setCol] = useState<string>(routeCollection ?? 'all');
  useEffect(() => {
    if (routeCollection) setCol(routeCollection);
  }, [routeCollection]);
  const hiddenCount = useMemo(() => games.filter((g) => g.hidden).length, [games]);

  const allGenres = useMemo(() => [...new Set(games.flatMap((g) => g.genres))].sort((a, b) => a.localeCompare(b)), [games]);
  const presentPlatforms = useMemo(() => ALL_PLATFORMS.concat('manual').filter((p) => games.some((g) => g.platform === p)), [games]);

  const list = useMemo(() => {
    const n = normalizeTitle(q);
    const ql = q.toLowerCase();
    const colSet = col !== 'all' ? new Set(collections.find((c) => c.id === col)?.gameIds ?? []) : null;
    const out = games.filter((g) => {
      if (g.hidden && !showHidden) return false;
      if (favoritesOnly && !g.favorite) return false;
      if (preset === 'installed' && !g.installed) return false;
      if (preset === 'uninstalled' && g.installed) return false;
      if (colSet && !colSet.has(g.id)) return false;
      if (lib.status === 'installed' && !g.installed) return false;
      if (lib.status === 'notInstalled' && g.installed) return false;
      if (platforms.length && !platforms.includes(g.platform)) return false;
      if (genres.length && !g.genres.some((x) => genres.includes(x))) return false;
      if (n && !normalizeTitle(g.name).includes(n) && !g.genres.some((x) => x.toLowerCase().includes(ql)) && !g.developer?.toLowerCase().includes(ql)) return false;
      return true;
    });
    const by = lib.sort;
    out.sort((a, b) => {
      if (by === 'lastPlayed') return (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0) || a.name.localeCompare(b.name);
      if (by === 'playtime') return pt(b) - pt(a) || a.name.localeCompare(b.name);
      if (by === 'added') return b.addedAt - a.addedAt;
      if (by === 'release') return (b.releaseYear ?? 0) - (a.releaseYear ?? 0) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
    return out;
  }, [games, q, platforms, genres, col, collections, lib.status, lib.sort, favoritesOnly, preset, showHidden, pt]);

  const filtered = q || platforms.length || genres.length || lib.status !== 'all';
  const reset = () => {
    setQ('');
    setPlatforms([]);
    setGenres([]);
    set({ library: { status: 'all' } });
  };

  return (
    <Page wide>
      <PageHeader
        title={preset === 'favorites' ? t('nav.favorites') : preset === 'installed' ? t('nav2.installed') : preset === 'uninstalled' ? t('nav2.uninstalled') : t('nav2.library')}
        subtitle={
          preset === 'uninstalled' ? t('lib2.uninstalledHint', { n: list.length }) : t('library.count', { n: list.length, total: games.filter((g) => !g.hidden || showHidden).length })
        }
        actions={
          !favoritesOnly && (
            <>
              {hiddenCount > 0 && (
                <Button variant="ghost" onClick={() => setShowHidden(!showHidden)}>
                  {showHidden ? t('lib2.hideHidden') : t('lib2.showHidden', { n: hiddenCount })}
                </Button>
              )}
              <Button icon={<FolderSearch size={16} />} onClick={() => useUi.getState().setScanOpen(true)}>
                {t('library.scan')}
              </Button>
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => useUi.getState().openEditor(null)}>
                {t('library.add')}
              </Button>
            </>
          )
        }
      />
      {meta.running && meta.total > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-[10px] border border-line bg-panel px-4 py-2.5">
          <span className="t-small shrink-0 text-fg-2">{t('library.metaUpdating', { n: `${meta.done}/${meta.total}` })}</span>
          <Progress value={meta.done} max={meta.total} />
        </div>
      )}

      <div className="flex gap-6">
        {!favoritesOnly && (
          <aside className="hidden w-[200px] shrink-0 lg:block">
            <div className="t-label mb-2 px-2">{t('library.collections')}</div>
            <div className="space-y-0.5">
              <button onClick={() => setCol('all')} className={cls('flex h-9 w-full items-center gap-2.5 rounded-[8px] px-2 text-sm', col === 'all' ? 'bg-hover font-medium' : 'text-fg-2 hover:bg-hover')}>
                <LibraryIcon size={16} />
                <span className="flex-1 truncate text-left">{t('library.allGames')}</span>
                <span className="t-small text-fg-3">{games.length}</span>
              </button>
              {collections.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCol(c.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    useUi.getState().openCtx(e.clientX, e.clientY, [
                      {
                        label: t('common.rename'),
                        icon: <Pencil size={15} />,
                        run: async () => {
                          const name = await askText({ title: t('common.rename'), value: c.name });
                          if (name) await saveCollections(collections.map((x) => (x.id === c.id ? { ...x, name } : x)));
                        },
                      },
                      {
                        label: t('library.deleteCollection'),
                        icon: <Trash2 size={15} />,
                        danger: true,
                        run: async () => {
                          if (await ask({ title: `${t('library.deleteCollection')}: ${c.name}`, text: t('library.deleteCollectionText'), danger: true, confirm: t('common.delete') })) {
                            await saveCollections(collections.filter((x) => x.id !== c.id));
                            if (col === c.id) setCol('all');
                          }
                        },
                      },
                    ]);
                  }}
                  className={cls('flex h-9 w-full items-center gap-2.5 rounded-[8px] px-2 text-sm', col === c.id ? 'bg-hover font-medium' : 'text-fg-2 hover:bg-hover')}
                >
                  <FolderPlus size={16} />
                  <span className="flex-1 truncate text-left">{c.name}</span>
                  <span className="t-small text-fg-3">{c.gameIds.length}</span>
                </button>
              ))}
              <button onClick={() => void promptNewCollection()} className="flex h-9 w-full items-center gap-2.5 rounded-[8px] px-2 text-sm text-fg-3 hover:bg-hover hover:text-fg">
                <Plus size={16} />
                {t('library.newCollection')}
              </button>
            </div>
          </aside>
        )}

        <div className="min-w-0 flex-1">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <SearchInput className="w-[280px]" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder={t('library.searchPlaceholder')} />
            <Select
              className="w-[200px]"
              value={lib.sort}
              onChange={(v) => set({ library: { sort: v } })}
              options={[
                { value: 'lastPlayed', label: t('library.sortLastPlayed') },
                { value: 'name', label: t('library.sortName') },
                { value: 'playtime', label: t('library.sortPlaytime') },
                { value: 'added', label: t('library.sortAdded') },
                { value: 'release', label: t('library.sortRelease') },
              ]}
            />
            <Select
              className="w-[170px]"
              multiple
              values={platforms}
              onMulti={setPlatforms}
              placeholder={t('library.platforms')}
              width={240}
              options={presentPlatforms.map((p) => ({ value: p, label: t(`platform.${p}`), icon: <PlatformIcon id={p} size={14} /> }))}
            />
            <Select className="w-[160px]" multiple values={genres} onMulti={setGenres} placeholder={t('library.genres')} width={220} options={allGenres.map((g) => ({ value: g, label: g }))} />
            <Select
              className="w-[170px]"
              value={lib.status}
              onChange={(v) => set({ library: { status: v } })}
              options={[
                { value: 'all', label: t('library.statusAll') },
                { value: 'installed', label: t('library.statusInstalled') },
                { value: 'notInstalled', label: t('library.statusNotInstalled') },
              ]}
            />
            {filtered && (
              <Button variant="ghost" size="sm" onClick={reset}>
                {t('library.resetFilters')}
              </Button>
            )}
            <div className="ml-auto flex items-center gap-2">
              {lib.view === 'grid' && (
                <Segmented
                  size="sm"
                  value={cardSize}
                  onChange={(v) => set({ cardSize: v })}
                  options={[
                    { value: 'small', label: 'S' },
                    { value: 'medium', label: 'M' },
                    { value: 'large', label: 'L' },
                  ]}
                />
              )}
              <Segmented
                size="sm"
                value={lib.view}
                onChange={(v) => set({ library: { view: v } })}
                options={[
                  { value: 'grid', label: '', icon: <LayoutGrid size={15} aria-label={t('library.grid')} /> },
                  { value: 'list', label: '', icon: <List size={15} aria-label={t('library.list')} /> },
                ]}
              />
            </div>
          </div>

          {list.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Gamepad2 size={26} />}
                title={games.length === 0 ? t('library.empty') : col !== 'all' && !filtered ? t('library.emptyCollection') : t('library.emptyFiltered')}
                text={games.length === 0 ? t('home.emptyText') : undefined}
                action={
                  games.length === 0 ? (
                    <Button variant="primary" icon={<FolderSearch size={16} />} onClick={() => useUi.getState().setScanOpen(true)}>
                      {t('library.scan')}
                    </Button>
                  ) : filtered ? (
                    <Button onClick={reset}>{t('library.resetFilters')}</Button>
                  ) : undefined
                }
              />
            </Card>
          ) : lib.view === 'grid' ? (
            <GridView key={`${cardSize}-${col}`} games={list} />
          ) : (
            <ListView key={col} games={list} />
          )}
        </div>
      </div>
    </Page>
  );
}
