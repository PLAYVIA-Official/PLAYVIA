import { create } from 'zustand';
import { api } from '@/lib/api';
import { ACHIEVEMENTS, type Counters } from '@/features/achievements/defs';
import { XP, type GenKind, type Generated } from '@/features/challenges/generator';
import type { Cat, Diff, Play } from '@/features/challenges/kb';
import type { Localized } from '@/i18n';
import { tt, currentLang } from '@/i18n';
import { useLibrary } from './library';
import { toast, useUi } from './ui';
import { useSettings } from './settings';
import { sound } from '@/lib/sound';

export type ChallengeStatus = 'new' | 'active' | 'done' | 'skipped';

export interface Challenge {
  id: string;
  groupId: string;
  kind: GenKind | 'custom';
  gameId: string | null;
  gameName: string | null;
  taskId: string | null;
  generic: boolean;
  title: Localized;
  desc: Localized;
  cond: Localized[];
  cat: Cat;
  diff: Diff;
  minutes: number;
  mode: string | null;
  modeName: Localized | null;
  play: Play;
  icon: string;
  status: ChallengeStatus;
  saved: boolean;
  createdAt: number;
  startedAt: number | null;
  doneAt: number | null;
  /** Порядок в серии; следующее задание открывается после выполнения предыдущего. */
  order: number;
}

interface ProgressStore {
  unlocked: Record<string, number>;
  counters: Counters;
  challenges: Challenge[];
  hydrate: () => Promise<void>;
  bump: (k: keyof Counters, n?: number) => void;
  evaluate: () => void;
  addGenerated: (list: Generated[], meta: { kind: GenKind; gameId: string | null; gameName: string | null }) => Challenge[];
  addCustom: (text: string, meta: { gameId: string | null; gameName: string | null; diff: Diff; minutes: number }) => void;
  patchChallenge: (id: string, patch: Partial<Challenge>) => void;
  start: (id: string) => void;
  complete: (id: string) => void;
  skip: (id: string) => void;
  remove: (id: string) => void;
  replace: (id: string, next: Generated) => void;
  finishGroup: (groupId: string) => void;
}

const DEFAULT_COUNTERS: Counters = { wheelSpins: 0, quickPicks: 0, battles: 0, timeMachine: 0, shares: 0, roomSpins: 0 };
const now = () => Math.floor(Date.now() / 1000);

export const xpOf = (cs: Challenge[]) => cs.filter((c) => c.status === 'done').reduce((a, c) => a + XP[c.diff], 0);
export const LEVEL_XP = 250;
export const levelOf = (xp: number) => Math.floor(xp / LEVEL_XP) + 1;

/** Converts records saved by version 1.0 (text + medium/insane). */
function migrate(raw: unknown[]): Challenge[] {
  return raw.map((r) => {
    const c = r as Record<string, unknown>;
    if (c.status) return c as unknown as Challenge;
    const diffMap: Record<string, Diff> = { easy: 'easy', medium: 'normal', hard: 'hard', insane: 'extreme' };
    const text = (c.text as Localized) ?? { ru: '', en: '' };
    return {
      id: String(c.id),
      groupId: String(c.id),
      kind: c.custom ? 'custom' : 'single',
      gameId: (c.gameId as string) ?? null,
      gameName: null,
      taskId: null,
      generic: true,
      title: text,
      desc: { ru: '', en: '' },
      cond: [],
      cat: 'restriction',
      diff: diffMap[String(c.diff)] ?? 'normal',
      minutes: 30,
      mode: null,
      modeName: null,
      play: 'any',
      icon: 'Swords',
      status: c.doneAt ? 'done' : 'new',
      saved: false,
      createdAt: Number(c.createdAt ?? now()),
      startedAt: null,
      doneAt: (c.doneAt as number) ?? null,
      order: 0,
    } satisfies Challenge;
  });
}

let evalTimer: ReturnType<typeof setTimeout> | undefined;
let ready = false;

async function notifyWindows(title: string, body: string) {
  if (!useSettings.getState().notifications || !useUi.getState().appHidden) return;
  try {
    const n = await import('@tauri-apps/plugin-notification');
    let ok = await n.isPermissionGranted();
    if (!ok) ok = (await n.requestPermission()) === 'granted';
    if (ok) n.sendNotification({ title, body });
  } catch {
    /* notifications are optional */
  }
}
export { notifyWindows };

function persist(list: Challenge[]) {
  void api.kvSet('challenges', list);
}

