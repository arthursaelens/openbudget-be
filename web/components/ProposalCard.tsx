"use client";
import Link from "next/link";
import type { ProposalItem } from "@/lib/proposals";
import { formatDate } from "@/lib/format";
import { useI18n } from "./I18nProvider";
import { actorPagesPublished, reviewMode } from "@/lib/review";
import { ActorBadge, Badge } from "./ui";

export function ProposalCard({ p, heading: H = "h3" }: { p: ProposalItem; heading?: "h2" | "h3" }) {
  const { t, locale } = useI18n();
  return (
    <article className="rounded border border-line bg-surface p-4">
      <H className="text-base font-semibold">
        <Link href={`/${locale}/proposals/${p.id}/`}>{p.title}</Link>
      </H>
      <p className="mt-1 text-sm text-muted">{p.summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {p.actors.map((a) => (
          <ActorBadge key={a.id} name={a.name} color={a.color} href={actorPagesPublished() ? `/${locale}/actors/${a.id}/` : undefined} />
        ))}
        <Badge>{t(`status.${p.status}`)}</Badge>
        <Badge>{t(`level.${p.level}`)}</Badge>
        {p.needsReview && (
          reviewMode() ? (
            <Link href={`/${locale}/unverified/`} className="no-underline">
              <Badge tone="warn" title={t("review.title")}>{t("review.badge")}</Badge>
            </Link>
          ) : (
            <Badge tone="warn">{t("review.under_review")}</Badge>
          )
        )}
        {p.hasIndependent ? <Badge tone="ok">{t("estimate.has_independent")}</Badge> : <Badge tone="warn">{t("estimate.none_independent")}</Badge>}
      </div>
      <p className="mt-2 text-xs text-muted">
        {t(`type.${p.type}`)}
        {p.date ? ` · ${formatDate(p.date, locale)}` : ""}
      </p>
    </article>
  );
}
