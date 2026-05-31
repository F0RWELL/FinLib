"use client";

import { useEffect } from "react";
import { useBackDismiss } from "@/lib/useBackDismiss";

/**
 * Slide-up drawer anchored to the bottom of the nearest positioned ancestor
 * (the PhoneFrame). Reused for the app menu and the camera action sheet.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  // Hardware/gesture Back closes the sheet instead of leaving the page.
  useBackDismiss(open, onClose);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="absolute inset-0 z-50 flex items-end">
      <div
        className="absolute inset-0 animate-fade-in bg-ink-900/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[88%] w-full animate-slide-up overflow-y-auto rounded-t-3xl bg-white px-5 pb-8 pt-3 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-slate-200" />
        {title && (
          <h2 className="mb-3 text-lg font-bold text-ink-900">{title}</h2>
        )}
        {children}
      </div>
    </div>
  );
}
