"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Field } from "@/components/ui/Field";
import { parseNumber } from "@/lib/validation";
import {
  INCOME_CATEGORIES,
  getIncomeCategory,
  type IncomeCategoryId,
} from "@/lib/categories";
import type { IncomeEntry } from "@/types/finance";

export function IncomeForm({
  onSubmit,
  initialCategory = "salary",
  submitLabel = "Добавить доход",
}: {
  onSubmit: (entry: Omit<IncomeEntry, "id">) => void;
  initialCategory?: IncomeCategoryId;
  submitLabel?: string;
}) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<IncomeCategoryId>(initialCategory);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseNumber(amount);
    if (value <= 0) {
      setError("Введите сумму больше нуля");
      return;
    }
    onSubmit({
      amount: value,
      category,
      source: source.trim() || undefined,
      date: new Date().toISOString(),
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <Field label="Сумма" error={error}>
        <div className="relative">
          <input
            className="input pr-8 text-lg font-semibold"
            inputMode="numeric"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError("");
            }}
            placeholder="0"
            autoFocus
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-400">
            ₽
          </span>
        </div>
      </Field>

      <Field label="Тип дохода">
        <div className="grid grid-cols-2 gap-2">
          {INCOME_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                category === c.id
                  ? "border-brand-400 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-ink-500 hover:bg-slate-50"
              }`}
            >
              <span>{c.emoji}</span>
              <span className="truncate">{c.label}</span>
            </button>
          ))}
        </div>
      </Field>

      <Field label="Комментарий" hint="Необязательно">
        <input
          className="input"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder={getIncomeCategory(category).label}
        />
      </Field>

      <button type="submit" className="btn-primary w-full">
        <Check className="h-4 w-4" />
        {submitLabel}
      </button>
    </form>
  );
}
