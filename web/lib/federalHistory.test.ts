import { describe, expect, it } from "vitest";
import type { FedYear } from "./federal";
import {
  budgetVersionSections,
  historyVersions,
  lineDetailPending,
  mainBudget,
  mergedPoints,
  parseHistVersionSlug,
  vsBudget,
  yearList,
  type FederalBudgetRaw,
  type FederalHistoryRaw,
} from "./federalHistory";

const L = { nl: "Justitie", fr: "Justice", en: "Justice" };
const src = { publisher: "BOSA", url: "https://x", file: "f.xlsx", level: "basic_allocation" as const, total_cl_keur: 0, total_included_cl_keur: 0 };
const act = {
  publisher: "Kamer", document: "DOC", date: "2019-01-03", file: "a.pdf", url: "https://y", table: "D", level: "section" as const,
  total_cl_keur: 0, total_included_cl_keur: null, total_excl_debt_cl_keur: 0,
  debt: { section51_keur: 0, repayment_891_keur: 0, interest_821_keur: 0, other_financial_products_881700_keur: 0, securities_separable: false, included_incl_securities_keur: 0, included_excl_all_881700_keur: 0 },
};
const hist: FederalHistoryRaw = {
  generated_at: "",
  years: [
    { year: 2018, budget: { adjusted: src }, actual: act, gaps: [{ measure: "initial", reason: "no_file", text: "" }], government_mid_year: null },
    { year: 2019, budget: { provisional: src }, actual: act, gaps: [], government_mid_year: null },
    { year: 2023, budget: { initial: src, adjusted: src }, actual: act, gaps: [], government_mid_year: null },
  ],
  sections: [
    {
      code: "12", label: L, excluded: null, note: null,
      years: {
        "2018": { adjusted_cl_keur: 2_000_000, actual_cl_keur: 1_800_000 },
        "2019": { provisional_cl_keur: 2_100_000, actual_cl_keur: 1_900_000 },
        "2023": { initial_cl_keur: 9, adjusted_cl_keur: 9, actual_cl_keur: 9 },
      },
    },
  ],
};
const current = [
  {
    year: 2023,
    sources: { initial: {}, adjusted: {}, realised: {} },
    sections: [{ code: "12", initial: 2500, adjusted: 2600, realised: 2550 }],
  },
] as unknown as FedYear[];

describe("debt row: range only where just the general account exists", () => {
  const bounds = { ...act.debt, included_excl_all_881700_keur: 9_000_000, included_incl_securities_keur: 18_000_000 };
  const info = (year: number) => ({ year, budget: {}, actual: { ...act, debt: bounds }, gaps: [], government_mid_year: null });
  const h: FederalHistoryRaw = {
    generated_at: "",
    years: [info(2022), info(2023)],
    sections: [{ code: "51", label: L, excluded: null, note: null, years: { "2022": { actual_cl_keur: null }, "2023": { actual_cl_keur: null } } }],
  };
  it("2022 (general account only): range", () => {
    const p = mergedPoints([], h, "51").find((x) => x.year === 2022)!;
    expect(p.realised).toBe(9000);
    expect(p.realisedHigh).toBe(18000);
  });
  it("2023 (BOSA line-level actual exists): exact value, no upper bound", () => {
    const cur = [{ year: 2023, sources: { initial: {}, adjusted: {}, realised: {} }, sections: [{ code: "51", initial: 1, adjusted: 1, realised: 9840 }] }] as unknown as FedYear[];
    const p = mergedPoints(cur, h, "51").find((x) => x.year === 2023)!;
    expect(p.realised).toBe(9840);
    expect(p.realisedHigh ?? null).toBeNull();
    expect(p.detail).toBe("line");
  });
});

