import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InfoToggle } from "@/components/InfoToggle";
import { JsonLd } from "@/components/JsonLd";
import { Track } from "@/components/Track";
import { FederalOldVersion } from "@/components/FederalOldVersion";
import { ActorBadge } from "@/components/ui";
import { getFederal, getFederalBudget, getFederalHistory, getFederalYears, getGovernments, getProposalsData } from "@/lib/data";
import { historyVersions, histVersionSlug, parseHistVersionSlug } from "@/lib/federalHistory";
import { excludedAmounts, fedLabel, parseVersionSlug, sortRows, sumSections, toView, versionSlug } from "@/lib/federal";
import { extent } from "@/lib/budget";
import { formatDate, formatEurMio, formatPct, isLocale, LOCALES, pick } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

const VERSIONS: ("initial" | "adjusted")[] = ["initial", "adjusted"];

function available() {
  return getFederalYears().flatMap((y) => {
    const raw = getFederal(y);
    return raw ? VERSIONS.filter((v) => raw.sources[v]).map((v) => ({ year: y, version: v })) : [];
  });
}

/** Older budget versions (2017-2022) from federal/history.json, for years without a full BOSA file. */
function older() {
  return historyVersions(getFederalHistory(), getFederalYears()).filter((v) => getFederalBudget(v.year));
}

export function generateStaticParams() {
  const list = available();
  const slugs = [...list.map((x) => versionSlug(x.year, x.version)), ...older().map((x) => histVersionSlug(x.year, x.kind))];
  if (!slugs.length) slugs.push("none");
  return LOCALES.flatMap((locale) => slugs.map((version) => ({ locale, version })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; version: string }> }): Promise<Metadata> {
  const { locale, version } = await params;
  const p = parseHistVersionSlug(version);
  if (!isLocale(locale) || !p) return {};
  const t = serverT(locale);
  const name = t("federal.version_name", { year: p.year, kind: t(`federal.kind_${p.version}`) });
  return pageMetadata({ locale, path: `federal/versions/${version}/`, title: t("seo.federal_version_title", { name }), description: t("seo.federal_version_desc", { name }) });
}

