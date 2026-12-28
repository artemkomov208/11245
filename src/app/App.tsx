import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  BarChart3,
  Calculator,
  Film,
  Folder,
  FolderOpen,
  LogOut,
  Menu,
  Network,
  Plus,
  TrendingUp,
  Tv,
  Wallet,
  X,
} from "lucide-react";
import { AgentsHubView } from "../features/agents/AgentsHubView.tsx";
import { CalculatorView } from "../features/youtube/CalculatorView.tsx";
import { ChannelModal } from "../features/youtube/ChannelModal.tsx";
import { ChannelsView } from "../features/youtube/ChannelsView.tsx";
import { ConfirmModal } from "../components/common/ConfirmModal.tsx";
import { DownloadPage } from "../features/download/DownloadPage.tsx";
import { FolderHubView } from "../features/projects/FolderHubView.tsx";
import { ProjectFilesView } from "../features/files/ProjectFilesView.tsx";
import { IncomeView } from "../features/income/IncomeView.tsx";
import { OfflineIndicator } from "../components/common/OfflineIndicator.tsx";
import { OverviewView } from "../features/youtube/OverviewView.tsx";
import { PWAInstallButton } from "../components/common/PWAInstallButton.tsx";
import { SignedOutScreen } from "../components/auth/SignedOutScreen.tsx";
import { SnapshotsView } from "../features/youtube/SnapshotsView.tsx";
import { VideosView } from "../features/youtube/VideosView.tsx";
import { build120Agents, DEFAULT_TOTAL_AGENTS } from "../features/agents/agentsHub.ts";
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from "../lib/firebase.ts";
import type {
  ActiveTab,
  AgentNode,
  AgentRun,
  AgentRunInput,
  AgentSectorId,
  Channel,
  ChannelInput,
  CurrencyCode,
  IncomeStream,
  IncomeStreamInput,
  LiveRatesInfo,
  Project,
  ProjectInput,
  ServerHealthInfo,
  Snapshot,
  SnapshotInput,
  VideoEntry,
  VideoInput,
  YouTubeFetchResult,
} from "../types/index.ts";
import {
  calcTotalMonthlyIncome,
  convertAmount,
  formatCompact,
  formatNumber,
  safeDocId,
} from "../lib/format.ts";

const TAB_LABELS: Record<ActiveTab, string> = {
  folder: "Спільна папка",
  files: "Файли та папки",
  income: "Різні доходи",
  agents: "Агенти 100K+",
  overview: "Огляд YouTube",
  channels: "Канали",
  videos: "Відео",
  snapshots: "Динаміка",
  calculator: "Калькулятор",
};

const AGENTS_COUNT_KEY = "kanalpult_total_agents_v1";

