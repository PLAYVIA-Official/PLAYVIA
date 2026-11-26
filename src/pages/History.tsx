import { useMemo, useState } from 'react';
import { Dices, Gamepad2, History as HistoryIcon, Minus, Play, Plus, Swords, Trash2, Trophy } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { ask, toast } from '@/store/ui';
import { openGame } from '@/store/router';
import { api } from '@/lib/api';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState } from '@/ui/Feedback';
import { SearchInput, Select } from '@/ui/Controls';
import { fmtDuration, fmtTime, dayStart, nowSec, DAY } from '@/lib/format';
import type { HistoryItem, HistoryKind } from '@/lib/types';

const KINDS: HistoryKind[] = ['launch', 'session', 'roulette', 'game_added', 'game_removed', 'achievement', 'challenge_done', 'challenge_created'];
const ICON: Record<HistoryKind, React.ReactNode> = {
  launch: <Play size={15} />,
  session: <Gamepad2 size={15} />,
  roulette: <Dices size={15} />,
  game_added: <Plus size={15} />,
  game_removed: <Minus size={15} />,
  achievement: <Trophy size={15} />,
  challenge_done: <Swords size={15} />,
  challenge_created: <Swords size={15} />,
};

export default function HistoryPage() {
  const { t, lang } = useT();
  const history = useLibrary((s) => s.history);
  const games = useLibrary((s) => s.games);
  const reload = useLibrary((s) => s.reloadHistory);
  const [q, setQ] = useState('');
  const [kinds, setKinds] = useState<HistoryKind[]>([]);
  const [order, setOrder] = useState<'new' | 'old'>('new');
  const loc = lang === 'ru' ? 'ru-RU' : 'en-US';
  const gname = (id?: string | null) => games.find((g) => g.id === id)?.name ?? t('history.removedGame');

  const text = (h: HistoryItem) => {
    const game = gname(h.gameId);
    const name = String(h.data?.name ?? '');
    switch (h.kind) {
      case 'session':
        return t('history.text.session', { game, duration: fmtDuration(Number(h.data?.duration ?? 0), lang) });
      case 'achievement':
      case 'challenge_done':
      case 'challenge_created':
        return t(`history.text.${h.kind}`, { name });
      default:
        return t(`history.text.${h.kind}`, { game });
    }
  };

  const groups = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const list = history
      .filter((h) => KINDS.includes(h.kind) && (!kinds.length || kinds.includes(h.kind)))
      .filter((h) => !ql || text(h).toLowerCase().includes(ql))
      .sort((a, b) => (order === 'new' ? b.ts - a.ts || b.id - a.id : a.ts - b.ts || a.id - b.id));
    const out: { day: number; items: HistoryItem[] }[] = [];
    for (const h of list) {
      const d = dayStart(h.ts);
      if (out.length && out[out.length - 1].day === d) out[out.length - 1].items.push(h);
      else out.push({ day: d, items: [h] });
    }
    return out;
  }, [history, games, q, kinds, order, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = dayStart(nowSec());
  const dayLabel = (d: number) =>
    d === today ? t('history.today') : d === dayStart(today - DAY / 2) ? t('history.yesterday') : new Date(d * 1000).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'short' });

  const clear = async () => {
    const ok = await ask({ title: t('history.clearTitle'), text: t('history.clearText'), danger: true, confirm: t('common.clear') });
    if (!ok) return;
    await api.historyClear(kinds.length ? kinds : undefined);
    await reload();
    toast({ kind: 'success', title: t('history.cleared') });
  };

  return (
    <Page>
      <PageHeader
        title={t('history.title')}
        subtitle={t('history.subtitle')}
        actions={
          <Button variant="danger" icon={<Trash2 size={16} />} onClick={clear} disabled={!history.length}>
            {t('history.clear')}
          </Button>
        }
      />
      <div className="mb-5 flex flex-wrap gap-2">
        <SearchInput className="w-[300px]" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder={t('history.search')} />
        <Select className="w-[220px]" multiple values={kinds} onMulti={setKinds} placeholder={t('history.filter')} width={260} options={KINDS.map((k) => ({ value: k, label: t(`history.kinds.${k}`), icon: ICON[k] }))} />
        <Select className="w-[190px]" value={order} onChange={setOrder} options={[{ value: 'new', label: t('history.newest') }, { value: 'old', label: t('history.oldest') }]} />
      </div>
      {groups.length === 0 ? (
        <Card>
          <EmptyState icon={<HistoryIcon size={26} />} title={t('history.empty')} />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.slice(0, 120).map((g) => (
            <section key={g.day}>
              <div className="t-label mb-2 first-letter:uppercase">{dayLabel(g.day)}</div>
              <Card className="divide-y divide-line">
                {g.items.map((h) => (
                  <button
                    key={h.id}
                    disabled={!h.gameId || !games.some((x) => x.id === h.gameId)}
                    onClick={() => h.gameId && openGame(h.gameId)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left enabled:hover:bg-hover"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-hover text-fg-2">{ICON[h.kind]}</span>
                    <span className="min-w-0 flex-1 truncate">{text(h)}</span>
                    <span className="t-small tabular shrink-0 text-fg-3">{fmtTime(h.ts, lang)}</span>
                  </button>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
