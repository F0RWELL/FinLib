import { NextResponse } from "next/server";
import type { ReportRequest } from "@/ai/aiProvider";
import { MockAiProvider } from "@/ai/mockAiProvider";
import { resolveProvider } from "@/ai/resolveProvider";
import { getRequestUser } from "@/lib/serverAuth";

export const runtime = "nodejs";

function isValidRequest(body: unknown): body is ReportRequest {
  if (!body || typeof body !== "object") return false;
  const b = body as Record<string, unknown>;
  return typeof b.summary === "object" && b.summary !== null;
}

export async function POST(request: Request) {
  if (!(await getRequestUser(request))) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  if (!isValidRequest(body)) {
    return NextResponse.json(
      { error: "Нужно передать финансовую сводку" },
      { status: 400 }
    );
  }

  const { provider, configured } = resolveProvider();

  try {
    const result = await provider.buildReport(body);
    return NextResponse.json(result);
  } catch (err) {
    if (configured) {
      const mock = new MockAiProvider();
      const fallback = await mock.buildReport(body);
      return NextResponse.json({
        ...fallback,
        note: "Модель временно недоступна, отчёт сформирован в демо-режиме.",
      });
    }
    console.error("report build failed:", err);
    return NextResponse.json(
      { error: "Не удалось сформировать отчёт. Попробуйте позже." },
      { status: 500 }
    );
  }
}
