import type { Channel, CurrencyCode } from "../types/index.ts";

export const DEFAULT_RATES_TO_USD: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 1.08,
  UAH: 0.024,
};

export const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  USD: "$",
  EUR: "€",
  UAH: "₴",
};

export function convertAmount(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  uahPerUsd = 41.5,
  eurPerUsd = 0.92
): number {
  if (from === to) return amount;
  // Convert to USD first
  let usd = amount;
  if (from === "UAH") usd = amount / uahPerUsd;
  else if (from === "EUR") usd = amount / eurPerUsd;

  if (to === "USD") return usd;
  if (to === "UAH") return usd * uahPerUsd;
  return usd * eurPerUsd;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const symbol = CURRENCY_SYMBOL[currency];
  const formatted = new Intl.NumberFormat("uk-UA", {
    minimumFractionDigits: Math.abs(safe) >= 1000 ? 0 : 2,
    maximumFractionDigits: Math.abs(safe) >= 1000 ? 0 : 2,
  }).format(safe);
  return currency === "UAH" ? `${formatted} ${symbol}` : `${symbol}${formatted}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(safe);
}

export function formatCompact(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (Math.abs(safe) >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(1).replace(".0", "")} млн`;
  }
  if (Math.abs(safe) >= 1_000) {
    return `${(safe / 1_000).toFixed(1).replace(".0", "")} тис.`;
  }
  return String(Math.round(safe));
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function calcAdRevenue(channel: Pick<Channel, "monthlyViews" | "rpm" | "isMonetized">): number {
  if (!channel.isMonetized) return 0;
  return (Math.max(0, channel.monthlyViews) / 1000) * Math.max(0, channel.rpm);
}

export function calcTotalMonthlyIncome(channel: Channel): {
  adRevenue: number;
  sponsorIncome: number;
  membershipIncome: number;
  total: number;
} {
  const adRevenue = calcAdRevenue(channel);
  const sponsorIncome = Math.max(0, channel.sponsorIncome);
  const membershipIncome = Math.max(0, channel.membershipIncome);
  return {
    adRevenue,
    sponsorIncome,
    membershipIncome,
    total: adRevenue + sponsorIncome + membershipIncome,
  };
}

export function sanitizeNumber(raw: string, max = 1_000_000_000): number {
  const parsed = Number(String(raw).replace(",", ".").trim());
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(max, parsed);
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function safeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export const NICHE_OPTIONS = [
  "Технології та IT",
  "Ігри та стрімінг",
  "Влоги та лайфстайл",
  "Фінанси та бізнес",
  "Розваги та гумор",
  "Освіта та наука",
  "Авто та транспорт",
  "Кулінарія",
  "Спорт та здоров’я",
  "Інше",
];
