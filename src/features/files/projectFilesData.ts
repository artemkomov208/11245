export interface ProjectFileEntry {
  path: string;
  folder: string;
  name: string;
  description: string;
  kind: "code" | "doc" | "config" | "asset" | "server";
  loader?: () => Promise<string>;
  assetUrl?: string;
}

export interface ProjectFolderInfo {
  id: string;
  label: string;
  description: string;
}

const rawLoaders = import.meta.glob(
  [
    "/src/**/*.{ts,tsx,css}",
    "/README.md",
    "/STRUCTURE.md",
    "/index.html",
    "/package.json",
    "/vite.config.ts",
    "/tsconfig.json",
    "/firestore.rules",
    "/firebase-blueprint.json",
    "/.github/workflows/*.yml",
  ],
  { query: "?raw", import: "default" }
) as Record<string, () => Promise<string>>;

const FOLDER_DESCRIPTIONS: Record<string, string> = {
  "/": "Головні файли конфігурації, документації та запуску",
  "src": "Точка входу React та глобальні стилі Tailwind CSS",
  "src/app": "Головна оболонка застосунку, навігація, авторизація та підписки Firestore",
  "src/components/auth": "Екран входу через Google-акаунт",
  "src/components/common": "Спільні UI-компоненти: ErrorBoundary, модалка підтвердження, офлайн-банер, кнопка PWA",
  "src/features/youtube": "Аналітика YouTube: огляд, канали, відео, динаміка, калькулятор доходу",
  "src/features/projects": "Спільна папка проєктів, фільтри, таблиця та експорт CSV",
  "src/features/income": "Облік різних джерел доходу та конвертація валют",
  "src/features/agents": "Модуль агентів, сектори, розрахунки аудиту та історія запусків",
  "src/features/download": "Сторінка /download із QR-кодом та інструкцією встановлення на Android",
  "src/features/files": "Оглядач реальних папок і файлів проєкту",
  "src/hooks": "React-хуки (встановлення PWA)",
  "src/lib": "Підключення Firebase та допоміжні функції форматування",
  "src/types": "Усі TypeScript-типи та інтерфейси моделей даних",
  "public": "Іконки додатка для браузера, Android PWA та iOS",
  ".github/workflows": "Автоматична публікація на GitHub Pages і збірка APK для Obtainium",
};

const FILE_DESCRIPTIONS: Record<string, string> = {
  "README.md": "Головна інструкція: GitHub Pages, Obtainium, локальний запуск",
  "STRUCTURE.md": "Карта структури проєкту з поясненням кожної папки",
  "index.html": "Головний HTML-файл (мета-теги, іконки PWA, підключення React)",
  "package.json": "Залежності та команди (dev, build, start)",
  "vite.config.ts": "Налаштування збірки Vite, VITE_BASE_PATH та PWA-маніфесту",
  "tsconfig.json": "Конфігурація TypeScript",
  "firestore.rules": "Правила безпеки й доступу бази даних Firestore",
  "firebase-blueprint.json": "Схема колекцій і полів Firestore",
  "server.ts": "Express-сервер (/api/health, /api/rates, /api/youtube/*, /api/agents/*). Ключ GEMINI_API_KEY лише на сервері.",
  ".github/workflows/deploy.yml": "Автоматичний деплой сайту на GitHub Pages",
  ".github/workflows/android-apk.yml": "Збірка підписаного Android APK у GitHub Releases для Obtainium",
  "src/main.tsx": "Точка входу: монтує App у ErrorBoundary і реєструє Service Worker",
  "src/index.css": "Глобальні стилі Tailwind CSS та шрифти Manrope / IBM Plex Mono",
  "src/app/App.tsx": "Головна оболонка, меню, роутинг /download, auth-таймаут і Firebase-підписки",
  "src/components/auth/SignedOutScreen.tsx": "Екран входу через Google",
  "src/components/common/ErrorBoundary.tsx": "Захист від порожнього екрана при помилках інтерфейсу",
  "src/components/common/ConfirmModal.tsx": "Вікно підтвердження видалення",
  "src/components/common/OfflineIndicator.tsx": "Сповіщення про відсутність мережі",
  "src/components/common/PWAInstallButton.tsx": "Кнопка встановлення на Android та посилання на /download",
  "src/features/youtube/OverviewView.tsx": "Зведена аналітика YouTube-каналів",
  "src/features/youtube/ChannelsView.tsx": "Список каналів і синхронізація",
  "src/features/youtube/ChannelModal.tsx": "Форма додавання й редагування каналу",
  "src/features/youtube/VideosView.tsx": "Список відео та переглядів",
  "src/features/youtube/SnapshotsView.tsx": "Динаміка та знімки підписників",
  "src/features/youtube/CalculatorView.tsx": "Калькулятор доходу YouTube",
  "src/features/projects/FolderHubView.tsx": "Спільна папка проєктів і швидкий огляд папок коду",
  "src/features/income/IncomeView.tsx": "Облік різних джерел доходу",
  "src/features/agents/AgentsHubView.tsx": "Інтерфейс керування та запуску агентів",
  "src/features/agents/agentsHub.ts": "Конфігурація 6 секторів та реєстру агентів",
  "src/features/agents/agentEngine.ts": "Живі розрахунки аудиту та метрик",
  "src/features/download/DownloadPage.tsx": "Сторінка /download із QR-кодом і кроками встановлення",
  "src/features/files/projectFilesData.ts": "Каталог реальних файлів і папок для оглядача",
  "src/features/files/ProjectFilesView.tsx": "Інтерактивне дерево папок і переглядач файлів",
  "src/hooks/usePWAInstall.ts": "Хук для перехоплення події встановлення PWA",
  "src/lib/firebase.ts": "Ініціалізація Firebase Auth та Firestore",
  "src/lib/format.ts": "Форматування валют, чисел, дат і розрахунки доходу",
  "src/types/index.ts": "TypeScript-типи для всіх моделей застосунку",
  "public/icon.svg": "Векторна іконка «КаналПульт»",
  "public/pwa-192x192.png": "Іконка PWA 192×192 для Android",
  "public/pwa-512x512.png": "Іконка PWA 512×512 для Android",
  "public/pwa-maskable-512x512.png": "Адаптивна maskable-іконка Android 512×512",
  "public/apple-touch-icon.png": "Іконка для iPhone / iPad",
};

