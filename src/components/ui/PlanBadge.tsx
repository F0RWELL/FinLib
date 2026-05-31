"use client";

import { Crown } from "lucide-react";

/**
 * Small FREE / PRO pill shown on the profile icon (top-right of the header).
 * Tapping it opens the upgrade / subscription-management modal.
 */
export function PlanBadge({
  isPro,
  className = "",
}: {
  isPro: boolean;
  className?: string;
}) {
  if (isPro) {
    return (
      <span
        className={`inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-400 to-brand-600 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none text-white shadow-sm ${className}`}
      >
        <Crown className="h-2.5 w-2.5" />
        Pro
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none text-ink-500 ${className}`}
    >
      Free
    </span>
  );
}
