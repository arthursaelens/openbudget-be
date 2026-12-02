import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import type { BalanceRaw } from "../lib/federalBalance";
import type { Messages } from "../lib/i18n";
import { BalanceSection } from "./BalanceSection";
import { I18nProvider } from "./I18nProvider";

const file = path.resolve(process.cwd(), "..", "data", "generated", "federal", "balance-2024.json");
const has = fs.existsSync(file);

describe.skipIf(!has)("BalanceSection", () => {
  const raw = has ? (JSON.parse(fs.readFileSync(file, "utf8")) as BalanceRaw) : null;
  const render = (mode: "actual" | "approved", version: "initial" | "adjusted") =>
    renderToStaticMarkup(
      <I18nProvider locale="en" messages={en as unknown as Messages}>
        <BalanceSection balances={[raw as BalanceRaw]} year={2024} mode={mode} version={version} vLabel={(v) => v} legendLink={(v) => v} unit="mio" k={1} />
      </I18nProvider>,
    );
  it("shows the computed balance and the official figure side by side in the note", () => {
    const html = render("actual", "adjusted");
    expect(html).toContain("Budget balance 2024");
    expect(html).toContain("Official budget balance");
    expect(html).toContain("same definition of debt costs");
  });
  it("has no figure for the adjusted 2024 budget (no revenue re-estimate)", () => {
    expect(render("approved", "adjusted")).toContain("Balance not available for 2024");
  });
});
