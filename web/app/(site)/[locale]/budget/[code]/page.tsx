import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DomainView, type DomainData } from "@/components/DomainView";
import { ProposalCard } from "@/components/ProposalCard";
import { yearsOf, label } from "@/lib/budget";
import { getCofogCodes, getExpenditure, getLabels, getMeta, getProposalsData, getSource } from "@/lib/data";
import { isLocale, LOCALES } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { linkedToCofog, toProposalItem } from "@/lib/proposals";

export const dynamicParams = false;

export function generateStaticParams() {
  const codes = getCofogCodes();
  return LOCALES.flatMap((locale) => codes.map((code) => ({ locale, code })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; code: string }> }): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isLocale(locale)) return {};
  return { title: `${label(getLabels().cofog, code, locale)} (${code})` };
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
  const levels: DomainData["levels"] = {};
  for (const [s, byCode] of Object.entries(be.values)) if (byCode[code]) levels[s] = byCode[code];
  const years = yearsOf(be.values);
  const flags = be.flags?.S13?.[code] ?? {};
  const data: DomainData = {
    code,
    years,
    defaultYear: years.includes(meta.latest_year) ? meta.latest_year : (years[years.length - 1] ?? meta.latest_year),
    geos: meta.geos,
    labels: { cofog: labels.cofog, sector: labels.sector, na_item: labels.na_item, geo: labels.geo },
    childCodes: be.nodes.filter((n) => n.parent === code).map((n) => n.code),
    series,
    levels,
    nature: be.by_nature?.S13?.[code] ?? {},
    flags,
    sources: { exp: getSource(be.source) },
  };

  const pd = getProposalsData();
  const actors = new Map(pd.actors.map((a) => [a.id, a]));
  const linked = pd.proposals.filter((p) => linkedToCofog(p, code)).map((p) => toProposalItem(p, actors, locale));
  const parent = node.parent && node.parent !== "TOTAL" ? node.parent : null;

  return (
    <div className="space-y-8">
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
