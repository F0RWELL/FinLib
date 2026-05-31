import { NextResponse } from "next/server";
import { resolveProvider } from "@/ai/resolveProvider";
import { getRequestUser } from "@/lib/serverAuth";

export const runtime = "nodejs";

// Audio can be large once base64-encoded; allow a roomier body for ~30s clips.
export const maxDuration = 60;

// Reject oversized clips before they ever reach the ASR model on our key.
const MAX_AUDIO_CHARS = 15_000_000;

/**
 * Server-side speech-to-text. The browser records audio (MediaRecorder, works
 * in every browser including Opera) and sends it here as base64; we forward it
 * to the AI provider's ASR model (Qwen). Returns the recognised text, which the
 * client then feeds into /api/ai/parse-expense. The AI key never reaches the
 * client. Returns an error (not a mock) when no ASR-capable model is configured.
 */
export async function POST(request: Request) {
  if (!(await getRequestUser(request))) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  let audio = "";
  let mimeType = "audio/wav";
  try {
    const body = (await request.json()) as {
      audio?: unknown;
      mimeType?: unknown;
    };
    audio = typeof body.audio === "string" ? body.audio : "";
    if (typeof body.mimeType === "string" && body.mimeType) {
      mimeType = body.mimeType;
    }
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  if (!audio) {
    return NextResponse.json(
      { error: "Пустая аудиозапись" },
      { status: 400 }
    );
  }

  if (audio.length > MAX_AUDIO_CHARS) {
    return NextResponse.json(
      { error: "Запись слишком длинная" },
      { status: 413 }
    );
  }

  const { provider, configured } = resolveProvider();

  if (!configured) {
    return NextResponse.json(
      {
        error:
          "Распознавание речи недоступно без AI-модели. Введите трату текстом.",
      },
      { status: 503 }
    );
  }

  try {
    const text = await provider.transcribe(audio, mimeType);
    if (!text.trim()) {
      return NextResponse.json(
        { error: "Не удалось разобрать речь, попробуйте ещё раз" },
        { status: 422 }
      );
    }
    return NextResponse.json({ text: text.trim() });
  } catch (e) {
    // Log the real reason server-side; don't leak provider internals to the client.
    console.error("transcribe failed:", e);
    return NextResponse.json(
      { error: "Не удалось распознать речь, попробуйте ещё раз" },
      { status: 502 }
    );
  }
}
