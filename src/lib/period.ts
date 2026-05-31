/**
 * A selectable analysis period: a whole calendar month, a single day, or an
 * arbitrary date range (от — до). Pure helpers only (labels, matching,
 * derivation) so it stays reusable on the dashboard, the report screen and the
 * URL that carries the choice between them.
 */
export type Period =
  | { kind: "month"; year: number; month: number } // month: 0-11
  | { kind: "day"; year: number; month: number; day: number }
  | { kind: "range"; start: string; end: string }; // ISO yyyy-mm-dd, inclusive

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Local ISO date (no time): "2026-05-30". */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Parse a "yyyy-mm-dd" string into a local Date at midnight. */
function parseIso(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Strip the time part of any ISO timestamp → local midnight ms. */
function dayMs(iso: string): number {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function currentMonthPeriod(now: Date = new Date()): Period {
  return { kind: "month", year: now.getFullYear(), month: now.getMonth() };
}

/** Build a single-day period from a Date. */
export function dayPeriod(d: Date): Period {
  return {
    kind: "day",
    year: d.getFullYear(),
    month: d.getMonth(),
    day: d.getDate(),
  };
}

/** Build a range period from two dates (auto-ordered, inclusive). */
export function rangePeriod(a: Date, b: Date): Period {
  const [start, end] = a <= b ? [a, b] : [b, a];
  return { kind: "range", start: isoDate(start), end: isoDate(end) };
}

/** Year/month pair backing a period (range uses its start). */
function ymOf(p: Period): { year: number; month: number } {
  if (p.kind === "range") {
    const d = parseIso(p.start);
    return { year: d.getFullYear(), month: d.getMonth() };
  }
  return { year: p.year, month: p.month };
}

/** The month that contains a given period (drops day/range specifics). */
export function monthOf(p: Period): Period {
  const { year, month } = ymOf(p);
  return { kind: "month", year, month };
}

/** First/last calendar dates a period spans — handy for seeding a calendar. */
export function periodStart(p: Period): Date {
  if (p.kind === "month") return new Date(p.year, p.month, 1);
  if (p.kind === "day") return new Date(p.year, p.month, p.day);
  return parseIso(p.start);
}
export function periodEnd(p: Period): Date {
  if (p.kind === "month") return new Date(p.year, p.month + 1, 0);
  if (p.kind === "day") return new Date(p.year, p.month, p.day);
  return parseIso(p.end);
}

/** URL/storage-safe key: "m-2026-05" / "d-2026-05-30" / "r-2026-05-01_2026-05-15". */
export function periodKey(p: Period): string {
  if (p.kind === "month") return `m-${p.year}-${pad2(p.month + 1)}`;
  if (p.kind === "day")
    return `d-${p.year}-${pad2(p.month + 1)}-${pad2(p.day)}`;
  return `r-${p.start}_${p.end}`;
}

export function parsePeriodKey(s: string | null | undefined): Period | null {
  if (!s) return null;
  const m = /^m-(\d{4})-(\d{2})$/.exec(s);
  if (m) return { kind: "month", year: +m[1], month: +m[2] - 1 };
  const d = /^d-(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (d) return { kind: "day", year: +d[1], month: +d[2] - 1, day: +d[3] };
  const r = /^r-(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(s);
  if (r) return { kind: "range", start: r[1], end: r[2] };
  return null;
}

export function samePeriod(a: Period, b: Period): boolean {
  return periodKey(a) === periodKey(b);
}

/** "15 мая" */
function dayMonth(d: Date): string {
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}
/** "15 мая 2026 г." */
function dayMonthYear(d: Date): string {
  return d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Sentence form used after "Отчёт за …". */
export function periodLabel(p: Period): string {
  if (p.kind === "month") {
    return new Date(p.year, p.month, 1).toLocaleDateString("ru-RU", {
      month: "long",
      year: "numeric",
    });
  }
  if (p.kind === "day") {
    return dayMonthYear(new Date(p.year, p.month, p.day));
  }
  const s = parseIso(p.start);
  const e = parseIso(p.end);
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    // "1 — 15 мая 2026 г."
    return `${s.getDate()} — ${dayMonthYear(e)}`;
  }
  if (s.getFullYear() === e.getFullYear()) {
    // "1 мая — 15 июня 2026 г."
    return `${dayMonth(s)} — ${dayMonthYear(e)}`;
  }
  // "1 мая 2025 г. — 15 июня 2026 г."
  return `${dayMonthYear(s)} — ${dayMonthYear(e)}`;
}

/** Standalone/title form (capitalized). */
export function periodTitle(p: Period): string {
  return capitalize(periodLabel(p));
}

/** Compact label for the range button: "1.05–15.05". */
export function rangeShortLabel(p: Period): string {
  if (p.kind !== "range") return "Период";
  const s = parseIso(p.start);
  const e = parseIso(p.end);
  const f = (d: Date) => `${d.getDate()}.${pad2(d.getMonth() + 1)}`;
  return `${f(s)}–${f(e)}`;
}

/** Compact label for the donut header: "Май 2026" / "30 мая" / "1.05–15.05". */
export function periodShortLabel(p: Period): string {
  if (p.kind === "month") {
    const m = capitalize(
      new Date(p.year, p.month, 1).toLocaleDateString("ru-RU", { month: "long" })
    );
    return `${m} ${p.year}`;
  }
  if (p.kind === "day") return dayChipLabel(p);
  return rangeShortLabel(p);
}

/** A whole-month period shifted by `delta` months from the given period. */
export function shiftMonthPeriod(p: Period, delta: number): Period {
  const base = periodStart(p);
  const d = new Date(base.getFullYear(), base.getMonth() + delta, 1);
  return { kind: "month", year: d.getFullYear(), month: d.getMonth() };
}

/** Short chip label for a month: "Май", or "Май 25" for other years. */
export function monthChipLabel(p: Period, now: Date = new Date()): string {
  const { year, month } = ymOf(p);
  const base = capitalize(
    new Date(year, month, 1).toLocaleDateString("ru-RU", { month: "long" })
  );
  return year === now.getFullYear() ? base : `${base} ${String(year).slice(2)}`;
}

/** Label for a selected day, e.g. "30 мая". */
export function dayChipLabel(p: Period): string {
  return dayMonth(periodStart(p));
}

export function matchesPeriod(p: Period, iso: string): boolean {
  if (p.kind === "range") {
    const t = dayMs(iso);
    return t >= dayMs(p.start) && t <= dayMs(p.end);
  }
  const d = new Date(iso);
  if (d.getFullYear() !== p.year || d.getMonth() !== p.month) return false;
  return p.kind === "month" || d.getDate() === p.day;
}

/** A month-kind period that is the current calendar month. */
export function isCurrentMonth(p: Period, now: Date = new Date()): boolean {
  return (
    p.kind === "month" &&
    p.year === now.getFullYear() &&
    p.month === now.getMonth()
  );
}

/** Whether a period falls entirely within the current calendar month. */
export function withinCurrentMonth(p: Period, now: Date = new Date()): boolean {
  const inMonth = (d: Date) =>
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  if (p.kind === "range") {
    return inMonth(parseIso(p.start)) && inMonth(parseIso(p.end));
  }
  return p.year === now.getFullYear() && p.month === now.getMonth();
}

/**
 * Months that should appear as quick chips: the current month plus every month
 * that has at least one transaction. Oldest → newest (left to right).
 */
export function availableMonths(dates: string[], now: Date = new Date()): Period[] {
  const set = new Set<string>();
  set.add(`${now.getFullYear()}-${now.getMonth()}`);
  for (const iso of dates) {
    const d = new Date(iso);
    set.add(`${d.getFullYear()}-${d.getMonth()}`);
  }
  return [...set]
    .map((k) => {
      const [y, m] = k.split("-").map(Number);
      return { kind: "month", year: y, month: m } as Period;
    })
    .sort((a, b) => ymOf(a).year - ymOf(b).year || ymOf(a).month - ymOf(b).month);
}
