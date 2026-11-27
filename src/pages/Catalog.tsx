import { useEffect, useRef, useState } from 'react';
import { Dices, Globe, Search } from 'lucide-react';
import { useT } from '@/i18n';
import { useSettings } from '@/store/settings';
import { go } from '@/store/router';
import { toast } from '@/store/ui';
import { categoryParams, listGames, searchGames, RawgError, type CatalogCategory, type RawgGame } from '@/lib/rawg';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState, Spinner } from '@/ui/Feedback';
import { Chip, SearchInput, Select } from '@/ui/Controls';
import { CatalogCard, RawgKeySetup, useLibraryIndex } from '@/features/catalog/shared';

const CATS: CatalogCategory[] = ['popular', 'new', 'upcoming', 'free', 'indie', 'aaa', 'hidden', 'classic', 'single', 'multi', 'coop', 'horror', 'shooter', 'survival', 'sandbox', 'strategy', 'simulation', 'rpg'];
type Sort = 'default' | '-added' | '-rating' | '-released' | 'name';

export default function CatalogPage() {
  const { t } = useT();
  const key = useSettings((s) => s.accounts.rawgKey);
  const findInLib = useLibraryIndex();
  const [cat, setCat] = useState<CatalogCategory>('popular');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState<Sort>('default');
  const [items, setItems] = useState<RawgGame[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  // Запрос только после паузы ввода (не на каждый символ)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 400);
    return () => clearTimeout(id);
  }, [q]);

  const load = async (p: number) => {
    const my = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const base = debounced ? { search: debounced } : categoryParams(cat);
      const params = sort !== 'default' ? { ...base, ordering: sort } : base;
      const res = debounced && sort === 'default' ? await searchGames(debounced, 40) : await listGames(params, p);
      if (my !== reqId.current) return;
      setItems((prev) => (p === 1 ? res.results : [...prev, ...res.results.filter((x) => !prev.some((y) => y.id === x.id))]));
      setHasMore(!!res.next && !debounced);
      setPage(p);
    } catch (e) {
      if (my !== reqId.current) return;
      setError(e instanceof RawgError ? t(`catalog.err.${e.code}`) : String(e));
    } finally {
      if (my === reqId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (key) void load(1);
  }, [key, cat, debounced, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const discover = async () => {
    try {
      const res = await listGames(categoryParams('hidden'), 1, 40);
      const pick = res.results[Math.floor(Math.random() * res.results.length)];
      if (pick) go('catalogGame', { id: String(pick.id) });
    } catch (e) {
      toast({ kind: 'error', title: e instanceof RawgError ? t(`catalog.err.${e.code}`) : String(e) });
    }
  };

  if (!key)
    return (
      <Page>
        <PageHeader title={t('catalog.title')} subtitle={t('catalog.subtitle')} />
        <RawgKeySetup />
      </Page>
    );

  return (
    <Page wide>
      <PageHeader
        title={t('catalog.title')}
        subtitle={t('catalog.subtitle')}
        actions={
          <>
            <Button icon={<Dices size={16} />} onClick={discover}>
              {t('catalog.discover')}
            </Button>
            <Button variant="ghost" onClick={() => go('wishlist')}>
              {t('nav2.wishlist')}
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput className="w-[360px]" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder={t('catalog.search')} />
        <Select
          className="w-[210px]"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'default', label: t('catalog.sort.default') },
            { value: '-added', label: t('catalog.sort.popular') },
            { value: '-rating', label: t('catalog.sort.rating') },
            { value: '-released', label: t('catalog.sort.released') },
            { value: 'name', label: t('catalog.sort.name') },
          ]}
        />
      </div>
      {!debounced && (
        <div className="mb-5 flex flex-wrap gap-1.5">
          {CATS.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
              {t(`catalog.cat.${c}`)}
            </Chip>
          ))}
        </div>
      )}
      {error ? (
        <Card>
          <EmptyState icon={<Globe size={26} />} title={error} action={<Button onClick={() => void load(1)}>{t('common.retry')}</Button>} />
        </Card>
      ) : items.length === 0 && !loading ? (
        <Card>
          <EmptyState icon={<Search size={26} />} title={t('home.noResults')} />
        </Card>
      ) : (
        <div className="grid gap-x-4 gap-y-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
          {items.map((g) => (
            <CatalogCard key={g.id} g={g} game={findInLib(g)} />
          ))}
        </div>
      )}
      <div className="mt-6 flex flex-col items-center gap-2">
        {loading && <Spinner size={22} className="text-fg-3" />}
        {hasMore && !loading && <Button onClick={() => void load(page + 1)}>{t('catalog.more')}</Button>}
        <span className="t-small text-fg-3">{t('catalog.attribution')}</span>
      </div>
    </Page>
  );
}
