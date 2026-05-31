import type {
  AiProvider,
  ParsedExpense,
  ReportRequest,
  ReportResponse,
  ReceiptScanResponse,
} from "./aiProvider";
import type { ReceiptItem } from "@/types/finance";
import { getCategory, type CategoryId } from "@/lib/categories";

const ruble = (n: number) => Math.round(n).toLocaleString("ru-RU") + " ₽";
const pct = (r: number) => Math.round(r * 100) + "%";

const HEALTH_HEADLINE: Record<string, string> = {
  green: "🟢 Светофор зелёный",
  yellow: "🟡 Светофор жёлтый",
  red: "🔴 Светофор красный",
};

/**
 * Offline, rule-based report writer so the report never breaks without API
 * keys. Leans on the usefulness signal — the app's differentiator. When the
 * deterministic «светофор» verdict is passed, the report leads with it.
 */
function writeReport(req: ReportRequest): string {
  const s = req.summary;
  const lines: string[] = [];

  lines.push(`Ваш отчёт за ${s.periodLabel}.`);

  if (s.totalIncome === 0 && s.totalExpense === 0) {
    return "Пока нет данных за этот месяц. Добавьте доход и пару расходов — и я соберу понятный отчёт о ваших финансах.";
  }

  // 0. financial-health verdict (the «светофор» — computed in code)
  const h = req.health;
  if (h?.hasData) {
    lines.push(`${HEALTH_HEADLINE[h.level]}: ${h.title}. ${h.summary} ${h.action}`);
  }

  // 1. bottom line
  if (s.balance >= 0) {
    lines.push(
      `Доход — ${ruble(s.totalIncome)}, расходы — ${ruble(
        s.totalExpense
      )}. В плюсе ${ruble(s.balance)} — отличная основа, чтобы начать откладывать.`
    );
  } else {
    lines.push(
      `Доход — ${ruble(s.totalIncome)}, расходы — ${ruble(
        s.totalExpense
      )}. Расходы превышают доход на ${ruble(
        Math.abs(s.balance)
      )} — это главное, на что стоит обратить внимание.`
    );
  }

  // 2. where money goes
  const top = s.byCategory[0];
  if (top) {
    lines.push(
      `Больше всего уходит на «${getCategory(top.category).label}» — ${ruble(
        top.amount
      )} (${pct(top.percent)} всех трат).`
    );
  }

  // 3. usefulness insight (the differentiator)
  const u = s.usefulness;
  if (u.ratedAmount > 0) {
    if (u.potentialSavings > 0) {
      lines.push(
        `Вы сами отметили ${ruble(
          u.potentialSavings
        )} как необязательные или лишние траты. Это ваш потенциальный резерв: даже половина этой суммы — хороший старт для накоплений.`
      );
    } else {
      lines.push(
        `Почти все траты вы отметили как нужные (${pct(
          u.usefulShare
        )} полезных) — вы тратите осознанно, так держать.`
      );
    }
  } else {
    lines.push(
      "Подсказка: отмечайте у трат, насколько они были полезны — и я покажу, сколько денег уходит на лишнее."
    );
  }

  // 4. concrete next step
  if (u.potentialSavings > 0) {
    lines.push(
      `На следующий месяц: попробуйте сократить «лишние» траты хотя бы на 30% — это примерно ${ruble(
        u.potentialSavings * 0.3
      )}.`
    );
  } else if (s.balance < 0) {
    lines.push(
      "На следующий месяц: выберите одну крупную категорию и поставьте по ней лимит."
    );
  } else {
    lines.push(
      "На следующий месяц: поставьте цель откладывать фиксированную сумму сразу после получения дохода."
    );
  }

  // 5. encourage the habit
  lines.push("Продолжайте вести учёт — через пару недель картина станет ещё точнее.");

  return lines.join(" ");
}

// ---- Receipt scanner (demo) ------------------------------------------

interface Basket {
  title: string;
  items: ReceiptItem[];
}

