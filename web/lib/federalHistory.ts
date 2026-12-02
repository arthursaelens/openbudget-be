/**
 * Federal budget history per department, 2017 onwards (pipeline/openbudget/history.py).
 * Older years: budget per basic allocation (BOSA) and actual payments per department only (general account).
 * Federal state only, cash basis: never combine with Eurostat/ESA figures. Pure helpers, safe for client and server.
 */
import type { FedYear } from "./federal";
import { pctRange } from "./fedRange";
import { pctChange } from "./history";

type L3 = { nl: string; fr: string; de?: string; en: string };
export type Excluded = "repayment" | "securities" | "financial" | null;
export type HistKind = "initial" | "adjusted" | "provisional";
export const HIST_KINDS: HistKind[] = ["initial", "adjusted", "provisional"];

export interface HistBudgetSource {
  publisher: string;
  url: string;
  page?: string;
  file: string;
  retrieved?: string | null;
  reference_date?: string | null;
  note?: string | null;
  level: "basic_allocation";
  total_cl_keur: number;
  total_included_cl_keur: number;
}
export interface HistActualSource {
  publisher: string;
  document: string;
  date: string;
  file: string;
  url: string;
  table: string;
  level: "section";
  total_cl_keur: number;
  /** null: the included debt row cannot be separated from purchases of securities in the general account */
  total_included_cl_keur: number | null;
  total_excl_debt_cl_keur: number;
  debt: DebtBounds;
}
/** Section 51 in a general-account year: the included row lies between the two bounds (not estimated). */
export interface DebtBounds {
  section51_keur: number;
  repayment_891_keur: number;
  interest_821_keur: number;
  other_financial_products_881700_keur: number;
  securities_separable: boolean;
  included_incl_securities_keur: number;
  included_excl_all_881700_keur: number;
}
export interface HistYearInfo {
  year: number;
  budget: Partial<Record<HistKind, HistBudgetSource>>;
  actual: HistActualSource | null;
  gaps: { measure: string; reason: "no_budget_voted" | "no_file" | "no_general_account"; text: string }[];
  government_mid_year: string | null;
}
export interface HistRow {
  initial_cl_keur?: number;
  adjusted_cl_keur?: number;
  provisional_cl_keur?: number;
  final_credits_cl_keur?: number;
  /** null = not separable in the source (debt row 51 and 51S in general-account years) */
  actual_cl_keur?: number | null;
}
export interface FederalHistoryRaw {
  generated_at: string;
  years: HistYearInfo[];
  sections: { code: string; label: L3; excluded: Excluded; note: L3 | null; years: Record<string, HistRow> }[];
}

/** Budget lines of one older year (federal/budget-<year>.json), sections only as used by the pages. */
export interface FederalBudgetRaw {
  year: number;
  kinds: HistKind[];
  sources: Partial<Record<HistKind, { publisher: string; url: string; page: string; file: string; note: string | null }>>;
  cofog: Record<string, Record<"source" | "borrowed" | "none", number> | string>;
  sections: ({ code: string; label: L3; excluded: Excluded; source_sections: string[] } & Record<string, unknown>)[];
}

/** One year of one department. Null = no figure for that measure (a gap, not zero). Million euro. */
export interface HistPoint {
  year: number;
  initial: number | null;
  adjusted: number | null;
  provisional: number | null;
  realised: number | null;
  /** upper bound when the actual is only known as a range (then `realised` is the lower bound) */
  realisedHigh?: number | null;
  /** "line": budget and actual per basic allocation (BOSA files); "section": actual only per department (general account) */
  detail: "line" | "section";
}

/** "2017–2022, 2025": consecutive years collapsed into runs. */
export function yearList(years: number[]): string {
  const ys = [...new Set(years)].sort((a, b) => a - b);
  const runs: string[] = [];
  for (let i = 0; i < ys.length; ) {
    let j = i;
    while (j + 1 < ys.length && (ys[j + 1] ?? 0) === (ys[j] ?? 0) + 1) j++;
    runs.push(j > i ? `${ys[i]}–${ys[j]}` : `${ys[i]}`);
    i = j + 1;
  }
  return runs.join(", ");
}

