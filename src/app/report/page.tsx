"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Loader2,
  ArrowLeft,
  ChevronRight,
  Trash2,
  UserPlus,
  MessageCircle,
} from "lucide-react";
import { PhoneFrame } from "@/components/ui/PhoneFrame";
import { Modal } from "@/components/ui/Modal";
import {
  AssistantChat,
  type AssistantChatHandle,
} from "@/components/AssistantChat";
import { UpgradeModal } from "@/components/UpgradeModal";
import { aiFetch } from "@/lib/aiFetch";
import { PlanBadge } from "@/components/ui/PlanBadge";
import { PeriodSelector } from "@/components/PeriodSelector";
import { useStore } from "@/lib/useStore";
import {
  summarize,
  computeDailyAllowance,
  computeFinancialHealth,
} from "@/lib/finance";
import { FinancialHealthCard } from "@/components/FinancialHealthCard";
import { formatMoney, stripMarkdown } from "@/lib/formatters";
import {
  type Period,
  currentMonthPeriod,
  parsePeriodKey,
  periodKey,
  periodTitle,
  withinCurrentMonth,
  availableMonths,
} from "@/lib/period";
import type { SavedReport } from "@/types/report";
import type { ReportResponse } from "@/ai/aiProvider";
import type { FinancialHealth } from "@/types/finance";

