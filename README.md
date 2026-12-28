# КаналПульт

Веб-застосунок та Android PWA для обліку підписників, аналітики YouTube-каналів, відео, проєктів і різних джерел доходу з підтримкою Firebase Auth, Firestore та серверних AI-маршрутів.

## Структура проєкту

Повна мапа всіх файлів і папок описана у [`STRUCTURE.md`](./STRUCTURE.md).

- `src/` — фронтенд на React, TypeScript і Tailwind CSS:
  - `src/app/` — головна оболонка та навігація (`App.tsx`)
  - `src/components/auth/` — екран входу (`SignedOutScreen.tsx`)
  - `src/components/common/` — спільні компоненти (`ErrorBoundary.tsx`, `ConfirmModal.tsx`, `OfflineIndicator.tsx`, `PWAInstallButton.tsx`)
  - `src/features/youtube/` — огляд, канали, відео, динаміка, калькулятор
  - `src/features/projects/` — спільна папка проєктів (`FolderHubView.tsx`)
  - `src/features/income/` — різні джерела доходу (`IncomeView.tsx`)
  - `src/features/agents/` — агенти та історія запусків (`AgentsHubView.tsx`, `agentsHub.ts`, `agentEngine.ts`)
  - `src/features/download/` — сторінка встановлення `/download` (`DownloadPage.tsx`)
  - `src/hooks/` — хук встановлення PWA (`usePWAInstall.ts`)
  - `src/lib/` — Firebase та форматування (`firebase.ts`, `format.ts`)
  - `src/types/` — усі TypeScript-типи (`index.ts`)
- `public/` — іконки PWA (`icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`)
- `server.ts` — Express-сервер (`/api/health`, `/api/rates`, `/api/youtube/fetch`, `/api/youtube/analyze`, `/api/agents/dispatch`)
- `firestore.rules` та `firebase-blueprint.json` — правила безпеки та схема Firestore
- `.github/workflows/` — автоматична публікація на GitHub Pages (`deploy.yml`) і збірка APK для Obtainium (`android-apk.yml`)

## Безкоштовна публікація через GitHub Pages

> **Важливо:** GitHub Pages розміщує лише статичну частину (інтерфейс + Firebase). Серверні маршрути (`server.ts` для Gemini AI, живої синхронізації YouTube та курсу НБУ) потребують Node.js-хостингу або публікації через кнопку **Publish** в AI Studio.

1. Експортуй репозиторій на GitHub (усі файли, включно з `.github/workflows/deploy.yml`).
2. **Обов’язково (інакше в GitHub Actions буде червоний хрестик):** відкрий у репозиторії **Settings → Pages → Build and deployment → Source** і вибери **GitHub Actions**.
3. Також у **Settings → Actions → General → Workflow permissions** переконайся, що вибрано **Read and write permissions** (потрібно для створення релізів APK).
4. Після пушу в гілку `main` або `master` GitHub Actions (Node 22) перевірить TypeScript, збере проєкт і автоматично опублікує сайт (шлях репозиторію підставляється автоматично).
5. Щоб працював вхід через Google, додай свій домен `твій-логін.github.io` у **Firebase Console → Authentication → Settings → Authorized domains**.

## Локальний запуск

```bash
npm install
cp .env.example .env
# Вкажи GEMINI_API_KEY у файлі .env
npm run dev
```

## Встановлення та автооновлення через Obtainium

У репозиторії вже підготовлено workflow `.github/workflows/android-apk.yml`, який збирає підписаний Android `.apk` (через Bubblewrap / Trusted Web Activity) і публікує його в **GitHub Releases**, звідки **Obtainium** може встановлювати та автоматично оновлювати додаток.

1. Після публікації сайту (на GitHub Pages або через кнопку **Publish** в AI Studio) відкрий у GitHub вкладку **Actions → Build Android APK for Obtainium → Run workflow**.
2. За потреби вкажи `app_url` (свою повну HTTPS-адресу) та версію (наприклад, `v1.0.0`).
3. Після завершення збірки `.apk` з’явиться у розділі **Releases** твого репозиторію.
4. Відкрий **Obtainium** на Android → **Додати додаток (Add App)** → встав посилання на свій репозиторій `https://github.com/ТВІЙ-ЛОГІН/НАЗВА-РЕПО` → **Додати**.

> **Порада для оновлень без перевстановлення:** додай у **Settings → Secrets and variables → Actions** секрети `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` і `ANDROID_KEY_ALIAS` — тоді кожен новий реліз підписуватиметься одним і тим самим ключем.

## Повна публікація (з сервером `server.ts`)

- Через кнопку **Publish** в AI Studio, або
- На Node.js-хостингу (наприклад, Render):
  - **Build Command:** `npm run build`
  - **Start Command:** `npx tsx server.ts`
  - Додай змінну середовища `GEMINI_API_KEY` (ключ ніколи не зберігай у коді).