/** True when a general-account year is newer than every year with per-line actuals (BOSA files): its line detail is still to come. */
export const lineDetailPending = (year: number, lineYears: number[]) => lineYears.length > 0 && year > Math.max(...lineYears);

const mio = (k: number | null | undefined) => (k === undefined || k === null ? null : k / 1000);

/** Debt row (section 51) in a general-account year: actual lies between two bounds, million euro. Else null. */
export function debtBounds(info: HistYearInfo | undefined, code: string, r: HistRow): { low: number; high: number } | null {
  if (code !== "51" || !info?.actual || r.actual_cl_keur !== null) return null;
  const d = info.actual.debt;
  return d.securities_separable ? null : { low: d.included_excl_all_881700_keur / 1000, high: d.included_incl_securities_keur / 1000 };
}

/** Merge: years with a full BOSA file (per-line actuals) win; the history file fills earlier years. */
export function mergedPoints(current: FedYear[], hist: FederalHistoryRaw | null, code: string): HistPoint[] {
  const out = new Map<number, HistPoint>();
  const row = hist?.sections.find((s) => s.code === code);
  for (const [y, r] of Object.entries(row?.years ?? {})) {
    const info = hist?.years.find((i) => i.year === Number(y));
    const bounds = debtBounds(info, code, r);
    out.set(Number(y), {
      year: Number(y),
      initial: info?.budget.initial ? (mio(r.initial_cl_keur) ?? 0) : null,
      adjusted: info?.budget.adjusted ? (mio(r.adjusted_cl_keur) ?? 0) : null,
      provisional: info?.budget.provisional ? (mio(r.provisional_cl_keur) ?? 0) : null,
      // null when the source cannot separate this row (debt) or has no actual for the year
      realised: bounds ? bounds.low : info?.actual ? (r.actual_cl_keur === null ? null : (mio(r.actual_cl_keur) ?? 0)) : null,
      realisedHigh: bounds?.high ?? null,
      detail: "section",
    });
  }
  for (const y of current) {
    const s = y.sections.find((x) => x.code === code);
    if (!s) continue;
    out.set(y.year, {
      year: y.year,
      initial: y.sources.initial ? s.initial : null,
      adjusted: y.sources.adjusted ? s.adjusted : null,
      provisional: null,
      realised: y.sources.realised ? s.realised : null,
      detail: "line",
    });
  }
  return [...out.values()].sort((a, b) => a.year - b.year);
}

/** Actual vs a budget in %; null when either is missing or the budget is not positive. */
export function vsBudget(p: HistPoint, base: HistKind): number | null {
  const b = p[base];
  return b !== null && b > 0 && p.realised !== null ? pctChange(p.realised, b) : null;
}

/** Actual vs a budget in %, as a range when the actual is one: [low, high]; null when not computable. */
export function vsBudgetRange(p: HistPoint, base: HistKind): { low: number; high: number } | null {
  const b = p[base];
  if (b === null || !(b > 0) || p.realised === null) return null;
  return pctRange({ low: p.realised, high: p.realisedHigh ?? p.realised }, b);
}

/** The budget the year actually ran on: adjusted, else initial, else the provisional credits. */
export function mainBudget(p: HistPoint): { kind: HistKind; value: number } | null {
  for (const k of ["adjusted", "initial", "provisional"] as const) {
    const v = p[k];
    if (v !== null) return { kind: k, value: v };
  }
  return null;
}

/** Section codes in the history that are counted (not the excluded debt parts). */
export function historyCodes(hist: FederalHistoryRaw | null): string[] {
  return (hist?.sections ?? []).filter((s) => !s.excluded).map((s) => s.code);
}

/** Budget versions of the older years (one per year and kind with a BOSA file). */
export function historyVersions(hist: FederalHistoryRaw | null, skipYears: number[] = []): { year: number; kind: HistKind }[] {
  return (hist?.years ?? [])
    .filter((y) => !skipYears.includes(y.year))
    .flatMap((y) => HIST_KINDS.filter((k) => y.budget[k]).map((kind) => ({ year: y.year, kind })));
}

export const histVersionSlug = (year: number, k: HistKind) => `${year}-${k}`;
export function parseHistVersionSlug(slug: string): { year: number; version: HistKind } | null {
  const m = /^(\d{4})-(initial|adjusted|provisional)$/.exec(slug);
  return m ? { year: Number(m[1]), version: m[2] as HistKind } : null;
}

