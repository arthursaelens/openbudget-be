"use client";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Series } from "./TrendChart";

const DASH: Record<string, string | undefined> = { EU27_2020: "6 3", ADJ: "6 3", INI: "2 3" };

/** The Recharts part of TrendChart. Loaded lazily (see TrendChart) so Recharts stays out of the initial bundle. */
export default function TrendPlot({ series, years, format }: { series: Series[]; years: string[]; format: (v: number | null) => string }) {
  const data = years.map((y) => {
    const row: Record<string, string | number | null> = { year: y };
    for (const s of series) row[s.id] = s.points[y] ?? null;
    return row;
  });
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 288 }}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="year" />
        <YAxis tickFormatter={(v: number) => format(v)} width={64} />
        <Tooltip
          formatter={(v) => format(typeof v === "number" ? v : null)}
          contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}
          itemStyle={{ color: "var(--text)" }}
        />
        {series
          .filter((s) => s.id !== "BE")
          .map((s) => (
            <Line key={s.id} type="monotone" dataKey={s.id} name={s.label} className="line-peer" strokeWidth={1.5} strokeDasharray={DASH[s.id]} dot={false} connectNulls={false} isAnimationActive={false} />
          ))}
        {series
          .filter((s) => s.id === "BE")
          .map((s) => (
            <Line key={s.id} type="monotone" dataKey={s.id} name={s.label} className="line-be" strokeWidth={3.5} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive={false} />
          ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