describe("federal history", () => {
  it("merges years, BOSA line files win, gaps stay null", () => {
    const p = mergedPoints(current, hist, "12");
    expect(p.map((x) => x.year)).toEqual([2018, 2019, 2023]);
    expect(p[0]).toMatchObject({ initial: null, adjusted: 2000, provisional: null, realised: 1800, detail: "section" });
    expect(p[1]).toMatchObject({ initial: null, adjusted: null, provisional: 2100, detail: "section" });
    expect(p[2]).toMatchObject({ initial: 2500, adjusted: 2600, realised: 2550, detail: "line" });
  });
  it("keeps a non-separable actual as a gap, not zero", () => {
    const h = structuredClone(hist);
    h.sections[0]!.years["2018"]!.actual_cl_keur = null;
    expect(mergedPoints([], h, "12")[0]!.realised).toBeNull();
  });
  it("compares actual with the budget the year ran on", () => {
    const p = mergedPoints(current, hist, "12");
    expect(mainBudget(p[1]!)).toEqual({ kind: "provisional", value: 2100 });
    expect(vsBudget(p[0]!, "adjusted")).toBeCloseTo(-10);
    expect(vsBudget(p[0]!, "initial")).toBeNull();
  });
  it("lists older versions and parses their slugs", () => {
    expect(historyVersions(hist, [2023])).toEqual([
      { year: 2018, kind: "adjusted" },
      { year: 2019, kind: "provisional" },
    ]);
    expect(parseHistVersionSlug("2019-provisional")).toEqual({ year: 2019, version: "provisional" });
    expect(parseHistVersionSlug("2019-other")).toBeNull();
  });
  it("builds version sections with the general-account actual", () => {
    const b = {
      year: 2018, kinds: ["adjusted"], sources: {}, cofog: {},
      sections: [{ code: "12", label: L, excluded: null, source_sections: ["12"], adjusted_cl_keur: 2_000_000 }],
    } as unknown as FederalBudgetRaw;
    expect(budgetVersionSections(b, "adjusted", hist)).toEqual([
      { code: "12", label: L, excluded: null, amount: 2000, realised: 1800, realisedHigh: null, sourceSections: ["12"] },
    ]);
  });
});

import fs from "node:fs";
import path from "node:path";
import { sumSections } from "./federal";
import { budgetYearView } from "./federalHistory";

const gen = path.resolve(process.cwd(), "..", "data", "generated", "federal");
const read = <T,>(f: string): T | null => (fs.existsSync(path.join(gen, f)) ? (JSON.parse(fs.readFileSync(path.join(gen, f), "utf8")) as T) : null);

describe.skipIf(!read("history.json"))("budget years on the federal tab (generated data)", () => {
  const h = read<FederalHistoryRaw>("history.json");
  it("2019: provisional credits, actual per department, debt row and total as ranges", () => {
    const v = budgetYearView(read<FederalBudgetRaw>("budget-2019.json")!, h);
    expect(v.realisedLevel).toBe("section");
    expect(v.sources.provisional).toBeTruthy();
    expect(v.sources.initial).toBeNull();
    const debt = v.sections.find((s) => s.code === "51")!;
    expect(debt.realisedUnknown).toBeUndefined();
    expect(debt.realised).toBeLessThan(debt.realisedHigh!);
    expect(v.sections.find((s) => s.code === "12")?.realised).toBeGreaterThan(1000);
    const tot = sumSections(v.sections);
    expect(tot.realisedUnknown).toBeUndefined();
    expect(tot.realisedHigh! - tot.realised).toBeCloseTo(debt.realisedHigh! - debt.realised, 6);
    expect(sumSections(v.sections).provisional).toBeGreaterThan(60000);
  });
  it("2023 and 2024 have line-level actuals: never turned into budget-year views with ranges", () => {
    const years = [2023, 2024].map((y) => read<unknown>(`expenditure-${y}.json`));
    expect(years.every((y) => y !== null)).toBe(true);
    // the page builds budgetYearView only for years without expenditure-<year>.json
    const ranged = h!.years.filter((y) => y.actual && ![2023, 2024].includes(y.year)).map((y) => y.year);
    expect(ranged).toEqual([2017, 2018, 2019, 2020, 2021, 2022, 2025]);
  });
  it("2026: budget only, no actuals", () => {
    const v = budgetYearView(read<FederalBudgetRaw>("budget-2026.json")!, h);
    expect(v.realisedLevel).toBe("none");
    expect(v.sources.realised).toBeNull();
    expect(sumSections(v.sections).adjusted).toBeGreaterThan(100000);
  });
  it("2025: general-account actual per department, debt and total as ranges (DOC 56 1736/001)", () => {
    const v = budgetYearView(read<FederalBudgetRaw>("budget-2025.json")!, h);
    expect(v.realisedLevel).toBe("section");
    expect(v.sources.realised?.url).toContain("56K1736001");
    const debt = v.sections.find((s) => s.code === "51")!;
    expect(debt.realisedHigh!).toBeGreaterThan(debt.realised);
    expect(v.sections.find((s) => s.code === "16")?.realised).toBeGreaterThan(10000);
    const tot = sumSections(v.sections);
    expect(tot.realisedHigh!).toBeGreaterThan(tot.realised);
  });
});

describe("yearList / lineDetailPending", () => {
  it("collapses runs", () => {
    expect(yearList([2025, 2017, 2018, 2019, 2022, 2021, 2020])).toBe("2017–2022, 2025");
    expect(yearList([2022])).toBe("2022");
  });
  it("line detail is pending only for years after the last line-level year", () => {
    expect(lineDetailPending(2025, [2023, 2024])).toBe(true);
    expect(lineDetailPending(2022, [2023, 2024])).toBe(false);
  });
});
