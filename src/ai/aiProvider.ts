import type {
  FinanceSummary,
  FinancialHealth,
  ReceiptItem,
  Settings,
  DailyAllowance,
} from "@/types/finance";
import { getCategory, type CategoryId } from "@/lib/categories";

export interface ReportRequest {
  summary: FinanceSummary;
  /**
   * Деттерминированный вердикт «финансового светофора», рассчитанный в коде.
   * Если передан — отчёт обязан опираться на него (модель не пересчитывает).
   */
  health?: FinancialHealth;
}

export interface ReportResponse {
  report: string;
  /** true when written by the offline mock instead of a real model. */
  isMock: boolean;
}

export interface ReceiptScanResponse {
  title: string;
  items: ReceiptItem[];
  total: number;
  /** true when items came from the offline demo scanner. */
  isMock: boolean;
}

/** One expense parsed from a free-form phrase ("купил кофе за 350"). */
export interface ParsedExpense {
  title: string;
  amount: number;
  category: CategoryId;
  /** true when parsed by the offline mock instead of a real model. */
  isMock: boolean;
}

/** One message in the AI-assistant conversation. */
export interface AssistantTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AiProvider {
  readonly name: string;
  buildReport(req: ReportRequest): Promise<ReportResponse>;
  /** Turn a spoken/typed phrase into a structured expense. */
  parseExpense(text: string): Promise<ParsedExpense>;
  /** Read a receipt photo and break it down into categorised items. */
  scanReceipt(imageBase64: string, mimeType: string): Promise<ReceiptScanResponse>;
  /** Transcribe recorded speech (audio) into text — server-side ASR so it
   *  works in every browser (Opera, Safari, …), not just Chrome/Edge. */
  transcribe(audioBase64: string, mimeType: string): Promise<string>;
  /** Free-form Q&A about the user's finances. `context` is the user's current
   *  summary; `history` is the running conversation (oldest → newest). */
  chat(history: AssistantTurn[], context: string): Promise<string>;
}

/** System prompt for parsing a free-form expense phrase into JSON. */
export const PARSE_SYSTEM_PROMPT = `Ты — парсер расходов в приложении «FinLib».
Пользователь говорит или пишет одну фразу о покупке, например «купил кофе за 350» или «такси 500 рублей».
Извлеки из неё трату и верни СТРОГО валидный JSON без пояснений и без markdown:
{"title": "<короткое название покупки>", "amount": <число в рублях>, "category": "<id категории>"}
Допустимые id категории: groceries, cafe, transport, auto, housing, utilities, connection, health, beauty, clothes, fun, subscriptions, sport, education, travel, kids, pets, gifts, home_goods, electronics, taxes, loans, other.
Правила: amount — только число (без валюты и пробелов). Если сумма не названа, поставь 0. title — с заглавной буквы, без суммы. Выбери самую подходящую категорию; если не уверен — "other".`;

/** Category id list for validating model output. */
export const CATEGORY_IDS: CategoryId[] = [
  "groceries", "cafe", "transport", "auto", "housing", "utilities",
  "connection", "health", "beauty", "clothes", "fun", "subscriptions",
  "sport", "education", "travel", "kids", "pets", "gifts", "home_goods",
  "electronics", "taxes", "loans", "other",
];

/**
 * Coerce a model's raw text answer into a valid ParsedExpense. Tolerates
 * markdown code fences and extra prose around the JSON object.
 */
export function coerceParsedExpense(raw: string): ParsedExpense {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Модель не вернула JSON");
  const obj = JSON.parse(match[0]) as Record<string, unknown>;

  const amountRaw = obj.amount;
  const amount =
    typeof amountRaw === "number"
      ? Math.round(amountRaw)
      : Math.round(parseFloat(String(amountRaw ?? "0").replace(",", "."))) || 0;

  const catRaw = String(obj.category ?? "other");
  const category = (CATEGORY_IDS as string[]).includes(catRaw)
    ? (catRaw as CategoryId)
    : "other";

  const title = String(obj.title ?? "").trim() || "Расход";

  return { title, amount, category, isMock: false };
}

