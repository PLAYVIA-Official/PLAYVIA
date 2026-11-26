import { create } from 'zustand';
import { api } from '@/lib/api';

export interface Profile {
  name: string;
  avatarPath: string | null;
  bannerPath: string | null;
  shareLibrary: boolean;
  shareActivity: boolean;
  createdAt: number;
}

interface ProfileStore extends Profile {
  set: (p: Partial<Profile>) => void;
  hydrate: (p: Partial<Profile> | null) => void;
}

const DEFAULT: Profile = {
  name: '',
  avatarPath: null,
  bannerPath: null,
  shareLibrary: true,
  shareActivity: true,
  createdAt: Math.floor(Date.now() / 1000),
};

export const useProfile = create<ProfileStore>((set, get) => ({
  ...DEFAULT,
  set: (p) => {
    set(p);
    const { set: _s, hydrate: _h, ...data } = { ...get() };
    void api.kvSet('profile', data);
  },
  hydrate: (p) => set({ ...DEFAULT, ...(p ?? {}) }),
}));
