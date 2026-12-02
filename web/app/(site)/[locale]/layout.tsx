import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../../globals.css";
import { I18nProvider } from "@/components/I18nProvider";
import { InlineScript } from "@/components/InlineScript";
import { Analytics } from "@/components/Analytics";
import { SiteHeader } from "@/components/SiteHeader";
import { getMeta } from "@/lib/data";
import { reviewMode } from "@/lib/review";
import { SITE_CONFIG } from "@/lib/site";
import { formatDate, isLocale, LOCALES } from "@/lib/format";
import { getMessages, serverT } from "@/lib/i18n";
import { siteOrigin } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return {
    metadataBase: new URL(siteOrigin()),
    title: { default: t("site.name"), template: `%s – ${t("site.name")}` },
    description: t("site.tagline"),
  };
}

/** No-flash theme script (review mode only). */
const THEME_SCRIPT = `try{var s=localStorage.getItem("ob-theme");if(s==="dark"||s==="light")document.documentElement.dataset.theme=s}catch(e){}`;

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const meta = getMeta();
  // Dark mode is review-only. In production the site is always light: data-theme="light" overrides
  // prefers-color-scheme, a theme stored earlier is ignored, and no inline theme script is emitted.
  const review = reviewMode();
  return (
    <html lang={locale} data-theme={review ? undefined : "light"} suppressHydrationWarning>
      <head>{review && <InlineScript html={THEME_SCRIPT} />}</head>
      <body className="min-h-screen">
        <Analytics />
        <I18nProvider locale={locale} messages={getMessages(locale)}>
          <a href="#main" className="skip-link">
            {t("a11y.skip")}
          </a>
          <SiteHeader />
          {meta.fixture && (
            <div role="status" className="border-b border-warnline bg-warnbg px-4 py-2 text-center text-sm text-warnink">
              {t("fixture.banner")}
            </div>
          )}
          <main id="main" className="mx-auto max-w-6xl px-4 py-8">
            {children}
          </main>
          <footer className="mt-12 border-t border-line bg-surface">
            <div className="mx-auto max-w-6xl space-y-1 px-4 py-6 text-sm text-muted">
              <p>{t("footer.neutral")}</p>
              <p>
                {t("footer.generated", { date: formatDate(meta.generated_at, locale) })} ·{" "}
                <a href="https://github.com/arthursaelens/openbudget-be" rel="noreferrer">
                  {t("footer.opensource")}
                </a>{" "}
                ·{" "}
                {reviewMode() && (
                  <>
                    <Link href={`/${locale}/unverified/`}>{t("footer.unverified")}</Link> ·{" "}
                  </>
                )}
                <Link href={`/${locale}/methodology/`}>{t("nav.methodology")}</Link> ·{" "}
                <Link href={`/${locale}/privacy/`}>{t("footer.privacy")}</Link>
              </p>
              {SITE_CONFIG.FEEDBACK_FORM_URL && (
                <p>
                  <a href={SITE_CONFIG.FEEDBACK_FORM_URL} target="_blank" rel="noreferrer">
                    {t("footer.report_error")}
                  </a>
                </p>
              )}
            </div>
          </footer>
        </I18nProvider>
      </body>
    </html>
  );
}
