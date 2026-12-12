"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { formatDate, formatEurMio, formatPct } from "@/lib/format";
import { budgetPhase, type BudgetPhase, type DeficitRate } from "@/lib/home";
import type { SourceInfo } from "@/lib/data";
import { useI18n } from "./I18nProvider";

interface Props {
  rate: DeficitRate | null;
  /** Federal debt costs (section 51) as % of federal spending, BOSA cash budget; null if unknown. */
  federalDebt: { year: number; kind: "initial" | "adjusted"; share: number; url: string } | null;
  provisional: boolean;
  sources: SourceInfo[];
  counter: {
    budgetYear: number;
    approved: string | null;
    deadlineUrl: string;
    status: string | null;
    statusUrl: string | null;
    /** Value computed at build time; shown until the browser computes today's value. */
    build: BudgetPhase;
  } | null;
}

const noopSubscribe = () => () => {};

/** Intro: site goal + federal budget deadline counter with context, deficit-per-day card underneath. */
export function HomeHero({ rate, federalDebt, provisional, sources, counter }: Props) {
  const { t, locale } = useI18n();
  // Server/hydration snapshot = build-time value; the browser then switches to today's value.
  // The client snapshot is cached as JSON so useSyncExternalStore sees a stable value.
  const phaseJson = useSyncExternalStore(
    noopSubscribe,
    () => JSON.stringify(counter ? budgetPhase(counter.budgetYear, counter.approved, new Date()) : null),
    () => JSON.stringify(counter?.build ?? null),
  );
  const phase = JSON.parse(phaseJson) as BudgetPhase | null;
  const showRate = !!rate && !rate.surplus;
  const eurostat = sources[0];

  // Replace {token} placeholders in a translated sentence with React nodes.
  const render = (text: string, nodes: Record<string, ReactNode>) =>
    text.split(/(\{\w+\})/).map((part, i) => {
      const key = /^\{(\w+)\}$/.exec(part)?.[1];
      return key !== undefined && key in nodes ? <span key={i}>{nodes[key]}</span> : part;
    });

  const year = String(counter?.budgetYear ?? "");
  const intro = !phase
    ? null
    : phase.phase === "approved"
      ? t("home.hero.intro_approved", { year, date: formatDate(phase.date, locale) })
      : t(phase.phase === "before" ? "home.hero.intro_before" : "home.hero.intro_after", { year });

  return (
    <section aria-labelledby="about-site" className="space-y-4">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t("site.name")}</h1>
        <h2 id="about-site" className="text-sm font-semibold text-muted">{t("home.purpose_title")}</h2>
        <p className="text-lg">{t("site.tagline")}</p>
        {counter && intro && (
          <p className="text-lg">
            {render(intro, { n: phase && phase.phase !== "approved" ? <strong className="tnum">{phase.days.toLocaleString(locale)}</strong> : null })}
          </p>
        )}
        {counter && (
          <p className="text-sm text-muted">
            {render(t("home.hero.context"), {
              commission: <a href={counter.deadlineUrl} rel="noreferrer">{t("home.hero.cap_commission")}</a>,
            })}
            {counter.status && phase?.phase !== "approved" && (
              <>
                {" "}
                {counter.status}
                {counter.statusUrl && (
                  <>
                    {" ("}
                    <a href={counter.statusUrl} rel="noreferrer">{t("home.hero.cap_status_src")}</a>
                    {")"}
                  </>
                )}
              </>
            )}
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
              {t("home.hero.deficit_sub", { year: formatEurMio(Math.round(rate.perDayMio * rate.days), locale) })} · {eurostat ? <a href={eurostat.url} rel="noreferrer">{t("home.hero.cap_src", { year: rate.year })}</a> : t("home.hero.cap_src", { year: rate.year })}
            </span>
            <details className="inline">
              <summary className="info-toggle" aria-label={t("home.hero.info")} title={t("home.hero.info")}>i</summary>
              <span className="mt-1 block">{t("home.hero.note")}</span>
            </details>
          </div>
          {federalDebt && (
            <p className="mt-3 border-l-4 border-accent bg-surface2 px-3 py-2 text-sm">
              <strong className="tnum text-xl">{formatPct(federalDebt.share, locale)}</strong>{" "}
              {t("home.hero.federal_share", { year: String(federalDebt.year) })}
              {" · "}
              <a href={federalDebt.url} rel="noreferrer">
                {t(federalDebt.kind === "adjusted" ? "home.hero.federal_src_adjusted" : "home.hero.federal_src_initial", { year: String(federalDebt.year) })}
              </a>
            </p>
          )}
        </article>
      )}
    </section>
  );
}
