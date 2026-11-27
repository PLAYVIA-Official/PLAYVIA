import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { motion, AnimatePresence } from 'motion/react';
import { Clock3, Dices, Disc3, Gift, Swords, Target, Zap, GalleryHorizontalEnd, type LucideIcon } from 'lucide-react';
import { useT } from '@/i18n';
import { useSettings, type RouletteMode } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { useProgress } from '@/store/progress';
import { useApp } from '@/store/app';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState } from '@/ui/Feedback';
import { Cover } from '@/ui/GameArt';
import { Segmented } from '@/ui/Controls';
import { CaseStrip, type StripHandle } from '@/features/roulette/CaseStrip';
import { Wheel, type WheelHandle } from '@/features/roulette/Wheel';
import { RouletteFilters } from '@/features/roulette/Filters';
import { ResultModal, type RouletteResult } from '@/features/roulette/ResultModal';
import { buildStrip, pickWinner, shuffle, wheelSegments, easeOut } from '@/features/roulette/engine';
import { generate, profileFor } from '@/features/challenges/generator';
import { categoryParams, listGames, useRawgKey } from '@/lib/rawg';
import { useSettings as useSettingsStore } from '@/store/settings';
import { useRoulettePool } from '@/lib/hooks';
import { sound } from '@/lib/sound';
import { cls } from '@/lib/format';
import type { Game } from '@/lib/types';

/** Games skipped "this time" — kept for the app session only. */
const useTemp = create<{ temp: Set<string>; add: (id: string) => void; clear: () => void }>((set, get) => ({
  temp: new Set(),
  add: (id) => set({ temp: new Set([...get().temp, id]) }),
  clear: () => set({ temp: new Set() }),
}));

const MODES: { id: RouletteMode; icon: LucideIcon }[] = [
  { id: 'classic', icon: GalleryHorizontalEnd },
  { id: 'wheel', icon: Disc3 },
  { id: 'quick', icon: Zap },
  { id: 'battle', icon: Swords },
  { id: 'time', icon: Clock3 },
  { id: 'surprise', icon: Gift },
  { id: 'gamechallenge', icon: Target },
];

/** Пул из глобального каталога: игры, которых может не быть в библиотеке. */
async function loadCatalogPool(): Promise<Game[]> {
  const res = await listGames(categoryParams('popular'), 1 + Math.floor(Math.random() * 10), 40);
  return res.results.map((r) => ({
    id: `rawg:${r.id}`,
    name: r.name,
    platform: 'manual',
    sourceId: String(r.id),
    installed: false,
    genres: r.genres.map((g) => g.name),
    tags: [],
    favorite: false,
    rouletteExcluded: false,
    addedAt: 0,
    platformPlaytime: 0,
    metaStatus: 'ok',
    userEdited: false,
    heroUrl: r.background_image,
    rawgId: r.id,
    releaseYear: r.released ? Number(r.released.slice(0, 4)) : null,
  }));
}

const STRIP_LEN = { 1: 45, 2: 70, 3: 110 } as Record<number, number>;

