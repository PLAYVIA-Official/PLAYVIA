# Запуск и сборка

## Вариант A. Облачная сборка через GitHub (без установки инструментов)

1. Создайте репозиторий на GitHub и загрузите туда папку проекта.
2. Вкладка **Actions** → «Сборка для Windows» → **Run workflow**.
3. Через 10–20 минут откройте завершённый запуск. Внизу, в разделе **Artifacts**, лежит архив с:
   - `Во что играть_1.0.0_x64-setup.exe` — установщик (NSIS);
   - `Во что играть_1.0.0_x64_ru-RU.msi` — установщик MSI;
   - `vo-chto-igrat-portable-x64.zip` — портативная версия.

Тот же процесс автоматически запускается при пуше тега `v*`, например `v1.0.1`.

## Вариант B. Сборка на своём компьютере

Нужно (один раз):

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Rustlang.Rustup -e
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

WebView2 в Windows 10/11 обычно уже установлен; установщик приложения при необходимости докачает его сам.

Затем в папке проекта:

```powershell
npm install
npm run app:dev      # режим разработки
npm run app:build    # установщики в src-tauri\target\release\bundle\
```

### Если путь к проекту длинный
Компоновщик MSVC не любит пути длиннее 260 символов. Задайте короткую папку сборки:

```powershell
$env:CARGO_TARGET_DIR = "C:\vci-target"
```

### Если антивирус блокирует сборку
Некоторые антивирусы (замечено с Kaspersky) по эвристике блокируют временные `build_script_build.exe`, которые компилятор создаёт при сборке Rust-библиотек. Это ложное срабатывание. Решения: собирать через вариант A, на другом ПК, или добавить исключение и доверенную программу `cargo.exe` в антивирусе. Если исключения не помогают, используйте вариант A.

## Проверки

```powershell
npm run typecheck              # типы TypeScript
npm test                       # модульные тесты логики (vitest)
cd src-tauri; cargo test       # тесты Rust: VDF-парсер, Xbox PFN, аргументы запуска, белый список URI
```

## Сервер комнат

```powershell
cd server
npm install
npm start          # ws://0.0.0.0:8787, порт меняется переменной PORT
```

В приложении: «Друзья» → адрес сервера (`ws://IP:8787`). Для игры через интернет запустите сервер на VPS и откройте порт; для шифрования поставьте перед ним обратный прокси с TLS (`wss://`).

## Обновления

В «Настройки → О приложении» укажите адрес `latest.json` вида:

```json
{ "version": "1.0.1", "url": "https://example.com/releases/1.0.1" }
```

Приложение сравнит версии и предложит открыть страницу загрузки. Для полностью автоматического обновления подключите `tauri-plugin-updater`: сгенерируйте ключи (`npx tauri signer generate`), добавьте публичный ключ в `tauri.conf.json` и подписывайте релизы. Секретный ключ хранится только в CI-секретах, не в коде.

## Подпись установщика

Без сертификата подписи кода Windows SmartScreen при первом запуске покажет предупреждение «Неизвестный издатель». Для публичного распространения нужен сертификат Authenticode (`bundle.windows.certificateThumbprint` в `tauri.conf.json`).
