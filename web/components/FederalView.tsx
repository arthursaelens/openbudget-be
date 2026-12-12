"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { extent } from "@/lib/budget";
import { formatDate, formatNumber, formatPct } from "@/lib/format";
import { barValue, formatSignedUnit, formatUnit, yardstickUse, type FedUnit, type Yardstick } from "@/lib/fedUnits";
import { pctChange } from "@/lib/history";
import { formatRange, isRange, pctRange, shareRange } from "@/lib/fedRange";
import type { BalanceRaw } from "@/lib/federalBalance";
import { lineDetailPending } from "@/lib/federalHistory";
import type { RevenueYear } from "@/lib/federalRevenue";
import { budgetOf, dominantIncrease, excludedAmounts, fedLabel, notableDeviation, realisedVs, sumSections, topContributors, versionSlug, type FedGov, type FedGovVersion, type FedLawRef, type FedProgramme, type FedSection, type FedYear, type Fig, type Version } from "@/lib/federal";
import { InfoToggle } from "./InfoToggle";
import { useI18n } from "./I18nProvider";
import { Track, type PeerMark } from "./Track";
import { ActorBadge, Segmented, SelectField } from "./ui";
import { BalanceSection } from "./BalanceSection";
import { RevenueSection } from "./RevenueSection";
import { ViewTabs } from "./ViewTabs";
import { SourceNote } from "./uiClient";

/** Fixed order: actual spending, largest first. */

interface RowData extends Fig {
  code: string;
  name: string;
  sub?: string | null;
  depth: number;
  section?: FedSection;
  programme?: FedProgramme;
}

