import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PeerList } from "@/components/PeerList";
import { getFiscal, getHomeCounter, getLabels, getMeta, getSources } from "@/lib/data";
import { formatDate, formatEurBn, formatPct, isLocale } from "@/lib/format";
import { isProvisional, label, metric } from "@/lib/budget";
import { serverT } from "@/lib/i18n";
import { SourceNote } from "@/components/uiClient";
import { HomeHero } from "@/components/HomeHero";
import { daysSince, deficitRate } from "@/lib/home";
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

  const b9Years = Object.keys(be?.values.S13?.B9 ?? {}).filter((y) => metric(be?.values.S13?.B9?.[y], "mio_eur") !== null).sort();
  const hy = b9Years[b9Years.length - 1];
  const b9 = hy ? metric(be?.values.S13?.B9?.[hy], "mio_eur") : null;
  const rate = hy && b9 !== null ? deficitRate(hy, b9) : null;
  const home = getHomeCounter();
  const counter = home
    ? {
        startDate: home.start_date,
        label: home.label as Record<string, string>,
        sourceUrl: home.source_url,
        sourceName: home.source_name,
        sourcePublisher: home.source_publisher,
        buildDays: daysSince(home.start_date, new Date()),
      }
    : null;

  return (
    <div className="space-y-10">
      <JsonLd data={homeJsonLd(locale, t("seo.home_desc"))} />
      <section>
        <h1 className="text-2xl font-semibold sm:text-3xl">{t("site.name")}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("site.tagline")}</p>
        <p className="mt-1 max-w-3xl text-sm text-muted">{t("home.scope")}</p>
      </section>

      <HomeHero rate={rate} provisional={!!hy && isProvisional(be?.flags, "S13", "B9", hy)} sources={fiscalSources} counter={counter} />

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

      <section aria-labelledby="entry" className="grid gap-4 md:grid-cols-3">
        <h2 id="entry" className="sr-only">{t("home.entry_points")}</h2>
        {[
          { href: "budget", title: t("nav.budget"), text: t("home.entry_budget") },
          { href: "proposals", title: t("nav.proposals"), text: t("home.entry_proposals") },
          { href: "methodology", title: t("nav.methodology"), text: t("home.entry_methodology") },
        ].map((e) => (
          <Link key={e.href} href={`/${locale}/${e.href}/`} className="block rounded border border-line bg-surface p-4 text-ink no-underline hover:border-accent">
            <span className="block text-lg font-semibold text-accent underline">{e.title}</span>
            <span className="mt-1 block text-sm text-muted">{e.text}</span>
          </Link>
        ))}
      </section>
      <p className="text-xs text-muted">{t("footer.data_updated", { date: formatDate(meta.generated_at, locale) })}</p>
    </div>
  );
}
