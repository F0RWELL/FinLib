export type CategoryId =
  | "groceries"
  | "cafe"
  | "transport"
  | "auto"
  | "housing"
  | "utilities"
  | "connection"
  | "health"
  | "beauty"
  | "clothes"
  | "fun"
  | "subscriptions"
  | "sport"
  | "education"
  | "travel"
  | "kids"
  | "pets"
  | "gifts"
  | "home_goods"
  | "electronics"
  | "taxes"
  | "loans"
  | "other";

export interface Category {
  id: CategoryId;
  label: string;
  emoji: string;
  /** Tailwind-ready hex for bars/dots/donut. */
  color: string;
}

export const CATEGORIES: Category[] = [
  { id: "groceries", label: "Продукты", emoji: "🛒", color: "#16a34a" },
  { id: "cafe", label: "Кафе и рестораны", emoji: "🍔", color: "#f97316" },
  { id: "transport", label: "Транспорт", emoji: "🚌", color: "#0ea5e9" },
  { id: "auto", label: "Авто", emoji: "🚗", color: "#0891b2" },
  { id: "housing", label: "Жильё и аренда", emoji: "🏠", color: "#6366f1" },
  { id: "utilities", label: "Коммуналка", emoji: "💡", color: "#7c3aed" },
  { id: "connection", label: "Связь и интернет", emoji: "📶", color: "#2563eb" },
  { id: "health", label: "Здоровье", emoji: "💊", color: "#ef4444" },
  { id: "beauty", label: "Красота и уход", emoji: "💄", color: "#db2777" },
  { id: "clothes", label: "Одежда и обувь", emoji: "👕", color: "#ec4899" },
  { id: "fun", label: "Развлечения", emoji: "🎬", color: "#a855f7" },
  { id: "subscriptions", label: "Подписки", emoji: "📲", color: "#14b8a6" },
  { id: "sport", label: "Спорт и фитнес", emoji: "🏋️", color: "#22c55e" },
  { id: "education", label: "Образование", emoji: "📚", color: "#3b82f6" },
  { id: "travel", label: "Путешествия", emoji: "✈️", color: "#06b6d4" },
  { id: "kids", label: "Дети", emoji: "🧸", color: "#eab308" },
  { id: "pets", label: "Питомцы", emoji: "🐾", color: "#84cc16" },
  { id: "gifts", label: "Подарки", emoji: "🎁", color: "#f43f5e" },
  { id: "home_goods", label: "Дом и товары", emoji: "🛏️", color: "#8b5cf6" },
  { id: "electronics", label: "Техника", emoji: "💻", color: "#475569" },
  { id: "taxes", label: "Налоги и сборы", emoji: "🧾", color: "#78716c" },
  { id: "loans", label: "Кредиты и долги", emoji: "🏦", color: "#9f1239" },
  { id: "other", label: "Прочее", emoji: "💳", color: "#64748b" },
];

const BY_ID: Record<CategoryId, Category> = CATEGORIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CategoryId, Category>
);

export function getCategory(id: CategoryId): Category {
  return BY_ID[id] ?? BY_ID.other;
}

export function isCategoryId(value: string): value is CategoryId {
  return value in BY_ID;
}

/* ---------------------------------------------------------------- */
/* Income categories                                                */
/* ---------------------------------------------------------------- */

export type IncomeCategoryId =
  | "salary"
  | "extra"
  | "bonus"
  | "gift"
  | "interest"
  | "other_income";

export interface IncomeCategory {
  id: IncomeCategoryId;
  label: string;
  emoji: string;
  color: string;
}

export const INCOME_CATEGORIES: IncomeCategory[] = [
  { id: "salary", label: "Доход", emoji: "💰", color: "#16a34a" },
  { id: "extra", label: "Дополнительный доход", emoji: "💵", color: "#0ea5e9" },
  { id: "bonus", label: "Премия", emoji: "🎯", color: "#f97316" },
  { id: "gift", label: "Подарок", emoji: "🎁", color: "#ec4899" },
  { id: "interest", label: "Проценты и вклады", emoji: "📈", color: "#6366f1" },
  { id: "other_income", label: "Прочее", emoji: "🪙", color: "#64748b" },
];

const INCOME_BY_ID: Record<IncomeCategoryId, IncomeCategory> =
  INCOME_CATEGORIES.reduce(
    (acc, c) => {
      acc[c.id] = c;
      return acc;
    },
    {} as Record<IncomeCategoryId, IncomeCategory>
  );

export function getIncomeCategory(id: IncomeCategoryId): IncomeCategory {
  return INCOME_BY_ID[id] ?? INCOME_BY_ID.other_income;
}

export function isIncomeCategoryId(value: string): value is IncomeCategoryId {
  return value in INCOME_BY_ID;
}