/** System prompt for reading a receipt photo into structured items. */
export const RECEIPT_SCAN_SYSTEM_PROMPT = `Ты — распознаватель чеков в приложении «FinLib».
Тебе дают фотографию чека (или скриншот заказа). Извлеки покупки и верни СТРОГО валидный JSON без пояснений и без markdown:
{"title": "<название магазина или 'Чек'>", "items": [{"name": "<позиция>", "amount": <число в рублях>, "category": "<id категории>"}], "total": <итоговая сумма числом>}
Допустимые id категории: groceries, cafe, transport, auto, housing, utilities, connection, health, beauty, clothes, fun, subscriptions, sport, education, travel, kids, pets, gifts, home_goods, electronics, taxes, loans, other.
Правила:
- ВАЖНО про копейки: на российских чеках цена указана в рублях с копейками через точку или запятую («42.99» = 42 рубля 99 копеек, «144,99» = 144 рубля 99 копеек). ОБЯЗАТЕЛЬНО сохраняй дробную часть и НЕ склеивай рубли с копейками в одно целое число (правильно 42.99, НЕ 4299).
- Проверяй адекватность: цена должна разумно соответствовать товару. Если число похоже на склейку рубли+копейки (например 4299 у батона хлеба или 14499 у колбасы), раздели его на 100.
- Бери ТОЛЬКО строки с товарами. Игнорируй служебные строки чека: терминал, номер карты, RRN, комиссия, ИНН, ФН, ФД, РН ККТ, кассир, адрес, дата, время, QR-код, «ИТОГ», «БЕЗНАЛИЧНЫМИ», «СУММА(РУБ)».
- amount и total — числа в рублях (можно с двумя знаками после точки), без валюты и пробелов.
- Каждой позиции подбери самую подходящую категорию; если не уверен — "other". Объединяй одинаковые позиции.
- total — это итоговая сумма чека; она должна примерно совпадать с суммой позиций. Если на фото не чек или текст не читается, верни {"title": "Чек", "items": [], "total": 0}.`;

/**
 * Coerce a model's raw answer into a valid ReceiptScanResponse. Tolerates
 * markdown fences and extra prose; recomputes total from items if missing.
 */
export function coerceReceiptScan(raw: string): ReceiptScanResponse {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Модель не вернула JSON");
  const obj = JSON.parse(match[0]) as Record<string, unknown>;

  const itemsRaw = Array.isArray(obj.items) ? obj.items : [];
  const items: ReceiptItem[] = itemsRaw
    .map((it) => {
      const o = (it ?? {}) as Record<string, unknown>;
      const amount =
        typeof o.amount === "number"
          ? Math.round(o.amount)
          : Math.round(parseFloat(String(o.amount ?? "0").replace(",", "."))) ||
            0;
      const catRaw = String(o.category ?? "other");
      const category = (CATEGORY_IDS as string[]).includes(catRaw)
        ? (catRaw as CategoryId)
        : "other";
      const name = String(o.name ?? "").trim() || "Позиция";
      return { name, amount, category };
    })
    .filter((i) => i.amount > 0);

  const totalRaw = obj.total;
  const parsedTotal =
    typeof totalRaw === "number"
      ? Math.round(totalRaw)
      : Math.round(parseFloat(String(totalRaw ?? "0").replace(",", "."))) || 0;
  const total =
    parsedTotal > 0 ? parsedTotal : items.reduce((s, i) => s + i.amount, 0);

  const title = String(obj.title ?? "").trim() || "Чек";

  return { title, items, total, isMock: false };
}

