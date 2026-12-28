import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import type { Channel, CurrencyCode, Snapshot, VideoEntry } from "../../types/index.ts";
import {
  calcTotalMonthlyIncome,
  convertAmount,
  formatCompact,
  formatDuration,
  formatMoney,
  formatNumber,
} from "../../lib/format.ts";

interface OverviewViewProps {
  channels: Channel[];
  activeChannel: Channel | null;
  snapshots: Snapshot[];
  videos: VideoEntry[];
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
  onAddChannel: () => void;
  onAddSnapshot: () => void;
  onOpenChannel: (channelId: string) => void;
}

export function OverviewView({
  channels,
  activeChannel,
  snapshots,
  videos,
  displayCurrency,
  uahPerUsd,
  eurPerUsd,
  onAddChannel,
  onAddSnapshot,
  onOpenChannel,
}: OverviewViewProps) {
  const [advice, setAdvice] = useState<string | null>(null);
  const [adviceError, setAdviceError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const scopeChannels = activeChannel ? [activeChannel] : channels;

  const totals = useMemo(() => {
    let subscribers = 0;
    let monthlyViews = 0;
    let watchHours = 0;
    let adRevenue = 0;
    let sponsorIncome = 0;
    let membershipIncome = 0;
    let weightedRpmSum = 0;
    let viewsForRpm = 0;
    let ctrSum = 0;
    let retSum = 0;

    for (const ch of scopeChannels) {
      subscribers += ch.subscribers;
      monthlyViews += ch.monthlyViews;
      watchHours += ch.watchHours;
      const inc = calcTotalMonthlyIncome(ch);
      adRevenue += convertAmount(inc.adRevenue, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
      sponsorIncome += convertAmount(inc.sponsorIncome, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
      membershipIncome += convertAmount(inc.membershipIncome, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
      const rpmConv = convertAmount(ch.rpm, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
      weightedRpmSum += rpmConv * Math.max(ch.monthlyViews, 1);
      viewsForRpm += Math.max(ch.monthlyViews, 1);
      ctrSum += ch.ctr;
      retSum += ch.avgRetentionSec;
    }

    const totalMonthly = adRevenue + sponsorIncome + membershipIncome;
    const avgRpm = viewsForRpm > 0 ? weightedRpmSum / viewsForRpm : 0;
    const avgCtr = scopeChannels.length > 0 ? ctrSum / scopeChannels.length : 0;
    const avgRetentionSec = scopeChannels.length > 0 ? retSum / scopeChannels.length : 0;

    return {
      subscribers,
      monthlyViews,
      watchHours,
      adRevenue,
      sponsorIncome,
      membershipIncome,
      totalMonthly,
      totalYearly: totalMonthly * 12,
      avgRpm,
      avgCtr,
      avgRetentionSec,
    };
  }, [scopeChannels, displayCurrency, uahPerUsd, eurPerUsd]);

  // Subscriber growth chart from snapshots (summed by date when viewing all channels)
  const growthChartData = useMemo(() => {
    const allowedIds = new Set(scopeChannels.map((c) => c.id));
    const filtered = snapshots.filter((s) => allowedIds.has(s.channelId));
    const byDate = new Map<string, { date: string; subscribers: number; views: number }>();

    for (const snap of filtered) {
      const prev = byDate.get(snap.date);
      if (prev) {
        prev.subscribers += snap.subscribers;
        prev.views += snap.views;
      } else {
        byDate.set(snap.date, {
          date: snap.date,
          subscribers: snap.subscribers,
          views: snap.views,
        });
      }
    }

    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((item) => ({
        ...item,
        label: item.date.slice(5), // MM-DD
      }));
  }, [snapshots, scopeChannels]);

  // Revenue breakdown per channel
  const revenueChartData = useMemo(() => {
    return scopeChannels.map((ch) => {
      const inc = calcTotalMonthlyIncome(ch);
      return {
        name: ch.name.length > 16 ? `${ch.name.slice(0, 15)}…` : ch.name,
        ad: Number(convertAmount(inc.adRevenue, ch.currency, displayCurrency, uahPerUsd, eurPerUsd).toFixed(2)),
        sponsor: Number(convertAmount(inc.sponsorIncome, ch.currency, displayCurrency, uahPerUsd, eurPerUsd).toFixed(2)),
        membership: Number(convertAmount(inc.membershipIncome, ch.currency, displayCurrency, uahPerUsd, eurPerUsd).toFixed(2)),
      };
    });
  }, [scopeChannels, displayCurrency, uahPerUsd, eurPerUsd]);

  const topVideos = useMemo(() => {
    const allowed = new Set(scopeChannels.map((c) => c.id));
    return [...videos]
      .filter((v) => allowed.has(v.channelId))
      .sort((a, b) => b.views - a.views)
      .slice(0, 6);
  }, [videos, scopeChannels]);

  const channelById = useMemo(() => {
    const map = new Map<string, Channel>();
    for (const ch of channels) map.set(ch.id, ch);
    return map;
  }, [channels]);

  const handleAnalyzeChannel = async () => {
    const target = activeChannel ?? channels[0];
    if (!target) return;
    setIsAnalyzing(true);
    setAdviceError(null);
    setAdvice(null);
    try {
      const res = await fetch("/api/youtube/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: target.name,
          niche: target.niche,
          currency: target.currency,
          subscribers: target.subscribers,
          monthlyViews: target.monthlyViews,
          watchHours: target.watchHours,
          rpm: target.rpm,
          cpm: target.cpm,
          ctr: target.ctr,
          avgRetentionSec: target.avgRetentionSec,
          sponsorIncome: target.sponsorIncome,
          membershipIncome: target.membershipIncome,
          isMonetized: target.isMonetized,
        }),
      });
      const data = (await res.json()) as { advice?: string; error?: string };
      if (!res.ok || !data.advice) {
        setAdviceError(data.error || "Не вдалося отримати аналіз каналу.");
      } else {
        setAdvice(data.advice);
      }
    } catch {
      setAdviceError("Помилка з’єднання з сервером. Спробуйте ще раз.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (channels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-6 rounded-xl border border-slate-800 bg-[#111827] text-center space-y-4">
        <div className="space-y-1.5 max-w-md">
          <h2 className="text-lg font-semibold text-slate-100">Додайте свій перший YouTube-канал</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Вкажіть поточних підписників, місячні перегляди, RPM та інші джерела доходу — програма одразу порахує ваш заробіток і побудує графіки.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddChannel}
          className="px-5 py-2.5 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-500 transition-colors"
        >
          Додати перший канал
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-column flat KPI strip */}
      <section
        aria-label="Ключові показники"
        className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-800/90 bg-[#111827] divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80"
      >
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Підписники</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatNumber(totals.subscribers)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {scopeChannels.length} {scopeChannels.length === 1 ? "канал" : "канали"}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Перегляди / місяць</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatNumber(totals.monthlyViews)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatNumber(totals.watchHours)} год перегляду
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Дохід / місяць</div>
          <div className="mt-1.5 text-2xl font-semibold text-emerald-400 font-mono-tabular">
            {formatMoney(totals.totalMonthly, displayCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Прогноз за рік: {formatMoney(totals.totalYearly, displayCurrency)}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Середній RPM / CTR</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-50 font-mono-tabular">
            {formatMoney(totals.avgRpm, displayCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            CTR {totals.avgCtr.toFixed(1)}% · Утримання {formatDuration(totals.avgRetentionSec)}
          </div>
        </div>
      </section>

      {/* Income breakdown summary bar */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-800/90 bg-[#111827] flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400">Реклама YouTube (AdSense)</div>
            <div className="mt-1 text-lg font-semibold text-slate-100 font-mono-tabular">
              {formatMoney(totals.adRevenue, displayCurrency)}
            </div>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            {totals.totalMonthly > 0
              ? `${Math.round((totals.adRevenue / totals.totalMonthly) * 100)}%`
              : "0%"}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-slate-800/90 bg-[#111827] flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400">Спонсорські інтеграції</div>
            <div className="mt-1 text-lg font-semibold text-slate-100 font-mono-tabular">
              {formatMoney(totals.sponsorIncome, displayCurrency)}
            </div>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            {totals.totalMonthly > 0
              ? `${Math.round((totals.sponsorIncome / totals.totalMonthly) * 100)}%`
              : "0%"}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-slate-800/90 bg-[#111827] flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400">Підписки та донати</div>
            <div className="mt-1 text-lg font-semibold text-slate-100 font-mono-tabular">
              {formatMoney(totals.membershipIncome, displayCurrency)}
            </div>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            {totals.totalMonthly > 0
              ? `${Math.round((totals.membershipIncome / totals.totalMonthly) * 100)}%`
              : "0%"}
          </span>
        </div>
      </section>

      {/* Monetization eligibility meter for single non-monetized channel */}
      {activeChannel && !activeChannel.isMonetized && (
        <section className="p-5 rounded-xl border border-slate-800/90 bg-[#111827] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              Прогрес до монетизації YouTube Partner Program
            </h2>
            <span className="text-xs text-slate-400">Мета: 1 000 підписників та 4 000 годин перегляду</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Підписники</span>
                <span className="font-mono-tabular text-slate-200">
                  {formatNumber(activeChannel.subscribers)} / 1 000
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${Math.min(100, (activeChannel.subscribers / 1000) * 100)}%` }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Години перегляду</span>
                <span className="font-mono-tabular text-slate-200">
                  {formatNumber(activeChannel.watchHours)} / 4 000
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-500"
                  style={{ width: `${Math.min(100, (activeChannel.watchHours / 4000) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl border border-slate-800/90 bg-[#111827]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Динаміка підписників</h2>
              <p className="text-xs text-slate-500 mt-0.5">За збереженими записами статистики</p>
            </div>
            <button
              type="button"
              onClick={onAddSnapshot}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
            >
              + Запис
            </button>
          </div>

          {growthChartData.length === 0 ? (
            <div className="h-[240px] flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded-lg px-4">
              <p className="text-xs text-slate-400">Ще немає історії замірів підписників.</p>
              <button
                type="button"
                onClick={onAddSnapshot}
                className="mt-2.5 text-xs font-medium text-red-400 hover:text-red-300"
              >
                Додати перший замір
              </button>
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growthChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="subsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => formatCompact(Number(v))}
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      border: "1px solid #334155",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(val) => [formatNumber(Number(val)), "Підписники"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="subscribers"
                    stroke="#EF4444"
                    strokeWidth={2}
                    fill="url(#subsFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 rounded-xl border border-slate-800/90 bg-[#111827]">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-100">Дохід по каналах та джерелах</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              У валюті відображення: {displayCurrency} · місячний обсяг
            </p>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCompact(Number(v))}
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    border: "1px solid #334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(val, name) => {
                    const label =
                      name === "ad"
                        ? "Реклама"
                        : name === "sponsor"
                        ? "Спонсорство"
                        : "Підписки/донати";
                    return [formatMoney(Number(val), displayCurrency), label];
                  }}
                />
                <Bar dataKey="ad" stackId="a" fill="#16A34A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="sponsor" stackId="a" fill="#3B82F6" radius={[0, 0, 0, 0]} />
                <Bar dataKey="membership" stackId="a" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#16A34A]" /> Реклама
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#3B82F6]" /> Спонсорство
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" /> Підписки та донати
            </span>
          </div>
        </div>
      </div>

      {/* Bottom split: Channel table + Creator advice */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Топ відео за переглядами</h2>
            <span className="text-xs text-slate-500 tabular-nums">{topVideos.length} відео</span>
          </div>
          {topVideos.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              Перейдіть у вкладку «Відео», щоб додавати статистику окремих роликів та Shorts.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead className="border-b border-slate-800 text-xs text-slate-400 bg-[#0D1424]">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Назва</th>
                    <th className="px-3 py-2.5 font-medium">Формат</th>
                    <th className="px-3 py-2.5 font-medium text-right">Перегляди</th>
                    <th className="px-5 py-2.5 font-medium text-right">Дохід</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {topVideos.map((v) => {
                    const ch = channelById.get(v.channelId);
                    const curr = ch?.currency ?? "USD";
                    return (
                      <tr key={v.id} className="hover:bg-slate-800/40">
                        <td className="px-5 py-2.5">
                          <div className="text-slate-100 font-medium truncate max-w-[240px]">
                            {v.title}
                          </div>
                          {!activeChannel && ch && (
                            <button
                              type="button"
                              onClick={() => onOpenChannel(ch.id)}
                              className="text-[11px] text-slate-500 hover:text-slate-300"
                            >
                              {ch.name}
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-400 whitespace-nowrap">
                          {v.format === "shorts" ? "Shorts" : "Довге"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular text-xs text-slate-200 whitespace-nowrap">
                          {formatNumber(v.views)}
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono-tabular text-xs text-emerald-400 whitespace-nowrap">
                          {formatMoney(
                            convertAmount(v.estimatedRevenue, curr, displayCurrency, uahPerUsd, eurPerUsd),
                            displayCurrency
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Real server-side channel strategy analysis */}
        <div className="xl:col-span-5 p-5 rounded-xl border border-slate-800/90 bg-[#111827] flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Розбір росту та доходу</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Рекомендації на основі цифр каналу «{(activeChannel ?? channels[0]).name}»
                </p>
              </div>
              <Sparkles className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            </div>

            {adviceError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{adviceError}</span>
              </div>
            )}

            {advice ? (
              <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap max-h-[220px] overflow-y-auto pr-1">
                {advice}
              </div>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">
                Натисніть кнопку нижче, щоб отримати 4 практичні кроки для підвищення підписників, CTR, утримання та місячної виручки саме для ваших показників.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleAnalyzeChannel}
            disabled={isAnalyzing}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Аналіз показників...
              </>
            ) : (
              <>Отримати рекомендації</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
