import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProposalList } from "@/components/ProposalList";
import Link from "next/link";
import { getExpenditure, getLabels, getProposalsData, getVerification } from "@/lib/data";
import { isLocale } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { actorName, toProposalItem } from "@/lib/proposals";
import { needsManualCheck, reviewMode } from "@/lib/review";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return pageMetadata({ locale, path: "proposals/", title: t("seo.proposals_title"), description: t("seo.proposals_desc") });
}

export default async function ProposalsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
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
