import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { openGame } from '@/store/router';
import { Page, PageHeader } from '@/ui/Page';
import { Card, EmptyState, SectionTitle } from '@/ui/Feedback';
import { Segmented } from '@/ui/Controls';
import { BarChart, HBars, HourStrip } from '@/ui/Charts';
import { Cover } from '@/ui/GameArt';
import { fmtDuration, fmtHours } from '@/lib/format';
import { countKind, inRange, lastDays, perDay, perGame, perHour, perWeekday, periodRange, totalIn, type Range } from '@/lib/stats';

type Period = 'week' | 'month' | 'year' | 'all';

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="t-small text-fg-3">{label}</div>
      <div className="tabular mt-1 truncate text-[22px] font-semibold tracking-tight">{value}</div>
      {sub && <div className="t-small truncate text-fg-2">{sub}</div>}
    </Card>
  );
}

export default function StatsPage() {
  const { t, lang } = useT();
  const games = useLibrary((s) => s.games);
  const sessions = useLibrary((s) => s.sessions);
  const history = useLibrary((s) => s.history);
  const [period, setPeriod] = useState<Period>('week');
  const loc = lang === 'ru' ? 'ru-RU' : 'en-US';
  const name = (id: string) => games.find((g) => g.id === id)?.name ?? t('history.removedGame');

  const range: Range = useMemo(() => periodRange(period), [period]);
  const s = useMemo(() => inRange(sessions, range), [sessions, range]);
  const total = totalIn(sessions, range);
  const pg = useMemo(() => perGame(sessions, range), [sessions, range]);
  const longest = s.reduce((m, x) => Math.max(m, x.duration), 0);
  const avg = s.length ? Math.round(s.reduce((a, x) => a + x.duration, 0) / s.length) : 0;

  const activity = useMemo(() => {
    if (period === 'year' || period === 'all') {
      // по месяцам: последние 12 месяцев
      const months: { label: string; value: number; title: string }[] = [];
      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const from = Math.floor(d.getTime() / 1000);
        const to = Math.floor(new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() / 1000);
        months.push({
          label: d.toLocaleDateString(loc, { month: 'short' }),
          title: d.toLocaleDateString(loc, { month: 'long', year: 'numeric' }),
          value: totalIn(sessions, { from, to }),
        });
      }
      return months;
    }
    const r = period === 'week' ? lastDays(7) : range;
    return perDay(sessions, r).map((d) => {
      const dt = new Date(d.day * 1000);
      return {
        label: period === 'week' ? dt.toLocaleDateString(loc, { weekday: 'short' }) : String(dt.getDate()),
        title: dt.toLocaleDateString(loc, { day: 'numeric', month: 'long', weekday: 'short' }),
        value: d.time,
      };
    });
  }, [sessions, period, range, loc]);

  const hours = useMemo(() => perHour(sessions, range), [sessions, range]);
  const weekdays = useMemo(() => perWeekday(sessions, period === 'all' ? lastDays(365) : range), [sessions, range, period]);
  const wdNames = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(loc, { weekday: 'short' }));
  const steamTop = useMemo(() => games.filter((g) => g.platformPlaytime > 0).sort((a, b) => b.platformPlaytime - a.platformPlaytime).slice(0, 8), [games]);
  const fmt = (v: number) => fmtDuration(v, lang);
  const top = pg[0];

  return (
    <Page wide>
      <PageHeader
        title={t('stats.title')}
        subtitle={t('stats.subtitle')}
        actions={
          <Segmented
            value={period}
            onChange={setPeriod}
            options={(['week', 'month', 'year', 'all'] as Period[]).map((p) => ({ value: p, label: t(`stats.period.${p}`) }))}
          />
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        <Metric label={t('stats.total')} value={fmtHours(total, lang)} />
        <Metric label={t('stats.today')} value={fmt(totalIn(sessions, lastDays(1)))} />
        <Metric label={t('stats.week')} value={fmt(totalIn(sessions, periodRange('week')))} />
        <Metric label={t('stats.month')} value={fmt(totalIn(sessions, periodRange('month')))} />
        <Metric label={t('stats.games')} value={String(games.length)} sub={`${t('stats.played')}: ${pg.length}`} />
        <Metric label={t('stats.launches')} value={String(countKind(history, 'launch', range))} sub={`${t('stats.sessions')}: ${s.length}`} />
        <Metric label={t('stats.top')} value={top ? name(top.gameId) : '—'} sub={top ? fmt(top.time) : undefined} />
        <Metric label={t('stats.avg')} value={avg ? fmt(avg) : '—'} />
        <Metric label={t('stats.longest')} value={longest ? fmt(longest) : '—'} />
        <Metric label={t('stats.spins')} value={String(countKind(history, 'roulette', range))} />
      </div>

      {s.length === 0 ? (
        <Card>
          <EmptyState icon={<BarChart3 size={26} />} title={t('stats.noData')} text={t('stats.noDataHint')} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <Card className="p-5">
              <SectionTitle>{t('stats.activity')}</SectionTitle>
              <BarChart data={activity} format={fmt} />
            </Card>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card className="p-5">
                <SectionTitle>{t('stats.byHour')}</SectionTitle>
                <HourStrip hours={hours} format={fmt} />
              </Card>
              <Card className="p-5">
                <SectionTitle>{t('stats.byWeekday')}</SectionTitle>
                <BarChart data={weekdays.map((v, i) => ({ label: wdNames[i], value: v }))} format={fmt} height={90} />
              </Card>
            </div>
          </div>
          <Card className="h-fit p-5">
            <SectionTitle>{t('stats.topGames')}</SectionTitle>
            <div className="space-y-3">
              {pg.slice(0, 8).map((x) => {
                const g = games.find((gg) => gg.id === x.gameId);
                return (
                  <button key={x.gameId} onClick={() => g && openGame(g.id)} className="flex w-full items-center gap-3 text-left">
                    <div className="w-9 shrink-0">{g ? <Cover game={g} /> : <div className="aspect-[2/3] rounded-[8px] bg-hover" />}</div>
                    <div className="min-w-0 flex-1">
                      <HBars items={[{ key: x.gameId, label: name(x.gameId), value: x.time, extra: `${Math.round((x.time / Math.max(1, total)) * 100)}%` }]} format={fmt} />
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {steamTop.length > 0 && (
        <Card className="mt-6 p-5">
          <SectionTitle hint={t('stats.platformTimeHint')}>{t('stats.platformTime')}</SectionTitle>
          <HBars items={steamTop.map((g) => ({ key: g.id, label: g.name, value: g.platformPlaytime * 60 }))} format={(v) => fmtHours(v, lang)} />
        </Card>
      )}
    </Page>
  );
}
