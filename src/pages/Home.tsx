import { useMemo, useState } from 'react';
import { Bell, Dices, FolderSearch, Gamepad2, Plus, Search, Trophy } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useProfile } from '@/store/profile';
import { useProgress } from '@/store/progress';
import { go, openGame } from '@/store/router';
import { useUi } from '@/store/ui';
import { useApp } from '@/store/app';
import { Page } from '@/ui/Page';
import { Button, IconButton } from '@/ui/Button';
import { Card, EmptyState, Kbd, SectionTitle } from '@/ui/Feedback';
import { GameRow } from '@/ui/GameRow';
import { Cover, Hero } from '@/ui/GameArt';
import { AchIcon } from '@/ui/icons';
import { Avatar } from '@/layout/Sidebar';
import { useDusty, useRecommended, useRoulettePool } from '@/lib/hooks';
import { ACHIEVEMENTS } from '@/features/achievements/defs';
import { fmtAgo, fmtDuration, nowSec, cls } from '@/lib/format';
import { lastDays, periodRange, totalIn, inRange } from '@/lib/stats';
import { createPortal } from 'react-dom';
import { useSettings } from '@/store/settings';

function greetingKey(h: number) {
  if (h >= 5 && h < 12) return 'home.greetMorning' as const;
  if (h >= 12 && h < 18) return 'home.greetDay' as const;
  if (h >= 18 && h < 23) return 'home.greetEvening' as const;
  return 'home.greetNight' as const;
}

