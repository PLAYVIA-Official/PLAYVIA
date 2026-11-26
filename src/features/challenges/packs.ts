import type { Localized } from '@/i18n';
import type { Game } from '@/lib/types';
import { normalizeTitle } from '@/lib/format';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'insane';
export const XP: Record<Difficulty, number> = { easy: 10, medium: 25, hard: 50, insane: 100 };

export interface ChallengeTpl {
  text: Localized;
  diff: Difficulty;
}

export interface Pack {
  id: string;
  title: string;
  match: string[]; // normalized title fragments
  items: ChallengeTpl[];
}

const c = (diff: Difficulty, ru: string, en: string): ChallengeTpl => ({ diff, text: { ru, en } });

export const GAME_PACKS: Pack[] = [
  {
    id: 'fortnite',
    title: 'Fortnite',
    match: ['fortnite'],
    items: [
      c('easy', 'Высадиться в случайной именованной локации', 'Land at a random named location'),
      c('medium', 'Использовать оружие только одной редкости', 'Use weapons of a single rarity only'),
      c('medium', 'Играть без транспорта весь матч', 'Play the whole match without vehicles'),
      c('hard', 'Использовать только два слота инвентаря', 'Use only two inventory slots'),
      c('hard', 'Войти в топ-10, не строя ни одной стены', 'Reach the top 10 without building a single wall'),
      c('insane', 'Победить, используя только серое оружие', 'Win using only common (gray) weapons'),
      c('easy', 'Открыть 5 сундуков за матч', 'Open 5 chests in one match'),
    ],
  },
  {
    id: 'minecraft',
    title: 'Minecraft',
    match: ['minecraft'],
    items: [
      c('easy', 'Построить дом из случайного материала: бросьте кубик и выберите блок', 'Build a house from a random material'),
      c('medium', 'Пережить ночь без кровати и укрытия', 'Survive a night without a bed or shelter'),
      c('medium', 'Найти алмазы за 20 минут нового мира', 'Find diamonds within 20 minutes of a new world'),
      c('hard', 'Добраться до Нижнего мира, не сломав ни одного дерева руками', 'Reach the Nether without punching a single tree'),
      c('hard', 'Прожить игровую неделю только на рыбе', 'Live a game week eating only fish'),
      c('insane', 'Победить дракона Края на хардкоре', 'Defeat the Ender Dragon in hardcore'),
      c('easy', 'Приручить волка и назвать его в честь друга', 'Tame a wolf and name it after a friend'),
    ],
  },
  {
    id: 'cs2',
    title: 'Counter-Strike 2',
    match: ['counterstrike', 'cs2', 'csgo'],
    items: [
      c('easy', 'Сыграть матч, покупая только пистолеты', 'Play a match buying pistols only'),
      c('medium', 'Сделать 3 убийства с Desert Eagle за матч', 'Get 3 Desert Eagle kills in a match'),
      c('medium', 'Не покупать броню весь матч', "Don't buy armor for the whole match"),
      c('hard', 'Выиграть раунд с ножом в руках последним выжившим', 'Win a round as the last survivor holding a knife'),
      c('hard', 'Сделать эйс в любом режиме', 'Get an ace in any mode'),
      c('insane', 'Выиграть соревновательный матч, играя только с AWP', 'Win a competitive match using only the AWP'),
    ],
  },
  {
    id: 'dota',
    title: 'Dota 2',
    match: ['dota'],
    items: [
      c('easy', 'Сыграть на случайном герое', 'Play a random hero'),
      c('medium', 'Купить только предметы до 2000 золота', 'Buy only items under 2000 gold'),
      c('medium', 'Сыграть роль, на которой вы никогда не играли', "Play a role you've never played"),
      c('hard', 'Закончить матч без единой смерти', 'Finish a match without dying'),
      c('insane', 'Выиграть матч на герое с худшим винрейтом в вашей статистике', 'Win with your lowest win-rate hero'),
    ],
  },
  {
    id: 'gta',
    title: 'Grand Theft Auto V',
    match: ['grandtheftauto', 'gtav', 'gta5'],
    items: [
      c('easy', 'Час соблюдать ПДД: светофоры, разметка, никаких аварий', 'Obey traffic laws for an hour'),
      c('medium', 'Проехать весь Лос-Сантос на велосипеде', 'Ride across Los Santos on a bicycle'),
      c('medium', 'Пройти миссию, используя только пистолет', 'Finish a mission using only a pistol'),
      c('hard', 'Продержаться 5 минут с 5 звёздами розыска', 'Survive 5 minutes with a 5-star wanted level'),
      c('insane', 'Пройти ограбление без единого выстрела', 'Complete a heist without firing a shot'),
    ],
  },
  {
    id: 'souls',
    title: 'Elden Ring / Dark Souls',
    match: ['eldenring', 'darksouls', 'sekiro', 'bloodborne', 'lordsofthefallen'],
    items: [
      c('easy', 'Победить босса, не используя лечение', 'Beat a boss without healing'),
      c('medium', 'Пройти локацию только с оружием, найденным в ней', 'Clear an area using only weapons found there'),
      c('hard', 'Победить босса без призывов и духов', 'Beat a boss without summons or spirits'),
      c('hard', 'Не надевать броню до следующего крупного босса', 'Wear no armor until the next major boss'),
      c('insane', 'Победить босса только парированием', 'Beat a boss using only parries'),
    ],
  },
  {
    id: 'valorant',
    title: 'VALORANT',
    match: ['valorant'],
    items: [
      c('easy', 'Сыграть на агенте, которого вы ещё не пробовали', "Play an agent you haven't tried"),
      c('medium', 'Покупать только Sheriff и Ghost весь матч', 'Buy only Sheriff and Ghost for a match'),
      c('hard', 'Сделать клатч 1v2', 'Win a 1v2 clutch'),
      c('insane', 'Выиграть раунд, используя только способности', 'Win a round using only abilities'),
    ],
  },
  {
    id: 'apex',
    title: 'Apex Legends',
    match: ['apexlegends'],
    items: [
      c('easy', 'Высадиться туда, куда указал случайный тиммейт', 'Land wherever a random teammate pings'),
      c('medium', 'Использовать только первое найденное оружие', 'Use only the first weapon you find'),
      c('hard', 'Войти в топ-3 без щита выше синего', 'Reach top 3 without a shield above blue'),
      c('insane', 'Выиграть матч, используя только пистолеты', 'Win a match using pistols only'),
    ],
  },
  {
    id: 'terraria',
    title: 'Terraria',
    match: ['terraria'],
    items: [
      c('easy', 'Построить дом для каждого NPC', 'Build a house for every NPC'),
      c('medium', 'Победить Глаз Ктулху без брони', 'Beat the Eye of Cthulhu without armor'),
      c('hard', 'Пройти до Хардмода только с оружием ближнего боя', 'Reach Hardmode with melee weapons only'),
      c('insane', 'Победить Стену плоти в режиме «Мастер»', 'Defeat the Wall of Flesh in Master mode'),
    ],
  },
  {
    id: 'stardew',
    title: 'Stardew Valley',
    match: ['stardewvalley'],
    items: [
      c('easy', 'Подарить подарок каждому жителю за один день', 'Give a gift to every villager in one day'),
      c('medium', 'Прожить сезон, выращивая только одну культуру', 'Spend a season growing one crop only'),
      c('hard', 'Добраться до 120 этажа шахты за весну', 'Reach mine level 120 in spring'),
      c('insane', 'Завершить пакет в общественном центре за один день', 'Complete a Community Center bundle in a day'),
    ],
  },
  {
    id: 'rocketleague',
    title: 'Rocket League',
    match: ['rocketleague'],
    items: [
      c('easy', 'Забить гол с воздуха', 'Score an aerial goal'),
      c('medium', 'Выиграть матч, не используя ускорение на земле', 'Win without ground boosting'),
      c('hard', 'Сделать хет-трик', 'Score a hat trick'),
      c('insane', 'Забить гол из своей половины поля', 'Score from your own half'),
    ],
  },
  {
    id: 'witcher',
    title: 'The Witcher 3',
    match: ['witcher'],
    items: [
      c('easy', 'Выиграть 3 партии в гвинт подряд', 'Win 3 Gwent games in a row'),
      c('medium', 'Выполнить контракт без знаков', 'Finish a contract without Signs'),
      c('hard', 'Пройти квест без медитации и эликсиров', 'Finish a quest without meditation or potions'),
      c('insane', 'Победить босса только стальным мечом', 'Beat a boss with the steel sword only'),
    ],
  },
  {
    id: 'skyrim',
    title: 'The Elder Scrolls V: Skyrim',
    match: ['skyrim'],
    items: [
      c('easy', 'Час играть только за мага', 'Play only as a mage for an hour'),
      c('medium', 'Пройти подземелье без быстрого сохранения', 'Clear a dungeon without quicksaves'),
      c('hard', 'Победить дракона только кулаками', 'Defeat a dragon with your fists'),
      c('insane', 'Пройти главу сюжета без быстрого перемещения', 'Finish a story chapter without fast travel'),
    ],
  },
  {
    id: 'roblox',
    title: 'Roblox',
    match: ['roblox'],
    items: [
      c('easy', 'Сыграть в 3 случайных режима из раздела «Популярное»', 'Play 3 random popular experiences'),
      c('medium', 'Пройти обби без единого падения за 10 минут', 'Finish an obby with no falls in 10 minutes'),
      c('hard', 'Победить в режиме, где вы никогда не играли', "Win in an experience you've never played"),
    ],
  },
  {
    id: 'cyberpunk',
    title: 'Cyberpunk 2077',
    match: ['cyberpunk'],
    items: [
      c('easy', 'Покататься по Найт-Сити только на мотоцикле', 'Ride around Night City on a motorcycle only'),
      c('medium', 'Пройти заказ без убийств', 'Finish a gig without killing anyone'),
      c('hard', 'Пройти заказ, используя только взлом', 'Finish a gig using only quickhacks'),
    ],
  },
  {
    id: 'lol',
    title: 'League of Legends',
    match: ['leagueoflegends'],
    items: [
      c('easy', 'Сыграть ARAM на случайном чемпионе', 'Play ARAM with a random champion'),
      c('medium', 'Сыграть на линии, которую вы не любите', 'Play the lane you like least'),
      c('hard', 'Закончить матч с KDA выше 5', 'Finish a match with KDA above 5'),
    ],
  },
  {
    id: 'overwatch',
    title: 'Overwatch 2',
    match: ['overwatch'],
    items: [
      c('easy', 'Сыграть за случайного героя поддержки', 'Play a random support hero'),
      c('medium', 'Сделать 3 командных убийства ультой', 'Get 3 team kills with your ultimate'),
      c('hard', 'Выиграть матч, не меняя героя', 'Win a match without switching heroes'),
    ],
  },
  {
    id: 'bg3',
    title: "Baldur's Gate 3",
    match: ['baldursgate'],
    items: [
      c('easy', 'Пройти диалог только с выбором первого варианта', 'Pick only the first option in a dialogue'),
      c('medium', 'Выиграть бой без заклинаний', 'Win a fight without spells'),
      c('hard', 'Пройти бой, бросая во врагов только предметы', 'Win a fight only by throwing items'),
    ],
  },
  {
    id: 'hollow',
    title: 'Hollow Knight',
    match: ['hollowknight', 'silksong'],
    items: [
      c('medium', 'Победить босса без лечения', 'Beat a boss without healing'),
      c('hard', 'Пройти область без амулетов', 'Clear an area without charms'),
      c('insane', 'Победить босса, не получив урона', 'Beat a boss without taking damage'),
    ],
  },
  {
    id: 'factorio',
    title: 'Factorio',
    match: ['factorio', 'satisfactory'],
    items: [
      c('easy', 'Построить завод только из прямых конвейеров', 'Build a factory using only straight belts'),
      c('medium', 'Автоматизировать красную науку за 30 минут', 'Automate red science within 30 minutes'),
      c('hard', 'Запустить ракету без логистических роботов', 'Launch a rocket without logistic robots'),
    ],
  },
  {
    id: 'r6',
    title: 'Rainbow Six Siege',
    match: ['rainbowsix'],
    items: [
      c('easy', 'Сыграть на случайном оперативнике', 'Play a random operator'),
      c('medium', 'Выиграть раунд, не выходя из одной комнаты', 'Win a round without leaving one room'),
      c('hard', 'Сделать 3 убийства через стену', 'Get 3 wallbang kills'),
    ],
  },
  {
    id: 'racing',
    title: 'Forza Horizon / Forza Motorsport',
    match: ['forza'],
    items: [
      c('easy', 'Проехать гонку на самой медленной машине гаража', 'Race with the slowest car in your garage'),
      c('medium', 'Выиграть гонку с видом из кабины', 'Win a race in cockpit view'),
      c('hard', 'Пройти гонку без единого касания', 'Finish a race without any contact'),
    ],
  },
];

