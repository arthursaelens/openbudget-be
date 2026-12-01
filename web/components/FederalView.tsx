"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { extent } from "@/lib/budget";
import { formatEurMio, formatNumber, formatPct, formatSignedAmount } from "@/lib/format";
import type { BalanceRaw } from "@/lib/federalBalance";
import type { RevenueYear } from "@/lib/federalRevenue";
import { dominantIncrease, excludedAmounts, fedLabel, notableDeviation, realisedVs, sortRows, sumSections, topContributors, versionSlug, type FedGov, type FedProgramme, type FedSection, type FedYear, type Fig, type Version } from "@/lib/federal";
import { InfoToggle } from "./InfoToggle";
import { useI18n } from "./I18nProvider";
import { Track, type PeerMark } from "./Track";
import { ActorBadge, Segmented, SelectField } from "./ui";
import { BalanceSection } from "./BalanceSection";
import { RevenueSection } from "./RevenueSection";
import { ViewTabs } from "./ViewTabs";
import { SourceNote } from "./uiClient";

/** Fixed order: actual spending, largest first. */
const SORT = { key: "realised", dir: "desc" } as const;

interface RowData extends Fig {
  code: string;
  name: string;
  sub?: string | null;
  depth: number;
  section?: FedSection;
  programme?: FedProgramme;
}

