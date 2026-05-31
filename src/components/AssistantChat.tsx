"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Bot,
  Send,
  X,
  Loader2,
  Plus,
  Mic,
  Camera,
  Wallet,
  Crown,
  Sparkles,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import type { AssistantTurn } from "@/ai/aiProvider";
import type {
  FinanceSummary,
  Settings,
  DailyAllowance,
  FinancialHealth,
} from "@/types/finance";
import { aiFetch } from "@/lib/aiFetch";
import { useBackDismiss } from "@/lib/useBackDismiss";
import { stripMarkdown } from "@/lib/formatters";
import type {
  AssistantAction,
  AssistantActionId,
} from "@/lib/assistantActions";

/** Assistant messages may carry quick-action chips that navigate the app. */
type ChatMessage = AssistantTurn & { actions?: AssistantAction[] };

/** Icon for each action chip (client-only; labels live in the shared catalog). */
const ACTION_ICONS: Record<AssistantActionId, LucideIcon> = {
  add_expense: Plus,
  add_expense_voice: Mic,
  add_expense_scan: Camera,
  add_income: Plus,
  open_report: Sparkles,
  open_budget: Wallet,
  open_pro: Crown,
  show_expenses: ArrowUpRight,
  show_income: ArrowUpRight,
};

/** Imperative API so other screens can push a report into the chat. */
export interface AssistantChatHandle {
  /** Open the chat and seed it with an assistant message (e.g. a fresh report). */
  openWithMessage: (content: string) => void;
  /** Just open the chat (e.g. from the top-center header trigger). */
  open: () => void;
}

/**
 * Floating "ИИ-помощник" chat. The round launcher sits bottom-left and is
 * dropped into every screen (доходы, расходы, отчёт) so help is always one tap
 * away. Questions go to /api/ai/chat (Qwen) together with the current finance
 * summary, so answers are grounded in the user's own numbers. The system prompt
 * keeps the assistant in a safe, recommendation-only register.
 */

const GREETING =
  "Здравствуйте! Я ваш ИИ-помощник. Спросите про ваши траты и доходы, как начать откладывать — или как пользоваться приложением. Отвечу простыми словами.";

const SUGGESTIONS = [
  "На чём я могу сэкономить?",
  "Сколько у меня уходит на кафе?",
  "Как мне начать откладывать?",
  "Как пользоваться приложением?",
];

export interface AssistantChatProps {
  summary: FinanceSummary;
  settings?: Settings;
  allowance?: DailyAllowance;
  /** Deterministic «финансовый светофор» verdict, grounds the assistant. */
  health?: FinancialHealth;
  /** Pro users have no chat quota. Defaults keep the component usable standalone. */
  isPro?: boolean;
  /** Remaining free chat messages today (Infinity for Pro). */
  chatRemaining?: number;
  /** Called after a successful answer so the daily counter ticks up. */
  onUseChat?: () => void;
  /** Open the paywall with the given reason when the free quota is spent. */
  onRequestUpgrade?: (reason: string) => void;
  /**
   * Hide the built-in round launcher. Used when the host screen provides its
   * own trigger (e.g. the top-center header button on the dashboard).
   */
  hideLauncher?: boolean;
  /**
   * Handle a quick-action chip the assistant offered (e.g. "Добавить расход").
   * The host navigates the user to the matching screen. When omitted, chips
   * are not rendered.
   */
  onAction?: (id: AssistantActionId) => void;
}

export const AssistantChat = forwardRef<
  AssistantChatHandle,
  AssistantChatProps
