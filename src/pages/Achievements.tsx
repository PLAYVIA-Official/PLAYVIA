import { useEffect, useMemo, useState } from 'react';
import { Lock, Trophy } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useProgress } from '@/store/progress';
import { go } from '@/store/router';
import { ACHIEVEMENTS, type Rarity } from '@/features/achievements/defs';
import { readAchievements, useSync, type AchIndexEntry } from '@/lib/sync';
import type { SteamAchievement } from '@/lib/steam';
import type { Game } from '@/lib/types';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState, Progress } from '@/ui/Feedback';
import { Segmented, Tabs } from '@/ui/Controls';
import { Cover } from '@/ui/GameArt';
import { AchIcon } from '@/ui/icons';
import { fmtDate, cls } from '@/lib/format';

const RARITY_COLOR: Record<Rarity, string> = {
  common: 'var(--fg-2)',
  rare: '#3B82F6',
  epic: 'var(--accent)',
  legendary: '#F59E0B',
};

export default function AchievementsPage() {
  const { t } = useT();
  const [tab, setTab] = useState<'games' | 'app'>('games');
  return (
    <div>
      <div className="mx-auto max-w-[1440px] px-6 pt-6">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'games', label: t('ach2.tabGames') },
            { value: 'app', label: t('ach2.tabApp') },
          ]}
        />
      </div>
      {tab === 'games' ? <GameAchievementsOverview /> : <AppAchievements />}
    </div>
  );
}

function GameAchievementsOverview() {
  const { t, lang } = useT();
  const games = useLibrary((s) => s.games);
  const index = useSync((s) => s.achIndex);
  const steam = useSync((s) => s.steam);
  const [filter, setFilter] = useState<'all' | 'complete' | 'progress'>('all');
  const [recent, setRecent] = useState<{ game: Game; a: SteamAchievement }[]>([]);

  const rows = useMemo(() => {
    const byApp = new Map(games.filter((g) => g.steamAppid).map((g) => [String(g.steamAppid), g]));
    return Object.entries(index)
      .filter(([, e]) => e.total > 0)
      .map(([appid, e]) => ({ appid, e, game: byApp.get(appid) }))
      .filter((r): r is { appid: string; e: AchIndexEntry; game: Game } => !!r.game)
      .filter((r) => (filter === 'complete' ? r.e.unlocked === r.e.total : filter === 'progress' ? r.e.unlocked < r.e.total && r.e.unlocked > 0 : true))
      .sort((a, b) => (b.e.lastUnlock ?? 0) - (a.e.lastUnlock ?? 0));
  }, [games, index, filter]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const top = Object.entries(index)
        .filter(([, e]) => e.lastUnlock)
        .sort((a, b) => (b[1].lastUnlock ?? 0) - (a[1].lastUnlock ?? 0))
        .slice(0, 12);
      const out: { game: Game; a: SteamAchievement }[] = [];
      for (const [appid] of top) {
        const data = await readAchievements(Number(appid));
        const game = games.find((g) => String(g.steamAppid) === appid);
        if (!data || !game) continue;
        for (const a of data.items) if (a.achieved && a.unlockTime) out.push({ game, a });
      }
      if (alive) setRecent(out.sort((x, y) => (y.a.unlockTime ?? 0) - (x.a.unlockTime ?? 0)).slice(0, 12));
    })();
    return () => {
      alive = false;
    };
  }, [index, games]);

  const totalUnlocked = Object.values(index).reduce((a, e) => a + e.unlocked, 0);
  const total = Object.values(index).reduce((a, e) => a + e.total, 0);

  return (
    <Page>
      <PageHeader
        title={t('ach2.gamesTitle')}
        subtitle={total ? t('ach2.overall', { n: totalUnlocked, total }) : undefined}
        actions={<Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: t('ach2.f.all') }, { value: 'progress', label: t('ach2.inProgress') }, { value: 'complete', label: t('ach2.complete') }]} />}
      />
      {!steam ? (
        <Card>
          <EmptyState icon={<Trophy size={26} />} title={t('ach2.needSteam')} text={t('ach2.needSteamHint')} action={<Button variant="primary" onClick={() => go('settings', { section: 'platforms' })}>{t('plat.connect')}</Button>} />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<Trophy size={26} />} title={t('ach2.nothingYet')} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="divide-y divide-line">
            {rows.map((r) => (
              <button key={r.appid} onClick={() => go('gameAchievements', { id: r.game.id })} className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-hover">
                <div className="w-9 shrink-0">
                  <Cover game={r.game} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium">{r.game.name}</span>
                    <span className="t-small tabular shrink-0 text-fg-2">
                      {r.e.unlocked}/{r.e.total} · {Math.round((r.e.unlocked / r.e.total) * 100)}%
                    </span>
                  </div>
                  <Progress value={r.e.unlocked} max={r.e.total} className="mt-1.5" tone={r.e.unlocked === r.e.total ? 'success' : 'accent'} />
                </div>
              </button>
            ))}
          </Card>
          <Card className="h-fit p-4">
            <div className="t-h mb-3">{t('ach2.recent')}</div>
            <div className="space-y-3">
              {recent.map(({ game, a }) => (
                <div key={`${game.id}:${a.api}`} className="flex items-center gap-3">
                  <img src={a.icon} alt="" className="h-10 w-10 shrink-0 rounded-[8px]" loading="lazy" />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium">{a.name}</div>
                    <div className="t-small truncate text-fg-3">
                      {game.name} · {a.unlockTime ? fmtDate(a.unlockTime, lang) : ''}
                    </div>
                  </div>
                </div>
              ))}
              {recent.length === 0 && <p className="text-fg-3">{t('ach2.nothingYet')}</p>}
            </div>
          </Card>
        </div>
      )}
    </Page>
  );
}

