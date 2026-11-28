import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BudgetExplorer, type ExplorerData } from "@/components/BudgetExplorer";
import { yearsOf } from "@/lib/budget";
import { getExpenditure, getFiscal, getLabels, getMeta, getRevenue, getSource } from "@/lib/data";
import { isLocale } from "@/lib/format";
import { serverT } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? serverT(locale)("nav.budget") : "Budget" };
}

export default async function BudgetPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const meta = getMeta();
  const labels = getLabels();
  const exp: ExplorerData["exp"] = {};
  const rev: ExplorerData["rev"] = {};
  const fiscal: ExplorerData["fiscal"] = {};
  for (const g of meta.geos) {
    const e = getExpenditure(g);
    exp[g] = e && { nodes: e.nodes.map((n) => ({ code: n.code, parent: n.parent })), values: g === "BE" ? e.values : { S13: e.values.S13 ?? {} }, flags: e.flags };
    const r = getRevenue(g);
    rev[g] = r && { items: r.items, values: g === "BE" ? r.values : { S13: r.values.S13 ?? {} }, flags: r.flags };
    const f = getFiscal(g);
    fiscal[g] = f && { values: { S13: f.values.S13 ?? {} }, flags: f.flags };
  }
  const years = [...new Set([...yearsOf(exp.BE?.values), ...yearsOf(rev.BE?.values), ...yearsOf(fiscal.BE?.values)])].sort();
  const data: ExplorerData = {
    years,
    defaultYear: years.includes(meta.latest_year) ? meta.latest_year : (years[years.length - 1] ?? meta.latest_year),
    labels: { cofog: labels.cofog, sector: labels.sector, revenue: labels.revenue, na_item: labels.na_item, geo: labels.geo },
    geos: meta.geos,
    exp,
    rev,
    fiscal,
    sources: { exp: getSource(getExpenditure("BE")?.source ?? ""), rev: getSource(getRevenue("BE")?.source ?? ""), fiscal: getSource(getFiscal("BE")?.source ?? "") },
  };
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("budget.title")}</h1>
        <p className="mt-2 max-w-3xl text-muted">{t("budget.intro")}</p>
      </header>
      <BudgetExplorer data={data} />
    </div>
  );
}