>(function AssistantChat(
  {
    summary,
    settings,
    allowance,
    health,
    isPro = true,
    chatRemaining = Infinity,
    onUseChat,
    onRequestUpgrade,
    hideLauncher = false,
    onAction,
  },
  ref
) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Let other screens drop a report (or any message) into the chat and open it.
  useImperativeHandle(ref, () => ({
    openWithMessage(content: string) {
      setMessages((m) => [...m, { role: "assistant", content }]);
      setError("");
      setOpen(true);
    },
    open() {
      setError("");
      setOpen(true);
    },
  }));

  // Hardware/gesture Back closes the chat instead of leaving the page.
  useBackDismiss(open, () => setOpen(false));

  // Keep the conversation pinned to the newest message.
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;

    // Free-tier daily quota: block & invite to Pro once exhausted.
    if (!isPro && chatRemaining <= 0) {
      onRequestUpgrade?.(
        "Вы использовали бесплатные сообщения с ИИ-помощником на сегодня. Оформите Pro для безлимитного общения."
      );
      return;
    }

    const nextHistory: AssistantTurn[] = [
      ...messages,
      { role: "user", content: question },
    ];
    setMessages(nextHistory);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const res = await aiFetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory,
          summary,
          settings,
          allowance,
          health,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        actions?: AssistantAction[];
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error ?? "empty");
      }
      setMessages((m) => [
        ...m,
        { role: "assistant", content: data.reply!, actions: data.actions },
      ]);
      onUseChat?.();
    } catch {
      setError("Не удалось получить ответ. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Launcher — bottom-left, on every screen (hidden when the host
          screen supplies its own trigger, e.g. the top-center header). */}
      {!hideLauncher && (
        <button
          onClick={() => setOpen(true)}
          className="absolute bottom-6 left-5 z-20 grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white shadow-lg ring-4 ring-brand-600/15 transition active:scale-95"
          aria-label="ИИ-помощник"
        >
          <Bot className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div className="absolute inset-0 z-50 flex items-end">
          <div
            className="absolute inset-0 animate-fade-in bg-ink-900/40 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 flex h-[82%] w-full animate-slide-up flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl">
            {/* Header */}
            <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-3.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-brand-600 shadow-neu-sm">
                <Bot className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink-900">ИИ-помощник</p>
                <p className="text-xs text-ink-400">
                  Помогаю разобраться в ваших финансах
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg bg-white text-ink-400 shadow-neu-xs transition active:shadow-neu-press"
                aria-label="Закрыть"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
            >
              <Bubble role="assistant" text={GREETING} />

              {messages.length === 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="rounded-full bg-white px-3 py-1.5 text-xs text-ink-600 shadow-neu-xs transition hover:text-brand-700 active:scale-95 active:shadow-neu-press"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((m, i) => (
                <div key={i} className="space-y-2">
                  <Bubble role={m.role} text={m.content} />
                  {m.role === "assistant" &&
                    onAction &&
                    m.actions &&
                    m.actions.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.actions.map((a) => {
                          const Icon = ACTION_ICONS[a.id];
                          return (
                            <button
                              key={a.id}
                              onClick={() => {
                                setOpen(false);
                                onAction(a.id);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-600/15 transition hover:bg-brand-100 active:scale-95"
                            >
                              {Icon && <Icon className="h-3.5 w-3.5" />}
                              {a.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-sm text-ink-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Думаю…
                </div>
              )}

              {error && <p className="text-xs text-zone-red">{error}</p>}
            </div>

            {/* Free-tier quota hint / paywall */}
            {!isPro && (
              <div className="shrink-0 px-4">
                {chatRemaining <= 0 ? (
                  <button
                    onClick={() =>
                      onRequestUpgrade?.(
                        "Вы использовали бесплатные сообщения с ИИ-помощником на сегодня. Оформите Pro для безлимитного общения."
                      )
                    }
                    className="w-full rounded-xl bg-brand-50 px-3 py-2 text-center text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                  >
                    Лимит бесплатных сообщений на сегодня исчерпан · Открыть Pro
                  </button>
                ) : (
                  <p className="text-center text-[11px] text-ink-400">
                    Осталось бесплатных сообщений сегодня: {chatRemaining}
                  </p>
                )}
              </div>
            )}

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex shrink-0 items-end gap-2 border-t border-slate-100 px-3 py-3"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Спросите про ваши финансы…"
                className="min-w-0 flex-1 rounded-2xl bg-white px-4 py-2.5 text-sm text-ink-900 shadow-neu-inset outline-none placeholder:text-ink-400 focus:ring-2 focus:ring-brand-200"
              />
              <button
                type="submit"
                disabled={!input.trim() || loading || (!isPro && chatRemaining <= 0)}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-glow transition active:scale-95 active:shadow-glow-press disabled:opacity-40 disabled:shadow-none"
                aria-label="Отправить"
              >
                <Send className="h-5 w-5" />
              </button>
            </form>

            <p className="shrink-0 px-4 pb-3 text-center text-[10px] leading-tight text-ink-400">
              Это не индивидуальная финансовая консультация. Ответы носят
              рекомендательный характер.
            </p>
          </div>
        </div>
      )}
    </>
  );
});

function Bubble({ role, text }: { role: AssistantTurn["role"]; text: string }) {
  const isUser = role === "user";
  // Assistant replies are cleaned of any stray Markdown so no raw ** show up.
  const display = isUser ? text : stripMarkdown(text);
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[82%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "rounded-br-md bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-soft"
            : "rounded-bl-md bg-white text-ink-800 shadow-neu-sm"
        }`}
      >
        {display}
      </div>
    </div>
  );
}
