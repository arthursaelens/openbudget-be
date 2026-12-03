import { LangSuggestion } from "@/components/LangSuggestion";
import { LOCALES } from "@/lib/format";
import { serverT } from "@/lib/i18n";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Language chooser and x-default page. No redirect (see issue #19): visitors get a link to
 * their browser language on top; crawlers and no-JS users see the multilingual chooser.
 */
export default function Home() {
  return (
    <main className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-2xl font-semibold">openbudget.be</h1>
      <LangSuggestion labels={Object.fromEntries(LOCALES.map((l) => [l, serverT(l)("site.lang_name")]))} />
      {LOCALES.map((l) => {
        const t = serverT(l);
        return (
          <section key={l} lang={l} className="space-y-2">
            <h2 className="text-lg font-semibold">{t("seo.home_title")}</h2>
            <p className="text-muted">{t("seo.root_tagline")}</p>
            <p>
              <a href={`${base}/${l}/`}>{t("site.lang_name")}</a> · <a href={`${base}/${l}/budget/`}>{t("nav.budget")}</a> ·{" "}
              <a href={`${base}/${l}/proposals/`}>{t("nav.proposals")}</a> · <a href={`${base}/${l}/methodology/`}>{t("nav.methodology")}</a>
            </p>
          </section>
        );
      })}
    </main>
  );
}
