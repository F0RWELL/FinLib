"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Calendar } from "@/components/Calendar";
import {
  type Period,
  dayPeriod,
  dayChipLabel,
  rangeShortLabel,
} from "@/lib/period";

/**
 * A single pill button that drops down a calendar popover (not a bottom sheet)
 * for picking an exact day (default) or a date range. Reused in the donut
 * header on the dashboard and inside the report period selector.
 */
export function PeriodCalendarButton({
  value,
  onChange,
  isLocked,
  onLockedSelect,
  disableFuture,
  align = "right",
}: {
  value: Period;
  onChange: (p: Period) => void;
  isLocked?: (p: Period) => boolean;
  onLockedSelect?: (p: Period) => void;
  /** Block selecting days/months after today. */
  disableFuture?: boolean;
  /** Which edge the popover hangs from. */
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const active = value.kind === "day" || value.kind === "range";
  const label =
    value.kind === "day"
      ? dayChipLabel(value)
      : value.kind === "range"
        ? rangeShortLabel(value)
        : null;

  const apply = (p: Period) => {
    setOpen(false);
    if (isLocked?.(p)) {
      onLockedSelect?.(p);
      return;
    }
    onChange(p);
  };

  const disabledDay = isLocked
    ? (d: Date) => isLocked(dayPeriod(d))
    : undefined;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition active:scale-95 ${
          active || open
            ? "bg-brand-600 text-white shadow-soft"
            : "bg-slate-100 text-ink-600 hover:bg-slate-200"
        }`}
        aria-label="Выбрать дату или период"
      >
        <CalendarDays className="h-4 w-4" />
        {label && <span className="whitespace-nowrap">{label}</span>}
      </button>

      {open && (
        <div
          className={`absolute top-full z-40 mt-2 w-[300px] max-w-[calc(100vw-2.5rem)] animate-scale-in rounded-2xl border border-slate-100 bg-white p-3 shadow-xl ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          <Calendar
            initial={value}
            isDisabled={disabledDay}
            disableFuture={disableFuture}
            onApply={apply}
          />
        </div>
      )}
    </div>
  );
}
