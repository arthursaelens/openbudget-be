"use client";
import { useSyncExternalStore } from "react";
import { formatEurMio } from "@/lib/format";
import { daysSince, type DeficitRate } from "@/lib/home";
import type { SourceInfo } from "@/lib/data";
import { useI18n } from "./I18nProvider";

interface Props {
  rate: DeficitRate | null;
  provisional: boolean;
  sources: SourceInfo[];
  counter: {
    startDate: string;
    sourceUrl: string;
    /** Value computed at build time; shown until the browser computes today's value. */
    buildDays: number;
  } | null;
}

const noopSubscribe = () => () => {};

/** Intro: site goal + day count since the federal elections in the text, deficit-per-day card underneath. */
export function HomeHero({ rate, provisional, sources, counter }: Props) {
  const { t, locale } = useI18n();
  // Server/hydration snapshot = build-time value; the browser then switches to today's value.
  const days = useSyncExternalStore(
    noopSubscribe,
    () => (counter ? daysSince(counter.startDate, new Date()) : 0),
    () => counter?.buildDays ?? 0,
  );
  const showRate = !!rate && !rate.surplus;
  const eurostat = sources[0];

  const [beforeN, afterN] = t("home.hero.intro_days").split("{n}");
  const withLink = (text: string) =>
    text.split("{elections}").flatMap((part, i) =>
      i === 0 ? [part] : [<a key="el" href={counter?.sourceUrl} rel="noreferrer">{t("home.hero.cap_elections")}</a>, part],
    );

  return (
    <section aria-labelledby="about-site" className="space-y-4">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t("site.name")}</h1>
        <h2 id="about-site" className="text-sm font-semibold text-muted">{t("home.purpose_title")}</h2>
        <p className="text-lg">{t("site.tagline")}</p>
        {counter && (
          <p className="text-lg">
            {withLink(beforeN ?? "")}
            <strong className="tnum">{days.toLocaleString(locale)}</strong>
            {withLink(afterN ?? "")}
          </p>
        )}
      </div>
      {showRate && (
        <article className="rounded border border-line bg-surface p-4 md:max-w-md">
          <h3 className="text-sm font-semibold text-muted">{t("home.hero.deficit_title")}</h3>
          <p className="tnum mt-1 text-3xl font-semibold">
            {formatEurMio(Math.round(rate.perDayMio), locale)}
            {provisional && <abbr title={t("source.provisional")} className="text-sm align-super no-underline">p</abbr>}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-1 text-sm text-muted">
            <span>
              {t("home.hero.deficit_sub")} · {eurostat ? <a href={eurostat.url} rel="noreferrer">{t("home.hero.cap_src", { year: rate.year })}</a> : t("home.hero.cap_src", { year: rate.year })}
            </span>
            <details className="inline">
              <summary className="info-toggle" aria-label={t("home.hero.info")} title={t("home.hero.info")}>i</summary>
              <span className="mt-1 block">{t("home.hero.note")}</span>
            </details>
          </div>
        </article>
      )}
    </section>
  );
}
