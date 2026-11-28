import type { Metadata } from "next";
import "./globals.css";
import { serverT } from "@/lib/i18n";
import { LOCALES } from "@/lib/format";

export const metadata: Metadata = {
  title: { absolute: "404 – openbudget-be" },
  robots: { index: false, follow: true },
};

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Trilingual 404 (static export writes it to 404.html). */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="p-6">
        <main className="mx-auto max-w-3xl space-y-6">
          <h1 className="text-2xl font-semibold">404 – openbudget-be</h1>
          {LOCALES.map((l) => {
            const t = serverT(l);
            return (
              <section key={l} lang={l} className="space-y-1">
                <h2 className="text-lg font-semibold">{t("seo.not_found_title")}</h2>
                <p>
                  {t("seo.not_found_text")} <a href={`${base}/${l}/`}>{t("site.lang_name")}</a>
                </p>
              </section>
            );
          })}
        </main>
      </body>
    </html>
  );
}
