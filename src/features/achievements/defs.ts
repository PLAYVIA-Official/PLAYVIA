import type { Localized } from '@/i18n';
import type { Collection, Game, HistoryItem, Session } from '@/lib/types';
import { DAY } from '@/lib/format';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Counters {
  wheelSpins: number;
  quickPicks: number;
  battles: number;
  timeMachine: number;
  shares: number;
  roomSpins: number;
}

export interface AchContext {
  games: Game[];
  sessions: Session[];
  history: HistoryItem[];
  collections: Collection[];
  counters: Counters;
  challengesDone: number;
  unlockedCount: number;
}

export interface AchievementDef {
  id: string;
  icon: string; // lucide icon name, see icons.tsx
  rarity: Rarity;
  name: Localized;
  desc: Localized;
  target: number;
  value: (c: AchContext) => number;
}

const H = 3600;
const kind = (c: AchContext, k: HistoryItem['kind']) => c.history.filter((h) => h.kind === k);
const tracked = (c: AchContext) => c.sessions.reduce((a, s) => a + s.duration, 0);
const hourOf = (ts: number) => new Date(ts * 1000).getHours();

/** Roulette results that were launched within `win` seconds. */
function rouletteLaunched(c: AchContext, win: number) {
  const launches = kind(c, 'launch');
  return kind(c, 'roulette').filter((r) => launches.some((l) => l.gameId === r.gameId && l.ts >= r.ts && l.ts - r.ts <= win)).length;
}

function maxSameRoulette(c: AchContext) {
  const m = new Map<string, number>();
  for (const r of kind(c, 'roulette')) if (r.gameId) m.set(r.gameId, (m.get(r.gameId) ?? 0) + 1);
  return Math.max(0, ...m.values());
}

function indecisive(c: AchContext) {
  const ts = kind(c, 'roulette')
    .map((h) => h.ts)
    .sort((a, b) => a - b);
  for (let i = 4; i < ts.length; i++) if (ts[i] - ts[i - 4] <= 120) return 5;
  let best = 0;
  for (let i = 0; i < ts.length; i++) {
    let n = 1;
    while (i + n < ts.length && ts[i + n] - ts[i] <= 120) n++;
    best = Math.max(best, n);
  }
  return Math.min(best, 5);
}

function streak(c: AchContext) {
  const days = new Set(c.sessions.map((s) => Math.floor((s.start - new Date().getTimezoneOffset() * -60) / DAY)));
  const sorted = [...days].sort((a, b) => a - b);
  let best = 0;
  let cur = 0;
  for (let i = 0; i < sorted.length; i++) {
    cur = i > 0 && sorted[i] === sorted[i - 1] + 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
  }
  return best;
}

function maxGameTime(c: AchContext) {
  const m = new Map<string, number>();
  for (const s of c.sessions) m.set(s.gameId, (m.get(s.gameId) ?? 0) + s.duration);
  return Math.max(0, ...m.values());
}

