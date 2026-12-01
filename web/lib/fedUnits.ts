/**
 * Units of the federal tab: euro per inhabitant (default), % of GDP, million euro.
 * Population (Eurostat demo_pjan, 1 January) and nominal GDP (Eurostat B1GQ, ESA) are only yardsticks for the
 * federal cash amounts. A year without a yardstick value gives null (shown as "–"), never an extrapolation.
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

/** Multiplier from million euro to the unit, or null when the year has no yardstick value. */
export function unitFactor(unit: FedUnit, year: number, y: Yardstick): number | null {
  if (unit === "mio") return 1;
  if (unit === "inhabitant") {
    const p = y.population[String(year)];
    return p ? 1_000_000 / p : null;
  }
  const g = y.gdp[String(year)];
  return g ? 100 / g : null;
}

const PER: Record<Locale, (n: string) => string> = {
  nl: (n) => `€${n} per inwoner`,
  fr: (n) => `${n} € par habitant`,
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
