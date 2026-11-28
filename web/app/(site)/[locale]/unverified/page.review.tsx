import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { ActorBadge, Callout } from "@/components/ui";
import { getProposalsData, getVerification } from "@/lib/data";
import { isLocale, pick } from "@/lib/format";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { serverT } from "@/lib/i18n";
import { actorName } from "@/lib/proposals";
import { flaggedProposals, nonPassChecks } from "@/lib/review";
import { GITHUB_URL, localeUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return pageMetadata({ locale, path: "unverified/", title: t("seo.unverified_title"), description: t("seo.unverified_desc") });
}

export default async function UnverifiedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const pd = getProposalsData();
  const verification = getVerification();
  const actors = new Map(pd.actors.map((a) => [a.id, a]));
  const keyOf = (p: (typeof pd.proposals)[number]) => actorName(actors.get(p.proposers[0]?.actor ?? ""), p.proposers[0]?.actor ?? "", locale, true);
  const rows = flaggedProposals(pd.proposals, verification)
    .map((p) => ({ p, party: keyOf(p), title: pick(p.title, locale) }))
    .sort((a, b) => a.party.localeCompare(b.party, locale) || a.title.localeCompare(b.title, locale));
  const known = (group: string, id: string) => (t(`unverified.${group}.${id}`) === `unverified.${group}.${id}` ? t(`unverified.${group}.other`) : t(`unverified.${group}.${id}`));
  const [helpA, helpB] = t("unverified.help", { link: "\u0000" }).split("\u0000");

  return (
    <div className="max-w-3xl space-y-6">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t("nav.home"), url: localeUrl(locale) },
          { name: t("nav.proposals"), url: localeUrl(locale, "proposals/") },
          { name: t("unverified.title"), url: localeUrl(locale, "unverified/") },
        ])}
      />
      <nav className="text-sm" aria-label="breadcrumb">
        <Link href={`/${locale}/proposals/`}>{t("nav.proposals")}</Link>
      </nav>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{t("unverified.title")}</h1>
        <p className="text-muted">{t("unverified.intro_1")}</p>
        <p className="text-muted">{t("unverified.intro_2")}</p>
        <p className="text-muted">{t("unverified.intro_3")}</p>
      </header>

      {rows.length === 0 ? (
        <p className="rounded border border-line bg-surface p-4 text-sm text-muted">{t("unverified.none")}</p>
      ) : (
        <>
          <p role="status">{t(rows.length === 1 ? "review.count_one" : "review.count", { n: rows.length })}.</p>
          <ul className="grid gap-3">
            {rows.map(({ p, title }) => {
              const checks = nonPassChecks(verification[p.id]);
              return (
                <li key={p.id} className="space-y-3 rounded border border-line bg-surface p-4">
                  <h2 className="text-base font-semibold">
                    <Link href={`/${locale}/proposals/${p.id}/`}>{title}</Link>
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {p.proposers.map((x) => {
                      const a = actors.get(x.actor);
                      return <ActorBadge key={x.actor} name={actorName(a, x.actor, locale, true)} color={a?.color} href={`/${locale}/actors/${x.actor}/`} />;
                    })}
                  </div>
                  {checks.length > 0 && (
                    <div className="text-sm">
                      <p className="font-semibold">{t("unverified.reasons")}</p>
                      <ul className="list-disc space-y-1 pl-5">
                        {checks.map((c, i) => (
                          <li key={i}>
                            {known("check", c.id)} ({t(c.status === "fail" ? "unverified.status_fail" : "unverified.status_manual")})
                            <details className="text-xs text-muted">
                              <summary>{t("unverified.machine")}</summary>
                              <code>{c.message}</code>
                            </details>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {p.review_notes && p.review_notes.length > 0 && (
                    <Callout title={t("unverified.notes")}>
                      <ul className="list-disc space-y-1 pl-5">
                        {p.review_notes.map((n, i) => (
                          <li key={i}>
                            <span className="font-semibold">{known("note_check", n.check)}:</span> {pick(n.text, locale)}
                          </li>
                        ))}
                      </ul>
                    </Callout>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="text-sm">
        {helpA}
        <a href={`${GITHUB_URL}/issues`} rel="noreferrer">{t("unverified.help_link")}</a>
        {helpB}{" "}
        <a href={`${GITHUB_URL}/blob/main/docs/CONTRIBUTING.md`} rel="noreferrer">CONTRIBUTING</a>
      </p>
    </div>
  );
}
