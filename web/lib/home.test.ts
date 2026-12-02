import { describe, expect, it } from "vitest";
import { daysInYear, daysSince, deficitRate } from "./home";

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
