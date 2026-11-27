import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Lock, RefreshCw, Trophy } from 'lucide-react';
import { useT, currentLang } from '@/i18n';
import { useGame } from '@/store/library';
import { useRouter } from '@/store/router';
import { useSettings } from '@/store/settings';
import { toast } from '@/store/ui';
import { api } from '@/lib/api';
import { getAchievements, type GameAchievements } from '@/lib/steam';
import { readAchievements, steamErrorText, useSync } from '@/lib/sync';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState, Progress } from '@/ui/Feedback';
import { Segmented } from '@/ui/Controls';
import { fmtDate, cls } from '@/lib/format';

type F = 'all' | 'unlocked' | 'locked' | 'rare' | 'recent';

export default function GameAchievementsPage({ id }: { id: string }) {
  const { t, lang } = useT();
  const game = useGame(id);
  const back = useRouter((s) => s.back);
  const acc = useSettings((s) => s.accounts);
  const [data, setData] = useState<GameAchievements | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<F>('all');
  const appid = game?.steamAppid ?? null;

  useEffect(() => {
    if (appid) void readAchievements(appid).then(setData);
  }, [appid]);

  const refresh = async () => {
    if (!appid) return;
    setLoading(true);
    try {
      const a = await getAchievements(acc.steamKey, acc.steamId, appid, currentLang());
      await api.kvSet(`steamach:${appid}`, a);
      const un = a.items.filter((x) => x.achieved);
      const idx = { ...useSync.getState().achIndex, [appid]: { total: a.items.length, unlocked: un.length, lastUnlock: un.reduce<number | null>((m, x) => (x.unlockTime && (!m || x.unlockTime > m) ? x.unlockTime : m), null), fetchedAt: Date.now() } };
      useSync.setState({ achIndex: idx });
      await api.kvSet('steamAchIndex', idx);
      setData(a);
    } catch (e) {
      toast({ kind: 'error', title: steamErrorText(e) });
    } finally {
      setLoading(false);
    }
  };

  const items = useMemo(() => {
    const all = data?.items ?? [];
    const f = all.filter((x) => (filter === 'unlocked' ? x.achieved : filter === 'locked' ? !x.achieved : filter === 'rare' ? x.percent !== null && x.percent < 10 : filter === 'recent' ? x.achieved : true));
    if (filter === 'recent') return f.sort((a, b) => (b.unlockTime ?? 0) - (a.unlockTime ?? 0)).slice(0, 30);
    return f.sort((a, b) => Number(b.achieved) - Number(a.achieved) || (b.unlockTime ?? 0) - (a.unlockTime ?? 0) || (a.percent ?? 100) - (b.percent ?? 100));
  }, [data, filter]);

  if (!game) return null;
  const unlocked = data?.items.filter((x) => x.achieved).length ?? 0;
  const total = data?.items.length ?? 0;
  const canFetch = !!appid && !!acc.steamKey && !!acc.steamId;

  return (
    <Page>
      <Button variant="ghost" size="sm" icon={<ArrowLeft size={16} />} onClick={back} className="mb-3">
        {t('common.back')}
      </Button>
      <PageHeader
        title={`${t('ach2.title')}: ${game.name}`}
        subtitle={data?.hasStats ? t('ach2.progress', { n: unlocked, total, p: total ? Math.round((unlocked / total) * 100) : 0 }) : undefined}
        actions={
          canFetch && (
            <Button icon={<RefreshCw size={16} className={cls(loading && 'animate-spin-slow')} />} loading={loading} onClick={refresh}>
              {t('ach2.refresh')}
            </Button>
          )
        }
      >
        {data?.hasStats && <Progress value={unlocked} max={total} className="mt-4 max-w-md" tone="success" />}
      </PageHeader>
      {!appid ? (
        <Card>
          <EmptyState icon={<Trophy size={26} />} title={t('ach2.unsupported')} text={t('ach2.unsupportedHint')} />
        </Card>
      ) : !canFetch && !data ? (
        <Card>
          <EmptyState icon={<Trophy size={26} />} title={t('ach2.needSteam')} />
        </Card>
      ) : data && !data.hasStats ? (
        <Card>
          <EmptyState icon={<Trophy size={26} />} title={t('ach2.noStats')} />
        </Card>
      ) : !data ? (
        <Card>
          <EmptyState icon={<Trophy size={26} />} title={t('ach2.notLoaded')} action={<Button variant="primary" onClick={refresh} loading={loading}>{t('ach2.refresh')}</Button>} />
        </Card>
      ) : (
        <>
          <div className="mb-4">
            <Segmented value={filter} onChange={setFilter} options={(['all', 'unlocked', 'locked', 'rare', 'recent'] as F[]).map((f) => ({ value: f, label: t(`ach2.f.${f}`) }))} />
          </div>
          <Card className="divide-y divide-line">
            {items.map((a) => (
              <div key={a.api} className={cls('flex items-center gap-4 px-4 py-3', !a.achieved && 'opacity-75')}>
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[8px] bg-hover">
                  <img src={a.achieved ? a.icon : a.iconGray} alt="" loading="lazy" className="h-full w-full object-cover" />
                  {!a.achieved && (
                    <span className="absolute right-0.5 bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white">
                      <Lock size={9} />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{a.name}</div>
                  <div className="truncate text-fg-2">{a.hidden && !a.achieved && !a.desc ? t('ach2.hidden') : a.desc}</div>
                </div>
                <div className="shrink-0 text-right">
                  {a.percent !== null && (
                    <div className={cls('t-small tabular font-medium', a.percent < 10 ? 'text-warning' : 'text-fg-2')}>{t('ach2.rarity', { p: a.percent.toFixed(1) })}</div>
                  )}
                  <div className="t-small text-fg-3">{a.unlockTime ? fmtDate(a.unlockTime, lang) : t('achievements.locked')}</div>
                </div>
              </div>
            ))}
          </Card>
          <p className="t-small mt-3 text-fg-3">{t('ach2.source')}</p>
        </>
      )}
    </Page>
  );
}
