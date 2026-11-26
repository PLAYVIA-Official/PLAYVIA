import { useMemo, useState } from 'react';
import { Check, Plus, Sparkles, Swords, X } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useProgress, levelOf, xpOf, LEVEL_XP, type Challenge } from '@/store/progress';
import { openGame } from '@/store/router';
import { Page, PageHeader } from '@/ui/Page';
import { Button, IconButton } from '@/ui/Button';
import { Card, EmptyState, Progress } from '@/ui/Feedback';
import { Field, Input, Segmented, Select, Tabs } from '@/ui/Controls';
import { Cover } from '@/ui/GameArt';
import { XP, generate, packForGame, type Difficulty } from '@/features/challenges/packs';
import { fmtAgo, cls } from '@/lib/format';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard', 'insane'];
const DIFF_COLOR: Record<Difficulty, string> = { easy: 'var(--success)', medium: '#3B82F6', hard: 'var(--accent)', insane: 'var(--danger)' };

function Row({ c }: { c: Challenge }) {
  const { t, l, lang } = useT();
  const game = useLibrary((s) => s.games.find((g) => g.id === c.gameId));
  const { completeChallenge, dropChallenge } = useProgress();
  return (
    <div className={cls('group flex items-stretch overflow-hidden rounded-[12px] border border-line bg-panel', c.doneAt && 'opacity-70')}>
      <div className="w-1 shrink-0" style={{ background: DIFF_COLOR[c.diff] }} />
      {game && (
        <button className="w-11 shrink-0 self-center py-2 pl-3" onClick={() => openGame(game.id)} aria-label={game.name}>
          <Cover game={game} />
        </button>
      )}
      <div className="min-w-0 flex-1 px-4 py-3">
        <div className={cls('font-medium', c.doneAt && 'line-through decoration-fg-3')}>{l(c.text)}</div>
        <div className="t-small mt-0.5 flex flex-wrap items-center gap-x-2 text-fg-3">
          <span style={{ color: DIFF_COLOR[c.diff] }}>{t(`challenges.diff.${c.diff}`)}</span>
          <span>·</span>
          <span>{game?.name ?? t('challenges.noGame')}</span>
          {c.custom && (
            <>
              <span>·</span>
              <span>{t('challenges.customBadge')}</span>
            </>
          )}
          <span>·</span>
          <span>{fmtAgo(c.doneAt ?? c.createdAt, lang)}</span>
        </div>
      </div>
      <div className="flex items-center gap-1 pr-2">
        {!c.doneAt && (
          <>
            <IconButton label={t('challenges.drop')} size="sm" onClick={() => dropChallenge(c.id)} className="opacity-0 group-hover:opacity-100">
              <X size={16} />
            </IconButton>
            <Button size="sm" variant="secondary" icon={<Check size={15} />} onClick={() => completeChallenge(c.id)}>
              {t('challenges.complete')}
            </Button>
          </>
        )}
      </div>
      <div className="flex w-[72px] shrink-0 flex-col items-center justify-center bg-accent-soft text-accent-2">
        <span className="text-[11px] font-bold">XP</span>
        <span className="tabular text-[15px] font-bold">{XP[c.diff]}</span>
      </div>
    </div>
  );
}

export default function ChallengesPage() {
  const { t } = useT();
  const games = useLibrary((s) => s.games);
  const challenges = useProgress((s) => s.challenges);
  const addChallenges = useProgress((s) => s.addChallenges);
  const [gameId, setGameId] = useState<string>('any');
  const [diff, setDiff] = useState<Difficulty>('medium');
  const [count, setCount] = useState('3');
  const [custom, setCustom] = useState('');
  const [tab, setTab] = useState<'active' | 'done'>('active');

  const sorted = useMemo(() => [...games].sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0) || a.name.localeCompare(b.name)), [games]);
  const game = games.find((g) => g.id === gameId);
  const pack = packForGame(game);
  const xp = xpOf(challenges);
  const level = levelOf(xp);
  const active = challenges.filter((c) => !c.doneAt);
  const done = challenges.filter((c) => c.doneAt).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

  const gen = () => {
    const list = generate(game, diff, Number(count));
    addChallenges(list.map((x) => ({ gameId: game?.id ?? null, text: x.text, diff: x.diff, custom: false })));
    setTab('active');
  };
  const addCustom = () => {
    if (!custom.trim()) return;
    addChallenges([{ gameId: game?.id ?? null, text: { ru: custom.trim(), en: custom.trim() }, diff, custom: true }]);
    setCustom('');
    setTab('active');
  };

  return (
    <Page wide>
      <PageHeader title={t('challenges.title')} subtitle={t('challenges.subtitle')} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <div className="t-label">{t('challenges.level', { n: level })}</div>
                <div className="tabular text-[28px] font-bold">{t('challenges.xp', { n: xp })}</div>
              </div>
              <Swords size={28} className="text-accent-2" />
            </div>
            <Progress value={xp % LEVEL_XP} max={LEVEL_XP} />
            <div className="t-small mt-1.5 text-fg-3">{t('challenges.toNext', { n: LEVEL_XP - (xp % LEVEL_XP) })}</div>
          </Card>
          <Card className="space-y-4 p-5">
            <Field label={t('challenges.game')}>
              <Select
                className="w-full"
                value={gameId}
                onChange={setGameId}
                options={[{ value: 'any', label: t('challenges.anyGame') }, ...sorted.map((g) => ({ value: g.id, label: g.name }))]}
              />
            </Field>
            <p className="t-small text-fg-3">{pack ? t('challenges.packFor', { name: pack.title }) : t('challenges.generic')}</p>
            <Field label={t('challenges.difficulty')}>
              <Segmented size="sm" value={diff} onChange={setDiff} options={DIFFS.map((d) => ({ value: d, label: t(`challenges.diff.${d}`) }))} />
            </Field>
            <Field label={t('challenges.count')}>
              <Segmented size="sm" value={count} onChange={setCount} options={['1', '3', '5'].map((n) => ({ value: n, label: n }))} />
            </Field>
            <Button variant="primary" className="w-full" icon={<Sparkles size={16} />} onClick={gen}>
              {t('challenges.generate')}
            </Button>
          </Card>
          <Card className="space-y-3 p-5">
            <div className="t-h">{t('challenges.custom')}</div>
            <div className="flex gap-2">
              <Input className="flex-1" value={custom} maxLength={140} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCustom()} placeholder={t('challenges.customPlaceholder')} />
              <IconButton label={t('challenges.create')} variant="secondary" onClick={addCustom} disabled={!custom.trim()}>
                <Plus size={18} />
              </IconButton>
            </div>
          </Card>
        </div>
        <div className="min-w-0">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'active', label: `${t('challenges.active')} · ${active.length}` },
              { value: 'done', label: `${t('challenges.history')} · ${done.length}` },
            ]}
          />
          <div className="mt-4 space-y-2.5">
            {(tab === 'active' ? active : done).length === 0 && (
              <Card>
                <EmptyState icon={<Swords size={26} />} title={tab === 'active' ? t('challenges.empty') : t('challenges.emptyHistory')} />
              </Card>
            )}
            {(tab === 'active' ? active : done).map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </div>
        </div>
      </div>
    </Page>
  );
}