export default function ReportPage() {
  const store = useStore({ requireSession: true });
  const router = useRouter();
  const [period, setPeriod] = useState<Period>(currentMonthPeriod());
  const [viewReport, setViewReport] = useState<SavedReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>();
  const chatRef = useRef<AssistantChatHandle>(null);

  // Per-period «светофор» for whichever saved report is open — recomputed live
  // from the store so the card is correct for any period (no DB migration).
  const viewHealth = useMemo(() => {
    if (!viewReport) return null;
    const p = parsePeriodKey(viewReport.periodKey);
    const s = summarize(
      store.income,
      store.expenses,
      p ? { period: p } : undefined
    );
    return computeFinancialHealth(s, store.settings);
  }, [viewReport, store.income, store.expenses, store.settings]);

  // Frame a report as an assistant message and push it into the chat for Q&A.
  const discussReport = (label: string, report: string) => {
    chatRef.current?.openWithMessage(
      `Готово! Вот разбор за ${label.toLowerCase()}:\n\n${report}\n\nСпросите меня что угодно по этому отчёту — отвечу простыми словами.`
    );
  };

  const openUpgrade = (reason?: string) => {
    setUpgradeReason(reason);
    setUpgradeOpen(true);
  };

  // Pre-select the period passed from the dashboard via ?period=…
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("period");
    const parsed = parsePeriodKey(raw);
    if (parsed) setPeriod(parsed);
  }, []);

  // Chat context stays grounded in the current month (matches the dashboard).
  const chatSummary = useMemo(
    () => summarize(store.income, store.expenses),
    [store.income, store.expenses]
  );
  const allowance = useMemo(
    () => computeDailyAllowance(store.income, store.expenses, store.settings),
    [store.income, store.expenses, store.settings]
  );
  // Live «финансовый светофор» for the current month — computed in code, shown
  // as a visual card and fed to the AI so answers are grounded, not watery.
  const health = useMemo(
    () => computeFinancialHealth(chatSummary, store.settings),
    [chatSummary, store.settings]
  );

  const allDates = useMemo(
    () => [
      ...store.income.map((e) => e.date),
      ...store.expenses.map((e) => e.date),
    ],
    [store.income, store.expenses]
  );
  const months = useMemo(() => availableMonths(allDates), [allDates]);

  // Free plan: reports only for the current month; past periods are Pro.
  const reportLocked = (p: Period) => !store.isPro && !withinCurrentMonth(p);

  const runGenerate = async () => {
    // Never let a second run start while one is in flight (double-tap, etc.).
    if (loading) return;
    if (reportLocked(period)) {
      openUpgrade(
        "Отчёты за прошлые периоды доступны в Pro. В бесплатной версии — только текущий месяц."
      );
      return;
    }
    if (!store.isPro && store.reportRemaining <= 0) {
      openUpgrade(
        "Вы использовали бесплатные отчёты от ИИ в этом месяце. Оформите Pro для безлимитных отчётов."
      );
      return;
    }

    const s = summarize(store.income, store.expenses, { period });
    if (s.totalIncome === 0 && s.totalExpense === 0) {
      setError("За выбранный период нет данных. Выберите другой период.");
      return;
    }
    // Deterministic светофор for the SAME period the report covers.
    const periodHealth = computeFinancialHealth(s, store.settings);

    setLoading(true);
    setError("");
    try {
      const res = await aiFetch("/api/ai/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ summary: s, health: periodHealth }),
      });
      const data = (await res.json()) as ReportResponse & { error?: string };
      if (data.error) throw new Error(data.error);

      const created = await store.saveReport({
        periodKey: periodKey(period),
        periodLabel: periodTitle(period),
        report: data.report,
        isMock: data.isMock,
        totalIncome: s.totalIncome,
        totalExpense: s.totalExpense,
        balance: s.balance,
      });
      if (!store.isPro) store.recordReportUse();
      // Show the fresh report in the viewer; from there the user can choose to
      // continue the conversation in the chat (a deliberate tap, not a forced jump).
      if (created) setViewReport(created);
    } catch {
      setError("Не удалось сформировать отчёт. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  if (!store.ready) return null;

  return (
    <PhoneFrame>
      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-5 animate-fade-in">
        {/* Top bar: back + account */}
        <div className="flex items-center justify-between">
          <Link
            href="/home"
            className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-700"
          >
            <ArrowLeft className="h-4 w-4" />
            На главную
          </Link>
          {store.isGuest ? (
            <Link
              href="/register"
              className="grid h-10 w-10 place-items-center rounded-xl text-brand-600 hover:bg-brand-50"
              aria-label="Регистрация"
            >
              <UserPlus className="h-5 w-5" />
            </Link>
          ) : (
            <button
              onClick={() => openUpgrade()}
              className="relative grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white transition active:scale-95"
              aria-label="Подписка и профиль"
            >
              {store.user?.name?.[0]?.toUpperCase() ?? "?"}
              <PlanBadge
                isPro={store.isPro}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2"
              />
            </button>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-bold text-ink-900">Отчёты от ИИ</h1>
        <p className="mt-1 text-sm text-ink-500">
          Понятный разбор ваших финансов простыми словами за выбранный период.
        </p>

        {/* Финансовый светофор — мгновенный вердикт о финансовом здоровье
            (рассчитан в коде, без ожидания ответа ИИ). */}
        {health.hasData && (
          <div className="mt-5">
            <FinancialHealthCard health={health} />
          </div>
        )}

        {/* Generator: choose a period and generate — one cohesive block */}
        <div className="card mt-5 p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-900">Новый отчёт</p>
              <p className="text-xs text-ink-400">
                Выберите период для разбора
              </p>
            </div>
          </div>

          <div className="mt-3">
            <PeriodSelector
              months={months}
              value={period}
              onChange={(p) => {
                setError("");
                setPeriod(p);
              }}
              isLocked={reportLocked}
              onLockedSelect={() =>
                openUpgrade(
                  "Отчёты за прошлые периоды доступны в Pro. В бесплатной версии — только текущий месяц."
                )
              }
            />
          </div>

          {error && (
            <p className="mt-3 rounded-lg bg-zone-redbg px-3 py-2 text-sm text-zone-red">
              {error}
            </p>
          )}

          <button
            onClick={runGenerate}
            disabled={loading}
            className="btn-primary mt-4 w-full py-3.5 text-base"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Готовим отчёт…
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" />
                Сформировать за {periodTitle(period)}
              </>
            )}
          </button>

          {!store.isPro && (
            <p className="mt-2 text-center text-xs text-ink-400">
              {store.reportRemaining > 0
                ? `Бесплатных отчётов в этом месяце: ${store.reportRemaining}`
                : "Лимит бесплатных отчётов в этом месяце исчерпан"}
            </p>
          )}
        </div>

        {/* History */}
        <h2 className="mt-7 text-sm font-semibold text-ink-900">
          История отчётов
        </h2>
        {store.reports.length === 0 ? (
          <div className="card mt-3 p-8 text-center">
            <p className="text-sm text-ink-500">
              Отчётов пока нет. Сформируйте первый — он сохранится здесь, и его
              можно будет перечитать в любой момент.
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {store.reports.map((r) => (
              <ReportCard
                key={r.id}
                report={r}
                onOpen={() => setViewReport(r)}
              />
            ))}
          </div>
        )}

        <p className="mt-6 text-center text-xs text-ink-400">
          Это не индивидуальная финансовая консультация. Все расчёты основаны
          только на введённых вами данных.
        </p>

        <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-ink-400">
          <Link href="/terms" className="underline underline-offset-2 hover:text-brand-600">
            Условия
          </Link>
          <span className="text-slate-300">·</span>
          <Link href="/privacy" className="underline underline-offset-2 hover:text-brand-600">
            Конфиденциальность
          </Link>
        </p>
      </div>

      {/* AI assistant — same launcher as on the home screen */}
      <AssistantChat
        ref={chatRef}
        summary={chatSummary}
        settings={store.settings}
        allowance={allowance}
        health={health}
        isPro={store.isPro}
        chatRemaining={store.chatRemaining}
        onUseChat={store.recordChatUse}
        onRequestUpgrade={openUpgrade}
        onAction={(id) =>
          id === "open_report"
            ? undefined
            : router.push(`/home?do=${id}`)
        }
      />

      {/* Report viewer */}
      <Modal
        open={!!viewReport}
        onClose={() => setViewReport(null)}
        title={viewReport?.periodLabel ?? "Отчёт"}
      >
        {viewReport && (
          <ReportView
            report={viewReport}
            health={viewHealth}
            onDiscuss={() => {
              discussReport(viewReport.periodLabel, viewReport.report);
              setViewReport(null);
            }}
            onDelete={() => {
              store.removeReport(viewReport.id);
              setViewReport(null);
            }}
          />
        )}
      </Modal>

      {/* Subscription / payment flow */}
      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        isPro={store.isPro}
        isGuest={store.isGuest}
        reason={upgradeReason}
        onUpgrade={store.upgradeToPro}
        onDowngrade={store.downgradeToFree}
      />
    </PhoneFrame>
  );
}

function ReportCard({
  report,
  onOpen,
}: {
  report: SavedReport;
  onOpen: () => void;
}) {
  const date = new Date(report.createdAt).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <button
      onClick={onOpen}
      className="card flex w-full items-center gap-3 p-4 text-left transition hover:shadow-soft active:scale-[0.99]"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600">
        <Sparkles className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-ink-900">
            {report.periodLabel}
          </span>
          {report.isMock && (
            <span className="chip shrink-0 bg-brand-50 text-[10px] text-brand-700">
              Демо
            </span>
          )}
        </span>
        <span className="block text-xs text-ink-400">
          {date} ·{" "}
          <span
            className={
              report.balance >= 0 ? "text-zone-green" : "text-zone-red"
            }
          >
            {report.balance >= 0 ? "+" : ""}
            {formatMoney(report.balance)}
          </span>
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" />
    </button>
  );
}