/** Sections of one older budget version, million euro, largest first; with the general-account actual of that year. */
export function budgetVersionSections(
  b: FederalBudgetRaw,
  kind: HistKind,
  hist: FederalHistoryRaw | null,
): { code: string; label: L3; excluded: Excluded; amount: number; realised: number | null; realisedHigh: number | null; sourceSections: string[] }[] {
  const year = String(b.year);
  return b.sections
    .map((s) => {
      const h = hist?.sections.find((x) => x.code === s.code)?.years[year];
      const bounds = h ? debtBounds(hist?.years.find((i) => i.year === b.year), s.code, h) : null;
      return {
        code: s.code,
        label: s.label,
        excluded: s.excluded,
        amount: ((s[`${kind}_cl_keur`] as number | undefined) ?? 0) / 1000,
        realised: bounds ? bounds.low : h?.actual_cl_keur !== undefined && h.actual_cl_keur !== null ? h.actual_cl_keur / 1000 : null,
        realisedHigh: bounds?.high ?? null,
        sourceSections: s.source_sections,
      };
    })
    .sort((a, c) => c.amount - a.amount || a.code.localeCompare(c.code));
}

type KeurRow = Record<string, unknown>;
const k2m = (r: KeurRow, key: string) => ((r[key] as number | undefined) ?? 0) / 1000;

/**
 * An older (2017-2022) or budget-only (2025+) year as a FedYear for the federal tab: budgets per department and
 * programme from federal/budget-<year>.json; actual per department from the general account (history.json), or none.
 */
export function budgetYearView(b: FederalBudgetRaw, hist: FederalHistoryRaw | null): FedYear {
  const info = hist?.years.find((y) => y.year === b.year);
  const level: "section" | "none" = info?.actual ? "section" : "none";
  const actualOf = (code: string): { realised: number; realisedUnknown?: boolean; realisedHigh?: number } => {
    const row = hist?.sections.find((s) => s.code === code)?.years[String(b.year)];
    const v = row?.actual_cl_keur;
    if (level === "none") return { realised: 0 };
    const bounds = row ? debtBounds(info, code, row) : null;
    if (bounds) return { realised: bounds.low, realisedHigh: bounds.high };
    return v === null || v === undefined ? { realised: 0, realisedUnknown: v === null } : { realised: v / 1000 };
  };
  const src = (k: HistKind) => {
    const s = b.sources[k];
    return s ? { publisher: s.publisher, url: s.url, page: s.page, file: s.file } : null;
  };
  return {
    year: b.year,
    generatedAt: "",
    realisedLevel: level,
    sources: {
      initial: src("initial"),
      adjusted: src("adjusted"),
      provisional: src("provisional"),
      realised: info?.actual ? { publisher: info.actual.publisher, url: info.actual.url, file: info.actual.document, reference_date: info.actual.date } : null,
    },
    match: {},
    unmatchedLines: [],
    sections: b.sections.map((s) => {
      const r = s as unknown as KeurRow & { programmes: (KeurRow & { code: string; label: { nl: string; fr: string }; division_label: { nl: string; fr: string } | null; allocations?: { label: { nl: string; fr: string } }[] })[] };
      return {
        code: s.code,
        label: s.label,
        excluded: s.excluded === "financial" ? null : s.excluded,
        initial: k2m(r, "initial_cl_keur"),
        adjusted: k2m(r, "adjusted_cl_keur"),
        provisional: k2m(r, "provisional_cl_keur"),
        ...actualOf(s.code),
        budgetOnly: 0,
        realisedOnly: 0,
        programmes: r.programmes.map((p) => ({
          code: p.code,
          label: p.label,
          division: p.division_label,
          main: p.allocations?.[0]?.label ?? null,
          initial: k2m(p, "initial_cl_keur"),
          adjusted: k2m(p, "adjusted_cl_keur"),
          provisional: k2m(p, "provisional_cl_keur"),
          realised: 0,
          realisedUnknown: true,
          budgetOnly: 0,
          realisedOnly: 0,
        })),
      };
    }),
  };
}
