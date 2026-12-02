import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FederalHistoryView } from "@/components/FederalHistoryView";
import { JsonLd } from "@/components/JsonLd";
import { getFederal, getFederalHistory, getFederalYears, getGdp, getPopulation, type Locale } from "@/lib/data";
import { fedLabel, sectionSeries, toView } from "@/lib/federal";
import { historyCodes, lineDetailPending, mergedPoints, yearList } from "@/lib/federalHistory";
import { formatEurMio, isLocale, LOCALES, pick } from "@/lib/format";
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

/** Label and exclusion flag of a section: from the BOSA files of recent years, else from the history file. */
function sectionInfo(code: string) {
  const s = sectionSeries(views(), code);
  if (s) return { label: s.label, excluded: s.excluded, note: getFederalHistory()?.sections.find((x) => x.code === code)?.note ?? null };
  const h = getFederalHistory()?.sections.find((x) => x.code === code);
  return h ? { label: h.label, excluded: h.excluded, note: h.note } : null;
}

export function generateStaticParams() {
  const found = [...new Set([...views().flatMap((v) => v.sections.filter((s) => !s.excluded).map((s) => s.code)), ...historyCodes(getFederalHistory())])];
  // Static export needs at least one param set; without federal data (fixture build) the page is a 404.
  const codes = found.length ? found : ["none"];
  return LOCALES.flatMap((locale) => codes.map((code) => ({ locale, code })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; code: string }> }): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isLocale(locale)) return {};
  const s = sectionInfo(code);
  if (!s) return {};
  const t = serverT(locale);
  const name = fedLabel(s.label, locale);
  return pageMetadata({
    locale,
    path: `federal/${code}/history/`,
    title: truncate(t("seo.federal_history_title", { name }), MAX_TITLE),
    description: t("seo.federal_history_desc", { name }),
  });
}

function notesFor(code: string, locale: Locale, years: number[]): { notes: string[]; info: string[]; sourceNote: { key: string; vars: Record<string, number | string> } } {
  const t = serverT(locale);
  const hist = getFederalHistory();
  const lineYears = new Set(getFederalYears());
  const sectionYears = (hist?.years ?? []).filter((y) => y.actual && !lineYears.has(y.year) && years.includes(y.year)).map((y) => y.year);
  const notes: string[] = [];
  const info: string[] = [];
  if (sectionYears.length) {
    const last = Math.max(...sectionYears);
    notes.push(t("federal.history_section_level", { years: yearList(sectionYears) }));
    if (lineDetailPending(last, [...lineYears])) notes.push(t("federal.section_level_pending", { year: last, next: last + 2 }));
    if (code === "51") {
      info.push(t("federal.history_debt_note", { years: yearList(sectionYears) }));
      for (const y of hist?.years ?? []) {
        if (!sectionYears.includes(y.year) || !y.actual) continue;
        const m = (k: number) => formatEurMio(k / 1000, locale);
        info.push(t("federal.debt_bounds", { year: y.year, low: m(y.actual.debt.included_excl_all_881700_keur), high: m(y.actual.debt.included_incl_securities_keur) }));
      }
    }
  }
  for (const y of hist?.years ?? []) {
    if (!years.includes(y.year)) continue;
    for (const g of y.gaps) {
      if (g.reason === "no_budget_voted") notes.push(t("federal.gap_no_budget_voted", { year: y.year }));
      if (g.reason === "no_file") notes.push(t("federal.gap_no_file", { year: y.year, kind: t(`federal.kind_${g.measure}`) }));
    }
  }
  const note = hist?.sections.find((s) => s.code === code)?.note;
  if (note) notes.push(pick(note, locale));
  const sourceNote = sectionYears.length
    ? { key: "federal.history_sources_note", vars: { years: yearList(sectionYears) } }
    : { key: "federal.history_source_note_bosa", vars: {} as Record<string, number | string> };
  return { notes, info, sourceNote };
}

export default async function FederalHistoryPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  if (!isLocale(locale)) notFound();
  const vs = views();
  const s = sectionInfo(code);
  if (!s || s.excluded) notFound();
  const hist = getFederalHistory();
  const points = mergedPoints(vs, hist, code);
  if (!points.length) notFound();
  const t = serverT(locale);
  const name = fedLabel(s.label, locale);
  const shown = new Set(points.map((p) => p.year));
  const bosaSources = vs
    .flatMap((v) => [v.sources.adjusted, v.sources.initial, v.sources.realised])
    .filter((x, i, a) => x && a.findIndex((y) => y?.file === x.file) === i)
    .map((x, i) => ({ id: `bosa${i}`, name: `${x!.publisher}: ${x!.file}`, url: x!.url, updated: x!.reference_date ?? undefined }));
  const lineYears = new Set(getFederalYears());
  const histSources = (hist?.years ?? [])
    .filter((y) => shown.has(y.year) && !lineYears.has(y.year))
    .flatMap((y) => [
      ...Object.values(y.budget).map((b) => ({ id: `bosa-${y.year}-${b!.file}`, name: `${b!.publisher}: ${b!.file}`, url: b!.url })),
      ...(y.actual ? [{ id: `ga-${y.year}`, name: `${y.actual.publisher}: ${y.actual.document}`, url: y.actual.url, updated: y.actual.date }] : []),
    ]);
  const sources = [...histSources, ...bosaSources];
  if (!sources.length) notFound();
  const { notes, info, sourceNote } = notesFor(code, locale, [...shown]);
  const crumbs = [
    { name: t("nav.home"), url: localeUrl(locale) },
    { name: t("nav.federal"), url: localeUrl(locale, "federal/") },
    { name: t("history.button"), url: localeUrl(locale, `federal/${code}/history/`) },
  ];
  return (
    <div className="space-y-8">
      <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/${locale}/federal/`}>{t("nav.federal")}</Link>
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">
          {t("history.title", { domain: name })} <span className="text-base font-normal text-muted">{code}</span>
        </h1>
        <p className="mt-2 max-w-3xl text-muted">{t("federal.history_intro")}</p>
      </header>
      <FederalHistoryView data={{ name, points, sources, notes, info, sourceNote, yardstick: { population: getPopulation().values, gdp: getGdp() } }} />
    </div>
  );
}
