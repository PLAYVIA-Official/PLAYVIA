/**
 * База знаний для тематических челленджей.
 *
 * Каждая игра описана реальными режимами, списками (оружие, карты, боссы, биомы…)
 * и шаблонами заданий, которые используют только существующие механики.
 * Плейсхолдеры: {list} — случайный элемент списка игры, {n:a-b} — число в диапазоне.
 * Данные составлены по официальным материалам и вики игр (состояние на 2025 год).
 * Сезонный контент (локации, оружие) меняется — поэтому в таких играх задания
 * опираются на постоянные механики, а не на конкретный сезон.
 */
import type { Localized } from '@/i18n';

export type Cat =
  | 'exploration'
  | 'survival'
  | 'building'
  | 'combat'
  | 'speed'
  | 'collecting'
  | 'progression'
  | 'team'
  | 'creative'
  | 'restriction';
export type Diff = 'easy' | 'normal' | 'hard' | 'extreme';
export type Play = 'solo' | 'coop' | 'any';

export interface Task {
  id: string;
  cat: Cat;
  diff: Diff;
  minutes: number;
  icon: string;
  title: Localized;
  desc: Localized;
  modes?: string[];
  play?: Play;
  cond?: Localized[];
}

export interface GameKB {
  id: string;
  title: string;
  /** Нормализованные фрагменты названия; '=' в начале — точное совпадение. */
  match: string[];
  genre: Localized;
  features: { building?: boolean; vehicles?: boolean; coop?: boolean; pvp?: boolean; bosses?: boolean; crafting?: boolean };
  modes: { id: string; name: Localized }[];
  lists: Record<string, (string | Localized)[]>;
  tasks: Task[];
}

const L = (ru: string, en: string): Localized => ({ ru, en });
function T(
  id: string,
  cat: Cat,
  diff: Diff,
  minutes: number,
  icon: string,
  title: [string, string],
  desc: [string, string],
  extra: { modes?: string[]; play?: Play; cond?: [string, string][] } = {},
): Task {
  return {
    id,
    cat,
    diff,
    minutes,
    icon,
    title: L(...title),
    desc: L(...desc),
    modes: extra.modes,
    play: extra.play ?? 'any',
    cond: extra.cond?.map((c) => L(...c)),
  };
}