function ReportView({
  report,
  health,
  onDiscuss,
  onDelete,
}: {
  report: SavedReport;
  health: FinancialHealth | null;
  onDiscuss: () => void;
  onDelete: () => void;
}) {
  return (
    <div>
      {health?.hasData && (
        <div className="mb-4">
          <FinancialHealthCard health={health} />
        </div>
      )}
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Доход" value={formatMoney(report.totalIncome)} />
        <Stat label="Расход" value={formatMoney(report.totalExpense)} />
        <Stat
          label="Остаток"
          value={`${report.balance >= 0 ? "+" : ""}${formatMoney(
            report.balance
          )}`}
          tone={report.balance >= 0 ? "good" : "bad"}
        />
      </div>

      <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-700">
        {stripMarkdown(report.report)}
      </p>

      <button onClick={onDiscuss} className="btn-primary mt-5 w-full">
        <MessageCircle className="h-4 w-4" />
        Продолжить в чате
      </button>

      <button
        onClick={onDelete}
        className="mt-3 flex w-full items-center justify-center gap-1.5 text-sm font-medium text-zone-red hover:text-red-700"
      >
        <Trash2 className="h-4 w-4" />
        Удалить из истории
      </button>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad";
}) {
  const color =
    tone === "good"
      ? "text-zone-green"
      : tone === "bad"
        ? "text-zone-red"
        : "text-ink-900";
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-center">
      <div className="text-xs text-ink-500">{label}</div>
      <div className={`mt-0.5 text-sm font-bold ${color}`}>{value}</div>
    </div>
  );
}
