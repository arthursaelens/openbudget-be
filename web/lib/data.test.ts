import { beforeAll, describe, expect, it } from "vitest";
import { clearDataCache, getCofogCodes, getExpenditure, getFiscal, getLabels, getMeta, getProposalsData, getRevenue, isFixtureData } from "./data";
import { yearsOf } from "./budget";

beforeAll(() => {
  process.env.OPENBUDGET_FORCE_FIXTURES = "1";
  clearDataCache();
});

describe("data loader (fixtures)", () => {
  it("falls back to fixtures", () => {
    expect(isFixtureData()).toBe(true);
    expect(getMeta().geos).toContain("BE");
  });
  it("loads expenditure with a COFOG tree and keeps missing values as null", () => {
    const be = getExpenditure("BE");
    expect(be?.nodes.find((n) => n.code === "TOTAL")?.parent).toBeNull();
    expect(be?.values.S13?.GF07?.["2025"]?.pc_gdp).toBeTypeOf("number");
    expect(be?.by_nature?.S13?.GF07?.["2025"]?.D41PAY).toBeNull();
    expect(yearsOf(be?.values)).toContain("2025");
  });
  it("returns null for absent optional files", () => {
    expect(getExpenditure("XX")).toBeNull();
    expect(getRevenue("BE")?.items.length).toBeGreaterThan(0);
    expect(getFiscal("BE")?.values.S13?.B9).toBeDefined();
  });
  it("lists static params for domain pages", () => {
    const codes = getCofogCodes();
    expect(codes).toContain("GF07");
    expect(codes).toContain("GF1002");
    expect(codes).not.toContain("TOTAL");
  });
  it("normalises proposals, actors and indexes", () => {
    const pd = getProposalsData();
    expect(pd.proposals.length).toBeGreaterThan(0);
    const ids = new Set(pd.actors.map((a) => a.id));
    for (const p of pd.proposals) {
      p.proposers.forEach((x) => expect(ids.has(x.actor)).toBe(true));
      p.estimates.forEach((e) => expect(ids.has(e.estimator)).toBe(true));
    }
    expect(pd.index.by_cofog.GF07?.length).toBeGreaterThan(0);
  });
  it("has labels in all locales for fixture cofog codes", () => {
    const l = getLabels();
    expect(Object.keys(l.cofog.GF07 ?? {}).sort()).toEqual(["en", "fr", "nl"]);
  });
});
