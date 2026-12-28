import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Info,
  Loader2,
  Pause,
  Play,
  Plug,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Unplug,
  Youtube,
} from "lucide-react";
import {
  AGENT_SECTORS,
  BASE_CORE_AGENTS,
  getAgentAtIndex,
  getSectorCount,
  HUB_CX,
  HUB_CY,
  HUB_H,
  HUB_W,
} from "./agentsHub.ts";
import type {
  AgentNode,
  AgentRun,
  AgentRunInput,
  AgentSectorId,
  Channel,
  CurrencyCode,
  IncomeStream,
  LiveRatesInfo,
  Project,
  ServerHealthInfo,
} from "../../types/index.ts";
import { buildRealAgentTasks, type AgentTaskExecution } from "./agentEngine.ts";
import {
  calcTotalMonthlyIncome,
  convertAmount,
  formatMoney,
  formatNumber,
} from "../../lib/format.ts";

interface AgentsHubViewProps {
  coreAgents: AgentNode[];
  totalAgents: number;
  allConnected: boolean;
  channels: Channel[];
  projects: Project[];
  incomeStreams: IncomeStream[];
  agentRuns: AgentRun[];
  serverHealth: ServerHealthInfo | null;
  liveRates: LiveRatesInfo | null;
  isSyncingRates: boolean;
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
  onScaleAgents: (delta: number) => void;
  onToggleAll: (connect: boolean) => void;
  onToggleSector: (sectorId: AgentSectorId, connect: boolean) => void;
  onToggleSingle: (agentId: string) => void;
  onSaveAgentRun: (data: AgentRunInput) => Promise<void>;
  onDeleteAgentRun: (runId: string) => Promise<void>;
  onSyncYouTube: (targetChannelId: string) => Promise<{ ok: boolean; summary: string }>;
  onRefreshRates: () => Promise<LiveRatesInfo | null>;
}

const RUN_KIND_LABELS: Record<AgentRun["kind"], string> = {
  gemini_mission: "AI-місія",
  youtube_sync: "YouTube-синк",
  audit_snapshot: "Аудит БД",
  rates_sync: "Курс НБУ",
};

const MISSION_PRESETS = [
  {
    id: "revenue",
    label: "Більше доходу",
    prompt: "Проаналізуй наші канали та доходи й склади план як подвоїти місячний заробіток через RPM, спонсорство та додаткові джерела.",
    agents: [1, 41, 61],
  },
  {
    id: "subs",
    label: "Ріст підписників",
    prompt: "Дай покроковий план росту підписників на найближчі 30 днів для нашого YouTube-каналу з акцентом на CTR, утримання та Shorts.",
    agents: [5, 42, 62],
  },
  {
    id: "ideas",
    label: "Ідеї відео",
    prompt: "Запропонуй 6 конкретних ідей відео з сильними заголовками, які принесуть перегляди і високий RPM.",
    agents: [41, 61, 101],
  },
  {
    id: "sponsors",
    label: "Спонсорство",
    prompt: "Підготуй стратегію залучення спонсорів та партнерських інтеграцій для наших каналів і проєктів з прикладом короткого пітчу.",
    agents: [19, 65, 90],
  },
];

const CATALOG_PAGE_SIZE = 24;

