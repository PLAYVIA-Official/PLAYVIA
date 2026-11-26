import { create } from 'zustand';
import { api, errText } from '@/lib/api';
import type { ActiveSession, Collection, Game, HistoryItem, Session } from '@/lib/types';
import { toast } from './ui';
import { tt } from '@/i18n';
import { sound } from '@/lib/sound';

interface LibraryStore {
  loaded: boolean;
  games: Game[];
  collections: Collection[];
  sessions: Session[];
  active: ActiveSession[];
  history: HistoryItem[];
  load: () => Promise<void>;
  reloadGames: () => Promise<void>;
  reloadSessions: () => Promise<void>;
  reloadHistory: () => Promise<void>;
  reloadActive: () => Promise<void>;
  setLocal: (g: Game) => void;
  patch: (id: string, patch: Partial<Game>) => Promise<Game | null>;
  remove: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  toggleExcluded: (id: string) => Promise<void>;
  launch: (id: string) => Promise<boolean>;
  saveCollections: (c: Collection[]) => Promise<void>;
  addToCollection: (colId: string, gameId: string) => Promise<void>;
  createCollection: (name: string, gameId?: string) => Promise<Collection>;
  addHistory: (kind: HistoryItem['kind'], gameId?: string | null, data?: Record<string, unknown>) => Promise<void>;
}

export const useLibrary = create<LibraryStore>((set, get) => ({
  loaded: false,
  games: [],
  collections: [],
  sessions: [],
  active: [],
  history: [],

  load: async () => {
    const [games, collections, sessions, history, active] = await Promise.all([
      api.gamesList(),
      api.kvGet<Collection[]>('collections', []),
      api.sessionsSince(0),
      api.historyList(5000),
      api.activeSessions(),
    ]);
    set({ games, collections, sessions, history, active, loaded: true });
  },
  reloadGames: async () => set({ games: await api.gamesList() }),
  reloadSessions: async () => set({ sessions: await api.sessionsSince(0) }),
  reloadHistory: async () => set({ history: await api.historyList(5000) }),
  reloadActive: async () => set({ active: await api.activeSessions() }),

  setLocal: (g) => {
    const games = get().games;
    const i = games.findIndex((x) => x.id === g.id);
    if (i === -1) set({ games: [...games, g] });
    else {
      const copy = games.slice();
      copy[i] = g;
      set({ games: copy });
    }
  },

  patch: async (id, patch) => {
    try {
      const g = await api.gamePatch(id, patch);
      get().setLocal(g);
      return g;
    } catch (e) {
      toast({ kind: 'error', title: tt('errors.generic'), text: errText(e) });
      return null;
    }
  },

  remove: async (id) => {
    await api.gameRemove(id);
    set({
      games: get().games.filter((g) => g.id !== id),
      collections: get().collections.map((c) => ({ ...c, gameIds: c.gameIds.filter((x) => x !== id) })),
    });
    await api.kvSet('collections', get().collections);
    void get().reloadHistory();
  },

  toggleFavorite: async (id) => {
    const g = get().games.find((x) => x.id === id);
    if (!g) return;
    sound.play('toggle');
    await get().patch(id, { favorite: !g.favorite });
  },

  toggleExcluded: async (id) => {
    const g = get().games.find((x) => x.id === id);
    if (!g) return;
    await get().patch(id, { rouletteExcluded: !g.rouletteExcluded });
  },

  launch: async (id) => {
    const g = get().games.find((x) => x.id === id);
    if (!g) return false;
    if (!g.installed) {
      try {
        await api.installGame(id);
      } catch (e) {
        const msg = errText(e);
        toast({ kind: 'error', title: msg === 'LAUNCHER_NOT_FOUND' ? tt('game.launcherMissing') : tt('game.launchError', { error: msg }) });
      }
      return false;
    }
    try {
      await api.launchGame(id);
      sound.play('launch');
      toast({ kind: 'success', title: tt('game.launching', { name: g.name }) });
      get().setLocal({ ...g, lastPlayed: Math.floor(Date.now() / 1000) });
      void get().reloadHistory();
      return true;
    } catch (e) {
      const msg = errText(e);
      toast({
        kind: 'error',
        title: msg === 'NO_LAUNCH_METHOD' ? tt('game.noLaunch') : tt('game.launchError', { error: msg }),
      });
      return false;
    }
  },

  saveCollections: async (c) => {
    set({ collections: c });
    await api.kvSet('collections', c);
  },
  addToCollection: async (colId, gameId) => {
    const cols = get().collections.map((c) =>
      c.id === colId && !c.gameIds.includes(gameId) ? { ...c, gameIds: [...c.gameIds, gameId] } : c,
    );
    await get().saveCollections(cols);
  },
  createCollection: async (name, gameId) => {
    const col: Collection = {
      id: `c${Date.now().toString(36)}`,
      name: name.trim(),
      gameIds: gameId ? [gameId] : [],
      createdAt: Math.floor(Date.now() / 1000),
    };
    await get().saveCollections([...get().collections, col]);
    return col;
  },

  addHistory: async (kind, gameId, data) => {
    await api.historyAdd(kind, gameId, data);
    await get().reloadHistory();
  },
}));

export const gameById = (id?: string | null) => (id ? useLibrary.getState().games.find((g) => g.id === id) : undefined);

export function useGame(id?: string | null) {
  return useLibrary((s) => (id ? s.games.find((g) => g.id === id) : undefined));
}
