"use client";
import Link from "next/link";
import { useState } from "react";
import type { Cell, LabelGroup, SourceInfo, Unit } from "@/lib/data";
import { extent, label, metric } from "@/lib/budget";
import { formatEurBn, formatPct } from "@/lib/format";
import { useI18n } from "./I18nProvider";
import { Track } from "./Track";
import { TrendChart } from "./TrendChart";
import { Callout, DataTable, Segmented, SelectField } from "./ui";
import { Provisional, SourceNote } from "./uiClient";

export interface DomainData {
  code: string;
  years: string[];
  defaultYear: string;
  geos: string[];
  labels: { cofog: LabelGroup; sector: LabelGroup; na_item: LabelGroup; geo: LabelGroup };
  childCodes: string[];
  /** geo -> year -> cell (S13) */
  series: Record<string, Record<string, Cell>>;
  /** Belgium: sector -> year -> cell */
  levels: Record<string, Record<string, Cell>>;
  /** Belgium S13: year -> nature item -> mio_eur */
  nature: Record<string, Record<string, number | null>>;
  /** Belgium S13: year -> flag */
  flags: Record<string, string>;
  sources: { exp?: SourceInfo };
}

const LEVELS = ["S1311", "S1312", "S1313", "S1314"];
const NATURE = ["D1", "D62", "D632", "D41PAY", "P51G"];

