/**
 * Strip common Markdown markers from AI text. The prompts already ask for plain
 * text, but models occasionally slip in **bold** / *italic* / # headings — this
 * is a last-line cleanup so the UI never shows raw asterisks to the user.
 */
export function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*\*(.+?)\*\*\*/g, "$1") // ***bold italic***
    .replace(/\*\*(.+?)\*\*/g, "$1") // **bold**
    .replace(/\*(.+?)\*/g, "$1") // *italic*
    .replace(/`{1,3}([^`]+)`{1,3}/g, "$1") // `code`
    .replace(/^\s{0,3}#{1,6}\s+/gm, "") // # headings
    .replace(/^\s*[-*]\s+/gm, "• "); // bullet markers → •
}

export function formatMoney(value: number): string {
  const rounded = Math.round(value);
  return rounded.toLocaleString("ru-RU") + " ₽";
}

export function formatMoneyShort(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000)
    return (value / 1_000_000).toFixed(1).replace(".0", "") + " млн ₽";
  if (abs >= 10_000)
    return Math.round(value / 1000) + " тыс ₽";
  return formatMoney(value);
}

export function formatPercent(ratio: number, digits = 0): string {
  return (ratio * 100).toFixed(digits) + "%";
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatMonthYear(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
}

const PLURALS: Record<string, [string, string, string]> = {
  month: ["месяц", "месяца", "месяцев"],
  week: ["неделю", "недели", "недель"],
};

export function plural(count: number, key: keyof typeof PLURALS): string {
  const forms = PLURALS[key];
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}
