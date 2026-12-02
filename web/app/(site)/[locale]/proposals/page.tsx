import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProposalList } from "@/components/ProposalList";
import { GovMeasuresView, type GovRow } from "@/components/GovMeasuresView";
import { ActorBadge, Callout } from "@/components/ui";
import Link from "next/link";
import { getExpenditure, getGdp, getLabels, getPopulation, getProposalsData, getVerification } from "@/lib/data";
import { formatDate, isLocale, pick } from "@/lib/format";
import type { Locale } from "@/lib/data";
import { serverT } from "@/lib/i18n";
import { actorName, toProposalItem } from "@/lib/proposals";
import { isGovernmentMeasure, needsManualCheck, proposalsPublished, reviewMode } from "@/lib/review";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  const gov = !proposalsPublished();
  return pageMetadata({ locale, path: "proposals/", title: t(gov ? "seo.gov_title" : "seo.proposals_title"), description: t(gov ? "seo.gov_desc" : "seo.proposals_desc") });
}


/** Production view: only the measures of the federal government agreement; party proposals are not shown yet. */
function GovernmentMeasures({ locale }: { locale: Locale }) {
  const t = serverT(locale);
  const pd = getProposalsData();
  const actorMap = new Map(pd.actors.map((a) => [a.id, a]));
  const measures = pd.proposals.filter(isGovernmentMeasure);
  const rows: GovRow[] = measures.flatMap((p) => {
    const govEst = p.estimates.find((e) => !e.independent && e.amount_mio_eur != null);
    if (!govEst || govEst.amount_mio_eur == null) return [];
    const src = p.sources.find((x) => x.id === govEst.source);
    return [
      {
        id: p.id,
        title: pick(p.title, locale),
        amount: govEst.amount_mio_eur,
        horizon: govEst.horizon_year ?? null,
        basisLabel: govEst.basis && govEst.basis !== "unknown" ? t(`basis.${govEst.basis}`) : null,
        estimator: actorName(actorMap.get(govEst.estimator), govEst.estimator, locale),
        note: govEst.note ? pick(govEst.note, locale) : null,
        quote: govEst.quote ?? null,
        location: govEst.source_location ?? null,
        source: src ? { title: src.title, url: src.url } : null,
        independent: p.estimates
          .filter((e) => e.independent && e.amount_mio_eur != null)
          .map((e) => ({ name: actorName(actorMap.get(e.estimator), e.estimator, locale, true), amount: e.amount_mio_eur as number })),
        reviewNotes: (p.review_notes ?? []).map((n) => pick(n.text, locale)),
      },
    ];
  });
  const nNoIndep = rows.filter((r) => r.independent.length === 0).length;
  const gov = actorMap.get("federal-government");
  const coalition = (gov?.members_of ?? []).map((id) => actorMap.get(id)).filter((a): a is NonNullable<typeof a> => !!a);
  const date = measures.map((p) => p.date).filter(Boolean).sort()[0];
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("proposals.gov_title")}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("proposals.gov_intro", { date: date ? formatDate(date, locale) : "" })}</p>
        {coalition.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">{t("proposals.gov_coalition")}:</span>
            {coalition.map((a) => (
              <ActorBadge key={a.id} name={actorName(a, a.id, locale, true)} color={a.color} />
            ))}
          </div>
        )}
        <p className="mt-2 text-sm text-muted">{t("proposals.gov_sources")}</p>
      </header>
      <Callout tone="info" title={t("proposals.gov_missing_title")}>
        <p>{t("proposals.gov_missing_intro")}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>{t("proposals.gov_missing_1")}</li>
          <li>{t("proposals.gov_missing_2")}</li>
          <li>{t("proposals.gov_missing_3", { n: nNoIndep, total: rows.length })}</li>
          <li>{t("proposals.gov_missing_4")}</li>
          <li>{t("proposals.gov_missing_5")}</li>
        </ul>
        <p className="mt-3 font-medium">
          {t("proposals.gov_missing_cta")}{" "}
          <a href="https://github.com/arthursaelens/openbudget-be/issues/new" rel="noopener noreferrer">{t("proposals.gov_missing_link")}</a>
        </p>
      </Callout>
      <GovMeasuresView rows={rows} yardstick={{ population: getPopulation().values, gdp: getGdp() }} />
      <p className="text-sm text-muted">{t("proposals.parties_pending")}</p>
    </div>
  );
}

export default async function ProposalsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  if (!proposalsPublished()) return <GovernmentMeasures locale={locale} />;
  const pd = getProposalsData();
  const verification = getVerification();
  const actorMap = new Map(pd.actors.map((a) => [a.id, a]));
  const items = pd.proposals.map((p) => toProposalItem(p, actorMap, locale, reviewMode() && needsManualCheck(p, verification)));
  const proposerIds = new Set(pd.proposals.flatMap((p) => p.proposers.map((x) => x.actor)));
  const actors = pd.actors.filter((a) => proposerIds.has(a.id)).map((a) => ({ id: a.id, name: actorName(a, a.id, locale, true) })).sort((a, b) => a.name.localeCompare(b.name, locale));
  const nReview = items.filter((i) => i.needsReview).length;
  const l1 = (getExpenditure("BE")?.nodes ?? []).filter((n) => n.level === 1).map((n) => n.code);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("proposals.title")}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("proposals.intro")}</p>
        {nReview > 0 && (
          <p className="mt-2 text-sm">
            {t(nReview === 1 ? "review.count_one" : "review.count", { n: nReview })}.{" "}
            <Link href={`/${locale}/unverified/`}>{t("review.see")}</Link>
          </p>
        )}
      </header>
      <ProposalList items={items} actors={actors} cofogLabels={getLabels().cofog} cofogCodes={l1} />
    </div>
  );
}
