"use client";

import { getSupabase } from "@/lib/supabaseClient";
import { emptyBilling, dayKey, monthKey } from "@/lib/plan";
import type {
  ExpenseEntry,
  IncomeEntry,
  Settings,
  MandatoryPayment,
} from "@/types/finance";
import type { Billing } from "@/types/billing";
import type { SavedReport } from "@/types/report";

/**
 * Cloud data-access layer over Supabase Postgres. Replaces the old localStorage
 * repository (src/lib/storage.ts) for everything finance-related. Every call is
 * scoped to the signed-in user by Row-Level Security; we still pass user_id on
 * insert so the row is stamped with an owner.
 *
 * Rows come back snake_case from Postgres; the mappers below translate to/from
 * the camelCase shapes the UI already speaks, so no component had to change.
 */

export const DEFAULT_SETTINGS: Settings = { mandatory: [] };

// ---- Row shapes (snake_case, as stored) -------------------------------------

interface IncomeRow {
  id: string;
  amount: number | string;
  category: string;
  source: string | null;
  date: string;
  note: string | null;
}

interface ExpenseRow {
  id: string;
  amount: number | string;
  category: string;
  title: string;
  date: string;
  usefulness: string | null;
  note: string | null;
  photo: string | null;
  items: unknown;
  from_receipt: boolean | null;
}

interface SettingsRow {
  payday_day: number | null;
  savings_goal: number | string | null;
  mandatory: unknown;
}

interface BillingRow {
  plan: string;
  pro_since: string | null;
  chat_day: string | null;
  chat_count: number | null;
  report_month: string | null;
  report_count: number | null;
}

interface ReportRow {
  id: string;
  period_key: string;
  period_label: string;
  report: string;
  is_mock: boolean;
  total_income: number | string;
  total_expense: number | string;
  balance: number | string;
  created_at: string;
}

// ---- Mappers ----------------------------------------------------------------

const num = (v: number | string | null | undefined): number =>
  typeof v === "number" ? v : v ? Number(v) : 0;

function toIncome(r: IncomeRow): IncomeEntry {
  return {
    id: r.id,
    amount: num(r.amount),
    category: r.category as IncomeEntry["category"],
    source: r.source ?? undefined,
    date: r.date,
    note: r.note ?? undefined,
  };
}

function toExpense(r: ExpenseRow): ExpenseEntry {
  return {
    id: r.id,
    amount: num(r.amount),
    category: r.category as ExpenseEntry["category"],
    title: r.title,
    date: r.date,
    usefulness: (r.usefulness as ExpenseEntry["usefulness"]) ?? undefined,
    note: r.note ?? undefined,
    photo: r.photo ?? undefined,
    items: (r.items as ExpenseEntry["items"]) ?? undefined,
    fromReceipt: r.from_receipt ?? undefined,
  };
}

function toSettings(r: SettingsRow | null): Settings {
  if (!r) return { ...DEFAULT_SETTINGS };
  return {
    paydayDay: r.payday_day ?? undefined,
    savingsGoal: r.savings_goal != null ? num(r.savings_goal) : undefined,
    mandatory: Array.isArray(r.mandatory)
      ? (r.mandatory as MandatoryPayment[])
      : [],
  };
}

function toBilling(r: BillingRow | null): Billing {
  if (!r) return emptyBilling();
  return {
    plan: r.plan === "pro" ? "pro" : "free",
    proSince: r.pro_since ?? undefined,
    usage: {
      chatDay: r.chat_day ?? dayKey(),
      chatCount: r.chat_count ?? 0,
      reportMonth: r.report_month ?? monthKey(),
      reportCount: r.report_count ?? 0,
    },
  };
}

function toReport(r: ReportRow): SavedReport {
  return {
    id: r.id,
    periodKey: r.period_key,
    periodLabel: r.period_label,
    report: r.report,
    isMock: r.is_mock,
    createdAt: r.created_at,
    totalIncome: num(r.total_income),
    totalExpense: num(r.total_expense),
    balance: num(r.balance),
  };
}

// ---- Bulk load --------------------------------------------------------------

export interface CloudData {
  income: IncomeEntry[];
  expenses: ExpenseEntry[];
  settings: Settings;
  billing: Billing;
  reports: SavedReport[];
}

