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
    label: { nl: string; fr: string; en: string };
    approx: boolean;
    initial: Split | null;
    adjusted: Split | null;
    actual: Split & { gross_fps?: number };
  }[];
  totals: { initial: Split | null; adjusted: Split | null; actual: Split };
  recipients: Record<string, Record<string, number>>;
  notes: { adjusted?: string };
}

export type RevenueVersion = "initial" | "adjusted";
export type RevenueMeasure = "gross" | "net";

export interface RevenueRow {
  id: string;
  label: { nl: string; fr: string; en: string };
  approx: boolean;
  initial: Split | null;
  adjusted: Split | null;
  actual: Split;
}
export interface RevenueYear {
  year: number;
  rows: RevenueRow[];
  totals: RevenueRaw["totals"];
  recipients: RevenueRaw["recipients"];
  sources: RevenueRaw["sources"];
  adjustedMissing: boolean;
}

export function toRevenueView(raw: RevenueRaw): RevenueYear {
  return {
    year: raw.year,
    rows: raw.rows.map((r) => ({ id: r.id, label: r.label, approx: r.approx, initial: r.initial, adjusted: r.adjusted, actual: r.actual })),
    totals: raw.totals,
    recipients: raw.recipients,
    sources: raw.sources,
    adjustedMissing: raw.totals.adjusted === null,
  };
}

/** The amount drawn for a measure: gross (all collected) or net (stays in the federal budget). */
export const amountOf = (s: Split | null | undefined, m: RevenueMeasure): number | null => (s ? s[m] : null);

/** Actual vs a budget version, in %. Null when there is no budget figure or it is not positive. */
export function actualVs(actual: Split, budget: Split | null, m: RevenueMeasure): number | null {
  return budget && budget[m] > 0 ? pctChange(actual[m], budget[m]) : null;
}