export function FederalView({ years, governments, revenue, balances }: { years: FedYear[]; governments: FedGov[]; revenue: RevenueYear[]; balances: BalanceRaw[] }) {
  const { t, locale } = useI18n();
  const latest = years[years.length - 1] as FedYear;
  const [year, setYear] = useState(latest.year);
  const [tab, setTab] = useState<"expenditure" | "revenue" | "balance">("expenditure");
  const [mode, setMode] = useState<"approved" | "actual">("actual");
  const lastGov = governments[governments.length - 1];
  const [govId, setGovId] = useState(lastGov?.id ?? "");
  const gov = governments.find((g) => g.id === govId) ?? lastGov;
  const versionKey = (v: { year: number; kind: Version }) => `${v.year}-${v.kind}`;
  const [chosen, setChosen] = useState(() => {
    const vs = lastGov?.versions ?? [];
    return vs.length ? versionKey(vs.filter((v) => v.kind === "adjusted").pop() ?? (vs[vs.length - 1] as { year: number; kind: Version })) : "";
  });
  // Revenue and balance only exist for the budget versions that have a revenue estimate
  const revenueHas = (v: { year: number; kind: Version }) => revenue.find((r) => r.year === v.year)?.totals[v.kind] != null;
  const versionList = gov ? (tab === "expenditure" ? gov.versions : gov.versions.filter(revenueHas)) : [];
  const hiddenVersions = gov && tab !== "expenditure" ? gov.versions.filter((v) => !revenueHas(v)) : [];
  const hiddenDoc = revenue.find((r) => hiddenVersions.some((v) => v.year === r.year))?.adjustedDoc ?? null;
  const chosenV = versionList.find((v) => versionKey(v) === chosen) ?? versionList.filter((v) => v.kind === "adjusted").pop() ?? versionList[versionList.length - 1];
  const version: Version = chosenV?.kind ?? "adjusted";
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
  const sort = SORT;

  const sections = useMemo(
    () => sortRows(view.sections.filter((s) => !s.excluded), sort.key, sort.dir, (s) => fedLabel(s.label, locale), locale),
    [view, locale, sort.key, sort.dir],
  );
  const total = sumSections(view.sections);
  const ex = excludedAmounts(view.sections);
  // the measure drawn as the bar, and the markers
  const barOf = (f: Fig) => (mode === "actual" ? f.realised : f[version]);
  const base = mode === "actual" ? "adjusted" : version;
  const basePct = (f: Fig) => realisedVs(f, base);

  const money = (v: number) => formatEurMio(v, locale);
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
    if (open.has(s.code)) {
      for (const p of sortRows(s.programmes, sort.key, sort.dir, (x) => fedLabel(x.label, locale), locale)) {
        rows.push({ ...p, name: fedLabel(p.label, locale), sub: p.division ? fedLabel(p.division, locale) : null, depth: 2, programme: p });
      }
    }
  }
  const domains = new Map<number, [number, number]>();
  for (const d of [0, 1, 2]) {
    domains.set(d, extent(rows.filter((r) => r.depth === d).flatMap((r) => [r.realised, r.adjusted, r.initial])));
  }

  const notes = (r: RowData): ReactNode[] => {
    const out: ReactNode[] = [];
    if (r.section?.code === "51" && r.section.components?.length) {
      const key = mode === "actual" ? "realised" : version;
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
    if (r.section?.code === "01") out.push(<p key="01">{t("federal.note_01")}</p>);
    if (r.section?.code === "06") out.push(<p key="06">{t("federal.note_06")}</p>);
    if (r.section) {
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
              prev: money(prev.realised),
              prevYear: view.year - 1,
              cur: money(r.section.realised),
              share: formatPct(dom.share * 100, locale, 0),
            })}
          </p>,
        );
      }
    }
    const dev = notableDeviation(r);
    if (dev !== null && r.depth > 0) {
      out.push(
        <p key="dev">
          {t(dev < 0 ? "federal.note_below" : "federal.note_above", { pct: formatPct(Math.abs(dev), locale), actual: money(r.realised), budget: money(r.adjusted) })}
          {r.section && topContributors(r.section.programmes).length > 0 ? (
            <>
              {" "}
              {t("federal.note_contrib")}{" "}
              {topContributors(r.section.programmes)
                .map((c) => `${fedLabel(c.programme.label, locale)} (${formatSignedAmount(c.diff, locale)})`)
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
  const bosa = [src.adjusted, src.initial, src.realised].filter((s, i, a) => s && a.findIndex((x) => x?.file === s.file) === i);

  const versionLink = (v: Version) => `/${locale}/federal/versions/${versionSlug(view.year, v)}/`;
  const vLabel = (v: Version) => t("federal.version_name", { year, kind: t(`federal.kind_${v}`) });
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
            { value: "actual", label: t("federal.mode_actual") },
            { value: "approved", label: t("federal.mode_approved") },
          ]}
        />
        {mode === "actual" ? (
          <div className="max-w-xs">
            <SelectField label={t("federal.year")} value={String(year)} onChange={(y) => setYear(Number(y))} options={[...years].reverse().map((y) => ({ value: String(y.year), label: String(y.year) }))} />
          </div>
        ) : gov ? (
          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label={t("federal.government")} value={gov.id} onChange={changeGov} options={governments.map((g) => ({ value: g.id, label: g.name }))} />
              <SelectField
                label={t("federal.version")}
                value={chosenV ? versionKey(chosenV) : ""}
                onChange={setChosen}
                options={[...versionList].reverse().map((v) => ({ value: versionKey(v), label: t("federal.version_name", { year: v.year, kind: t(`federal.kind_${v.kind}`) }) }))}
              />
            </div>
            {hiddenVersions.length > 0 && (
              <p className="text-xs text-muted">
                {t("federal.versions_hidden", { versions: hiddenVersions.map((v) => t("federal.version_name", { year: v.year, kind: t(`federal.kind_${v.kind}`) })).join(", ") })}
                <InfoToggle label={t("federal.info_label", { name: t("federal.version") })}>
                  <p>{t("federal.versions_hidden_info")}</p>
                  {hiddenDoc && (
                    <>
                      <p>
                        <a href={hiddenDoc.url} rel="noreferrer">{hiddenDoc.title}</a>
                      </p>
                      <p>{t("federal.versions_hidden_quote", { quote: hiddenDoc.quote })}</p>
                    </>
                  )}
                </InfoToggle>
              </p>
            )}
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {gov.parties.map((p) => (
                <ActorBadge key={p.id} name={p.label} color={p.color} />
              ))}
              {chosenV && (
                <Link href={`/${locale}/federal/versions/${versionKey(chosenV)}/`} className="ml-1">
                  {t("federal.version_open")}
                </Link>
              )}
            </p>
          </div>
        ) : null}
      </div>

      {tab === "balance" ? (
        <BalanceSection balances={balances} year={shownYear} mode={mode} version={version} vLabel={vLabel} legendLink={legendLink} />
      ) : tab === "revenue" ? (
        <RevenueSection
          years={revenue}
          year={shownYear}
          mode={mode}
          version={version}
          vLabel={vLabel}
          legendLink={legendLink}
        />
      ) : (
        <>
          <section aria-labelledby="fed-h">
            <h2 id="fed-h" className="text-lg font-semibold">
              {t(mode === "actual" ? "federal.heading_actual" : "federal.heading_approved", { year })}
            </h2>
            <ul className="mt-3 divide-y divide-line rounded border border-line bg-surface">
              {rows.map((r) => {
                const isRoot = r.depth === 0;
                const marks: PeerMark[] =
                  mode === "actual"
                    ? [
                        { geo: "ADJ", label: vLabel("adjusted"), value: r.adjusted, text: money(r.adjusted), style: "bar" },
                        { geo: "INI", label: vLabel("initial"), value: r.initial, text: money(r.initial), style: "bar-light" },
                      ]
                    : [{ geo: "ACT", label: t("federal.legend_actual_short"), value: r.realised, text: money(r.realised), style: "bar" }];
                const dev = basePct(r);
                const n = r.depth === 0 ? [] : notes(r);
                const bar = barOf(r);
                const share = total && barOf(total) > 0 && r.depth === 1 ? (bar / barOf(total)) * 100 : null;
                const expandable = r.depth === 1 && (r.section?.programmes.length ?? 0) > 0;
                return (
                  <li key={`${r.depth}-${r.code}`} className={`px-3 py-2 ${isRoot ? "bg-surface2" : ""}`} style={{ paddingLeft: `${0.75 + Math.max(r.depth - 1, 0) * 1.25}rem` }}>
                    <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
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
                          {isRoot && (
                            <InfoToggle label={t("federal.info_label", { name: r.name })}>
                              <p>
                                {t("federal.total_info", {
                                  repayment: money(mode === "actual" ? ex.repayment.realised : ex.repayment[version]),
                                  securities: money(mode === "actual" ? ex.securities.realised : ex.securities[version]),
                                })}
                              </p>
                            </InfoToggle>
                          )}
                          {n.length > 0 && <InfoToggle label={t("federal.info_label", { name: r.name })}>{n}</InfoToggle>}
                          {r.depth === 1 && (
                            <Link
                              href={`/${locale}/federal/${r.code}/history/`}
                              aria-label={t("history.button_aria", { domain: r.name })}
                              className="ml-2 inline-block rounded border border-line px-1.5 py-0.5 text-xs font-normal text-muted no-underline hover:bg-surface2 hover:text-ink"
                            >
                              {t("history.button")}
                            </Link>
                          )}
                        </span>
                      </div>
                      <Track value={bar} peers={marks} domain={domains.get(r.depth) ?? [0, 1]} />
                      <div className="tnum text-sm md:text-right">
                        <span className="font-semibold">{money(bar)}</span>
                        {share !== null && <span className="text-xs text-muted"> · {formatPct(share, locale)}</span>}
                        <span className="block text-xs text-muted">{t(mode === "actual" ? "federal.vs_budget" : "federal.actual_vs", { pct: pct(dev) })}</span>
                        <span className="sr-only">
                          {mode === "actual" ? `${vLabel("adjusted")}: ${money(r.adjusted)}; ${vLabel("initial")}: ${money(r.initial)}` : `${t("federal.legend_actual_short")}: ${money(r.realised)}`}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {mode === "actual" ? (
                <>
                  <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-accent" /> {t("federal.legend_actual", { year })}</span>
                  {legendLink("adjusted", <span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" />)}
                  {legendLink("initial", <span aria-hidden="true" className="inline-block h-3 w-1 bg-muted/60" />)}
                </>
              ) : (
                <>
                  {legendLink(version, <span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-accent" />)}
                  <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" /> {t("federal.legend_actual_short")}</span>
                </>
              )}
            </p>
            <SourceNote
              sources={bosa.map((s, i) => ({ id: `bosa${i}`, name: `${s!.publisher}: ${s!.file}`, url: s!.url, updated: s!.reference_date ?? undefined }))}
              year={t("federal.source_years", { year })}
              note={t("federal.source_note")}
            />
            {locale === "en" && <p className="text-xs text-muted">{t("federal.label_fallback")}</p>}
          </section>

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
        </>
      )}
    </div>
  );
}
