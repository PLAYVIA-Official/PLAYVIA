import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toPng } from 'html-to-image';
import { open, save } from '@tauri-apps/plugin-dialog';
import { ChevronLeft, ChevronRight, Download, Gift, Images } from 'lucide-react';
import { tt, useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useProgress } from '@/store/progress';
import { useProfile } from '@/store/profile';
import { toast } from '@/store/ui';
import { api, errText } from '@/lib/api';
import { Page, PageHeader } from '@/ui/Page';
import { Button, IconButton } from '@/ui/Button';
import { Card, EmptyState } from '@/ui/Feedback';
import { Input, Segmented } from '@/ui/Controls';
import { Cover } from '@/ui/GameArt';
import { Logo } from '@/layout/Logo';
import { countKind, inRange, lastDays, longestStreak, perDay, perGame, periodRange, totalIn, type Range } from '@/lib/stats';
import { fmtDuration, fmtHours, cls } from '@/lib/format';
import type { Game, PlatformId } from '@/lib/types';

type P = 'day' | 'week' | 'month' | 'year' | 'custom';
type Ratio = 'card' | '1:1' | '9:16' | '16:9';
const RATIO_SIZE: Record<Exclude<Ratio, 'card'>, [number, number]> = { '1:1': [1080, 1080], '9:16': [1080, 1920], '16:9': [1920, 1080] };

function rangeFor(p: P, from: string, to: string): Range {
  if (p === 'custom') {
    const a = from ? Math.floor(new Date(from + 'T00:00:00').getTime() / 1000) : 0;
    const b = to ? Math.floor(new Date(to + 'T23:59:59').getTime() / 1000) + 1 : Math.floor(Date.now() / 1000) + 1;
    return { from: a, to: Math.max(a + 1, b) };
  }
  if (p === 'day') return lastDays(1);
  return periodRange(p);
}

function Frame({ children, tone = 0 }: { children: React.ReactNode; tone?: number }) {
  const bg = [
    'linear-gradient(160deg, color-mix(in oklab, var(--accent) 55%, #0c0c12), #0c0c12 70%)',
    'linear-gradient(200deg, #14141c, color-mix(in oklab, var(--accent) 40%, #0c0c12))',
    'linear-gradient(135deg, #0f0f15 30%, color-mix(in oklab, var(--accent) 35%, #0f0f15))',
  ][tone % 3];
  return (
    <div className="relative flex aspect-[4/5] w-[420px] flex-col overflow-hidden rounded-[18px] p-8 text-white" style={{ background: bg }}>
      {children}
      <div className="mt-auto flex items-center gap-2 pt-4 text-[12px] font-medium text-white/60">
        <Logo size={16} />
        {tt('app.name')}
      </div>
    </div>
  );
}

