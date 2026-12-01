import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FederalView } from "@/components/FederalView";
import { JsonLd } from "@/components/JsonLd";
import { Callout } from "@/components/ui";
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
const range = (ys: FedYear[]) => (ys.length > 1 ? `${ys[0]?.year}–${ys[ys.length - 1]?.year}` : String(ys[0]?.year ?? ""));

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  const vars = { range: range(allYears()) };
  return pageMetadata({ locale, path: "budget/federal/", title: t("seo.federal_title", vars), description: t("seo.federal_desc", vars) });
}

export default async function FederalPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const years = allYears();
  if (!years.length) notFound();
  const t = serverT(locale);
  const vars = { range: range(years) };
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
        <p className="mt-2 max-w-3xl text-muted">{t("federal.intro", vars)}</p>
      </header>
      <Callout tone="warn" title={t("federal.scope_title")}>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("federal.scope_1")}</li>
          <li>{t("federal.scope_2")}</li>
          <li>{t("federal.scope_3")}</li>
          <li>{t("federal.scope_4")}</li>
          <li>{t("federal.scope_5")}</li>
        </ul>
      </Callout>
      <FederalView years={years} />
      <section className="max-w-3xl space-y-2 text-sm text-muted">
        <h2 className="text-base font-semibold text-ink">{t("federal.read_title")}</h2>
        <p>{t("federal.read_1")}</p>
        <p>{t("federal.read_2")}</p>
        <p>
          <Link href={`/${locale}/budget/`}>{t("federal.back_to_budget")}</Link>
        </p>
      </section>
    </div>
  );
}
