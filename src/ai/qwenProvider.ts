import {
  type AiProvider,
  type AssistantTurn,
  type ParsedExpense,
  type ReceiptScanResponse,
  type ReportRequest,
  type ReportResponse,
  REPORT_SYSTEM_PROMPT,
  PARSE_SYSTEM_PROMPT,
  RECEIPT_SCAN_SYSTEM_PROMPT,
  ASSISTANT_SYSTEM_PROMPT,
  coerceParsedExpense,
  coerceReceiptScan,
  reportUserContent,
} from "./aiProvider";

interface QwenConfig {
  apiKey: string;
  baseUrl: string;
  /** Text model for report + expense parsing. */
  textModel: string;
  /** Vision model for receipt photos. */
  visionModel: string;
  /** ASR model for speech-to-text (voice expense input). */
  asrModel: string;
}

/**
 * Read Qwen (Alibaba Model Studio / DashScope) config from env. Works in RU
 * without a VPN; the free trial quota needs no billing card. Returns null when
 * the key is missing → caller falls back to the next provider / offline mock.
 *
 * Uses the OpenAI-compatible endpoint, so requests look like normal chat
 * completions. Default base URL is the Singapore region (reachable from RU).
 */
export function getQwenConfig(): QwenConfig | null {
  const apiKey = process.env.QWEN_API_KEY || process.env.DASHSCOPE_API_KEY;
  if (!apiKey) return null;
  const baseUrl =
    process.env.QWEN_BASE_URL ||
    "https://dashscope-intl.aliyuncs.com/compatible-mode/v1";
  const textModel = process.env.QWEN_TEXT_MODEL || "qwen-plus";
  const visionModel = process.env.QWEN_VISION_MODEL || "qwen-vl-max";
  const asrModel = process.env.QWEN_ASR_MODEL || "qwen3-asr-flash";
  return { apiKey, baseUrl, textModel, visionModel, asrModel };
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content:
    | string
    | Array<
        | { type: "text"; text: string }
        | { type: "image_url"; image_url: { url: string } }
      >;
}

interface ChatResponse {
  choices?: { message?: { content?: string } }[];
}

export class QwenProvider implements AiProvider {
  readonly name = "qwen";
  private config: QwenConfig;

  constructor(config: QwenConfig) {
    this.config = config;
  }

  /** POST chat messages to the OpenAI-compatible endpoint, return the text. */
  private async complete(
    model: string,
    messages: ChatMessage[],
    opts: { temperature?: number; maxTokens?: number } = {}
  ): Promise<string> {
    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: opts.temperature ?? 0.3,
        max_tokens: opts.maxTokens ?? 800,
      }),
    });

    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`Qwen ${res.status}: ${t.slice(0, 300)}`);
    }

    const data = (await res.json()) as ChatResponse;
    const text = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) throw new Error("Qwen вернул пустой ответ");
    return text;
  }

  async buildReport(req: ReportRequest): Promise<ReportResponse> {
    const report = await this.complete(
      this.config.textModel,
      [
        { role: "system", content: REPORT_SYSTEM_PROMPT },
        {
          role: "user",
          content: reportUserContent(req),
        },
      ],
      { temperature: 0.4, maxTokens: 800 }
    );
    return { report, isMock: false };
  }

  async parseExpense(text: string): Promise<ParsedExpense> {
    const raw = await this.complete(
      this.config.textModel,
      [
        { role: "system", content: PARSE_SYSTEM_PROMPT },
        { role: "user", content: text },
      ],
      { temperature: 0, maxTokens: 200 }
    );
    return coerceParsedExpense(raw);
  }

  async chat(history: AssistantTurn[], context: string): Promise<string> {
    const messages: ChatMessage[] = [
      {
        role: "system",
        content:
          ASSISTANT_SYSTEM_PROMPT +
          "\n\nТекущая сводка пользователя (опирайся на эти цифры, когда вопрос про его финансы):\n" +
          context,
      },
      ...history.map((m) => ({ role: m.role, content: m.content })),
    ];
    return this.complete(this.config.textModel, messages, {
      temperature: 0.5,
      maxTokens: 600,
    });
  }

  async transcribe(audioBase64: string, mimeType: string): Promise<string> {
    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.asrModel,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "input_audio",
                input_audio: { data: `data:${mimeType};base64,${audioBase64}` },
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`Qwen ASR ${res.status}: ${t.slice(0, 300)}`);
    }

    const data = (await res.json()) as ChatResponse;
    return data.choices?.[0]?.message?.content?.trim() ?? "";
  }

  async scanReceipt(
    imageBase64: string,
    mimeType: string
  ): Promise<ReceiptScanResponse> {
    const raw = await this.complete(
      this.config.visionModel,
      [
        { role: "system", content: RECEIPT_SCAN_SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Распознай этот чек и разложи покупки по категориям.",
            },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${imageBase64}` },
            },
          ],
        },
      ],
      { temperature: 0, maxTokens: 1200 }
    );
    return coerceReceiptScan(raw);
  }
}
