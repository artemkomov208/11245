import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import type {
  Channel,
  CurrencyCode,
  IncomePeriod,
  IncomeStream,
  IncomeStreamInput,
  Project,
} from "../../types/index.ts";
import {
  calcTotalMonthlyIncome,
  convertAmount,
  formatCompact,
  formatMoney,
  sanitizeNumber,
  todayIsoDate,
} from "../../lib/format.ts";

interface IncomeViewProps {
  streams: IncomeStream[];
  channels: Channel[];
  projects: Project[];
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
  onSaveStream: (data: IncomeStreamInput, existingId?: string) => Promise<void>;
  onDeleteStream: (stream: IncomeStream) => void;
}

const INCOME_CATEGORIES = [
  "YouTube AdSense",
  "Спонсорство / Реклама",
  "Партнерки / Афіліат",
  "Курси та продукти",
  "Підписки / Patreon",
  "Донати",
  "Послуги / Агенція",
  "Інше",
];

const PERIOD_LABEL: Record<IncomePeriod, string> = {
  monthly: "Щомісяця",
  weekly: "Щотижня",
  one_time: "Разовий",
};

export function IncomeView({
  streams,
  channels,
  projects,
  displayCurrency,
  uahPerUsd,
  eurPerUsd,
  onSaveStream,
  onDeleteStream,
}: IncomeViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IncomeStream | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [projectName, setProjectName] = useState("");
  const [amount, setAmount] = useState("0");
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [period, setPeriod] = useState<IncomePeriod>("monthly");
  const [date, setDate] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const projectSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const c of channels) names.add(c.name);
    for (const p of projects) names.add(p.name);
    return Array.from(names);
  }, [channels, projects]);

  const summary = useMemo(() => {
    let youtubeChannelsMonthly = 0;
    for (const ch of channels) {
      const inc = calcTotalMonthlyIncome(ch);
      youtubeChannelsMonthly += convertAmount(
        inc.total,
        ch.currency,
        displayCurrency,
        uahPerUsd,
        eurPerUsd
      );
    }

    let customMonthly = 0;
    let oneTimeTotal = 0;
    const byCategory = new Map<string, number>();

    if (youtubeChannelsMonthly > 0) {
      byCategory.set("Канали YouTube", youtubeChannelsMonthly);
    }

    for (const s of streams) {
      const conv = convertAmount(s.amount, s.currency, displayCurrency, uahPerUsd, eurPerUsd);
      if (s.period === "one_time") {
        oneTimeTotal += conv;
        byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + conv);
      } else {
        const monthlyEq = s.period === "weekly" ? conv * 4.33 : conv;
        customMonthly += monthlyEq;
        byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + monthlyEq);
      }
    }

    const chartData = Array.from(byCategory.entries())
      .map(([cat, value]) => ({
        name: cat.length > 18 ? `${cat.slice(0, 17)}…` : cat,
        value: Number(value.toFixed(2)),
      }))
      .sort((a, b) => b.value - a.value);

    return {
      youtubeChannelsMonthly,
      customMonthly,
      oneTimeTotal,
      totalMonthly: youtubeChannelsMonthly + customMonthly,
      totalYearly: (youtubeChannelsMonthly + customMonthly) * 12 + oneTimeTotal,
      chartData,
    };
  }, [streams, channels, displayCurrency, uahPerUsd, eurPerUsd]);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setCategory(INCOME_CATEGORIES[0]);
    setProjectName(projectSuggestions[0] ?? "");
    setAmount("0");
    setCurrency(displayCurrency);
    setPeriod("monthly");
    setDate(todayIsoDate());
    setNote("");
    setModalOpen(true);
  };

  const openEdit = (item: IncomeStream) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setProjectName(item.projectName);
    setAmount(String(item.amount));
    setCurrency(item.currency);
    setPeriod(item.period);
    setDate(item.date);
    setNote(item.note);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSaveStream(
        {
          name: name.trim().slice(0, 100),
          category: category.trim().slice(0, 50) || "Інше",
          projectName: projectName.trim().slice(0, 100),
          amount: Number(sanitizeNumber(amount, 100_000_000).toFixed(2)),
          currency,
          period,
          date,
          note: note.trim().slice(0, 240),
        },
        editing?.id
      );
      setModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = ["Дата", "Джерело", "Тип доходу", "Проєкт", "Сума", "Валюта", "Періодичність", "Нотатка"];
    const rows = streams.map((s) => [
      s.date,
      s.name,
      s.category,
      s.projectName,
      s.amount,
      s.currency,
      PERIOD_LABEL[s.period],
      s.note,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rizni-dohody.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-800/90 bg-[#111827] divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Разом щомісяця</div>
          <div className="mt-1.5 text-2xl font-semibold text-emerald-400 font-mono-tabular">
            {formatMoney(summary.totalMonthly, displayCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">усі канали + різні доходи</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Канали YouTube</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-100 font-mono-tabular">
            {formatMoney(summary.youtubeChannelsMonthly, displayCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">{channels.length} каналів</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Інші джерела / міс</div>
          <div className="mt-1.5 text-2xl font-semibold text-blue-400 font-mono-tabular">
            {formatMoney(summary.customMonthly, displayCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Разові: {formatMoney(summary.oneTimeTotal, displayCurrency)}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">Прогноз за рік</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-100 font-mono-tabular">
            {formatMoney(summary.totalYearly, displayCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">включаючи разові</div>
        </div>
      </section>

      {summary.chartData.length > 0 && (
        <section className="p-5 rounded-xl border border-slate-800/90 bg-[#111827]">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">Розподіл доходів за типами</h2>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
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
                  formatter={(v) => [formatMoney(Number(v), displayCurrency), "Сума"]}
                />
                <Bar dataKey="value" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="text-xs text-slate-400">
            Окремих джерел доходу:{" "}
            <strong className="text-slate-100 font-medium tabular-nums">{streams.length}</strong>
          </div>
          <div className="flex items-center gap-2">
            {streams.length > 0 && (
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-500 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Додати дохід
            </button>
          </div>
        </div>

        {streams.length === 0 ? (
          <div className="py-14 px-6 rounded-xl border border-slate-800 bg-[#111827] text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">Ще немає додаткових джерел доходу</p>
            <p className="text-xs text-slate-400">
              Додавайте партнерки, спонсорство, курси, донати, послуги чи інші доходи в будь-якій валюті — усе підсумується тут.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800/90 bg-[#111827] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead className="border-b border-slate-800 bg-[#0D1424] text-xs text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Назва джерела</th>
                    <th className="px-3 py-3 font-medium">Тип</th>
                    <th className="px-3 py-3 font-medium">Проєкт</th>
                    <th className="px-3 py-3 font-medium">Період</th>
                    <th className="px-3 py-3 font-medium">Дата</th>
                    <th className="px-3 py-3 font-medium text-right">Сума</th>
                    <th className="px-5 py-3 font-medium text-right">Дії</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {streams.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-100">{s.name}</div>
                        {s.note && <div className="text-[11px] text-slate-500">{s.note}</div>}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">{s.category}</td>
                      <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                        {s.projectName || "—"}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                        {PERIOD_LABEL[s.period]}
                      </td>
                      <td className="px-3 py-3 font-mono-tabular text-xs text-slate-400 whitespace-nowrap">
                        {s.date}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-emerald-400 font-medium whitespace-nowrap">
                        {formatMoney(s.amount, s.currency)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                            aria-label="Редагувати дохід"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteStream(s)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                            aria-label="Видалити дохід"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#111827] overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h2 className="text-sm font-semibold text-slate-100">
                {editing ? "Редагувати дохід" : "Нове джерело доходу"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Назва доходу</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Наприклад: Інтеграція бренду / Партнерка"
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Тип доходу</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    {INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Прив’язати до проєкту</span>
                  <input
                    type="text"
                    maxLength={100}
                    list="project-names-list"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="Необов’язково"
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  />
                  <datalist id="project-names-list">
                    {projectSuggestions.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Сума</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Валюта</span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    <option value="USD">USD</option>
                    <option value="UAH">UAH</option>
                    <option value="EUR">EUR</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Період</span>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value as IncomePeriod)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
                  >
                    <option value="monthly">Щомісяця</option>
                    <option value="weekly">Щотижня</option>
                    <option value="one_time">Разовий</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Дата</span>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Коментар</span>
                  <input
                    type="text"
                    maxLength={240}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Деталі виплати..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#0B1120] text-sm text-slate-100"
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
