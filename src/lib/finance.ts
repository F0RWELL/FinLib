import type {
  CategoryTotal,
  DailyAllowance,
  ExpenseEntry,
  FinanceSummary,
  FinancialHealth,
  HealthLevel,
  IncomeCategoryTotal,
  IncomeEntry,
  Settings,
  Usefulness,
  UsefulnessTotals,
} from "@/types/finance";
import type { CategoryId, IncomeCategoryId } from "@/lib/categories";
import type { Period } from "@/lib/period";
import { matchesPeriod, periodLabel } from "@/lib/period";

/** Entries within the current calendar month. */
function inCurrentMonth(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  );
}

function monthLabel(): string {
  return new Date().toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  });
}

const USEFUL_SET: Usefulness[] = ["essential", "useful"];

function buildUsefulness(expenses: ExpenseEntry[]): UsefulnessTotals {
  const totals = { essential: 0, useful: 0, avoidable: 0, regret: 0 };
  let ratedAmount = 0;
  for (const e of expenses) {
    if (!e.usefulness) continue;
    totals[e.usefulness] += e.amount;
    ratedAmount += e.amount;
  }
  const usefulSum = USEFUL_SET.reduce((s, k) => s + totals[k], 0);
  return {
    ...totals,
    potentialSavings: totals.avoidable + totals.regret,
    usefulShare: ratedAmount > 0 ? usefulSum / ratedAmount : 0,
    ratedAmount,
  };
}

