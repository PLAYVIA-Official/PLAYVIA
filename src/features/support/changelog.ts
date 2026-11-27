import type { Localized } from '@/i18n';

const L = (ru: string, en: string): Localized => ({ ru, en });

export const CHANGELOG: { v: string; date: string; items: Localized[] }[] = [
  {
    v: '1.0.1',
    date: '2026-11',
    items: [
      L('Игра больше не считается запущенной, если её клиент работает в фоне (например, Roblox в трее)', 'A game no longer counts as running while its client sits in the background (e.g. Roblox in the tray)'),
      L('Служебные программы рядом с игрой (Roblox Studio, StudioMCP, сервисы) не засчитываются как игровое время', 'Helper tools next to a game (Roblox Studio, StudioMCP, services) no longer count as play time'),
    ],
  },
  {
    v: '1.0.0',
    date: '2026-11',
    items: [
      L('Релизная версия Playvia — все игры с компьютера в одной библиотеке', 'Playvia release version — all your PC games in one library'),
      L('11 платформ: Steam, Epic Games, GOG, Xbox, EA, Ubisoft, Battle.net, Riot, Rockstar, Roblox и другие', '11 platforms: Steam, Epic Games, GOG, Xbox, EA, Ubisoft, Battle.net, Riot, Rockstar, Roblox and more'),
      L('Купленные, но не установленные игры Steam, Epic Games и GOG без ключа API', 'Owned but not installed games from Steam, Epic Games and GOG, no API key needed'),
      L('Обложки, баннеры и описания загружаются автоматически и показываются сразу', 'Artwork, banners and descriptions load automatically and show up instantly'),
      L('Глобальный каталог игр, список желаемого и коллекции', 'Global game catalog, wishlist and collections'),
      L('Рулетка с 7 режимами и выбором источника игр', 'Roulette with 7 modes and a game source picker'),
      L('Испытания по реальным механикам 31 игры, достижения и итоги года', 'Challenges based on the real mechanics of 31 games, achievements and yearly Wrapped'),
      L('Подключение Steam: время игры и настоящие достижения', 'Steam connection: playtime and real achievements'),
      L('Учёт игрового времени и сессий, работа в фоне из трея', 'Playtime and session tracking, background mode from the tray'),
      L('Кнопка «Сбросить всё» и поддержка разработчика через DonationAlerts и DonatePay', '“Reset everything” and developer support via DonationAlerts and DonatePay'),
    ],
  },
];

export const LICENSES: [string, string][] = [
  ['Tauri', 'MIT / Apache-2.0'],
  ['React', 'MIT'],
  ['Motion', 'MIT'],
  ['Lucide', 'ISC'],
  ['Simple Icons', 'CC0-1.0'],
  ['Inter (Fontsource)', 'OFL-1.1'],
  ['Zustand', 'MIT'],
  ['TanStack Virtual', 'MIT'],
  ['html-to-image', 'MIT'],
  ['Tailwind CSS', 'MIT'],
  ['rusqlite / SQLite', 'MIT / Public Domain'],
  ['sysinfo', 'MIT'],
  ['reqwest', 'MIT / Apache-2.0'],
  ['serde', 'MIT / Apache-2.0'],
  ['winreg', 'MIT'],
  ['roxmltree', 'MIT / Apache-2.0'],
  ['RAWG API', 'RAWG Terms of Use (attribution)'],
  ['Steam Web API', 'Steam Web API Terms of Use'],
];
