import { describe, expect, it } from "vitest";
import { barValue, formatSignedUnit, formatUnit, unitFactor, yardstickFallbacks, yardstickUse, type Yardstick } from "./fedUnits";

const y: Yardstick = { population: { "2024": 11_817_096 }, gdp: { "2024": 619_368.2 } };

describe("federal units", () => {
  it("converts million euro per inhabitant and to % of GDP", () => {
    expect(unitFactor("inhabitant", 2024, y)! * 29_982.058).toBeCloseTo(2537, 0);
    expect(unitFactor("gdp", 2024, y)! * 29_982.058).toBeCloseTo(4.84, 2);
    expect(unitFactor("mio", 2030, y)).toBe(1);
  });
  it("falls back to the latest available year, flagged, instead of null", () => {
    const u = yardstickUse("inhabitant", 2026, y);
    expect(u).toMatchObject({ usedYear: 2024, fallback: true });
    expect(unitFactor("inhabitant", 2026, y)).toBeCloseTo(1_000_000 / 11_817_096, 10);
    expect(yardstickUse("gdp", 2026, y)).toMatchObject({ usedYear: 2024, fallback: true });
    expect(yardstickUse("inhabitant", 2024, y).fallback).toBe(false);
    expect(yardstickUse("mio", 2026, y).fallback).toBe(false);
    expect(yardstickFallbacks("inhabitant", [2024, 2025, 2026], y)).toEqual([[2025, 2024], [2026, 2024]]);
    expect(yardstickFallbacks("mio", [2026], y)).toEqual([]);
  });
  it("is null only when the yardstick has no data at all", () => {
    expect(unitFactor("inhabitant", 2026, { population: {}, gdp: {} })).toBeNull();
  });
  it("scales bars on the euro amounts, independent of the unit", () => {
    expect(barValue(1234.5)).toBe(1234.5);
    expect(barValue(null)).toBeNull();
  });
  it("formats whole euros per inhabitant and one decimal for % of GDP", () => {
    expect(formatUnit(2650.4, "inhabitant", "nl")).toBe("€2.650 per inwoner");
    expect(formatUnit(2650.4, "inhabitant", "en")).toBe("€2,650 per inhabitant");
    expect(formatUnit(4.84, "gdp", "nl").replace(/\s/g, " ")).toBe("4,8 %");
    expect(formatSignedUnit(-12.4, "inhabitant", "en")).toBe("−€12 per inhabitant");
  });
});
