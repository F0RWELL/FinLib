"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PhoneFrame } from "@/components/ui/PhoneFrame";

/**
 * Shared shell for the Terms / Privacy pages: a back button (returns to wherever
 * the user came from), a title, an "updated" date, and the document body. Kept
 * deliberately plain and readable — the goal is to reassure, not to overwhelm.
 */
export function LegalLayout({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <PhoneFrame>
      <div className="flex flex-1 flex-col overflow-y-auto px-6 pb-12 pt-6">
        <button
          onClick={() => router.back()}
          className="inline-flex w-fit items-center gap-1 text-sm text-ink-500 transition hover:text-ink-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад
        </button>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink-900">
          {title}
        </h1>
        <p className="mt-1 text-xs text-ink-400">Обновлено: {updated}</p>
        <p className="mt-4 text-sm leading-relaxed text-ink-600">{intro}</p>

        <div className="mt-6 space-y-5">{children}</div>
      </div>
    </PhoneFrame>
  );
}

/** One titled block inside a legal document. */
export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold text-ink-900">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-ink-600">
        {children}
      </div>
    </section>
  );
}
