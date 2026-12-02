/**
 * Federal tax revenue (cash basis, FPS Finance / Chamber toelichting). Pure helpers, safe for client and server.
 * Never combine with Eurostat/ESA figures.
 */
import { pctChange } from "./history";

export interface Split {
  gross: number;
  passed_on: number;
  net: number;
}
export interface RevenueRaw {
  year: number;
  sources: Record<string, { doc?: string; title: string; url: string; file?: string }>;
  rows: {
    id: string;
    label: { nl: string; fr: string; de?: string; en: string };
    approx: boolean;
    initial: Split | null;
    adjusted: Split | null;
    actual: (Split & { gross_fps?: number }) | null;
  }[];
  totals: { initial: Split | null; adjusted: Split | null; actual: Split | null };
  actual_tax_basis?: "realised" | "probable" | null;
  fps_finance?: { total_before_corrections: number; total_diff: number } | null;
  recipients: Record<string, Record<string, number>>;
  non_tax: {
    initial: NonTax | null;
    adjusted: NonTax | null;
    actual: NonTax | null;
    actual_basis: "realised" | "probable" | "none";
  };
  notes: { adjusted?: string; actual?: string; no_budget?: string; adjusted_doc?: { doc: string; title: string; url: string; quote: string } };
}
export interface NonTax {
  current: number;
  capital: number;
  total: number;
}

export type RevenueVersion = "initial" | "adjusted";
export type RevenueMeasure = "gross" | "net";

export interface RevenueRow {
  id: string;
  label: { nl: string; fr: string; de?: string; en: string };
  approx: boolean;
  initial: Split | null;
  adjusted: Split | null;
  actual: Split | null;
}
export interface RevenueYear {
  year: number;
  rows: RevenueRow[];
  totals: RevenueRaw["totals"];
  recipients: RevenueRaw["recipients"];
  sources: RevenueRaw["sources"];
  adjustedMissing: boolean;
  adjustedDoc: { doc: string; title: string; url: string; quote: string } | null;
  nonTax: RevenueRaw["non_tax"];
  actualTaxBasis: "realised" | "probable" | null;
  fps: RevenueRaw["fps_finance"] | null;
}

/** A non-tax line as a Split: nothing is passed on, so gross = net. */
export const nonTaxSplit = (v: number | null | undefined): Split | null => (v == null ? null : { gross: v, passed_on: 0, net: v });

export function toRevenueView(raw: RevenueRaw): RevenueYear {
  return {
    year: raw.year,
    rows: raw.rows.map((r) => ({ id: r.id, label: r.label, approx: r.approx, initial: r.initial, adjusted: r.adjusted, actual: r.actual })),
    totals: raw.totals,
    recipients: raw.recipients,
    sources: raw.sources,
    adjustedMissing: raw.totals.adjusted === null,
    adjustedDoc: raw.notes.adjusted_doc ?? null,
    nonTax: raw.non_tax,
    actualTaxBasis: raw.actual_tax_basis ?? (raw.totals.actual ? "realised" : null),
    fps: raw.fps_finance ?? null,
  };
}

/** The amount drawn for a measure: gross (all collected) or net (stays in the federal budget). */
export const amountOf = (s: Split | null | undefined, m: RevenueMeasure): number | null => (s ? s[m] : null);

/** Actual vs a budget version, in %. Null when there is no budget figure or it is not positive. */
export function actualVs(actual: Split | null, budget: Split | null, m: RevenueMeasure): number | null {
  return actual && budget && budget[m] > 0 ? pctChange(actual[m], budget[m]) : null;
}