/**
 * Believable receipts for the demo. Real photo OCR + vision categorisation
 * is a later step; for now the scanner returns a realistic basket so the
 * "сфоткал чек — траты разложились по категориям" flow is demoable offline.
 */
const BASKETS: Basket[] = [
  {
    title: "Пятёрочка",
    items: [
      { name: "Молоко 2.5%", amount: 89, category: "groceries" },
      { name: "Хлеб", amount: 55, category: "groceries" },
      { name: "Куриное филе", amount: 320, category: "groceries" },
      { name: "Яблоки", amount: 140, category: "groceries" },
      { name: "Шоколад", amount: 110, category: "groceries" },
      { name: "Кофе с собой", amount: 180, category: "cafe" },
    ],
  },
  {
    title: "Аптека",
    items: [
      { name: "Витамин D", amount: 540, category: "health" },
      { name: "Пластырь", amount: 120, category: "health" },
      { name: "Зубная паста", amount: 210, category: "health" },
    ],
  },
  {
    title: "Кофейня",
    items: [
      { name: "Капучино", amount: 240, category: "cafe" },
      { name: "Круассан", amount: 190, category: "cafe" },
      { name: "Сэндвич", amount: 320, category: "cafe" },
    ],
  },
  {
    title: "Магнит Косметик",
    items: [
      { name: "Гель для душа", amount: 260, category: "other" },
      { name: "Носки 2 пары", amount: 199, category: "clothes" },
      { name: "Шампунь", amount: 340, category: "health" },
      { name: "Батарейки", amount: 150, category: "other" },
    ],
  },
];

export function scanReceiptMock(): ReceiptScanResponse {
  const basket = BASKETS[Math.floor(Math.random() * BASKETS.length)];
  const total = basket.items.reduce((s, i) => s + i.amount, 0);
  return {
    title: `Чек · ${basket.title}`,
    items: basket.items,
    total,
    isMock: true,
  };
}

// ---- Voice / text expense parser (offline) ---------------------------

/** Keyword → category, checked in order. First hit wins. */
const KEYWORD_CATEGORY: [RegExp, CategoryId][] = [
  [/такси|метро|автобус|трамвай|проезд|электричк|самокат|каршеринг/i, "transport"],
  [/бензин|заправк|топлив|парковк|шиномонтаж|автомойк|машин/i, "auto"],
  [/кофе|капучино|латте|ресторан|кафе|бар|обед|ужин|завтрак|столов|фастфуд|бургер|пицц|шаурм|доставк еды|перекус/i, "cafe"],
  [/продукт|магазин|пятёрочк|пятерочк|магнит|перекрёст|перекресток|ашан|лент|молок|хлеб|овощ|фрукт|еду|еды|супермаркет/i, "groceries"],
  [/аптек|лекарств|таблетк|врач|клиник|анализ|стоматолог|витамин/i, "health"],
  [/парикмахер|маникюр|салон|космет|стрижк|бровист|spa|спа|уход/i, "beauty"],
  [/одежд|обув|кроссовк|футболк|джинс|куртк|платье|зара|zara|hm/i, "clothes"],
  [/кино|театр|концерт|игр|развлеч|боулинг|клуб|подарок другу/i, "fun"],
  [/подписк|netflix|spotify|youtube|ivi|кинопоиск|яндекс плюс|подписку/i, "subscriptions"],
  [/спортзал|фитнес|тренаж|бассейн|йог|абонемент в зал/i, "sport"],
  [/курс|обучен|учеб|книг|репетитор|школ|универ/i, "education"],
  [/отель|билет|самолёт|самолет|поезд|путешеств|отпуск|тур/i, "travel"],
  [/ребёнк|ребенк|детск|игрушк|памперс|школьн/i, "kids"],
  [/корм|ветеринар|зоомагазин|кошк|собак|питом/i, "pets"],
  [/подарок|цвет|букет|сувенир/i, "gifts"],
  [/мебел|посуд|для дома|икеа|ikea|товары для дома|бытов/i, "home_goods"],
  [/телефон|ноутбук|наушник|техник|гаджет|зарядк|компьютер/i, "electronics"],
  [/связь|интернет|мобильн|симк|тариф|роутер/i, "connection"],
  [/аренд|квартир|жиль|ипотек/i, "housing"],
  [/коммунал|жкх|свет|вода|газ|отоплен|электричество/i, "utilities"],
  [/налог|штраф|пошлин|госуслуг/i, "taxes"],
  [/кредит|долг|займ|рассрочк/i, "loans"],
];