function weekendTime(c: AchContext) {
  return c.sessions.filter((s) => [0, 6].includes(new Date(s.start * 1000).getDay())).reduce((a, s) => a + s.duration, 0);
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_launch',
    icon: 'Rocket',
    rarity: 'common',
    name: { ru: 'Первый запуск', en: 'First Launch' },
    desc: { ru: 'Запустить игру из приложения', en: 'Launch a game from the app' },
    target: 1,
    value: (c) => kind(c, 'launch').length,
  },
  {
    id: 'trust_fate',
    icon: 'Dices',
    rarity: 'common',
    name: { ru: 'Доверяю судьбе', en: 'Trusting Fate' },
    desc: { ru: 'Запустить игру, выбранную рулеткой', en: 'Launch a game picked by the roulette' },
    target: 1,
    value: (c) => rouletteLaunched(c, 15 * 60),
  },
  {
    id: 'decisive',
    icon: 'Zap',
    rarity: 'rare',
    name: { ru: 'Решительный', en: 'Decisive' },
    desc: { ru: 'Запустить выпавшую игру в течение минуты — 10 раз', en: 'Launch the picked game within a minute, 10 times' },
    target: 10,
    value: (c) => rouletteLaunched(c, 60),
  },
  {
    id: 'eternal_choice',
    icon: 'RefreshCcw',
    rarity: 'rare',
    name: { ru: 'Вечный выбор', en: 'Eternal Choice' },
    desc: { ru: 'Прокрутить рулетку 50 раз', en: 'Spin the roulette 50 times' },
    target: 50,
    value: (c) => kind(c, 'roulette').length,
  },
  {
    id: 'indecisive',
    icon: 'HelpCircle',
    rarity: 'common',
    name: { ru: 'Ну ещё разок', en: 'Just Once More' },
    desc: { ru: 'Прокрутить рулетку 5 раз за 2 минуты', en: 'Spin the roulette 5 times within 2 minutes' },
    target: 5,
    value: indecisive,
  },
  {
    id: 'random_fav',
    icon: 'Heart',
    rarity: 'rare',
    name: { ru: 'Любимчик рандома', en: "Random's Favorite" },
    desc: { ru: 'Одна и та же игра выпала в рулетке 3 раза', en: 'The same game was picked by the roulette 3 times' },
    target: 3,
    value: maxSameRoulette,
  },
  {
    id: 'millionaire',
    icon: 'Library',
    rarity: 'epic',
    name: { ru: 'Игровой миллионер', en: 'Game Millionaire' },
    desc: { ru: 'Собрать 100 игр в библиотеке', en: 'Have 100 games in the library' },
    target: 100,
    value: (c) => c.games.length,
  },
  {
    id: 'bought_forgot',
    icon: 'PackageX',
    rarity: 'rare',
    name: { ru: 'Купил и забыл', en: 'Bought and Forgot' },
    desc: { ru: '20 игр в библиотеке ни разу не запускались', en: '20 games in the library were never launched' },
    target: 20,
    value: (c) => c.games.filter((g) => !g.lastPlayed && !g.platformPlaytime && !c.sessions.some((s) => s.gameId === g.id)).length,
  },
  {
    id: 'archaeologist',
    icon: 'Shovel',
    rarity: 'rare',
    name: { ru: 'Археолог', en: 'Archaeologist' },
    desc: { ru: 'Запустить игру, в которую не играли полгода', en: "Launch a game you haven't played for six months" },
    target: 1,
    value: (c) => kind(c, 'launch').filter((h) => Number((h.data as { idleDays?: number } | null)?.idleDays ?? 0) >= 180).length,
  },
  {
    id: 'night_gamer',
    icon: 'Moon',
    rarity: 'common',
    name: { ru: 'Ночной геймер', en: 'Night Owl' },
    desc: { ru: '5 игровых сессий, начатых между полуночью и 5 утра', en: '5 sessions started between midnight and 5 AM' },
    target: 5,
    value: (c) => c.sessions.filter((s) => hourOf(s.start) < 5).length,
  },
  {
    id: 'early_bird',
    icon: 'Sunrise',
    rarity: 'rare',
    name: { ru: 'Ранняя пташка', en: 'Early Bird' },
    desc: { ru: '5 сессий, начатых с 5 до 8 утра', en: '5 sessions started between 5 and 8 AM' },
    target: 5,
    value: (c) => c.sessions.filter((s) => hourOf(s.start) >= 5 && hourOf(s.start) < 8).length,
  },
  {
    id: 'one_more',
    icon: 'Timer',
    rarity: 'rare',
    name: { ru: 'Ещё одну катку', en: 'One More Match' },
    desc: { ru: 'Сыграть одну сессию длиной 4 часа', en: 'Play a single 4-hour session' },
    target: 4 * H,
    value: (c) => Math.max(0, ...c.sessions.map((s) => s.duration)),
  },
  {
    id: 'explorer',
    icon: 'Compass',
    rarity: 'common',
    name: { ru: 'Исследователь', en: 'Explorer' },
    desc: { ru: 'Поиграть в 10 разных игр', en: 'Play 10 different games' },
    target: 10,
    value: (c) => new Set(c.sessions.map((s) => s.gameId)).size,
  },
  {
    id: 'loyal',
    icon: 'Shield',
    rarity: 'epic',
    name: { ru: 'Верность', en: 'Loyalty' },
    desc: { ru: 'Наиграть 50 часов в одной игре', en: 'Play one game for 50 hours' },
    target: 50 * H,
    value: maxGameTime,
  },
  {
    id: 'marathon',
    icon: 'Flame',
    rarity: 'epic',
    name: { ru: 'Марафонец', en: 'Marathoner' },
    desc: { ru: 'Наиграть 100 часов (по данным приложения)', en: 'Play 100 hours (tracked by the app)' },
    target: 100 * H,
    value: tracked,
  },
  {
    id: 'thousand',
    icon: 'Crown',
    rarity: 'legendary',
    name: { ru: 'Тысячник', en: 'The Thousand' },
    desc: { ru: 'Наиграть 1000 часов (по данным приложения)', en: 'Play 1000 hours (tracked by the app)' },
    target: 1000 * H,
    value: tracked,
  },
  {
    id: 'weekend',
    icon: 'CalendarDays',
    rarity: 'rare',
    name: { ru: 'Воин выходного дня', en: 'Weekend Warrior' },
    desc: { ru: 'Наиграть 20 часов по выходным', en: 'Play 20 hours on weekends' },
    target: 20 * H,
    value: weekendTime,
  },
  {
    id: 'streak7',
    icon: 'CalendarCheck',
    rarity: 'epic',
    name: { ru: 'Без выходных', en: 'No Days Off' },
    desc: { ru: 'Играть 7 дней подряд', en: 'Play 7 days in a row' },
    target: 7,
    value: streak,
  },
  {
    id: 'collector',
    icon: 'FolderHeart',
    rarity: 'common',
    name: { ru: 'Коллекционер', en: 'Collector' },
    desc: { ru: 'Создать 3 коллекции', en: 'Create 3 collections' },
    target: 3,
    value: (c) => c.collections.length,
  },
  {
    id: 'curator',
    icon: 'Star',
    rarity: 'common',
    name: { ru: 'Куратор', en: 'Curator' },
    desc: { ru: 'Добавить 10 игр в избранное', en: 'Add 10 games to favorites' },
    target: 10,
    value: (c) => c.games.filter((g) => g.favorite).length,
  },
  {
    id: 'picky',
    icon: 'Ban',
    rarity: 'common',
    name: { ru: 'Привереда', en: 'Picky' },
    desc: { ru: 'Исключить из рулетки 5 игр', en: 'Exclude 5 games from the roulette' },
    target: 5,
    value: (c) => c.games.filter((g) => g.rouletteExcluded).length,
  },
  {
    id: 'cleaner',
    icon: 'Brush',
    rarity: 'common',
    name: { ru: 'Генеральная уборка', en: 'Spring Cleaning' },
    desc: { ru: 'Убрать игру из библиотеки', en: 'Remove a game from the library' },
    target: 1,
    value: (c) => kind(c, 'game_removed').length,
  },
  {
    id: 'multiplatform',
    icon: 'Layers',
    rarity: 'rare',
    name: { ru: 'Многостаночник', en: 'Multi-Platform' },
    desc: { ru: 'Игры с 3 разных платформ в библиотеке', en: 'Games from 3 different platforms' },
    target: 3,
    value: (c) => new Set(c.games.map((g) => g.platform)).size,
  },
  {
    id: 'wheel',
    icon: 'Disc3',
    rarity: 'common',
    name: { ru: 'Крути барабан', en: 'Spin the Wheel' },
    desc: { ru: 'Крутить колесо удачи 10 раз', en: 'Spin the wheel of fortune 10 times' },
    target: 10,
    value: (c) => c.counters.wheelSpins,
  },
  {
    id: 'quick_draw',
    icon: 'MousePointerClick',
    rarity: 'common',
    name: { ru: 'Быстрая рука', en: 'Quick Draw' },
    desc: { ru: 'Использовать быстрый выбор 10 раз', en: 'Use quick pick 10 times' },
    target: 10,
    value: (c) => c.counters.quickPicks,
  },
  {
    id: 'gladiator',
    icon: 'Swords',
    rarity: 'rare',
    name: { ru: 'Гладиатор', en: 'Gladiator' },
    desc: { ru: 'Провести 5 битв игр до победителя', en: 'Finish 5 game battles' },
    target: 5,
    value: (c) => c.counters.battles,
  },
  {
    id: 'time_traveler',
    icon: 'Hourglass',
    rarity: 'rare',
    name: { ru: 'Путешественник во времени', en: 'Time Traveler' },
    desc: { ru: 'Использовать машину времени 5 раз', en: 'Use the time machine 5 times' },
    target: 5,
    value: (c) => c.counters.timeMachine,
  },
  {
    id: 'sharer',
    icon: 'Share2',
    rarity: 'common',
    name: { ru: 'Есть чем поделиться', en: 'Worth Sharing' },
    desc: { ru: 'Поделиться результатом рулетки', en: 'Share a roulette result' },
    target: 1,
    value: (c) => c.counters.shares,
  },
  {
    id: 'team_player',
    icon: 'Users',
    rarity: 'epic',
    name: { ru: 'Командный игрок', en: 'Team Player' },
    desc: { ru: 'Выбрать игру совместной рулеткой с друзьями', en: 'Pick a game with friends using group roulette' },
    target: 1,
    value: (c) => c.counters.roomSpins,
  },
  {
    id: 'challenger',
    icon: 'Target',
    rarity: 'common',
    name: { ru: 'Испытатель', en: 'Challenger' },
    desc: { ru: 'Выполнить первый челлендж', en: 'Complete your first challenge' },
    target: 1,
    value: (c) => c.challengesDone,
  },
  {
    id: 'challenge_master',
    icon: 'Trophy',
    rarity: 'epic',
    name: { ru: 'Мастер челленджей', en: 'Challenge Master' },
    desc: { ru: 'Выполнить 25 челленджей', en: 'Complete 25 challenges' },
    target: 25,
    value: (c) => c.challengesDone,
  },
  {
    id: 'legend',
    icon: 'Gem',
    rarity: 'legendary',
    name: { ru: 'Легенда', en: 'Legend' },
    desc: { ru: 'Получить 20 других достижений', en: 'Unlock 20 other achievements' },
    target: 20,
    value: (c) => c.unlockedCount,
  },
];