export default function WrappedPage() {
  const { t, lang } = useT();
  const games = useLibrary((s) => s.games);
  const sessions = useLibrary((s) => s.sessions);
  const history = useLibrary((s) => s.history);
  const unlocked = useProgress((s) => s.unlocked);
  const name = useProfile((s) => s.name) || t('profile.defaultName');
  const [period, setPeriod] = useState<P>('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [ratio, setRatio] = useState<Ratio>('card');
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const loc = lang === 'ru' ? 'ru-RU' : 'en-US';

  const data = useMemo(() => {
    const r = rangeFor(period, from, to);
    const s = inRange(sessions, r);
    const pg = perGame(sessions, r);
    const total = totalIn(sessions, r);
    const days = perDay(sessions, r);
    const best = days.reduce((a, d) => (d.time > a.time ? d : a), { day: 0, time: 0 });
    const longest = s.reduce((a, x) => (x.duration > a.duration ? x : a), s[0]);
    const weekend = days.filter((d) => [0, 6].includes(new Date(d.day * 1000).getDay())).reduce((a, d) => a + d.time, 0);
    const g = (id: string) => games.find((x) => x.id === id);
    return {
      r,
      total,
      sessions: s.length,
      top: pg.slice(0, 5).map((x) => ({ ...x, game: g(x.gameId) })),
      best,
      longest: longest ? { ...longest, game: g(longest.gameId) } : null,
      achievements: Object.values(unlocked).filter((ts) => ts >= r.from && ts < r.to).length,
      newGames: games.filter((x) => x.addedAt >= r.from).length,
      facts: [
        t('wrapped.factDistinct', { n: pg.length }),
        t('wrapped.factNight', { n: s.filter((x) => new Date(x.start * 1000).getHours() < 5).length }),
        t('wrapped.factWeekend', { p: total ? Math.round((weekend / total) * 100) : 0 }),
        t('wrapped.factStreak', { n: longestStreak(sessions, r) }),
        t('wrapped.factMarathon', { n: s.filter((x) => x.duration >= 3 * 3600).length }),
        t('wrapped.factSpins', { n: countKind(history, 'roulette', r) }),
      ],
      // Сравнение с предыдущим периодом той же длины
      prevTotal: totalIn(sessions, { from: r.from - (r.to - r.from), to: r.from }),
      platforms: (() => {
        const m = new Map<string, number>();
        for (const x of pg) {
          const p = g(x.gameId)?.platform ?? 'manual';
          m.set(p, (m.get(p) ?? 0) + x.time);
        }
        return [...m.entries()].sort((a, b) => b[1] - a[1]);
      })(),
      genre: (() => {
        const m = new Map<string, number>();
        for (const x of pg) for (const gn of g(x.gameId)?.genres ?? []) m.set(gn, (m.get(gn) ?? 0) + x.time);
        return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      })(),
      firstTime: pg.filter((x) => !sessions.some((ss) => ss.gameId === x.gameId && ss.start < r.from)).length,
      returned: pg.filter((x) => {
        const before = sessions.filter((ss) => ss.gameId === x.gameId && ss.end <= r.from);
        const last = before.reduce((m2, ss) => Math.max(m2, ss.end), 0);
        return last > 0 && r.from - last > 30 * 86400;
      }).length,
    };
  }, [period, from, to, sessions, games, history, unlocked, t]);

  const rangeLabel = useMemo(() => {
    const f = new Date(data.r.from * 1000);
    const end = new Date(Math.min(data.r.to * 1000, Date.now()));
    if (period === 'year') return String(f.getFullYear());
    if (period === 'month') return f.toLocaleDateString(loc, { month: 'long', year: 'numeric' });
    if (period === 'day') return f.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
    return `${f.toLocaleDateString(loc, { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }, [data.r.from, data.r.to, period, loc]);
  const delta = data.prevTotal ? Math.round(((data.total - data.prevTotal) / data.prevTotal) * 100) : null;

  const fav = data.top[0];
  const cards: React.ReactNode[] = [
    <Frame key="intro" tone={0}>
      <div className="text-[14px] font-semibold text-white/70">{name}</div>
      <div className="mt-1 text-[34px] leading-tight font-bold">{t('wrapped.cardIntro')}</div>
      <div className="text-[18px] text-white/70 first-letter:uppercase">{rangeLabel}</div>
      <div className="mt-auto">
        <div className="text-[13px] tracking-wide text-white/60 uppercase">{t('wrapped.total')}</div>
        <div className="tabular text-[72px] leading-none font-bold">{fmtHours(data.total, lang)}</div>
        <div className="mt-2 text-white/70">{t('wrapped.sessionsN', { n: data.sessions })}</div>
      </div>
    </Frame>,
    <Frame key="fav" tone={1}>
      <div className="text-[13px] tracking-wide text-white/60 uppercase">{t('wrapped.favorite')}</div>
      {fav?.game && (
        <>
          <div className="mx-auto mt-5 w-[170px] shadow-[0_24px_48px_-12px_rgb(0_0_0/0.7)]">
            <Cover game={fav.game} />
          </div>
          <div className="mt-5 text-center text-[24px] leading-tight font-bold">{fav.game.name}</div>
          <div className="text-center text-white/70">
            {fmtDuration(fav.time, lang)} · {Math.round((fav.time / Math.max(1, data.total)) * 100)}% {t('wrapped.of')}
          </div>
        </>
      )}
    </Frame>,
    <Frame key="top" tone={2}>
      <div className="mb-4 text-[13px] tracking-wide text-white/60 uppercase">{t('wrapped.top5')}</div>
      <div className="space-y-3">
        {data.top.map((x, n) => (
          <div key={x.gameId} className="flex items-center gap-3">
            <div className="w-6 text-[22px] font-bold text-white/50">{n + 1}</div>
            <div className="w-11 shrink-0">{x.game ? <Cover game={x.game as Game} /> : null}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{x.game?.name ?? t('history.removedGame')}</div>
              <div className="text-[13px] text-white/60">{fmtDuration(x.time, lang)}</div>
            </div>
          </div>
        ))}
      </div>
    </Frame>,
    <Frame key="day" tone={0}>
      <div className="text-[13px] tracking-wide text-white/60 uppercase">{t('wrapped.activeDay')}</div>
      <div className="mt-2 text-[30px] leading-tight font-bold first-letter:uppercase">
        {data.best.day ? new Date(data.best.day * 1000).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' }) : '—'}
      </div>
      <div className="text-white/70">{fmtDuration(data.best.time, lang)}</div>
      <div className="mt-10 text-[13px] tracking-wide text-white/60 uppercase">{t('wrapped.longest')}</div>
      <div className="tabular mt-1 text-[44px] leading-none font-bold">{data.longest ? fmtDuration(data.longest.duration, lang) : '—'}</div>
      <div className="mt-1 text-white/70">{data.longest?.game?.name}</div>
    </Frame>,
    <Frame key="facts" tone={1}>
      <div className="mb-3 grid grid-cols-2 gap-3">
        <div className="rounded-[12px] bg-white/10 p-4">
          <div className="tabular text-[36px] font-bold">{data.achievements}</div>
          <div className="text-[13px] text-white/70">{t('wrapped.achievements')}</div>
        </div>
        <div className="rounded-[12px] bg-white/10 p-4">
          <div className="tabular text-[36px] font-bold">{data.newGames}</div>
          <div className="text-[13px] text-white/70">{t('wrapped.newGames')}</div>
        </div>
      </div>
      <div className="mt-3 mb-2 text-[13px] tracking-wide text-white/60 uppercase">{t('wrapped.facts')}</div>
      <ul className="space-y-2 text-[15px]">
        {data.facts.map((f) => (
          <li key={f} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-white/60" />
            {f}
          </li>
        ))}
      </ul>
    </Frame>,
    <Frame key="compare" tone={2}>
      <div className="text-[13px] tracking-wide text-white/60 uppercase">{t('wrapped.compare')}</div>
      <div className="tabular mt-2 text-[44px] leading-none font-bold">{delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta}%`}</div>
      <div className="text-white/70">{delta === null ? t('wrapped.noPrev') : t('wrapped.vsPrev', { t: fmtHours(data.prevTotal, lang) })}</div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-[12px] bg-white/10 p-3">
          <div className="text-[12px] text-white/60">{t('wrapped.favGenre')}</div>
          <div className="truncate font-semibold">{data.genre ?? '—'}</div>
        </div>
        <div className="rounded-[12px] bg-white/10 p-3">
          <div className="text-[12px] text-white/60">{t('wrapped.firstTime')}</div>
          <div className="font-semibold">{data.firstTime}</div>
        </div>
        <div className="rounded-[12px] bg-white/10 p-3">
          <div className="text-[12px] text-white/60">{t('wrapped.returned')}</div>
          <div className="font-semibold">{data.returned}</div>
        </div>
        <div className="rounded-[12px] bg-white/10 p-3">
          <div className="text-[12px] text-white/60">{t('wrapped.gamesN', { n: data.top.length })}</div>
          <div className="font-semibold">{t('wrapped.sessionsN', { n: data.sessions })}</div>
        </div>
      </div>
      <div className="mt-5 text-[12px] text-white/60 uppercase">{t('wrapped.favPlatform')}</div>
      <div className="mt-2 space-y-1.5">
        {data.platforms.slice(0, 3).map(([p, sec]) => (
          <div key={p} className="flex items-center gap-2 text-[14px]">
            <span className="w-28 truncate">{t(`platform.${p as PlatformId}`)}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.round((sec / Math.max(1, data.total)) * 100)}%` }} />
            </div>
            <span className="tabular w-10 text-right text-white/70">{Math.round((sec / Math.max(1, data.total)) * 100)}%</span>
          </div>
        ))}
      </div>
    </Frame>,
  ];

  // Экспорт: карточка как есть или на холсте 1:1 / 9:16 / 16:9 (1080p) без растягивания
  const render = async () => {
    if (ratio === 'card') return toPng(cardRef.current!, { pixelRatio: 2.5, cacheBust: false });
    setExporting(true);
    await new Promise((r) => setTimeout(r, 150));
    try {
      const [w, h] = RATIO_SIZE[ratio];
      return await toPng(exportRef.current!, { pixelRatio: 1, width: w, height: h, cacheBust: false });
    } finally {
      setExporting(false);
    }
  };
  const [ew, eh] = ratio === 'card' ? [0, 0] : RATIO_SIZE[ratio];
  const exportScale = ratio === 'card' ? 1 : Math.min((ew * 0.86) / 420, (eh * 0.86) / 525);

  const exportOne = async () => {
    setBusy(true);
    try {
      const path = await save({ defaultPath: `playvia-wrapped-${period}-${i + 1}${ratio === 'card' ? '' : '-' + ratio.replace(':', 'x')}.png`, filters: [{ name: 'PNG', extensions: ['png'] }] });
      if (!path) return;
      await api.writeBase64(path, await render());
      toast({ kind: 'success', title: t('wrapped.exported'), text: path });
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const exportAll = async () => {
    const dir = await open({ directory: true });
    if (typeof dir !== 'string') return;
    setBusy(true);
    try {
      for (let n = 0; n < cards.length; n++) {
        setI(n);
        await new Promise((r) => setTimeout(r, 450));
        await api.writeBase64(`${dir}\\playvia-wrapped-${period}-${n + 1}${ratio === 'card' ? '' : '-' + ratio.replace(':', 'x')}.png`, await render());
      }
      toast({ kind: 'success', title: t('wrapped.exported'), text: dir });
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader
        title={t('wrapped.title')}
        subtitle={t('wrapped.subtitle')}
        actions={
          <Segmented
            value={period}
            onChange={(v) => {
              setPeriod(v);
              setI(0);
            }}
            options={(['day', 'week', 'month', 'year', 'custom'] as P[]).map((p) => ({ value: p, label: t(`wrapped.period.${p}`) }))}
          />
        }
      >
        {period === 'custom' && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-fg-2">{t('wrapped.from')}</span>
            <Input type="date" className="w-[170px]" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-fg-2">{t('wrapped.to')}</span>
            <Input type="date" className="w-[170px]" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
      </PageHeader>
      {data.sessions === 0 ? (
        <Card>
          <EmptyState icon={<Gift size={26} />} title={t('wrapped.empty')} text={t('wrapped.emptyHint')} />
        </Card>
      ) : (
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-6">
            <IconButton label={t('common.prev')} variant="outline" size="lg" disabled={i === 0} onClick={() => setI(i - 1)}>
              <ChevronLeft size={22} />
            </IconButton>
            <AnimatePresence mode="wait">
              <motion.div key={`${period}-${i}`} ref={cardRef} initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}>
                {cards[i]}
              </motion.div>
            </AnimatePresence>
            <IconButton label={t('common.next')} variant="outline" size="lg" disabled={i === cards.length - 1} onClick={() => setI(i + 1)}>
              <ChevronRight size={22} />
            </IconButton>
          </div>
          <div className="mt-5 flex gap-1.5">
            {cards.map((_, n) => (
              <button key={n} aria-label={String(n + 1)} onClick={() => setI(n)} className={cls('h-1.5 rounded-full transition-all', n === i ? 'w-6 bg-accent' : 'w-1.5 bg-line hover:bg-fg-3')} />
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Segmented
              size="sm"
              value={ratio}
              onChange={setRatio}
              options={[
                { value: 'card', label: t('wrapped.ratioCard') },
                { value: '1:1', label: '1:1' },
                { value: '9:16', label: '9:16' },
                { value: '16:9', label: '16:9' },
              ]}
            />
            <Button icon={<Download size={16} />} loading={busy} onClick={exportOne}>
              {t('wrapped.exportCard')}
            </Button>
            <Button variant="ghost" icon={<Images size={16} />} disabled={busy} onClick={exportAll}>
              {t('wrapped.exportAll')}
            </Button>
          </div>
        </div>
      )}
      {exporting && ratio !== 'card' && (
        <div
          ref={exportRef}
          aria-hidden
          style={{ position: 'fixed', left: -20000, top: 0, width: ew, height: eh, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(circle at 30% 20%, color-mix(in oklab, var(--accent) 35%, #0c0c12), #0c0c12 70%)' }}
        >
          <div style={{ transform: `scale(${exportScale})`, transformOrigin: 'center' }}>{cards[i]}</div>
        </div>
      )}
    </Page>
  );
}
