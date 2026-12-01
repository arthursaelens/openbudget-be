"use client";
import { useSyncExternalStore } from "react";
import { formatEurMio } from "@/lib/format";
import { daysSince, type DeficitRate } from "@/lib/home";
import { pick } from "@/lib/format";
import type { SourceInfo } from "@/lib/data";
import { useI18n } from "./I18nProvider";
import { SourceNote } from "./uiClient";

interface Props {
  rate: DeficitRate | null;
  provisional: boolean;
  sources: SourceInfo[];
  counter: {
    startDate: string;
    label: Record<string, string>;
    sourceUrl: string;
    sourceName: string;
    sourcePublisher: string;
    /** Value computed at build time; shown until the browser computes today's value. */
    buildDays: number;
  } | null;
}

const noopSubscribe = () => () => {};

export function HomeHero({ rate, provisional, sources, counter }: Props) {
  const { t, locale } = useI18n();
  // Server/hydration snapshot = build-time value; the browser then switches to today's value.
  const days = useSyncExternalStore(
    noopSubscribe,
    () => (counter ? daysSince(counter.startDate, new Date()) : 0),
    () => counter?.buildDays ?? 0,
  );
  if (!rate && !counter) return null;
  return (
    <section aria-labelledby="hero-title" className="grid gap-4 md:grid-cols-2">
      <h2 id="hero-title" className="sr-only">{t("home.hero.deficit_title")}</h2>
      {rate && !rate.surplus && (
        <article className="rounded border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-muted">{t("home.hero.deficit_title")}</h3>
          <p className="tnum mt-2 text-4xl font-semibold sm:text-5xl">
            {formatEurMio(Math.round(rate.perDayMio), locale)}
            {provisional && <abbr title={t("source.provisional")} className="text-base align-super no-underline">p</abbr>}
            <span className="ml-2 text-base font-normal text-muted">{t("home.hero.per_day")}</span>
          </p>
          <p className="tnum mt-1 text-lg text-muted">
            {formatEurMio(Math.round(rate.perMonthMio), locale)} {t("home.hero.per_month")}
          </p>
          <p className="mt-3 text-sm text-muted">{t("home.hero.deficit_note")}</p>
          <SourceNote sources={sources} year={rate.year} provisional={provisional} />
        </article>
      )}
      {counter && (
        <article className="rounded border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-muted">{pick(counter.label, locale)}</h3>
          <p className="tnum mt-2 text-4xl font-semibold sm:text-5xl" aria-live="off">
            {t("home.hero.days_count", { n: days })}
          </p>
          <p className="mt-3 text-xs text-muted">
            <span className="font-semibold">{t("source.label")}:</span>{" "}
            <a href={counter.sourceUrl} rel="noreferrer">{counter.sourceName || counter.sourcePublisher}</a>
            {counter.sourceName && counter.sourcePublisher ? ` (${counter.sourcePublisher})` : ""}
          </p>
        </article>
      )}
    </section>
  );
}