export const KB: GameKB[] = [
  {
    id: 'fortnite',
    title: 'Fortnite',
    match: ['fortnite'],
    genre: L('Королевская битва', 'Battle royale'),
    features: { building: true, vehicles: true, coop: true, pvp: true },
    modes: [
      { id: 'br', name: L('Королевская битва', 'Battle Royale') },
      { id: 'zb', name: L('Нулевая высота', 'Zero Build') },
      { id: 'reload', name: L('Reload', 'Reload') },
    ],
    lists: {
      rarity: [L('Обычное', 'Common'), L('Необычное', 'Uncommon'), L('Редкое', 'Rare'), L('Эпическое', 'Epic'), L('Легендарное', 'Legendary')],
      wclass: [L('дробовики', 'shotguns'), L('пистолеты-пулемёты', 'SMGs'), L('штурмовые винтовки', 'assault rifles'), L('снайперские винтовки', 'sniper rifles'), L('пистолеты', 'pistols')],
    },
    tasks: [
      T('fn_rarity', 'restriction', 'normal', 25, 'Gem', ['Только редкость «{rarity}»', 'Only {rarity} rarity'], ['Весь матч подбирайте и используйте оружие только редкости «{rarity}».', 'Pick up and use only {rarity} weapons for the whole match.'], { modes: ['br', 'zb', 'reload'] }),
      T('fn_two', 'restriction', 'hard', 25, 'Package', ['Два слота под оружие', 'Two weapon slots'], ['Держите в инвентаре не больше двух единиц оружия. Остальные слоты — только лечение и расходники.', 'Carry at most two weapons. Other slots are for heals and consumables only.'], { modes: ['br', 'zb', 'reload'] }),
      T('fn_drop', 'exploration', 'easy', 20, 'MapPin', ['Случайная высадка', 'Random drop'], ['Прыгайте из боевого автобуса над первой именованной локацией на его пути и не меняйте её в полёте.', 'Jump from the Battle Bus over the first named location on its path and don’t change it mid-air.'], { modes: ['br', 'zb'] }),
      T('fn_novehicle', 'restriction', 'normal', 25, 'Ban', ['Без транспорта', 'No vehicles'], ['Сыграйте матч, ни разу не садясь в транспорт.', 'Play a full match without entering any vehicle.'], { modes: ['br', 'zb', 'reload'] }),
      T('fn_chests', 'restriction', 'hard', 25, 'Boxes', ['Только из сундуков', 'Chest loot only'], ['Используйте только оружие из сундуков. Оружие с пола и из выпавшего лута не берите.', 'Use only weapons from chests. No floor loot and no loot dropped by eliminated players.'], { modes: ['br', 'zb'] }),
      T('fn_zb_win', 'combat', 'extreme', 30, 'Trophy', ['Победа без транспорта', 'Victory, no vehicles'], ['Возьмите Королевскую победу в «Нулевой высоте», не садясь в транспорт.', 'Win a Victory Royale in Zero Build without entering any vehicle.'], { modes: ['zb'] }),
      T('fn_noclass', 'restriction', 'normal', 25, 'Ban', ['Без оружия класса «{wclass}»', 'No {wclass}'], ['Сыграйте матч, ни разу не используя {wclass}.', 'Play a match without using {wclass} at all.'], { modes: ['br', 'zb', 'reload'] }),
      T('fn_quiet', 'survival', 'hard', 25, 'Footprints', ['Тихий топ-10', 'Quiet top 10'], ['Войдите в топ-10, сделав не больше {n:0-2} устранений.', 'Reach the top 10 with at most {n:0-2} eliminations.'], { modes: ['br', 'zb'] }),
      T('fn_medic', 'team', 'normal', 25, 'HeartPulse', ['Медик отряда', 'Squad medic'], ['Поднимите или перезагрузите напарников {n:2-4} раза за матч.', 'Revive or reboot your teammates {n:2-4} times in one match.'], { modes: ['br', 'zb', 'reload'], play: 'coop' }),
      T('fn_build', 'building', 'normal', 20, 'Hammer', ['Строитель', 'Builder'], ['За матч поставьте {n:150-300} строительных элементов.', 'Place {n:150-300} building pieces in one match.'], { modes: ['br', 'reload'] }),
    ],
  },
  {
    id: 'cs2',
    title: 'Counter-Strike 2',
    match: ['counterstrike', 'cs2', 'csgo'],
    genre: L('Тактический шутер', 'Tactical shooter'),
    features: { pvp: true, coop: true },
    modes: [
      { id: 'dm', name: L('Бой насмерть', 'Deathmatch') },
      { id: 'casual', name: L('Обычный', 'Casual') },
      { id: 'comp', name: L('Соревновательный / Premier', 'Competitive / Premier') },
      { id: 'wingman', name: L('Напарники', 'Wingman') },
      { id: 'arms', name: L('Гонка вооружений', 'Arms Race') },
    ],
    lists: {
      pistol: ['Desert Eagle', 'USP-S', 'Glock-18', 'P250', 'Five-SeveN', 'Tec-9', 'CZ75-Auto', 'Dual Berettas', 'R8 Revolver'],
      rifle: ['AK-47', 'M4A1-S', 'M4A4', 'FAMAS', 'Galil AR', 'AUG', 'SG 553'],
      smg: ['MAC-10', 'MP9', 'MP7', 'UMP-45', 'P90', 'PP-Bizon', 'MP5-SD'],
      map: ['Dust II', 'Mirage', 'Inferno', 'Nuke', 'Ancient', 'Anubis', 'Overpass', 'Vertigo', 'Train', 'Italy', 'Office'],
    },
    tasks: [
      T('cs_deagle', 'combat', 'normal', 15, 'Crosshair', ['{n:5-10} убийств с Desert Eagle', '{n:5-10} Desert Eagle kills'], ['Сделайте {n:5-10} убийств из Desert Eagle за один матч Deathmatch.', 'Get {n:5-10} Desert Eagle kills in one Deathmatch game.'], { modes: ['dm'] }),
      T('cs_pistol', 'restriction', 'normal', 12, 'Crosshair', ['Только {pistol}', '{pistol} only'], ['Сыграйте матч Deathmatch, используя только {pistol}.', 'Play a Deathmatch game using only the {pistol}.'], { modes: ['dm'] }),
      T('cs_hs', 'combat', 'hard', 15, 'Target', ['{n:10-20} в голову из {rifle}', '{n:10-20} {rifle} headshots'], ['Сделайте {n:10-20} убийств в голову из {rifle} в Deathmatch.', 'Get {n:10-20} headshot kills with the {rifle} in Deathmatch.'], { modes: ['dm'] }),
      T('cs_smg', 'combat', 'hard', 15, 'Zap', ['Пистолет-пулемёт: {smg}', 'SMG: {smg}'], ['Сделайте {n:15-25} убийств из {smg} в Deathmatch.', 'Get {n:15-25} kills with the {smg} in Deathmatch.'], { modes: ['dm'] }),
      T('cs_map', 'exploration', 'easy', 30, 'Map', ['Карта по жребию: {map}', 'Random map: {map}'], ['Сыграйте матч в обычном режиме на карте {map}.', 'Play a Casual match on {map}.'], { modes: ['casual'] }),
      T('cs_pistolround', 'team', 'normal', 40, 'Users', ['Пистолетный раунд', 'Pistol round'], ['Выиграйте пистолетный раунд (первый раунд половины) вместе с командой.', 'Win a pistol round (first round of a half) together with your team.'], { modes: ['comp', 'wingman'] }),
      T('cs_flash', 'team', 'hard', 40, 'Sun', ['Командная флешка', 'Team flash'], ['Ослепите за матч {n:4-8} противников — посмотрите итог в таблице после игры.', 'Blind {n:4-8} enemies in one match — check the post-match stats.'], { modes: ['comp', 'wingman', 'casual'] }),
      T('cs_arms', 'combat', 'normal', 15, 'Swords', ['До золотого ножа', 'To the golden knife'], ['Дойдите до последнего уровня в «Гонке вооружений» и сделайте убийство ножом.', 'Reach the final level in Arms Race and get the knife kill.'], { modes: ['arms'] }),
      T('cs_clutch', 'combat', 'extreme', 40, 'Trophy', ['Клатч', 'Clutch'], ['Выиграйте раунд, оставшись последним живым в команде против двух и более противников.', 'Win a round as the last player alive on your team against two or more enemies.'], { modes: ['comp', 'wingman', 'casual'] }),
    ],
  },
  {
    id: 'minecraft',
    title: 'Minecraft',
    match: ['minecraft'],
    genre: L('Песочница, выживание', 'Sandbox, survival'),
    features: { building: true, crafting: true, coop: true, bosses: true },
    modes: [
      { id: 'survival', name: L('Выживание', 'Survival') },
      { id: 'hardcore', name: L('Хардкор', 'Hardcore') },
      { id: 'creative', name: L('Творческий', 'Creative') },
    ],
    lists: {
      material: [L('еловые доски', 'spruce planks'), L('берёзовые доски', 'birch planks'), L('доски вишни', 'cherry planks'), L('бамбуковые доски', 'bamboo planks'), L('глубинный сланец', 'deepslate'), L('терракота', 'terracotta'), L('песчаник', 'sandstone'), L('медь', 'copper'), L('кварц', 'quartz'), L('кирпичи из грязи', 'mud bricks')],
      biome: [L('Пустыня', 'Desert'), L('Джунгли', 'Jungle'), L('Снежная равнина', 'Snowy Plains'), L('Пустошь', 'Badlands'), L('Грибные поля', 'Mushroom Fields'), L('Вишнёвая роща', 'Cherry Grove'), L('Тёмный лес', 'Dark Forest'), L('Болото', 'Swamp'), L('Саванна', 'Savanna'), L('Тайга', 'Taiga')],
      structure: [L('Деревня', 'Village'), L('Пустынный храм', 'Desert Pyramid'), L('Храм в джунглях', 'Jungle Pyramid'), L('Подводная крепость', 'Ocean Monument'), L('Крепость Края (Stronghold)', 'Stronghold'), L('Древний город', 'Ancient City'), L('Испытательные залы', 'Trial Chambers'), L('Лесной особняк', 'Woodland Mansion'), L('Аванпост разбойников', 'Pillager Outpost')],
    },
    tasks: [
      T('mc_house', 'building', 'normal', 40, 'Home', ['Дом из материала «{material}»', 'House of {material}'], ['Постройте дом, где основной строительный блок — {material}. Внутри: кровать, сундук, верстак, печь, дверь.', 'Build a house where {material} is the main block. Inside: bed, chest, crafting table, furnace, door.'], { modes: ['survival', 'creative', 'hardcore'] }),
      T('mc_diamonds', 'speed', 'hard', 30, 'Gem', ['Алмазы за 30 минут', 'Diamonds in 30 minutes'], ['В новом мире найдите алмаз за 30 минут реального времени.', 'Find a diamond in a new world within 30 real-time minutes.'], { modes: ['survival', 'hardcore'] }),
      T('mc_nobed', 'survival', 'normal', 20, 'Moon', ['Ночь без кровати', 'Night without a bed'], ['Переживите ночь без кровати и не прячась в закрытой норе 1×1.', 'Survive a night without a bed and without hiding in a sealed 1×1 hole.'], { modes: ['survival', 'hardcore'] }),
      T('mc_farm', 'building', 'hard', 60, 'Wheat', ['Автоматическая ферма', 'Automatic farm'], ['Постройте автоматическую ферму: например, тростника на поршнях с наблюдателем или пшеницы с жителем-фермером.', 'Build an automatic farm, e.g. sugar cane with pistons and an observer, or wheat with a farmer villager.'], { modes: ['survival', 'hardcore', 'creative'] }),
      T('mc_biome', 'exploration', 'normal', 40, 'Compass', ['Экспедиция: {biome}', 'Expedition: {biome}'], ['Найдите биом «{biome}» и разбейте там лагерь с кроватью и сундуком.', 'Find a {biome} biome and set up a camp with a bed and a chest.'], { modes: ['survival', 'hardcore'] }),
      T('mc_structure', 'exploration', 'normal', 45, 'Landmark', ['Найти: {structure}', 'Find: {structure}'], ['Найдите и исследуйте структуру «{structure}».', 'Find and explore a {structure}.'], { modes: ['survival', 'hardcore'] }),
      T('mc_under', 'building', 'hard', 60, 'Pickaxe', ['Подземная база', 'Underground base'], ['Постройте базу целиком ниже уровня Y=0, в слое глубинного сланца.', 'Build a base entirely below Y=0, in the deepslate layer.'], { modes: ['survival', 'hardcore', 'creative'] }),
      T('mc_dragon', 'progression', 'extreme', 240, 'Skull', ['Победить Эндер-дракона', 'Defeat the Ender Dragon'], ['Пройдите путь от нового мира до победы над Эндер-драконом.', 'Go from a fresh world to defeating the Ender Dragon.'], { modes: ['survival', 'hardcore'] }),
      T('mc_village', 'team', 'normal', 60, 'Users', ['Общая деревня', 'Shared village'], ['Вместе с друзьями постройте поселение из 4 домов — у каждого свой стиль.', 'Build a settlement of 4 houses with friends — each in its own style.'], { modes: ['survival', 'creative'], play: 'coop' }),
    ],
  },
  {
    id: 'rust',
    title: 'Rust',
    match: ['=rust'],
    genre: L('Выживание, PvP', 'Survival, PvP'),
    features: { building: true, crafting: true, vehicles: true, pvp: true, coop: true },
    modes: [{ id: 'vanilla', name: L('Ванильный сервер', 'Vanilla server') }],
    lists: {
      monument: ['Launch Site', 'Military Tunnels', 'Airfield', 'Train Yard', 'Water Treatment Plant', 'Power Plant', 'The Dome', 'Harbor', 'Satellite Dish', 'Sewer Branch'],
      resource: [L('дерево', 'wood'), L('камень', 'stone'), L('металлическая руда', 'metal ore'), L('серная руда', 'sulfur ore')],
      wcat: [L('луки и арбалеты', 'bows and crossbows'), L('пистолеты (револьвер, P250, полуавтоматический пистолет)', 'pistols (Revolver, P250, Semi-Automatic Pistol)'), L('примитивное оружие (копья, лук, Eoka)', 'primitive weapons (spears, bow, Eoka)')],
    },
    tasks: [
      T('ru_snow', 'building', 'normal', 60, 'Snowflake', ['База в снегах', 'Snow base'], ['Постройте базу со шкафом (Tool Cupboard) в снежном биоме.', 'Build a base with a Tool Cupboard in the snow biome.']),
      T('ru_res', 'collecting', 'normal', 60, 'Pickaxe', ['Добыча: {resource}', 'Gather: {resource}'], ['Добудьте {n:5000-15000} ед. ресурса «{resource}» за одну сессию.', 'Gather {n:5000-15000} {resource} in one session.']),
      T('ru_monument', 'exploration', 'hard', 30, 'Radar', ['Монумент: {monument}', 'Monument: {monument}'], ['Исследуйте монумент {monument} и вернитесь на базу с лутом.', 'Explore {monument} and get back home with the loot.']),
      T('ru_shape', 'creative', 'normal', 60, 'Triangle', ['Необычная база', 'Unusual base'], ['Постройте двухэтажную базу только на треугольных фундаментах (не меньше 6).', 'Build a two-floor base on triangle foundations only (at least 6).']),
      T('ru_weapons', 'restriction', 'hard', 60, 'Crosshair', ['Только {wcat}', '{wcat} only'], ['Всю сессию используйте только {wcat}.', 'Use only {wcat} for the whole session.']),
      T('ru_start', 'survival', 'easy', 45, 'Tent', ['Первый час', 'First hour'], ['Переживите первый час после спавна и постройте домик 2×1 с дверью и замком.', 'Survive your first hour and build a 2×1 with a door and a lock.']),
      T('ru_scrap', 'collecting', 'normal', 45, 'Recycle', ['Скрап на переработчике', 'Recycler scrap'], ['Переработайте компоненты на переработчике и получите {n:300-600} скрапа.', 'Recycle components and get {n:300-600} scrap.']),
    ],
  },
  {
    id: 'gmod',
    title: "Garry's Mod",
    match: ['garrysmod'],
    genre: L('Физическая песочница', 'Physics sandbox'),
    features: { building: true, vehicles: true, coop: true, pvp: true },
    modes: [
      { id: 'sandbox', name: L('Sandbox', 'Sandbox') },
      { id: 'ttt', name: L('Trouble in Terrorist Town', 'Trouble in Terrorist Town') },
      { id: 'prophunt', name: L('Prop Hunt', 'Prop Hunt') },
      { id: 'darkrp', name: L('DarkRP', 'DarkRP') },
    ],
    lists: { shape: [L('башни', 'a tower'), L('пирамиды', 'a pyramid'), L('моста', 'a bridge'), L('корабля', 'a ship')] },
    tasks: [
      T('gm_car', 'building', 'normal', 30, 'Car', ['Машина из пропов', 'Prop car'], ['Соберите ездящую машину из пропов с помощью инструментов Wheel и Weld.', 'Build a working car from props using the Wheel and Weld tools.'], { modes: ['sandbox'] }),
      T('gm_mech', 'creative', 'hard', 40, 'Cog', ['Работающий механизм', 'Working contraption'], ['Соберите механизм на Thruster, Hoverball или Rope, который срабатывает по клавише Numpad.', 'Build a contraption with Thrusters, Hoverballs or Ropes triggered by a Numpad key.'], { modes: ['sandbox'] }),
      T('gm_build', 'building', 'normal', 40, 'Building', ['Здание в форме {shape}', 'Building shaped like {shape}'], ['Постройте здание в форме {shape} из пропов PHX.', 'Build something shaped like {shape} using PHX props.'], { modes: ['sandbox'] }),
      T('gm_scene', 'creative', 'easy', 20, 'Camera', ['Сцена для скриншота', 'Screenshot scene'], ['Расставьте 3+ рагдолла в позах с помощью Physgun, поставьте камеру и сделайте скриншот.', 'Pose 3+ ragdolls with the Physgun, place a camera and take a screenshot.'], { modes: ['sandbox'] }),
      T('gm_det', 'team', 'normal', 20, 'Search', ['Детектив с ДНК-сканером', 'DNA detective'], ['Играя за детектива, найдите предателя с помощью DNA Scanner.', 'As the Detective, find a traitor using the DNA Scanner.'], { modes: ['ttt'] }),
      T('gm_traitor', 'restriction', 'hard', 20, 'Ban', ['Предатель без магазина', 'Shopless traitor'], ['Выиграйте раунд за предателя, не купив ничего в магазине.', 'Win a round as a traitor without buying anything from the shop.'], { modes: ['ttt'] }),
      T('gm_prop', 'survival', 'normal', 20, 'Box', ['Мастер маскировки', 'Master of disguise'], ['Переживите {n:2-4} раунда подряд, играя за проп.', 'Survive {n:2-4} rounds in a row as a prop.'], { modes: ['prophunt'] }),
      T('gm_hunter', 'combat', 'normal', 20, 'Crosshair', ['Охотник', 'Hunter'], ['Найдите {n:2-3} пропа за один раунд.', 'Find {n:2-3} props in a single round.'], { modes: ['prophunt'] }),
      T('gm_rp', 'progression', 'normal', 40, 'Briefcase', ['Честный заработок', 'Honest living'], ['Заработайте {n:5000-20000}$ законной профессией, соблюдая правила сервера.', 'Earn ${n:5000-20000} with a legal job, following the server rules.'], { modes: ['darkrp'] }),
    ],
  },
  {
    id: 'ets2',
    title: 'Euro Truck Simulator 2',
    match: ['eurotrucksimulator2'],
    genre: L('Симулятор грузоперевозок', 'Truck driving simulator'),
    features: { vehicles: true, coop: true },
    modes: [
      { id: 'career', name: L('Карьера', 'Career') },
      { id: 'convoy', name: L('Конвой', 'Convoy') },
    ],
    lists: { city: ['Berlin', 'Hamburg', 'München', 'Frankfurt am Main', 'Köln', 'Dortmund', 'Amsterdam', 'Rotterdam', 'Brussel', 'London', 'Manchester', 'Wien', 'Praha', 'Zürich'] },
    tasks: [
      T('ets_nodmg', 'restriction', 'normal', 40, 'ShieldCheck', ['Без повреждений', 'Zero damage'], ['Доставьте груз с 0% повреждений.', 'Deliver a cargo with 0% damage.']),
      T('ets_500', 'restriction', 'hard', 60, 'Gauge', ['500 км без нарушений', '500 km, no fines'], ['Проедьте 500 км без единого штрафа: скорость, красный свет, выключенные фары.', 'Drive 500 km without a single fine: speeding, red lights, headlights.']),
      T('ets_night', 'restriction', 'normal', 40, 'Moon', ['Ночной рейс', 'Night run'], ['Выполните доставку, которая целиком проходит ночью по игровому времени (22:00–06:00).', 'Complete a delivery that happens entirely at night in game time (22:00–06:00).']),
      T('ets_city', 'exploration', 'easy', 40, 'MapPin', ['Рейс в {city}', 'Delivery to {city}'], ['Возьмите заказ с доставкой в {city}.', 'Take a job with {city} as the destination.']),
      T('ets_manual', 'restriction', 'hard', 45, 'Cog', ['Ручная коробка', 'Manual gearbox'], ['Выполните доставку на ручной коробке передач.', 'Complete a delivery using a manual transmission.']),
      T('ets_eco', 'restriction', 'hard', 50, 'Fuel', ['Экономичный рейс', 'Eco run'], ['Проедьте рейс длиной {n:300-600} км со средним расходом ниже 30 л/100 км.', 'Drive a {n:300-600} km job with average consumption under 30 l/100 km.']),
      T('ets_convoy', 'team', 'normal', 60, 'Users', ['Колонна', 'Convoy'], ['Проедьте с друзьями в режиме Конвой одним маршрутом до общей точки назначения.', 'Drive with friends in Convoy mode along one route to a shared destination.'], { modes: ['convoy'], play: 'coop' }),
    ],
  },
  {
    id: 'terraria',
    title: 'Terraria',
    match: ['terraria'],
    genre: L('Песочница, приключения', 'Sandbox adventure'),
    features: { building: true, crafting: true, bosses: true, coop: true },
    modes: [
      { id: 'classic', name: L('Классический', 'Classic') },
      { id: 'expert', name: L('Эксперт', 'Expert') },
      { id: 'master', name: L('Мастер', 'Master') },
    ],
    lists: {
      boss: [L('Король слизней', 'King Slime'), L('Глаз Ктулху', 'Eye of Cthulhu'), L('Пожиратель миров / Мозг Ктулху', 'Eater of Worlds / Brain of Cthulhu'), L('Королева пчёл', 'Queen Bee'), L('Скелетрон', 'Skeletron'), L('Циклоп-олень', 'Deerclops')],
      biome: [L('Порча / Багрянец', 'Corruption / Crimson'), L('Джунгли', 'Jungle'), L('Снежный биом', 'Snow'), L('Пустыня', 'Desert'), L('Светящиеся грибы', 'Glowing Mushroom'), L('Небесные острова', 'Floating Islands'), L('Подземный мир', 'The Underworld')],
      ore: [L('медь или олово', 'copper or tin'), L('железо или свинец', 'iron or lead'), L('серебро или вольфрам', 'silver or tungsten'), L('золото или платина', 'gold or platinum'), L('метеорит', 'meteorite'), L('адский камень', 'hellstone')],
      cls: [L('ближний бой', 'melee'), L('стрельба', 'ranged'), L('магия', 'magic'), L('призыв', 'summoning')],
    },
    tasks: [
      T('tr_boss', 'combat', 'hard', 60, 'Skull', ['Босс: {boss}', 'Boss: {boss}'], ['Победите босса «{boss}», доступного на вашем этапе игры.', 'Defeat {boss}, available at your stage of progression.']),
      T('tr_ore', 'collecting', 'normal', 30, 'Pickaxe', ['Руда: {ore}', 'Ore: {ore}'], ['Добудьте {n:30-60} руды ({ore}).', 'Mine {n:30-60} {ore} ore.']),
      T('tr_town', 'building', 'normal', 45, 'Home', ['Поселение NPC', 'NPC town'], ['Постройте жилища для {n:5-8} NPC: стены, свет, стол, стул и дверь в каждом.', 'Build housing for {n:5-8} NPCs: walls, light, table, chair and door in each.']),
      T('tr_biome', 'exploration', 'normal', 30, 'Compass', ['Исследовать: {biome}', 'Explore: {biome}'], ['Исследуйте биом «{biome}» и вернитесь с находками.', 'Explore the {biome} and bring something back.']),
      T('tr_class', 'restriction', 'hard', 90, 'Swords', ['Класс: {cls}', 'Class: {cls}'], ['До следующего босса наносите урон только оружием класса «{cls}».', 'Until the next boss, deal damage only with {cls} weapons.']),
      T('tr_wof', 'progression', 'extreme', 240, 'Flame', ['Хардмод', 'Hardmode'], ['Победите Стену плоти и откройте Хардмод.', 'Defeat the Wall of Flesh and enter Hardmode.']),
    ],
  },
  {
    id: 'dota2',
    title: 'Dota 2',
    match: ['dota'],
    genre: L('MOBA', 'MOBA'),
    features: { pvp: true, coop: true },
    modes: [
      { id: 'ap', name: L('All Pick', 'All Pick') },
      { id: 'turbo', name: L('Турбо', 'Turbo') },
      { id: 'ad', name: L('Ability Draft', 'Ability Draft') },
    ],
    lists: { pos: [L('1 — керри', '1 — carry'), L('2 — мид', '2 — mid'), L('3 — хардлейн', '3 — offlane'), L('4 — роумер', '4 — soft support'), L('5 — саппорт', '5 — hard support')] },
    tasks: [
      T('dota_random', 'restriction', 'easy', 40, 'Shuffle', ['Случайный герой', 'Random hero'], ['Сыграйте матч на герое, выбранном кнопкой «Случайный».', 'Play a match with a hero chosen by the Random button.']),
      T('dota_pos', 'progression', 'normal', 45, 'Users', ['Позиция {pos}', 'Position {pos}'], ['Сыграйте матч на позиции {pos}.', 'Play a match as position {pos}.'], { modes: ['ap', 'turbo'] }),
      T('dota_wards', 'team', 'normal', 45, 'Eye', ['Видение карты', 'Map vision'], ['Поставьте за матч {n:10-20} Observer Ward.', 'Place {n:10-20} Observer Wards in one match.'], { modes: ['ap', 'turbo'] }),
      T('dota_cs', 'combat', 'hard', 15, 'Coins', ['Добивания', 'Last hits'], ['Сделайте {n:40-65} добиваний к 10-й минуте.', 'Get {n:40-65} last hits by minute 10.'], { modes: ['ap'] }),
      T('dota_blink', 'speed', 'normal', 25, 'Zap', ['Ранний Blink', 'Early Blink'], ['В Турбо соберите Blink Dagger до {n:9-13}-й минуты.', 'In Turbo, get a Blink Dagger before minute {n:9-13}.'], { modes: ['turbo'] }),
      T('dota_nodeath', 'survival', 'extreme', 45, 'Shield', ['Без смертей', 'Deathless'], ['Закончите матч без единой смерти.', 'Finish a match without dying once.']),
    ],
  },
  {
    id: 'valorant',
    title: 'VALORANT',
    match: ['valorant'],
    genre: L('Тактический шутер', 'Tactical shooter'),
    features: { pvp: true, coop: true },
    modes: [
      { id: 'unrated', name: L('Без рейтинга / Рейтинговый', 'Unrated / Competitive') },
      { id: 'swift', name: L('Swiftplay', 'Swiftplay') },
      { id: 'dm', name: L('Бой насмерть', 'Deathmatch') },
      { id: 'tdm', name: L('Командный бой насмерть', 'Team Deathmatch') },
    ],
    lists: { side: ['Classic', 'Shorty', 'Frenzy', 'Ghost', 'Sheriff'], role: [L('Дуэлянт', 'Duelist'), L('Инициатор', 'Initiator'), L('Контроллер', 'Controller'), L('Страж', 'Sentinel')] },
    tasks: [
      T('val_side', 'restriction', 'normal', 12, 'Crosshair', ['Только {side}', '{side} only'], ['Сыграйте Deathmatch, используя только {side}.', 'Play Deathmatch using only the {side}.'], { modes: ['dm'] }),
      T('val_role', 'progression', 'easy', 40, 'UserRound', ['Агент роли «{role}»', '{role} agent'], ['Сыграйте матч на агенте роли «{role}», которым вы почти не играли.', 'Play a match as a {role} agent you rarely use.'], { modes: ['unrated', 'swift'] }),
      T('val_eco', 'team', 'normal', 40, 'Coins', ['Эко-раунд', 'Eco round'], ['Выиграйте раунд, потратив на покупки не больше 1000 кредитов.', 'Win a round spending no more than 1000 credits.'], { modes: ['unrated', 'swift'] }),
      T('val_assist', 'team', 'normal', 40, 'Users', ['Командная игра', 'Team player'], ['Сделайте {n:5-10} ассистов за матч.', 'Get {n:5-10} assists in a match.'], { modes: ['unrated', 'swift', 'tdm'] }),
      T('val_hs', 'combat', 'hard', 12, 'Target', ['{n:15-25} в голову', '{n:15-25} headshots'], ['Сделайте {n:15-25} убийств в голову в Deathmatch.', 'Get {n:15-25} headshot kills in Deathmatch.'], { modes: ['dm'] }),
      T('val_clutch', 'combat', 'extreme', 40, 'Trophy', ['Клатч', 'Clutch'], ['Выиграйте раунд последним живым против двух и более противников.', 'Win a round as the last alive against two or more enemies.'], { modes: ['unrated', 'swift'] }),
    ],
  },
  {
    id: 'apex',
    title: 'Apex Legends',
    match: ['apexlegends'],
    genre: L('Королевская битва', 'Battle royale'),
    features: { pvp: true, coop: true },
    modes: [
      { id: 'br', name: L('Королевская битва', 'Battle Royale') },
      { id: 'mixtape', name: L('Mixtape', 'Mixtape') },
    ],
    lists: { cls: [L('Штурмовик', 'Assault'), L('Застрельщик', 'Skirmisher'), L('Разведчик', 'Recon'), L('Поддержка', 'Support'), L('Контроллер', 'Controller')] },
    tasks: [
      T('ap_cls', 'progression', 'easy', 25, 'UserRound', ['Легенда класса «{cls}»', '{cls} legend'], ['Сыграйте матч легендой класса «{cls}».', 'Play a match as a {cls} legend.']),
      T('ap_beacon', 'team', 'normal', 25, 'HeartPulse', ['Возрождение', 'Respawn'], ['Верните павшего напарника через маяк возрождения.', 'Bring back a fallen teammate at a Respawn Beacon.'], { modes: ['br'], play: 'coop' }),
      T('ap_top5', 'survival', 'normal', 25, 'Shield', ['Топ-5', 'Top 5'], ['Доживите до пятёрки лучших отрядов.', 'Make it to the top 5 squads.'], { modes: ['br'] }),
      T('ap_pistols', 'restriction', 'hard', 25, 'Crosshair', ['Только пистолеты', 'Pistols only'], ['Используйте за матч только пистолеты.', 'Use only pistols for the whole match.'], { modes: ['br', 'mixtape'] }),
      T('ap_damage', 'combat', 'hard', 25, 'Flame', ['{n:1000-2000} урона', '{n:1000-2000} damage'], ['Нанесите {n:1000-2000} урона за один матч.', 'Deal {n:1000-2000} damage in one match.'], { modes: ['br'] }),
    ],
  },
  {
    id: 'gta5',
    title: 'Grand Theft Auto V',
    match: ['grandtheftautov', 'gtav', 'gta5'],
    genre: L('Открытый мир, экшен', 'Open-world action'),
    features: { vehicles: true, coop: true, pvp: true },
    modes: [
      { id: 'story', name: L('Сюжетный режим', 'Story mode') },
      { id: 'online', name: L('GTA Online', 'GTA Online') },
    ],
    lists: { hero: [L('Майкл', 'Michael'), L('Франклин', 'Franklin'), L('Тревор', 'Trevor')] },
    tasks: [
      T('gta_law', 'restriction', 'normal', 20, 'TrafficCone', ['Законопослушный водитель', 'Law-abiding driver'], ['Доедьте из Палето-Бэй до центра Лос-Сантоса без аварий, останавливаясь на красный.', 'Drive from Paleto Bay to downtown Los Santos with no crashes, stopping at red lights.']),
      T('gta_hero', 'exploration', 'easy', 60, 'UserRound', ['День из жизни: {hero}', 'A day as {hero}'], ['Проведите час только за персонажа {hero}: его миссии и занятия.', 'Spend an hour playing only as {hero}: his missions and activities.'], { modes: ['story'] }),
      T('gta_stunt', 'exploration', 'normal', 40, 'Rocket', ['Трюковые прыжки', 'Stunt jumps'], ['Выполните {n:3-5} уникальных трюковых прыжков.', 'Complete {n:3-5} unique stunt jumps.'], { modes: ['story'] }),
      T('gta_chiliad', 'exploration', 'normal', 30, 'Mountain', ['Вершина Чилиад на велосипеде', 'Chiliad by bike'], ['Поднимитесь на вершину горы Чилиад на велосипеде.', 'Ride a bicycle to the top of Mount Chiliad.']),
      T('gta_pistol', 'restriction', 'hard', 40, 'Crosshair', ['Только пистолет', 'Pistol only'], ['Пройдите сюжетную миссию, используя только пистолеты.', 'Complete a story mission using only pistols.'], { modes: ['story'] }),
      T('gta_heist', 'team', 'hard', 90, 'Users', ['Ограбление без смертей', 'Deathless heist'], ['Завершите финал ограбления с командой без единой смерти.', 'Finish a heist finale with your crew without dying.'], { modes: ['online'], play: 'coop' }),
    ],
  },
  {
    id: 'eldenring',
    title: 'ELDEN RING',
    match: ['eldenring'],
    genre: L('Action-RPG', 'Action RPG'),
    features: { bosses: true, coop: true, crafting: true },
    modes: [{ id: 'main', name: L('Основная игра', 'Main game') }],
    lists: { boss: [L('Маргит, Ужасное знамение', 'Margit, the Fell Omen'), L('Годрик Сшитый', 'Godrick the Grafted'), L('Реннала, королева полной луны', 'Rennala, Queen of the Full Moon'), L('Звёздная напасть Радан', 'Starscourge Radahn'), L('Рыцарь Горнила', 'Crucible Knight')] },
    tasks: [
      T('er_ashes', 'restriction', 'hard', 60, 'Ban', ['Без праха духов', 'No Spirit Ashes'], ['Победите босса «{boss}» без праха духов и без помощи других игроков.', 'Defeat {boss} without Spirit Ashes or other players.']),
      T('er_flask', 'restriction', 'extreme', 60, 'FlaskConical', ['Без фляг', 'No flasks'], ['Победите любого главного босса, не используя Фляги багровых слёз.', 'Defeat any main boss without using Flasks of Crimson Tears.']),
      T('er_torrent', 'restriction', 'normal', 60, 'Footprints', ['Пешком', 'On foot'], ['Исследуйте новый регион, не призывая Потока.', 'Explore a new region without summoning Torrent.']),
      T('er_dungeon', 'exploration', 'normal', 45, 'Castle', ['Подземелья', 'Dungeons'], ['Пройдите {n:1-3} подземелья (катакомбы, пещеры или туннели) вместе с их боссами.', 'Clear {n:1-3} dungeons (catacombs, caves or tunnels) including their bosses.']),
      T('er_help', 'team', 'normal', 60, 'Users', ['Помощь путникам', 'Help travellers'], ['Будучи призванным в чужой мир, помогите одолеть {n:2-3} боссов.', 'As a summoned cooperator, help defeat {n:2-3} bosses.'], { play: 'coop' }),
    ],
  },
  {
    id: 'skyrim',
    title: 'The Elder Scrolls V: Skyrim',
    match: ['skyrim'],
    genre: L('RPG, открытый мир', 'Open-world RPG'),
    features: { crafting: true, bosses: true },
    modes: [{ id: 'main', name: L('Основная игра', 'Main game') }],
    lists: { school: [L('Разрушение', 'Destruction'), L('Колдовство', 'Conjuration'), L('Иллюзия', 'Illusion'), L('Изменение', 'Alteration')] },
    tasks: [
      T('sk_mage', 'restriction', 'normal', 60, 'Wand', ['Школа магии: {school}', 'School: {school}'], ['Час играйте, сражаясь только заклинаниями школы «{school}».', 'For an hour, fight only with {school} spells.']),
      T('sk_dragon', 'combat', 'normal', 30, 'Flame', ['Охота на дракона', 'Dragon hunt'], ['Убейте дракона и поглотите его душу.', 'Slay a dragon and absorb its soul.']),
      T('sk_wall', 'exploration', 'normal', 40, 'ScrollText', ['Новое слово силы', 'New Word of Power'], ['Найдите Стену слов и изучите новое слово Крика.', 'Find a Word Wall and learn a new Shout word.']),
      T('sk_noft', 'restriction', 'normal', 90, 'Footprints', ['Без быстрого перемещения', 'No fast travel'], ['Выполните квест целиком без быстрого перемещения.', 'Complete a whole quest without fast travel.']),
      T('sk_smith', 'progression', 'normal', 45, 'Hammer', ['Кузнец', 'Blacksmith'], ['Скуйте полный комплект брони и улучшите его на верстаке.', 'Forge a full armor set and improve it at a workbench.']),
    ],
  },
  {
    id: 'witcher3',
    title: 'The Witcher 3',
    match: ['witcher3', 'thewitcher3'],
    genre: L('RPG, открытый мир', 'Open-world RPG'),
    features: { crafting: true, bosses: true },
    modes: [{ id: 'main', name: L('Основная игра', 'Main game') }],
    lists: { sign: ['Аард / Aard', 'Игни / Igni', 'Ирден / Yrden', 'Квен / Quen', 'Аксий / Axii'] },
    tasks: [
      T('w3_gwent', 'progression', 'normal', 30, 'Layers', ['Гвинт', 'Gwent'], ['Выиграйте {n:3-5} партии в гвинт подряд.', 'Win {n:3-5} Gwent games in a row.']),
      T('w3_contract', 'restriction', 'hard', 45, 'Ban', ['Контракт без знаков', 'Signless contract'], ['Выполните ведьмачий заказ, не используя знаки.', 'Complete a witcher contract without using Signs.']),
      T('w3_sign', 'restriction', 'normal', 40, 'Sparkles', ['Только знак {sign}', '{sign} only'], ['Из знаков используйте только {sign} до конца сессии.', 'Use only the {sign} sign for the rest of the session.']),
      T('w3_race', 'speed', 'normal', 20, 'Rabbit', ['Скачки на Плотве', 'Horse race'], ['Выиграйте любые скачки на Плотве.', 'Win any horse race on Roach.']),
      T('w3_noalch', 'restriction', 'hard', 60, 'FlaskConical', ['Без эликсиров', 'No potions'], ['Пройдите квест с боссом без эликсиров и отваров.', 'Finish a quest with a boss fight without potions or decoctions.']),
    ],
  },
  {
    id: 'stardew',
    title: 'Stardew Valley',
    match: ['stardewvalley'],
    genre: L('Фермерский симулятор', 'Farming sim'),
    features: { building: true, crafting: true, coop: true },
    modes: [{ id: 'main', name: L('Ферма', 'Farm') }],
    lists: {},
    tasks: [
      T('sd_gift', 'progression', 'easy', 30, 'Gift', ['День подарков', 'Gift day'], ['За один игровой день подарите подарки {n:8-15} жителям.', 'Give gifts to {n:8-15} villagers in one in-game day.']),
      T('sd_mono', 'restriction', 'normal', 120, 'Sprout', ['Монокультура', 'Monoculture'], ['Весь сезон выращивайте на полях только одну культуру.', 'Grow only one crop on your fields for a whole season.']),
      T('sd_mines', 'progression', 'hard', 90, 'Pickaxe', ['Шахта: уровень {n:40-120}', 'Mines: level {n:40-120}'], ['Доберитесь до уровня {n:40-120} в шахтах.', 'Reach level {n:40-120} in the Mines.']),
      T('sd_bundle', 'collecting', 'normal', 60, 'Package', ['Набор Общественного центра', 'Community Center bundle'], ['Соберите и сдайте любой набор в Общественном центре.', 'Complete any Community Center bundle.']),
      T('sd_fish', 'collecting', 'normal', 40, 'Fish', ['Рыбный день', 'Fishing day'], ['Поймайте {n:4-8} разных видов рыбы за один день.', 'Catch {n:4-8} different fish species in one day.']),
      T('sd_coop', 'team', 'normal', 90, 'Users', ['Общая ферма', 'Shared farm'], ['С друзьями соберите урожай и отправьте товаров на {n:5000-15000}g за день.', 'With friends, ship {n:5000-15000}g worth of goods in one day.'], { play: 'coop' }),
    ],
  },
  {
    id: 'rocketleague',
    title: 'Rocket League',
    match: ['rocketleague'],
    genre: L('Спорт, аркада', 'Arcade sports'),
    features: { vehicles: true, pvp: true, coop: true },
    modes: [
      { id: 'duel', name: L('Дуэль 1×1', 'Duel 1v1') },
      { id: 'doubles', name: L('Пары 2×2', 'Doubles 2v2') },
      { id: 'standard', name: L('Стандарт 3×3', 'Standard 3v3') },
      { id: 'extra', name: L('Доп. режимы', 'Extra modes') },
    ],
    lists: { extra: ['Hoops', 'Rumble', 'Dropshot', 'Snow Day', 'Heatseeker'] },
    tasks: [
      T('rl_aerial', 'combat', 'normal', 10, 'Rocket', ['Гол с воздуха', 'Aerial goal'], ['Забейте гол в прыжке с ускорением (aerial).', 'Score an aerial goal.']),
      T('rl_hat', 'combat', 'hard', 10, 'Trophy', ['Хет-трик', 'Hat trick'], ['Забейте 3 гола за один матч.', 'Score 3 goals in one match.']),
      T('rl_saves', 'team', 'normal', 10, 'Shield', ['Вратарь', 'Goalkeeper'], ['Сделайте {n:3-6} сейвов за матч.', 'Make {n:3-6} saves in one match.'], { modes: ['doubles', 'standard'] }),
      T('rl_demo', 'combat', 'normal', 10, 'Zap', ['Демолишн', 'Demolition'], ['Взорвите соперников столкновением {n:2-4} раза за матч.', 'Demolish opponents {n:2-4} times in a match.']),
      T('rl_extra', 'exploration', 'easy', 20, 'Shuffle', ['Режим {extra}', '{extra} mode'], ['Сыграйте 2 матча в режиме {extra}.', 'Play 2 matches of {extra}.'], { modes: ['extra'] }),
    ],
  },
  {
    id: 'amongus',
    title: 'Among Us',
    match: ['amongus'],
    genre: L('Социальная дедукция', 'Social deduction'),
    features: { coop: true, pvp: true },
    modes: [
      { id: 'classic', name: L('Классика', 'Classic') },
      { id: 'hns', name: L('Прятки', 'Hide n Seek') },
    ],
    lists: { map: ['The Skeld', 'MIRA HQ', 'Polus', 'The Airship', 'The Fungle'] },
    tasks: [
      T('au_tasks', 'team', 'normal', 15, 'ClipboardCheck', ['Все задания', 'All tasks'], ['Играя за члена экипажа, выполните все свои задания.', 'As a Crewmate, finish all your tasks.'], { modes: ['classic'] }),
      T('au_map', 'exploration', 'easy', 20, 'Map', ['Карта: {map}', 'Map: {map}'], ['Сыграйте 2 игры на карте {map}.', 'Play 2 games on {map}.']),
      T('au_novent', 'restriction', 'hard', 15, 'Ban', ['Без вентиляции', 'No vents'], ['Выиграйте за предателя, ни разу не используя вентиляцию.', 'Win as an Impostor without using vents.'], { modes: ['classic'] }),
      T('au_vote', 'team', 'normal', 15, 'Search', ['Сыщик', 'Detective'], ['На собрании верно вычислите и выгоните предателя.', 'Correctly identify and vote out an Impostor in a meeting.'], { modes: ['classic'] }),
    ],
  },
  {
    id: 'valheim',
    title: 'Valheim',
    match: ['valheim'],
    genre: L('Выживание, исследование', 'Survival exploration'),
    features: { building: true, crafting: true, bosses: true, coop: true, vehicles: true },
    modes: [{ id: 'main', name: L('Мир', 'World') }],
    lists: {
      boss: ['Eikthyr', 'The Elder', 'Bonemass', 'Moder', 'Yagluth', 'The Queen', 'Fader'],
      biome: [L('Луга', 'Meadows'), L('Чёрный лес', 'Black Forest'), L('Болото', 'Swamp'), L('Горы', 'Mountains'), L('Равнины', 'Plains'), L('Туманные земли', 'Mistlands')],
      boat: [L('плот', 'a Raft'), L('карв', 'a Karve'), L('драккар', 'a Longship')],
    },
    tasks: [
      T('vh_boss', 'combat', 'hard', 60, 'Skull', ['Босс: {boss}', 'Boss: {boss}'], ['Призовите и победите босса {boss}.', 'Summon and defeat {boss}.']),
      T('vh_base', 'building', 'normal', 60, 'Home', ['Дом в биоме «{biome}»', 'House in {biome}'], ['Постройте дом с кроватью, огнём и мастерской в биоме «{biome}».', 'Build a house with a bed, fire and workbench in the {biome}.']),
      T('vh_boat', 'exploration', 'normal', 45, 'Sailboat', ['Морской поход', 'Sea voyage'], ['Доплывите на корабле ({boat}) до нового острова и вернитесь.', 'Sail {boat} to a new island and back.']),
      T('vh_coop', 'team', 'normal', 90, 'Users', ['Длинный дом', 'Longhouse'], ['С друзьями постройте общий длинный дом с отдельными кроватями для всех.', 'With friends, build a longhouse with a bed for everyone.'], { play: 'coop' }),
    ],
  },
  {
    id: 'phasmophobia',
    title: 'Phasmophobia',
    match: ['phasmophobia'],
    genre: L('Кооперативный хоррор', 'Co-op horror'),
    features: { coop: true },
    modes: [{ id: 'contract', name: L('Контракт', 'Contract') }],
    lists: {
      map: ['Tanglewood', 'Edgefield', 'Ridgeview', 'Willow', 'Grafton', 'Bleasdale', 'Brownstone High School', 'Prison', 'Sunny Meadows', 'Point Hope', 'Camp Woodwind', 'Maple Lodge'],
      evidence: [L('Спиритбокс', 'Spirit Box'), L('ЭМП 5', 'EMF Level 5'), L('Отпечатки пальцев', 'Ultraviolet / Fingerprints'), L('Призрачный огонёк', 'Ghost Orb'), L('Записи в блокноте', 'Ghost Writing'), L('Минусовая температура', 'Freezing Temperatures'), L('Проектор D.O.T.S.', 'D.O.T.S Projector')],
    },
    tasks: [
      T('ph_noev', 'restriction', 'hard', 25, 'Ban', ['Без улики «{evidence}»', 'No {evidence}'], ['Определите тип призрака, не используя улику «{evidence}».', 'Identify the ghost without using {evidence}.']),
      T('ph_map', 'exploration', 'easy', 25, 'Map', ['Контракт: {map}', 'Contract: {map}'], ['Выполните контракт на карте {map}.', 'Complete a contract on {map}.']),
      T('ph_photo', 'collecting', 'normal', 25, 'Camera', ['Фото призрака', 'Ghost photo'], ['Сделайте фотографию призрака с максимальной оценкой.', 'Take a top-rated photo of the ghost.']),
      T('ph_solo', 'survival', 'hard', 30, 'UserRound', ['В одиночку', 'Solo'], ['Пройдите контракт в одиночку и выживите.', 'Complete a contract solo and survive.'], { play: 'solo' }),
    ],
  },
  {
    id: 'lethalcompany',
    title: 'Lethal Company',
    match: ['lethalcompany'],
    genre: L('Кооперативный хоррор', 'Co-op horror'),
    features: { coop: true },
    modes: [{ id: 'main', name: L('Квота', 'Quota') }],
    lists: { moon: ['Experimentation', 'Assurance', 'Vow', 'Offense', 'March', 'Adamance', 'Rend', 'Dine', 'Titan', 'Artifice', 'Embrion'] },
    tasks: [
      T('lc_quota', 'progression', 'hard', 90, 'Target', ['Квота подряд', 'Quota streak'], ['Выполните квоту {n:2-3} раза подряд.', 'Meet the quota {n:2-3} times in a row.'], { play: 'coop' }),
      T('lc_moon', 'exploration', 'normal', 30, 'Moon', ['Рейс на {moon}', 'Trip to {moon}'], ['Слетайте на луну {moon} и вернитесь с хламом.', 'Fly to {moon} and come back with scrap.']),
      T('lc_nolost', 'team', 'hard', 30, 'Users', ['Без потерь', 'No losses'], ['Завершите день без погибших в команде.', 'Finish a day with no crew deaths.'], { play: 'coop' }),
      T('lc_scrap', 'collecting', 'normal', 30, 'Coins', ['Сборщик', 'Scavenger'], ['Соберите хлама на {n:300-600} кредитов за один день.', 'Collect {n:300-600} worth of scrap in one day.']),
    ],
  },
  {
    id: 'dbd',
    title: 'Dead by Daylight',
    match: ['deadbydaylight'],
    genre: L('Асимметричный хоррор', 'Asymmetric horror'),
    features: { pvp: true, coop: true },
    modes: [
      { id: 'survivor', name: L('Выживший', 'Survivor') },
      { id: 'killer', name: L('Убийца', 'Killer') },
    ],
    lists: {},
    tasks: [
      T('dbd_gens', 'team', 'normal', 15, 'Wrench', ['Генераторы', 'Generators'], ['Почините {n:2-3} генератора за матч.', 'Repair {n:2-3} generators in one trial.'], { modes: ['survivor'] }),
      T('dbd_escape', 'survival', 'hard', 15, 'DoorOpen', ['Побег', 'Escape'], ['Сбегите через ворота или люк.', 'Escape through the exit gates or the hatch.'], { modes: ['survivor'] }),
      T('dbd_unhook', 'team', 'normal', 15, 'HeartPulse', ['Спасатель', 'Rescuer'], ['Снимите союзников с крюка {n:2-3} раза.', 'Unhook teammates {n:2-3} times.'], { modes: ['survivor'] }),
      T('dbd_hooks', 'combat', 'normal', 15, 'Skull', ['Каждый на крюке', 'Everyone hooked'], ['Повесьте на крюк каждого из четырёх выживших хотя бы раз.', 'Hook each of the four survivors at least once.'], { modes: ['killer'] }),
    ],
  },
  {
    id: 'drg',
    title: 'Deep Rock Galactic',
    match: ['deeprockgalactic'],
    genre: L('Кооперативный шутер', 'Co-op shooter'),
    features: { coop: true },
    modes: [{ id: 'mission', name: L('Миссии', 'Missions') }],
    lists: {
      cls: [L('Инженер', 'Engineer'), L('Разведчик', 'Scout'), L('Бурильщик', 'Driller'), L('Пулемётчик', 'Gunner')],
      mission: ['Mining Expedition', 'Egg Hunt', 'On-Site Refining', 'Salvage Operation', 'Point Extraction', 'Escort Duty', 'Elimination'],
    },
    tasks: [
      T('drg_cls', 'progression', 'easy', 30, 'UserRound', ['Класс: {cls}', 'Class: {cls}'], ['Пройдите миссию за класс «{cls}».', 'Complete a mission as {cls}.']),
      T('drg_mission', 'combat', 'hard', 40, 'Pickaxe', ['{mission}, опасность {n:3-5}', '{mission}, hazard {n:3-5}'], ['Завершите миссию {mission} на уровне опасности {n:3-5}.', 'Complete {mission} on Hazard {n:3-5}.']),
      T('drg_nodown', 'survival', 'hard', 35, 'Shield', ['Без падений', 'No downs'], ['Пройдите миссию, ни разу не упав.', 'Finish a mission without going down.']),
      T('drg_gold', 'collecting', 'normal', 30, 'Gem', ['Золото', 'Gold'], ['Добудьте {n:100-250} золота за миссию.', 'Mine {n:100-250} gold in one mission.']),
    ],
  },
  {
    id: 'tf2',
    title: 'Team Fortress 2',
    match: ['teamfortress2'],
    genre: L('Командный шутер', 'Team shooter'),
    features: { pvp: true, coop: true },
    modes: [
      { id: 'payload', name: L('Сопровождение', 'Payload') },
      { id: 'cp', name: L('Захват точек', 'Control Points') },
      { id: 'ctf', name: L('Захват флага', 'Capture the Flag') },
      { id: 'koth', name: L('Царь горы', 'King of the Hill') },
    ],
    lists: { cls: ['Scout', 'Soldier', 'Pyro', 'Demoman', 'Heavy', 'Engineer', 'Medic', 'Sniper', 'Spy'] },
    tasks: [
      T('tf_cls', 'progression', 'easy', 25, 'UserRound', ['Класс: {cls}', 'Class: {cls}'], ['Сыграйте матч только за {cls}.', 'Play a full match as {cls} only.']),
      T('tf_uber', 'team', 'normal', 25, 'HeartPulse', ['Убер-заряды', 'ÜberCharges'], ['За медика используйте {n:3-5} убер-заряда за матч.', 'As Medic, deploy {n:3-5} ÜberCharges in one match.']),
      T('tf_cart', 'team', 'normal', 25, 'TrainFront', ['Толкай тележку', 'Push the cart'], ['Проведите вагонетку до финиша, оставаясь рядом с ней большую часть пути.', 'Escort the cart to the end, staying near it most of the way.'], { modes: ['payload'] }),
    ],
  },
  {
    id: 'l4d2',
    title: 'Left 4 Dead 2',
    match: ['left4dead2'],
    genre: L('Кооперативный шутер', 'Co-op shooter'),
    features: { coop: true },
    modes: [
      { id: 'campaign', name: L('Кампания', 'Campaign') },
      { id: 'realism', name: L('Реализм', 'Realism') },
    ],
    lists: { campaign: ['Dead Center', 'Dark Carnival', 'Swamp Fever', 'Hard Rain', 'The Parish', 'The Passing', 'The Sacrifice', 'No Mercy', 'Crash Course', 'Death Toll', 'Dead Air', 'Blood Harvest', 'Cold Stream', 'The Last Stand'] },
    tasks: [
      T('l4d_exp', 'survival', 'extreme', 90, 'Skull', ['{campaign} на «Эксперте»', '{campaign} on Expert'], ['Пройдите кампанию {campaign} на сложности «Эксперт».', 'Finish {campaign} on Expert difficulty.'], { play: 'coop' }),
      T('l4d_melee', 'restriction', 'hard', 30, 'Swords', ['Только ближний бой', 'Melee only'], ['Пройдите главу, используя только оружие ближнего боя.', 'Finish a chapter using only melee weapons.']),
      T('l4d_camp', 'exploration', 'normal', 60, 'Map', ['Кампания: {campaign}', 'Campaign: {campaign}'], ['Пройдите кампанию {campaign}.', 'Complete {campaign}.']),
    ],
  },
  {
    id: 'hollowknight',
    title: 'Hollow Knight',
    match: ['hollowknight'],
    genre: L('Метроидвания', 'Metroidvania'),
    features: { bosses: true },
    modes: [{ id: 'main', name: L('Основная игра', 'Main game') }],
    lists: {},
    tasks: [
      T('hk_noheal', 'restriction', 'hard', 30, 'Ban', ['Без лечения', 'No healing'], ['Победите следующего босса, не используя Фокус для лечения.', 'Defeat the next boss without Focusing to heal.']),
      T('hk_nocharm', 'restriction', 'hard', 60, 'Ban', ['Без амулетов', 'Charmless'], ['Исследуйте новую область, сняв все амулеты.', 'Explore a new area with no charms equipped.']),
      T('hk_explore', 'exploration', 'normal', 45, 'Map', ['Картограф', 'Cartographer'], ['Купите у Корнифера карту новой области и полностью её исследуйте.', 'Buy a new area map from Cornifer and explore it fully.']),
    ],
  },
  {
    id: 'factorio',
    title: 'Factorio',
    match: ['factorio'],
    genre: L('Стратегия автоматизации', 'Automation strategy'),
    features: { building: true, crafting: true, vehicles: true, coop: true },
    modes: [{ id: 'freeplay', name: L('Свободная игра', 'Freeplay') }],
    lists: {},
    tasks: [
      T('fa_red', 'speed', 'hard', 30, 'FlaskConical', ['Красная наука за 30 минут', 'Red science in 30 min'], ['В новой игре автоматизируйте красные исследовательские пакеты за 30 минут.', 'Automate red science packs within 30 minutes of a new game.']),
      T('fa_rail', 'building', 'normal', 90, 'TrainFront', ['Железная дорога', 'Railway'], ['Постройте железную дорогу с поездом, возящим руду с удалённого месторождения.', 'Build a railway with a train hauling ore from a remote patch.']),
      T('fa_rocket', 'progression', 'extreme', 600, 'Rocket', ['Ракета без роботов', 'Botless rocket'], ['Запустите ракету, не используя логистических роботов.', 'Launch a rocket without logistic robots.']),
    ],
  },
  {
    id: 'cyberpunk',
    title: 'Cyberpunk 2077',
    match: ['cyberpunk2077'],
    genre: L('RPG, открытый мир', 'Open-world RPG'),
    features: { vehicles: true },
    modes: [{ id: 'main', name: L('Основная игра', 'Main game') }],
    lists: {},
    tasks: [
      T('cp_hack', 'restriction', 'hard', 30, 'Cpu', ['Только скрипты', 'Quickhacks only'], ['Выполните заказ, используя только скрипты (quickhacks).', 'Complete a gig using quickhacks only.']),
      T('cp_ghost', 'restriction', 'hard', 30, 'Footprints', ['Призрак', 'Ghost'], ['Выполните заказ без убийств и без поднятой тревоги.', 'Complete a gig with no kills and no alarms.']),
      T('cp_bike', 'exploration', 'easy', 30, 'Bike', ['Ночной Сити на мотоцикле', 'Night City by bike'], ['Объедьте все районы Найт-Сити на мотоцикле.', 'Ride through every district of Night City on a motorcycle.']),
    ],
  },
  {
    id: 'bg3',
    title: "Baldur's Gate 3",
    match: ['baldursgate3'],
    genre: L('Пошаговая RPG', 'Turn-based RPG'),
    features: { coop: true, bosses: true },
    modes: [
      { id: 'balanced', name: L('Баланс / Тактик', 'Balanced / Tactician') },
      { id: 'honour', name: L('Режим доблести', 'Honour Mode') },
    ],
    lists: {},
    tasks: [
      T('bg_nospell', 'restriction', 'hard', 30, 'Ban', ['Без заклинаний', 'No spells'], ['Выиграйте сражение, не используя заклинаний.', 'Win a fight without casting spells.']),
      T('bg_throw', 'creative', 'normal', 20, 'Box', ['Метатель', 'Thrower'], ['Нанесите решающий удар в бою, бросив во врага предмет.', 'Land the finishing blow by throwing an object.']),
      T('bg_honour', 'progression', 'extreme', 120, 'Shield', ['Доблесть', 'Honour'], ['Пройдите акт в Режиме доблести без потери сохранения.', 'Clear an act in Honour Mode without losing the save.'], { modes: ['honour'] }),
    ],
  },
  {
    id: 'roblox',
    title: 'Roblox',
    match: ['=roblox'],
    genre: L('Платформа пользовательских игр', 'User-generated games platform'),
    features: { building: true, coop: true },
    modes: [
      { id: 'play', name: L('Игры (Experiences)', 'Experiences') },
      { id: 'studio', name: L('Roblox Studio', 'Roblox Studio') },
    ],
    lists: {},
    tasks: [
      T('rb_new', 'exploration', 'easy', 45, 'Compass', ['Три новых игры', 'Three new experiences'], ['Сыграйте в 3 игры из раздела «Charts», в которых вы ещё не были.', 'Play 3 experiences from Charts you have never played.'], { modes: ['play'] }),
      T('rb_obby', 'speed', 'normal', 30, 'Timer', ['Обби на время', 'Timed obby'], ['Пройдите обби до конца за 30 минут.', 'Finish an obby within 30 minutes.'], { modes: ['play'] }),
      T('rb_studio', 'creative', 'normal', 60, 'Hammer', ['Своя карта', 'Your own place'], ['Соберите в Roblox Studio простое обби из 10 препятствий и опубликуйте его.', 'Build a 10-obstacle obby in Roblox Studio and publish it.'], { modes: ['studio'] }),
    ],
  },
];

