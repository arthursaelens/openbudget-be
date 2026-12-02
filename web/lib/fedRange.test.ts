import { describe, expect, it } from "vitest";
import { addRange, formatRange, isRange, pctRange, rangeBar, shareRange } from "./fedRange";

describe("fedRange", () => {
  it("isRange needs an upper bound above the lower one", () => {
    expect(isRange(1, 2)).toBe(true);
    expect(isRange(2, 2)).toBe(false);
    expect(isRange(1, null)).toBe(false);
    expect(isRange(null, 3)).toBe(false);
  });
  it("addRange adds both bounds", () => {
    expect(addRange({ low: 10, high: 12 }, { low: 1, high: 1 })).toEqual({ low: 11, high: 13 });
  });
  it("formats ranges per unit and locale, single value when both ends round alike", () => {
    expect(formatRange(463.2, 1590.7, "inhabitant", "en")).toBe("€463 – €1,591 per inhabitant");
    expect(formatRange(463.2, 1590.7, "inhabitant", "fr")).toContain("par habitant");
    expect(formatRange(463.2, 1590.7, "inhabitant", "nl")).toMatch(/^€463 – €1\.591 per inwoner$/);
    expect(formatRange(9445, 18032, "mio", "en")).toBe("€9,445 – 18,032 m");
    expect(formatRange(1.04, 1.52, "gdp", "en")).toBe("1.0 – 1.5%");
    expect(formatRange(100.2, 100.4, "inhabitant", "en")).toBe("€100 per inhabitant");
  });
  it("pctRange compares both ends with the budget", () => {
    const r = pctRange({ low: 90, high: 120 }, 100)!;
    expect(r.low).toBeCloseTo(-10);
    expect(r.high).toBeCloseTo(20);
    expect(pctRange({ low: 1, high: 2 }, 0)).toBeNull();
  });
  it("shareRange uses the extremes, not the midpoint", () => {
    // row = debt 10..20, rest of total = 80 (exact): total 90..100
    const d = shareRange({ low: 10, high: 20 }, { low: 90, high: 100 })!;
    expect(d.low).toBeCloseTo(11.11, 1);
    expect(d.high).toBeCloseTo(20, 5);
    // an exact row of 30 in the same total (rest of the total is 60..70)
    const x = shareRange({ low: 30, high: 30 }, { low: 90, high: 100 })!;
    expect(x.low).toBeCloseTo(30, 5);
    expect(x.high).toBeCloseTo(33.33, 1);
    // exact row 30 within total whose other part is a range 10..20 (total 40..50 incl. 30... rest 10..20)
    const y = shareRange({ low: 30, high: 30 }, { low: 40, high: 50 })!;
    expect(y.low).toBeCloseTo(60, 5);
    expect(y.high).toBeCloseTo(75, 5);
  });
  it("rangeBar: solid to the lower bound, lighter segment up to the upper bound", () => {
    const b = rangeBar(40, 80, [0, 100]);
    expect(b.solid).toEqual({ left: 0, width: 40 });
    expect(b.light).toEqual({ left: 40, width: 40 });
    expect(rangeBar(40, null, [0, 100]).light).toBeNull();
    expect(rangeBar(40, 40, [0, 100]).light).toBeNull();
  });
});
