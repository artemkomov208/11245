import { useState } from "react";
import { DownloadCloud, Loader2, X } from "lucide-react";
import type { Channel, ChannelInput, CurrencyCode, YouTubeFetchResult } from "../../types/index.ts";
import { formatNumber, NICHE_OPTIONS, sanitizeNumber } from "../../lib/format.ts";

interface ChannelModalProps {
  initial?: Channel | null;
  onSave: (data: ChannelInput) => Promise<void>;
  onClose: () => void;
}

export function ChannelModal({ initial, onSave, onClose }: ChannelModalProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [handle, setHandle] = useState(initial?.handle ?? "@");
  const [niche, setNiche] = useState(initial?.niche ?? NICHE_OPTIONS[0]);
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? "USD");
  const [subscribers, setSubscribers] = useState(String(initial?.subscribers ?? 0));
  const [totalViews, setTotalViews] = useState(String(initial?.totalViews ?? 0));
  const [monthlyViews, setMonthlyViews] = useState(String(initial?.monthlyViews ?? 0));
  const [watchHours, setWatchHours] = useState(String(initial?.watchHours ?? 0));
  const [videoCount, setVideoCount] = useState(String(initial?.videoCount ?? 0));
  const [rpm, setRpm] = useState(String(initial?.rpm ?? 1.8));
  const [cpm, setCpm] = useState(String(initial?.cpm ?? 3.2));
  const [ctr, setCtr] = useState(String(initial?.ctr ?? 5.4));
  const [avgRetentionSec, setAvgRetentionSec] = useState(String(initial?.avgRetentionSec ?? 240));
  const [sponsorIncome, setSponsorIncome] = useState(String(initial?.sponsorIncome ?? 0));
  const [membershipIncome, setMembershipIncome] = useState(String(initial?.membershipIncome ?? 0));
  const [isMonetized, setIsMonetized] = useState(initial?.isMonetized ?? true);
  const [ytQuery, setYtQuery] = useState(initial?.handle ?? "");
  const [isFetchingYt, setIsFetchingYt] = useState(false);
  const [ytMessage, setYtMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFetchFromYouTube = async () => {
    const q = (ytQuery || handle).trim();
    if (!q || q === "@") {
      setYtMessage({ kind: "err", text: "Введіть @handle або посилання на YouTube-канал." });
      return;
    }
    setIsFetchingYt(true);
    setYtMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/youtube/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = (await res.json()) as Partial<YouTubeFetchResult> & { error?: string };
      if (!res.ok || !data.channel) {
        setYtMessage({
          kind: "err",
          text: data.error || "Не вдалося отримати дані каналу з YouTube.",
        });
        return;
      }
      if (data.channel.name) setName(data.channel.name);
      if (data.channel.handle) setHandle(data.channel.handle);
      if (data.channel.subscribers > 0) setSubscribers(String(data.channel.subscribers));
      if (data.channel.totalViews > 0) setTotalViews(String(data.channel.totalViews));
      if (data.channel.recent30dViews > 0) setMonthlyViews(String(data.channel.recent30dViews));
      if (data.channel.videoCount > 0) setVideoCount(String(data.channel.videoCount));
      const vidCount = data.videos?.length ?? 0;
      setYtMessage({
        kind: "ok",
        text: `Підтягнуто з YouTube: ${data.channel.name} (${formatNumber(data.channel.subscribers)} підп., ${vidCount} свіжих відео в RSS).`,
      });
    } catch {
      setYtMessage({ kind: "err", text: "Помилка з'єднання з сервером." });
    } finally {
      setIsFetchingYt(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim().slice(0, 80);
    const trimmedHandle = handle.trim().slice(0, 60);
    if (!trimmedName) {
      setError("Введіть назву каналу.");
      return;
    }
    if (!trimmedHandle) {
      setError("Введіть @handle каналу.");
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onSave({
        name: trimmedName,
        handle: trimmedHandle.startsWith("@") ? trimmedHandle : `@${trimmedHandle}`,
        niche: niche.slice(0, 50),
        currency,
        subscribers: Math.round(sanitizeNumber(subscribers)),
        totalViews: Math.round(sanitizeNumber(totalViews)),
        monthlyViews: Math.round(sanitizeNumber(monthlyViews)),
        watchHours: Math.round(sanitizeNumber(watchHours)),
        videoCount: Math.round(sanitizeNumber(videoCount)),
        rpm: Number(sanitizeNumber(rpm, 500).toFixed(2)),
        cpm: Number(sanitizeNumber(cpm, 500).toFixed(2)),
        ctr: Number(sanitizeNumber(ctr, 100).toFixed(2)),
        avgRetentionSec: Math.round(sanitizeNumber(avgRetentionSec, 86400)),
        sponsorIncome: Number(sanitizeNumber(sponsorIncome, 10_000_000).toFixed(2)),
        membershipIncome: Number(sanitizeNumber(membershipIncome, 10_000_000).toFixed(2)),
        isMonetized,
      });
      onClose();
    } catch {
      setError("Не вдалося зберегти канал. Перевірте підключення та спробуйте ще раз.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-xl border border-slate-800 bg-[#111827] overflow-hidden my-6"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <h2 id="channel-modal-title" className="text-base font-semibold text-slate-100">
            {initial ? "Редагувати канал" : "Додати YouTube-канал"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
            aria-label="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-rose-950/35 border border-rose-900/60 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="p-3.5 rounded-lg border border-slate-800 bg-[#0B1120] space-y-2.5">
            <div className="text-xs font-medium text-slate-200">
              Автоімпорт реальних даних з YouTube
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={ytQuery}
                onChange={(e) => setYtQuery(e.target.value)}
                placeholder="@handle або https://youtube.com/@channel"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-800 bg-[#111827] text-xs text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={isFetchingYt}
                onClick={() => void handleFetchFromYouTube()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 hover:bg-red-600 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                {isFetchingYt ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <DownloadCloud className="w-3.5 h-3.5" />
                )}
                Завантажити з YouTube
              </button>
            </div>
            {ytMessage && (
              <p
                className={`text-[11px] leading-relaxed ${
                  ytMessage.kind === "ok" ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {ytMessage.text}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Назва каналу</span>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Наприклад: Мій ТехноБлог"
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 focus:border-red-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Handle каналу</span>
              <input
                type="text"
                required
                maxLength={60}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@mychannel"
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Тематика / ніша</span>
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 focus:border-red-500 focus:outline-none"
              >
                {NICHE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Основна валюта обліку</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 focus:border-red-500 focus:outline-none"
              >
                <option value="USD">Долар США (USD)</option>
                <option value="UAH">Гривня (UAH)</option>
                <option value="EUR">Євро (EUR)</option>
              </select>
            </label>
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <h3 className="text-xs font-semibold text-slate-300 mb-3">
              Аудиторія та перегляди
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Підписники</span>
                <input
                  type="number"
                  min={0}
                  value={subscribers}
                  onChange={(e) => setSubscribers(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Перегляди / місяць</span>
                <input
                  type="number"
                  min={0}
                  value={monthlyViews}
                  onChange={(e) => setMonthlyViews(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Усього переглядів</span>
                <input
                  type="number"
                  min={0}
                  value={totalViews}
                  onChange={(e) => setTotalViews(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Годин перегляду (рік)</span>
                <input
                  type="number"
                  min={0}
                  value={watchHours}
                  onChange={(e) => setWatchHours(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Кількість відео</span>
                <input
                  type="number"
                  min={0}
                  value={videoCount}
                  onChange={(e) => setVideoCount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Утримання (сек)</span>
                <input
                  type="number"
                  min={0}
                  value={avgRetentionSec}
                  onChange={(e) => setAvgRetentionSec(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-300">
                Монетизація та заробіток
              </h3>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isMonetized}
                  onChange={(e) => setIsMonetized(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 accent-emerald-500"
                />
                Монетизація підключена
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">RPM ({currency} / 1000)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={rpm}
                  onChange={(e) => setRpm(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">CPM ({currency} / 1000)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={cpm}
                  onChange={(e) => setCpm(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">CTR (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={ctr}
                  onChange={(e) => setCtr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Спонсорство / міс ({currency})</span>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={sponsorIncome}
                  onChange={(e) => setSponsorIncome(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-400">Підписки і донати / міс ({currency})</span>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={membershipIncome}
                  onChange={(e) => setMembershipIncome(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-800/80 bg-[#0D1424]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-medium text-white bg-red-600 hover:bg-red-500 transition-colors disabled:opacity-50"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {initial ? "Зберегти зміни" : "Додати канал"}
          </button>
        </div>
      </form>
    </div>
  );
}