export function AgentsHubView({
  coreAgents,
  totalAgents,
  allConnected,
  channels,
  projects,
  incomeStreams,
  agentRuns,
  serverHealth,
  liveRates,
  isSyncingRates,
  displayCurrency,
  uahPerUsd,
  eurPerUsd,
  onScaleAgents,
  onToggleAll,
  onToggleSector,
  onToggleSingle,
  onSaveAgentRun,
  onDeleteAgentRun,
  onSyncYouTube,
  onRefreshRates,
}: AgentsHubViewProps) {
  const [subView, setSubView] = useState<"cluster" | "topology" | "catalog">("cluster");
  const [sectorFilter, setSectorFilter] = useState<AgentSectorId | "all">("all");
  const [selectedCoreId, setSelectedCoreId] = useState<string>("AG-001");
  const [targetChannelId, setTargetChannelId] = useState<string>("all");
  const [prompt, setPrompt] = useState(MISSION_PRESETS[0].prompt);
  const [isSending, setIsSending] = useState(false);
  const [isSyncingYt, setIsSyncingYt] = useState(false);
  const [isSavingAudit, setIsSavingAudit] = useState(false);
  const [actionBanner, setActionBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [missionResults, setMissionResults] = useState<
    Array<{ agentId: string; name: string; role: string; output?: string; error?: string; ok: boolean }>
  >([]);
  const [missionError, setMissionError] = useState<string | null>(null);

  // Live Autonomous Work Engine State
  const [isEngineRunning, setIsEngineRunning] = useState(true);
  const [completedOpsCount, setCompletedOpsCount] = useState(0);
  const [activityLog, setActivityLog] = useState<AgentTaskExecution[]>([]);
  const taskCursorRef = useRef(0);

  // Catalog pagination across 100,120+ agents
  const [catalogPage, setCatalogPage] = useState(1);
  const [jumpInput, setJumpInput] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const connectedCoreCount = useMemo(
    () => coreAgents.filter((a) => a.status === "connected" || a.status === "busy").length,
    [coreAgents]
  );

  const connectedTotal = allConnected ? totalAgents : connectedCoreCount;

  const contextSummary = useMemo(() => {
    const scope =
      targetChannelId === "all"
        ? channels
        : channels.filter((c) => c.id === targetChannelId);

    let subs = 0;
    let views = 0;
    let ytIncome = 0;
    for (const ch of scope) {
      subs += ch.subscribers;
      views += ch.monthlyViews;
      const inc = calcTotalMonthlyIncome(ch);
      ytIncome += convertAmount(inc.total, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
    }

    let extraMonthly = 0;
    for (const inc of incomeStreams) {
      const m = inc.period === "weekly" ? inc.amount * 4.33 : inc.period === "monthly" ? inc.amount : 0;
      extraMonthly += convertAmount(m, inc.currency, displayCurrency, uahPerUsd, eurPerUsd);
    }

    return {
      scopeChannels: scope,
      subs,
      views,
      ytIncome,
      extraMonthly,
      totalMonthly: ytIncome + extraMonthly,
    };
  }, [channels, targetChannelId, incomeStreams, displayCurrency, uahPerUsd, eurPerUsd]);

  const realTasksPool = useMemo(
    () =>
      buildRealAgentTasks({
        channels: contextSummary.scopeChannels,
        projects,
        incomeStreams,
        totalAgents,
        displayCurrency,
        uahPerUsd,
        eurPerUsd,
      }),
    [contextSummary.scopeChannels, projects, incomeStreams, totalAgents, displayCurrency, uahPerUsd, eurPerUsd]
  );

  const runFullAuditNow = useCallback(() => {
    const now = new Date().toLocaleTimeString("uk-UA", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const batch: AgentTaskExecution[] = realTasksPool.map((t, i) => ({
      ...t,
      id: `audit-${Date.now()}-${i}`,
      timestamp: now,
    }));
    setActivityLog(batch);
    setCompletedOpsCount((c) => c + batch.length);
  }, [realTasksPool]);

  const handleSaveAuditToDb = async () => {
    setIsSavingAudit(true);
    setActionBanner(null);
    const started = Date.now();
    try {
      const reportLines = realTasksPool.map(
        (t) => `[${t.agentId} · ${t.sectorName}] ${t.title}: ${t.summary}`
      );
      await onSaveAgentRun({
        agentId: "AG-001",
        agentName: "Зведений аудит",
        sector: "Аналітика",
        kind: "audit_snapshot",
        status: "completed",
        prompt: `Збереження повного аудиту (${contextSummary.scopeChannels.length} каналів, ${projects.length} проєктів, ${incomeStreams.length} джерел доходу)`,
        output: reportLines.join("\n"),
        durationMs: Date.now() - started,
      });
      setActionBanner({ kind: "ok", text: "Аудит збережено в базу даних Firestore." });
    } catch {
      setActionBanner({ kind: "err", text: "Не вдалося зберегти аудит у Firestore." });
    } finally {
      setIsSavingAudit(false);
    }
  };

  const handleRunYouTubeSync = async () => {
    setIsSyncingYt(true);
    setActionBanner(null);
    try {
      const res = await onSyncYouTube(targetChannelId);
      setActionBanner({
        kind: res.ok ? "ok" : "err",
        text: res.ok
          ? "Реальна синхронізація з YouTube та RSS завершена — дані оновлено в Firestore."
          : res.summary,
      });
    } catch {
      setActionBanner({ kind: "err", text: "Помилка під час синхронізації з YouTube." });
    } finally {
      setIsSyncingYt(false);
    }
  };

  const handleRunRatesSync = async () => {
    setActionBanner(null);
    const res = await onRefreshRates();
    setActionBanner({
      kind: res ? "ok" : "err",
      text: res
        ? `Курс НБУ оновлено: 1 USD = ${res.uahPerUsd} UAH, 1 EUR = ${res.uahPerEur} UAH.`
        : "Не вдалося отримати свіжий курс з bank.gov.ua.",
    });
  };

  // Run initial real audit immediately so agents are visibly working on load!
  useEffect(() => {
    const now = new Date().toLocaleTimeString("uk-UA", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const initial = realTasksPool.slice(0, 4).map((t, i) => ({
      ...t,
      id: `init-${Date.now()}-${i}`,
      timestamp: now,
    }));
    setActivityLog(initial);
    setCompletedOpsCount(initial.length);
    taskCursorRef.current = 4 % realTasksPool.length;
    // Only seed once per target/currency switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetChannelId, displayCurrency]);

  // Continuous live cycle processing real channel/income checks every 3.5s
  useEffect(() => {
    if (!isEngineRunning || !allConnected || realTasksPool.length === 0) return;

    const interval = window.setInterval(() => {
      const idx = taskCursorRef.current % realTasksPool.length;
      taskCursorRef.current = (idx + 1) % realTasksPool.length;
      const spec = realTasksPool[idx];
      const entry: AgentTaskExecution = {
        ...spec,
        id: `op-${Date.now()}-${idx}`,
        timestamp: new Date().toLocaleTimeString("uk-UA", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      };
      setActivityLog((prev) => [entry, ...prev].slice(0, 14));
      setCompletedOpsCount((c) => c + 1);
    }, 3500);

    return () => window.clearInterval(interval);
  }, [isEngineRunning, allConnected, realTasksPool]);

  // Animated HTML5 Canvas swarm visualizer with live packets flowing along sector trunks
  useEffect(() => {
    if (subView !== "cluster") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 920;
    const height = 460;
    canvas.width = width;
    canvas.height = height;
    const cx = width / 2;
    const cy = height / 2;

    const visualDotsTotal = Math.min(7200, Math.max(1200, Math.round(totalAgents / 20)));
    const perSector = Math.floor(visualDotsTotal / AGENT_SECTORS.length);

    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const points: Array<{ x: number; y: number; color: string; sIdx: number }> = [];
    const hubs = AGENT_SECTORS.map((sec, sIdx) => {
      const rad = (sec.angleDeg * Math.PI) / 180;
      const hx = cx + Math.cos(rad) * 150;
      const hy = cy + Math.sin(rad) * 140;
      for (let i = 0; i < perSector; i++) {
        const a = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * 62;
        points.push({
          x: hx + Math.cos(a) * dist,
          y: hy + Math.sin(a) * dist,
          color: sec.accentHex,
          sIdx,
        });
      }
      return { sec, sIdx, rad, hx, hy };
    });

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let phase = 0;

    const draw = () => {
      ctx.fillStyle = "#090F1D";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      ctx.lineWidth = 1;
      [88, 155, 220].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Draw trunks
      for (const h of hubs) {
        const dimmed = sectorFilter !== "all" && sectorFilter !== h.sec.id;
        ctx.strokeStyle = allConnected ? "rgba(34,197,94,0.32)" : "rgba(71,85,105,0.3)";
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = dimmed ? 0.15 : 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(h.hx, h.hy);
        ctx.stroke();

        // Moving task packet along trunk when active
        if (allConnected && isEngineRunning && !prefersReduced && !dimmed) {
          const t = (phase * 0.012 + h.sIdx * 0.17) % 1;
          const goingOut = h.sIdx % 2 === 0;
          const p = goingOut ? t : 1 - t;
          const px = cx + (h.hx - cx) * p;
          const py = cy + (h.hy - cy) * p;
          ctx.fillStyle = h.sec.accentHex;
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw swarm dots
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        const dimmed = sectorFilter !== "all" && sectorFilter !== AGENT_SECTORS[pt.sIdx].id;
        ctx.fillStyle = allConnected ? pt.color : "#64748B";
        ctx.globalAlpha = dimmed ? 0.1 : allConnected ? 0.48 : 0.25;
        ctx.fillRect(pt.x, pt.y, 1.5, 1.5);
      }

      // Draw sector hubs
      for (const h of hubs) {
        const dimmed = sectorFilter !== "all" && sectorFilter !== h.sec.id;
        ctx.globalAlpha = dimmed ? 0.35 : 1;
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(h.hx, h.hy, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = allConnected ? h.sec.accentHex : "#475569";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = "#F8FAFC";
        ctx.font = "600 10px Manrope, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(h.sec.shortCode, h.hx, h.hy - 2);
        ctx.fillStyle = "#94A3B8";
        ctx.font = "500 9px IBM Plex Mono, monospace";
        const sCount = getSectorCount(totalAgents, h.sIdx);
        ctx.fillText(`${(sCount / 1000).toFixed(1)}k`, h.hx, h.hy + 10);

        const lx = cx + Math.cos(h.rad) * 230;
        const ly = cy + Math.sin(h.rad) * 195;
        ctx.fillStyle = "#CBD5E1";
        ctx.font = "600 12px Manrope, sans-serif";
        ctx.fillText(h.sec.name, lx, ly + 4);
      }

      // Central core
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = allConnected && isEngineRunning ? "#16A34A" : "#475569";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "700 12px IBM Plex Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(formatNumber(totalAgents), cx, cy + 1);
      ctx.fillStyle = "#94A3B8";
      ctx.font = "500 10px Manrope, sans-serif";
      ctx.fillText(allConnected && isEngineRunning ? "працюють" : "пауза", cx, cy + 15);

      if (allConnected && isEngineRunning && !prefersReduced) {
        phase += 1;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [subView, totalAgents, allConnected, sectorFilter, isEngineRunning]);

  const totalCatalogPages = Math.max(1, Math.ceil(totalAgents / CATALOG_PAGE_SIZE));
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages);

  const catalogItems = useMemo(() => {
    const start = (safeCatalogPage - 1) * CATALOG_PAGE_SIZE + 1;
    const end = Math.min(totalAgents, start + CATALOG_PAGE_SIZE - 1);
    const list: AgentNode[] = [];
    for (let i = start; i <= end; i++) {
      if (i <= BASE_CORE_AGENTS) {
        const core = coreAgents[i - 1];
        if (core) {
          list.push(allConnected ? { ...core, status: "connected" } : core);
          continue;
        }
      }
      list.push(getAgentAtIndex(i, allConnected));
    }
    return list;
  }, [safeCatalogPage, totalAgents, allConnected, coreAgents]);

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.round(Number(jumpInput.replace(/\s+/g, "")));
    if (!Number.isFinite(num) || num < 1) return;
    const clamped = Math.min(totalAgents, num);
    setCatalogPage(Math.floor((clamped - 1) / CATALOG_PAGE_SIZE) + 1);
  };

  const handleExportReport = () => {
    const lines = activityLog.map(
      (item) => `[${item.timestamp}] ${item.agentId} (${item.sectorName}) — ${item.title}: ${item.summary}`
    );
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zvit-agentiv.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const runMission = async (customPrompt?: string, agentIndices?: number[]) => {
    const text = (customPrompt ?? prompt).trim();
    if (!text) return;

    const chosenIndices = agentIndices ?? [1, 41, 61];
    const squad = chosenIndices.map((idx) => getAgentAtIndex(idx, true));

    const channelLines =
      contextSummary.scopeChannels.length > 0
        ? contextSummary.scopeChannels
            .slice(0, 6)
            .map(
              (c) =>
                `- ${c.name} (${c.niche}): ${formatNumber(c.subscribers)} підписників, ${formatNumber(
                  c.monthlyViews
                )} переглядів/міс, RPM ${c.rpm} ${c.currency}, CTR ${c.ctr}%, спонсори ${c.sponsorIncome} ${c.currency}`
            )
            .join("\n")
        : "- Канали ще не додані в систему.";

    const fullPrompt = [
      `КОНТЕКСТ ВЛАСНИКА (штат: ${formatNumber(totalAgents)} агентів, ${projects.length} проєктів):`,
      channelLines,
      `Загальний місячний дохід: ${formatMoney(contextSummary.totalMonthly, displayCurrency)}.`,
      `Додаткових джерел доходу: ${incomeStreams.length}.`,
      "",
      `ЗАДАЧА: ${text}`,
    ].join("\n");

    setIsSending(true);
    setMissionError(null);
    setMissionResults([]);
    try {
      const res = await fetch("/api/agents/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: fullPrompt,
          agents: squad.map((a) => ({
            id: a.id,
            name: a.name,
            sector: AGENT_SECTORS.find((s) => s.id === a.sectorId)?.name ?? a.sectorId,
            role: a.role,
            systemInstruction: a.systemInstruction,
          })),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        results?: Array<{ agentId: string; ok: boolean; output?: string; error?: string; durationMs?: number }>;
      };
      if (Array.isArray(data.results)) {
        const mapped = data.results.map((r) => {
          const match = squad.find((s) => s.id === r.agentId);
          return {
            agentId: r.agentId,
            name: match?.name ?? r.agentId,
            role: match?.role ?? "",
            sector: AGENT_SECTORS.find((s) => s.id === match?.sectorId)?.name ?? "Аналітика",
            output: r.output,
            error: r.error,
            durationMs: r.durationMs ?? 0,
            ok: r.ok,
          };
        });
        setMissionResults(mapped);
        setCompletedOpsCount((c) => c + mapped.length);

        // Persist real Gemini mission outputs permanently in Firestore agentRuns
        await Promise.all(
          mapped.map((m) =>
            onSaveAgentRun({
              agentId: m.agentId,
              agentName: m.name,
              sector: m.sector,
              kind: "gemini_mission",
              status: m.ok ? "completed" : "error",
              prompt: text,
              output: m.ok ? m.output ?? "" : m.error ?? "Помилка виконання.",
              durationMs: m.durationMs,
            }).catch(() => undefined)
          )
        );
      } else {
        setMissionError(data.error || "Не вдалося виконати задачу.");
      }
      if (!res.ok && data.error) {
        setMissionError(data.error);
      }
    } catch {
      setMissionError("Помилка з’єднання з сервером.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Fleet Summary + One-Click Scaling */}
      <section className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-800/90 bg-[#111827] divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Всього агентів у мережі</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatNumber(totalAgents)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Підключено: {formatNumber(connectedTotal)}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Виконано перевірок</div>
          <div className="mt-1.5 text-2xl font-semibold text-emerald-400 font-mono-tabular">
            {formatNumber(completedOpsCount)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {allConnected && isEngineRunning ? "Цикл працює зараз" : "На паузі"}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Цільовий дохід</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatMoney(contextSummary.totalMonthly, displayCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {channels.length} каналів · {formatNumber(contextSummary.subs)} підп.
          </div>
        </div>
        <div className="px-5 py-4 flex flex-col justify-between gap-2">
          <div className="text-xs text-slate-400">Додати ще агентів</div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: "+10K", val: 10_000 },
              { label: "+50K", val: 50_000 },
              { label: "+100K", val: 100_000 },
              { label: "+500K", val: 500_000 },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => onScaleAgents(btn.val)}
                className="px-2 py-1 text-[11px] font-mono-tabular font-medium rounded-md bg-slate-800 text-slate-100 hover:bg-blue-600 transition-colors"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Honest Real Environment Capabilities Bar */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] px-5 py-3.5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <Database className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-slate-100">Firestore БД (реальна)</div>
            <div className="text-slate-400 font-mono-tabular">
              {agentRuns.length} збережених запусків
            </div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <Send className={`w-4 h-4 shrink-0 mt-0.5 ${serverHealth?.hasApiKey ? "text-emerald-400" : "text-amber-400"}`} />
          <div>
            <div className="font-medium text-slate-100">
              AI-двигун: {serverHealth?.hasApiKey ? "підключено" : "перевірка ключа"}
            </div>
            <div className="text-slate-400">
              До {serverHealth?.maxParallelAgents ?? 6} реальних AI-агентів/пакет
            </div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <Youtube className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-slate-100">YouTube + RSS синк</div>
            <div className="text-slate-400">Публічні дані каналів та свіжі відео</div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <Banknote className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-slate-100">Курс НБУ (live)</div>
            <div className="text-slate-400 font-mono-tabular">
              1 USD = {uahPerUsd.toFixed(2)} UAH{liveRates ? ` · ${liveRates.exchangeDate}` : ""}
            </div>
          </div>
        </div>
      </section>

      {actionBanner && (
        <div
          className={`flex items-start gap-2 px-4 py-3 rounded-lg border text-xs ${
            actionBanner.kind === "ok"
              ? "bg-emerald-950/30 border-emerald-900/60 text-emerald-300"
              : "bg-amber-950/30 border-amber-900/60 text-amber-300"
          }`}
        >
          {actionBanner.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="whitespace-pre-wrap">{actionBanner.text}</span>
        </div>
      )}

      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setSubView("cluster")}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
              subView === "cluster" ? "bg-slate-800 text-white font-medium" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Мапа {formatNumber(totalAgents)}
          </button>
          <button
            type="button"
            onClick={() => setSubView("topology")}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
              subView === "topology" ? "bg-slate-800 text-white font-medium" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            120 лідерів
          </button>
          <button
            type="button"
            onClick={() => setSubView("catalog")}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
              subView === "catalog" ? "bg-slate-800 text-white font-medium" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Каталог
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSyncingYt}
            onClick={() => void handleRunYouTubeSync()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {isSyncingYt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Youtube className="w-3.5 h-3.5" />}
            Синхронізувати YouTube
          </button>
          <button
            type="button"
            disabled={isSyncingRates}
            onClick={() => void handleRunRatesSync()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {isSyncingRates ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Banknote className="w-3.5 h-3.5" />}
            Курс НБУ
          </button>
          <button
            type="button"
            disabled={isSavingAudit}
            onClick={() => void handleSaveAuditToDb()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-emerald-700 text-white hover:bg-emerald-600 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {isSavingAudit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Зберегти аудит у БД
          </button>
          <button
            type="button"
            onClick={runFullAuditNow}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Перерахувати
          </button>
          <button
            type="button"
            onClick={() => setIsEngineRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            {isEngineRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isEngineRunning ? "Пауза" : "Запустити"}
          </button>
          <button
            type="button"
            onClick={() => onToggleAll(!allConnected)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              allConnected
                ? "bg-slate-800 text-slate-200 hover:bg-slate-700"
                : "bg-blue-600 text-white hover:bg-blue-500"
            }`}
          >
            {allConnected ? <Unplug className="w-3.5 h-3.5" /> : <Plug className="w-3.5 h-3.5" />}
            {allConnected ? "Відключити" : "Підключити всі"}
          </button>
        </div>
      </div>

      {/* Main Split: Visualization + Live Work Log on Left | AI Mission Runner on Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-4">
          {subView === "cluster" && (
            <div className="rounded-xl border border-slate-800/90 bg-[#090F1D] p-3 space-y-2">
              <canvas
                ref={canvasRef}
                className="w-full h-auto rounded-lg"
                aria-label={`Карта кластера з ${formatNumber(totalAgents)} агентів`}
              />
              <p className="px-1 text-[11px] text-slate-500 leading-relaxed">
                Чесно про архітектуру: ця карта й каталог на {formatNumber(totalAgents)} — організаційна схема секторів, а реальні задачі виконують живі серверні модулі (до {serverHealth?.maxParallelAgents ?? 6} паралельних AI-агентів, YouTube + RSS синк, курс НБУ) зі збереженням результатів у Firestore.
              </p>
            </div>
          )}

          {subView === "topology" && (
            <div className="rounded-xl border border-slate-800/90 bg-[#090F1D] p-3 overflow-auto">
              <svg
                viewBox={`0 0 ${HUB_W} ${HUB_H}`}
                className="w-full h-auto max-h-[460px] select-none"
                role="img"
                aria-label="120 лідерів мережі"
              >
                {AGENT_SECTORS.map((sec) => {
                  const secAgents = coreAgents.filter((a) => a.sectorId === sec.id);
                  const active = allConnected ? 20 : secAgents.filter((a) => a.status === "connected").length;
                  const dimmed = sectorFilter !== "all" && sectorFilter !== sec.id;
                  return (
                    <g key={sec.id} opacity={dimmed ? 0.2 : 1}>
                      <line x1={HUB_CX} y1={HUB_CY} x2={sec.hubX} y2={sec.hubY} stroke="#334155" strokeWidth="1.4" />
                      {secAgents.map((a) => (
                        <line
                          key={`e-${a.id}`}
                          x1={sec.hubX}
                          y1={sec.hubY}
                          x2={a.x}
                          y2={a.y}
                          stroke={a.id === selectedCoreId ? sec.accentHex : allConnected || a.status === "connected" ? "#22C55E" : "#334155"}
                          strokeWidth={a.id === selectedCoreId ? 1.8 : 0.8}
                          strokeOpacity={a.id === selectedCoreId ? 1 : 0.35}
                        />
                      ))}
                      <g className="cursor-pointer" onClick={() => setSectorFilter(sectorFilter === sec.id ? "all" : sec.id)}>
                        <circle cx={sec.hubX} cy={sec.hubY} r={20} fill="#111827" stroke={active === 20 ? "#16A34A" : "#334155"} strokeWidth="1.5" />
                        <text x={sec.hubX} y={sec.hubY - 1} textAnchor="middle" className="fill-slate-100 text-[10px] font-semibold">
                          {sec.shortCode}
                        </text>
                        <text x={sec.hubX} y={sec.hubY + 10} textAnchor="middle" className="fill-slate-400 text-[8px]" style={{ fontFamily: "var(--font-mono)" }}>
                          {active}/20
                        </text>
                      </g>
                    </g>
                  );
                })}
                <circle cx={HUB_CX} cy={HUB_CY} r={30} fill="#111827" stroke="#16A34A" strokeWidth="2" />
                <text x={HUB_CX} y={HUB_CY + 4} textAnchor="middle" className="fill-slate-100 text-[10px] font-semibold">
                  120
                </text>
                {coreAgents.map((a) => (
                  <circle
                    key={a.id}
                    cx={a.x}
                    cy={a.y}
                    r={a.id === selectedCoreId ? 7 : 5}
                    fill={allConnected || a.status === "connected" ? "#16A34A" : "#475569"}
                    stroke="#090F1D"
                    strokeWidth="1.2"
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedCoreId(a.id);
                      onToggleSingle(a.id);
                    }}
                  />
                ))}
              </svg>
            </div>
          )}

          {subView === "catalog" && (
            <div className="space-y-3">
              <form onSubmit={handleJump} className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={totalAgents}
                    value={jumpInput}
                    onChange={(e) => setJumpInput(e.target.value)}
                    placeholder={`Перейти до № (1–${formatNumber(totalAgents)})`}
                    className="w-60 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#111827] text-xs text-slate-100 font-mono-tabular"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700"
                  >
                    Знайти
                  </button>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono-tabular">
                    Стор. {formatNumber(safeCatalogPage)} / {formatNumber(totalCatalogPages)}
                  </span>
                  <button
                    type="button"
                    disabled={safeCatalogPage <= 1}
                    onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded border border-slate-800 hover:bg-slate-800 disabled:opacity-40"
                    aria-label="Попередня"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={safeCatalogPage >= totalCatalogPages}
                    onClick={() => setCatalogPage((p) => Math.min(totalCatalogPages, p + 1))}
                    className="p-1.5 rounded border border-slate-800 hover:bg-slate-800 disabled:opacity-40"
                    aria-label="Наступна"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {catalogItems.map((a) => {
                  const sec = AGENT_SECTORS.find((s) => s.id === a.sectorId)!;
                  return (
                    <div key={a.id} className="p-2.5 rounded-lg border border-slate-800 bg-[#111827]">
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                        <span className="text-slate-200">{a.id}</span>
                        <span style={{ color: sec.accentHex }}>{sec.shortCode}</span>
                      </div>
                      <div className="text-xs font-medium text-slate-100 truncate mt-1">{a.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{a.role}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Executed Work Log (REAL calculations on user's channels, videos, projects & revenue!) */}
          <div className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Виконана робота агентів ({activityLog.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Живі розрахунки по ваших YouTube-каналах, спонсорству, RPM і спільній папці
                </p>
              </div>
              {activityLog.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-800 text-xs text-slate-300 hover:bg-slate-800 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Звіт
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-800/70 max-h-[340px] overflow-y-auto">
              {activityLog.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-start gap-3">
                  {item.severity === "good" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : item.severity === "warn" ? (
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-100">{item.title}</span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {item.agentId} ({item.sectorName})
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-slate-500">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.summary}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sector breakdown strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {AGENT_SECTORS.map((sec, sIdx) => {
              const count = getSectorCount(totalAgents, sIdx);
              const isSelected = sectorFilter === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setSectorFilter(isSelected ? "all" : sec.id);
                    onToggleSector(sec.id, true);
                  }}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    isSelected ? "border-slate-500 bg-slate-800/70" : "border-slate-800 bg-[#111827] hover:border-slate-700"
                  }`}
                >
                  <div className="text-xs font-medium text-slate-200 truncate">{sec.name}</div>
                  <div className="text-[11px] font-mono-tabular mt-1" style={{ color: sec.accentHex }}>
                    {formatNumber(count)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Mission panel directly connected to real YouTube channels & income */}
        <div className="xl:col-span-5 p-5 rounded-xl border border-slate-800/90 bg-[#111827] flex flex-col gap-4 h-fit">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Допомога з YouTube і доходом
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Натисніть готову місію або напишіть своє завдання — 3 координатори з різних секторів паралельно розберуть ваші реальні канали та доходи.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Обрати канал для роботи</span>
            <select
              value={targetChannelId}
              onChange={(e) => setTargetChannelId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-xs text-slate-100"
            >
              <option value="all">Усі канали ({channels.length}) + усі доходи</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name} ({formatNumber(ch.subscribers)} підп.)
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            {MISSION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isSending}
                onClick={() => {
                  setPrompt(preset.prompt);
                  void runMission(preset.prompt, preset.agents);
                }}
                className="px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-left text-xs font-medium text-slate-200 hover:border-slate-600 transition-colors disabled:opacity-40"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runMission();
            }}
            className="space-y-3"
          >
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Напишіть задачу для агентів по YouTube або доходу..."
              className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-xs text-slate-100 resize-none"
            />
            <button
              type="submit"
              disabled={isSending || !prompt.trim()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors disabled:opacity-40"
            >
              {isSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Координація 3 секторів...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  Запустити агентів по доходу
                </>
              )}
            </button>
          </form>

          {missionError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{missionError}</span>
            </div>
          )}

          {missionResults.length > 0 && (
            <div className="divide-y divide-slate-800/80 border-t border-slate-800/80 max-h-[380px] overflow-y-auto pr-1">
              {missionResults.map((res) => (
                <div key={res.agentId} className="py-3 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-tabular text-blue-400">{res.agentId}</span>
                    <span className="font-medium text-slate-100">{res.name}</span>
                    <span className="text-slate-500">· {res.role}</span>
                  </div>
                  {res.ok ? (
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {res.output}
                    </p>
                  ) : (
                    <p className="text-xs text-rose-400">{res.error}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Persistent Firestore Execution History */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Реальна історія виконань у базі даних ({agentRuns.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Усі AI-місії, синхронізації YouTube, оновлення курсу НБУ та збережені аудити — залишаються після перезавантаження сторінки
            </p>
          </div>
        </div>

        {agentRuns.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            Ще немає збережених виконань. Натисніть «Синхронізувати YouTube», «Курс НБУ», «Зберегти аудит у БД» або запустіть AI-місію вище.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70 max-h-[420px] overflow-y-auto">
            {agentRuns.map((run) => {
              const sec = (run.createdAt as { seconds?: number } | undefined)?.seconds;
              const dateLabel = sec
                ? new Date(sec * 1000).toLocaleString("uk-UA", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Щойно";
              return (
                <div key={run.id} className="px-5 py-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {run.status === "completed" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <span className="font-semibold text-slate-100">{RUN_KIND_LABELS[run.kind]}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-[11px] text-blue-400">{run.agentId}</span>
                      <span className="text-slate-300">{run.agentName}</span>
                      <span className="text-slate-500">({run.sector})</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-slate-500">
                      <span>{run.durationMs} мс</span>
                      <span>{dateLabel}</span>
                      <button
                        type="button"
                        onClick={() => void onDeleteAgentRun(run.id)}
                        className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                        aria-label="Видалити запис"
                        title="Видалити"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">{run.prompt}</div>
                  <div className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap bg-[#0B1120] border border-slate-800/70 rounded-lg p-3">
                    {run.output}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
