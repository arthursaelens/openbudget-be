import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import nl from "../messages/nl.json";
import { createT, flattenKeys, type Messages } from "./i18n";

describe("dictionaries", () => {
  const base = flattenKeys(en).sort();
  it("have identical keys in nl, fr and en", () => {
    expect(flattenKeys(nl).sort()).toEqual(base);
    expect(flattenKeys(fr).sort()).toEqual(base);
  });
  it("have no empty strings", () => {
    for (const d of [en, fr, nl]) {
      const t = createT(d as Messages);
      for (const k of flattenKeys(d)) {
        if (/^methodology\.sections/.test(k)) continue;
        expect(t(k)).not.toBe("");
      }
    }
  });
  it("interpolates variables", () => {
    expect(createT(en)("proposals.count", { n: 2, total: 5 })).toBe("2 of 5 proposals");
  });
});
