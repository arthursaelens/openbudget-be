/** Pure helpers for the home hero (deficit per day, days-since counter). */
import type { Locale } from "./data";

export interface DeficitRate {
  year: string;
  days: number;
  /** Deficit in MIO_EUR as a positive number (0 when there is a surplus). */
  perDayMio: number;
  perMonthMio: number;
  /** True when the balance is a surplus; the hero is then not shown. */
  surplus: boolean;
}

export function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

/** B9 (MIO_EUR, negative = deficit) -> deficit per day (÷ days in year) and per month (÷ 12). */
export function deficitRate(year: string, b9Mio: number): DeficitRate {
  const days = daysInYear(Number(year));
  const deficit = Math.max(0, -b9Mio);
  return { year, days, perDayMio: deficit / days, perMonthMio: deficit / 12, surplus: b9Mio >= 0 };
}

/** Whole days between an ISO start date (yyyy-mm-dd) and `now`, both as Brussels calendar dates. */
export function daysSince(startIso: string, now: Date): number {
  const brussels = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", dateStyle: "short" }).format(now);
  const a = Date.parse(`${startIso}T00:00:00Z`);
  const b = Date.parse(`${brussels}T00:00:00Z`);
  return Math.floor((b - a) / 86400000);
}

export interface HomeCounter {
  start_date: string;
  label: Partial<Record<Locale, string>>;
  source_publisher: string;
  source_name: string;
  source_url: string;
}
