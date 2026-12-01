import { describe, expect, it } from "vitest";
import type { Actor, Proposal } from "../data";
import {
  checkRules,
  decodePlan,
  defaultEstimateIndex,
  encodePlan,
  EMPTY_PLAN,
  partyOverlap,
  phaseShare,
  project,
  type Plan,
  type Rule,
  type SimulatorData,
  type Flag,
} from "./index";

// Fictional numbers, chosen for easy arithmetic. Not real data.
const L = { en: "x" };
const rule = (id: string, check: Rule["check"], params: Rule["params"], level: Rule["level"] = "eu-law"): Rule => ({
  id,
  level,
  check,
  params,
  title: L,
  explanation: L,
  consequence: L,
  legal_basis: L,
  sources: [],
});

const DATA: SimulatorData = {
  start_year: "2025",
  first_policy_year: "2026",
  end_year: "2029",
  baseline: {
    id: "gov",
    label: L,
    publisher: "test",
    source: "s",
    includes_proposals: ["gov-defence"],
    years: {
      "2025": { balance_pc_gdp: -2.5, debt_pc_gdp: 100, gdp_mio_eur: 100000, interest_pc_gdp: 2, defence_pc_gdp: 2 },
      "2026": { balance_pc_gdp: -2.5, debt_pc_gdp: 100, gdp_mio_eur: 100000, interest_pc_gdp: 2, defence_pc_gdp: 2 },
      "2027": { balance_pc_gdp: -2.5, debt_pc_gdp: 100, gdp_mio_eur: 100000, interest_pc_gdp: 2, defence_pc_gdp: 2 },
      "2028": { balance_pc_gdp: -2.5, debt_pc_gdp: 98, gdp_mio_eur: 100000, interest_pc_gdp: 2, defence_pc_gdp: 2 },
      "2029": { balance_pc_gdp: -2.5, debt_pc_gdp: 96, gdp_mio_eur: 100000, interest_pc_gdp: 2, defence_pc_gdp: 2 },
    },
  },
  rules: [
    rule("deficit", "deficit-max", { threshold_pc_gdp: 3 }),
    rule("debt", "debt-max", { threshold_pc_gdp: 60 }),
    rule("debt-red", "debt-reduction", { above_pc_gdp: 90, min_avg_reduction_pp: 1 }),
    rule("nep", "net-expenditure", { tolerance_pc_gdp: 0 }),
    rule("esc", "escape-clause-defence", { max_pc_gdp: 0.5, from_year: "2026", to_year: "2028" }, "eu-exception"),
    rule("nato", "defence-min", { threshold_pc_gdp: 2 }, "political-commitment"),
    rule("nato35", "defence-min", { threshold_pc_gdp: 3.5, target_year: "2035" }, "political-commitment"),
    rule("peer", "peer-range", {}, "realism"),
    rule("ent", "entitlement-cut", { domains: ["GF10"] }, "realism"),
    rule("path", "balance-target", { targets: { "2027": -2.5, "2029": -2.0 } }),
  ],
  sources: [],
};

const prop = (id: string, direction: string, cofog: string[], amount: number | null, extra: Partial<Proposal> = {}): Proposal => ({
  id,
  title: L,
  summary: L,
  proposers: [],
  government_level: "federal",
  type: "election-programme",
  status: "proposed",
  cofog,
  revenue_codes: [],
  direction,
  estimates: amount == null ? [] : [{ estimator: "fpb", independent: true, amount_mio_eur: amount, horizon_year: "2029" }],
  sources: [],
  ...extra,
});

const PROPOSALS: Proposal[] = [
  prop("tax-up", "revenue-increase", [], 2000, { proposers: [{ actor: "pa", role: "author" }] }),
  prop("spend-up", "spending-increase", ["GF0701"], -1000, { proposers: [{ actor: "pb", role: "author" }] }),
  prop("gov-defence", "spending-increase", ["GF02"], -1000, {
    proposers: [
      { actor: "gov", role: "government" },
      { actor: "pa", role: "supporter" },
    ],
  }),
  prop("no-figure", "spending-decrease", ["GF10"], null),
  prop("pension-cut", "spending-decrease", ["GF1002"], 500),
];

const plan = (p: Partial<Plan>): Plan => ({ ...EMPTY_PLAN, add: {}, scrap: [], assumptions: {}, ...p });
const year = (proj: ReturnType<typeof project>, y: string) => proj.years.find((r) => r.year === y)!;

describe("phase-in", () => {
  it("is linear from the first policy year to the horizon", () => {
    expect(phaseShare("2025", "2026", "2029", "linear")).toBe(0);
    expect(phaseShare("2026", "2026", "2029", "linear")).toBe(0.25);
    expect(phaseShare("2029", "2026", "2029", "linear")).toBe(1);
    expect(phaseShare("2027", "2026", "2029", "immediate")).toBe(1);
    expect(phaseShare("2027", "2026", null, "linear")).toBe(1);
  });
});

