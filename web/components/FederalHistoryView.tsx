"use client";
import { formatEurMio, formatNumber } from "@/lib/format";
import { realisedVs, type SectionPoint } from "@/lib/federal";
import { GITHUB_URL } from "@/lib/seo";
import type { SourceInfo } from "@/lib/data";
import { useI18n } from "./I18nProvider";
import { TrendChart } from "./TrendChart";
import { DataTable } from "./ui";
import { SourceNote } from "./uiClient";

export interface FedHistoryData {
  name: string;
  points: SectionPoint[];
  sources: SourceInfo[];
}

export function FederalHistoryView({ data }: { data: FedHistoryData }) {
  const { t, locale } = useI18n();
  const money = (v: number | null) => (v === null ? "–" : formatEurMio(v, locale));
  const pct = (v: number | null) => {
    if (v === null) return "–";
    const n = formatNumber(Math.abs(v), locale);
    return `${v > 0 ? "+" : v < 0 ? "−" : ""}${locale === "en" ? `${n}%` : `${n} %`}`;
  };
  const years = data.points.map((p) => String(p.year));
  const latest = data.points[data.points.length - 1];
  const dev = latest ? realisedVs(latest, "adjusted") : null;
  const pts = (k: "realised" | "adjusted" | "initial") => Object.fromEntries(data.points.map((p) => [String(p.year), p[k]]));
  const range = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : (years[0] ?? "");
  return (
    <div className="space-y-8">
      {latest && (
        <section aria-labelledby="fh-summary" className="rounded border border-line bg-surface p-4">
          <h2 id="fh-summary" className="sr-only">{t("history.summary")}</h2>
          <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            <div>
              <p className="text-sm text-muted">{t("federal.col_realised", { year: latest.year })}</p>
              <p className="tnum text-3xl font-semibold">{money(latest.realised)}</p>
            </div>
            <div>
              <p className="text-sm text-muted">{t("federal.col_adjusted", { year: latest.year })}</p>
              <p className="tnum text-xl">{money(latest.adjusted)}</p>
            </div>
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
          series={[
            { id: "BE", label: t("federal.legend_actual_short"), points: pts("realised") },
            { id: "ADJ", label: t("federal.legend_adjusted"), points: pts("adjusted") },
            { id: "INI", label: t("federal.legend_initial"), points: pts("initial") },
          ]}
          format={(v) => (v === null ? "–" : formatEurMio(v, locale))}
        />
        <SourceNote sources={data.sources} year={range} />
        <p className="mt-2 text-xs text-muted">
          {t("federal.earlier_years")}{" "}
          <a href={`${GITHUB_URL}/issues/51`} rel="noreferrer">#51</a>)
        </p>
      </section>

      <section aria-labelledby="fh-table">
        <h2 id="fh-table" className="mb-3 text-lg font-semibold">{t("history.per_year")}</h2>
        <DataTable
          caption={data.name}
          head={[t("history.year"), t("federal.legend_initial"), t("federal.legend_adjusted"), t("federal.legend_actual_short"), t("federal.col_vs_adjusted"), t("federal.col_vs_initial")]}
          rows={[...data.points].reverse().map((p) => [String(p.year), money(p.initial), money(p.adjusted), money(p.realised), pct(realisedVs(p, "adjusted")), pct(realisedVs(p, "initial"))])}
        />
        <SourceNote sources={data.sources} year={range} note={t("federal.source_note")} />
      </section>
    </div>
  );
}
