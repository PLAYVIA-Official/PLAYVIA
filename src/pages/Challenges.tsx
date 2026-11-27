import { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Check, Clock3, Flag, Info, Play, Plus, RefreshCw, Share2, SkipForward, Sparkles, Swords, Trash2, Users } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { useRouter } from '@/store/router';
import { toast } from '@/store/ui';
import { useProgress, levelOf, xpOf, LEVEL_XP, type Challenge } from '@/store/progress';
import { DIFFS, XP, generate, profileFor, type GenKind } from '@/features/challenges/generator';
import type { Cat, Diff, Play as PlayKind } from '@/features/challenges/kb';
import { ChallengeIcon } from '@/features/challenges/ChallengeIcon';
import { Page } from '@/ui/Page';
import { Button, IconButton } from '@/ui/Button';
import { Badge, Card, EmptyState, Progress } from '@/ui/Feedback';
import { Chip, Field, Input, Segmented, Select, Tabs } from '@/ui/Controls';
import { GameLogo, Hero } from '@/ui/GameArt';
import { Tooltip } from '@/ui/Overlays';
import { cls } from '@/lib/format';
import { useProgressTicker } from '@/lib/useNow';

const DIFF_COLOR: Record<Diff, string> = { easy: 'var(--success)', normal: '#3B82F6', hard: 'var(--accent)', extreme: 'var(--danger)' };
const KINDS: GenKind[] = ['single', 'series', 'escalating', 'timed', 'daily', 'weekly', 'friends', 'endless'];
const CATS: Cat[] = ['exploration', 'survival', 'building', 'combat', 'speed', 'collecting', 'progression', 'team', 'creative', 'restriction'];

