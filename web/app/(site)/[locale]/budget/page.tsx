import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BudgetExplorer } from "@/components/BudgetExplorer";
import { buildExplorerData } from "@/lib/explorer";
import Link from "next/link";
import { getFederalYears, getMeta } from "@/lib/data";
import { isLocale } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbJsonLd, datasetJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return pageMetadata({ locale, path: "budget/", title: t("seo.budget_title"), description: t("seo.budget_desc") });
}

export default async function BudgetPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const meta = getMeta();
  const data = buildExplorerData();
  const years = data.years;
  const fedYears = getFederalYears();
  const jsonLd = [
    datasetJsonLd({
      locale,
      path: "budget/",
      name: t("seo.budget_title"),
      description: t("seo.dataset_budget"),
      temporalCoverage: years.length ? `${years[0]}/${years[years.length - 1]}` : undefined,
      files: ["expenditure/BE.json", "revenue/BE.json", "fiscal/BE.json"],
      dateModified: meta.generated_at,
      keywords: ["COFOG", "government expenditure", "budget deficit", "public debt", "Belgium"],
    }),
    breadcrumbJsonLd([
      { name: t("nav.home"), url: localeUrl(locale) },
      { name: t("nav.budget"), url: localeUrl(locale, "budget/") },
    ]),
  ];
  return (
    <div className="space-y-6">
      <JsonLd data={jsonLd} />
      <header>
        <h1 className="text-2xl font-semibold">{t("budget.title")}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("budget.intro")}</p>
        {fedYears.length > 0 && (
          <p className="mt-2 text-sm">
            <Link href={`/${locale}/federal/`}>{t("budget.federal_link")}</Link>
          </p>
        )}
      </header>
      <BudgetExplorer data={data} />
    </div>
  );
}
