"use client";

import { ShieldCheck, AlertTriangle, Siren, type LucideIcon } from "lucide-react";
import type { FinancialHealth, HealthLevel } from "@/types/finance";

/** Per-zone visual config — colors come from the shared `zone` palette. */
const ZONE: Record<
  HealthLevel,
  {
    label: string;
    icon: LucideIcon;
    dot: string; // active light color
    cardBg: string;
    ring: string;
    text: string;
    chipBg: string;
  }
> = {
  green: {
    label: "Зелёный",
    icon: ShieldCheck,
    dot: "bg-zone-green",
    cardBg: "bg-zone-greenbg",
    ring: "ring-zone-green/20",
    text: "text-zone-green",
    chipBg: "bg-white/70",
  },
  yellow: {
    label: "Жёлтый",
    icon: AlertTriangle,
    dot: "bg-zone-yellow",
    cardBg: "bg-zone-yellowbg",
    ring: "ring-zone-yellow/20",
    text: "text-zone-yellow",
    chipBg: "bg-white/70",
  },
  red: {
    label: "Красный",
    icon: Siren,
    dot: "bg-zone-red",
    cardBg: "bg-zone-redbg",
    ring: "ring-zone-red/20",
    text: "text-zone-red",
    chipBg: "bg-white/70",
  },
};

const ORDER: HealthLevel[] = ["red", "yellow", "green"];

/** A small vertical traffic light — only the active level glows. */
function TrafficLight({ level }: { level: HealthLevel }) {
  return (
    <div className="flex shrink-0 flex-col gap-1.5 rounded-full bg-ink-900/85 p-1.5">
      {ORDER.map((l) => {
        const active = l === level;
        return (
          <span
            key={l}
            className={`h-3 w-3 rounded-full transition ${
              active ? ZONE[l].dot : "bg-white/15"
            }`}
            style={active ? { boxShadow: "0 0 8px 1px currentColor" } : undefined}
          />
        );
      })}
    </div>
  );
}

/**
 * «Финансовый светофор» — visual card for the deterministic financial-health
 * verdict. The math is computed in code (computeFinancialHealth); this only
 * renders it. Shown on the Отчёты screen.
 */
export function FinancialHealthCard({ health }: { health: FinancialHealth }) {
  if (!health.hasData) return null;

  const z = ZONE[health.level];
  const Icon = z.icon;
  const m = health.metrics;
  const pct = (r: number) => `${Math.round(r * 100)}%`;

  return (
    <div className={`card ${z.cardBg} p-4 ring-1 ${z.ring}`}>
      <div className="flex items-start gap-3">
        <TrafficLight level={health.level} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Icon className={`h-4 w-4 shrink-0 ${z.text}`} />
            <span className={`text-xs font-bold uppercase tracking-wide ${z.text}`}>
              Финансовый светофор · {z.label}
            </span>
          </div>
          <p className="mt-1 text-base font-bold text-ink-900">{health.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-700">
            {health.summary}
          </p>
        </div>
      </div>

      {/* Key metrics */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Metric
          label="Долговая нагрузка"
          value={pct(m.debtToIncome)}
          chipBg={z.chipBg}
        />
        <Metric
          label="Расходы к доходу"
          value={pct(m.expenseRatio)}
          chipBg={z.chipBg}
        />
        <Metric
          label="Сбережения"
          value={pct(m.savingsRate)}
          chipBg={z.chipBg}
        />
      </div>

      {/* Concrete next step */}
      <div className={`mt-3 rounded-xl ${z.chipBg} px-3 py-2`}>
        <p className="text-xs font-semibold text-ink-500">Что сделать</p>
        <p className="mt-0.5 text-sm text-ink-800">{health.action}</p>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  chipBg,
}: {
  label: string;
  value: string;
  chipBg: string;
}) {
  return (
    <div className={`rounded-xl ${chipBg} px-2 py-2 text-center`}>
      <div className="text-sm font-bold text-ink-900">{value}</div>
      <div className="mt-0.5 text-[10px] leading-tight text-ink-500">{label}</div>
    </div>
  );
}