/** Pull the first money-like number out of a phrase. */
function extractAmount(text: string): number {
  // "1 500", "1.500", "350р", "за 250 рублей"
  const cleaned = text.replace(/(\d)[\s.](\d{3}\b)/g, "$1$2");
  const matches = cleaned.match(/\d+(?:[.,]\d+)?/g);
  if (!matches) return 0;
  // prefer the largest number (avoids picking "2.5%" style noise)
  const nums = matches.map((m) => parseFloat(m.replace(",", ".")));
  return Math.round(Math.max(...nums));
}

function guessCategory(text: string): CategoryId {
  for (const [re, cat] of KEYWORD_CATEGORY) {
    if (re.test(text)) return cat;
  }
  return "other";
}

/**
 * Filler/stop words dropped when building a title from a spoken phrase.
 * Token-based (not regex \b) on purpose: JS word boundaries are ASCII-only and
 * never match around Cyrillic letters, so a \b-based strip silently fails.
 */
const FILLER_WORDS = new Set([
  "я", "купил", "купила", "купили", "потратил", "потратила", "потратили",
  "заплатил", "заплатила", "заплатили", "оплатил", "оплатила", "оплатили",
  "съездил", "съездила", "сходил", "сходила", "взял", "взяла",
  "за", "на", "в", "во", "по", "это", "стоит", "стоило", "обошлось", "ушло",
  "рублей", "рубль", "рубля", "руб", "р", "₽", "около", "примерно",
  "сегодня", "вчера", "потом", "ещё", "еще", "и", "с", "у",
]);

function buildTitle(text: string, category: CategoryId): string {
  const tokens = text
    .replace(/[.,!?;:]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    // drop pure numbers ("350", "1500", "2,5") and amounts glued to a unit ("350р", "500₽")
    .filter((w) => !/^\d/.test(w))
    .filter((w) => !FILLER_WORDS.has(w.toLowerCase()));
  let t = tokens.join(" ").trim();
  if (!t) t = getCategory(category).label;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function parseExpenseMock(text: string): ParsedExpense {
  const amount = extractAmount(text);
  const category = guessCategory(text);
  return {
    title: buildTitle(text, category),
    amount,
    category,
    isMock: true,
  };
}

export class MockAiProvider implements AiProvider {
  readonly name = "mock";

  async buildReport(req: ReportRequest): Promise<ReportResponse> {
    await new Promise((r) => setTimeout(r, 300));
    return { report: writeReport(req), isMock: true };
  }

  async parseExpense(text: string): Promise<ParsedExpense> {
    await new Promise((r) => setTimeout(r, 200));
    return parseExpenseMock(text);
  }

  async scanReceipt(): Promise<ReceiptScanResponse> {
    // The offline demo can't read a real photo — return a believable basket.
    await new Promise((r) => setTimeout(r, 700));
    return scanReceiptMock();
  }

  async transcribe(): Promise<string> {
    // No offline speech-to-text — the caller surfaces a "use a real model" hint.
    throw new Error("Распознавание речи недоступно без AI-модели");
  }

  async chat(): Promise<string> {
    // Offline fallback: no model to reason with — return a safe, honest reply.
    await new Promise((r) => setTimeout(r, 200));
    return "Сейчас я работаю в демо-режиме без ИИ-модели, поэтому не могу ответить на свободный вопрос. Но вы можете открыть «Отчёт от ИИ» и разбор трат по категориям на главном экране — там собрана понятная картина ваших финансов.";
  }
}
