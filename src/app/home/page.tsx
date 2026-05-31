"use client";

import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Camera,
  Menu,
  Mic,
  Keyboard,
  Bot,
  Trash2,
  Sparkles,
  Image as ImageIcon,
  Images,
  Settings,
  UserCog,
  Tags,
  Eraser,
  LogOut,
  UserPlus,
  Loader2,
  ChevronRight,
  ChevronLeft,
  Wallet,
  Crown,
  History,
  HelpCircle,
  Mail,
  ShieldCheck,
  Globe,
} from "lucide-react";
import { PhoneFrame } from "@/components/ui/PhoneFrame";
import { Modal } from "@/components/ui/Modal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { CategoryDonut, type DonutSlice } from "@/components/ui/CategoryDonut";
import { AssistantChat, type AssistantChatHandle } from "@/components/AssistantChat";
import { UpgradeModal } from "@/components/UpgradeModal";
import { PlanBadge } from "@/components/ui/PlanBadge";
import { PeriodCalendarButton } from "@/components/PeriodCalendarButton";
import { Onboarding, type TourStep } from "@/components/onboarding/Onboarding";
import {
  ASSISTANT_ACTION_LABELS,
  type AssistantActionId,
} from "@/lib/assistantActions";
import { IncomeForm } from "@/components/forms/IncomeForm";
import { ExpenseForm } from "@/components/forms/ExpenseForm";
import { SettingsForm } from "@/components/forms/SettingsForm";
import { useStore } from "@/lib/useStore";
import {
  summarize,
  computeDailyAllowance,
  computeFinancialHealth,
} from "@/lib/finance";
import { useAudioRecorder } from "@/lib/useAudioRecorder";
import { aiFetch } from "@/lib/aiFetch";
import { getCategory, getIncomeCategory } from "@/lib/categories";
import { USEFULNESS_OPTIONS, getUsefulness } from "@/lib/usefulness";
import { formatMoney } from "@/lib/formatters";
import {
  type Period,
  currentMonthPeriod,
  periodKey,
  periodTitle,
  periodShortLabel,
  shiftMonthPeriod,
  periodStart,
  isCurrentMonth,
  matchesPeriod,
} from "@/lib/period";
import type {
  DailyAllowance,
  ExpenseEntry,
  IncomeEntry,
  Usefulness,
} from "@/types/finance";
import type { ParsedExpense, ReceiptScanResponse } from "@/ai/aiProvider";

type Tab = "expense" | "income";