export function DomainView({ data }: { data: DomainData }) {
  const { t, locale } = useI18n();
  const [year, setYear] = useState(data.defaultYear);
  const [unit, setUnit] = useState<Unit>("pc_gdp");
  const geoLabel = (g: string) => label(data.labels.geo, g, locale);
  const fmt = (u: Unit) => (v: number | null) => (u === "mio_eur" ? formatEurBn(v, locale) : formatPct(v, locale));
  const f = fmt(unit);
  const peerUnit: Unit = unit === "mio_eur" ? "pc_gdp" : unit;
  const fp = fmt(peerUnit);
  const provisional = data.flags[year]?.includes("p");

  const trendSeries = data.geos
    .filter((g) => data.series[g])
    .map((g) => ({
      id: g,
      label: geoLabel(g),
      points: Object.fromEntries(data.years.map((y) => [y, metric(data.series[g]?.[y], unit)])),
    }));

  const peerRows = data.geos
    .map((g) => ({ geo: g, v: metric(data.series[g]?.[year], peerUnit) }))
    .sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity));
  const peerDomain = extent(peerRows.map((r) => r.v));

  const levelRows = LEVELS.filter((s) => data.levels[s]);
  const levelDomain = extent(levelRows.map((s) => metric(data.levels[s]?.[year], unit)));
  const natureYear = data.nature[year];
  const natureTotal = data.series.BE?.[year]?.mio_eur ?? null;

  return (
    <div className="space-y-10">
      <div className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-2">
        <SelectField label={t("explorer.year")} value={year} onChange={setYear} options={[...data.years].reverse().map((y) => ({ value: y, label: y }))} />
        <Segmented
          label={t("explorer.unit")}
          value={unit}
          onChange={setUnit}
          options={[
            { value: "pc_gdp", label: t("unit.pc_gdp") },
            { value: "mio_eur", label: t("unit.eur_bn") },
            { value: "pc_tot", label: t("unit.pc_tot") },
          ]}
        />
      </div>

      <section aria-labelledby="d-trend">
        <h2 id="d-trend" className="mb-3 text-lg font-semibold">{t("domain.trend")}</h2>
        <TrendChart
          title={`${label(data.labels.cofog, data.code, locale)} – ${t("domain.be_vs_peers")}`}
          yLabel={unit === "mio_eur" ? t("unit.eur_bn") : unit === "pc_gdp" ? t("unit.pc_gdp") : t("unit.pc_tot")}
          years={data.years}
          series={trendSeries}
          format={f}
        />
        {unit === "mio_eur" && <p className="mt-2 text-xs text-muted">{t("explorer.peers_relative_only")}</p>}
        <SourceNote sources={[data.sources.exp]} year={`${data.years[0]}–${data.years[data.years.length - 1]}`} provisional={Object.values(data.flags).some((x) => x.includes("p"))} />
      </section>

      <section aria-labelledby="d-peers">
        <h2 id="d-peers" className="mb-1 text-lg font-semibold">{t("domain.peers")} – {year}</h2>
        <p className="mb-3 text-sm text-muted">{unit === "mio_eur" ? t("domain.peers_unit_note") : t(`domain.peers_hint_${peerUnit}`)}</p>
        <ul className="space-y-1 rounded border border-line bg-surface p-3">
          {peerRows.map((r) => (
            <li key={r.geo} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)_5rem]">
              <span className={r.geo === "BE" ? "font-semibold" : ""}>{geoLabel(r.geo)}</span>
              <Track value={r.v} peers={[]} domain={peerDomain} highlight={r.geo === "BE"} />
              <span className="tnum text-right">
                {fp(r.v)}
                {r.geo === "BE" && provisional && <Provisional />}
              </span>
            </li>
          ))}
        </ul>
        <SourceNote sources={[data.sources.exp]} year={year} provisional={!!provisional} />
      </section>

      <section aria-labelledby="d-levels">
        <h2 id="d-levels" className="mb-3 text-lg font-semibold">{t("domain.levels")} – {year}</h2>
        <Callout title={t("explorer.not_additive_title")}>{t("explorer.not_additive")}</Callout>
        {levelRows.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t("domain.no_data")}</p>
        ) : (
          <ul className="mt-3 space-y-1 rounded border border-line bg-surface p-3">
            <li className="grid grid-cols-[8rem_minmax(0,1fr)_5rem] items-center gap-3 text-sm sm:grid-cols-[14rem_minmax(0,1fr)_5.5rem]">
              <span className="font-semibold">{label(data.labels.sector, "S13", locale)}</span>
              <span aria-hidden="true" />
              <span className="tnum text-right font-semibold">{f(metric(data.levels.S13?.[year] ?? data.series.BE?.[year], unit))}</span>
            </li>
            {levelRows.map((s) => {
              const v = metric(data.levels[s]?.[year], unit);
              return (
                <li key={s} className="grid grid-cols-[8rem_minmax(0,1fr)_5rem] items-center gap-3 text-sm sm:grid-cols-[14rem_minmax(0,1fr)_5.5rem]">
                  <span>{label(data.labels.sector, s, locale)} <span className="text-xs text-muted">{s}</span></span>
                  <Track value={v} peers={[]} domain={levelDomain} highlight={false} />
                  <span className="tnum text-right">{f(v)}</span>
                </li>
              );
            })}
          </ul>
        )}
        <SourceNote sources={[data.sources.exp]} year={year} />
      </section>

      <section aria-labelledby="d-nature">
        <h2 id="d-nature" className="mb-1 text-lg font-semibold">{t("domain.nature")} – {year}</h2>
        <p className="mb-3 text-sm text-muted">{t("domain.nature_hint")}</p>
        {natureYear ? (
          <DataTable
            caption={t("domain.nature")}
            head={[t("table.item"), t("unit.eur_bn"), t("domain.nature_share")]}
            rows={NATURE.map((n) => {
              const v = natureYear[n] ?? null;
              return [label(data.labels.na_item, n, locale), formatEurBn(v, locale), natureTotal && v !== null ? formatPct((v / natureTotal) * 100, locale) : "–"];
            })}
          />
        ) : (
          <p className="text-sm text-muted">{t("domain.no_data")}</p>
        )}
        <SourceNote sources={[data.sources.exp]} year={year} />
      </section>

      {data.childCodes.length > 0 && (
        <section aria-labelledby="d-children">
          <h2 id="d-children" className="mb-3 text-lg font-semibold">{t("domain.subdomains")}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.childCodes.map((c) => (
              <li key={c} className="rounded border border-line bg-surface px-3 py-2 text-sm">
                <Link href={`/${locale}/budget/${c}/`}>{label(data.labels.cofog, c, locale)}</Link> <span className="text-xs text-muted">{c}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
