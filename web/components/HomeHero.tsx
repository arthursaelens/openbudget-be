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

/** Two neutral stat cards (same style as the key figures): days since the federal elections, deficit per day. */
export function HomeHero({ rate, provisional, sources, counter }: Props) {
  const { t, locale } = useI18n();
  // Server/hydration snapshot = build-time value; the browser then switches to today's value.
  const days = useSyncExternalStore(
    noopSubscribe,
    () => (counter ? daysSince(counter.startDate, new Date()) : 0),
    () => counter?.buildDays ?? 0,
  );
  const showRate = !!rate && !rate.surplus;
  if (!showRate && !counter) return null;
  const eurostat = sources[0];

  return (
    <section className="grid gap-4 md:grid-cols-2">
      {counter && (
        <article className="rounded border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-muted">{t("home.hero.days_title")}</h2>
          <p className="tnum mt-1 text-3xl font-semibold">{days.toLocaleString(locale)}</p>
          <p className="text-sm text-muted">
            {t("home.hero.days_pre")}
            <a href={counter.sourceUrl} rel="noreferrer">{t("home.hero.cap_elections")}</a>
            {t("home.hero.days_post")}
          </p>
        </article>
      )}
      {showRate && (
        <article className="rounded border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-muted">{t("home.hero.deficit_title")}</h2>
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