export default async function VersionPage({ params }: { params: Promise<{ locale: string; version: string }> }) {
  const { locale, version: slug } = await params;
  if (!isLocale(locale)) notFound();
  const old = parseHistVersionSlug(slug);
  const oldBudget = old && !getFederal(old.year) ? getFederalBudget(old.year) : null;
  if (old && oldBudget && oldBudget.kinds.includes(old.version)) {
    const { governments, budget_laws } = getGovernments();
    const lawOld = budget_laws.find((l) => l.year === old.year && (l.kind as string) === old.version);
    const tt = serverT(locale);
    const name = tt("federal.version_name", { year: old.year, kind: tt(`federal.kind_${old.version}`) });
    const crumbs = [
      { name: tt("nav.home"), url: localeUrl(locale) },
      { name: tt("nav.federal"), url: localeUrl(locale, "federal/") },
      { name, url: localeUrl(locale, `federal/versions/${slug}/`) },
    ];
    return (
      <div className="space-y-6">
        <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
        <nav aria-label="breadcrumb" className="text-sm">
          <Link href={`/${locale}/federal/`}>{tt("nav.federal")}</Link>
        </nav>
        <FederalOldVersion
          locale={locale}
          budget={oldBudget}
          kind={old.version}
          hist={getFederalHistory()}
          govs={(lawOld?.government_ids ?? []).flatMap((id) => governments.find((g) => g.id === id) ?? [])}
          actors={getProposalsData().actors}
          law={lawOld}
          governments={governments}
        />
      </div>
    );
  }
  const p = parseVersionSlug(slug);
  if (!p) notFound();
  const raw = getFederal(p.year);
  const src = raw?.sources[p.version];
  if (!raw || !src) notFound();
  const view = toView(raw);
  const t = serverT(locale);
  const name = t("federal.version_name", { year: p.year, kind: t(`federal.kind_${p.version}`) });
  const money = (v: number) => formatEurMio(v, locale);

  const sections = sortRows(view.sections.filter((s) => !s.excluded), "adjusted", "desc", (s) => fedLabel(s.label, locale), locale).sort(
    (a, b) => b[p.version] - a[p.version],
  );
  const total = sumSections(view.sections)[p.version];
  const ex = excludedAmounts(view.sections);
  const dom2 = extent(sections.map((s) => s[p.version]));

  const { governments, budget_laws } = getGovernments();
  const actors = getProposalsData().actors;
  const law = budget_laws.find((l) => l.year === p.year && l.kind === p.version);
  const laws = law?.laws ?? [];
  const govs = (law?.government_ids ?? []).flatMap((id) => governments.find((g) => g.id === id) ?? []);
  const crumbs = [
    { name: t("nav.home"), url: localeUrl(locale) },
    { name: t("nav.federal"), url: localeUrl(locale, "federal/") },
    { name, url: localeUrl(locale, `federal/versions/${slug}/`) },
  ];
  return (
    <div className="space-y-6">
      <JsonLd data={[breadcrumbJsonLd(crumbs)]} />
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/${locale}/federal/`}>{t("nav.federal")}</Link>
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">{name}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("federal.version_intro", { year: p.year })}</p>
      </header>

      {govs.map((gov) => (
        <section key={gov.id} aria-labelledby={`gov-h-${gov.id}`} className="rounded border border-line bg-surface p-4 text-sm">
          <h2 id={`gov-h-${gov.id}`} className="font-semibold">{t("federal.government")}: {pick(gov.name, locale)}{gov.caretaker_from ? ` (${t("federal.caretaker_from", { date: formatDate(gov.caretaker_from, locale) })})` : ""}</h2>
          <p className="mt-1 text-muted">
            {formatDate(gov.start, locale)} – {gov.end ? formatDate(gov.end, locale) : t("federal.in_office")}
            {gov.resignation ? ` · ${t("federal.resigned", { date: formatDate(gov.resignation, locale) })}` : ""} · {t("federal.pm")}: {gov.prime_minister}
          </p>
          <p className="mt-2 flex flex-wrap gap-2">
            {gov.parties.map((id) => {
              const a = actors.find((x) => x.id === id);
              const label = pick(a?.short ?? a?.name ?? id, locale);
              return <ActorBadge key={id} name={label} color={a?.color} href={`/${locale}/actors/${id}/`} />;
            })}
          </p>
          <p className="mt-2 text-xs text-muted">
            {t("source.label")}: <a href={gov.source.url} rel="noreferrer">{gov.source.title}</a>
          </p>
        </section>
      ))}

      <section aria-labelledby="v-h">
        <h2 id="v-h" className="text-lg font-semibold">{t("federal.heading_version", { name })}</h2>
        <ul className="mt-3 divide-y divide-line rounded border border-line bg-surface">
          <li className="grid gap-x-4 gap-y-1 bg-surface2 px-3 py-2 text-sm md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
            <span className="font-semibold">
              {t("federal.total")}
              <InfoToggle label={t("federal.info_label", { name: t("federal.total") })}>
                <p>{t("federal.total_info", { repayment: money(ex.repayment[p.version]), securities: money(ex.securities[p.version]) })}</p>
              </InfoToggle>
            </span>
            <span />
            <span className="tnum font-semibold md:text-right">{money(total)}</span>
          </li>
          {sections.map((s) => (
            <li key={s.code} className="grid gap-x-4 gap-y-1 px-3 py-2 text-sm md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
              <span>
                {fedLabel(s.label, locale)} <span className="text-xs text-muted">{s.code}</span>
              </span>
              <Track value={s[p.version]} peers={[]} domain={dom2} />
              <span className="tnum md:text-right">
                <span className="font-semibold">{money(s[p.version])}</span>
                <span className="text-xs text-muted"> · {formatPct(total > 0 ? (s[p.version] / total) * 100 : 0, locale)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="src-h" className="space-y-1 text-sm">
        <h2 id="src-h" className="text-lg font-semibold">{t("source.label")}</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <a href={src.url} rel="noreferrer">{src.publisher}</a>: <code>{src.file}</code>
            {src.reference_date ? ` (${t("source.updated")} ${formatDate(src.reference_date, locale)})` : ""}
          </li>
          {laws.map((law) => (
            <li key={law.dossier}>
              <a href={law.url} rel="noreferrer">{law.title}</a> ({law.dossier}
              {`, ${t("federal.law_tabled", { date: formatDate(law.submitted, locale), gov: pick(governments.find((g) => g.id === law.government_id)?.name ?? law.government_id, locale) + (law.caretaker ? ` (${t("federal.caretaker")})` : "") })}`}
              {law.law_date ? ` ${t("federal.law_date")} ${formatDate(law.law_date, locale)}.` : ""})
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{t("federal.source_note")}</p>
        <p className="text-xs">
          <Link href={`/${locale}/federal/`}>{t("federal.back_to_federal")}</Link>
        </p>
      </section>
    </div>
  );
}
