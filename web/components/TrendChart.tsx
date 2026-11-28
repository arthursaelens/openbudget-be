"use client";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "./I18nProvider";
import { DataTable, TableToggle } from "./ui";

export interface Series {
  id: string;
  label: string;
  points: Record<string, number | null>; // year -> value
}

const DASH: Record<string, string | undefined> = { EU27_2020: "6 3" };

export function TrendChart({ series, years, format, title, yLabel }: { series: Series[]; years: string[]; format: (v: number | null) => string; title: string; yLabel: string }) {
  const { t } = useI18n();
  const data = years.map((y) => {
    const row: Record<string, string | number | null> = { year: y };
    for (const s of series) row[s.id] = s.points[y] ?? null;
    return row;
  });
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-semibold">{title}</figcaption>
      <div role="img" aria-label={`${title} (${yLabel}). ${t("chart.alt_hint")}`} className="h-72 w-full text-xs">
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
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
        {series.map((s) => (
          <li key={s.id} className="inline-flex items-center gap-1">
            <span className={`inline-block h-0.5 w-5 ${s.id === "BE" ? "h-1 bg-accent" : "bg-peer"}`} />
            <span className={s.id === "BE" ? "font-semibold text-ink" : ""}>{s.label}</span>
          </li>
        ))}
      </ul>
      <TableToggle>
        <DataTable
          caption={title}
          head={[t("table.year"), ...series.map((s) => s.label)]}
          rows={[...years].reverse().map((y) => [y, ...series.map((s) => format(s.points[y] ?? null))])}
        />
      </TableToggle>
    </figure>
  );
}
