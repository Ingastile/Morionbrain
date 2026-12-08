# Второй мозг (MVP)

Личный второй мозг: бесконечная майндкарта с карточками, заметки (TipTap), задачи
с дедлайнами и Kanban, месячный календарь, рисование от руки (tldraw), вложения,
глобальный поиск (Fuse.js). Offline-first: все данные — в IndexedDB (Dexie) +
файлы вложений в каталоге данных приложения. Интерфейс — только на русском,
без единой горячей клавиши: всё делается кнопками, меню и контекстными меню.

## Стек

Tauri 2 (Rust) · React 18 + TypeScript (strict) + Vite + Tailwind CSS ·
@xyflow/react (канвас) · tldraw (рисование) · TipTap (заметки) ·
Zustand + Immer (состояние) · Dexie (IndexedDB) · date-fns · fuse.js ·
lucide-react · framer-motion · плагины Tauri: notification, fs, dialog, store.

## Быстрый старт (dev)

```bash
npm install
npm run tauri dev        # десктоп-окно с hot reload
# либо без Tauri (браузерный режим с fallback-ами):
npm run dev              # http://localhost:1420
```

## Разработка

Нужен Node 20+ (в CI — 20) и установленные зависимости: `npm install`.

### Проверки

| Команда                | Что делает                                                                 |
| ---------------------- | -------------------------------------------------------------------------- |
| `npm run typecheck`    | Типы через `tsc --noEmit`: строгий режим, ничего не собирает               |
| `npm run lint`         | ESLint по `src/`: TypeScript + правила хуков React                         |
| `npm run test`         | Vitest один прогон: шаблоны досок и утилиты                                |
| `npm run test:watch`   | Vitest в режиме наблюдения                                                 |
| `npm run check`        | Типы, линтер и тесты подряд — то же, что CI, но без запрета предупреждений |
| `npm run format`       | Prettier по `src/**/*.{ts,tsx,css}`                                        |
| `npm run format:check` | Только проверка форматирования, без правок                                 |

Отдельно про `npm run build`: это `tsc --noEmit && vite build`, поэтому успешная
сборка уже означает, что типы сходятся.

Тесты — Vitest (`vitest.config.ts`, окружение `node`), файлы лежат рядом с кодом:
`src/utils.test.ts`, `src/templates.test.ts`. Проверяется чистая логика — сборка
шаблонов досок и утилиты, без IndexedDB и DOM.

Настройки форматирования — `.prettierrc`: одинарные кавычки, 100 символов в
строке, запятые в конце, переводы строк LF. ESLint — `eslint.config.js` (flat
config): игнорируются `dist`, `src-tauri`, `node_modules`; `no-explicit-any`
отключён, неиспользуемые переменные дают предупреждение (аргументы с `_` не
ругаются).

`npm run format` проходит только по `src/` — README, `package.json` и прочие
`.md`/`.json` форматируются хуком при коммите.

### Хуки (husky)

`npm install` запускает скрипт `prepare` → `husky`, и хук `.husky/pre-commit`
включается сам. Хук один и делает одно: `npx lint-staged`.

Что происходит при `git commit`:

- `*.{ts,tsx}` → `eslint --fix`, затем `prettier --write`;
- `*.{css,json,md}` → `prettier --write`.

То есть к закоммиченным файлам применяются автоисправимые замечания и
форматирование, а коммит падает, если ESLint нашёл что-то, что сам не чинит.
Обойти хук можно через `git commit --no-verify`, но ровно то же самое упадёт в
CI — быстрее исправить локально.

Если хуки не срабатывают (клон без установки зависимостей, обновление husky):

```bash
npm install        # или отдельно:
npm run prepare
```

### CI

`.github/workflows/ci.yml` на каждый push и pull request в `main` запускает два
джоба.

**`check`** — фронтенд:

1. `npm ci`;
2. `npx tsc --noEmit`;
3. `npx eslint . --ext .ts,.tsx --max-warnings=0` — строже локального
   `npm run lint`: проверяется весь репозиторий, и любое предупреждение валит
   сборку;
4. `npx vitest run`;
5. `npm run build`, готовый `dist/` уходит артефактом.

**`rust`** — бэкенд Tauri: ставит системные библиотеки (webkit2gtk и прочее из
раздела сборки), затем `cargo check --all-targets` и
`cargo clippy --all-targets -- -D warnings`. Предупреждения clippy валят CI —
если добавил код с warning-ом, лучше починить сразу.

Релизы собираются не здесь, а по тегам `v*`: `.github/workflows/release-linux.yml`
и `release-android.yml` (см. разделы сборки ниже).

## Сборка для Linux Debian (.deb — основной, AppImage — дополнительно)

1. Системные зависимости:

```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev pkg-config
```

