import type { Localized } from '@/i18n';

const L = (ru: string, en: string): Localized => ({ ru, en });

export const CHANGELOG: { v: string; date: string; items: Localized[] }[] = [
  {
    v: '1.1.0',
    date: '2026-11',
    items: [
      L('Новая официальная аватарка приложения во всех местах, включая установщик и трей', 'New official app icon everywhere, including the installer and tray'),
      L('Челленджи переписаны: база знаний по 31 игре с реальными режимами, картами и механиками, 8 режимов генерации, таймер, серии, сохранение', 'Challenges rebuilt: a knowledge base of 31 games with real modes, maps and mechanics, 8 generation modes, timer, series, saving'),
      L('Подключение Steam: вход через официальную страницу Steam, вся библиотека, неустановленные игры, игровое время, настоящие достижения', 'Steam connection: sign-in via the official Steam page, full library, uninstalled games, playtime, real achievements'),
      L('Раздел «Игровые платформы» в настройках и синхронизация всех платформ', 'Game Platforms settings section and “sync all platforms”'),
      L('Глобальный каталог игр (RAWG), список желаемого, страницы игр каталога', 'Global game catalog (RAWG), wishlist, catalog game pages'),
      L('Обложки и баннеры из нескольких источников: Steam, SteamGridDB, RAWG', 'Artwork from several sources: Steam, SteamGridDB, RAWG'),
      L('Время игры без двойного подсчёта: время платформы + локальные сессии после синхронизации', 'Playtime without double counting: platform time plus local sessions after sync'),
      L('Фоновая работа: расширенное меню трея, пауза отслеживания, автосинхронизация', 'Background mode: extended tray menu, tracking pause, auto-sync'),
      L('Новые разделы: установленные и неустановленные игры, коллекции, игровые сессии', 'New sections: installed and uninstalled games, collections, play sessions'),
      L('Статусы игр, оценки, заметки, скрытие игр, привязка процесса для нестандартных игр', 'Game statuses, ratings, notes, hiding, manual process name for unusual games'),
      L('Рулетка: выбор источника игр и режим «Игра + челлендж»', 'Roulette: game source picker and “Game + challenge” mode'),
      L('Кнопка «Поддержать разработчика»', '“Support the developer” button'),
    ],
  },
  {
    v: '1.0.0',
    date: '2026-11',
    items: [L('Первый выпуск: библиотека, 11 платформ, рулетка, статистика, итоги, достижения, челленджи, совместная рулетка', 'First release: library, 11 platforms, roulette, stats, wrapped, achievements, challenges, group roulette')],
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