export const GENRE_PACKS: { id: string; match: string[]; title: Localized; items: ChallengeTpl[] }[] = [
  {
    id: 'shooter',
    match: ['shooter', 'шутер', 'action', 'экшен', 'fps'],
    title: { ru: 'Шутеры и экшен', en: 'Shooters & action' },
    items: [
      c('easy', 'Сыграть 30 минут с непривычной чувствительностью мыши', 'Play 30 minutes with an unusual mouse sensitivity'),
      c('medium', 'Пройти уровень, используя только стартовое оружие', 'Finish a level using only the starting weapon'),
      c('hard', 'Сыграть сессию без перезарядки вручную', 'Play a session without manual reloads'),
      c('insane', 'Пройти миссию без получения урона', 'Finish a mission without taking damage'),
    ],
  },
  {
    id: 'rpg',
    match: ['rpg', 'ролев'],
    title: { ru: 'Ролевые игры', en: 'RPGs' },
    items: [
      c('easy', 'Создать персонажа со случайной внешностью и классом', 'Create a character with random looks and class'),
      c('medium', 'Не использовать зелья до следующего босса', "Don't use potions until the next boss"),
      c('hard', 'Пройти квест, не открывая карту', 'Finish a quest without opening the map'),
      c('insane', 'Не повышать уровень снаряжения целую главу', "Don't upgrade gear for a whole chapter"),
    ],
  },
  {
    id: 'strategy',
    match: ['strategy', 'стратег', 'simulation', 'симулятор'],
    title: { ru: 'Стратегии и симуляторы', en: 'Strategy & simulation' },
    items: [
      c('easy', 'Сыграть за случайную фракцию', 'Play a random faction'),
      c('medium', 'Победить, не строя оборонительных сооружений', 'Win without building defenses'),
      c('hard', 'Победить на сложности выше обычной', 'Win on a higher difficulty than usual'),
      c('insane', 'Выиграть партию без паузы', 'Win a match without pausing'),
    ],
  },
  {
    id: 'racing',
    match: ['racing', 'гонк', 'sports', 'спорт'],
    title: { ru: 'Гонки и спорт', en: 'Racing & sports' },
    items: [
      c('easy', 'Выбрать случайную команду или машину', 'Pick a random team or car'),
      c('medium', 'Победить, стартуя последним', 'Win starting from last place'),
      c('hard', 'Отключить все помощники управления', 'Turn off all driving/play assists'),
    ],
  },
  {
    id: 'indie',
    match: ['indie', 'инди', 'adventure', 'приключ', 'casual', 'казуал'],
    title: { ru: 'Инди и приключения', en: 'Indie & adventure' },
    items: [
      c('easy', 'Найти один секрет или пасхалку', 'Find a secret or an easter egg'),
      c('medium', 'Пройти главу без подсказок и гайдов', 'Finish a chapter without hints or guides'),
      c('hard', 'Пройти уровень, не умирая', 'Finish a level without dying'),
    ],
  },
];