export const useProgress = create<ProgressStore>((set, get) => ({
  unlocked: {},
  counters: { ...DEFAULT_COUNTERS },
  challenges: [],

  hydrate: async () => {
    const [unlocked, counters, challenges] = await Promise.all([
      api.kvGet<Record<string, number>>('achievements', {}),
      api.kvGet<Counters>('counters', DEFAULT_COUNTERS),
      api.kvGet<unknown[]>('challenges', []),
    ]);
    set({ unlocked, counters: { ...DEFAULT_COUNTERS, ...counters }, challenges: migrate(challenges) });
    ready = true;
  },

  bump: (k, n = 1) => {
    const counters = { ...get().counters, [k]: get().counters[k] + n };
    set({ counters });
    void api.kvSet('counters', counters);
    get().evaluate();
  },

  evaluate: () => {
    clearTimeout(evalTimer);
    evalTimer = setTimeout(() => {
      if (!ready) return;
      const lib = useLibrary.getState();
      if (!lib.loaded) return;
      const unlocked = { ...get().unlocked };
      const ctxBase = {
        games: lib.games,
        sessions: lib.sessions,
        history: lib.history,
        collections: lib.collections,
        counters: get().counters,
        challengesDone: get().challenges.filter((c) => c.status === 'done').length,
      };
      const fresh: string[] = [];
      for (let pass = 0; pass < 2; pass++) {
        for (const a of ACHIEVEMENTS) {
          if (unlocked[a.id]) continue;
          const unlockedCount = Object.keys(unlocked).filter((x) => x !== 'legend').length;
          if (a.value({ ...ctxBase, unlockedCount }) >= a.target) {
            unlocked[a.id] = now();
            fresh.push(a.id);
          }
        }
      }
      if (!fresh.length) return;
      set({ unlocked });
      void api.kvSet('achievements', unlocked);
      const lang = currentLang();
      fresh.forEach((id, i) => {
        const a = ACHIEVEMENTS.find((x) => x.id === id)!;
        void api.historyAdd('achievement', null, { id, name: a.name[lang] });
        setTimeout(() => {
          sound.play('achievement');
          toast({ kind: 'achievement', title: tt('toast.achievement'), text: a.name[lang], icon: a.icon });
          void notifyWindows(tt('toast.achievement'), a.name[lang]);
        }, i * 900);
      });
      setTimeout(() => void useLibrary.getState().reloadHistory(), 300);
    }, 400);
  },

  addGenerated: (list, meta) => {
    const t = now();
    const groupId = `g${t}${Math.random().toString(36).slice(2, 6)}`;
    const items: Challenge[] = list.map((g, i) => ({
      id: `${groupId}-${i}`,
      groupId,
      kind: meta.kind,
      gameId: meta.gameId,
      gameName: meta.gameName,
      taskId: g.taskId,
      generic: g.generic,
      title: g.title,
      desc: g.desc,
      cond: g.cond,
      cat: g.cat,
      diff: g.diff,
      minutes: g.minutes,
      mode: g.mode,
      modeName: g.modeName,
      play: g.play,
      icon: g.icon,
      status: 'new',
      saved: false,
      createdAt: t,
      startedAt: null,
      doneAt: null,
      order: i,
    }));
    const challenges = [...items, ...get().challenges];
    set({ challenges });
    persist(challenges);
    const lang = currentLang();
    for (const c of items) void api.historyAdd('challenge_created', c.gameId, { name: c.title[lang] });
    void useLibrary.getState().reloadHistory();
    return items;
  },

  addCustom: (text, meta) => {
    const t = now();
    const id = `c${t}${Math.random().toString(36).slice(2, 6)}`;
    const c: Challenge = {
      id,
      groupId: id,
      kind: 'custom',
      gameId: meta.gameId,
      gameName: meta.gameName,
      taskId: null,
      generic: false,
      title: { ru: text, en: text },
      desc: { ru: '', en: '' },
      cond: [],
      cat: 'creative',
      diff: meta.diff,
      minutes: meta.minutes,
      mode: null,
      modeName: null,
      play: 'any',
      icon: 'PenLine',
      status: 'new',
      saved: true,
      createdAt: t,
      startedAt: null,
      doneAt: null,
      order: 0,
    };
    const challenges = [c, ...get().challenges];
    set({ challenges });
    persist(challenges);
    void api.historyAdd('challenge_created', c.gameId, { name: text });
  },

  patchChallenge: (id, patch) => {
    const challenges = get().challenges.map((c) => (c.id === id ? { ...c, ...patch } : c));
    set({ challenges });
    persist(challenges);
  },

  start: (id) => get().patchChallenge(id, { status: 'active', startedAt: now() }),

  complete: (id) => {
    get().patchChallenge(id, { status: 'done', doneAt: now() });
    const c = get().challenges.find((x) => x.id === id)!;
    const lang = currentLang();
    sound.play('win');
    toast({ kind: 'success', title: tt('challenges.done', { n: XP[c.diff] }), text: c.title[lang] });
    void api.historyAdd('challenge_done', c.gameId, { name: c.title[lang], xp: XP[c.diff] }).then(() => useLibrary.getState().reloadHistory());
    get().evaluate();
  },

  skip: (id) => get().patchChallenge(id, { status: 'skipped' }),

  remove: (id) => {
    const challenges = get().challenges.filter((c) => c.id !== id);
    set({ challenges });
    persist(challenges);
  },

  replace: (id, next) => {
    get().patchChallenge(id, {
      taskId: next.taskId,
      generic: next.generic,
      title: next.title,
      desc: next.desc,
      cond: next.cond,
      cat: next.cat,
      diff: next.diff,
      minutes: next.minutes,
      mode: next.mode,
      modeName: next.modeName,
      play: next.play,
      icon: next.icon,
      status: 'new',
      startedAt: null,
    });
  },

  finishGroup: (groupId) => {
    const challenges = get().challenges.map((c) => (c.groupId === groupId && (c.status === 'new' || c.status === 'active') ? { ...c, status: 'skipped' as const } : c));
    set({ challenges });
    persist(challenges);
  },
}));
