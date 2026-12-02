import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllSources } from "@/lib/allSources";
import { getMeta } from "@/lib/data";
import { formatDate, isLocale } from "@/lib/format";
import { getMessages, serverT } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

interface Section {
  title: string;
  body: string[];
  bullets_title?: string;
  bullets?: string[];
  details?: { title: string; body: string[] }[];
}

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
  const all = getAllSources();
  return (
    <div className="max-w-3xl space-y-8">
      <h1 className="text-2xl font-semibold">{t("methodology.title")}</h1>
      <p className="text-muted">{m.intro}</p>
      {(m.sections as Section[]).map((s) => (
        <section key={s.title} className="space-y-2">
          <h2 className="text-lg font-semibold">{s.title}</h2>
          {s.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
          {s.bullets && (
            <>
              <h3 className="pt-1 font-semibold">{s.bullets_title}</h3>
              <ul className="list-disc space-y-1 pl-5">
                {s.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </>
          )}
          {s.details?.map((d) => (
            <details key={d.title} className="rounded border border-line px-3 py-2">
              <summary className="cursor-pointer font-medium">{d.title}</summary>
              <div className="mt-2 space-y-2 text-sm">
                {d.body.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </details>
          ))}
        </section>
      ))}
      <section aria-labelledby="src" className="space-y-4">
        <h2 id="src" className="text-lg font-semibold">{t("methodology.sources")}</h2>
        <p className="text-sm text-muted">{t("methodology.sources_intro")}</p>
        <div className="space-y-1">
          <h3 className="font-semibold">{t("methodology.sources_datasets")}</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {all.datasets.map((s) => (
              <li key={s.id}>
                <a href={s.url} rel="noreferrer">{s.name}</a>
                {s.updated ? `, ${t("source.updated")} ${formatDate(s.updated, locale)}` : ""}
                {s.licence ? `, ${t("methodology.licence")}: ${s.licence}` : ""}
              </li>
            ))}
          </ul>
        </div>
        {all.groups.map((g) => (
          <div key={g.id} className="space-y-1">
            <h3 className="font-semibold">{t(`methodology.sources_${g.id}`)}</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {g.entries.map((e) => (
                <li key={e.name}>
                  {e.url ? <a href={e.url} rel="noreferrer">{e.name}</a> : e.name}
                  {e.licence ? `, ${t("methodology.licence")}: ${e.licence}` : ""}
                  {e.docs.length === 1 && e.docs[0] ? (
                    <>
                      {": "}
                      <a href={e.docs[0].url} rel="noreferrer">{e.docs[0].title}</a>
                    </>
                  ) : (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-muted">{t("methodology.documents", { n: e.docs.length })}</summary>
                      <ul className="mt-1 list-[circle] space-y-0.5 pl-5">
                        {e.docs.map((d) => (
                          <li key={d.url}>
                            <a href={d.url} rel="noreferrer">{d.title}</a>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="text-sm text-muted">{t("footer.data_updated", { date: formatDate(meta.generated_at, locale) })}</p>
      </section>
    </div>
  );
}