function AppAchievements() {
  const { t, l, lang } = useT();
  const unlocked = useProgress((s) => s.unlocked);
  const counters = useProgress((s) => s.counters);
  const challenges = useProgress((s) => s.challenges);
  const games = useLibrary((s) => s.games);
  const sessions = useLibrary((s) => s.sessions);
  const history = useLibrary((s) => s.history);
  const collections = useLibrary((s) => s.collections);
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const list = useMemo(() => {
    const ctx = {
      games,
      sessions,
      history,
      collections,
      counters,
      challengesDone: challenges.filter((c) => c.status === 'done').length,
      unlockedCount: Object.keys(unlocked).filter((x) => x !== 'legend').length,
    };
    return ACHIEVEMENTS.map((a) => ({ a, value: Math.min(a.value(ctx), a.target), ts: unlocked[a.id] }))
      .filter((x) => (filter === 'all' ? true : filter === 'unlocked' ? !!x.ts : !x.ts))
      .sort((x, y) => (y.ts ? 1 : 0) - (x.ts ? 1 : 0) || (y.ts ?? 0) - (x.ts ?? 0) || y.value / y.a.target - x.value / x.a.target);
  }, [games, sessions, history, collections, counters, challenges, unlocked, filter]);

  const n = Object.keys(unlocked).length;
  const fmtProgress = (id: string, v: number, target: number) =>
    ['one_more', 'loyal', 'marathon', 'thousand', 'weekend'].includes(id) ? `${Math.floor(v / 3600)} / ${target / 3600} ${t('time.h')}` : `${v} / ${target}`;

  return (
    <Page>
      <PageHeader
        title={t('achievements.title')}
        subtitle={t('achievements.subtitle', { n, total: ACHIEVEMENTS.length })}
        actions={
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: t('achievements.filterAll') },
              { value: 'unlocked', label: t('achievements.filterUnlocked') },
              { value: 'locked', label: t('achievements.filterLocked') },
            ]}
          />
        }
      >
        <Progress value={n} max={ACHIEVEMENTS.length} className="mt-4 max-w-md" />
      </PageHeader>
      <Card className="divide-y divide-line">
        {list.map(({ a, value, ts }) => (
          <div key={a.id} className={cls('flex items-center gap-4 px-4 py-3.5', !ts && 'opacity-80')}>
            <div
              className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px]"
              style={{
                background: ts ? `color-mix(in oklab, ${RARITY_COLOR[a.rarity]} 18%, transparent)` : 'var(--hover)',
                color: ts ? RARITY_COLOR[a.rarity] : 'var(--fg-3)',
                boxShadow: ts ? `inset 0 0 0 1px color-mix(in oklab, ${RARITY_COLOR[a.rarity]} 40%, transparent)` : undefined,
              }}
            >
              <AchIcon name={a.icon} size={22} />
              {!ts && (
                <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-panel text-fg-3">
                  <Lock size={11} />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-semibold">{l(a.name)}</span>
                <span className="t-small shrink-0 font-medium" style={{ color: RARITY_COLOR[a.rarity] }}>
                  {t(`achievements.rarity.${a.rarity}`)}
                </span>
              </div>
              <div className="truncate text-fg-2">{l(a.desc)}</div>
              {!ts && (
                <div className="mt-1.5 flex max-w-sm items-center gap-3">
                  <Progress value={value} max={a.target} />
                  <span className="t-small tabular shrink-0 text-fg-3">{fmtProgress(a.id, value, a.target)}</span>
                </div>
              )}
            </div>
            <div className="t-small shrink-0 text-right text-fg-3">{ts ? t('achievements.unlockedAt', { date: fmtDate(ts, lang) }) : t('achievements.locked')}</div>
          </div>
        ))}
      </Card>
    </Page>
  );
}