function loadTotalAgents(): number {
  try {
    const raw = window.localStorage.getItem(AGENTS_COUNT_KEY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n) && n >= DEFAULT_TOTAL_AGENTS && n <= 10_000_000) {
      return Math.round(n);
    }
  } catch {
    // ignore storage error
  }
  return DEFAULT_TOTAL_AGENTS;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [channels, setChannels] = useState<Channel[]>([]);
  const [snapshotsByChannel, setSnapshotsByChannel] = useState<Record<string, Snapshot[]>>({});
  const [videosByChannel, setVideosByChannel] = useState<Record<string, VideoEntry[]>>({});
  const [projects, setProjects] = useState<Project[]>([]);
  const [incomeStreams, setIncomeStreams] = useState<IncomeStream[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [serverHealth, setServerHealth] = useState<ServerHealthInfo | null>(null);
  const [liveRates, setLiveRates] = useState<LiveRatesInfo | null>(null);
  const [isSyncingRates, setIsSyncingRates] = useState(false);
  const [agents, setAgents] = useState<AgentNode[]>(() => build120Agents());
  const [totalAgents, setTotalAgents] = useState<number>(() => loadTotalAgents());
  const [allAgentsConnected, setAllAgentsConnected] = useState<boolean>(true);

  const [loadingChannels, setLoadingChannels] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>("folder");
  const [selectedFilesFolder, setSelectedFilesFolder] = useState<string | null>(null);
  const [showDownloadPage, setShowDownloadPage] = useState<boolean>(
    () => typeof window !== "undefined" && window.location.pathname.replace(/\/+$/, "").endsWith("/download")
  );
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>("USD");
  const [uahPerUsd, setUahPerUsd] = useState(41.5);
  const [eurPerUsd, setEurPerUsd] = useState(0.92);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [snapshotModalOpen, setSnapshotModalOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "channel"; item: Channel }
    | { kind: "video"; item: VideoEntry }
    | { kind: "snapshot"; item: Snapshot }
    | { kind: "project"; item: Project }
    | { kind: "income"; item: IncomeStream }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const refreshLiveRates = useCallback(async (force = false): Promise<LiveRatesInfo | null> => {
    setIsSyncingRates(true);
    try {
      const res = await fetch(force ? "/api/rates?force=1" : "/api/rates");
      if (!res.ok) return null;
      const data = (await res.json()) as LiveRatesInfo;
      if (data.uahPerUsd > 0 && data.eurPerUsd > 0) {
        setUahPerUsd(data.uahPerUsd);
        setEurPerUsd(data.eurPerUsd);
        setLiveRates(data);
        return data;
      }
      return null;
    } catch {
      return null;
    } finally {
      setIsSyncingRates(false);
    }
  }, []);

  // Startup connection check, server health, live NBU exchange rates & Auth state listener
  useEffect(() => {
    void testConnection();
    void fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ServerHealthInfo | null) => {
        if (data?.ok) setServerHealth(data);
      })
      .catch(() => undefined);
    void refreshLiveRates(false);
    let settled = false;
    const authTimeout = window.setTimeout(() => {
      if (!settled) {
        setAuthReady(true);
      }
    }, 5000);
    const unsub = onAuthStateChanged(
      auth,
      (currentUser) => {
        settled = true;
        window.clearTimeout(authTimeout);
        setUser(currentUser);
        setAuthReady(true);
      },
      () => {
        settled = true;
        window.clearTimeout(authTimeout);
        setAuthReady(true);
      }
    );
    return () => {
      window.clearTimeout(authTimeout);
      unsub();
    };
  }, [refreshLiveRates]);

  const uid = user?.uid ?? null;

  // Subscribe to channels, projects, incomeStreams, and agentRuns
  useEffect(() => {
    if (!authReady || !uid) {
      setChannels([]);
      setSnapshotsByChannel({});
      setVideosByChannel({});
      setProjects([]);
      setIncomeStreams([]);
      setAgentRuns([]);
      return;
    }

    setLoadingChannels(true);
    setDataError(null);

    const chPath = "channels";
    const chUnsub = onSnapshot(
      query(collection(db, chPath), where("ownerId", "==", uid), limit(50)),
      (snap) => {
        const list: Channel[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Channel, "id">),
        }));
        list.sort((a, b) => b.subscribers - a.subscribers);
        setChannels(list);
        setLoadingChannels(false);
        setSelectedChannelId((curr) => (curr && list.some((c) => c.id === curr) ? curr : null));
      },
      (err) => {
        setLoadingChannels(false);
        setDataError("Не вдалося завантажити дані. Спробуйте оновити сторінку.");
        handleFirestoreError(err, OperationType.LIST, chPath);
      }
    );

    const prPath = "projects";
    const prUnsub = onSnapshot(
      query(collection(db, prPath), where("ownerId", "==", uid), limit(500)),
      (snap) => {
        const list: Project[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Project, "id">),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name, "uk"));
        setProjects(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, prPath);
      }
    );

    const incPath = "incomeStreams";
    const incUnsub = onSnapshot(
      query(collection(db, incPath), where("ownerId", "==", uid), limit(500)),
      (snap) => {
        const list: IncomeStream[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<IncomeStream, "id">),
        }));
        list.sort((a, b) => b.date.localeCompare(a.date));
        setIncomeStreams(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, incPath);
      }
    );

    const runsPath = "agentRuns";
    const runsUnsub = onSnapshot(
      query(collection(db, runsPath), where("ownerId", "==", uid), limit(100)),
      (snap) => {
        const list: AgentRun[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AgentRun, "id">),
        }));
        list.sort((a, b) => {
          const sa = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const sb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return sb - sa;
        });
        setAgentRuns(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, runsPath);
      }
    );

    return () => {
      chUnsub();
      prUnsub();
      incUnsub();
      runsUnsub();
    };
  }, [authReady, uid]);

  const channelIdsKey = useMemo(
    () => channels.map((c) => c.id).sort().join("|"),
    [channels]
  );

  // Live snapshots & videos subscriptions per channel
  useEffect(() => {
    if (!authReady || !uid || !channelIdsKey) {
      setSnapshotsByChannel({});
      setVideosByChannel({});
      return;
    }

    const ids = channelIdsKey.split("|");
    const unsubs: Array<() => void> = [];

    for (const chId of ids) {
      const snapPath = `channels/${chId}/snapshots`;
      unsubs.push(
        onSnapshot(
          query(collection(db, snapPath), where("ownerId", "==", uid), limit(120)),
          (snap) => {
            const list: Snapshot[] = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Snapshot, "id">),
            }));
            setSnapshotsByChannel((prev) => ({ ...prev, [chId]: list }));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, snapPath)
        )
      );

      const vidPath = `channels/${chId}/videos`;
      unsubs.push(
        onSnapshot(
          query(collection(db, vidPath), where("ownerId", "==", uid), limit(120)),
          (snap) => {
            const list: VideoEntry[] = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<VideoEntry, "id">),
            }));
            setVideosByChannel((prev) => ({ ...prev, [chId]: list }));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, vidPath)
        )
      );
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, uid, channelIdsKey]);

  const allSnapshots = useMemo(
    () => Object.values(snapshotsByChannel).flat(),
    [snapshotsByChannel]
  );
  const allVideos = useMemo(
    () => Object.values(videosByChannel).flat(),
    [videosByChannel]
  );
  const activeChannel = useMemo(
    () => (selectedChannelId ? channels.find((c) => c.id === selectedChannelId) ?? null : null),
    [channels, selectedChannelId]
  );

  const ytAggregates = useMemo(() => {
    let subs = 0;
    let monthlyUsd = 0;
    for (const ch of channels) {
      subs += ch.subscribers;
      const inc = calcTotalMonthlyIncome(ch);
      monthlyUsd += convertAmount(inc.total, ch.currency, "USD", uahPerUsd, eurPerUsd);
    }
    return { subs, monthlyUsd };
  }, [channels, uahPerUsd, eurPerUsd]);

  const connectedAgentsCount = useMemo(() => {
    if (allAgentsConnected) return totalAgents;
    return agents.filter((a) => a.status === "connected" || a.status === "busy").length;
  }, [allAgentsConnected, totalAgents, agents]);

  const handleScaleAgents = useCallback((delta: number) => {
    setTotalAgents((prev) => {
      const next = Math.min(10_000_000, prev + delta);
      try {
        window.localStorage.setItem(AGENTS_COUNT_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    setAllAgentsConnected(true);
    setAgents((prev) => prev.map((a) => ({ ...a, status: "connected" })));
  }, []);

  const handleToggleAllAgents = useCallback((connect: boolean) => {
    setAllAgentsConnected(connect);
    setAgents((prev) => prev.map((a) => ({ ...a, status: connect ? "connected" : "disconnected" })));
  }, []);

  const handleToggleAgentSector = useCallback((sectorId: AgentSectorId, connect: boolean) => {
    setAgents((prev) =>
      prev.map((a) =>
        a.sectorId === sectorId ? { ...a, status: connect ? "connected" : "disconnected" } : a
      )
    );
  }, []);

  const handleToggleSingleAgent = useCallback((agentId: string) => {
    setAgents((prev) =>
      prev.map((a) =>
        a.id === agentId
          ? { ...a, status: a.status === "connected" ? "disconnected" : "connected" }
          : a
      )
    );
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError("Вхід було скасовано або заблоковано браузером. Дозвольте спливаючі вікна і спробуйте ще раз.");
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSaveChannel = useCallback(
    async (data: ChannelInput) => {
      if (!uid) return;
      if (editingChannel) {
        const path = `channels/${editingChannel.id}`;
        try {
          await updateDoc(doc(db, "channels", editingChannel.id), {
            ...data,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const newId = safeDocId("ch");
        const path = `channels/${newId}`;
        try {
          await setDoc(doc(db, "channels", newId), {
            ownerId: uid,
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      setEditingChannel(null);
    },
    [uid, editingChannel]
  );

  const handleSaveSnapshot = useCallback(
    async (channelId: string, data: SnapshotInput) => {
      if (!uid) return;
      const newId = safeDocId("snap");
      const path = `channels/${channelId}/snapshots/${newId}`;
      try {
        await setDoc(doc(db, "channels", channelId, "snapshots", newId), {
          ownerId: uid,
          channelId,
          ...data,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, "channels", channelId), {
          subscribers: data.subscribers,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const handleSaveVideo = useCallback(
    async (channelId: string, data: VideoInput, existingId?: string) => {
      if (!uid) return;
      if (existingId) {
        const path = `channels/${channelId}/videos/${existingId}`;
        try {
          await updateDoc(doc(db, "channels", channelId, "videos", existingId), {
            ...data,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const newId = safeDocId("vid");
        const path = `channels/${channelId}/videos/${newId}`;
        try {
          await setDoc(doc(db, "channels", channelId, "videos", newId), {
            ownerId: uid,
            channelId,
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [uid]
  );

  const handleSaveProject = useCallback(
    async (data: ProjectInput, existingId?: string) => {
      if (!uid) return;
      if (existingId) {
        const path = `projects/${existingId}`;
        try {
          await updateDoc(doc(db, "projects", existingId), {
            ...data,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const newId = safeDocId("prj");
        const path = `projects/${newId}`;
        try {
          await setDoc(doc(db, "projects", newId), {
            ownerId: uid,
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [uid]
  );

  const handleSaveIncomeStream = useCallback(
    async (data: IncomeStreamInput, existingId?: string) => {
      if (!uid) return;
      if (existingId) {
        const path = `incomeStreams/${existingId}`;
        try {
          await updateDoc(doc(db, "incomeStreams", existingId), {
            ...data,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const newId = safeDocId("inc");
        const path = `incomeStreams/${newId}`;
        try {
          await setDoc(doc(db, "incomeStreams", newId), {
            ownerId: uid,
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [uid]
  );

  const handleSaveAgentRun = useCallback(
    async (data: AgentRunInput) => {
      if (!uid) return;
      const newId = safeDocId("run");
      const path = `agentRuns/${newId}`;
      try {
        await setDoc(doc(db, "agentRuns", newId), {
          ownerId: uid,
          agentId: data.agentId.slice(0, 32),
          agentName: data.agentName.slice(0, 80),
          sector: data.sector.slice(0, 60),
          kind: data.kind,
          status: data.status,
          prompt: data.prompt.slice(0, 1000),
          output: data.output.slice(0, 6000),
          durationMs: Math.max(0, Math.round(data.durationMs)),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const handleDeleteAgentRun = useCallback(
    async (runId: string) => {
      if (!uid) return;
      const path = `agentRuns/${runId}`;
      try {
        await deleteDoc(doc(db, "agentRuns", runId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const handleSyncYouTubeChannels = useCallback(
    async (targetChannelId: string): Promise<{ ok: boolean; summary: string }> => {
      if (!uid) return { ok: false, summary: "Потрібно увійти в акаунт." };
      const targets =
        targetChannelId === "all"
          ? channels
          : channels.filter((c) => c.id === targetChannelId);

      if (targets.length === 0) {
        return { ok: false, summary: "Спочатку додайте хоча б один YouTube-канал." };
      }

      const started = Date.now();
      const lines: string[] = [];
      let updatedCount = 0;
      let importedVideos = 0;

      for (const ch of targets.slice(0, 10)) {
        try {
          const res = await fetch("/api/youtube/fetch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: ch.handle || ch.name }),
          });
          const data = (await res.json()) as Partial<YouTubeFetchResult> & { error?: string };
          if (!res.ok || !data.channel) {
            lines.push(`• ${ch.name} (${ch.handle}): помилка — ${data.error || "недоступно"}`);
            continue;
          }

          const updates: Record<string, unknown> = {
            updatedAt: serverTimestamp(),
          };
          if (data.channel.subscribers > 0) updates.subscribers = data.channel.subscribers;
          if (data.channel.totalViews > 0) updates.totalViews = data.channel.totalViews;
          if (data.channel.videoCount > 0) updates.videoCount = data.channel.videoCount;
          if (data.channel.recent30dViews > 0) updates.monthlyViews = data.channel.recent30dViews;

          await updateDoc(doc(db, "channels", ch.id), updates);
          updatedCount++;

          const existingVideos = videosByChannel[ch.id] ?? [];
          const existingTitles = new Set(existingVideos.map((v) => v.title.toLowerCase()));
          let chImported = 0;

          for (const vid of (data.videos ?? []).slice(0, 10)) {
            if (existingTitles.has(vid.title.toLowerCase())) continue;
            const vidDocId = `yt_${vid.videoId}`.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
            const estRev = ch.isMonetized
              ? Number(((vid.views / 1000) * ch.rpm).toFixed(2))
              : 0;
            await setDoc(doc(db, "channels", ch.id, "videos", vidDocId), {
              ownerId: uid,
              channelId: ch.id,
              title: vid.title.slice(0, 120),
              publishedAt: vid.publishedAt,
              format: "long",
              views: Math.max(0, Math.round(vid.views)),
              likes: Math.max(0, Math.round(vid.likes)),
              comments: 0,
              ctr: Number(ch.ctr.toFixed(2)),
              estimatedRevenue: estRev,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            chImported++;
            importedVideos++;
          }

          lines.push(
            `• ${ch.name}: підписників ${formatNumber(data.channel.subscribers || ch.subscribers)}, переглядів усього ${formatNumber(
              data.channel.totalViews || ch.totalViews
            )}, нових відео з RSS: ${chImported}.`
          );
        } catch {
          lines.push(`• ${ch.name}: не вдалося з'єднатися з YouTube.`);
        }
      }

      const summary = lines.join("\n");
      await handleSaveAgentRun({
        agentId: "AG-026",
        agentName: "Інтеграції YouTube API",
        sector: "Розробка",
        kind: "youtube_sync",
        status: updatedCount > 0 ? "completed" : "error",
        prompt: `Жива синхронізація ${targets.length} канал(ів) із YouTube та RSS-стрічкою відео`,
        output: `${summary}\n\nОновлено каналів: ${updatedCount}/${targets.length}. Імпортовано нових відео: ${importedVideos}.`,
        durationMs: Date.now() - started,
      });

      return { ok: updatedCount > 0, summary };
    },
    [uid, channels, videosByChannel, handleSaveAgentRun]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.kind === "channel") {
        const path = `channels/${deleteTarget.item.id}`;
        await deleteDoc(doc(db, "channels", deleteTarget.item.id)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, path)
        );
      } else if (deleteTarget.kind === "video") {
        const path = `channels/${deleteTarget.item.channelId}/videos/${deleteTarget.item.id}`;
        await deleteDoc(
          doc(db, "channels", deleteTarget.item.channelId, "videos", deleteTarget.item.id)
        ).catch((err) => handleFirestoreError(err, OperationType.DELETE, path));
      } else if (deleteTarget.kind === "snapshot") {
        const path = `channels/${deleteTarget.item.channelId}/snapshots/${deleteTarget.item.id}`;
        await deleteDoc(
          doc(db, "channels", deleteTarget.item.channelId, "snapshots", deleteTarget.item.id)
        ).catch((err) => handleFirestoreError(err, OperationType.DELETE, path));
      } else if (deleteTarget.kind === "project") {
        const path = `projects/${deleteTarget.item.id}`;
        await deleteDoc(doc(db, "projects", deleteTarget.item.id)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, path)
        );
      } else {
        const path = `incomeStreams/${deleteTarget.item.id}`;
        await deleteDoc(doc(db, "incomeStreams", deleteTarget.item.id)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, path)
        );
      }
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (showDownloadPage) {
    return (
      <DownloadPage
        onOpenApp={() => {
          try {
            window.history.replaceState({}, "", import.meta.env.BASE_URL);
          } catch {
            // ignore history errors
          }
          setShowDownloadPage(false);
        }}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-sm text-slate-400">
        Завантаження...
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutScreen
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        error={authError}
      />
    );
  }

  const workspaceNav: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "folder", label: "Спільна папка", icon: Folder },
    { id: "files", label: "Файли та папки", icon: FolderOpen },
    { id: "income", label: "Різні доходи", icon: Wallet },
    { id: "agents", label: `Агенти · ${formatCompact(totalAgents)}`, icon: Network },
  ];

  const youtubeNav: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: "Огляд YouTube", icon: BarChart3 },
    { id: "channels", label: "Канали", icon: Tv },
    { id: "videos", label: "Відео", icon: Film },
    { id: "snapshots", label: "Динаміка", icon: TrendingUp },
    { id: "calculator", label: "Калькулятор", icon: Calculator },
  ];

  const sidebar = (
    <div className="flex flex-col h-full w-[252px] bg-[#0D1424] border-r border-slate-800/90">
      <div className="flex items-center justify-between h-14 px-5 border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveTab("folder");
            setSelectedChannelId(null);
          }}
          className="text-[17px] font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          КаналПульт
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
          aria-label="Закрити меню"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <nav className="space-y-1" aria-label="Спільна папка">
          {workspaceNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-slate-800/90 text-white"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/40"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-red-400" : "text-slate-500"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <nav className="space-y-1 pt-4 border-t border-slate-800/70" aria-label="YouTube-студія">
          <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-500">YouTube-студія</div>
          {youtubeNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-slate-800/90 text-white"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/40"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-red-400" : "text-slate-500"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Channel switcher */}
        <div className="px-1 pt-4 border-t border-slate-800/70">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2 px-2">
            <span className="font-medium text-slate-300">Канали</span>
            <button
              type="button"
              onClick={() => {
                setEditingChannel(null);
                setChannelModalOpen(true);
              }}
              className="text-red-400 hover:text-red-300"
              aria-label="Додати канал"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setSelectedChannelId(null)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                selectedChannelId === null
                  ? "bg-slate-800 text-slate-100 font-medium"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
              }`}
            >
              <span>Усі канали</span>
              <span className="font-mono-tabular text-[11px] text-slate-500">{channels.length}</span>
            </button>
            {channels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelectedChannelId(ch.id);
                  if (activeTab === "folder" || activeTab === "agents") {
                    setActiveTab("overview");
                  }
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                  selectedChannelId === ch.id
                    ? "bg-slate-800 text-slate-100 font-medium"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <span className="truncate">{ch.name}</span>
                <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                  {formatCompact(ch.subscribers)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* PWA Android Install Button & Direct Download Site Link */}
      <div className="px-3 pb-3 space-y-1.5">
        <PWAInstallButton />
        <a
          href={`${import.meta.env.BASE_URL}download`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center px-2.5 py-1.5 rounded-md text-[11px] text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors"
        >
          Відкрити сторінку завантаження →
        </a>
      </div>

      {/* Account footer */}
      <div className="px-4 py-3.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-200 truncate">
            {user.displayName || "Креатор"}
          </div>
          <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 shrink-0"
          aria-label="Вийти з акаунта"
          title="Вийти"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B1120] text-slate-100">
      <aside className="hidden lg:block shrink-0">{sidebar}</aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebar}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-slate-800/90 bg-[#0B1120] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Відкрити меню"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline">КаналПульт</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-semibold text-slate-100 truncate">
                {TAB_LABELS[activeTab]}
              </h1>
              {activeChannel &&
                activeTab !== "folder" &&
                activeTab !== "files" &&
                activeTab !== "agents" && (
                <>
                  <span className="text-slate-600" aria-hidden="true">/</span>
                  <span className="text-slate-300 truncate">{activeChannel.name}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className="hidden sm:flex items-center gap-0.5 p-0.5 bg-[#111827] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Валюта відображення"
            >
              {(["USD", "UAH", "EUR"] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setDisplayCurrency(curr)}
                  className={`px-2.5 py-1 text-xs rounded-md font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
                    displayCurrency === curr
                      ? "bg-slate-700 text-white font-medium"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>

            <div className="sm:hidden">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingChannel(null);
                setChannelModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Додати канал</span>
              <span className="sm:hidden">Канал</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-5">
          {dataError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-950/35 border border-rose-900/60 text-xs text-rose-300">
              {dataError}
            </div>
          )}

          {loadingChannels && channels.length === 0 && projects.length === 0 ? (
            <div className="space-y-4">
              <div className="h-24 rounded-xl bg-[#111827] border border-slate-800/80 animate-pulse" />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="h-44 rounded-xl bg-[#111827] border border-slate-800/80 animate-pulse" />
                <div className="h-44 rounded-xl bg-[#111827] border border-slate-800/80 animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeTab === "folder" && (
                <FolderHubView
                  projects={projects}
                  channelsCount={channels.length}
                  totalSubscribers={ytAggregates.subs}
                  totalYoutubeMonthlyUsd={ytAggregates.monthlyUsd}
                  connectedAgentsCount={connectedAgentsCount}
                  totalAgentsCount={totalAgents}
                  incomeStreams={incomeStreams}
                  displayCurrency={displayCurrency}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  onNavigateTab={setActiveTab}
                  onOpenFolder={(folderId) => {
                    setSelectedFilesFolder(folderId);
                    setActiveTab("files");
                  }}
                  onSaveProject={handleSaveProject}
                  onDeleteProject={(p) => setDeleteTarget({ kind: "project", item: p })}
                />
              )}

              {activeTab === "files" && (
                <ProjectFilesView initialFolder={selectedFilesFolder} />
              )}

              {activeTab === "income" && (
                <IncomeView
                  streams={incomeStreams}
                  channels={channels}
                  projects={projects}
                  displayCurrency={displayCurrency}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  onSaveStream={handleSaveIncomeStream}
                  onDeleteStream={(s) => setDeleteTarget({ kind: "income", item: s })}
                />
              )}

              {activeTab === "agents" && (
                <AgentsHubView
                  coreAgents={agents}
                  totalAgents={totalAgents}
                  allConnected={allAgentsConnected}
                  channels={channels}
                  projects={projects}
                  incomeStreams={incomeStreams}
                  agentRuns={agentRuns}
                  serverHealth={serverHealth}
                  liveRates={liveRates}
                  isSyncingRates={isSyncingRates}
                  displayCurrency={displayCurrency}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  onScaleAgents={handleScaleAgents}
                  onToggleAll={handleToggleAllAgents}
                  onToggleSector={handleToggleAgentSector}
                  onToggleSingle={handleToggleSingleAgent}
                  onSaveAgentRun={handleSaveAgentRun}
                  onDeleteAgentRun={handleDeleteAgentRun}
                  onSyncYouTube={handleSyncYouTubeChannels}
                  onRefreshRates={async () => {
                    const started = Date.now();
                    const res = await refreshLiveRates(true);
                    await handleSaveAgentRun({
                      agentId: "AG-002",
                      agentName: "Фінансовий прогнозист",
                      sector: "Аналітика",
                      kind: "rates_sync",
                      status: res ? "completed" : "error",
                      prompt: "Оновлення офіційного курсу USD/EUR/UAH через НБУ (bank.gov.ua)",
                      output: res
                        ? `Отримано реальні курси НБУ (${res.exchangeDate}): 1 USD = ${res.uahPerUsd} UAH, 1 EUR = ${res.uahPerEur} UAH, 1 USD = ${res.eurPerUsd} EUR.`
                        : "Не вдалося отримати свіжий курс з bank.gov.ua.",
                      durationMs: Date.now() - started,
                    });
                    return res;
                  }}
                />
              )}

              {activeTab === "overview" && (
                <OverviewView
                  channels={channels}
                  activeChannel={activeChannel}
                  snapshots={allSnapshots}
                  videos={allVideos}
                  displayCurrency={displayCurrency}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  onAddChannel={() => {
                    setEditingChannel(null);
                    setChannelModalOpen(true);
                  }}
                  onAddSnapshot={() => {
                    setActiveTab("snapshots");
                    setSnapshotModalOpen(true);
                  }}
                  onOpenChannel={(id) => setSelectedChannelId(id)}
                />
              )}

              {activeTab === "channels" && (
                <ChannelsView
                  channels={channels}
                  displayCurrency={displayCurrency}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  onAddChannel={() => {
                    setEditingChannel(null);
                    setChannelModalOpen(true);
                  }}
                  onEditChannel={(ch) => {
                    setEditingChannel(ch);
                    setChannelModalOpen(true);
                  }}
                  onDeleteChannel={(ch) => setDeleteTarget({ kind: "channel", item: ch })}
                  onOpenChannel={(id) => {
                    setSelectedChannelId(id);
                    setActiveTab("overview");
                  }}
                />
              )}

              {activeTab === "videos" && (
                <VideosView
                  channels={channels}
                  activeChannel={activeChannel}
                  videos={allVideos}
                  displayCurrency={displayCurrency}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  onSaveVideo={handleSaveVideo}
                  onDeleteVideo={(v) => setDeleteTarget({ kind: "video", item: v })}
                />
              )}

              {activeTab === "snapshots" && (
                <SnapshotsView
                  channels={channels}
                  activeChannel={activeChannel}
                  snapshots={allSnapshots}
                  displayCurrency={displayCurrency}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  modalOpen={snapshotModalOpen}
                  onOpenModal={() => setSnapshotModalOpen(true)}
                  onCloseModal={() => setSnapshotModalOpen(false)}
                  onSaveSnapshot={handleSaveSnapshot}
                  onDeleteSnapshot={(s) => setDeleteTarget({ kind: "snapshot", item: s })}
                />
              )}

              {activeTab === "calculator" && (
                <CalculatorView
                  activeChannel={activeChannel}
                  uahPerUsd={uahPerUsd}
                  eurPerUsd={eurPerUsd}
                  onChangeUahPerUsd={setUahPerUsd}
                  onChangeEurPerUsd={setEurPerUsd}
                />
              )}
            </>
          )}
        </main>

        {/* Native-style Android Bottom Navigation Bar */}
        <nav
          aria-label="Швидка мобільна навігація"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0D1424]/95 backdrop-blur-md border-t border-slate-800/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-5 gap-1">
            {[
              { id: "folder" as const, label: "Папка", icon: Folder },
              { id: "income" as const, label: "Доходи", icon: Wallet },
              { id: "agents" as const, label: "Агенти", icon: Network },
              { id: "overview" as const, label: "YouTube", icon: BarChart3 },
              { id: "videos" as const, label: "Відео", icon: Film },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                    active ? "text-red-400 bg-slate-800/70" : "text-slate-400"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {channelModalOpen && (
        <ChannelModal
          initial={editingChannel}
          onSave={handleSaveChannel}
          onClose={() => {
            setChannelModalOpen(false);
            setEditingChannel(null);
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title={
            deleteTarget.kind === "channel"
              ? "Видалити канал?"
              : deleteTarget.kind === "video"
              ? "Видалити відео?"
              : deleteTarget.kind === "snapshot"
              ? "Видалити запис статистики?"
              : deleteTarget.kind === "project"
              ? "Видалити проєкт?"
              : "Видалити джерело доходу?"
          }
          description={
            deleteTarget.kind === "channel"
              ? `Канал «${deleteTarget.item.name}» буде видалено зі списку.`
              : deleteTarget.kind === "video"
              ? `Відео «${deleteTarget.item.title}» буде видалено з аналітики.`
              : deleteTarget.kind === "snapshot"
              ? `Запис за ${deleteTarget.item.date} буде видалено з історії.`
              : deleteTarget.kind === "project"
              ? `Проєкт «${deleteTarget.item.name}» буде видалено зі спільної папки.`
              : `Джерело доходу «${deleteTarget.item.name}» буде видалено.`
          }
          isBusy={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
