import { useMemo, useState } from 'react';
import { ArrowLeft, Ban, CircleCheck, Download, ExternalLink, FolderOpen, FolderPlus, MoreHorizontal, Play, RefreshCw, Settings2, Star } from 'lucide-react';
import { useT } from '@/i18n';
import { useGame, useLibrary } from '@/store/library';
import { useRouter } from '@/store/router';
import { toast, useUi } from '@/store/ui';
import { api, errText } from '@/lib/api';
import { fetchMetaFor } from '@/lib/media';
import { Page } from '@/ui/Page';
import { Button, IconButton } from '@/ui/Button';
import { Badge, Card, EmptyState, SectionTitle } from '@/ui/Feedback';
import { Cover, GameLogo, Hero } from '@/ui/GameArt';
import { PlatformIcon } from '@/ui/icons';
import { Tooltip } from '@/ui/Overlays';
import { useActiveIds } from '@/lib/hooks';
import { fmtAgo, fmtDate, fmtDuration, fmtTime, cls } from '@/lib/format';
import { gameMenu } from '@/features/library/gameMenu';
import { Gamepad2 } from 'lucide-react';
import { PersonalCard } from '@/features/library/PersonalCard';
import { reconcilePlaytime } from '@/lib/hooks';

export default function GamePage({ id }: { id: string }) {
  const { t, lang } = useT();
  const game = useGame(id);
  const sessions = useLibrary((s) => s.sessions);
  const collections = useLibrary((s) => s.collections);
  const lib = useLibrary.getState();
  const back = useRouter((s) => s.back);
  const active = useActiveIds();
  const [launching, setLaunching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const mine = useMemo(() => sessions.filter((s) => s.gameId === id).sort((a, b) => b.start - a.start), [sessions, id]);
  const tracked = mine.reduce((a, s) => a + s.duration, 0);

  if (!game)
    return (
      <Page>
        <EmptyState icon={<Gamepad2 size={26} />} title={t('game.notFound')} action={<Button onClick={back}>{t('common.back')}</Button>} />
      </Page>
    );

  const running = active.has(game.id);
  const launch = async () => {
    setLaunching(true);
    await lib.launch(game.id);
    setTimeout(() => setLaunching(false), 1500);
  };

  const details: [string, React.ReactNode][] = [
    [t('game.platform'), <span className="flex items-center gap-2"><PlatformIcon id={game.platform} size={14} />{t(`platform.${game.platform}`)}</span>],
    [t('game.status'), game.installed ? t('library.installed') : t('library.notInstalled')],
    [t('gp.totalTime'), fmtDuration(reconcilePlaytime(game, mine), lang)],
    [t('game.tracked'), tracked ? fmtDuration(tracked, lang) : '—'],
    ...(game.platformPlaytime ? [[t('game.platformTime', { platform: t(`platform.${game.platform}`) }), fmtDuration(game.platformPlaytime * 60, lang)] as [string, React.ReactNode]] : []),
    [t('game.lastLaunch'), fmtAgo(game.lastPlayed, lang)],
    ...(game.developer ? [[t('game.developer'), game.developer] as [string, React.ReactNode]] : []),
    ...(game.releaseYear ? [[t('game.released'), String(game.releaseYear)] as [string, React.ReactNode]] : []),
  ];

  return (
    <div className="relative">
      {/* banner */}
      <div className="relative h-[440px] overflow-hidden">
        <Hero game={game} />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[color-mix(in_oklab,var(--bg)_55%,transparent)] to-transparent" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" />
        <div className="absolute top-5 left-6">
          <Button variant="secondary" size="sm" icon={<ArrowLeft size={16} />} onClick={back} className="!bg-black/40 !text-white backdrop-blur-md hover:!bg-black/60">
            {t('common.back')}
          </Button>
        </div>
        <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[1440px] items-end gap-6 px-6 pb-6">
          <div className="hidden w-[150px] shrink-0 shadow-[0_24px_48px_-12px_rgb(0_0_0/0.7)] md:block">
            <Cover game={game} />
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <GameLogo game={game} className="mb-4 max-h-[130px] max-w-[460px]" />
            <div className="flex flex-wrap items-center gap-2">
              {game.releaseYear && <Badge className="!bg-black/40 !text-white/90 backdrop-blur-md">{game.releaseYear}</Badge>}
              {game.genres.slice(0, 4).map((g) => (
                <Badge key={g} className="!bg-black/40 !text-white/90 backdrop-blur-md">
                  {g}
                </Badge>
              ))}
              {game.tags.map((tg) => (
                <Badge key={tg} className="!bg-black/40 !text-white/90 backdrop-blur-md">
                  {t(`tags.${tg}`)}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Page className="!pt-2">
        {/* action bar */}
        <div className="mb-8 flex flex-wrap items-center gap-2">
          {running ? (
            <Button variant="secondary" size="lg" className="min-w-[180px] !bg-success !text-black" disabled>
              <span className="h-2 w-2 animate-pulse rounded-full bg-black" />
              {t('game.running')}
            </Button>
          ) : game.installed ? (
            <Button variant="primary" size="lg" icon={<Play size={20} fill="currentColor" />} className="min-w-[180px]" loading={launching} onClick={launch}>
              {t('common.play')}
            </Button>
          ) : (
            <Button variant="primary" size="lg" icon={<Download size={20} />} className="min-w-[180px]" onClick={launch}>
              {t('game.installVia', { platform: t(`platform.${game.platform}`) })}
            </Button>
          )}
          <Tooltip text={game.favorite ? t('game.unfav') : t('game.fav')}>
            <IconButton label={t('game.fav')} variant="outline" size="lg" active={game.favorite} onClick={() => void lib.toggleFavorite(game.id)}>
              <Star size={20} className={cls(game.favorite && 'text-warning')} fill={game.favorite ? 'currentColor' : 'none'} />
            </IconButton>
          </Tooltip>
          <Tooltip text={t('game.collection')}>
            <IconButton
              label={t('game.collection')}
              variant="outline"
              size="lg"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const items = gameMenu(game).find((x) => x.submenu)?.submenu ?? [];
                useUi.getState().openCtx(r.left, r.bottom + 6, items);
              }}
            >
              <FolderPlus size={20} />
            </IconButton>
          </Tooltip>
          <Tooltip text={game.rouletteExcluded ? t('game.include') : t('game.exclude')}>
            <IconButton label={t('game.exclude')} variant="outline" size="lg" active={game.rouletteExcluded} onClick={() => void lib.toggleExcluded(game.id)}>
              {game.rouletteExcluded ? <CircleCheck size={20} /> : <Ban size={20} />}
            </IconButton>
          </Tooltip>
          <Tooltip text={t('game.folder')}>
            <IconButton
              label={t('game.folder')}
              variant="outline"
              size="lg"
              disabled={!game.installDir && !game.exePath}
              onClick={() => api.openFolder((game.installDir || game.exePath)!).catch((e) => toast({ kind: 'error', title: errText(e) }))}
            >
              <FolderOpen size={20} />
            </IconButton>
          </Tooltip>
          <Tooltip text={t('game.settings')}>
            <IconButton label={t('game.settings')} variant="outline" size="lg" onClick={() => useUi.getState().openEditor(game)}>
              <Settings2 size={20} />
            </IconButton>
          </Tooltip>
          <IconButton
            label="…"
            variant="outline"
            size="lg"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              useUi.getState().openCtx(r.left, r.bottom + 6, gameMenu(game).slice(6));
            }}
          >
            <MoreHorizontal size={20} />
          </IconButton>
          <div className="ml-auto flex gap-2">
            {game.storeUrl && (
              <Button variant="ghost" icon={<ExternalLink size={16} />} onClick={() => void api.openExternal(game.storeUrl!)}>
                {t('game.store')}
              </Button>
            )}
            <Button
              variant="ghost"
              icon={<RefreshCw size={16} className={cls(refreshing && 'animate-spin-slow')} />}
              onClick={async () => {
                setRefreshing(true);
                const ok = await fetchMetaFor(game, true);
                setRefreshing(false);
                toast({ kind: ok ? 'success' : 'error', title: ok ? t('library.metaDone') : t('editor.fetchNotFound') });
              }}
            >
              {t('game.refreshMeta')}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-8">
            <section>
              <SectionTitle>{t('game.about')}</SectionTitle>
              <p className="max-w-[760px] text-[15px] leading-relaxed text-fg-2">{game.description || t('game.noDescription')}</p>
            </section>
            <section>
              <SectionTitle hint={mine.length ? t('game.sessionsCount', { n: mine.length }) : undefined}>{t('game.sessions')}</SectionTitle>
              {mine.length === 0 ? (
                <Card className="p-5 text-fg-3">{t('game.noSessions')}</Card>
              ) : (
                <Card className="divide-y divide-line">
                  {mine.slice(0, 30).map((s) => (
                    <div key={s.id} className="flex items-center gap-4 px-4 py-3">
                      <div className="flex-1">
                        <div className="font-medium">{fmtDate(s.start, lang)}</div>
                        <div className="t-small text-fg-3">
                          {fmtTime(s.start, lang)} – {fmtTime(s.end, lang)}
                        </div>
                      </div>
                      <div className="tabular font-medium">{fmtDuration(s.duration, lang)}</div>
                      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (s.duration / Math.max(...mine.map((x) => x.duration))) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </Card>
              )}
            </section>
          </div>
          <aside className="space-y-4">
            <PersonalCard game={game} />
            <Card className="divide-y divide-line">
              {details.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-fg-3">{k}</span>
                  <span className="min-w-0 truncate text-right font-medium">{v}</span>
                </div>
              ))}
              {game.installDir && (
                <div className="px-4 py-3">
                  <div className="text-fg-3">{t('game.path')}</div>
                  <div className="t-small mt-1 break-all text-fg-2">{game.installDir}</div>
                </div>
              )}
              {collections.some((c) => c.gameIds.includes(game.id)) && (
                <div className="flex flex-wrap gap-1.5 px-4 py-3">
                  {collections
                    .filter((c) => c.gameIds.includes(game.id))
                    .map((c) => (
                      <Badge key={c.id}>{c.name}</Badge>
                    ))}
                </div>
              )}
            </Card>
          </aside>
        </div>
      </Page>
    </div>
  );
}