describe("project", () => {
  it("returns the baseline for an empty plan", () => {
    const p = project(DATA, PROPOSALS, EMPTY_PLAN);
    expect(p.years.map((y) => y.balance_pc)).toEqual([-2.5, -2.5, -2.5, -2.5, -2.5]);
    expect(year(p, "2029").debt_pc).toBe(96);
  });

  it("applies a revenue measure with the balance sign and phase-in", () => {
    const p = project(DATA, PROPOSALS, plan({ add: { "tax-up": 0 } }));
    expect(year(p, "2025").balance_pc).toBe(-2.5);
    expect(year(p, "2026").added_pc).toBeCloseTo(0.5); // 25% of 2% GDP
    expect(year(p, "2029").added_pc).toBeCloseTo(2);
  });

  it("scrapping an in-baseline measure reverses its effect", () => {
    const p = project(DATA, PROPOSALS, plan({ scrap: ["gov-defence"], phaseIn: "immediate" }));
    expect(year(p, "2026").scrapped_pc).toBeCloseTo(1); // was -1% GDP, now +1%
    expect(year(p, "2026").defence_delta_pc).toBeCloseTo(-1);
  });

  it("adds interest on extra debt (snowball)", () => {
    const p = project(DATA, PROPOSALS, plan({ assumptions: { GF07: 1000 } })); // 1% GDP more spending
    const y26 = year(p, "2026");
    expect(y26.interest_pc).toBeCloseTo(0);
    expect(y26.extra_debt_mio).toBeCloseTo(1000);
    const y27 = year(p, "2027");
    // implicit rate = 2% interest / 100% debt = 2%; 2% of 1000 = 20
    expect(y27.interest_pc).toBeCloseTo(-0.02);
    expect(y27.extra_debt_mio).toBeCloseTo(2020);
    expect(y27.debt_pc).toBeCloseTo(102.02);
  });

  it("treats revenue assumptions as + balance and spending assumptions as - balance", () => {
    const p = project(DATA, PROPOSALS, plan({ assumptions: { D5: 500, GF07: 500 } }));
    expect(year(p, "2026").assumptions_pc).toBeCloseTo(0);
  });

  it("lists unquantified and unknown proposals separately", () => {
    const p = project(DATA, PROPOSALS, plan({ add: { "no-figure": 0, nope: 0, "gov-defence": 0 }, scrap: ["tax-up"] }));
    expect(p.unquantified).toEqual(["no-figure"]);
    expect(p.ignored.sort()).toEqual(["gov-defence", "nope", "tax-up"]);
    expect(p.items).toHaveLength(0);
  });
});

describe("defaultEstimateIndex", () => {
  it("prefers independent estimates, then the latest horizon", () => {
    expect(
      defaultEstimateIndex({
        estimates: [
          { estimator: "party", independent: false, amount_mio_eur: 1, horizon_year: "2030" },
          { estimator: "fpb", independent: true, amount_mio_eur: 2, horizon_year: "2028" },
          { estimator: "fpb", independent: true, amount_mio_eur: 3, horizon_year: "2029" },
          { estimator: "hrf", independent: true, amount_mio_eur: null, horizon_year: "2031" },
        ],
      }),
    ).toBe(2);
    expect(defaultEstimateIndex({ estimates: [] })).toBeNull();
  });
});