export function FederalView({ years, governments: governmentsIn, revenue, balances, yardstick, defaultMode = "approved" }: { years: FedYear[]; governments: FedGov[]; revenue: RevenueYear[]; balances: BalanceRaw[]; yardstick: Yardstick; defaultMode?: "approved" | "actual" }) {
  const { t, locale } = useI18n();
  // Actual mode only offers years with actual spending; Approved mode offers every budget version
  const actualYears = years.filter((y) => (y.realisedLevel ?? "line") !== "none");
  const lineYears = years.filter((y) => (y.realisedLevel ?? "line") === "line").map((y) => y.year);
  const latest = (actualYears[actualYears.length - 1] ?? years[years.length - 1]) as FedYear;
  const [year, setYear] = useState(latest.year);
  const [tab, setTab] = useState<"expenditure" | "revenue" | "balance">("expenditure");
  const [mode, setMode] = useState<"approved" | "actual">(defaultMode);
  const [unit, setUnit] = useState<FedUnit>("inhabitant");
  // Most recent government first (dropdown order and default selection)
  const governments = useMemo(() => [...governmentsIn].sort((a, b) => b.start.localeCompare(a.start)), [governmentsIn]);
  const lastGov = governments[0];
  const [govId, setGovId] = useState(lastGov?.id ?? "");
  const gov = governments.find((g) => g.id === govId) ?? lastGov;
  const versionKey = (v: { year: number; kind: string }) => `${v.year}-${v.kind}`;
  const [chosen, setChosen] = useState(() => {
    const vs = lastGov?.versions ?? [];
    return vs.length ? versionKey(vs.filter((v) => v.kind === "adjusted").pop() ?? (vs[vs.length - 1] as FedGovVersion)) : "";
  });
  // Revenue and balance only exist for the budget versions that have a revenue estimate
  const revenueHas = (v: FedGovVersion) => v.kind === "nobudget" || (v.kind !== "provisional" && revenue.find((r) => r.year === v.year)?.totals[v.kind] != null);
  // a version with revenue data but no expenditure data (e.g. 2018 initial) is offered on the Revenue and Balance tabs only
  const versionList = gov ? gov.versions.filter((v) => tab !== "expenditure" || !v.revenueOnly) : [];
  const chosenV = versionList.find((v) => versionKey(v) === chosen) ?? versionList.filter((v) => v.kind === "adjusted").pop() ?? versionList[versionList.length - 1];
  const isNoBudget = mode === "approved" && chosenV?.kind === "nobudget";
  const version: Version = chosenV && chosenV.kind !== "nobudget" ? chosenV.kind : "adjusted";
  const changeGov = (id: string) => {
    setGovId(id);
    const g = governments.find((x) => x.id === id);
    const vs = g?.versions ?? [];
    const pick = vs.filter((v) => v.kind === "adjusted").pop() ?? vs[vs.length - 1];
    if (pick) setChosen(versionKey(pick));
  };
  const [open, setOpen] = useState<Set<string>>(new Set());
  const shownYear = mode === "actual" ? year : (chosenV?.year ?? year);
  const view = years.find((y) => y.year === shownYear) ?? latest;


  const total = sumSections(view.sections);
  const ex = excludedAmounts(view.sections);
  // the measure drawn as the bar, and the markers
  // actual is known per row only when the year has actuals at that level (general-account years: departments only)
  const level = view.realisedLevel ?? "line";
  const actualKnown = (f: Fig, depth: number) => level !== "none" && !f.realisedUnknown && (level === "line" || depth < 2);
  const actualOf = (f: Fig, depth: number): number | null => (actualKnown(f, depth) ? f.realised : null);
  const barOf = (f: Fig, depth = 1): number | null => (mode === "actual" ? actualOf(f, depth) : budgetOf(f, version));
  // upper bound of an actual that is only known as a range (debt row and total in general-account years); `actualOf` is then the lower bound
  const actualHighOf = (f: Fig, depth: number): number | null => {
    const lo = actualOf(f, depth);
    return lo !== null && isRange(lo, f.realisedHigh) ? f.realisedHigh : null;
  };
  const barHighOf = (f: Fig, depth = 1): number | null => (mode === "actual" ? actualHighOf(f, depth) : null);
  // Largest first, on the measure drawn as the bar (actual or the chosen budget version); rows without it fall back to the budget.
  const sizeOf = (f: Fig, depth: number): number | null => barOf(f, depth) ?? budgetOf(f, version);
  const bySize = <T extends Fig & { code: string }>(list: T[], depth: number): T[] =>
    [...list].sort((a, b) => {
      const x = sizeOf(a, depth);
      const y = sizeOf(b, depth);
      if (x === null || y === null) return x === y ? a.code.localeCompare(b.code) : x === null ? 1 : -1;
      return y - x || a.code.localeCompare(b.code);
    });
  const sections = bySize(view.sections.filter((s) => !s.excluded), 1);

  // unit: euro per inhabitant (default), % of GDP or million euro; a year without a yardstick value shows "–"
  const yUse = yardstickUse(unit, view.year, yardstick);
  const k = yUse.factor;
  const money = (v: number | null) => (k === null || v === null ? "–" : formatUnit(v * k, unit, locale));
  const moneyRange = (lo: number | null, hi: number | null) => (lo === null || hi === null || k === null ? money(lo) : formatRange(lo * k, hi * k, unit, locale));
  /** actual as text: "X" or "X – Y" when only a range is known */
  const actualText = (f: Fig, depth: number) => moneyRange(actualOf(f, depth), actualHighOf(f, depth) ?? actualOf(f, depth));
  const signedMoney = (v: number) => (k === null ? "–" : formatSignedUnit(v * k, unit, locale));
  // bars: scaled on the euro amounts, independent of the unit's yardstick
  const sc = barValue;

  // comparison under each value. Actual mode: actual vs the initial budget of the same year.
  // Approved mode: adjusted vs initial of the same year; initial vs initial of the previous year.
  const prevView = years.find((y) => y.year === view.year - 1);
  const prevFig = (r: RowData): Fig | null => {
    if (!prevView) return null;
    if (r.depth === 0) return sumSections(prevView.sections);
    if (r.depth === 1) return prevView.sections.find((x) => x.code === r.code) ?? null;
    const sec = prevView.sections.find((x) => x.code === r.code.split(".")[0]);
    return sec?.programmes.find((x) => x.code === r.code) ?? null;
  };
  const compare = (r: RowData): { pct: number | null; pctHigh?: number; labelKey: string; year?: number } => {
    if (mode === "actual") {
      const hi = actualHighOf(r, r.depth);
      const rng = hi !== null ? pctRange({ low: r.realised, high: hi }, r.initial) : null;
      if (rng) return { pct: rng.low, pctHigh: rng.high, labelKey: "federal.vs_initial_budget_range" };
      return { pct: actualKnown(r, r.depth) && hi === null ? realisedVs(r, "initial") : null, labelKey: "federal.vs_initial_budget" };
    }
    if (version === "provisional") return { pct: null, labelKey: "" };
    if (version === "adjusted") return { pct: r.initial > 0 ? pctChange(r.adjusted, r.initial) : null, labelKey: "federal.vs_initial_year", year: view.year };
    const prev = prevFig(r);
    return { pct: prev && prev.initial > 0 ? pctChange(r.initial, prev.initial) : null, labelKey: "federal.vs_initial_year", year: view.year - 1 };
  };
  const pct = (v: number | null, digits = 1) => {
    if (v === null) return "–";
    const n = formatNumber(Math.abs(v), locale, digits);
    return `${v > 0 ? "+" : v < 0 ? "−" : ""}${locale === "en" ? `${n}%` : `${n} %`}`;
  };
  const toggle = (code: string) =>
    setOpen((prev) => {
      const n = new Set(prev);
      if (!n.delete(code)) n.add(code);
      return n;
    });

  // rows: total, departments, programmes of expanded departments
  const rows: RowData[] = [{ ...total, code: "TOTAL", name: t("federal.total"), depth: 0 }];
  for (const s of sections) {
    rows.push({ ...s, code: s.code, name: fedLabel(s.label, locale), depth: 1, section: s });
    if (open.has(s.code) && (mode === "approved" || level === "line")) {
      for (const p of bySize(s.programmes, 2)) {
        rows.push({ ...p, name: fedLabel(p.label, locale), sub: p.division ? fedLabel(p.division, locale) : null, depth: 2, programme: p });
      }
    }
  }
  const domains = new Map<number, [number, number]>();
  for (const d of [0, 1, 2]) {
    domains.set(d, extent(rows.filter((r) => r.depth === d).flatMap((r) => [sc(barOf(r, d)), sc(barHighOf(r, d)), sc(mode === "actual" ? r.initial : actualOf(r, d)), sc(mode === "actual" ? null : actualHighOf(r, d))])));
  }

  const notes = (r: RowData): ReactNode[] => {
    const out: ReactNode[] = [];
    if (r.section?.code === "51" && r.section.components?.length) {
      const key = mode === "actual" ? "realised" : version === "provisional" ? "adjusted" : version;
      out.push(
        <div key="51">
          <p>{t("federal.note_51")}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {r.section.components
              .filter((c) => Math.abs(c[key]) >= 0.5)
              .slice(0, 8)
              .map((c, i) => (
                <li key={i}>
                  {fedLabel(c.label, locale)}: {money(c[key])}
                </li>
              ))}
          </ul>
        </div>,
      );
    }
    if (r.depth > 0 && mode === "actual" && actualHighOf(r, r.depth) !== null) out.push(<p key="range">{t("federal.range_info_debt", { low: money(r.realised), high: money(r.realisedHigh ?? r.realised) })}</p>);
    if (r.section?.code === "01") out.push(<p key="01">{t("federal.note_01")}</p>);
    if (r.section?.code === "06") out.push(<p key="06">{t("federal.note_06")}</p>);
    if (r.section && level === "line") {
      const prev = years.find((y) => y.year === view.year - 1)?.sections.find((x) => x.code === r.section!.code);
      const dom = dominantIncrease(r.section, prev);
      if (dom && prev) {
        out.push(
          <p key="dominant">
            {t("federal.note_dominant", {
              code: dom.programme.code,
              name: fedLabel(dom.programme.main ?? dom.programme.label, locale),
              budget: money(dom.programme.adjusted),
              actual: money(dom.programme.realised),
              progPrev: money(dom.prevRealised),
              prev: money(prev.realised),
              prevYear: view.year - 1,
              cur: money(r.section.realised),
              share: formatPct(Math.min(dom.share, 1) * 100, locale, 0),
            })}
          </p>,
        );
      }
    }
    if (r.depth > 0) {
      out.push(
        <p key="versions">
          {t("federal.note_versions", { initial: money(r.initial), adjusted: money(r.adjusted), actual: actualText(r, r.depth) })}
        </p>,
      );
    }
    const dev = actualKnown(r, r.depth) && level === "line" ? notableDeviation(r) : null;
    if (dev !== null && r.depth > 0) {
      out.push(
        <p key="dev">
          {t(dev < 0 ? "federal.note_below" : "federal.note_above", { pct: formatPct(Math.abs(dev), locale), actual: money(r.realised), budget: money(r.adjusted) })}
          {r.section && topContributors(r.section.programmes).length > 0 ? (
            <>
              {" "}
              {t("federal.note_contrib")}{" "}
              {topContributors(r.section.programmes)
                .map((c) => `${fedLabel(c.programme.label, locale)} (${signedMoney(c.diff)})`)
                .join("; ")}
              .
            </>
          ) : null}
        </p>,
      );
    }
    const parts: string[] = [];
    if (Math.abs(r.budgetOnly) >= 0.5) parts.push(t("federal.unmatched_budget", { amount: money(r.budgetOnly) }));
    if (Math.abs(r.realisedOnly) >= 0.5) parts.push(t("federal.unmatched_realised", { amount: money(r.realisedOnly) }));
    if (parts.length) out.push(<p key="um">{t("federal.not_matched")}: {parts.join("; ")}. {t("federal.not_matched_hint")}</p>);
    return out;
  };

  const adj = view.match.adjusted;
  const ini = view.match.initial;
  const src = view.sources;
  const bosa = [src.adjusted, src.initial, src.provisional ?? null, src.realised].filter((s, i, a) => s && a.findIndex((x) => x?.file === s.file) === i);

  // revenue and balance exist only for some years (and never for provisional credits)
  const revVersion: "initial" | "adjusted" = version === "provisional" ? "adjusted" : version;
  const noRevenue =
    mode === "approved"
      ? !chosenV || !revenueHas(chosenV)
      : (tab === "revenue" && !revenue.some((r) => r.year === shownYear)) || (tab === "balance" && !balances.some((b) => b.year === shownYear));
  // why a selected version has no revenue/balance data (shown instead of the bars)
  const noRevenueReason = () => {
    if (!chosenV || mode !== "approved") return <p className="text-sm text-muted">{t("federal.not_available_yet", { year: shownYear })}</p>;
    if (chosenV.kind === "provisional") return <p className="text-sm">{t("federal.norev_provisional", { year: chosenV.year })}</p>;
    const ry = revenue.find((r) => r.year === chosenV.year);
    if (chosenV.kind === "adjusted" && ry?.adjustedDoc) {
      return (
        <div className="space-y-2 text-sm">
          <p>{t("federal.norev_targeted", { year: chosenV.year })}</p>
          <p><a href={ry.adjustedDoc.url} rel="noreferrer">{ry.adjustedDoc.title}</a></p>
          <p className="text-muted">{t("federal.versions_hidden_quote", { quote: ry.adjustedDoc.quote })}</p>
        </div>
      );
    }
    const law = chosenV.laws[0];
    if (chosenV.kind === "adjusted" && ry?.adjustedMissing) {
      return (
        <p className="text-sm">
          {t("federal.norev_no_adjustment")}
          {law && <> <a href={law.url} rel="noreferrer">{law.dossier}</a></>}
        </p>
      );
    }
    return (
      <p className="text-sm">
        {t("federal.norev_pending")}
        {law && <> <a href={law.url} rel="noreferrer">{law.dossier}</a></>}
      </p>
    );
  };
  const dateOf = (d: string) => formatDate(d, locale);
  const caretakerTag = (caretaker: boolean) => (caretaker ? ` (${t("federal.caretaker")})` : "");
  const govLabel = (g: FedGov) =>
    g.caretakerFrom ? `${g.name} (${g.caretakerFrom <= g.start ? t("federal.caretaker") : t("federal.caretaker_from", { date: dateOf(g.caretakerFrom) })})` : g.name;
  const versionName = (v: FedGovVersion) =>
    v.kind === "nobudget" ? t("federal.version_nobudget", { year: v.year }) : t("federal.version_name", { year: v.year, kind: t(`federal.kind_${v.kind}`) });
  const lawLine = (l: FedLawRef) => (
    <li key={l.dossier}>
      <a href={l.url} rel="noreferrer">{l.dossier}</a>: {l.title}.{" "}
      {t("federal.law_tabled", { date: dateOf(l.submitted), gov: l.govName + caretakerTag(l.caretaker) })}
      {l.vote ? ` ${t("federal.law_voted", { date: dateOf(l.vote) })}` : ""}
    </li>
  );
  /** The "i" next to the version dropdown: what this version is made of and where it comes from. */
  const versionInfo = (v: FedGovVersion, source: { publisher: string; url: string; file: string } | null, page?: string) => (
    <>
      {v.kind === "provisional" && <p>{t("federal.version_provisional_info", { year: v.year })}</p>}
      {v.kind === "adjusted" && v.laws.length > 1 && <p>{t("federal.version_adjusted_many")}</p>}
      {new Set(v.laws.map((l) => l.govName)).size > 1 && <p>{t("federal.version_multi_gov")}</p>}
      {source && (
        <p>
          {t("federal.version_file")}: <a href={source.url} rel="noreferrer">{source.file}</a> ({source.publisher})
          {page && page !== source.url ? <> · <a href={page} rel="noreferrer">{t("federal.version_page")}</a></> : null}
        </p>
      )}
      <p>{t("federal.version_chamber")}:</p>
      <ul className="ml-4 list-disc">{v.laws.map(lawLine)}</ul>
      {v.context.length > 0 && (
        <>
          <p>{t("federal.version_context")}</p>
          <ul className="ml-4 list-disc">{v.context.map(lawLine)}</ul>
        </>
      )}
    </>
  );
  const versionLink = (v: Version) => `/${locale}/federal/versions/${versionSlug(view.year, v)}/`;
  const vLabel = (v: Version) => t("federal.version_name", { year: view.year, kind: t(`federal.kind_${v}`) });
  // rows with an actual known only as a range (debt row, total): general-account years
  const hasRangeRows = level !== "none" && (actualHighOf(total, 0) !== null || sections.some((x) => actualHighOf(x, 1) !== null));
  const HATCH = "repeating-linear-gradient(45deg, transparent 0 3px, var(--color-surface2, #fff) 3px 5px)";
  const rangeLegend = (swatch: ReactNode) => (
    <span className="inline-flex items-center gap-1 text-muted" title={t("federal.legend_range_title")}>
      {swatch} {t("federal.legend_range")}
    </span>
  );
  const legendLink = (v: Version, swatch: ReactNode) => (
    <Link href={versionLink(v)} className="inline-flex items-center gap-1 text-muted no-underline hover:text-ink hover:underline" title={t("federal.version_open")}>
      {swatch} {vLabel(v)}
    </Link>
  );

  return (
    <div className="space-y-6">
      <ViewTabs
        label={t("explorer.views")}
        value={tab}
        onChange={setTab}
        options={(["expenditure", "revenue", "balance"] as const).map((v) => ({ value: v, label: t(`explorer.view_${v}`) }))}
      />
      <div className="space-y-4 rounded border border-line bg-surface p-4">
        <Segmented
          label={t("federal.mode")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "approved", label: t("federal.mode_approved") },
            { value: "actual", label: t("federal.mode_actual") },
          ]}
        />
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
            {k === null && <p>{t("federal.unit_missing", { year: view.year })}</p>}
            {yUse.fallback && <p>{t(unit === "gdp" ? "federal.unit_fallback_gdp" : "federal.unit_fallback_population", { year: view.year, used: yUse.usedYear ?? "" })}</p>}
          </InfoToggle>
        </div>
        {yUse.fallback && <p className="text-xs text-muted" role="note">ⓘ {t(unit === "gdp" ? "federal.unit_fallback_gdp" : "federal.unit_fallback_population", { year: view.year, used: yUse.usedYear ?? "" })}</p>}
        {mode === "actual" ? (
          <div className="max-w-xs">
            <SelectField label={t("federal.year")} value={String(year)} onChange={(y) => setYear(Number(y))} options={[...actualYears].reverse().map((y) => ({ value: String(y.year), label: String(y.year) }))} />
          </div>
        ) : gov ? (
          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label={t("federal.government")} value={gov.id} onChange={changeGov} options={governments.map((g) => ({ value: g.id, label: govLabel(g) }))} />
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <SelectField
                    label={t("federal.version")}
                    value={chosenV ? versionKey(chosenV) : ""}
                    onChange={setChosen}
                    options={[...versionList].reverse().map((v) => ({ value: versionKey(v), label: versionName(v) }))}
                  />
                </div>
                {chosenV && (
                  <InfoToggle label={t("federal.info_label", { name: t("federal.version") })}>
                    {versionInfo(chosenV, chosenV.kind === "nobudget" ? null : years.find((y) => y.year === chosenV.year)?.sources[chosenV.kind] ?? null, chosenV.kind === "nobudget" ? undefined : years.find((y) => y.year === chosenV.year)?.sources[chosenV.kind]?.page)}
                  </InfoToggle>
                )}
              </div>
            </div>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {gov.parties.map((p) => (
                <ActorBadge key={p.id} name={p.label} color={p.color} />
              ))}
            </p>
          </div>
        ) : null}
      </div>

      {isNoBudget && chosenV ? (
        <section aria-labelledby="nobudget-h" className="rounded border border-line bg-surface p-4 text-sm">
          <h2 id="nobudget-h" className="font-semibold">{versionName(chosenV)}</h2>
          <p className="mt-2">{t(`federal.status_${chosenV.status}`, { date: dateOf(chosenV.since ?? "") })}</p>
          {chosenV.laws.length > 0 && (
            <>
              <p className="mt-2 text-muted">{t("federal.status_source")}:</p>
              <ul className="ml-4 list-disc text-muted">{chosenV.laws.map(lawLine)}</ul>
            </>
          )}
        </section>
      ) : tab === "balance" ? (
        noRevenue ? (
          noRevenueReason()
        ) : (
          <BalanceSection balances={balances} year={shownYear} mode={mode} version={revVersion} vLabel={vLabel} legendLink={legendLink} unit={unit} k={k} />
        )
      ) : tab === "revenue" ? (
        noRevenue ? (
          noRevenueReason()
        ) : (
        <RevenueSection
          years={revenue}
          year={shownYear}
          mode={mode}
          version={revVersion}
          vLabel={vLabel}
          legendLink={legendLink}
          unit={unit}
          k={k}
        />
        )
      ) : (
        <>
          <section aria-labelledby="fed-h">
            <h2 id="fed-h" className="text-lg font-semibold">
              {t(mode === "actual" ? "federal.heading_actual" : "federal.heading_approved", { year: shownYear })}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {mode === "actual" ? (
                <>
                  <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-accent" /> {t("federal.legend_bar_actual", { year: view.year })}</span>
                  {legendLink("initial", <span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" />)}
                  {hasRangeRows && rangeLegend(
                    <span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-accent/45" style={{ backgroundImage: HATCH }} />,
                  )}
                </>
              ) : (
                <>
                  {legendLink(version, <span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-accent" />)}
                  {level !== "none" && (
                    <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" /> {t("federal.legend_actual_short")}</span>
                  )}
                  {hasRangeRows && rangeLegend(<span aria-hidden="true" className="inline-block h-3 w-1 bg-muted/60" />)}
                </>
              )}
            </p>
            <ul className="mt-2 divide-y divide-line rounded border border-line bg-surface">
              {rows.map((r) => {
                const isRoot = r.depth === 0;
                const marker = mode === "actual" ? (view.sources.initial ? r.initial : null) : actualOf(r, r.depth);
                const markerHigh = mode === "actual" ? null : actualHighOf(r, r.depth);
                const marks: PeerMark[] =
                  marker === null
                    ? []
                    : [
                        { geo: mode === "actual" ? "INI" : "ACT", label: mode === "actual" ? vLabel("initial") : t("federal.legend_actual_short"), value: sc(marker), text: mode === "actual" ? money(marker) : actualText(r, r.depth), style: "bar" },
                        ...(markerHigh !== null ? [{ geo: "ACT_HI", label: t("federal.legend_actual_short"), value: sc(markerHigh), text: actualText(r, r.depth), style: "bar-light" as const }] : []),
                      ];
                const cmp = compare(r);
                const n = r.depth === 0 ? [] : notes(r);
                const bar = barOf(r, r.depth);
                const totBar = barOf(total, 0);
                const barHigh = barHighOf(r, r.depth);
                const totHigh = barHighOf(total, 0);
                // share of the total: a range when the row or the total is one (never against a midpoint)
                const shareR =
                  bar !== null && totBar !== null && totBar > 0 && r.depth === 1
                    ? totHigh !== null
                      ? shareRange({ low: bar, high: barHigh ?? bar }, { low: totBar, high: totHigh })
                      : { low: (bar / totBar) * 100, high: (bar / totBar) * 100 }
                    : null;
                const shareText = shareR === null ? null : formatPct(shareR.low, locale) === formatPct(shareR.high, locale) ? formatPct(shareR.low, locale) : `${formatNumber(shareR.low, locale, 1)} – ${formatPct(shareR.high, locale)}`;
                const rangeText = bar !== null && barHigh !== null ? moneyRange(bar, barHigh) : null;
                const hasProgs = r.depth === 1 && (r.section?.programmes.length ?? 0) > 0;
                const expandable = hasProgs && (mode === "approved" || level === "line");
                return (
                  <li key={`${r.depth}-${r.code}`} className={`px-3 py-2 ${isRoot ? "bg-surface2" : ""}`} style={{ paddingLeft: `${0.75 + Math.max(r.depth - 1, 0) * 1.25}rem` }}>
                    <div className="flex items-start gap-3">
                    <div className="grid min-w-0 flex-1 gap-x-4 gap-y-1 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
                      <div className="flex items-start gap-2 text-sm">
                        {expandable ? (
                          <button
                            type="button"
                            onClick={() => toggle(r.code)}
                            aria-expanded={open.has(r.code)}
                            aria-label={`${open.has(r.code) ? t("explorer.collapse") : t("explorer.expand")}: ${r.name}`}
                            className="mt-0.5 h-5 w-5 shrink-0 rounded border border-line text-xs leading-none hover:bg-surface2"
                          >
                            {open.has(r.code) ? "−" : "+"}
                          </button>
                        ) : (
                          <span className="w-5 shrink-0" />
                        )}
                        <span className={isRoot ? "font-semibold" : ""}>
                          {r.name}
                          {r.depth > 0 && <span className="ml-1 text-xs text-muted">{r.code}</span>}
                          {r.sub && r.sub !== r.name ? <span className="block text-xs text-muted">{r.sub}</span> : null}
                          {isRoot ? (
                            <InfoToggle label={t("federal.info_label", { name: r.name })}>
                              <div className="space-y-2">
                                <p>
                                  {t("federal.total_info", {
                                    repayment: money(mode === "actual" ? actualOf(ex.repayment, 0) : budgetOf(ex.repayment, version)),
                                    securities: money(mode === "actual" ? actualOf(ex.securities, 0) : budgetOf(ex.securities, version)),
                                  })}
                                </p>
                                {mode === "actual" && barHigh !== null && bar !== null && <p>{t("federal.range_info_total", { low: money(bar), high: money(barHigh) })}</p>}
                                {mode === "actual" && level === "section" && (
                                  <>
                                    <p>{t("federal.section_level_info", { year: view.year })}</p>
                                    {lineDetailPending(view.year, lineYears) && <p>{t("federal.section_level_pending", { year: view.year, next: view.year + 2 })}</p>}
                                    {r.realisedUnknown && <p>{t("federal.total_unknown_info")}</p>}
                                  </>
                                )}
                              </div>
                            </InfoToggle>
                          ) : (
                            n.length > 0 && <InfoToggle label={t("federal.info_label", { name: r.name })}>{n}</InfoToggle>
                          )}
                        </span>
                      </div>
                      <Track value={sc(bar)} valueHigh={sc(barHigh)} peers={marks} domain={domains.get(r.depth) ?? [0, 1]} />
                      <div className="tnum text-sm md:text-right">
                        {rangeText !== null && bar !== null && barHigh !== null ? (
                          <>
                            <span className="font-semibold" aria-hidden="true">{rangeText}</span>
                            <span className="sr-only">{t("federal.range_aria", { low: money(bar), high: money(barHigh) })}</span>
                          </>
                        ) : (
                          <span className="font-semibold">{money(bar)}</span>
                        )}
                        {shareText !== null && <span className="text-xs text-muted"> · {shareText}</span>}
                        {cmp.pct !== null && (
                          <span className="block text-xs text-muted">
                            {cmp.pctHigh !== undefined
                              ? t(cmp.labelKey, { low: pct(cmp.pct), high: pct(cmp.pctHigh) })
                              : t(cmp.labelKey, { pct: pct(cmp.pct), year: cmp.year ?? "" })}
                          </span>
                        )}
                        {marks[0] && <span className="sr-only">{marks[0].label}: {marks[0].text}</span>}
                      </div>
                    </div>
                    {r.depth === 1 && (
                      <Link
                        href={`/${locale}/federal/${r.code}/history/${mode === "approved" ? "?view=approved" : ""}`}
                        aria-label={t("history.button_aria", { domain: r.name })}
                        className="shrink-0 rounded border border-line px-1.5 py-0.5 text-xs font-normal text-muted no-underline hover:bg-surface2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        {t("history.button")}
                      </Link>
                    )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <SourceNote
              sources={bosa.map((s, i) => ({ id: `bosa${i}`, name: `${s!.publisher}: ${s!.file}`, url: s!.url, updated: s!.reference_date ?? undefined }))}
              year={t("federal.source_years", { year })}
              note={t(level === "line" ? "federal.source_note" : level === "section" ? "federal.source_note_section" : "federal.source_note_budget")}
            />
            {(locale === "en" || locale === "de") && <p className="text-xs text-muted">{t("federal.label_fallback")}</p>}
          </section>

          {level === "line" && (
          <details className="rounded border border-line bg-surface px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium">{t("federal.unmatched_list", { count: view.unmatchedLines.length })}</summary>
            <p className="mt-2 text-xs text-muted">
              {t("federal.match_text", {
                year,
                budget: formatPct((adj?.budget_abs_share_matched ?? 0) * 100, locale),
                realised: formatPct((adj?.realised_abs_share_matched ?? 0) * 100, locale),
                ibudget: formatPct((ini?.budget_abs_share_matched ?? 0) * 100, locale),
                irealised: formatPct((ini?.realised_abs_share_matched ?? 0) * 100, locale),
              })}
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-xs tnum">
                <thead>
                  <tr>
                    <th scope="col" className="border-b border-line px-2 py-1 text-left">{t("federal.line")}</th>
                    <th scope="col" className="border-b border-line px-2 py-1 text-left">{t("federal.kind")}</th>
                    <th scope="col" className="border-b border-line px-2 py-1 text-right">{t("federal.col_adjusted", { year })}</th>
                    <th scope="col" className="border-b border-line px-2 py-1 text-right">{t("federal.col_realised", { year })}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.unmatchedLines.map((u) => (
                    <tr key={u.code} className="odd:bg-surface2/50">
                      <th scope="row" className="px-2 py-1 text-left font-normal"><span className="text-muted">{u.section}</span> {fedLabel(u.label, locale)}</th>
                      <td className="px-2 py-1">{t(u.kind === "budget_only" ? "federal.kind_budget_only" : "federal.kind_realised_only")}</td>
                      <td className="px-2 py-1 text-right">{money(u.adjusted)}</td>
                      <td className="px-2 py-1 text-right">{money(u.realised)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          )}
        </>
      )}
    </div>
  );
}
