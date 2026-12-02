import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

// The full overview is parked in components/ProposalsOverview.tsx until the data is complete.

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
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("proposals.title")}</h1>
      </header>
      <section className="max-w-3xl space-y-3 rounded-lg border border-line p-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted">{t("proposals.soon_label")}</p>
        <p>{t("proposals.soon_body")}</p>
        <p className="text-muted">{t("proposals.soon_next")}</p>
        <p>
          <Link href={`/${locale}/federal/versions/2026-initial/`}>{t("proposals.soon_link")}</Link>
        </p>
      </section>
    </div>
  );
}
