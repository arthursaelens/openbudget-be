import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HistoryView, type HistoryData } from "@/components/HistoryView";
import { JsonLd } from "@/components/JsonLd";
import { label, yearsOf } from "@/lib/budget";
import { getCofogCodes, getExpenditure, getLabels, getMeta, getSource } from "@/lib/data";
import type { Locale } from "@/lib/data";
import { isLocale, LOCALES } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata, truncate, MAX_TITLE } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  const codes = ["TOTAL", ...getCofogCodes()];
  return LOCALES.flatMap((locale) => codes.map((code) => ({ locale, code })));
}

function itemLabel(code: string, locale: Locale): string {
  return code === "TOTAL" ? serverT(locale)("explorer.total_exp") : label(getLabels().cofog, code, locale);
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; code: string }> }): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  const domain = itemLabel(code, locale);
  return pageMetadata({
    locale,
    path: `budget/${code}/history/`,
    title: truncate(t("seo.history_title", { domain }), MAX_TITLE),
    description: t("seo.history_desc", { domain }),
  });
}

export default async function HistoryPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const meta = getMeta();
  const be = getExpenditure("BE");
  const node = be?.nodes.find((n) => n.code === code);
  const series = be?.values.S13?.[code];
  if (!be || !node || !series) notFound();

  const years = yearsOf(be.values).filter((y) => series[y]);
  const latestYear = years.includes(meta.latest_year) ? meta.latest_year : (years[years.length - 1] ?? meta.latest_year);
  const domain = itemLabel(code, locale);
  const data: HistoryData = {
    code,
    label: domain,
    years,
    latestYear,
    series,
    flags: be.flags?.S13?.[code] ?? {},
    source: getSource(be.source),
    beLabel: label(getLabels().geo, "BE", locale),
    peers: meta.geos
      .filter((g) => g !== "BE")
      .map((g) => {
        const e = getExpenditure(g);
        return { geo: g, label: label(getLabels().geo, g, locale), series: e?.values.S13?.[code] ?? {}, flags: e?.flags?.S13?.[code] ?? {} };
      }),
  };
  const back = code === "TOTAL" ? `/${locale}/budget/` : `/${locale}/budget/${code}/`;
  const crumbs = [
    { name: t("nav.home"), url: localeUrl(locale) },
    { name: t("nav.budget"), url: localeUrl(locale, "budget/") },
    ...(code === "TOTAL" ? [] : [{ name: domain, url: localeUrl(locale, `budget/${code}/`) }]),
    { name: t("history.button"), url: localeUrl(locale, `budget/${code}/history/`) },
  ];
  return (
    <div className="space-y-8">
      <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/${locale}/budget/`}>{t("nav.budget")}</Link>
        {code !== "TOTAL" && (
          <>
            {" / "}
            <Link href={back}>{domain}</Link>
          </>
        )}
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">
          {t("history.title", { domain })} {code !== "TOTAL" && <span className="text-base font-normal text-muted">COFOG {code}</span>}
        </h1>
        <p className="mt-2 max-w-3xl text-muted">{t("history.intro", { first: years[0] ?? "", latest: latestYear })}</p>
      </header>
      <HistoryView data={data} />
    </div>
  );
}
