/**
 * Freemium billing model for the MVP. Core tracking (and receipt scanning) is
 * free forever; the expensive AI features — assistant chat and AI reports — are
 * metered on the free plan and unlimited on Pro. Stored per owner in
 * localStorage alongside income/expenses (see storage.ts).
 */
export type Plan = "free" | "pro";

export interface PlanUsage {
  /** Day bucket (YYYY-MM-DD) the chat counter belongs to; resets on a new day. */
  chatDay: string;
  chatCount: number;
  /** Month bucket (YYYY-MM) the report counter belongs to; resets monthly. */
  reportMonth: string;
  reportCount: number;
}

export interface Billing {
  plan: Plan;
  /** ISO timestamp of the (mock) Pro purchase, for display only. */
  proSince?: string;
  usage: PlanUsage;
}
