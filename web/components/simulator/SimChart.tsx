"use client";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { YearResult } from "@/lib/simulator";

/** Recharts part of the simulator, loaded lazily. Neutral colours only (no party colours). */
export default function SimChart({
  view,
  years,
  comparisons,
  labels,
  format,
}: {
  view: "balance" | "debt";
  years: YearResult[];
  comparisons: { id: string; label: string; years: Record<string, { balance_pc_gdp: number; debt_pc_gdp?: number | null }> }[];
  labels: { plan: string; base: string; ref: string };
  format: (v: number | null) => string;
}) {
  const rows = years.map((y) => {
    const row: Record<string, string | number | null> = {
      year: y.year,
      base: view === "balance" ? y.base_balance_pc : y.base_debt_pc,
      plan: view === "balance" ? y.balance_pc : y.debt_pc,
    };
    for (const c of comparisons) {
      const v = c.years[y.year];
      row[c.id] = v ? (view === "balance" ? v.balance_pc_gdp : (v.debt_pc_gdp ?? null)) : null;
    }
    return row;
  });
  const ref = view === "balance" ? -3 : 60;
  const values = rows.flatMap((r) => Object.entries(r).filter(([k]) => k !== "year").map(([, v]) => v)).filter((v): v is number => typeof v === "number");
  const lo = Math.floor(Math.min(ref, ...values) - 1);
  const hi = Math.ceil(Math.max(ref, ...values) + 1);
  const domain: [number, number] = view === "balance" ? [lo, Math.max(0, hi)] : [Math.min(lo, 50), hi];
  const names: Record<string, string> = { base: labels.base, plan: labels.plan, ...Object.fromEntries(comparisons.map((c) => [c.id, c.label])) };
  return (
    <div className="w-full text-xs">
      <div className="h-72">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 288 }}>
        <LineChart data={rows} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="year" />
          <YAxis domain={domain} tickFormatter={(v: number) => format(v)} width={64} allowDecimals={false} />
          <Tooltip
            formatter={(v, name) => [format(typeof v === "number" ? v : null), names[String(name)] ?? String(name)]}
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}
            itemStyle={{ color: "var(--text)" }}
          />
          <ReferenceLine y={ref} stroke="var(--warn-border)" strokeDasharray="6 4" label={{ value: labels.ref, position: "insideTopRight", fill: "var(--muted)", fontSize: 11 }} />
          {comparisons.map((c) => (
            <Line key={c.id} dataKey={c.id} name={c.id} stroke="var(--peer)" strokeWidth={1.25} strokeDasharray="2 3" dot={false} connectNulls={false} isAnimationActive={false} />
          ))}
          <Line dataKey="base" name="base" stroke="var(--muted)" strokeWidth={2} strokeDasharray="6 3" dot={{ r: 2 }} isAnimationActive={false} />
          <Line dataKey="plan" name="plan" stroke="var(--accent)" strokeWidth={3.5} dot={{ r: 3, fill: "var(--accent)" }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden>
        <li>
          <span className="mr-1 inline-block h-1 w-5 align-middle" style={{ background: "var(--accent)" }} />
          {labels.plan}
        </li>
        <li>
          <span className="mr-1 inline-block w-5 border-t-2 border-dashed align-middle" style={{ borderColor: "var(--muted)" }} />
          {labels.base}
        </li>
        {comparisons.map((c) => (
          <li key={c.id}>
            <span className="mr-1 inline-block w-5 border-t border-dotted align-middle" style={{ borderColor: "var(--peer)" }} />
            {c.label}
          </li>
        ))}
        <li>
          <span className="mr-1 inline-block w-5 border-t-2 border-dashed align-middle" style={{ borderColor: "var(--warn-border)" }} />
          {labels.ref}
        </li>
      </ul>
    </div>
  );
}
