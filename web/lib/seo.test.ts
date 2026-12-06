import { afterEach, describe, expect, it, vi } from "vitest";
import { absoluteUrl, languageAlternates, localeUrl, siteOrigin, truncate } from "./seo";

afterEach(() => vi.unstubAllEnvs());

describe("seo", () => {
  it("falls back to localhost outside production", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(siteOrigin()).toBe("http://localhost:3000");
  });
  it("defaults to https://openbudget.be in production without NEXT_PUBLIC_SITE_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(siteOrigin()).toBe("https://openbudget.be");
  });
  it("strips trailing slashes and respects BASE_PATH", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.be/");
    vi.stubEnv("BASE_PATH", "/ob");
    expect(absoluteUrl()).toBe("https://example.be/ob/");
    expect(localeUrl("fr", "budget/GF07")).toBe("https://example.be/ob/fr/budget/GF07/");
    expect(absoluteUrl("sitemap.xml")).toBe("https://example.be/ob/sitemap.xml");
  });
  it("builds hreflang alternates with x-default", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.be");
    expect(languageAlternates("budget/")).toEqual({
      nl: "https://example.be/nl/budget/",
      fr: "https://example.be/fr/budget/",
      de: "https://example.be/de/budget/",
      en: "https://example.be/en/budget/",
      "x-default": "https://example.be/nl/budget/",
    });
  });
  it("truncates at a word boundary", () => {
    const out = truncate("one two three four five six", 15);
    expect(out.length).toBeLessThanOrEqual(15);
    expect(out).toBe("one two three…");
  });
});
