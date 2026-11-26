import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useProgress } from '@/store/progress';
import { ACHIEVEMENTS, type Rarity } from '@/features/achievements/defs';
import { Page, PageHeader } from '@/ui/Page';
import { Card, Progress } from '@/ui/Feedback';
import { Segmented } from '@/ui/Controls';
import { AchIcon } from '@/ui/icons';
import { fmtDate, cls } from '@/lib/format';

const RARITY_COLOR: Record<Rarity, string> = {
  common: 'var(--fg-2)',
  rare: '#3B82F6',
  epic: 'var(--accent)',
  legendary: '#F59E0B',
};

export default function AchievementsPage() {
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
      challengesDone: challenges.filter((c) => c.doneAt).length,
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
