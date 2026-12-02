import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActorBadge, Badge, Callout } from "@/components/ui";
import { getLabels, getProposalsData, getVerification, type Estimate, type Proposal } from "@/lib/data";
import { label } from "@/lib/budget";
import { formatDate, formatSignedAmount, isLocale, LOCALES, pick } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { actorName } from "@/lib/proposals";
import { actorPagesPublished, needsManualCheck, proposalVisible, reviewMode, showReviewNotes } from "@/lib/review";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { localeUrl, pageMetadata, truncate, MAX_TITLE, MAX_DESCRIPTION } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  const ids = getProposalsData().proposals.filter(proposalVisible).map((p) => p.id);
  if (ids.length === 0) ids.push("_none");
  return LOCALES.flatMap((locale) => ids.map((id) => ({ locale, id })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const p = getProposalsData().proposals.find((x) => x.id === id);
  if (!p || !isLocale(locale)) return {};
  const t = serverT(locale);
  const pd = getProposalsData();
  const first = p.proposers[0];
  const party = first ? actorName(pd.actors.find((a) => a.id === first.actor), first.actor, locale, true) : "";
  const name = pick(p.title, locale);
  // Keep the proposer's own name for the measure, attributed; shorten the measure name if needed.
  const full = t("seo.proposal_title", { title: name, party });
  const title = full.length <= MAX_TITLE ? full : t("seo.proposal_title_short", { title: truncate(name, MAX_TITLE - party.length - 3), party });
  const summary = pick(p.summary, locale);
  const description = truncate(summary.length >= 120 ? summary : `${summary} ${t("seo.proposal_tail")}`, MAX_DESCRIPTION);
  return pageMetadata({ locale, path: `proposals/${id}/`, title, description });
}

function EstimateCard({ e, p, locale }: { e: Estimate; p: Proposal; locale: "nl" | "fr" | "en" }) {
  const t = serverT(locale);
  const actors = new Map(getProposalsData().actors.map((a) => [a.id, a]));
  const a = actors.get(e.estimator);
  const src = p.sources.find((s) => s.id === e.source);
  const rows: [string, React.ReactNode][] = [
    [t("estimate.amount"), <span key="a" className="tnum font-semibold">{formatSignedAmount(e.amount_mio_eur, locale)}{t("estimate.per_year")}</span>],
    [t("estimate.horizon"), e.horizon_year ?? "–"],
    [t("estimate.basis"), e.basis ? t(`basis.${e.basis}`) : "–"],
    [t("estimate.confidence"), e.confidence ? t(`confidence.${e.confidence}`) : "–"],
    [
      t("estimate.source"),
      src ? (
        <a key="s" href={src.url} rel="noreferrer">
          {src.title}
          {src.publisher ? ` – ${src.publisher}` : ""}
        </a>
      ) : (
        t("estimate.no_source")
      ),
    ],
  ];
  const note = pick(e.note, locale);
  return (
    <article className="rounded border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold">
          {t("estimate.by")}{" "}
          {actorPagesPublished() ? <Link href={`/${locale}/actors/${e.estimator}/`}>{actorName(a, e.estimator, locale)}</Link> : actorName(a, e.estimator, locale)}
        </h3>
        {e.independent ? <Badge tone="ok">{t("estimate.independent")}</Badge> : <Badge tone="warn">{t("estimate.not_independent")}</Badge>}
      </div>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[10rem_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
    </article>
  );
}

export default async function ProposalPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  if (id === "_none") return <p className="text-muted">{t("proposals.none_yet")}</p>;
  const pd = getProposalsData();
  const p = pd.proposals.find((x) => x.id === id);
  if (!p || !proposalVisible(p)) notFound();
  const actors = new Map(pd.actors.map((a) => [a.id, a]));
  const labels = getLabels();
  const hasIndependent = p.estimates.some((e) => e.independent);

  return (
    <article className="space-y-8">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t("nav.home"), url: localeUrl(locale) },
          { name: t("nav.proposals"), url: localeUrl(locale, "proposals/") },
          { name: pick(p.title, locale), url: localeUrl(locale, `proposals/${id}/`) },
        ])}
      />
      <nav className="text-sm" aria-label="breadcrumb">
        <Link href={`/${locale}/proposals/`}>{t("nav.proposals")}</Link>
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">{pick(p.title, locale)}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>{t(`status.${p.status}`)}</Badge>
          <Badge>{t(`level.${p.government_level}`)}</Badge>
          <Badge>{t(`type.${p.type}`)}</Badge>
          {p.direction && <Badge>{t(`direction.${p.direction}`)}</Badge>}
          {needsManualCheck(p, getVerification()) &&
            (reviewMode() ? (
              <Link href={`/${locale}/unverified/`} className="no-underline">
                <Badge tone="warn" title={t("review.title")}>{t("review.badge")}</Badge>
              </Link>
            ) : (
              <Badge tone="warn">{t("review.under_review")}</Badge>
            ))}
        </div>
      </header>

      <section aria-labelledby="what">
        <h2 id="what" className="mb-2 text-lg font-semibold">{t("proposal.what")}</h2>
        <p className="max-w-3xl">{pick(p.summary, locale)}</p>
        <dl className="mt-4 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr]">
          <dt className="text-muted">{t("proposal.date")}</dt>
          <dd>{formatDate(p.date, locale)}</dd>
          <dt className="text-muted">{t("proposal.domains")}</dt>
          <dd>
            {p.cofog.length === 0 ? "–" : p.cofog.map((c, i) => (
              <span key={c}>
                {i > 0 && ", "}
                <Link href={`/${locale}/budget/${c}/`}>{label(labels.cofog, c, locale)}</Link>
              </span>
            ))}
          </dd>
          {p.revenue_codes.length > 0 && (
            <>
              <dt className="text-muted">{t("proposal.revenue")}</dt>
              <dd>{p.revenue_codes.map((c) => label(labels.revenue, c, locale)).join(", ")}</dd>
            </>
          )}
          <dt className="text-muted">{t("proposal.reviewed")}</dt>
          <dd>{formatDate(p.last_reviewed, locale)}</dd>
        </dl>
      </section>

      {showReviewNotes(p) && p.review_notes && p.review_notes.length > 0 && (
        <section aria-label={t("proposal.review_notes")}>
          <Callout title={t("proposal.review_notes")}>
            <p className="mb-1">{t("proposal.review_notes_intro")}</p>
            <ul className="list-disc space-y-1 pl-5">
              {p.review_notes.map((n, i) => (
                <li key={i}>{pick(n.text, locale)}</li>
              ))}
            </ul>
          </Callout>
        </section>
      )}

      <section aria-labelledby="who">
        <h2 id="who" className="mb-2 text-lg font-semibold">{t("proposal.who")}</h2>
        <ul className="space-y-2">
          {p.proposers.map((x) => {
            const a = actors.get(x.actor);
            return (
              <li key={x.actor} className="flex flex-wrap items-center gap-2 text-sm">
                <ActorBadge name={actorName(a, x.actor, locale)} color={a?.color} href={actorPagesPublished() ? `/${locale}/actors/${x.actor}/` : undefined} />
                <span className="text-muted">{t(`role.${x.role}`)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="estimates" className="space-y-3">
        <h2 id="estimates" className="text-lg font-semibold">{t("proposal.estimates")}</h2>
        {!hasIndependent && (
          <Callout title={t("estimate.none_independent")}>
            {p.estimates.length === 0 ? t("estimate.none_at_all") : t("estimate.none_independent_text")}
          </Callout>
        )}
        <p className="max-w-3xl text-sm text-muted">{t("estimate.sign_note")}</p>
        {p.estimates.length > 1 && <p className="max-w-3xl text-sm text-muted">{t("estimate.not_additive")}</p>}
        <div className="grid gap-3">
          {p.estimates.map((e, i) => (
            <EstimateCard key={i} e={e} p={p} locale={locale} />
          ))}
        </div>
      </section>

      {p.claims && p.claims.length > 0 && (
        <section aria-labelledby="claims">
          <h2 id="claims" className="mb-2 text-lg font-semibold">{t("proposal.claims")}</h2>
          <ul className="space-y-2 text-sm">
            {p.claims.map((c, i) => {
              const src = p.sources.find((s) => s.id === c.source);
              return (
                <li key={i} className="rounded border border-line bg-surface p-3">
                  <span className="font-semibold">{actorName(actors.get(c.by), c.by, locale)}:</span> {pick(c.text, locale)}{" "}
                  {src && <a href={src.url} rel="noreferrer">[{src.publisher ?? src.title}]</a>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="sources">
        <h2 id="sources" className="mb-2 text-lg font-semibold">{t("proposal.sources")}</h2>
        {p.sources.length === 0 ? (
          <p className="text-sm text-muted">–</p>
        ) : (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {p.sources.map((s) => (
              <li key={s.id}>
                <a href={s.url} rel="noreferrer">{s.title}</a>
                {s.publisher ? ` – ${s.publisher}` : ""}
                {s.date ? `, ${formatDate(s.date, locale)}` : ""}
                {s.accessed ? ` (${t("proposal.accessed")} ${formatDate(s.accessed, locale)})` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
