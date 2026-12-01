import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import type { Messages } from "../lib/i18n";
import { toRevenueView, type RevenueRaw } from "../lib/federalRevenue";
import { I18nProvider } from "./I18nProvider";
import { RevenueSection } from "./RevenueSection";

const file = path.resolve(process.cwd(), "..", "data", "generated", "federal", "revenue-2024.json");
const has = fs.existsSync(file);

describe.skipIf(!has)("RevenueSection", () => {
  const raw = has ? (JSON.parse(fs.readFileSync(file, "utf8")) as RevenueRaw) : null;
  const render = (mode: "actual" | "approved", version: "initial" | "adjusted") =>
    renderToStaticMarkup(
      createElement(I18nProvider, {
        locale: "en",
        messages: en as unknown as Messages,
        // eslint-disable-next-line react/no-children-prop
        children: createElement(RevenueSection, { years: [toRevenueView(raw as RevenueRaw)], year: 2024, mode, version, vLabel: (v) => v, legendLink: (v) => v }),
      }),
    );
  it("shows one row per revenue type plus a total, with the recipient split in the total note", () => {
    const html = render("actual", "adjusted");
    expect(html).toContain("Personal income tax (≈)");
    expect(html).toContain("Total tax revenue");
    expect(html).toContain("Passed on to others: EU");
    expect(html.match(/<li /g)?.length).toBe(13);
  });
  it("says so when the adjusted budget has no revenue re-estimate", () => {
    expect(render("approved", "adjusted")).toContain("no full revenue re-estimate");
    expect(render("approved", "initial")).not.toContain("no full revenue re-estimate");
  });
});
