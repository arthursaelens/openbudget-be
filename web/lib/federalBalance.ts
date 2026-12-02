/** Federal cash balance (net tax + non-tax revenue - expenditure as counted), million euro. See pipeline/openbudget/balance.py. */
export interface BalanceItem {
  net_tax: number;
  non_tax: number;
  non_tax_current: number;
  non_tax_capital: number;
  expenditure: number;
  balance: number;
  official: {
    receipts: number;
    expenditure: number;
    balance: number;
    published_balance: number | null;
    gap: number;
    gap_receipts: number;
    gap_expenditure: number;
    debt_costs_counted: number;
  } | null;
  official_estimate?: { receipts: number; expenditure: number; balance: number };
}
export interface BalanceRaw {
  year: number;
  actual_non_tax_basis: "realised" | "probable";
  kinds: { initial: BalanceItem | null; adjusted: BalanceItem | null; actual: BalanceItem | null };
  sources: Record<string, { doc?: string; title: string; url: string }>;
}
export type BalanceKind = "initial" | "adjusted" | "actual";

/** Comparison of a balance with a base balance. Deficits (negative): change in the size of the deficit in %, so that
 *  "larger" never reads as a positive number. Surplus, sign flip, zero change or no base: plain difference (million euro). */
export type BalanceDelta = { kind: "smaller" | "larger"; pct: number } | { kind: "diff"; delta: number };

export function balanceDelta(current: number, base: number | null | undefined): BalanceDelta | null {
  if (base == null || Number.isNaN(current) || Number.isNaN(base)) return null;
  if (current < 0 && base < 0) {
    const pct = ((Math.abs(current) - Math.abs(base)) / Math.abs(base)) * 100;
    if (pct > 0) return { kind: "larger", pct };
    if (pct < 0) return { kind: "smaller", pct: Math.abs(pct) };
  }
  return { kind: "diff", delta: current - base };
}
