import {
  type AiProvider,
  type AssistantTurn,
  type ParsedExpense,
  type ReceiptScanResponse,
  type ReportRequest,
  type ReportResponse,
  REPORT_SYSTEM_PROMPT,
  PARSE_SYSTEM_PROMPT,
  ASSISTANT_SYSTEM_PROMPT,
  coerceParsedExpense,
  reportUserContent,
} from "./aiProvider";

interface YandexConfig {
  apiKey: string;
  folderId: string;
  modelUri: string;
}

const ENDPOINT =
  "https://llm.api.cloud.yandex.net/foundationModels/v1/completion";

/** Read config from env; returns null when credentials are missing. */
export function getYandexConfig(): YandexConfig | null {
  const apiKey = process.env.YANDEX_API_KEY;
  const folderId = process.env.YANDEX_FOLDER_ID;
  if (!apiKey || !folderId) return null;

  const modelUri =
    process.env.YANDEX_GPT_MODEL_URI ||
    `gpt://${folderId}/yandexgpt-lite/latest`;

  return { apiKey, folderId, modelUri };
}

export class YandexGptProvider implements AiProvider {
  readonly name = "yandexgpt";
  private config: YandexConfig;

  constructor(config: YandexConfig) {
    this.config = config;
  }

  async buildReport(req: ReportRequest): Promise<ReportResponse> {
    const messages = [
      { role: "system", text: REPORT_SYSTEM_PROMPT },
      {
        role: "user",
        text: reportUserContent(req),
      },
    ];

    const body = {
      modelUri: this.config.modelUri,
      completionOptions: {
        stream: false,
        temperature: 0.3,
        maxTokens: "800",
      },
      messages,
    };

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Api-Key ${this.config.apiKey}`,
        "x-folder-id": this.config.folderId,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`YandexGPT ${res.status}: ${text.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      result?: { alternatives?: { message?: { text?: string } }[] };
    };

    const report =
      data.result?.alternatives?.[0]?.message?.text?.trim() ?? "";
    if (!report) throw new Error("YandexGPT вернул пустой ответ");

    return { report, isMock: false };
  }

  async parseExpense(text: string): Promise<ParsedExpense> {
    const body = {
      modelUri: this.config.modelUri,
      completionOptions: { stream: false, temperature: 0, maxTokens: "200" },
      messages: [
        { role: "system", text: PARSE_SYSTEM_PROMPT },
        { role: "user", text },
      ],
    };

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Api-Key ${this.config.apiKey}`,
        "x-folder-id": this.config.folderId,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`YandexGPT ${res.status}: ${t.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      result?: { alternatives?: { message?: { text?: string } }[] };
    };
    const raw = data.result?.alternatives?.[0]?.message?.text ?? "";
    return coerceParsedExpense(raw);
  }

  async scanReceipt(): Promise<ReceiptScanResponse> {
    // YandexGPT-lite has no vision input — let the caller fall back to the mock.
    throw new Error("YandexGPT не поддерживает распознавание фото");
  }

  async transcribe(): Promise<string> {
    // No ASR in this provider — speech-to-text is handled by Qwen.
    throw new Error("YandexGPT не поддерживает распознавание речи");
  }

  async chat(history: AssistantTurn[], context: string): Promise<string> {
    const messages = [
      {
        role: "system",
        text:
          ASSISTANT_SYSTEM_PROMPT +
          "\n\nТекущая сводка пользователя:\n" +
          context,
      },
      ...history.map((m) => ({ role: m.role, text: m.content })),
    ];

    const body = {
      modelUri: this.config.modelUri,
      completionOptions: { stream: false, temperature: 0.5, maxTokens: "600" },
      messages,
    };

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Api-Key ${this.config.apiKey}`,
        "x-folder-id": this.config.folderId,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`YandexGPT ${res.status}: ${t.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      result?: { alternatives?: { message?: { text?: string } }[] };
    };
    const reply = data.result?.alternatives?.[0]?.message?.text?.trim() ?? "";
    if (!reply) throw new Error("YandexGPT вернул пустой ответ");
    return reply;
  }
}
