import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import type { BalanceRaw } from "../lib/federalBalance";
import { toRevenueView, type RevenueRaw } from "../lib/federalRevenue";
import type { Messages } from "../lib/i18n";
import { BalanceSection } from "./BalanceSection";
import { I18nProvider } from "./I18nProvider";
import { RevenueSection } from "./RevenueSection";

// small hand-made excerpts: older years, years without a budget, years without actuals
const split = (g: number, p: number) => ({ gross: g, passed_on: p, net: g - p });
const row = (initial: ReturnType<typeof split> | null, actual: ReturnType<typeof split> | null) => ({
  id: "vat", label: { nl: "Btw", fr: "TVA", en: "VAT" }, approx: false, initial, adjusted: null, actual,
});
const base = (year: number, over: Partial<RevenueRaw>): RevenueRaw => ({
  year, sources: {}, rows: [row(split(100, 60), split(110, 66))], totals: { initial: split(100, 60), adjusted: null, actual: split(110, 66) },
  recipients: {}, non_tax: { initial: null, adjusted: null, actual: null, actual_basis: "probable" }, notes: {}, ...over,
});
const wrap = (el: React.ReactNode) => renderToStaticMarkup(<I18nProvider locale="en" messages={en as unknown as Messages}>{el}</I18nProvider>);
const rev = (raw: RevenueRaw, mode: "actual" | "approved", version: "initial" | "adjusted" = "initial") =>
  wrap(<RevenueSection years={[toRevenueView(raw)]} year={raw.year} mode={mode} version={version} vLabel={(v) => v} legendLink={(v) => v} unit="mio" k={1} />);

describe("older years in the revenue view", () => {
  it("2019: realised taxes without budget versions or non-tax revenue; says why non-tax is missing", () => {
    const raw = base(2019, { totals: { initial: null, adjusted: null, actual: split(110, 66) }, rows: [row(null, split(110, 66))], non_tax: { initial: null, adjusted: null, actual: null, actual_basis: "none" } });
    const html = rev(raw, "actual");
    expect(html).toContain("Tax revenue, actual 2019");
    expect(html).toContain("No non-tax revenue figure for 2019");
  });
  it("2018: probable tax figures are labelled with the FPS Finance realised total", () => {
    const raw = base(2018, { actual_tax_basis: "probable", fps_finance: { total_before_corrections: 117786.4, total_diff: -295.9 } });
    const html = rev(raw, "actual");
    expect(html).toContain("“probable”");
    expect(html).toContain("117,786");
  });
  it("2026: no actuals yet", () => {
    const raw = base(2026, { totals: { initial: split(100, 60), adjusted: null, actual: null }, rows: [row(split(100, 60), null)] });
    expect(rev(raw, "actual")).toContain("No actual figures for 2026 yet");
    expect(rev(raw, "approved", "initial")).toContain("Total tax revenue");
  });
});

describe("balance availability reasons", () => {
  const bal = (unavailable: BalanceRaw["unavailable"]): BalanceRaw => ({
    year: 2021, actual_non_tax_basis: "probable", kinds: { initial: null, adjusted: null, actual: null }, unavailable, sources: {},
  });
  const render = (b: BalanceRaw, mode: "actual" | "approved") =>
    wrap(<BalanceSection balances={[b]} year={2021} mode={mode} version="initial" vLabel={(v) => v} legendLink={(v) => v} unit="mio" k={1} />);
  it("shows the gap figures when the computed balance is withheld", () => {
    const html = render(bal({ initial: { code: "gap", computed: -25369.8, balance: -20992.2, gap: -4377.6, gap_receipts: -0.1, gap_expenditure: -4377.5 } }), "approved");
    expect(html).toContain("Balance not available for 2021");
    expect(html).toContain("could not explain the difference");
  });
  it("explains a missing realised expenditure", () => {
    expect(render(bal({ actual: { code: "no_expenditure" } }), "actual")).toContain("older years cannot separate the debt row");
  });
});