export const ANY_PACK: ChallengeTpl[] = [
  c('easy', 'Сыграть 30 минут без телефона рядом', 'Play 30 minutes with your phone out of reach'),
  c('easy', 'Поменять настройки графики на «максимум» и сделать скриншот', 'Max out graphics and take a screenshot'),
  c('medium', 'Пройти час игры без быстрого сохранения', 'Play an hour without quicksaves'),
  c('medium', 'Сыграть на один уровень сложности выше', 'Play one difficulty level higher'),
  c('hard', 'Отключить интерфейс (HUD) на 20 минут', 'Turn off the HUD for 20 minutes'),
  c('hard', 'Сыграть сессию только с геймпадом (или только с клавиатурой)', 'Play a session with the input device you use least'),
  c('insane', 'Пройти сложный участок с первой попытки', 'Beat a hard section on the first try'),
];

export function packForGame(g: Game | undefined): Pack | null {
  if (!g) return null;
  const n = normalizeTitle(g.name);
  return GAME_PACKS.find((p) => p.match.some((m) => n.includes(m))) ?? null;
}

export function templatesFor(g: Game | undefined): { items: ChallengeTpl[]; pack: Pack | null } {
  const pack = packForGame(g);
  if (pack) return { items: pack.items, pack };
  const genres = (g?.genres ?? []).join(' ').toLowerCase();
  const gp = GENRE_PACKS.find((p) => p.match.some((m) => genres.includes(m)));
  return { items: [...(gp?.items ?? []), ...ANY_PACK], pack: null };
}

const ORDER: Difficulty[] = ['easy', 'medium', 'hard', 'insane'];

/** Picks `count` distinct challenges, preferring the chosen difficulty. */
export function generate(g: Game | undefined, diff: Difficulty, count: number, rng = Math.random): ChallengeTpl[] {
  const { items } = templatesFor(g);
  const di = ORDER.indexOf(diff);
  const scored = items
    .map((it) => ({ it, d: Math.abs(ORDER.indexOf(it.diff) - di) + rng() * 0.9 }))
    .sort((a, b) => a.d - b.d);
  return scored.slice(0, Math.min(count, scored.length)).map((s) => s.it);
}
