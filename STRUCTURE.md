# Структура проєкту «КаналПульт»

Цей файл пояснює, у якій папці та файлі зберігається кожна частина застосунку, щоб код не лежав в одній купі.

## Корінь проєкту

- `index.html` — головна HTML-сторінка (мета-теги, іконки PWA, підключення `src/main.tsx`).
- `server.ts` — Express-сервер (API-маршрути `/api/health`, `/api/rates`, `/api/youtube/fetch`, `/api/youtube/analyze`, `/api/agents/dispatch`). Ключ `GEMINI_API_KEY` використовується тільки тут.
- `vite.config.ts` — конфігурація збірки Vite, `VITE_BASE_PATH` для GitHub Pages та плагін `vite-plugin-pwa`.
- `firestore.rules` — правила доступу та безпеки бази даних Firebase Firestore.
- `firebase-blueprint.json` — опис колекцій та полів Firestore.
- `firebase-applet-config.json` — публічна клієнтська конфігурація Firebase для фронтенду.
- `package.json` — список залежностей і команд (`npm run dev`, `npm run build`, `npm start`).
- `README.md` — інструкція публікації на GitHub Pages, локального запуску та Obtainium.
- `.github/workflows/` — автоматизація GitHub Actions:
  - `deploy.yml` — автоматичне розміщення сайту на GitHub Pages.
  - `android-apk.yml` — збірка `.apk` у GitHub Releases для Obtainium.
- `public/` — статичні зображення та іконки додатка (`icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`).

## Папка `src/` (інтерфейс і логіка)

- `src/main.tsx` — точка входу React (підключає `ErrorBoundary`, `App` та Service Worker PWA).
- `src/index.css` — глобальні стилі Tailwind CSS і шрифти (`Manrope`, `IBM Plex Mono`).

### `src/app/` — головна оболонка
- `App.tsx` — навігація, стан авторизації Google (із захисним таймаутом завантаження), підписки Firestore, модальні вікна та роутинг на `/download`.

### `src/components/` — спільні елементи
- `auth/SignedOutScreen.tsx` — екран входу через Google.
- `common/ErrorBoundary.tsx` — перехоплення критичних помилок інтерфейсу з кнопкою перезавантаження (замість порожнього екрана).
- `common/ConfirmModal.tsx` — модальне вікно підтвердження видалення.
- `common/OfflineIndicator.tsx` — банер відсутності інтернету.
- `common/PWAInstallButton.tsx` — кнопка встановлення додатка на телефон / переходу на сторінку завантаження.

### `src/features/` — окремі розділи (по фічах)
- `youtube/` — усе для YouTube-аналітики:
  - `OverviewView.tsx` — зведений огляд каналів і графіків.
  - `ChannelsView.tsx` — список каналів і синхронізація.
  - `ChannelModal.tsx` — додавання/редагування каналу.
  - `VideosView.tsx` — список відео та переглядів.
  - `SnapshotsView.tsx` — динаміка й знімки підписників.
  - `CalculatorView.tsx` — калькулятор доходу YouTube.
- `projects/`
  - `FolderHubView.tsx` — спільна папка проєктів.
- `income/`
  - `IncomeView.tsx` — облік різних джерел доходу.
- `agents/` — модуль агентів:
  - `AgentsHubView.tsx` — інтерфейс запуску та історії агентів.
  - `agentsHub.ts` — конфігурація секторів і базового списку агентів.
  - `agentEngine.ts` — обчислення метрик аудиту.
- `download/`
  - `DownloadPage.tsx` — сторінка `/download` з QR-кодом та інструкцією встановлення на Android.
- `files/`
  - `projectFilesData.ts` — каталог реальних папок і файлів проєкту.
  - `ProjectFilesView.tsx` — інтерактивне дерево папок і переглядач файлів у розділі «Файли та папки».

### `src/hooks/` — React-хуки
- `usePWAInstall.ts` — обробка події встановлення PWA (`beforeinstallprompt`).

### `src/lib/` — базові утиліти та підключення
- `firebase.ts` — ініціалізація Firebase Auth/Firestore, вхід/вихід, обробка помилок.
- `format.ts` — форматування грошей, чисел, дат, конвертація валют та розрахунок доходу.

### `src/types/` — TypeScript-типи
- `index.ts` — усі інтерфейси й типи моделей (`Channel`, `VideoEntry`, `Snapshot`, `Project`, `IncomeStream`, `AgentRun` тощо).
