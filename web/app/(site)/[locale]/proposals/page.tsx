import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProposalList } from "@/components/ProposalList";
import { ProposalCard } from "@/components/ProposalCard";
import { ActorBadge } from "@/components/ui";
import Link from "next/link";
import { getExpenditure, getLabels, getProposalsData, getVerification } from "@/lib/data";
import { formatDate, isLocale } from "@/lib/format";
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
  const verification = getVerification();
  const actorMap = new Map(pd.actors.map((a) => [a.id, a]));
  const measures = pd.proposals.filter(isGovernmentMeasure);
  const items = measures.map((p) => toProposalItem(p, actorMap, locale, needsManualCheck(p, verification)));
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
      <ul className="grid gap-3">
        {items.map((p) => (
          <li key={p.id}>
            <ProposalCard p={p} heading="h2" />
          </li>
        ))}
      </ul>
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
