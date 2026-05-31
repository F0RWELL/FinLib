"use client";

import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/ui/Field";
import { parseNumber } from "@/lib/validation";
import type { MandatoryPayment, Settings } from "@/types/finance";

function uid(): string {
  return "m_" + Math.random().toString(36).slice(2, 9);
}

/**
 * Edits the budget settings that power the "Сколько можно потратить сегодня"
 * hero: payday day, monthly savings goal, and fixed obligatory payments.
 */
export function SettingsForm({
  initial,
  onSubmit,
}: {
  initial: Settings;
  onSubmit: (settings: Settings) => void;
}) {
  const [payday, setPayday] = useState(
    initial.paydayDay ? String(initial.paydayDay) : ""
  );
  const [savings, setSavings] = useState(
    initial.savingsGoal ? String(initial.savingsGoal) : ""
  );
  const [mandatory, setMandatory] = useState<MandatoryPayment[]>(
    initial.mandatory.length
      ? initial.mandatory
      : []
  );

  const addRow = () =>
    setMandatory((m) => [...m, { id: uid(), label: "", amount: 0 }]);

  const updateRow = (id: string, patch: Partial<MandatoryPayment>) =>
    setMandatory((m) => m.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const removeRow = (id: string) =>
    setMandatory((m) => m.filter((r) => r.id !== id));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const paydayNum = Math.round(parseNumber(payday));
    const clean: Settings = {
      paydayDay: paydayNum >= 1 && paydayNum <= 31 ? paydayNum : undefined,
      savingsGoal: parseNumber(savings) > 0 ? parseNumber(savings) : undefined,
      mandatory: mandatory
        .map((r) => ({ ...r, label: r.label.trim(), amount: parseNumber(String(r.amount)) }))
        .filter((r) => r.label && r.amount > 0),
    };
    onSubmit(clean);
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="-mt-1 mb-4 text-sm text-ink-500">
        Эти данные нужны, чтобы посчитать, сколько можно тратить в день. Всё
        хранится только на вашем устройстве.
      </p>

      <Field label="День зарплаты" hint="Число месяца, 1–31. Необязательно">
        <input
          className="input"
          inputMode="numeric"
          value={payday}
          onChange={(e) => setPayday(e.target.value)}
          placeholder="напр. 10"
        />
      </Field>

      <Field
        label="Цель накоплений в месяц"
        hint="Сколько откладываете до «свободных» денег"
      >
        <div className="relative">
          <input
            className="input pr-8"
            inputMode="numeric"
            value={savings}
            onChange={(e) => setSavings(e.target.value)}
            placeholder="0"
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-400">
            ₽
          </span>
        </div>
      </Field>

      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-sm font-medium text-ink-700">
            Обязательные платежи
          </span>
          <button
            type="button"
            onClick={addRow}
            className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Добавить
          </button>
        </div>
        <p className="mb-2 text-xs text-ink-400">
          Аренда, кредиты, подписки — то, что вычитается до свободных денег.
        </p>

        {mandatory.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-ink-400">
            Пока нет обязательных платежей.
          </p>
        ) : (
          <div className="space-y-2">
            {mandatory.map((row) => (
              <div key={row.id} className="flex items-center gap-2">
                <input
                  className="input flex-1"
                  value={row.label}
                  onChange={(e) => updateRow(row.id, { label: e.target.value })}
                  placeholder="Название"
                />
                <div className="relative w-28 shrink-0">
                  <input
                    className="input pr-6 text-right"
                    inputMode="numeric"
                    value={row.amount ? String(row.amount) : ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        amount: parseNumber(e.target.value),
                      })
                    }
                    placeholder="0"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-ink-400">
                    ₽
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-300 transition hover:bg-zone-redbg hover:text-zone-red"
                  aria-label="Удалить платёж"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <button type="submit" className="btn-primary w-full">
        <Check className="h-4 w-4" />
        Сохранить
      </button>
    </form>
  );
}
