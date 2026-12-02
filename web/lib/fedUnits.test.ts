import { describe, expect, it } from "vitest";
import { formatSignedUnit, formatUnit, unitFactor, type Yardstick } from "./fedUnits";

const y: Yardstick = { population: { "2024": 11_817_096 }, gdp: { "2024": 619_368.2 } };

describe("federal units", () => {
  it("converts million euro per inhabitant and to % of GDP", () => {
    expect(unitFactor("inhabitant", 2024, y)! * 29_982.058).toBeCloseTo(2537, 0);
    expect(unitFactor("gdp", 2024, y)! * 29_982.058).toBeCloseTo(4.84, 2);
    expect(unitFactor("mio", 2030, y)).toBe(1);
  });
  it("returns null, not an extrapolation, for years without a yardstick", () => {
    expect(unitFactor("inhabitant", 2026, y)).toBeNull();
    expect(unitFactor("gdp", 2026, y)).toBeNull();
  });
  it("formats whole euros per inhabitant and one decimal for % of GDP", () => {
    expect(formatUnit(2650.4, "inhabitant", "nl")).toBe("€2.650 per inwoner");
    expect(formatUnit(2650.4, "inhabitant", "en")).toBe("€2,650 per inhabitant");
    expect(formatUnit(4.84, "gdp", "nl").replace(/\s/g, " ")).toBe("4,8 %");
    expect(formatSignedUnit(-12.4, "inhabitant", "en")).toBe("−€12 per inhabitant");
  });
});
