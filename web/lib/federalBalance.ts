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
    other_debt_costs: number;
    gap_unexplained: number;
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
