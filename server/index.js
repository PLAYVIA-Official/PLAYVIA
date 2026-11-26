// Сервер комнат для совместной рулетки «Во что играть?».
// Запуск: cd server && npm install && npm start  (порт: переменная PORT, по умолчанию 8787)
// Хранит всё только в памяти; комната удаляется, когда из неё выходит последний участник.

import { WebSocketServer } from 'ws';
import { randomInt, randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT || 8787);
const MAX_MEMBERS = 12;
const MAX_GAMES = 5000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** @type {Map<string, {code:string, host:string, members:Set<string>, votes:Map<string,string>}>} */
const rooms = new Map();
/** @type {Map<string, {ws:any, id:string, name:string, games:Map<string,{name:string, appid:number|null}>, playing:string|null, ready:boolean, room:string|null}>} */
const clients = new Map();

const now = () => Date.now();
const send = (c, msg) => c.ws.readyState === 1 && c.ws.send(JSON.stringify({ ...msg, now: now() }));

function newCode() {
  for (;;) {
    let s = '';
    for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(s)) return s;
  }
}

function commonGames(room) {
  const members = [...room.members].map((id) => clients.get(id)).filter(Boolean);
  if (!members.length) return [];
  const [first, ...rest] = members;
  const out = [];
  for (const [key, g] of first.games) {
    if (rest.every((m) => m.games.has(key))) {
      const voters = [...room.votes.entries()].filter(([, k]) => k === key).map(([id]) => id);
      out.push({ key, name: g.name, appid: g.appid, votes: voters.length, voters });
    }
  }
  return out.sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
}

function state(room) {
  return {
    code: room.code,
    host: room.host,
    members: [...room.members]
      .map((id) => clients.get(id))
      .filter(Boolean)
      .map((c) => ({ id: c.id, name: c.name, ready: c.ready, count: c.games.size, playing: c.playing })),
    common: commonGames(room),
  };
}

function broadcast(room) {
  const s = state(room);
  for (const id of room.members) {
    const c = clients.get(id);
    if (c) send(c, { t: 'room', room: s });
  }
}

function leave(c) {
  if (!c.room) return;
  const room = rooms.get(c.room);
  c.room = null;
  c.ready = false;
  if (!room) return;
  room.members.delete(c.id);
  room.votes.delete(c.id);
  if (room.members.size === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.host === c.id) room.host = [...room.members][0];
  broadcast(room);
}

function str(v, max) {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

function handle(c, m) {
  switch (m.t) {
    case 'hello': {
      c.name = str(m.name, 32).trim() || 'Player';
      c.playing = m.playing ? str(m.playing, 120) : null;
      c.games = new Map();
      if (Array.isArray(m.games)) {
        for (const g of m.games.slice(0, MAX_GAMES)) {
          const key = str(g?.key, 200);
          if (key) c.games.set(key, { name: str(g.name, 200), appid: Number.isInteger(g.appid) ? g.appid : null });
        }
      }
      if (c.room && rooms.has(c.room)) broadcast(rooms.get(c.room));
      break;
    }
    case 'create': {
      leave(c);
      const code = newCode();
      const room = { code, host: c.id, members: new Set([c.id]), votes: new Map() };
      rooms.set(code, room);
      c.room = code;
      broadcast(room);
      break;
    }
    case 'join': {
      const room = rooms.get(str(m.code, 8).toUpperCase());
      if (!room) return send(c, { t: 'error', code: 'not_found' });
      if (room.members.size >= MAX_MEMBERS) return send(c, { t: 'error', code: 'full' });
      leave(c);
      room.members.add(c.id);
      c.room = room.code;
      broadcast(room);
      break;
    }
    case 'leave': {
      leave(c);
      send(c, { t: 'left' });
      break;
    }
    case 'ready': {
      const room = rooms.get(c.room);
      if (!room) return;
      c.ready = !!m.v;
      broadcast(room);
      break;
    }
    case 'vote': {
      const room = rooms.get(c.room);
      if (!room) return;
      const key = str(m.key, 200);
      if (room.votes.get(c.id) === key) room.votes.delete(c.id);
      else room.votes.set(c.id, key);
      broadcast(room);
      break;
    }
    case 'spin': {
      const room = rooms.get(c.room);
      if (!room) return;
      if (room.host !== c.id) return send(c, { t: 'error', code: 'not_host' });
      const common = commonGames(room);
      if (!common.length) return send(c, { t: 'error', code: 'no_games' });
      // Голоса увеличивают шанс: вес = 1 + число голосов
      const bag = common.flatMap((g) => Array(1 + g.votes).fill(g.key));
      const winner = bag[randomInt(bag.length)];
      const ev = { t: 'spin', seed: randomInt(1, 2 ** 31 - 1), winner, pool: common.map((g) => g.key), startAt: now() + 1500 };
      for (const id of room.members) {
        const mc = clients.get(id);
        if (mc) send(mc, ev);
      }
      room.votes.clear();
      for (const id of room.members) {
        const mc = clients.get(id);
        if (mc) mc.ready = false;
      }
      setTimeout(() => rooms.has(room.code) && broadcast(room), 200);
      break;
    }
    default:
      send(c, { t: 'error', code: 'bad_request' });
  }
}

const wss = new WebSocketServer({ port: PORT, maxPayload: 2 * 1024 * 1024 });

wss.on('connection', (ws) => {
  const c = { ws, id: randomUUID(), name: 'Player', games: new Map(), playing: null, ready: false, room: null, alive: true };
  clients.set(c.id, c);
  send(c, { t: 'welcome', you: c.id });
  ws.on('pong', () => (c.alive = true));
  ws.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return send(c, { t: 'error', code: 'bad_request' });
    }
    if (m && typeof m === 'object') handle(c, m);
  });
  ws.on('close', () => {
    leave(c);
    clients.delete(c.id);
  });
});

// Отключаем «мёртвые» соединения
setInterval(() => {
  for (const c of clients.values()) {
    if (!c.alive) {
      c.ws.terminate();
      continue;
    }
    c.alive = false;
    c.ws.ping();
  }
}, 30000);

console.log(`Room server listening on ws://0.0.0.0:${PORT}`);
