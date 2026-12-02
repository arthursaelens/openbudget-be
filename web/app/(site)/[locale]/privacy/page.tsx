import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatDate, isLocale } from "@/lib/format";
import { createT, getMessages } from "@/lib/i18n";
import { reviewMode } from "@/lib/review";
import { cfBeaconToken, SITE_CONFIG } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? getMessages(locale).privacy.title : "Privacy" };
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const p = getMessages(locale).privacy;
  const t = createT(getMessages(locale));
  const vars = {
    name: new Intl.ListFormat(locale, { type: "conjunction" }).format(SITE_CONFIG.CONTROLLER_NAMES),
    email: SITE_CONFIG.CONTACT_EMAIL,
    region: SITE_CONFIG.HOSTING_REGION,
  };
  const analyticsOn = cfBeaconToken() !== null;
  return (
    <div className="max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{p.title}</h1>
        <p className="text-sm text-muted">{t("privacy.updated", { date: formatDate(SITE_CONFIG.PRIVACY_UPDATED, locale) })}</p>
        <p>{p.intro}</p>
      </header>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{p.controller_h}</h2>
        <p>{t("privacy.controller_p", vars)}</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{p.processed_h}</h2>
        <div className="space-y-1">
          <h3 className="font-semibold">{p.hosting_h}</h3>
          <p>{t("privacy.hosting_p", vars)}</p>
        </div>
        <div className="space-y-1">
          <h3 className="font-semibold">{p.analytics_h}</h3>
          <p>{analyticsOn ? p.analytics_p : p.analytics_off}</p>
        </div>
        {SITE_CONFIG.FEEDBACK_FORM_URL && (
          <div className="space-y-1">
            <h3 className="font-semibold">{p.feedback_h}</h3>
            <p>{p.feedback_p}</p>
          </div>
        )}
        {/* Theme toggle (and its localStorage key) exists only in review mode; production is always light. */}
        {reviewMode() && (
          <div className="space-y-1">
            <h3 className="font-semibold">{p.theme_h}</h3>
            <p>{p.theme_p}</p>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{p.none_h}</h2>
        <p>{p.none_p}</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{p.rights_h}</h2>
        <p>{t("privacy.rights_p", vars)}</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{p.complaint_h}</h2>
        <p>
          {p.complaint_p}{" "}
          <a href="https://www.gegevensbeschermingsautoriteit.be" rel="noreferrer">
            gegevensbeschermingsautoriteit.be
          </a>{" "}
          ·{" "}
          <a href="https://www.autoriteprotectiondonnees.be" rel="noreferrer">
            autoriteprotectiondonnees.be
          </a>
        </p>
      </section>

      <section id="colophon" className="space-y-2 border-t border-line pt-6">
        <h2 className="text-lg font-semibold">{p.colophon_h}</h2>
        <p>{t("privacy.colophon_runby", vars)}</p>
        <p>
          {p.colophon_contact}: {SITE_CONFIG.CONTACT_EMAIL}
        </p>
        <p>
          {p.colophon_licence}{" "}
          <a href={SITE_CONFIG.REPO_URL} rel="noreferrer">
            {p.colophon_source}
          </a>
        </p>
        <h3 className="pt-2 font-semibold">{p.colophon_data}</h3>
        <p>{p.colophon_data_p}</p>
      </section>
    </div>
  );
}
