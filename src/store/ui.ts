import { create } from 'zustand';
import type { ReactNode } from 'react';
import type { Game } from '@/lib/types';

export interface Toast {
  id: number;
  kind: 'info' | 'success' | 'error' | 'achievement';
  title: string;
  text?: string;
  icon?: ReactNode;
  action?: { label: string; run: () => void };
}

export interface ConfirmOpts {
  title: string;
  text?: string;
  confirm?: string;
  danger?: boolean;
}

export interface CtxItem {
  label?: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  run?: () => void;
  submenu?: CtxItem[];
  separator?: boolean;
}

interface UiStore {
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;

  confirm: (ConfirmOpts & { resolve: (v: boolean) => void }) | null;
  ask: (o: ConfirmOpts) => Promise<boolean>;
  closeConfirm: (v: boolean) => void;

  prompt: { title: string; placeholder?: string; value?: string; resolve: (v: string | null) => void } | null;
  askText: (o: { title: string; placeholder?: string; value?: string }) => Promise<string | null>;
  closePrompt: (v: string | null) => void;

  ctx: { x: number; y: number; items: CtxItem[] } | null;
  openCtx: (x: number, y: number, items: CtxItem[]) => void;
  closeCtx: () => void;

  editor: { game: Game | null } | null; // null game = add new
  openEditor: (game: Game | null) => void;
  closeEditor: () => void;

  scanOpen: boolean;
  setScanOpen: (v: boolean) => void;

  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;

  appHidden: boolean;
  setAppHidden: (v: boolean) => void;

  donateOpen: boolean;
  setDonateOpen: (v: boolean) => void;
  closeHintOpen: boolean;
  setCloseHintOpen: (v: boolean) => void;
}

let seq = 1;

export const useUi = create<UiStore>((set, get) => ({
  toasts: [],
  toast: (t) => {
    const id = seq++;
    set({ toasts: [...get().toasts.slice(-3), { ...t, id }] });
    setTimeout(() => get().dismiss(id), t.kind === 'achievement' ? 6000 : t.action ? 7000 : 4000);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),

  confirm: null,
  ask: (o) => new Promise<boolean>((resolve) => set({ confirm: { ...o, resolve } })),
  closeConfirm: (v) => {
    get().confirm?.resolve(v);
    set({ confirm: null });
  },

  prompt: null,
  askText: (o) => new Promise<string | null>((resolve) => set({ prompt: { ...o, resolve } })),
  closePrompt: (v) => {
    get().prompt?.resolve(v);
    set({ prompt: null });
  },

  ctx: null,
  openCtx: (x, y, items) => set({ ctx: { x, y, items } }),
  closeCtx: () => set({ ctx: null }),

  editor: null,
  openEditor: (game) => set({ editor: { game } }),
  closeEditor: () => set({ editor: null }),

  scanOpen: false,
  setScanOpen: (v) => set({ scanOpen: v }),

  searchOpen: false,
  setSearchOpen: (v) => set({ searchOpen: v }),

  appHidden: false,
  setAppHidden: (v) => set({ appHidden: v }),

  donateOpen: false,
  setDonateOpen: (v) => set({ donateOpen: v }),
  closeHintOpen: false,
  setCloseHintOpen: (v) => set({ closeHintOpen: v }),
}));

export const toast = (t: Omit<Toast, 'id'>) => useUi.getState().toast(t);
export const ask = (o: ConfirmOpts) => useUi.getState().ask(o);
export const askText = (o: { title: string; placeholder?: string; value?: string }) => useUi.getState().askText(o);
