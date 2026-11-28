"use client";
import Link from "next/link";
import type { ProposalItem } from "@/lib/proposals";
import { formatDate } from "@/lib/format";
import { useI18n } from "./I18nProvider";
import { ActorBadge, Badge } from "./ui";

export function ProposalCard({ p }: { p: ProposalItem }) {
  const { t, locale } = useI18n();
  return (
    <article className="rounded border border-line bg-surface p-4">
      <h3 className="text-base font-semibold">
        <Link href={`/${locale}/proposals/${p.id}/`}>{p.title}</Link>
      </h3>
      <p className="mt-1 text-sm text-muted">{p.summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {p.actors.map((a) => (
          <ActorBadge key={a.id} name={a.name} color={a.color} href={`/${locale}/actors/${a.id}/`} />
        ))}
        <Badge>{t(`status.${p.status}`)}</Badge>
        <Badge>{t(`level.${p.level}`)}</Badge>
        {p.hasIndependent ? <Badge tone="ok">{t("estimate.has_independent")}</Badge> : <Badge tone="warn">{t("estimate.none_independent")}</Badge>}
      </div>
      <p className="mt-2 text-xs text-muted">
        {t(`type.${p.type}`)}
        {p.date ? ` · ${formatDate(p.date, locale)}` : ""}
      </p>
    </article>
  );
}
