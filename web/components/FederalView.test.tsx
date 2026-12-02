import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import type { Messages } from "../lib/i18n";
import { budgetYearView, type FederalBudgetRaw, type FederalHistoryRaw } from "../lib/federalHistory";
import { I18nProvider } from "./I18nProvider";
import { FederalView } from "./FederalView";

const gen = path.resolve(process.cwd(), "..", "data", "generated", "federal");
const has = fs.existsSync(path.join(gen, "history.json"));
const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(gen, f), "utf8")) as T;

describe.skipIf(!has)("FederalView with an older year", () => {
  it("renders 2019 at department level: no programme toggles, debt total unknown, no unmatched list", () => {
    const h = read<FederalHistoryRaw>("history.json");
    const y19 = budgetYearView(read<FederalBudgetRaw>("budget-2019.json"), h);
    const y26 = budgetYearView(read<FederalBudgetRaw>("budget-2026.json"), h);
    const html = renderToStaticMarkup(
      <I18nProvider locale="en" messages={en as unknown as Messages}>
        <FederalView years={[y19, y26]} governments={[]} revenue={[]} balances={[]} yardstick={{ population: {}, gdp: {} }} />
      </I18nProvider>,
    );
    expect(html).toContain('<option value="2019"');
    expect(html).not.toContain('<option value="2026"');
    expect(html).not.toMatch(/aria-label="Show sub-items: /);
    expect(html).toContain("detail per programme and budget line exists from 2023");
    expect(html).not.toContain("NaN");
  });
});
