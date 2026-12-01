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

/** LED / dot-matrix style band: day counter + deficit per day, one caption line with sources below. */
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
  const amount = showRate ? formatEurMio(Math.round(rate.perDayMio), locale) : "";
  const eurostat = sources[0];
  const aria = counter && showRate ? t("home.hero.a11y", { n: days, amount }) : counter ? `${t("home.hero.led_day")} ${days}` : t("home.hero.led_deficit", { amount });

  return (
    <section aria-label={aria} className="space-y-2">
      <div className="led-band" role="img" aria-label={aria}>
        {counter && (
          <p className="led-text led-days" aria-hidden="true">
            {t("home.hero.led_day")} <span className="led-num">{days}</span>
          </p>
        )}
        {counter && showRate && <span className="led-sep" aria-hidden="true" />}
        {showRate && (
          <p className="led-text" aria-hidden="true">
            {t("home.hero.led_deficit", { amount })}
            {provisional && <sup>p</sup>}
          </p>
        )}
      </div>
      <p className="flex flex-wrap items-baseline gap-x-1 text-xs text-muted">
        <span>
          {counter && (
            <>
              {t("home.hero.cap_pre")}
              <a href={counter.sourceUrl} rel="noreferrer">{t("home.hero.cap_elections")}</a>
            </>
          )}
          {counter && showRate && t("home.hero.cap_mid")}
          {!counter && showRate && t("home.hero.cap_mid").replace(/^.*?· /, "")}
          {showRate && (
            <>
              {eurostat ? <a href={eurostat.url} rel="noreferrer">{t("home.hero.cap_src", { year: rate.year })}</a> : t("home.hero.cap_src", { year: rate.year })}
              {provisional ? ` · ${t("source.provisional_note")}` : ""}
              {t("home.hero.cap_post")}
            </>
          )}
        </span>
        {showRate && (
          <details className="inline">
            <summary className="led-info" aria-label={t("home.hero.info")} title={t("home.hero.info")}>i</summary>
            <span className="mt-1 block max-w-2xl">{t("home.hero.note")}</span>
          </details>
        )}
      </p>
    </section>
  );
}
