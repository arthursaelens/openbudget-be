/**
 * Units of the federal tab: euro per inhabitant (default), % of GDP, million euro.
 * Population (Eurostat demo_pjan, 1 January) and nominal GDP (Eurostat B1GQ, ESA) are only yardsticks for the
 * federal cash amounts. A year without a yardstick value uses the nearest earlier year, flagged in the UI; bars are scaled on euro amounts.
 */
import type { Locale } from "./data";
import { formatEurMio, formatNumber, formatPct, formatSignedAmount } from "./format";

export type FedUnit = "inhabitant" | "gdp" | "mio";
export interface Yardstick {
  /** year -> persons on 1 January of that year */
  population: Record<string, number>;
  /** year -> nominal GDP (B1GQ), million euro */
  gdp: Record<string, number>;
}

export interface YardstickUse {
  /** multiplier from million euro to the unit; null only when the yardstick has no value at all */
  factor: number | null;
  /** year whose yardstick value was used */
  usedYear: number | null;
  /** true when usedYear differs from the requested year (yardstick not published for that year) */
  fallback: boolean;
}

/** Yardstick value for a year; a missing year falls back to the nearest earlier year (else the earliest), flagged. */
export function yardstickUse(unit: FedUnit, year: number, y: Yardstick): YardstickUse {
  if (unit === "mio") return { factor: 1, usedYear: year, fallback: false };
  const series = unit === "inhabitant" ? y.population : y.gdp;
  const years = Object.keys(series).map(Number).filter((n) => (series[String(n)] ?? 0) > 0).sort((a, b) => a - b);
  const first = years[0];
  if (first === undefined) return { factor: null, usedYear: null, fallback: false };
  const used = (series[String(year)] ?? 0) > 0 ? year : ([...years].reverse().find((n) => n <= year) ?? first);
  const v = series[String(used)] as number;
  return { factor: unit === "inhabitant" ? 1_000_000 / v : 100 / v, usedYear: used, fallback: used !== year };
}

/** Multiplier from million euro to the unit (with fallback to the nearest available yardstick year). */
export function unitFactor(unit: FedUnit, year: number, y: Yardstick): number | null {
  return yardstickUse(unit, year, y).factor;
}

/** Years (requested) whose yardstick value is a fallback, with the year actually used: [[2026, 2025], ...] */
export function yardstickFallbacks(unit: FedUnit, years: number[], y: Yardstick): [number, number][] {
  return years.flatMap((yr) => {
    const u = yardstickUse(unit, yr, y);
    return u.fallback && u.usedYear !== null ? [[yr, u.usedYear] as [number, number]] : [];
  });
}

/**
 * Bar position: bars are scaled on the euro amounts (proportions are identical in every unit),
 * so they never depend on whether a unit's yardstick exists.
 */
export function barValue(v: number | null): number | null {
  return v;
}

const PER: Record<Locale, (n: string) => string> = {
  nl: (n) => `€${n} per inwoner`,
  fr: (n) => `${n} € par habitant`,
  de: (n) => `${n} € pro Einwohner`,
  en: (n) => `€${n} per inhabitant`,
};

/** A value already converted to the unit -> text. Per inhabitant: whole euros; % of GDP: one decimal. */
export function formatUnit(v: number, unit: FedUnit, locale: Locale): string {
  if (unit === "mio") return formatEurMio(v, locale);
  if (unit === "gdp") return formatPct(v, locale, 1);
  return PER[locale](formatNumber(v, locale, 0));
}

/** Signed difference in the unit (with an explicit + or −). */
export function formatSignedUnit(v: number, unit: FedUnit, locale: Locale): string {
  if (unit === "mio") return formatSignedAmount(v, locale);
  const s = v > 0 ? "+" : v < 0 ? "−" : "";
  return s + formatUnit(Math.abs(v), unit, locale);
}