// ---------- Общие жанровые задания (явно помечаются как общие) ----------

export interface GenrePack {
  id: string;
  name: Localized;
  keys: string[];
  tasks: Task[];
}

export const GENRE_PACKS: GenrePack[] = [
  {
    id: 'shooter',
    name: L('Шутер', 'Shooter'),
    keys: ['shooter', 'шутер', 'fps'],
    tasks: [
      T('g_sh_start', 'restriction', 'normal', 30, 'Crosshair', ['Стартовое оружие', 'Starting gear'], ['Пройдите уровень или матч только со стартовым оружием.', 'Finish a level or match with starting weapons only.']),
      T('g_sh_sens', 'restriction', 'easy', 20, 'MousePointer', ['Новая чувствительность', 'New sensitivity'], ['Сыграйте 20 минут с другой чувствительностью мыши.', 'Play 20 minutes with a different mouse sensitivity.']),
      T('g_sh_nodmg', 'survival', 'extreme', 30, 'Shield', ['Без урона', 'Untouched'], ['Пройдите участок без получения урона.', 'Clear a section without taking damage.']),
    ],
  },
  {
    id: 'rpg',
    name: L('RPG', 'RPG'),
    keys: ['rpg', 'ролев', 'role-playing'],
    tasks: [
      T('g_rpg_noheal', 'restriction', 'hard', 60, 'Ban', ['Без зелий', 'No potions'], ['Не используйте лечащие предметы до следующего босса.', 'Use no healing items until the next boss.']),
      T('g_rpg_map', 'exploration', 'normal', 45, 'Compass', ['Без карты', 'No map'], ['Пройдите квест, не открывая карту.', 'Complete a quest without opening the map.']),
      T('g_rpg_build', 'creative', 'easy', 30, 'UserRound', ['Новый билд', 'New build'], ['Создайте персонажа с классом или билдом, которым вы не играли.', 'Make a character with a class or build you never played.']),
    ],
  },
  {
    id: 'strategy',
    name: L('Стратегия', 'Strategy'),
    keys: ['strategy', 'стратег'],
    tasks: [
      T('g_st_faction', 'restriction', 'easy', 60, 'Shuffle', ['Случайная фракция', 'Random faction'], ['Сыграйте партию за случайную фракцию или нацию.', 'Play a game as a random faction or nation.']),
      T('g_st_nodef', 'restriction', 'hard', 60, 'Ban', ['Без обороны', 'No defenses'], ['Победите, не строя оборонительных сооружений.', 'Win without building defensive structures.']),
      T('g_st_harder', 'progression', 'hard', 90, 'TrendingUp', ['Сложнее обычного', 'Step up'], ['Победите на сложность выше вашей обычной.', 'Win one difficulty level above your usual.']),
    ],
  },
  {
    id: 'racing',
    name: L('Гонки и спорт', 'Racing & sports'),
    keys: ['racing', 'гонк', 'sports', 'спорт'],
    tasks: [
      T('g_rc_last', 'combat', 'hard', 20, 'Trophy', ['С последнего места', 'From last place'], ['Победите, стартуя последним.', 'Win starting from last place.']),
      T('g_rc_assist', 'restriction', 'hard', 20, 'Ban', ['Без помощников', 'No assists'], ['Отключите все помощники управления на одну гонку или матч.', 'Turn off all driving/play assists for one race or match.']),
      T('g_rc_random', 'exploration', 'easy', 20, 'Shuffle', ['Случайная машина или команда', 'Random car or team'], ['Сыграйте на случайно выбранной машине или команде.', 'Play with a randomly chosen car or team.']),
    ],
  },
  {
    id: 'survival',
    name: L('Выживание и песочница', 'Survival & sandbox'),
    keys: ['survival', 'выживан', 'sandbox', 'песочниц', 'crafting', 'open world'],
    tasks: [
      T('g_sv_day', 'survival', 'normal', 30, 'Sun', ['Первый день', 'First day'], ['В новой игре переживите первый игровой день, построив укрытие.', 'Survive the first in-game day in a new game and build a shelter.']),
      T('g_sv_base', 'building', 'normal', 60, 'Home', ['Необычная база', 'Unusual base'], ['Постройте базу в самом неудобном месте, которое найдёте.', 'Build a base in the most awkward spot you can find.']),
      T('g_sv_gather', 'collecting', 'easy', 40, 'Pickaxe', ['Запасы', 'Stockpile'], ['Соберите запас каждого базового ресурса игры.', 'Stockpile every basic resource in the game.']),
    ],
  },
  {
    id: 'horror',
    name: L('Хоррор', 'Horror'),
    keys: ['horror', 'хоррор', 'ужас'],
    tasks: [
      T('g_hr_light', 'restriction', 'hard', 30, 'Moon', ['В темноте', 'In the dark'], ['Пройдите главу, как можно реже пользуясь фонарём.', 'Clear a chapter using your light as little as possible.']),
      T('g_hr_head', 'survival', 'normal', 30, 'Headphones', ['В наушниках', 'Headphones on'], ['Играйте 30 минут в наушниках при выключенном свете.', 'Play 30 minutes with headphones and the lights off.']),
    ],
  },
  {
    id: 'indie',
    name: L('Инди и приключения', 'Indie & adventure'),
    keys: ['indie', 'инди', 'adventure', 'приключ', 'casual', 'казуал', 'platformer', 'платформ', 'puzzle', 'головолом'],
    tasks: [
      T('g_in_secret', 'exploration', 'easy', 30, 'Sparkles', ['Секрет', 'Secret'], ['Найдите секрет или пасхалку.', 'Find a secret or an easter egg.']),
      T('g_in_noguide', 'restriction', 'normal', 45, 'Ban', ['Без гайдов', 'No guides'], ['Пройдите главу без подсказок и гайдов.', 'Clear a chapter without hints or guides.']),
      T('g_in_nodeath', 'survival', 'hard', 30, 'Shield', ['Без смертей', 'Deathless'], ['Пройдите уровень, ни разу не умерев.', 'Finish a level without dying.']),
    ],
  },
  {
    id: 'any',
    name: L('Любая игра', 'Any game'),
    keys: [],
    tasks: [
      T('g_any_phone', 'restriction', 'easy', 30, 'Ban', ['Без телефона', 'Phone away'], ['Сыграйте 30 минут, убрав телефон в другую комнату.', 'Play 30 minutes with your phone in another room.']),
      T('g_any_hud', 'restriction', 'hard', 20, 'EyeOff', ['Без интерфейса', 'No HUD'], ['Если игра позволяет, отключите HUD на 20 минут.', 'If the game allows it, play 20 minutes with the HUD off.']),
      T('g_any_harder', 'progression', 'normal', 45, 'TrendingUp', ['На уровень сложнее', 'One step harder'], ['Сыграйте на один уровень сложности выше обычного.', 'Play one difficulty level above your usual.']),
      T('g_any_shot', 'creative', 'easy', 20, 'Camera', ['Кадр дня', 'Shot of the day'], ['Сделайте красивый скриншот игрового мира.', 'Take a beautiful screenshot of the game world.']),
    ],
  },
];