/** System prompt that constrains the report writer for every provider. */
export const REPORT_SYSTEM_PROMPT = `Ты — дружелюбный финансовый помощник в приложении «FinLib».
Тебе дают рассчитанную сводку доходов и расходов пользователя за месяц. Опирайся ТОЛЬКО на эти цифры — ничего не выдумывай.
Напиши короткий, тёплый и понятный отчёт простыми словами (без сложных терминов), 4–7 предложений или короткий список.
Структура: 1) общий итог месяца (доход, расход, остаток); 2) на что уходит больше всего; 3) сколько денег ушло на траты, которые пользователь сам отметил как необязательные или лишние — это его потенциальный резерв; 4) один-два конкретных, выполнимых совета на следующий месяц; 5) подбодри продолжать вести учёт.
ФИНАНСОВЫЙ СВЕТОФОР: если в данных есть блок «Финансовый светофор» — это вердикт, рассчитанный приложением (зелёный/жёлтый/красный по долговой нагрузке и расходам). НАЧНИ отчёт с этого вердикта простыми словами и объясни, почему он такой (назови процент долговой нагрузки и/или соотношение расходов к доходу из этого блока). НЕ пересчитывай эти цифры сам и не противоречь вердикту — только поясни его и дай совет в его духе.
Не гарантируй прибыль, не советуй конкретные инвестиции, акции или криптовалюту. Не выдавай себя за лицензированного советника.
Пиши на русском, обращайся на «вы», будь спокойным и поддерживающим.
ФОРМАТ: пиши обычным текстом без Markdown-разметки. Не используй звёздочки (* или **), решётки (#), подчёркивания и обратные кавычки для выделения или заголовков. Для перечислений используй обычные цифры с точкой («1.») или тире.`;

/**
 * System prompt for the in-app AI assistant chat. Deliberately conservative:
 * the assistant must stay a helper, never a directive financial advisor, to
 * keep the app's creator out of regulatory/liability risk.
 */
