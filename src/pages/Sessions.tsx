import { useMemo, useState } from 'react';
import { save } from '@tauri-apps/plugin-dialog';
import { Clock3, Download } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { openGame } from '@/store/router';
import { toast } from '@/store/ui';
import { api } from '@/lib/api';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState } from '@/ui/Feedback';
import { Select } from '@/ui/Controls';
import { Cover } from '@/ui/GameArt';
import { PlatformIcon } from '@/ui/icons';
import { dayStart, fmtDuration, fmtTime } from '@/lib/format';

export default function SessionsPage() {
  const { t, lang } = useT();
  const sessions = useLibrary((s) => s.sessions);
  const games = useLibrary((s) => s.games);
  const [gameId, setGameId] = useState('all');
  const loc = lang === 'ru' ? 'ru-RU' : 'en-US';
  const byId = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);

  const groups = useMemo(() => {
    const list = sessions.filter((s) => gameId === 'all' || s.gameId === gameId).sort((a, b) => b.start - a.start);
    const out: { day: number; total: number; items: typeof list }[] = [];
    for (const s of list) {
      const d = dayStart(s.start);
      const last = out[out.length - 1];
      if (last && last.day === d) {
        last.items.push(s);
        last.total += s.duration;
      } else out.push({ day: d, total: s.duration, items: [s] });
    }
    return out;
  }, [sessions, gameId]);

  const exportCsv = async () => {
    const path = await save({ defaultPath: 'sessions.csv', filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (!path) return;
    const rows = [['game', 'platform', 'start', 'end', 'duration_sec', 'source'].join(',')];
    for (const s of sessions) {
      const g = byId.get(s.gameId);
      rows.push([`"${(g?.name ?? s.gameId).replace(/"/g, '""')}"`, g?.platform ?? '', new Date(s.start * 1000).toISOString(), new Date(s.end * 1000).toISOString(), s.duration, 'local'].join(','));
    }
    await api.writeText(path, '﻿' + rows.join('\r\n'));
    toast({ kind: 'success', title: t('settings.data.exported'), text: path });
  };

  const played = useMemo(() => games.filter((g) => sessions.some((s) => s.gameId === g.id)).sort((a, b) => a.name.localeCompare(b.name)), [games, sessions]);

  return (
    <Page>
      <PageHeader
        title={t('nav2.sessions')}
        subtitle={t('sess.subtitle')}
        actions={
          <>
            <Select className="w-[240px]" value={gameId} onChange={setGameId} options={[{ value: 'all', label: t('sess.allGames') }, ...played.map((g) => ({ value: g.id, label: g.name }))]} />
            <Button icon={<Download size={16} />} onClick={exportCsv} disabled={!sessions.length}>
              {t('sess.export')}
            </Button>
          </>
        }
      />
      {groups.length === 0 ? (
        <Card>
          <EmptyState icon={<Clock3 size={26} />} title={t('sess.empty')} text={t('stats.noDataHint')} />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.slice(0, 90).map((g) => (
            <section key={g.day}>
              <div className="mb-2 flex items-baseline justify-between">
                <div className="t-label first-letter:uppercase">{new Date(g.day * 1000).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
                <div className="t-small tabular text-fg-3">{fmtDuration(g.total, lang)}</div>
              </div>
              <Card className="divide-y divide-line">
                {g.items.map((s) => {
                  const game = byId.get(s.gameId);
                  return (
                    <button key={s.id} disabled={!game} onClick={() => game && openGame(game.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left enabled:hover:bg-hover">
                      <div className="w-8 shrink-0">{game ? <Cover game={game} /> : <div className="aspect-[2/3] rounded bg-hover" />}</div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{game?.name ?? t('history.removedGame')}</div>
                        <div className="t-small flex items-center gap-1.5 text-fg-3">
                          {game && <PlatformIcon id={game.platform} size={11} />}
                          {fmtTime(s.start, lang)} – {fmtTime(s.end, lang)} · {t('sess.sourceLocal')}
                        </div>
                      </div>
                      <div className="tabular font-medium">{fmtDuration(s.duration, lang)}</div>
                    </button>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
