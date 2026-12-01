"use client";
import type { ReactNode } from "react";
import { extent } from "@/lib/budget";
import type { BalanceItem, BalanceKind, BalanceRaw } from "@/lib/federalBalance";
import { formatEurMio, formatSignedAmount } from "@/lib/format";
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
}

export function BalanceSection({ balances, year, mode, version, vLabel, legendLink }: Props) {
  const { t, locale } = useI18n();
  const bal = balances.find((b) => b.year === year);
  if (!bal) return <p className="rounded border border-line bg-surface p-4 text-sm text-muted">{t("federal.rev_none", { year })}</p>;
  const money = (v: number) => formatEurMio(v, locale);
  const kind: BalanceKind = mode === "actual" ? "actual" : version;
  const item = bal.kinds[kind];
  const marks: PeerMark[] =
    mode === "actual"
      ? [
          { geo: "ADJ", label: vLabel("adjusted"), value: bal.kinds.adjusted?.balance ?? null, text: "", style: "bar" },
          { geo: "INI", label: vLabel("initial"), value: bal.kinds.initial?.balance ?? null, text: "", style: "bar-light" },
        ]
      : [{ geo: "ACT", label: t("federal.legend_actual_short"), value: bal.kinds.actual?.balance ?? null, text: "", style: "bar" }];
  const domain = extent([item?.balance, ...marks.map((m) => m.value)]);
  const reference: BalanceItem | null = mode === "actual" ? (bal.kinds.adjusted ?? bal.kinds.initial) : bal.kinds.actual;
  const delta = item && reference ? (mode === "actual" ? item.balance - reference.balance : reference.balance - item.balance) : null;
  const doc = (k: BalanceKind) => (k === "actual" ? (bal.sources[bal.actual_non_tax_basis === "probable" ? "actual_non_tax" : "actual"]?.doc ?? "") : (bal.sources[k]?.doc ?? ""));

  const info = (b: BalanceItem, k: BalanceKind) => (
    <>
      <p>
        {t("federal.balance_composition", { tax: money(b.net_tax), nontax: money(b.non_tax), exp: money(b.expenditure), balance: money(b.balance) })}
      </p>
      {b.official && (
        <>
          <p>
            {t("federal.balance_official", { doc: doc(k), official: money(b.official.balance), receipts: money(b.official.receipts), exp: money(b.official.expenditure), gap: formatSignedAmount(b.official.gap, locale) })}
            {b.official.published_balance === null ? ` ${t("federal.balance_derived")}` : ""}
          </p>
          <p>{t("federal.balance_gap", { odc: money(b.official.other_debt_costs), unexplained: formatSignedAmount(b.official.gap_unexplained, locale) })}</p>
        </>
      )}
      {k === "actual" && bal.actual_non_tax_basis === "probable" && (
        <p>{t("federal.balance_probable", { nontax: money(b.non_tax), official: b.official_estimate ? money(b.official_estimate.balance) : "–" })}</p>
      )}
      <p>{t("federal.balance_scope")}</p>
    </>
  );

  const name = t("federal.balance_name", { year });
  const sources = Object.entries(bal.sources).map(([k, s]) => ({ id: k, name: s.doc ? `${s.title} (${s.doc})` : s.title, url: s.url }));
  return (
    <section aria-labelledby="bal-h" className="space-y-4">
      <h2 id="bal-h" className="text-lg font-semibold">
        {t(mode === "actual" ? "federal.balance_heading_actual" : "federal.balance_heading_approved", { year })}
      </h2>
      {!item ? (
        <p className="rounded border border-line bg-surface p-4 text-sm text-muted">{t("federal.rev_adjusted_missing")}</p>
      ) : (
        <ul className="divide-y divide-line rounded border border-line bg-surface">
          <li className="px-3 py-2">
            <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
              <div className="text-sm">
                <span className="font-semibold">{name}</span>
                <InfoToggle label={t("federal.info_label", { name })}>{info(item, kind)}</InfoToggle>
              </div>
              <Track value={item.balance} peers={marks} domain={domain} highlight={false} />
              <div className="tnum text-sm md:text-right">
                <span className="font-semibold">{money(item.balance)}</span>
                {delta !== null && (
                  <span className="block text-xs text-muted">{t(mode === "actual" ? "federal.balance_vs_budget" : "federal.balance_actual_vs", { delta: formatSignedAmount(delta, locale) })}</span>
                )}
              </div>
            </div>
          </li>
        </ul>
      )}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {mode === "actual" ? (
          <>
            <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-bar" /> {t("federal.legend_actual", { year })}</span>
            {bal.kinds.adjusted && legendLink("adjusted", <span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" />)}
            {bal.kinds.initial && legendLink("initial", <span aria-hidden="true" className="inline-block h-3 w-1 bg-muted/60" />)}
          </>
        ) : (
          <>
            {legendLink(version, <span aria-hidden="true" className="inline-block h-3 w-6 rounded-sm bg-bar" />)}
            <span className="inline-flex items-center gap-1 text-muted"><span aria-hidden="true" className="inline-block h-3 w-1 bg-ink" /> {t("federal.legend_actual_short")}</span>
          </>
        )}
      </p>
      <SourceNote sources={sources} year={String(year)} note={t("federal.balance_source_note")} />
    </section>
  );
}