export default function HomePage() {
  const store = useStore({ requireSession: true });
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("expense");
  const [modal, setModal] = useState<
    null | "income" | "expenseManual" | "expenseScan" | "settings" | "account"
  >(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cameraSheet, setCameraSheet] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ReceiptScanResponse | null>(null);
  const [voiceSheet, setVoiceSheet] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [parsingVoice, setParsingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [toast, setToast] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>();
  const [period, setPeriod] = useState<Period>(currentMonthPeriod());
  const [historyOpen, setHistoryOpen] = useState(false);
  // Expandable input cluster (+ fans out mic / camera / keyboard).
  const [fabOpen, setFabOpen] = useState(false);
  // Category breakdown shows the top 3 by default; the rest expand on demand so
  // a long list never pushes the recent-operations card far down the page.
  const [showAllCats, setShowAllCats] = useState(false);
  const chatRef = useRef<AssistantChatHandle>(null);

  // First-run guided tour. Refs point the spotlight at the hero controls.
  // The "seen" flag is scoped per account (owner id), not per device — so every
  // new user is guided once, even when they register in the same browser.
  const [onboarding, setOnboarding] = useState(false);
  const incomeFabRef = useRef<HTMLButtonElement>(null);
  const expenseFabRef = useRef<HTMLButtonElement>(null);
  const assistantBtnRef = useRef<HTMLButtonElement>(null);
  const incomeTabRef = useRef<HTMLButtonElement>(null);
  const expenseTabRef = useRef<HTMLButtonElement>(null);

  const onboardingKey = store.owner
    ? `finlib_onboarding_done_v1_${store.owner}`
    : null;

  // Show the tour once per account, after the store is ready (UI mounted).
  useEffect(() => {
    if (!store.ready || !onboardingKey) return;
    try {
      if (!localStorage.getItem(onboardingKey)) setOnboarding(true);
    } catch {
      /* localStorage unavailable — just skip onboarding */
    }
  }, [store.ready, onboardingKey]);

  const finishOnboarding = () => {
    setOnboarding(false);
    setFabOpen(false);
    if (!onboardingKey) return;
    try {
      localStorage.setItem(onboardingKey, "1");
    } catch {
      /* ignore */
    }
  };

  // Direction of the last change, so the new view slides in from the matching
  // side. Tabs and months are tracked separately: switching the tab slides the
  // whole page, while paging a month only slides the diagram inside its card.
  const [tabDir, setTabDir] = useState<1 | -1>(1);
  const [monthDir, setMonthDir] = useState<1 | -1>(1);
  const tabSwipeClass =
    tabDir === 1 ? "animate-tab-in-right" : "animate-tab-in-left";
  const monthSwipeClass =
    monthDir === 1 ? "animate-swipe-in-right" : "animate-swipe-in-left";

  const selectTab = (next: Tab) => {
    if (next === tab) return;
    setTabDir(next === "income" ? 1 : -1);
    setTab(next);
    setFabOpen(false);
    setShowAllCats(false);
  };

  const openUpgrade = (reason?: string) => {
    setUpgradeReason(reason);
    setUpgradeOpen(true);
  };

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const summary = useMemo(
    () => summarize(store.income, store.expenses, { period }),
    [store.income, store.expenses, period]
  );

  const allowance = useMemo(
    () => computeDailyAllowance(store.income, store.expenses, store.settings),
    [store.income, store.expenses, store.settings]
  );

  // «Финансовый светофор» for the viewed period — grounds the AI assistant.
  const health = useMemo(
    () => computeFinancialHealth(summary, store.settings),
    [summary, store.settings]
  );

  // Month paging: swipe / arrows step whole months; never past the present.
  const canGoNext = useMemo(() => {
    const cur = periodStart(period);
    const now = new Date();
    return (
      cur.getFullYear() < now.getFullYear() ||
      (cur.getFullYear() === now.getFullYear() && cur.getMonth() < now.getMonth())
    );
  }, [period]);
  const goPrevMonth = () => {
    setMonthDir(-1);
    setPeriod((p) => shiftMonthPeriod(p, -1));
  };
  const goNextMonth = () => {
    if (!canGoNext) return;
    setMonthDir(1);
    setPeriod((p) => shiftMonthPeriod(p, 1));
  };

  // Horizontal swipe over the donut → page months (touch / mobile).
  const swipeX = useRef<number | null>(null);
  const swipeY = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    swipeX.current = e.touches[0].clientX;
    swipeY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    // Months are paged here; never let this gesture also flip the tab.
    e.stopPropagation();
    if (swipeX.current === null || swipeY.current === null) return;
    const dx = e.changedTouches[0].clientX - swipeX.current;
    const dy = e.changedTouches[0].clientY - swipeY.current;
    swipeX.current = null;
    swipeY.current = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) goNextMonth();
    else goPrevMonth();
  };

  // Horizontal swipe anywhere on the page → switch between Expenses / Income.
  const tabSwipeX = useRef<number | null>(null);
  const tabSwipeY = useRef<number | null>(null);
  const onTabTouchStart = (e: React.TouchEvent) => {
    tabSwipeX.current = e.touches[0].clientX;
    tabSwipeY.current = e.touches[0].clientY;
  };
  const onTabTouchEnd = (e: React.TouchEvent) => {
    if (tabSwipeX.current === null || tabSwipeY.current === null) return;
    const dx = e.changedTouches[0].clientX - tabSwipeX.current;
    const dy = e.changedTouches[0].clientY - tabSwipeY.current;
    tabSwipeX.current = null;
    tabSwipeY.current = null;
    // A deliberate, mostly-horizontal swipe (so vertical scrolling is safe).
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    selectTab(dx < 0 ? "income" : "expense");
  };

  // Turn a recognised voice phrase into a structured expense, then reuse the
  // receipt-prefill path of ExpenseForm so the user just confirms & saves.
  const handleVoiceText = async (text: string) => {
    if (!text) return;
    setParsingVoice(true);
    try {
      const res = await aiFetch("/api/ai/parse-expense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error("parse failed");
      const data = (await res.json()) as ParsedExpense;
      setScanResult({
        title: data.title,
        total: data.amount,
        items: [
          { name: data.title, amount: data.amount, category: data.category },
        ],
        isMock: data.isMock,
      });
      setVoiceSheet(false);
      setModal("expenseScan");
    } catch {
      setToast("Не удалось распознать фразу. Попробуйте добавить вручную.");
      setVoiceSheet(false);
    } finally {
      setParsingVoice(false);
    }
  };

  // Recorded audio (WAV) → server-side Qwen ASR → recognised text → parse.
  // MediaRecorder works in every browser (Opera, Safari, Firefox…), unlike the
  // Web Speech API, so voice входит во всех браузерах и без VPN.
  const handleAudio = async (base64: string, mimeType: string) => {
    setTranscribing(true);
    setVoiceError(null);
    try {
      const res = await aiFetch("/api/ai/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio: base64, mimeType }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        setVoiceError(
          data.error ?? "Не удалось распознать речь. Попробуйте ещё раз."
        );
        return;
      }
      setVoiceTranscript(data.text);
      await handleVoiceText(data.text);
    } catch {
      setVoiceError("Сеть недоступна. Попробуйте ещё раз или добавьте вручную.");
    } finally {
      setTranscribing(false);
    }
  };

  const recorder = useAudioRecorder({ onAudio: handleAudio });

  const openVoiceSheet = () => {
    setVoiceError(null);
    setVoiceTranscript("");
    setVoiceSheet(true);
  };

  const closeVoiceSheet = () => {
    if (recorder.recording) recorder.stop();
    setVoiceSheet(false);
    setVoiceError(null);
    setVoiceTranscript("");
  };

  // Quick-action chips from the AI assistant take the user straight to the
  // matching screen — no hunting through menus. Same handler serves chips
  // tapped here and intents handed off from another page via ?do=<id>.
  const handleAssistantAction = (id: AssistantActionId) => {
    switch (id) {
      case "add_expense":
        selectTab("expense");
        setModal("expenseManual");
        break;
      case "add_expense_voice":
        selectTab("expense");
        openVoiceSheet();
        break;
      case "add_expense_scan":
        selectTab("expense");
        setCameraSheet(true);
        break;
      case "add_income":
        selectTab("income");
        setModal("income");
        break;
      case "open_report":
        router.push(`/report?period=${periodKey(period)}`);
        break;
      case "open_budget":
        setModal("settings");
        break;
      case "open_pro":
        openUpgrade();
        break;
      case "show_expenses":
        selectTab("expense");
        break;
      case "show_income":
        selectTab("income");
        break;
    }
  };

  // Honor an intent handed off from another screen (e.g. the report page sends
  // ?do=add_expense). Read it once via the URL — not useSearchParams — so this
  // page stays statically rendered, then clean the param so it won't re-fire.
  useEffect(() => {
    if (!store.ready) return;
    let id: string | null = null;
    try {
      id = new URLSearchParams(window.location.search).get("do");
      if (id) window.history.replaceState({}, "", "/home");
    } catch {
      /* ignore */
    }
    if (id && id in ASSISTANT_ACTION_LABELS) {
      handleAssistantAction(id as AssistantActionId);
    }
    // Run once when the store becomes ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.ready]);

  const expenseRows = useMemo(
    () =>
      store.expenses
        .filter((e) => matchesPeriod(period, e.date))
        .sort((a, b) => +new Date(b.date) - +new Date(a.date)),
    [store.expenses, period]
  );
  const incomeRows = useMemo(
    () =>
      store.income
        .filter((e) => matchesPeriod(period, e.date))
        .sort((a, b) => +new Date(b.date) - +new Date(a.date)),
    [store.income, period]
  );

  const onPickScanFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCameraSheet(false);
    setScanning(true);
    try {
      const { base64, mimeType } = await fileToScaledBase64(file);
      const res = await aiFetch("/api/ai/categorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64, mimeType }),
      });
      if (!res.ok) throw new Error("scan failed");
      const data = (await res.json()) as ReceiptScanResponse & {
        note?: string;
      };
      setScanResult(data);
      setModal("expenseScan");
      if (data.note) setToast(data.note);
    } catch {
      setToast("Не удалось распознать чек. Попробуйте добавить вручную.");
    } finally {
      setScanning(false);
    }
  };

  if (!store.ready) return null;

  const isExpense = tab === "expense";
  const expenseSlices: DonutSlice[] = summary.byCategory.map((c) => ({
    label: getCategory(c.category).label,
    value: c.amount,
    color: getCategory(c.category).color,
  }));
  const incomeSlices: DonutSlice[] = summary.incomeByCategory.map((c) => ({
    label: getIncomeCategory(c.category).label,
    value: c.amount,
    color: getIncomeCategory(c.category).color,
  }));

  // Guided tour: Доходы → Расходы → ИИ-помощник. Each step flips to the right
  // tab (so its "+" is on screen), then highlights the tab block + its "+".
  const tourSteps: TourStep[] = [
    {
      targets: [
        { ref: incomeFabRef, radius: 999 },
        { ref: incomeTabRef, radius: 14 },
      ],
      title: "Сначала — доходы",
      body: "Здесь, на вкладке «Доходы», нажмите «+», чтобы добавить зарплату или другой доход. Зная доход, приложение посчитает, сколько можно тратить в день.",
      onEnter: () => {
        setFabOpen(false);
        selectTab("income");
      },
    },
    {
      targets: [
        { ref: expenseFabRef, radius: 999 },
        { ref: expenseTabRef, radius: 14 },
      ],
      title: "Теперь — расходы",
      body: "На вкладке «Расходы» траты добавляются кнопкой «+». Можно надиктовать голосом, сфотографировать чек или ввести вручную — выберите удобный способ.",
      onEnter: () => {
        setFabOpen(false);
        selectTab("expense");
      },
    },
    {
      targets: [{ ref: assistantBtnRef, radius: 999 }],
      title: "ИИ-помощник",
      body: "Вопросы по финансам или не знаете, где что найти? Спросите ИИ-помощника — он подскажет, как сэкономить, и проведёт по приложению.",
    },
  ];

  return (
    <PhoneFrame>
      {/* Header */}
      <header className="z-10 shrink-0 border-b border-slate-200/70 bg-white/90 px-5 pb-3 pt-5 shadow-[0_6px_16px_-10px_rgba(15,23,42,0.28)] backdrop-blur">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setMenuOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-xl bg-white text-ink-700 shadow-neu-sm transition active:shadow-neu-press"
            aria-label="Меню"
          >
            <Menu className="h-5 w-5" />
          </button>
          {/* AI assistant — the hero, front & center. Opens the chat sheet. */}
          <button
            ref={assistantBtnRef}
            onClick={() => chatRef.current?.open()}
            className="press flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-50 to-brand-100/70 px-3.5 py-1.5 shadow-soft ring-1 ring-brand-600/10 transition hover:from-brand-100 hover:to-brand-100"
            aria-label="Открыть ИИ-помощника"
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-sm">
              <Bot className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm font-semibold text-brand-700">
              ИИ-помощник
            </span>
          </button>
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

        {/* Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100/70 p-1 shadow-neu-inset">
          <TabButton
            ref={expenseTabRef}
            active={isExpense}
            onClick={() => selectTab("expense")}
            label="Расходы"
            value={formatMoney(summary.totalExpense)}
            tone="bad"
          />
          <TabButton
            ref={incomeTabRef}
            active={!isExpense}
            onClick={() => selectTab("income")}
            label="Доходы"
            value={formatMoney(summary.totalIncome)}
            tone="good"
          />
        </div>
      </header>

      {/* Scrollable content. Horizontal swipe here flips Expenses ↔ Income; the
          inner wrapper is keyed by tab+month so the new view slides in. */}
      <div
        className="flex-1 overflow-y-auto px-5 pb-32 pt-3"
        onTouchStart={onTabTouchStart}
        onTouchEnd={onTabTouchEnd}
      >
       <div key={tab} className={tabSwipeClass}>
        {/* Donut — the main view, with period controls built in */}
        <div className="card p-5">
          {/* Period header: month/year (info) + calendar (day / range).
              The label is keyed by month so it re-animates on each change. */}
          <div className="flex items-center justify-between">
            <span
              key={periodKey(period)}
              className="animate-fade-in text-sm font-semibold text-ink-900"
            >
              {periodShortLabel(period)}
            </span>
            <PeriodCalendarButton
              value={period}
              onChange={setPeriod}
              disableFuture
            />
          </div>

          {/* Swipe left/right to page months. Only the diagram inside this
              card slides — keyed by month so it re-mounts and animates, while
              the rest of the page stays put. */}
          <div
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="-my-2 mt-1 select-none overflow-x-clip py-4"
          >
            <div key={periodKey(period)} className={monthSwipeClass}>
              <CategoryDonut
                slices={isExpense ? expenseSlices : incomeSlices}
                centerLabel={isExpense ? "Расходы" : "Доходы"}
                centerValue={formatMoney(
                  isExpense ? summary.totalExpense : summary.totalIncome
                )}
              />
            </div>
          </div>

          {/* Month pager */}
          <div className="mt-2 flex items-center gap-3">
            <button
              onClick={goPrevMonth}
              aria-label="Предыдущий месяц"
              className="grid h-8 w-8 place-items-center rounded-full bg-white text-ink-600 shadow-neu-sm transition active:scale-95 active:shadow-neu-press"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="h-px flex-1 bg-slate-100" />
            <button
              onClick={goNextMonth}
              disabled={!canGoNext}
              aria-label="Следующий месяц"
              className="grid h-8 w-8 place-items-center rounded-full bg-white text-ink-600 shadow-neu-sm transition active:scale-95 active:shadow-neu-press disabled:opacity-40 disabled:shadow-neu-xs"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Breakdown legend — re-animates with the diagram on month change.
              Capped at the top 3 categories; "показать ещё" reveals the rest so
              a long list doesn't shove everything below it down the screen. */}
          <div key={periodKey(period)} className="mt-4 space-y-2.5 animate-fade-in">
            {(isExpense ? summary.byCategory : summary.incomeByCategory).length ===
            0 ? (
              <p className="text-center text-sm text-ink-400">
                {isExpense
                  ? "Пока нет расходов за месяц."
                  : "Пока нет доходов за месяц."}
              </p>
            ) : isExpense ? (
              (showAllCats
                ? summary.byCategory
                : summary.byCategory.slice(0, 3)
              ).map((c) => {
                const cat = getCategory(c.category);
                return (
                  <LegendRow
                    key={c.category}
                    emoji={cat.emoji}
                    label={cat.label}
                    color={cat.color}
                    amount={c.amount}
                    percent={c.percent}
                  />
                );
              })
            ) : (
              (showAllCats
                ? summary.incomeByCategory
                : summary.incomeByCategory.slice(0, 3)
              ).map((c) => {
                const cat = getIncomeCategory(c.category);
                return (
                  <LegendRow
                    key={c.category}
                    emoji={cat.emoji}
                    label={cat.label}
                    color={cat.color}
                    amount={c.amount}
                    percent={c.percent}
                  />
                );
              })
            )}

            {/* Show more / less — only when there are more than 3 categories */}
            {(isExpense ? summary.byCategory : summary.incomeByCategory).length >
              3 && (
              <button
                onClick={() => setShowAllCats((v) => !v)}
                className="mt-1 w-full rounded-xl bg-slate-50 py-2 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 active:scale-[0.99]"
              >
                {showAllCats
                  ? "Свернуть"
                  : `Показать ещё ${
                      (isExpense
                        ? summary.byCategory
                        : summary.incomeByCategory
                      ).length - 3
                    }`}
              </button>
            )}
          </div>
        </div>

        {/* Daily allowance — only meaningful for the current month */}
        {isExpense && isCurrentMonth(period) && (
          <div className="mt-3">
            <DailyAllowanceHero
              allowance={allowance}
              onSetup={() => setModal("settings")}
            />
          </div>
        )}

        {/* Report link (expense tab) — carries the selected period over */}
        {isExpense && (
          <Link
            href={`/report?period=${periodKey(period)}`}
            className="card mt-3 flex items-center gap-3 p-4 transition hover:shadow-soft active:scale-[0.99]"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-600">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink-900">
                Отчёт от ИИ
              </span>
              <span className="block text-xs text-ink-500">
                Понятный разбор ваших финансов
              </span>
            </span>
            <ChevronRight className="h-5 w-5 text-ink-400" />
          </Link>
        )}

        {/* Recent operations — last 3 of the period + full history button */}
        <div className="card mt-3 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-ink-900">
              {isExpense ? "Расходы" : "Доходы"}
            </span>
            {(isExpense ? expenseRows : incomeRows).length > 0 && (
              <button
                onClick={() => setHistoryOpen(true)}
                className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                <History className="h-3.5 w-3.5" />
                История
              </button>
            )}
          </div>
          {(isExpense ? expenseRows : incomeRows).length === 0 ? (
            <p className="mt-3 text-sm text-ink-500">
              {isCurrentMonth(period)
                ? `Пока пусто. Добавьте ${
                    isExpense ? "первый расход" : "первый доход"
                  } кнопкой ниже.`
                : "За этот период операций нет."}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {isExpense
                ? expenseRows.slice(0, 3).map((e) => (
                    <ExpenseRow
                      key={e.id}
                      entry={e}
                      onRate={(id, value) =>
                        store.updateExpense(id, { usefulness: value })
                      }
                      onDelete={(id) => store.removeExpense(id)}
                    />
                  ))
                : incomeRows.slice(0, 3).map((e) => (
                    <IncomeRow
                      key={e.id}
                      entry={e}
                      onDelete={(id) => store.removeIncome(id)}
                    />
                  ))}
            </ul>
          )}
        </div>
       </div>
      </div>

      {/* Floating input cluster — centered. On the expense tab the + fans out
          three ways to add a trace (voice / receipt / keyboard) and turns into
          a − to collapse them; the toggle slides right as the methods emerge
          to its left, so all four circles stay centered on screen. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex items-center justify-center">
        {isExpense ? (
          <div className="pointer-events-auto flex items-center gap-3">
            {/* Input methods — emerge to the left of the toggle */}
            <div
              className={`-mx-2 flex items-center gap-3 overflow-x-clip px-2 transition-all duration-300 ease-out ${
                fabOpen ? "max-w-[252px] opacity-100" : "max-w-0 opacity-0"
              }`}
            >
              <FabAction
                icon={Mic}
                label="Голосовой ввод"
                onClick={() => {
                  setFabOpen(false);
                  openVoiceSheet();
                }}
              />
              <FabAction
                icon={Camera}
                label="Сканировать чек"
                onClick={() => {
                  setFabOpen(false);
                  setCameraSheet(true);
                }}
              />
              <FabAction
                icon={Keyboard}
                label="Ввести вручную"
                onClick={() => {
                  setFabOpen(false);
                  setModal("expenseManual");
                }}
              />
            </div>
            {/* Toggle (+ / −) — the + smoothly rotates into a × when open */}
            <button
              ref={expenseFabRef}
              onClick={() => setFabOpen((o) => !o)}
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-glow transition-all duration-200 ease-out hover:from-brand-400 hover:to-brand-500 active:scale-95 active:shadow-glow-press"
              aria-label={fabOpen ? "Свернуть способы ввода" : "Добавить расход"}
            >
              <Plus
                className={`h-7 w-7 transition-transform duration-300 ease-out ${
                  fabOpen ? "rotate-[135deg]" : "rotate-0"
                }`}
              />
            </button>
          </div>
        ) : (
          <button
            ref={incomeFabRef}
            onClick={() => setModal("income")}
            className="pointer-events-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-glow transition-all duration-200 ease-out hover:from-brand-400 hover:to-brand-500 active:scale-95 active:shadow-glow-press"
            aria-label="Добавить доход"
          >
            <Plus className="h-7 w-7" />
          </button>
        )}
      </div>

      {/* First-run guided tour (welcome + spotlight) */}
      {onboarding && (
        <Onboarding steps={tourSteps} onFinish={finishOnboarding} />
      )}

      {/* AI assistant — triggered from the top-center header button */}
      <AssistantChat
        ref={chatRef}
        hideLauncher
        summary={summary}
        settings={store.settings}
        allowance={allowance}
        health={health}
        isPro={store.isPro}
        chatRemaining={store.chatRemaining}
        onUseChat={store.recordChatUse}
        onRequestUpgrade={openUpgrade}
        onAction={handleAssistantAction}
      />

      {/* Scanning overlay */}
      {scanning && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-white/80 backdrop-blur-sm">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          <p className="text-sm font-medium text-ink-700">Распознаём чек…</p>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="absolute inset-x-5 bottom-24 z-50 rounded-xl bg-ink-900 px-4 py-3 text-center text-sm text-white shadow-lg">
          {toast}
          <button
            onClick={() => setToast("")}
            className="ml-2 font-semibold text-brand-300"
          >
            ОК
          </button>
        </div>
      )}

      {/* Hidden inputs for camera flow */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onPickScanFile}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onPickScanFile}
      />

      {/* Camera action sheet */}
      <BottomSheet
        open={cameraSheet}
        onClose={() => setCameraSheet(false)}
        title="Добавить чек"
      >
        <p className="-mt-1 mb-3 text-sm text-ink-500">
          ИИ сам определит категории покупок из чека.
        </p>
        <div className="space-y-2">
          <SheetAction
            icon={Camera}
            label="Сфотографировать сейчас"
            onClick={() => cameraInputRef.current?.click()}
          />
          <SheetAction
            icon={Images}
            label="Выбрать чек из галереи"
            onClick={() => galleryInputRef.current?.click()}
          />
          <SheetAction
            icon={ImageIcon}
            label="Добавить скриншот"
            onClick={() => galleryInputRef.current?.click()}
          />
        </div>
      </BottomSheet>

      {/* Voice input sheet */}
      <BottomSheet
        open={voiceSheet}
        onClose={closeVoiceSheet}
        title="Голосовой ввод"
      >
        {!recorder.supported ? (
          <div className="pb-2">
            <p className="text-sm text-ink-500">
              Запись звука не поддерживается в этом браузере. Добавьте трату
              вручную.
            </p>
            <button
              onClick={() => {
                closeVoiceSheet();
                setModal("expenseManual");
              }}
              className="btn-secondary mt-3 w-full"
            >
              Добавить вручную
            </button>
          </div>
        ) : (
          (() => {
            const busy =
              recorder.processing || transcribing || parsingVoice;
            const statusText = recorder.recording
              ? "Идёт запись… нажмите, чтобы остановить"
              : recorder.processing
                ? "Обрабатываем запись…"
                : transcribing
                  ? "Распознаём речь…"
                  : parsingVoice
                    ? "Разбираем трату…"
                    : "Нажмите и скажите фразу";
            return (
              <div className="flex flex-col items-center pb-2 text-center">
                <button
                  onClick={() =>
                    recorder.recording ? recorder.stop() : recorder.start()
                  }
                  disabled={busy}
                  className={`grid h-20 w-20 place-items-center rounded-full transition active:scale-95 disabled:opacity-80 ${
                    recorder.recording
                      ? "animate-pulse bg-brand-600 text-white"
                      : "bg-brand-50 text-brand-600"
                  }`}
                  aria-label={
                    recorder.recording ? "Остановить запись" : "Начать запись"
                  }
                >
                  {busy ? (
                    <Loader2 className="h-9 w-9 animate-spin" />
                  ) : (
                    <Mic className="h-9 w-9" />
                  )}
                </button>
                <p className="mt-4 text-sm font-medium text-ink-900">
                  {statusText}
                </p>
                <p className="mt-1 text-xs text-ink-400">
                  Например: «купил кофе за 350» или «такси 500 рублей»
                </p>
                {voiceTranscript && (
                  <p className="mt-3 w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-ink-700">
                    «{voiceTranscript}»
                  </p>
                )}
                {(recorder.error || voiceError) && (
                  <p className="mt-3 text-xs text-zone-red">
                    {recorder.error || voiceError}
                  </p>
                )}
                {(recorder.error || voiceError) && !busy && (
                  <button
                    onClick={() => {
                      closeVoiceSheet();
                      setModal("expenseManual");
                    }}
                    className="btn-secondary mt-3 w-full"
                  >
                    Добавить вручную
                  </button>
                )}
              </div>
            );
          })()
        )}
      </BottomSheet>

      {/* App menu sheet */}
      <BottomSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Меню"
      >
        {store.isGuest && (
          <div className="mb-3 rounded-xl bg-brand-50 p-3">
            <p className="text-sm font-semibold text-ink-900">Вы вошли как гость</p>
            <p className="mt-0.5 text-xs text-ink-500">
              Создайте аккаунт, чтобы не потерять данные и открыть PRO позже.
            </p>
            <Link href="/register" className="btn-primary mt-2 w-full text-xs">
              <UserPlus className="h-3.5 w-3.5" />
              Зарегистрироваться
            </Link>
          </div>
        )}
        {!store.isGuest && store.user && (
          <div className="mb-3 rounded-2xl bg-white px-4 py-3 shadow-neu-sm">
            <p className="truncate text-sm font-semibold text-ink-900">
              {store.user.name}
            </p>
            <p className="truncate text-xs text-ink-500">{store.user.email}</p>
          </div>
        )}
        <div className="space-y-1">
          <MenuItem
            icon={Sparkles}
            label="Отчёт от ИИ"
            href="/report"
            onClick={() => setMenuOpen(false)}
          />
          <MenuItem
            icon={Crown}
            label={store.isPro ? "Управление подпиской" : "Перейти на Pro"}
            badge={store.isPro ? "PRO" : undefined}
            onClick={() => {
              setMenuOpen(false);
              openUpgrade();
            }}
          />
          <MenuItem
            icon={Wallet}
            label="Бюджет и лимиты"
            onClick={() => {
              setMenuOpen(false);
              setModal("settings");
            }}
          />
          <MenuItem
            icon={HelpCircle}
            label="Как пользоваться"
            onClick={() => {
              setMenuOpen(false);
              selectTab("expense");
              setOnboarding(true);
            }}
          />
          <MenuItem icon={Tags} label="Категории" soon />
          <MenuItem
            icon={UserCog}
            label="Настройка аккаунта"
            onClick={() => {
              setMenuOpen(false);
              setModal("account");
            }}
          />
          <MenuItem
            icon={Eraser}
            label="Очистить данные за месяц"
            onClick={() => {
              if (confirm("Удалить все доходы и расходы? Это необратимо.")) {
                store.clearEntries();
                setMenuOpen(false);
              }
            }}
          />
          <MenuItem
            icon={LogOut}
            label="Выйти"
            danger
            onClick={() => {
              setMenuOpen(false);
              store.logout();
            }}
          />
        </div>
      </BottomSheet>

      {/* Full operations history for the selected period */}
      <BottomSheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={`${isExpense ? "Расходы" : "Доходы"} · ${periodTitle(period)}`}
      >
        {(isExpense ? expenseRows : incomeRows).length === 0 ? (
          <p className="text-sm text-ink-500">За этот период операций нет.</p>
        ) : (
          <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
            {isExpense
              ? expenseRows.map((e) => (
                  <ExpenseRow
                    key={e.id}
                    entry={e}
                    onRate={(id, value) =>
                      store.updateExpense(id, { usefulness: value })
                    }
                    onDelete={(id) => store.removeExpense(id)}
                  />
                ))
              : incomeRows.map((e) => (
                  <IncomeRow
                    key={e.id}
                    entry={e}
                    onDelete={(id) => store.removeIncome(id)}
                  />
                ))}
          </ul>
        )}
      </BottomSheet>

      {/* Modals */}
      <Modal
        open={modal === "income"}
        onClose={() => setModal(null)}
        title="Новый доход"
      >
        <IncomeForm
          onSubmit={(entry) => {
            store.addIncome(entry);
            setModal(null);
          }}
        />
      </Modal>

      <Modal
        open={modal === "expenseManual"}
        onClose={() => setModal(null)}
        title="Новый расход"
      >
        <ExpenseForm
          showScanner={false}
          onSubmit={(entry) => {
            store.addExpense(entry);
            setModal(null);
          }}
        />
      </Modal>

      <Modal
        open={modal === "expenseScan"}
        onClose={() => {
          setModal(null);
          setScanResult(null);
        }}
        title="Чек распознан"
      >
        <ExpenseForm
          showScanner={false}
          initialScan={scanResult ?? undefined}
          onSubmit={(entry) => {
            store.addExpense(entry);
            setModal(null);
            setScanResult(null);
          }}
        />
      </Modal>

      <Modal
        open={modal === "settings"}
        onClose={() => setModal(null)}
        title="Бюджет и лимиты"
      >
        <SettingsForm
          initial={store.settings}
          onSubmit={(settings) => {
            store.saveSettings(settings);
            setModal(null);
            setToast("Настройки сохранены");
          }}
        />
      </Modal>

      <Modal
        open={modal === "account"}
        onClose={() => setModal(null)}
        title="Настройка аккаунта"
      >
        <AccountSettings
          name={store.user?.name ?? "Гость"}
          email={store.user?.email}
          isGuest={store.isGuest}
          isPro={store.isPro}
          onManagePlan={() => {
            setModal(null);
            openUpgrade();
          }}
          onLogout={() => {
            setModal(null);
            store.logout();
          }}
        />
      </Modal>

      {/* Subscription / payment flow */}
      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        isPro={store.isPro}
        isGuest={store.isGuest}
        reason={upgradeReason}
        onUpgrade={() => {
          store.upgradeToPro();
          setToast("Подписка Pro активна — спасибо!");
        }}
        onDowngrade={() => {
          store.downgradeToFree();
          setToast("Подписка отменена");
        }}
      />
    </PhoneFrame>
  );
}

