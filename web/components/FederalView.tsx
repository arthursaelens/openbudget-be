"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { extent } from "@/lib/budget";
import { formatEurMio, formatNumber, formatPct, formatSignedAmount } from "@/lib/format";
import { fedLabel, notableDeviation, realisedVs, sortRows, sumSections, topContributors, type FedProgramme, type FedSection, type FedYear, type Fig, type SortDir, type SortKey } from "@/lib/federal";
import { InfoToggle } from "./InfoToggle";
import { useI18n } from "./I18nProvider";
import { Track, type PeerMark } from "./Track";
import { SelectField } from "./ui";
import { SourceNote } from "./uiClient";

type SortChoice = "actual" | "adjusted" | "deviation" | "name";
const SORTS: Record<SortChoice, { key: SortKey; dir: SortDir }> = {
  actual: { key: "realised", dir: "desc" },
  adjusted: { key: "adjusted", dir: "desc" },
  deviation: { key: "vsAdjusted", dir: "asc" },
  name: { key: "name", dir: "asc" },
};

interface RowData extends Fig {
  code: string;
  name: string;
  sub?: string | null;
  depth: number;
  section?: FedSection;
  programme?: FedProgramme;
}

export function FederalView({ years }: { years: FedYear[] }) {
  const { t, locale } = useI18n();
  const latest = years[years.length - 1] as FedYear;
  const [year, setYear] = useState(latest.year);
  const [includeDebt, setIncludeDebt] = useState(false);
  const [sortChoice, setSortChoice] = useState<SortChoice>("actual");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const view = years.find((y) => y.year === year) ?? latest;
  const sort = SORTS[sortChoice];

  const sections = useMemo(
    () => sortRows(view.sections.filter((s) => includeDebt || !s.debt), sort.key, sort.dir, (s) => fedLabel(s.label, locale), locale),
    [view, includeDebt, sort, locale],
  );
  const total = sumSections(view.sections, includeDebt);
  const debt = view.sections.filter((s) => s.debt).reduce((a, s) => ({ initial: a.initial + s.initial, adjusted: a.adjusted + s.adjusted, realised: a.realised + s.realised }), { initial: 0, adjusted: 0, realised: 0 });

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
  const rows: RowData[] = [{ ...total, code: "TOTAL", name: t(includeDebt ? "federal.total_incl" : "federal.total_excl"), depth: 0 }];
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
    if (r.section?.code === "06") out.push(<p key="06">{t("federal.note_06")}</p>);
    if (r.section?.code === "18" && view.year === 2024) out.push(<p key="18">{t("federal.note_18_2024")}</p>);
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

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-3 sm:items-end">
        <SelectField label={t("federal.year")} value={String(year)} onChange={(y) => setYear(Number(y))} options={[...years].reverse().map((y) => ({ value: String(y.year), label: String(y.year) }))} />
        <SelectField
          label={t("federal.sort")}
          value={sortChoice}
          onChange={(v) => setSortChoice(v as SortChoice)}
          options={(Object.keys(SORTS) as SortChoice[]).map((k) => ({ value: k, label: t(`federal.sort_${k}`) }))}
        />
        <label className="flex items-center gap-2 pb-1.5 text-sm">
          <input type="checkbox" checked={includeDebt} onChange={(e) => setIncludeDebt(e.target.checked)} />
          <span>
            {t("federal.include_debt")}
            <InfoToggle label={t("federal.info_label", { name: t("federal.include_debt") })}>
              <p>{t(includeDebt ? "federal.debt_included" : "federal.debt_excluded", { initial: money(debt.initial), adjusted: money(debt.adjusted), realised: money(debt.realised), year })}</p>
            </InfoToggle>
          </span>
        </label>
      </div>

      <section aria-labelledby="fed-h">
        <h2 id="fed-h" className="text-lg font-semibold">
          {t("federal.heading", { year })}
        </h2>
        <ul className="mt-3 divide-y divide-line rounded border border-line bg-surface">
          {rows.map((r) => {
            const isRoot = r.depth === 0;
            const marks: PeerMark[] = [
              { geo: "ADJ", label: t("federal.legend_adjusted"), value: r.adjusted, text: money(r.adjusted), style: "bar" },
              { geo: "INI", label: t("federal.legend_initial"), value: r.initial, text: money(r.initial), style: "bar-light" },
            ];
            const dev = realisedVs(r, "adjusted");
            const n = r.depth === 0 ? [] : notes(r);
            const share = total.realised > 0 && r.depth === 1 ? (r.realised / total.realised) * 100 : null;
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
                      {n.length > 0 && <InfoToggle label={t("federal.info_label", { name: r.name })}>{n}</InfoToggle>}
                      {r.depth === 1 && (
                        <Link
                          href={`/${locale}/budget/federal/${r.code}/history/`}
                          aria-label={t("history.button_aria", { domain: r.name })}
                          className="ml-2 inline-block rounded border border-line px-1.5 py-0.5 text-xs font-normal text-muted no-underline hover:bg-surface2 hover:text-ink"
                        >
                          {t("history.button")}
                        </Link>
                      )}
                    </span>
                  </div>
                  <Track value={r.realised} peers={marks} domain={domains.get(r.depth) ?? [0, 1]} />
                  <div className="tnum text-sm md:text-right">
                    <span className="font-semibold">{money(r.realised)}</span>
                    {share !== null && <span className="text-xs text-muted"> · {formatPct(share, locale)}</span>}
                    <span className="block text-xs text-muted">{t("federal.vs_budget", { pct: pct(dev) })}</span>
                    <span className="sr-only">
                      {t("federal.legend_adjusted")}: {money(r.adjusted)}; {t("federal.legend_initial")}: {money(r.initial)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
          <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-6 rounded-sm bg-accent" /> {t("federal.legend_actual", { year })}</span>
          <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-1 bg-ink" /> {t("federal.legend_adjusted")}</span>
          <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-1 bg-muted/60" /> {t("federal.legend_initial")}</span>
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
    </div>
  );
}
