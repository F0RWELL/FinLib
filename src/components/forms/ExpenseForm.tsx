"use client";

import { useRef, useState } from "react";
import { Check, Camera, Loader2, Sparkles } from "lucide-react";
import { Field } from "@/components/ui/Field";
import { parseNumber } from "@/lib/validation";
import { CATEGORIES, getCategory, type CategoryId } from "@/lib/categories";
import { USEFULNESS_OPTIONS } from "@/lib/usefulness";
import type { ExpenseEntry, ReceiptItem, Usefulness } from "@/types/finance";
import type { ReceiptScanResponse } from "@/ai/aiProvider";
import { aiFetch } from "@/lib/aiFetch";

function dominantCategory(items: ReceiptItem[]): CategoryId {
  const sums = new Map<CategoryId, number>();
  for (const i of items)
    sums.set(i.category, (sums.get(i.category) ?? 0) + i.amount);
  let best: CategoryId = "other";
  let max = -1;
  for (const [c, sum] of sums) {
    if (sum > max) {
      max = sum;
      best = c;
    }
  }
  return best;
}

export function ExpenseForm({
  onSubmit,
  submitLabel = "Добавить расход",
  showScanner = true,
  initialScan,
}: {
  onSubmit: (entry: Omit<ExpenseEntry, "id">) => void;
  submitLabel?: string;
  /** Show the in-form "сфотографировать чек" button. */
  showScanner?: boolean;
  /** Prefill from a receipt already scanned via the camera flow. */
  initialScan?: ReceiptScanResponse;
}) {
  const [amount, setAmount] = useState(
    initialScan ? String(initialScan.total) : ""
  );
  const [title, setTitle] = useState(initialScan?.title ?? "");
  const [category, setCategory] = useState<CategoryId>(
    initialScan ? dominantCategory(initialScan.items) : "groceries"
  );
  const [usefulness, setUsefulness] = useState<Usefulness | null>(null);
  const [items, setItems] = useState<ReceiptItem[] | null>(
    initialScan?.items ?? null
  );
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setScanError("");
    try {
      const res = await aiFetch("/api/ai/categorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: file.name }),
      });
      if (!res.ok) throw new Error("scan failed");
      const data = (await res.json()) as ReceiptScanResponse;
      setItems(data.items);
      setAmount(String(data.total));
      setTitle(data.title);
      setCategory(dominantCategory(data.items));
    } catch {
      setScanError("Не удалось распознать чек. Введите расход вручную.");
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseNumber(amount);
    if (value <= 0) {
      setError("Введите сумму больше нуля");
      return;
    }
    onSubmit({
      amount: value,
      title: title.trim() || getCategory(category).label,
      category,
      date: new Date().toISOString(),
      usefulness: usefulness ?? undefined,
      items: items ?? undefined,
      fromReceipt: items ? true : undefined,
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      {/* Receipt scan */}
      {showScanner && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickFile}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={scanning}
            className="mb-3 flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-4 py-3 text-left transition hover:bg-brand-50 disabled:opacity-60"
          >
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-600 text-white">
              {scanning ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Camera className="h-5 w-5" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-ink-900">
                {scanning ? "Распознаём чек…" : "Сфотографировать чек"}
              </span>
              <span className="block text-xs text-ink-500">
                ИИ сам разложит покупки по категориям
              </span>
            </span>
          </button>

          {scanError && (
            <p className="mb-3 rounded-lg bg-zone-redbg px-3 py-2 text-xs text-zone-red">
              {scanError}
            </p>
          )}
        </>
      )}

      {items && (
        <div className="mb-4 rounded-xl border border-slate-100 bg-slate-50 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5" />
            Распознано {items.length} позиций
          </div>
          <ul className="space-y-1">
            {items.map((it, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span>{getCategory(it.category).emoji}</span>
                  <span className="truncate text-ink-700">{it.name}</span>
                </span>
                <span className="font-medium text-ink-900">{it.amount} ₽</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(showScanner || items) && (
        <div className="my-3 flex items-center gap-3 text-xs text-ink-400">
          <span className="h-px flex-1 bg-slate-100" />
          {items ? "проверьте и сохраните" : "или введите вручную"}
          <span className="h-px flex-1 bg-slate-100" />
        </div>
      )}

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
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-400">
            ₽
          </span>
        </div>
      </Field>

      <Field label="Описание">
        <input
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="На что потратили"
        />
      </Field>

      <Field label="Категория">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {CATEGORIES.map((c) => (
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

      <Field label="Насколько полезной была трата?" hint="Можно пропустить — но это и есть главная фишка">
        <div className="grid grid-cols-2 gap-2">
          {USEFULNESS_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() =>
                setUsefulness((cur) => (cur === o.id ? null : o.id))
              }
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                usefulness === o.id
                  ? o.active
                  : "border-slate-200 bg-white text-ink-500 hover:bg-slate-50"
              }`}
            >
              <span>{o.emoji}</span>
              <span>{o.label}</span>
            </button>
          ))}
        </div>
      </Field>

      <button type="submit" className="btn-primary w-full">
        <Check className="h-4 w-4" />
        {submitLabel}
      </button>
    </form>
  );
}
