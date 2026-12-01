"use client";
import { useSyncExternalStore } from "react";
import { formatEurMio, formatNumber } from "@/lib/format";
import { mainBudget, vsBudget, type HistPoint } from "@/lib/federalHistory";
import type { SourceInfo } from "@/lib/data";
import { useI18n } from "./I18nProvider";
import { TrendChart } from "./TrendChart";
import { DataTable } from "./ui";
import { SourceNote } from "./uiClient";

export interface FedHistoryData {
  name: string;
  points: HistPoint[];
  sources: SourceInfo[];
  /** localised notes shown under the chart (gaps, detail level, method) */
  notes: string[];
  /** localised source line for the table */
  sourceNote: string;
}

const noSubscribe = () => () => {};

export function FederalHistoryView({ data }: { data: FedHistoryData }) {
  const { t, locale } = useI18n();
  // "?view=approved" (coming from the Approved mode of the federal tab): budgets are the main series, actual a thin line
  const approved = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("view") === "approved",
    () => false,
  );
  const money = (v: number | null) => (v === null ? "–" : formatEurMio(v, locale));
  const pct = (v: number | null) => {
    if (v === null) return "–";
    const n = formatNumber(Math.abs(v), locale);
    return `${v > 0 ? "+" : v < 0 ? "−" : ""}${locale === "en" ? `${n}%` : `${n} %`}`;
  };
  const years = data.points.map((p) => String(p.year));
  const latest = approved
    ? [...data.points].reverse().find((p) => mainBudget(p) !== null)
    : [...data.points].reverse().find((p) => p.realised !== null);
  const latestBudget = latest ? mainBudget(latest) : null;
  const dev = latest && latestBudget ? vsBudget(latest, latestBudget.kind) : null;
  const pts = (k: "realised" | "adjusted" | "initial" | "provisional") => Object.fromEntries(data.points.map((p) => [String(p.year), p[k]]));
  const hasProvisional = data.points.some((p) => p.provisional !== null);
  const range = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : (years[0] ?? "");
  const budgetEmphasis = approved ? ("primary" as const) : ("secondary" as const);
  const budgets = [
    { id: "ADJ", label: t("federal.legend_adjusted"), points: pts("adjusted"), emphasis: budgetEmphasis },
    { id: "INI", label: t("federal.legend_initial"), points: pts("initial"), emphasis: budgetEmphasis },
    ...(hasProvisional ? [{ id: "PROV", label: t("federal.legend_provisional"), points: pts("provisional"), emphasis: budgetEmphasis }] : []),
  ];
  const actual = { id: "BE", label: t("federal.legend_actual_short"), points: pts("realised"), emphasis: approved ? ("thin" as const) : ("primary" as const) };
  const series = approved ? [...budgets, actual] : [actual, ...budgets];
  const head = [t("history.year"), t("federal.legend_initial"), t("federal.legend_adjusted")];
  if (hasProvisional) head.push(t("federal.legend_provisional"));
  head.push(t("federal.legend_actual_short"), t("federal.col_vs_adjusted"), t("federal.col_vs_initial"), t("federal.col_detail"));
  return (
    <div className="space-y-8">
      {latest && (
        <section aria-labelledby="fh-summary" className="rounded border border-line bg-surface p-4">
          <h2 id="fh-summary" className="sr-only">{t("history.summary")}</h2>
          <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            {approved && latestBudget ? (
              <>
                <div>
                  <p className="text-sm text-muted">
                    {t("federal.version_name", { year: latest.year, kind: t(`federal.kind_${latestBudget.kind}`) })}
                  </p>
                  <p className="tnum text-3xl font-semibold">{money(latestBudget.value)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted">{t("federal.col_realised", { year: latest.year })}</p>
                  <p className="tnum text-xl">{money(latest.realised)}</p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-sm text-muted">{t("federal.col_realised", { year: latest.year })}</p>
                  <p className="tnum text-3xl font-semibold">{money(latest.realised)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted">{t("federal.col_adjusted", { year: latest.year })}</p>
                  <p className="tnum text-xl">{money(latest.adjusted)}</p>
                </div>
              </>
            )}
            <p className="text-sm" aria-live="polite">
              <span className="tnum text-2xl font-semibold">{pct(dev)}</span> <span className="text-muted">{t("federal.vs_adjusted_short")}</span>
            </p>
          </div>
          <SourceNote sources={data.sources} year={String(latest.year)} />
        </section>
      )}

      <section aria-labelledby="fh-trend">
        <h2 id="fh-trend" className="mb-3 text-lg font-semibold">{t("history.trend")}</h2>
        <TrendChart
          title={data.name}
          yLabel={t("federal.unit_label")}
          years={years}
          series={series}
          format={(v) => (v === null ? "–" : formatEurMio(v, locale))}
        />
        <SourceNote sources={data.sources} year={range} />
        {data.notes.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted">
            {data.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="fh-table">
        <h2 id="fh-table" className="mb-3 text-lg font-semibold">{t("history.per_year")}</h2>
        <DataTable
          caption={data.name}
          head={head}
          rows={[...data.points].reverse().map((p) => {
            const r = [String(p.year), money(p.initial), money(p.adjusted)];
            if (hasProvisional) r.push(money(p.provisional));
            r.push(money(p.realised), pct(vsBudget(p, "adjusted")), pct(vsBudget(p, "initial")), t(p.detail === "line" ? "federal.detail_line" : "federal.detail_section"));
            return r;
          })}
        />
        <SourceNote sources={data.sources} year={range} note={data.sourceNote} />
      </section>
    </div>
  );
}
