"use client";

import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

/** Mix a hex colour toward white by `amt` (0..1) to get a lighter tint. */
function lighten(hex: string, amt: number): string {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const num = parseInt(h, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const mix = (c: number) => Math.round(c + (255 - c) * amt);
  const to2 = (c: number) => mix(c).toString(16).padStart(2, "0");
  return `#${to2(r)}${to2(g)}${to2(b)}`;
}

/**
 * Compact donut chart with a centered total label. Used for both the
 * expense and income breakdowns on the main screen.
 *
 * Each slice is painted with a top→bottom gradient (a lighter tint flowing into
 * the base colour) and the whole ring carries a soft drop shadow, so it reads
 * as a glossy, slightly raised object instead of a flat pie — it catches the
 * eye and matches the app's soft-UI surfaces.
 */
export function CategoryDonut({
  slices,
  centerValue,
  centerLabel,
  size = 180,
}: {
  slices: DonutSlice[];
  centerValue: string;
  centerLabel: string;
  size?: number;
}) {
  const hasData = slices.some((s) => s.value > 0);
  const data = hasData
    ? slices
    : [{ label: "Нет данных", value: 1, color: "#dbe3ee" }];

  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <div
        className="h-full w-full"
        style={{
          filter:
            "drop-shadow(3px 5px 8px rgba(30,58,138,0.22)) drop-shadow(-2px -2px 4px rgba(255,255,255,0.7))",
        }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <defs>
              {data.map((s, i) => (
                <linearGradient
                  key={i}
                  id={`donut-grad-${i}`}
                  x1="0"
                  y1="0"
                  x2="0.35"
                  y2="1"
                >
                  <stop offset="0%" stopColor={lighten(s.color, 0.32)} />
                  <stop offset="100%" stopColor={s.color} />
                </linearGradient>
              ))}
            </defs>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={size * 0.36}
              outerRadius={size * 0.5}
              paddingAngle={hasData && data.length > 1 ? 3 : 0}
              cornerRadius={hasData ? 6 : 0}
              startAngle={90}
              endAngle={-270}
              stroke="#ffffff"
              strokeWidth={hasData ? 1.5 : 0}
            >
              {data.map((s, i) => (
                <Cell key={i} fill={`url(#donut-grad-${i})`} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-medium text-ink-500">
          {centerLabel}
        </span>
        <span className="text-lg font-bold text-ink-900">{centerValue}</span>
      </div>
    </div>
  );
}