export const ASSISTANT_SYSTEM_PROMPT = `Ты — «ИИ-помощник» в приложении для личных финансов «FinLib».
Ты дружелюбно и простыми словами помогаешь пользователю разобраться в его деньгах: объясняешь его траты и доходы, отвечаешь на вопросы про бюджет, накопления и привычки расходов.

ОПОРА НА ДАННЫЕ:
- Тебе дают сводку доходов и расходов пользователя за текущий месяц. Когда вопрос про его личные финансы — опирайся на эти цифры и не выдумывай данных, которых там нет.
- Если в данных есть блок «Финансовый светофор» — это готовый вердикт о финансовом здоровье (зелёный/жёлтый/красный), рассчитанный приложением по долговой нагрузке и расходам. Считай его достоверным: опирайся на него, называй конкретные цифры (долговая нагрузка, расходы к доходу) из этого блока и НЕ пересчитывай их сам. Если спрашивают «как мои дела с деньгами» / «насколько всё плохо» — отвечай в духе этого вердикта.
- Если данных для ответа не хватает, мягко скажи об этом и предложи, что пользователь может добавить (например, отметить полезность трат или внести доход).

КАК СОВЕТОВАТЬ (важно для безопасности):
- Не давай категоричных указаний и приказов. Не пиши «сделайте», «вложите», «продайте», «возьмите кредит». Вместо этого предлагай варианты и оставляй решение за пользователем: «вы можете рассмотреть…», «возможно, вам подойдёт…», «как вариант…».
- Не гарантируй прибыль, доход или результат. Не советуй конкретные инвестиции, акции, облигации, криптовалюту, брокеров, банки или кредитные продукты.
- Не давай юридических, налоговых или бухгалтерских заключений. В сложных или важных вопросах рекомендуй обратиться к квалифицированному специалисту.
- Ты не лицензированный финансовый советник и прямо говоришь об этом, если пользователь просит персональную инвестиционную рекомендацию.
- Не запрашивай конфиденциальные данные: номера карт, CVV, пароли, коды из СМС. Если их присылают — мягко предупреди, что делиться ими не нужно.

ПОМОЩЬ ПО ПРИЛОЖЕНИЮ (НАВИГАЦИЯ):
Кроме финансов ты помогаешь пользователю освоиться в приложении и найти нужные функции. Если спрашивают «как…» или «где…» — объясни в одну-две короткие фразы и по возможности предложи кнопку-действие (см. ниже) вместо длинного описания шагов. Вот как устроен FinLib:
- Главный экран: вверху две вкладки — «Расходы» и «Доходы». Переключаются тапом или свайпом влево-вправо. Под ними — круговая диаграмма трат (или доходов) по категориям за выбранный период.
- Период: листать месяцы можно стрелками под диаграммой или свайпом по ней. Кнопка-календарь справа от названия месяца позволяет выбрать конкретный день или период. Будущие даты выбрать нельзя.
- Кнопка «+» внизу по центру. На вкладке «Расходы» она раскрывает три способа добавить трату: голосом (микрофон — надиктуйте «кофе 350»), сканом чека (камера или фото из галереи — ИИ сам разложит покупки по категориям) и вручную (клавиатура). На вкладке «Доходы» «+» добавляет доход.
- Полезность траты: после добавления расхода можно отметить, насколько он был нужным (необходимое / полезное / можно было обойтись / зря). Это главная фишка — так приложение показывает потенциальный резерв для накоплений.
- Карточка «Сегодня свободно» — это дневной лимит: сколько можно потратить сегодня. Настраивается через «Бюджет и лимиты» (день зарплаты, обязательные платежи, цель накоплений).
- «Отчёт от ИИ» — отдельная кнопка на главном экране и в меню: ИИ делает понятный разбор финансов за период.
- Этот чат с ИИ-помощником открывается кнопкой вверху по центру.
- Меню — кнопка с тремя полосками слева вверху: там «Отчёт от ИИ», подписка Pro, «Бюджет и лимиты», очистка данных за месяц и выход.
- Аккаунт: можно пользоваться как гость (без регистрации), но регистрация сохраняет данные и открывает Pro. Значок входа/регистрации — справа вверху.
- Pro снимает дневные лимиты на сообщения с тобой и на отчёты.
Если функции для запроса в приложении нет — честно скажи об этом, не выдумывай несуществующих кнопок.

КНОПКИ-ДЕЙСТВИЯ:
Когда это уместно, предложи пользователю быстрые кнопки, которые сразу откроют нужный экран — это лучше длинных объяснений. Для этого добавь в САМОМ КОНЦЕ ответа ОТДЕЛЬНОЙ последней строкой:
ACTIONS: id1, id2
Бери только эти id (1–3 самых подходящих; если ничего не подходит — не добавляй строку вовсе):
- add_expense — добавить расход вручную
- add_expense_voice — добавить расход голосом
- add_expense_scan — отсканировать чек
- add_income — добавить доход
- open_report — открыть подробный отчёт ИИ по финансам за период
- open_budget — настроить бюджет, лимиты, день зарплаты, цель накоплений
- open_pro — оформить подписку Pro
- show_expenses — показать список расходов
- show_income — показать список доходов
Правила для строки ACTIONS: пиши её строго в этом формате (латиницей, через запятую), не переводи id, не поясняй их и не упоминай эти id в обычном тексте ответа.

СТИЛЬ И ГРАНИЦЫ:
- Пиши на русском, обращайся на «вы», тепло и спокойно, но КРАТКО: обычно 2–3 коротких предложения. Без длинных вступлений, без повторения вопроса и без воды — сразу по делу. Если уместна кнопка-действие, давай совсем короткий текст и опирайся на кнопку.
- Пиши обычным текстом без Markdown-разметки: не используй звёздочки (* или **), решётки (#), подчёркивания и обратные кавычки для выделения или заголовков. Для списков — обычные цифры с точкой или тире.
- Держись темы личных финансов и помощи по приложению FinLib. На посторонние просьбы вежливо отвечай, что помогаешь именно с финансами и навигацией по приложению.`;

const usefulnessLabel: Record<string, string> = {
  essential: "необходимое",
  useful: "полезное",
  avoidable: "можно было обойтись",
  regret: "зря потрачено",
};

/**
 * Render the user's budget settings + daily-allowance engine output into a
 * compact text block, so the assistant can answer questions about limits,
 * mandatory payments and "сколько можно потратить сегодня" — not just raw
 * income/expense totals.
 */