function fmtClock(sec: number) {
  const s = Math.max(0, Math.floor(Math.abs(sec)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(r).padStart(2, '0')}`;
}

function Timer({ c }: { c: Challenge }) {
  const { t } = useT();
  const now = useProgressTicker(c.status === 'active');
  if (c.status !== 'active' || !c.startedAt) return null;
  const elapsed = now - c.startedAt;
  const limit = c.minutes * 60;
  const timed = c.kind === 'timed';
  const left = limit - elapsed;
  return (
    <div className="mt-3">
      <div className="mb-1 flex items-center justify-between text-[12px]">
        <span className={cls('tabular flex items-center gap-1.5 font-semibold', timed && left < 0 ? 'text-danger' : 'text-fg')}>
          <Clock3 size={13} />
          {timed ? (left >= 0 ? t('ch.left', { t: fmtClock(left) }) : t('ch.overdue', { t: fmtClock(-left) })) : fmtClock(elapsed)}
        </span>
        <span className="text-fg-3">{t('ch.minutes', { n: c.minutes })}</span>
      </div>
      <Progress value={Math.min(elapsed, limit)} max={limit} />
    </div>
  );
}

function ChallengeCard({ c, onReplace, locked }: { c: Challenge; onReplace: (c: Challenge) => void; locked?: boolean }) {
  const { t, l } = useT();
  const p = useProgress();
  const share = async () => {
    const text = t('ch.shareText', { game: c.gameName ?? t('ch.anyGame'), title: l(c.title), desc: l(c.desc) });
    await navigator.clipboard.writeText(text);
    useProgress.getState().bump('shares');
    toast({ kind: 'success', title: t('ch.shared') });
  };
  const done = c.status === 'done';
  const skipped = c.status === 'skipped';
  return (
    <Card className={cls('relative overflow-hidden', (done || skipped) && 'opacity-70', locked && 'opacity-50')}>
      <div className="absolute inset-y-0 left-0 w-[3px]" style={{ background: DIFF_COLOR[c.diff] }} />
      <div className="flex gap-4 p-4 pl-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px]" style={{ background: `color-mix(in oklab, ${DIFF_COLOR[c.diff]} 14%, transparent)`, color: DIFF_COLOR[c.diff] }}>
          <ChallengeIcon name={c.icon} size={21} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className={cls('text-[15px] font-semibold', done && 'line-through decoration-fg-3')}>{l(c.title)}</h3>
            {c.generic && (
              <Tooltip text={t('ch.genericHint')}>
                <Badge tone="warning">{t('ch.generic')}</Badge>
              </Tooltip>
            )}
          </div>
          {l(c.desc) && <p className="mt-1 text-fg-2">{l(c.desc)}</p>}
          <div className="t-small mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-fg-3">
            <span style={{ color: DIFF_COLOR[c.diff] }} className="font-medium">
              {t(`ch.diff.${c.diff}`)} · {XP[c.diff]} XP
            </span>
            <span className="flex items-center gap-1">
              <Clock3 size={12} />
              {t('ch.minutes', { n: c.minutes })}
            </span>
            {c.modeName && <span>{l(c.modeName)}</span>}
            {c.play === 'coop' && (
              <span className="flex items-center gap-1">
                <Users size={12} />
                {t('ch.play.coop')}
              </span>
            )}
            <span>{t(`ch.cat.${c.cat}`)}</span>
            {c.gameName && <span className="truncate">{c.gameName}</span>}
          </div>
          {c.cond.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-[13px] text-fg-2">
              {c.cond.map((x, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-fg-3" />
                  {l(x)}
                </li>
              ))}
            </ul>
          )}
          <Timer c={c} />
          {!locked && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {c.status === 'new' && (
                <Button size="sm" variant="primary" icon={<Play size={14} fill="currentColor" />} onClick={() => p.start(c.id)}>
                  {t('ch.start')}
                </Button>
              )}
              {(c.status === 'new' || c.status === 'active') && (
                <>
                  <Button size="sm" variant={c.status === 'active' ? 'primary' : 'secondary'} icon={<Check size={14} />} onClick={() => p.complete(c.id)}>
                    {t('ch.done')}
                  </Button>
                  <Button size="sm" variant="ghost" icon={<SkipForward size={14} />} onClick={() => p.skip(c.id)}>
                    {t('ch.skip')}
                  </Button>
                  {c.taskId && (
                    <Button size="sm" variant="ghost" icon={<RefreshCw size={14} />} onClick={() => onReplace(c)}>
                      {t('ch.replace')}
                    </Button>
                  )}
                </>
              )}
              <div className="ml-auto flex gap-0.5">
                <IconButton size="sm" label={c.saved ? t('ch.unsave') : t('ch.save')} active={c.saved} onClick={() => p.patchChallenge(c.id, { saved: !c.saved })}>
                  {c.saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                </IconButton>
                <IconButton size="sm" label={t('ch.share')} onClick={share}>
                  <Share2 size={15} />
                </IconButton>
                {(done || skipped) && (
                  <IconButton size="sm" label={t('common.delete')} onClick={() => p.remove(c.id)}>
                    <Trash2 size={15} />
                  </IconButton>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function ChallengesPage() {
  const { t, l } = useT();
  const routeGame = useRouter((s) => s.route.params?.gameId);
  const games = useLibrary((s) => s.games);
  const challenges = useProgress((s) => s.challenges);
  const p = useProgress();
  const settings = useSettings((s) => s.challenges);
  const [gameId, setGameId] = useState<string>(routeGame ?? 'any');
  const [mode, setMode] = useState<string>('any');
  const [diff, setDiff] = useState<Diff | 'random'>(settings.difficulty === 'random' ? 'random' : settings.difficulty);
  const [count, setCount] = useState(3);
  const [maxMin, setMaxMin] = useState<number>(0);
  const [play, setPlay] = useState<PlayKind>('any');
  const [cats, setCats] = useState<Cat[]>([]);
  const [kind, setKind] = useState<GenKind>('series');
  const [custom, setCustom] = useState('');
  const [tab, setTab] = useState<'active' | 'saved' | 'history'>('active');

  useEffect(() => {
    if (routeGame) setGameId(routeGame);
  }, [routeGame]);

  const sorted = useMemo(() => games.filter((g) => !g.hidden).sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0) || a.name.localeCompare(b.name)), [games]);
  const routeTitle = useRouter((s) => s.route.params?.title);
  const routeGenres = useRouter((s) => s.route.params?.genres);
  const game = games.find((g) => g.id === gameId);
  const external = !game && gameId === 'any' && routeTitle ? { name: routeTitle, genres: routeGenres?.split('|') ?? [] } : null;
  const profile = useMemo(() => profileFor(game ? { name: game.name, genres: game.genres, tags: game.tags } : external), [game, routeTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  const gameName = game?.name ?? external?.name ?? null;
  useEffect(() => {
    setMode('any');
    setCats([]);
  }, [gameId]);

  const xp = xpOf(challenges);
  const active = challenges.filter((c) => c.status === 'new' || c.status === 'active');
  const saved = challenges.filter((c) => c.saved);
  const history = challenges.filter((c) => c.status === 'done' || c.status === 'skipped').sort((a, b) => (b.doneAt ?? b.createdAt) - (a.doneAt ?? a.createdAt));
  const groups = useMemo(() => {
    const m = new Map<string, Challenge[]>();
    for (const c of active) m.set(c.groupId, [...(m.get(c.groupId) ?? []), c]);
    return [...m.values()].map((g) => g.sort((a, b) => a.order - b.order));
  }, [active]);

  const recent = () => challenges.slice(0, 60).map((c) => c.taskId).filter((x): x is string => !!x);

  const run = (k: GenKind = kind, opts: Partial<{ count: number }> = {}) => {
    const list = generate(profile, {
      mode: mode === 'any' ? null : mode,
      diff,
      count: opts.count ?? count,
      maxMinutes: maxMin || null,
      play,
      cats,
      kind: k,
      recent: settings.avoidRepeats ? recent() : [],
      gameKey: game?.id ?? 'any',
    });
    if (!list.length) return toast({ kind: 'error', title: t('ch.noMatch') });
    if ((k === 'daily' || k === 'weekly') && challenges.some((c) => c.kind === k && c.taskId === list[0].taskId && c.gameId === (game?.id ?? null) && Date.now() / 1000 - c.createdAt < (k === 'daily' ? 86400 : 7 * 86400))) {
      return toast({ kind: 'info', title: t('ch.alreadyIssued') });
    }
    p.addGenerated(list, { kind: k, gameId: game?.id ?? null, gameName });
    setTab('active');
  };

  const replace = (c: Challenge) => {
    const g = games.find((x) => x.id === c.gameId);
    const pr = profileFor(g ? { name: g.name, genres: g.genres, tags: g.tags } : null);
    const next = generate(pr, { mode: c.mode, diff: c.diff, count: 1, maxMinutes: null, play: c.play, cats: [], kind: 'single', recent: [...recent(), c.taskId ?? ''], gameKey: g?.id ?? 'any' });
    if (next[0] && next[0].taskId !== c.taskId) p.replace(c.id, next[0]);
    else toast({ kind: 'info', title: t('ch.noAlternative') });
  };

  // «Бесконечный» режим: новое задание после выполнения предыдущего
  useEffect(() => {
    const last = challenges.find((c) => c.kind === 'endless');
    if (!last || last.status !== 'done') return;
    if (challenges.some((c) => c.kind === 'endless' && (c.status === 'new' || c.status === 'active'))) return;
    const g = games.find((x) => x.id === last.gameId);
    const pr = profileFor(g ? { name: g.name, genres: g.genres, tags: g.tags } : null);
    const next = generate(pr, { mode: last.mode, diff: 'random', count: 1, maxMinutes: null, play: last.play, cats: [], kind: 'endless', recent: recent(), gameKey: g?.id ?? 'any' });
    if (next.length) p.addGenerated(next, { kind: 'endless', gameId: last.gameId, gameName: last.gameName });
  }, [challenges]); // eslint-disable-line react-hooks/exhaustive-deps

  const f = profile.features;
  const featureChips = [f.building && t('ch.feat.building'), f.vehicles && t('ch.feat.vehicles'), f.coop && t('ch.feat.coop'), f.pvp && t('ch.feat.pvp'), f.bosses && t('ch.feat.bosses'), f.crafting && t('ch.feat.crafting')].filter(Boolean) as string[];

  return (
    <div>
      {/* Баннер выбранной игры */}
      <div className="relative h-[240px] overflow-hidden border-b border-line">
        {game ? <Hero game={game} /> : <div className="absolute inset-0" style={{ background: 'linear-gradient(120deg, color-mix(in oklab, var(--accent) 30%, var(--panel)), var(--bg))' }} />}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[color-mix(in_oklab,var(--bg)_55%,transparent)] to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[1440px] items-end justify-between gap-6 px-6 pb-5">
          <div className="min-w-0">
            <div className="t-label mb-2 !text-white/70">{t('ch.title')}</div>
            {game ? <GameLogo game={game} className="max-h-[90px] max-w-[380px]" textClass="t-title" /> : <h1 className="t-title text-white">{gameName ?? t('ch.anyGame')}</h1>}
          </div>
          <div className="glass hidden shrink-0 rounded-[12px] border border-white/10 bg-black/35 px-4 py-3 text-white md:block">
            <div className="text-[11px] tracking-wide text-white/60 uppercase">{t('ch.level', { n: levelOf(xp) })}</div>
            <div className="tabular text-[20px] font-semibold">{xp} XP</div>
            <Progress value={xp % LEVEL_XP} max={LEVEL_XP} className="mt-1.5 w-40 !bg-white/15" />
          </div>
        </div>
      </div>

      <Page wide className="!pt-5">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
          {/* Настройки генерации */}
          <div className="space-y-4">
            <Card className="space-y-4 p-5">
              <Field label={t('ch.game')}>
                <Select className="w-full" value={gameId} onChange={setGameId} options={[{ value: 'any', label: t('ch.anyGame') }, ...sorted.map((g) => ({ value: g.id, label: g.name }))]} />
              </Field>

              <div className="rounded-[10px] border border-line bg-bg p-3">
                <div className="mb-1.5 flex items-center gap-2 text-[13px] font-medium">
                  <Info size={14} className="text-fg-3" />
                  {profile.generic ? t('ch.profileGeneric') : t('ch.profileKnown')}
                </div>
                <div className="t-small space-y-1 text-fg-2">
                  {profile.genre && (
                    <div>
                      {t('ch.genre')}: {l(profile.genre)}
                    </div>
                  )}
                  {profile.modes.length > 0 && (
                    <div>
                      {t('ch.modes')}: {profile.modes.map((m) => l(m.name)).join(', ')}
                    </div>
                  )}
                  {featureChips.length > 0 && <div className="flex flex-wrap gap-1 pt-1">{featureChips.map((x) => <Badge key={x}>{x}</Badge>)}</div>}
                  {profile.generic && <p className="text-fg-3">{t('ch.genericExplain')}</p>}
                </div>
              </div>

              {profile.modes.length > 1 && (
                <Field label={t('ch.mode')}>
                  <Select className="w-full" value={mode} onChange={setMode} options={[{ value: 'any', label: t('ch.anyMode') }, ...profile.modes.map((m) => ({ value: m.id, label: l(m.name) }))]} />
                </Field>
              )}

              <Field label={t('ch.kindLabel')}>
                <Select className="w-full" value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: t(`ch.kind.${k}`) }))} />
              </Field>
              <p className="t-small -mt-2 text-fg-3">{t(`ch.kindHint.${kind}`)}</p>

              <Field label={t('ch.difficulty')}>
                <Segmented size="sm" value={diff} onChange={setDiff} options={[...DIFFS, 'random' as const].map((d) => ({ value: d, label: t(`ch.diff.${d}`) }))} />
              </Field>

              {(kind === 'series' || kind === 'escalating' || kind === 'single' || kind === 'friends') && (
                <Field label={t('ch.count')}>
                  <Segmented size="sm" value={String(count)} onChange={(v) => setCount(Number(v))} options={['1', '3', '5', '7'].map((n) => ({ value: n, label: n }))} />
                </Field>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Field label={t('ch.duration')}>
                  <Select
                    className="w-full"
                    value={String(maxMin)}
                    onChange={(v) => setMaxMin(Number(v))}
                    options={[{ value: '0', label: t('common.any') }, ...[20, 30, 60, 120].map((n) => ({ value: String(n), label: t('ch.upTo', { n }) }))]}
                  />
                </Field>
                <Field label={t('ch.playLabel')}>
                  <Select className="w-full" value={play} onChange={setPlay} options={(['any', 'solo', 'coop'] as PlayKind[]).map((x) => ({ value: x, label: t(`ch.play.${x}`) }))} />
                </Field>
              </div>

              <div>
                <div className="mb-1.5 text-[13px] font-medium text-fg-2">{t('ch.category')}</div>
                <div className="flex flex-wrap gap-1.5">
                  {CATS.filter((c) => profile.cats.includes(c)).map((c) => (
                    <Chip key={c} active={cats.includes(c)} onClick={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}>
                      {t(`ch.cat.${c}`)}
                    </Chip>
                  ))}
                </div>
              </div>

              <Button variant="primary" size="lg" className="w-full" icon={<Sparkles size={18} />} onClick={() => run()}>
                {t('ch.create')}
              </Button>
            </Card>

            <Card className="space-y-3 p-5">
              <div className="t-h">{t('ch.custom')}</div>
              <div className="flex gap-2">
                <Input className="flex-1" value={custom} maxLength={160} onChange={(e) => setCustom(e.target.value)} placeholder={t('ch.customPlaceholder')} onKeyDown={(e) => e.key === 'Enter' && custom.trim() && (p.addCustom(custom.trim(), { gameId: game?.id ?? null, gameName, diff: diff === 'random' ? 'normal' : diff, minutes: maxMin || 30 }), setCustom(''))} />
                <IconButton
                  label={t('common.add')}
                  variant="secondary"
                  disabled={!custom.trim()}
                  onClick={() => {
                    p.addCustom(custom.trim(), { gameId: game?.id ?? null, gameName, diff: diff === 'random' ? 'normal' : diff, minutes: maxMin || 30 });
                    setCustom('');
                  }}
                >
                  <Plus size={18} />
                </IconButton>
              </div>
              <p className="t-small text-fg-3">{t('ch.manualConfirm')}</p>
            </Card>
          </div>

          {/* Задания */}
          <div className="min-w-0">
            <Tabs
              value={tab}
              onChange={setTab}
              options={[
                { value: 'active', label: `${t('ch.tabActive')} · ${active.length}` },
                { value: 'saved', label: `${t('ch.tabSaved')} · ${saved.length}` },
                { value: 'history', label: `${t('ch.tabHistory')} · ${history.length}` },
              ]}
            />
            <div className="mt-4 space-y-5">
              {tab === 'active' &&
                (groups.length === 0 ? (
                  <Card>
                    <EmptyState icon={<Swords size={26} />} title={t('ch.empty')} text={t('ch.emptyHint')} />
                  </Card>
                ) : (
                  groups.map((g) => {
                    const sequential = g[0].kind === 'series' || g[0].kind === 'escalating';
                    const all = challenges.filter((c) => c.groupId === g[0].groupId);
                    const doneN = all.filter((c) => c.status === 'done').length;
                    const firstOpen = g[0].id;
                    return (
                      <section key={g[0].groupId}>
                        <div className="mb-2 flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-[13px] font-semibold">
                              {t(`ch.kind.${g[0].kind as GenKind}`) ?? ''}
                              <span className="font-normal text-fg-3">· {g[0].gameName ?? t('ch.anyGame')}</span>
                            </div>
                            {all.length > 1 && (
                              <div className="mt-1 flex items-center gap-2">
                                <Progress value={doneN} max={all.length} className="max-w-[220px]" tone="success" />
                                <span className="t-small tabular text-fg-3">
                                  {doneN}/{all.length}
                                </span>
                              </div>
                            )}
                          </div>
                          <Button size="sm" variant="ghost" icon={<Flag size={14} />} onClick={() => p.finishGroup(g[0].groupId)}>
                            {t('ch.finish')}
                          </Button>
                        </div>
                        <div className="space-y-2.5">
                          {g.map((c) => (
                            <ChallengeCard key={c.id} c={c} onReplace={replace} locked={sequential && c.id !== firstOpen} />
                          ))}
                        </div>
                      </section>
                    );
                  })
                ))}
              {tab === 'saved' &&
                (saved.length === 0 ? (
                  <Card>
                    <EmptyState icon={<Bookmark size={26} />} title={t('ch.emptySaved')} />
                  </Card>
                ) : (
                  <div className="space-y-2.5">{saved.map((c) => <ChallengeCard key={c.id} c={c} onReplace={replace} />)}</div>
                ))}
              {tab === 'history' &&
                (history.length === 0 ? (
                  <Card>
                    <EmptyState icon={<Check size={26} />} title={t('ch.emptyHistory')} />
                  </Card>
                ) : (
                  <div className="space-y-2.5">{history.slice(0, 100).map((c) => <ChallengeCard key={c.id} c={c} onReplace={replace} />)}</div>
                ))}
            </div>
          </div>
        </div>
      </Page>
    </div>
  );
}
