import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FederalView } from "@/components/FederalView";
import { InfoToggle } from "@/components/InfoToggle";
import { JsonLd } from "@/components/JsonLd";
import { getFederal, getFederalYears } from "@/lib/data";
import { toView, type FedYear } from "@/lib/federal";
import { isLocale } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata } from "@/lib/seo";

function allYears(): FedYear[] {
  return getFederalYears()
    .map((y) => getFederal(y))
    .filter((r) => r !== null)
    .map(toView);
}
const rangeOf = (ys: FedYear[]) => (ys.length > 1 ? `${ys[0]?.year}–${ys[ys.length - 1]?.year}` : String(ys[0]?.year ?? ""));

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  const vars = { range: rangeOf(allYears()) };
  return pageMetadata({ locale, path: "budget/federal/", title: t("seo.federal_title", vars), description: t("seo.federal_desc", vars) });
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
    { name: t("nav.budget"), url: localeUrl(locale, "budget/") },
    { name: t("federal.title", vars), url: localeUrl(locale, "budget/federal/") },
  ];
  return (
    <div className="space-y-6">
      <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/${locale}/budget/`}>{t("nav.budget")}</Link>
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">{t("federal.title", vars)}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("federal.intro")}</p>
        <p className="mt-2 max-w-3xl text-sm text-muted">
          {t("federal.scope_line")}
          <InfoToggle label={t("federal.info_label", { name: t("federal.scope_line") })}>
            <p>{t("federal.scope_1")}</p>
            <p>{t("federal.scope_2")}</p>
            <p>{t("federal.scope_3")}</p>
            <p>{t("federal.scope_4")}</p>
          </InfoToggle>
        </p>
      </header>
      <FederalView years={years} />
    </div>
  );
}
