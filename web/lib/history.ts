import { metric } from "./budget";
import type { Cell, Unit } from "./data";

/**
 * Change between two years for one expenditure item.
 * Euro amounts: relative change in % ((current − base) / |base| × 100).
 * Shares (% of GDP, % of total): difference in percentage points, because a relative change of a
 * share is easily misread.
 */
export type ChangeKind = "pct" | "pp";

export const changeKind = (unit: Unit): ChangeKind => (unit === "mio_eur" ? "pct" : "pp");

export function pctChange(current: number | null | undefined, base: number | null | undefined): number | null {
  if (current == null || base == null || base === 0 || Number.isNaN(current) || Number.isNaN(base)) return null;
  return ((current - base) / Math.abs(base)) * 100;
}

export function ppChange(current: number | null | undefined, base: number | null | undefined): number | null {
  if (current == null || base == null || Number.isNaN(current) || Number.isNaN(base)) return null;
  return current - base;
}

export function change(current: Cell | undefined, base: Cell | undefined, unit: Unit): number | null {
  const a = metric(current, unit);
  const b = metric(base, unit);
  return changeKind(unit) === "pct" ? pctChange(a, b) : ppChange(a, b);
}

/** The year before `year` in a sorted list of years, or undefined. */
export function previousYear(years: string[], year: string): string | undefined {
  const i = years.indexOf(year);
  return i > 0 ? years[i - 1] : undefined;
}

/** Direction of a change, with a small dead band so 0.04 % is not called "more". */
export function direction(v: number | null, epsilon = 0.05): "up" | "down" | "same" | null {
  if (v == null) return null;
  if (Math.abs(v) < epsilon) return "same";
  return v > 0 ? "up" : "down";
}
