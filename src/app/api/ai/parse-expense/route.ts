import { NextResponse } from "next/server";
import { MockAiProvider } from "@/ai/mockAiProvider";
import { resolveProvider } from "@/ai/resolveProvider";
import { getRequestUser } from "@/lib/serverAuth";

export const runtime = "nodejs";

/**
 * Parse a free-form phrase ("купил кофе за 350") into a structured expense.
 * Voice input is transcribed server-side first (/api/ai/transcribe); this route
 * receives only the recognised text. Falls back to the offline rule-based
 * parser when no model is configured or it fails.
 */
export async function POST(request: Request) {
  if (!(await getRequestUser(request))) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  let text = "";
  try {
    const body = (await request.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  if (!text) {
    return NextResponse.json(
      { error: "Пустая фраза для распознавания" },
      { status: 400 }
    );
  }

  const { provider, configured } = resolveProvider();

  try {
    const result = await provider.parseExpense(text);
    return NextResponse.json(result);
  } catch {
    // Degrade to the offline parser so voice input never hard-fails.
    const fallback = await new MockAiProvider().parseExpense(text);
    return NextResponse.json({
      ...fallback,
      note: configured
        ? "Модель недоступна, распознано офлайн-парсером."
        : undefined,
    });
  }
}