function Battle({ pool, onWinner }: { pool: Game[]; onWinner: (g: Game) => void }) {
  const { t } = useT();
  const sizes = [4, 8, 16].filter((n) => n <= pool.length);
  const [size, setSize] = useState(sizes[sizes.length - 1] ?? 2);
  const [round, setRound] = useState<Game[] | null>(null);
  const [winners, setWinners] = useState<Game[]>([]);
  const [pair, setPair] = useState(0);
  const total = Math.log2(size);
  const roundNo = round ? total - Math.log2(round.length) + 1 : 0;

  const start = () => {
    sound.play('whoosh');
    setRound(shuffle(pool).slice(0, size));
    setWinners([]);
    setPair(0);
  };
  const pick = (g: Game) => {
    sound.play('click');
    const w = [...winners, g];
    if (!round) return;
    if (pair + 1 >= round.length / 2) {
      if (w.length === 1) {
        setRound(null);
        onWinner(w[0]);
        return;
      }
      setRound(w);
      setWinners([]);
      setPair(0);
    } else {
      setWinners(w);
      setPair(pair + 1);
    }
  };

  if (pool.length < 2) return <p className="text-fg-2">{t('roulette.notEnough')}</p>;
  if (!round)
    return (
      <div className="flex flex-col items-center gap-5 py-10">
        <div className="flex items-center gap-3">
          <span className="text-fg-2">{t('roulette.battleSize')}</span>
          <Segmented value={String(size)} onChange={(v) => setSize(Number(v))} options={(sizes.length ? sizes : [2]).map((n) => ({ value: String(n), label: String(n) }))} />
        </div>
        <Button variant="primary" size="lg" icon={<Swords size={18} />} onClick={start}>
          {t('roulette.battleStart')}
        </Button>
      </div>
    );
  const a = round[pair * 2];
  const b = round[pair * 2 + 1];
  return (
    <div className="flex flex-col items-center py-4">
      <div className="t-label mb-1">{t('roulette.battleRound', { n: roundNo, total })}</div>
      <div className="t-h mb-6">{t('roulette.battlePick')}</div>
      <AnimatePresence mode="wait">
        <motion.div key={`${roundNo}-${pair}`} className="flex items-center gap-8" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
          {[a, b].map((g, i) => (
            <div key={g.id} className="contents">
              {i === 1 && <div className="t-title text-fg-3">{t('roulette.vs')}</div>}
              <button onClick={() => pick(g)} className="group w-[190px] text-left">
                <div className="ease transition-transform group-hover:-translate-y-1">
                  <Cover game={g} className="group-hover:shadow-[0_0_0_2px_var(--accent),0_20px_40px_-10px_rgb(0_0_0/0.6)]" />
                </div>
                <div className="mt-3 truncate text-center font-medium">{g.name}</div>
              </button>
            </div>
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function RoulettePage() {
  const { t } = useT();
  const s = useSettings((x) => x.roulette);
  const set = useSettings((x) => x.set);
  const { temp, add, clear } = useTemp();
  const libraryPool = useRoulettePool(temp);
  const source = useSettingsStore((x) => x.roulette.filters.source);
  const rawgKey = useRawgKey();
  const [catalogPool, setCatalogPool] = useState<Game[]>([]);
  useEffect(() => {
    if (source !== 'catalog' || !rawgKey) return;
    loadCatalogPool()
      .then(setCatalogPool)
      .catch(() => setCatalogPool([]));
  }, [source, rawgKey]);
  const pool = source === 'catalog' ? catalogPool.filter((g) => !temp.has(g.id)) : libraryPool;
  const history = useLibrary((x) => x.history);
  const spinSignal = useApp((x) => x.spinSignal);
  const [mode, setMode] = useState<RouletteMode>(s.mode);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<RouletteResult | null>(null);
  const [quick, setQuick] = useState<Game | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const strip = useRef<StripHandle>(null);
  const wheel = useRef<WheelHandle>(null);
  const spinRef = useRef<() => void>(() => undefined);

  const idle = useMemo(() => (pool.length ? buildStrip(pool, pool[0], Math.random, 14, 7) : []), [pool.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const idleWheel = useMemo(() => (pool.length ? wheelSegments(pool, pool[0], Math.random, 12) : []), [pool.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const years = useMemo(() => [...new Set(pool.map((g) => g.releaseYear).filter((y): y is number => !!y))].sort((a, b) => a - b), [pool]);

  const recent = () =>
    history
      .filter((h) => h.kind === 'roulette' && h.gameId)
      .slice(0, s.excludeRecent)
      .map((h) => h.gameId!);

  const finish = async (g: Game, withChallenge = false) => {
    sound.play('win');
    if (!g.id.startsWith('rawg:')) await useLibrary.getState().addHistory('roulette', g.id, { mode });
    // Челлендж генерируется только после того, как определена конкретная игра
    const challenge = withChallenge
      ? generate(profileFor({ name: g.name, genres: g.genres, tags: g.tags }), {
          mode: null,
          diff: 'random',
          count: 1,
          maxMinutes: null,
          play: 'any',
          cats: [],
          kind: 'single',
          recent: [],
          gameKey: g.id,
        })[0] ?? null
      : null;
    setTimeout(() => setResult({ game: g, challenge }), 350);
  };

  const spin = async () => {
    if (spinning) {
      strip.current?.skip();
      wheel.current?.skip();
      return;
    }
    if (mode === 'battle' || !pool.length) return;
    const winner = pickWinner(pool, recent());
    if (!winner) return;
    setSpinning(true);
    setResult(null);
    sound.play('whoosh');
    const dur = s.duration * 1000;
    try {
      if (mode === 'classic' || mode === 'surprise' || mode === 'gamechallenge') {
        const len = STRIP_LEN[s.speed] ?? 70;
        const items = buildStrip(pool, winner, Math.random, len, len - 8);
        await strip.current!.spin(items, len - 8, dur);
        await finish(winner, mode === 'surprise' || mode === 'gamechallenge');
      } else if (mode === 'wheel') {
        const segs = wheelSegments(pool, winner, Math.random, 12);
        await wheel.current!.spin(segs, segs.indexOf(winner), dur);
        useProgress.getState().bump('wheelSpins');
        await finish(winner);
      } else if (mode === 'quick') {
        const frames = 9;
        for (let i = 0; i < frames; i++) {
          setQuick(pool[Math.floor(Math.random() * pool.length)]);
          sound.play('tick');
          await new Promise((r) => setTimeout(r, 40 + i * i * 6));
        }
        setQuick(winner);
        useProgress.getState().bump('quickPicks');
        await finish(winner);
      } else if (mode === 'time') {
        let target: Game = winner;
        if (years.length) {
          const y = years[Math.floor(Math.random() * years.length)];
          const t0 = performance.now();
          const total = Math.min(dur, 3500);
          let last = -1;
          await new Promise<void>((res) => {
            const frame = (now: number) => {
              const p = Math.min(1, (now - t0) / total);
              const span = years[years.length - 1] - years[0] + 1;
              const v = years[0] + Math.floor((easeOut(p, 3) * span * 6 + (y - years[0])) % span);
              const shown = p >= 1 ? y : v;
              if (shown !== last) {
                sound.play('tick');
                last = shown;
                setYear(shown);
              }
              if (p >= 1) return res();
              requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
          });
          const ofYear = pool.filter((g) => g.releaseYear === y);
          target = pickWinner(ofYear, recent()) ?? winner;
        } else {
          const forgotten = [...pool].sort((a, b) => (a.lastPlayed ?? 0) - (b.lastPlayed ?? 0)).slice(0, Math.max(5, Math.ceil(pool.length / 5)));
          target = pickWinner(forgotten, recent()) ?? winner;
          setQuick(target);
        }
        useProgress.getState().bump('timeMachine');
        await finish(target);
      }
    } finally {
      setSpinning(false);
    }
  };
  spinRef.current = () => void spin();

  // Hotkey / home button "spin" — also handled when the page mounts after the request.
  useEffect(() => {
    if (!useApp.getState().pendingSpin) return;
    useApp.getState().set({ pendingSpin: false });
    const id = setTimeout(() => spinRef.current(), 250);
    return () => clearTimeout(id);
  }, [spinSignal]);

  return (
    <Page wide>
      <PageHeader title={t('roulette.title')} subtitle={t('roulette.subtitle')} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {/* modes */}
          <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:grid-cols-7">
            {MODES.map(({ id, icon: Icon }) => (
              <button
                key={id}
                disabled={spinning}
                onClick={() => {
                  sound.play('click');
                  setMode(id);
                  setQuick(null);
                  setYear(null);
                  set({ roulette: { mode: id } });
                }}
                className={cls(
                  'ease flex min-w-0 flex-col items-start gap-1 rounded-[12px] border p-3 text-left transition-colors disabled:opacity-50',
                  mode === id ? 'border-[var(--accent-line)] bg-accent-soft' : 'border-line bg-panel hover:bg-hover',
                )}
              >
                <Icon size={20} className={mode === id ? 'text-accent-2' : 'text-fg-2'} />
                <span className="w-full text-sm font-semibold leading-tight break-words">{t(`roulette.modes.${id}`)}</span>
                <span className="t-small line-clamp-2 text-fg-3">{t(`roulette.modeHint.${id}`)}</span>
              </button>
            ))}
          </div>

          {pool.length === 0 ? (
            <Card>
              <EmptyState icon={<Dices size={26} />} title={t('roulette.noGames')} text={t('roulette.noGamesHint')} />
            </Card>
          ) : (
            <Card className="p-6">
              {(mode === 'classic' || mode === 'surprise' || mode === 'gamechallenge') && <CaseStrip ref={strip} idle={idle} highlight />}
              {mode === 'wheel' && <Wheel ref={wheel} segments={idleWheel} />}
              {mode === 'quick' && (
                <div className="flex justify-center py-2">
                  <div className="w-[200px]">{quick ? <Cover game={quick} className="shadow-[0_0_0_2px_var(--accent)]" /> : <div className="flex aspect-[2/3] items-center justify-center rounded-[10px] border border-dashed border-line text-fg-3"><Zap size={40} /></div>}</div>
                </div>
              )}
              {mode === 'time' && (
                <div className="flex flex-col items-center py-8">
                  <div className="t-label mb-2">{t('roulette.timeEra')}</div>
                  <div className="tabular text-[88px] leading-none font-bold tracking-tight text-fg">{year ?? (years.length ? `${years[0]}–${years[years.length - 1]}` : '????')}</div>
                  {!years.length && <p className="mt-4 max-w-md text-center text-fg-3">{t('roulette.timeNoData')}</p>}
                  {quick && !years.length && <div className="mt-6 w-[140px]"><Cover game={quick} /></div>}
                </div>
              )}
              {mode === 'battle' && <Battle pool={pool} onWinner={(g) => { useProgress.getState().bump('battles'); void finish(g); }} />}

              {mode !== 'battle' && (
                <div className="mt-6 flex flex-col items-center gap-2">
                  <Button variant="primary" size="lg" className="min-w-[220px]" icon={<Dices size={20} />} onClick={() => void spin()}>
                    {spinning ? t('roulette.spinning') : t('roulette.spin')}
                  </Button>
                  <span className="t-small h-4 text-fg-3">{spinning ? t('roulette.stopOnSpin') : t('roulette.pool', { n: pool.length })}</span>
                </div>
              )}
            </Card>
          )}
        </div>
        <Card className="h-fit p-5">
          <RouletteFilters count={pool.length} temp={temp.size} onClearTemp={clear} />
        </Card>
      </div>
      <ResultModal
        result={result}
        onClose={() => setResult(null)}
        onAgain={() => {
          setResult(null);
          setTimeout(() => spinRef.current(), 250);
        }}
        onSkipOnce={add}
      />
    </Page>
  );
}