/**
 * Read an image file, downscale it (longest side ≤ 1280px) and return raw
 * base64 + mime so the upload to the vision model stays small and fast.
 * Falls back to the original bytes if canvas processing fails.
 */
async function fileToScaledBase64(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error("img failed"));
      im.src = dataUrl;
    });
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no ctx");
    ctx.drawImage(img, 0, 0, w, h);
    const jpeg = canvas.toDataURL("image/jpeg", 0.8);
    return { base64: jpeg.split(",")[1] ?? "", mimeType: "image/jpeg" };
  } catch {
    const comma = dataUrl.indexOf(",");
    return {
      base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
      mimeType: file.type || "image/jpeg",
    };
  }
}

function DailyAllowanceHero({
  allowance,
  onSetup,
}: {
  allowance: DailyAllowance;
  onSetup: () => void;
}) {
  // No income yet → invite the user to set up their budget instead of a number.
  if (!allowance.hasIncome) {
    return (
      <button
        onClick={onSetup}
        className="card flex w-full items-center gap-3 p-5 text-left transition active:scale-[0.99]"
      >
        <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand-600">
          <Wallet className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-900">
            Сколько можно потратить сегодня?
          </span>
          <span className="block text-xs text-ink-500">
            Добавьте доход и настройте бюджет — посчитаем дневной лимит.
          </span>
        </span>
        <ChevronRight className="h-5 w-5 text-ink-400" />
      </button>
    );
  }

  const free = allowance.freeToday;
  const over = free < 0;
  // Tone: green when there's a comfortable cushion, yellow when tight, red over.
  const tone = over
    ? { text: "text-zone-red", bg: "from-zone-red/10 to-zone-red/5", bar: "#ef4444" }
    : free < allowance.dailyLimit * 0.34
      ? {
          text: "text-zone-yellow",
          bg: "from-zone-yellow/15 to-zone-yellow/5",
          bar: "#f59e0b",
        }
      : {
          text: "text-zone-green",
          bg: "from-zone-green/12 to-zone-green/5",
          bar: "#16a34a",
        };

  const pct =
    allowance.dailyLimit > 0
      ? Math.min(
          100,
          Math.max(0, (allowance.spentToday / allowance.dailyLimit) * 100)
        )
      : 0;

  return (
    <div
      className={`card bg-gradient-to-b ${tone.bg} p-5`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-ink-500">
          {over ? "Лимит на сегодня превышен" : "Сегодня свободно"}
        </span>
        <button
          onClick={onSetup}
          className="text-xs font-semibold text-brand-600 hover:text-brand-700"
        >
          Настроить
        </button>
      </div>

      <p className={`mt-1 text-4xl font-bold ${tone.text}`}>
        {over ? "−" : ""}
        {formatMoney(Math.abs(Math.round(free)))}
      </p>

      <p className="mt-1 text-xs text-ink-500">
        {over
          ? `Вы потратили на ${formatMoney(
              Math.abs(Math.round(free))
            )} больше дневного лимита.`
          : `из ${formatMoney(Math.round(allowance.dailyLimit))} на день`}
      </p>

      {/* Today's spend progress vs daily limit */}
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/70">
        <span
          className="block h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: tone.bar }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-ink-500">
        <span>
          Потрачено сегодня:{" "}
          <span className="font-semibold text-ink-700">
            {formatMoney(Math.round(allowance.spentToday))}
          </span>
        </span>
        <span>
          {allowance.daysLeft} дн. до зарплаты
        </span>
      </div>
    </div>
  );
}

const TabButton = forwardRef<
  HTMLButtonElement,
  {
    active: boolean;
    onClick: () => void;
    label: string;
    value: string;
    tone: "good" | "bad";
  }
>(function TabButton({ active, onClick, label, value, tone }, ref) {
  return (
    <button
      ref={ref}
      onClick={onClick}
      className={`rounded-xl px-3 py-2 text-center transition ${
        active ? "bg-white shadow-neu-sm" : "text-ink-500"
      }`}
    >
      <span className="block text-xs font-medium text-ink-500">{label}</span>
      <span
        className={`block text-sm font-bold ${
          active
            ? tone === "good"
              ? "text-zone-green"
              : "text-zone-red"
            : "text-ink-700"
        }`}
      >
        {value}
      </span>
    </button>
  );
});

function LegendRow({
  emoji,
  label,
  color,
  amount,
  percent,
}: {
  emoji: string;
  label: string;
  color: string;
  amount: number;
  percent: number;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="flex items-center gap-1.5 text-ink-700">
          <span>{emoji}</span>
          {label}
        </span>
        <span className="font-medium text-ink-900">
          {formatMoney(amount)} · {Math.round(percent * 100)}%
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100 shadow-neu-inset">
        <span
          className="block h-full rounded-full"
          style={{ width: `${Math.max(percent * 100, 3)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function ExpenseRow({
  entry,
  onRate,
  onDelete,
}: {
  entry: ExpenseEntry;
  onRate: (id: string, value: Usefulness) => void;
  onDelete: (id: string) => void;
}) {
  const cat = getCategory(entry.category);
  const mark = entry.usefulness ? getUsefulness(entry.usefulness) : null;
  return (
    <li className="group py-2.5">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-base shadow-neu-xs">
          {cat.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-ink-900">
            {entry.title}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-ink-400">
            {cat.label}
            {mark && (
              <span className="inline-flex items-center gap-0.5">
                · {mark.emoji} {mark.label}
              </span>
            )}
          </div>
        </div>
        <span className="text-sm font-semibold text-ink-700">
          −{formatMoney(entry.amount)}
        </span>
        <DeleteBtn onClick={() => onDelete(entry.id)} />
      </div>
      {!entry.usefulness && (
        <div className="mt-2 flex flex-wrap gap-1.5 pl-12">
          {USEFULNESS_OPTIONS.map((o) => (
            <button
              key={o.id}
              onClick={() => onRate(entry.id, o.id)}
              className="chip border border-slate-200 bg-white text-[11px] text-ink-500 hover:bg-slate-50"
              title={o.label}
            >
              {o.emoji} {o.label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function IncomeRow({
  entry,
  onDelete,
}: {
  entry: IncomeEntry;
  onDelete: (id: string) => void;
}) {
  const cat = getIncomeCategory(entry.category);
  return (
    <li className="group flex items-center gap-3 py-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-zone-greenbg text-base">
        {cat.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-ink-900">
          {entry.source?.trim() || cat.label}
        </div>
        <div className="text-xs text-ink-400">{cat.label}</div>
      </div>
      <span className="text-sm font-semibold text-zone-green">
        +{formatMoney(entry.amount)}
      </span>
      <DeleteBtn onClick={() => onDelete(entry.id)} />
    </li>
  );
}

function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-300 transition hover:bg-zone-redbg hover:text-zone-red"
      aria-label="Удалить"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

function FabAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Mic;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="grid h-12 w-12 shrink-0 animate-pop place-items-center rounded-full bg-white text-brand-600 shadow-float ring-1 ring-white/70 transition-all duration-150 ease-out hover:bg-brand-50 hover:text-brand-700 active:scale-90"
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

function SheetAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Camera;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:bg-slate-50 active:scale-[0.99]"
    >
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
        <Icon className="h-5 w-5" />
      </span>
      <span className="text-sm font-semibold text-ink-900">{label}</span>
    </button>
  );
}

/**
 * Account screen behind the "Настройка аккаунта" menu item. Kept intentionally
 * lightweight: it surfaces who you're signed in as, your plan, and the safe
 * defaults (region / language), plus the actions that actually belong here —
 * upgrade/manage plan, register (for guests) and sign out.
 */
function AccountSettings({
  name,
  email,
  isGuest,
  isPro,
  onManagePlan,
  onLogout,
}: {
  name: string;
  email?: string;
  isGuest: boolean;
  isPro: boolean;
  onManagePlan: () => void;
  onLogout: () => void;
}) {
  const initial = (name || "Г").trim().charAt(0).toUpperCase();
  return (
    <div className="space-y-4">
      {/* Identity */}
      <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-neu-sm">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-lg font-bold text-white">
          {initial}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink-900">{name}</p>
          <p className="flex items-center gap-1 truncate text-xs text-ink-500">
            <Mail className="h-3.5 w-3.5 shrink-0" />
            {email ?? "Гостевой вход — без email"}
          </p>
        </div>
      </div>

      {/* Plan */}
      <button
        onClick={onManagePlan}
        className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-neu-sm transition active:shadow-neu-press"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand-600 shadow-neu-xs">
          <Crown className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-ink-900">Тариф</span>
          <span className="block text-xs text-ink-500">
            {isPro ? "Pro · безлимит" : "Free · базовые возможности"}
          </span>
        </span>
        <span className="chip bg-brand-50 text-[11px] font-semibold text-brand-700">
          {isPro ? "Управлять" : "Перейти на Pro"}
        </span>
      </button>

      {/* Safe defaults (read-only for now) */}
      <div className="space-y-1 rounded-2xl bg-white px-2 py-1 shadow-neu-sm">
        <InfoRow icon={Wallet} label="Валюта" value="Рубль (₽)" />
        <InfoRow icon={Globe} label="Язык" value="Русский" />
        <InfoRow
          icon={ShieldCheck}
          label="Тип аккаунта"
          value={isGuest ? "Гостевой" : "С регистрацией"}
        />
      </div>

      {isGuest && (
        <Link href="/register" className="btn-primary w-full">
          <UserPlus className="h-4 w-4" />
          Создать постоянный аккаунт
        </Link>
      )}

      <button onClick={onLogout} className="btn-secondary w-full text-zone-red">
        <LogOut className="h-4 w-4" />
        Выйти
      </button>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Settings;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 px-2 py-2">
      <Icon className="h-4 w-4 shrink-0 text-ink-400" />
      <span className="flex-1 text-sm text-ink-700">{label}</span>
      <span className="text-sm font-medium text-ink-900">{value}</span>
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  href,
  onClick,
  soon,
  danger,
  badge,
}: {
  icon: typeof Settings;
  label: string;
  href?: string;
  onClick?: () => void;
  soon?: boolean;
  danger?: boolean;
  badge?: string;
}) {
  const inner = (
    <>
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white shadow-neu-xs ${
          danger ? "text-zone-red" : "text-brand-600"
        } ${soon ? "opacity-60" : ""}`}
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span
        className={`flex-1 text-sm font-medium ${
          danger ? "text-zone-red" : "text-ink-900"
        }`}
      >
        {label}
      </span>
      {badge && (
        <span className="chip bg-gradient-to-r from-amber-400 to-brand-600 text-[10px] font-bold text-white">
          {badge}
        </span>
      )}
      {soon && (
        <span className="chip bg-slate-100/80 text-[10px] text-ink-400 shadow-neu-inset">Скоро</span>
      )}
    </>
  );
  const cls =
    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50";

  if (href) {
    return (
      <Link href={href} onClick={onClick} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      onClick={soon ? undefined : onClick}
      disabled={soon}
      className={`${cls} disabled:cursor-default disabled:opacity-70`}
    >
      {inner}
    </button>
  );
}
