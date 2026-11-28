/**
 * Server-side preparation of the data for BudgetExplorer. Only import from server code.
 *
 * The page embeds a small "slice" (S13, default year) so the first view renders without extra
 * requests; everything else is served as static JSON (see app/explorer-data) and fetched on demand.
 */
import { yearsOf } from "./budget";
import type { ExplorerData, ExplorerKind, ExplorerNode, ExplorerSeries } from "./budget";
import type { CellTree, FlagTree } from "./data";
import { getExpenditure, getFiscal, getLabels, getMeta, getRevenue, getSource } from "./data";

export const EXPLORER_FILES = ["exp.json", "rev.json", "fiscal.json"] as const;
export type ExplorerFile = (typeof EXPLORER_FILES)[number];
export const kindOfFile = (f: ExplorerFile): ExplorerKind => f.replace(".json", "") as ExplorerKind;

interface Loaded {
  nodes?: ExplorerNode[];
  values: CellTree;
  flags?: FlagTree;
}

function loadKind(kind: ExplorerKind, geo: string): Loaded | null {
  if (kind === "exp") {
    const e = getExpenditure(geo);
    return e && { nodes: e.nodes.map((n) => ({ code: n.code, parent: n.parent })), values: e.values, flags: e.flags };
  }
  if (kind === "rev") {
    const r = getRevenue(geo);
    return r && { nodes: r.items.map((n) => ({ code: n.code, parent: n.parent })), values: r.values, flags: r.flags };
  }
  const f = getFiscal(geo);
  return f && { values: f.values, flags: f.flags };
}

/** Everything the explorer can show for one dataset: Belgium by sector, peers S13 only. */
export function explorerFull(kind: ExplorerKind): ExplorerSeries {
  const out: ExplorerSeries = {};
  for (const g of getMeta().geos) {
    const l = loadKind(kind, g);
    if (!l) {
      out[g] = null;
      continue;
    }
    const values: CellTree = g === "BE" && kind !== "fiscal" ? l.values : { S13: l.values.S13 ?? {} };
    out[g] = { nodes: g === "BE" ? l.nodes : undefined, values, flags: l.flags };
  }
  return out;
}

function sliceOf(full: ExplorerSeries, year: string): ExplorerSeries {
  const out: ExplorerSeries = {};
  for (const [g, d] of Object.entries(full)) {
    if (!d) {
      out[g] = null;
      continue;
    }
    const values: CellTree = { S13: {} };
    const s13 = values.S13 ?? {};
    for (const [code, byYear] of Object.entries(d.values.S13 ?? {})) {
      const cell = byYear[year];
      if (cell) s13[code] = { [year]: cell };
    }
    const flags: FlagTree = { S13: {} };
    const f13 = flags.S13 ?? {};
    for (const [code, byYear] of Object.entries(d.flags?.S13 ?? {})) {
      const fl = byYear[year];
      if (fl) f13[code] = { [year]: fl };
    }
    out[g] = { nodes: d.nodes, values, flags };
  }
  return out;
}

export function buildExplorerData(): ExplorerData {
  const meta = getMeta();
  const labels = getLabels();
  const full = { exp: explorerFull("exp"), rev: explorerFull("rev"), fiscal: explorerFull("fiscal") };
  const years = [...new Set([...yearsOf(full.exp.BE?.values), ...yearsOf(full.rev.BE?.values), ...yearsOf(full.fiscal.BE?.values)])].sort();
  const defaultYear = years.includes(meta.latest_year) ? meta.latest_year : (years[years.length - 1] ?? meta.latest_year);
  const sectors = (k: ExplorerKind) => Object.keys(full[k].BE?.values ?? {});
  return {
    years,
    defaultYear,
    labels: { cofog: labels.cofog, sector: labels.sector, revenue: labels.revenue, na_item: labels.na_item, geo: labels.geo },
    geos: meta.geos,
    sectors: { exp: sectors("exp"), rev: sectors("rev"), fiscal: sectors("fiscal") },
    exp: sliceOf(full.exp, defaultYear),
    rev: sliceOf(full.rev, defaultYear),
    fiscal: sliceOf(full.fiscal, defaultYear),
    sources: { exp: getSource(getExpenditure("BE")?.source ?? ""), rev: getSource(getRevenue("BE")?.source ?? ""), fiscal: getSource(getFiscal("BE")?.source ?? "") },
  };
}
