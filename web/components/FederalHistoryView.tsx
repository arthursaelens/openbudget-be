"use client";
import { useState, useSyncExternalStore } from "react";
import { formatRange, isRange } from "@/lib/fedRange";
import { formatNumber } from "@/lib/format";
import { formatUnit, unitFactor, yardstickFallbacks, type FedUnit, type Yardstick } from "@/lib/fedUnits";
import { mainBudget, vsBudget, vsBudgetRange, type HistPoint } from "@/lib/federalHistory";
import type { SourceInfo } from "@/lib/data";
import { InfoToggle } from "./InfoToggle";
import { useI18n } from "./I18nProvider";
import { TrendChart } from "./TrendChart";
import { DataTable, Segmented } from "./ui";
import { SourceNote } from "./uiClient";

export interface FedHistoryData {
  name: string;
  points: HistPoint[];
  sources: SourceInfo[];
  /** localised notes shown under the chart (gaps, detail level, method) */
  notes: string[];
  /** localised explanation shown in an "i" next to the trend heading (e.g. the debt ranges) */
  info?: string[];
  /** source line for the table: message key + variables; {unit} is filled in here from the selected unit */
  sourceNote: { key: string; vars: Record<string, string | number> };
  /** population and GDP per year, for the unit switch (same as the federal tab) */
  yardstick: Yardstick;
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
  // unit switch as on the federal tab: € per inhabitant (default), % of GDP, € million; no yardstick for a year -> "–"
  const [unit, setUnit] = useState<FedUnit>("inhabitant");
  const conv = (v: number | null, year: number): number | null => {
    const k = unitFactor(unit, year, data.yardstick);
    return v === null || k === null ? null : v * k;
  };
  const fmt = (v: number | null) => (v === null ? "–" : formatUnit(v, unit, locale));
  const fallbacks = yardstickFallbacks(unit, data.points.map((p) => p.year), data.yardstick);
  const fbYears = new Set(fallbacks.map(([y]) => y));
  /** a value converted with a fallback yardstick year is marked with "*" */
  const money = (v: number | null, year: number) => (v !== null && fbYears.has(year) ? `${fmt(conv(v, year))}*` : fmt(conv(v, year)));
  /** actual of a point: "X" or "X – Y" when only a range is known (debt row in general-account years) */
  const realisedText = (p: HistPoint) => {
    const lo = conv(p.realised, p.year);
    const hi = conv(p.realisedHigh ?? null, p.year);
    return lo !== null && hi !== null && isRange(lo, hi) ? formatRange(lo, hi, unit, locale) : fmt(lo);
  };
  const isRangePoint = (p: HistPoint) => p.realised !== null && isRange(p.realised, p.realisedHigh);
  const pctRangeText = (p: HistPoint, base: "adjusted" | "initial") => {
    const r = vsBudgetRange(p, base);
    if (!r) return "–";
    return isRangePoint(p) ? t("federal.range_pct", { low: pct(r.low), high: pct(r.high) }) : pct(r.low);
  };
  const sourceNote = [
    t(data.sourceNote.key, { ...data.sourceNote.vars, unit: t(`federal.unit_text_${unit}`) }),
    ...(unit === "mio" ? [] : [t(`federal.unit_source_${unit}`)]),
  ].join("; ");
  const missing = data.points.filter((p) => unitFactor(unit, p.year, data.yardstick) === null).map((p) => p.year);
  const fallbackNote = fallbacks.length > 0 && (
    <>
      {fallbacks.map(([y, u]) => (
        <p key={y}>{t(unit === "gdp" ? "federal.unit_fallback_gdp" : "federal.unit_fallback_population", { year: y, used: u })}</p>
      ))}
    </>
  );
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
  const devText = latest && latestBudget && isRangePoint(latest) ? pctRangeText(latest, latestBudget.kind as "adjusted" | "initial") : pct(dev);
  const pts = (k: "realised" | "adjusted" | "initial" | "provisional") => Object.fromEntries(data.points.map((p) => [String(p.year), conv(p[k], p.year)]));
  const hasRange = data.points.some(isRangePoint);
  const hasProvisional = data.points.some((p) => p.provisional !== null);
  const range = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : (years[0] ?? "");
  const budgetEmphasis = approved ? ("primary" as const) : ("secondary" as const);
  const budgets = [
    { id: "ADJ", label: t("federal.legend_adjusted"), points: pts("adjusted"), emphasis: budgetEmphasis },
    { id: "INI", label: t("federal.legend_initial"), points: pts("initial"), emphasis: budgetEmphasis },
    ...(hasProvisional ? [{ id: "PROV", label: t("federal.legend_provisional"), points: pts("provisional"), emphasis: budgetEmphasis }] : []),
  ];
  const actual = { id: "BE", label: t(hasRange ? "federal.legend_actual_low" : "federal.legend_actual_short"), points: pts("realised"), emphasis: approved ? ("thin" as const) : ("primary" as const) };
  const actualHigh = { id: "BE_HI", label: t("federal.legend_actual_high"), points: Object.fromEntries(data.points.map((p) => [String(p.year), isRangePoint(p) ? conv(p.realisedHigh ?? null, p.year) : null])), emphasis: "thin" as const };
  const actuals = hasRange ? [actual, actualHigh] : [actual];
  const series = approved ? [...budgets, ...actuals] : [...actuals, ...budgets];
  const head = [t("history.year"), t("federal.legend_initial"), t("federal.legend_adjusted")];
  if (hasProvisional) head.push(t("federal.legend_provisional"));
  head.push(t("federal.legend_actual_short"), t("federal.col_vs_adjusted"), t("federal.col_vs_initial"), t("federal.col_detail"));
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end gap-2">
        <Segmented
          label={t("federal.unit")}
          value={unit}
          onChange={setUnit}
          options={[
            { value: "inhabitant", label: t("federal.unit_inhabitant") },
            { value: "gdp", label: t("federal.unit_gdp") },
            { value: "mio", label: t("federal.unit_mio") },
          ]}
        />
        <InfoToggle label={t("federal.info_label", { name: t("federal.unit") })}>
          <p>{t("federal.unit_info")}</p>
          {missing.length > 0 && <p>{t("federal.unit_missing", { year: missing.join(", ") })}</p>}
          {fallbackNote}
        </InfoToggle>
      </div>
      {fallbacks.length > 0 && <div className="space-y-0.5 text-xs text-muted" role="note">{fallbacks.map(([y, u]) => <p key={y}>* ⓘ {t(unit === "gdp" ? "federal.unit_fallback_gdp" : "federal.unit_fallback_population", { year: y, used: u })}</p>)}</div>}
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
                  <p className="tnum text-3xl font-semibold">{money(latestBudget.value, latest.year)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted">{t("federal.col_realised", { year: latest.year })}</p>
                  <p className="tnum text-xl">{realisedText(latest)}</p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-sm text-muted">{t("federal.col_realised", { year: latest.year })}</p>
                  <p className="tnum text-3xl font-semibold">{realisedText(latest)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted">{t("federal.col_adjusted", { year: latest.year })}</p>
                  <p className="tnum text-xl">{money(latest.adjusted, latest.year)}</p>
                </div>
              </>
            )}
            <p className="text-sm" aria-live="polite">
              <span className="tnum text-2xl font-semibold">{devText}</span> <span className="text-muted">{t("federal.vs_adjusted_short")}</span>
            </p>
          </div>
          <SourceNote sources={data.sources} year={String(latest.year)} />
        </section>
      )}

      <section aria-labelledby="fh-trend">
        <h2 id="fh-trend" className="mb-3 text-lg font-semibold">
          {t("history.trend")}
          {data.info && data.info.length > 0 && (
            <InfoToggle label={t("federal.info_label", { name: data.name })}>
              {data.info.map((x) => (
                <p key={x}>{x}</p>
              ))}
            </InfoToggle>
          )}
        </h2>
        <TrendChart
          title={data.name}
          yLabel={unit === "mio" ? t("federal.unit_label") : t(unit === "gdp" ? "federal.unit_gdp" : "federal.unit_inhabitant")}
          years={years}
          series={series}
          format={fmt}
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
            const r = [String(p.year), money(p.initial, p.year), money(p.adjusted, p.year)];
            if (hasProvisional) r.push(money(p.provisional, p.year));
            r.push(realisedText(p), pctRangeText(p, "adjusted"), pctRangeText(p, "initial"), t(p.detail === "line" ? "federal.detail_line" : "federal.detail_section"));
            return r;
          })}
        />
        <SourceNote sources={data.sources} year={range} note={sourceNote} />
      </section>
    </div>
  );
}
