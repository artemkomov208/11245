import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileJson,
  FileText,
  Folder,
  FolderOpen,
  Loader2,
  Search,
  Server,
} from "lucide-react";
import {
  getProjectFiles,
  getProjectFolders,
  type ProjectFileEntry,
} from "./projectFilesData.ts";

interface ProjectFilesViewProps {
  initialFolder?: string | null;
}

function FileIcon({ kind, className }: { kind: ProjectFileEntry["kind"]; className?: string }) {
  if (kind === "doc") return <FileText className={className} />;
  if (kind === "config") return <FileJson className={className} />;
  if (kind === "asset") return <FileImage className={className} />;
  if (kind === "server") return <Server className={className} />;
  return <FileCode2 className={className} />;
}

function iconColor(kind: ProjectFileEntry["kind"]): string {
  if (kind === "doc") return "text-amber-400";
  if (kind === "config") return "text-sky-400";
  if (kind === "asset") return "text-emerald-400";
  if (kind === "server") return "text-purple-400";
  return "text-slate-300";
}

function kindLabel(kind: ProjectFileEntry["kind"]): string {
  if (kind === "doc") return "Документація";
  if (kind === "config") return "Конфігурація";
  if (kind === "asset") return "Зображення";
  if (kind === "server") return "Сервер Node.js";
  return "Код TypeScript";
}

