import type { Localized } from '@/i18n';

const L = (ru: string, en: string): Localized => ({ ru, en });

export const CHANGELOG: { v: string; date: string; items: Localized[] }[] = [
  {
    v: '1.1.1',
    date: '2026-11',
    items: [
      L('Неустановленные игры аккаунта без ключа API: Steam, Epic Games и GOG Galaxy', 'Uninstalled account games without an API key: Steam, Epic Games and GOG Galaxy'),
      L('Обложки для игр не из Steam (Roblox, Epic, GOG и др.) через встроенный каталог RAWG', 'Artwork for non-Steam games (Roblox, Epic, GOG and more) via the built-in RAWG catalog'),
      L('Картинки появляются сразу, описания загружаются в несколько потоков — в первую очередь для установленных игр', 'Artwork shows up instantly; descriptions load in parallel, installed games first'),
      L('Roblox больше не добавляется, если установлен только вместе с Roblox Studio и ни разу не запускался', 'Roblox is no longer added when it was only installed with Roblox Studio and never launched'),
      L('При выключении платформы можно сразу убрать её игры из библиотеки', 'Turning a platform off offers to remove its games from the library'),
      L('Один установщик Playvia_1.1.1_setup.exe с лицензионным соглашением', 'A single Playvia_1.1.1_setup.exe installer with a license agreement'),
      L('Каталог «Все игры» работает сразу, без своего ключа RAWG', 'The “All games” catalog works out of the box, no own RAWG key needed'),
      L('Поддержать разработчика теперь можно и через DonatePay', 'You can now also support the developer via DonatePay'),
      L('Пункт «Сбросить всё»: приложение возвращается в состояние сразу после установки', '“Reset everything”: return the app to its just-installed state'),
      L('Убраны разделы друзей и совместной рулетки', 'Friends and group roulette sections removed'),
      L('Исправлен вылезающий за края текст в настройках, рулетке и карточках платформ', 'Fixed text overflowing in settings, roulette and platform cards'),
    ],
  },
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
