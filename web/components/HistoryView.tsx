"use client";
import { useState } from "react";
import type { Cell, SourceInfo, Unit } from "@/lib/data";
import { metric } from "@/lib/budget";
import { formatEurBn, formatNumber, formatPct } from "@/lib/format";
import { change, changeKind, direction, previousYear } from "@/lib/history";
import { useI18n } from "./I18nProvider";
import { TrendChart } from "./TrendChart";
import { DataTable, Segmented, SelectField } from "./ui";
import { Provisional, SourceNote } from "./uiClient";

export interface HistoryData {
  code: string;
  label: string;
  years: string[];
  latestYear: string;
  /** Belgium S13: year -> cell */
  series: Record<string, Cell>;
  /** Belgium S13: year -> flag */
  flags: Record<string, string>;
  source?: SourceInfo;
  beLabel: string;
  /** Same countries as the home page (meta.geos without BE), S13: year -> cell / flag */
  peers: { geo: string; label: string; series: Record<string, Cell>; flags: Record<string, string> }[];
}

export function HistoryView({ data }: { data: HistoryData }) {
  const { t, locale } = useI18n();
  const isTotal = data.code === "TOTAL";
  const [unit, setUnit] = useState<Unit>(isTotal ? "mio_eur" : "pc_tot");
  const [base, setBase] = useState(previousYear(data.years, data.latestYear) ?? data.years[0] ?? data.latestYear);
  const latest = data.latestYear;
  const kind = changeKind(unit);

  const fmt = (v: number | null) => (unit === "mio_eur" ? formatEurBn(v, locale) : formatPct(v, locale));
  const signed = (v: number | null) => {
    if (v == null) return "–";
    const s = v > 0 ? "+" : v < 0 ? "−" : "";
    const n = formatNumber(Math.abs(v), locale);
    return kind === "pct" ? `${s}${locale === "en" ? `${n}%` : `${n} %`}` : `${s}${n} ${t("history.pp")}`;
  };
  const prov = (y: string) => data.flags[y]?.includes("p") ?? false;

  const cur = data.series[latest];
  const ref = data.series[base];
  const delta = change(cur, ref, unit);
  const dir = direction(delta);
  const wordKey = dir === "same" ? "history.same" : kind === "pct" ? (dir === "up" ? "history.more" : "history.less") : dir === "up" ? "history.higher" : "history.lower";

  const unitOptions: { value: Unit; label: string }[] = [
    { value: "mio_eur", label: t("unit.eur_bn") },
    { value: "pc_gdp", label: t("unit.pc_gdp") },
    ...(isTotal ? [] : [{ value: "pc_tot" as Unit, label: t("unit.pc_tot") }]),
  ];
  const yLabel = unit === "mio_eur" ? t("unit.eur_bn") : unit === "pc_gdp" ? t("unit.pc_gdp") : t("unit.pc_tot");
  const notes = [kind === "pp" ? t("history.pp_note") : t("history.nominal_note")].join(" ");
  const range = `${data.years[0]}–${data.years[data.years.length - 1]}`;

  // Country comparison: euro amounts depend on country size, so use a relative base. % of total expenditure is
  // the base for domains; for the TOTAL page it is always 100%, so % of GDP is used there (and when chosen explicitly).
  const cUnit: Unit = isTotal || unit === "pc_gdp" ? "pc_gdp" : "pc_tot";
  const cLabel = cUnit === "pc_gdp" ? t("unit.pc_gdp") : t("unit.pc_tot");
  const pct = (v: number | null) => formatPct(v, locale);
  const pp = (v: number | null) => {
    if (v == null) return "–";
    const s = v > 0 ? "+" : v < 0 ? "−" : "";
    return `${s}${formatNumber(Math.abs(v), locale)} ${t("history.pp")}`;
  };
  const countries = [{ geo: "BE", label: data.beLabel, series: data.series, flags: data.flags }, ...data.peers];
  const cProv = (c: (typeof countries)[number], y: string) => c.flags[y]?.includes("p") ?? false;

  return (
    <div className="space-y-8">
      <div className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-2">
        <Segmented label={t("explorer.unit")} value={unit} onChange={setUnit} options={unitOptions} />
        <SelectField
          label={t("history.compare_year")}
          value={base}
          onChange={setBase}
          options={[...data.years].filter((y) => y !== latest).reverse().map((y) => ({ value: y, label: y }))}
        />
      </div>

      <section aria-labelledby="h-summary" className="rounded border border-line bg-surface p-4">
        <h2 id="h-summary" className="sr-only">{t("history.summary")}</h2>
        <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
          <div>
            <p className="text-sm text-muted">{latest}</p>
            <p className="tnum text-3xl font-semibold">
              {fmt(metric(cur, unit))}
              {prov(latest) && <Provisional />}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted">{base}</p>
            <p className="tnum text-xl">
              {fmt(metric(ref, unit))}
              {prov(base) && <Provisional />}
            </p>
          </div>
          <p className="text-sm" aria-live="polite">
            <span className="tnum text-2xl font-semibold">{signed(delta)}</span>{" "}
            {delta != null && <span className="text-muted">{t(wordKey, { year: base })}</span>}
          </p>
        </div>
        <SourceNote sources={[data.source]} year={`${base}, ${latest}`} provisional={prov(latest) || prov(base)} note={notes} />
      </section>

      <section aria-labelledby="h-trend">
        <h2 id="h-trend" className="mb-3 text-lg font-semibold">{t("history.trend")}</h2>
        <TrendChart
          title={`${data.label} – ${t("history.belgium")}`}
          yLabel={yLabel}
          years={data.years}
          series={[{ id: "BE", label: t("history.belgium"), points: Object.fromEntries(data.years.map((y) => [y, metric(data.series[y], unit)])) }]}
          format={fmt}
        />
        <SourceNote sources={[data.source]} year={range} provisional={data.years.some(prov)} />
      </section>

      <section aria-labelledby="h-peers">
        <h2 id="h-peers" className="mb-1 text-lg font-semibold">{t("history.peers_title")}</h2>
        <p className="mb-3 text-sm text-muted">{unit === "mio_eur" ? t(isTotal ? "history.peers_hint_eur" : "history.peers_hint_eur_tot") : t("history.peers_hint", { unit: cLabel })}</p>
        <TrendChart
          title={`${data.label} – ${t("history.peers_title")}`}
          yLabel={cLabel}
          years={data.years}
          series={countries.map((c) => ({ id: c.geo, label: c.label, points: Object.fromEntries(data.years.map((y) => [y, metric(c.series[y], cUnit)])) }))}
          format={pct}
        />
        <div className="mt-4">
          <DataTable
            caption={`${data.label} – ${cLabel}: ${latest} / ${base}`}
            head={[t("history.country"), latest, base, `${t("history.difference")} (${t("history.pp")})`]}
            rows={countries.map((c) => [
              <span key="c" className={c.geo === "BE" ? "font-semibold" : ""}>{c.label}</span>,
              <span key="l">{pct(metric(c.series[latest], cUnit))}{cProv(c, latest) && <Provisional />}</span>,
              <span key="b">{pct(metric(c.series[base], cUnit))}{cProv(c, base) && <Provisional />}</span>,
              pp(change(c.series[latest], c.series[base], cUnit)),
            ])}
          />
        </div>
        <SourceNote sources={[data.source]} year={range} provisional={countries.some((c) => data.years.some((y) => cProv(c, y)))} note={t("history.pp_note")} />
      </section>

      <section aria-labelledby="h-table">
        <h2 id="h-table" className="mb-3 text-lg font-semibold">{t("history.per_year")}</h2>
        <DataTable
          caption={`${data.label} – ${yLabel}`}
          head={[t("history.year"), yLabel, t(kind === "pct" ? "history.change_prev_pct" : "history.change_prev_pp")]}
          rows={[...data.years].reverse().map((y) => {
            const prev = previousYear(data.years, y);
            return [
              <span key="y">{y}{prov(y) && <Provisional />}</span>,
              fmt(metric(data.series[y], unit)),
              prev ? signed(change(data.series[y], data.series[prev], unit)) : "–",
            ];
          })}
        />
        <SourceNote sources={[data.source]} year={range} provisional={data.years.some(prov)} note={notes} />
      </section>
    </div>
  );
}
