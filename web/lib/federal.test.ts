import { describe, expect, it } from "vitest";
import { excludedAmounts, fedLabel, parseVersionSlug, realisedVs, sortRows, sumSections, toView, type FedSection, type FederalRaw } from "./federal";

const un = { budget_only_adjusted_cl_keur: 0, budget_only_initial_cl_keur: 0, realised_only_cl_keur: 500 };
const raw = {
  year: 2024,
  generated_at: "2026-12-01T00:00:00Z",
  sources: { initial: null, adjusted: null, realised: null },
  match: {},
  unmatched_lines: [{ code: "x", section: "12", match: "realised_only", label: { nl: "a", fr: "b" }, initial_cl_keur: 0, adjusted_cl_keur: 0, realised_cl_keur: 500 }],
  sections: [
    {
      code: "12", label: { nl: "Justitie", fr: "Justice", en: "Justice" }, excluded: null,
      initial_cl_keur: 3000, adjusted_cl_keur: 4000, realised_cl_keur: 2000, unmatched: un,
      programmes: [{ code: "12.56.1", label: { nl: "A", fr: "B" }, division_label: null, initial_cl_keur: 3000, adjusted_cl_keur: 4000, realised_cl_keur: 2000, unmatched: un }],
    },
    {
      code: "51", label: { nl: "Schuld", fr: "Dette", en: "Debt" }, excluded: "repayment",
      initial_cl_keur: 10000, adjusted_cl_keur: 0, realised_cl_keur: 9000, unmatched: { ...un, realised_only_cl_keur: 0 }, programmes: [],
    },
  ],
} as unknown as FederalRaw;

describe("federal helpers", () => {
  const v = toView(raw);
  it("converts thousands of euro to million euro and keeps unmatched amounts", () => {
    expect(v.sections[0]!.adjusted).toBe(4);
    expect(v.sections[0]!.realisedOnly).toBe(0.5);
    expect(v.sections[0]!.programmes[0]!.realised).toBe(2);
    expect(v.unmatchedLines[0]!).toMatchObject({ kind: "realised_only", realised: 0.5 });
  });
  it("sums counted sections and reports excluded ones", () => {
    expect(sumSections(v.sections)).toMatchObject({ initial: 3, adjusted: 4, realised: 2 });
    expect(excludedAmounts(v.sections).repayment).toMatchObject({ initial: 10, realised: 9 });
  });
  it("compares realised with a budget and ignores a zero budget", () => {
    expect(realisedVs({ initial: 3, adjusted: 4, realised: 2 }, "adjusted")).toBeCloseTo(-50);
    expect(realisedVs({ initial: 3, adjusted: 4, realised: 6 }, "initial")).toBeCloseTo(100);
    expect(realisedVs({ initial: 3, adjusted: 0, realised: 6 }, "adjusted")).toBeNull();
  });
  it("sorts, putting missing comparisons last in both directions", () => {
    const rows: FedSection[] = v.sections;
    const by = (k: Parameters<typeof sortRows>[1], d: "asc" | "desc") => sortRows(rows, k, d, (r) => r.label.en ?? "", "en").map((r) => r.code);
    expect(by("vsAdjusted", "asc")).toEqual(["12", "51"]);
    expect(by("vsAdjusted", "desc")).toEqual(["12", "51"]);
    expect(by("realised", "desc")).toEqual(["51", "12"]);
    expect(by("name", "asc")).toEqual(["51", "12"]);
  });
  it("falls back to FR then NL for English labels", () => {
    expect(fedLabel({ nl: "A", fr: "B" }, "en")).toBe("B");
    expect(fedLabel({ nl: "A" }, "en")).toBe("A");
    expect(fedLabel({ nl: "A", fr: "B" }, "nl")).toBe("A");
  });
});

import { notableDeviation, sectionSeries, topContributors } from "./federal";
describe("notes and series", () => {
  const v = toView(raw);
  it("flags only large deviations", () => {
    expect(notableDeviation({ adjusted: 100, realised: 85 })).toBeCloseTo(-15);
    expect(notableDeviation({ adjusted: 100, realised: 95 })).toBeNull();
    expect(notableDeviation({ adjusted: 2, realised: 1 })).toBeNull(); // tiny amount
    expect(notableDeviation({ adjusted: 0, realised: 50 })).toBeNull();
  });
  it("ranks programmes by absolute gap", () => {
    const base = { initial: 0, budgetOnly: 0, realisedOnly: 0, label: { nl: "", fr: "" }, division: null, main: null };
    const r = topContributors([
      { ...base, code: "a", adjusted: 10, realised: 9 },
      { ...base, code: "b", adjusted: 10, realised: 30 },
      { ...base, code: "c", adjusted: 10, realised: 10 },
    ]);
    expect(r.map((x) => x.programme.code)).toEqual(["b", "a"]);
  });
  it("builds a per-department series over years", () => {
    const s = sectionSeries([v, { ...v, year: 2025 }], "12");
    expect(s?.points.map((p) => p.year)).toEqual([2024, 2025]);
    expect(sectionSeries([v], "99")).toBeNull();
  });
});

describe("versions", () => {
  it("parses version slugs", () => {
    expect(parseVersionSlug("2024-adjusted")).toEqual({ year: 2024, version: "adjusted" });
    expect(parseVersionSlug("2024-final")).toBeNull();
  });
});

import { dominantIncrease } from "./federal";
describe("dominant increase", () => {
  const base = { initial: 0, adjusted: 0, budgetOnly: 0, realisedOnly: 0, label: { nl: "", fr: "" }, division: null, main: null };
  const sec = (realised: number, progs: [string, number][]) => ({ code: "18", label: { nl: "", fr: "" }, excluded: null, initial: 0, adjusted: 0, realised, budgetOnly: 0, realisedOnly: 0, programmes: progs.map(([code, p]) => ({ ...base, code, realised: p })) });
  it("names a programme whose own change is most of the increase, and nothing otherwise", () => {
    const d = dominantIncrease(sec(9000, [["18.61.0", 6800], ["18.40.0", 2200]]), sec(2400, [["18.40.0", 2400]]));
    expect(d?.programme.code).toBe("18.61.0");
    expect(d?.prevRealised).toBe(0);
    expect(dominantIncrease(sec(9000, [["a", 3000], ["b", 3000], ["c", 3000]]), sec(2400, [["a", 800], ["b", 800], ["c", 800]]))).toBeNull();
    expect(dominantIncrease(sec(2500, [["a", 2500]]), sec(2400, [["a", 2400]]))).toBeNull(); // increase below 1 bn
  });
});
