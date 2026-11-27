import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Heart, Library, Play, Download, Swords, Globe } from 'lucide-react';
import { useT } from '@/i18n';
import { useRouter, go, openGame } from '@/store/router';
import { useLibrary } from '@/store/library';
import { useWishlist } from '@/store/wishlist';
import { api } from '@/lib/api';
import { gameDetails, gameMovies, gameScreenshots, gameStores, similarGames, RawgError, STORE_NAMES, type RawgDetails, type RawgGame } from '@/lib/rawg';
import { Page } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Badge, Card, EmptyState, SectionTitle, Spinner } from '@/ui/Feedback';
import { CatalogCard, RawgKeySetup, useLibraryIndex } from '@/features/catalog/shared';
import { useSettings } from '@/store/settings';

function stripHtml(s: string) {
  return s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
}

export default function CatalogGamePage({ id }: { id: string }) {
  const { t, lang } = useT();
  const back = useRouter((s) => s.back);
  const key = useSettings((s) => s.accounts.rawgKey);
  const findInLib = useLibraryIndex();
  const launch = useLibrary((s) => s.launch);
  const wish = useWishlist();
  const [d, setD] = useState<RawgDetails | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [movies, setMovies] = useState<{ name: string; preview: string; src: string }[]>([]);
  const [stores, setStores] = useState<{ name: string; url: string }[]>([]);
  const [similar, setSimilar] = useState<RawgGame[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [shot, setShot] = useState<string | null>(null);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    setD(null);
    setError(null);
    (async () => {
      try {
        const det = await gameDetails(id);
        if (!alive) return;
        setD(det);
        const [s, m, st, sim] = await Promise.all([
          gameScreenshots(id).catch(() => ({ results: [] })),
          gameMovies(id).catch(() => ({ results: [] })),
          gameStores(id).catch(() => ({ results: [] })),
          similarGames(det.genres.map((g) => g.slug)).catch(() => ({ results: [] as RawgGame[], count: 0, next: null })),
        ]);
        if (!alive) return;
        setShots(s.results.map((x) => x.image));
        setMovies(m.results.slice(0, 2).map((x) => ({ name: x.name, preview: x.preview, src: x.data.max || x.data['480'] })));
        setStores(st.results.map((x) => ({ name: STORE_NAMES[x.store_id] ?? new URL(x.url).hostname, url: x.url })).filter((x) => x.url.startsWith('https://')));
        setSimilar(sim.results.filter((x) => String(x.id) !== id).slice(0, 8));
      } catch (e) {
        if (alive) setError(e instanceof RawgError ? t(`catalog.err.${e.code}`) : String(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!key)
    return (
      <Page>
        <RawgKeySetup />
      </Page>
    );
  if (error)
    return (
      <Page>
        <EmptyState icon={<Globe size={26} />} title={error} action={<Button onClick={back}>{t('common.back')}</Button>} />
      </Page>
    );
  if (!d)
    return (
      <div className="flex h-80 items-center justify-center text-fg-3">
        <Spinner size={24} />
      </div>
    );

  const owned = findInLib(d);
  const wished = wish.items.some((i) => i.rawgId === d.id);
  const pc = d.platforms?.find((p) => p.platform.slug === 'pc') as { requirements?: { minimum?: string; recommended?: string } } | undefined;
  const facts: [string, string][] = [
    [t('catalog.released'), d.released ? new Date(d.released).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : d.tba ? 'TBA' : '—'],
    [t('catalog.developer'), d.developers.map((x) => x.name).join(', ') || '—'],
    [t('catalog.publisher'), d.publishers.map((x) => x.name).join(', ') || '—'],
    [t('catalog.genres'), d.genres.map((x) => x.name).join(', ') || '—'],
    [t('catalog.rating'), `${d.rating ? d.rating.toFixed(1) + ' / 5' : '—'}${d.metacritic ? ` · Metacritic ${d.metacritic}` : ''}`],
    [t('catalog.platforms'), d.platforms?.map((p) => p.platform.name).join(', ') || '—'],
    ...(d.esrb_rating ? [[t('catalog.age'), d.esrb_rating.name] as [string, string]] : []),
  ];

  return (
    <div>
      <div className="relative h-[420px] overflow-hidden">
        {d.background_image && <img src={d.background_image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[color-mix(in_oklab,var(--bg)_50%,transparent)] to-black/30" />
        <div className="absolute top-5 left-6">
          <Button size="sm" icon={<ArrowLeft size={16} />} onClick={back} className="!bg-black/40 !text-white backdrop-blur-md">
            {t('common.back')}
          </Button>
        </div>
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-6 pb-6">
          <h1 className="t-display text-white drop-shadow-[0_2px_16px_rgb(0_0_0/0.6)]">{d.name}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {d.genres.map((g) => (
              <Badge key={g.id} className="!bg-black/40 !text-white/90 backdrop-blur-md">
                {g.name}
              </Badge>
            ))}
          </div>
        </div>
      </div>
      <Page className="!pt-2">
        <div className="mb-8 flex flex-wrap items-center gap-2">
          {owned ? (
            owned.installed ? (
              <Button variant="primary" size="lg" icon={<Play size={20} fill="currentColor" />} onClick={() => void launch(owned.id)}>
                {t('common.play')}
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon={<Download size={20} />} onClick={() => void launch(owned.id)}>
                {t('common.install')}
              </Button>
            )
          ) : stores[0] ? (
            <Button variant="primary" size="lg" icon={<ExternalLink size={18} />} onClick={() => void api.openExternal(stores[0].url)}>
              {t('catalog.openStore', { store: stores[0].name })}
            </Button>
          ) : null}
          {owned && (
            <Button size="lg" icon={<Library size={18} />} onClick={() => openGame(owned.id)}>
              {t('catalog.openInLibrary')}
            </Button>
          )}
          {!owned && (
            <Button size="lg" icon={<Heart size={18} fill={wished ? 'currentColor' : 'none'} className={wished ? 'text-danger' : ''} />} onClick={() => wish.toggle({ rawgId: d.id, name: d.name, image: d.background_image, released: d.released })}>
              {wished ? t('catalog.unwish') : t('catalog.wish')}
            </Button>
          )}
          <Button size="lg" variant="ghost" icon={<Swords size={18} />} onClick={() => go('challenges', owned ? { gameId: owned.id } : { title: d.name, genres: d.genres.map((g) => g.name).join('|') })}>
            {t('gp.createChallenge')}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-8">
            <section>
              <SectionTitle>{t('game.about')}</SectionTitle>
              <p className="max-w-[820px] whitespace-pre-line text-[15px] leading-relaxed text-fg-2">{d.description_raw || t('game.noDescription')}</p>
            </section>
            {movies.length > 0 && (
              <section>
                <SectionTitle>{t('catalog.trailers')}</SectionTitle>
                <div className="grid gap-3 md:grid-cols-2">
                  {movies.map((m) => (
                    <video key={m.src} src={m.src} poster={m.preview} controls preload="none" className="aspect-video w-full rounded-[10px] bg-black" />
                  ))}
                </div>
              </section>
            )}
            {shots.length > 0 && (
              <section>
                <SectionTitle>{t('catalog.screenshots')}</SectionTitle>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {shots.map((s) => (
                    <button key={s} onClick={() => setShot(s)} className="overflow-hidden rounded-[8px]">
                      <img src={s} alt="" loading="lazy" className="aspect-video w-full object-cover transition-transform hover:scale-[1.03]" />
                    </button>
                  ))}
                </div>
              </section>
            )}
            {pc?.requirements?.minimum && (
              <section>
                <SectionTitle>{t('catalog.requirements')}</SectionTitle>
                <Card className="grid gap-4 p-4 text-[13px] whitespace-pre-line text-fg-2 md:grid-cols-2">
                  <div>{stripHtml(pc.requirements.minimum)}</div>
                  {pc.requirements.recommended && <div>{stripHtml(pc.requirements.recommended)}</div>}
                </Card>
              </section>
            )}
            {similar.length > 0 && (
              <section>
                <SectionTitle>{t('catalog.similar')}</SectionTitle>
                <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
                  {similar.map((g) => (
                    <CatalogCard key={g.id} g={g} game={findInLib(g)} />
                  ))}
                </div>
              </section>
            )}
          </div>
          <aside className="space-y-4">
            <Card className="divide-y divide-line">
              {facts.map(([k, v]) => (
                <div key={k} className="px-4 py-3">
                  <div className="t-small text-fg-3">{k}</div>
                  <div className="mt-0.5">{v}</div>
                </div>
              ))}
            </Card>
            {stores.length > 0 && (
              <Card className="p-4">
                <div className="t-label mb-2">{t('catalog.stores')}</div>
                <div className="flex flex-wrap gap-2">
                  {stores.map((s) => (
                    <Button key={s.url} size="sm" variant="outline" icon={<ExternalLink size={13} />} onClick={() => void api.openExternal(s.url)}>
                      {s.name}
                    </Button>
                  ))}
                </div>
                <p className="t-small mt-2 text-fg-3">{t('catalog.noPrices')}</p>
              </Card>
            )}
            <p className="t-small text-fg-3">{t('catalog.attribution')}</p>
          </aside>
        </div>
      </Page>
      {shot && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-10" style={{ top: 'var(--titlebar-h)' }} onClick={() => setShot(null)}>
          <img src={shot} alt="" className="max-h-full max-w-full rounded-[8px] object-contain" />
        </div>
      )}
    </div>
  );
}