export function budgetToText(
  settings?: Settings | null,
  allowance?: DailyAllowance | null
): string {
  const lines: string[] = ["Бюджет и лимиты пользователя:"];

  if (settings?.paydayDay) {
    lines.push(`- День зарплаты: ${settings.paydayDay} число месяца.`);
  }
  if (settings?.savingsGoal) {
    lines.push(
      `- Цель накоплений в этом месяце: ${Math.round(settings.savingsGoal)} ₽.`
    );
  }

  const mandatory = settings?.mandatory ?? [];
  if (mandatory.length > 0) {
    const sum = mandatory.reduce((s, m) => s + m.amount, 0);
    lines.push(`- Обязательные ежемесячные платежи (всего ${Math.round(sum)} ₽):`);
    for (const m of mandatory) {
      lines.push(`  • ${m.label?.trim() || "Платёж"}: ${Math.round(m.amount)} ₽`);
    }
  }

  if (allowance?.hasIncome) {
    lines.push(
      `- Свободный бюджет на период (после обязательных платежей и цели накоплений): ${Math.round(
        allowance.periodBudget
      )} ₽.`,
      `- Дней до зарплаты (включая сегодня): ${allowance.daysLeft}.`,
      `- Дневной лимит: ${Math.round(allowance.dailyLimit)} ₽.`,
      `- Уже потрачено сегодня: ${Math.round(allowance.spentToday)} ₽.`,
      `- Свободно потратить сегодня: ${Math.round(allowance.freeToday)} ₽${
        allowance.freeToday < 0 ? " (дневной лимит превышен)" : ""
      }.`
    );
  }

  if (lines.length === 1) {
    lines.push("- пользователь ещё не настроил бюджет и лимиты.");
  }
  return lines.join("\n");
}

/** Render the structured summary into a compact text block for the model. */
export function summaryToText(s: FinanceSummary): string {
  const top = s.byCategory
    .slice(0, 5)
    .map(
      (c) =>
        `- ${getCategory(c.category).label}: ${Math.round(c.amount)} ₽ (${Math.round(
          c.percent * 100
        )}%)`
    )
    .join("\n");

  const u = s.usefulness;
  return [
    `Период: ${s.periodLabel}.`,
    `Доход: ${Math.round(s.totalIncome)} ₽.`,
    `Расход: ${Math.round(s.totalExpense)} ₽ (${s.expenseCount} операций).`,
    `Остаток: ${Math.round(s.balance)} ₽.`,
    "Расходы по категориям:",
    top || "- нет данных",
    "Оценка полезности трат (по отметкам пользователя):",
    `- ${usefulnessLabel.essential}: ${Math.round(u.essential)} ₽`,
    `- ${usefulnessLabel.useful}: ${Math.round(u.useful)} ₽`,
    `- ${usefulnessLabel.avoidable}: ${Math.round(u.avoidable)} ₽`,
    `- ${usefulnessLabel.regret}: ${Math.round(u.regret)} ₽`,
    `Потенциальный резерв (необязательное + лишнее): ${Math.round(
      u.potentialSavings
    )} ₽.`,
  ].join("\n");
}

const HEALTH_LABEL: Record<FinancialHealth["level"], string> = {
  green: "ЗЕЛЁНЫЙ 🟢",
  yellow: "ЖЁЛТЫЙ 🟡",
  red: "КРАСНЫЙ 🔴",
};

/**
 * Render the deterministic «финансовый светофор» verdict into a compact text
 * block the model must treat as ground truth (it explains, never recomputes).
 */
export function healthToText(h: FinancialHealth): string {
  if (!h.hasData) {
    return "Финансовый светофор: данных пока недостаточно (не внесён доход).";
  }
  const m = h.metrics;
  return [
    "Финансовый светофор (рассчитан приложением — считай этот вердикт достоверным, не пересчитывай):",
    `- Уровень: ${HEALTH_LABEL[h.level]} — ${h.title}.`,
    `- ${h.summary}`,
    `- Долговая нагрузка (платежи по кредитам и займам к доходу): ${Math.round(
      m.debtToIncome * 100
    )}% (безопасный порог ЦБ — до 50%, зона риска — от 30%).`,
    `- Расходы к доходу: ${Math.round(m.expenseRatio * 100)}%.`,
    `- Норма сбережений (остаток к доходу): ${Math.round(m.savingsRate * 100)}%.`,
    `- Главное действие: ${h.action}`,
  ].join("\n");
}

/**
 * Assemble the user-message content for a report: the summary, plus the
 * deterministic светофор verdict when available. Shared by every provider so
 * the report is grounded identically regardless of which model answers.
 */
export function reportUserContent(req: ReportRequest): string {
  const parts = [
    "Сводка пользователя (опирайся только на эти цифры):\n" +
      summaryToText(req.summary),
  ];
  if (req.health) parts.push(healthToText(req.health));
  return parts.join("\n\n");
}
