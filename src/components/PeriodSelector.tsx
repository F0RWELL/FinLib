"use client";

import { Lock } from "lucide-react";
import { PeriodCalendarButton } from "@/components/PeriodCalendarButton";
import {
  type Period,
  monthChipLabel,
  periodKey,
  samePeriod,
} from "@/lib/period";

/**
 * Report-screen period control: centered month chips plus a calendar button on
 * the right for an exact day or a date range. (The dashboard uses arrows +
 * swipe instead of chips.) Optional locking gates past periods behind Pro.
 */
export function PeriodSelector({
  months,
  value,
  onChange,
  isLocked,
  onLockedSelect,
}: {
  /** Month chips to offer (oldest → newest). */
  months: Period[];
  value: Period;
  onChange: (p: Period) => void;
  /** Optional: mark a period as Pro-only. */
  isLocked?: (p: Period) => boolean;
  /** Called when a locked period is tapped (e.g. to open the paywall). */
  onLockedSelect?: (p: Period) => void;
}) {
  const pickMonth = (m: Period) => {
    if (isLocked?.(m)) {
      onLockedSelect?.(m);
      return;
    }
    onChange(m);
  };

  return (
    <div className="flex items-center gap-2">
      {/* Month chips — centered, scroll only when they overflow */}
      <div className="-mx-1 flex-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-auto flex w-max gap-2">
          {months.map((m) => {
            const active = value.kind === "month" && samePeriod(value, m);
            const locked = isLocked?.(m) ?? false;
            return (
              <button
                key={periodKey(m)}
                onClick={() => pickMonth(m)}
                className={`flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition active:scale-95 ${
                  active
                    ? "bg-brand-600 text-white shadow-soft"
                    : "bg-slate-100 text-ink-600 hover:bg-slate-200"
                }`}
              >
                {locked && <Lock className="h-3 w-3 opacity-70" />}
                {monthChipLabel(m)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exact day / range */}
      <PeriodCalendarButton
        value={value}
        onChange={onChange}
        isLocked={isLocked}
        onLockedSelect={onLockedSelect}
      />
    </div>
  );
}
