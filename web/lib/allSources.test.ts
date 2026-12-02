import { describe, expect, it } from "vitest";
import { collectUrls, groupByPublisher } from "./allSources";

describe("collectUrls", () => {
  it("finds nested objects with an http url and picks a title", () => {
    const found = collectUrls({
      sources: { actual: { doc: "56K1468001", title: "Algemene toelichting", url: "https://www.dekamer.be/a.pdf" } },
      governments: [{ source: { title: "De Wever Government (Wikipedia)", url: "https://en.wikipedia.org/wiki/De_Wever_Government" } }],
      other: { url: "not-a-url", file: "x.xlsx" },
    });
    expect(found.map((f) => f.title)).toEqual(["56K1468001: Algemene toelichting", "De Wever Government (Wikipedia)"]);
  });
});

describe("groupByPublisher", () => {
  it("groups by publisher field, else by known host, and dedupes urls", () => {
    const entries = groupByPublisher([
      { url: "https://en.wikipedia.org/wiki/A", title: "A" },
      { url: "https://en.wikipedia.org/wiki/B", title: "B" },
      { url: "https://en.wikipedia.org/wiki/B", title: "B" },
      { url: "https://www.dekamer.be/r.pdf", title: "Rekenhof report", publisher: "Rekenhof" },
    ]);
    expect(entries.map((e) => [e.name, e.docs.length, e.licence])).toEqual([
      ["Wikipedia", 2, "CC BY-SA 4.0"],
      ["Rekenhof", 1, undefined],
    ]);
  });
});
