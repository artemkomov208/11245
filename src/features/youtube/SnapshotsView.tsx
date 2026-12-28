import { useMemo, useState } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import type { Channel, CurrencyCode, Snapshot, SnapshotInput } from "../../types/index.ts";
import {
  convertAmount,
  formatMoney,
  formatNumber,
  sanitizeNumber,
  todayIsoDate,
} from "../../lib/format.ts";

interface SnapshotsViewProps {
  channels: Channel[];
  activeChannel: Channel | null;
  snapshots: Snapshot[];
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
  modalOpen: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
  onSaveSnapshot: (channelId: string, data: SnapshotInput) => Promise<void>;
  onDeleteSnapshot: (snapshot: Snapshot) => void;
}

export function SnapshotsView({
  channels,
  activeChannel,
  snapshots,
  displayCurrency,
  uahPerUsd,
  eurPerUsd,
  modalOpen,
  onOpenModal,
  onCloseModal,
  onSaveSnapshot,
  onDeleteSnapshot,
}: SnapshotsViewProps) {
  const [channelId, setChannelId] = useState(activeChannel?.id ?? channels[0]?.id ?? "");
  const [date, setDate] = useState(todayIsoDate());
  const [subscribers, setSubscribers] = useState(String(activeChannel?.subscribers ?? 0));
  const [views, setViews] = useState("0");
  const [watchHours, setWatchHours] = useState("0");
  const [adRevenue, setAdRevenue] = useState("0");
  const [sponsorRevenue, setSponsorRevenue] = useState("0");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const channelMap = useMemo(() => new Map(channels.map((c) => [c.id, c])), [channels]);

  const rows = useMemo(() => {
    const filtered = snapshots
      .filter((s) => !activeChannel || s.channelId === activeChannel.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    // Calculate delta from previous snapshot of the same channel
    const prevByChannel = new Map<string, number>();
    const asc = [...filtered].reverse();
    const deltaMap = new Map<string, number | null>();
    for (const s of asc) {
      const prevSubs = prevByChannel.get(s.channelId);
      deltaMap.set(s.id, prevSubs !== undefined ? s.subscribers - prevSubs : null);
      prevByChannel.set(s.channelId, s.subscribers);
    }

    return filtered.map((s) => ({
      snap: s,
      subDelta: deltaMap.get(s.id) ?? null,
    }));
  }, [snapshots, activeChannel]);

  const handleOpen = () => {
    const defaultCh = activeChannel ?? channels[0];
    setChannelId(defaultCh?.id ?? "");
    setDate(todayIsoDate());
    setSubscribers(String(defaultCh?.subscribers ?? 0));
    setViews("0");
    setWatchHours("0");
    setAdRevenue("0");
    setSponsorRevenue("0");
    setNote("");
    onOpenModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelId || !date) return;
    setIsSaving(true);
    try {
      await onSaveSnapshot(channelId, {
        date,
        subscribers: Math.round(sanitizeNumber(subscribers)),
        views: Math.round(sanitizeNumber(views)),
        watchHours: Math.round(sanitizeNumber(watchHours)),
        adRevenue: Number(sanitizeNumber(adRevenue, 10_000_000).toFixed(2)),
        sponsorRevenue: Number(sanitizeNumber(sponsorRevenue, 10_000_000).toFixed(2)),
        note: note.trim().slice(0, 240),
      });
      onCloseModal();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="text-xs text-slate-400">
          Записів статистики:{" "}
          <strong className="text-slate-100 font-medium tabular-nums">{rows.length}</strong>
        </div>
        <button
          type="button"
          onClick={handleOpen}
          disabled={channels.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Додати замір
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="py-16 px-6 rounded-xl border border-slate-800 bg-[#111827] text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">Журнал замірів порожній</p>
          <p className="text-xs text-slate-400">
            Фіксуйте кількість підписників, перегляди та заробіток щодня або щотижня — програма автоматично порахує приріст і побудує графік.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="border-b border-slate-800 bg-[#0D1424] text-xs text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Дата</th>
                  {!activeChannel && <th className="px-3 py-3 font-medium">Канал</th>}
                  <th className="px-3 py-3 font-medium text-right">Підписники</th>
                  <th className="px-3 py-3 font-medium text-right">Приріст</th>
                  <th className="px-3 py-3 font-medium text-right">Перегляди</th>
                  <th className="px-3 py-3 font-medium text-right">Реклама</th>
                  <th className="px-3 py-3 font-medium text-right">Спонсори</th>
                  <th className="px-3 py-3 font-medium">Нотатка</th>
                  <th className="px-5 py-3 font-medium text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rows.map(({ snap, subDelta }) => {
                  const ch = channelMap.get(snap.channelId);
                  const curr = ch?.currency ?? "USD";
                  return (
                    <tr key={snap.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono-tabular text-xs text-slate-200 whitespace-nowrap">
                        {snap.date}
                      </td>
                      {!activeChannel && (
                        <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                          {ch?.name ?? "—"}
                        </td>
                      )}
                      <td className="px-3 py-3 text-right font-mono-tabular text-slate-100 font-medium whitespace-nowrap">
                        {formatNumber(snap.subscribers)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-xs whitespace-nowrap">
                        {subDelta === null ? (
                          <span className="text-slate-500">—</span>
                        ) : subDelta >= 0 ? (
                          <span className="text-emerald-400">+{formatNumber(subDelta)}</span>
                        ) : (
                          <span className="text-rose-400">{formatNumber(subDelta)}</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-slate-300 whitespace-nowrap">
                        {formatNumber(snap.views)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-emerald-400 whitespace-nowrap">
                        {formatMoney(
                          convertAmount(snap.adRevenue, curr, displayCurrency, uahPerUsd, eurPerUsd),
                          displayCurrency
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-blue-400 whitespace-nowrap">
                        {formatMoney(
                          convertAmount(snap.sponsorRevenue, curr, displayCurrency, uahPerUsd, eurPerUsd),
                          displayCurrency
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-400 max-w-[200px] truncate">
                        {snap.note || "—"}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteSnapshot(snap)}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                          aria-label="Видалити запис"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
              <h2 className="text-sm font-semibold text-slate-100">Новий замір статистики</h2>
              <button type="button" onClick={onCloseModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Канал</span>
                  <select
                    value={channelId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setChannelId(nextId);
                      const ch = channelMap.get(nextId);
                      if (ch) setSubscribers(String(ch.subscribers));
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    {channels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Дата</span>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Підписники</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={subscribers}
                    onChange={(e) => setSubscribers(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Перегляди за період</span>
                  <input
                    type="number"
                    min={0}
                    value={views}
                    onChange={(e) => setViews(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Годин перегляду</span>
                  <input
                    type="number"
                    min={0}
                    value={watchHours}
                    onChange={(e) => setWatchHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">
                    Дохід з реклами ({channelMap.get(channelId)?.currency ?? "USD"})
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={adRevenue}
                    onChange={(e) => setAdRevenue(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">
                    Дохід від спонсорів ({channelMap.get(channelId)?.currency ?? "USD"})
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={sponsorRevenue}
                    onChange={(e) => setSponsorRevenue(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-slate-400">Нотатка (необов’язково)</span>
                <input
                  type="text"
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Наприклад: Вийшло вірусне відео, +1200 підписників"
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-800 bg-[#0D1424]">
              <button
                type="button"
                onClick={onCloseModal}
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
                Зберегти замір
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
