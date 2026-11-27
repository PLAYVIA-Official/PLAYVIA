import { create } from 'zustand';

interface AppStore {
  booted: boolean;
  version: string;
  dataDir: string;
  portable: boolean;
  /** Bumped by the "spin" hotkey / tray action; the roulette page listens. */
  spinSignal: number;
  pendingSpin: boolean;
  trackingPaused: boolean;
  set: (p: Partial<Omit<AppStore, 'set' | 'requestSpin'>>) => void;
  requestSpin: () => void;
}

export const useApp = create<AppStore>((set) => ({
  booted: false,
  version: '1.0.0',
  dataDir: '',
  portable: false,
  spinSignal: 0,
  pendingSpin: false,
  trackingPaused: false,
  set: (p) => set(p),
  requestSpin: () => set((s) => ({ pendingSpin: true, spinSignal: s.spinSignal + 1 })),
}));
