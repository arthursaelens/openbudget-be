"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "./I18nProvider";
import { DataTable } from "./ui";
import { TableToggle } from "./uiClient";

// Recharts is only fetched once a chart is (nearly) visible.
const TrendPlot = dynamic(() => import("./TrendPlot"), { ssr: false });

export interface Series {
  id: string;
  label: string;
  points: Record<string, number | null>; // year -> value
  /** "primary" = thick accent line, "secondary" = thin peer line, "thin" = thinnest peer line. Default: BE primary, others secondary. */
  emphasis?: "primary" | "secondary" | "thin";
}

export const emphasisOf = (s: Series) => s.emphasis ?? (s.id === "BE" ? "primary" : "secondary");

/** Mounts children once the box is (nearly) in view. The box has a fixed height, so nothing shifts. */
function WhenVisible({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="h-72 w-full text-xs">
      {seen ? children : null}
    </div>
  );
}

export function TrendChart({ series, years, format, title, yLabel }: { series: Series[]; years: string[]; format: (v: number | null) => string; title: string; yLabel: string }) {
  const { t } = useI18n();
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-semibold">{title}</figcaption>
      <div role="img" aria-label={`${title} (${yLabel}). ${t("chart.alt_hint")}`}>
        <WhenVisible>
          <TrendPlot series={series} years={years} format={format} />
        </WhenVisible>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
        {series.map((s) => (
          <li key={s.id} className="inline-flex items-center gap-1">
            <span className={`inline-block w-5 ${emphasisOf(s) === "primary" ? "h-1 bg-accent" : emphasisOf(s) === "thin" ? "h-px bg-peer" : "h-0.5 bg-peer"}`} />
            <span className={emphasisOf(s) === "primary" ? "font-semibold text-ink" : ""}>{s.label}</span>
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
