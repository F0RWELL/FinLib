/**
 * Catalog of "action buttons" the AI assistant can offer under its replies —
 * small, tappable chips that take the user straight to the relevant screen
 * (add an expense, open the budget, see the report…), instead of a wall of text.
 *
 * The model only ever emits the stable ids below (on a trailing `ACTIONS:` line);
 * the human-facing labels live here so they stay short and consistent and the
 * model can't invent its own wording. Shared by the server (parse/validate) and
 * the client (render + navigate), so the contract can't drift between them.
 */

export type AssistantActionId =
  | "add_expense"
  | "add_expense_voice"
  | "add_expense_scan"
  | "add_income"
  | "open_report"
  | "open_budget"
  | "open_pro"
  | "show_expenses"
  | "show_income";

export interface AssistantAction {
  id: AssistantActionId;
  label: string;
}

/** Short button captions, keyed by action id. */
export const ASSISTANT_ACTION_LABELS: Record<AssistantActionId, string> = {
  add_expense: "Добавить расход",
  add_expense_voice: "Записать голосом",
  add_expense_scan: "Сканировать чек",
  add_income: "Добавить доход",
  open_report: "Отчёт от ИИ",
  open_budget: "Бюджет и лимиты",
  open_pro: "Перейти на Pro",
  show_expenses: "Показать расходы",
  show_income: "Показать доходы",
};

export function isAssistantActionId(v: string): v is AssistantActionId {
  return Object.prototype.hasOwnProperty.call(ASSISTANT_ACTION_LABELS, v);
}

/**
 * Pull the trailing `ACTIONS: id1, id2` line out of a model reply: returns the
 * cleaned reply (marker stripped) plus up to 3 validated, de-duplicated actions.
 * Tolerant of stray markdown bullets, the Cyrillic colon and `ACTION`/`ACTIONS`.
 */
export function extractAssistantActions(raw: string): {
  reply: string;
  actions: AssistantAction[];
} {
  const text = (raw ?? "").trim();
  if (!text) return { reply: "", actions: [] };

  const match = text.match(/^[ \t>*•\-]*actions?\s*[:：]\s*(.+)$/im);
  if (!match) return { reply: text, actions: [] };

  const seen = new Set<string>();
  const actions: AssistantAction[] = [];
  for (const part of match[1].split(/[,;]+/)) {
    const id = part.trim().toLowerCase();
    if (!isAssistantActionId(id) || seen.has(id)) continue;
    seen.add(id);
    actions.push({ id, label: ASSISTANT_ACTION_LABELS[id] });
    if (actions.length >= 3) break;
  }

  const reply = text
    .replace(match[0], "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    reply: reply || "Готово — выберите действие ниже.",
    actions,
  };
}
