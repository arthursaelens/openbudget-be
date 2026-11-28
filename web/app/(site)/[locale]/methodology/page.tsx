import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMeta } from "@/lib/data";
import { formatDate, isLocale } from "@/lib/format";
import { getMessages, serverT } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return pageMetadata({ locale, path: "methodology/", title: t("seo.methodology_title"), description: t("seo.methodology_desc") });
}

export default async function MethodologyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const m = getMessages(locale).methodology;
  const meta = getMeta();
  return (
    <div className="max-w-3xl space-y-8">
      <h1 className="text-2xl font-semibold">{t("methodology.title")}</h1>
      <p className="text-muted">{m.intro}</p>
      {m.sections.map((s) => (
        <section key={s.title} className="space-y-2">
          <h2 className="text-lg font-semibold">{s.title}</h2>
          {s.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </section>
      ))}
      <section aria-labelledby="src" className="space-y-2">
        <h2 id="src" className="text-lg font-semibold">{t("methodology.sources")}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {meta.sources.map((s) => (
            <li key={s.id}>
              <a href={s.url} rel="noreferrer">{s.name}</a>
              {s.updated ? `, ${t("source.updated")} ${formatDate(s.updated, locale)}` : ""}
              {s.licence ? `, ${t("methodology.licence")}: ${s.licence}` : ""}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{t("footer.data_updated", { date: formatDate(meta.generated_at, locale) })}</p>
      </section>
    </div>
  );
}
