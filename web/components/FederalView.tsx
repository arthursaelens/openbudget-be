"use client";
import { Fragment, useMemo, useState } from "react";
import { formatEurMio, formatNumber, formatPct } from "@/lib/format";
import { fedLabel, labelIsFallback, realisedVs, sortRows, sumSections, type FedYear, type Fig, type SortDir, type SortKey } from "@/lib/federal";
import { useI18n } from "./I18nProvider";
import { Segmented } from "./ui";
import { SourceNote } from "./uiClient";

export function FederalView({ years }: { years: FedYear[] }) {
  const { t, locale } = useI18n();
  const latest = years[years.length - 1] as FedYear;
  const [year, setYear] = useState(latest.year);
  const [includeDebt, setIncludeDebt] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "adjusted", dir: "desc" });
  const [open, setOpen] = useState<Set<string>>(new Set());
  const view = years.find((y) => y.year === year) ?? latest;

  const sections = useMemo(
    () => sortRows(view.sections.filter((s) => includeDebt || !s.debt), sort.key, sort.dir, (s) => fedLabel(s.label, locale), locale),
    [view, includeDebt, sort, locale],
  );
  const total = sumSections(view.sections, includeDebt);
  const debt = view.sections.filter((s) => s.debt).reduce((a, s) => ({ initial: a.initial + s.initial, adjusted: a.adjusted + s.adjusted, realised: a.realised + s.realised }), { initial: 0, adjusted: 0, realised: 0 });

  const money = (v: number) => formatEurMio(v, locale);
  const pct = (v: number | null) => {
    if (v === null) return "–";
    const n = formatNumber(Math.abs(v), locale);
    return `${v > 0 ? "+" : v < 0 ? "−" : ""}${locale === "en" ? `${n}%` : `${n} %`}`;
  };
  const toggle = (code: string) =>
    setOpen((prev) => {
      const n = new Set(prev);
      if (!n.delete(code)) n.add(code);
      return n;
    });
  const sortBy = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));

  const heads: { key: SortKey; label: string }[] = [
    { key: "name", label: t("federal.col_department") },
    { key: "initial", label: t("federal.col_initial", { year }) },
    { key: "adjusted", label: t("federal.col_adjusted", { year }) },
    { key: "realised", label: t("federal.col_realised", { year }) },
    { key: "vsAdjusted", label: t("federal.col_vs_adjusted") },
    { key: "vsInitial", label: t("federal.col_vs_initial") },
  ];

  const unmatchedNote = (f: Fig) => {
    const parts = [];
    if (Math.abs(f.budgetOnly) >= 0.5) parts.push(t("federal.unmatched_budget", { amount: money(f.budgetOnly) }));
    if (Math.abs(f.realisedOnly) >= 0.5) parts.push(t("federal.unmatched_realised", { amount: money(f.realisedOnly) }));
    return parts.length ? `${t("federal.not_matched")}: ${parts.join("; ")}` : null;
  };

  const cells = (f: Fig) => (
    <>
      <td className="px-2 py-1.5 text-right tnum">{money(f.initial)}</td>
      <td className="px-2 py-1.5 text-right tnum">{money(f.adjusted)}</td>
      <td className="px-2 py-1.5 text-right tnum">{money(f.realised)}</td>
      <td className="px-2 py-1.5 text-right tnum">{pct(realisedVs(f, "adjusted"))}</td>
      <td className="px-2 py-1.5 text-right tnum">{pct(realisedVs(f, "initial"))}</td>
    </>
  );

  const nameCell = (code: string, name: string, sub: string | null, f: Fig, o: { child?: boolean; fallback?: boolean; expandable?: boolean; expanded?: boolean }) => (
    <th scope="row" className={`px-2 py-1.5 text-left font-normal ${o.child ? "pl-8" : ""}`}>
      {o.expandable ? (
        <button
          type="button"
          aria-expanded={o.expanded}
          onClick={() => toggle(code)}
          className="mr-2 inline-block w-5 rounded border border-line text-center leading-5 hover:bg-surface2"
          aria-label={t(o.expanded ? "federal.collapse" : "federal.expand", { name })}
        >
          {o.expanded ? "−" : "+"}
        </button>
      ) : null}
      <span className="text-muted">{code}</span> <span className={o.child ? "" : "font-medium"}>{name}</span>
      {o.fallback ? <abbr title={t("federal.label_fallback")} className="ml-1 cursor-help text-muted no-underline">*</abbr> : null}
      {sub ? <span className="block text-xs text-muted">{sub}</span> : null}
      {unmatchedNote(f) ? <span className="block text-xs text-muted">{unmatchedNote(f)}</span> : null}
    </th>
  );

  const adj = view.match.adjusted;
  const ini = view.match.initial;
  const src = view.sources;
  const bosa = [src.adjusted, src.initial, src.realised].filter((s, i, a) => s && a.findIndex((x) => x?.file === s.file) === i);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        {years.length > 1 ? (
          <Segmented label={t("federal.year")} value={String(year)} options={years.map((y) => ({ value: String(y.year), label: String(y.year) })).reverse()} onChange={(v) => setYear(Number(v))} />
        ) : null}
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={includeDebt} onChange={(e) => setIncludeDebt(e.target.checked)} />
          <span>{t("federal.include_debt")}</span>
        </label>
      </div>
      <p className="text-xs text-muted">
        {t(includeDebt ? "federal.debt_included" : "federal.debt_excluded", { initial: money(debt.initial), adjusted: money(debt.adjusted), realised: money(debt.realised), year })}
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <caption className="sr-only">{t("federal.caption", { year })}</caption>
          <thead>
            <tr>
              {heads.map((h, i) => (
                <th key={h.key} scope="col" aria-sort={sort.key === h.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={`border-b border-line px-2 py-1 font-semibold ${i === 0 ? "text-left" : "text-right"}`}>
                  <button type="button" onClick={() => sortBy(h.key)} className="font-semibold hover:underline">
                    {h.label}
                    <span aria-hidden="true" className="ml-1 text-muted">{sort.key === h.key ? (sort.dir === "asc" ? "▲" : "▼") : ""}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sections.map((s) => {
              const expanded = open.has(s.code);
              const progs = expanded ? sortRows(s.programmes, sort.key, sort.dir, (p) => fedLabel(p.label, locale), locale) : [];
              return (
                <Fragment key={s.code}>
                  <tr className="border-t border-line">
                    {nameCell(s.code, fedLabel(s.label, locale), null, s, { expandable: s.programmes.length > 0, expanded, fallback: labelIsFallback(s.label, locale) })}
                    {cells(s)}
                  </tr>
                  {progs.map((p) => (
                    <tr key={p.code} className="bg-surface2/50 text-[0.95em]">
                      {nameCell(p.code, fedLabel(p.label, locale), p.division ? fedLabel(p.division, locale) : null, p, { child: true, fallback: locale === "en" })}
                      {cells(p)}
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line font-semibold">
              <th scope="row" className="px-2 py-1.5 text-left">{t(includeDebt ? "federal.total_incl" : "federal.total_excl")}</th>
              {cells(total)}
            </tr>
          </tfoot>
        </table>
      </div>

      <section className="space-y-2 rounded border border-line bg-surface px-4 py-3 text-sm">
        <h2 className="font-semibold">{t("federal.match_title")}</h2>
        <p className="text-muted">
          {t("federal.match_text", {
            year,
            budget: formatPct((adj?.budget_abs_share_matched ?? 0) * 100, locale),
            realised: formatPct((adj?.realised_abs_share_matched ?? 0) * 100, locale),
            ibudget: formatPct((ini?.budget_abs_share_matched ?? 0) * 100, locale),
            irealised: formatPct((ini?.realised_abs_share_matched ?? 0) * 100, locale),
          })}
        </p>
        <details>
          <summary className="cursor-pointer font-medium">{t("federal.unmatched_list", { count: view.unmatchedLines.length })}</summary>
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
                    <th scope="row" className="px-2 py-1 text-left font-normal">
                      <span className="text-muted">{u.section}</span> {fedLabel(u.label, locale)}
                    </th>
                    <td className="px-2 py-1">{t(u.kind === "budget_only" ? "federal.kind_budget_only" : "federal.kind_realised_only")}</td>
                    <td className="px-2 py-1 text-right">{money(u.adjusted)}</td>
                    <td className="px-2 py-1 text-right">{money(u.realised)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <SourceNote
        sources={bosa.map((s, i) => ({ id: `bosa${i}`, name: `${s!.publisher}: ${s!.file}`, url: s!.url, updated: s!.reference_date ?? undefined }))}
        year={t("federal.source_years", { year })}
        note={t("federal.source_note")}
      />
      {locale === "en" ? <p className="text-xs text-muted">* {t("federal.label_fallback")}</p> : null}
    </div>
  );
}
