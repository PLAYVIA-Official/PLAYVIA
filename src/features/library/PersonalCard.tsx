import { useEffect, useState } from 'react';
import { EyeOff, Star, Swords, Trophy } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { go } from '@/store/router';
import { useSync } from '@/lib/sync';
import type { Game, GameStatus } from '@/lib/types';
import { Card, Progress } from '@/ui/Feedback';
import { Button } from '@/ui/Button';
import { Field, Input, Select, Textarea, Toggle } from '@/ui/Controls';
import { cls } from '@/lib/format';

const STATUSES: GameStatus[] = ['want', 'playing', 'completed', 'paused', 'dropped', 'loved'];

export function PersonalCard({ game }: { game: Game }) {
  const { t } = useT();
  const patch = useLibrary((s) => s.patch);
  const ach = useSync((s) => (game.steamAppid ? s.achIndex[String(game.steamAppid)] : undefined));
  const [notes, setNotes] = useState(game.notes ?? '');
  const [proc, setProc] = useState(game.processName ?? '');
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    setNotes(game.notes ?? '');
    setProc(game.processName ?? '');
  }, [game.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const rating = game.rating ?? 0;
  return (
    <Card className="space-y-4 p-4">
      <Field label={t('gp.status')}>
        <Select
          className="w-full"
          value={game.status ?? 'none'}
          onChange={(v) => void patch(game.id, { status: v === 'none' ? null : (v as GameStatus) })}
          options={[{ value: 'none', label: t('gp.noStatus') }, ...STATUSES.map((s) => ({ value: s, label: t(`gp.st.${s}`) }))]}
        />
      </Field>
      <div>
        <div className="mb-1.5 text-[13px] font-medium text-fg-2">{t('gp.rating')}</div>
        <div className="flex items-center gap-0.5" onMouseLeave={() => setHover(null)}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              aria-label={String(n)}
              onMouseEnter={() => setHover(n)}
              onClick={() => void patch(game.id, { rating: n === rating ? null : n })}
              className={cls('rounded p-0.5', (hover ?? rating) >= n ? 'text-warning' : 'text-fg-3 hover:text-fg-2')}
            >
              <Star size={16} fill={(hover ?? rating) >= n ? 'currentColor' : 'none'} />
            </button>
          ))}
          <span className="t-small tabular ml-2 text-fg-2">{rating ? `${rating}/10` : '—'}</span>
        </div>
      </div>
      <Field label={t('gp.notes')}>
        <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (game.notes ?? '') && void patch(game.id, { notes: notes.trim() || null })} placeholder={t('gp.notesPlaceholder')} />
      </Field>
      {ach && ach.total > 0 && (
        <button onClick={() => go('gameAchievements', { id: game.id })} className="block w-full rounded-[10px] border border-line p-3 text-left hover:bg-hover">
          <div className="mb-1.5 flex items-center justify-between text-[13px]">
            <span className="flex items-center gap-1.5 font-medium">
              <Trophy size={14} className="text-warning" />
              {t('ach2.title')}
            </span>
            <span className="tabular text-fg-2">
              {ach.unlocked}/{ach.total}
            </span>
          </div>
          <Progress value={ach.unlocked} max={ach.total} tone={ach.unlocked === ach.total ? 'success' : 'accent'} />
        </button>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" icon={<Swords size={14} />} onClick={() => go('challenges', { gameId: game.id })}>
          {t('gp.createChallenge')}
        </Button>
        {game.steamAppid && (
          <Button size="sm" variant="ghost" icon={<Trophy size={14} />} onClick={() => go('gameAchievements', { id: game.id })}>
            {t('gp.viewAchievements')}
          </Button>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="flex items-center gap-2 text-[13px]">
          <EyeOff size={14} className="text-fg-3" />
          {t('gp.hide')}
        </span>
        <Toggle checked={!!game.hidden} onChange={(v) => void patch(game.id, { hidden: v })} />
      </div>
      <Field label={t('gp.process')} hint={t('gp.processHint')}>
        <Input value={proc} onChange={(e) => setProc(e.target.value)} onBlur={() => proc !== (game.processName ?? '') && void patch(game.id, { processName: proc.trim() || null })} placeholder="game.exe" />
      </Field>
    </Card>
  );
}
