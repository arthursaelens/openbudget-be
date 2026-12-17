import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FederalView } from "@/components/FederalView";
import { InfoToggle } from "@/components/InfoToggle";
import { JsonLd } from "@/components/JsonLd";
import { getFederal, getFederalBalance, getFederalBudget, getFederalHistory, getGdp, getPopulation, getFederalRevenue, getFederalYears, getGovernments, getProposalsData, type BudgetLawDoc } from "@/lib/data";
import { budgetYearView } from "@/lib/federalHistory";
import { toRevenueView } from "@/lib/federalRevenue";
import { toView, type FedGov, type FedGovVersion, type FedLawRef, type FedYear } from "@/lib/federal";
import { isLocale, pick } from "@/lib/format";
import type { Locale } from "@/lib/data";
import { serverT } from "@/lib/i18n";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata } from "@/lib/seo";

/** Every year with federal data: full BOSA years (per line) plus older and budget-only years (history files). */
function allYears(): FedYear[] {
  const full = getFederalYears()
    .map((y) => getFederal(y))
    .filter((r) => r !== null)
    .map((r) => ({ ...toView(r), realisedLevel: "line" as const }));
  const hist = getFederalHistory();
  const fullYears = new Set(full.map((y) => y.year));
  const older = (hist?.years ?? [])
    .filter((y) => !fullYears.has(y.year))
    .map((y) => getFederalBudget(y.year))
    .filter((b) => b !== null)
    .map((b) => budgetYearView(b, hist));
  return [...full, ...older].sort((a, b) => a.year - b.year);
}
function govsFor(years: FedYear[], revenueKinds: Set<string>, locale: Locale): FedGov[] {
  const actors = getProposalsData().actors;
  const { governments, budget_laws, no_budget_years } = getGovernments();
  const name = (id: string) => pick(governments.find((x) => x.id === id)?.name ?? id, locale);
  const ref = (l: BudgetLawDoc): FedLawRef => ({
    dossier: l.dossier, title: l.title, url: l.url, submitted: l.submitted, vote: l.chamber_vote, govName: name(l.government_id), caretaker: l.caretaker,
  });
  return governments
    .map((g) => {
      // a version belongs to the government that tabled the bill(s) in the Chamber, not the one in office on 1 July
      const versions: FedGovVersion[] = budget_laws
        .filter((l) => l.government_ids.includes(g.id) && (years.find((y) => y.year === l.year)?.sources[l.kind] || revenueKinds.has(`${l.year}-${l.kind}`)))
        .map((l) => ({
          revenueOnly: !years.find((y) => y.year === l.year)?.sources[l.kind],
          year: l.year,
          kind: l.kind,
          // a version tabled by several governments shows each one's own bills under it
          laws: l.laws.map(ref),
          context: (l.context_laws ?? []).map(ref),
          note: l.note,
        }));
      for (const n of no_budget_years.filter((x) => x.government_ids.includes(g.id))) {
        versions.push({ year: n.year, kind: "nobudget", laws: n.laws.map(ref), context: [], status: n.status, since: n.since });
      }
      versions.sort((a, b) => a.year - b.year || (a.kind === "initial" ? -1 : 1));
      return {
        id: g.id,
        name: pick(g.name, locale),
        start: g.start,
        end: g.end,
        caretakerFrom: g.caretaker_from,
        parties: g.parties.map((id) => {
          const a = actors.find((x) => x.id === id);
          return { id, label: pick(a?.short ?? a?.name ?? id, locale), color: a?.color };
        }),
        versions,
      };
    })
    .filter((g) => g.versions.length > 0);
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return pageMetadata({ locale, path: "federal/", title: t("seo.federal_title"), description: t("seo.federal_desc") });
}

export default async function FederalPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const years = allYears();
  if (!years.length) notFound();
  const revenueRaw = years.map((y) => getFederalRevenue(y.year)).filter((r) => r !== null);
  const revenueKinds = new Set(revenueRaw.flatMap((r) => (["initial", "adjusted"] as const).filter((k) => r.totals[k] !== null).map((k) => `${r.year}-${k}`)));
  const t = serverT(locale);
  const crumbs = [
    { name: t("nav.home"), url: localeUrl(locale) },
    { name: t("nav.federal"), url: localeUrl(locale, "federal/") },
  ];
  return (
    <div className="space-y-6">
      <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
      <header>
        <h1 className="text-2xl font-semibold">{t("federal.title")}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("federal.intro")}</p>
        <div className="mt-2 max-w-3xl text-sm text-muted">
          {t("federal.scope_line")}
          <InfoToggle label={t("federal.info_label", { name: t("federal.scope_line") })}>
            <p>{t("federal.scope_1")}</p>
            <p>{t("federal.scope_2")}</p>
            <p>{t("federal.scope_3")}</p>
            <p>{t("federal.scope_4")}</p>
          </InfoToggle>
        </div>
        <p className="mt-2 max-w-3xl text-sm">
          <Link href={`/${locale}/budget/`}>{t("federal.compare_europe")}</Link>
        </p>
      </header>
      <FederalView years={years} governments={govsFor(years, revenueKinds, locale)} revenue={revenueRaw.map(toRevenueView)} balances={years.map((y) => getFederalBalance(y.year)).filter((b) => b !== null)} yardstick={{ population: getPopulation().values, gdp: getGdp() }} />
    </div>
  );
}
