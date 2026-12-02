/** Pure helpers for the home hero (deficit per day, budget-deadline counter). */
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

/** D41PAY (interest paid, MIO_EUR, positive) -> interest per day (÷ days in year) and per month. */
export function interestRate(year: string, d41Mio: number): DeficitRate {
  const days = daysInYear(Number(year));
  const v = Math.max(0, d41Mio);
  return { year, days, perDayMio: v / days, perMonthMio: v / 12, surplus: false };
}

/** Whole days between an ISO start date (yyyy-mm-dd) and `now`, both as Brussels calendar dates. */
export function daysSince(startIso: string, now: Date): number {
  const brussels = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", dateStyle: "short" }).format(now);
  const a = Date.parse(`${startIso}T00:00:00Z`);
  const b = Date.parse(`${brussels}T00:00:00Z`);
  return Math.floor((b - a) / 86400000);
}

interface CounterSource {
  publisher: string;
  name: string;
  url: string;
}

export interface HomeCounter {
  /** Year whose federal budget the counter tracks (deadline = 1 January of that year). */
  budget_year: number;
  /** ISO date of the Chamber's plenary approval, or null while not approved. */
  approved: string | null;
  sources: { deadline: CounterSource; status?: CounterSource };
  /** One sentence on the current state, per locale (optional). */
  status: Partial<Record<Locale, string>>;
}

export type BudgetPhase =
  | { phase: "before"; days: number }
  | { phase: "after"; days: number }
  | { phase: "approved"; date: string };

/**
 * Where the federal budget for `year` stands on `now` (Brussels calendar):
 * days left until 1 January, days past it without an approved budget, or approved.
 */
export function budgetPhase(year: number, approved: string | null, now: Date): BudgetPhase {
  if (approved) return { phase: "approved", date: approved };
  const d = daysSince(`${year}-01-01`, now);
  return d < 0 ? { phase: "before", days: -d } : { phase: "after", days: d };
}
