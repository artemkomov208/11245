import type {
  AgentSectorId,
  Channel,
  CurrencyCode,
  IncomeStream,
  Project,
} from "../../types/index.ts";
import {
  calcTotalMonthlyIncome,
  convertAmount,
  formatDuration,
  formatMoney,
  formatNumber,
} from "../../lib/format.ts";

export interface AgentTaskExecution {
  id: string;
  agentId: string;
  sectorId: AgentSectorId;
  sectorName: string;
  title: string;
  summary: string;
  metricLabel: string;
  severity: "good" | "info" | "warn";
  timestamp: string;
}

export interface AuditInput {
  channels: Channel[];
  projects: Project[];
  incomeStreams: IncomeStream[];
  totalAgents: number;
  displayCurrency: CurrencyCode;
  uahPerUsd: number;
  eurPerUsd: number;
}

/** Generate real, deterministic analytical task outputs based on the user's actual channels, projects, and income streams. */
export function buildRealAgentTasks(input: AuditInput): Omit<AgentTaskExecution, "id" | "timestamp">[] {
  const { channels, projects, incomeStreams, totalAgents, displayCurrency, uahPerUsd, eurPerUsd } = input;

  let totalSubs = 0;
  let totalMonthlyViews = 0;
  let totalAdMonthly = 0;
  let totalSponsorMonthly = 0;
  let totalMemberMonthly = 0;
  let monetizedCount = 0;
  let lowestCtrChannel: Channel | null = null;
  let highestRpmChannel: Channel | null = null;
  let unmonetizedChannel: Channel | null = null;

  for (const ch of channels) {
    totalSubs += ch.subscribers;
    totalMonthlyViews += ch.monthlyViews;
    const inc = calcTotalMonthlyIncome(ch);
    totalAdMonthly += convertAmount(inc.adRevenue, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
    totalSponsorMonthly += convertAmount(inc.sponsorIncome, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
    totalMemberMonthly += convertAmount(inc.membershipIncome, ch.currency, displayCurrency, uahPerUsd, eurPerUsd);
    if (ch.isMonetized) monetizedCount++;
    else if (!unmonetizedChannel) unmonetizedChannel = ch;
    if (!lowestCtrChannel || ch.ctr < lowestCtrChannel.ctr) lowestCtrChannel = ch;
    if (!highestRpmChannel || ch.rpm > highestRpmChannel.rpm) highestRpmChannel = ch;
  }

  let extraMonthly = 0;
  let oneTimeTotal = 0;
  for (const s of incomeStreams) {
    const conv = convertAmount(s.amount, s.currency, displayCurrency, uahPerUsd, eurPerUsd);
    if (s.period === "one_time") oneTimeTotal += conv;
    else extraMonthly += s.period === "weekly" ? conv * 4.33 : conv;
  }

  const totalMonthly = totalAdMonthly + totalSponsorMonthly + totalMemberMonthly + extraMonthly;
  const weightedRpm = totalMonthlyViews > 0 ? (totalAdMonthly / (totalMonthlyViews / 1000)) : 0;

  // Benchmark sponsor rate for Ukraine/global blended views ($12–$22 per 1,000 monthly views average per video)
  const avgViewsPerVideo =
    channels.length > 0
      ? Math.max(500, totalMonthlyViews / Math.max(4, channels.length * 4))
      : 0;
  const recSponsorUsd = (avgViewsPerVideo / 1000) * 18;
  const recSponsorDisp = convertAmount(recSponsorUsd, "USD", displayCurrency, uahPerUsd, eurPerUsd);

  const viewsForPlus1000 =
    weightedRpm > 0
      ? Math.round((convertAmount(1000, "USD", displayCurrency, uahPerUsd, eurPerUsd) / weightedRpm) * 1000)
      : 0;

  const totalPeople = projects.reduce((sum, p) => sum + p.peopleCount, 0);
  const perSector = Math.floor(totalAgents / 6);

  const tasks: Omit<AgentTaskExecution, "id" | "timestamp">[] = [
    {
      agentId: "AG-001",
      sectorId: "analytics",
      sectorName: "Аналітика",
      title: "Підрахунок місячного та річного доходу",
      summary:
        totalMonthly > 0
          ? `Сумарний дохід: ${formatMoney(totalMonthly, displayCurrency)}/міс (${formatMoney(
              totalMonthly * 12 + oneTimeTotal,
              displayCurrency
            )}/рік). Реклама дає ${Math.round(
              (totalAdMonthly / Math.max(totalMonthly, 0.01)) * 100
            )}%, спонсори та інші джерела — ${Math.round(
              ((totalSponsorMonthly + totalMemberMonthly + extraMonthly) / Math.max(totalMonthly, 0.01)) * 100
            )}%.`
          : "Доходи ще не внесені. Додайте канал або джерело у вкладці «Різні доходи», щоб почати точний розрахунок.",
      metricLabel: formatMoney(totalMonthly, displayCurrency),
      severity: totalMonthly > 0 ? "good" : "warn",
    },
    {
      agentId: "AG-003",
      sectorId: "analytics",
      sectorName: "Аналітика",
      title: "План росту +$1 000/міс з реклами",
      summary:
        weightedRpm > 0
          ? `При поточному середньому RPM ${formatMoney(
              weightedRpm,
              displayCurrency
            )} для додаткових $1 000/міс потрібно ще ~${formatNumber(
              viewsForPlus1000
            )} переглядів щомісяця або підняти RPM через довші відео (8+ хв).`
          : "Вкажіть RPM та перегляди каналу, щоб порахувати точну кількість переглядів для цілі +$1 000/міс.",
      metricLabel: viewsForPlus1000 > 0 ? `+${formatNumber(viewsForPlus1000)} перегл.` : "Очікує дані",
      severity: "info",
    },
    {
      agentId: "AG-065",
      sectorId: "communications",
      sectorName: "Комунікація",
      title: "Розрахунок ціни спонсорської інтеграції",
      summary:
        channels.length > 0 && totalMonthlyViews > 0
          ? `Рекомендована ціна однієї інтеграції на базі ~${formatNumber(
              Math.round(avgViewsPerVideo)
            )} переглядів/відео: ${formatMoney(recSponsorDisp, displayCurrency)}. Закріпіть медіакіт і пропонуйте пакет із 3 випусків.`
          : "Додайте місячні перегляди каналу — агент одразу порахує справедливу ціну реклами для спонсорів.",
      metricLabel: totalMonthlyViews > 0 ? formatMoney(recSponsorDisp, displayCurrency) : "Немає переглядів",
      severity: totalMonthlyViews > 0 ? "good" : "info",
    },
    {
      agentId: "AG-041",
      sectorId: "research",
      sectorName: "Дослідження",
      title: "Аудит CTR, обкладинок і утримання",
      summary: lowestCtrChannel
        ? lowestCtrChannel.ctr < 5
          ? `Канал «${lowestCtrChannel.name}» має CTR ${lowestCtrChannel.ctr.toFixed(
              1
            )}% (нижче цілі 5%). Оновлення обкладинок і перших 15 сек (зараз ${formatDuration(
              lowestCtrChannel.avgRetentionSec
            )}) може дати +25–35% переглядів без нових відео.`
          : `Найнижчий CTR серед каналів у «${lowestCtrChannel.name}» становить ${lowestCtrChannel.ctr.toFixed(
              1
            )}% — це добрий рівень. Тестуйте A/B заголовки, щоб вийти на 8%+.`
        : "Немає каналів для перевірки CTR та утримання.",
      metricLabel: lowestCtrChannel ? `CTR ${lowestCtrChannel.ctr.toFixed(1)}%` : "—",
      severity: lowestCtrChannel && lowestCtrChannel.ctr < 5 ? "warn" : "good",
    },
    {
      agentId: "AG-081",
      sectorId: "security",
      sectorName: "Безпека",
      title: "Перевірка монетизації та ризиків каналу",
      summary: unmonetizedChannel
        ? `Канал «${unmonetizedChannel.name}» ще без монетизації: ${formatNumber(
            unmonetizedChannel.subscribers
          )}/1 000 підписників, ${formatNumber(
            unmonetizedChannel.watchHours
          )}/4 000 годин. Перевірте відсутність страйків і підключіть 2FA.`
        : channels.length > 0
        ? `Усі ${monetizedCount} канал(и) підключено до монетизації. Рекомендовано диверсифікувати дохід за межі одного AdSense.`
        : "Додайте канал для перевірки порогу монетизації YouTube Partner Program.",
      metricLabel: channels.length > 0 ? `${monetizedCount}/${channels.length} монетиз.` : "—",
      severity: unmonetizedChannel ? "warn" : "good",
    },
    {
      agentId: "AG-101",
      sectorId: "operations",
      sectorName: "Операції",
      title: "Баланс спільної папки проєктів",
      summary: `У спільній папці зараз ${projects.length + 2} проєктів (включно з YouTube і мережею агентів) та ${formatNumber(
        totalPeople
      )} людей у командах. Потужність: ${formatNumber(perSector)} агентів на кожен із 6 секторів.`,
      metricLabel: `${formatNumber(totalAgents)} в строю`,
      severity: "info",
    },
    {
      agentId: "AG-016",
      sectorId: "analytics",
      sectorName: "Аналітика",
      title: "Прогноз аудиторії на 90 днів",
      summary:
        channels.length > 0
          ? `Орієнтовна конверсія 1.2% переглядів у підписку дає приблизно +${formatNumber(
              Math.round(totalMonthlyViews * 0.012 * 3)
            )} нових підписників за 90 днів (ціль: ${formatNumber(
              Math.round(totalSubs + totalMonthlyViews * 0.012 * 3)
            )}).`
          : "Додайте перегляди каналу, щоб спрогнозувати ріст підписників на 3 місяці.",
      metricLabel:
        totalMonthlyViews > 0 ? `+${formatNumber(Math.round(totalMonthlyViews * 0.012 * 3))}` : "—",
      severity: "good",
    },
    {
      agentId: "AG-021",
      sectorId: "engineering",
      sectorName: "Розробка",
      title: "Огляд найкращого RPM у портфелі",
      summary: highestRpmChannel
        ? `Лідер за RPM: «${highestRpmChannel.name}» (${formatMoney(
            convertAmount(highestRpmChannel.rpm, highestRpmChannel.currency, displayCurrency, uahPerUsd, eurPerUsd),
            displayCurrency
          )} / 1 000 переглядів). Масштабуйте контент у форматі цього каналу, щоб швидше збільшувати виручку.`
        : "Ще не визначено канал-лідер за RPM.",
      metricLabel: highestRpmChannel ? highestRpmChannel.name.slice(0, 14) : "—",
      severity: "info",
    },
  ];

  return tasks;
}
