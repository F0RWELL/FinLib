import { NextResponse } from "next/server";
import { MockAiProvider } from "@/ai/mockAiProvider";
import { resolveProvider } from "@/ai/resolveProvider";
import {
  summaryToText,
  budgetToText,
  healthToText,
  type AssistantTurn,
} from "@/ai/aiProvider";
import { extractAssistantActions } from "@/lib/assistantActions";
import type {
  FinanceSummary,
  Settings,
  DailyAllowance,
  FinancialHealth,
} from "@/types/finance";
import { getRequestUser } from "@/lib/serverAuth";

export const runtime = "nodejs";

/** Keep the request small and bound the cost: last N turns, capped length. */
const MAX_TURNS = 12;
const MAX_LEN = 2000;

/**
 * Free-form AI assistant chat about the user's finances. The client sends the
 * running conversation plus the current finance summary; we prepend a strict
 * system prompt (no directive advice, no specific investments) and return the
 * reply. Falls back to the offline mock so the chat never hard-fails.
 */
export async function POST(request: Request) {
  if (!(await getRequestUser(request))) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  let history: AssistantTurn[] = [];
  let summary: FinanceSummary | null = null;
  let settings: Settings | null = null;
  let allowance: DailyAllowance | null = null;
  let health: FinancialHealth | null = null;
  try {
    const body = (await request.json()) as {
      messages?: unknown;
      summary?: unknown;
      settings?: unknown;
      allowance?: unknown;
      health?: unknown;
    };
    if (Array.isArray(body.messages)) {
      history = body.messages
        .filter(
          (m): m is AssistantTurn =>
            !!m &&
            typeof (m as AssistantTurn).content === "string" &&
            ((m as AssistantTurn).role === "user" ||
              (m as AssistantTurn).role === "assistant")
        )
        .slice(-MAX_TURNS)
        .map((m) => ({
          role: m.role,
          content: m.content.slice(0, MAX_LEN),
        }));
    }
    summary = (body.summary as FinanceSummary) ?? null;
    settings = (body.settings as Settings) ?? null;
    allowance = (body.allowance as DailyAllowance) ?? null;
    health = (body.health as FinancialHealth) ?? null;
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  if (history.length === 0 || history[history.length - 1].role !== "user") {
    return NextResponse.json(
      { error: "Нет вопроса для ответа" },
      { status: 400 }
    );
  }

  const context =
    (summary
      ? summaryToText(summary)
      : "Сводка не передана — данных о финансах пользователя пока нет.") +
    (health ? "\n\n" + healthToText(health) : "") +
    "\n\n" +
    budgetToText(settings, allowance);

  const { provider, configured } = resolveProvider();

  try {
    const raw = await provider.chat(history, context);
    // Split off any trailing `ACTIONS:` line into structured navigation chips.
    const { reply, actions } = extractAssistantActions(raw);
    return NextResponse.json({ reply, actions, isMock: !configured });
  } catch {
    // Degrade to the offline assistant so the chat never hard-fails.
    const reply = await new MockAiProvider().chat();
    return NextResponse.json({
      reply,
      isMock: true,
      note: configured ? "Модель недоступна, ответ из демо-режима." : undefined,
    });
  }
}
