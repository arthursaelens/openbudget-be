import { describe, expect, it } from "vitest";
import { change, changeKind, direction, pctChange, ppChange, previousYear } from "./history";

describe("history helpers", () => {
  it("computes relative change in %", () => {
    expect(pctChange(110, 100)).toBeCloseTo(10);
    expect(pctChange(90, 100)).toBeCloseTo(-10);
    expect(pctChange(-50, -100)).toBeCloseTo(50);
  });
  it("returns null for missing or zero base", () => {
    expect(pctChange(1, 0)).toBeNull();
    expect(pctChange(null, 1)).toBeNull();
    expect(pctChange(1, undefined)).toBeNull();
    expect(ppChange(1, null)).toBeNull();
  });
  it("uses percentage points for shares", () => {
    expect(changeKind("mio_eur")).toBe("pct");
    expect(changeKind("pc_gdp")).toBe("pp");
    const a = { mio_eur: 126500, pc_gdp: 20.1, pc_tot: 37.7 };
    const b = { mio_eur: 115000, pc_gdp: 19.6, pc_tot: 37.2 };
    expect(change(a, b, "mio_eur")).toBeCloseTo(10);
    expect(change(a, b, "pc_gdp")).toBeCloseTo(0.5);
    expect(change(a, b, "pc_tot")).toBeCloseTo(0.5);
    expect(change(a, undefined, "mio_eur")).toBeNull();
  });
  it("finds the previous year and the direction", () => {
    expect(previousYear(["2022", "2023", "2024"], "2024")).toBe("2023");
    expect(previousYear(["2022", "2023"], "2022")).toBeUndefined();
    expect(direction(2)).toBe("up");
    expect(direction(-2)).toBe("down");
    expect(direction(0.01)).toBe("same");
    expect(direction(null)).toBeNull();
  });
});