function buildByCategory(expenses: ExpenseEntry[], total: number): CategoryTotal[] {
  const map = new Map<CategoryId, number>();
  for (const e of expenses) {
    map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
  }
  return [...map.entries()]
    .map(([category, amount]) => ({
      category,
      amount,
      percent: total > 0 ? amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

function buildIncomeByCategory(
  income: IncomeEntry[],
  total: number
): IncomeCategoryTotal[] {
  const map = new Map<IncomeCategoryId, number>();
  for (const e of income) {
    map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
  }
  return [...map.entries()]
    .map(([category, amount]) => ({
      category,
      amount,
      percent: total > 0 ? amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

/** Start of the given day (00:00 local). */
function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Days in the month of the given date. */
function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * The next payday strictly after `now` (start of that day). If a `paydayDay`
 * is configured we use it (clamped to the month length); otherwise we fall
 * back to the first day of next month — i.e. a plain monthly budget reset.
 */
function nextPayday(now: Date, paydayDay?: number): Date {
  const today = startOfDay(now);
  if (paydayDay && paydayDay >= 1 && paydayDay <= 31) {
    const thisMonthDay = Math.min(
      paydayDay,
      daysInMonth(today.getFullYear(), today.getMonth())
    );
    const candidate = new Date(
      today.getFullYear(),
      today.getMonth(),
      thisMonthDay
    );
    if (candidate > today) return candidate;
    // already passed (or today) → next month
    const nm = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const day = Math.min(paydayDay, daysInMonth(nm.getFullYear(), nm.getMonth()));
    return new Date(nm.getFullYear(), nm.getMonth(), day);
  }
  // default: first day of next month
  return new Date(today.getFullYear(), today.getMonth() + 1, 1);
}

/**
 * Compute "сколько можно потратить сегодня" — the hero number.
 *
 * periodBudget = доход − обязательные платежи − цель накоплений
 * spentBeforeToday = необязательные траты этого месяца до начала сегодня
 * spentToday       = траты сегодня
 * freeRemaining    = periodBudget − spentBeforeToday
 * daysLeft         = дней до зарплаты включая сегодня (min 1)
 * dailyLimit       = freeRemaining / daysLeft   (rolling: меньше потратил → завтра больше)
 * freeToday        = dailyLimit − spentToday
 *
 * "Обязательные" категории (housing, utilities, loans, taxes, connection)
 * не вычитаются повторно из дневного лимита — они уже учтены в обязательных
 * платежах, поэтому считаем только дискреционные траты.
 */
export function computeDailyAllowance(
  income: IncomeEntry[],
  expenses: ExpenseEntry[],
  settings: Settings,
  now: Date = new Date()
): DailyAllowance {
  const incMonth = income.filter((e) => inCurrentMonth(e.date));
  const expMonth = expenses.filter((e) => inCurrentMonth(e.date));

  const totalIncome = incMonth.reduce((s, e) => s + e.amount, 0);
  const mandatoryTotal = settings.mandatory.reduce((s, m) => s + m.amount, 0);
  const savings = settings.savingsGoal ?? 0;

  const periodBudget = Math.max(0, totalIncome - mandatoryTotal - savings);

  const todayStart = startOfDay(now).getTime();
  let spentToday = 0;
  let spentBeforeToday = 0;
  for (const e of expMonth) {
    const t = new Date(e.date).getTime();
    if (t >= todayStart) spentToday += e.amount;
    else spentBeforeToday += e.amount;
  }

  const freeRemaining = periodBudget - spentBeforeToday;

  const payday = nextPayday(now, settings.paydayDay);
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysLeft = Math.max(
    1,
    Math.round((payday.getTime() - todayStart) / msPerDay)
  );

  const dailyLimit = freeRemaining / daysLeft;
  const freeToday = dailyLimit - spentToday;

  return {
    hasIncome: totalIncome > 0,
    periodBudget,
    freeRemaining,
    daysLeft,
    dailyLimit,
    spentToday,
    spentBeforeToday,
    freeToday,
  };
}

/** Labels of mandatory payments that count as debt service (kredit/loan). */
const DEBT_LABEL_RE = /кредит|займ|ипотек|рассрочк|долг|микрозайм|\bмфо\b|ссуд/i;

/** Round a 0..1 ratio to whole percent for display/text. */
function pctOf(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

/**
 * «Финансовый светофор» — deterministic financial-health verdict.
 *
 * Computed entirely in CODE (never by the LLM) so the verdict is stable and
 * trustworthy; the AI only explains it. Inputs come from the already-computed
 * `summary` (so it works for any period) plus `settings` (mandatory payments).
 *
 * Signals:
 *  - Долговая нагрузка (ПДН): платежи по кредитам/займам ÷ доход. Норматив ЦБ:
 *    тревожно от 50%. Берём расходы категории «Кредиты и долги» за период +
 *    обязательные платежи с «кредитными» подписями.
 *  - Расходы к доходу: проедание бюджета (≥85% — жёлтый, >100% — красный).
 *  - Норма сбережений: остаток ÷ доход (для подсказки).
 *
 * Правила вердикта (по худшему сигналу):
 *  🔴 долговая нагрузка ≥ 50%  ИЛИ  расходы > доходов;
 *  🟡 долговая нагрузка ≥ 30%  ИЛИ  расходы ≥ 85% дохода;
 *  🟢 иначе.
 */
export function computeFinancialHealth(
  summary: FinanceSummary,
  settings?: Settings | null
): FinancialHealth {
  const income = summary.totalIncome;
  const expense = summary.totalExpense;

  const debtFromCategory =
    summary.byCategory.find((c) => c.category === "loans")?.amount ?? 0;
  const debtFromMandatory = (settings?.mandatory ?? [])
    .filter((m) => DEBT_LABEL_RE.test(m.label ?? ""))
    .reduce((s, m) => s + m.amount, 0);
  const debtService = debtFromCategory + debtFromMandatory;

  const debtToIncome = pctOf(debtService, income);
  const expenseRatio = pctOf(expense, income);
  const savingsRate = income > 0 ? Math.max(0, (income - expense) / income) : 0;

  const metrics = {
    debtToIncome,
    expenseRatio,
    savingsRate,
    debtService,
    income,
  };

  // No income → nothing meaningful to grade.
  if (income <= 0) {
    return {
      hasData: false,
      level: "yellow",
      title: "Недостаточно данных",
      summary:
        "Добавьте доход за период — и светофор покажет вашу долговую нагрузку и запас прочности.",
      action: "Внесите доход, чтобы оценить финансовое здоровье.",
      metrics,
    };
  }

  let level: HealthLevel;
  if (debtToIncome >= 0.5 || expense > income) {
    level = "red";
  } else if (debtToIncome >= 0.3 || expenseRatio >= 0.85) {
    level = "yellow";
  } else {
    level = "green";
  }

  const dtiPct = Math.round(debtToIncome * 100);
  const savePct = Math.round(savingsRate * 100);

  let title: string;
  let detail: string;
  let action: string;

  if (level === "red") {
    if (expense > income) {
      title = "Расходы выше доходов";
      detail = `Вы потратили на ${Math.round(
        ((expense - income) / income) * 100
      )}% больше, чем заработали за период.`;
      action =
        "Выберите одну крупную категорию трат и поставьте по ней лимит уже в этом месяце.";
    } else {
      title = "Высокая долговая нагрузка";
      detail = `На платежи по кредитам и займам уходит ${dtiPct}% дохода — это выше безопасного порога ЦБ (50%).`;
      action =
        "Не берите новые кредиты и рассмотрите рефинансирование, чтобы снизить ежемесячный платёж.";
    }
  } else if (level === "yellow") {
    if (debtToIncome >= 0.3) {
      title = "Долговая нагрузка растёт";
      detail = `Кредиты и займы забирают ${dtiPct}% дохода — пока в норме, но близко к зоне риска (30–50%).`;
      action =
        "Постарайтесь не наращивать долги и направьте свободные деньги на досрочное погашение.";
    } else {
      title = "Есть над чем поработать";
      detail = `Расходы съедают почти весь доход — на сбережения остаётся около ${savePct}%.`;
      action =
        "Поставьте цель откладывать фиксированную сумму сразу после зарплаты.";
    }
  } else {
    title = "Финансы под контролем";
    detail =
      debtService > 0
        ? `Долговая нагрузка низкая (${dtiPct}% дохода), и вы сохраняете около ${savePct}% дохода.`
        : `Кредитных платежей нет, и вы сохраняете около ${savePct}% дохода.`;
    action =
      "Так держать: можно увеличить цель накоплений или сформировать подушку на 3–6 месяцев.";
  }

  return {
    hasData: true,
    level,
    title,
    summary: detail,
    action,
    metrics,
  };
}

/**
 * Aggregate income + expenses for the current month into a summary the
 * dashboard and the AI report both consume.
 */
export function summarize(
  income: IncomeEntry[],
  expenses: ExpenseEntry[],
  opts: { period?: Period; currentMonthOnly?: boolean } = {}
): FinanceSummary {
  let inc: IncomeEntry[];
  let exp: ExpenseEntry[];
  let label: string;

  if (opts.period) {
    const p = opts.period;
    inc = income.filter((e) => matchesPeriod(p, e.date));
    exp = expenses.filter((e) => matchesPeriod(p, e.date));
    label = periodLabel(p);
  } else {
    const currentMonthOnly = opts.currentMonthOnly ?? true;
    inc = currentMonthOnly
      ? income.filter((e) => inCurrentMonth(e.date))
      : income;
    exp = currentMonthOnly
      ? expenses.filter((e) => inCurrentMonth(e.date))
      : expenses;
    label = currentMonthOnly ? monthLabel() : "за всё время";
  }

  const totalIncome = inc.reduce((s, e) => s + e.amount, 0);
  const totalExpense = exp.reduce((s, e) => s + e.amount, 0);

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    expenseCount: exp.length,
    incomeCount: inc.length,
    byCategory: buildByCategory(exp, totalExpense),
    incomeByCategory: buildIncomeByCategory(inc, totalIncome),
    usefulness: buildUsefulness(exp),
    periodLabel: label,
  };
}
