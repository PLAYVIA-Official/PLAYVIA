import { create } from 'zustand';
import type { RouteName } from './settings';

export interface Route {
  name: RouteName;
  params?: Record<string, string>;
}

interface RouterStore {
  route: Route;
  stack: Route[];
  go: (name: RouteName, params?: Record<string, string>) => void;
  back: () => void;
  replace: (name: RouteName, params?: Record<string, string>) => void;
}

export const useRouter = create<RouterStore>((set, get) => ({
  route: { name: 'home' },
  stack: [],
  go: (name, params) => {
    const cur = get().route;
    if (cur.name === name && JSON.stringify(cur.params ?? {}) === JSON.stringify(params ?? {})) return;
    set({ route: { name, params }, stack: [...get().stack.slice(-30), cur] });
    document.getElementById('page-scroll')?.scrollTo({ top: 0 });
  },
  back: () => {
    const st = get().stack;
    if (!st.length) return set({ route: { name: 'home' } });
    set({ route: st[st.length - 1], stack: st.slice(0, -1) });
  },
  replace: (name, params) => set({ route: { name, params } }),
}));

export const go = (name: RouteName, params?: Record<string, string>) => useRouter.getState().go(name, params);
export const openGame = (id: string) => go('game', { id });
