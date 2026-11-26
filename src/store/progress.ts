import { create } from 'zustand';
import { api } from '@/lib/api';
import { ACHIEVEMENTS, type Counters } from '@/features/achievements/defs';
import { XP, type Difficulty } from '@/features/challenges/packs';
import type { Localized } from '@/i18n';
import { tt, currentLang } from '@/i18n';
import { useLibrary } from './library';
import { toast, useUi } from './ui';
import { useSettings } from './settings';
import { sound } from '@/lib/sound';

export interface Challenge {
  id: string;
  gameId: string | null;
  text: Localized;
  diff: Difficulty;
  custom: boolean;
  createdAt: number;
  doneAt: number | null;
}

interface ProgressStore {
  unlocked: Record<string, number>;
  counters: Counters;
  challenges: Challenge[];
  hydrate: () => Promise<void>;
  bump: (k: keyof Counters, n?: number) => void;
  evaluate: () => void;
  addChallenges: (c: Omit<Challenge, 'id' | 'createdAt' | 'doneAt'>[]) => void;
  completeChallenge: (id: string) => void;
  dropChallenge: (id: string) => void;
}

const DEFAULT_COUNTERS: Counters = { wheelSpins: 0, quickPicks: 0, battles: 0, timeMachine: 0, shares: 0, roomSpins: 0 };

export const xpOf = (cs: Challenge[]) => cs.filter((c) => c.doneAt).reduce((a, c) => a + XP[c.diff], 0);
export const LEVEL_XP = 250;
export const levelOf = (xp: number) => Math.floor(xp / LEVEL_XP) + 1;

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

export const useProgress = create<ProgressStore>((set, get) => ({
  unlocked: {},
  counters: { ...DEFAULT_COUNTERS },
  challenges: [],

  hydrate: async () => {
    const [unlocked, counters, challenges] = await Promise.all([
      api.kvGet<Record<string, number>>('achievements', {}),
      api.kvGet<Counters>('counters', DEFAULT_COUNTERS),
      api.kvGet<Challenge[]>('challenges', []),
    ]);
    set({ unlocked, counters: { ...DEFAULT_COUNTERS, ...counters }, challenges });
    ready = true;
  },

  bump: (k, n = 1) => {
    const counters = { ...get().counters, [k]: get().counters[k] + n };
    set({ counters });
    void api.kvSet('counters', counters);
    get().evaluate();
  },

  /** Debounced: checks every achievement against current data, unlocks new ones. */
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
        challengesDone: get().challenges.filter((c) => c.doneAt).length,
      };
      const fresh: string[] = [];
      for (let pass = 0; pass < 2; pass++) {
        for (const a of ACHIEVEMENTS) {
          if (unlocked[a.id]) continue;
          const unlockedCount = Object.keys(unlocked).filter((x) => x !== 'legend').length;
          if (a.value({ ...ctxBase, unlockedCount }) >= a.target) {
            unlocked[a.id] = Math.floor(Date.now() / 1000);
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

  addChallenges: (list) => {
    const t = Math.floor(Date.now() / 1000);
    const items: Challenge[] = list.map((c, i) => ({ ...c, id: `ch${t}${i}${Math.random().toString(36).slice(2, 6)}`, createdAt: t, doneAt: null }));
    const challenges = [...items, ...get().challenges];
    set({ challenges });
    void api.kvSet('challenges', challenges);
    const lang = currentLang();
    for (const c of items) void api.historyAdd('challenge_created', c.gameId, { name: c.text[lang] });
    void useLibrary.getState().reloadHistory();
  },

  completeChallenge: (id) => {
    const challenges = get().challenges.map((c) => (c.id === id ? { ...c, doneAt: Math.floor(Date.now() / 1000) } : c));
    set({ challenges });
    void api.kvSet('challenges', challenges);
    const c = challenges.find((x) => x.id === id)!;
    sound.play('win');
    toast({ kind: 'success', title: tt('challenges.done', { n: XP[c.diff] }), text: c.text[currentLang()] });
    void api.historyAdd('challenge_done', c.gameId, { name: c.text[currentLang()], xp: XP[c.diff] }).then(() => useLibrary.getState().reloadHistory());
    get().evaluate();
  },

  dropChallenge: (id) => {
    const challenges = get().challenges.filter((c) => c.id !== id);
    set({ challenges });
    void api.kvSet('challenges', challenges);
  },
}));