/** Fetch everything the dashboard needs in parallel. */
export async function loadAll(userId: string): Promise<CloudData> {
  const sb = getSupabase();
  const [income, expenses, settings, billing, reports] = await Promise.all([
    sb.from("income").select("*").order("date", { ascending: false }),
    sb.from("expenses").select("*").order("date", { ascending: false }),
    sb.from("settings").select("*").eq("user_id", userId).maybeSingle(),
    sb.from("billing").select("*").eq("user_id", userId).maybeSingle(),
    sb.from("reports").select("*").order("created_at", { ascending: false }),
  ]);

  return {
    income: (income.data as IncomeRow[] | null)?.map(toIncome) ?? [],
    expenses: (expenses.data as ExpenseRow[] | null)?.map(toExpense) ?? [],
    settings: toSettings(settings.data as SettingsRow | null),
    billing: toBilling(billing.data as BillingRow | null),
    reports: (reports.data as ReportRow[] | null)?.map(toReport) ?? [],
  };
}

// ---- Income / Expenses ------------------------------------------------------

export async function addIncome(
  userId: string,
  entry: Omit<IncomeEntry, "id">
): Promise<IncomeEntry | null> {
  const sb = getSupabase();
  const { data } = await sb
    .from("income")
    .insert({
      user_id: userId,
      amount: entry.amount,
      category: entry.category,
      source: entry.source ?? null,
      date: entry.date,
      note: entry.note ?? null,
    })
    .select("*")
    .single();
  return data ? toIncome(data as IncomeRow) : null;
}

export async function addExpense(
  userId: string,
  entry: Omit<ExpenseEntry, "id">
): Promise<ExpenseEntry | null> {
  const sb = getSupabase();
  const { data } = await sb
    .from("expenses")
    .insert({
      user_id: userId,
      amount: entry.amount,
      category: entry.category,
      title: entry.title,
      date: entry.date,
      usefulness: entry.usefulness ?? null,
      note: entry.note ?? null,
      photo: entry.photo ?? null,
      items: entry.items ?? null,
      from_receipt: entry.fromReceipt ?? false,
    })
    .select("*")
    .single();
  return data ? toExpense(data as ExpenseRow) : null;
}

export async function updateExpense(
  id: string,
  patch: Partial<ExpenseEntry>
): Promise<void> {
  const sb = getSupabase();
  const row: Record<string, unknown> = {};
  if (patch.amount !== undefined) row.amount = patch.amount;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.date !== undefined) row.date = patch.date;
  if (patch.usefulness !== undefined) row.usefulness = patch.usefulness;
  if (patch.note !== undefined) row.note = patch.note;
  if (patch.photo !== undefined) row.photo = patch.photo;
  if (patch.items !== undefined) row.items = patch.items;
  if (patch.fromReceipt !== undefined) row.from_receipt = patch.fromReceipt;
  await sb.from("expenses").update(row).eq("id", id);
}

export async function deleteIncome(id: string): Promise<void> {
  await getSupabase().from("income").delete().eq("id", id);
}

export async function deleteExpense(id: string): Promise<void> {
  await getSupabase().from("expenses").delete().eq("id", id);
}

/** Wipe income + expenses for the current user (keeps the account & settings). */
export async function clearEntries(userId: string): Promise<void> {
  const sb = getSupabase();
  await Promise.all([
    sb.from("income").delete().eq("user_id", userId),
    sb.from("expenses").delete().eq("user_id", userId),
  ]);
}

// ---- Settings ---------------------------------------------------------------

export async function saveSettings(
  userId: string,
  settings: Settings
): Promise<void> {
  const sb = getSupabase();
  await sb.from("settings").upsert({
    user_id: userId,
    payday_day: settings.paydayDay ?? null,
    savings_goal: settings.savingsGoal ?? null,
    mandatory: settings.mandatory ?? [],
    updated_at: new Date().toISOString(),
  });
}

// ---- Billing ----------------------------------------------------------------

export async function saveBilling(
  userId: string,
  billing: Billing
): Promise<void> {
  const sb = getSupabase();
  await sb.from("billing").upsert({
    user_id: userId,
    plan: billing.plan,
    pro_since: billing.proSince ?? null,
    chat_day: billing.usage.chatDay,
    chat_count: billing.usage.chatCount,
    report_month: billing.usage.reportMonth,
    report_count: billing.usage.reportCount,
    updated_at: new Date().toISOString(),
  });
}

// ---- Reports ----------------------------------------------------------------

export async function addReport(
  userId: string,
  report: Omit<SavedReport, "id" | "createdAt">
): Promise<SavedReport | null> {
  const sb = getSupabase();
  const { data } = await sb
    .from("reports")
    .insert({
      user_id: userId,
      period_key: report.periodKey,
      period_label: report.periodLabel,
      report: report.report,
      is_mock: report.isMock,
      total_income: report.totalIncome,
      total_expense: report.totalExpense,
      balance: report.balance,
    })
    .select("*")
    .single();
  return data ? toReport(data as ReportRow) : null;
}

export async function deleteReport(id: string): Promise<void> {
  await getSupabase().from("reports").delete().eq("id", id);
}
