import { useMemo, useState } from "react";
import type { Channel } from "../../types/index.ts";
import { formatMoney, formatNumber } from "../../lib/format.ts";

interface CalculatorViewProps {
  activeChannel: Channel | null;
  uahPerUsd: number;
  eurPerUsd: number;
  onChangeUahPerUsd: (rate: number) => void;
  onChangeEurPerUsd: (rate: number) => void;
}

export function CalculatorView({
  activeChannel,
  uahPerUsd,
  eurPerUsd,
  onChangeUahPerUsd,
  onChangeEurPerUsd,
}: CalculatorViewProps) {
  const [longViews, setLongViews] = useState(activeChannel?.monthlyViews ?? 120000);
  const [longRpmUsd, setLongRpmUsd] = useState(
    activeChannel ? (activeChannel.currency === "USD" ? activeChannel.rpm : 2.1) : 2.1
  );
  const [shortsViews, setShortsViews] = useState(250000);
  const [shortsRpmUsd, setShortsRpmUsd] = useState(0.06);
  const [sponsorUsd, setSponsorUsd] = useState(activeChannel?.currency === "USD" ? activeChannel.sponsorIncome : 400);
  const [membershipUsd, setMembershipUsd] = useState(activeChannel?.currency === "USD" ? activeChannel.membershipIncome : 120);
  const [taxPercent, setTaxPercent] = useState(5);

  const calc = useMemo(() => {
    const adLongUsd = (longViews / 1000) * longRpmUsd;
    const adShortsUsd = (shortsViews / 1000) * shortsRpmUsd;
    const grossMonthUsd = adLongUsd + adShortsUsd + sponsorUsd + membershipUsd;
    const taxMonthUsd = grossMonthUsd * (taxPercent / 100);
    const netMonthUsd = grossMonthUsd - taxMonthUsd;
    return {
      adLongUsd,
      adShortsUsd,
      grossMonthUsd,
      taxMonthUsd,
      netMonthUsd,
      netDayUsd: netMonthUsd / 30,
      netYearUsd: netMonthUsd * 12,
      netMonthUah: netMonthUsd * uahPerUsd,
      netMonthEur: netMonthUsd * eurPerUsd,
      netYearUah: netMonthUsd * 12 * uahPerUsd,
    };
  }, [longViews, longRpmUsd, shortsViews, shortsRpmUsd, sponsorUsd, membershipUsd, taxPercent, uahPerUsd, eurPerUsd]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Inputs */}
      <div className="xl:col-span-7 p-6 rounded-xl border border-slate-800/90 bg-[#111827] space-y-6">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Калькулятор доходу YouTube
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Порахуйте скільки ви реально заробляєте з довгих відео, Shorts, спонсорів і донатів після податків.
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Перегляди довгих відео / міс</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={longViews}
                onChange={(e) => setLongViews(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">RPM довгих відео ($ / 1000)</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={longRpmUsd}
                onChange={(e) => setLongRpmUsd(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Перегляди Shorts / міс</span>
              <input
                type="number"
                min={0}
                step={10000}
                value={shortsViews}
                onChange={(e) => setShortsViews(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">RPM Shorts ($ / 1000)</span>
              <input
                type="number"
                min={0}
                step={0.01}
                value={shortsRpmUsd}
                onChange={(e) => setShortsRpmUsd(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800/80">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Спонсорські інтеграції ($ / міс)</span>
              <input
                type="number"
                min={0}
                step={50}
                value={sponsorUsd}
                onChange={(e) => setSponsorUsd(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Підписки і донати ($ / міс)</span>
              <input
                type="number"
                min={0}
                step={20}
                value={membershipUsd}
                onChange={(e) => setMembershipUsd(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Податок / комісія (%)</span>
              <div className="flex items-center gap-1.5">
                {[0, 5, 19.5, 23].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setTaxPercent(rate)}
                    className={`px-2.5 py-1 text-xs rounded-md font-mono-tabular transition-colors ${
                      taxPercent === rate
                        ? "bg-slate-700 text-white font-medium"
                        : "bg-slate-800/70 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {rate}%
                  </button>
                ))}
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={0.5}
              value={taxPercent}
              onChange={(e) => setTaxPercent(Number(e.target.value))}
              className="w-full accent-red-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs text-slate-400">Курс 1 USD = ? UAH</span>
              <input
                type="number"
                min={1}
                step={0.1}
                value={uahPerUsd}
                onChange={(e) => onChangeUahPerUsd(Math.max(1, Number(e.target.value) || 41.5))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-400">Курс 1 USD = ? EUR</span>
              <input
                type="number"
                min={0.1}
                step={0.01}
                value={eurPerUsd}
                onChange={(e) => onChangeEurPerUsd(Math.max(0.1, Number(e.target.value) || 0.92))}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Right: Results */}
      <div className="xl:col-span-5 space-y-4">
        <div className="p-6 rounded-xl border border-slate-800/90 bg-[#111827] space-y-5">
          <div>
            <div className="text-xs text-slate-400">Чистий дохід на руки / місяць</div>
            <div className="mt-1.5 text-4xl font-bold text-emerald-400 font-mono-tabular">
              {formatMoney(calc.netMonthUsd, "USD")}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-mono-tabular text-slate-300">
              <span>{formatMoney(calc.netMonthUah, "UAH")}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>{formatMoney(calc.netMonthEur, "EUR")}</span>
            </div>
          </div>

          <div className="divide-y divide-slate-800/80 border-t border-slate-800/80 text-sm">
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-400">Довгі відео ({formatNumber(longViews)})</span>
              <span className="font-mono-tabular text-slate-100">{formatMoney(calc.adLongUsd, "USD")}</span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-400">Shorts ({formatNumber(shortsViews)})</span>
              <span className="font-mono-tabular text-slate-100">{formatMoney(calc.adShortsUsd, "USD")}</span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-400">Спонсори та інтеграції</span>
              <span className="font-mono-tabular text-slate-100">{formatMoney(sponsorUsd, "USD")}</span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-400">Підписки та донати</span>
              <span className="font-mono-tabular text-slate-100">{formatMoney(membershipUsd, "USD")}</span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-400">Брутто всього</span>
              <span className="font-mono-tabular text-slate-100 font-medium">{formatMoney(calc.grossMonthUsd, "USD")}</span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-400">Податок ({taxPercent}%)</span>
              <span className="font-mono-tabular text-rose-400">-{formatMoney(calc.taxMonthUsd, "USD")}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-800/90 bg-[#111827]">
            <div className="text-xs text-slate-400">У день (чистими)</div>
            <div className="mt-1 text-xl font-semibold text-slate-100 font-mono-tabular">
              {formatMoney(calc.netDayUsd, "USD")}
            </div>
          </div>
          <div className="p-4 rounded-xl border border-slate-800/90 bg-[#111827]">
            <div className="text-xs text-slate-400">Прогноз за рік</div>
            <div className="mt-1 text-xl font-semibold text-emerald-400 font-mono-tabular">
              {formatMoney(calc.netYearUsd, "USD")}
            </div>
            <div className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
              {formatMoney(calc.netYearUah, "UAH")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
