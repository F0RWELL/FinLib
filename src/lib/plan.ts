import type { Billing, Plan } from "@/types/billing";

/**
 * Pure helpers for the freemium plan: limits, quota math and counter rollover.
 * No storage/React here so it stays testable and reusable on client + server.
 */

export const PRO_PRICE_RUB = 299;

/** Free-tier caps. Receipt scanning is intentionally NOT limited. */
export const FREE_LIMITS = {
  chatPerDay: 5,
  reportsPerMonth: 3,
} as const;

export const PRO_BENEFITS = [
  "Безлимитный ИИ-помощник в чате",
  "Безлимитные отчёты от ИИ",
  "Выбор периода анализа (скоро)",
  "Ранний доступ к новым функциям",
];

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** YYYY-MM-DD bucket used for the daily chat counter. */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** YYYY-MM bucket used for the monthly report counter. */
export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function emptyBilling(): Billing {
  return {
    plan: "free",
    usage: {
      chatDay: dayKey(),
      chatCount: 0,
      reportMonth: monthKey(),
      reportCount: 0,
    },
  };
}

export function isPro(b: Billing): boolean {
  return b.plan === "pro";
}

/** Chat messages already spent today (0 once the day rolls over). */
export function chatUsedToday(b: Billing): number {
  return b.usage.chatDay === dayKey() ? b.usage.chatCount : 0;
}

/** Reports already generated this month (0 once the month rolls over). */
export function reportsUsedThisMonth(b: Billing): number {
  return b.usage.reportMonth === monthKey() ? b.usage.reportCount : 0;
}

/** Remaining free chat messages today; Infinity for Pro. */
export function chatRemaining(b: Billing): number {
  if (isPro(b)) return Infinity;
  return Math.max(0, FREE_LIMITS.chatPerDay - chatUsedToday(b));
}

/** Remaining free reports this month; Infinity for Pro. */
export function reportRemaining(b: Billing): number {
  if (isPro(b)) return Infinity;
  return Math.max(0, FREE_LIMITS.reportsPerMonth - reportsUsedThisMonth(b));
}

/** Increment the daily chat counter, resetting it first if the day changed. */
export function recordChat(b: Billing): Billing {
  const day = dayKey();
  const count = b.usage.chatDay === day ? b.usage.chatCount : 0;
  return { ...b, usage: { ...b.usage, chatDay: day, chatCount: count + 1 } };
}

/** Increment the monthly report counter, resetting it first if month changed. */
export function recordReport(b: Billing): Billing {
  const month = monthKey();
  const count = b.usage.reportMonth === month ? b.usage.reportCount : 0;
  return { ...b, usage: { ...b.usage, reportMonth: month, reportCount: count + 1 } };
}

export function withPlan(b: Billing, plan: Plan): Billing {
  return {
    ...b,
    plan,
    proSince: plan === "pro" ? new Date().toISOString() : undefined,
  };
}
