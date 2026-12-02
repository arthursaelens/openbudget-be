import { describe, expect, it } from "vitest";
import { formatEurBn, formatEurMio, formatNumber, formatPct, formatSignedAmount, pick } from "./format";

const nbsp = " ";

describe("number formatting", () => {
  it("formats decimals per locale", () => {
    expect(formatNumber(1234.56, "nl")).toBe("1.234,6");
    expect(formatNumber(1234.56, "fr").replace(/\s/g, " ")).toBe("1 234,6");
    expect(formatNumber(1234.56, "en")).toBe("1,234.6");
  });
  it("never renders null as zero", () => {
    expect(formatNumber(null, "en")).toBe("–");
    expect(formatPct(undefined, "nl")).toBe("–");
    expect(formatEurBn(null, "fr")).toBe("–");
  });
  it("formats percentages", () => {
    expect(formatPct(8, "en")).toBe("8.0%");
    expect(formatPct(8, "nl")).toBe(`8,0${nbsp}%`);
  });
  it("converts mio EUR to billions with one decimal", () => {
    expect(formatEurBn(12345, "en")).toBe(`€12.3${nbsp}bn`);
    expect(formatEurBn(12345, "nl")).toBe(`12,3${nbsp}mld.${nbsp}€`);
    expect(formatEurBn(12345, "fr")).toBe(`12,3${nbsp}Md${nbsp}€`);
  });
  it("formats signed proposal amounts", () => {
    expect(formatSignedAmount(-800, "en")).toBe(`−€800${nbsp}m`);
    expect(formatSignedAmount(2500, "en")).toBe(`+€2.5${nbsp}bn`);
    expect(formatEurMio(0, "en")).toBe(`€0${nbsp}m`);
  });
  it("picks localised text with fallback", () => {
    expect(pick({ en: "a" }, "nl")).toBe("a");
    expect(pick({ nl: "b", en: "a" }, "nl")).toBe("b");
    expect(pick(undefined, "fr")).toBe("");
    expect(pick({ nl: "n", fr: "f", de: "d", en: "e" }, "de")).toBe("d");
    // German falls back to French before English
    expect(pick({ nl: "n", fr: "f", en: "e" }, "de")).toBe("f");
  });
});

describe("German formatting", () => {
  it("uses German units and separators", () => {
    expect(formatEurBn(12345, "de")).toBe("12,3 Mrd. €");
    expect(formatEurMio(1234, "de")).toBe("1.234 Mio. €");
    expect(formatPct(8, "de")).toBe(formatPct(8, "fr").replace(".", ","));
  });
});
