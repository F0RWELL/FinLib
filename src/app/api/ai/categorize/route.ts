import { NextResponse } from "next/server";
import { MockAiProvider, scanReceiptMock } from "@/ai/mockAiProvider";
import { resolveProvider } from "@/ai/resolveProvider";
import { getRequestUser } from "@/lib/serverAuth";

export const runtime = "nodejs";

// Cap the inbound photo so nobody can push a giant blob through the vision
// model on our key. base64 inflates ~33%, so ~12MB string ≈ a 9MB photo.
const MAX_IMAGE_CHARS = 12_000_000;

/**
 * Receipt scanner endpoint. The browser sends the photo (base64, no data-URL
 * prefix) here so the vision model is called server-side and the key never
 * reaches the client. Falls back to the offline demo basket when no model is
 * configured or the call fails.
 */
export async function POST(request: Request) {
  if (!(await getRequestUser(request))) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  let image = "";
  let mimeType = "image/jpeg";
  try {
    const body = (await request.json()) as {
      image?: unknown;
      mimeType?: unknown;
    };
    if (typeof body.image === "string") image = body.image;
    if (image.length > MAX_IMAGE_CHARS) {
      return NextResponse.json({ error: "Файл слишком большой" }, { status: 413 });
    }
    if (typeof body.mimeType === "string" && body.mimeType) {
      mimeType = body.mimeType;
    }
  } catch {
    // body is optional — fall through to the demo scanner
  }

  const { provider, configured } = resolveProvider();

  // No image (or no real model) → believable demo basket so the flow is shown.
  if (!image || !configured) {
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json(scanReceiptMock());
  }

  try {
    const result = await provider.scanReceipt(image, mimeType);
    return NextResponse.json(result);
  } catch {
    // Degrade to the offline scanner so the camera flow never hard-fails.
    const fallback = await new MockAiProvider().scanReceipt();
    return NextResponse.json({
      ...fallback,
      note: "Не удалось распознать фото, показан демо-чек.",
    });
  }
}
