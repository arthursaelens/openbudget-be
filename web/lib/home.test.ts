import { describe, expect, it } from "vitest";
import { budgetPhase, daysInYear, daysSince, deficitRate } from "./home";

describe("deficitRate", () => {
  it("divides by days in the year and by 12", () => {
    const r = deficitRate("2025", -33422.6);
    expect(r.days).toBe(365);
    expect(r.perDayMio).toBeCloseTo(91.57, 1);
    expect(r.perMonthMio).toBeCloseTo(2785.2, 1);
  });
  it("handles leap years and surpluses", () => {
    expect(daysInYear(2024)).toBe(366);
    expect(daysInYear(2100)).toBe(365);
    expect(deficitRate("2006", 779).surplus).toBe(true);
    expect(deficitRate("2006", 779).perDayMio).toBe(0);
  });
});

describe("daysSince", () => {
  it("counts Brussels calendar days", () => {
    expect(daysSince("2026-10-15", new Date("2026-12-01T10:00:00Z"))).toBe(47);
    expect(daysSince("2026-10-15", new Date("2026-10-15T12:00:00Z"))).toBe(0);
    // 23:30 UTC on 14 Oct is already 15 Oct in Brussels (CEST)
    expect(daysSince("2026-10-15", new Date("2026-10-14T22:30:00Z"))).toBe(0);
  });
});

describe("budgetPhase", () => {
  it("counts down to 1 January, then up, and stops when approved", () => {
    expect(budgetPhase(2027, null, new Date("2026-12-02T10:00:00Z"))).toEqual({ phase: "before", days: 30 });
    expect(budgetPhase(2027, null, new Date("2027-01-01T10:00:00Z"))).toEqual({ phase: "after", days: 0 });
    expect(budgetPhase(2027, null, new Date("2027-02-15T10:00:00Z"))).toEqual({ phase: "after", days: 45 });
    expect(budgetPhase(2027, "2027-03-20", new Date("2027-04-01T10:00:00Z"))).toEqual({ phase: "approved", date: "2027-03-20" });
  });
});

describe("interestRate", () => {
  it("divides yearly interest by the days in the year", async () => {
    const { interestRate } = await import("./home");
    const r = interestRate("2025", 14511.8);
    expect(r.days).toBe(365);
    expect(Math.round(r.perDayMio)).toBe(40);
    expect(r.surplus).toBe(false);
  });
});
