"use client";
import type { ReactNode } from "react";
import { extent } from "@/lib/budget";
import { balanceDelta, type BalanceDelta, type BalanceItem, type BalanceKind, type BalanceRaw } from "@/lib/federalBalance";
import { formatNumber } from "@/lib/format";
import { formatSignedUnit, formatUnit, type FedUnit } from "@/lib/fedUnits";
import { InfoToggle } from "./InfoToggle";
import { useI18n } from "./I18nProvider";
import { Track, type PeerMark } from "./Track";
import { SourceNote } from "./uiClient";

interface Props {
  balances: BalanceRaw[];
  year: number;
  mode: "approved" | "actual";
  version: "initial" | "adjusted";
  vLabel: (v: "initial" | "adjusted") => string;
  legendLink: (v: "initial" | "adjusted", swatch: ReactNode) => ReactNode;
  unit: FedUnit;
  /** multiplier from million euro to the unit; null = no yardstick for this year */
  k: number | null;
}

export function BalanceSection({ balances, year, mode, version, vLabel, legendLink, unit, k }: Props) {
  const { t, locale } = useI18n();
  const bal = balances.find((b) => b.year === year);
  if (!bal) return <p className="rounded border border-line bg-surface p-4 text-sm text-muted">{t("federal.rev_none", { year })}</p>;
  const money = (v: number) => (k === null ? "–" : formatUnit(v * k, unit, locale));
  const signed = (v: number) => (k === null ? "–" : formatSignedUnit(v * k, unit, locale));
  const sc = (v: number | null) => (k === null || v === null ? null : v * k);
  const kind: BalanceKind = mode === "actual" ? "actual" : version;
  const item = bal.kinds[kind];
  // one marker: the initial budget in actual mode, actual spending in approved mode
  const markVal = mode === "actual" ? (bal.kinds.initial?.balance ?? null) : (bal.kinds.actual?.balance ?? null);
  const marks: PeerMark[] = [
    {
      geo: mode === "actual" ? "INI" : "ACT",
      label: mode === "actual" ? vLabel("initial") : t("federal.legend_actual_short"),
      value: sc(markVal),
      text: markVal === null ? "" : money(markVal),
      style: "bar",
    },
  ];
  const domain = extent([sc(item?.balance ?? null), ...marks.map((m) => m.value)]);
  // change in the size of the deficit in % (plain difference for a surplus / sign flip): actual vs initial; approved: adjusted vs initial of the year, initial vs initial of the previous year
  const prevInitial = balances.find((b) => b.year === year - 1)?.kinds.initial ?? null;
  let delta: BalanceDelta | null = null;
  let deltaSuffix = "";
  let deltaYear: number | undefined;
  if (item) {
    if (mode === "actual") delta = balanceDelta(item.balance, bal.kinds.initial?.balance);
    else if (version === "adjusted") {
      delta = balanceDelta(item.balance, bal.kinds.initial?.balance);
      deltaSuffix = "_year";
      deltaYear = year;
    } else {
      delta = balanceDelta(item.balance, prevInitial?.balance);
      deltaSuffix = "_year";
      deltaYear = year - 1;
    }
  }
  const deltaText = (d: BalanceDelta) => {
    const base = d.kind === "diff" ? "balance_vs_initial" : `balance_deficit_${d.kind}_vs_initial`;
    const pct = d.kind === "diff" ? "" : `${formatNumber(d.pct, locale, 1)}${locale === "en" ? "%" : " %"}`;
    return t(`federal.${base}${deltaSuffix}`, { delta: d.kind === "diff" ? signed(d.delta) : "", pct, year: deltaYear ?? "" });
  };
  const doc = (k: BalanceKind) => (k === "actual" ? (bal.sources[bal.actual_non_tax_basis === "probable" ? "actual_non_tax" : "actual"]?.doc ?? "") : (bal.sources[k]?.doc ?? ""));

  const info = (b: BalanceItem, k: BalanceKind) => (
    <>
      <p>
        {t("federal.balance_composition", { tax: money(b.net_tax), nontax: money(b.non_tax), exp: money(b.expenditure), balance: money(b.balance) })}
      </p>
      {b.official && (
        <>
          <p>
            {t("federal.balance_official", { doc: doc(k), official: money(b.official.balance), receipts: money(b.official.receipts), exp: money(b.official.expenditure), gap: signed(b.official.gap) })}
            {b.official.published_balance === null ? ` ${t("federal.balance_derived")}` : ""}
          </p>
          <p>{t("federal.balance_gap", { gap: signed(b.official.gap) })}</p>
        </>
      )}
      {k === "actual" && bal.actual_non_tax_basis === "probable" && (
        <p>{t("federal.balance_probable", { year, nontax: money(b.non_tax), official: b.official_estimate ? money(b.official_estimate.balance) : "–" })}</p>
      )}
      <p>{t("federal.note_versions", { initial: bal.kinds.initial ? money(bal.kinds.initial.balance) : "–", adjusted: bal.kinds.adjusted ? money(bal.kinds.adjusted.balance) : "–", actual: bal.kinds.actual ? money(bal.kinds.actual.balance) : "–" })}</p>
      <p>{t("federal.balance_scope")}</p>
    </>
  );

  const unavailableText = (u: NonNullable<BalanceRaw["unavailable"]>[BalanceKind] | undefined) => {
    if (!u) return <p>{t("federal.balance_na_no_budget")}</p>;
    if (u.code === "gap")
      return <p>{t("federal.balance_na_gap", { computed: signed(u.computed ?? 0), official: signed(u.balance ?? 0), gap: signed(u.gap ?? 0), gapexp: signed(u.gap_expenditure ?? 0), gaprec: signed(u.gap_receipts ?? 0) })}</p>;
    return <p>{t(`federal.balance_na_${u.code}`, { year })}</p>;
  };
  const name = t("federal.balance_name", { year });
  const sources = Object.entries(bal.sources).map(([k, s]) => ({ id: k, name: s.doc ? `${s.title} (${s.doc})` : s.title, url: s.url }));
  return (
    <section aria-labelledby="bal-h" className="space-y-4">
      <h2 id="bal-h" className="text-lg font-semibold">
        {t(mode === "actual" ? "federal.balance_heading_actual" : "federal.balance_heading_approved", { year })}
      </h2>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {mode === "actual" ? (
          <>
            <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-bar" /> {t("federal.legend_bar_actual", { year })}</span>
            {legendLink("initial", <span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" />)}
          </>
        ) : (
          <>
            {legendLink(version, <span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-bar" />)}
            <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" /> {t("federal.legend_actual_short")}</span>
          </>
        )}
      </p>
      {!item ? (
        <p className="rounded border border-line bg-surface p-4 text-sm text-muted">
          {t("federal.balance_na", { year })}
          <InfoToggle label={t("federal.info_label", { name: t("federal.balance_name", { year }) })}>
            {unavailableText(bal.unavailable?.[kind])}
          </InfoToggle>
        </p>
      ) : (
        <ul className="divide-y divide-line rounded border border-line bg-surface">
          <li className="px-3 py-2">
            <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
              <div className="text-sm">
                <span className="font-semibold">{name}</span>
                <InfoToggle label={t("federal.info_label", { name })}>{info(item, kind)}</InfoToggle>
              </div>
              <Track value={sc(item.balance)} peers={marks} domain={domain} highlight={false} />
              <div className="tnum text-sm md:text-right">
                <span className="font-semibold">{money(item.balance)}</span>
                {delta !== null && (
                  <span className="block text-xs text-muted">{deltaText(delta)}</span>
                )}
              </div>
            </div>
          </li>
        </ul>
      )}
      <SourceNote sources={sources} year={String(year)} note={t("federal.balance_source_note")} />
    </section>
  );
}
