import { describe, expect, it } from "vitest";
import { balanceDelta } from "./federalBalance";

describe("balanceDelta", () => {
  it("deficit that shrinks", () => {
    const d = balanceDelta(-9000, -10000);
    expect(d).toEqual({ kind: "smaller", pct: 10 });
  });
  it("deficit that grows", () => {
    const d = balanceDelta(-11000, -10000);
    expect(d?.kind).toBe("larger");
    expect((d as { pct: number }).pct).toBeCloseTo(10);
  });
  it("sign flip or surplus falls back to the difference", () => {
    expect(balanceDelta(500, -10000)).toEqual({ kind: "diff", delta: 10500 });
    expect(balanceDelta(-500, 1000)).toEqual({ kind: "diff", delta: -1500 });
    expect(balanceDelta(800, 500)).toEqual({ kind: "diff", delta: 300 });
  });
  it("no change, zero or missing base", () => {
    expect(balanceDelta(-100, -100)).toEqual({ kind: "diff", delta: 0 });
    expect(balanceDelta(-100, 0)).toEqual({ kind: "diff", delta: -100 });
    expect(balanceDelta(-100, null)).toBeNull();
  });
});