function Notifications() {
  const { t, lang } = useT();
  const [open, setOpen] = useState<DOMRect | null>(null);
  const history = useLibrary((s) => s.history);
  const games = useLibrary((s) => s.games);
  const items = history.filter((h) => ['achievement', 'session', 'game_added', 'challenge_done'].includes(h.kind)).slice(0, 8);
  const name = (id?: string | null) => games.find((g) => g.id === id)?.name ?? t('history.removedGame');
  return (
    <>
      <IconButton label={t('home.notifications')} variant="outline" onClick={(e) => setOpen(open ? null : e.currentTarget.getBoundingClientRect())}>
        <Bell size={18} />
      </IconButton>
      {open &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[70]" onMouseDown={() => setOpen(null)} />
            <div className="glass fixed z-[71] w-[340px] rounded-[12px] border border-line bg-[color-mix(in_oklab,var(--panel)_95%,transparent)] p-2 shadow-[var(--shadow)]" style={{ top: open.bottom + 8, right: window.innerWidth - open.right }}>
              <div className="t-label px-2 py-1.5">{t('home.notifications')}</div>
              {items.length === 0 && <div className="px-2 py-6 text-center text-fg-3">{t('home.noNotifications')}</div>}
              {items.map((h) => (
                <div key={h.id} className="flex gap-3 rounded-[8px] px-2 py-2 hover:bg-hover">
                  <div className="mt-0.5 text-fg-3">{h.kind === 'achievement' ? <Trophy size={16} /> : <Gamepad2 size={16} />}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px]">
                      {h.kind === 'session'
                        ? t('history.text.session', { game: name(h.gameId), duration: fmtDuration(Number(h.data?.duration ?? 0), lang) })
                        : h.kind === 'achievement'
                          ? t('history.text.achievement', { name: String(h.data?.name ?? '') })
                          : h.kind === 'challenge_done'
                            ? t('history.text.challenge_done', { name: String(h.data?.name ?? '') })
                            : t('history.text.game_added', { game: name(h.gameId) })}
                    </div>
                    <div className="t-small text-fg-3">{fmtAgo(h.ts, lang)}</div>
                  </div>
                </div>
              ))}
              <button className="mt-1 w-full rounded-[8px] py-2 text-[13px] font-medium text-accent-2 hover:bg-hover" onClick={() => { setOpen(null); go('history'); }}>
                {t('common.seeAll')}
              </button>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}

export function HomePage() {
  const { t, lang, l } = useT();
  const games = useLibrary((s) => s.games);
  const sessions = useLibrary((s) => s.sessions);
  const active = useLibrary((s) => s.active);
  const name = useProfile((s) => s.name);
  const unlocked = useProgress((s) => s.unlocked);
  const setSearch = useUi((s) => s.setSearchOpen);
  const hotkey = useSettings((s) => s.hotkeys.search);
  const pool = useRoulettePool();
  const recommended = useRecommended();
  const dusty = useDusty();

  const recent = useMemo(() => games.filter((g) => g.lastPlayed).sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0)).slice(0, 14), [games]);
  const favorites = useMemo(() => games.filter((g) => g.favorite).sort((a, b) => a.name.localeCompare(b.name)), [games]);
  // Featured: the game shown in the hero, stable for the day
  const featured = useMemo(() => {
    const candidates = (dusty.length ? dusty : pool).filter((g) => g.heroUrl || g.heroPath || g.coverPath);
    if (!candidates.length) return pool[0];
    return candidates[Math.floor(nowSec() / 86400) % candidates.length];
  }, [dusty, pool]);
  const fan = useMemo(() => pool.filter((g) => g.coverPath && g.coverPath !== 'none').slice(0, 3), [pool]);

  const today = totalIn(sessions, lastDays(1));
  const weekR = periodRange('week');
  const week = totalIn(sessions, weekR);
  const weekSessions = inRange(sessions, weekR).length;
  const lastAch = Object.entries(unlocked)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, ts]) => ({ a: ACHIEVEMENTS.find((x) => x.id === id), ts }))
    .filter((x) => x.a);
  const playing = active[0] ? games.find((g) => g.id === active[0].gameId) : undefined;
  const hour = new Date().getHours();

  return (
    <Page wide>
      {/* top bar */}
      <div className="mb-6 flex items-center gap-4">
        <h1 className="t-title min-w-0 flex-1 truncate">{t(greetingKey(hour), { name: name || t('profile.defaultName') })}</h1>
        <button
          onClick={() => setSearch(true)}
          className="ease flex h-10 w-[320px] items-center gap-2.5 rounded-[8px] border border-line bg-panel px-3 text-left text-fg-3 transition-colors hover:border-fg-3"
        >
          <Search size={16} />
          <span className="flex-1 truncate text-sm">{t('home.searchPlaceholder')}</span>
          <Kbd>{hotkey}</Kbd>
        </button>
        <Notifications />
        <button onClick={() => go('profile')} aria-label={t('nav.profile')} className="rounded-full ring-offset-2 ring-offset-bg hover:ring-2 hover:ring-line">
          <Avatar size={40} />
        </button>
      </div>

      {games.length === 0 ? (
        <Card className="mt-10">
          <EmptyState
            icon={<FolderSearch size={26} />}
            title={t('home.emptyTitle')}
            text={t('home.emptyText')}
            action={
              <>
                <Button variant="primary" icon={<FolderSearch size={16} />} onClick={() => useUi.getState().setScanOpen(true)}>
                  {t('home.scanNow')}
                </Button>
                <Button icon={<Plus size={16} />} onClick={() => useUi.getState().openEditor(null)}>
                  {t('home.addManual')}
                </Button>
              </>
            }
          />
        </Card>
      ) : (
        <>
          {/* hero: the main random-pick panel */}
          <section className="relative mb-8 overflow-hidden rounded-[16px] border border-line bg-panel">
            {featured && <Hero game={featured} className="opacity-60" />}
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--panel)] via-[color-mix(in_oklab,var(--panel)_85%,transparent)] to-transparent" />
            <div className="relative flex min-h-[280px] items-center gap-8 p-10">
              <div className="max-w-[560px] flex-1">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-2">
                  <Dices size={14} />
                  {t('home.poolCount', { n: pool.length })}
                </div>
                <h2 className="t-display mb-2">{t('home.heroTitle')}</h2>
                <p className="mb-7 text-[15px] text-fg-2">{t('home.heroSubtitle')}</p>
                <Button
                  variant="primary"
                  size="lg"
                  icon={<Dices size={20} />}
                  disabled={pool.length === 0}
                  onClick={() => {
                    useApp.getState().requestSpin();
                    go('roulette');
                  }}
                >
                  {t('home.pickGame')}
                </Button>
              </div>
              {fan.length >= 3 && (
                <div className="relative mr-6 hidden h-[230px] w-[300px] shrink-0 lg:block" aria-hidden>
                  {fan.map((g, i) => (
                    <div
                      key={g.id}
                      className="absolute top-2 w-[140px] shadow-[0_20px_40px_-10px_rgb(0_0_0/0.6)]"
                      style={{ left: 80 + (i - 1) * 90, transform: `rotate(${(i - 1) * 9}deg) translateY(${i === 1 ? -10 : 8}px)`, zIndex: i === 1 ? 2 : 1 }}
                    >
                      <Cover game={g} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              {playing && (
                <button onClick={() => openGame(playing.id)} className="mb-8 flex w-full items-center gap-4 rounded-[12px] border border-[var(--accent-line)] bg-accent-soft p-3 text-left">
                  <div className="w-12 shrink-0">
                    <Cover game={playing} />
                  </div>
                  <div className="min-w-0">
                    <div className="t-label !text-accent-2">{t('home.nowPlaying')}</div>
                    <div className="t-h truncate">{playing.name}</div>
                    <div className="t-small text-fg-2">{fmtDuration(nowSec() - active[0].start, lang)}</div>
                  </div>
                </button>
              )}
              <GameRow title={t('home.recent')} games={recent} action={<Button size="sm" variant="ghost" onClick={() => go('library')}>{t('common.seeAll')}</Button>} />
              <GameRow title={t('home.recommended')} hint={t('home.recommendedHint')} games={recommended} />
              <GameRow title={t('home.favorites')} games={favorites} action={<Button size="sm" variant="ghost" onClick={() => go('favorites')}>{t('common.seeAll')}</Button>} />
              <GameRow title={t('home.dusty')} hint={t('home.dustyHint')} games={dusty} />
            </div>

            <aside className="space-y-6">
              <div>
                <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => go('stats')}>{t('common.seeAll')}</Button>}>{t('home.quickStats')}</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    [t('home.statToday'), fmtDuration(today, lang)],
                    [t('home.statWeek'), fmtDuration(week, lang)],
                    [t('home.statGames'), String(games.length)],
                    [t('home.statSessions'), String(weekSessions)],
                  ].map(([k, v]) => (
                    <Card key={k} className="p-4">
                      <div className="t-small text-fg-3">{k}</div>
                      <div className="tabular mt-1 text-[20px] font-semibold tracking-tight">{v}</div>
                    </Card>
                  ))}
                </div>
              </div>
              <div>
                <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => go('achievements')}>{t('common.seeAll')}</Button>}>{t('home.latestAchievements')}</SectionTitle>
                <Card className="divide-y divide-line">
                  {lastAch.length === 0 && <p className="p-4 text-fg-3">{t('home.noAchievements')}</p>}
                  {lastAch.map(({ a, ts }) => (
                    <div key={a!.id} className="flex items-center gap-3 p-3">
                      <div className={cls('flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent-2')}>
                        <AchIcon name={a!.icon} size={19} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{l(a!.name)}</div>
                        <div className="t-small text-fg-3">{fmtAgo(ts, lang)}</div>
                      </div>
                    </div>
                  ))}
                </Card>
              </div>
            </aside>
          </div>
        </>
      )}
    </Page>
  );
}
