import type { Cell, CellTree, FlagTree, L10n, LabelGroup, Locale, SourceInfo, Unit } from "./data";
import { pick } from "./format";

export const PEERS = ["NL", "DK", "AT", "DE", "SE", "EU27_2020"] as const;

export type CellMap = Record<string, Record<string, Cell>>; // code -> year -> cell

/** Value of a cell in the requested unit. `pc_tot` is derived from totals when absent. */
export function metric(cell: Cell | undefined, unit: Unit): number | null {
  if (!cell) return null;
  const v = cell[unit];
  return v === undefined ? null : v;
}

/** Share of `total` (mio_eur) in percent, or null. */
export function shareOf(cell: Cell | undefined, total: Cell | undefined): number | null {
  if (!cell || !total || cell.mio_eur == null || total.mio_eur == null || total.mio_eur === 0) return null;
  return (cell.mio_eur / total.mio_eur) * 100;
}

export function yearsOf(tree: CellTree | undefined, sector = "S13"): string[] {
  const set = new Set<string>();
  for (const byYear of Object.values(tree?.[sector] ?? {})) for (const y of Object.keys(byYear)) set.add(y);
  return [...set].sort();
}

export function label(group: Record<string, L10n> | undefined, code: string, locale: Locale): string {
  const l = group?.[code];
  return l ? pick(l, locale) || code : code;
}

export function isProvisional(flags: FlagTree | undefined, sector: string, code: string, year: string): boolean {
  const f = flags?.[sector]?.[code]?.[year];
  return typeof f === "string" && f.includes("p");
}

/** Domain used for bar scales: includes zero so negative values (deficits) render correctly. */
export function extent(values: (number | null | undefined)[]): [number, number] {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (!nums.length) return [0, 1];
  const min = Math.min(0, ...nums);
  const max = Math.max(0, ...nums);
  return max === min ? [min, min + 1] : [min, max];
}

export function position(v: number, [min, max]: [number, number]): number {
  return ((v - min) / (max - min)) * 100;
}

/** WCAG relative luminance of a 6-digit hex colour, or null when unparsable. */
export function luminance(hex: string | undefined): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m || !m[1]) return null;
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** Hex colour -> black or white, whichever gives the higher WCAG contrast ratio (for badges). */
export function contrastText(hex: string | undefined): string {
  const L = luminance(hex);
  if (L === null) return "#ffffff";
  const vsWhite = 1.05 / (L + 0.05);
  const vsBlack = (L + 0.05) / 0.05;
  return vsBlack > vsWhite ? "#000000" : "#ffffff";
}

export type ExplorerKind = "exp" | "rev" | "fiscal";
export interface ExplorerNode {
  code: string;
  parent: string | null;
}
/** geo -> dataset. `nodes` only for Belgium (the tree is shared). */
export type ExplorerSeries = Record<string, { nodes?: ExplorerNode[]; values: CellTree; flags?: FlagTree } | null>;
export interface ExplorerData {
  years: string[];
  /** Years with data per view (expenditure = COFOG, which ends earlier than revenue/fiscal). */
  yearsByView: { expenditure: string[]; revenue: string[]; balance: string[] };
  defaultYear: string;
  labels: { cofog: LabelGroup; revenue: LabelGroup; na_item: LabelGroup; geo: LabelGroup };
  geos: string[];
  /** Sectors available for Belgium per dataset (the embedded slice only holds S13). */
  exp: ExplorerSeries;
  rev: ExplorerSeries;
  fiscal: ExplorerSeries;
  sources: { exp?: SourceInfo; rev?: SourceInfo; fiscal?: SourceInfo };
}
