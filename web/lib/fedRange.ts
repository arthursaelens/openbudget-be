/**
 * Ranges for figures that are only known between two bounds (general-account years: the debt row cannot be
 * separated from purchases of securities). Pure helpers: no estimate, no midpoint, both bounds always shown.
 */
import type { Locale } from "./data";
import { position } from "./budget";
import { formatNumber, formatPct } from "./format";
import { formatUnit, type FedUnit } from "./fedUnits";
import { pctChange } from "./history";

export interface Range {
  low: number;
  high: number;
}

/** True when a real range (upper bound above the lower one) is given. */
export const isRange = (low: number | null | undefined, high: number | null | undefined): high is number =>
  typeof low === "number" && typeof high === "number" && high > low;

/** Add two ranges (a point is a range with low = high). */
export const addRange = (a: Range, b: Range): Range => ({ low: a.low + b.low, high: a.high + b.high });

const PER_RANGE: Record<Locale, (a: string, b: string) => string> = {
  nl: (a, b) => `€${a} – €${b} per inwoner`,
  fr: (a, b) => `${a} – ${b} € par habitant`,
  de: (a, b) => `${a} – ${b} € pro Einwohner`,
  en: (a, b) => `€${a} – €${b} per inhabitant`,
};
const MIO_RANGE: Record<Locale, (a: string, b: string) => string> = {
  nl: (a, b) => `${a} – ${b} mln. €`,
  fr: (a, b) => `${a} – ${b} M €`,
  de: (a, b) => `${a} – ${b} Mio. €`,
  en: (a, b) => `€${a} – ${b} m`,
};

/**
 * "€X – €Y per inwoner" for values already converted to the unit. Both ends are shown whole (inhabitant, million)
 * or with one decimal (% of GDP). When both ends round to the same text, the single value is shown.
 */
export function formatRange(low: number, high: number, unit: FedUnit, locale: Locale): string {
  const digits = unit === "gdp" ? 1 : 0;
  const a = formatNumber(low, locale, digits);
  const b = formatNumber(high, locale, digits);
  if (a === b) return formatUnit(low, unit, locale);
  if (unit === "inhabitant") return PER_RANGE[locale](a, b);
  if (unit === "mio") return MIO_RANGE[locale](a, b);
  return `${a} – ${formatPct(high, locale, 1)}`;
}

/** Change of an actual range against a budget, in % (both ends); null when the budget is not positive. */
export function pctRange(actual: Range, budget: number): { low: number; high: number } | null {
  if (!(budget > 0)) return null;
  const lo = pctChange(actual.low, budget);
  const hi = pctChange(actual.high, budget);
  return lo === null || hi === null ? null : { low: lo, high: hi };
}

/**
 * Share (%) of a row in a total when row and total are ranges. The rest of the total (total minus row) is itself a
 * range; the share is monotone in both row and rest, so the extremes are: row low against rest high, row high
 * against rest low. Never computed against a midpoint.
 */
export function shareRange(row: Range, total: Range): Range | null {
  const restLow = total.low - row.low;
  const restHigh = total.high - row.high;
  const lo = row.low + restHigh;
  const hi = row.high + restLow;
  if (!(lo > 0) || !(hi > 0)) return null;
  return { low: (row.low / lo) * 100, high: (row.high / hi) * 100 };
}

/** Positions (0-100) of the solid part (zero to the lower bound) and the lighter part (lower to upper bound). */
export function rangeBar(low: number, high: number | null | undefined, domain: [number, number]): { solid: { left: number; width: number }; light: { left: number; width: number } | null } {
  const zero = position(0, domain);
  const l = position(low, domain);
  const solid = { left: Math.min(zero, l), width: Math.max(Math.abs(l - zero), 0.4) };
  if (!isRange(low, high)) return { solid, light: null };
  const h = position(high, domain);
  return { solid, light: { left: Math.min(l, h), width: Math.abs(h - l) } };
}
