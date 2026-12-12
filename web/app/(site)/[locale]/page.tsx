import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PeerList } from "@/components/PeerList";
import { getFederalBudget, getFiscal, getHomeCounter, getLabels, getMeta, getSources } from "@/lib/data";
import { formatDate, formatEurBn, formatPct, isLocale } from "@/lib/format";
import { isProvisional, label, metric } from "@/lib/budget";
import { serverT } from "@/lib/i18n";
import { SourceNote } from "@/components/uiClient";
import { HomeHero } from "@/components/HomeHero";
import { budgetPhase, interestRate } from "@/lib/home";
import { JsonLd } from "@/components/JsonLd";
import { homeJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return pageMetadata({ locale, path: "", title: t("seo.home_title"), description: t("seo.home_desc"), noSuffix: true });
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const meta = getMeta();
  const labels = getLabels();
  const fiscal = Object.fromEntries(meta.geos.map((g) => [g, getFiscal(g)]));
  const be = fiscal.BE;

  const cards = [
    { key: "B9", title: t("home.deficit"), item: "B9" },
    { key: "GD", title: t("home.debt"), item: "GD" },
  ];
  // Latest year for which Belgium has a value (fiscal series run to 2025; COFOG-based meta.latest_year is 2024).
  const yearFor = (item: string) => {
    const years = Object.keys(be?.values.S13?.[item] ?? {}).filter((y) => metric(be?.values.S13?.[item]?.[y], "pc_gdp") !== null).sort();
    return years[years.length - 1];
  };
  const fiscalSources = getSources(be?.source ?? "");

  // Interest paid by all government levels (Eurostat D41PAY, S13), latest year
  const intYears = Object.keys(be?.values.S13?.D41PAY ?? {}).filter((y) => metric(be?.values.S13?.D41PAY?.[y], "mio_eur") !== null).sort();
  const hy = intYears[intYears.length - 1];
  const d41 = hy ? metric(be?.values.S13?.D41PAY?.[hy], "mio_eur") : null;
  const rate = hy && d41 !== null ? interestRate(hy, d41) : null;
  const federalDebt = federalDebtShare();
  const home = getHomeCounter();
  const counter = home
    ? {
        budgetYear: home.budget_year,
        approved: home.approved,
        deadlineUrl: home.sources.deadline.url,
        status: home.status[locale] ?? null,
        statusUrl: home.sources.status?.url ?? null,
        build: budgetPhase(home.budget_year, home.approved, new Date()),
      }
    : null;

  return (
    <div className="space-y-10">
      <JsonLd data={homeJsonLd(locale, t("seo.home_desc"))} />
      <HomeHero rate={rate} federalDebt={federalDebt} provisional={!!hy && isProvisional(be?.flags, "S13", "D41PAY", hy)} sources={fiscalSources} counter={counter} />

      <section aria-labelledby="key-numbers">
        <h2 id="key-numbers" className="mb-1 text-xl font-semibold">{t("home.key_numbers")}</h2>
        <p className="mb-4 text-sm text-muted">{t("home.key_numbers_hint")}</p>
        <div className="grid gap-4 md:grid-cols-2">
          {cards.map((c) => {
            const y = yearFor(c.item);
            const val = y ? be?.values.S13?.[c.item]?.[y] : undefined;
            return (
              <article key={c.key} className="rounded border border-line bg-surface p-4">
                <h3 className="text-sm font-semibold text-muted">{c.title}</h3>
                <p className="tnum mt-1 text-3xl font-semibold">
                  {formatPct(metric(val, "pc_gdp"), locale)}
                  {y && isProvisional(be?.flags, "S13", c.item, y) && <abbr title={t("source.provisional")} className="text-sm align-super no-underline">p</abbr>}
                </p>
                <p className="tnum text-sm text-muted">{formatEurBn(metric(val, "mio_eur"), locale)} · {t("unit.pc_gdp")}</p>
                <h4 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted">{t("home.vs_peers")}</h4>
                <PeerList
                  rows={meta.geos.map((g) => ({
                    geo: g,
                    label: label(labels.geo, g, locale),
                    value: y ? metric(fiscal[g]?.values.S13?.[c.item]?.[y], "pc_gdp") : null,
                    text: formatPct(y ? metric(fiscal[g]?.values.S13?.[c.item]?.[y], "pc_gdp") : null, locale),
                    provisional: !!y && isProvisional(fiscal[g]?.flags, "S13", c.item, y),
                  }))}
                />
                <SourceNote sources={fiscalSources} year={y} />
              </article>
            );
          })}
        </div>
      </section>

      <p className="text-xs text-muted">{t("footer.data_updated", { date: formatDate(meta.generated_at, locale) })}</p>
    </div>
  );
}

/**
 * Share of federal spending that goes to interest and other public-debt costs (section 51),
 * latest federal budget (BOSA, cash basis, liquidation credits; adjusted budget if available).
 * Separate from the Eurostat figure: different scope (federal state only) and basis (cash, not ESA).
 */
function federalDebtShare(): { year: number; kind: "initial" | "adjusted"; share: number; url: string } | null {
  const year = new Date().getFullYear() + 1;
  for (const y of [year, year - 1, year - 2]) {
    const b = getFederalBudget(y) as (ReturnType<typeof getFederalBudget> & { totals_included?: Record<string, number> }) | null;
    if (!b) continue;
    for (const kind of ["adjusted", "initial"] as const) {
      const total = b.totals_included?.[`${kind}_cl_keur`];
      const debt = b.sections.find((s) => s.code === "51")?.[`${kind}_cl_keur`];
      const src = b.sources[kind];
      if (typeof total === "number" && total > 0 && typeof debt === "number" && src) {
        return { year: y, kind, share: (100 * debt) / total, url: src.page };
      }
    }
  }
  return null;
}
