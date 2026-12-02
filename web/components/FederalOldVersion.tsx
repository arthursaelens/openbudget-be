import Link from "next/link";
import { InfoToggle } from "@/components/InfoToggle";
import { Track } from "@/components/Track";
import { ActorBadge } from "@/components/ui";
import { extent } from "@/lib/budget";
import { getFederalYears, type Actor, type BudgetLaw, type Government, type Locale } from "@/lib/data";
import { fedLabel } from "@/lib/federal";
import { budgetVersionSections, lineDetailPending, yearList, type FederalBudgetRaw, type FederalHistoryRaw, type HistKind } from "@/lib/federalHistory";
import { formatRange, isRange } from "@/lib/fedRange";
import { formatDate, formatEurMio, formatPct, pick } from "@/lib/format";
import { serverT } from "@/lib/i18n";

/** Budget version page for an older year (2017-2022): budget per department, actual per department (general account). */
export function FederalOldVersion({
  locale,
  budget,
  kind,
  hist,
  govs,
  actors,
  law,
  governments,
}: {
  locale: Locale;
  budget: FederalBudgetRaw;
  kind: HistKind;
  hist: FederalHistoryRaw | null;
  govs: Government[];
  actors: Actor[];
  law: BudgetLaw | undefined;
  governments: Government[];
}) {
  const laws = law?.laws ?? [];
  const t = serverT(locale);
  const year = budget.year;
  const name = t("federal.version_name", { year, kind: t(`federal.kind_${kind}`) });
  const money = (v: number | null) => (v === null ? "–" : formatEurMio(v, locale));
  const mioRange = (lo: number | null, hi: number | null | undefined) => (lo !== null && isRange(lo, hi) ? formatRange(lo, hi, "mio", locale) : money(lo));
  const all = budgetVersionSections(budget, kind, hist);
  const sections = all.filter((s) => !s.excluded);
  const total = sections.reduce((a, s) => a + s.amount, 0);
  const excluded = (k: "repayment" | "securities") => all.filter((s) => s.excluded === k).reduce((a, s) => a + s.amount, 0);
  const dom = extent(sections.flatMap((s) => [s.amount, s.realised ?? 0, s.realisedHigh ?? 0]));
  const info = hist?.years.find((y) => y.year === year);
  // total actual: known total, else other rows plus the debt range
  const exact = info?.actual?.total_included_cl_keur;
  const totalActual: { low: number; high: number } | null = info?.actual
    ? exact != null
      ? { low: exact / 1000, high: exact / 1000 }
      : { low: info.actual.total_excl_debt_cl_keur / 1000 + info.actual.debt.included_excl_all_881700_keur / 1000, high: info.actual.total_excl_debt_cl_keur / 1000 + info.actual.debt.included_incl_securities_keur / 1000 }
    : null;
  const src = budget.sources[kind];
  return (
    <>
      <header>
        <h1 className="text-2xl font-semibold">{name}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("federal.version_intro_old", { year })}</p>
        {kind === "provisional" && <p className="mt-2 max-w-3xl text-sm">{t("federal.version_provisional_note", { year })}</p>}
      </header>

      {govs.map((gov) => (
        <section key={gov.id} aria-labelledby={`gov-h-${gov.id}`} className="rounded border border-line bg-surface p-4 text-sm">
          <h2 id={`gov-h-${gov.id}`} className="font-semibold">{t("federal.government")}: {pick(gov.name, locale)}{gov.caretaker_from ? ` (${t("federal.caretaker_from", { date: formatDate(gov.caretaker_from, locale) })})` : ""}</h2>
          <p className="mt-1 text-muted">
            {formatDate(gov.start, locale)} – {gov.end ? formatDate(gov.end, locale) : t("federal.in_office")}
            {gov.resignation ? ` · ${t("federal.resigned", { date: formatDate(gov.resignation, locale) })}` : ""} · {t("federal.pm")}: {gov.prime_minister}
          </p>
          <p className="mt-2 flex flex-wrap gap-2">
            {gov.parties.map((id) => {
              const a = actors.find((x) => x.id === id);
              return <ActorBadge key={id} name={pick(a?.short ?? a?.name ?? id, locale)} color={a?.color} href={`/${locale}/actors/${id}/`} />;
            })}
          </p>
          <p className="mt-2 text-xs text-muted">
            {t("source.label")}: <a href={gov.source.url} rel="noreferrer">{gov.source.title}</a>
          </p>
        </section>
      ))}

      <section aria-labelledby="v-h">
        <h2 id="v-h" className="text-lg font-semibold">{t("federal.heading_version", { name })}</h2>
        <ul className="mt-3 divide-y divide-line rounded border border-line bg-surface">
          <li className="grid gap-x-4 gap-y-1 bg-surface2 px-3 py-2 text-sm md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,9rem)_minmax(0,9rem)] md:items-center">
            <span className="font-semibold">
              {t("federal.total")}
              <InfoToggle label={t("federal.info_label", { name: t("federal.total") })}>
                <p>{t("federal.total_info_debt", { repayment: money(excluded("repayment")), securities: money(excluded("securities")) })}</p>
              </InfoToggle>
            </span>
            <span />
            <span className="tnum font-semibold md:text-right">
              <span className="block text-xs font-normal text-muted">{t("federal.col_budget_version")}</span>
              {money(total)}
            </span>
            <span className="tnum md:text-right">
              <span className="block text-xs text-muted">{t("federal.actual_ga")}</span>
              {totalActual ? (
                <>
                  <span aria-hidden="true">{mioRange(totalActual.low, totalActual.high)}</span>
                  {isRange(totalActual.low, totalActual.high) && <span className="sr-only">{t("federal.range_aria", { low: money(totalActual.low), high: money(totalActual.high) })}</span>}
                </>
              ) : (
                money(null)
              )}
              {info?.actual && totalActual && isRange(totalActual.low, totalActual.high) && (
                <InfoToggle label={t("federal.info_label", { name: t("federal.actual_ga") })}>
                  <p>{t("federal.range_info_total", { low: money(totalActual.low), high: money(totalActual.high) })}</p>
                  <p>{t("federal.history_debt_note", { years: yearList([year]) })}</p>
                </InfoToggle>
              )}
            </span>
          </li>
          {sections.map((s) => (
            <li key={s.code} className="grid gap-x-4 gap-y-1 px-3 py-2 text-sm md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,9rem)_minmax(0,9rem)] md:items-center">
              <span>
                <Link href={`/${locale}/federal/${s.code}/history/`}>{fedLabel(s.label, locale)}</Link> <span className="text-xs text-muted">{s.code}</span>
                {s.sourceSections.some((c) => c !== s.code) && (
                  <span className="block text-xs text-muted">{t("federal.merged_from", { codes: s.sourceSections.join(", ") })}</span>
                )}
              </span>
              <Track
                value={s.amount}
                peers={[
                  ...(s.realised !== null ? [{ geo: "ACT", label: t("federal.actual_ga"), value: s.realised, text: mioRange(s.realised, s.realisedHigh), style: "bar" as const }] : []),
                  ...(s.realised !== null && isRange(s.realised, s.realisedHigh) ? [{ geo: "ACT_HI", label: t("federal.actual_ga"), value: s.realisedHigh, text: mioRange(s.realised, s.realisedHigh), style: "bar-light" as const }] : []),
                ]}
                domain={dom}
              />
              <span className="tnum md:text-right">
                <span className="font-semibold">{money(s.amount)}</span>
                <span className="text-xs text-muted"> · {formatPct(total > 0 ? (s.amount / total) * 100 : 0, locale)}</span>
              </span>
              <span className="tnum text-muted md:text-right">
                {isRange(s.realised ?? 0, s.realisedHigh) && s.realised !== null ? (
                  <>
                    <span aria-hidden="true">{mioRange(s.realised, s.realisedHigh)}</span>
                    <span className="sr-only">{t("federal.range_aria", { low: money(s.realised), high: money(s.realisedHigh) })}</span>
                    <InfoToggle label={t("federal.info_label", { name: fedLabel(s.label, locale) })}>
                      <p>{t("federal.range_info_debt", { low: money(s.realised), high: money(s.realisedHigh) })}</p>
                    </InfoToggle>
                  </>
                ) : (
                  money(s.realised)
                )}
              </span>
            </li>
          ))}
        </ul>
        {info?.actual && <p className="mt-2 text-xs text-muted">{t("federal.history_section_level", { years: yearList([year]) })}</p>}
        {info?.actual && lineDetailPending(year, getFederalYears()) && <p className="mt-1 text-xs text-muted">{t("federal.section_level_pending", { year, next: year + 2 })}</p>}
      </section>

      <section aria-labelledby="src-h" className="space-y-1 text-sm">
        <h2 id="src-h" className="text-lg font-semibold">{t("source.label")}</h2>
        <ul className="list-disc space-y-1 pl-5">
          {src && (
            <li>
              <a href={src.url} rel="noreferrer">{src.publisher}</a>: <code>{src.file}</code> (<a href={src.page} rel="noreferrer">BOSA</a>)
            </li>
          )}
          {info?.actual && (
            <li>
              <a href={info.actual.url} rel="noreferrer">{info.actual.publisher}</a>: {info.actual.document} ({formatDate(info.actual.date, locale)}), {info.actual.table}
            </li>
          )}
          {laws.map((law) => (
            <li key={law.dossier}>
              <a href={law.url} rel="noreferrer">{law.title}</a> ({law.dossier}
              {`, ${t("federal.law_tabled", { date: formatDate(law.submitted, locale), gov: pick(governments.find((g) => g.id === law.government_id)?.name ?? law.government_id, locale) + (law.caretaker ? ` (${t("federal.caretaker")})` : "") })}`}
              {law.law_date ? ` ${t("federal.law_date")} ${formatDate(law.law_date, locale)}.` : ""})
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{t("federal.history_sources_note", { years: yearList([year]), unit: t("federal.unit_text_mio") })}</p>
        <p className="text-xs">
          <Link href={`/${locale}/federal/`}>{t("federal.back_to_federal")}</Link>
        </p>
      </section>
    </>
  );
}
