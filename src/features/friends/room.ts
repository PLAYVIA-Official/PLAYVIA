import { create } from 'zustand';
import { useLibrary } from '@/store/library';
import { useProfile } from '@/store/profile';
import { normalizeTitle } from '@/lib/format';
import type { Game } from '@/lib/types';

/**
 * Клиент сервера комнат (server/index.js). Протокол — JSON поверх WebSocket.
 * Никаких фиктивных участников: всё состояние приходит с сервера.
 */
export interface Member {
  id: string;
  name: string;
  ready: boolean;
  count: number;
  playing: string | null;
}
export interface CommonGame {
  key: string;
  name: string;
  appid: number | null;
  votes: number;
  voters: string[];
}
export interface RoomState {
  code: string;
  host: string;
  members: Member[];
  common: CommonGame[];
}
export interface SpinEvent {
  seed: number;
  winner: string;
  pool: string[];
  startAt: number; // server ms
}

export const gameKey = (g: Pick<Game, 'steamAppid' | 'name'>) => (g.steamAppid ? `steam:${g.steamAppid}` : `n:${normalizeTitle(g.name)}`);

interface RoomStore {
  status: 'idle' | 'connecting' | 'connected' | 'error';
  error: string | null;
  room: RoomState | null;
  you: string | null;
  offset: number; // serverNow - localNow
  spin: SpinEvent | null;
  connect: (url: string) => Promise<void>;
  disconnect: () => void;
  send: (msg: Record<string, unknown>) => void;
  create: () => void;
  join: (code: string) => void;
  leave: () => void;
  ready: (v: boolean) => void;
  vote: (key: string) => void;
  startSpin: () => void;
  syncProfile: () => void;
}

let ws: WebSocket | null = null;

function helloPayload() {
  const p = useProfile.getState();
  const lib = useLibrary.getState();
  const games = p.shareLibrary
    ? lib.games.filter((g) => g.installed).map((g) => ({ key: gameKey(g), name: g.name, appid: g.steamAppid ?? null }))
    : [];
  const playingId = lib.active[0]?.gameId;
  const playing = p.shareActivity && playingId ? lib.games.find((g) => g.id === playingId)?.name ?? null : null;
  return { t: 'hello', name: p.name || 'Player', games, playing };
}

export const useRoom = create<RoomStore>((set, get) => ({
  status: 'idle',
  error: null,
  room: null,
  you: null,
  offset: 0,
  spin: null,

  connect: (url) =>
    new Promise<void>((resolve) => {
      get().disconnect();
      set({ status: 'connecting', error: null });
      let sock: WebSocket;
      try {
        sock = new WebSocket(url);
      } catch {
        set({ status: 'error', error: 'connect' });
        return resolve();
      }
      ws = sock;
      const timer = setTimeout(() => {
        if (sock.readyState !== WebSocket.OPEN) {
          sock.close();
          set({ status: 'error', error: 'connect' });
          resolve();
        }
      }, 6000);
      sock.onopen = () => {
        clearTimeout(timer);
        set({ status: 'connected' });
        sock.send(JSON.stringify(helloPayload()));
        resolve();
      };
      sock.onerror = () => {
        clearTimeout(timer);
        if (get().status !== 'connected') set({ status: 'error', error: 'connect' });
        resolve();
      };
      sock.onclose = () => {
        if (ws === sock) {
          ws = null;
          set((s) => ({ status: s.status === 'error' ? 'error' : 'idle', room: null, you: null, spin: null }));
        }
      };
      sock.onmessage = (ev) => {
        let m: Record<string, unknown>;
        try {
          m = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (typeof m.now === 'number') set({ offset: (m.now as number) - Date.now() });
        if (m.t === 'welcome') set({ you: m.you as string });
        if (m.t === 'room') set({ room: m.room as RoomState, error: null });
        if (m.t === 'left') set({ room: null, spin: null });
        if (m.t === 'error') set({ error: String(m.code) });
        if (m.t === 'spin') set({ spin: m as unknown as SpinEvent });
      };
    }),

  disconnect: () => {
    if (ws) {
      const s = ws;
      ws = null;
      s.close();
    }
    set({ status: 'idle', room: null, you: null, spin: null });
  },
  send: (msg) => {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  },
  create: () => {
    get().send(helloPayload());
    get().send({ t: 'create' });
  },
  join: (code) => {
    get().send(helloPayload());
    get().send({ t: 'join', code: code.trim().toUpperCase() });
  },
  leave: () => get().send({ t: 'leave' }),
  ready: (v) => get().send({ t: 'ready', v }),
  vote: (key) => get().send({ t: 'vote', key }),
  startSpin: () => get().send({ t: 'spin' }),
  syncProfile: () => get().send(helloPayload()),
}));
