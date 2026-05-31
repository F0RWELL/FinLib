"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type Period,
  dayPeriod,
  rangePeriod,
  periodStart,
  periodEnd,
  isoDate,
} from "@/lib/period";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const MONTHS = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** Mon-based weekday index (0 = Monday … 6 = Sunday). */
function weekStart(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

/**
 * Compact month-grid calendar with a built-in День / Период switch. In "day"
 * mode a single tap applies immediately; in "range" mode the user taps a start
 * and end, then confirms. Disabled days (e.g. Pro-locked months) can't be
 * tapped. Designed to sit inside a dropdown popover.
 */
export function Calendar({
  initial,
  isDisabled,
  disableFuture = false,
  onApply,
}: {
  initial?: Period;
  isDisabled?: (d: Date) => boolean;
  /** Block days after today (and forward month navigation past the current
   * month). Used for income/expense periods — you can't log the future. */
  disableFuture?: boolean;
  onApply: (p: Period) => void;
}) {
  const seed = initial ? periodStart(initial) : new Date();
  const [view, setView] = useState({
    year: seed.getFullYear(),
    month: seed.getMonth(),
  });
  const [mode, setMode] = useState<"day" | "range">(
    initial?.kind === "range" ? "range" : "day"
  );
  const [start, setStart] = useState<Date | null>(
    initial?.kind === "range" ? periodStart(initial) : null
  );
  const [end, setEnd] = useState<Date | null>(
    initial?.kind === "range" ? periodEnd(initial) : null
  );

  const selectedDay =
    mode === "day" && initial?.kind === "day"
      ? isoDate(periodStart(initial))
      : null;

  // Today at midnight — the upper bound when future dates are disabled.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const blocked = (d: Date) =>
    (isDisabled?.(d) ?? false) || (disableFuture && d > today);
  // True once the visible month is the current month, so the user can't page
  // forward into months that haven't happened yet.
  const nextMonthBlocked =
    disableFuture &&
    (view.year > today.getFullYear() ||
      (view.year === today.getFullYear() && view.month >= today.getMonth()));

  const switchMode = (m: "day" | "range") => {
    setMode(m);
    setStart(null);
    setEnd(null);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  };

  const pickDay = (d: Date) => {
    if (blocked(d)) return;
    if (mode === "day") {
      onApply(dayPeriod(d));
      return;
    }
    if (!start || (start && end)) {
      setStart(d);
      setEnd(null);
    } else {
      setEnd(d);
    }
  };

  const inRange = (d: Date) => {
    if (mode !== "range" || !start) return false;
    const hi = end ?? start;
    const [a, b] = start <= hi ? [start, hi] : [hi, start];
    return d >= a && d <= b;
  };
  const isEndpoint = (d: Date) => {
    const k = isoDate(d);
    if (selectedDay && k === selectedDay) return true;
    return (
      (start && k === isoDate(start)) || (end && k === isoDate(end)) || false
    );
  };

  const total = daysInMonth(view.year, view.month);
  const lead = weekStart(view.year, view.month);
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from(
      { length: total },
      (_, i) => new Date(view.year, view.month, i + 1)
    ),
  ];

  const seg = (active: boolean) =>
    `flex-1 rounded-full py-1.5 text-sm font-medium transition ${
      active ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"
    }`;

  return (
    <div>
      {/* День / Период switch */}
      <div className="mb-3 flex rounded-full bg-slate-100 p-1">
        <button onClick={() => switchMode("day")} className={seg(mode === "day")}>
          День
        </button>
        <button
          onClick={() => switchMode("range")}
          className={seg(mode === "range")}
        >
          Период
        </button>
      </div>

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => shiftMonth(-1)}
          className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-slate-100"
          aria-label="Предыдущий месяц"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold text-ink-900">
          {MONTHS[view.month]} {view.year}
        </span>
        <button
          onClick={() => !nextMonthBlocked && shiftMonth(1)}
          disabled={nextMonthBlocked}
          className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
          aria-label="Следующий месяц"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Weekday header */}
      <div className="mt-2 grid grid-cols-7 text-center text-[11px] font-medium text-ink-400">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((d, i) => {
          if (!d) return <div key={`b${i}`} />;
          const disabled = blocked(d);
          const selected = inRange(d);
          const endpoint = isEndpoint(d);
          return (
            <button
              key={isoDate(d)}
              onClick={() => pickDay(d)}
              disabled={disabled}
              className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm transition ${
                endpoint
                  ? "bg-brand-600 font-semibold text-white"
                  : selected
                    ? "bg-brand-50 text-brand-700"
                    : disabled
                      ? "text-ink-300"
                      : "text-ink-700 hover:bg-slate-100 active:scale-95"
              }`}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>

      {/* Whole-month shortcut. Lets the user step back out of a single-day
          selection (or jump to a navigated month) without swiping months. */}
      {mode === "day" && (
        <button
          onClick={() =>
            onApply({ kind: "month", year: view.year, month: view.month })
          }
          className="btn-secondary mt-3 w-full text-sm"
        >
          Весь месяц ({MONTHS[view.month]})
        </button>
      )}

      {/* Range needs an explicit confirm (two taps) */}
      {mode === "range" && (
        <button
          onClick={() => start && end && onApply(rangePeriod(start, end))}
          disabled={!start || !end}
          className="btn-primary mt-3 w-full disabled:opacity-50"
        >
          {start && end ? "Применить" : "Выберите начало и конец"}
        </button>
      )}
    </div>
  );
}
