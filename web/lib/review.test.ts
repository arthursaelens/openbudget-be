import { afterEach, describe, expect, it, vi } from "vitest";
import { flaggedProposals, needsManualCheck, nonPassChecks, reviewMode } from "./review";

const note = [{ check: "magnitude", text: { en: "x" } }];
const v = {
  a: { status: "pass", checks: [] },
  b: { status: "needs-manual-check", checks: [{ id: "magnitude", status: "manual", message: "m" }, { id: "sign", status: "pass", message: "ok" }] },
  c: { status: "fail", checks: [] },
};

describe("needsManualCheck", () => {
  it("is false for a passing proposal without notes", () => {
    expect(needsManualCheck({ id: "a" }, v)).toBe(false);
    expect(needsManualCheck({ id: "a", review_notes: [] }, v)).toBe(false);
  });
  it("is true for needs-manual-check and fail", () => {
    expect(needsManualCheck({ id: "b" }, v)).toBe(true);
    expect(needsManualCheck({ id: "c" }, v)).toBe(true);
  });
  it("is true when review_notes exist, even if verification passes or is missing", () => {
    expect(needsManualCheck({ id: "a", review_notes: note }, v)).toBe(true);
    expect(needsManualCheck({ id: "zz", review_notes: note }, v)).toBe(true);
  });
  it("is false when nothing is known", () => {
    expect(needsManualCheck({ id: "zz" }, {})).toBe(false);
  });
  it("lists non-pass checks and flagged proposals", () => {
    expect(nonPassChecks(v.b).map((c) => c.id)).toEqual(["magnitude"]);
    expect(nonPassChecks(undefined)).toEqual([]);
    expect(flaggedProposals([{ id: "a" }, { id: "b" }, { id: "c" }], v).map((p) => p.id)).toEqual(["b", "c"]);
  });
});

describe("reviewMode", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("is off in production without NEXT_PUBLIC_REVIEW_MODE", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_REVIEW_MODE", "");
    expect(reviewMode()).toBe(false);
  });
  it("is on with NEXT_PUBLIC_REVIEW_MODE=1", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_REVIEW_MODE", "1");
    expect(reviewMode()).toBe(true);
  });
  it("is on in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_REVIEW_MODE", "");
    expect(reviewMode()).toBe(true);
  });
});