function classifyFile(path: string): ProjectFileEntry["kind"] {
  if (path.endsWith(".md")) return "doc";
  if (path.startsWith("public/")) return "asset";
  if (path === "server.ts") return "server";
  if (
    path.endsWith(".json") ||
    path.endsWith(".rules") ||
    path.endsWith(".yml") ||
    path.endsWith(".html") ||
    path === "vite.config.ts"
  ) {
    return "config";
  }
  return "code";
}

function splitFolderAndName(cleanPath: string): { folder: string; name: string } {
  const idx = cleanPath.lastIndexOf("/");
  if (idx === -1) {
    return { folder: "/", name: cleanPath };
  }
  return {
    folder: cleanPath.slice(0, idx),
    name: cleanPath.slice(idx + 1),
  };
}

export function getProjectFiles(): ProjectFileEntry[] {
  const baseUrl = import.meta.env.BASE_URL || "/";
  const entries: ProjectFileEntry[] = [];

  for (const [rawKey, loader] of Object.entries(rawLoaders)) {
    const cleanPath = rawKey.replace(/^\/+/, "");
    const { folder, name } = splitFolderAndName(cleanPath);
    entries.push({
      path: cleanPath,
      folder,
      name,
      description: FILE_DESCRIPTIONS[cleanPath] ?? FOLDER_DESCRIPTIONS[folder] ?? "Файл проєкту",
      kind: classifyFile(cleanPath),
      loader,
    });
  }

  // Server entry file listed as metadata only (never bundled into client code)
  entries.push({
    path: "server.ts",
    folder: "/",
    name: "server.ts",
    description: FILE_DESCRIPTIONS["server.ts"],
    kind: "server",
  });

  // Public icon assets with live previews
  for (const assetName of [
    "icon.svg",
    "pwa-192x192.png",
    "pwa-512x512.png",
    "pwa-maskable-512x512.png",
    "apple-touch-icon.png",
  ]) {
    const cleanPath = `public/${assetName}`;
    entries.push({
      path: cleanPath,
      folder: "public",
      name: assetName,
      description: FILE_DESCRIPTIONS[cleanPath] ?? "Статичний ресурс",
      kind: "asset",
      assetUrl: `${baseUrl}${assetName}`,
    });
  }

  return entries.sort((a, b) => {
    if (a.folder !== b.folder) {
      if (a.folder === "/") return -1;
      if (b.folder === "/") return 1;
      return a.folder.localeCompare(b.folder);
    }
    return a.name.localeCompare(b.name);
  });
}

export function getProjectFolders(files: ProjectFileEntry[]): ProjectFolderInfo[] {
  const folderSet = new Set<string>();
  for (const f of files) {
    folderSet.add(f.folder);
  }
  return Array.from(folderSet)
    .sort((a, b) => {
      if (a === "/") return -1;
      if (b === "/") return 1;
      return a.localeCompare(b);
    })
    .map((id) => ({
      id,
      label: id === "/" ? "Корінь проєкту" : id,
      description: FOLDER_DESCRIPTIONS[id] ?? "Папка проєкту",
    }));
}
