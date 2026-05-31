import type { CategoryId, IncomeCategoryId } from "@/lib/categories";

/**
 * How useful the purchase actually was — the signature signal of the app.
 * The user taps this once when adding an expense; the report turns it into
 * a "сколько денег ушло на лишнее" insight.
 */
export type Usefulness = "essential" | "useful" | "avoidable" | "regret";

export interface IncomeEntry {
  id: string;
  amount: number;
  category: IncomeCategoryId;
  /** Free-text source/label, optional. */
  source?: string;
  date: string; // ISO
  note?: string;
}

/** A single line parsed from a receipt photo by the AI. */
export interface ReceiptItem {
  name: string;
  amount: number;
  category: CategoryId;
}

export interface ExpenseEntry {
  id: string;
  amount: number;
  category: CategoryId;
  title: string;
  date: string; // ISO
  usefulness?: Usefulness;
  note?: string;
  /** Optional data URL of the uploaded receipt (demo only, kept small). */
  photo?: string;
  /** Items recognised from the receipt, if added via photo. */
  items?: ReceiptItem[];
  /** True when the breakdown came from the AI receipt scanner. */
  fromReceipt?: boolean;
}

export interface CategoryTotal {
  category: CategoryId;
  amount: number;
  percent: number; // 0..1 of total expense
}

export interface IncomeCategoryTotal {
  category: IncomeCategoryId;
  amount: number;
  percent: number; // 0..1 of total income
}

export interface UsefulnessTotals {
  essential: number;
  useful: number;
  avoidable: number;
  regret: number;
  /** Money the user themselves flagged as avoidable + regret. */
  potentialSavings: number;
  /** Share of rated spend that was useful (essential + useful). */
  usefulShare: number; // 0..1
  /** How much of the spend has a usefulness mark at all. */
  ratedAmount: number;
}

/** A recurring obligatory payment the user must cover this month (rent, loan…). */
export interface MandatoryPayment {
  id: string;
  label: string;
  amount: number;
}

/**
 * Budget settings that power the "Сколько можно потратить сегодня" hero number.
 * All fields optional so the feature degrades gracefully for a brand-new user.
 */
export interface Settings {
  /** Day of month the salary lands (1..31); used to compute days-until-payday. */
  paydayDay?: number;
  /** How much the user wants to set aside this month before "free" money. */
  savingsGoal?: number;
  /** Fixed monthly obligations subtracted before computing free money. */
  mandatory: MandatoryPayment[];
}

/** Result of the daily-allowance engine consumed by the home hero block. */
export interface DailyAllowance {
  /** True when there is enough data (income) to show a real number. */
  hasIncome: boolean;
  /** Free money for the whole period after obligations + savings. */
  periodBudget: number;
  /** What is left of the period budget before today's spending. */
  freeRemaining: number;
  /** Calendar days left until payday, including today (min 1). */
  daysLeft: number;
  /** Rolling per-day allowance = freeRemaining / daysLeft. */
  dailyLimit: number;
  /** Optional spend already made today. */
  spentToday: number;
  /** Optional non-mandatory spend made earlier this period. */
  spentBeforeToday: number;
  /** The hero number: dailyLimit − spentToday (can go negative). */
  freeToday: number;
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  expenseCount: number;
  incomeCount: number;
  byCategory: CategoryTotal[];
  incomeByCategory: IncomeCategoryTotal[];
  usefulness: UsefulnessTotals;
  periodLabel: string;
}

/**
 * Traffic-light verdict of «финансовый светофор»:
 * 🟢 green — долговая нагрузка и расходы в норме;
 * 🟡 yellow — есть тревожные сигналы (нагрузка 30–50% или расходы почти равны доходу);
 * 🔴 red — высокая долговая нагрузка (≥50% по нормативу ЦБ) или расходы выше доходов.
 */
export type HealthLevel = "green" | "yellow" | "red";

/**
 * Deterministic financial-health verdict computed IN CODE (never by the LLM) so
 * it is stable and trustworthy. The AI only *explains* this verdict; the maths
 * (debt-to-income, expense ratio, savings rate) live here.
 */
export interface FinancialHealth {
  /** False when there is no income yet — каллер прячет карточку. */
  hasData: boolean;
  level: HealthLevel;
  /** Short headline, e.g. «Финансы под контролем». */
  title: string;
  /** One-sentence explanation of why this verdict. */
  summary: string;
  /** One concrete, doable next step. */
  action: string;
  metrics: {
    /** Платежи по кредитам/займам к доходу (норматив ЦБ ПДН: тревога с 50%). */
    debtToIncome: number; // 0..1+
    /** Доля дохода, которую съедают расходы. */
    expenseRatio: number; // 0..1+
    /** Норма сбережений = остаток / доход. */
    savingsRate: number; // 0..1
    /** Сумма обслуживания долга за период, ₽. */
    debtService: number;
    /** Доход за период, ₽. */
    income: number;
  };
}
