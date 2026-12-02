import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FederalEarlier } from "@/components/FederalEarlier";
import { FederalView } from "@/components/FederalView";
import { InfoToggle } from "@/components/InfoToggle";
import { JsonLd } from "@/components/JsonLd";
import { getFederal, getFederalBalance, getGdp, getPopulation, getFederalRevenue, getFederalYears, getGovernments, getProposalsData } from "@/lib/data";
import { toRevenueView } from "@/lib/federalRevenue";
import { toView, type FedGov, type FedYear } from "@/lib/federal";
import { isLocale, pick } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata } from "@/lib/seo";

function allYears(): FedYear[] {
  return getFederalYears()
    .map((y) => getFederal(y))
    .filter((r) => r !== null)
    .map(toView);
}
function govsFor(years: FedYear[], locale: "nl" | "fr" | "en"): FedGov[] {
  const actors = getProposalsData().actors;
  return getGovernments()
    .governments.map((g) => ({
      id: g.id,
      name: pick(g.name, locale),
      start: g.start,
      end: g.end,
      parties: g.parties.map((id) => {
        const a = actors.find((x) => x.id === id);
        return { id, label: pick(a?.short ?? a?.name ?? id, locale), color: a?.color };
      }),
      versions: years
        .filter((y) => g.start <= `${y.year}-07-01` && `${y.year}-07-01` <= g.end)
        .flatMap((y) => (["initial", "adjusted"] as const).filter((k) => y.sources[k]).map((kind) => ({ year: y.year, kind }))),
    }))
    .filter((g) => g.versions.length > 0);
}
const rangeOf = (ys: FedYear[]) => (ys.length > 1 ? `${ys[0]?.year}–${ys[ys.length - 1]?.year}` : String(ys[0]?.year ?? ""));

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  const vars = { range: rangeOf(allYears()) };
  return pageMetadata({ locale, path: "federal/", title: t("seo.federal_title", vars), description: t("seo.federal_desc", vars) });
}

export default async function FederalPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const years = allYears();
  if (!years.length) notFound();
  const t = serverT(locale);
  const vars = { range: rangeOf(years) };
  const crumbs = [
    { name: t("nav.home"), url: localeUrl(locale) },
    { name: t("nav.federal"), url: localeUrl(locale, "federal/") },
  ];
  return (
    <div className="space-y-6">
      <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
      <header>
        <h1 className="text-2xl font-semibold">{t("federal.title", vars)}</h1>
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
      </header>
      <FederalView years={years} governments={govsFor(years, locale)} revenue={years.map((y) => getFederalRevenue(y.year)).filter((r) => r !== null).map(toRevenueView)} balances={years.map((y) => getFederalBalance(y.year)).filter((b) => b !== null)} yardstick={{ population: getPopulation().values, gdp: getGdp() }} />
      <FederalEarlier locale={locale} />
    </div>
  );
}