2. Rust (если не установлен):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env
```

3. Иконки (уже сгенерированы в `src-tauri/icons/`; чтобы заменить на свои):

```bash
npm run tauri icon path/to/icon-1024.png
```

4. Сборка:

```bash
npm install
npm run tauri build
```

Готовые пакеты:

- `.deb` → `src-tauri/target/release/bundle/deb/`
- AppImage → `src-tauri/target/release/bundle/appimage/`

Установка: `sudo dpkg -i src-tauri/target/release/bundle/deb/*.deb`

## Сборка APK для Android

1. Установить **Java 17**, **Android SDK + NDK** (через Android Studio или
   `sdkmanager "platform-tools" "platforms;android-34" "ndk;27.3.13750724" "build-tools;34.0.0"`).
2. Задать переменные окружения:

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export NDK_HOME=$ANDROID_HOME/ndk/27.3.13750724
```

Версия NDK — **27.3.13750724**, платформа — **android-34**, build-tools —
**34.0.0**. Та же версия зафиксирована в `.github/workflows/release-android.yml`
(`ANDROID_NDK_VERSION`), так что локальная сборка и релизный APK собираются одним
и тем же NDK. Менять — в двух местах сразу: здесь и в env workflow.

3. Rust-таргеты:

```bash
rustup target add aarch64-linux-android armv7-linux-androideabi \
  i686-linux-android x86_64-linux-android
```

4. Инициализация и сборка:

```bash
npm run tauri android init
npm run tauri android build        # debug APK
npm run tauri android build -- --apk --release   # release APK (нужен keystore)
```

APK: `src-tauri/gen/android/app/build/outputs/apk/`.

## Структура

```
second-brain/
├── index.html, package.json, vite.config.ts, vitest.config.ts, tsconfig.json,
│   tailwind.config.js, postcss.config.js, eslint.config.js, .prettierrc,
│   LICENSE, SECURITY.md
├── src/
│   ├── main.tsx, App.tsx, index.css, types.ts, utils.ts, canvasApi.ts, db.ts,
│   │   templates.ts, *.test.ts (vitest: шаблоны и утилиты)
│   ├── stores/     settingsStore, boardsStore, canvasStore, notesStore, tasksStore, uiStore
│   ├── services/   files.ts, notifications.ts, storage.ts, search.ts
│   ├── hooks/      useTheme, useNotify, useAttachment, useFilePicker, useSwipeBack
│   └── components/ Sidebar, TopToolbar, CommandPalette, Canvas, CanvasContextMenu,
│                   DetailsPanel, NoteEditor, DrawingModal, TaskList, TaskCard, Kanban,
│                   CalendarView, SearchPage, SettingsPage, InboxPage, FilesPage,
│                   TagsPage, MorePage, Onboarding, BottomTabs, FloatingToolbar,
│                   MobileHeader, AboutModal, ui.tsx, cards/ (6 типов + LabeledEdge)
└── src-tauri/
    ├── Cargo.toml, tauri.conf.json, build.rs, capabilities/default.json
    ├── src/main.rs, src/lib.rs   (меню Файл/Правка/Вид/Помощь → события во фронт)
    └── icons/                    (сгенерированы; заменить: npm run tauri icon …)
```

## Принципы UX (важно)

- Ни одной горячей клавиши: `deleteKeyCode/selectionKeyCode/…` в React Flow
  отключены, глобальных keydown-listener-ов нет. Undo/Redo — только кнопками.
- Command Palette открывается кликом по кнопке «Команды» (⌘) в тулбаре.
- Контекстные меню — правый клик (на мобильном — long-press системный) по
  пустому месту, карточке или связи.
- На Android (<768px): нижние табы, FAB «+», overflow-меню «⋮», свайп от
  левого края — назад.

## Шаблоны досок

При создании доски («Новая доска» в меню слева или в шапке на телефоне) можно
выбрать заготовку: пустая, план проекта, ретроспектива, дневник дня, конспект.
Вместе с доской появляются готовые карточки, заметки, задачи со сроками и связи —
их можно сразу править или удалять.

## Резервные копии

Профиль → «Резервные копии». Копии делаются автоматически (по умолчанию раз в
сутки, хранятся последние 10) в папку данных приложения, оттуда их можно
восстановить в один клик или выгрузить в файл. Частоту и глубину хранения можно
поменять, ручное сохранение в файл и импорт остались на месте.

## Настройки приложения

Пять рабочих разделов — «Внешний вид», «Доска», «Уведомления», «Экспорт и
импорт», «О приложении» — и один честный «В разработке»: там перечислено, что
ещё не сделано (кисти и перо, иконки карточек, плагины, синхронизация).
Экранов-заглушек с пустыми переключателями больше нет; параметры, которые ни на
что не влияли, убраны.

## Что дальше (roadmap за пределами MVP)

1. **Синхронизация** — end-to-end-шифрованная синхронизация между устройствами
   (CRDT на Yjs/Automerge + WebRTC или лёгкий self-hosted relay), чтобы ноутбук
   и телефон видели одни доски.
2. **Шаринг досок** — публикация доски read-only по ссылке и экспорт
   интерактивного HTML-снапшота для коллег.
3. **OCR** — распознавание текста на картинках-вложениях (Tesseract.js уже
   доступен в окружении) и попадание текста в глобальный поиск.
4. **Менеджер иконок карточек** — свои иконки на карточках вместо встроенного набора.
5. **Плагины** — подключение Telegram и других каналов.

## Лицензия

MIT — полный текст в [LICENSE](LICENSE). Та же строка показывается в приложении:
«О приложении» → «Лицензия».

## Безопасность

Как сообщить об уязвимости — в [SECURITY.md](SECURITY.md). Коротко: приватный
GitHub-advisory, а не публичный issue. Ключи подписи (`*.keystore`, `*.jks`,
`*.p12`) и `.env` в репозиторий не попадают — они в `.gitignore`, а в CI ключ
приходит из секрета и живёт только на раннере.

# Morionbrain
