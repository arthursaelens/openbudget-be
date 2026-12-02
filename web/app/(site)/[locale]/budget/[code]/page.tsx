import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DomainView, type DomainData } from "@/components/DomainView";
import { ProposalCard } from "@/components/ProposalCard";
import { yearsOf, label } from "@/lib/budget";
import { getCofogCodes, getExpenditure, getLabels, getMeta, getProposalsData, getSource } from "@/lib/data";
import { formatPct, isLocale, LOCALES } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { linkedToCofog, toProposalItem } from "@/lib/proposals";
import { proposalVisible } from "@/lib/review";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbJsonLd, datasetJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata, truncate, MAX_TITLE } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  const codes = getCofogCodes();
  return LOCALES.flatMap((locale) => codes.map((code) => ({ locale, code })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; code: string }> }): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  const domain = label(getLabels().cofog, code, locale);
  const longTitle = t("seo.domain_title", { domain });
  const title = longTitle.length <= MAX_TITLE ? longTitle : t("seo.domain_title_short", { domain });
  const meta = getMeta();
  const cell = (geo: string) => {
    const s = getExpenditure(geo)?.values.S13?.[code];
    if (!s) return undefined;
    const years = Object.keys(s).filter((y) => s[y]?.pc_gdp != null).sort();
    const y = years.includes(meta.latest_year) ? meta.latest_year : years[years.length - 1];
    return y ? { year: y, v: s[y]?.pc_gdp as number } : undefined;
  };
  const be = cell("BE");
  const eu = cell("EU27_2020");
  const description =
    be && eu && be.year === eu.year
      ? t("seo.domain_desc", { domain, code, year: be.year, be: formatPct(be.v, locale), eu: formatPct(eu.v, locale) })
      : t("seo.domain_desc_nodata", { domain, code });
  return pageMetadata({ locale, path: `budget/${code}/`, title: truncate(title, MAX_TITLE), description });
}

export default async function DomainPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const meta = getMeta();
  const labels = getLabels();
  const be = getExpenditure("BE");
  const node = be?.nodes.find((n) => n.code === code);
  if (!be || !node) notFound();

  const series: DomainData["series"] = {};
  for (const g of meta.geos) {
    const e = getExpenditure(g);
    const s = e?.values.S13?.[code];
    if (s) series[g] = s;
  }
  const years = yearsOf(be.values);
  const flags = be.flags?.S13?.[code] ?? {};
  const data: DomainData = {
    code,
    years,
    defaultYear: years.includes(meta.latest_year) ? meta.latest_year : (years[years.length - 1] ?? meta.latest_year),
    geos: meta.geos,
    labels: { cofog: labels.cofog, na_item: labels.na_item, geo: labels.geo },
    childCodes: be.nodes.filter((n) => n.parent === code).map((n) => n.code),
    series,
    nature: be.by_nature?.S13?.[code] ?? {},
    flags,
    sources: { exp: getSource(be.source) },
  };

  const pd = getProposalsData();
  const actors = new Map(pd.actors.map((a) => [a.id, a]));
  const linked = pd.proposals.filter((p) => proposalVisible(p) && linkedToCofog(p, code)).map((p) => toProposalItem(p, actors, locale));
  const parent = node.parent && node.parent !== "TOTAL" ? node.parent : null;

  const domainLabel = label(labels.cofog, code, locale);
  const crumbs = [
    { name: t("nav.home"), url: localeUrl(locale) },
    { name: t("nav.budget"), url: localeUrl(locale, "budget/") },
    ...(parent ? [{ name: label(labels.cofog, parent, locale), url: localeUrl(locale, `budget/${parent}/`) }] : []),
    { name: domainLabel, url: localeUrl(locale, `budget/${code}/`) },
  ];
  const datasetJson = datasetJsonLd({
    locale,
    path: `budget/${code}/`,
    name: `${domainLabel} (COFOG ${code}) – ${t("seo.budget_title")}`,
    description: t("seo.domain_desc_nodata", { domain: domainLabel, code }),
    temporalCoverage: years.length ? `${years[0]}/${years[years.length - 1]}` : undefined,
    files: ["expenditure/BE.json"],
    dateModified: meta.generated_at,
    keywords: ["COFOG", code, domainLabel, "government expenditure", "Belgium"],
  });
  return (
    <div className="space-y-8">
      <JsonLd data={[datasetJson, breadcrumbJsonLd(crumbs)]} />
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/${locale}/budget/`}>{t("nav.budget")}</Link>
        {parent && (
          <>
            {" / "}
            <Link href={`/${locale}/budget/${parent}/`}>{label(labels.cofog, parent, locale)}</Link>
          </>
        )}
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">
          {label(labels.cofog, code, locale)} <span className="text-base font-normal text-muted">COFOG {code}</span>
        </h1>
        <p className="mt-2 max-w-3xl text-muted">{t("domain.intro")}</p>
        <Link
          href={`/${locale}/budget/${code}/history/`}
          className="mt-3 inline-block rounded border border-line px-3 py-1.5 text-sm no-underline hover:bg-surface2"
        >
          {t("history.button")} →
        </Link>
      </header>
      <DomainView data={data} />
      <section aria-labelledby="d-props">
        <h2 id="d-props" className="mb-3 text-lg font-semibold">{t("domain.proposals")}</h2>
        {linked.length === 0 ? (
          <p className="text-sm text-muted">{t("domain.no_proposals")}</p>
        ) : (
          <ul className="grid gap-3">
            {linked.map((p) => (
              <li key={p.id}>
                <ProposalCard p={p} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
