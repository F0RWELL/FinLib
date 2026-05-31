import type { AiProvider } from "./aiProvider";
import { MockAiProvider } from "./mockAiProvider";
import { QwenProvider, getQwenConfig } from "./qwenProvider";
import { GeminiProvider, getGeminiConfig } from "./geminiProvider";
import { YandexGptProvider, getYandexConfig } from "./yandexGptProvider";

/**
 * Pick the best available AI provider based on configured env keys.
 * Order: Qwen (free quota, RU-friendly, has vision) → Gemini → YandexGPT →
 * offline Mock. `configured` is true when a real model is in use (so callers
 * can gracefully degrade to the mock on runtime failure).
 */
export function resolveProvider(): {
  provider: AiProvider;
  configured: boolean;
} {
  const qwen = getQwenConfig();
  if (qwen) return { provider: new QwenProvider(qwen), configured: true };

  const gemini = getGeminiConfig();
  if (gemini) return { provider: new GeminiProvider(gemini), configured: true };

  const yandex = getYandexConfig();
  if (yandex)
    return { provider: new YandexGptProvider(yandex), configured: true };

  return { provider: new MockAiProvider(), configured: false };
}
