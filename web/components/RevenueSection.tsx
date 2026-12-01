"use client";
import { useState, type ReactNode } from "react";
import { extent } from "@/lib/budget";
import { actualVs, amountOf, nonTaxSplit, type RevenueMeasure, type RevenueRow, type RevenueVersion, type RevenueYear, type Split } from "@/lib/federalRevenue";
import { fedLabel } from "@/lib/federal";
import { formatEurMio, formatNumber } from "@/lib/format";
import { InfoToggle } from "./InfoToggle";
import { useI18n } from "./I18nProvider";
import { StackTrack, type PeerMark } from "./Track";
import { Segmented } from "./ui";
import { SourceNote } from "./uiClient";

interface Props {
  years: RevenueYear[];
  year: number;
  mode: "approved" | "actual";
  version: RevenueVersion;
  vLabel: (v: RevenueVersion) => string;
  legendLink: (v: RevenueVersion, swatch: ReactNode) => ReactNode;
}

const FPS_PAGE = "https://finance.belgium.be/en/figures_and_analysis/figures";

export function RevenueSection({ years, year, mode, version, vLabel, legendLink }: Props) {
  const { t, locale } = useI18n();
  const [measure, setMeasure] = useState<RevenueMeasure>("net");
  const view = years.find((y) => y.year === year);
  if (!view) return <p className="rounded border border-line bg-surface p-4 text-sm text-muted">{t("federal.rev_none", { year })}</p>;

  const money = (v: number) => formatEurMio(v, locale);
  const pct = (v: number | null) => {
    if (v === null) return "–";
    const n = formatNumber(Math.abs(v), locale);
    return `${v > 0 ? "+" : v < 0 ? "−" : ""}${locale === "en" ? `${n}%` : `${n} %`}`;
  };
  const missing = mode === "approved" && view.totals[version] === null;
  const adjustedMissing = view.adjustedMissing && (mode === "actual" || version === "adjusted");

  // what is drawn as the bar, and the marker(s)
  const barSplit = (r: { actual: Split; initial: Split | null; adjusted: Split | null }): Split | null => (mode === "actual" ? r.actual : r[version]);
  const segs = (s: Split | null) =>
    s === null ? [] : measure === "gross" ? [{ value: s.net, className: "rounded-l-sm bg-accent" }, { value: s.passed_on, className: "rounded-r-sm bg-bar" }] : [{ value: s.net, className: "rounded-sm bg-accent" }];
  const marks = (r: { actual: Split; initial: Split | null; adjusted: Split | null }): PeerMark[] =>
    mode === "actual"
      ? [
          { geo: "ADJ", label: vLabel("adjusted"), value: amountOf(r.adjusted, measure), text: "", style: "bar" },
          { geo: "INI", label: vLabel("initial"), value: amountOf(r.initial, measure), text: "", style: "bar-light" },
        ]
      : [{ geo: "ACT", label: t("federal.legend_actual_short"), value: amountOf(r.actual, measure), text: "", style: "bar" }];
  const barValue = (r: { actual: Split; initial: Split | null; adjusted: Split | null }) => amountOf(barSplit(r), measure);
  const compare = (r: { actual: Split; initial: Split | null; adjusted: Split | null }) =>
    mode === "approved" ? actualVs(r.actual, r[version], measure) : actualVs(r.actual, r.adjusted ?? r.initial, measure);
  const compareKey = mode === "approved" ? "federal.actual_vs" : view.adjustedMissing ? "federal.vs_initial_budget" : "federal.vs_budget";

  const rows: RevenueRow[] = [...view.rows].sort((a, b) => (barValue(b) ?? -1) - (barValue(a) ?? -1));
  // non-tax revenue: nothing is passed on (gross = net); no recipient split, shown as two extra rows below the taxes
  const nt = view.nonTax;
  const nonTaxRows = (["current", "capital"] as const).map((part) => ({
    id: `non_tax_${part}`,
    label: t(`federal.rev_non_tax_${part}`),
    initial: nonTaxSplit(nt.initial?.[part]),
    adjusted: nonTaxSplit(nt.adjusted?.[part]),
    actual: nonTaxSplit(nt.actual?.[part]) as Split,
  }));
  const probable = nt.actual_basis === "probable";
  const totalRow = { actual: view.totals.actual, initial: view.totals.initial, adjusted: view.totals.adjusted };
  const domain = extent([...[...rows, ...nonTaxRows].flatMap((r) => [barValue(r), ...marks(r).map((m) => m.value)])]);
  const totalDomain = extent([barValue(totalRow), ...marks(totalRow).map((m) => m.value)]);

  const rec = view.recipients[mode === "actual" ? "actual" : version];
  const recipientText = rec
    ? t("federal.rev_total_info", {
        eu: money(rec.eu ?? 0),
        regions: money(rec.regions ?? 0),
        communities: money(rec.communities ?? 0),
        social: money(rec.social_security ?? 0),
        misc: money(rec.misc ?? 0),
        net: money(barSplit(totalRow)?.net ?? 0),
      })
    : null;

  const sourceEntries = Object.entries(view.sources)
    .filter(([k]) => k === "fps_finance" || k === "actual" || (mode === "actual" ? true : k === version))
    .map(([k, s]) => ({ id: k, name: s.doc ? `${s.title} (${s.doc})` : s.title, url: k === "fps_finance" ? FPS_PAGE : s.url }));

  const row = (id: string, name: string, r: { actual: Split; initial: Split | null; adjusted: Split | null }, opts: { root?: boolean; info?: ReactNode; dom: [number, number] }) => {
    const bar = barValue(r);
    return (
      <li key={id} className={`px-3 py-2 ${opts.root ? "bg-surface2" : ""}`}>
        <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
          <div className="text-sm">
            <span className={opts.root ? "font-semibold" : ""}>{name}</span>
            {opts.info ? <InfoToggle label={t("federal.info_label", { name })}>{opts.info}</InfoToggle> : null}
          </div>
          <StackTrack segments={segs(barSplit(r))} peers={marks(r)} domain={opts.dom} />
          <div className="tnum text-sm md:text-right">
            <span className="font-semibold">{bar === null ? "–" : money(bar)}</span>
            <span className="block text-xs text-muted">{t(compareKey, { pct: pct(compare(r)) })}</span>
            <span className="sr-only">
              {t("federal.legend_net")}: {money(barSplit(r)?.net ?? 0)}; {t("federal.legend_passed")}: {money(barSplit(r)?.passed_on ?? 0)}
            </span>
          </div>
        </div>
      </li>
    );
  };

  return (
    <section aria-labelledby="rev-h" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="rev-h" className="text-lg font-semibold">
          {t(mode === "actual" ? "federal.rev_heading_actual" : "federal.rev_heading_approved", { year })}
          {adjustedMissing && (
            <InfoToggle label={t("federal.info_label", { name: t("federal.rev_heading_actual", { year }) })}>
              <p>{t("federal.rev_adjusted_missing")}</p>
            </InfoToggle>
          )}
        </h2>
        <Segmented
          label={t("federal.measure")}
          value={measure}
          onChange={setMeasure}
          options={[
            { value: "net", label: t("federal.measure_net") },
            { value: "gross", label: t("federal.measure_gross") },
          ]}
        />
      </div>
      {missing ? (
        <p className="rounded border border-line bg-surface p-4 text-sm text-muted">{t("federal.rev_adjusted_missing")}</p>
      ) : (
        <ul className="divide-y divide-line rounded border border-line bg-surface">
          {row("TOTAL", t("federal.rev_total"), totalRow, { root: true, dom: totalDomain, info: recipientText ? <p>{recipientText}</p> : undefined })}
          {rows.map((r) =>
            row(r.id, fedLabel(r.label, locale), r, {
              dom: domain,
              info: r.id === "pit" ? <p>{t("federal.rev_approx_pit")}</p> : r.id === "cit" ? <p>{t("federal.rev_approx_cit")}</p> : undefined,
            }),
          )}
          {nonTaxRows.map((r) =>
            row(r.id, r.label, r, {
              dom: domain,
              info: probable ? <p>{t("federal.rev_non_tax_probable")}</p> : undefined,
            }),
          )}
        </ul>
      )}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-4 rounded-sm bg-accent" /> {t("federal.legend_net")}</span>
        {measure === "gross" && <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-4 rounded-sm bg-bar" /> {t("federal.legend_passed")}</span>}
        {mode === "actual" ? (
          <>
            {!view.adjustedMissing && legendLink("adjusted", <span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" />)}
            {legendLink("initial", <span aria-hidden="true" className="inline-block h-3 w-1 bg-muted/60" />)}
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" /> {t("federal.legend_actual_short")}</span>
        )}
      </p>
      <SourceNote sources={sourceEntries} year={String(year)} note={t("federal.rev_source_note")} />
    </section>
  );
}