export function ProjectFilesView({ initialFolder = null }: ProjectFilesViewProps) {
  const allFiles = useMemo(() => getProjectFiles(), []);
  const allFolders = useMemo(() => getProjectFolders(allFiles), [allFiles]);

  const [search, setSearch] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => {
    const initial = new Set<string>(allFolders.map((f) => f.id));
    return initial;
  });

  const [selectedPath, setSelectedPath] = useState<string>(() => {
    if (initialFolder) {
      const firstInFolder = allFiles.find((f) => f.folder === initialFolder);
      if (firstInFolder) return firstInFolder.path;
    }
    return allFiles.find((f) => f.path === "STRUCTURE.md")?.path ?? allFiles[0]?.path ?? "";
  });

  const [fileContent, setFileContent] = useState<string | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!initialFolder) return;
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      next.add(initialFolder);
      return next;
    });
    const firstInFolder = allFiles.find((f) => f.folder === initialFolder);
    if (firstInFolder) {
      setSelectedPath(firstInFolder.path);
    }
  }, [initialFolder, allFiles]);

  const selectedFile = useMemo(
    () => allFiles.find((f) => f.path === selectedPath) ?? null,
    [allFiles, selectedPath]
  );

  useEffect(() => {
    let cancelled = false;
    setCopied(false);

    if (!selectedFile?.loader) {
      setFileContent(null);
      setLoadingContent(false);
      return;
    }

    setLoadingContent(true);
    selectedFile
      .loader()
      .then((text) => {
        if (!cancelled) {
          setFileContent(text);
          setLoadingContent(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFileContent("Не вдалося завантажити вміст файлу.");
          setLoadingContent(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFile]);

  const filteredByFolder = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, ProjectFileEntry[]>();

    for (const file of allFiles) {
      if (q) {
        const hit =
          file.path.toLowerCase().includes(q) ||
          file.name.toLowerCase().includes(q) ||
          file.folder.toLowerCase().includes(q) ||
          file.description.toLowerCase().includes(q);
        if (!hit) continue;
      }
      const list = map.get(file.folder) ?? [];
      list.push(file);
      map.set(file.folder, list);
    }

    return allFolders
      .map((folder) => ({
        ...folder,
        files: map.get(folder.id) ?? [],
      }))
      .filter((group) => group.files.length > 0);
  }, [allFiles, allFolders, search]);

  const totalVisibleFiles = useMemo(
    () => filteredByFolder.reduce((acc, g) => acc + g.files.length, 0),
    [filteredByFolder]
  );

  const toggleFolder = (folderId: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const handleExpandAll = () => {
    setExpandedFolders(new Set(allFolders.map((f) => f.id)));
  };

  const handleCollapseAll = () => {
    setExpandedFolders(new Set());
  };

  const handleCopy = async () => {
    if (!fileContent) return;
    try {
      await navigator.clipboard.writeText(fileContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadTextFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadStructure = async () => {
    const docFile = allFiles.find((f) => f.path === "STRUCTURE.md");
    if (!docFile?.loader) return;
    const text = await docFile.loader();
    downloadTextFile("STRUCTURE.md", text);
  };

  const lineCount = fileContent ? fileContent.split("\n").length : 0;

  return (
    <div className="space-y-5">
      {/* Header stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-800/90 bg-[#111827] divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Папок у проєкті</div>
          <div className="mt-1.5 text-2xl font-semibold text-amber-400 font-mono-tabular">
            {allFolders.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">відсортовано за модулями</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Файлів у каталозі</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {allFiles.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">код, конфіги, іконки, docs</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Поточна папка</div>
          <div className="mt-1.5 text-sm font-semibold text-slate-100 truncate font-mono">
            {selectedFile ? (selectedFile.folder === "/" ? "Корінь" : selectedFile.folder) : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {selectedFile?.name ?? "Оберіть файл"}
          </div>
        </div>
        <div className="px-5 py-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-slate-400">Мапа файлів</div>
            <div className="mt-1 text-xs text-slate-300 font-mono">STRUCTURE.md</div>
          </div>
          <button
            type="button"
            onClick={() => void handleDownloadStructure()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Скачати
          </button>
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук папки або файлу (наприклад: youtube, App, firebase)..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-800 bg-[#111827] text-xs text-slate-100 placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 tabular-nums mr-1">Знайдено: {totalVisibleFiles}</span>
          <button
            type="button"
            onClick={handleExpandAll}
            className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-600"
          >
            Розгорнути всі
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-600"
          >
            Згорнути
          </button>
        </div>
      </div>

      {/* Main split explorer */}
      <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-4 min-h-[520px]">
        {/* Left: Folders & files tree */}
        <aside className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden flex flex-col max-h-[680px]">
          <div className="px-4 py-3 border-b border-slate-800 bg-[#0D1424] flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-2">
              <Folder className="w-4 h-4 text-amber-400" />
              Папки та файли
            </span>
            <span className="text-slate-500 font-mono-tabular">{filteredByFolder.length} папок</span>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredByFolder.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                За запитом нічого не знайдено.
              </div>
            ) : (
              filteredByFolder.map((group) => {
                const isOpen = search.trim().length > 0 || expandedFolders.has(group.id);
                return (
                  <div key={group.id} className="rounded-lg">
                    <button
                      type="button"
                      onClick={() => toggleFolder(group.id)}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-slate-800/60 transition-colors"
                    >
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                      {isOpen ? (
                        <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <Folder className="w-4 h-4 text-amber-400/80 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100 font-mono truncate">
                            {group.label}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono-tabular shrink-0">
                            {group.files.length}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {group.description}
                        </div>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="pl-6 pr-1 pb-1.5 space-y-0.5">
                        {group.files.map((file) => {
                          const active = selectedPath === file.path;
                          return (
                            <button
                              key={file.path}
                              type="button"
                              onClick={() => setSelectedPath(file.path)}
                              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left transition-colors ${
                                active
                                  ? "bg-red-600/15 border border-red-500/40 text-white"
                                  : "text-slate-300 hover:bg-slate-800/50 border border-transparent"
                              }`}
                            >
                              <FileIcon
                                kind={file.kind}
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  active ? "text-red-400" : iconColor(file.kind)
                                }`}
                              />
                              <span className="text-xs font-mono truncate">{file.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: File preview */}
        <section className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden flex flex-col max-h-[680px]">
          {selectedFile ? (
            <>
              <div className="px-4 py-3 border-b border-slate-800 bg-[#0D1424] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileIcon
                      kind={selectedFile.kind}
                      className={`w-4 h-4 shrink-0 ${iconColor(selectedFile.kind)}`}
                    />
                    <span className="text-xs sm:text-sm font-semibold text-slate-100 font-mono truncate">
                      {selectedFile.path}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {kindLabel(selectedFile.kind)} · {selectedFile.description}
                    {fileContent ? ` · ${lineCount} рядків` : ""}
                  </p>
                </div>

                {fileContent !== null && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Скопійовано
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Копіювати
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTextFile(selectedFile.name, fileContent)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Завантажити
                    </button>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-auto bg-[#0B1120]">
                {selectedFile.kind === "asset" && selectedFile.assetUrl ? (
                  <div className="h-full min-h-[300px] flex flex-col items-center justify-center gap-4 p-8">
                    <div className="p-6 rounded-2xl border border-slate-800 bg-[#111827]">
                      <img
                        src={selectedFile.assetUrl}
                        alt={selectedFile.name}
                        className="w-36 h-36 object-contain"
                      />
                    </div>
                    <div className="text-center space-y-1">
                      <div className="text-sm font-mono text-slate-200">{selectedFile.path}</div>
                      <div className="text-xs text-slate-400">{selectedFile.description}</div>
                    </div>
                    <a
                      href={selectedFile.assetUrl}
                      download={selectedFile.name}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Завантажити іконку
                    </a>
                  </div>
                ) : selectedFile.kind === "server" ? (
                  <div className="h-full min-h-[280px] flex flex-col items-center justify-center gap-3 p-8 text-center">
                    <div className="w-12 h-12 rounded-xl bg-purple-950/50 border border-purple-900/60 flex items-center justify-center">
                      <Server className="w-6 h-6 text-purple-400" />
                    </div>
                    <div className="text-sm font-semibold text-slate-100 font-mono">
                      server.ts
                    </div>
                    <p className="text-xs text-slate-400 max-w-md leading-relaxed">
                      Серверний код Express виконується на Node.js і навмисно не вбудовується у
                      клієнтський бандл браузера з міркувань безпеки. Тут розташовані маршрути{" "}
                      <span className="font-mono text-slate-200">/api/health</span>,{" "}
                      <span className="font-mono text-slate-200">/api/rates</span>,{" "}
                      <span className="font-mono text-slate-200">/api/youtube/*</span> та{" "}
                      <span className="font-mono text-slate-200">/api/agents/dispatch</span>.
                    </p>
                  </div>
                ) : loadingContent ? (
                  <div className="h-full min-h-[260px] flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-red-400" />
                    Завантаження файлу...
                  </div>
                ) : (
                  <pre className="p-4 text-[12px] leading-relaxed font-mono text-slate-200 whitespace-pre overflow-x-auto">
                    {fileContent}
                  </pre>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
              Оберіть файл у дереві зліва, щоб переглянути його вміст.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