describe("rules", () => {
  const run = (p: Plan, domains?: Parameters<typeof checkRules>[0]["domains"]) => {
    const projection = project(DATA, PROPOSALS, p);
    const flags = checkRules({ data: DATA, projection, plan: p, domains });
    const get = (id: string) => {
      const f = flags.find((x) => x.rule.id === id);
      if (!f) throw new Error(id);
      return f;
    };
    return new Proxy({} as Record<"deficit" | "debt" | "debt-red" | "nep" | "esc" | "nato" | "nato35" | "peer" | "ent" | "path", Flag>, { get: (_t, id: string) => get(id) });
  };

  it("baseline: ok on deficit and net expenditure, breaches debt-max", () => {
    const f = run(EMPTY_PLAN);
    expect(f.deficit.status).toBe("ok");
    expect(f.nep.status).toBe("ok");
    expect(f.debt.status).toBe("breach");
    expect(f.debt.baselineAlsoBreaches).toBe(true);
    expect(f["debt-red"].status).toBe("ok"); // (100-96)/4 = 1 pp/yr
    expect(f.nato.status).toBe("ok");
    expect(f.nato35.status).toBe("info");
    expect(f.nato35.detail.gap_pc_gdp).toBeCloseTo(1.5);
  });

  it("flags deficit, net expenditure and debt reduction when spending rises", () => {
    const f = run(plan({ assumptions: { GF07: 1000 } }));
    expect(f.deficit.years).toEqual(["2026", "2027", "2028", "2029"]);
    expect(f.deficit.baselineAlsoBreaches).toBe(false);
    expect(f.nep.years).toEqual(["2026", "2027", "2028", "2029"]);
    expect(f["debt-red"].status).toBe("breach");
  });

  it("exempts defence spending under the escape clause, within its cap and period", () => {
    const f = run(plan({ assumptions: { GF02: 1000 } })); // +1% GDP defence, cap 0.5
    expect(f.esc.status).toBe("info");
    expect(f.esc.values["2026"]).toBeCloseTo(0.5);
    expect(f.esc.values["2029"]).toBe(0);
    expect(f.nep.values["2026"]).toBeCloseTo(-0.5);
    expect(f.nep.values["2029"]).toBeCloseTo(-1);
  });

  it("compares the balance with a target path, exempting defence under the escape clause", () => {
    expect(run(EMPTY_PLAN).path.years).toEqual(["2029"]);
    expect(run(EMPTY_PLAN).path.baselineAlsoBreaches).toBe(true);
    expect(run(plan({ assumptions: { D5: 600 } })).path.status).toBe("ok"); // +0.6% GDP revenue
    const d = run(plan({ assumptions: { D5: 600, GF02: 400 } })); // +0.4 defence: exempt in 2027, not in 2029
    expect(d.path.values["2027"]).toBeCloseTo(-2.5 + 0.6 - 0.4 + 0.4, 1);
    expect(d.path.years).toEqual(["2029"]);
  });

  it("flags NATO 2% when the government defence measure is scrapped", () => {
    const f = run(plan({ scrap: ["gov-defence"], phaseIn: "immediate" }));
    expect(f.nato.status).toBe("breach");
    expect(f.nato.years).toEqual(["2026", "2027", "2028", "2029"]);
  });

  it("checks domains against the peer range and flags entitlement cuts", () => {
    const domains = { GF07: { base_pc_gdp: 8, peer_min: 7, peer_max: 9.5, year: "2024" } };
    const f = run(plan({ assumptions: { GF07: -2000 }, add: { "pension-cut": 0 } }), domains);
    expect(f.peer.status).toBe("breach");
    expect(f.peer.codes?.GF07?.value).toBeCloseTo(6);
    expect(f.ent.status).toBe("breach");
    expect(f.ent.codes?.GF10?.items).toEqual(["pension-cut"]);
    expect(run(EMPTY_PLAN).peer.status).toBe("not-evaluated");
  });
});

describe("partyOverlap", () => {
  const actors: Actor[] = [
    { id: "pb", type: "party", name: "Beta" },
    { id: "pa", type: "party", name: "Alpha" },
    { id: "gov", type: "government", name: "Gov" },
    { id: "pc", type: "party", name: "Gamma" },
  ];
  it("counts authored and supported measures, alphabetically, without scores", () => {
    const o = partyOverlap(plan({ add: { "tax-up": 0 }, scrap: ["gov-defence"] }), ["gov-defence"], PROPOSALS, actors, (a) => String(a.name));
    expect(o.map((x) => x.actor)).toEqual(["pa", "pb"]); // Gamma has no measures, gov is not a party
    expect(o[0]?.authored).toEqual({ total: 1, inPlan: ["tax-up"], notInPlan: [] });
    expect(o[0]?.supported).toEqual({ total: 1, inPlan: [], scrapped: ["gov-defence"] });
    expect(o[1]?.authored.inPlan).toEqual([]);
  });
  it("counts kept baseline measures as in the plan", () => {
    const o = partyOverlap(EMPTY_PLAN, ["gov-defence"], PROPOSALS, actors, (a) => String(a.name));
    expect(o[0]?.supported.inPlan).toEqual(["gov-defence"]);
  });
});

describe("url", () => {
  it("round-trips a plan", () => {
    const p = plan({ add: { "tax-up": 0, "spend-up": 1 }, scrap: ["gov-defence"], assumptions: { GF07: -500, D5: 1200 }, phaseIn: "immediate" });
    expect(decodePlan("?" + encodePlan(p))).toEqual(p);
  });
  it("drops junk and unknown versions", () => {
    expect(decodePlan("v=1&a=ok-id:x,BAD!:1&x=GF07:abc,evil:5,D5:0")).toEqual(plan({ add: { "ok-id": 0 } }));
    expect(decodePlan("v=9&a=x:0")).toEqual(EMPTY_PLAN);
  });
});
