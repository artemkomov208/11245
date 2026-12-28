import { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Folder,
  FolderOpen,
  Loader2,
  Network,
  Pencil,
  Plus,
  Search,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import type {
  ActiveTab,
  CurrencyCode,
  IncomeStream,
  Project,
  ProjectCategory,
  ProjectInput,
  ProjectLevel,
  ProjectStatus,
} from "../../types/index.ts";
import { getProjectFiles, getProjectFolders } from "../files/projectFilesData.ts";
import { convertAmount, formatMoney, formatNumber, sanitizeNumber } from "../../lib/format.ts";

interface FolderHubViewProps {
  projects: Project[];
  channelsCount: number;
  totalSubscribers: number;
  totalYoutubeMonthlyUsd: number;
  connectedAgentsCount: number;
  totalAgentsCount: number;
  incomeStreams: IncomeStream[];
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenFolder: (folderId: string | null) => void;
  onSaveProject: (data: ProjectInput, existingId?: string) => Promise<void>;
  onDeleteProject: (project: Project) => void;
}

const CATEGORY_LABEL: Record<ProjectCategory, string> = {
  youtube: "YouTube",
  agency: "Агенція / Послуги",
  course: "Курси / Навчання",
  ecommerce: "Магазин / Товари",
  media: "Медіа / Соцмережі",
  other: "Інше",
};

const LEVEL_LABEL: Record<ProjectLevel, string> = {
  start: "1. Старт",
  growth: "2. Ріст",
  pro: "3. Профі",
  scale: "4. Масштаб",
};

const STATUS_LABEL: Record<ProjectStatus, string> = {
  active: "Активний",
  paused: "Пауза",
  planned: "Заплановано",
};

const PAGE_SIZE = 20;

export function FolderHubView({
  projects,
  channelsCount,
  totalSubscribers,
  totalYoutubeMonthlyUsd,
  connectedAgentsCount,
  totalAgentsCount,
  incomeStreams,
  displayCurrency,
  uahPerUsd,
  eurPerUsd,
  onNavigateTab,
  onOpenFolder,
  onSaveProject,
  onDeleteProject,
}: FolderHubViewProps) {
  const projectFiles = useMemo(() => getProjectFiles(), []);
  const projectFolders = useMemo(() => getProjectFolders(projectFiles), [projectFiles]);
  const fileCountsByFolder = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of projectFiles) {
      counts.set(f.folder, (counts.get(f.folder) ?? 0) + 1);
    }
    return counts;
  }, [projectFiles]);
  const [search, setSearch] = useState("");
  const [folderFilter, setFolderFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState<"all" | ProjectLevel>("all");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState("");
  const [folder, setFolder] = useState("Спільна папка");
  const [category, setCategory] = useState<ProjectCategory>("youtube");
  const [level, setLevel] = useState<ProjectLevel>("growth");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [peopleCount, setPeopleCount] = useState("1");
  const [audienceCount, setAudienceCount] = useState("0");
  const [assignedAgents, setAssignedAgents] = useState("5");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const folders = useMemo(() => {
    const set = new Set<string>(["Спільна папка"]);
    for (const p of projects) set.add(p.folder);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "uk"));
  }, [projects]);

  // Compute monthly income mapped by projectName from incomeStreams
  const incomeByProjectName = useMemo(() => {
    const map = new Map<string, number>();
    for (const inc of incomeStreams) {
      const monthly =
        inc.period === "weekly" ? inc.amount * 4.33 : inc.period === "monthly" ? inc.amount : 0;
      const converted = convertAmount(monthly, inc.currency, displayCurrency, uahPerUsd, eurPerUsd);
      const key = inc.projectName.trim().toLowerCase();
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + converted);
    }
    return map;
  }, [incomeStreams, displayCurrency, uahPerUsd, eurPerUsd]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (folderFilter !== "all" && p.folder !== folderFilter) return false;
      if (levelFilter !== "all" && p.level !== levelFilter) return false;
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.folder.toLowerCase().includes(q) ||
          p.notes.toLowerCase().includes(q) ||
          CATEGORY_LABEL[p.category].toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [projects, search, folderFilter, levelFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const stats = useMemo(() => {
    let people = 0;
    let audience = totalSubscribers;
    let agentsAllocated = 0;
    for (const p of projects) {
      people += p.peopleCount;
      audience += p.audienceCount;
      agentsAllocated += p.assignedAgents;
    }
    return {
      totalProjects: projects.length + 2, // +2 built-in modules in the unified folder
      people,
      audience,
      agentsAllocated,
    };
  }, [projects, totalSubscribers]);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setFolder("Спільна папка");
    setCategory("youtube");
    setLevel("growth");
    setStatus("active");
    setPeopleCount("1");
    setAudienceCount("0");
    setAssignedAgents("5");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setName(p.name);
    setFolder(p.folder);
    setCategory(p.category);
    setLevel(p.level);
    setStatus(p.status);
    setPeopleCount(String(p.peopleCount));
    setAudienceCount(String(p.audienceCount));
    setAssignedAgents(String(p.assignedAgents));
    setNotes(p.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSaveProject(
        {
          name: name.trim().slice(0, 100),
          folder: folder.trim().slice(0, 60) || "Спільна папка",
          category,
          level,
          status,
          peopleCount: Math.round(sanitizeNumber(peopleCount, 1_000_000)),
          audienceCount: Math.round(sanitizeNumber(audienceCount, 1_000_000_000)),
          assignedAgents: Math.min(10_000_000, Math.round(sanitizeNumber(assignedAgents, 10_000_000))),
          notes: notes.trim().slice(0, 300),
        },
        editing?.id
      );
      setModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = ["Назва", "Папка", "Категорія", "Рівень", "Статус", "Людей", "Аудиторія", "Агентів", "Нотатки"];
    const rows = filtered.map((p) => [
      p.name,
      p.folder,
      CATEGORY_LABEL[p.category],
      LEVEL_LABEL[p.level],
      STATUS_LABEL[p.status],
      p.peopleCount,
      p.audienceCount,
      p.assignedAgents,
      p.notes,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spilna-papka-proektiv.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const ytMonthlyConverted = convertAmount(
    totalYoutubeMonthlyUsd,
    "USD",
    displayCurrency,
    uahPerUsd,
    eurPerUsd
  );

  return (
    <div className="space-y-6">
      {/* Unified summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-800/90 bg-[#111827] divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Усіх проєктів у папці</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatNumber(stats.totalProjects)}
          </div>
          <div className="mt-1 text-xs text-slate-500">2 базові + {projects.length} власних</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Людей у проєктах</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatNumber(stats.people)}
          </div>
          <div className="mt-1 text-xs text-slate-500">команди та автори</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Сумарна аудиторія</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatNumber(stats.audience)}
          </div>
          <div className="mt-1 text-xs text-slate-500">YouTube + інші проєкти</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Активних агентів</div>
          <div className="mt-1.5 text-2xl font-semibold text-emerald-400 font-mono-tabular">
            {formatNumber(connectedAgentsCount)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Усього в мережі: {formatNumber(totalAgentsCount)}
          </div>
        </div>
      </section>

      {/* Pinned Core Modules inside the One Unified Folder */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400 px-1">
          <Folder className="w-4 h-4 text-amber-400" />
          <span>Спільна папка — усі створені проєкти разом</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onNavigateTab("overview")}
            className="text-left p-5 rounded-xl border border-slate-800 bg-[#111827] hover:border-slate-600 transition-colors group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-950/50 border border-red-900/60 flex items-center justify-center shrink-0">
                  <Tv className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">КаналПульт — YouTube</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Підписники, перегляди, відео, динаміка, калькулятор доходу
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0 mt-1" />
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 tabular-nums">
              <span>Каналів: <strong className="text-slate-200">{channelsCount}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Підписників: <strong className="text-slate-200">{formatNumber(totalSubscribers)}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Дохід: <strong className="text-emerald-400">{formatMoney(ytMonthlyConverted, displayCurrency)}/міс</strong></span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("agents")}
            className="text-left p-5 rounded-xl border border-slate-800 bg-[#111827] hover:border-slate-600 transition-colors group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-950/50 border border-blue-900/60 flex items-center justify-center shrink-0">
                  <Network className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Мережа {formatNumber(totalAgentsCount)} агентів
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    6 секторів, масштабування +100K, допомога з YouTube і доходом
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0 mt-1" />
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 tabular-nums">
              <span>Усього: <strong className="text-slate-200">{formatNumber(totalAgentsCount)}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Підключено: <strong className="text-emerald-400">{formatNumber(connectedAgentsCount)}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Секторів: <strong className="text-slate-200">6</strong></span>
            </div>
          </button>
        </div>
      </section>

      {/* Real Project Folders & Files browser preview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <FolderOpen className="w-4 h-4 text-amber-400" />
            <span>
              Папки та файли проєкту ({projectFolders.length} папок · {projectFiles.length} файлів)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenFolder(null)}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-400 hover:text-red-300 transition-colors"
          >
            Відкрити всі файли
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {projectFolders.map((folderItem) => {
            const count = fileCountsByFolder.get(folderItem.id) ?? 0;
            return (
              <button
                key={folderItem.id}
                type="button"
                onClick={() => onOpenFolder(folderItem.id)}
                className="text-left p-3.5 rounded-xl border border-slate-800/90 bg-[#111827] hover:border-amber-500/50 hover:bg-[#151e31] transition-colors group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-100 font-mono truncate">
                      {folderItem.label}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-400 bg-slate-800/80 px-1.5 py-0.5 rounded shrink-0">
                    {count}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400 line-clamp-2 leading-snug">
                  {folderItem.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Toolbar for custom multi-project registry */}
      <section className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Пошук проєктів..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-800 bg-[#111827] text-xs text-slate-100 placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            <select
              value={folderFilter}
              onChange={(e) => {
                setFolderFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-slate-800 bg-[#111827] text-xs text-slate-200"
            >
              <option value="all">Усі папки</option>
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value as "all" | ProjectLevel);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-slate-800 bg-[#111827] text-xs text-slate-200"
            >
              <option value="all">Усі рівні</option>
              {(Object.keys(LEVEL_LABEL) as ProjectLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {LEVEL_LABEL[lvl]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 bg-[#111827] border border-slate-800 hover:border-slate-700"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            )}
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Додати проєкт
            </button>
          </div>
        </div>

        {/* Projects table */}
        {filtered.length === 0 ? (
          <div className="py-14 px-6 rounded-xl border border-slate-800 bg-[#111827] text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">
              {projects.length === 0
                ? "Додайте свої проєкти у спільну папку"
                : "За фільтром проєктів не знайдено"}
            </p>
            <p className="text-xs text-slate-400">
              Зберігайте тут усі напрямки: YouTube-мережі, курси, магазини, агенції, рівень проєкту, кількість людей та прив’язаних агентів.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead className="border-b border-slate-800 bg-[#0D1424] text-xs text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Проєкт</th>
                    <th className="px-3 py-3 font-medium">Папка</th>
                    <th className="px-3 py-3 font-medium">Рівень</th>
                    <th className="px-3 py-3 font-medium text-right">Людей</th>
                    <th className="px-3 py-3 font-medium text-right">Аудиторія</th>
                    <th className="px-3 py-3 font-medium text-right">Агенти</th>
                    <th className="px-3 py-3 font-medium text-right">Дохід / міс</th>
                    <th className="px-3 py-3 font-medium">Статус</th>
                    <th className="px-5 py-3 font-medium text-right">Дії</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {pageItems.map((p) => {
                    const linkedIncome = incomeByProjectName.get(p.name.trim().toLowerCase()) ?? 0;
                    return (
                      <tr key={p.id} className="hover:bg-slate-800/40">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-100">{p.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {CATEGORY_LABEL[p.category]}
                            {p.notes ? ` · ${p.notes}` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">{p.folder}</td>
                        <td className="px-3 py-3 text-xs text-slate-200 whitespace-nowrap">
                          {LEVEL_LABEL[p.level]}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-slate-200 whitespace-nowrap">
                          {formatNumber(p.peopleCount)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-slate-300 whitespace-nowrap">
                          {formatNumber(p.audienceCount)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-blue-400 whitespace-nowrap">
                          {formatNumber(p.assignedAgents)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-emerald-400 font-medium whitespace-nowrap">
                          {linkedIncome > 0 ? formatMoney(linkedIncome, displayCurrency) : "—"}
                        </td>
                        <td className="px-3 py-3 text-xs whitespace-nowrap">
                          <span
                            className={
                              p.status === "active"
                                ? "text-emerald-400"
                                : p.status === "paused"
                                ? "text-amber-400"
                                : "text-slate-400"
                            }
                          >
                            {STATUS_LABEL[p.status]}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                              aria-label="Редагувати проєкт"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProject(p)}
                              className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                              aria-label="Видалити проєкт"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800 text-xs text-slate-400">
                <span className="tabular-nums">
                  Сторінка {safePage} з {totalPages} ({filtered.length} проєктів)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((x) => Math.max(1, x - 1))}
                    className="p-1.5 rounded border border-slate-800 hover:bg-slate-800 disabled:opacity-40"
                    aria-label="Попередня сторінка"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((x) => Math.min(totalPages, x + 1))}
                    className="p-1.5 rounded border border-slate-800 hover:bg-slate-800 disabled:opacity-40"
                    aria-label="Наступна сторінка"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Project Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#111827] overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h2 className="text-sm font-semibold text-slate-100">
                {editing ? "Редагувати проєкт" : "Новий проєкт у спільній папці"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Назва проєкту</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Наприклад: Курс по монтажу відео"
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Папка</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={folder}
                    onChange={(e) => setFolder(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Категорія</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    {(Object.keys(CATEGORY_LABEL) as ProjectCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {CATEGORY_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Рівень проєкту</span>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as ProjectLevel)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    {(Object.keys(LEVEL_LABEL) as ProjectLevel[]).map((k) => (
                      <option key={k} value={k}>
                        {LEVEL_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Статус</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    {(Object.keys(STATUS_LABEL) as ProjectStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {STATUS_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Людей</span>
                  <input
                    type="number"
                    min={0}
                    value={peopleCount}
                    onChange={(e) => setPeopleCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Аудиторія</span>
                  <input
                    type="number"
                    min={0}
                    value={audienceCount}
                    onChange={(e) => setAudienceCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Агентів</span>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    value={assignedAgents}
                    onChange={(e) => setAssignedAgents(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-slate-400">Нотатки</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Короткий опис або ціль проєкту..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 resize-none"
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-800 bg-[#0D1424]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Зберегти
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
