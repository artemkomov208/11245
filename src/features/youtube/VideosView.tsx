import { useMemo, useState } from "react";
import { Download, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Channel, CurrencyCode, VideoEntry, VideoFormat, VideoInput } from "../../types/index.ts";
import {
  convertAmount,
  formatMoney,
  formatNumber,
  sanitizeNumber,
  todayIsoDate,
} from "../../lib/format.ts";

interface VideosViewProps {
  channels: Channel[];
  activeChannel: Channel | null;
  videos: VideoEntry[];
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
  onSaveVideo: (channelId: string, data: VideoInput, existingId?: string) => Promise<void>;
  onDeleteVideo: (video: VideoEntry) => void;
}

export function VideosView({
  channels,
  activeChannel,
  videos,
  displayCurrency,
  uahPerUsd,
  eurPerUsd,
  onSaveVideo,
  onDeleteVideo,
}: VideosViewProps) {
  const [formatFilter, setFormatFilter] = useState<"all" | VideoFormat>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VideoEntry | null>(null);

  // Form state
  const [channelId, setChannelId] = useState(activeChannel?.id ?? channels[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [publishedAt, setPublishedAt] = useState(todayIsoDate());
  const [format, setFormat] = useState<VideoFormat>("long");
  const [views, setViews] = useState("0");
  const [likes, setLikes] = useState("0");
  const [comments, setComments] = useState("0");
  const [ctr, setCtr] = useState("5.5");
  const [estimatedRevenue, setEstimatedRevenue] = useState("0");
  const [isSaving, setIsSaving] = useState(false);

  const channelMap = useMemo(() => new Map(channels.map((c) => [c.id, c])), [channels]);

  const visibleVideos = useMemo(() => {
    return videos
      .filter((v) => (!activeChannel || v.channelId === activeChannel.id))
      .filter((v) => formatFilter === "all" || v.format === formatFilter)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [videos, activeChannel, formatFilter]);

  const openAdd = () => {
    setEditing(null);
    setChannelId(activeChannel?.id ?? channels[0]?.id ?? "");
    setTitle("");
    setPublishedAt(todayIsoDate());
    setFormat("long");
    setViews("0");
    setLikes("0");
    setComments("0");
    setCtr("5.5");
    setEstimatedRevenue("0");
    setModalOpen(true);
  };

  const openEdit = (video: VideoEntry) => {
    setEditing(video);
    setChannelId(video.channelId);
    setTitle(video.title);
    setPublishedAt(video.publishedAt);
    setFormat(video.format);
    setViews(String(video.views));
    setLikes(String(video.likes));
    setComments(String(video.comments));
    setCtr(String(video.ctr));
    setEstimatedRevenue(String(video.estimatedRevenue));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !channelId) return;
    setIsSaving(true);
    try {
      await onSaveVideo(
        channelId,
        {
          title: title.trim().slice(0, 120),
          publishedAt,
          format,
          views: Math.round(sanitizeNumber(views)),
          likes: Math.round(sanitizeNumber(likes)),
          comments: Math.round(sanitizeNumber(comments)),
          ctr: Number(sanitizeNumber(ctr, 100).toFixed(2)),
          estimatedRevenue: Number(sanitizeNumber(estimatedRevenue, 10_000_000).toFixed(2)),
        },
        editing?.id
      );
      setModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = ["Дата", "Канал", "Назва", "Формат", "Перегляди", "Лайки", "Коментарі", "CTR %", "Дохід"];
    const rows = visibleVideos.map((v) => {
      const ch = channelMap.get(v.channelId);
      return [
        v.publishedAt,
        ch?.name ?? "",
        v.title,
        v.format === "shorts" ? "Shorts" : "Довге",
        v.views,
        v.likes,
        v.comments,
        v.ctr,
        v.estimatedRevenue,
      ];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "youtube-videos.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-lg">
          {(
            [
              { id: "all", label: "Усі формати" },
              { id: "long", label: "Довгі відео" },
              { id: "shorts", label: "Shorts" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFormatFilter(opt.id)}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                formatFilter === opt.id
                  ? "bg-slate-800 text-slate-100 font-medium"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {visibleVideos.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 bg-[#111827] border border-slate-800 hover:border-slate-700 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            disabled={channels.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Додати відео
          </button>
        </div>
      </div>

      {visibleVideos.length === 0 ? (
        <div className="py-16 px-6 rounded-xl border border-slate-800 bg-[#111827] text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">Немає збережених відео</p>
          <p className="text-xs text-slate-400">
            Фіксуйте результати кожного ролика та Shorts, щоб бачити, які відео приносять найбільше переглядів і грошей.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="border-b border-slate-800 bg-[#0D1424] text-xs text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Назва</th>
                  <th className="px-3 py-3 font-medium">Дата</th>
                  <th className="px-3 py-3 font-medium">Формат</th>
                  <th className="px-3 py-3 font-medium text-right">Перегляди</th>
                  <th className="px-3 py-3 font-medium text-right">Лайки</th>
                  <th className="px-3 py-3 font-medium text-right">CTR</th>
                  <th className="px-3 py-3 font-medium text-right">Дохід</th>
                  <th className="px-5 py-3 font-medium text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {visibleVideos.map((v) => {
                  const ch = channelMap.get(v.channelId);
                  const curr = ch?.currency ?? "USD";
                  return (
                    <tr key={v.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-100 max-w-[280px] truncate">{v.title}</div>
                        {!activeChannel && ch && (
                          <div className="text-[11px] text-slate-500">{ch.name}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono-tabular text-xs text-slate-400 whitespace-nowrap">
                        {v.publishedAt}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                        {v.format === "shorts" ? "Shorts" : "Довге"}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-slate-200 whitespace-nowrap">
                        {formatNumber(v.views)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-xs text-slate-400 whitespace-nowrap">
                        {formatNumber(v.likes)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-xs text-slate-300 whitespace-nowrap">
                        {v.ctr.toFixed(1)}%
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-emerald-400 font-medium whitespace-nowrap">
                        {formatMoney(
                          convertAmount(v.estimatedRevenue, curr, displayCurrency, uahPerUsd, eurPerUsd),
                          displayCurrency
                        )}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                            aria-label="Редагувати відео"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteVideo(v)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                            aria-label="Видалити відео"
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
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#111827] overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h2 className="text-sm font-semibold text-slate-100">
                {editing ? "Редагувати відео" : "Додати відео"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {!editing && (
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Канал</span>
                  <select
                    value={channelId}
                    onChange={(e) => setChannelId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    {channels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Назва відео</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Наприклад: Огляд нового ноутбука 2026"
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Дата публікації</span>
                  <input
                    type="date"
                    required
                    value={publishedAt}
                    onChange={(e) => setPublishedAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Формат</span>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as VideoFormat)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    <option value="long">Довге відео</option>
                    <option value="shorts">Shorts</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Перегляди</span>
                  <input
                    type="number"
                    min={0}
                    value={views}
                    onChange={(e) => setViews(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Лайки</span>
                  <input
                    type="number"
                    min={0}
                    value={likes}
                    onChange={(e) => setLikes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Коментарі</span>
                  <input
                    type="number"
                    min={0}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">CTR (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={ctr}
                    onChange={(e) => setCtr(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1 col-span-2">
                  <span className="text-xs text-slate-400">
                    Оцінка доходу ({channelMap.get(channelId)?.currency ?? "USD"})
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={estimatedRevenue}
                    onChange={(e) => setEstimatedRevenue(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
              </div>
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
