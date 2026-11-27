import { create } from 'zustand';
import { api } from '@/lib/api';

export interface WishItem {
  key: string; // rawg:<id>
  rawgId: number;
  name: string;
  image: string | null;
  released: string | null;
  addedAt: number;
}

interface WishStore {
  items: WishItem[];
  hydrate: () => Promise<void>;
  toggle: (item: Omit<WishItem, 'addedAt' | 'key'>) => void;
  has: (rawgId: number) => boolean;
  remove: (key: string) => void;
}

export const useWishlist = create<WishStore>((set, get) => ({
  items: [],
  hydrate: async () => set({ items: await api.kvGet<WishItem[]>('wishlist', []) }),
  has: (rawgId) => get().items.some((i) => i.rawgId === rawgId),
  toggle: (item) => {
    const key = `rawg:${item.rawgId}`;
    const items = get().has(item.rawgId) ? get().items.filter((i) => i.key !== key) : [{ ...item, key, addedAt: Date.now() }, ...get().items];
    set({ items });
    void api.kvSet('wishlist', items);
  },
  remove: (key) => {
    const items = get().items.filter((i) => i.key !== key);
    set({ items });
    void api.kvSet('wishlist', items);
  },
}));
