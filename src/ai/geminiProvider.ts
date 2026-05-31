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

interface GeminiConfig {
  apiKey: string;
  model: string;
}

/**
 * Read Gemini config from env. Free API key (no billing card required) from
 * Google AI Studio. Returns null when the key is missing → caller falls back
 * to the offline mock provider.
 */
export function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  return { apiKey, model };
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

export class GeminiProvider implements AiProvider {
  readonly name = "gemini";
  private config: GeminiConfig;

  constructor(config: GeminiConfig) {
    this.config = config;
  }

  private endpoint(): string {
    return `https://generativelanguage.googleapis.com/v1beta/models/${this.config.model}:generateContent?key=${this.config.apiKey}`;
  }

  /** POST a request body to the model and return the joined text answer. */
  private async raw(body: unknown): Promise<string> {
    const res = await fetch(this.endpoint(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`Gemini ${res.status}: ${t.slice(0, 300)}`);
    }

    const data = (await res.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) throw new Error("Gemini вернул пустой ответ");
    return text;
  }

  private async generate(
    systemPrompt: string,
    userText: string,
    opts: { json?: boolean; temperature?: number } = {}
  ): Promise<string> {
    return this.raw({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userText }] }],
      generationConfig: {
        temperature: opts.temperature ?? 0.3,
        ...(opts.json ? { responseMimeType: "application/json" } : {}),
      },
    });
  }

  async buildReport(req: ReportRequest): Promise<ReportResponse> {
    const report = await this.generate(
      REPORT_SYSTEM_PROMPT,
      reportUserContent(req),
      { temperature: 0.4 }
    );
    return { report, isMock: false };
  }

  async parseExpense(text: string): Promise<ParsedExpense> {
    const raw = await this.generate(PARSE_SYSTEM_PROMPT, text, {
      json: true,
      temperature: 0,
    });
    return coerceParsedExpense(raw);
  }

  async scanReceipt(
    imageBase64: string,
    mimeType: string
  ): Promise<ReceiptScanResponse> {
    const raw = await this.raw({
      systemInstruction: { parts: [{ text: RECEIPT_SCAN_SYSTEM_PROMPT }] },
      contents: [
        {
          role: "user",
          parts: [
            { text: "Распознай этот чек и разложи покупки по категориям." },
            { inlineData: { mimeType, data: imageBase64 } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    });
    return coerceReceiptScan(raw);
  }

  async transcribe(): Promise<string> {
    // Speech-to-text is handled by the Qwen provider; Gemini stays text/vision only here.
    throw new Error("Gemini не настроен для распознавания речи");
  }

  async chat(history: AssistantTurn[], context: string): Promise<string> {
    const lastUser =
      [...history].reverse().find((m) => m.role === "user")?.content ?? "";
    const transcript = history
      .map((m) => `${m.role === "user" ? "Пользователь" : "Помощник"}: ${m.content}`)
      .join("\n");
    return this.generate(
      ASSISTANT_SYSTEM_PROMPT +
        "\n\nТекущая сводка пользователя:\n" +
        context,
      `История диалога:\n${transcript}\n\nОтветь на последний вопрос пользователя: ${lastUser}`,
      { temperature: 0.5 }
    );
  }
}
