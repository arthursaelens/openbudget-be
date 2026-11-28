import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProposalCard } from "@/components/ProposalCard";
import { ActorBadge, Badge } from "@/components/ui";
import { getActorIds, getProposalsData } from "@/lib/data";
import { formatSignedAmount, isLocale, LOCALES, pick } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { actorName, toProposalItem } from "@/lib/proposals";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  const ids = getActorIds();
  if (ids.length === 0) ids.push("_none");
  return LOCALES.flatMap((locale) => ids.map((id) => ({ locale, id })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const a = getProposalsData().actors.find((x) => x.id === id);
  if (!a || !isLocale(locale)) return {};
  const t = serverT(locale);
  const pd = getProposalsData();
  const party = actorName(a, id, locale, true);
  const n = pd.proposals.filter((p) => p.proposers.some((x) => x.actor === id)).length;
  return pageMetadata({ locale, path: `actors/${id}/`, title: t("seo.actor_title", { party }), description: t("seo.actor_desc", { party, n }) });
}

export default async function ActorPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  if (id === "_none") return <p className="text-muted">{t("proposals.none_yet")}</p>;
  const pd = getProposalsData();
  const actor = pd.actors.find((a) => a.id === id);
  if (!actor) notFound();
  const map = new Map(pd.actors.map((a) => [a.id, a]));
  const own = pd.proposals.filter((p) => p.proposers.some((x) => x.actor === id)).map((p) => toProposalItem(p, map, locale));
  const estimated = pd.proposals.filter((p) => p.estimates.some((e) => e.estimator === id));
  return (
    <div className="space-y-8">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t("nav.home"), url: localeUrl(locale) },
          { name: t("nav.proposals"), url: localeUrl(locale, "proposals/") },
          { name: actorName(actor, id, locale), url: localeUrl(locale, `actors/${id}/`) },
        ])}
      />
      <nav className="text-sm" aria-label="breadcrumb">
        <Link href={`/${locale}/proposals/`}>{t("nav.proposals")}</Link>
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">{actorName(actor, id, locale)}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <ActorBadge name={pick(actor.short ?? actor.name, locale)} color={actor.color} />
          <Badge>{t(`actor_type.${actor.type}`)}</Badge>
          {actor.website && (
            <a href={actor.website} rel="noreferrer">
              {t("actor.website")}
            </a>
          )}
        </div>
      </header>
      <section aria-labelledby="own">
        <h2 id="own" className="mb-3 text-lg font-semibold">{t("actor.proposals")}</h2>
        {own.length === 0 ? (
          <p className="text-sm text-muted">{t("actor.no_proposals")}</p>
        ) : (
          <ul className="grid gap-3">
            {own.map((p) => (
              <li key={p.id}>
                <ProposalCard p={p} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {estimated.length > 0 && (
        <section aria-labelledby="est">
          <h2 id="est" className="mb-3 text-lg font-semibold">{t("actor.estimates")}</h2>
          <ul className="space-y-2 text-sm">
            {estimated.map((p) => (
              <li key={p.id} className="rounded border border-line bg-surface p-3">
                <Link href={`/${locale}/proposals/${p.id}/`}>{pick(p.title, locale)}</Link>
                {p.estimates.filter((e) => e.estimator === id).map((e, i) => (
                  <span key={i} className="tnum ml-2 text-muted">
                    {formatSignedAmount(e.amount_mio_eur, locale)}{t("estimate.per_year")} ({e.horizon_year ?? "–"})
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
