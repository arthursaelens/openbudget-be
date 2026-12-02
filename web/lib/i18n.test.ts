import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import de from "../messages/de.json";
import nl from "../messages/nl.json";
import { createT, flattenKeys, type Messages } from "./i18n";

describe("dictionaries", () => {
  const base = flattenKeys(en).sort();
  it("have identical keys in nl, fr, de and en", () => {
    expect(flattenKeys(nl).sort()).toEqual(base);
    expect(flattenKeys(fr).sort()).toEqual(base);
    expect(flattenKeys(de).sort()).toEqual(base);
  });
  it("have no empty strings", () => {
    for (const d of [en, fr, de, nl]) {
      const t = createT(d as Messages);
      for (const k of flattenKeys(d)) {
        if (/^methodology\.sections/.test(k)) continue;
        expect(t(k)).not.toBe("");
      }
    }
  });
  it("uses the same {placeholders} per key in every language", () => {
    const vars = (d: unknown, k: string) => (createT(d as Messages)(k).match(/\{\w+\}/g) ?? []).sort().join();
    for (const d of [nl, fr, de]) for (const k of base) expect(vars(d, k), k).toBe(vars(en, k));
  });
  it("interpolates variables", () => {
    expect(createT(en)("proposals.count", { n: 2, total: 5 })).toBe("2 of 5 proposals");
  });
});
