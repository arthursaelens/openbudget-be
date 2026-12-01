import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FederalHistoryView } from "@/components/FederalHistoryView";
import { JsonLd } from "@/components/JsonLd";
import { getFederal, getFederalYears } from "@/lib/data";
import { fedLabel, sectionSeries, toView } from "@/lib/federal";
import { isLocale, LOCALES } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata, truncate, MAX_TITLE } from "@/lib/seo";

export const dynamicParams = false;

function views() {
  return getFederalYears()
    .map((y) => getFederal(y))
    .filter((r) => r !== null)
    .map(toView);
}

export function generateStaticParams() {
  const found = [...new Set(views().flatMap((v) => v.sections.map((s) => s.code)))];
  // Static export needs at least one param set; without federal data (fixture build) the page is a 404.
  const codes = found.length ? found : ["none"];
  return LOCALES.flatMap((locale) => codes.map((code) => ({ locale, code })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; code: string }> }): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isLocale(locale)) return {};
  const s = sectionSeries(views(), code);
  if (!s) return {};
  const t = serverT(locale);
  const name = fedLabel(s.label, locale);
  return pageMetadata({
    locale,
    path: `budget/federal/${code}/history/`,
    title: truncate(t("seo.federal_history_title", { name }), MAX_TITLE),
    description: t("seo.federal_history_desc", { name }),
  });
}

export default async function FederalHistoryPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  if (!isLocale(locale)) notFound();
  const vs = views();
  const s = sectionSeries(vs, code);
  if (!s) notFound();
  const t = serverT(locale);
  const name = fedLabel(s.label, locale);
  const sources = vs
    .flatMap((v) => [v.sources.adjusted, v.sources.initial, v.sources.realised])
    .filter((x, i, a) => x && a.findIndex((y) => y?.file === x.file) === i)
    .map((x, i) => ({ id: `bosa${i}`, name: `${x!.publisher}: ${x!.file}`, url: x!.url, updated: x!.reference_date ?? undefined }));
  if (!sources.length) notFound();
  const crumbs = [
    { name: t("nav.home"), url: localeUrl(locale) },
    { name: t("nav.budget"), url: localeUrl(locale, "budget/") },
    { name: t("federal.breadcrumb"), url: localeUrl(locale, "budget/federal/") },
    { name: t("history.button"), url: localeUrl(locale, `budget/federal/${code}/history/`) },
  ];
  return (
    <div className="space-y-8">
      <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/${locale}/budget/`}>{t("nav.budget")}</Link>
        {" / "}
        <Link href={`/${locale}/budget/federal/`}>{t("federal.breadcrumb")}</Link>
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">
          {t("history.title", { domain: name })} <span className="text-base font-normal text-muted">{code}</span>
        </h1>
        <p className="mt-2 max-w-3xl text-muted">{t("federal.history_intro")}</p>
      </header>
      <FederalHistoryView
        data={{ name, points: s.points, sources }}
      />
    </div>
  );
}
