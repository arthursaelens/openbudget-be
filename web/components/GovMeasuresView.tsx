"use client";
import Link from "next/link";
import { useState } from "react";
import { extent } from "@/lib/budget";
import { formatUnit, unitFactor, type FedUnit, type Yardstick } from "@/lib/fedUnits";
import { InfoToggle } from "./InfoToggle";
import { useI18n } from "./I18nProvider";
import { Track, type PeerMark } from "./Track";
import { Segmented } from "./ui";

/*
 * Row/bar view of the government-agreement measures, in the visual pattern of the federal explorer
 * (Track, InfoToggle, unit switch). Self-contained copy; switch to the shared components after #59 merges.
 */

export interface GovIndependent {
  name: string;
  amount: number;
}
export interface GovRow {
  id: string;
  title: string;
  /** Government estimate, million euro, + = savings/revenue, - = cost */
  amount: number;
  horizon: string | null;
  basisLabel: string | null;
  estimator: string;
  note: string | null;
  quote: string | null;
  location: string | null;
  source: { title: string; url: string } | null;
  independent: GovIndependent[];
  reviewNotes: string[];
}

export function GovMeasuresView({ rows, yardstick }: { rows: GovRow[]; yardstick: Yardstick }) {
  const { t, locale } = useI18n();
  const [unit, setUnit] = useState<FedUnit>("inhabitant");
  const key = unit === "gdp" ? "gdp" : "population";
  const latest = Math.max(...Object.keys(yardstick[key]).map(Number));
  // factor for a row: horizon year, else the latest year with data (flagged)
  const factorOf = (horizon: string | null) => {
    const exact = horizon ? unitFactor(unit, Number(horizon), yardstick) : null;
    return exact ?? unitFactor(unit, latest, yardstick) ?? 1;
  };
  const usedFallback = unit !== "mio" && rows.some((r) => !r.horizon || unitFactor(unit, Number(r.horizon), yardstick) === null);
  const horizons = [...new Set(rows.map((r) => r.horizon).filter((h): h is string => !!h))].join(", ") || "–";
  const scaled = (r: GovRow, v: number) => Math.abs(v) * factorOf(r.horizon);
  const domain = extent(rows.flatMap((r) => [scaled(r, r.amount), ...r.independent.map((i) => scaled(r, i.amount))]));
  const show = (r: GovRow, v: number) => formatUnit(scaled(r, v), unit, locale);

  const groups = [
    { id: "plus", title: t("proposals.gov_group_plus"), desc: t("proposals.gov_group_plus_desc"), rows: rows.filter((r) => r.amount >= 0).sort((a, b) => b.amount - a.amount) },
    { id: "minus", title: t("proposals.gov_group_minus"), desc: t("proposals.gov_group_minus_desc"), rows: rows.filter((r) => r.amount < 0).sort((a, b) => a.amount - b.amount) },
  ];

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-end gap-2">
          <Segmented
            label={t("proposals.gov_unit")}
            value={unit}
            onChange={setUnit}
            options={[
              { value: "inhabitant", label: t("proposals.gov_unit_inhabitant") },
              { value: "gdp", label: t("proposals.gov_unit_gdp") },
              { value: "mio", label: t("proposals.gov_unit_mio") },
            ]}
          />
          <InfoToggle label={t("proposals.gov_info_label", { name: t("proposals.gov_unit") })}>
            <p>{t("proposals.gov_unit_info", { year: latest })}</p>
          </InfoToggle>
        </div>
        {usedFallback && <p className="mt-1 text-xs text-muted">{t("proposals.gov_unit_fallback", { year: latest, horizon: horizons })}</p>}
        <p className="mt-1 text-xs text-muted">{t("proposals.gov_bar_legend")}</p>
      </div>
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`gov-${g.id}`}>
          <h2 id={`gov-${g.id}`} className="text-lg font-semibold">{g.title}</h2>
          <p className="text-sm text-muted">{g.desc}</p>
          {g.rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t("proposals.gov_group_empty")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line rounded border border-line bg-surface">
              {g.rows.map((r) => {
                const marks: PeerMark[] = r.independent.map((i) => ({
                  geo: `IND-${i.name}`,
                  label: i.name,
                  value: scaled(r, i.amount),
                  text: show(r, i.amount),
                }));
                const indepText = r.independent.map((i) => t("proposals.gov_indep_marker", { name: i.name, text: show(r, i.amount) })).join("; ");
                return (
                  <li key={r.id} className="px-3 py-2">
                    <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_minmax(0,13rem)] md:items-center">
                      <div className="text-sm">
                        <Link href={`/${locale}/proposals/${r.id}/`}>{r.title}</Link>
                        <InfoToggle label={t("proposals.gov_info_label", { name: r.title })}>
                          <p>{r.horizon ? t("proposals.gov_info_horizon", { year: r.horizon }) : t("proposals.gov_info_horizon_none", { year: latest })}</p>
                          <p>{r.basisLabel ? t("proposals.gov_info_basis", { basis: r.basisLabel }) : null}</p>
                          <p>{t("proposals.gov_info_grossnet")}</p>
                          <p>{t("proposals.gov_info_estimator", { name: r.estimator })}</p>
                          {r.note && <p>{r.note}</p>}
                          {r.quote && (
                            <p>
                              <span className="font-semibold">{t("proposals.gov_info_quote")}:</span> “{r.quote}”{r.location ? ` (${r.location})` : ""}
                            </p>
                          )}
                          {r.source && (
                            <p>
                              <span className="font-semibold">{t("proposals.gov_info_source")}:</span>{" "}
                              <a href={r.source.url} rel="noopener noreferrer">{r.source.title}</a>
                            </p>
                          )}
                          {r.reviewNotes.length > 0 && (
                            <div>
                              <p className="font-semibold">{t("proposals.gov_info_review")}</p>
                              {r.reviewNotes.map((n, i) => (
                                <p key={i} className="mt-1">{n}</p>
                              ))}
                            </div>
                          )}
                        </InfoToggle>
                      </div>
                      <Track value={scaled(r, r.amount)} peers={marks} domain={domain} />
                      <div className="tnum text-sm md:text-right">
                        <span className="font-semibold">{show(r, r.amount)}</span>
                        <span className="block text-xs text-muted">
                          {r.independent.length > 0 ? t("proposals.gov_indep", { list: indepText }) : t("proposals.gov_no_indep")}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
