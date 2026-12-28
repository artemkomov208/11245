import { ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import type { Channel, CurrencyCode } from "../../types/index.ts";
import {
  calcTotalMonthlyIncome,
  convertAmount,
  formatDuration,
  formatMoney,
  formatNumber,
} from "../../lib/format.ts";

interface ChannelsViewProps {
  channels: Channel[];
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
  onAddChannel: () => void;
  onEditChannel: (channel: Channel) => void;
  onDeleteChannel: (channel: Channel) => void;
  onOpenChannel: (channelId: string) => void;
}

export function ChannelsView({
  channels,
  displayCurrency,
  uahPerUsd,
  eurPerUsd,
  onAddChannel,
  onEditChannel,
  onDeleteChannel,
  onOpenChannel,
}: ChannelsViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="text-xs text-slate-400">
          Усього каналів у обліку:{" "}
          <strong className="text-slate-100 font-medium tabular-nums">{channels.length}</strong>
        </div>
        <button
          type="button"
          onClick={onAddChannel}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Додати канал
        </button>
      </div>

      {channels.length === 0 ? (
        <div className="py-16 px-6 rounded-xl border border-slate-800 bg-[#111827] text-center space-y-3">
          <p className="text-sm font-medium text-slate-200">Список каналів порожній</p>
          <p className="text-xs text-slate-400">
            Додайте один або кілька YouTube-каналів, щоб порівнювати підписників і доходи.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="border-b border-slate-800 bg-[#0D1424] text-xs text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Канал</th>
                  <th className="px-3 py-3 font-medium">Ніша</th>
                  <th className="px-3 py-3 font-medium text-right">Підписники</th>
                  <th className="px-3 py-3 font-medium text-right">Перегляди / міс</th>
                  <th className="px-3 py-3 font-medium text-right">RPM / CTR</th>
                  <th className="px-3 py-3 font-medium">Монетизація</th>
                  <th className="px-3 py-3 font-medium text-right">Дохід / міс</th>
                  <th className="px-5 py-3 font-medium text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {channels.map((ch) => {
                  const inc = calcTotalMonthlyIncome(ch);
                  const totalConv = convertAmount(
                    inc.total,
                    ch.currency,
                    displayCurrency,
                    uahPerUsd,
                    eurPerUsd
                  );
                  const rpmConv = convertAmount(
                    ch.rpm,
                    ch.currency,
                    displayCurrency,
                    uahPerUsd,
                    eurPerUsd
                  );
                  return (
                    <tr key={ch.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenChannel(ch.id)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-100 group-hover:text-red-400 transition-colors inline-flex items-center gap-1">
                            {ch.name}
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                          </div>
                          <div className="text-xs text-slate-500 font-mono-tabular">
                            {ch.handle} · {ch.videoCount} відео · {formatDuration(ch.avgRetentionSec)}
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-300 whitespace-nowrap">
                        {ch.niche}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-tabular text-slate-100 font-medium whitespace-nowrap">
                        {formatNumber(ch.subscribers)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-tabular text-slate-300 whitespace-nowrap">
                        {formatNumber(ch.monthlyViews)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-tabular text-xs text-slate-300 whitespace-nowrap">
                        <div>{formatMoney(rpmConv, displayCurrency)}</div>
                        <div className="text-slate-500">{ch.ctr.toFixed(1)}%</div>
                      </td>
                      <td className="px-3 py-3.5 text-xs whitespace-nowrap">
                        <span className={ch.isMonetized ? "text-emerald-400 font-medium" : "text-amber-400"}>
                          {ch.isMonetized ? "Увімкнено" : "Не підключено"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-tabular font-semibold text-emerald-400 whitespace-nowrap">
                        {formatMoney(totalConv, displayCurrency)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditChannel(ch)}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                            aria-label={`Редагувати ${ch.name}`}
                            title="Редагувати"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteChannel(ch)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                            aria-label={`Видалити ${ch.name}`}
                            title="Видалити"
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
    </div>
  );
}
